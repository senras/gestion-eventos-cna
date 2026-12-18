from pathlib import Path
from fastapi.testclient import TestClient

from app.core.config import settings
from app.core.db import Base, engine
from app.main import app


def _reset_db(tmp_path: Path):
    settings.STORAGE_DIR = tmp_path / "storage"
    settings.STORAGE_DIR.mkdir(parents=True, exist_ok=True)
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)


def _login(client: TestClient, email: str, password: str = "demo1234") -> str:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def test_full_demo_flow(tmp_path):
    _reset_db(tmp_path)
    with TestClient(app) as client:
        # 1. Login with seeded accounts (Etapa 1: Admin + Participante)
        admin_token = _login(client, "admin@asociacion.org")
        participante_token = _login(client, "participante@asociacion.org")

        # Verify staff_event_ids is empty for participant
        me_participante = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {participante_token}"}).json()
        assert me_participante["staff_event_ids"] == []

        # 2. List events
        events = client.get("/api/v1/events").json()
        assert len(events) == 2
        torneo = next(e for e in events if e["slug"] == "torneo-internacional-2027")
        atleta_profile = next(p for p in torneo["profiles"] if p["name"] == "Atleta")
        pm_transfer = next(pm for pm in torneo["payment_methods"] if pm["provider"] == "manual_transfer")

        # 2b. Admin cannot enroll in events (only manages events)
        admin_enroll = client.post(
            f"/api/v1/events/{torneo['id']}/registrations",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"profile_id": atleta_profile["id"], "answers_json": {}},
        )
        assert admin_enroll.status_code == 403

        # 3. Conditional validation: llega_en_avion=True requires flight fields
        bad_reg = client.post(
            f"/api/v1/events/{torneo['id']}/registrations",
            headers={"Authorization": f"Bearer {participante_token}"},
            json={
                "profile_id": atleta_profile["id"],
                "answers_json": {
                    "nombre_completo": "Lucas Yamamoto",
                    "email": "lucas@example.com",
                    "dni_pasaporte": "41222333",
                    "delegacion": "peru",
                    "deporte": "voley",
                    "llega_en_avion": True,
                },
            },
        )
        assert bad_reg.status_code == 422

        # 4. Valid registration by participant (with flight info, derived name/email/doc)
        good_reg = client.post(
            f"/api/v1/events/{torneo['id']}/registrations",
            headers={"Authorization": f"Bearer {participante_token}"},
            json={
                "profile_id": atleta_profile["id"],
                "answers_json": {
                    "nombre_completo": "Lucas Yamamoto",
                    "email": "lucas@example.com",
                    "dni_pasaporte": "41222333",
                    "delegacion": "peru",
                    "deporte": "voley",
                    "llega_en_avion": True,
                    "aerolinea_ida": "LATAM",
                    "nro_vuelo_ida": "LA2468",
                    "fecha_hora_arribo": "2027-02-10T14:30",
                },
            },
        )
        assert good_reg.status_code == 201, good_reg.text
        assert good_reg.json()["participant_full_name"] == "Lucas Yamamoto"
        reg_id = good_reg.json()["id"]
        assert good_reg.json()["status"] == "pending_payment"

        # 5. Upload receipt & submit payment
        upload = client.post(
            "/api/v1/files/upload",
            headers={"Authorization": f"Bearer {participante_token}"},
            files={"file": ("comprobante.png", b"\x89PNG\r\n\x1a\nfake", "image/png")},
            data={"field_key": "payment_receipt", "registration_id": reg_id},
        )
        assert upload.status_code == 201, upload.text
        file_id = upload.json()["id"]

        pay = client.post(
            f"/api/v1/registrations/{reg_id}/payments",
            headers={"Authorization": f"Bearer {participante_token}"},
            json={
                "payment_method_id": pm_transfer["id"],
                "external_reference": "TRF-998877",
                "receipt_file_id": file_id,
            },
        )
        assert pay.status_code == 201, pay.text
        payment_id = pay.json()["id"]

        # 6. Admin approves receipt -> confirms registration & generates QR
        review = client.post(
            f"/api/v1/payments/{payment_id}/review",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"action": "approve", "notes": "Acreditado OK"},
        )
        assert review.status_code == 200, review.text
        assert review.json()["status"] == "approved"

        updated_reg = client.get(
            f"/api/v1/registrations/{reg_id}",
            headers={"Authorization": f"Bearer {participante_token}"},
        ).json()
        assert updated_reg["status"] == "confirmed"
        assert updated_reg["qr_token"]

        # 7. Participant cannot create events, view others' responses, check-in, or export Excel (403)
        assert (
            client.post(
                "/api/v1/events",
                headers={"Authorization": f"Bearer {participante_token}"},
                json={"title": "No permitido", "slug": "no-permitido"},
            ).status_code
            == 403
        )
        assert (
            client.get(
                f"/api/v1/events/{torneo['id']}/registrations",
                headers={"Authorization": f"Bearer {participante_token}"},
            ).status_code
            == 403
        )
        assert (
            client.post(
                f"/api/v1/events/{torneo['id']}/checkin",
                headers={"Authorization": f"Bearer {participante_token}"},
                json={"qr_token": updated_reg["qr_token"]},
            ).status_code
            == 403
        )
        assert (
            client.get(
                f"/api/v1/events/{torneo['id']}/export/xlsx",
                headers={"Authorization": f"Bearer {participante_token}"},
            ).status_code
            == 403
        )

        # Admin performs check-in with QR
        checkin = client.post(
            f"/api/v1/events/{torneo['id']}/checkin",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"qr_token": updated_reg["qr_token"]},
        )
        assert checkin.status_code == 200, checkin.text
        assert checkin.json()["status"] == "checked_in"

        # 8. Admin exports Excel
        xlsx = client.get(
            f"/api/v1/events/{torneo['id']}/export/xlsx",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        assert xlsx.status_code == 200
        assert xlsx.headers["content-type"].startswith(
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )


def test_section_conditional_visibility(tmp_path):
    _reset_db(tmp_path)
    with TestClient(app) as client:
        admin_token = _login(client, "admin@asociacion.org")
        participante_token = _login(client, "participante@asociacion.org")

        events = client.get("/api/v1/events").json()
        charla = events[0]
        profile = charla["profiles"][0]

        schema = {
            "version": 1,
            "sections": [
                {
                    "key": "datos_generales",
                    "title": "Datos Generales",
                    "fields": [
                        {
                            "key": "nombre_completo",
                            "type": "text",
                            "label": "Nombre Completo",
                            "required": True,
                        },
                        {
                            "key": "delegacion",
                            "type": "select",
                            "label": "Delegación",
                            "required": True,
                            "options": [
                                {"value": "argentina", "label": "Argentina"},
                                {"value": "peru", "label": "Perú"},
                                {"value": "brasil", "label": "Brasil"},
                            ],
                        },
                        {
                            "key": "requiere_hospedaje",
                            "type": "checkbox",
                            "label": "¿Requiere hospedaje?",
                            "required": False,
                        },
                    ],
                },
                {
                    "key": "hospedaje_extranjero",
                    "title": "Hospedaje Delegación Extranjera",
                    "description": "Solo aplica a delegaciones extranjeras que solicitaron alojamiento.",
                    "visible_if": {
                        "mode": "all",
                        "rules": [
                            {"field": "delegacion", "op": "neq", "value": "argentina"},
                            {"field": "requiere_hospedaje", "op": "is_true"},
                        ],
                    },
                    "fields": [
                        {
                            "key": "hotel_preferido",
                            "type": "text",
                            "label": "Hotel preferido",
                            "required": True,
                        }
                    ],
                },
            ],
        }

        upd = client.patch(
            f"/api/v1/events/{charla['id']}/profiles/{profile['id']}",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"form_schema_json": schema},
        )
        assert upd.status_code == 200, upd.text

        # Case A: Hidden section (delegacion == argentina) ignores required field and strips stray values
        reg_hidden_a = client.post(
            f"/api/v1/events/{charla['id']}/registrations",
            headers={"Authorization": f"Bearer {participante_token}"},
            json={
                "profile_id": profile["id"],
                "answers_json": {
                    "nombre_completo": "Ana Gómez",
                    "delegacion": "argentina",
                    "requiere_hospedaje": True,
                    "hotel_preferido": "Valor residual que debe omitirse",
                },
            },
        )
        assert reg_hidden_a.status_code == 201, reg_hidden_a.text
        assert "hotel_preferido" not in reg_hidden_a.json()["answers_json"]

        # Case B: Hidden section (requiere_hospedaje is False) ignores required field
        reg_hidden_b = client.post(
            f"/api/v1/events/{charla['id']}/registrations",
            headers={"Authorization": f"Bearer {participante_token}"},
            json={
                "profile_id": profile["id"],
                "answers_json": {
                    "nombre_completo": "Bruno Silva",
                    "delegacion": "brasil",
                    "requiere_hospedaje": False,
                },
            },
        )
        assert reg_hidden_b.status_code == 201, reg_hidden_b.text

        # Case C: Visible section (peru + requiere_hospedaje=True) enforces required field
        reg_missing_required = client.post(
            f"/api/v1/events/{charla['id']}/registrations",
            headers={"Authorization": f"Bearer {participante_token}"},
            json={
                "profile_id": profile["id"],
                "answers_json": {
                    "nombre_completo": "Carlos Sato",
                    "delegacion": "peru",
                    "requiere_hospedaje": True,
                },
            },
        )
        assert reg_missing_required.status_code == 422

        # Case D: Visible section with required field provided succeeds
        reg_visible_ok = client.post(
            f"/api/v1/events/{charla['id']}/registrations",
            headers={"Authorization": f"Bearer {participante_token}"},
            json={
                "profile_id": profile["id"],
                "answers_json": {
                    "nombre_completo": "Carlos Sato",
                    "delegacion": "peru",
                    "requiere_hospedaje": True,
                    "hotel_preferido": "Hotel Sheraton",
                },
            },
        )
        assert reg_visible_ok.status_code == 201, reg_visible_ok.text
        assert reg_visible_ok.json()["answers_json"]["hotel_preferido"] == "Hotel Sheraton"
