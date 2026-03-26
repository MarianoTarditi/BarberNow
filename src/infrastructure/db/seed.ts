import { fileURLToPath } from "node:url";

import type {
  Appointment,
  BlockedPeriod,
  NotificationJob,
  Service,
  WorkingHours,
} from "@/src/domain/booking/entities";
import { DAY_OF_WEEK } from "@/src/domain/booking/value-objects";
import { getDbPool } from "@/src/infrastructure/db/client";
import { schemaSql } from "@/src/infrastructure/db/schema";
import { env } from "@/src/lib/env";

export type SeedState = {
  services: Service[];
  workingHours: WorkingHours[];
  blockedPeriods: BlockedPeriod[];
  appointments: Appointment[];
  notificationJobs: NotificationJob[];
};

export const defaultServices: Service[] = [
  {
    id: "svc-corte-clasico",
    name: "Corte clásico",
    description: "Corte prolijo con terminación y asesoramiento rápido.",
    durationMinutes: 45,
    referencePrice: 12000,
    enabled: true,
  },
  {
    id: "svc-corte-barba",
    name: "Corte + barba",
    description: "Combo completo para salir impecable en una sola visita.",
    durationMinutes: 60,
    referencePrice: 17000,
    enabled: true,
  },
  {
    id: "svc-barba-express",
    name: "Barba express",
    description: "Perfilado rápido y prolijo para mantenimiento semanal.",
    durationMinutes: 30,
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
    endTime: isSunday ? "00:00" : isSaturday ? "14:00" : "19:00",
    enabled: !isSunday,
  };
});

export function createSeedState(): SeedState {
  return {
    services: structuredClone(defaultServices),
    workingHours: structuredClone(defaultWorkingHours),
    blockedPeriods: [],
    appointments: [],
    notificationJobs: [],
  };
}

export async function applySeedState(state: SeedState) {
  const pool = getDbPool();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query(schemaSql);
    await client.query("DELETE FROM notification_jobs");
    await client.query("DELETE FROM appointments");
    await client.query("DELETE FROM blocked_periods");
    await client.query("DELETE FROM working_hours");
    await client.query("DELETE FROM services");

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
