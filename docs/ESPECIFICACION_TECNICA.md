# Especificación Técnica — Plataforma de Gestión de Inscripciones a Eventos

**Versión:** 1.2 (Single-tenant — Uso dedicado para la asociación)  
**Stack:** Python (FastAPI) + SQLite (local/prototipo) → PostgreSQL (producción) + React (TypeScript)  
**Alcance:** Aplicación dedicada para los eventos de la asociación (charlas, seminarios y torneos deportivos internacionales).

---

## 1. Visión General y Principios de Diseño

El sistema permite crear y administrar eventos con **formularios de inscripción dinámicos y condicionales**, adaptándose tanto a un seminario simple (pocos datos personales) como a un torneo deportivo internacional (datos personales, delegación, deporte, información de vuelos, documentación médica y comprobantes de pago).

### Principios arquitectónicos clave
1. **Backend y Frontend desacoplados:** FastAPI expone una API REST (`/api/v1`) con esquema OpenAPI automático. Esto permite conectar en el futuro múltiples clientes (web principal, app móvil de check-in, integraciones) sin reescribir la lógica de negocio.
2. **Arquitectura Single-Tenant simple:** Diseñada exclusivamente para la asociación. Se evita la complejidad de multi-organización en esta etapa; si en el futuro surge interés de terceros, se evaluará su evolución.
3. **Iteración gradual (SQLite → PostgreSQL):** El ORM (SQLAlchemy 2.0) y las migraciones (Alembic) se configuran usando tipos portables para desarrollar y probar localmente con **SQLite** (cero fricción de instalación) y pasar a **PostgreSQL** cambiando únicamente `DATABASE_URL`.
4. **Separación entre Cuenta (`User`) e Inscripción (`Registration`):** Quien se loguea puede inscribirse a sí mismo o actuar como **delegado / padre** e inscribir y editar a múltiples participantes.
5. **Medios de pago enchufables (0% comisión prioritario):** Soporte nativo para métodos manuales con comprobante (Transferencia bancaria / Alias / CBU y pago en sede para delegaciones extranjeras) y arquitectura de adaptadores (`PaymentProvider`) para sumar pasarelas online (ej. Mercado Pago).

---

## 2. Arquitectura del Sistema

```mermaid
flowchart LR
    subgraph Clients["Clientes (Desacoplados)"]
        WebApp["Frontend Web (React + TS + Vite)"]
        CheckinApp["Módulo Check-in / Futuro Móvil"]
    end

    subgraph Backend["Backend API (Python + FastAPI)"]
        API["Routers REST /api/v1"]
        Auth["Auth JWT + RBAC + Scope Engine"]
        FormEngine["Motor de Esquemas y Condiciones"]
        PayEngine["Adaptadores de Pago (Manual / MercadoPago)"]
        ExportQR["Exportador Excel (.xlsx) & Generador QR"]
        StorageAdapter["Storage Adapter (Local / S3-R2)"]
    end

    subgraph Infra["Persistencia y Servicios"]
        DB["SQLite (Dev) / PostgreSQL (Prod)"]
        Files["./storage (Dev) / Cloudflare R2 o S3 (Prod)"]
        Mail["Email Service (Console Mock / Resend / Brevo)"]
    end

    WebApp --> API
    CheckinApp --> API
    API --> Auth
    API --> FormEngine
    API --> PayEngine
    API --> ExportQR
    FormEngine --> StorageAdapter
    Auth --> DB
    FormEngine --> DB
    PayEngine --> DB
    ExportQR --> DB
    StorageAdapter --> Files
    API --> Mail
```

### Estructura de Carpetas Recomendada (Monorepo)

