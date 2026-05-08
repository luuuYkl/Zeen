<!--
  ═══════════════════════════════════════════════════════════════
  专注模式页面 (FocusPage.vue)
  ═══════════════════════════════════════════════════════════════

  【页面定位】
  沉浸式专注视图，基于番茄工作法的任务执行辅助模块。

  【核心功能】
  1. 番茄钟倒计时（专注/休息循环）
  2. 当前任务聚焦（单任务展示）
  3. 专注 session 持久化
  4. 任务直接完成

  【设计原则】
  - 完全脱离常规应用结构，无侧边导航、顶栏等
  - 只显示当前任务和计时器两个核心信息
  - 极简视觉设计，减少信息干扰
  - 全屏居中布局，计时器和任务卡片垂直居中
-->
<template>
  <div class="focus-page">
    <!-- 退出按钮 -->
    <FocusExitButton @exit="handleExit" />

    <!-- 主内容区（全屏居中） -->
    <div class="focus-content">
      <!-- 专注前：任务选择引导 -->
      <template v-if="!focusStore.isInFocus">
        <div class="pre-focus">
          <div class="pre-focus-icon">🎯</div>
          <h2 class="pre-focus-title">准备专注</h2>
          <p class="pre-focus-desc">
            选择一个任务，开始 {{ Math.round(focusStore.config.workDuration / 60) }} 分钟的专注时段
          </p>
          <div class="pre-focus-actions">
            <button v-if="currentTask" class="start-btn" @click="startFocus">
              <span>▶️ 开始专注</span>
            </button>
            <button v-else class="select-btn" @click="handleSelectTask">
              <span>📋 选择任务</span>
            </button>
          </div>
          <!-- 已选任务预览 -->
          <div v-if="currentTask" class="selected-preview">
            <span class="preview-label">当前选择</span>
            <span class="preview-title">{{ currentTask.title }}</span>
          </div>
        </div>
      </template>

      <!-- 专注中：计时器 + 任务卡片 -->
      <template v-else>
        <!-- 专注计时器 -->
        <FocusTimer
          :time-remaining="focusStore.timeRemaining"
          :total-time="currentPhaseTotalTime"
          :phase="focusStore.currentPhase"
          :is-paused="focusStore.isPaused"
          :current-cycle="focusStore.currentCycle"
          @pause="focusStore.pauseTimer"
          @resume="focusStore.resumeTimer"
          @skip="handleSkipPhase"
          @extend="handleExtend"
          @reduce="handleReduce"
        />

        <!-- 专注任务卡片 -->
        <FocusTaskCard
          :task="currentTask"
          @complete-task="handleCompleteTask"
          @select-task="handleSelectTask"
          @continue-later="handleExit"
        />
      </template>
    </div>

    <!-- 任务选择弹窗 -->
    <FocusTaskSelector
      :visible="focusStore.showTaskSelector"
      :tasks="focusStore.todayTasks"
      @update:visible="focusStore.closeTaskSelector"
      @select="handleTaskSelected"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useTaskStore } from "@/store/tasks";
import { useFocusStore } from "@/store/focus";
import type { Task } from "@/services/api.types";

// 组件导入
import FocusTimer from "@/components/focus/FocusTimer.vue";
import FocusTaskCard from "@/components/focus/FocusTaskCard.vue";
import FocusExitButton from "@/components/focus/FocusExitButton.vue";
import FocusTaskSelector from "@/components/focus/FocusTaskSelector.vue";

// ========== 初始化 ==========
const route = useRoute();
const router = useRouter();
const taskStore = useTaskStore();
const focusStore = useFocusStore();

const todayStr = new Date().toISOString().slice(0, 10);

// ========== 定时器 ==========
let timerInterval: number | null = null;

// ========== 今日任务 ==========
const todayTasks = computed(() => {
  return taskStore.tasks.filter(
    (t) => t.start_date <= todayStr && t.end_date >= todayStr
  );
});

// ========== 当前任务计算 ==========
interface TimelineEvent {
  id: string;
  title: string;
  type: "task" | "schedule" | "focus" | "meal" | "break";
  startHour: number;
  endHour: number;
  completed: boolean;
  originalData: Task;
}

