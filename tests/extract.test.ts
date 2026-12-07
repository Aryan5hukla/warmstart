import { describe, expect, it } from "vitest";
import { extractProfile, findSkills } from "@/lib/extract";
import { SAMPLE_CV } from "@/data/sample-cv";
import { STARTUP_NAMES, STARTUP_NAME_BY_ID } from "@/lib/data";

const opts = { startupNames: STARTUP_NAMES, startupNameById: STARTUP_NAME_BY_ID };

describe("CV extraction", () => {
  const p = extractProfile(SAMPLE_CV, opts);
  it("reads name, email and links", () => {
    expect(p.name).toBe("Riya Mehra");
    expect(p.email).toBe("riya.mehra.dev@example.com");
    expect(p.links).toContain("github.com/riya-mehra-demo");
  });
  it("canonicalises the institution", () => {
    expect(p.education).toContain("IIT Kharagpur");
  });
  it("finds past companies including database startups", () => {
    expect(p.companies).toContain("Flipkart");
    expect(p.companies).toContain("Hasura");
  });
  it("finds skills without false positives", () => {
    expect(p.skills).toEqual(expect.arrayContaining(["Go", "TypeScript", "React", "Next.js", "Postgres", "Kafka"]));
    expect(p.skills).not.toContain("C");
  });
  it("extracts projects with wrapped lines joined", () => {
    expect(p.projects.map((x) => x.title)).toEqual(["UPI Split – Group Expense Settler", "InvestLens – Portfolio Analytics"]);
    expect(p.projects[0].summary).toMatch(/row-level locking/);
  });
  it("detects interests and products used", () => {
    expect(p.interests).toContain("Fintech");
    expect(p.toolsUsed).toContain("Hasura");
  });
  it("re-joins lines wrapped mid-sentence by PDF extraction", () => {
    const cv = "Jane Doe\nProjects\nAgent Thing\n• Built an agent using LangGraph that automates\ncustomer servicing end to end.\nOther Project\n• Did more.";
    const q = extractProfile(cv, opts);
    expect(q.projects[0]).toEqual({ title: "Agent Thing", summary: "Built an agent using LangGraph that automates customer servicing end to end." });
  });
  it("only treats C and Go as skills inside lists", () => {
    expect(findSkills("I like to go hiking. Grade C.")).toEqual([]);
    expect(findSkills("Languages: Python, C, Go")).toEqual(expect.arrayContaining(["C", "Go", "Python"]));
  });
});