```text
gestion-eventos/
├── docs/
│   ├── ESPECIFICACION_FUNCIONAL.md
│   └── ESPECIFICACION_TECNICA.md
├── backend/
│   ├── alembic/                  # Migraciones de BD (compatibles SQLite y Postgres)
│   ├── app/
│   │   ├── main.py               # Entrypoint FastAPI + CORS + OpenAPI
│   │   ├── core/
│   │   │   ├── config.py         # Settings (.env: DATABASE_URL, STORAGE_MODE, MOCK_MODE)
│   │   │   ├── security.py       # Hashing Argon2/bcrypt + JWT
│   │   │   └── db.py             # Engine SQLAlchemy + tipos portables JSON/UUID
│   │   ├── models/               # Modelos SQLAlchemy
│   │   ├── schemas/              # Esquemas Pydantic (Request/Response)
│   │   ├── api/v1/               # Routers REST por dominio
│   │   ├── services/
│   │   │   ├── form_validator.py # Evaluación visible_if + validación dinámica
│   │   │   ├── permissions.py    # RBAC + validación de scope_filter
│   │   │   ├── payments/         # Interfaz PaymentProvider + manual + mercadopago
│   │   │   ├── storage.py        # LocalStorage (dev) / S3Storage (prod)
│   │   │   ├── excel_export.py   # Generación de .xlsx dinámico con openpyxl
│   │   │   ├── qr_service.py     # Generación y verificación de tokens QR
│   │   │   └── notifications.py  # Envío condicional de emails
│   │   └── seed.py               # Datos de prueba (charla + torneo internacional)
│   ├── storage/                  # Archivos subidos en entorno local (gitignored)
│   ├── tests/
│   └── pyproject.toml
└── frontend/
    ├── vite.config.ts            # Proxy /api -> http://127.0.0.1:8000 en desarrollo
    ├── src/
    │   ├── api/                  # Cliente HTTP + tipos TypeScript
    │   ├── components/
    │   │   ├── form-builder/     # Constructor estilo Google Forms (Drag & Drop de secciones/campos + condiciones minimalistas en menú ⋮)
    │   │   ├── form-renderer/    # Renderizador dinámico con visible_if a nivel sección y campo
    │   │   └── qr-scanner/       # Lector QR por cámara (html5-qrcode) + lista de asistencia filtrable
    │   ├── designs/              # Barra selectora iniciando en App Base Etapa 1 + 2 diseños alternativos (Wizard, Institucional Nikkei)
    │   ├── pages/                # Login, Eventos (redirección directa al Editor al crear), Inscripción, Mis Inscripciones, Gestión (Editor → Respuestas → Check-in)
    │   └── main.tsx
    └── package.json
```

---

## 3. Modelo de Base de Datos (Tablas y Relaciones)

> **Nota de portabilidad SQLite → PostgreSQL:**  
> * Los IDs usan `UUID` almacenado como `CHAR(36)` en SQLite y `UUID` nativo en PostgreSQL (ej. `Uuid` de SQLAlchemy 2.0).  
> * Los campos JSON usan `JSON().with_variant(JSONB(), "postgresql")`.  
> * Los estados/roles usan `Enum(..., native_enum=False)` (strings validados) para evitar migraciones complejas de tipos `ENUM` entre SQLite y Postgres.

```mermaid
erDiagram
    users ||--o{ event_role_assignments : assigned
    users ||--o{ registrations : manages

    events ||--o{ event_profiles : defines
    events ||--o{ event_role_assignments : grants
    events ||--o{ event_payment_methods : enables
    events ||--o{ registrations : receives

    event_profiles ||--o{ registrations : uses
    registrations ||--o{ uploaded_files : attaches
    registrations ||--o{ payments : has
    event_payment_methods ||--o{ payments : processes

    users {
        uuid id PK
        string email UK
        string password_hash
        string full_name
        string global_role
    }
    events {
        uuid id PK
        string title
        string slug UK
        string status
        json config_json
    }
    event_profiles {
        uuid id PK
        uuid event_id FK
        string name
        int max_capacity
        decimal price_amount
        json form_schema_json
    }
    event_role_assignments {
        uuid id PK
        uuid event_id FK
        uuid user_id FK
        string role
        json scope_filter_json
    }
    registrations {
        uuid id PK
        uuid event_id FK
        uuid profile_id FK
        uuid managed_by_user_id FK
        string participant_full_name
        string status
        json answers_json
        json scope_values_json
        string qr_token UK
        datetime checked_in_at
    }
    payments {
        uuid id PK
        uuid registration_id FK
        uuid payment_method_id FK
        string provider
        decimal amount
        string status
        uuid receipt_file_id FK
    }
```

### Detalle de Tablas

#### 3.1 `users`
| Columna | Tipo | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PK | Identificador |
| `email` | String(255) | UNIQUE, NOT NULL | Email de acceso |
| `password_hash` | String(255) | NOT NULL | Hash seguro (Argon2id / bcrypt) |
| `full_name` | String(150) | NOT NULL | Nombre completo del titular de la cuenta |
| `phone` | String(50) | NULL | Teléfono de contacto |
| `global_role` | String(20) | NOT NULL, `member` | `admin` (administrador general de la asociación) o `member` |
| `is_active` | Boolean | NOT NULL, `true` | Estado de la cuenta |
| `created_at` | DateTime(tz) | NOT NULL | Fecha de registro |

