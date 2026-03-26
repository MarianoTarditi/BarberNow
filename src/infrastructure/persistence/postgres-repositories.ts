import type { Pool, PoolClient } from "pg";

import { AppError } from "@/src/application/errors";
import type {
  Appointment,
  AppointmentStatus,
  BlockedPeriod,
  NotificationJob,
  NotificationJobStatus,
  Service,
  WorkingHours,
} from "@/src/domain/booking/entities";
import type {
  OverlapCheck,
  RepositoryBundle,
  RepositoryCollection,
} from "@/src/domain/booking/repositories";
import { DEFAULT_RESOURCE_KEY } from "@/src/infrastructure/db/schema";

type Queryable = Pool | PoolClient;

function mapService(row: Record<string, unknown>): Service {
  return {
    id: String(row.id),
    name: String(row.name),
    description: String(row.description),
    durationMinutes: Number(row.duration_minutes),
    referencePrice: Number(row.reference_price),
    enabled: Boolean(row.enabled),
  };
}

function mapWorkingHours(row: Record<string, unknown>): WorkingHours {
  return {
    id: String(row.id),
    dayOfWeek: String(row.day_of_week) as WorkingHours["dayOfWeek"],
    startTime: String(row.start_time),
    endTime: String(row.end_time),
    enabled: Boolean(row.enabled),
  };
}

