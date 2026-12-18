# Especificación Funcional — Plataforma de Gestión de Inscripciones a Eventos

**Versión:** 1.2 (Etapa 1 — Demo Local)  
**Estado:** Vigente (documento vivo, se actualiza con cada cambio de alcance)  
**Aplicación:** Sistema dedicado para la asociación (charlas, seminarios y torneos deportivos internacionales).

---

## 1. Propósito del Sistema

Permitir que la asociación publique eventos y reciba inscripciones online mediante **formularios configurables y dinámicos**.  
Cada evento define qué datos necesita pedir (desde una charla simple con datos personales básicos hasta un torneo internacional con delegación, deporte, apto médico y vuelos), qué medios de pago acepta (priorizando opciones sin comisión como transferencia bancaria) y cómo se valida la asistencia el día del evento (mediante credencial QR).

---

## 2. Actores y Roles del Sistema (Etapa 1)

En la versión de **Etapa 1** operan únicamente **2 roles fijos** (*Participante* y *Administrador*). Los roles intermedios dinámicos (*Staff*, *Delegados por país/disciplina*, etc.) se retomarán en **Etapa 2** (ver sección 6).

### 2.1 Participante (`member`)
* Se registra e inicia sesión con su cuenta personal.
* Se inscribe a eventos publicados desde la **Agenda** completando el formulario dinámico del perfil correspondiente.
* Sube documentación adjunta y comprobantes de pago (si el evento tiene arancel).
* Consulta el estado de sus inscripciones en **"Mis Inscripciones"**, edita sus datos (mientras esté permitido) y visualiza/descarga su **código QR** una vez confirmada la inscripción.

### 2.2 Administrador (`global_role = admin`)
* Tiene control total sobre la administración de eventos, **pero no se inscribe ni gestiona inscripciones propias en eventos** (solo administra):
  * Crea y publica eventos, define perfiles de inscripción (ej. *Atleta*, *Acompañante*) y configura medios de pago.
  * Utiliza el **Editor Visual de Formularios** para agregar/quitar secciones, campos de distintos tipos, encabezado/banner y reglas condicionales.
  * Visualiza todas las respuestas, descarga archivos adjuntos, **verifica comprobantes de pago** y aprueba o rechaza inscripciones.
  * Accede al módulo de **Check-in** y exporta el listado completo de inscriptos a **Excel (`.xlsx`)**.

---

## 3. Flujos Funcionales Principales

### 3.1 Creación, Gestión de Eventos y Construcción de Formularios (Admin — Estilo Google Forms)
1. **Apertura directa en el Editor:**
   * Al **crear un nuevo evento**, el sistema redirige inmediatamente al **Editor de formulario** de ese evento para comenzar a armar sus preguntas sin pasos intermedios.
   * Al hacer clic en **Gestionar evento** desde el listado de eventos, la pantalla que se abre por defecto es también la del **Editor de formulario**.
   * El menú de gestión del evento sigue el orden natural de trabajo: **1° Editor**, **2° Respuestas** (inscriptos y comprobantes) y **3° Check-in**.
2. En el **Editor Visual de Formularios** (con estética y flujo tipo **Google Forms** para que la transición sea inmediata y natural), el administrador trabaja sobre una columna limpia de tarjetas apiladas:
   * **Encabezado fijo del formulario:** arriba de todo aparece siempre una tarjeta de encabezado con el **título** y la **descripción** ingresados al crear el evento (editables inline) y la posibilidad de **agregar, cambiar o quitar una imagen de banner**, visible tanto en la vista previa como al inscribirse.
   * **Secciones con Drag & Drop:** Puede crear, renombrar, describir y **reordenar secciones arrastrándolas (drag & drop)** directamente desde su tirador superior de 6 puntos o mediante el modal compacto **"Mover secciones"** (igual que en Google Forms). Las preguntas también pueden reordenarse por drag & drop.
   * **Edición enfocada sin sobrecarga visual:** Las preguntas no seleccionadas se ven como una vista previa limpia; al hacer clic sobre una tarjeta se despliegan sus controles de edición inline, duplicación, interruptor de *Obligatorio* y menú **`⋮`**. La clave interna (`key`) se genera y gestiona de forma oculta/automática a partir del título.
   * **Tipos de campo soportados:** **Texto**, **Texto largo**, **Número**, **Email**, **Teléfono**, **Fecha**, **Fecha y hora**, **Selector (lista desplegable)**, **Casilla (Sí/No)** y **Archivo adjunto** (además de opción avanzada en **`⋮`** para marcar un selector como campo de segmentación).
   * **Visibilidad condicional minimalista (en secciones completas y en preguntas):** Desde el menú de tres puntos **`⋮`** de cualquier sección (*"Mostrar sección según respuestas"*) o pregunta (*"Mostrar pregunta según respuesta"*), se pueden definir **una o múltiples condiciones** combinadas con **`Y`** (todas) u **`O`** (al menos una) según respuestas previas. Al cerrar el panel de edición, la regla queda resumida en un único chip discreto (*`Visible si: ...`*) para no saturar la carga cognitiva.
