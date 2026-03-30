import { randomUUID } from "node:crypto";

import type { ApplicationContext } from "@/src/application/context";
import type { NotificationJob } from "@/src/domain/booking/entities";
import type { RepositoryCollection } from "@/src/domain/booking/repositories";

export function calculateNotificationBackoffSeconds(attemptNumber: number, baseSeconds: number) {
  return baseSeconds * 2 ** Math.max(0, attemptNumber - 1);
}

export type ProcessNotificationJobsResult = {
  workerId: string;
  claimed: number;
  sent: number;
  retried: number;
  failed: number;
};

type NotificationDispatchRepositories = Pick<
  RepositoryCollection,
  "notifications" | "appointments"
>;

type NotificationDispatchOutcome = "sent" | "retried" | "failed";

async function dispatchClaimedNotificationJob(
  context: ApplicationContext,
  repositories: NotificationDispatchRepositories,
  job: NotificationJob,
): Promise<NotificationDispatchOutcome> {
  try {
    await context.notificationGateway.send(job);
    const completedAt = context.clock().toISOString();
    await repositories.notifications.markSent(job.id, completedAt);
    await repositories.appointments.updateNotificationState(job.appointmentId, "sent");
    return "sent";
  } catch (error) {
    const message = error instanceof Error ? error.message : "SMTP dispatch failed";
    const failedAt = context.clock().toISOString();

    if (job.attempts < context.config.notificationWorkerMaxAttempts) {
      const delaySeconds = calculateNotificationBackoffSeconds(
        job.attempts,
        context.config.notificationWorkerRetryBaseSeconds,
      );
      const nextAttemptAt = new Date(
        new Date(failedAt).getTime() + delaySeconds * 1000,
      ).toISOString();
      await repositories.notifications.reschedule(
        job.id,
        nextAttemptAt,
        message,
        failedAt,
      );
      await repositories.appointments.updateNotificationState(job.appointmentId, "queued");
      return "retried";
    }

    await repositories.notifications.markFailed(job.id, message, failedAt);
    await repositories.appointments.updateNotificationState(job.appointmentId, "failed");
    return "failed";
  }
}

export async function processNotificationJobs(
  context: ApplicationContext,
  options?: {
    limit?: number;
    workerId?: string;
  },
): Promise<ProcessNotificationJobsResult> {
  const workerId = options?.workerId ?? randomUUID();
  const startedAt = context.clock();
  const startedAtIso = startedAt.toISOString();
  const leaseUntil = new Date(
    startedAt.getTime() + context.config.notificationWorkerLeaseSeconds * 1000,
  ).toISOString();
  const claimedJobs = await context.repositories.notifications.claimReady(
    options?.limit ?? context.config.notificationWorkerBatchSize,
    workerId,
    startedAtIso,
    leaseUntil,
  );

  const result: ProcessNotificationJobsResult = {
    workerId,
    claimed: claimedJobs.length,
    sent: 0,
    retried: 0,
    failed: 0,
  };

  for (const job of claimedJobs) {
    const outcome = await dispatchClaimedNotificationJob(context, context.repositories, job);

    if (outcome === "sent") {
      result.sent += 1;
      continue;
    }

    if (outcome === "retried") {
      result.retried += 1;
      continue;
    }

    result.failed += 1;
  }

  return result;
}

export async function processNotificationJobImmediately(
  context: ApplicationContext,
  options: {
    jobId: string;
    repositories?: NotificationDispatchRepositories;
    workerId?: string;
  },
): Promise<{ status: "sent" | "pending" }> {
  const repositories = options.repositories ?? context.repositories;
  const startedAt = context.clock();
  const startedAtIso = startedAt.toISOString();
  const leaseUntil = new Date(
    startedAt.getTime() + context.config.notificationWorkerLeaseSeconds * 1000,
  ).toISOString();
  const claimed = await repositories.notifications.claimById(
    options.jobId,
    options.workerId ?? `inline-booking-${options.jobId}`,
    startedAtIso,
    leaseUntil,
  );

  if (!claimed) {
    return { status: "pending" };
  }

  const outcome = await dispatchClaimedNotificationJob(context, repositories, claimed);

  return {
    status: outcome === "sent" ? "sent" : "pending",
  };
}

export function createQueuedNotificationJob(input: {
  appointmentId: string;
  recipient: string;
  kind: NotificationJob["kind"];
  payload: Record<string, unknown>;
  now: string;
}): NotificationJob {
  return {
    id: randomUUID(),
    appointmentId: input.appointmentId,
    recipient: input.recipient,
    kind: input.kind,
    payload: input.payload,
    status: "queued",
    attempts: 0,
    nextAttemptAt: input.now,
    leasedAt: null,
    leasedUntil: null,
    leasedBy: null,
    processedAt: null,
    lastError: null,
    createdAt: input.now,
    updatedAt: input.now,
  };
}
