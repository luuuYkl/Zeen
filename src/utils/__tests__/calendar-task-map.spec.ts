// src/utils/__tests__/calendar-task-map.spec.ts
import { describe, it, expect } from "vitest";
import { mapTasksToDates, getDateDensityLevel, getPriorityMix } from "../calendar-task-map";
import type { CalendarTask } from "../calendar-task-map";

describe("calendar-task-map", () => {
  describe("mapTasksToDates", () => {
    it("单日任务映射到对应日期", () => {
      const tasks: CalendarTask[] = [
        { id: 1, title: "A", start_date: "2026-03-15", end_date: "2026-03-15", status: "pending" },
      ];
      const map = mapTasksToDates(tasks, { start: "2026-03-01", end: "2026-03-31" });
      expect(map.get("2026-03-15")?.length).toBe(1);
      expect(map.get("2026-03-16")).toBeUndefined();
    });

    it("跨天任务映射到区间内每一天", () => {
      const tasks: CalendarTask[] = [
        { id: 2, title: "B", start_date: "2026-03-14", end_date: "2026-03-16", status: "pending" },
      ];
      const map = mapTasksToDates(tasks, { start: "2026-03-01", end: "2026-03-31" });
      expect(map.get("2026-03-14")?.length).toBe(1);
      expect(map.get("2026-03-15")?.length).toBe(1);
      expect(map.get("2026-03-16")?.length).toBe(1);
      expect(map.get("2026-03-13")).toBeUndefined();
      expect(map.get("2026-03-17")).toBeUndefined();
    });

    it("只映射到可视范围内的重叠区间", () => {
      const tasks: CalendarTask[] = [
        { id: 3, title: "C", start_date: "2026-03-10", end_date: "2026-03-20", status: "pending" },
      ];
      const map = mapTasksToDates(tasks, { start: "2026-03-15", end: "2026-03-17" });
      expect(map.get("2026-03-15")?.length).toBe(1);
      expect(map.get("2026-03-17")?.length).toBe(1);
      expect(map.get("2026-03-14")).toBeUndefined();
      expect(map.get("2026-03-18")).toBeUndefined();
    });

    it("多个任务同一天正确累积", () => {
      const tasks: CalendarTask[] = [
        { id: 4, title: "D", start_date: "2026-03-15", end_date: "2026-03-15", status: "pending" },
        { id: 5, title: "E", start_date: "2026-03-15", end_date: "2026-03-15", status: "done" },
      ];
      const map = mapTasksToDates(tasks, { start: "2026-03-01", end: "2026-03-31" });
      expect(map.get("2026-03-15")?.length).toBe(2);
    });

    it("无任务返回空 map", () => {
      const map = mapTasksToDates([], { start: "2026-03-01", end: "2026-03-31" });
      expect(map.size).toBe(0);
    });
  });

  describe("getDateDensityLevel", () => {
    it("0 任务返回 0", () => {
      expect(getDateDensityLevel(0)).toBe(0);
    });
    it("1~2 返回 1", () => {
      expect(getDateDensityLevel(1)).toBe(1);
      expect(getDateDensityLevel(2)).toBe(1);
    });
    it("3~4 返回 2", () => {
      expect(getDateDensityLevel(3)).toBe(2);
      expect(getDateDensityLevel(4)).toBe(2);
    });
    it("5~6 返回 3", () => {
      expect(getDateDensityLevel(5)).toBe(3);
      expect(getDateDensityLevel(6)).toBe(3);
    });
    it("7+ 返回 4", () => {
      expect(getDateDensityLevel(7)).toBe(4);
      expect(getDateDensityLevel(10)).toBe(4);
    });
  });

  describe("getPriorityMix", () => {
    it("空数组返回 null", () => {
      expect(getPriorityMix([])).toBeNull();
    });
    it("返回最高优先级 high", () => {
      const tasks = [
        { id: 1, title: "L", start_date: "", end_date: "", status: "", priority: "low" },
        { id: 2, title: "H", start_date: "", end_date: "", status: "", priority: "high" },
      ] as CalendarTask[];
      expect(getPriorityMix(tasks)).toBe("high");
    });
    it("无 high 时返回 medium", () => {
      const tasks = [
        { id: 1, title: "L", start_date: "", end_date: "", status: "", priority: "low" },
        { id: 2, title: "M", start_date: "", end_date: "", status: "", priority: "medium" },
      ] as CalendarTask[];
      expect(getPriorityMix(tasks)).toBe("medium");
    });
    it("无优先级返回 null", () => {
      const tasks = [
        { id: 1, title: "X", start_date: "", end_date: "", status: "", priority: null },
      ] as CalendarTask[];
      expect(getPriorityMix(tasks)).toBeNull();
    });
  });
});
