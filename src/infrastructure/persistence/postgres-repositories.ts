import type { Pool, PoolClient } from "pg";

import { AppError } from "@/src/application/errors";
import type {
  AdminPasswordResetToken,
  AdminSession,
  AdminUser,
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
  const legacyContact = String(row.customer_contact);
  const customerPhone =
    row.customer_phone === null || row.customer_phone === undefined
      ? legacyContact
      : String(row.customer_phone);
  const customerEmail =
    row.customer_email === null || row.customer_email === undefined
      ? legacyContact
      : String(row.customer_email);

  return {
    id: String(row.id),
    serviceId: String(row.service_id),
    customerName: String(row.customer_name),
    customerPhone,
    customerEmail,
    startsAt: new Date(String(row.starts_at)).toISOString(),
    endsAt: new Date(String(row.ends_at)).toISOString(),
    status: String(row.status) as AppointmentStatus,
    source: String(row.source) as Appointment["source"],
    notificationState: String(row.notification_state) as Appointment["notificationState"],
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

function mapAdminUser(row: Record<string, unknown>): AdminUser {
  return {
    id: String(row.id),
    email: String(row.email),
    passwordHash: String(row.password_hash),
    role: String(row.role) as AdminUser["role"],
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

function mapAdminSession(row: Record<string, unknown>): AdminSession {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    sessionTokenHash: String(row.session_token_hash),
    createdAt: new Date(String(row.created_at)).toISOString(),
    expiresAt: new Date(String(row.expires_at)).toISOString(),
    lastSeenAt: new Date(String(row.last_seen_at)).toISOString(),
  };
}

function mapAdminPasswordResetToken(row: Record<string, unknown>): AdminPasswordResetToken {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    tokenHash: String(row.token_hash),
    createdAt: new Date(String(row.created_at)).toISOString(),
    expiresAt: new Date(String(row.expires_at)).toISOString(),
    usedAt: row.used_at ? new Date(String(row.used_at)).toISOString() : null,
  };
}

function mapNotificationJob(row: Record<string, unknown>): NotificationJob {
  return {
    id: String(row.id),
    appointmentId: String(row.appointment_id),
    recipient: String(row.recipient),
    kind: String(row.kind) as NotificationJob["kind"],
    payload: row.payload as Record<string, unknown>,
    status: String(row.status) as NotificationJobStatus,
    attempts: Number(row.attempts),
    nextAttemptAt: new Date(String(row.next_attempt_at)).toISOString(),
    leasedAt: row.leased_at ? new Date(String(row.leased_at)).toISOString() : null,
    leasedUntil: row.leased_until ? new Date(String(row.leased_until)).toISOString() : null,
    leasedBy: (row.leased_by as string | null) ?? null,
    processedAt: row.processed_at ? new Date(String(row.processed_at)).toISOString() : null,
    lastError: (row.last_error as string | null) ?? null,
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
      async delete(id: string) {
        try {
          const result = await db.query("DELETE FROM services WHERE id = $1 RETURNING id", [id]);

          if (!result.rows[0]) {
            throw new AppError("NOT_FOUND", "Servicio inexistente.", 404);
          }
        } catch (error) {
          const candidate = error as { code?: string };

          if (candidate?.code === "23503") {
            throw new AppError(
              "SERVICE_IN_USE",
              "No podés borrar un servicio que ya tiene turnos asociados.",
              409,
            );
          }

          throw error;
        }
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
        const result = await db.query("SELECT * FROM appointments WHERE id = $1 LIMIT 1", [id]);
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
            RETURNING *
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
    adminUsers: {
      async findByEmail(email: string) {
        const result = await db.query(
          "SELECT * FROM admin_users WHERE email = $1 LIMIT 1",
          [email.trim().toLowerCase()],
        );
        return result.rows[0] ? mapAdminUser(result.rows[0]) : null;
      },
      async findById(id: string) {
        const result = await db.query("SELECT * FROM admin_users WHERE id = $1 LIMIT 1", [id]);
        return result.rows[0] ? mapAdminUser(result.rows[0]) : null;
      },
      async upsert(user: AdminUser) {
        const result = await db.query(
          `
          INSERT INTO admin_users (id, email, password_hash, role, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6)
          ON CONFLICT (email) DO UPDATE SET
            password_hash = EXCLUDED.password_hash,
            role = EXCLUDED.role,
            updated_at = EXCLUDED.updated_at
          RETURNING *
          `,
          [user.id, user.email, user.passwordHash, user.role, user.createdAt, user.updatedAt],
        );

        return mapAdminUser(result.rows[0]);
      },
      async updatePasswordHash(id: string, passwordHash: string, updatedAt: string) {
        await db.query(
          `
          UPDATE admin_users
          SET password_hash = $2, updated_at = $3::timestamptz
          WHERE id = $1
          `,
          [id, passwordHash, updatedAt],
        );
      },
    },
    adminSessions: {
      async create(session: AdminSession) {
        const result = await db.query(
          `
          INSERT INTO admin_sessions (id, user_id, session_token_hash, created_at, expires_at, last_seen_at)
          VALUES ($1, $2, $3, $4, $5, $6)
          RETURNING *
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

        return mapAdminSession(result.rows[0]);
      },
      async findByTokenHash(sessionTokenHash: string) {
        const result = await db.query(
          `
          SELECT *
          FROM admin_sessions
          WHERE session_token_hash = $1
            AND expires_at > NOW()
          LIMIT 1
          `,
          [sessionTokenHash],
        );

        return result.rows[0] ? mapAdminSession(result.rows[0]) : null;
      },
      async deleteByTokenHash(sessionTokenHash: string) {
        await db.query("DELETE FROM admin_sessions WHERE session_token_hash = $1", [sessionTokenHash]);
      },
      async deleteByUserId(userId: string) {
        await db.query("DELETE FROM admin_sessions WHERE user_id = $1", [userId]);
      },
      async deleteExpired(now: string) {
        await db.query("DELETE FROM admin_sessions WHERE expires_at <= $1::timestamptz", [now]);
      },
      async touch(id: string, lastSeenAt: string) {
        await db.query(
          "UPDATE admin_sessions SET last_seen_at = $2 WHERE id = $1",
          [id, lastSeenAt],
        );
      },
    },
    adminPasswordResetTokens: {
      async create(token: AdminPasswordResetToken) {
        const result = await db.query(
          `
          INSERT INTO admin_password_reset_tokens (id, user_id, token_hash, created_at, expires_at, used_at)
          VALUES ($1, $2, $3, $4, $5, $6)
          RETURNING *
          `,
          [token.id, token.userId, token.tokenHash, token.createdAt, token.expiresAt, token.usedAt],
        );

        return mapAdminPasswordResetToken(result.rows[0]);
      },
      async consumeByTokenHash(tokenHash: string, usedAt: string) {
        const result = await db.query(
          `
          UPDATE admin_password_reset_tokens
          SET used_at = $2::timestamptz
          WHERE token_hash = $1
            AND used_at IS NULL
            AND expires_at > $2::timestamptz
          RETURNING *
          `,
          [tokenHash, usedAt],
        );

        return result.rows[0] ? mapAdminPasswordResetToken(result.rows[0]) : null;
      },
      async deleteByUserId(userId: string) {
        await db.query("DELETE FROM admin_password_reset_tokens WHERE user_id = $1", [userId]);
      },
      async deleteExpired(now: string) {
        await db.query(
          "DELETE FROM admin_password_reset_tokens WHERE expires_at <= $1::timestamptz OR used_at IS NOT NULL",
          [now],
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

        return mapNotificationJob(result.rows[0]);
      },
      async claimById(id, workerId, now, leaseUntil) {
        const result = await db.query(
          `
          UPDATE notification_jobs
          SET
            status = 'processing',
            attempts = attempts + 1,
            leased_at = $3::timestamptz,
            leased_until = $4::timestamptz,
            leased_by = $2,
            updated_at = $3::timestamptz
          WHERE id = $1
            AND status = 'queued'
            AND next_attempt_at <= $3::timestamptz
            AND (leased_until IS NULL OR leased_until < $3::timestamptz)
          RETURNING *
          `,
          [id, workerId, now, leaseUntil],
        );

        return result.rows[0] ? mapNotificationJob(result.rows[0]) : null;
      },
      async claimReady(limit, workerId, now, leaseUntil) {
        const result = await db.query(
          `
          WITH claimable AS (
            SELECT id
            FROM notification_jobs
            WHERE status = 'queued'
              AND next_attempt_at <= $1::timestamptz
              AND (leased_until IS NULL OR leased_until < $1::timestamptz)
            ORDER BY next_attempt_at ASC, created_at ASC
            LIMIT $2
            FOR UPDATE SKIP LOCKED
          )
          UPDATE notification_jobs AS jobs
          SET
            status = 'processing',
            attempts = jobs.attempts + 1,
            leased_at = $1::timestamptz,
            leased_until = $4::timestamptz,
            leased_by = $3,
            updated_at = $1::timestamptz
          WHERE jobs.id IN (SELECT id FROM claimable)
          RETURNING jobs.*
          `,
          [now, limit, workerId, leaseUntil],
        );

        return result.rows.map(mapNotificationJob);
      },
      async markSent(id, now) {
        await db.query(
          `
          UPDATE notification_jobs
          SET
            status = 'sent',
            processed_at = $2::timestamptz,
            leased_at = NULL,
            leased_until = NULL,
            leased_by = NULL,
            last_error = NULL,
            updated_at = $2::timestamptz
          WHERE id = $1
          `,
          [id, now],
        );
      },
      async reschedule(id, nextAttemptAt, error, now) {
        await db.query(
          `
          UPDATE notification_jobs
          SET
            status = 'queued',
            next_attempt_at = $2::timestamptz,
            leased_at = NULL,
            leased_until = NULL,
            leased_by = NULL,
            last_error = $3,
            updated_at = $4::timestamptz
          WHERE id = $1
          `,
          [id, nextAttemptAt, error, now],
        );
      },
      async markFailed(id, error, now) {
        await db.query(
          `
          UPDATE notification_jobs
          SET
            status = 'failed',
            processed_at = $3::timestamptz,
            leased_at = NULL,
            leased_until = NULL,
            leased_by = NULL,
            last_error = $2,
            updated_at = $3::timestamptz
          WHERE id = $1
          `,
          [id, error, now],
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
