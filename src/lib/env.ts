export type StorageMode = "memory" | "postgres";
export type SmtpMode = "fake" | "smtp";

function parsePositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value);

  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function resolveStorageMode(value: string | undefined): StorageMode {
  return value === "postgres" ? "postgres" : "memory";
}

function resolveSmtpMode(value: string | undefined): SmtpMode {
  return value === "smtp" ? "smtp" : "fake";
}

export const env = {
  businessName: process.env.NEXT_PUBLIC_BUSINESS_NAME ?? "BarberNow",
  supportChannel: process.env.NEXT_PUBLIC_SUPPORT_CHANNEL ?? "email",
  supportUrl: process.env.NEXT_PUBLIC_SUPPORT_URL || undefined,
  appUrl: process.env.APP_URL ?? "http://localhost:3000",
  databaseUrl: process.env.DATABASE_URL,
  storageMode: resolveStorageMode(process.env.STORAGE_MODE),
  businessTimeOffset: process.env.BUSINESS_TIME_OFFSET ?? "-03:00",
  timezone: process.env.APP_TIMEZONE ?? "America/Argentina/Buenos_Aires",
  slotIntervalMinutes: parsePositiveInt(process.env.SLOT_INTERVAL_MINUTES, 15),
  adminEmail: process.env.ADMIN_EMAIL ?? "zurdotarditi@gmail.com",
  adminPasswordHash:
    process.env.ADMIN_PASSWORD_HASH ??
    "scrypt$N=16384,r=8,p=1$vBtmrWZu+kK/jaY52c8+dg==$hgqC3R/HvoPCcZtiMVCAgqSEmuGyiUSW/BE1CotPBno91xI4o6kaa9PBngaR1EwuoyQyhbieNxT/e2Ex8VE4sw==",
  adminSessionCookieName: process.env.ADMIN_SESSION_COOKIE_NAME ?? "admin_session",
  adminSessionTtlHours: parsePositiveInt(process.env.ADMIN_SESSION_TTL_HOURS, 12),
  adminRememberMeSessionTtlHours: parsePositiveInt(
    process.env.ADMIN_REMEMBER_ME_SESSION_TTL_HOURS,
    24 * 30,
  ),
  smtpFrom: process.env.SMTP_FROM ?? "no-reply@barbernow.local",
  smtpMode: resolveSmtpMode(process.env.SMTP_MODE),
  smtpHost: process.env.SMTP_HOST ?? "127.0.0.1",
  smtpPort: parsePositiveInt(process.env.SMTP_PORT, 1025),
  smtpUsername: process.env.SMTP_USERNAME ?? "",
  smtpPassword: process.env.SMTP_PASSWORD ?? "",
  smtpSecure: process.env.SMTP_SECURE === "true",
  notificationCronToken:
    process.env.NOTIFICATION_CRON_TOKEN ?? process.env.ADMIN_API_TOKEN ?? "",
  notificationWorkerLeaseSeconds: parsePositiveInt(
    process.env.NOTIFICATION_WORKER_LEASE_SECONDS,
    30,
  ),
  notificationWorkerMaxAttempts: parsePositiveInt(
    process.env.NOTIFICATION_WORKER_MAX_ATTEMPTS,
    3,
  ),
  notificationWorkerRetryBaseSeconds: parsePositiveInt(
    process.env.NOTIFICATION_WORKER_RETRY_BASE_SECONDS,
    60,
  ),
  notificationWorkerBatchSize: parsePositiveInt(
    process.env.NOTIFICATION_WORKER_BATCH_SIZE,
    10,
  ),
  notificationWorkerPollIntervalMs: parsePositiveInt(
    process.env.NOTIFICATION_WORKER_POLL_INTERVAL_MS,
    5000,
  ),
} as const;