function parseTimeToHour(timeStr?: string | null): number {
  if (!timeStr) return 0;
  const [h, m] = timeStr.split(":").map(Number);
  return h + (m || 0) / 60;
}

function getTodayEvents(): TimelineEvent[] {
  const events: TimelineEvent[] = [];

  const todayTasksList = taskStore.tasks.filter(
    (t) => t.start_date <= todayStr && t.end_date >= todayStr
  );

  todayTasksList.forEach((t) => {
    let startHour = parseTimeToHour(t.start_time);
    let endHour = parseTimeToHour(t.end_time);

    if (startHour === 0 && endHour === 0) {
      startHour = 9;
      endHour = 10;
    } else {
      startHour = Math.max(0, startHour);
      endHour = Math.min(24, Math.max(startHour + 1, endHour));
    }

    events.push({
      id: "t-" + t.id,
      title: t.title,
      type: "task",
      startHour,
      endHour,
      completed: t.status === "done",
      originalData: t,
    });
  });

  return events;
}

const currentTask = computed<TimelineEvent | null>(() => {
  if (focusStore.selectedTaskId) {
    const allEvents = getTodayEvents();
    const selectedEvent = allEvents.find((e) => {
      const taskId = e.id.replace("t-", "");
      return parseInt(taskId) === focusStore.selectedTaskId;
    });
    if (selectedEvent) return selectedEvent;
  }

  // 否则按当前时间匹配
  const now = new Date();
  const currentHour = now.getHours() + now.getMinutes() / 60;
  const allEvents = getTodayEvents();
  const current = allEvents.find(
    (event) => currentHour >= event.startHour && currentHour < event.endHour
  );
  return current || null;
});

// ========== 当前阶段总时长 ==========
const currentPhaseTotalTime = computed(() => {
  switch (focusStore.currentPhase) {
    case "work":
      return focusStore.config.workDuration;
    case "shortBreak":
      return focusStore.config.shortBreakDuration;
    case "longBreak":
      return focusStore.config.longBreakDuration;
    default:
      return 0;
  }
});

// ========== 事件处理 ==========
function startFocus() {
  focusStore.startPomodoro();
  startTicking();
}

function startTicking() {
  if (timerInterval) return;
  timerInterval = window.setInterval(() => {
    focusStore.tickTimer();
  }, 1000);
}

function stopTicking() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function handleSkipPhase() {
  const taskTitle = currentTask.value?.title || "";
  focusStore.nextPhase(taskTitle);
}

function handleExtend() {
  focusStore.timeRemaining += 5 * 60;
}

function handleReduce() {
  const newTime = focusStore.timeRemaining - 5 * 60;
  focusStore.timeRemaining = Math.max(60, newTime);
}

async function handleCompleteTask(taskId: string) {
  const numericId = parseInt(taskId.replace("t-", ""));
  const task = taskStore.tasks.find((t) => t.id === numericId);
  if (task && task.status !== "done") {
    await taskStore.toggleTaskStatus(numericId);
  }

  // 如果正在专注中，标记完成后自动退出专注
  if (focusStore.isInFocus) {
    stopTicking();
    focusStore.endFocus();
    focusStore.clearSelectedTask();
    router.push("/home");
  }
}

function handleSelectTask() {
  focusStore.openTaskSelector();
  focusStore.setTodayTasks(todayTasks.value);
}

function handleTaskSelected(taskId: number) {
  focusStore.selectTask(taskId);
}

function handleExit() {
  stopTicking();
  focusStore.endFocus();
  focusStore.clearSelectedTask();
  router.push("/home");
}

// 监听倒计时归零，自动切换阶段
watch(
  () => focusStore.timeRemaining,
  (val) => {
    if (val <= 0 && focusStore.isInFocus) {
      const taskTitle = currentTask.value?.title || "";
      focusStore.nextPhase(taskTitle);
    }
  }
);

