# IDIOMAR — Módulos, DER y Diccionario de Datos

**Proyecto:** CRM para Tutores de Idiomas Independientes (IDIOMAR / idiom.ar)  
**Autores:** Axel Ramos & Dmytro Cherednichenko  

> Versión Markdown de [especificacion-modulos-der-diccionario.html](especificacion-modulos-der-diccionario.html), el documento de revisión (v2). El DDL completo está en [esquema-fisico-ddl.html](esquema-fisico-ddl.html) y las decisiones de diseño en [registro-de-cambios.html](registro-de-cambios.html).

---

## 1. Listado de módulos a desarrollar

Los módulos se organizan por responsabilidad funcional, junto con los servicios de infraestructura compartidos.

### 1.1 Identity & Access Module (Módulo de Identidad y Accesos)

**Responsabilidad de Dominio:** Centraliza el registro e inicio de sesión de cuentas, la emisión y validación de tokens de sesión (JWT), la asignación de roles y las políticas de control de acceso basadas en roles (RBAC: *Tutor* y *Student*). La gestión del ciclo de vida del perfil de estudiante corresponde al módulo de Gestión de Alumnos.

* **Autenticación del MVP:** Permite registro e inicio de sesión local mediante email y contraseña hasheada (Argon2/Bcrypt), con emisión y validación de JWT. Google Identity Services (OAuth 2.0) es una integración futura, fuera del MVP; las columnas opcionales existentes conservan el punto de extensión.
<<<<<<< HEAD
* **Registro de Tutores:** La opción «Registrarse como tutor» inicia un formulario de alta local separado; al completarlo, el servidor crea la cuenta con rol `tutor` y su `tutor_profile`. El alta de estudiantes sigue realizándose mediante invitación.
=======
* **Registro de Tutores:** La opción «Registrarse como tutor» inicia un formulario de alta local separado; al completarlo, el servidor crea la cuenta con rol `tutor` y su `tutor_profile`. El alta de estudiantes sigue realizándose mediante invitación. **Control de alta de tutores:** una configuración del servidor define el modo de registro: `open` (alta libre) o `code` (alta restringida). Durante el piloto se usa `code`: el formulario exige un código de registro que el equipo entrega a cada tutor, y el servidor lo valida antes de crear la cuenta. El código es un secreto de configuración del servidor y no se almacena en la base de datos; habilitar el alta libre solo requiere cambiar la configuración. Los endpoints de registro e inicio de sesión aplican límites de frecuencia por dirección IP (*rate limiting*) para frenar intentos automatizados.
>>>>>>> origin/main
* **Cuenta sin Invitación:** Toda cuenta creada fuera del formulario de tutores recibe del servidor el rol `student`. Sin una invitación aceptada, el usuario solo ve una pantalla limitada que le indica que contacte a un tutor o solicite una invitación. No se crea `student_profiles` ni se habilita el acceso a la aplicación de alumno hasta que acepte una invitación válida. El rol por sí solo no concede acceso; ni su valor ni los controles de la interfaz sustituyen la autorización.
* **Guardias de Seguridad:** Provee *Guards* e interceptores en NestJS que validan la firma criptográfica del JWT y autorizan cada endpoint en el servidor. Las rutas de alumno requieren tanto el rol correspondiente como un `student_profile` aceptado; las rutas de tutor requieren un `tutor_profile`. Los recursos se limitan al usuario autenticado y a sus relaciones registradas.

### 1.2 Student Management Module (Módulo de Gestión de Alumnos)

**Responsabilidad de Dominio:** Administra la relación operativa entre el tutor y sus alumnos: invitación y alta, mantenimiento de su perfil académico y tarifario, y archivado o reactivación, sin sustituir la autenticación ni la autorización transversal.

* **Invitaciones y Alta:** El tutor crea una invitación con email, idioma meta y tarifa horaria, y el sistema genera un código aleatorio de un solo uso, que el tutor comparte directamente con el alumno fuera de la plataforma. Para aceptarla, una cuenta local con rol `student` debe ingresar ese código y su email normalizado debe coincidir con `invitee_email`; en el MVP no se verifica el email por correo. Así, conocer el email invitado no basta para aceptar la invitación. Las invitaciones vencen a las 48 horas; las vencidas se marcan `expired` y no se aceptan. La aceptación crea el perfil con los datos aprobados, marca la invitación como `accepted` y las demás invitaciones vigentes al mismo email como `superseded`, todo dentro de una transacción. Cada usuario puede tener un único perfil de estudiante.
* **Edición del Perfil y Tarifa:** El tutor puede mantener el idioma objetivo, nivel CEFR, objetivos de aprendizaje y tarifa del alumno en `student_profiles`. En el MVP, la moneda permanece en USD. Un cambio de tarifa se aplica solo a cargos creados posteriormente; no modifica los cargos históricos, cuyos importes se conservan en `charges` y se corrigen únicamente mediante `charge_adjustments`.
* **Archivado y Reactivación:** El tutor cambia `student_profiles.status` entre `active` y `archived`. El archivado es organizativo: retira al alumno de las listas activas del tutor, pero no bloquea nuevas clases o tareas ni cambia el acceso del alumno. No elimina el perfil ni su historial académico o financiero.
* **Borrado y Datos Personales:** Los perfiles de tutores y alumnos no se eliminan: las claves foráneas usan `ON DELETE RESTRICT`, sin distinguir entre alumnos activos y archivados. Para atender una solicitud de eliminación de datos personales (Ley 25.326), la operación `anonymizeStudent` reemplaza los datos identificables del alumno, como nombre, email (también en sus invitaciones) y credenciales, y conserva el historial financiero y sus vínculos de auditoría.
* **Acceso por Pertenencia:** El tutor administra únicamente perfiles cuyo `student_profiles.tutor_id` coincide con su identidad autenticada; cada alumno conserva acceso a su propio perfil y registros. Esta regla se aplica en todas las consultas y operaciones del backend.

### 1.3 Scheduling Module (Módulo de Gestión de Clases y Calendario)

**Responsabilidad de Dominio:** Administra el ciclo de vida completo de las sesiones pedagógicas (agendamiento, reprogramación, cancelación y ejecución), resolviendo la sincronización temporal y espacial de cada encuentro.

