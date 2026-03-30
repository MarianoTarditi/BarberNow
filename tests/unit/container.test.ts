import { afterEach, describe, expect, it } from "vitest";

import { getApplicationContext } from "@/src/lib/container";

describe("application container", () => {
  afterEach(() => {
    globalThis.__barbernow_repositories__ = undefined;
  });

  it("recreates stale cached repositories that do not support service deletion", () => {
    globalThis.__barbernow_repositories__ = {
      services: {} as never,
    } as never;

    const context = getApplicationContext();

    expect(typeof context.repositories.services.delete).toBe("function");
  });
});
