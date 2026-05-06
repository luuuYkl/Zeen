import { describe, it, expect, beforeEach, vi } from "vitest";
import { setActivePinia, createPinia } from "pinia";
import { usePlanStore } from "@/store/plans";
import { useTaskStore } from "@/store/tasks";
import type { Plan, UpdatePlanPayload, CreateTaskPayload, UpdateTaskPayload } from "@/services/api.types";
import type { Task, TaskStatus } from "@/services/api.types";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const createMockPlan = (overrides: Partial<Plan> = {}): Plan => ({
  id: 1,
  user_id: 1,
  title: "测试计划",
  description: "测试描述",
  start_date: "2024-01-01",
  end_date: "2024-01-31",
  frequency: "daily",
  created_at: "2024-01-01T00:00:00.000Z",
  ...overrides,
});

const createMockTask = (overrides: Partial<Task> = {}): Task => ({
  id: 1,
  plan_id: 1,
  user_id: 1,
  title: "测试任务",
  start_date: "2024-01-15",
  end_date: "2024-01-15",
  start_time: null,
  end_time: null,
  status: "pending" as TaskStatus,
  note: null,
  repeat_end_date: null,
  repeat_group_id: null,
  created_at: "2024-01-01T00:00:00.000Z",
  ...overrides,
});

// ---------------------------------------------------------------------------
// Module mocks
// ---------------------------------------------------------------------------

vi.mock("@/services/api", () => ({
  API: {
    fetchPlans: vi.fn(),
    addPlan: vi.fn(),
    updatePlan: vi.fn(),
    deletePlan: vi.fn(),
    fetchTasks: vi.fn(),
    createTask: vi.fn(),
    updateTask: vi.fn(),
    deleteTask: vi.fn(),
  },
}));