#### 3.2 `events`
| Columna | Tipo | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PK | Identificador |
| `title` | String(200) | NOT NULL | Título del evento |
| `slug` | String(100) | UNIQUE, NOT NULL | Identificador URL único |
| `description` | Text | NULL | Descripción pública |
| `location` | String(255) | NULL | Lugar / Ciudad / Sede |
| `starts_at` | DateTime(tz) | NULL | Fecha/hora de inicio del evento |
| `ends_at` | DateTime(tz) | NULL | Fecha/hora de fin del evento |
| `status` | String(20) | NOT NULL, `draft` | `draft`, `published`, `closed`, `archived` |
| `config_json` | JSON / JSONB | NOT NULL | Opciones configurables del evento (ver abajo) |
| `created_at` | DateTime(tz) | NOT NULL | Fecha de creación |

**Estructura de `events.config_json`:**
```json
{
  "max_capacity": 500,
  "registration_opens_at": "2027-01-10T00:00:00Z",
  "registration_closes_at": "2027-03-01T23:59:59Z",
  "allow_self_edit_until": "2027-03-05T23:59:59Z",
  "requires_manual_approval": true,
  "notifications_enabled": true,
  "checkin_enabled": true,
  "waitlist_enabled": false
}
```
*(Todos los límites como `max_capacity`, `registration_opens_at`, `registration_closes_at` son opcionales/`null` si no aplican).*

#### 3.3 `event_profiles`
Permite tener distintos formularios y cupos/precios dentro de un mismo evento (ej. *Atleta*, *Entrenador*, *Árbitro*, *Acompañante*). Un evento simple tiene un único perfil por defecto (ej. *"Asistente"*).

| Columna | Tipo | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PK | Identificador |
| `event_id` | UUID | FK → `events.id` | Evento al que pertenece |
| `name` | String(100) | NOT NULL | Nombre del perfil |
| `description` | Text | NULL | Descripción para el usuario |
| `max_capacity` | Integer | NULL | Cupo específico del perfil (opcional) |
| `price_amount` | Numeric(12,2) | NOT NULL, `0.00` | Arancel (`0` si es gratuito) |
| `price_currency` | String(3) | NOT NULL | Moneda (`ARS`, `PEN`, `BRL`, `USD`) |
| `form_schema_json` | JSON / JSONB | NOT NULL | Definición de secciones, campos y condiciones |
| `sort_order` | Integer | NOT NULL, `0` | Orden de visualización |

#### 3.4 `event_role_assignments`
Define permisos específicos de administración dentro de un evento, incluyendo permisos acotados por subgrupo.

| Columna | Tipo | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PK | Identificador |
| `event_id` | UUID | FK → `events.id` | Evento |
| `user_id` | UUID | FK → `users.id` | Usuario asignado |
| `role` | String(30) | NOT NULL | `event_admin`, `scoped_manager`, `finance_reviewer`, `checkin_staff` |
| `scope_filter_json` | JSON / JSONB | NULL | Filtro para `scoped_manager`, ej: `{"deporte": "futbol", "delegacion": "argentina"}` |
| `created_at` | DateTime(tz) | NOT NULL | Fecha de asignación |

#### 3.5 `registrations`
| Columna | Tipo | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PK | Identificador |
| `event_id` | UUID | FK → `events.id` | Evento |
| `profile_id` | UUID | FK → `event_profiles.id` | Perfil elegido |
| `managed_by_user_id` | UUID | FK → `users.id` | Usuario dueño de la inscripción (participante o delegado) |
| `participant_full_name` | String(150) | NOT NULL | Nombre completo (dato base para listados, Excel y QR) |
| `participant_email` | String(255) | NULL | Email del participante (si difiere del delegado) |
| `participant_doc_id` | String(50) | NULL | DNI / Pasaporte (dato base para búsquedas en check-in) |
| `status` | String(30) | NOT NULL | `draft`, `pending_payment`, `pending_approval`, `confirmed`, `rejected`, `cancelled` |
| `answers_json` | JSON / JSONB | NOT NULL, `{}` | Respuestas a los campos dinámicos del esquema |
| `scope_values_json` | JSON / JSONB | NOT NULL, `{}` | Copia normalizada de campos marcados con `is_scope_field: true` |
| `qr_token` | String(64) | UNIQUE, NULL | Token único generado al confirmar (si `checkin_enabled` es true) |
| `checked_in_at` | DateTime(tz) | NULL | Fecha/hora de acreditación |
| `checked_in_by_user_id` | UUID | FK → `users.id`, NULL | Staff que realizó el check-in |
| `created_at` | DateTime(tz) | NOT NULL | Fecha de inscripción |
| `updated_at` | DateTime(tz) | NOT NULL | Última modificación |

