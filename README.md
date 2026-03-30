# BarberNow

MVP de turnos para peluquería construido con Next.js (App Router), API interna y arquitectura por capas (`domain`, `application`, `infrastructure`, `ui`).

## Qué incluye hoy

- Booking público sin registro, con teléfono y email obligatorios.
- Panel admin protegido por sesión (`/admin/login` + cookie httpOnly).
- Agenda admin: crear, reprogramar, cancelar y bloquear turnos.
- Servicios y horarios laborales configurables.
- Outbox de notificaciones con worker real (`notification_jobs`) y retries.
- Persistencia desacoplada: `memory` (dev) y `postgres` (garantías reales de claim).

## Stack

- Next.js + React + TypeScript
- Route Handlers (`app/api/**`)
- Vitest (unit/integration)
- Playwright (E2E)
- PostgreSQL opcional

## Variables de entorno

Copiá `C:\Users\Gojira\Desktop\TurnosIA\.env.example` a `.env`.

Claves importantes:

- `STORAGE_MODE=memory|postgres`
- `DATABASE_URL=...` (requerido si `postgres`)
- `ADMIN_EMAIL=zurdotarditi@gmail.com`
- `ADMIN_PASSWORD_HASH=...` (hash scrypt de contraseña admin)
- `ADMIN_SESSION_COOKIE_NAME=admin_session`
- `ADMIN_SESSION_TTL_HOURS=12`
- `SMTP_MODE=fake|smtp`
- `SMTP_FROM=...`
- `NOTIFICATION_CRON_TOKEN=...` (protege el endpoint interno de cron)
- `NOTIFICATION_WORKER_LEASE_SECONDS=30`
- `NOTIFICATION_WORKER_MAX_ATTEMPTS=3`
- `NOTIFICATION_WORKER_RETRY_BASE_SECONDS=60`
- `NOTIFICATION_WORKER_BATCH_SIZE=10`

### Credenciales de demo local

Con la configuración por defecto del repo:

- Email: `zurdotarditi@gmail.com`
- Password: `admin1234`

> Si cambiás el password, generá un nuevo hash scrypt y actualizá `ADMIN_PASSWORD_HASH`.

## Scripts

- `corepack pnpm dev` — app local
- `corepack pnpm dev:full` — app + worker de notificaciones en local
- `corepack pnpm test` — unit + integration
- `corepack pnpm test:e2e` — E2E
- `corepack pnpm seed` — schema + seed en PostgreSQL
- `corepack pnpm worker:notifications -- --once` — procesa jobs una vez
- `corepack pnpm worker:notifications` — poller continuo

## Flujo admin

1. Ir a `/admin/login`.
2. Iniciar sesión.
3. Operar agenda en `/admin`.
4. Cerrar sesión desde el botón del dashboard.

Las rutas `app/api/admin/**` requieren sesión válida.

## Flujo de notificaciones

1. Un turno encola `notification_jobs`.
2. La reserva responde sin esperar SMTP; el job queda `queued`.
3. Un worker o endpoint interno dispara `processNotificationJobs(...)`.
4. Si envía OK: `sent`.
5. Si falla transitorio o SMTP, la reserva sigue confirmada y el job queda reintentable.

### Endpoint interno para cron

- `POST /api/internal/notifications/process`
- Requiere:
  - `Authorization: Bearer <NOTIFICATION_CRON_TOKEN>`
  - o `x-notification-cron-token: <NOTIFICATION_CRON_TOKEN>`
- Procesa una pasada de la cola y devuelve el resultado del worker.

Esto sirve para Vercel Cron, GitHub Actions o cualquier scheduler externo sin depender de una sesión admin.

## Verificación local recomendada

```powershell
Set-Location C:\Users\Gojira\Desktop\TurnosIA
corepack pnpm exec tsc --noEmit
corepack pnpm test
corepack pnpm test:e2e
```

## Notas de alcance

- `memory` está pensado para desarrollo, no para garantías de concurrencia productivas.
- `postgres` es el modo con claim/lease atómico para worker.
- Esta fase no agrega MFA ni RBAC avanzado.
