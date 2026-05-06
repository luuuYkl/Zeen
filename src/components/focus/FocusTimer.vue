<!--
  ═══════════════════════════════════════════════════════════════
  专注计时器组件 (FocusTimer.vue)
  ═══════════════════════════════════════════════════════════════

  【功能】
  番茄钟倒计时计时器，带圆形进度环和阶段切换。
  - 圆形 SVG 进度环（带暂停时冻结效果）
  - 暂停/继续、跳过、增减时间控制
  - 键盘快捷键支持（由父组件注入）
-->
<template>
  <div class="focus-timer" :class="[`phase-${phase}`, { paused: isPaused }]">
    <!-- 圆形进度环 -->
    <div class="timer-ring-wrapper">
      <svg class="timer-ring" viewBox="0 0 120 120">
        <!-- 背景环 -->
        <circle class="ring-bg" cx="60" cy="60" r="54" fill="none" stroke-width="6" />
        <!-- 进度环 -->
        <circle
          class="ring-progress"
          :class="{ 'ring-frozen': isPaused }"
          cx="60"
          cy="60"
          r="54"
          fill="none"
          stroke-width="6"
          :stroke-dasharray="circumference"
          :stroke-dashoffset="progressOffset"
          stroke-linecap="round"
        />
      </svg>
      <!-- 时间显示 -->
      <div class="timer-display">
        <div class="timer-phase">{{ phaseLabel }}</div>
        <div class="timer-value" :class="{ 'timer-frozen': isPaused }">{{ formattedTime }}</div>
        <div v-if="cycleInfo" class="timer-cycle">{{ cycleInfo }}</div>
        <!-- 暂停提示 -->
        <div v-if="isPaused" class="pause-hint">
          <span class="pause-dot" />
          已暂停
        </div>
      </div>
    </div>

    <!-- 控制按钮 -->
    <div class="timer-controls">
      <!-- 跳过 -->
      <button
        class="control-btn icon-btn"
        title="跳过当前阶段 (→)"
        @click="$emit('skip')"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <polygon points="5 4 15 12 5 20 5 4" />
          <line x1="19" y1="5" x2="19" y2="19" />
        </svg>
      </button>

      <!-- 减少 5 分钟 -->
      <button
        class="control-btn text-btn"
        title="减少 5 分钟"
        @click="$emit('reduce')"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
        <span>5</span>
      </button>

      <!-- 暂停/继续（主按钮） -->
      <button
        class="control-btn main-btn"
        :class="{ 'is-paused': isPaused }"
        :title="isPaused ? '继续 (空格)' : '暂停 (空格)'"
        @click="togglePause"
      >
        <!-- 暂停图标 -->
        <svg v-if="!isPaused" width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
          <rect x="6" y="4" width="4" height="16" rx="1" />
          <rect x="14" y="4" width="4" height="16" rx="1" />
        </svg>
        <!-- 继续图标 -->
        <svg v-else width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
          <polygon points="5 3 19 12 5 21 5 3" />
        </svg>
      </button>

      <!-- 增加 5 分钟 -->
      <button
        class="control-btn text-btn"
        title="延长 5 分钟"
        @click="$emit('extend')"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
        <span>5</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { FocusPhase } from "@/store/focus";

const props = defineProps<{
  timeRemaining: number;
  totalTime: number;
  phase: FocusPhase;
  isPaused: boolean;
  currentCycle: number;
}>();

const emit = defineEmits<{
  pause: [];
  resume: [];
  skip: [];
  extend: [];
  reduce: [];
}>();

const circumference = 2 * Math.PI * 54;

const progressOffset = computed(() => {
  if (props.totalTime <= 0) return circumference;
  const progress = props.timeRemaining / props.totalTime;
  return circumference * (1 - progress);
});

const formattedTime = computed(() => {
  const minutes = Math.floor(props.timeRemaining / 60);
  const seconds = props.timeRemaining % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
});

const phaseLabel = computed(() => {
  if (props.isPaused) {
    switch (props.phase) {
      case "work": return "专注暂停";
      case "shortBreak": return "休息暂停";
      case "longBreak": return "长休暂停";
      default: return "已暂停";
    }
  }
  switch (props.phase) {
    case "work": return "专注中";
    case "shortBreak": return "短休息";
    case "longBreak": return "长休息";
    default: return "准备";
  }
});

const cycleInfo = computed(() => {
  if (props.phase === "work" && props.currentCycle > 0) {
    return `第 ${props.currentCycle} 个番茄`;
  }
  return "";
});

function togglePause() {
  if (props.isPaused) {
    emit("resume");
  } else {
    emit("pause");
  }
}
</script>

<style scoped>
.focus-timer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 36px;
}

/* ─── 进度环容器 ─── */
.timer-ring-wrapper {
  position: relative;
  width: 280px;
  height: 280px;
}