#### 3.6 `uploaded_files`
| Columna | Tipo | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PK | Identificador |
| `registration_id` | UUID | FK → `registrations.id`, NULL | Inscripción asociada |
| `field_key` | String(80) | NOT NULL | Campo del formulario o `payment_receipt` |
| `storage_key` | String(500) | NOT NULL | Ruta interna o clave en S3/R2 |
| `original_filename` | String(255) | NOT NULL | Nombre original del archivo |
| `mime_type` | String(100) | NOT NULL | `image/jpeg`, `image/png`, `application/pdf`, etc. |
| `size_bytes` | Integer | NOT NULL | Tamaño en bytes |
| `uploaded_by_user_id` | UUID | FK → `users.id` | Usuario que subió el archivo |
| `created_at` | DateTime(tz) | NOT NULL | Fecha de subida |

#### 3.7 `event_payment_methods`
| Columna | Tipo | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PK | Identificador |
| `event_id` | UUID | FK → `events.id` | Evento |
| `provider` | String(40) | NOT NULL | `manual_transfer`, `cash_onsite`, `mercadopago`, `pix_api`, etc. |
| `display_name` | String(100) | NOT NULL | Ej. "Transferencia Bancaria", "Pix Brasil", "Yape / Plin" |
| `is_active` | Boolean | NOT NULL, `true` | Habilitado o no para nuevas inscripciones |
| `config_json` | JSON / JSONB | NOT NULL | Datos bancarios/instrucciones (manual) o config de pasarela |

#### 3.8 `payments`
| Columna | Tipo | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PK | Identificador |
| `registration_id` | UUID | FK → `registrations.id` | Inscripción |
| `payment_method_id` | UUID | FK → `event_payment_methods.id` | Método usado |
| `provider` | String(40) | NOT NULL | Copia del proveedor al momento del pago |
| `amount` | Numeric(12,2) | NOT NULL | Monto |
| `currency` | String(3) | NOT NULL | Moneda |
| `status` | String(30) | NOT NULL | `pending`, `submitted_receipt`, `approved`, `rejected`, `refunded` |
| `external_reference` | String(150) | NULL | ID de transacción externa (Mercado Pago) o nro de operación |
| `receipt_file_id` | UUID | FK → `uploaded_files.id`, NULL | Comprobante subido en pagos manuales |
| `reviewed_by_user_id` | UUID | FK → `users.id`, NULL | Revisor que aprobó/rechazó el comprobante |
| `reviewed_at` | DateTime(tz) | NULL | Fecha de revisión |
| `notes` | Text | NULL | Observaciones (ej. motivo de rechazo) |
| `created_at` | DateTime(tz) | NOT NULL | Fecha de registro |

#### 3.9 `form_templates` *(Etapa 4 — Futuro)*
| Columna | Tipo | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PK | Identificador |
| `name` | String(150) | NOT NULL | Nombre de plantilla |
| `schema_json` | JSON / JSONB | NOT NULL | Esquema reutilizable |

---

## 4. Esquema de Formularios Dinámicos y Lógica Condicional

Cada `event_profiles.form_schema_json` almacena un JSON declarativo con `version`, `sections` y `fields`.

### 4.1 Tipos de Campos Soportados
* `text`, `textarea`, `number`, `email`, `phone`
* `date`, `datetime`
* `select` (lista desplegable única), `multiselect`, `checkbox` (booleano)
* `file` (con restricciones `accept`: `["image/jpeg", "image/png", "application/pdf"]` y `max_size_mb`)

### 4.2 Reglas Clave de Diseño
1. **Sin campos base automáticos:** Todos los campos del formulario (incluidos nombre, email, teléfono o documento) se crean manualmente en el esquema del perfil. Para facilitar los listados, el QR y el check-in, el backend extrae automáticamente un resumen (`participant_full_name`, `participant_email`, `participant_doc_id`) buscando claves estándar en `answers_json` (ej. `nombre_completo`, `nombre` + `apellido`, `email`, `dni_pasaporte`) o usando el nombre de la cuenta si no se incluyeron.
2. **Campos de segmentación (`is_scope_field: true`):**  
   Para que el permiso acotado (ej. *"encargado de Fútbol de Argentina"*) funcione sin errores por tipeo manual, cualquier campo marcado con `is_scope_field: true` debe ser de tipo `select` con opciones normalizadas (`value` + `label`). Al guardar una inscripción, el backend copia esos valores en `registrations.scope_values_json`.