3. Al guardar (o activar la **Vista previa interactiva**), el formulario aplica en tiempo real tanto la visibilidad de secciones enteras como la de preguntas individuales.

### 3.2 Inscripción Individual o por Delegado
1. El usuario inicia sesión y explora los eventos publicados.
2. Selecciona un evento y el perfil deseado (ej. *Atleta* — \$25.000 ARS, o *Asistente General* — Gratuito).
3. Completa **únicamente los campos definidos manualmente para ese formulario** (por ejemplo: nombre completo, email, DNI/pasaporte, o los que correspondan al evento). No existen campos fijos obligatorios impuestos por el sistema.
   * Las **secciones condicionales** y los **campos condicionales** aparecen y desaparecen en tiempo real según las respuestas elegidas.
   * Si hay campos de archivo (ej. *Apto médico*), sube el documento directamente.
4. Al enviar:
   * Si el evento es gratuito y no requiere aprobación manual, la inscripción queda **Confirmada** y emite su **QR** al instante.
   * Si el perfil tiene arancel, la inscripción queda **Pendiente de pago** y muestra las instrucciones de transferencia bancaria (Alias / CBU / Titular) u otro medio habilitado, permitiendo adjuntar el comprobante.
5. Si el usuario es delegado, puede volver al evento y repetir el proceso para otro deportista; todas las inscripciones quedan agrupadas en **"Mis Inscripciones"**.

### 3.3 Verificación de Comprobantes y Aprobación (Admin)
1. El participante/delegado sube el comprobante de transferencia (imagen o PDF) y opcionalmente el número de referencia. La inscripción pasa a **Pendiente de aprobación**.
2. El administrador ingresa a **Gestionar evento** → pestaña **Respuestas** (encabezado estilo *Google Forms* con contador de respuestas y botón de exportación a Excel, seguido de la tabla de inscriptos), visualiza el comprobante adjunto y presiona **Aprobar pago** (o **Rechazar** con observaciones).
3. Al aprobarse el pago, la inscripción pasa automáticamente a **Confirmada** y se genera su **código QR único**.

### 3.4 Acreditación en Vivo / Check-in por QR (Staff / Admin)
1. El día del evento, el usuario Staff o Admin abre la pestaña **Check-in** del evento.
2. Puede acreditar participantes de dos formas:
   * **Cámara web / celular:** escaneando el código QR del participante.
   * **Búsqueda en la lista:** filtrando en tiempo real por nombre, apellido o documento en la *Lista de Asistencia* y haciendo clic en **Acreditar** junto al participante confirmado.
3. El sistema valida que la inscripción pertenezca al evento, esté **Confirmada** y no haya ingresado antes (si ya ingresó, muestra una alerta indicando que ya fue acreditado).
4. La lista de asistencia y el contador de presentes se actualizan al instante.

### 3.5 Exportación a Excel (`.xlsx`)
* Desde la pestaña **Respuestas** de la gestión del evento, el administrador puede descargar un archivo **`.xlsx`** con:
  * Datos base del participante, perfil, estado de inscripción, estado de pago, si fue acreditado (check-in) y fecha/hora de ingreso.
  * Una columna por cada campo dinámico definido en los formularios del evento.

---

## 4. Cuentas de Prueba Precargadas (Demo Local — Etapa 1)

Todas las cuentas de demostración utilizan la contraseña **`demo1234`**:

