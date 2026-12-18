from typing import Any


def _eval_rule(rule: dict[str, Any], answers: dict[str, Any]) -> bool:
    field_key = rule.get("field")
    op = rule.get("op", "eq")
    expected = rule.get("value")
    actual = answers.get(field_key)

    if op == "eq":
        return actual == expected
    if op == "neq":
        return actual != expected
    if op == "in":
        if isinstance(expected, (list, tuple, set)):
            return actual in expected
        return False
    if op == "is_true":
        return bool(actual) is True
    if op == "is_false":
        return bool(actual) is False
    if op == "not_empty":
        if actual is None:
            return False
        if isinstance(actual, (str, list, dict)):
            return len(actual) > 0
        return True
    return True


def is_element_visible(element: dict[str, Any], answers: dict[str, Any]) -> bool:
    visible_if = element.get("visible_if")
    if not visible_if:
        return True
    rules = visible_if.get("rules") or []
    if not rules:
        return True
    mode = visible_if.get("mode", "all")
    results = [_eval_rule(rule, answers) for rule in rules]
    return any(results) if mode == "any" else all(results)


def is_section_visible(section: dict[str, Any], answers: dict[str, Any]) -> bool:
    return is_element_visible(section, answers)


def is_field_visible(field: dict[str, Any], answers: dict[str, Any]) -> bool:
    return is_element_visible(field, answers)


def _is_empty_value(field_type: str, value: Any) -> bool:
    if value is None:
        return True
    if field_type == "checkbox":
        return value is not True
    if isinstance(value, str):
        return value.strip() == ""
    if isinstance(value, list):
        return len(value) == 0
    return False


def validate_and_normalize_answers(
    form_schema: dict[str, Any], raw_answers: dict[str, Any]
) -> tuple[dict[str, Any], dict[str, Any], list[str]]:
    """Validate dynamic answers against schema, ignoring hidden conditional sections and fields."""
    answers = dict(raw_answers or {})
    cleaned: dict[str, Any] = {}
    scope_values: dict[str, Any] = {}
    errors: list[str] = []

    sections = form_schema.get("sections") or []
    for section in sections:
        if not is_section_visible(section, answers):
            continue

        for field in section.get("fields") or []:
            key = field.get("key")
            if not key:
                continue

            if not is_field_visible(field, answers):
                continue

            field_type = field.get("type", "text")
            label = field.get("label", key)
            required = bool(field.get("required", False))
            val = answers.get(key)

            if required and _is_empty_value(field_type, val):
                errors.append(f"El campo '{label}' es obligatorio.")
                continue

            if val is None or (isinstance(val, str) and val.strip() == ""):
                if field_type == "checkbox":
                    cleaned[key] = bool(val)
                continue

            if field_type == "select":
                valid_values = {opt.get("value") for opt in (field.get("options") or [])}
                if valid_values and val not in valid_values:
                    errors.append(f"Valor inválido para '{label}'.")
                    continue

            if field_type == "multiselect":
                if not isinstance(val, list):
                    errors.append(f"'{label}' debe ser una lista.")
                    continue
                valid_values = {opt.get("value") for opt in (field.get("options") or [])}
                if valid_values and any(item not in valid_values for item in val):
                    errors.append(f"Contiene opciones inválidas en '{label}'.")
                    continue

            if field_type == "number":
                try:
                    val = float(val) if "." in str(val) else int(val)
                except (TypeError, ValueError):
                    errors.append(f"'{label}' debe ser un número válido.")
                    continue

            cleaned[key] = val
            if field.get("is_scope_field"):
                scope_values[key] = val

    return cleaned, scope_values, errors