* **Normalización Horaria (Timezone Handling):** Al tratarse de tutorías transnacionales, almacena todos los horarios en UTC mediante el tipo nativo `TIMESTAMPTZ` de PostgreSQL, asociándolos a la zona horaria del usuario registrada bajo el estándar IANA (ej. `America/Argentina/Buenos_Aires`, `Europe/Madrid`). Esto previene desfasajes por cambio de horario de verano (*Daylight Saving Time - DST*).
* **Calendario Interno del MVP:** Las clases se programan, reprograman y consultan en el calendario de IDIOMAR. El tutor puede ingresar manualmente un enlace de videollamada en `meeting_url`. No se realizan llamadas a Google Calendar ni se generan salas Meet en el MVP.
* **Integraciones Futuras (fuera del MVP):** La sincronización con Google Calendar, la disponibilidad FreeBusy y la creación automática de enlaces Google Meet quedan postergadas. Las columnas opcionales existentes permiten incorporar estas integraciones posteriormente; la prevención de solapamientos entre clases de IDIOMAR sigue activa mediante el trigger de PostgreSQL.
* **Cancelación y Reprogramación:** Una cancelación marca la clase original como `canceled` sin eliminar ni sobrescribir la fila, y registra fecha, usuario que la solicitó y motivo informado. Reprogramar cancela la clase original y crea una nueva fila en `lessons` enlazada mediante `rescheduled_from_lesson_id`; ambas operaciones se confirman en una transacción y el vínculo debe corresponder al mismo estudiante.
* **Política de Cancelación:** Cada tutor configura un plazo de aviso para cancelaciones pagadas, con valor inicial de 24 horas. El plazo vigente al reservar se copia a la clase y se informa al estudiante. Si el estudiante cancela o reprograma cuando queda un tiempo igual o menor al plazo configurado (`canceled_at >= start_time - paid_cancellation_cutoff_hours * INTERVAL '1 hour'`), se genera un cargo equivalente al precio íntegro de la sesión (`hourly_rate × duration_minutes / 60`); si cancela o reprograma antes de ese umbral no se cobra. Las cancelaciones y reprogramaciones iniciadas por el tutor no generan cargo.
* **Prevención de Solapamientos Internos:** Antes de guardar una clase nueva o reprogramada, el trigger de PostgreSQL `trg_lessons_prevent_tutor_overlap` obtiene el tutor desde `student_profiles`, bloquea su fila en `tutor_profiles` y comprueba los intervalos de las demás clases no canceladas. Los intervalos se interpretan como `[inicio, fin)`, por lo que dos clases consecutivas sí pueden compartir el límite. Un conflicto rechaza la operación con SQLSTATE `23P01`; el backend lo traduce a HTTP `409 Conflict` para mostrar un aviso inmediato. El bloqueo serializa las reservas simultáneas del mismo tutor.
* **Alcance de Asignación:** La reasignación de estudiantes a otro tutor no forma parte del alcance de esta versión.
* **Flujo de Ejecución y Cierre:** Al finalizar una clase, el tutor registra la retroalimentación y el resumen pedagógico (`lesson_summary`). Una clase solo puede marcarse como `completed` después de su hora de fin (`start_time` + `duration_minutes`); el backend valida esta regla con la hora del servidor. La actualización de `lessons.status` a `completed` y la creación del cargo se realizan en una transacción SQL. Las cancelaciones o reprogramaciones tardías iniciadas por el estudiante también se registran transaccionalmente con un cargo `late_cancellation`; las cancelaciones y reprogramaciones del tutor no generan cargos.

### 1.4 Pedagogic Module (Módulo Pedagógico y Vocabulario)

**Responsabilidad de Dominio:** Organiza los artefactos de aprendizaje del alumno —tareas (*homework*) y vocabulario (*Glossary Deck*)— para apoyar la continuidad pedagógica entre clases.

* **Ciclo de Vida de Tareas (`homework`):**
   1. *Asignación:* El tutor crea la consigna con título, instrucciones en formato Markdown y fecha límite de entrega (`due_date`), vinculada obligatoriamente a una clase del alumno (estado inicial: `pending`).
   2. *Entrega:* El alumno ingresa la resolución en texto o adjunta enlaces externos (Google Docs/Drive), marcando la tarea como entregada (estado: `submitted`) con marca de tiempo precisa (`submitted_at`).
   3. *Corrección y Devolución:* El tutor revisa el trabajo, redacta su retroalimentación pedagógica (`teacher_feedback`) y aprueba la entrega (estado: `reviewed`, con marca de tiempo `reviewed_at`).
* **Glosario de Vocabulario (`vocabulary_items`):** Registra términos, expresiones idiomáticas y colocaciones introducidas en cada sesión, acompañados de su traducción al idioma nativo y oraciones de contexto pedagógico. El repaso es manual: el alumno revisa los términos en estado `learning`, los marca como `mastered` para retirarlos de la lista de repaso y puede devolverlos a `learning`. `review_count` registra la cantidad de repasos, pero no determina fechas ni intervalos. La repetición espaciada queda fuera del MVP.

### 1.5 Billing & Analytics Module (Módulo de Facturación y Cuenta Corriente)

**Responsabilidad de Dominio:** Controla la gestión financiera y de cuenta corriente de los alumnos mediante un modelo de doble capa: registro inmutable de transacciones y cálculo atómico de balance disponible.

* **Moneda única del MVP:** El MVP opera exclusivamente en USD. El backend normaliza el valor recibido y rechaza cualquier código distinto de `USD`; las restricciones `CHECK` de PostgreSQL aplican la misma regla en todas las columnas de moneda. Se conservan los campos de moneda y las claves compuestas como base técnica para una futura ampliación, pero los pagos multimoneda quedan fuera del MVP. Habilitarlos requerirá relajar las restricciones `CHECK` de USD y adaptar la lógica de negocio.
* **Generación Inmutable de Cargos (`charges`):** El cargo `completed_lesson` se crea al completar una clase. Si el estudiante cancela o reprograma dentro del plazo configurado, se registra en la misma transacción un cargo `late_cancellation` por el precio íntegro. Las cancelaciones y reprogramaciones iniciadas por el tutor no generan cargo. El monto original queda congelado y cada clase tiene como máximo un cargo base. Si el importe calculado es cero (alumno con tarifa de USD 0), no se crea ningún cargo: la clase se completa o cancela normalmente y sus horas completadas se contabilizan en el tablero.
* **Correcciones de Cargos (`charge_adjustments`):** Los cargos no se modifican ni eliminan. Un registro append-only con importe firmado, tipo, motivo, tutor y fecha corrige o revierte su saldo. El importe neto exigible es `charges.amount_due + SUM(charge_adjustments.amount_delta)`. Para deshacer una finalización errónea, el tutor devuelve la clase a `scheduled` y registra un ajuste negativo que lleva el saldo neto a cero en la misma transacción. Si luego se completa correctamente, un ajuste positivo restaura el importe aplicable sin insertar un segundo cargo base. Lo mismo ocurre si la clase revertida termina en una cancelación tardía del alumno: un ajuste positivo, con ese motivo y a nombre del tutor del alumno, restaura el precio íntegro. El cargo original conserva su tipo `completed_lesson`; el motivo del ajuste y el estado `canceled` de la clase reflejan lo ocurrido.
* **Reportes Opcionales de Pago (`payment_reports`):** El alumno puede reportar voluntariamente que realizó una transferencia fuera de plataforma (PayPal, Wise, transferencia bancaria local), indicando monto, moneda, canal y referencia. Este reporte queda en estado `pending` y no altera los saldos hasta que el tutor lo verifique.
<<<<<<< HEAD
* **Pagos Verificados (`payments`):** Representa el hecho financiero inmutable. Solo el tutor puede asentar un pago tras verificar el ingreso del dinero en su cuenta bancaria o billetera virtual. Puede vincularse a un reporte previo o registrarse de forma directa.
* **Asignación FIFO Estricta (`payment_allocations`):** Los fondos verificados se imputan por FIFO a los cargos más antiguos, considerando su importe neto tras ajustes. Las asignaciones actuales se recalculan transaccionalmente si un cargo cambia; los pagos verificados originales permanecen inmutables. Una clase solo se considera saldada al cubrir su importe neto completo.
* **Estado de Pago de los Cargos:** El estado no se almacena; se obtiene al comparar las imputaciones vigentes de `payment_allocations` con el importe neto del cargo. Es *Pagado* cuando lo cubren por completo y *Pendiente* en caso contrario. Un cargo puede quedar *Pagado* en la misma transacción que lo crea, si el crédito disponible del alumno alcanza, o más adelante, cuando el tutor registra un pago que permite cubrirlo por FIFO. Un cargo revertido por completo (importe neto cero) no muestra estado de pago, porque no hay importe exigible; tampoco lo muestra una clase sin cargo. El estado *Vencido* y los paquetes de clases quedan fuera del MVP: los cargos no tienen fecha de vencimiento y no se modelan paquetes.
* **Cuenta Corriente Transaccional (`student_billing_accounts`):** Al reducirse un cargo ya pagado, el flujo de facturación previsto libera asignaciones, las redistribuye por FIFO y registra cualquier remanente como `unallocated_credit`. Para serializar cambios sobre una cuenta, el diseño requiere que el servicio cree la fila si falta y la bloquee con `SELECT ... FOR UPDATE` dentro de una transacción interactiva de Prisma, antes de modificar ajustes o asignaciones. Los bloqueos se mantienen hasta el commit; las operaciones deben procesar los cargos en orden FIFO.
=======
* **Pagos Verificados (`payments`):** Representa el hecho financiero inmutable: un trigger de PostgreSQL rechaza la modificación o eliminación de sus filas. Solo el tutor puede asentar un pago tras verificar el ingreso del dinero en su cuenta bancaria o billetera virtual. Puede vincularse a un reporte previo o registrarse de forma directa.
* **Anulación de Pagos Mal Registrados (`payment_voids`):** Si el tutor registra un pago con datos erróneos, por ejemplo un monto equivocado, no lo edita: lo anula indicando el motivo y registra el pago correcto como uno nuevo. En una transacción, con la cuenta del alumno bloqueada, el servicio elimina las asignaciones financiadas por ese pago, inserta la anulación, recalcula `unallocated_credit` y vuelve a imputar por FIFO el crédito restante. Los cargos que dejan de estar cubiertos vuelven a *Pendiente*, por lo que la interfaz lo advierte antes de confirmar. La anulación es total, única por pago e irreversible; si se anuló un pago por error, el tutor lo vuelve a registrar. Un pago anulado no cuenta en el crédito del alumno ni recibe nuevas asignaciones. Si provenía de un reporte, el reporte conserva el estado `recorded` y el pago de reemplazo se registra sin vínculo a él, porque cada reporte se vincula a un único pago.
* **Asignación FIFO Estricta (`payment_allocations`):** Los fondos verificados y no anulados se imputan por FIFO a los cargos más antiguos, considerando su importe neto tras ajustes. Las asignaciones actuales se recalculan transaccionalmente si un cargo cambia; los pagos verificados originales permanecen inmutables. Una clase solo se considera saldada al cubrir su importe neto completo.
* **Estado de Pago de los Cargos:** El estado no se almacena; se obtiene al comparar las imputaciones vigentes de `payment_allocations` con el importe neto del cargo. Es *Pagado* cuando lo cubren por completo y *Pendiente* en caso contrario. Un cargo puede quedar *Pagado* en la misma transacción que lo crea, si el crédito disponible del alumno alcanza, o más adelante, cuando el tutor registra un pago que permite cubrirlo por FIFO. Un cargo revertido por completo (importe neto cero) no muestra estado de pago, porque no hay importe exigible; tampoco lo muestra una clase sin cargo. El estado *Vencido* y los paquetes de clases quedan fuera del MVP: los cargos no tienen fecha de vencimiento y no se modelan paquetes.
* **Cuenta Corriente Transaccional (`student_billing_accounts`):** Al reducirse un cargo ya pagado, el flujo de facturación previsto libera asignaciones, las redistribuye por FIFO y registra cualquier remanente como `unallocated_credit`. Para serializar cambios sobre una cuenta, el diseño requiere que el servicio cree la fila si falta y la bloquee con `SELECT ... FOR UPDATE` dentro de una transacción interactiva de Prisma, antes de modificar ajustes, anulaciones de pagos o asignaciones. Los bloqueos se mantienen hasta el commit; las operaciones deben procesar los cargos en orden FIFO.
>>>>>>> origin/main
* **Indicadores del Tablero del Tutor:** El panel muestra (1) horas dictadas en el mes: suma de `lessons.duration_minutes / 60` para clases con `status = 'completed'` y `start_time` dentro del mes; (2) cargos netos devengados en el mes: suma de `charges.amount_due` para cargos con `charged_at` en el período, neta de sus `charge_adjustments.amount_delta`; y (3) tareas pendientes de corrección: conteo de `homework` con `status = 'submitted'`. Los tres indicadores se limitan a los alumnos del tutor mediante `student_profiles.tutor_id` y se expresan en USD. El indicador financiero mide cargos devengados, no pagos cobrados: no suma `payments` ni `payment_allocations`. Se usa el neto vigente del cargo, por lo que un ajuste posterior puede modificar el total atribuido al mes de origen.