// ========== 生命周期 ==========
// ========== 键盘快捷键 ==========
function handleKeydown(e: KeyboardEvent) {
  // 忽略输入框中的按键
  const target = e.target as HTMLElement;
  if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
    return;
  }

  switch (e.key) {
    case " ":
      e.preventDefault();
      if (focusStore.isInFocus) {
        if (focusStore.isPaused) {
          focusStore.resumeTimer();
        } else {
          focusStore.pauseTimer();
        }
      }
      break;
    case "ArrowRight":
      if (focusStore.isInFocus) {
        e.preventDefault();
        handleSkipPhase();
      }
      break;
  }
}

onMounted(async () => {
  await taskStore.loadTasks();

  // 如果从任务详情页跳转过来，自动选中对应任务
  const taskId = route.query.taskId;
  if (taskId) {
    focusStore.selectTask(Number(taskId));
  }

  // 如果 store 中已有进行中状态（页面刷新恢复），继续计时
  if (focusStore.isInFocus) {
    startTicking();
  }

  // 注册键盘快捷键
  window.addEventListener("keydown", handleKeydown);
});

onUnmounted(() => {
  stopTicking();
  window.removeEventListener("keydown", handleKeydown);
});
</script>

<style scoped>
.focus-page {
  width: 100vw;
  height: 100vh;
  background: var(--focus-bg);
  background-image: var(--focus-bg-gradient);
  color: var(--focus-text);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: fixed;
  top: 0;
  left: 0;
  z-index: var(--z-dropdown);
}

.focus-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  max-width: 800px;
  width: 100%;
  margin: 0 auto;
  padding: 40px 24px;
  gap: 48px;
}

/* 专注前引导 */
.pre-focus {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  text-align: center;
  padding: 40px;
}

.pre-focus-icon {
  font-size: 64px;
  margin-bottom: 8px;
}

.pre-focus-title {
  font-size: 32px;
  font-weight: 700;
  color: var(--focus-text, #e5e7eb);
  margin: 0;
}

.pre-focus-desc {
  font-size: 16px;
  color: var(--focus-text-secondary, rgba(229, 231, 235, 0.6));
  margin: 0;
  max-width: 400px;
  line-height: 1.6;
}

.pre-focus-actions {
  margin-top: 12px;
}

.start-btn,
.select-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 40px;
  border-radius: 50px;
  font-size: 18px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  border: none;
}

.start-btn {
  background: var(--focus-accent, #60a5fa);
  color: #fff;
}

.start-btn:hover {
  background: var(--focus-accent-hover, #3b82f6);
  box-shadow: 0 0 30px rgba(96, 165, 250, 0.4);
  transform: translateY(-2px);
}

.select-btn {
  background: var(--focus-button-bg, rgba(255, 255, 255, 0.06));
  color: var(--focus-text, #e5e7eb);
  border: 1px solid var(--focus-button-border, rgba(255, 255, 255, 0.1));
}

.select-btn:hover {
  background: var(--focus-button-hover-bg, rgba(255, 255, 255, 0.12));
  border-color: var(--focus-button-hover-border, rgba(255, 255, 255, 0.2));
  transform: translateY(-2px);
}

.selected-preview {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  margin-top: 16px;
  padding: 16px 28px;
  background: var(--focus-card, rgba(255, 255, 255, 0.04));
  border: 1px solid var(--focus-card-border, rgba(255, 255, 255, 0.08));
  border-radius: var(--radius-lg, 16px);
}

.preview-label {
  font-size: 12px;
  color: var(--focus-text-muted, rgba(229, 231, 235, 0.4));
  letter-spacing: 1px;
  text-transform: uppercase;
}

.preview-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--focus-text, #e5e7eb);
}

/* 响应式 */
@media (max-width: 768px) {
  .focus-content {
    padding: 24px 16px;
    gap: 36px;
  }

  .pre-focus-icon {
    font-size: 48px;
  }

  .pre-focus-title {
    font-size: 24px;
  }

  .pre-focus-desc {
    font-size: 14px;
  }

  .start-btn,
  .select-btn {
    padding: 14px 32px;
    font-size: 16px;
  }
}
</style>
