<!--
  ═══════════════════════════════════════════════════════════════
  桌面迷你悬浮球 (MiniAssistant.vue)
  ═══════════════════════════════════════════════════════════════

  【功能】
  - 64×64 桌面级悬浮球，始终置顶
  - 点击切换助手面板
  - 支持拖拽移动位置（主进程轮询全局鼠标位置，解决小窗口事件丢失）
  - 靠近屏幕边缘时自动吸附
  - 同步主应用专注状态，显示倒计时进度环
-->
<template>
  <div
    class="mini-assistant"
    :class="[`phase-${syncState.phase}`, { paused: syncState.isPaused, dragging: isDragging }]"
    @pointerdown="handlePointerDown"
    @pointerup="handlePointerUp"
    :title="tooltipText"
  >
    <!-- idle 状态：默认闪电图标 -->
    <template v-if="syncState.phase === 'idle'">
      <span class="mini-fab">
        <span class="mini-fab-icon">⚡</span>
      </span>
    </template>

    <!-- 专注/休息中：进度环 + 时间 -->
    <template v-else>
      <div class="focus-ring-wrapper">
        <svg class="progress-ring" viewBox="0 0 48 48">
          <circle class="progress-ring-bg" cx="24" cy="24" r="20" />
          <circle
            class="progress-ring-fill"
            cx="24" cy="24" r="20"
            :stroke-dasharray="ringCircumference"
            :stroke-dashoffset="ringOffset"
          />
        </svg>
        <span class="focus-time">{{ displayTime }}</span>
        <span v-if="syncState.isPaused" class="pause-badge">⏸</span>
      </div>
    </template>

    <!-- 阶段指示灯 -->
    <span v-if="syncState.phase !== 'idle'" class="phase-dot" :class="syncState.phase" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from "vue";
import type { FocusSyncState } from "@/store/focus";

const SYNC_STORAGE_KEY = "scheduleapp_focus_sync";
const SYNC_TIMEOUT = 5000;
const DRAG_THRESHOLD = 4; // 超过此距离视为拖拽

const syncState = ref<FocusSyncState>({
  phase: "idle",
  timeRemaining: 0,
  isPaused: false,
  taskTitle: "",
  plannedDuration: 0,
  updatedAt: 0,
});

let pollInterval: ReturnType<typeof setInterval> | null = null;

// ========== 拖拽状态 ==========
const isDragging = ref(false);
let dragStartX = 0;
let dragStartY = 0;
let hasMoved = false;
let isMouseDown = false;

// ========== 专注状态同步 ==========
function loadSyncState() {
  try {
    const raw = localStorage.getItem(SYNC_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FocusSyncState;
      if (Date.now() - parsed.updatedAt > SYNC_TIMEOUT) {
        syncState.value = { ...parsed, phase: "idle" };
        return;
      }
      syncState.value = parsed;
    } else {
      syncState.value.phase = "idle";
    }
  } catch {
    syncState.value.phase = "idle";
  }
}

// ========== 点击/拖拽处理 ==========
function handlePointerDown(e: PointerEvent) {
  if (e.button !== 0) return;

  // 阻止默认行为，避免 Electron/Windows 拦截为系统窗口拖拽
  e.preventDefault();

  isMouseDown = true;
  isDragging.value = false;
  hasMoved = false;
  dragStartX = e.screenX;
  dragStartY = e.screenY;

  // 强制捕获该 pointer，确保鼠标移出 64×64 窗口后 pointerup 仍然可靠送达
  // Pointer Capture 是 Web 标准，会覆盖浏览器的默认边界限制
  try {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  } catch {
    // 忽略不支持的情况
  }

  // 通知主进程开始拖拽（主进程会轮询全局鼠标位置来移动窗口）
  window.electronAPI?.miniAssistant?.dragStart(e.screenX, e.screenY);
}

function handlePointerUp(e: PointerEvent) {
  if (!isMouseDown) return;
  isMouseDown = false;

  // 释放 pointer capture（可选，浏览器通常会自动处理）
  try {
    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
  } catch {
    // 忽略
  }

  // 通知主进程结束拖拽（触发边缘吸附）
  window.electronAPI?.miniAssistant?.dragEnd();

  // 判断是点击还是拖拽
  const dx = e.screenX - dragStartX;
  const dy = e.screenY - dragStartY;
  const distance = Math.sqrt(dx * dx + dy * dy);

  if (distance <= DRAG_THRESHOLD) {
    // 视为点击，打开助手面板
    window.electronAPI?.assistant?.toggle();
  }

  // 延迟重置拖拽视觉状态
  setTimeout(() => {
    isDragging.value = false;
  }, 100);
}