### 1.6 Servicios de Infraestructura Compartida

* **`Notification Service` (Servicio de Notificaciones):** En el MVP presenta avisos dentro de la plataforma derivados de clases, tareas y pagos existentes; no mantiene una bandeja persistente de notificaciones. El envío de emails transaccionales mediante **Resend** es una integración futura, fuera del MVP, que puede añadirse detrás de este límite de servicio.
* **`Data Access Layer` (Capa de Acceso a Datos y Persistencia con Prisma ORM):** Centraliza la definición declarativa de esquemas mediante `schema.prisma`, gestiona el pool de conexiones hacia PostgreSQL y provee tipos estáticos en tiempo de compilación con migraciones versionadas mediante `prisma migrate`. Los bloqueos definidos en triggers se ejecutan directamente en PostgreSQL. Para los bloqueos explícitos del diseño, las operaciones deben usar `$queryRaw` o `$executeRaw` con plantillas etiquetadas dentro de una transacción interactiva. Los valores deben enviarse como parámetros y los identificadores mantenerse fijos; la revisión del código debe comprobar que no se concatenen entradas ni se usen variantes `*Unsafe`.

### Pruebas Transversales

Las pruebas acompañan a los módulos y no son un módulo de negocio adicional:

<<<<<<< HEAD
* Pruebas unitarias para roles y pertenencia, invitaciones con código de un solo uso, coincidencia de email normalizado y vencimiento, archivado organizativo, tarifas futuras, tareas, cargos y reglas FIFO sobre saldos netos, incluidos ajustes y crédito no imputado.
* Pruebas de integración con PostgreSQL para transacciones de lecciones y cargos, pagos, ajustes, recálculo de asignaciones, reversiones ante fallos e integridad del calendario.
* Pruebas de concurrencia sobre operaciones simultáneas de pago y ajuste para confirmar que los bloqueos preserven asignaciones y saldos sin duplicados, sobreasignación ni pérdida de crédito.
* Pruebas end-to-end y validación interna de invitación, roles, agendamiento, cierre de lección, tareas, cargo, pago FIFO y ajustes; todos los escenarios críticos deben pasar sin defectos bloqueantes.
=======
* Pruebas unitarias para roles y pertenencia, invitaciones con código de un solo uso, coincidencia de email normalizado y vencimiento, archivado organizativo, tarifas futuras, tareas, cargos y reglas FIFO sobre saldos netos, incluidos ajustes, anulaciones de pagos y crédito no imputado.
* Pruebas de integración con PostgreSQL para transacciones de lecciones y cargos, pagos, anulaciones de pagos, ajustes, recálculo de asignaciones, reversiones ante fallos e integridad del calendario.
* Pruebas de concurrencia sobre operaciones simultáneas de pago, anulación y ajuste para confirmar que los bloqueos preserven asignaciones y saldos sin duplicados, sobreasignación ni pérdida de crédito.
* Pruebas end-to-end y validación interna de invitación, roles, agendamiento, cierre de lección, tareas, cargo, pago FIFO, anulación de pagos y ajustes; todos los escenarios críticos deben pasar sin defectos bloqueantes.
>>>>>>> origin/main

---

## 2. Diagrama Entidad-Relación (DER)

El siguiente diagrama presenta las entidades, atributos y relaciones del modelo de datos de IDIOMAR.

