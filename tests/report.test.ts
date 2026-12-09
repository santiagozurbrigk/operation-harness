import { describe, expect, it } from "vitest";
import { shiftDay, todayAR } from "@/harness/report";

describe("fechas del reporte", () => {
  it("corre días cruzando mes y año", () => {
    expect(shiftDay("2026-12-01", -1)).toBe("2026-11-30");
    expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDay("2028-03-01", -1)).toBe("2028-02-29");
  });
  it("hoy tiene formato AAAA-MM-DD", () => {
    expect(todayAR()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