| Rol | Email | Qué permite demostrar |
| :--- | :--- | :--- |
| **Participante** | `participante@asociacion.org` | Ver Agenda, inscribirse, editar su inscripción, subir comprobante y ver su QR |
| **Administrador** | `admin@asociacion.org` | Gestión de eventos, Editor de formularios, Respuestas, aprobar pagos, exportar Excel y Check-in |

---

## 5. Selector de Diseños UI (App Base + 2 Propuestas Visuales)

Para recoger opiniones de otras personas de la asociación, el sitio inicia directamente en el **Diseño Base (`App Base Etapa 1`)** y mantiene una barra superior para alternar entre la app base y **2 propuestas visuales interactivas**:

1. **Diseño 1 — Wizard Split:** Adopta la estética, colores CNA (blanco, celeste y azul marino), menú y funciones de la *App Base Etapa 1* (Agenda editorial, gestión con Editor → Respuestas → Check-in), manteniendo en el momento de inscribirse el asistente **paso a paso en pantalla dividida (Split-Screen)** con stepper vertical y vista previa de la credencial en vivo.
2. **Diseño 2 — Portal Institucional Nikkei:** Estética editorial cálida japonesa con secciones numeradas (`01`, `02`, `03`), selectores táctiles por botones/sellos para delegación y deporte, y vista de credenciales tipo Gafete Oficial de Torneo.

### Reglas de acceso por rol (todas las versiones)
* **Participante / Delegado:** solo ven la opción **Agenda** (eventos disponibles) y la inscripción, además de *Mis inscripciones*. No ven gestión de eventos, respuestas de otras personas, acreditación ni exportaciones (el backend responde 403).
* **Administrador / Staff:** ven la opción **Eventos**. El administrador accede a Editor, Respuestas y Check-in; el staff solo al Check-in de sus eventos asignados.
* En la app base, hacer clic en la tarjeta de un evento equivale a **Gestionar evento** (solo administrador).

### App Base Etapa 1 (estética CNA)
La app base de Etapa 1 adopta la identidad del Centro Nikkei Argentino: estética editorial (inspirada en el diseño Institucional Nikkei) con paleta **blanco, celeste institucional y azul marino** (más agradable, limpia y de alto contraste que el rojo) y el logo oficial del CNA en el encabezado (`frontend/public/logo-cna.png`). La versión visual anterior (índigo) fue descartada.

### Agenda de participantes
Los participantes ven la **Agenda** con formato de *Calendario Institucional — Convocatorias Abiertas* (tomada del diseño Institucional Nikkei): lista editorial numerada (01, 02, ...) con fecha, título, descripción, lugar y botón **Inscribirse**. Los administradores ven en cambio **EVENTOS** (tarjetas de gestión).

---

## 6. Evolución de Roles y Permisos Dinámicos (Etapa 2)

Para adaptarse sin cambios de código tanto a eventos simples (charlas) como a torneos deportivos internacionales con múltiples delegaciones, en **Etapa 2** se adoptará un **modelo híbrido**:

* **2 roles fijos en el sistema:**
  * **Participante:** usuario estándar que solo se inscribe a eventos, consulta/edita sus propias inscripciones y accede a su QR.
  * **Administrador:** control total sobre los eventos, formularios, inscripciones, pagos, exportación y configuración de roles.
* **Roles intermedios dinámicos (creados por el Admin por evento):**
  * En eventos simples no hace falta crear ningún rol intermedio.
  * En eventos complejos el Admin puede crear roles al vuelo (ej. *Staff de Puerta*, *Delegado Brasil*, *Coordinador Fútbol*, *Tesorería*), eligiendo de un conjunto de **permisos individuales** (ver inscriptos, editar inscripciones, aprobar/rechazar inscripciones, revisar comprobantes de pago, realizar check-in, exportar Excel, gestionar el evento).
  * **Alcance dinámico (Scope):** a cada persona asignada se le puede acotar su alcance según los campos de selección del propio formulario (ej. `Delegación = Brasil`, permitiendo que un delegado vea y edite las fichas de todos los atletas de su país, incluso si se inscribieron por cuenta propia).
  * **Plantillas rápidas:** para mantener una experiencia simple y sin carga cognitiva, el panel ofrecerá plantillas prearmadas (*Staff de acreditación*, *Delegado por país/disciplina*, *Revisor de pagos*) cuyos permisos se pueden ajustar libremente.
