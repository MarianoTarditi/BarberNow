# BarbweNow

MVP de turnos para peluquería construido sobre Next.js con App Router, API REST interna y capas separadas para dominio, aplicación e infraestructura.

## Qué incluye

- Booking público sin registro obligatorio.
- Agenda admin para crear, mover, cancelar y bloquear turnos.
- Servicios configurables con duración y precio referencial.
- Horarios laborales editables.
- Persistencia desacoplada: `memory` por defecto y `postgres` opcional.
- Outbox simple de notificaciones para que el turno no dependa del email.

## Stack

- Next.js + React + TypeScript
- Route Handlers como API REST
- Repositorios en memoria y PostgreSQL
- Vitest para unit/integration
- Playwright para E2E

## Variables de entorno

Usá `C:\Users\Gojira\Desktop\TurnosIA\.env.example` como base:

- `STORAGE_MODE=memory|postgres`
- `DATABASE_URL=...`
- `BUSINESS_TIME_OFFSET=-03:00`
- `APP_TIMEZONE=America/Argentina/Buenos_Aires`
- `SLOT_INTERVAL_MINUTES=15`
- `ADMIN_API_TOKEN=` (opcional)

## Scripts

- `npm run dev` — levanta la app
- `npm run test` — corre Vitest
- `npm run test:e2e` — corre Playwright
- `npm run seed` — si `STORAGE_MODE=postgres`, crea schema y seed inicial

## Supuestos explícitos del MVP

- Un solo recurso/profesional en agenda.
- Intervalo de slots de 15 minutos.
- Reserva pública confirmada al persistirse.
- Si la notificación falla, el turno sigue siendo válido.
- Timezone por defecto Buenos Aires (`-03:00`).

## Pendientes deliberados

- Autenticación real del panel admin: hoy existe un seam con `x-admin-token`.
- No hay worker real para despachar `notification_jobs`; sólo se encolan.
- No se modelaron feriados, buffers ni no-shows.

## Estructura

- `C:\Users\Gojira\Desktop\TurnosIA\app` — páginas y API routes.
- `C:\Users\Gojira\Desktop\TurnosIA\src\domain` — entidades, value objects y políticas.
- `C:\Users\Gojira\Desktop\TurnosIA\src\application` — casos de uso.
- `C:\Users\Gojira\Desktop\TurnosIA\src\infrastructure` — persistencia, HTTP y schema.
- `C:\Users\Gojira\Desktop\TurnosIA\src\ui` — componentes de booking/admin/shared.

## Nota importante

No ejecuté build en esta fase porque el workspace arrancó vacío y la consigna pedía explícitamente NO construir al final. La verificación quedó orientada a tests y a la próxima fase `sdd-verify`.
