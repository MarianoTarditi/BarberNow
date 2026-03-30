import type { SeedState } from "@/src/infrastructure/db/seed";
import { createSeedState } from "@/src/infrastructure/db/seed";

type InMemoryStore = {
  state: SeedState;
  reset: () => void;
};

declare global {
  // eslint-disable-next-line no-var
  var __barbernow_store__: InMemoryStore | undefined;
}

export function createInMemoryStore(seedState?: SeedState): InMemoryStore {
  return {
    state: structuredClone(seedState ?? createSeedState()),
    reset() {
      this.state = structuredClone(seedState ?? createSeedState());
    },
  };
}

export function getInMemoryStore(): InMemoryStore {
  if (!globalThis.__barbernow_store__) {
    globalThis.__barbernow_store__ = createInMemoryStore();
  }

  return globalThis.__barbernow_store__;
}
