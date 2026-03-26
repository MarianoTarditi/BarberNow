import type {
  Appointment,
  BlockedPeriod,
  NotificationJob,
  NotificationJobStatus,
  Service,
  WorkingHours,
} from "@/src/domain/booking/entities";

export type OverlapCheck = {
  startsAt: string;
  endsAt: string;
  excludeAppointmentId?: string;
};

export interface ServiceRepository {
  listAll(): Promise<Service[]>;
  listEnabled(): Promise<Service[]>;
  findById(id: string): Promise<Service | null>;
  upsert(service: Service): Promise<Service>;
}

export interface WorkingHoursRepository {
  list(): Promise<WorkingHours[]>;
  replace(items: WorkingHours[]): Promise<WorkingHours[]>;
}

export interface BlockedPeriodRepository {
  listBetween(start: string, end: string): Promise<BlockedPeriod[]>;
  create(block: BlockedPeriod): Promise<BlockedPeriod>;
}

export interface AppointmentRepository {
  listByDate(date: string): Promise<Appointment[]>;
  listBetween(start: string, end: string): Promise<Appointment[]>;
  findById(id: string): Promise<Appointment | null>;
  create(appointment: Appointment): Promise<Appointment>;
  reschedule(id: string, startsAt: string, endsAt: string): Promise<Appointment>;
  cancel(id: string, updatedAt: string): Promise<Appointment>;
  hasOverlap(check: OverlapCheck): Promise<boolean>;
  updateNotificationState(id: string, state: Appointment["notificationState"]): Promise<void>;
}

export interface NotificationJobRepository {
  enqueue(job: NotificationJob): Promise<NotificationJob>;
  markStatus(
    id: string,
    status: NotificationJobStatus,
    lastError?: string | null,
  ): Promise<void>;
}

export interface RepositoryCollection {
  services: ServiceRepository;
  workingHours: WorkingHoursRepository;
  blockedPeriods: BlockedPeriodRepository;
  appointments: AppointmentRepository;
  notifications: NotificationJobRepository;
}

export interface TransactionManager {
  runInTransaction<T>(work: (repositories: RepositoryCollection) => Promise<T>): Promise<T>;
}

export type RepositoryBundle = RepositoryCollection & {
  transactions: TransactionManager;
};