```mermaid
erDiagram
    USERS ||--o| STUDENT_PROFILES : "has"
    USERS ||--o| TUTOR_PROFILES : "has"
    USERS o|--o{ STUDENT_INVITATIONS : "accepts"
    TUTOR_PROFILES ||--o{ STUDENT_PROFILES : "mentors"
    TUTOR_PROFILES ||--o{ STUDENT_INVITATIONS : "issues"
    
    STUDENT_PROFILES ||--o{ LESSONS : "attends"
    USERS o|--o{ LESSONS : "cancels"
    LESSONS o|--o| LESSONS : "rescheduled from"
    
    STUDENT_PROFILES ||--o{ CHARGES : "owes"
    LESSONS ||--o| CHARGES : "creates"
    CHARGES ||--o{ CHARGE_ADJUSTMENTS : "adjusted by"
    TUTOR_PROFILES ||--o{ CHARGE_ADJUSTMENTS : "records"
    STUDENT_PROFILES ||--o{ PAYMENT_REPORTS : "may report"
    TUTOR_PROFILES o|--o{ PAYMENT_REPORTS : "resolves"
    STUDENT_PROFILES ||--o{ PAYMENTS : "has confirmed"
    TUTOR_PROFILES ||--o{ PAYMENTS : "records"
    PAYMENT_REPORTS o|--o| PAYMENTS : "may be confirmed as"
    PAYMENTS ||--o{ PAYMENT_ALLOCATIONS : "funds"
<<<<<<< HEAD
=======
    PAYMENTS ||--o| PAYMENT_VOIDS : "may be voided by"
    TUTOR_PROFILES ||--o{ PAYMENT_VOIDS : "records"
>>>>>>> origin/main
    CHARGES ||--o{ PAYMENT_ALLOCATIONS : "settled by"
    STUDENT_PROFILES ||--o{ STUDENT_BILLING_ACCOUNTS : "has currency credit"

    LESSONS ||--o{ HOMEWORK : "assigns"
    LESSONS ||--o{ VOCABULARY_ITEMS : "introduces"
    STUDENT_PROFILES ||--o{ HOMEWORK : "completes"
    STUDENT_PROFILES ||--o{ VOCABULARY_ITEMS : "learns"

    USERS {
        uuid id PK
        string email UK
        string password_hash "required for MVP local auth"
        string google_id UK "nullable, future Google sign-in"
        string auth_provider "local in MVP; google future"
        string full_name
        string role "tutor | student"
        string timezone "IANA timezone e.g. America/Argentina/Buenos_Aires"
        timestamp created_at
        timestamp updated_at
    }

    STUDENT_PROFILES {
        uuid user_id PK, FK
        uuid tutor_id FK
        string target_language
        string cefr_level "VARCHAR(2), A1 to C2"
        decimal hourly_rate "Agreed rate used for new charges"
        string currency "USD in MVP; future multi-currency"
        text learning_goals "nullable"
        string status "active | archived"
    }

    STUDENT_INVITATIONS {
        uuid id PK
        uuid tutor_id FK
        string invitee_email "normalized email"
        string code_hash UK "SHA-256 of single-use code"
        string target_language
        decimal hourly_rate
        string currency
        string status "pending | accepted | revoked | superseded | expired"
        timestamp created_at
        timestamp expires_at
        uuid accepted_by_user_id FK "nullable"
        timestamp accepted_at "nullable"
        timestamp updated_at
    }

    TUTOR_PROFILES {
        uuid user_id PK, FK
        text bio "nullable"
        decimal default_hourly_rate "nullable"
        string default_currency "USD in MVP; future multi-currency"
        text payment_instructions "e.g. PayPal email, bank IBAN, payment notes"
        text google_refresh_token "nullable; future Google Calendar integration"
        string google_calendar_id "future Google Calendar integration"
        int paid_cancellation_cutoff_hours "default 24; configurable"
    }

    CHARGES {
        uuid id PK
        uuid lesson_id FK, UK
        uuid student_id FK
        string charge_type "completed_lesson | late_cancellation"
        decimal amount_due
        string currency
        timestamp charged_at
    }

    CHARGE_ADJUSTMENTS {
        uuid id PK
        uuid charge_id FK
        string adjustment_type "correction | reversal"
        decimal amount_delta "signed"
        text reason
        uuid created_by_tutor_id FK
        timestamp created_at
    }

    PAYMENT_REPORTS {
        uuid id PK
        uuid student_id FK
        decimal reported_amount "nullable"
        string reported_currency "nullable"
        string payment_method "nullable"
        text student_note "nullable"
        string status "pending | recorded | dismissed"
        timestamp created_at
        uuid resolved_by_tutor_id FK "nullable"
        timestamp resolved_at "nullable"
        text tutor_note "nullable"
    }

    PAYMENTS {
        uuid id PK
        uuid student_id FK
        uuid payment_report_id FK, UK "nullable"
        uuid verified_by_tutor_id FK
        decimal verified_amount
        string currency
        string payment_method "nullable"
        timestamp verified_at
        text tutor_note "nullable"
    }

<<<<<<< HEAD
=======
    PAYMENT_VOIDS {
        uuid payment_id PK, FK
        text reason
        uuid voided_by_tutor_id FK
        timestamp voided_at
    }

>>>>>>> origin/main
    PAYMENT_ALLOCATIONS {
        uuid payment_id PK, FK
        uuid charge_id PK, FK
        uuid student_id FK
        string currency
        decimal amount_applied
        timestamp allocated_at
        timestamp updated_at
    }

    STUDENT_BILLING_ACCOUNTS {
        uuid student_id PK, FK
        string currency PK
        decimal unallocated_credit "transactionally maintained summary"
        timestamp updated_at
    }

    LESSONS {
        uuid id PK
        uuid student_id FK
        uuid rescheduled_from_lesson_id FK "nullable, same student"
        timestamp start_time
        int duration_minutes
        string status "scheduled | completed | canceled"
        int paid_cancellation_cutoff_hours "snapshot at booking"
        timestamp canceled_at "nullable"
        uuid canceled_by_user_id FK "nullable"
        text cancellation_reason "nullable"
        string meeting_url "manually entered external meeting URL"
        string google_event_id "nullable; future Google Calendar integration"
        text lesson_summary
        timestamp created_at
    }

    HOMEWORK {
        uuid id PK
        uuid lesson_id FK "required, same student"
        uuid student_id FK
        text title
        text instructions
        date due_date
        string status "pending | submitted | reviewed"
        text student_submission "Text or links to Google Docs/Drive"
        text teacher_feedback
        timestamp submitted_at "nullable"
        timestamp reviewed_at "nullable"
        timestamp created_at
    }

    VOCABULARY_ITEMS {
        uuid id PK
        uuid student_id FK
        uuid lesson_id FK "required, same student"
        string term
        string translation
        text context_sentence
        string category "e.g. grammar, travel, business"
        string mastery_status "new | learning | mastered"
        int review_count "default 0"
        timestamp created_at
    }
```

*Figura 1: Diagrama Entidad-Relación (DER) del modelo de datos de IDIOMAR*

---

## 3. Diccionario de Datos

Esta sección describe los tipos de datos, reglas de nulabilidad, restricciones y función de las columnas de cada entidad.

### 3.1 Tipos Enumerados y Dominios de Valores Permitidos

<<<<<<< HEAD
| Nombre del Enum / Restricción | Valores Permitidos | Descripción Funcional |
=======
Cada dominio se implementa como un tipo `ENUM` nativo de PostgreSQL con el nombre indicado, de modo que la base de datos rechaza cualquier valor fuera de la lista. Los códigos de moneda no son un `ENUM`: se almacenan como `VARCHAR(3)` con una restricción `CHECK`, que puede relajarse si se habilitan otras monedas.

