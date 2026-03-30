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
import type {
  OverlapCheck,
  RepositoryBundle,
  RepositoryCollection,
} from "@/src/domain/booking/repositories";
import { overlaps } from "@/src/domain/booking/value-objects";
import type { SeedState } from "@/src/infrastructure/db/seed";
import {
  createInMemoryStore,
  getInMemoryStore,
} from "@/src/infrastructure/persistence/in-memory-store";

function sortByStart<T extends { startsAt: string }>(items: T[]): T[] {
  return [...items].sort((left, right) => left.startsAt.localeCompare(right.startsAt));
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

export function createMemoryRepositoryBundle(seedState?: SeedState): RepositoryBundle {
  const store = seedState ? createInMemoryStore(seedState) : getInMemoryStore();

  const collection: RepositoryCollection = {
    services: {
      async listAll() {
        return clone(store.state.services);
      },
      async listEnabled() {
        return clone(store.state.services.filter((item) => item.enabled));
      },
      async findById(id: string) {
        return clone(store.state.services.find((item) => item.id === id) ?? null);
      },
      async upsert(service: Service) {
        const index = store.state.services.findIndex((item) => item.id === service.id);

        if (index >= 0) {
          store.state.services[index] = clone(service);
        } else {
          store.state.services.push(clone(service));
        }

        return clone(service);
      },
      async delete(id: string) {
        const index = store.state.services.findIndex((item) => item.id === id);

        if (index < 0) {
          throw new Error("SERVICE_NOT_FOUND");
        }

        const hasAppointments = store.state.appointments.some((item) => item.serviceId === id);

        if (hasAppointments) {
          throw new Error("SERVICE_IN_USE");
        }

        store.state.services.splice(index, 1);
      },
    },
    workingHours: {
      async list() {
        return clone(store.state.workingHours);
      },
      async replace(items: WorkingHours[]) {
        store.state.workingHours = clone(items);
        return clone(store.state.workingHours);
      },
    },
    blockedPeriods: {
      async listBetween(start: string, end: string) {
        return clone(
          sortByStart(
            store.state.blockedPeriods.filter((item) =>
              overlaps(item.startsAt, item.endsAt, start, end),
            ),
          ),
        );
      },
      async create(block: BlockedPeriod) {
        store.state.blockedPeriods.push(clone(block));
        return clone(block);
      },
    },
    appointments: {
      async listByDate(date: string) {
        return clone(
          sortByStart(store.state.appointments.filter((item) => item.startsAt.startsWith(date))),
        );
      },
      async listBetween(start: string, end: string) {
        return clone(
          sortByStart(
            store.state.appointments.filter((item) =>
              overlaps(item.startsAt, item.endsAt, start, end),
            ),
          ),
        );
      },
      async findById(id: string) {
        return clone(store.state.appointments.find((item) => item.id === id) ?? null);
      },
      async create(appointment: Appointment) {
        const conflict = await this.hasOverlap({
          startsAt: appointment.startsAt,
          endsAt: appointment.endsAt,
        });

        if (conflict) {
          throw new Error("SLOT_UNAVAILABLE");
        }

        store.state.appointments.push(clone(appointment));
        return clone(appointment);
      },
      async reschedule(id: string, startsAt: string, endsAt: string) {
        const index = store.state.appointments.findIndex((item) => item.id === id);

        if (index < 0) {
          throw new Error("APPOINTMENT_NOT_FOUND");
        }

        const conflict = await this.hasOverlap({
          startsAt,
          endsAt,
          excludeAppointmentId: id,
        });

        if (conflict) {
          throw new Error("SLOT_UNAVAILABLE");
        }

        store.state.appointments[index] = {
          ...store.state.appointments[index],
          startsAt,
          endsAt,
          updatedAt: new Date().toISOString(),
        };

        return clone(store.state.appointments[index]);
      },
      async cancel(id: string, updatedAt: string) {
        const index = store.state.appointments.findIndex((item) => item.id === id);

        if (index < 0) {
          throw new Error("APPOINTMENT_NOT_FOUND");
        }

        store.state.appointments[index] = {
          ...store.state.appointments[index],
          status: "cancelled",
          updatedAt,
        };

        return clone(store.state.appointments[index]);
      },
      async hasOverlap(check: OverlapCheck) {
        return store.state.appointments.some((appointment) => {
          if (appointment.status !== "confirmed") {
            return false;
          }

          if (check.excludeAppointmentId && appointment.id === check.excludeAppointmentId) {
            return false;
          }

          return overlaps(
            appointment.startsAt,
            appointment.endsAt,
            check.startsAt,
            check.endsAt,
          );
        });
      },
      async updateNotificationState(id: Appointment["id"], state: Appointment["notificationState"]) {
        const appointment = store.state.appointments.find((item) => item.id === id);

        if (!appointment) {
          return;
        }

        appointment.notificationState = state;
        appointment.updatedAt = new Date().toISOString();
      },
    },
    adminUsers: {
      async findByEmail(email: string) {
        return clone(
          store.state.adminUsers.find((item) => item.email === email.trim().toLowerCase()) ?? null,
        );
      },
      async findById(id: string) {
        return clone(store.state.adminUsers.find((item) => item.id === id) ?? null);
      },
      async upsert(user: AdminUser) {
        const index = store.state.adminUsers.findIndex((item) => item.email === user.email);

        if (index >= 0) {
          store.state.adminUsers[index] = clone(user);
        } else {
          store.state.adminUsers.push(clone(user));
        }

        return clone(user);
      },
      async updatePasswordHash(id: string, passwordHash: string, updatedAt: string) {
        const user = store.state.adminUsers.find((item) => item.id === id);

        if (!user) {
          throw new Error("ADMIN_USER_NOT_FOUND");
        }

        user.passwordHash = passwordHash;
        user.updatedAt = updatedAt;
      },
    },
    adminSessions: {
      async create(session: AdminSession) {
        store.state.adminSessions.push(clone(session));
        return clone(session);
      },
      async findByTokenHash(sessionTokenHash: string) {
        const now = new Date().toISOString();
        store.state.adminSessions = store.state.adminSessions.filter(
          (item) => item.expiresAt > now,
        );

        return clone(
          store.state.adminSessions.find(
            (item) => item.sessionTokenHash === sessionTokenHash,
          ) ?? null,
        );
      },
      async deleteByTokenHash(sessionTokenHash: string) {
        store.state.adminSessions = store.state.adminSessions.filter(
          (item) => item.sessionTokenHash !== sessionTokenHash,
        );
      },
      async deleteByUserId(userId: string) {
        store.state.adminSessions = store.state.adminSessions.filter((item) => item.userId !== userId);
      },
      async deleteExpired(now: string) {
        store.state.adminSessions = store.state.adminSessions.filter(
          (item) => item.expiresAt > now,
        );
      },
      async touch(id: string, lastSeenAt: string) {
        const session = store.state.adminSessions.find((item) => item.id === id);

        if (!session) {
          return;
        }

        session.lastSeenAt = lastSeenAt;
      },
    },
    adminPasswordResetTokens: {
      async create(token: AdminPasswordResetToken) {
        store.state.adminPasswordResetTokens.push(clone(token));
        return clone(token);
      },
      async consumeByTokenHash(tokenHash: string, usedAt: string) {
        const token = store.state.adminPasswordResetTokens.find(
          (item) => item.tokenHash === tokenHash && !item.usedAt && item.expiresAt > usedAt,
        );

        if (!token) {
          return null;
        }

        token.usedAt = usedAt;
        return clone(token);
      },
      async deleteByUserId(userId: string) {
        store.state.adminPasswordResetTokens = store.state.adminPasswordResetTokens.filter(
          (item) => item.userId !== userId,
        );
      },
      async deleteExpired(now: string) {
        store.state.adminPasswordResetTokens = store.state.adminPasswordResetTokens.filter(
          (item) => item.usedAt || item.expiresAt > now,
        );
      },
    },
    notifications: {
      async enqueue(job: NotificationJob) {
        store.state.notificationJobs.push(clone(job));
        return clone(job);
      },
      async claimById(id, workerId, now, leaseUntil) {
        const job = store.state.notificationJobs.find((item) => item.id === id);

        if (!job) {
          return null;
        }

        if (job.status !== "queued") {
          return null;
        }

        if (job.nextAttemptAt > now) {
          return null;
        }

        if (job.leasedUntil && job.leasedUntil > now) {
          return null;
        }

        job.status = "processing";
        job.attempts += 1;
        job.leasedAt = now;
        job.leasedUntil = leaseUntil;
        job.leasedBy = workerId;
        job.updatedAt = now;

        return clone(job);
      },
      async claimReady(limit, workerId, now, leaseUntil) {
        const claimed: NotificationJob[] = [];
        const readyJobs = [...store.state.notificationJobs]
          .filter((item) => {
            if (item.status !== "queued") {
              return false;
            }

            if (item.nextAttemptAt > now) {
              return false;
            }

            if (item.leasedUntil && item.leasedUntil > now) {
              return false;
            }

            return true;
          })
          .sort((left, right) => {
            const nextAttempt = left.nextAttemptAt.localeCompare(right.nextAttemptAt);
            return nextAttempt === 0
              ? left.createdAt.localeCompare(right.createdAt)
              : nextAttempt;
          })
          .slice(0, limit);

        for (const readyJob of readyJobs) {
          const job = store.state.notificationJobs.find((item) => item.id === readyJob.id);

          if (!job) {
            continue;
          }

          job.status = "processing";
          job.attempts += 1;
          job.leasedAt = now;
          job.leasedUntil = leaseUntil;
          job.leasedBy = workerId;
          job.updatedAt = now;
          claimed.push(clone(job));
        }

        return claimed;
      },
      async markSent(id, now) {
        const job = store.state.notificationJobs.find((item) => item.id === id);

        if (!job) {
          return;
        }

        job.status = "sent";
        job.leasedAt = null;
        job.leasedUntil = null;
        job.leasedBy = null;
        job.processedAt = now;
        job.lastError = null;
        job.updatedAt = now;
      },
      async reschedule(id, nextAttemptAt, error, now) {
        const job = store.state.notificationJobs.find((item) => item.id === id);

        if (!job) {
          return;
        }

        job.status = "queued";
        job.nextAttemptAt = nextAttemptAt;
        job.leasedAt = null;
        job.leasedUntil = null;
        job.leasedBy = null;
        job.lastError = error;
        job.updatedAt = now;
      },
      async markFailed(id, error, now) {
        const job = store.state.notificationJobs.find((item) => item.id === id);

        if (!job) {
          return;
        }

        job.status = "failed";
        job.leasedAt = null;
        job.leasedUntil = null;
        job.leasedBy = null;
        job.processedAt = now;
        job.lastError = error;
        job.updatedAt = now;
      },
    },
  };

  return {
    ...collection,
    transactions: {
      async runInTransaction<T>(work: (repositories: RepositoryCollection) => Promise<T>) {
        return work(collection);
      },
    },
  };
}
