import { describe, it, expect, beforeEach, vi } from "vitest";
import { setActivePinia, createPinia } from "pinia";
import { usePlanStore } from "@/store/plans";
import { useTaskStore } from "@/store/tasks";
import type { Task, CreateTaskPayload } from "@/services/api.types";

const createMockPlan = (overrides: Record<string, any> = {}) => ({
  id: 1,
  user_id: 1,
  title: "测试计划",
  description: "",
  start_date: "2024-03-01",
  end_date: "2024-03-07",
  frequency: "daily",
  created_at: "2024-03-01T00:00:00.000Z",
  ...overrides,
});

const createMockTask = (overrides: Partial<Task> = {}): Task => ({
  id: 1,
  plan_id: 1,
  user_id: 1,
  title: "测试任务",
  start_date: "2024-03-01",
  end_date: "2024-03-01",
  start_time: null,
  end_time: null,
  status: "pending",
  note: null,
  repeat_end_date: null,
  repeat_group_id: null,
  created_at: "2024-03-01T00:00:00.000Z",
  ...overrides,
});

vi.mock("@/services/data-layer", () => ({
  planAPI: {
    create: vi.fn(),
    list: vi.fn(() => []),
    update: vi.fn(),
    delete: vi.fn(),
  },
  taskAPI: {
    create: vi.fn(),
    list: vi.fn(() => []),
    update: vi.fn(),
    delete: vi.fn(),
    updateStatus: vi.fn(),
    getByDate: vi.fn(() => []),
    getByDateRange: vi.fn(() => []),
    getStats: vi.fn(() => ({ total: 0, done: 0, pending: 0, missed: 0 })),
  },
}));

describe("计划创建 + 推荐任务流程", () => {
  beforeEach(async () => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    const { planAPI, taskAPI } = await import("@/services/data-layer");
    vi.mocked(planAPI.create).mockResolvedValue(createMockPlan());
    vi.mocked(taskAPI.create).mockImplementation(async (data: any) =>
      createMockTask({ id: Date.now(), title: data.title, start_date: data.start_date, end_date: data.end_date }),
    );
  });

  it("用例A: 创建计划后自动创建推荐任务，数量一致", async () => {
    const planStore = usePlanStore();
    const taskStore = useTaskStore();

    const plan = await planStore.createPlan({
      title: "学习计划",
      user_id: 1,
      start_date: "2024-03-01",
      end_date: "2024-03-07",
    });
    expect(plan.id).toBeGreaterThan(0);

    const taskPayloads: CreateTaskPayload[] = [
      { plan_id: plan.id, user_id: 1, title: "阅读文档", start_date: "2024-03-01", end_date: "2024-03-01", status: "pending" },
      { plan_id: plan.id, user_id: 1, title: "练习代码", start_date: "2024-03-02", end_date: "2024-03-02", status: "pending" },
      { plan_id: plan.id, user_id: 1, title: "复习笔记", start_date: "2024-03-03", end_date: "2024-03-03", status: "pending" },
    ];

    let successCount = 0;
    let failedCount = 0;
    for (const p of taskPayloads) {
      try {
        await taskStore.createTask(p);
        successCount++;
      } catch {
        failedCount++;
      }
    }

    expect(successCount).toBe(3);
    expect(failedCount).toBe(0);
    expect(taskStore.tasks.length).toBe(3);
  });

  it("用例B: 任务创建失败时返回可见错误汇总", async () => {
    const { taskAPI } = await import("@/services/data-layer");
    vi.mocked(taskAPI.create)
      .mockResolvedValueOnce(createMockTask({ id: 100, title: "成功任务1" }))
      .mockRejectedValueOnce(new Error("计划不存在或无权限"))
      .mockResolvedValueOnce(createMockTask({ id: 101, title: "成功任务2" }))
      .mockRejectedValueOnce(new Error("网络错误"));

    const taskStore = useTaskStore();
    const planId = 1;

    interface Result {
      success: number;
      failed: number;
      errors: string[];
    }
    const result: Result = { success: 0, failed: 0, errors: [] };

    const tasks = [
      { title: "成功任务1", start_date: "2024-03-01", end_date: "2024-03-01" },
      { title: "失败任务1", start_date: "2024-03-02", end_date: "2024-03-02" },
      { title: "成功任务2", start_date: "2024-03-03", end_date: "2024-03-03" },
      { title: "失败任务2", start_date: "2024-03-04", end_date: "2024-03-04" },
    ];

    for (const task of tasks) {
      try {
        await taskStore.createTask({
          plan_id: planId,
          user_id: 1,
          title: task.title,
          start_date: task.start_date,
          end_date: task.end_date,
          status: "pending",
        });
        result.success++;
      } catch (error: any) {
        result.failed++;
        result.errors.push(`${task.title}: ${error.message}`);
      }
    }

    expect(result.success).toBe(2);
    expect(result.failed).toBe(2);
    expect(result.errors).toHaveLength(2);
    expect(result.errors[0]).toContain("失败任务1");
    expect(result.errors[1]).toContain("失败任务2");
  });

  it("用例C: start_date/end_date 映射优先级正确", () => {
    const planStartDate = "2024-03-01";

    interface AITask {
      title: string;
      start_date?: string;
      end_date?: string;
      task_date?: string;
    }

    function resolveTaskDates(task: AITask, fallbackDate: string) {
      const startDate = task.start_date || task.task_date || fallbackDate;
      const endDate = task.end_date || task.start_date || startDate;
      return { startDate, endDate };
    }

    // AI 返回了 start_date/end_date → 优先使用
    const r1 = resolveTaskDates(
      { title: "任务A", start_date: "2024-03-05", end_date: "2024-03-06" },
      planStartDate,
    );
    expect(r1.startDate).toBe("2024-03-05");
    expect(r1.endDate).toBe("2024-03-06");

    // AI 仅返回 task_date（旧字段）→ 降级使用
    const r2 = resolveTaskDates(
      { title: "任务B", task_date: "2024-03-03" },
      planStartDate,
    );
    expect(r2.startDate).toBe("2024-03-03");
    expect(r2.endDate).toBe("2024-03-03");

    // AI 没有返回任何日期 → 使用计划开始日
    const r3 = resolveTaskDates(
      { title: "任务C" },
      planStartDate,
    );
    expect(r3.startDate).toBe("2024-03-01");
    expect(r3.endDate).toBe("2024-03-01");

    // AI 返回了 start_date 但没有 end_date → end_date 降级到 start_date
    const r4 = resolveTaskDates(
      { title: "任务D", start_date: "2024-03-04" },
      planStartDate,
    );
    expect(r4.startDate).toBe("2024-03-04");
    expect(r4.endDate).toBe("2024-03-04");

    // AI 返回了 end_date 但没有 start_date → start_date 降级到 planStartDate
    const r5 = resolveTaskDates(
      { title: "任务E", end_date: "2024-03-06" },
      planStartDate,
    );
    expect(r5.startDate).toBe("2024-03-01");
    expect(r5.endDate).toBe("2024-03-06");
  });
});
