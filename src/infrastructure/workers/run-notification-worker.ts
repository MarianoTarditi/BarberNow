import { processNotificationJobs } from "@/src/application/notifications/process-notification-jobs";
import { getApplicationContext } from "@/src/lib/container";
import { env } from "@/src/lib/env";

async function run() {
  const context = getApplicationContext();
  const runOnce = process.argv.includes("--once") || process.env.WORKER_RUN_ONCE === "true";

  do {
    const result = await processNotificationJobs(context);
    console.log(JSON.stringify(result));

    if (runOnce) {
      break;
    }

    await new Promise((resolve) => setTimeout(resolve, env.notificationWorkerPollIntervalMs));
  } while (true);
}

void run();
