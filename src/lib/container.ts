import type { ApplicationContext } from "@/src/application/context";
import { getDbPool } from "@/src/infrastructure/db/client";
import {
  createNotificationGateway,
  createPasswordResetMailGateway,
} from "@/src/infrastructure/notifications/smtp-gateway";
import { createMemoryRepositoryBundle } from "@/src/infrastructure/persistence/memory-repositories";
import { createPostgresRepositoryBundle } from "@/src/infrastructure/persistence/postgres-repositories";
import { env } from "@/src/lib/env";

declare global {
  // eslint-disable-next-line no-var
  var __barbernow_repositories__: ApplicationContext["repositories"] | undefined;
}

function hasExpectedRepositoryShape(
  repositories: ApplicationContext["repositories"] | undefined,
): repositories is ApplicationContext["repositories"] {
  return (
    typeof repositories?.services?.delete === "function" &&
    typeof repositories?.adminPasswordResetTokens?.create === "function"
  );
}

function createRepositories() {
  if (env.storageMode === "postgres" && env.databaseUrl) {
    return createPostgresRepositoryBundle(getDbPool());
  }

  return createMemoryRepositoryBundle();
}

export function getApplicationContext(): ApplicationContext {
  if (!hasExpectedRepositoryShape(globalThis.__barbernow_repositories__)) {
    globalThis.__barbernow_repositories__ = createRepositories();
  }

  return {
    repositories: globalThis.__barbernow_repositories__,
    clock: () => new Date(),
    config: {
      businessName: env.businessName,
      supportChannel: env.supportChannel,
      supportUrl: env.supportUrl,
      appUrl: env.appUrl,
      businessTimeOffset: env.businessTimeOffset,
      timezone: env.timezone,
      slotIntervalMinutes: env.slotIntervalMinutes,
      adminEmail: env.adminEmail,
      adminSessionCookieName: env.adminSessionCookieName,
      adminSessionTtlHours: env.adminSessionTtlHours,
      adminRememberMeSessionTtlHours: env.adminRememberMeSessionTtlHours,
      notificationWorkerLeaseSeconds: env.notificationWorkerLeaseSeconds,
      notificationWorkerMaxAttempts: env.notificationWorkerMaxAttempts,
      notificationWorkerRetryBaseSeconds: env.notificationWorkerRetryBaseSeconds,
      notificationWorkerBatchSize: env.notificationWorkerBatchSize,
    },
    notificationGateway: createNotificationGateway(),
    passwordResetMailGateway: createPasswordResetMailGateway(),
  };
}
