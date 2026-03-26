import type { ApplicationContext } from "@/src/application/context";
import { createMemoryRepositoryBundle } from "@/src/infrastructure/persistence/memory-repositories";
import type { SeedState } from "@/src/infrastructure/db/seed";
import { createSeedState } from "@/src/infrastructure/db/seed";

export function createTestContext(seedOverrides?: Partial<SeedState>): ApplicationContext {
  const seed = createSeedState();
  const nextSeed: SeedState = {
    services: seedOverrides?.services ?? seed.services,
    workingHours: seedOverrides?.workingHours ?? seed.workingHours,
    blockedPeriods: seedOverrides?.blockedPeriods ?? seed.blockedPeriods,
    appointments: seedOverrides?.appointments ?? seed.appointments,
    notificationJobs: seedOverrides?.notificationJobs ?? seed.notificationJobs,
  };

  return {
    repositories: createMemoryRepositoryBundle(nextSeed),
    clock: () => new Date("2026-03-26T08:00:00-03:00"),
    config: {
      businessName: "BarbweNow",
      supportChannel: "email",
      businessTimeOffset: "-03:00",
      timezone: "America/Argentina/Buenos_Aires",
      slotIntervalMinutes: 15,
    },
  };
}