| Tipo ENUM | Valores Permitidos | Descripción Funcional |
>>>>>>> origin/main
| :--- | :--- | :--- |
| `user_role` | `'tutor'`, `'student'` | Rol del usuario utilizado por los *guards* de autorización RBAC. |
| `auth_provider` | `'local'`, `'google'` | Proveedor de identidad que validó el acceso del usuario. |
| `student_status` | `'active'`, `'archived'` | Estado de gestión pedagógica del alumno (activo o archivado). |
| `student_invitation_status` | `'pending'`, `'accepted'`, `'revoked'`, `'superseded'`, `'expired'` | Estado del ciclo de vida de una invitación a un alumno. |
| `cefr_level` | `'A1'`, `'A2'`, `'B1'`, `'B2'`, `'C1'`, `'C2'` | Nivel de dominio según el Marco Común Europeo de Referencia para las lenguas. |
| `lesson_status` | `'scheduled'`, `'completed'`, `'canceled'` | Estado operativo de una sesión de clase. |
| `charge_type` | `'completed_lesson'`, `'late_cancellation'` | Origen del cargo: clase completada o cancelación/reprogramación tardía iniciada por el estudiante. |
| `charge_adjustment_type` | `'correction'`, `'reversal'` | Corrección firmada del saldo de un cargo o reversión completa. |
| `homework_status` | `'pending'`, `'submitted'`, `'reviewed'` | Progresión del ciclo pedagógico de una tarea asignada. |
| `payment_report_status` | `'pending'`, `'recorded'`, `'dismissed'` | Estado de verificación del aviso de pago emitido por el estudiante. |
| `mastery_status` | `'new'`, `'learning'`, `'mastered'` | Nivel de asimilación y retención del término en el mazo de vocabulario. |

### 3.2 Especificación Tabular de Entidades

**Regla común para los códigos de moneda:** En el MVP, los campos `tutor_profiles.default_currency`, `student_profiles.currency`, `student_invitations.currency`, `charges.currency`, `payment_reports.reported_currency`, `payments.currency`, `payment_allocations.currency` y `student_billing_accounts.currency` admiten únicamente `USD`; `reported_currency` también puede ser `NULL`. El backend normaliza el código recibido y rechaza cualquier valor distinto de `USD`, y PostgreSQL aplica la misma regla con restricciones `CHECK`. Se conservan las columnas y claves compuestas como base técnica para futuras monedas, pero la facturación multimoneda queda fuera del MVP y su habilitación requerirá relajar estas restricciones y adaptar la lógica de negocio.

#### Tabla: `users`

Centraliza las identidades del sistema. El MVP utiliza credenciales locales mediante contraseña; la federación OAuth con Google queda reservada como integración futura.

| Columna | Tipo | Nulo | Restricciones | Defecto | Descripción Funcional |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | UUID | No | PRIMARY KEY | `gen_random_uuid()` | Identificador universal único e inmutable del usuario. |
| `email` | VARCHAR(255) | No | UNIQUE | — | Correo electrónico principal; actúa como identificador de login y se normaliza de forma consistente con `student_invitations.invitee_email` para comparar invitaciones. |
| `password_hash` | VARCHAR(255) | Sí | — | `NULL` | Hash criptográfico de la clave (Argon2/Bcrypt); requerido para cuentas locales del MVP. |
| `google_id` | VARCHAR(255) | Sí | UNIQUE | `NULL` | Identificador único emitido por Google (`sub`), reservado para una futura integración de inicio de sesión. |
<<<<<<< HEAD
| `auth_provider` | VARCHAR(20) | No | CHECK ('local', 'google') | `'local'` | Mecanismo de autenticación asignado a la cuenta. |
| `full_name` | VARCHAR(150) | No | — | — | Nombre y apellido completo para visualización. |
| `role` | VARCHAR(20) | No | CHECK ('tutor', 'student') | — | Rol asignado por el servidor al registrarse: `tutor` desde el formulario de tutores y `student` en los demás casos. No acredita por sí solo la asociación de un alumno ni concede acceso sin un perfil aceptado. |
=======
| `auth_provider` | ENUM `auth_provider` | No | ENUM ('local', 'google') | `'local'` | Mecanismo de autenticación asignado a la cuenta. |
| `full_name` | VARCHAR(150) | No | — | — | Nombre y apellido completo para visualización. |
| `role` | ENUM `user_role` | No | ENUM ('tutor', 'student') | — | Rol asignado por el servidor al registrarse: `tutor` desde el formulario de tutores y `student` en los demás casos. No acredita por sí solo la asociación de un alumno ni concede acceso sin un perfil aceptado. |
>>>>>>> origin/main
| `timezone` | VARCHAR(50) | No | — | `'UTC'` | Identificador de huso horario estándar IANA (ej. `America/Argentina/Buenos_Aires`). |
| `created_at` | TIMESTAMPTZ | No | — | `CURRENT_TIMESTAMP` | Marca de tiempo UTC de creación de la cuenta. |
| `updated_at` | TIMESTAMPTZ | No | — | `CURRENT_TIMESTAMP` | Marca de tiempo UTC de última actualización de perfil. |

#### Tabla: `tutor_profiles`

Extensión de perfil que almacena las preferencias de enseñanza, tarifas base y datos de cobro. Los campos de Google Calendar se conservan para una integración futura, fuera del MVP.

| Columna | Tipo | Nulo | Restricciones | Defecto | Descripción Funcional |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `user_id` | UUID | No | PRIMARY KEY, FK -> users(id) ON DELETE RESTRICT | — | Vínculo 1:1 con la tabla `users`. |
| `bio` | TEXT | Sí | — | `NULL` | Biografía pedagógica y presentación profesional del docente. |
| `default_hourly_rate` | DECIMAL(10,2) | Sí | CHECK (>= 0) | `NULL` | Tarifa monetaria base utilizada como referencia inicial. |
| `default_currency` | VARCHAR(3) | No | Solo `USD` en el MVP | `'USD'` | Moneda base de facturación del tutor. |
| `payment_instructions` | TEXT | Sí | — | `NULL` | Datos de cobro exhibidos al estudiante (CBU/CVU, alias, PayPal, Wise). |
| `google_refresh_token` | TEXT | Sí | — | `NULL` | Reservado para la futura sincronización con Google Calendar, fuera del MVP. Si se implementa, el backend cifrará el token con AES-256-GCM y guardará aquí el sobre cifrado; la clave se administrará fuera de la base de datos mediante un gestor de secretos o KMS. La integración deberá borrar el token y solicitar reconexión ante revocación o `invalid_grant`, sin borrarlo por errores transitorios. No requiere columnas adicionales. |
| `google_calendar_id` | VARCHAR(255) | Sí | — | `'primary'` | Identificador del calendario de Google donde se sincronizarían clases en una fase futura; no se utiliza en el MVP. |
| `paid_cancellation_cutoff_hours` | SMALLINT | No | CHECK (>= 0) | `24` | Plazo de aviso en horas elegido por el tutor; se copia a cada clase al reservar para conservar la política aplicable. |

#### Tabla: `student_profiles`

Extensión de perfil que define la relación académica y contractual de cada estudiante con su tutor asignado.

| Columna | Tipo | Nulo | Restricciones | Defecto | Descripción Funcional |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `user_id` | UUID | No | PRIMARY KEY, FK -> users(id) ON DELETE RESTRICT | — | Vínculo 1:1 con la tabla `users`. |
| `tutor_id` | UUID | No | FK -> tutor_profiles(user_id) ON DELETE RESTRICT | — | Tutor independiente a cargo de la formación del alumno. |
| `target_language` | VARCHAR(50) | No | — | — | Idioma meta que el alumno está estudiando (ej. Español, Alemán). |
<<<<<<< HEAD
| `cefr_level` | VARCHAR(2) | Sí | CHECK (A1-C2) | `'A1'` | Nivel de competencia según el marco MCER. |
| `hourly_rate` | DECIMAL(10,2) | No | CHECK (>= 0) | — | Tarifa horaria pactada, base para liquidar nuevas clases. |
| `currency` | VARCHAR(3) | No | Solo `USD` en el MVP | `'USD'` | Moneda acordada en la que se devengan las clases. |
| `learning_goals` | TEXT | Sí | — | `NULL` | Objetivos pedagógicos particulares o notas docentes. |
| `status` | VARCHAR(20) | No | CHECK ('active', 'archived') | `'active'` | Permite archivar alumnos inactivos sin perder su historial contable. |
=======
| `cefr_level` | ENUM `cefr_level` | Sí | ENUM ('A1', 'A2', 'B1', 'B2', 'C1', 'C2') | `'A1'` | Nivel de competencia según el marco MCER. |
| `hourly_rate` | DECIMAL(10,2) | No | CHECK (>= 0) | — | Tarifa horaria pactada, base para liquidar nuevas clases. |
| `currency` | VARCHAR(3) | No | Solo `USD` en el MVP | `'USD'` | Moneda acordada en la que se devengan las clases. |
| `learning_goals` | TEXT | Sí | — | `NULL` | Objetivos pedagógicos particulares o notas docentes. |
| `status` | ENUM `student_status` | No | ENUM ('active', 'archived') | `'active'` | Permite archivar alumnos inactivos sin perder su historial contable. |
>>>>>>> origin/main

