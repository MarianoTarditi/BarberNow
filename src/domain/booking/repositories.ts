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
  delete(id: string): Promise<void>;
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

export interface AdminUserRepository {
  findByEmail(email: string): Promise<AdminUser | null>;
  findById(id: string): Promise<AdminUser | null>;
  upsert(user: AdminUser): Promise<AdminUser>;
  updatePasswordHash(id: string, passwordHash: string, updatedAt: string): Promise<void>;
}

export interface AdminSessionRepository {
  create(session: AdminSession): Promise<AdminSession>;
  findByTokenHash(sessionTokenHash: string): Promise<AdminSession | null>;
  deleteByTokenHash(sessionTokenHash: string): Promise<void>;
  deleteByUserId(userId: string): Promise<void>;
  deleteExpired(now: string): Promise<void>;
  touch(id: string, lastSeenAt: string): Promise<void>;
}

export interface AdminPasswordResetTokenRepository {
  create(token: AdminPasswordResetToken): Promise<AdminPasswordResetToken>;
  consumeByTokenHash(tokenHash: string, usedAt: string): Promise<AdminPasswordResetToken | null>;
  deleteByUserId(userId: string): Promise<void>;
  deleteExpired(now: string): Promise<void>;
}

export interface NotificationJobRepository {
  enqueue(job: NotificationJob): Promise<NotificationJob>;
  claimById(
    id: string,
    workerId: string,
    now: string,
    leaseUntil: string,
  ): Promise<NotificationJob | null>;
  claimReady(
    limit: number,
    workerId: string,
    now: string,
    leaseUntil: string,
  ): Promise<NotificationJob[]>;
  markSent(id: string, now: string): Promise<void>;
  reschedule(id: string, nextAttemptAt: string, error: string, now: string): Promise<void>;
  markFailed(id: string, error: string, now: string): Promise<void>;
}

export interface RepositoryCollection {
  services: ServiceRepository;
  workingHours: WorkingHoursRepository;
  blockedPeriods: BlockedPeriodRepository;
  appointments: AppointmentRepository;
  adminUsers: AdminUserRepository;
  adminSessions: AdminSessionRepository;
  adminPasswordResetTokens: AdminPasswordResetTokenRepository;
  notifications: NotificationJobRepository;
}

export interface TransactionManager {
  runInTransaction<T>(work: (repositories: RepositoryCollection) => Promise<T>): Promise<T>;
}

export type RepositoryBundle = RepositoryCollection & {
  transactions: TransactionManager;
};
