export type StorageMode = "memory" | "postgres";

function parsePositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value);

  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function resolveStorageMode(value: string | undefined): StorageMode {
  return value === "postgres" ? "postgres" : "memory";
}

export const env = {
  businessName: process.env.NEXT_PUBLIC_BUSINESS_NAME ?? "BarbweNow",
  supportChannel: process.env.NEXT_PUBLIC_SUPPORT_CHANNEL ?? "email",
  databaseUrl: process.env.DATABASE_URL,
  storageMode: resolveStorageMode(process.env.STORAGE_MODE),
  businessTimeOffset: process.env.BUSINESS_TIME_OFFSET ?? "-03:00",
  timezone: process.env.APP_TIMEZONE ?? "America/Argentina/Buenos_Aires",
  slotIntervalMinutes: parsePositiveInt(process.env.SLOT_INTERVAL_MINUTES, 15),
  adminApiToken: process.env.ADMIN_API_TOKEN ?? "",
  smtpFrom: process.env.SMTP_FROM ?? "no-reply@barbwenow.local",
} as const;