3. **Condicionalidad (`visible_if`) a nivel de sección y de campo:**
   * Tanto una sección completa (`sections[].visible_if`) como un campo individual (`fields[].visible_if`) pueden declarar reglas condicionales opcionales, además de `description` opcional en las secciones.
   * Soporta `mode`: `"all"` (AND — todas las condiciones) o `"any"` (OR — al menos una) y una lista de reglas `{ "field": "<key>", "op": "eq|neq|in|is_true|is_false|not_empty", "value": ... }`.
   * **Experiencia en el Constructor (`FormBuilder.tsx`):** Inspirado en Google Forms, prioriza divulgación progresiva (tarjetas colapsadas en reposo, edición al enfocar, clave interna `key` autogenerada y oculta, reordenamiento de secciones y preguntas mediante **Drag & Drop** directo o modal *"Mover secciones"*, y configuración de `visible_if` accesible desde el menú **`⋮`** que al cerrarse se resume en un chip minimalista).
   * **Regla de validación en backend (`form_validator.py`):** Si una **sección** tiene `visible_if` y evalúa a `false`, el backend ignora **todos los campos de esa sección** (no exige `required` ni persiste respuestas residuales de sus campos). Del mismo modo, dentro de una sección visible, si un **campo** tiene `visible_if` que evalúa a `false`, no se exige `required` y su valor se omite al persistir `answers_json`.

### 4.3 Ejemplo A — Evento Simple (Charla / Seminario)

```json
{
  "version": 1,
  "sections": [
    {
      "key": "general",
      "title": "Datos de participación",
      "fields": [
        {
          "key": "institucion",
          "type": "text",
          "label": "Institución o empresa",
          "required": false
        },
        {
          "key": "modalidad",
          "type": "select",
          "label": "Modalidad de asistencia",
          "required": true,
          "options": [
            { "value": "presencial", "label": "Presencial" },
            { "value": "virtual", "label": "Virtual" }
          ]
        },
        {
          "key": "restriccion_alimentaria",
          "type": "text",
          "label": "¿Tenés alguna restricción alimentaria para el coffee break?",
          "required": false,
          "visible_if": {
            "mode": "all",
            "rules": [{ "field": "modalidad", "op": "eq", "value": "presencial" }]
          }
        }
      ]
    }
  ]
}
```

### 4.4 Ejemplo B — Evento Deportivo Internacional (con Delegación, Deporte y Vuelos)

```json
{
  "version": 1,
  "sections": [
    {
      "key": "delegacion_deporte",
      "title": "Delegación y Disciplina",
      "fields": [
        {
          "key": "delegacion",
          "type": "select",
          "label": "Delegación / País",
          "required": true,
          "is_scope_field": true,
          "options": [
            { "value": "argentina", "label": "Argentina" },
            { "value": "brasil", "label": "Brasil" },
            { "value": "peru", "label": "Perú" }
          ]
        },
        {
          "key": "deporte",
          "type": "select",
          "label": "Deporte",
          "required": true,
          "is_scope_field": true,
          "options": [
            { "value": "futbol", "label": "Fútbol" },
            { "value": "voley", "label": "Vóley" },
            { "value": "tenis_mesa", "label": "Tenis de Mesa" }
          ]
        },
        {
          "key": "posicion_futbol",
          "type": "select",
          "label": "Posición en cancha",
          "required": true,
          "visible_if": {
            "mode": "all",
            "rules": [{ "field": "deporte", "op": "eq", "value": "futbol" }]
          },
          "options": [
            { "value": "arquero", "label": "Arquero" },
            { "value": "defensor", "label": "Defensor" },
            { "value": "mediocampista", "label": "Mediocampista" },
            { "value": "delantero", "label": "Delantero" }
          ]
        }
      ]
    },
    {
      "key": "documentacion",
      "title": "Documentación requerida",
      "fields": [
        {
          "key": "foto_carnet",
          "type": "file",
          "label": "Foto carnet (para credencial)",
          "required": true,
          "accept": ["image/jpeg", "image/png"],
          "max_size_mb": 5
        },
        {
          "key": "apto_medico",
          "type": "file",
          "label": "Certificado de apto médico",
          "required": true,
          "accept": ["application/pdf", "image/jpeg", "image/png"],
          "max_size_mb": 10
        }
      ]
    },
    {
      "key": "viaje",
      "title": "Información de Traslados y Vuelos",
      "fields": [
        {
          "key": "llega_en_avion",
          "type": "checkbox",
          "label": "¿Llega en avión y requiere coordinación de traslado?",
          "required": false
        },
        {
          "key": "aerolinea_ida",
          "type": "text",
          "label": "Aerolínea (Ida)",
          "required": true,
          "visible_if": {
            "mode": "all",
            "rules": [{ "field": "llega_en_avion", "op": "is_true" }]
          }
        },
        {
          "key": "nro_vuelo_ida",
          "type": "text",
          "label": "Número de vuelo (Ida)",
          "required": true,
          "visible_if": {
            "mode": "all",
            "rules": [{ "field": "llega_en_avion", "op": "is_true" }]
          }
        },
        {
          "key": "fecha_hora_arribo",
          "type": "datetime",
          "label": "Fecha y hora estimada de arribo",
          "required": true,
          "visible_if": {
            "mode": "all",
            "rules": [{ "field": "llega_en_avion", "op": "is_true" }]
          }
        },
        {
          "key": "nro_vuelo_vuelta",
          "type": "text",
          "label": "Número de vuelo (Vuelta)",
          "required": false,
          "visible_if": {
            "mode": "all",
            "rules": [{ "field": "llega_en_avion", "op": "is_true" }]
          }
        }
      ]
    }
  ]
}
```

