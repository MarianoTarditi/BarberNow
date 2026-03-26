"use client";

import type { FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";

import { formatCurrency } from "@/src/domain/booking/value-objects";
import { Card } from "@/src/ui/shared/card";
import { Field } from "@/src/ui/shared/field";
import { StatusBanner } from "@/src/ui/shared/status-banner";

type Service = {
  id: string;
  name: string;
  description: string;
  durationMinutes: number;
  referencePrice: number;
  enabled: boolean;
};

type Slot = {
  startsAt: string;
  endsAt: string;
  startTime: string;
  endTime: string;
  label: string;
};

type Banner =
  | { tone: "success" | "warning" | "danger"; title: string; description: string }
  | null;

function getToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date());
}

export function BookingFlow() {
  const [services, setServices] = useState<Service[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [date, setDate] = useState(getToday());
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedTime, setSelectedTime] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerContact, setCustomerContact] = useState("");
  const [loadingServices, setLoadingServices] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<Banner>(null);

  useEffect(() => {
    async function loadServices() {
      setLoadingServices(true);

      try {
        const response = await fetch("/api/public/services");
        const payload = (await response.json()) as { services?: Service[]; error?: string };

        if (!response.ok) {
          throw new Error(payload.error ?? "No pude cargar servicios.");
        }

        const nextServices = payload.services ?? [];
        setServices(nextServices);
        setSelectedServiceId((current) => current || nextServices[0]?.id || "");
      } catch (error) {
        setBanner({
          tone: "danger",
          title: "No pude traer los servicios",
          description: error instanceof Error ? error.message : "Recargá e intentá otra vez.",
        });
      } finally {
        setLoadingServices(false);
      }
    }

    void loadServices();
  }, []);

  useEffect(() => {
    async function loadAvailability() {
      if (!selectedServiceId || !date) {
        return;
      }

      setLoadingSlots(true);
      setSelectedTime("");

      try {
        const params = new URLSearchParams({
          serviceId: selectedServiceId,
          date,
        });
        const response = await fetch(`/api/public/availability?${params.toString()}`);
        const payload = (await response.json()) as { slots?: Slot[]; error?: string };

        if (!response.ok) {
          throw new Error(payload.error ?? "No pude cargar horarios.");
        }

        setSlots(payload.slots ?? []);
      } catch (error) {
        setSlots([]);
        setBanner({
          tone: "danger",
          title: "No pude cargar disponibilidad",
          description: error instanceof Error ? error.message : "Probá con otra fecha.",
        });
      } finally {
        setLoadingSlots(false);
      }
    }

    void loadAvailability();
  }, [selectedServiceId, date]);

  const selectedService = useMemo(
    () => services.find((service) => service.id === selectedServiceId) ?? null,
    [services, selectedServiceId],
  );

  async function refreshAvailability(serviceId: string) {
    const params = new URLSearchParams({
      serviceId,
      date,
    });
    const response = await fetch(`/api/public/availability?${params.toString()}`);
    const payload = (await response.json()) as { slots?: Slot[] };
    setSlots(payload.slots ?? []);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedService || !selectedTime) {
      setBanner({
        tone: "warning",
        title: "Te falta elegir un slot",
        description: "Primero seleccioná servicio y horario. Después sí, cerramos la reserva.",
      });
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch("/api/public/bookings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          serviceId: selectedService.id,
          date,
          startTime: selectedTime,
          customerName,
          customerContact,
        }),
      });
      const payload = (await response.json()) as {
        notification?: { status: string; message: string };
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error ?? "No pude confirmar el turno.");
      }

      setBanner({
        tone: payload.notification?.status === "pending" ? "warning" : "success",
        title: "Turno confirmado",
        description:
          payload.notification?.message ??
          "Tu reserva ya quedó tomada. Si el mail tarda, el turno igual existe.",
      });
      setCustomerName("");
      setCustomerContact("");
      setSelectedTime("");
      await refreshAvailability(selectedService.id);
    } catch (error) {
      setBanner({
        tone: "danger",
        title: "No pude confirmar la reserva",
        description: error instanceof Error ? error.message : "Intentá de nuevo.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="stack">
      <section className="section-heading">
        <div>
          <p className="eyebrow">Reserva express</p>
          <h2>Elegí servicio, fecha y horario</h2>
        </div>
        <p className="muted">Sin registro obligatorio. Bien simple, como tiene que ser.</p>
      </section>

      {banner ? (
        <StatusBanner
          tone={banner.tone}
          title={banner.title}
          description={banner.description}
        />
      ) : null}

      <div className="grid grid--two">
        <div className="stack">
          <Card>
            <div className="section-heading">
              <h3>1. Servicio</h3>
              <span className="pill">{loadingServices ? "Cargando..." : `${services.length} disponibles`}</span>
            </div>
            <div className="stack">
              {services.map((service) => (
                <Card
                  key={service.id}
                  interactive
                  active={selectedServiceId === service.id}
                  onClick={() => setSelectedServiceId(service.id)}
                >
                  <div className="stack">
                    <div>
                      <strong>{service.name}</strong>
                      <p className="muted">{service.description}</p>
                    </div>
                    <div className="appointment__meta">
                      <span>{service.durationMinutes} min</span>
                      <span>{formatCurrency(service.referencePrice)}</span>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </Card>

          <Card>
            <div className="section-heading">
              <h3>2. Horarios</h3>
              <span className="pill">{selectedService?.name ?? "Elegí servicio"}</span>
            </div>
            <Field label="Fecha">
              <input
                type="date"
                min={getToday()}
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </Field>
            <div className="stack">
              {loadingSlots ? <p className="muted">Buscando horarios...</p> : null}
              {!loadingSlots && slots.length === 0 ? (
                <p className="muted">No hay slots para ese día. Probá con otra fecha.</p>
              ) : null}
              <div className="slot-grid">
                {slots.map((slot) => (
                  <button
                    key={slot.startsAt}
                    type="button"
                    className={`slot-button ${selectedTime === slot.startTime ? "is-active" : ""}`}
                    onClick={() => setSelectedTime(slot.startTime)}
                  >
                    <strong>{slot.startTime}</strong>
                    <small>{slot.endTime}</small>
                  </button>
                ))}
              </div>
            </div>
          </Card>
        </div>

        <Card>
          <div className="section-heading">
            <h3>3. Confirmá tus datos</h3>
            <span className="pill">{selectedTime || "Sin horario"}</span>
          </div>
          <form className="stack" onSubmit={handleSubmit}>
            <Field label="Nombre y apellido">
              <input
                value={customerName}
                onChange={(event) => setCustomerName(event.target.value)}
                placeholder="Ej: Juan Pérez"
              />
            </Field>
            <Field label="Contacto" hint="Email o WhatsApp.">
              <input
                value={customerContact}
                onChange={(event) => setCustomerContact(event.target.value)}
                placeholder="mail@ejemplo.com / +54..."
              />
            </Field>
            <Card className="stack">
              <strong>Resumen</strong>
              <div className="appointment__meta">
                <span>{selectedService?.name ?? "Sin servicio"}</span>
                <span>{date || "Sin fecha"}</span>
                <span>{selectedTime || "Sin hora"}</span>
              </div>
            </Card>
            <button className="button" type="submit" disabled={submitting}>
              {submitting ? "Confirmando..." : "Confirmar turno"}
            </button>
          </form>
        </Card>
      </div>
    </div>
  );
}
