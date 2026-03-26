"use client";

import type { FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";

import { DAY_OF_WEEK, formatCurrency } from "@/src/domain/booking/value-objects";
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

type Appointment = {
  id: string;
  serviceId: string;
  customerName: string;
  customerContact: string;
  startsAt: string;
  endsAt: string;
  status: "confirmed" | "cancelled";
  source: "public" | "admin";
  notificationState: string;
};

type BlockedPeriod = {
  id: string;
  startsAt: string;
  endsAt: string;
  reason: string;
};

type WorkingHours = {
  id: string;
  dayOfWeek: (typeof DAY_OF_WEEK)[number];
  startTime: string;
  endTime: string;
  enabled: boolean;
};

type AgendaPayload = {
  appointments: Appointment[];
  blockedPeriods: BlockedPeriod[];
  services: Service[];
  workingHours: WorkingHours[];
  timezone: string;
};

type Banner =
  | { tone: "success" | "warning" | "danger"; title: string; description: string }
  | null;

function getToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date());
}

function dayLabel(day: WorkingHours["dayOfWeek"]) {
  return {
    sunday: "Domingo",
    monday: "Lunes",
    tuesday: "Martes",
    wednesday: "Miércoles",
    thursday: "Jueves",
    friday: "Viernes",
    saturday: "Sábado",
  }[day];
}

