import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/time";
import { addressFor } from "@/lib/drafts";
import { PEOPLE_BY_ID } from "@/lib/data";

describe("helpers", () => {
  it("follow-up is 4 days after send", () => {
    expect(addDays("2026-12-07T10:00:00.000Z", 4)).toBe("2026-12-11T10:00:00.000Z");
  });
  it("derives a founder address from the stored pattern (never stored raw)", () => {
    const p = PEOPLE_BY_ID["sarvam--vivek-raghavan"];
    expect(addressFor(p).email).toMatch(/@sarvam\.ai$/);
  });
});
