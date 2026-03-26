import type { ApplicationContext } from "@/src/application/context";
import { getDbPool } from "@/src/infrastructure/db/client";
import { createMemoryRepositoryBundle } from "@/src/infrastructure/persistence/memory-repositories";
import { createPostgresRepositoryBundle } from "@/src/infrastructure/persistence/postgres-repositories";
import { env } from "@/src/lib/env";

declare global {
  // eslint-disable-next-line no-var
  var __barbwenow_repositories__: ApplicationContext["repositories"] | undefined;
}

function createRepositories() {
  if (env.storageMode === "postgres" && env.databaseUrl) {
    return createPostgresRepositoryBundle(getDbPool());
  }

  return createMemoryRepositoryBundle();
}

export function getApplicationContext(): ApplicationContext {
  if (!globalThis.__barbwenow_repositories__) {
    globalThis.__barbwenow_repositories__ = createRepositories();
  }

  return {
    repositories: globalThis.__barbwenow_repositories__,
    clock: () => new Date(),
    config: {
      businessName: env.businessName,
      supportChannel: env.supportChannel,
      businessTimeOffset: env.businessTimeOffset,
      timezone: env.timezone,
      slotIntervalMinutes: env.slotIntervalMinutes,
    },
  };
}
