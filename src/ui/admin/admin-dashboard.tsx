"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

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
  customerPhone: string;
  startsAt: string;
  endsAt: string;
  status: "confirmed" | "cancelled";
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

function formatSelectedDate(date: string) {
  if (date === getToday()) {
    return "hoy";
  }

  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date(`${date}T12:00:00`));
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
  const router = useRouter();
  const [date, setDate] = useState(getToday());
  const [agenda, setAgenda] = useState<AgendaPayload | null>(null);
  const [banner, setBanner] = useState<Banner>(null);
  const [loading, setLoading] = useState(true);
  const [workingHoursDraft, setWorkingHoursDraft] = useState<WorkingHours[]>([]);
  const [loggingOut, setLoggingOut] = useState(false);
  const [savingService, setSavingService] = useState(false);
  const [deletingServiceId, setDeletingServiceId] = useState<string | null>(null);
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const selectedDateLabel = formatSelectedDate(date);

  const [newService, setNewService] = useState({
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
        credentials: "same-origin",
      });
      const payload = (await response.json()) as AgendaPayload & { error?: string };

      if (response.status === 401) {
        router.replace("/admin/login");
        return;
      }

      if (!response.ok) {
        throw new Error(payload.error ?? "No pude cargar la agenda.");
      }

      setAgenda(payload);
      setWorkingHoursDraft(payload.workingHours);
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
  }, [date]);

  const servicesById = useMemo(
    () => Object.fromEntries((agenda?.services ?? []).map((service) => [service.id, service])),
    [agenda?.services],
  );

  async function requestJson(url: string, init?: RequestInit) {
    const response = await fetch(url, {
      ...init,
      credentials: "same-origin",
      headers: init?.headers,
    });
    const payload = (await response.json()) as { error?: string };

    if (response.status === 401) {
      router.replace("/admin/login");
      throw new Error("Tu sesión venció. Volvé a iniciar sesión.");
    }

    if (!response.ok) {
      throw new Error(payload.error ?? "Operación inválida.");
    }

    return payload;
  }

  async function handleLogout() {
    setLoggingOut(true);

    try {
      await fetch("/api/admin/session", {
        method: "DELETE",
        credentials: "same-origin",
      });
      router.replace("/admin/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  function resetServiceForm() {
    setEditingServiceId(null);
    setNewService({
      name: "",
      description: "",
      durationMinutes: 45,
      referencePrice: 12000,
      enabled: true,
    });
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
      setSavingService(true);
      const servicePath = editingServiceId
        ? `/api/admin/services/${editingServiceId}`
        : "/api/admin/services/nuevo";

      await requestJson(servicePath, {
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
      resetServiceForm();
      setBanner({
        tone: "success",
        title: editingServiceId ? "Servicio actualizado" : "Servicio guardado",
        description: editingServiceId
          ? "Los cambios ya impactan en agenda y booking."
          : "La oferta pública quedó actualizada.",
      });
      await fetchAgenda();
    } catch (error) {
      setBanner({
        tone: "danger",
        title: "No pude guardar el servicio",
        description: error instanceof Error ? error.message : "Intentá de nuevo.",
      });
    } finally {
      setSavingService(false);
    }
  }

  function handleEditService(service: Service) {
    setEditingServiceId(service.id);
    setNewService({
      name: service.name,
      description: service.description,
      durationMinutes: service.durationMinutes,
      referencePrice: service.referencePrice,
      enabled: service.enabled,
    });
  }

  async function handleDeleteService(service: Service) {
    try {
      setDeletingServiceId(service.id);
      await requestJson(`/api/admin/services/${service.id}`, {
        method: "DELETE",
      });

      if (editingServiceId === service.id) {
        resetServiceForm();
      }

      setBanner({
        tone: "warning",
        title: "Servicio eliminado",
        description: "La oferta disponible quedó actualizada.",
      });
      try {
        await fetchAgenda();
      } catch (error) {
        setBanner({
          tone: "warning",
          title: "Servicio eliminado",
          description:
            error instanceof Error
              ? `Borrado OK, pero no pude refrescar la agenda: ${error.message}`
              : "Borrado OK, pero no pude refrescar la agenda. Recargá la vista para ver los cambios.",
        });
      }
    } catch (error) {
      setBanner({
        tone: "danger",
        title: "No pude borrar el servicio",
        description: error instanceof Error ? error.message : "Intentá de nuevo.",
      });
    } finally {
      setDeletingServiceId(null);
    }
  }

  return (
    <div className="stack admin-dashboard">
      <section className="section-heading">
        <div>
          <p className="eyebrow">Panel operativo</p>
          <h2>Agenda del día</h2>
        </div>
        <div className="inline-form">
          <button className="button button--danger button--compact" type="button" onClick={() => void handleLogout()} disabled={loggingOut}>
            {loggingOut ? "Cerrando..." : "Cerrar sesión"}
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
        <div className="stack" style={{ gridColumn: "1 / -1" }}>
          <Card>
            <div className="section-heading">
              <h3>Turnos confirmados</h3>
              <span className="pill">{agenda?.appointments.length ?? 0}</span>
            </div>
            <div className="inline-form">
              <Field label="Fecha">
                <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
              </Field>
            </div>
            {loading ? <p className="muted">Cargando agenda...</p> : null}
            {(agenda?.appointments ?? []).length === 0 && !loading ? (
              <p className="muted">
                No hay turnos confirmados para {selectedDateLabel}.
              </p>
            ) : (
              <ul className="list appointment-list">
                {(agenda?.appointments ?? []).map((appointment) => {
                  const service = servicesById[appointment.serviceId];
                  const timeValue = appointment.startsAt.slice(11, 16);

                  return (
                    <li key={appointment.id} className="appointment">
                      <div className="stack">
                        <strong>{appointment.customerName}</strong>
                        <div className="appointment__meta">
                          <strong>{service?.name ?? appointment.serviceId}</strong>
                          <strong>{timeValue}</strong>
                          <span>{appointment.customerPhone}</span>
                        </div>
                      </div>
                      <div className="inline-form appointment__actions">
                        <button
                          className="button button--compact button--danger"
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
            )}
          </Card>
        </div>
      </div>

      <div className="grid grid--two">
        <Card>
          <div className="section-heading">
            <h3>Servicios</h3>
            <span className="pill">{agenda?.services.length ?? 0}</span>
          </div>
          <div className="stack admin-services-scroll">
            {(agenda?.services ?? []).map((service) => (
              <div key={service.id} className="appointment">
                <div className="stack">
                  <strong>{service.name}</strong>
                  <span className="muted">{service.description || "Sin descripción."}</span>
                  <div className="appointment__meta appointment__meta--service">
                    <span>{service.durationMinutes} min</span>
                    <span>{formatCurrency(service.referencePrice)}</span>
                    <span>{service.enabled ? "Activo" : "Oculto"}</span>
                  </div>
                </div>
                <div className="inline-form">
                  <button
                    className="button button--secondary button--compact"
                    type="button"
                    onClick={() => handleEditService(service)}
                  >
                    Editar
                  </button>
                  <button
                    className="button button--danger button--compact"
                    type="button"
                    onClick={() => void handleDeleteService(service)}
                    disabled={deletingServiceId === service.id}
                  >
                    {deletingServiceId === service.id ? "Borrando..." : "Borrar"}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form className="stack" onSubmit={handleSaveService}>
            <div className="section-heading section-heading--compact">
              <h4>{editingServiceId ? "Editar servicio" : "Nuevo servicio"}</h4>
              {editingServiceId ? (
                <button className="button button--secondary" type="button" onClick={resetServiceForm}>
                  Cancelar edición
                </button>
              ) : null}
            </div>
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
              <span>Mostrar en reservas públicas</span>
            </label>
            <button className="button" type="submit" disabled={savingService}>
              {savingService ? "Guardando..." : editingServiceId ? "Actualizar servicio" : "Guardar servicio"}
            </button>
          </form>
        </Card>

        <Card>
          <div className="section-heading">
            <h3>Horarios laborales</h3>
          </div>
          <div className="working-hours-table">
            <table className="table table--modern">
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
              <tfoot>
                <tr>
                  <td colSpan={4} className="table__footer-cell">
                    <div className="actions actions--end actions--inside-table">
                      <button className="button button--secondary" type="button" onClick={() => void handleSaveWorkingHours()}>
                        Guardar horarios
                      </button>
                    </div>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
