import type { ApplicationContext } from "@/src/application/context";
import type { SeedState } from "@/src/infrastructure/db/seed";
import { createSeedState } from "@/src/infrastructure/db/seed";
import {
  createNotificationGateway,
  createPasswordResetMailGateway,
} from "@/src/infrastructure/notifications/smtp-gateway";
import { createMemoryRepositoryBundle } from "@/src/infrastructure/persistence/memory-repositories";

export function createTestContext(seedOverrides?: Partial<SeedState>): ApplicationContext {
  const seed = createSeedState();
  const nextSeed: SeedState = {
    services: seedOverrides?.services ?? seed.services,
    workingHours: seedOverrides?.workingHours ?? seed.workingHours,
    blockedPeriods: seedOverrides?.blockedPeriods ?? seed.blockedPeriods,
    appointments: seedOverrides?.appointments ?? seed.appointments,
    notificationJobs: seedOverrides?.notificationJobs ?? seed.notificationJobs,
    adminUsers: seedOverrides?.adminUsers ?? seed.adminUsers,
    adminSessions: seedOverrides?.adminSessions ?? seed.adminSessions,
    adminPasswordResetTokens:
      seedOverrides?.adminPasswordResetTokens ?? seed.adminPasswordResetTokens,
  };

  return {
    repositories: createMemoryRepositoryBundle(nextSeed),
    clock: () => new Date("2026-03-26T08:00:00-03:00"),
    config: {
      businessName: "BarberNow",
      supportChannel: "email",
      supportUrl: "https://wa.me/5491122334455",
      appUrl: "http://localhost:3000",
      businessTimeOffset: "-03:00",
      timezone: "America/Argentina/Buenos_Aires",
      slotIntervalMinutes: 15,
      adminEmail: "zurdotarditi@gmail.com",
      adminSessionCookieName: "admin_session",
      adminSessionTtlHours: 12,
      adminRememberMeSessionTtlHours: 24 * 30,
      notificationWorkerLeaseSeconds: 30,
      notificationWorkerMaxAttempts: 3,
      notificationWorkerRetryBaseSeconds: 60,
      notificationWorkerBatchSize: 10,
    },
    notificationGateway: createNotificationGateway(),
    passwordResetMailGateway: createPasswordResetMailGateway(),
  };
}
