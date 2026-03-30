import { fileURLToPath } from "node:url";

import type {
  AdminPasswordResetToken,
  AdminSession,
  AdminUser,
  Appointment,
  BlockedPeriod,
  NotificationJob,
  Service,
  WorkingHours,
} from "@/src/domain/booking/entities";
import { DAY_OF_WEEK } from "@/src/domain/booking/value-objects";
import { getDbPool } from "@/src/infrastructure/db/client";
import { DEFAULT_RESOURCE_KEY, schemaSql } from "@/src/infrastructure/db/schema";
import { env } from "@/src/lib/env";

export type SeedState = {
  services: Service[];
  workingHours: WorkingHours[];
  blockedPeriods: BlockedPeriod[];
  appointments: Appointment[];
  notificationJobs: NotificationJob[];
  adminUsers: AdminUser[];
  adminSessions: AdminSession[];
  adminPasswordResetTokens: AdminPasswordResetToken[];
};

export const defaultServices: Service[] = [
  {
    id: "svc-corte-clasico",
    name: "Corte clásico",
    description: "Corte prolijo con terminación y asesoramiento rápido.",
    durationMinutes: 30,
    referencePrice: 12000,
    enabled: true,
  },
  {
    id: "svc-corte-barba",
    name: "Corte + barba",
    description: "Combo completo para salir impecable en una sola visita.",
    durationMinutes: 50,
    referencePrice: 17000,
    enabled: true,
  },
  {
    id: "svc-barba-express",
    name: "Barba express",
    description: "Perfilado rápido y prolijo para mantenimiento semanal.",
    durationMinutes: 20,
    referencePrice: 9000,
    enabled: true,
  },
];

export const defaultWorkingHours: WorkingHours[] = DAY_OF_WEEK.map((day) => {
  const isSunday = day === "sunday";
  const isSaturday = day === "saturday";

  return {
    id: `wh-${day}`,
    dayOfWeek: day,
    startTime: isSunday ? "00:00" : "09:00",
    endTime: isSunday ? "00:00" : isSaturday ? "14:00" : "20:00",
    enabled: !isSunday,
  };
});

export function createSeedState(): SeedState {
  const now = new Date("2026-03-26T09:00:00-03:00").toISOString();

  return {
    services: structuredClone(defaultServices),
    workingHours: structuredClone(defaultWorkingHours),
    blockedPeriods: [],
    appointments: [],
    notificationJobs: [],
    adminUsers: [
      {
        id: "admin-owner",
        email: env.adminEmail.trim().toLowerCase(),
        passwordHash: env.adminPasswordHash,
        role: "owner",
        createdAt: now,
        updatedAt: now,
      },
    ],
    adminSessions: [],
    adminPasswordResetTokens: [],
  };
}

export async function applySeedState(state: SeedState) {
  const pool = getDbPool();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query(schemaSql);
    await client.query("DELETE FROM admin_password_reset_tokens");
    await client.query("DELETE FROM admin_sessions");
    await client.query("DELETE FROM notification_jobs");
    await client.query("DELETE FROM appointments");
    await client.query("DELETE FROM blocked_periods");
    await client.query("DELETE FROM working_hours");
    await client.query("DELETE FROM services");
    await client.query("DELETE FROM admin_users");

    for (const service of state.services) {
      await client.query(
        `
        INSERT INTO services (id, name, description, duration_minutes, reference_price, enabled)
        VALUES ($1, $2, $3, $4, $5, $6)
        `,
        [
          service.id,
          service.name,
          service.description,
          service.durationMinutes,
          service.referencePrice,
          service.enabled,
        ],
      );
    }

    for (const window of state.workingHours) {
      await client.query(
        `
        INSERT INTO working_hours (id, day_of_week, start_time, end_time, enabled)
        VALUES ($1, $2, $3, $4, $5)
        `,
        [
          window.id,
          window.dayOfWeek,
          window.startTime,
          window.endTime,
          window.enabled,
        ],
      );
    }

    for (const user of state.adminUsers) {
      await client.query(
        `
        INSERT INTO admin_users (id, email, password_hash, role, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6)
        `,
        [user.id, user.email, user.passwordHash, user.role, user.createdAt, user.updatedAt],
      );
    }

    for (const session of state.adminSessions) {
      await client.query(
        `
        INSERT INTO admin_sessions (id, user_id, session_token_hash, created_at, expires_at, last_seen_at)
        VALUES ($1, $2, $3, $4, $5, $6)
        `,
        [
          session.id,
          session.userId,
          session.sessionTokenHash,
          session.createdAt,
          session.expiresAt,
          session.lastSeenAt,
        ],
      );
    }

    for (const token of state.adminPasswordResetTokens) {
      await client.query(
        `
        INSERT INTO admin_password_reset_tokens (id, user_id, token_hash, created_at, expires_at, used_at)
        VALUES ($1, $2, $3, $4, $5, $6)
        `,
        [token.id, token.userId, token.tokenHash, token.createdAt, token.expiresAt, token.usedAt],
      );
    }

    for (const block of state.blockedPeriods) {
      await client.query(
        `
        INSERT INTO blocked_periods (id, starts_at, ends_at, reason, created_at)
        VALUES ($1, $2, $3, $4, $5)
        `,
        [block.id, block.startsAt, block.endsAt, block.reason, block.createdAt],
      );
    }

    for (const appointment of state.appointments) {
      await client.query(
        `
        INSERT INTO appointments (
          id,
          resource_key,
          service_id,
          customer_name,
          customer_phone,
          customer_email,
          customer_contact,
          starts_at,
          ends_at,
          status,
          source,
          notification_state,
          created_at,
          updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        `,
        [
          appointment.id,
          DEFAULT_RESOURCE_KEY,
          appointment.serviceId,
          appointment.customerName,
          appointment.customerPhone,
          appointment.customerEmail,
          appointment.customerEmail,
          appointment.startsAt,
          appointment.endsAt,
          appointment.status,
          appointment.source,
          appointment.notificationState,
          appointment.createdAt,
          appointment.updatedAt,
        ],
      );
    }

    for (const job of state.notificationJobs) {
      await client.query(
        `
        INSERT INTO notification_jobs (
          id,
          appointment_id,
          recipient,
          kind,
          payload,
          status,
          attempts,
          next_attempt_at,
          leased_at,
          leased_until,
          leased_by,
          processed_at,
          last_error,
          created_at,
          updated_at
        )
        VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
        `,
        [
          job.id,
          job.appointmentId,
          job.recipient,
          job.kind,
          JSON.stringify(job.payload),
          job.status,
          job.attempts,
          job.nextAttemptAt,
          job.leasedAt,
          job.leasedUntil,
          job.leasedBy,
          job.processedAt,
          job.lastError,
          job.createdAt,
          job.updatedAt,
        ],
      );
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function seedDatabase() {
  await applySeedState(createSeedState());
}

async function main() {
  if (env.storageMode !== "postgres") {
    throw new Error("Seteá STORAGE_MODE=postgres para usar el seed sobre PostgreSQL.");
  }

  await seedDatabase();
  console.log("Seed aplicado en PostgreSQL.");
}

const isExecutedDirectly =
  process.argv[1] &&
  fileURLToPath(import.meta.url) === process.argv[1];

if (isExecutedDirectly) {
  void main();
}