---

## 5. Roles, Permisos Acotados y Seguridad

### Matriz de Permisos por Evento

| Capacidad | `global_role=admin` / `event_admin` | `scoped_manager` (ej. Fútbol AR) | `finance_reviewer` | `checkin_staff` | Participante / Delegado (`managed_by_user_id`) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Configurar evento y formularios | Sí | No | No | No | No |
| Asignar roles y permisos | Sí | No | No | No | No |
| Ver inscripciones | Todas | Solo las que cumplen `scope_filter` | Todas | Todas (vista mínima) | Solo las propias / cargadas por él |
| Editar inscripciones | Todas | Solo su segmento | No | No | Solo las suyas (si fecha lo permite) |
| Aprobar / rechazar inscripción | Sí | Opcional (configurable) | No | No | No |
| Ver comprobantes y aprobar pagos | Sí | No | Sí | No | Solo su propio pago |
| Exportar Excel `.xlsx` | Todos | Solo su segmento | Reporte pagos | No | No |
| Escanear QR / Marcar check-in | Sí | No | No | Sí | No |

* **Regla de separación de rol:** Un usuario con `global_role = admin` solo administra eventos; el endpoint `POST /events/{event_id}/registrations` rechaza con `403` si un administrador intenta inscribirse.

### Lógica de evaluación para `scoped_manager`
Para que un usuario con `role = "scoped_manager"` y `scope_filter_json = {"deporte": "futbol", "delegacion": "argentina"}` pueda ver o editar una inscripción, el servicio de permisos verifica que **todas** las claves definidas en `scope_filter_json` coincidan exactamente con `registration.scope_values_json`.

### Evolución a Roles Intermedios Dinámicos (Etapa 2)
Manteniendo fijos los roles globales `member` (Participante) y `admin` (Administrador), en Etapa 2 los roles intermedios por evento pasarán a ser **dinámicos** sobre un catálogo cerrado de **permisos atómicos** evaluados en backend:
* **Catálogo de permisos (`permissions_json`):** `registrations.view`, `registrations.edit`, `registrations.review`, `payments.review`, `checkin.perform`, `export.xlsx`, `event.manage`.
* **Modelo de datos previsto:** nueva tabla `event_roles` (`id`, `event_id`, `name`, `permissions_json`) referenciada desde `event_role_assignments.event_role_id`, conservando `event_role_assignments.scope_filter_json` para restringir el alcance por valores del formulario (ej. `{"delegacion": "brasil"}`).
* **Evaluación:** el servicio `services/permissions.py` pasará a validar capacidades mediante `has_permission(db, user, event_id, permission)` + `matches_scope(...)`, ofreciendo además plantillas rápidas en el frontend para agilizar la creación de roles (ej. *Staff Puerta*, *Delegado de Delegación*, *Revisor de Pagos*).

### Seguridad de Archivos y QR
* **Archivos privados:** Nunca se sirven por ruta pública. El endpoint `GET /api/v1/files/{file_id}` verifica primero la identidad del usuario y sus permisos sobre la `registration` (o si es el dueño que la subió). En local hace `FileResponse`; en producción redirige a una **Presigned URL** de S3/R2 válida por 5 minutos.
* **QR de acreditación:** Contiene un `qr_token` aleatorio de alta entropía (ej. `secrets.token_urlsafe(32)`). Al escanearlo en `POST /api/v1/events/{event_id}/checkin`, se valida que pertenezca al evento, que la inscripción esté `confirmed` y que no haya sido acreditada previamente (devolviendo alerta visual si ya ingresó).

---

## 6. Arquitectura de Pagos (AR, PE, BR y 0% Comisión)

El módulo `services/payments/` define una interfaz base `PaymentProvider`:
* `initiate_payment(registration, payment_method, payload)`
* `submit_proof(payment, file_id, reference)` *(para métodos manuales)*
* `handle_webhook(request)` *(para pasarelas automáticas)*

### Proveedores contemplados
1. **`manual_transfer` (0% comisión — desde Etapa 1):** Configurable por evento con los datos de la cuenta de la asociación (Alias / CBU / Titular / instrucciones). El participante sube su comprobante; el `admin` o `finance_reviewer` lo aprueba desde el panel.
2. **`cash_onsite` (0% comisión — Etapa 2+):** Pensado para delegaciones extranjeras que abonan en efectivo al acreditarse en el lugar del evento.
3. **`mercadopago` (Futuro):** Usa credenciales (`access_token`) configuradas en el entorno de la asociación.

