import { describe, expect, it } from "vitest";
import { savedMessage } from "@/components/data-entry/record-form";
import { fmtDate } from "@/lib/format";

describe("savedMessage", () => {
  it("confirms a new record", () => {
    expect(savedMessage("2026-11-29", false)).toBe(`Record for ${fmtDate("2026-11-29")} saved. Dashboard figures are updated.`);
  });
  it("confirms changes to an edited record", () => {
    expect(savedMessage("2026-11-29", true)).toBe(
      `Changes to the record for ${fmtDate("2026-11-29")} saved. Dashboard figures are updated.`,
    );
  });
});
