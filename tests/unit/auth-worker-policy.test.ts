import { describe, expect, it } from "vitest";

import {
  calculateNotificationBackoffSeconds,
} from "@/src/application/notifications/process-notification-jobs";
import {
  createOpaqueSessionToken,
  createPasswordHash,
  hashOpaqueToken,
  verifyPasswordHash,
} from "@/src/application/auth/password-hash";

describe("Auth and worker policies", () => {
  it("creates and verifies scrypt password hashes", () => {
    const password = "admin1234";
    const hash = createPasswordHash(password);

    expect(verifyPasswordHash(password, hash)).toBe(true);
    expect(verifyPasswordHash("otra-clave", hash)).toBe(false);
  });

  it("creates opaque session tokens and deterministic token hashes", () => {
    const token = createOpaqueSessionToken();
    const hashA = hashOpaqueToken(token);
    const hashB = hashOpaqueToken(token);

    expect(token.length).toBeGreaterThan(10);
    expect(hashA).toHaveLength(64);
    expect(hashA).toBe(hashB);
  });

  it("calculates exponential backoff for retries", () => {
    expect(calculateNotificationBackoffSeconds(1, 60)).toBe(60);
    expect(calculateNotificationBackoffSeconds(2, 60)).toBe(120);
    expect(calculateNotificationBackoffSeconds(3, 60)).toBe(240);
  });
});
