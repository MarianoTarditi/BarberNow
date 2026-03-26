import type {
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

export function createMemoryRepositoryBundle(seedState?: SeedState): RepositoryBundle {
  const store = seedState ? createInMemoryStore(seedState) : getInMemoryStore();

  const collection: RepositoryCollection = {
    services: {
      async listAll() {
        return structuredClone(store.state.services);
      },
      async listEnabled() {
        return structuredClone(store.state.services.filter((item) => item.enabled));
      },
      async findById(id: string) {
        return structuredClone(store.state.services.find((item) => item.id === id) ?? null);
      },
      async upsert(service: Service) {
        const index = store.state.services.findIndex((item) => item.id === service.id);

        if (index >= 0) {
          store.state.services[index] = structuredClone(service);
        } else {
          store.state.services.push(structuredClone(service));
        }

        return structuredClone(service);
      },
    },
    workingHours: {
      async list() {
        return structuredClone(store.state.workingHours);
      },
      async replace(items: WorkingHours[]) {
        store.state.workingHours = structuredClone(items);
        return structuredClone(store.state.workingHours);
      },
    },
    blockedPeriods: {
      async listBetween(start: string, end: string) {
        return structuredClone(
          sortByStart(
            store.state.blockedPeriods.filter((item) =>
              overlaps(item.startsAt, item.endsAt, start, end),
            ),
          ),
        );
      },
      async create(block: BlockedPeriod) {
        store.state.blockedPeriods.push(structuredClone(block));
        return structuredClone(block);
      },
    },
    appointments: {
      async listByDate(date: string) {
        return structuredClone(
          sortByStart(
            store.state.appointments.filter((item) => item.startsAt.startsWith(date)),
          ),
        );
      },
      async listBetween(start: string, end: string) {
        return structuredClone(
          sortByStart(
            store.state.appointments.filter((item) =>
              overlaps(item.startsAt, item.endsAt, start, end),
            ),
          ),
        );
      },
      async findById(id: string) {
        return structuredClone(
          store.state.appointments.find((item) => item.id === id) ?? null,
        );
      },
      async create(appointment: Appointment) {
        const conflict = await this.hasOverlap({
          startsAt: appointment.startsAt,
          endsAt: appointment.endsAt,
        });

        if (conflict) {
          throw new Error("SLOT_UNAVAILABLE");
        }

        store.state.appointments.push(structuredClone(appointment));
        return structuredClone(appointment);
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

        return structuredClone(store.state.appointments[index]);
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

        return structuredClone(store.state.appointments[index]);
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
    notifications: {
      async enqueue(job: NotificationJob) {
        store.state.notificationJobs.push(structuredClone(job));
        return structuredClone(job);
      },
      async markStatus(id, status, lastError = null) {
        const job = store.state.notificationJobs.find((item) => item.id === id);

        if (!job) {
          return;
        }

        job.status = status;
        job.lastError = lastError;
        job.updatedAt = new Date().toISOString();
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