vi.mock("@/services/data-layer", () => ({
  planAPI: {
    list: vi.fn(() => []),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  taskAPI: {
    list: vi.fn(() => []),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    updateStatus: vi.fn(),
  },
}));

vi.mock("@/composables/useUserId", () => ({
  getUserId: vi.fn(() => Promise.resolve(1)),
}));

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("planStore & taskStore", () => {
  let planStore: ReturnType<typeof usePlanStore>;
  let taskStore: ReturnType<typeof useTaskStore>;

  beforeEach(() => {
    setActivePinia(createPinia());
    planStore = usePlanStore();
    taskStore = useTaskStore();
    vi.clearAllMocks();
  });

  // =========================================================================
  // 初始化状态
  // =========================================================================
  describe("初始化状态", () => {
    it("plans 初始为空数组", () => {
      expect(planStore.plans).toEqual([]);
    });

    it("taskStore.tasks 初始为空数组", () => {
      expect(taskStore.tasks).toEqual([]);
    });
  });

  // =========================================================================
  // 计划 CRUD（planStore）
  // =========================================================================
  describe("计划操作", () => {
    it("应该能加载计划列表", async () => {
      const { planAPI } = await import("@/services/data-layer");
      const mockPlans: Plan[] = [createMockPlan()];
      (planAPI.list as any).mockResolvedValue(mockPlans);

      const result = await planStore.loadPlans();
      expect(result).toEqual(mockPlans);
      expect(planStore.plans).toEqual(mockPlans);
    });

    it("应该能创建计划", async () => {
      const { planAPI } = await import("@/services/data-layer");
      const created = createMockPlan({ id: 1, title: "新计划" });
      (planAPI.create as any).mockResolvedValue(created);

      const planData: Partial<Plan> = {
        user_id: 1,
        title: "新计划",
        start_date: "2024-01-01",
        end_date: "2024-01-31",
        frequency: "daily",
      };
      const result = await planStore.createPlan(planData);
      expect(result).toEqual(created);
      expect(planStore.plans).toContainEqual(created);
    });

    it("应该能更新计划", async () => {
      const { planAPI } = await import("@/services/data-layer");
      const existing = createMockPlan();
      planStore.plans = [existing];
      const updated = { ...existing, title: "更新后" };
      (planAPI.update as any).mockResolvedValue(updated);

      const payload: UpdatePlanPayload = { title: "更新后" };
      const result = await planStore.updatePlan(1, payload);
      expect(result).toEqual(updated);
      expect(planStore.plans[0].title).toBe("更新后");
    });

    it("应该能删除计划", async () => {
      const { planAPI } = await import("@/services/data-layer");
      const existing = createMockPlan();
      planStore.plans = [existing];
      (planAPI.delete as any).mockResolvedValue(undefined);

      await planStore.removePlan(1);
      expect(planStore.plans).toHaveLength(0);
    });

    it("应该能通过 ID 获取计划", () => {
      const p = createMockPlan();
      planStore.plans = [p];
      expect(planStore.getPlan(1)).toEqual(p);
      expect(planStore.getPlan(999)).toBeNull();
    });
  });

  // =========================================================================
  // 任务操作（taskStore）
  // =========================================================================
  describe("任务操作（taskStore）", () => {
    it("应该能加载任务列表", async () => {
      const { taskAPI } = await import("@/services/data-layer");
      const mockTasks: Task[] = [createMockTask()];
      (taskAPI.list as any).mockResolvedValue(mockTasks);

      const result = await taskStore.loadTasks();
      expect(result).toBeUndefined(); // loadTasks 不返回值
      expect(taskStore.tasks).toEqual(mockTasks);
    });

    it("应该能按 plan_id 过滤加载任务", async () => {
      const { taskAPI } = await import("@/services/data-layer");
      const planId = 42;
      const mockTasks: Task[] = [
        createMockTask({ plan_id: planId }),
        createMockTask({ id: 2, plan_id: planId }),
      ];
      // taskAPI.list 返回所有任务，loadTasks 内部按 planId 过滤
      (taskAPI.list as any).mockResolvedValue(mockTasks);

      await taskStore.loadTasks(planId);
      expect(taskStore.tasks).toEqual(mockTasks);
    });

    it("应该能创建任务", async () => {
      const { taskAPI } = await import("@/services/data-layer");
      const taskPayload: CreateTaskPayload = {
        plan_id: 1,
        user_id: 1,
        title: "新任务",
        start_date: "2024-01-15",
        end_date: "2024-01-15",
      };
      const createdTask = createMockTask(taskPayload);
      (taskAPI.create as any).mockResolvedValue(createdTask);

      const result = await taskStore.createTask(taskPayload);
      expect(result).toEqual(createdTask);
      expect(taskStore.tasks).toContainEqual(createdTask);
    });

    it("应该能更新任务", async () => {
      const { taskAPI } = await import("@/services/data-layer");
      const existingTask = createMockTask();
      taskStore.tasks = [existingTask];
      const updateData: UpdateTaskPayload = { title: "更新后的任务" };
      const updatedTask = { ...existingTask, ...updateData };
      (taskAPI.update as any).mockResolvedValue(updatedTask);

      const result = await taskStore.updateTask(1, updateData);
      expect(result).toEqual(updatedTask);
      expect(taskStore.tasks[0]).toEqual(updatedTask);
    });

    it("应该能删除任务", async () => {
      const { taskAPI } = await import("@/services/data-layer");
      const taskToDelete = createMockTask();
      taskStore.tasks = [taskToDelete];
      (taskAPI.delete as any).mockResolvedValue(undefined);

      await taskStore.deleteTask(1);
      expect(taskStore.tasks).toHaveLength(0);
    });

    it("应该能切换任务状态（pending → done）", async () => {
      const { taskAPI } = await import("@/services/data-layer");
      const task = createMockTask({ status: "pending" });
      taskStore.tasks = [task];
      const updatedTask = { ...task, status: "done" as TaskStatus };
      (taskAPI.updateStatus as any).mockResolvedValue(updatedTask);

      await taskStore.toggleTaskStatus(1);
      // toggleTaskStatus 调用 toggleStatus，后者用 Object.assign 修改原 task
      expect(taskStore.tasks[0].status).toBe("done");
    });

    it("应该能切换任务状态（done → pending）", async () => {
      const { taskAPI } = await import("@/services/data-layer");
      const task = createMockTask({ status: "done" });
      taskStore.tasks = [task];
      const updatedTask = { ...task, status: "pending" as TaskStatus };
      (taskAPI.updateStatus as any).mockResolvedValue(updatedTask);

      await taskStore.toggleTaskStatus(1);
      expect(taskStore.tasks[0].status).toBe("pending");
    });

    it("应该处理不存在的任务切换状态", async () => {
      taskStore.tasks = [];
      // toggleStatus 中找不到任务直接 return undefined
      const result = await taskStore.toggleTaskStatus(999);
      expect(result).toBeUndefined();
    });

    it("应该在更新失败时回滚本地状态", async () => {
      const { taskAPI } = await import("@/services/data-layer");
      const existingTask = createMockTask();
      taskStore.tasks = [existingTask];
      const updateData: UpdateTaskPayload = { title: "不会生效的更新" };
      (taskAPI.update as any).mockRejectedValue(new Error("更新失败"));

      await expect(taskStore.updateTask(1, updateData)).rejects.toThrow(
        "更新失败",
      );
      // 状态应该保持不变（先改后回滚的模式，这里 API 失败所以没改）
      expect(taskStore.tasks[0].title).toBe("测试任务");
    });
  });

  // =========================================================================
  // 状态持久化验证
  // =========================================================================
  describe("状态持久化验证", () => {
    it("应该在操作后保持状态一致性", async () => {
      const { planAPI, taskAPI } = await import("@/services/data-layer");

      const createdPlan = createMockPlan({ id: 1, title: "测试计划" });
      const createdTask = createMockTask({
        id: 1,
        plan_id: 1,
        user_id: 1,
        title: "测试任务",
        status: "pending",
      });
      (planAPI.create as any).mockResolvedValue(createdPlan);
      (taskAPI.create as any).mockResolvedValue(createdTask);

      // 创建计划 (planStore)
      const planData: Partial<Plan> = {
        user_id: 1,
        title: "测试计划",
        start_date: "2024-01-01",
        end_date: "2024-01-31",
        frequency: "daily",
      };
      await planStore.createPlan(planData);
      expect(planStore.plans).toHaveLength(1);

      // 创建任务 (taskStore)
      const taskPayload: CreateTaskPayload = {
        plan_id: 1,
        user_id: 1,
        title: "测试任务",
        start_date: "2024-01-15",
        end_date: "2024-01-15",
      };
      await taskStore.createTask(taskPayload);
      expect(taskStore.tasks).toHaveLength(1);

      // 验证关联关系
      expect(taskStore.tasks[0].plan_id).toBe(1);
      expect(taskStore.tasks[0].user_id).toBe(1);
    });

    it("应该正确处理并发操作", async () => {
      const { planAPI, taskAPI } = await import("@/services/data-layer");

      (planAPI.list as any).mockImplementation(
        () =>
          new Promise((resolve) =>
            setTimeout(
              () => resolve([createMockPlan({ id: 1, title: "计划1" })]),
              100,
            ),
          ),
      );
      (taskAPI.list as any).mockImplementation(
        () =>
          new Promise((resolve) =>
            setTimeout(
              () => resolve([createMockTask({ id: 1, title: "任务1" })]),
              50,
            ),
          ),
      );

      const [plans, tasks] = await Promise.all([
        planStore.loadPlans(),
        taskStore.loadTasks(),
      ]);

      expect(plans).toBeDefined();
      expect(plans).toHaveLength(1);
      // loadTasks 不返回值，验证 store 状态
      expect(taskStore.tasks).toHaveLength(1);
      expect(planStore.plans).toHaveLength(1);
    });
  });

  // =========================================================================
  // 边界条件测试
  // =========================================================================
  describe("边界条件测试", () => {
    it("应该处理空的数据列表", async () => {
      const { planAPI, taskAPI } = await import("@/services/data-layer");
      (planAPI.list as any).mockResolvedValue([]);
      (taskAPI.list as any).mockResolvedValue([]);

      await planStore.loadPlans();
      await taskStore.loadTasks();

      expect(planStore.plans).toEqual([]);
      expect(taskStore.tasks).toEqual([]);
    });

    it("应该处理重复的ID（计划）", async () => {
      const { planAPI } = await import("@/services/data-layer");
      const plan1 = createMockPlan({ id: 1, title: "计划1" });
      planStore.plans = [plan1];

      const plan2 = createMockPlan({ id: 1, title: "计划2" });
      (planAPI.create as any).mockResolvedValue(plan2);

      await planStore.createPlan({
        user_id: 1,
        title: "计划2",
        start_date: "2024-02-01",
        end_date: "2024-02-29",
        frequency: "daily",
      });

      // 相同 ID 应该更新而不是添加
      expect(planStore.plans).toHaveLength(1);
      expect(planStore.plans[0].title).toBe("计划2");
    });
  });
});