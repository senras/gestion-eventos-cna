from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.event import Event, EventProfile, EventRoleAssignment
from app.models.payment import EventPaymentMethod
from app.models.registration import Registration
from app.models.user import User
from app.services.qr_service import generate_qr_token


TORNEO_ATLETA_SCHEMA = {
    "version": 1,
    "sections": [
        {
            "key": "datos_personales",
            "title": "Datos Personales",
            "fields": [
                {
                    "key": "nombre_completo",
                    "type": "text",
                    "label": "Nombre y apellido completo",
                    "required": True,
                },
                {
                    "key": "email",
                    "type": "email",
                    "label": "Email de contacto",
                    "required": True,
                },
                {
                    "key": "dni_pasaporte",
                    "type": "text",
                    "label": "DNI / Pasaporte",
                    "required": True,
                },
            ],
        },
        {
            "key": "delegacion_deporte",
            "title": "Delegación y Disciplina",
            "fields": [
                {
                    "key": "delegacion",
                    "type": "select",
                    "label": "Delegación / País",
                    "required": True,
                    "is_scope_field": True,
                    "options": [
                        {"value": "argentina", "label": "Argentina"},
                        {"value": "brasil", "label": "Brasil"},
                        {"value": "peru", "label": "Perú"},
                    ],
                },
                {
                    "key": "deporte",
                    "type": "select",
                    "label": "Deporte",
                    "required": True,
                    "is_scope_field": True,
                    "options": [
                        {"value": "futbol", "label": "Fútbol"},
                        {"value": "voley", "label": "Vóley"},
                        {"value": "tenis_mesa", "label": "Tenis de Mesa"},
                    ],
                },
                {
                    "key": "posicion_futbol",
                    "type": "select",
                    "label": "Posición en cancha",
                    "required": True,
                    "visible_if": {
                        "mode": "all",
                        "rules": [{"field": "deporte", "op": "eq", "value": "futbol"}],
                    },
                    "options": [
                        {"value": "arquero", "label": "Arquero"},
                        {"value": "defensor", "label": "Defensor"},
                        {"value": "mediocampista", "label": "Mediocampista"},
                        {"value": "delantero", "label": "Delantero"},
                    ],
                },
            ],
        },
        {
            "key": "documentacion",
            "title": "Documentación",
            "fields": [
                {
                    "key": "apto_medico",
                    "type": "file",
                    "label": "Certificado de apto médico (PDF/Imagen)",
                    "required": False,
                    "accept": ["application/pdf", "image/jpeg", "image/png"],
                    "max_size_mb": 10,
                },
            ],
        },
        {
            "key": "viaje",
            "title": "Traslados y Vuelos",
            "fields": [
                {
                    "key": "llega_en_avion",
                    "type": "checkbox",
                    "label": "¿Llega en avión y requiere traslado desde aeropuerto?",
                    "required": False,
                },
                {
                    "key": "aerolinea_ida",
                    "type": "text",
                    "label": "Aerolínea (Ida)",
                    "required": True,
                    "visible_if": {
                        "mode": "all",
                        "rules": [{"field": "llega_en_avion", "op": "is_true"}],
                    },
                },
                {
                    "key": "nro_vuelo_ida",
                    "type": "text",
                    "label": "Número de vuelo (Ida)",
                    "required": True,
                    "visible_if": {
                        "mode": "all",
                        "rules": [{"field": "llega_en_avion", "op": "is_true"}],
                    },
                },
                {
                    "key": "fecha_hora_arribo",
                    "type": "datetime",
                    "label": "Fecha y hora estimada de arribo",
                    "required": True,
                    "visible_if": {
                        "mode": "all",
                        "rules": [{"field": "llega_en_avion", "op": "is_true"}],
                    },
                },
            ],
        },
    ],
}

CHARLA_SCHEMA = {
    "version": 1,
    "sections": [
        {
            "key": "datos_personales",
            "title": "Datos Personales",
            "fields": [
                {
                    "key": "nombre_completo",
                    "type": "text",
                    "label": "Nombre y apellido completo",
                    "required": True,
                },
                {
                    "key": "email",
                    "type": "email",
                    "label": "Email",
                    "required": True,
                },
                {
                    "key": "telefono",
                    "type": "phone",
                    "label": "Teléfono de contacto",
                    "required": True,
                },
            ],
        },
        {
            "key": "participacion",
            "title": "Datos de participación",
            "fields": [
                {
                    "key": "modalidad",
                    "type": "select",
                    "label": "Modalidad de asistencia",
                    "required": True,
                    "options": [
                        {"value": "presencial", "label": "Presencial"},
                        {"value": "virtual", "label": "Virtual"},
                    ],
                },
                {
                    "key": "restriccion_alimentaria",
                    "type": "text",
                    "label": "¿Restricción alimentaria para el coffee break?",
                    "required": False,
                    "visible_if": {
                        "mode": "all",
                        "rules": [{"field": "modalidad", "op": "eq", "value": "presencial"}],
                    },
                },
            ],
        }
    ],
}


