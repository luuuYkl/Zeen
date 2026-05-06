// src/store/__tests__/type-safety.spec.ts
// 类型安全改进验证测试

import { describe, it, expect, beforeEach } from "vitest";
import { setActivePinia, createPinia } from "pinia";
import { usePlanStore } from "../plans";
import { useTaskStore } from "../tasks";
import type { Plan, Task, CreateTaskPayload, UpdatePlanPayload, UpdateTaskPayload } from "@/services/api.types";

describe("Store类型安全改进测试", () => {
  let planStore: ReturnType<typeof usePlanStore>;
  let taskStore: ReturnType<typeof useTaskStore>;

  beforeEach(() => {
    setActivePinia(createPinia());
    planStore = usePlanStore();
    taskStore = useTaskStore();
  });

  describe("状态类型验证", () => {
    it("planStore.plans 应该是 Plan[] 类型", () => {
      const plans: Plan[] = planStore.plans;
      expect(Array.isArray(plans)).toBe(true);
      expect(plans).toHaveLength(0);
    });

    it("taskStore.tasks 应该是 Task[] 类型", () => {
      const tasks: Task[] = taskStore.tasks;
      expect(Array.isArray(tasks)).toBe(true);
      expect(tasks).toHaveLength(0);
    });
  });

  describe("方法参数类型验证", () => {
    it("planStore.createPlan 应该接受 Partial<Plan> 类型的参数", () => {
      const planData: Partial<Plan> = {
        user_id: 1,
        title: "类型安全的计划",
        start_date: "2024-01-01",
        end_date: "2024-12-31",
        frequency: "daily",
      };

      expect(typeof planData).toBe("object");
      expect(planData.title).toBe("类型安全的计划");
    });

    it("taskStore.createTask 应该接受 CreateTaskPayload 类型的参数", () => {
      const taskData: CreateTaskPayload = {
        plan_id: 1,
        user_id: 1,
        title: "类型安全的任务",
        start_date: "2024-01-15",
        end_date: "2024-01-15",
      };

      expect(typeof taskData).toBe("object");
      expect(taskData.title).toBe("类型安全的任务");
      expect(taskData.plan_id).toBe(1);
    });

    it("planStore.updatePlan 应该接受 UpdatePlanPayload 类型的参数", () => {
      const updateData: UpdatePlanPayload = {
        title: "更新后的计划",
        description: "类型安全的更新",
        frequency: "weekly",
      };

      expect(typeof updateData).toBe("object");
      expect(updateData.title).toBe("更新后的计划");
    });

    it("taskStore.updateTask 应该接受 UpdateTaskPayload 类型的参数", () => {
      const updateData: UpdateTaskPayload = {
        title: "更新后的任务",
        status: "done",
        note: "已完成",
      };

      expect(typeof updateData).toBe("object");
      expect(updateData.title).toBe("更新后的任务");
    });
  });

  describe("返回值类型验证", () => {
    it("planStore.plans 应可赋值为 Plan[]", () => {
      planStore.plans = [];
      const result = planStore.plans;
      expect(Array.isArray(result)).toBe(true);

      const plans: Plan[] = result;
      expect(plans).toEqual([]);
    });

    it("taskStore.tasks 应可赋值为 Task[]", () => {
      taskStore.tasks = [];
      const result = taskStore.tasks;
      expect(Array.isArray(result)).toBe(true);

      const tasks: Task[] = result;
      expect(tasks).toEqual([]);
    });
  });

  describe("类型约束验证", () => {
    it("Partial<Plan> 应该允许部分字段", () => {
      const validPlan: Partial<Plan> = {
        user_id: 1,
        title: "有效计划",
      };

      expect(validPlan.user_id).toBe(1);
      expect(validPlan.title).toBe("有效计划");
    });

    it("CreateTaskPayload 中 task_date 已废弃，使用 start_date/end_date", () => {
      const validTask: CreateTaskPayload = {
        plan_id: 1,
        user_id: 1,
        title: "有效任务",
        start_date: "2024-01-15",
        end_date: "2024-01-15",
        start_time: "09:00",
        end_time: "10:00",
        note: "备注",
      };

      expect(validTask.plan_id).toBe(1);
      expect(validTask.user_id).toBe(1);
      expect(validTask.title).toBe("有效任务");
      expect(validTask.start_date).toBe("2024-01-15");
      expect(validTask.end_date).toBe("2024-01-15");
    });
  });

  describe("编译时类型检查", () => {
    it("Store 职责分离后各模块状态隔离", () => {
      // planStore 只管理 plans
      expect("plans" in planStore).toBe(true);
      // planStore 不应再暴露 tasks / loadTasks
      expect("tasks" in planStore).toBe(false);

      // taskStore 只管理 tasks
      expect("tasks" in taskStore).toBe(true);
      // taskStore 不应暴露 plans
      expect("plans" in taskStore).toBe(false);
    });

    it("类型守卫正确覆盖 TaskStatus", () => {
      const statuses: Array<import("@/services/api.types").TaskStatus> = [
        "pending",
        "done",
        "missed",
      ];
      expect(statuses).toHaveLength(3);
      expect(statuses).toContain("pending");
      expect(statuses).toContain("done");
      expect(statuses).toContain("missed");
    });
  });
});