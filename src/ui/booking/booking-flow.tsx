"use client";

import type { FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";

import { formatCurrency } from "@/src/domain/booking/value-objects";
import { publicBookingFormSchema } from "@/src/domain/booking/public-booking-validation";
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

type SlotGroupKey = "morning" | "afternoon" | "night";

type SlotGroup = {
  key: SlotGroupKey;
  label: string;
  slots: Slot[];
};


type Banner =
  | { tone: "success" | "warning" | "danger"; title: string; description: string }
  | null;

const DEFAULT_PHONE = "";
const PHONE_PLACEHOLDER = "+54 11 1234-5678";

type BookingFieldName =
  | "serviceId"
  | "date"
  | "startTime"
  | "customerName"
  | "customerPhone"
  | "customerEmail"
  | "observations";

type BookingFieldErrors = Partial<Record<BookingFieldName, string>>;

type ValidationDetails = {
  fieldErrors?: Partial<Record<BookingFieldName, string[]>>;
  formErrors?: string[];
};

type BookingApiError = {
  error?: string;
  code?: string;
  details?: ValidationDetails;
};

function getToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date());
}

function getSlotGroupKey(slot: Slot): SlotGroupKey {
  const hour = Number.parseInt(slot.startTime.slice(0, 2), 10);

  if (hour >= 18) {
    return "night";
  }

  if (hour >= 12) {
    return "afternoon";
  }

  return "morning";
}

function groupSlotsByTimeOfDay(slots: Slot[]): SlotGroup[] {
  const grouped = {
    morning: [] as Slot[],
    afternoon: [] as Slot[],
    night: [] as Slot[],
  };

  [...slots]
    .sort((left, right) => left.startTime.localeCompare(right.startTime))
    .forEach((slot) => {
      grouped[getSlotGroupKey(slot)].push(slot);
    });

  const groups: SlotGroup[] = [
    { key: "morning", label: "Mañana", slots: grouped.morning },
    { key: "afternoon", label: "Tarde", slots: grouped.afternoon },
    { key: "night", label: "Noche", slots: grouped.night },
  ];

  return groups.filter((group) => group.slots.length > 0);
}


