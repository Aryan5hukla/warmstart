import { describe, expect, it } from "vitest";
import { extractProfile } from "@/lib/extract";
import { SAMPLE_CV } from "@/data/sample-cv";
import { PEOPLE, STARTUPS, STARTUP_NAMES, STARTUP_NAME_BY_ID } from "@/lib/data";
import { rankPeople } from "@/lib/match";
import { composeEmail, truthCheck } from "@/lib/compose";

const profile = { ...extractProfile(SAMPLE_CV, { startupNames: STARTUP_NAMES, startupNameById: STARTUP_NAME_BY_ID }), targetRoles: ["Backend engineer"], preferredCities: ["Bengaluru"] };
const ranked = rankPeople(profile, PEOPLE, STARTUPS);

describe("matching", () => {
  it("scores every founder 0-100, sorted", () => {
    expect(ranked).toHaveLength(PEOPLE.length);
    for (const m of ranked) expect(m.score).toBeGreaterThanOrEqual(0), expect(m.score).toBeLessThanOrEqual(100);
    for (let i = 1; i < ranked.length; i++) expect(ranked[i - 1].score).toBeGreaterThanOrEqual(ranked[i].score);
  });
  it("finds same-school and same-company common ground", () => {
    const smallcase = ranked.find((m) => m.person.name === "Vasanth Kamath")!;
    expect(smallcase.reasons.some((r) => r.kind === "school" && r.text.includes("IIT Kharagpur"))).toBe(true);
    const groww = ranked.find((m) => m.person.name === "Lalit Keshre")!;
    expect(groww.reasons.some((r) => r.kind === "company" && r.text.includes("Flipkart"))).toBe(true);
  });
  it("ranks strong-common-ground founders near the top", () => {
    const top10 = ranked.slice(0, 10).map((m) => m.person.startup.id);
    expect(top10).toEqual(expect.arrayContaining(["smallcase"]));
  });
  it("an empty profile still ranks without crashing", () => {
    const empty = rankPeople({ ...profile, education: [], companies: [], skills: [], interests: [], projects: [], toolsUsed: [], targetRoles: [], preferredCities: [], location: "" }, PEOPLE, STARTUPS);
    expect(empty[0].score).toBeGreaterThan(0);
  });
});

describe("email composition", () => {
  it("writes short, grounded emails for every founder with no truth issues", () => {
    for (const m of ranked) {
      for (const tone of ["concise", "warm", "bold"] as const) {
        const d = composeEmail(m, profile, tone);
        expect(d.body.startsWith(`Hi ${m.person.name.split(" ")[0]}`)).toBe(true);
        expect(d.body).toContain(m.person.startup.name);
        expect(d.body.split(/\s+/).length).toBeLessThan(170);
        expect(truthCheck(`${d.subject}\n${d.body}`, m, profile)).toEqual([]);
      }
    }
  });
  it("uses the shared school as the hook when there is one", () => {
    const m = ranked.find((x) => x.person.name === "Vasanth Kamath")!;
    const d = composeEmail(m, profile);
    expect(d.body).toMatch(/IIT Kharagpur/);
    expect(d.subject).toMatch(/IIT Kharagpur/);
  });
  it("truth check flags invented schools, companies and fake familiarity", () => {
    const m = ranked.find((x) => x.person.name === "Vasanth Kamath")!;
    const issues = truthCheck("Hi, as we discussed, I interned at Google and studied at IIT Bombay.", m, profile);
    const claims = issues.map((i) => i.claim);
    expect(claims).toEqual(expect.arrayContaining(["IIT Bombay", "Google", "prior contact"]));
  });
});