#### Tabla: `student_invitations`

Invitación persistente enviada por un tutor a un email específico. Puede aceptarla una cuenta local con rol `student` que ingrese el código de la invitación y cuyo email normalizado coincida con el email invitado; en el MVP no se verifica el email por correo (posible integración futura). Vence a las 48 horas de su creación. Al aceptarla, los datos académicos y tarifarios aprobados por el tutor se copian al perfil del alumno.

| Columna | Tipo | Nulo | Restricciones | Defecto | Descripción Funcional |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | UUID | No | PRIMARY KEY | `gen_random_uuid()` | Identificador único de la invitación. |
| `tutor_id` | UUID | No | FK -> tutor_profiles(user_id) ON DELETE RESTRICT | — | Tutor que crea y administra la invitación. |
| `invitee_email` | VARCHAR(255) | No | Única invitación `pending` por tutor y email | — | Dirección normalizada a la que el tutor comparte manualmente la invitación; debe coincidir con el email normalizado de la cuenta local del alumno. No se verifica por correo en el MVP. |
| `code_hash` | VARCHAR(64) | No | UNIQUE | — | Hash SHA-256 del código aleatorio de un solo uso. El código se muestra al tutor solo al crear la invitación; si se pierde, se revoca y se crea otra. |
| `target_language` | VARCHAR(50) | No | — | — | Idioma meta que se copia al perfil al aceptar la invitación. |
| `hourly_rate` | DECIMAL(10,2) | No | CHECK (>= 0) | — | Tarifa pactada y aprobada por el tutor, que se copia al perfil del alumno. |
| `currency` | VARCHAR(3) | No | Solo `USD` en el MVP | — | Moneda de la tarifa pactada, copiada al perfil al aceptar. |
<<<<<<< HEAD
| `status` | VARCHAR(20) | No | CHECK (pending, accepted, revoked, superseded, expired) | `'pending'` | Estado actual. Una invitación vencida no se puede aceptar y se marca `expired`. |
=======
| `status` | ENUM `student_invitation_status` | No | ENUM ('pending', 'accepted', 'revoked', 'superseded', 'expired') | `'pending'` | Estado actual. Una invitación vencida no se puede aceptar y se marca `expired`. |
>>>>>>> origin/main
| `created_at` | TIMESTAMPTZ | No | — | `CURRENT_TIMESTAMP` | Momento en que se crea y envía la invitación. |
| `expires_at` | TIMESTAMPTZ | No | `> created_at` | `CURRENT_TIMESTAMP + INTERVAL '48 hours'` | Fecha límite de aceptación, 48 horas después de su creación. |
| `accepted_by_user_id` | UUID | Sí | FK -> users(id) ON DELETE RESTRICT | `NULL` | Cuenta local autenticada cuyo email normalizado coincide con `invitee_email` y que aceptó la invitación con el código correcto; no requiere verificación por correo en el MVP. |
| `accepted_at` | TIMESTAMPTZ | Sí | — | `NULL` | Momento de aceptación; se registra junto con `accepted_by_user_id`. |
| `updated_at` | TIMESTAMPTZ | No | — | `CURRENT_TIMESTAMP` | Marca de tiempo UTC de la última transición de estado, actualizada por el servicio. |

#### Tabla: `lessons`

Registra las clases particulares programadas, completadas o canceladas de cada estudiante, con auditoría de cancelación y vínculo entre una clase reprogramada y su original. El tutor de la clase se obtiene del perfil asociado al estudiante.

| Columna | Tipo | Nulo | Restricciones | Defecto | Descripción Funcional |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | UUID | No | PRIMARY KEY, UNIQUE (id, student_id) | `gen_random_uuid()` | Identificador de la clase; la clave compuesta respalda los cargos, las tareas y el vocabulario. |
| `student_id` | UUID | No | FK -> student_profiles(user_id) ON DELETE RESTRICT | — | Estudiante que recibe la sesión. |
| `rescheduled_from_lesson_id` | UUID | Sí | FK -> lessons(id, student_id) ON DELETE RESTRICT, máximo una sucesora | `NULL` | Clase anterior que originó esta reserva reprogramada; debe pertenecer al mismo estudiante. |
| `start_time` | TIMESTAMPTZ | No | — | — | Fecha y hora de inicio de la clase almacenada en UTC. |
<<<<<<< HEAD
| `duration_minutes` | INT | No | CHECK IN (30,45,60,90,120) | `60` | Duración pactada de la sesión en minutos. |
| `status` | VARCHAR(20) | No | CHECK ('scheduled','completed','canceled') | `'scheduled'` | Estado operativo de la clase en el sistema. |
=======
| `duration_minutes` | INT | No | CHECK IN (30,60,90,120) | `60` | Duración pactada de la sesión en minutos. |
| `status` | ENUM `lesson_status` | No | ENUM ('scheduled', 'completed', 'canceled') | `'scheduled'` | Estado operativo de la clase en el sistema. |
>>>>>>> origin/main
| `paid_cancellation_cutoff_hours` | SMALLINT | No | CHECK (>= 0) | Copiado desde el perfil del tutor al reservar | Plazo congelado para la clase; un cambio posterior del tutor afecta solo nuevas reservas. |
| `canceled_at` | TIMESTAMPTZ | Sí | Requerido cuando `status = 'canceled'` | `NULL` | Fecha y hora UTC de cancelación. |
| `canceled_by_user_id` | UUID | Sí | FK -> users(id) ON DELETE RESTRICT; requerido cuando `status = 'canceled'` | `NULL` | Usuario que inició la cancelación. |
| `cancellation_reason` | TEXT | Sí | Requerido cuando `status = 'canceled'` | `NULL` | Motivo informado por quien cancela; una reprogramación se identifica por el vínculo de la nueva clase con su predecesora. |
| `meeting_url` | VARCHAR(500) | Sí | URL válida | `NULL` | Enlace externo ingresado manualmente por el tutor (por ejemplo, Meet o Zoom); no se genera automáticamente en el MVP. |
| `google_event_id` | VARCHAR(255) | Sí | — | `NULL` | Identificador del evento de Google Calendar, reservado para sincronización futura; no se utiliza en el MVP. |
| `lesson_summary` | TEXT | Sí | — | `NULL` | Resumen pedagógico registrado por el docente tras la clase. |
| `created_at` | TIMESTAMPTZ | No | — | `CURRENT_TIMESTAMP` | Marca de tiempo de reserva de la clase. |

**Regla de integridad de clases:** `trg_lessons_prevent_tutor_overlap` rechaza intervalos superpuestos entre clases no canceladas. Para reprogramar, se cancela la clase original con fecha, actor y motivo, y se inserta la nueva clase enlazada mediante `rescheduled_from_lesson_id` dentro de una transacción. Los campos de auditoría deben estar completos exactamente cuando el estado es `canceled`. Un conflicto de horario genera SQLSTATE `23P01`, que el backend convierte en HTTP `409 Conflict`.

