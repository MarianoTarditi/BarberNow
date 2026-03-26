import { describe, expect, it } from "vitest";

import { calculateAvailableSlots } from "@/src/domain/booking/policies";
import { createSeedState, defaultServices } from "@/src/infrastructure/db/seed";

describe("AvailabilityPolicy", () => {
  it("returns future slots for enabled services", () => {
    const seed = createSeedState();
    const slots = calculateAvailableSlots({
      date: "2026-03-27",
      service: defaultServices[0],
      workingHours: seed.workingHours,
      appointments: [],
      blockedPeriods: [],
      now: new Date("2026-03-26T10:00:00-03:00"),
      offset: "-03:00",
      slotIntervalMinutes: 15,
    });

    expect(slots.length).toBeGreaterThan(0);
    expect(slots[0]?.startTime).toBe("09:00");
  });

  it("hides disabled services from availability", () => {
    const seed = createSeedState();
    const slots = calculateAvailableSlots({
      date: "2026-03-27",
      service: { ...defaultServices[0], enabled: false },
      workingHours: seed.workingHours,
      appointments: [],
      blockedPeriods: [],
      now: new Date("2026-03-26T10:00:00-03:00"),
      offset: "-03:00",
      slotIntervalMinutes: 15,
    });

    expect(slots).toEqual([]);
  });

  it("returns no slots when the day is fully blocked", () => {
    const seed = createSeedState();
    const slots = calculateAvailableSlots({
      date: "2026-03-27",
      service: defaultServices[0],
      workingHours: seed.workingHours,
      appointments: [],
      blockedPeriods: [
        {
          id: "block-1",
          startsAt: "2026-03-27T09:00:00-03:00",
          endsAt: "2026-03-27T19:00:00-03:00",
          reason: "Pelu cerrado",
          createdAt: "2026-03-20T10:00:00-03:00",
        },
      ],
      now: new Date("2026-03-26T10:00:00-03:00"),
      offset: "-03:00",
      slotIntervalMinutes: 15,
    });

    expect(slots).toEqual([]);
  });
});