function mapBlock(row: Record<string, unknown>): BlockedPeriod {
  return {
    id: String(row.id),
    startsAt: new Date(String(row.starts_at)).toISOString(),
    endsAt: new Date(String(row.ends_at)).toISOString(),
    reason: String(row.reason),
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

function mapAppointment(row: Record<string, unknown>): Appointment {
  return {
    id: String(row.id),
    serviceId: String(row.service_id),
    customerName: String(row.customer_name),
    customerContact: String(row.customer_contact),
    startsAt: new Date(String(row.starts_at)).toISOString(),
    endsAt: new Date(String(row.ends_at)).toISOString(),
    status: String(row.status) as AppointmentStatus,
    source: String(row.source) as Appointment["source"],
    notificationState: String(row.notification_state) as Appointment["notificationState"],
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

function normalizePgError(error: unknown): never {
  const candidate = error as { code?: string };

  if (candidate?.code === "23P01") {
    throw new AppError("SLOT_UNAVAILABLE", "El horario ya fue tomado.", 409);
  }

  throw error;
}

function createCollection(db: Queryable): RepositoryCollection {
  return {
    services: {
      async listAll() {
        const result = await db.query("SELECT * FROM services ORDER BY name ASC");
        return result.rows.map(mapService);
      },
      async listEnabled() {
        const result = await db.query(
          "SELECT * FROM services WHERE enabled = true ORDER BY name ASC",
        );
        return result.rows.map(mapService);
      },
      async findById(id: string) {
        const result = await db.query("SELECT * FROM services WHERE id = $1 LIMIT 1", [id]);
        return result.rows[0] ? mapService(result.rows[0]) : null;
      },
      async upsert(service: Service) {
        const result = await db.query(
          `
          INSERT INTO services (id, name, description, duration_minutes, reference_price, enabled)
          VALUES ($1, $2, $3, $4, $5, $6)
          ON CONFLICT (id) DO UPDATE SET
            name = EXCLUDED.name,
            description = EXCLUDED.description,
            duration_minutes = EXCLUDED.duration_minutes,
            reference_price = EXCLUDED.reference_price,
            enabled = EXCLUDED.enabled
          RETURNING *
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

        return mapService(result.rows[0]);
      },
    },
    workingHours: {
      async list() {
        const result = await db.query("SELECT * FROM working_hours ORDER BY day_of_week ASC");
        return result.rows.map(mapWorkingHours);
      },
      async replace(items: WorkingHours[]) {
        await db.query("DELETE FROM working_hours");

        for (const item of items) {
          await db.query(
            `
            INSERT INTO working_hours (id, day_of_week, start_time, end_time, enabled)
            VALUES ($1, $2, $3, $4, $5)
            `,
            [item.id, item.dayOfWeek, item.startTime, item.endTime, item.enabled],
          );
        }

        return items;
      },
    },
    blockedPeriods: {
      async listBetween(start: string, end: string) {
        const result = await db.query(
          `
          SELECT * FROM blocked_periods
          WHERE tstzrange(starts_at, ends_at, '[)') && tstzrange($1::timestamptz, $2::timestamptz, '[)')
          ORDER BY starts_at ASC
          `,
          [start, end],
        );

        return result.rows.map(mapBlock);
      },
      async create(block: BlockedPeriod) {
        const result = await db.query(
          `
          INSERT INTO blocked_periods (id, starts_at, ends_at, reason, created_at)
          VALUES ($1, $2, $3, $4, $5)
          RETURNING *
          `,
          [block.id, block.startsAt, block.endsAt, block.reason, block.createdAt],
        );

        return mapBlock(result.rows[0]);
      },
    },
    appointments: {
      async listByDate(date: string) {
        const result = await db.query(
          `
          SELECT * FROM appointments
          WHERE DATE(starts_at) = $1::date
          ORDER BY starts_at ASC
          `,
          [date],
        );

        return result.rows.map(mapAppointment);
      },
      async listBetween(start: string, end: string) {
        const result = await db.query(
          `
          SELECT * FROM appointments
          WHERE tstzrange(starts_at, ends_at, '[)') && tstzrange($1::timestamptz, $2::timestamptz, '[)')
          ORDER BY starts_at ASC
          `,
          [start, end],
        );

        return result.rows.map(mapAppointment);
      },
      async findById(id: string) {
        const result = await db.query(
          "SELECT * FROM appointments WHERE id = $1 LIMIT 1",
          [id],
        );
        return result.rows[0] ? mapAppointment(result.rows[0]) : null;
      },
      async create(appointment: Appointment) {
        try {
          const result = await db.query(
            `
            INSERT INTO appointments (
              id,
              resource_key,
              service_id,
              customer_name,
              customer_contact,
              starts_at,
              ends_at,
              status,
              source,
              notification_state,
              created_at,
              updated_at
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
            RETURNING *
            `,
            [
              appointment.id,
              DEFAULT_RESOURCE_KEY,
              appointment.serviceId,
              appointment.customerName,
              appointment.customerContact,
              appointment.startsAt,
              appointment.endsAt,
              appointment.status,
              appointment.source,
              appointment.notificationState,
              appointment.createdAt,
              appointment.updatedAt,
            ],
          );

          return mapAppointment(result.rows[0]);
        } catch (error) {
          return normalizePgError(error);
        }
      },
      async reschedule(id: string, startsAt: string, endsAt: string) {
        try {
          const result = await db.query(
            `
            UPDATE appointments
            SET starts_at = $2, ends_at = $3, updated_at = NOW()
            WHERE id = $1
            RETURNING *
            `,
            [id, startsAt, endsAt],
          );

          if (!result.rows[0]) {
            throw new AppError("NOT_FOUND", "Turno inexistente.", 404);
          }

          return mapAppointment(result.rows[0]);
        } catch (error) {
          return normalizePgError(error);
        }
      },
      async cancel(id: string, updatedAt: string) {
        const result = await db.query(
          `
          UPDATE appointments
          SET status = 'cancelled', updated_at = $2
          WHERE id = $1
          RETURNING *
          `,
          [id, updatedAt],
        );

        if (!result.rows[0]) {
          throw new AppError("NOT_FOUND", "Turno inexistente.", 404);
        }

        return mapAppointment(result.rows[0]);
      },
      async hasOverlap(check: OverlapCheck) {
        const result = await db.query(
          `
          SELECT 1
          FROM appointments
          WHERE status = 'confirmed'
            AND resource_key = $1
            AND ($4::text IS NULL OR id <> $4)
            AND tstzrange(starts_at, ends_at, '[)') && tstzrange($2::timestamptz, $3::timestamptz, '[)')
          LIMIT 1
          `,
          [
            DEFAULT_RESOURCE_KEY,
            check.startsAt,
            check.endsAt,
            check.excludeAppointmentId ?? null,
          ],
        );

        return result.rows.length > 0;
      },
      async updateNotificationState(id, state) {
        await db.query(
          "UPDATE appointments SET notification_state = $2, updated_at = NOW() WHERE id = $1",
          [id, state],
        );
      },
    },
    notifications: {
      async enqueue(job: NotificationJob) {
        const result = await db.query(
          `
          INSERT INTO notification_jobs (
            id,
            appointment_id,
            recipient,
            kind,
            payload,
            status,
            attempts,
            last_error,
            created_at,
            updated_at
          )
          VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10)
          RETURNING *
          `,
          [
            job.id,
            job.appointmentId,
            job.recipient,
            job.kind,
            JSON.stringify(job.payload),
            job.status,
            job.attempts,
            job.lastError,
            job.createdAt,
            job.updatedAt,
          ],
        );

        return {
          id: String(result.rows[0].id),
          appointmentId: String(result.rows[0].appointment_id),
          recipient: String(result.rows[0].recipient),
          kind: String(result.rows[0].kind) as NotificationJob["kind"],
          payload: result.rows[0].payload as Record<string, unknown>,
          status: String(result.rows[0].status) as NotificationJobStatus,
          attempts: Number(result.rows[0].attempts),
          lastError: (result.rows[0].last_error as string | null) ?? null,
          createdAt: new Date(String(result.rows[0].created_at)).toISOString(),
          updatedAt: new Date(String(result.rows[0].updated_at)).toISOString(),
        };
      },
      async markStatus(id, status, lastError = null) {
        await db.query(
          `
          UPDATE notification_jobs
          SET status = $2, last_error = $3, updated_at = NOW()
          WHERE id = $1
          `,
          [id, status, lastError],
        );
      },
    },
  };
}

export function createPostgresRepositoryBundle(pool: Pool): RepositoryBundle {
  const collection = createCollection(pool);

  return {
    ...collection,
    transactions: {
      async runInTransaction<T>(work: (repositories: RepositoryCollection) => Promise<T>) {
        const client = await pool.connect();

        try {
          await client.query("BEGIN");
          const result = await work(createCollection(client));
          await client.query("COMMIT");
          return result;
        } catch (error) {
          await client.query("ROLLBACK");
          return normalizePgError(error);
        } finally {
          client.release();
        }
      },
    },
  };
}
