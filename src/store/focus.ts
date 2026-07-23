import { defineStore } from "pinia";
import { ref, computed, watch } from "vue";
import type { Task } from "@/services/api.types";
import { useTaskStore } from "./tasks";
import { useUserStore } from "./user";

/**
 * 专注阶段类型
 */
export type FocusPhase = "idle" | "work" | "shortBreak" | "longBreak";

/**
 * 专注 session 记录
 */
export interface FocusSession {
  id: string;
  taskId: number | null;
  taskTitle: string;
  startTime: number; // 时间戳
  endTime: number; // 时间戳
  duration: number; // 实际专注秒数
  plannedDuration: number; // 计划时长秒数
  phase: FocusPhase;
  completed: boolean; // 是否完整完成
  date: string; // YYYY-MM-DD
}

/**
 * 番茄钟配置
 */
export interface PomodoroConfig {
  workDuration: number; // 工作时长（秒），默认 25*60
  shortBreakDuration: number; // 短休息（秒），默认 5*60
  longBreakDuration: number; // 长休息（秒），默认 15*60
  cyclesBeforeLongBreak: number; // 几个周期后长休息，默认 4
}

function getConfigKey(userId: number): string {
  return `scheduleapp_focus_config_${userId}`;
}
function getSessionsKey(userId: number): string {
  return `scheduleapp_focus_sessions_${userId}`;
}
function getSyncKey(userId: number): string {
  return `scheduleapp_focus_sync_${userId}`;
}

// 旧版全局 key（兼容迁移用）
const LEGACY_CONFIG_KEY = "scheduleapp_focus_config";
const LEGACY_SESSIONS_KEY = "scheduleapp_focus_sessions";
const LEGACY_SYNC_KEY = "scheduleapp_focus_sync";

/**
 * 跨窗口同步的专注状态
 */
export interface FocusSyncState {
  phase: FocusPhase;
  timeRemaining: number;
  isPaused: boolean;
  taskTitle: string;
  plannedDuration: number;
  updatedAt: number;
}

const DEFAULT_CONFIG: PomodoroConfig = {
  workDuration: 25 * 60,
  shortBreakDuration: 5 * 60,
  longBreakDuration: 15 * 60,
  cyclesBeforeLongBreak: 4,
};

