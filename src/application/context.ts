import type { NotificationJob } from "@/src/domain/booking/entities";
import type { RepositoryBundle } from "@/src/domain/booking/repositories";

export type NotificationGateway = {
  send(job: NotificationJob): Promise<void>;
};

export type PasswordResetMailGateway = {
  send(input: { recipient: string; resetUrl: string; businessName: string }): Promise<void>;
};

export type AppConfig = {
  businessName: string;
  supportChannel: string;
  supportUrl?: string;
  appUrl: string;
  businessTimeOffset: string;
  timezone: string;
  slotIntervalMinutes: number;
  adminEmail: string;
  adminSessionCookieName: string;
  adminSessionTtlHours: number;
  adminRememberMeSessionTtlHours: number;
  notificationWorkerLeaseSeconds: number;
  notificationWorkerMaxAttempts: number;
  notificationWorkerRetryBaseSeconds: number;
  notificationWorkerBatchSize: number;
};

export type ApplicationContext = {
  repositories: RepositoryBundle;
  clock: () => Date;
  config: AppConfig;
  notificationGateway: NotificationGateway;
  passwordResetMailGateway: PasswordResetMailGateway;
};