export function BookingFlow() {
  const [services, setServices] = useState<Service[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [date, setDate] = useState(getToday());
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedTime, setSelectedTime] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState(DEFAULT_PHONE);
  const [customerEmail, setCustomerEmail] = useState("");
  const [observations, setObservations] = useState("");
  const [fieldErrors, setFieldErrors] = useState<BookingFieldErrors>({});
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

  const groupedSlots = useMemo(() => groupSlotsByTimeOfDay(slots), [slots]);

  function clearFieldError(field: BookingFieldName) {
    setFieldErrors((current) => {
      if (!current[field]) {
        return current;
      }

      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function setValidationErrors(nextErrors: BookingFieldErrors) {
    setFieldErrors(nextErrors);
  }

  function getFirstFieldError(error?: string[]) {
    return error?.[0];
  }

  function mapValidationDetails(details?: ValidationDetails) {
    const nextErrors: BookingFieldErrors = {};

    if (!details?.fieldErrors) {
      return nextErrors;
    }

    for (const [field, errors] of Object.entries(details.fieldErrors) as [
      BookingFieldName,
      string[] | undefined,
    ][]) {
      const firstError = getFirstFieldError(errors);

      if (firstError) {
        nextErrors[field] = firstError;
      }
    }

    return nextErrors;
  }

  function validateBookingForm() {
    const validation = publicBookingFormSchema.safeParse({
      serviceId: selectedServiceId,
      date,
      startTime: selectedTime,
      customerName,
      customerPhone,
      customerEmail,
      observations,
    });

    const nextErrors: BookingFieldErrors = {};

    if (!validation.success) {
      const fieldErrors = validation.error.flatten().fieldErrors;
      nextErrors.serviceId = getFirstFieldError(fieldErrors.serviceId);
      nextErrors.date = getFirstFieldError(fieldErrors.date);
      nextErrors.startTime = getFirstFieldError(fieldErrors.startTime);
      nextErrors.customerName = getFirstFieldError(fieldErrors.customerName);
      nextErrors.customerPhone = getFirstFieldError(fieldErrors.customerPhone);
      nextErrors.customerEmail = getFirstFieldError(fieldErrors.customerEmail);
      nextErrors.observations = getFirstFieldError(fieldErrors.observations);
    }

    if (!selectedService) {
      nextErrors.serviceId = "Elegí un servicio disponible.";
    }

    if (!slots.some((slot) => slot.startTime === selectedTime)) {
      nextErrors.startTime = "Elegí un horario disponible.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setValidationErrors(nextErrors);
      setBanner({
        tone: "warning",
        title: "Revisá los datos",
        description: "Hay campos obligatorios o inválidos. Mirá los mensajes marcados en rojo.",
      });
      return null;
    }

    setFieldErrors({});
    return validation.data;
  }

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

    const validated = validateBookingForm();
    if (!validated) {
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
          serviceId: validated.serviceId,
          date: validated.date,
          startTime: validated.startTime,
          customerName: validated.customerName,
          customerPhone: validated.customerPhone,
          customerEmail: validated.customerEmail,
          observations: validated.observations,
        }),
      });
      const payload = (await response.json()) as BookingApiError & {
        notification?: { status: string; message: string };
      };

      if (!response.ok) {
        if (response.status === 400 && payload.details) {
          setFieldErrors(mapValidationDetails(payload.details));
          setBanner({
            tone: "warning",
            title: "Revisá los datos",
            description:
              payload.error ?? "Hay campos obligatorios o inválidos. Corregí lo marcado en rojo.",
          });
          return;
        }

        if (response.status === 409 && payload.code === "SLOT_UNAVAILABLE") {
          setFieldErrors((current) => ({
            ...current,
            startTime: payload.error ?? "Elegí otro horario disponible.",
          }));
          setBanner({
            tone: "warning",
            title: "Horario no disponible",
            description:
              payload.error ?? "Ese horario ya no está disponible. Elegí otro y seguimos.",
          });
          return;
        }

        if (response.status === 404 && payload.code === "NOT_FOUND") {
          setFieldErrors((current) => ({
            ...current,
            serviceId: payload.error ?? "Elegí un servicio disponible.",
          }));
          setBanner({
            tone: "warning",
            title: "Servicio no disponible",
            description: payload.error ?? "Ese servicio ya no está disponible.",
          });
          return;
        }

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
      setCustomerPhone(DEFAULT_PHONE);
      setCustomerEmail("");
      setObservations("");
      setSelectedTime("");
      await refreshAvailability(validated.serviceId);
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
    <div className="stack booking-flow" id="reservar">
      <section className="section-heading">
        <div>
          <p className="eyebrow">Reserva express</p>
          <h2>Elegí servicio, fecha y horario</h2>
        </div>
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
                  onClick={() => {
                    setSelectedServiceId(service.id);
                    clearFieldError("serviceId");
                    clearFieldError("startTime");
                  }}
                >
                  <div className="stack">
                    <div>
                      <strong>{service.name}</strong>
                      <p className="muted">{service.description}</p>
                    </div>
                    <div className="appointment__meta appointment__meta--success">
                      <span>{service.durationMinutes} min</span>
                      <span>{formatCurrency(service.referencePrice)}</span>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
            {fieldErrors.serviceId ? <small className="field__error">{fieldErrors.serviceId}</small> : null}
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
                <p className="muted">No hay turnos para ese día. Probá con otra fecha.</p>
              ) : null}
              {groupedSlots.map((group) => (
                <section className="stack slot-group" key={group.key}>
                  <div className="section-heading slot-group__heading">
                    <h4>{group.label}</h4>
                    <span className="pill">{group.slots.length}</span>
                  </div>
                  <div className="slot-grid slot-grid--dense">
                    {group.slots.map((slot) => (
                      <button
                        key={slot.startsAt}
                        type="button"
                        className={`slot-button ${selectedTime === slot.startTime ? "is-active" : ""}`}
                        onClick={() => setSelectedTime(slot.startTime)}
                      >
                        <strong>{slot.startTime}</strong>
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </Card>
        </div>

        <Card>
          <div className="section-heading">
            <h3>3. Confirmá tus datos</h3>
            <span className="pill">{selectedTime || "Sin horario"}</span>
          </div>
          <form className="stack" noValidate onSubmit={handleSubmit}>
            <Field label="Nombre y apellido" required error={fieldErrors.customerName}>
              <input
                value={customerName}
                onChange={(event) => {
                  setCustomerName(event.target.value);
                  clearFieldError("customerName");
                }}
                placeholder="Juan Pérez"
                required
                aria-invalid={Boolean(fieldErrors.customerName)}
              />
            </Field>
            <Field label="Teléfono" required error={fieldErrors.customerPhone}>
              <input
                value={customerPhone}
                onChange={(event) => {
                  setCustomerPhone(event.target.value);
                  clearFieldError("customerPhone");
                }}
                placeholder={PHONE_PLACEHOLDER}
                required
                inputMode="tel"
                autoComplete="tel"
                aria-label="Teléfono"
                aria-invalid={Boolean(fieldErrors.customerPhone)}
              />
            </Field>
            <Field label="Email" required error={fieldErrors.customerEmail}>
              <input
                type="email"
                value={customerEmail}
                onChange={(event) => {
                  setCustomerEmail(event.target.value);
                  clearFieldError("customerEmail");
                }}
                placeholder="mail@ejemplo.com"
                required
                aria-invalid={Boolean(fieldErrors.customerEmail)}
              />
            </Field>
            <Field label="Observaciones" error={fieldErrors.observations}>
              <textarea
                value={observations}
                onChange={(event) => {
                  setObservations(event.target.value);
                  clearFieldError("observations");
                }}
                placeholder="Escribe aquí la información que consideres relevante para tu turno."
                rows={4}
                aria-invalid={Boolean(fieldErrors.observations)}
              />
            </Field>
            <small className="muted">
              Al agendar, estás aceptando recibir e-mails de Contacto.
            </small>
            <Card className="stack">
              <strong>Resumen</strong>
              <div className="appointment__meta">
                <span>
                  <strong>{selectedService?.name ?? "Sin servicio"}</strong>
                </span>
                <span>
                  <strong>{date || "Sin fecha"}</strong>
                </span>
                <span>
                  <strong>{selectedTime || "Sin hora"}</strong>
                </span>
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