def seed_database(db: Session) -> None:
    if db.query(User).count() > 0:
        return

    now = datetime.now(UTC)

    admin = User(
        email="admin@asociacion.org",
        password_hash=hash_password("demo1234"),
        full_name="Kenji Takahashi",
        phone="+54 11 4000-0001",
        global_role="admin",
    )
    participante = User(
        email="participante@asociacion.org",
        password_hash=hash_password("demo1234"),
        full_name="Sofía Nakamura",
        phone="+54 11 4000-0004",
        global_role="member",
    )
    db.add_all([admin, participante])
    db.flush()

    torneo = Event(
        title="Torneo Deportivo Internacional Nikkei 2027",
        slug="torneo-internacional-2027",
        description="Encuentro deportivo con delegaciones de Argentina, Brasil y Perú. Incluye registro de disciplina, apto médico y coordinación de vuelos.",
        location="Polideportivo Asociación Japonesa, Buenos Aires",
        starts_at=now + timedelta(days=60),
        ends_at=now + timedelta(days=63),
        status="published",
        config_json={
            "max_capacity": 500,
            "requires_manual_approval": True,
            "notifications_enabled": True,
            "checkin_enabled": True,
            "waitlist_enabled": False,
        },
    )
    charla = Event(
        title="Seminario de Cultura y Liderazgo Juvenil",
        slug="seminario-cultura-2027",
        description="Charla abierta sobre intercambio cultural y proyectos comunitarios. Inscripción simple y gratuita.",
        location="Sede Central — Salón Auditorio",
        starts_at=now + timedelta(days=20),
        ends_at=now + timedelta(days=20, hours=3),
        status="published",
        config_json={
            "max_capacity": 120,
            "requires_manual_approval": False,
            "notifications_enabled": True,
            "checkin_enabled": True,
            "waitlist_enabled": False,
        },
    )
    db.add_all([torneo, charla])
    db.flush()

    p_atleta = EventProfile(
        event_id=torneo.id,
        name="Atleta",
        description="Participante deportivo de delegación oficial.",
        price_amount=Decimal("25000.00"),
        price_currency="ARS",
        form_schema_json=TORNEO_ATLETA_SCHEMA,
        sort_order=0,
    )
    p_acompanante = EventProfile(
        event_id=torneo.id,
        name="Acompañante / Público",
        description="Familiar o acompañante sin participación deportiva.",
        price_amount=Decimal("10000.00"),
        price_currency="ARS",
        form_schema_json={
            "version": 1,
            "sections": [
                {
                    "key": "general",
                    "title": "Datos de acompañamiento",
                    "fields": [
                        {
                            "key": "nombre_completo",
                            "type": "text",
                            "label": "Nombre y apellido completo",
                            "required": True,
                        },
                        {
                            "key": "delegacion",
                            "type": "select",
                            "label": "Delegación a la que acompaña",
                            "required": True,
                            "is_scope_field": True,
                            "options": [
                                {"value": "argentina", "label": "Argentina"},
                                {"value": "brasil", "label": "Brasil"},
                                {"value": "peru", "label": "Perú"},
                            ],
                        }
                    ],
                }
            ],
        },
        sort_order=1,
    )
    p_charla = EventProfile(
        event_id=charla.id,
        name="Asistente General",
        description="Entrada libre con acreditación QR.",
        price_amount=Decimal("0.00"),
        price_currency="ARS",
        form_schema_json=CHARLA_SCHEMA,
        sort_order=0,
    )
    db.add_all([p_atleta, p_acompanante, p_charla])
    db.flush()

    pm_transfer = EventPaymentMethod(
        event_id=torneo.id,
        provider="manual_transfer",
        display_name="Transferencia Bancaria (0% comisión)",
        is_active=True,
        config_json={
            "alias": "ASOC.JAPONESA.EVENTOS",
            "cbu": "0110099920000012345678",
            "titular": "Asociación Civil Nikkei",
            "instructions": "Transferir el total y adjuntar el comprobante en PDF o imagen.",
        },
    )
    pm_cash = EventPaymentMethod(
        event_id=torneo.id,
        provider="cash_onsite",
        display_name="Efectivo al acreditarse (delegaciones)",
        is_active=True,
        config_json={"instructions": "Abonar en tesorería al momento de retirar la credencial."},
    )
    db.add_all([pm_transfer, pm_cash])

    # Sample confirmed registrations for participant
    reg_demo_1 = Registration(
        event_id=torneo.id,
        profile_id=p_atleta.id,
        managed_by_user_id=participante.id,
        participant_full_name="Mateo Tanaka",
        participant_email="mateo.tanaka@example.com",
        participant_doc_id="40123456",
        status="confirmed",
        answers_json={
            "nombre_completo": "Mateo Tanaka",
            "email": "mateo.tanaka@example.com",
            "dni_pasaporte": "40123456",
            "delegacion": "argentina",
            "deporte": "futbol",
            "posicion_futbol": "mediocampista",
            "llega_en_avion": False,
        },
        scope_values_json={"delegacion": "argentina", "deporte": "futbol"},
        qr_token=generate_qr_token(),
    )
    reg_demo_2 = Registration(
        event_id=charla.id,
        profile_id=p_charla.id,
        managed_by_user_id=participante.id,
        participant_full_name="Sofía Nakamura",
        participant_email="participante@asociacion.org",
        participant_doc_id="38999111",
        status="confirmed",
        answers_json={
            "nombre_completo": "Sofía Nakamura",
            "email": "participante@asociacion.org",
            "telefono": "+54 11 4000-0004",
            "modalidad": "presencial",
            "restriccion_alimentaria": "Ninguna",
        },
        scope_values_json={},
        qr_token=generate_qr_token(),
    )
    db.add_all([reg_demo_1, reg_demo_2])
    db.commit()