.timer-ring {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.ring-bg {
  stroke: var(--focus-ring-bg, rgba(255, 255, 255, 0.08));
}

.ring-progress {
  stroke: var(--focus-accent, #60a5fa);
  transition: stroke-dashoffset 1s linear;
}

.phase-work .ring-progress { stroke: var(--focus-accent, #60a5fa); }
.phase-shortBreak .ring-progress,
.phase-longBreak .ring-progress { stroke: var(--focus-break-accent, #34d399); }

/* 暂停时进度环变灰 */
.focus-timer.paused .ring-progress.ring-frozen {
  stroke: var(--focus-text-muted, rgba(229, 231, 235, 0.3));
  transition: stroke-dashoffset 0.3s ease, stroke 0.4s ease;
}

/* ─── 时间显示 ─── */
.timer-display {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.timer-phase {
  font-size: 13px;
  font-weight: 500;
  color: var(--focus-text-secondary, rgba(229, 231, 235, 0.6));
  letter-spacing: 2px;
  text-transform: uppercase;
  transition: color 0.3s ease;
}

.focus-timer.paused .timer-phase {
  color: var(--focus-text-muted, rgba(229, 231, 235, 0.4));
}

.timer-value {
  font-size: 64px;
  font-weight: 700;
  color: var(--focus-timer, #f3f4f6);
  font-family: "SF Mono", "Monaco", "Inconsolata", "Roboto Mono", monospace;
  font-variant-numeric: tabular-nums;
  letter-spacing: 2px;
  line-height: 1;
  text-shadow: 0 0 30px var(--focus-timer-glow, rgba(96, 165, 250, 0.3));
  transition: color 0.4s ease, text-shadow 0.4s ease;
}

.timer-value.timer-frozen {
  color: var(--focus-text-muted, rgba(229, 231, 235, 0.5));
  text-shadow: none;
}

.timer-cycle {
  font-size: 12px;
  color: var(--focus-text-muted, rgba(229, 231, 235, 0.4));
}

/* 暂停提示 */
.pause-hint {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 500;
  color: var(--focus-text-muted, rgba(229, 231, 235, 0.5));
  margin-top: 2px;
  animation: pause-blink 2s ease-in-out infinite;
}

.pause-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #fbbf24;
}

@keyframes pause-blink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

/* ─── 控制按钮 ─── */
.timer-controls {
  display: flex;
  align-items: center;
  gap: 12px;
}

.control-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  border: 1px solid var(--focus-button-border, rgba(255, 255, 255, 0.1));
  border-radius: 50px;
  color: var(--focus-text, #e5e7eb);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);
  backdrop-filter: blur(10px);
  background: var(--focus-button-bg, rgba(255, 255, 255, 0.06));
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}

.control-btn:hover {
  background: var(--focus-button-hover-bg, rgba(255, 255, 255, 0.12));
  border-color: var(--focus-button-hover-border, rgba(255, 255, 255, 0.2));
  transform: translateY(-2px);
}

.control-btn:active {
  transform: translateY(0) scale(0.96);
}

/* 图标按钮（跳过） */
.icon-btn {
  width: 44px;
  height: 44px;
  padding: 0;
  border-radius: 50%;
}

/* 文字按钮（增减） */
.text-btn {
  height: 40px;
  padding: 0 14px;
  color: var(--focus-text-secondary, rgba(229, 231, 235, 0.7));
  font-size: 13px;
}

.text-btn span {
  font-weight: 600;
  margin-left: 2px;
}

/* 主按钮（暂停/继续） */
.main-btn {
  width: 64px;
  height: 64px;
  padding: 0;
  border-radius: 50%;
  background: var(--focus-accent, #60a5fa);
  border-color: transparent;
  color: #fff;
  box-shadow: 0 4px 16px rgba(96, 165, 250, 0.35);
}

.main-btn:hover {
  background: var(--focus-accent-hover, #3b82f6);
  box-shadow: 0 6px 24px rgba(96, 165, 250, 0.5);
  transform: translateY(-2px) scale(1.05);
}

.main-btn:active {
  transform: translateY(0) scale(0.95);
}

/* 暂停状态的主按钮 */
.main-btn.is-paused {
  background: #fbbf24;
  box-shadow: 0 4px 16px rgba(251, 191, 36, 0.35);
  color: #1f2937;
}

.main-btn.is-paused:hover {
  background: #f59e0b;
  box-shadow: 0 6px 24px rgba(251, 191, 36, 0.5);
}

/* 休息阶段主按钮颜色 */
.phase-shortBreak .main-btn,
.phase-longBreak .main-btn {
  background: var(--focus-break-accent, #34d399);
  box-shadow: 0 4px 16px rgba(52, 211, 153, 0.35);
}

.phase-shortBreak .main-btn:hover,
.phase-longBreak .main-btn:hover {
  background: #10b981;
  box-shadow: 0 6px 24px rgba(52, 211, 153, 0.5);
}

/* ─── 响应式 ─── */
@media (max-width: 768px) {
  .timer-ring-wrapper { width: 220px; height: 220px; }
  .timer-value { font-size: 48px; }
  .timer-phase { font-size: 12px; }
  .main-btn { width: 56px; height: 56px; }
  .icon-btn { width: 40px; height: 40px; }
  .text-btn { height: 36px; padding: 0 12px; font-size: 12px; }
}

@media (prefers-reduced-motion: reduce) {
  .ring-progress, .timer-value, .timer-phase, .control-btn, .pause-hint {
    transition: none !important;
    animation: none !important;
  }
}
</style>
