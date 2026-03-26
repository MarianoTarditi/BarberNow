import type { ApplicationContext } from "@/src/application/context";

export async function getPublicServices(context: ApplicationContext) {
  const services = await context.repositories.services.listEnabled();

  return services.sort((left, right) => left.referencePrice - right.referencePrice);
}
