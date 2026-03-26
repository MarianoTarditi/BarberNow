# Arquitectura BarbweNow MVP

## Objetivo

Entregar un sistema de turnos web mobile-first que permita:

- reservar online en menos de 1 minuto,
- operar agenda sin solapamientos,
- mantener confirmación inmediata aunque falle el canal de notificación.

## Capas

### `C:\Users\Gojira\Desktop\TurnosIA\src\domain`

- Entidades: `Service`, `Appointment`, `BlockedPeriod`, `WorkingHours`, `NotificationJob`.
- Value objects: fecha/hora con offset, slots, día de semana.
- Políticas: cálculo de slots, chequeo de solapamientos, validación de horarios.

### `C:\Users\Gojira\Desktop\TurnosIA\src\application`

- Booking público: listar servicios, disponibilidad y confirmar reserva.
- Admin: listar agenda, crear turno, reprogramar, cancelar, bloquear, editar servicios y horarios.
- Notificaciones: encolar eventos sin acoplar confirmación del turno al proveedor.

### `C:\Users\Gojira\Desktop\TurnosIA\src\infrastructure`

- `db/`: schema SQL, migrations y seed.
- `persistence/`: repositorios `memory` y `postgres`.
- `http/`: guard admin y mapping de errores.

### `C:\Users\Gojira\Desktop\TurnosIA\app`

- UI pública en `/` y `/book`.
- Panel operativo en `/admin`.
- API REST en `app/api/**`.

## Decisiones clave

1. **Next.js monolito modular**
   - Reduce overhead de despliegue y mantiene límites claros entre capas.

2. **Persistencia desacoplada**
   - `memory` permite desarrollo/QA sin infraestructura.
   - `postgres` queda listo detrás de los mismos contratos.

3. **Reserva confirmada al persistir**
   - La UI responde “turno confirmado” apenas se guarda el appointment.
   - El job de notificación se maneja aparte.

4. **Control anti-solapamiento**
   - En memoria: chequeo de overlap en repositorio.
   - En PostgreSQL: exclusión por `tstzrange` + `gist`.

## Tradeoffs

- **Ventaja**: MVP funcional rápido y testeable.
- **Costo**: el modo `memory` no reemplaza la garantía fuerte multiinstancia de PostgreSQL.
- **Seam admin**: hoy el token por header es suficiente para MVP técnico, pero NO es auth de producción.

## Próximos pasos naturales

- Worker real para `notification_jobs`.
- Auth admin robusta.
- Feriados, buffers y no-shows.
- Verificación automática de tests y flujo E2E en CI.
