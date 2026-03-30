# Arquitectura BarberNow (MVP + Fase 2 Auth/Worker)

## Objetivo

Sostener un sistema de turnos web con:

- reserva pública rápida,
- contacto público separado (`customerPhone` y `customerEmail`),
- panel admin seguro,
- notificaciones desacopladas con procesamiento confiable.

## Capas

### `C:\Users\Gojira\Desktop\TurnosIA\src\domain`

- Entidades: `Service`, `Appointment`, `BlockedPeriod`, `WorkingHours`, `AdminUser`, `AdminSession`, `NotificationJob`.
- Value objects: fecha/hora con offset, solapamientos, día de semana.
- Contratos de repositorio para agenda, auth y jobs.

### `C:\Users\Gojira\Desktop\TurnosIA\src\application`

- Booking público: disponibilidad + creación con teléfono y email obligatorios.
- Admin: gestión de agenda/servicios/horarios.
- Auth: `loginAdmin`, `getAdminSession`, `logoutAdmin`.
- Notifications: `enqueueBookingNotification`, `processNotificationJobs`.

### `C:\Users\Gojira\Desktop\TurnosIA\src\infrastructure`

- `db/`: schema + migraciones + seed.
- `persistence/`: adapters `memory` y `postgres`.
- `http/`: guard admin basado en cookie/sesión.
- `notifications/`: gateway fake/smtp.
- `workers/`: runner CLI del worker.

### `C:\Users\Gojira\Desktop\TurnosIA\app`

- UI pública: `/`.
- Alias legado público: `/book` → redirect a `/`.
- UI admin: `/admin/login`, `/admin`.
- API admin protegida: `app/api/admin/**`.

## Decisiones clave

1. **Auth admin por sesión opaca en cookie httpOnly**
   - Se reemplaza el `x-admin-token` manual.
   - Guard unificado para páginas admin y API admin.

2. **Outbox + worker DB-backed**
   - `notification_jobs` maneja estado (`queued`, `processing`, `sent`, `failed`).
   - Worker aplica claim + lease + retry + fail.

3. **Paridad explícita por modo de storage**
   - `postgres`: claim/lease atómico (garantías reales).
   - `memory`: best-effort para desarrollo.

## Flujo auth

1. `POST /api/admin/session` valida credenciales.
2. Se crea `admin_sessions` + cookie `admin_session`.
3. Guard valida cookie en `/admin` y `app/api/admin/**`.
4. `DELETE /api/admin/session` invalida sesión y limpia cookie.

## Flujo worker

1. Booking/admin encolan job en `notification_jobs`.
2. En el booking público se intenta procesar inmediatamente el job recién creado.
3. Worker reclama jobs listos (claim) para retries o procesamiento diferido.
4. Envía por gateway fake/smtp.
5. Resultado:
   - `sent` si OK
   - `queued(next_attempt_at)` si retryable
   - `failed` al agotar intentos

## Tradeoffs

- Mantener monolito simplifica operación y onboarding.
- `memory` no debe usarse para validar garantías de concurrencia en producción.
- Auth robusta suficiente para MVP; MFA/RBAC avanzado queda para fases futuras.

## Evolución recomendada

- RBAC y auditoría de acciones admin.
- métricas/alertas del worker (jobs fallidos, latencia).
- políticas de cancelación, buffers y feriados.