export function AdminDashboard() {
  const [date, setDate] = useState(getToday());
  const [token, setToken] = useState("");
  const [agenda, setAgenda] = useState<AgendaPayload | null>(null);
  const [banner, setBanner] = useState<Banner>(null);
  const [loading, setLoading] = useState(true);
  const [workingHoursDraft, setWorkingHoursDraft] = useState<WorkingHours[]>([]);

  const [customerName, setCustomerName] = useState("");
  const [customerContact, setCustomerContact] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [blockStart, setBlockStart] = useState("13:00");
  const [blockEnd, setBlockEnd] = useState("14:00");
  const [blockReason, setBlockReason] = useState("Almuerzo / pausa");
  const [newService, setNewService] = useState({
    id: "",
    name: "",
    description: "",
    durationMinutes: 45,
    referencePrice: 12000,
    enabled: true,
  });

  async function fetchAgenda() {
    setLoading(true);

    try {
      const response = await fetch(`/api/admin/appointments?date=${date}`, {
        headers: token ? { "x-admin-token": token } : {},
      });
      const payload = (await response.json()) as AgendaPayload & { error?: string };

      if (!response.ok) {
        throw new Error(payload.error ?? "No pude cargar la agenda.");
      }

      setAgenda(payload);
      setWorkingHoursDraft(payload.workingHours);
      setServiceId((current) => current || payload.services[0]?.id || "");
    } catch (error) {
      setBanner({
        tone: "danger",
        title: "No pude cargar la agenda",
        description: error instanceof Error ? error.message : "Probá recargando.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchAgenda();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  const servicesById = useMemo(
    () => Object.fromEntries((agenda?.services ?? []).map((service) => [service.id, service])),
    [agenda?.services],
  );

  async function requestJson(url: string, init?: RequestInit) {
    const response = await fetch(url, {
      ...init,
      headers: {
        ...(init?.headers ?? {}),
        ...(token ? { "x-admin-token": token } : {}),
      },
    });
    const payload = (await response.json()) as { error?: string };

    if (!response.ok) {
      throw new Error(payload.error ?? "Operación inválida.");
    }

    return payload;
  }

  async function handleCreateAppointment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      await requestJson("/api/admin/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId,
          date,
          startTime,
          customerName,
          customerContact,
        }),
      });
      setCustomerName("");
      setCustomerContact("");
      setBanner({
        tone: "success",
        title: "Turno creado",
        description: "La agenda se actualizó sin solapamientos.",
      });
      await fetchAgenda();
    } catch (error) {
      setBanner({
        tone: "danger",
        title: "No pude crear el turno",
        description: error instanceof Error ? error.message : "Intentá de nuevo.",
      });
    }
  }

  async function handleCancel(appointmentId: string) {
    try {
      await requestJson(`/api/admin/appointments/${appointmentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      });
      setBanner({
        tone: "warning",
        title: "Turno cancelado",
        description: "El slot volvió a quedar libre.",
      });
      await fetchAgenda();
    } catch (error) {
      setBanner({
        tone: "danger",
        title: "No pude cancelar",
        description: error instanceof Error ? error.message : "Intentá de nuevo.",
      });
    }
  }

  async function handleReschedule(appointmentId: string, newStartTime: string) {
    try {
      await requestJson(`/api/admin/appointments/${appointmentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reschedule",
          date,
          startTime: newStartTime,
        }),
      });
      setBanner({
        tone: "success",
        title: "Turno reprogramado",
        description: "La agenda quedó consistente.",
      });
      await fetchAgenda();
    } catch (error) {
      setBanner({
        tone: "danger",
        title: "No pude reprogramar",
        description: error instanceof Error ? error.message : "Intentá de nuevo.",
      });
    }
  }

  async function handleCreateBlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      await requestJson("/api/admin/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          startTime: blockStart,
          endTime: blockEnd,
          reason: blockReason,
        }),
      });
      setBanner({
        tone: "success",
        title: "Bloqueo creado",
        description: "Ese rango ya no se ofrece al público.",
      });
      await fetchAgenda();
    } catch (error) {
      setBanner({
        tone: "danger",
        title: "No pude bloquear ese rango",
        description: error instanceof Error ? error.message : "Intentá con otro horario.",
      });
    }
  }

  async function handleSaveWorkingHours() {
    try {
      await requestJson("/api/admin/settings/working-hours", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: workingHoursDraft }),
      });
      setBanner({
        tone: "success",
        title: "Horarios guardados",
        description: "La disponibilidad pública ya usa esta grilla.",
      });
      await fetchAgenda();
    } catch (error) {
      setBanner({
        tone: "danger",
        title: "No pude guardar horarios",
        description: error instanceof Error ? error.message : "Revisá los rangos.",
      });
    }
  }

  async function handleSaveService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      const targetId = newService.id.trim() || "nuevo";
      await requestJson(`/api/admin/services/${targetId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newService.name,
          description: newService.description,
          durationMinutes: Number(newService.durationMinutes),
          referencePrice: Number(newService.referencePrice),
          enabled: newService.enabled,
        }),
      });
      setNewService({
        id: "",
        name: "",
        description: "",
        durationMinutes: 45,
        referencePrice: 12000,
        enabled: true,
      });
      setBanner({
        tone: "success",
        title: "Servicio guardado",
        description: "La oferta pública quedó actualizada.",
      });
      await fetchAgenda();
    } catch (error) {
      setBanner({
        tone: "danger",
        title: "No pude guardar el servicio",
        description: error instanceof Error ? error.message : "Intentá de nuevo.",
      });
    }
  }

  return (
    <div className="stack">
      <section className="section-heading">
        <div>
          <p className="eyebrow">Panel operativo</p>
          <h2>Agenda del día</h2>
        </div>
        <div className="inline-form">
          <Field label="Fecha">
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </Field>
          <Field label="Token admin" hint="Si ADMIN_API_TOKEN está vacío, no hace falta.">
            <input
              value={token}
              onChange={(event) => setToken(event.target.value)}
              placeholder="x-admin-token"
            />
          </Field>
          <button className="button button--secondary" type="button" onClick={() => void fetchAgenda()}>
            Recargar
          </button>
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
              <h3>Turnos confirmados</h3>
              <span className="pill">{agenda?.appointments.length ?? 0}</span>
            </div>
            {loading ? <p className="muted">Cargando agenda...</p> : null}
            <ul className="list">
              {(agenda?.appointments ?? []).map((appointment) => {
                const service = servicesById[appointment.serviceId];
                const timeValue = appointment.startsAt.slice(11, 16);

                return (
                  <li key={appointment.id} className="appointment">
                    <div className="stack">
                      <strong>{appointment.customerName}</strong>
                      <div className="appointment__meta">
                        <span>{service?.name ?? appointment.serviceId}</span>
                        <span>{timeValue}</span>
                        <span>{appointment.customerContact}</span>
                        <span>{appointment.source}</span>
                        <span>{appointment.notificationState}</span>
                      </div>
                    </div>
                    <div className="inline-form">
                      <input
                        type="time"
                        defaultValue={timeValue}
                        onBlur={(event) => {
                          const value = event.target.value;
                          if (value && value !== timeValue) {
                            void handleReschedule(appointment.id, value);
                          }
                        }}
                      />
                      <button
                        className="button button--danger"
                        type="button"
                        onClick={() => void handleCancel(appointment.id)}
                      >
                        Cancelar
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card>
            <div className="section-heading">
              <h3>Bloqueos del día</h3>
              <span className="pill">{agenda?.blockedPeriods.length ?? 0}</span>
            </div>
            <ul className="list">
              {(agenda?.blockedPeriods ?? []).map((block) => (
                <li key={block.id} className="appointment">
                  <strong>{block.reason}</strong>
                  <div className="appointment__meta">
                    <span>{block.startsAt.slice(11, 16)}</span>
                    <span>{block.endsAt.slice(11, 16)}</span>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="stack">
          <Card>
            <div className="section-heading">
              <h3>Crear turno manual</h3>
              <span className="pill">{agenda?.timezone ?? "TZ"}</span>
            </div>
            <form className="stack" onSubmit={handleCreateAppointment}>
              <Field label="Cliente">
                <input value={customerName} onChange={(event) => setCustomerName(event.target.value)} />
              </Field>
              <Field label="Contacto">
                <input
                  value={customerContact}
                  onChange={(event) => setCustomerContact(event.target.value)}
                />
              </Field>
              <Field label="Servicio">
                <select value={serviceId} onChange={(event) => setServiceId(event.target.value)}>
                  {(agenda?.services ?? []).map((service) => (
                    <option key={service.id} value={service.id}>
                      {service.name} · {service.durationMinutes} min
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Hora">
                <input type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} />
              </Field>
              <button className="button" type="submit">
                Crear turno
              </button>
            </form>
          </Card>

          <Card>
            <div className="section-heading">
              <h3>Bloquear rango</h3>
              <span className="pill">No pisa turnos</span>
            </div>
            <form className="stack" onSubmit={handleCreateBlock}>
              <Field label="Desde">
                <input type="time" value={blockStart} onChange={(event) => setBlockStart(event.target.value)} />
              </Field>
              <Field label="Hasta">
                <input type="time" value={blockEnd} onChange={(event) => setBlockEnd(event.target.value)} />
              </Field>
              <Field label="Motivo">
                <input value={blockReason} onChange={(event) => setBlockReason(event.target.value)} />
              </Field>
              <button className="button button--secondary" type="submit">
                Crear bloqueo
              </button>
            </form>
          </Card>
        </div>
      </div>

      <div className="grid grid--two">
        <Card>
          <div className="section-heading">
            <h3>Servicios</h3>
            <span className="pill">{agenda?.services.length ?? 0}</span>
          </div>
          <div className="stack">
            {(agenda?.services ?? []).map((service) => (
              <div key={service.id} className="appointment">
                <div>
                  <strong>{service.name}</strong>
                  <div className="appointment__meta">
                    <span>{service.durationMinutes} min</span>
                    <span>{formatCurrency(service.referencePrice)}</span>
                    <span>{service.enabled ? "Activo" : "Oculto"}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <form className="stack" onSubmit={handleSaveService}>
            <Field label="ID opcional">
              <input
                value={newService.id}
                onChange={(event) =>
                  setNewService((current) => ({ ...current, id: event.target.value }))
                }
                placeholder="nuevo"
              />
            </Field>
            <Field label="Nombre">
              <input
                value={newService.name}
                onChange={(event) =>
                  setNewService((current) => ({ ...current, name: event.target.value }))
                }
              />
            </Field>
            <Field label="Descripción">
              <textarea
                value={newService.description}
                onChange={(event) =>
                  setNewService((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
              />
            </Field>
            <div className="grid grid--two">
              <Field label="Duración (min)">
                <input
                  type="number"
                  min={15}
                  step={15}
                  value={newService.durationMinutes}
                  onChange={(event) =>
                    setNewService((current) => ({
                      ...current,
                      durationMinutes: Number(event.target.value),
                    }))
                  }
                />
              </Field>
              <Field label="Precio referencial">
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={newService.referencePrice}
                  onChange={(event) =>
                    setNewService((current) => ({
                      ...current,
                      referencePrice: Number(event.target.value),
                    }))
                  }
                />
              </Field>
            </div>
            <label className="inline-form">
              <input
                type="checkbox"
                checked={newService.enabled}
                onChange={(event) =>
                  setNewService((current) => ({
                    ...current,
                    enabled: event.target.checked,
                  }))
                }
              />
              <span>Mostrar en booking público</span>
            </label>
            <button className="button" type="submit">
              Guardar servicio
            </button>
          </form>
        </Card>

        <Card>
          <div className="section-heading">
            <h3>Horarios laborales</h3>
            <button className="button button--secondary" type="button" onClick={() => void handleSaveWorkingHours()}>
              Guardar horarios
            </button>
          </div>
          <table className="table">
            <thead>
              <tr>
                <th>Día</th>
                <th>Activo</th>
                <th>Inicio</th>
                <th>Fin</th>
              </tr>
            </thead>
            <tbody>
              {workingHoursDraft.map((item, index) => (
                <tr key={item.id}>
                  <td>{dayLabel(item.dayOfWeek)}</td>
                  <td>
                    <input
                      type="checkbox"
                      checked={item.enabled}
                      onChange={(event) =>
                        setWorkingHoursDraft((current) =>
                          current.map((entry, entryIndex) =>
                            entryIndex === index
                              ? { ...entry, enabled: event.target.checked }
                              : entry,
                          ),
                        )
                      }
                    />
                  </td>
                  <td>
                    <input
                      type="time"
                      value={item.startTime}
                      onChange={(event) =>
                        setWorkingHoursDraft((current) =>
                          current.map((entry, entryIndex) =>
                            entryIndex === index
                              ? { ...entry, startTime: event.target.value }
                              : entry,
                          ),
                        )
                      }
                      disabled={!item.enabled}
                    />
                  </td>
                  <td>
                    <input
                      type="time"
                      value={item.endTime}
                      onChange={(event) =>
                        setWorkingHoursDraft((current) =>
                          current.map((entry, entryIndex) =>
                            entryIndex === index
                              ? { ...entry, endTime: event.target.value }
                              : entry,
                          ),
                        )
                      }
                      disabled={!item.enabled}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </div>
  );
}
