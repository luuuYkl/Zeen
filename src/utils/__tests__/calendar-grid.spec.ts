// src/utils/__tests__/calendar-grid.spec.ts
import { describe, it, expect } from "vitest";
import { buildDayGrid, buildWeekGrid, buildMonthGrid } from "../calendar-grid";

describe("calendar-grid", () => {
  describe("buildDayGrid", () => {
    it("返回单天", () => {
      const grid = buildDayGrid("2026-03-15");
      expect(grid).toHaveLength(1);
      expect(grid[0].date).toBe("2026-03-15");
    });
  });

  describe("buildWeekGrid", () => {
    it("返回7天，周一为首", () => {
      const grid = buildWeekGrid("2026-03-15"); // 周日
      expect(grid).toHaveLength(7);
      // 周一应该是 03-09
      expect(grid[0].date).toBe("2026-03-09");
      expect(grid[6].date).toBe("2026-03-15");
    });

    it("周一首日时返回正确", () => {
      const grid = buildWeekGrid("2026-03-09"); // 周一
      expect(grid[0].date).toBe("2026-03-09");
      expect(grid[6].date).toBe("2026-03-15");
    });
  });

  describe("buildMonthGrid", () => {
    it("返回42格（6x7）", () => {
      const grid = buildMonthGrid("2026-03-15");
      expect(grid).toHaveLength(42);
    });

    it("包含当月日期", () => {
      const grid = buildMonthGrid("2026-03-15");
      const marchDates = grid.filter((c) => c.inCurrentMonth);
      expect(marchDates.length).toBe(31); // March has 31 days
    });

    it("前月占位日期 inCurrentMonth 为 false", () => {
      const grid = buildMonthGrid("2026-03-15");
      const firstInMonthIdx = grid.findIndex((c) => c.inCurrentMonth);
      expect(firstInMonthIdx).toBeGreaterThan(0);
      expect(grid[0].inCurrentMonth).toBe(false);
    });

    it("后月占位日期 inCurrentMonth 为 false", () => {
      const grid = buildMonthGrid("2026-03-15");
      const lastInMonthIdx = grid.map((c) => c.inCurrentMonth).lastIndexOf(true);
      expect(lastInMonthIdx).toBeLessThan(41);
      expect(grid[41].inCurrentMonth).toBe(false);
    });

    it("跨月边界正确", () => {
      const grid = buildMonthGrid("2026-02-01"); // Feb 2026 (non-leap)
      expect(grid.length).toBe(42);
      const febDates = grid.filter((c) => c.inCurrentMonth);
      expect(febDates.length).toBe(28);
    });
  });
});