---

## 7. Diseño de Endpoints API REST (`/api/v1`)

* **Auth:** `POST /auth/register`, `POST /auth/login`, `GET /auth/me`
* **Eventos y Perfiles:**
  * `GET /events` *(público: publicados; admin: todos)*
  * `POST /events` *(solo admin)*
  * `GET /events/{event_id}`, `PATCH /events/{event_id}`
  * `GET /events/{event_id}/my-roles` *(roles asignados al usuario actual en el evento)*
  * `POST /events/{event_id}/profiles`, `PATCH /events/{event_id}/profiles/{profile_id}`
* **Inscripciones:**
  * `GET /my/registrations` *(inscripciones propias + de delegados)*
  * `POST /events/{event_id}/registrations`
  * `GET /registrations/{id}`, `PATCH /registrations/{id}`
  * `GET /registrations/{id}/qr` *(imagen PNG del QR de acreditación)*
  * `GET /events/{event_id}/registrations` *(admin / staff / scoped_manager, filtrado automático por rol)*
  * `POST /events/{event_id}/registrations/{id}/review` *(aprobar / rechazar)*
* **Archivos:** `POST /files/upload`, `GET /files/{file_id}`
* **Pagos:**
  * `GET /events/{event_id}/payment-methods`, `POST /events/{event_id}/payment-methods`
  * `POST /registrations/{id}/payments` *(iniciar o subir comprobante)*
  * `POST /payments/{payment_id}/review` *(aprobar / rechazar comprobante)*
  * `POST /webhooks/mercadopago` *(futuro)*
* **Exportación y Check-in:**
  * `GET /events/{event_id}/export/xlsx` *(respeta `scope_filter` del usuario)*
  * `POST /events/{event_id}/checkin` *(recibe `qr_token` o `registration_id`)*

---

## 8. Plan de Implementación por Etapas (Demo Local → Producción en Hosting)

Diseñado para mostrar valor completo en una demo local temprana, validar con un evento chico piloto online y escalar sin reescrituras al evento deportivo internacional.

### Etapa 1 — Demo Local Completa (SQLite + JWT + Circuito End-to-End)
* **Objetivo:** Presentar la aplicación funcionando en máquina local a los miembros de la asociación, cubriendo el circuito completo de principio a fin.
* **Autenticación y cuentas semilla (`seed.py`):**
  * Login real con **JWT** (y registro básico) con **2 cuentas pre-cargadas** para Etapa 1 (los roles intermedios *Delegado* y *Staff* se incorporarán de forma dinámica en Etapa 2):
    1. **Participante (`participante@asociacion.org`):** ve la Agenda, se inscribe, sube comprobantes y visualiza/edita sus inscripciones y su QR.
    2. **Administrador (`admin@asociacion.org`, `global_role = admin`):** permisos totales (crear eventos/formularios, revisar comprobantes, exportar Excel y realizar Check-in).
* **Funcionalidades en la Demo:**
  * **Constructor visual de formularios (Form Builder):** crear y editar campos variados (`text`, `number`, `date`, `select`, `checkbox`, `file`) y reglas condicionales `visible_if`.
  * **Formulario dinámico de inscripción:** evento de charla simple + evento deportivo internacional (con cambios condicionales por deporte y sección de vuelos) + subida de comprobante de transferencia a `./storage`.
  * **Verificación de comprobante:** vista admin para visualizar el comprobante adjunto y confirmar la inscripción.
  * **Generación de QR y Check-in en vivo:** al confirmar la inscripción se genera su QR; el usuario Staff/Admin abre la pantalla de check-in con **lector de cámara web + campo/botón de prueba para pegar o simular el QR**, confirmando la asistencia y actualizando la lista de presentes en tiempo real.
  * **Exportación a Excel (`.xlsx`):** descarga directa de la planilla con columnas dinámicas y estado de acreditación.

### Etapa 2 — Roles Intermedios Dinámicos, Reglas de Evento y Notificaciones
* **Objetivo:** Completar el modelo flexible de permisos y las reglas de negocio necesarias antes de pasar a un entorno real online.
* **Alcance:**
  * **Sistema de roles intermedios dinámicos por evento (`event_roles`):** manteniendo fijos Participante y Administrador, permitir al Admin crear roles al vuelo con permisos granulares (`registrations.view`, `registrations.edit`, `registrations.review`, `payments.review`, `checkin.perform`, `export.xlsx`, `event.manage`), plantillas rápidas y alcance acotado (`scope_filter_json`, ej. Delegado de país o encargado de disciplina) filtrando vistas, ediciones y exportación Excel.
  * Reglas opcionales por evento: cupos máximos (`max_capacity`), fechas de apertura/cierre y límite de edición para participantes/delegados.
  * Servicio de notificaciones por email (switch por evento: apagado/encendido, envío de confirmación y QR por correo).
  * Tests automatizados de backend (permisos dinámicos + scope, validación con `visible_if`, flujo de pagos y check-in).

