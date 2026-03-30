import { randomUUID } from "node:crypto";

export type PasswordResetEmailConfig = {
  from: string;
  businessName: string;
  boundary?: string;
};

export type PasswordResetEmailPayload = {
  recipient: string;
  resetUrl: string;
  businessName: string;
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

function buildTextBody(payload: PasswordResetEmailPayload) {
  return [
    "Hola,",
    "",
    `Recibimos un pedido para cambiar la contraseña del panel admin de ${payload.businessName}.`,
    "",
    "Usá este enlace para definir una nueva contraseña:",
    payload.resetUrl,
    "",
    "Si vos no pediste este cambio, podés ignorar este mensaje.",
  ].join("\r\n");
}

function buildHtmlBody(payload: PasswordResetEmailPayload) {
  return `<!DOCTYPE html>
<html lang="es">
  <body style="margin:0;padding:0;background:#f5f5f4;font-family:Arial,Helvetica,sans-serif;color:#111827;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5f5f4;padding:24px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background:#ffffff;border-radius:24px;overflow:hidden;border:1px solid #e7e5e4;">
            <tr>
              <td style="background:#111827;padding:32px 40px;">
                <p style="margin:0;color:#d6d3d1;font-size:12px;letter-spacing:0.24em;text-transform:uppercase;">${escapeHtml(payload.businessName)}</p>
                <h1 style="margin:12px 0 0;color:#ffffff;font-size:28px;line-height:1.2;">Cambiá tu contraseña</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:32px 40px 40px;">
                <p style="margin:0 0 12px;color:#111827;font-size:16px;font-weight:700;">Hola,</p>
                <p style="margin:0 0 24px;color:#4b5563;font-size:15px;line-height:1.6;">Recibimos un pedido para cambiar la contraseña del panel admin de ${escapeHtml(payload.businessName)}.</p>
                <a href="${escapeHtml(payload.resetUrl)}" style="display:inline-block;background:#111827;color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:999px;font-size:14px;font-weight:700;">Cambiar contraseña</a>
                <p style="margin:24px 0 0;color:#6b7280;font-size:13px;line-height:1.6;">Si el botón no funciona, copiá y pegá este enlace en tu navegador:</p>
                <p style="margin:8px 0 0;color:#111827;font-size:13px;line-height:1.6;word-break:break-all;">${escapeHtml(payload.resetUrl)}</p>
                <p style="margin:24px 0 0;color:#6b7280;font-size:13px;line-height:1.6;">Si vos no pediste este cambio, podés ignorar este mensaje.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildPasswordResetEmailMessage(
  payload: PasswordResetEmailPayload,
  config: PasswordResetEmailConfig,
) {
  const subject = encodeMimeWord(`Cambiá tu contraseña en ${payload.businessName}`);
  const boundary = config.boundary ?? `barbernow-reset-${randomUUID()}`;
  const textBody = buildTextBody(payload);
  const htmlBody = buildHtmlBody(payload);

  return [
    `From: ${config.from}`,
    `To: ${payload.recipient}`,
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary=\"${boundary}\"`,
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