// ========== 计算属性 ==========
const displayTime = computed(() => {
  const s = syncState.value.timeRemaining;
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${String(sec).padStart(2, "0")}`;
});

const tooltipText = computed(() => {
  const { phase, isPaused, taskTitle } = syncState.value;
  if (phase === "idle") return "拖拽移动 · 点击打开助手";
  const status = isPaused ? "（已暂停）" : "";
  const label = phase === "work" ? "专注中" : "休息中";
  return taskTitle ? `${label}: ${taskTitle}${status}` : `${label}${status}`;
});

const ringCircumference = 2 * Math.PI * 20;

const ringOffset = computed(() => {
  const { timeRemaining, plannedDuration } = syncState.value;
  if (plannedDuration <= 0) return ringCircumference;
  const progress = timeRemaining / plannedDuration;
  return ringCircumference * (1 - progress);
});

onMounted(() => {
  loadSyncState();
  pollInterval = setInterval(loadSyncState, 1000);
});

onUnmounted(() => {
  if (pollInterval) clearInterval(pollInterval);
});
</script>

<style scoped>
/* ========== 根容器 ========== */
.mini-assistant {
  width: 64px;
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  user-select: none;
  position: relative;
  -webkit-app-region: no-drag;
}

/* ========== 默认状态（idle） ========== */
.mini-fab {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: var(--ai-main, #2563eb);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  box-shadow:
    0 4px 16px rgba(37, 99, 235, 0.4),
    0 0 0 1px rgba(255, 255, 255, 0.1) inset;
  transition: all 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

.mini-assistant:hover .mini-fab {
  transform: translateY(-2px) scale(1.05);
  box-shadow:
    0 6px 20px rgba(37, 99, 235, 0.5),
    0 0 0 1px rgba(255, 255, 255, 0.15) inset;
}

.mini-assistant.dragging .mini-fab {
  transform: scale(1.1);
  box-shadow:
    0 8px 24px rgba(37, 99, 235, 0.6),
    0 0 0 1px rgba(255, 255, 255, 0.2) inset;
}

.mini-fab-icon {
  line-height: 1;
  filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.2));
}

/* ========== 专注/休息状态 ========== */
.focus-ring-wrapper {
  width: 48px;
  height: 48px;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--bg-card, #1f2937);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
  transition: all 220ms ease;
}

/* 专注中 —— 红色系 */
.phase-work .focus-ring-wrapper {
  background: linear-gradient(135deg, var(--assistant-focus-start) 0%, var(--assistant-focus-end) 100%);
  box-shadow: 0 4px 16px rgba(220, 38, 38, 0.5);
  animation: focus-pulse 2s ease-in-out infinite;
}

/* 休息中 —— 绿色系 */
.phase-shortBreak .focus-ring-wrapper,
.phase-longBreak .focus-ring-wrapper {
  background: linear-gradient(135deg, var(--assistant-break-start) 0%, var(--assistant-break-end) 100%);
  box-shadow: 0 4px 16px rgba(5, 150, 105, 0.5);
}

/* 拖拽时放大 */
.dragging .focus-ring-wrapper {
  transform: scale(1.1);
}

/* 暂停状态 */
.mini-assistant.paused .focus-ring-wrapper {
  animation: none;
  filter: brightness(0.75);
}

@keyframes focus-pulse {
  0%, 100% { box-shadow: 0 4px 16px rgba(220, 38, 38, 0.5); }
  50% { box-shadow: 0 4px 24px rgba(220, 38, 38, 0.7); }
}

/* SVG 进度环 */
.progress-ring {
  position: absolute;
  width: 48px;
  height: 48px;
  transform: rotate(-90deg);
}

.progress-ring-bg {
  fill: none;
  stroke: rgba(255, 255, 255, 0.2);
  stroke-width: 3;
}

.progress-ring-fill {
  fill: none;
  stroke: rgba(255, 255, 255, 0.9);
  stroke-width: 3;
  stroke-linecap: round;
  transition: stroke-dashoffset 1s linear;
}

.focus-time {
  font-size: 12px;
  font-weight: 700;
  color: #fff;
  font-variant-numeric: tabular-nums;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
  z-index: var(--z-base);
}

.pause-badge {
  position: absolute;
  bottom: -2px;
  right: -2px;
  font-size: 14px;
  background: rgba(0, 0, 0, 0.5);
  border-radius: 50%;
  width: 18px;
  height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  backdrop-filter: blur(4px);
}

/* 阶段指示灯 */
.phase-dot {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 0 4px rgba(255, 255, 255, 0.6);
  animation: dot-blink 1.5s ease-in-out infinite;
}

.phase-dot.work { background: var(--assistant-work-dot); }
.phase-dot.shortBreak,
.phase-dot.longBreak { background: var(--assistant-break-dot); }

@keyframes dot-blink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

.mini-assistant.paused .phase-dot {
  animation: none;
  opacity: 0.6;
}

/* ========== 透明窗口背景覆盖 ========== */
/* 迷你悬浮球窗口设置了 transparent: true，
   全局样式 base.css 会给 body/#app 涂上背景色。
   必须强制覆盖为透明，否则 Windows 合成器在窗口移动时
   会产生白色背景残影。 */
:global(body) {
  background: transparent !important;
}
:global(html) {
  background: transparent !important;
}
:global(#app) {
  background: transparent !important;
}

/* ========== 性能优化 ========== */
@media (prefers-reduced-motion: reduce) {
  .mini-fab,
  .focus-ring-wrapper,
  .progress-ring-fill,
  .phase-dot {
    animation: none !important;
    transition: none !important;
  }
}
</style>
