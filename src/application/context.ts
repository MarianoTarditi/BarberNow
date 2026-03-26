import type { RepositoryBundle } from "@/src/domain/booking/repositories";

export type AppConfig = {
  businessName: string;
  supportChannel: string;
  businessTimeOffset: string;
  timezone: string;
  slotIntervalMinutes: number;
};

export type ApplicationContext = {
  repositories: RepositoryBundle;
  clock: () => Date;
  config: AppConfig;
};
