import { describe, expect, it } from "vitest";
import { FILES } from "../data";
import { parseQuery, searchFiles } from "./search";

const NOW = new Date("2026-08-26T19:00:00");

describe("parseQuery", () => {
  it("parses the canonical taxes query", () => {
    const q = parseQuery("PDFs I edited last week about taxes", NOW);
    expect(q.types).toContain("pdfs");
    expect(q.dateLabel).toBe("last week");
    expect(q.topics).toContain("taxes");
  });
});

describe("searchFiles", () => {
  it("returns tax PDFs edited last week with match reasons", () => {
    const hits = searchFiles(FILES, "PDFs I edited last week about taxes", NOW);
    const names = hits.map((h) => h.file.name);
    expect(names).toContain("Q3-tax-deductions.pdf");
    expect(names).toContain("freelance-tax-summary.pdf");
    expect(names).toContain("receipts-for-filing.pdf");
    expect(names.some((n) => n.endsWith(".png"))).toBe(false);
    expect(hits[0].reasons.join(" ")).toMatch(/PDF|tax/i);
  });

  it("filters images from this week", () => {
    const hits = searchFiles(FILES, "images this week", NOW);
    expect(hits.every((h) => h.file.kind === "image")).toBe(true);
    expect(hits.some((h) => h.file.name === "hero-shot.png")).toBe(true);
  });

  it("matches topic in file contents, not just the filename", () => {
    const hits = searchFiles(FILES, "receipts about taxes", NOW);
    expect(hits.some((h) => h.file.id === "tax3")).toBe(true);
    const receipt = hits.find((h) => h.file.id === "tax3");
    expect(receipt?.reasons.join(" ")).toMatch(/content|topic|tax/i);
  });

  it("returns nothing for an empty query", () => {
    expect(searchFiles(FILES, "   ", NOW)).toEqual([]);
  });
});