#### Tabla: `homework`

Registra las consignas pedagógicas asignadas a los alumnos, su progreso de entrega y la devolución docente.

| Columna | Tipo | Nulo | Restricciones | Defecto | Descripción Funcional |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | UUID | No | PRIMARY KEY | `gen_random_uuid()` | Identificador único de la tarea. |
| `lesson_id` | UUID | No | FK -> lessons(id, student_id) ON DELETE RESTRICT | — | Clase a la que pertenece la tarea; debe ser del mismo alumno. |
| `student_id` | UUID | No | FK -> student_profiles(user_id) ON DELETE RESTRICT | — | Alumno responsable de realizar la entrega. |
| `title` | VARCHAR(200) | No | — | — | Título representativo de la consigna. |
| `instructions` | TEXT | No | — | — | Enunciado e instrucciones redactadas en Markdown. |
| `due_date` | DATE | No | — | — | Fecha límite acordada para la entrega. |
<<<<<<< HEAD
| `status` | VARCHAR(20) | No | CHECK ('pending','submitted','reviewed') | `'pending'` | Estado del ciclo de corrección de la tarea. |
=======
| `status` | ENUM `homework_status` | No | ENUM ('pending', 'submitted', 'reviewed') | `'pending'` | Estado del ciclo de corrección de la tarea. |
>>>>>>> origin/main
| `student_submission` | TEXT | Sí | — | `NULL` | Respuesta del estudiante o enlace a Google Docs/Drive. |
| `teacher_feedback` | TEXT | Sí | — | `NULL` | Devolución pedagógica y correcciones del tutor. |
| `submitted_at` | TIMESTAMPTZ | Sí | — | `NULL` | Marca de tiempo UTC de entrega del alumno. |
| `reviewed_at` | TIMESTAMPTZ | Sí | — | `NULL` | Marca de tiempo UTC de corrección docente. |
| `created_at` | TIMESTAMPTZ | No | — | `CURRENT_TIMESTAMP` | Fecha de alta de la consigna. |

#### Tabla: `vocabulary_items`

Almacena las unidades léxicas incorporadas al mazo personal de vocabulario (*Glossary Deck*) de cada estudiante.

| Columna | Tipo | Nulo | Restricciones | Defecto | Descripción Funcional |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | UUID | No | PRIMARY KEY | `gen_random_uuid()` | Identificador de la ficha de vocabulario. |
| `student_id` | UUID | No | FK -> student_profiles(user_id) ON DELETE RESTRICT | — | Alumno propietario de la ficha léxica. |
| `lesson_id` | UUID | No | FK -> lessons(id, student_id) ON DELETE RESTRICT | — | Clase donde surgió el término; debe ser del mismo alumno. |
| `term` | VARCHAR(150) | No | — | — | Palabra, colocación o expresión en idioma meta. |
| `translation` | VARCHAR(255) | No | — | — | Traducción o definición explicativa en lengua nativa. |
| `context_sentence` | TEXT | Sí | — | `NULL` | Oración de uso contextualizado del término. |
| `category` | VARCHAR(50) | Sí | — | `'General'` | Etiqueta temática (ej. `Grammar`, `Business`, `Travel`). |
<<<<<<< HEAD
| `mastery_status` | VARCHAR(20) | No | CHECK ('new','learning','mastered') | `'new'` | Nivel de asimilación del término, actualizado manualmente. |
=======
| `mastery_status` | ENUM `mastery_status` | No | ENUM ('new', 'learning', 'mastered') | `'new'` | Nivel de asimilación del término, actualizado manualmente. |
>>>>>>> origin/main
| `review_count` | INT | No | CHECK (>= 0) | `0` | Cantidad de repasos; no determina fechas ni intervalos. |
| `created_at` | TIMESTAMPTZ | No | — | `CURRENT_TIMESTAMP` | Fecha de alta de la palabra en el glosario. |

#### Tabla: `charges`

Registro inmutable del cargo generado por una clase completada o una cancelación/reprogramación tardía iniciada por el estudiante.

| Columna | Tipo | Nulo | Restricciones | Defecto | Descripción Funcional |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | UUID | No | PRIMARY KEY, UNIQUE (id, student_id, currency) | `gen_random_uuid()` | Identificador único del cargo devengado. |
| `lesson_id` | UUID | No | UNIQUE, FK -> lessons(id, student_id) ON DELETE RESTRICT | — | Relación 1:1 estricta con la clase que originó el cargo. |
<<<<<<< HEAD
| `charge_type` | VARCHAR(30) | No | CHECK ('completed_lesson','late_cancellation') | — | Indica si el cargo corresponde a una clase completada o a una cancelación/reprogramación tardía iniciada por el estudiante. |
=======
| `charge_type` | ENUM `charge_type` | No | ENUM ('completed_lesson', 'late_cancellation') | — | Indica si el cargo corresponde a una clase completada o a una cancelación/reprogramación tardía iniciada por el estudiante. |
>>>>>>> origin/main
| `student_id` | UUID | No | FK -> student_profiles(user_id) ON DELETE RESTRICT | — | Estudiante titular de la obligación de pago. |
| `amount_due` | DECIMAL(10,2) | No | CHECK (> 0) | — | Monto base inmutable del cargo; el importe neto exigible suma los ajustes registrados. |
| `currency` | VARCHAR(3) | No | Solo `USD` en el MVP | — | Moneda de facturación del cargo. |
| `charged_at` | TIMESTAMPTZ | No | — | `CURRENT_TIMESTAMP` | Marca temporal que define el orden de imputación FIFO. |

#### Tabla: `charge_adjustments`

Libro append-only de correcciones y reversiones de cargos. No modifica ni elimina el cargo base.

| Columna | Tipo | Nulo | Restricciones | Defecto | Descripción Funcional |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | UUID | No | PRIMARY KEY | `gen_random_uuid()` | Identificador inmutable del ajuste. |
| `charge_id` | UUID | No | FK -> charges(id) ON DELETE RESTRICT | — | Cargo cuyo importe neto se corrige. |
<<<<<<< HEAD
| `adjustment_type` | VARCHAR(20) | No | CHECK ('correction','reversal') | — | `reversal` anula el saldo neto vigente; `correction` aumenta o reduce el importe exigible. |
=======
| `adjustment_type` | ENUM `charge_adjustment_type` | No | ENUM ('correction', 'reversal') | — | `reversal` anula el saldo neto vigente; `correction` aumenta o reduce el importe exigible. |
>>>>>>> origin/main
| `amount_delta` | DECIMAL(10,2) | No | CHECK (<> 0); reversión negativa | — | Variación firmada sumada al cargo base. Un trigger rechaza ajustes que dejarían el importe neto por debajo de cero. |
| `reason` | TEXT | No | — | — | Motivo de auditoría, por ejemplo, finalización registrada por error o corrección de tarifa. |
| `created_by_tutor_id` | UUID | No | FK -> tutor_profiles(user_id) ON DELETE RESTRICT | — | Tutor que autorizó el ajuste. |
| `created_at` | TIMESTAMPTZ | No | — | `CURRENT_TIMESTAMP` | Fecha y hora UTC de registro. |

#### Tabla: `payment_reports`

Información voluntaria remitida por el estudiante para avisar sobre un pago efectuado por canales externos.

