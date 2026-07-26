import { describe, expect, it } from "vitest";
import { cleanPageText } from "@/lib/documents/text-cleaning";

describe("cleanPageText", () => {
  it("normalizes whitespace while preserving paragraphs and headings", () => {
    const input = "  SECTION   ONE  \r\n\r\n\r\n First\tparagraph.  \r\n Second line. ";
    expect(cleanPageText(input)).toBe("SECTION ONE\n\nFirst paragraph.\nSecond line.");
  });

  it("returns an empty string for blank pages", () => {
    expect(cleanPageText(" \n\t\n ")).toBe("");
  });
});
