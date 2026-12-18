from io import BytesIO
from typing import Any

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

from app.models.event import Event
from app.models.registration import Registration


STATUS_LABELS = {
    "draft": "Borrador",
    "pending_payment": "Pendiente de pago",
    "pending_approval": "Pendiente de aprobación",
    "confirmed": "Confirmada",
    "rejected": "Rechazada",
    "cancelled": "Cancelada",
}

PAYMENT_STATUS_LABELS = {
    "pending": "Pendiente",
    "submitted_receipt": "Comprobante enviado",
    "approved": "Aprobado",
    "rejected": "Rechazado",
    "refunded": "Reembolsado",
}


def _collect_dynamic_fields(event: Event) -> list[dict[str, Any]]:
    seen: dict[str, dict[str, Any]] = {}
    for profile in event.profiles:
        schema = profile.form_schema_json or {}
        for section in schema.get("sections") or []:
            for field in section.get("fields") or []:
                key = field.get("key")
                if key and key not in seen:
                    seen[key] = field
    return list(seen.values())


def _format_answer_value(field: dict[str, Any], value: Any) -> str:
    if value is None:
        return ""
    ftype = field.get("type", "text")
    if ftype == "checkbox":
        return "Sí" if value else "No"
    if ftype == "select":
        opt_map = {opt.get("value"): opt.get("label", opt.get("value")) for opt in (field.get("options") or [])}
        return str(opt_map.get(value, value))
    if ftype == "multiselect" and isinstance(value, list):
        opt_map = {opt.get("value"): opt.get("label", opt.get("value")) for opt in (field.get("options") or [])}
        return ", ".join(str(opt_map.get(v, v)) for v in value)
    if ftype == "file":
        return "Archivo adjunto" if value else ""
    return str(value)


def build_registrations_workbook(event: Event, registrations: list[Registration]) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = "Inscripciones"

    dynamic_fields = _collect_dynamic_fields(event)

    base_headers = [
        "ID Inscripción",
        "Nombre completo",
        "Email",
        "DNI / Pasaporte",
        "Perfil",
        "Estado inscripción",
        "Estado pago",
        "Acreditado (Check-in)",
        "Fecha Check-in",
        "Cargado por",
        "Fecha inscripción",
    ]
    dynamic_headers = [f.get("label", f.get("key")) for f in dynamic_fields]
    headers = base_headers + dynamic_headers

    ws.append(headers)
    header_fill = PatternFill(start_color="1E3A8A", end_color="1E3A8A", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True)
    for col_idx in range(1, len(headers) + 1):
        cell = ws.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(vertical="center")

    ws.freeze_panes = "A2"

    for reg in registrations:
        latest_payment = reg.payments[-1] if reg.payments else None
        payment_status = PAYMENT_STATUS_LABELS.get(latest_payment.status, latest_payment.status) if latest_payment else "Sin arancel"
        row = [
            str(reg.id)[:8],
            reg.participant_full_name,
            reg.participant_email or "",
            reg.participant_doc_id or "",
            reg.profile.name if reg.profile else "",
            STATUS_LABELS.get(reg.status, reg.status),
            payment_status,
            "Sí" if reg.checked_in_at else "No",
            reg.checked_in_at.strftime("%Y-%m-%d %H:%M") if reg.checked_in_at else "",
            reg.managed_by_user.full_name if reg.managed_by_user else "",
            reg.created_at.strftime("%Y-%m-%d %H:%M") if reg.created_at else "",
        ]
        answers = reg.answers_json or {}
        for field in dynamic_fields:
            row.append(_format_answer_value(field, answers.get(field.get("key"))))
        ws.append(row)

    for col_idx, header in enumerate(headers, start=1):
        max_len = len(str(header))
        for row_idx in range(2, ws.max_row + 1):
            val = ws.cell(row=row_idx, column=col_idx).value
            if val is not None:
                max_len = max(max_len, len(str(val)))
        ws.column_dimensions[get_column_letter(col_idx)].width = min(max_len + 4, 42)

    buf = BytesIO()
    wb.save(buf)
    return buf.getvalue()