| Columna | Tipo | Nulo | Restricciones | Defecto | Descripción Funcional |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | UUID | No | PRIMARY KEY, UNIQUE (id, student_id) | `gen_random_uuid()` | Identificador del comprobante reportado. |
| `student_id` | UUID | No | FK -> student_profiles(user_id) ON DELETE RESTRICT | — | Alumno que declara haber realizado el pago. |
| `reported_amount` | DECIMAL(10,2) | Sí | CHECK (IS NULL OR > 0) | `NULL` | Monto dinerario declarado por el alumno. |
| `reported_currency` | VARCHAR(3) | Sí | Solo `USD` en el MVP | `NULL` | Moneda declarada por el alumno. |
| `payment_method` | VARCHAR(50) | Sí | — | `NULL` | Canal de transferencia (ej. PayPal, Banco, Wise). |
| `student_note` | VARCHAR(255) | Sí | — | `NULL` | Número de operación o nota de referencia. |
<<<<<<< HEAD
| `status` | VARCHAR(20) | No | CHECK ('pending','recorded','dismissed') | `'pending'` | Estado del comprobante en la cola docente. |
=======
| `status` | ENUM `payment_report_status` | No | ENUM ('pending', 'recorded', 'dismissed') | `'pending'` | Estado del comprobante en la cola docente. |
>>>>>>> origin/main
| `created_at` | TIMESTAMPTZ | No | — | `CURRENT_TIMESTAMP` | Fecha y hora del envío del comprobante. |
| `resolved_at` | TIMESTAMPTZ | Sí | — | `NULL` | Momento en que el tutor atendió la solicitud. |
| `resolved_by_tutor_id` | UUID | Sí | FK -> tutor_profiles(user_id) ON DELETE RESTRICT | `NULL` | Tutor que validó o desestimó el aviso. |
| `tutor_note` | VARCHAR(255) | Sí | — | `NULL` | Observación docente al resolver el reporte. |

#### Tabla: `payments`

<<<<<<< HEAD
Libro diario de fondos cuya acreditación real y efectiva ha sido confirmada por el tutor.
=======
Libro diario de fondos cuya acreditación real y efectiva ha sido confirmada por el tutor. Sus filas son inmutables: un pago mal registrado se anula en `payment_voids` y se reemplaza por uno nuevo.
>>>>>>> origin/main

| Columna | Tipo | Nulo | Restricciones | Defecto | Descripción Funcional |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | UUID | No | PRIMARY KEY, UNIQUE (id, student_id, currency) | `gen_random_uuid()` | Identificador del cobro asentado en la cuenta corriente. |
| `student_id` | UUID | No | FK -> student_profiles(user_id) ON DELETE RESTRICT | — | Estudiante titular de los fondos ingresados. |
<<<<<<< HEAD
| `payment_report_id` | UUID | Sí | UNIQUE, FK -> payment_reports(id, student_id) ON DELETE RESTRICT | `NULL` | Aviso previo verificado (nulo en cobros directos). |
=======
| `payment_report_id` | UUID | Sí | UNIQUE, FK -> payment_reports(id, student_id) ON DELETE RESTRICT | `NULL` | Aviso previo verificado (nulo en cobros directos y en el reemplazo de un pago anulado que provenía de un reporte). |
>>>>>>> origin/main
| `verified_amount` | DECIMAL(10,2) | No | CHECK (> 0) | — | Monto monetario constatado efectivamente en cuenta. |
| `currency` | VARCHAR(3) | No | Solo `USD` en el MVP | — | Moneda de acreditación de los fondos. |
| `payment_method` | VARCHAR(50) | Sí | — | `NULL` | Canal por el cual se percibió el dinero. |
| `verified_by_tutor_id` | UUID | No | FK -> tutor_profiles(user_id) ON DELETE RESTRICT | — | Tutor que certifica la recepción de los fondos. |
| `verified_at` | TIMESTAMPTZ | No | — | `CURRENT_TIMESTAMP` | Fecha oficial de percepción de los fondos. |
| `tutor_note` | VARCHAR(255) | Sí | — | `NULL` | Comentarios o notas docentes sobre la operación. |

<<<<<<< HEAD
#### Tabla: `payment_allocations`

Proyección de las imputaciones vigentes (N:M) entre pagos verificados y cargos; puede recalcularse transaccionalmente cuando un ajuste modifica el saldo exigible.
=======
#### Tabla: `payment_voids`

Registro append-only de las anulaciones de pagos registrados con datos erróneos. No modifica ni elimina el pago anulado.

| Columna | Tipo | Nulo | Restricciones | Defecto | Descripción Funcional |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `payment_id` | UUID | No | PRIMARY KEY, FK -> payments(id) ON DELETE RESTRICT | — | Pago anulado; la clave primaria impide anularlo más de una vez. |
| `reason` | TEXT | No | — | — | Motivo de auditoría, por ejemplo, monto registrado por error. |
| `voided_by_tutor_id` | UUID | No | FK -> tutor_profiles(user_id) ON DELETE RESTRICT | — | Tutor que anuló el pago. |
| `voided_at` | TIMESTAMPTZ | No | — | `CURRENT_TIMESTAMP` | Fecha y hora UTC de la anulación. |

**Regla de integridad de anulaciones:** `payments` y `payment_voids` son append-only, al igual que `charges` y `charge_adjustments`. `trg_payment_voids_validate` rechaza la anulación mientras el pago conserve asignaciones, y `trg_payment_allocations_reject_voided` rechaza asignaciones a un pago anulado. Ambos triggers bloquean la fila del pago, de modo que una anulación y una asignación simultáneas sobre el mismo pago no pueden confirmarse las dos.

#### Tabla: `payment_allocations`

Proyección de las imputaciones vigentes (N:M) entre pagos verificados no anulados y cargos; puede recalcularse transaccionalmente cuando un ajuste modifica el saldo exigible.
>>>>>>> origin/main

| Columna | Tipo | Nulo | Restricciones | Defecto | Descripción Funcional |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `payment_id` | UUID | No | PRIMARY KEY, FK -> payments(id) ON DELETE RESTRICT | — | Pago que aporta los fondos para la cancelación. |
| `charge_id` | UUID | No | PRIMARY KEY, FK -> charges(id) ON DELETE RESTRICT | — | Cargo de clase saldado por esta porción. |
| `student_id` | UUID | No | Clave foránea compuesta | — | Garantiza que el pago y el cargo correspondan al mismo alumno. |
| `currency` | VARCHAR(3) | No | Clave foránea compuesta | — | Garantiza que no se crucen monedas en la imputación. |
| `amount_applied` | DECIMAL(10,2) | No | CHECK (> 0) | — | Monto dinerario aplicado a cancelar este cargo. |
| `allocated_at` | TIMESTAMPTZ | No | — | `CURRENT_TIMESTAMP` | Fecha de asignación inicial; las modificaciones posteriores quedan marcadas en `updated_at`. |
| `updated_at` | TIMESTAMPTZ | No | — | `CURRENT_TIMESTAMP` | Última modificación de la asignación al recalcular saldos tras un ajuste. |

#### Tabla: `student_billing_accounts`

Balance operacional transaccional que almacena el crédito a favor disponible del estudiante para una moneda específica, incluidos importes liberados al corregir cargos ya pagados.

| Columna | Tipo | Nulo | Restricciones | Defecto | Descripción Funcional |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `student_id` | UUID | No | PRIMARY KEY, FK -> student_profiles(user_id) ON DELETE RESTRICT | — | Estudiante titular de este saldo en cuenta. |
| `currency` | VARCHAR(3) | No | PRIMARY KEY, solo `USD` en el MVP | — | Moneda en la que se computa el saldo disponible. |
<<<<<<< HEAD
| `unallocated_credit` | DECIMAL(10,2) | No | CHECK (>= 0) | `0.00` | Crédito no asignado, calculado como pagos verificados menos asignaciones vigentes. |
=======
| `unallocated_credit` | DECIMAL(10,2) | No | CHECK (>= 0) | `0.00` | Crédito no asignado, calculado como pagos verificados no anulados menos asignaciones vigentes. |
>>>>>>> origin/main
| `updated_at` | TIMESTAMPTZ | No | — | `CURRENT_TIMESTAMP` | Fecha y hora del último ajuste de balance. |

