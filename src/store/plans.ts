// src/store/plans.ts
// 计划状态管理 - 负责计划(Plan)的 CRUD 操作
// 任务(Task)相关操作已统一迁移到 useTaskStore

import { defineStore } from "pinia";
import { ref } from "vue";
import { planAPI } from "@/services/data-layer";
import { getUserId } from "@/composables/useUserId";
import type { Plan, UpdatePlanPayload } from "@/services/api.types";

/**
 * 计划 Store
 * 管理用户创建的习惯养成计划
 * - 任务相关操作请使用 useTaskStore
 */
export const usePlanStore = defineStore("plans", () => {
  // ========== 状态 ==========

  /** 计划列表 */
  const plans = ref<Plan[]>([]);

  // ========== 计划管理 ==========

  /**
   * 加载所有计划
   * 从后端获取并替换本地缓存
   * @returns 计划列表
   */
  async function loadPlans() {
    const userId = await getUserId();
    if (userId) {
      plans.value = await planAPI.list(userId) as any;
    } else {
      plans.value = [];
    }
    return plans.value;
  }

  /**
   * 创建新计划
   * @param planData 计划数据
   * @returns 创建的计划对象
   * @note 如果返回的计划ID已存在，则更新现有计划而非新增
   */
  async function createPlan(planData: Partial<Plan>) {
    const newPlan = await planAPI.create(planData as any) as any;

    if (!newPlan || newPlan.id == null) {
      throw new Error('创建计划失败：服务端返回数据为空，请重试');
    }

    // 检查是否已存在相同ID的计划
    const existingIndex = plans.value.findIndex((p) => p.id === newPlan.id);

    if (existingIndex !== -1) {
      // ID已存在，更新现有计划
      plans.value[existingIndex] = newPlan;
    } else {
      // 新增计划
      plans.value.push(newPlan);
    }

    return newPlan;
  }

  /**
   * 更新计划信息
   * @param id 计划ID
   * @param data 更新内容
   * @returns 更新后的计划对象
   */
  async function updatePlan(id: number, data: UpdatePlanPayload) {
    const updated = await planAPI.update(id, data as any) as any;
    const i = plans.value.findIndex((p) => p.id === id);
    if (i !== -1) plans.value[i] = updated;
    return updated;
  }

  /**
   * 删除计划
   * @param id 计划ID
   */
  async function removePlan(id: number) {
    await planAPI.delete(id);
    const i = plans.value.findIndex((p) => p.id === id);
    if (i !== -1) plans.value.splice(i, 1);
  }

  /**
   * 获取单个计划的缓存对象
   * @param id 计划ID
   * @returns 计划对象或 null
   */
  function getPlan(id: number) {
    return plans.value.find((p) => p.id === id) ?? null;
  }

  // ========== 导出 ==========

  return {
    // 计划相关
    plans,
    loadPlans,
    createPlan,
    updatePlan,
    removePlan,
    getPlan,
  };
});