function loadConfig(userId: number): PomodoroConfig {
  if (!userId) return { ...DEFAULT_CONFIG };
  try {
    let raw = localStorage.getItem(getConfigKey(userId));
    // 兼容旧数据：新 key 不存在时读旧 key
    if (!raw) raw = localStorage.getItem(LEGACY_CONFIG_KEY);
    if (raw) return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return { ...DEFAULT_CONFIG };
}

function saveConfig(config: PomodoroConfig, userId: number) {
  if (!userId) return;
  localStorage.setItem(getConfigKey(userId), JSON.stringify(config));
}

function loadSessions(userId: number): FocusSession[] {
  if (!userId) return [];
  try {
    let raw = localStorage.getItem(getSessionsKey(userId));
    // 兼容旧数据
    if (!raw) raw = localStorage.getItem(LEGACY_SESSIONS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return [];
}

function saveSessions(sessions: FocusSession[], userId: number) {
  if (!userId) return;
  localStorage.setItem(getSessionsKey(userId), JSON.stringify(sessions));
}

/**
 * 专注模式 Store
 * 管理专注模式的全局状态，包括弹窗显示、任务选择、番茄钟状态、专注记录等
 */
export const useFocusStore = defineStore("focus", () => {
  const taskStore = useTaskStore();
  const userStore = useUserStore();
  const currentUserId = computed(() => userStore.user?.id || 0);

  // ========== 基础状态 ==========

  /** 是否显示任务选择弹窗 */
  const showTaskSelector = ref(false);

  /** 选中的任务ID */
  const selectedTaskId = ref<number | null>(null);

  /** 今日任务列表（用于弹窗显示） */
  const todayTasks = ref<Task[]>([]);

  // ========== 番茄钟状态 ==========

  const config = ref<PomodoroConfig>(loadConfig(currentUserId.value));
  const currentPhase = ref<FocusPhase>("idle");
  const timeRemaining = ref(0); // 当前阶段剩余秒数
  const isPaused = ref(false);
  const currentCycle = ref(0); // 当前周期数（从0开始）
  const sessionStartTime = ref<number>(0); // 当前session开始时间戳

  // ========== 内部 tick 定时器（store 内统一驱动，不依赖页面组件） ==========
  let tickInterval: ReturnType<typeof setInterval> | null = null;
  const GLOBAL_FOCUS_TIMEOUT = 20_000; // 20s 无心跳视为过期

  /** 从 localStorage 扫描所有窗口的专注同步状态，检查是否有活跃会话 */
  function readGlobalSyncState(): FocusSyncState | null {
    let best: FocusSyncState | null = null;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (key.startsWith("scheduleapp_focus_sync"))) {
        try {
          const raw = localStorage.getItem(key);
          if (raw) {
            const parsed = JSON.parse(raw) as FocusSyncState;
            if (!best || parsed.updatedAt > best.updatedAt) {
              best = parsed;
            }
          }
        } catch { /* skip */ }
      }
    }
    if (best && best.phase !== "idle" && Date.now() - best.updatedAt < GLOBAL_FOCUS_TIMEOUT) {
      return best;
    }
    return null;
  }

  /** 检查是否有其他窗口正在专注中（本窗口除外） */
  const isGloballyActive = computed(() => {
    const state = readGlobalSyncState();
    return state !== null;
  });

  /** 从 sync key 回填本窗口的专注状态（跨窗口初始化同步） */
  function hydrateFromSyncState() {
    const state = readGlobalSyncState();
    if (state && state.phase !== "idle") {
      currentPhase.value = state.phase;
      timeRemaining.value = state.timeRemaining;
      isPaused.value = state.isPaused;
      if (state.taskTitle && !selectedTaskId.value) {
        const matched = taskStore.tasks.find((t) => t.title === state.taskTitle);
        if (matched) selectedTaskId.value = matched.id;
      }
    } else {
      clearTickInterval();
      currentPhase.value = "idle";
      timeRemaining.value = 0;
      isPaused.value = false;
    }
  }

  // 初始化时回填状态
  hydrateFromSyncState();

  // 监听其他窗口的 sync 变化
  window.addEventListener("storage", (e) => {
    if (e.key && e.key.startsWith("scheduleapp_focus_sync")) {
      hydrateFromSyncState();
    }
  });

  function startTickInterval() {
    if (tickInterval) return;
    tickInterval = setInterval(() => {
      tickTimer();
      if (timeRemaining.value <= 0 && currentPhase.value !== "idle") {
        nextPhase("");
      }
    }, 1000);
  }

  function clearTickInterval() {
    if (tickInterval) {
      clearInterval(tickInterval);
      tickInterval = null;
    }
  }

  // ========== 专注记录 ==========

  const sessions = ref<FocusSession[]>(loadSessions(currentUserId.value));

  // 用户切换时重新加载数据
  watch(currentUserId, (newId) => {
    if (newId) {
      config.value = loadConfig(newId);
      sessions.value = loadSessions(newId);
    }
  });

  // ========== 操作方法 ==========

  function openTaskSelector() {
    showTaskSelector.value = true;
  }

  function closeTaskSelector() {
    showTaskSelector.value = false;
  }

  function selectTask(taskId: number) {
    selectedTaskId.value = taskId;
    closeTaskSelector();
  }

  function clearSelectedTask() {
    selectedTaskId.value = null;
  }

  function setTodayTasks(tasks: Task[]) {
    todayTasks.value = tasks;
  }

  // ========== 番茄钟控制 ==========

  function syncFocusState() {
    const uid = currentUserId.value;
    const taskTitle = taskStore.tasks.find(
      (t) => t.id === selectedTaskId.value
    )?.title || "";

    const syncState: FocusSyncState = {
      phase: currentPhase.value,
      timeRemaining: timeRemaining.value,
      isPaused: isPaused.value,
      taskTitle,
      plannedDuration:
        currentPhase.value === "work"
          ? config.value.workDuration
          : currentPhase.value === "shortBreak"
            ? config.value.shortBreakDuration
            : currentPhase.value === "longBreak"
              ? config.value.longBreakDuration
              : 0,
      updatedAt: Date.now(),
    };

    try {
      if (uid) {
        localStorage.setItem(getSyncKey(uid), JSON.stringify(syncState));
      }
      localStorage.setItem(LEGACY_SYNC_KEY, JSON.stringify(syncState));
    } catch {
      // ignore
    }
  }

  function clearSyncState() {
    const idleState: FocusSyncState = {
      phase: "idle",
      timeRemaining: 0,
      isPaused: false,
      taskTitle: "",
      plannedDuration: 0,
      updatedAt: Date.now(),
    };
    try {
      const uid = currentUserId.value;
      if (uid) {
        localStorage.setItem(getSyncKey(uid), JSON.stringify(idleState));
      }
      localStorage.setItem(LEGACY_SYNC_KEY, JSON.stringify(idleState));
    } catch {
      // ignore
    }
  }

  function startPomodoro() {
    // 全局互斥：已有窗口在专注中则拒绝
    if (currentPhase.value === "idle" && isGloballyActive.value) {
      console.warn("[focusStore] 已有专注进行中，拒绝启动新会话");
      return;
    }
    currentPhase.value = "work";
    timeRemaining.value = config.value.workDuration;
    isPaused.value = false;
    sessionStartTime.value = Date.now();
    syncFocusState();
    startTickInterval();
  }

  function pauseTimer() {
    isPaused.value = true;
    syncFocusState();
  }

  function resumeTimer() {
    isPaused.value = false;
    syncFocusState();
  }

  function tickTimer() {
    if (!isPaused.value && timeRemaining.value > 0) {
      timeRemaining.value--;
    }
    syncFocusState();
  }

  function nextPhase(taskTitle: string = ""): FocusSession | null {
    const now = Date.now();
    const plannedDuration =
      currentPhase.value === "work"
        ? config.value.workDuration
        : currentPhase.value === "shortBreak"
          ? config.value.shortBreakDuration
          : config.value.longBreakDuration;

    const actualDuration = Math.floor(
      (now - sessionStartTime.value) / 1000
    );

    // 保存刚结束的 session
    const session: FocusSession = {
      id: `fs_${now}_${Math.random().toString(36).slice(2, 7)}`,
      taskId: selectedTaskId.value,
      taskTitle,
      startTime: sessionStartTime.value,
      endTime: now,
      duration: actualDuration,
      plannedDuration,
      phase: currentPhase.value,
      completed: timeRemaining.value <= 0,
      date: new Date().toISOString().slice(0, 10),
    };

    if (currentPhase.value === "work") {
      currentCycle.value++;
      const isLongBreak =
        currentCycle.value % config.value.cyclesBeforeLongBreak === 0;
      currentPhase.value = isLongBreak ? "longBreak" : "shortBreak";
      timeRemaining.value = isLongBreak
        ? config.value.longBreakDuration
        : config.value.shortBreakDuration;
    } else {
      currentPhase.value = "work";
      timeRemaining.value = config.value.workDuration;
    }

    sessionStartTime.value = now;
    isPaused.value = false;

    // 持久化
    sessions.value.unshift(session);
    saveSessions(sessions.value, currentUserId.value);

    syncFocusState();
    return session;
  }

  function endFocus() {
    clearTickInterval();
    const now = Date.now();
    const plannedDuration =
      currentPhase.value === "work"
        ? config.value.workDuration
        : currentPhase.value === "shortBreak"
          ? config.value.shortBreakDuration
          : config.value.longBreakDuration;

    const actualDuration = Math.floor(
      (now - sessionStartTime.value) / 1000
    );

    if (currentPhase.value !== "idle" && actualDuration > 5) {
      const session: FocusSession = {
        id: `fs_${now}_${Math.random().toString(36).slice(2, 7)}`,
        taskId: selectedTaskId.value,
        taskTitle: "",
        startTime: sessionStartTime.value,
        endTime: now,
        duration: actualDuration,
        plannedDuration,
        phase: currentPhase.value,
        completed: false,
        date: new Date().toISOString().slice(0, 10),
      };
      sessions.value.unshift(session);
      saveSessions(sessions.value, currentUserId.value);
    }

    currentPhase.value = "idle";
    timeRemaining.value = 0;
    isPaused.value = false;
    currentCycle.value = 0;
    sessionStartTime.value = 0;
    clearSyncState();
  }

  function updateConfig(newConfig: Partial<PomodoroConfig>) {
    config.value = { ...config.value, ...newConfig };
    saveConfig(config.value, currentUserId.value);
  }

  // ========== 计算属性 ==========

  const hasSelectedTask = computed(() => selectedTaskId.value !== null);

  const isInFocus = computed(() => currentPhase.value !== "idle");

  const isWorkPhase = computed(() => currentPhase.value === "work");

  const isBreakPhase = computed(
    () => currentPhase.value === "shortBreak" || currentPhase.value === "longBreak"
  );

  const totalCycles = computed(() =>
    filteredSessions.value.filter(
      (s) => s.date === new Date().toISOString().slice(0, 10) && s.phase === "work"
    ).length
  );

  const todayFocusTime = computed(() => {
    const today = new Date().toISOString().slice(0, 10);
    return filteredSessions.value
      .filter((s) => s.date === today && s.phase === "work" && s.duration > 0)
      .reduce((sum, s) => sum + s.duration, 0);
  });

  // ========== 数据统计（带数据质量过滤）==========

  /**
   * 过滤后的有效 session
   * 过滤规则：
   * 1. 过短记录：duration < 60 秒不算
   * 2. 异常中断：completed=false 且 duration < plannedDuration * 0.3
   * 3. 重复提交：同一 taskId 在同一秒内开始的多条记录，只保留最长的一条
   */
  const filteredSessions = computed<FocusSession[]>(() => {
    // 先按时间倒序
    const sorted = [...sessions.value].sort((a, b) => b.startTime - a.startTime);
    const seen = new Map<string, FocusSession>();

    for (const s of sorted) {
      // 规则1：过短记录过滤
      if (s.duration < 60) continue;

      // 规则2：异常中断过滤（只针对 work 阶段）
      if (s.phase === "work" && !s.completed && s.duration < s.plannedDuration * 0.3) {
        continue;
      }

      // 规则3：重复提交去重
      const key = `${s.taskId}_${Math.floor(s.startTime / 1000)}`;
      if (seen.has(key)) {
        const existing = seen.get(key)!;
        if (s.duration > existing.duration) {
          seen.set(key, s);
        }
      } else {
        seen.set(key, s);
      }
    }

    return Array.from(seen.values()).sort((a, b) => b.startTime - a.startTime);
  });

  /** 按天归集的每日统计 */
  const dailyStats = computed(() => {
    const map = new Map<string, { totalSeconds: number; count: number; completedCount: number }>();
    for (const s of filteredSessions.value) {
      if (s.phase !== "work") continue;
      const existing = map.get(s.date) || { totalSeconds: 0, count: 0, completedCount: 0 };
      existing.totalSeconds += s.duration;
      existing.count++;
      if (s.completed) existing.completedCount++;
      map.set(s.date, existing);
    }
    return map;
  });

  /** 最近7天专注时长趋势（每日总秒数） */
  const weeklyTrend = computed<{ date: string; label: string; seconds: number }[]>(() => {
    const result: { date: string; label: string; seconds: number }[] = [];
    const weekDays = ["日", "一", "二", "三", "四", "五", "六"];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const stat = dailyStats.value.get(dateStr);
      result.push({
        date: dateStr,
        label: weekDays[d.getDay()],
        seconds: stat?.totalSeconds || 0,
      });
    }
    return result;
  });

  /** 连续专注天数（从今天往前数，只要有 work 阶段记录就算） */
  const consecutiveFocusDays = computed(() => {
    const workDates = new Set(
      filteredSessions.value.filter((s) => s.phase === "work").map((s) => s.date)
    );
    let streak = 0;
    const today = new Date().toISOString().slice(0, 10);
    // 今天有记录就算，没有就从昨天开始
    const startOffset = workDates.has(today) ? 0 : 1;
    for (let i = startOffset; ; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      if (workDates.has(dateStr)) {
        streak++;
      } else {
        break;
      }
    }
    return streak;
  });

  /** 完整完成的番茄钟数量 */
  const completedPomodoroCount = computed(() => {
    return filteredSessions.value.filter((s) => s.phase === "work" && s.completed).length;
  });

  /** 任务累计专注时长映射（taskId → 总秒数） */
  const taskFocusTimeMap = computed(() => {
    const map = new Map<number, number>();
    for (const s of filteredSessions.value) {
      if (s.phase !== "work" || s.taskId == null) continue;
      map.set(s.taskId, (map.get(s.taskId) || 0) + s.duration);
    }
    return map;
  });

  /** 单次最长专注时长（秒） */
  const maxSingleFocusDuration = computed(() => {
    const workSessions = filteredSessions.value.filter((s) => s.phase === "work");
    if (workSessions.length === 0) return 0;
    return Math.max(...workSessions.map((s) => s.duration));
  });

  /** 本周总专注时长（秒） */
  const totalFocusTimeThisWeek = computed(() => {
    return weeklyTrend.value.reduce((sum, d) => sum + d.seconds, 0);
  });

  /** 平均单次专注时长（秒） */
  const averageSingleFocusDuration = computed(() => {
    const workSessions = filteredSessions.value.filter((s) => s.phase === "work");
    if (workSessions.length === 0) return 0;
    return Math.round(
      workSessions.reduce((sum, s) => sum + s.duration, 0) / workSessions.length
    );
  });

  /** 专注稳定性评分（0-100）：基于最近7天数据的变异系数反推 */
  const focusStability = computed(() => {
    const trend = weeklyTrend.value.map((d) => d.seconds / 60); // 转分钟
    const valid = trend.filter((v) => v > 0);
    if (valid.length < 3) return 0; // 数据不足
    const mean = valid.reduce((a, b) => a + b, 0) / valid.length;
    if (mean === 0) return 0;
    const variance = valid.reduce((sum, v) => sum + (v - mean) ** 2, 0) / valid.length;
    const stdDev = Math.sqrt(variance);
    const cv = stdDev / mean; // 变异系数
    // cv 越小越稳定，评分 = max(0, 100 - cv * 100)
    return Math.max(0, Math.min(100, Math.round(100 - cv * 100)));
  });

  // ========== 导出 ==========

  return {
    // 基础状态
    showTaskSelector,
    selectedTaskId,
    todayTasks,
    hasSelectedTask,

    // 番茄钟状态
    config,
    currentPhase,
    timeRemaining,
    isPaused,
    currentCycle,

    // 专注记录
    sessions,
    totalCycles,
    todayFocusTime,
    isInFocus,
    isWorkPhase,
    isBreakPhase,
    isGloballyActive,

    // 数据统计
    filteredSessions,
    dailyStats,
    weeklyTrend,
    consecutiveFocusDays,
    completedPomodoroCount,
    taskFocusTimeMap,
    maxSingleFocusDuration,
    totalFocusTimeThisWeek,
    averageSingleFocusDuration,
    focusStability,

    // 操作方法
    openTaskSelector,
    closeTaskSelector,
    selectTask,
    clearSelectedTask,
    setTodayTasks,
    startPomodoro,
    pauseTimer,
    resumeTimer,
    tickTimer,
    nextPhase,
    endFocus,
    syncFocusState,
    clearSyncState,
    updateConfig,
  };
});
