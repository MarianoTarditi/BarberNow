import { Card } from "@/src/ui/shared/card";

export default function HomePage() {
  return (
    <div className="stack">
      <section className="hero">
        <Card className="stack">
          <p className="eyebrow">Booking MVP</p>
          <h2>Reservá tu turno sin mensajes cruzados ni doble toma.</h2>
          <p className="muted">
            BarbweNow te deja ver disponibilidad real, elegir servicio y cerrar
            la reserva en menos de un minuto.
          </p>
          <div className="actions">
            <a className="button" href="/book">
              Reservar ahora
            </a>
            <a className="button button--secondary" href="/admin">
              Abrir agenda admin
            </a>
          </div>
        </Card>

        <Card className="stack">
          <strong>Qué cubre este MVP</strong>
          <ul className="list">
            <li>Disponibilidad pública en tiempo real</li>
            <li>Reserva sin cuenta obligatoria</li>
            <li>Panel admin para crear, mover, cancelar y bloquear</li>
            <li>Servicios y horarios laborales configurables</li>
          </ul>
        </Card>
      </section>

      <div className="grid grid--three">
        <Card className="stack">
          <strong>Cliente</strong>
          <p className="muted">Ve slots válidos y confirma con nombre + contacto.</p>
        </Card>
        <Card className="stack">
          <strong>Administrador</strong>
          <p className="muted">Opera agenda, bloqueos y servicios sin solapamientos.</p>
        </Card>
        <Card className="stack">
          <strong>Operación</strong>
          <p className="muted">Notificaciones desacopladas para que el turno NO dependa del email.</p>
        </Card>
      </div>
    </div>
  );
}
