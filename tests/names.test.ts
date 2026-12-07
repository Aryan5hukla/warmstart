import { describe, expect, it } from "vitest";
import { applyPattern, candidates, inferPattern, splitName } from "@/lib/names";

describe("name patterns", () => {
  it("treats trailing initials as not-a-surname", () => {
    expect(splitName("Rishikesh SR")).toMatchObject({ first: "rishikesh", last: "" });
    expect(splitName("Pawan Kumar Chandana")).toMatchObject({ first: "pawan", last: "chandana" });
  });
  it("builds addresses from patterns", () => {
    expect(applyPattern("{first}", "Vivek Raghavan", "sarvam.ai")).toBe("vivek@sarvam.ai");
    expect(applyPattern("{f}{last}", "Vivek Raghavan", "sarvam.ai")).toBe("vraghavan@sarvam.ai");
    expect(applyPattern("{first}.{last}", "Nishchay AG", "myjar.app")).toBeNull();
  });
  it("dedupes candidates and orders by prior", () => {
    const c = candidates("Ankit Sobti", "postman.com");
    expect(c[0].email).toBe("ankit@postman.com");
    expect(new Set(c.map((x) => x.email)).size).toBe(c.length);
  });
  it("infers the pattern from a known address", () => {
    expect(inferPattern("a.sobti@postman.com", "Ankit Sobti")).toBe("{f}.{last}");
  });
});
