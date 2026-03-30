import { randomUUID } from "node:crypto";

import type { BookingNotificationPayload } from "@/src/application/notifications/booking-notification-payload";
import type { NotificationJob } from "@/src/domain/booking/entities";

export type NotificationEmailPayload = BookingNotificationPayload;

export type BookingEmailRenderConfig = {
  from: string;
  timezone: string;
  supportUrl?: string;
  boundary?: string;
};

function encodeMimeWord(value: string) {
  return `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function toMessagePayload(job: NotificationJob): NotificationEmailPayload {
  const payload = job.payload as Record<string, unknown>;
  const readString = (key: string, fallback = "") => {
    const value = payload[key];
    return typeof value === "string" ? value : fallback;
  };
  const readNumber = (key: string) => {
    const value = payload[key];
    return typeof value === "number" && Number.isFinite(value) ? value : undefined;
  };

  return {
    appointmentId: readString("appointmentId", job.appointmentId),
    customerName: readString("customerName", job.recipient),
    customerPhone: readString("customerPhone"),
    customerEmail: readString("customerEmail", job.recipient),
    startsAt: readString("startsAt"),
    endsAt: readString("endsAt"),
    kind: job.kind,
    businessName: readString("businessName"),
    supportChannel: readString("supportChannel"),
    serviceName: readString("serviceName"),
    serviceDescription: readString("serviceDescription"),
    serviceDurationMinutes: readNumber("serviceDurationMinutes"),
    serviceReferencePrice: readNumber("serviceReferencePrice"),
  };
}

function formatDateTime(value: string, timezone: string) {
  if (!value) {
    return "no disponible";
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("es-AR", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: timezone,
  }).format(parsed);
}

export function getSubject(kind: NotificationJob["kind"]) {
  switch (kind) {
    case "booking-rescheduled":
      return "Tu turno fue reprogramado";
    case "booking-cancelled":
      return "Tu turno fue cancelado";
    default:
      return "Confirmación de tu turno";
  }
}

function getIntro(kind: NotificationJob["kind"]) {
  switch (kind) {
    case "booking-cancelled":
      return "Te avisamos que tu turno fue cancelado.";
    case "booking-rescheduled":
      return "Te avisamos que tu turno fue reprogramado.";
    default:
      return "Tu turno quedó confirmado.";
  }
}

function formatDuration(minutes: number | undefined) {
  if (minutes === undefined) {
    return "no disponible";
  }

  return `${minutes} min`;
}

function formatCurrency(value: number | undefined) {
  if (value === undefined) {
    return "no disponible";
  }

  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(value);
}

export function buildNotificationEmailBody(
  job: NotificationJob,
  options: Pick<BookingEmailRenderConfig, "timezone" | "supportUrl">,
) {
  const details = toMessagePayload(job);
  const lines = [
    `Hola ${details.customerName || "hola"},`,
    "",
    getIntro(job.kind),
    "",
    `Negocio: ${details.businessName || "no disponible"}`,
    `Servicio: ${details.serviceName || "no disponible"}`,
    `Descripción del servicio: ${details.serviceDescription || "no disponible"}`,
    `Fecha y hora de inicio: ${formatDateTime(details.startsAt, options.timezone)}`,
    `Fecha y hora de fin: ${formatDateTime(details.endsAt, options.timezone)}`,
    `Duración estimada: ${formatDuration(details.serviceDurationMinutes)}`,
    `Precio de referencia: ${formatCurrency(details.serviceReferencePrice)}`,
    `Teléfono: ${details.customerPhone || "no informado"}`,
    `Email: ${details.customerEmail || job.recipient}`,
    `Canal de soporte: ${details.supportChannel || "no disponible"}`,
  ];

  if (options.supportUrl) {
    lines.push(`Link de soporte: ${options.supportUrl}`);
  }

  lines.push(
    "",
    "Si detectás algún problema con este correo, respondé a este mensaje o contactanos por el canal de soporte.",
  );

  return lines.join("\r\n");
}

export function buildNotificationEmailHtml(
  job: NotificationJob,
  options: Pick<BookingEmailRenderConfig, "timezone" | "supportUrl">,
) {
  const details = toMessagePayload(job);
  const supportLabel = details.supportChannel || "soporte";
  const supportCtaLabel = `Contactar por ${supportLabel}`;
  const intro = getIntro(job.kind);
  const rows = [
    ["Negocio", details.businessName || "no disponible"],
    ["Servicio", details.serviceName || "no disponible"],
    ["Descripción del servicio", details.serviceDescription || "no disponible"],
    ["Fecha y hora de inicio", formatDateTime(details.startsAt, options.timezone)],
    ["Fecha y hora de fin", formatDateTime(details.endsAt, options.timezone)],
    ["Duración estimada", formatDuration(details.serviceDurationMinutes)],
    ["Precio de referencia", formatCurrency(details.serviceReferencePrice)],
    ["Teléfono", details.customerPhone || "no informado"],
    ["Email", details.customerEmail || job.recipient],
    ["Canal de soporte", supportLabel],
  ];

  const rowsMarkup = rows
    .map(
      ([label, value]) => `
        <tr>
          <td style="padding:12px 0;color:#6b7280;font-size:13px;vertical-align:top;">${escapeHtml(label)}</td>
          <td style="padding:12px 0;color:#111827;font-size:14px;font-weight:600;vertical-align:top;">${escapeHtml(value)}</td>
        </tr>`,
    )
    .join("");

  const ctaMarkup = options.supportUrl
    ? `
      <tr>
        <td colspan="2" style="padding-top:24px;">
          <a href="${escapeHtml(options.supportUrl)}" style="display:inline-block;background:#111827;color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:999px;font-size:14px;font-weight:700;">
            ${escapeHtml(supportCtaLabel)}
          </a>
        </td>
      </tr>`
    : "";

  return `<!DOCTYPE html>
<html lang="es">
  <body style="margin:0;padding:0;background:#f5f5f4;font-family:Arial,Helvetica,sans-serif;color:#111827;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5f5f4;padding:24px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background:#ffffff;border-radius:24px;overflow:hidden;border:1px solid #e7e5e4;">
            <tr>
              <td style="background:#111827;padding:32px 40px;">
                <p style="margin:0;color:#d6d3d1;font-size:12px;letter-spacing:0.24em;text-transform:uppercase;">${escapeHtml(details.businessName || "BarberNow")}</p>
                <h1 style="margin:12px 0 0;color:#ffffff;font-size:28px;line-height:1.2;">Tu turno está listo.</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:32px 40px 40px;">
                <p style="margin:0 0 8px;color:#111827;font-size:18px;font-weight:700;">Hola ${escapeHtml(details.customerName || "hola")},</p>
                <p style="margin:0 0 24px;color:#4b5563;font-size:15px;line-height:1.6;">${escapeHtml(intro)} Acá tenés el resumen completo de tu turno.</p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
                  ${rowsMarkup}
                  ${ctaMarkup}
                </table>
                <p style="margin:32px 0 0;color:#6b7280;font-size:13px;line-height:1.6;">Si detectás algún problema con este correo, respondé a este mensaje o contactanos por el canal de soporte.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildNotificationEmailMessage(job: NotificationJob, config: BookingEmailRenderConfig) {
  const subject = encodeMimeWord(getSubject(job.kind));
  const boundary = config.boundary ?? `barbernow-${randomUUID()}`;
  const textBody = buildNotificationEmailBody(job, config);
  const htmlBody = buildNotificationEmailHtml(job, config);

  return [
    `From: ${config.from}`,
    `To: ${job.recipient}`,
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    textBody,
    "",
    `--${boundary}`,
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    htmlBody,
    "",
    `--${boundary}--`,
  ]
    .join("\r\n")
    .replace(/^\./gm, "..");
}

