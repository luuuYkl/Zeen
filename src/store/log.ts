// src/store/log.ts
// 日志状态管理 - 处理AI生成的每日任务总结日志

import { defineStore } from "pinia";
import { ref } from "vue";
import type { LogEntry, GenerateLogContext } from "@/services/generate-log";
import { generateDailyLog } from "@/services/generate-log";
import type { Task, ScheduleItem, Plan } from "@/services/api.types";
import { logAPI, taskAPI, planAPI } from "@/services/data-layer";
import { getUserId } from "@/composables/useUserId";
import {
  getStorageSync,
  setStorageSync,
  STORAGE_KEYS,
} from "@/services/local-storage";

/**
 * 日志 Store
 * 管理用户的每日任务日志记录
 */
export const useLogStore = defineStore("log", () => {
  // ========== 状态 ==========

  /** 日志列表 */
  const logs = ref<LogEntry[]>([]);

  /** 加载状态 */
  const loading = ref(false);

  // ========== 辅助方法 ==========

  /**
   * 获取用户日志的存储键
   */
  function getLogStorageKey(userId: number): string {
    return `${STORAGE_KEYS.LOGS_PREFIX}${userId}`;
  }

  /**
   * 兼容旧版 localStorage 结构（无前缀裸 key）
   * 供历史代码与单测继续读取 logs_${userId}
   */
  function syncLegacyLogStorage(userId: number, value: LogEntry[]) {
    try {
      localStorage.setItem(`logs_${userId}`, JSON.stringify(value));
    } catch (error) {
      console.warn("写入旧版日志缓存失败", error);
    }
  }

  // ========== 公共方法 ==========

  /**
   * 加载用户的历史日志
   * @param userId 用户ID
   * @param startDate 起始日期（可选）
   * @param endDate 结束日期（可选）
   * @returns 日志列表
   */
  async function loadLogs(userId: number, startDate?: string, endDate?: string) {
    loading.value = true;
    try {
      // 优先通过 data-layer 加载（Electron 下走 SQLite，Web 下走 localStorage）
      if (startDate && endDate) {
        logs.value = await logAPI.getByDateRange(userId, startDate, endDate) as any;
      } else {
        logs.value = await logAPI.list(userId) as any;
      }

      // 如果 data-layer 返回空，降级到 localStorage
      if (!logs.value || logs.value.length === 0) {
        const key = getLogStorageKey(userId);
        logs.value = getStorageSync<LogEntry[]>(key) ?? [];
      }

      return logs.value;
    } finally {
      loading.value = false;
    }
  }

  /**
   * 获取指定日期的日志
   */
  async function getLogByDate(date: string): Promise<LogEntry | null> {
    // 先从内存查找
    const cached = logs.value.find((log) => log.date === date);
    if (cached) return cached;

    // 从 data-layer 查找
    const userId = await getUserId();
    if (userId) {
      const result = await logAPI.getByDate(userId, date) as any;
      if (result) return result;
    }

    // 降级：从本地缓存查找
    return logs.value.find((log) => log.date === date) ?? null;
  }

  /**
   * 生成或更新日志
   * 每天只保留一条日志，多次调用会覆盖更新当天内容
   * @param userId 用户ID
   * @param tasks 当日任务列表
   * @param schedules 当日日程列表
   * @param focusTimeSeconds 当日番茄钟专注时间（秒），传入后优先于任务计划时长
   * @param targetDate 目标日期（默认今天），用于重新生成历史日志
   * @returns 生成的日志对象
   */
  async function generateTodayLog(
    userId: number,
    tasks: Task[],
    schedules: ScheduleItem[] = [],
    focusTimeSeconds?: number,
    targetDate?: string,
  ) {
    const date = targetDate || new Date().toISOString().slice(0, 10);
    const key = getLogStorageKey(userId);

    // 尝试补充最近任务与计划上下文（用于 AI 跨任务综合分析）
    let aiContext: GenerateLogContext | undefined;
    try {
      const [allTasksRaw, allPlansRaw] = await Promise.all([
        taskAPI.list(userId),
        planAPI.list(userId),
      ]);
      const allTasks = Array.isArray(allTasksRaw) ? allTasksRaw.filter((t: any) => t && typeof t === "object") : [];
      const allPlans = Array.isArray(allPlansRaw) ? allPlansRaw.filter((p: any) => p && typeof p === "object") : [];
      aiContext = {
        recentTasks: allTasks as Task[],
        recentPlans: allPlans as Plan[],
        lookbackDays: 14,
      };
    } catch (error) {
      console.warn("加载 AI 日志上下文失败，将仅使用当日数据", error);
    }

    // 生成新的日志内容（客户端 AI 生成）
    const newLog = await generateDailyLog(
      userId,
      tasks,
      schedules,
      date,
      focusTimeSeconds,
      aiContext,
    );

    // 通过 data-layer 保存（Electron 下走 SQLite IPC）
    try {
      const saved = await logAPI.upsert({
        user_id: userId,
        date,
        content: newLog.content || '',
        tasks_done: newLog.tasks_done ?? tasks.filter(t => t.status === 'done').length,
        tasks_total: newLog.tasks_total ?? tasks.length,
        schedules_done: newLog.schedules_done ?? schedules.filter(s => s.completed).length,
        schedules_total: newLog.schedules_total ?? schedules.length,
        mood: (newLog.mood as any) || null,
        work_hours: (newLog.work_hours as any) || null,
        highlight: (newLog.highlight as any) || null,
        efficiency_periods: (newLog.efficiency_periods as any) || null,
      }) as any;

      if (saved) {
        // 更新本地列表
        const idx = logs.value.findIndex((l) => l.date === date);
        if (idx !== -1) {
          logs.value[idx] = saved;
        } else {
          logs.value.unshift(saved);
        }
        // 同步写入本地缓存，便于离线访问与测试环境回归
        setStorageSync(key, logs.value);
        syncLegacyLogStorage(userId, logs.value);
        return saved;
      }
    } catch (error) {
      console.warn("日志保存失败，使用本地存储", error);
    }

    // 降级：保存到本地存储
    let existingLogs: LogEntry[] = getStorageSync<LogEntry[]>(key) ?? [];
    const dateLogIndex = existingLogs.findIndex((log) => log.date === date);

    if (dateLogIndex !== -1) {
      newLog.id = existingLogs[dateLogIndex].id;
      existingLogs[dateLogIndex] = newLog;
    } else {
      existingLogs = existingLogs.filter((log) => log.date !== date);
      existingLogs.unshift(newLog);
    }

    setStorageSync(key, existingLogs);
    syncLegacyLogStorage(userId, existingLogs);
    logs.value = [...existingLogs];
    return newLog;
  }

  // ========== 导出 ==========

  return {
    logs,
    loading,
    loadLogs,
    getLogByDate,
    generateTodayLog,
  };
});