### Etapa 3 — Piloto Online (Simulacro con Evento Chico: Charla / Seminario)
* **Objetivo:** Validar el sistema desplegado en la nube con usuarios reales en un evento de bajo riesgo (formulario simple: nombre, apellido, teléfono, email y pocos datos adicionales).
* **Infraestructura:**
  * Empaquetado con **Docker** (`Dockerfile` backend, `Dockerfile` frontend + reverse proxy Caddy/Nginx).
  * Migración de `DATABASE_URL` de SQLite a **PostgreSQL** con Alembic.
  * Almacenamiento persistente en volumen Docker o **Cloudflare R2** (para archivos privados) + backups automáticos diarios de PostgreSQL.
  * Dominio con HTTPS automático (Let's Encrypt).

### Etapa 4 — Producción Completa (Evento Deportivo Internacional y Evolución)
* **Objetivo:** Operar eventos complejos a escala real con delegaciones internacionales.
* **Alcance:**
  * Endurecimiento de seguridad, monitoreo de logs/errores y backups automatizados externos.
  * Adaptadores adicionales de pago (ej. **Mercado Pago** si se decide habilitar cobro online junto a transferencia bancaria / pago en sede).
  * Mejoras futuras priorizadas según uso: **plantillas reutilizables** (`form_templates`), **lista de espera** y **reportes específicos** (ej. grilla horaria de arribos de vuelos para logística).

---

## 9. Estrategia de Hosting y Despliegue (VPS con Docker)

Dado que el objetivo es mantener costos bajos y usar un **VPS propio con Docker** (ej. Contabo u otro proveedor económico):

* **Cómo simplificar el despliegue:** En lugar de configurar Docker, Nginx, certificados SSL y variables a mano por SSH, se recomienda instalar en el VPS una plataforma open-source de auto-hosting como **Dokploy** o **Coolify** (gratuitas). Permiten:
  * Desplegar el backend FastAPI y frontend React directamente desde Git con un clic.
  * Crear la base de datos **PostgreSQL** gestionada dentro del mismo panel.
  * Obtener certificados HTTPS automáticos y programar **backups diarios** de PostgreSQL hacia un bucket externo económico (ej. **Cloudflare R2**, que ofrece capa gratuita de 10 GB).
* **Consideraciones de proveedor VPS:**
  * **Contabo:** Muy buena relación precio/RAM/disco (~5–7 EUR/mes); al contratar, conviene elegir región **US East** (o la más cercana con menor latencia hacia Argentina) en lugar de Europa si el presupuesto en Sudamérica es ajustado.
  * **Alternativas similares:** **Hetzner Cloud** (muy estable y rápido en NVMe, ~4–5 EUR/mes) o **DigitalOcean / Vultr** (~6 USD/mes, excelente red hacia Latinoamérica).
  * **Persistencia recomendada:** Base de datos PostgreSQL en volumen Docker con backup diario externo + archivos subidos (`uploaded_files`) idealmente en **Cloudflare R2 / S3** (o volumen con respaldo externo) para no perder pasaportes ni comprobantes ante fallas de disco.

---

## 10. Temas visuales y permisos en frontend
* **Tema CNA (app base de Etapa 1):** la app base usa `CnaLayout` (`designs/CnaLayout.tsx`). El tema se aplica con la clase `.theme-cna` en `index.css`, que redefine la escala `indigo` de Tailwind a **celeste y azul marino** (`#0284C7` / `#0F2942`) sobre fondo claro `#F7FBFE` y tarjetas blancas. Logo oficial: `public/logo-cna.png` (con fallback SVG). El layout índigo anterior fue eliminado.
* **Rol en el cliente:** `GET /auth/me` y el login devuelven `staff_event_ids` (eventos donde el usuario tiene rol asignado). El frontend usa `global_role` y `staff_event_ids` para mostrar **Agenda** (participante/delegado) o **Eventos** (admin/staff) y bloquear `/events/:id/manage`.
* **Backend:** `GET /events/{id}/registrations`, `POST /events/{id}/checkin` y `GET /events/{id}/export/xlsx` responden 403 a participantes/delegados (cubierto en tests). El staff `checkin_staff` ya no puede exportar Excel.
