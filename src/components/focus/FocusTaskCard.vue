<!--
  ═══════════════════════════════════════════════════════════════
  专注任务卡片组件 (FocusTaskCard.vue)
  ═══════════════════════════════════════════════════════════════

  【组件定位】
  专注模式页面的任务卡片组件，显示当前专注任务并支持直接完成。

  【核心功能】
  1. 显示当前任务信息（名称、时间、备注）
  2. 展开/收起任务备注
  3. 直接标记任务完成
  4. 无任务时显示最小化操作入口
-->
<template>
  <div class="focus-task-card">
    <!-- 有任务时显示 -->
    <template v-if="task">
      <div class="task-card">
        <div class="task-header">
          <span class="task-icon">{{ getTaskIcon(task) }}</span>
          <span class="task-title">{{ task.title }}</span>
        </div>

        <div class="task-time">
          <span class="time-start">{{ formatTime(task.startHour) }}</span>
          <span class="time-separator">—</span>
          <span class="time-end">{{ formatTime(task.endHour) }}</span>
        </div>

        <!-- 任务备注（可展开） -->
        <div v-if="taskNote" class="task-note-section">
          <button class="note-toggle" @click="showNote = !showNote">
            <span>📝 备注</span>
            <span class="toggle-icon">{{ showNote ? "▲" : "▼" }}</span>
          </button>
          <div v-if="showNote" class="note-content">
            {{ taskNote }}
          </div>
        </div>

        <!-- 操作按钮区 -->
        <div class="task-actions">
          <button
            v-if="!isTaskCompleted"
            class="action-btn complete"
            @click="handleComplete"
          >
            <span class="btn-icon">✓</span>
            <span>标记完成</span>
          </button>
          <button v-else class="action-btn completed" disabled>
            <span class="btn-icon">✅</span>
            <span>已完成</span>
          </button>
          <button class="action-btn later" @click="$emit('continue-later')">
            <span>稍后继续</span>
          </button>
        </div>
      </div>
    </template>

    <!-- 无任务时显示 -->
    <template v-else>
      <div class="no-task-state">
        <div class="no-task-text">当前无专注任务</div>
        <div class="no-task-actions">
          <button class="action-btn" @click="$emit('select-task')">
            <span class="action-icon">📋</span>
            <span class="action-text">选择任务</span>
          </button>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import type { Task } from "@/services/api.types";

interface TimelineEvent {
  id: string;
  title: string;
  type: "task" | "schedule" | "focus" | "meal" | "break";
  startHour: number;
  endHour: number;
  completed: boolean;
  originalData: Task;
}

const props = defineProps<{
  task: TimelineEvent | null;
}>();

const emit = defineEmits<{
  "complete-task": [taskId: string];
  "select-task": [];
  "continue-later": [];
}>();

const showNote = ref(false);

const taskNote = computed(() => {
  return props.task?.originalData?.note || "";
});

const isTaskCompleted = computed(() => {
  return props.task?.completed || false;
});

function handleComplete() {
  if (props.task) {
    emit("complete-task", props.task.id);
  }
}

function formatTime(hour: number): string {
  const h = Math.floor(hour);
  const m = Math.round((hour - h) * 60);
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}

function getTaskIcon(event: TimelineEvent): string {
  switch (event.type) {
    case "focus":
      return "🎯";
    case "meal":
      return "🍽️";
    case "break":
      return "☕";
    case "schedule":
      return "📌";
    case "task":
    default:
      return "📋";
  }
}
</script>

<style scoped>
.focus-task-card {
  width: 100%;
  max-width: 700px;
  display: flex;
  flex-direction: column;
  align-items: center;
}

/* 任务卡片 — floating glass card */
.task-card {
  width: 100%;
  padding: 32px 36px;
  background: var(--focus-card, rgba(255, 255, 255, 0.05));
  border: 1px solid var(--focus-card-border, rgba(255, 255, 255, 0.1));
  border-radius: var(--radius-lg, 16px);
  display: flex;
  flex-direction: column;
  gap: 20px;
  backdrop-filter: blur(16px) saturate(1.15);
  -webkit-backdrop-filter: blur(16px) saturate(1.15);
  box-shadow:
    0 2px 8px rgba(0, 0, 0, 0.12),
    0 8px 32px rgba(0, 0, 0, 0.08);
  transition: 
    background-color var(--dur-normal) var(--ease-spring-smooth),
    border-color var(--dur-normal) var(--ease-spring-smooth),
    transform var(--dur-spring) var(--ease-spring-bounce),
    box-shadow var(--dur-slow) var(--ease-spring-smooth);
}

.task-card:hover {
  background: var(--focus-card-hover, rgba(255, 255, 255, 0.08));
  border-color: var(--focus-card-border-hover, rgba(255, 255, 255, 0.18));
  transform: translateY(-2px);
  box-shadow:
    0 4px 16px rgba(0, 0, 0, 0.16),
    0 12px 40px rgba(96, 165, 250, 0.06);
}

.task-header {
  display: flex;
  align-items: center;
  gap: 16px;
}

.task-icon {
  font-size: 32px;
  flex-shrink: 0;
}

.task-title {
  font-size: 24px;
  font-weight: 600;
  color: var(--focus-text, #e5e7eb);
  line-height: 1.3;
  flex: 1;
  word-break: break-word;
}

.task-time {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 16px;
  font-family: "SF Mono", "Monaco", "Inconsolata", "Roboto Mono", monospace;
  font-variant-numeric: tabular-nums;
  color: var(--focus-text-secondary, rgba(229, 231, 235, 0.6));
}

.time-separator {
  color: var(--focus-text-muted, rgba(229, 231, 235, 0.3));
}

/* 备注区域 */
.task-note-section {
  border-top: 1px solid var(--focus-card-border, rgba(255, 255, 255, 0.08));
  padding-top: 16px;
}

.note-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 8px 0;
  background: none;
  border: none;
  color: var(--focus-text-secondary, rgba(229, 231, 235, 0.6));
  font-size: 14px;
  cursor: pointer;
  transition: color 0.2s;
}

.note-toggle:hover {
  color: var(--focus-text, #e5e7eb);
}

.toggle-icon {
  font-size: 12px;
  opacity: 0.6;
}

.note-content {
  padding: 12px 16px;
  background: var(--focus-note-bg, rgba(255, 255, 255, 0.03));
  border-radius: var(--radius-md, 10px);
  color: var(--focus-text-secondary, rgba(229, 231, 235, 0.7));
  font-size: 14px;
  line-height: 1.6;
  white-space: pre-wrap;
  margin-top: 4px;
}

/* 操作按钮 */
.task-actions {
  display: flex;
  gap: 12px;
  padding-top: 8px;
}

.action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px 24px;
  border-radius: var(--radius-md, 10px);
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
  border: 1px solid transparent;
  flex: 1;
}

.action-btn.complete {
  background: var(--focus-success, #34d399);
  color: var(--focus-complete-text);
  border-color: transparent;
}

.action-btn.complete:hover {
  background: var(--focus-success-hover, #10b981);
  box-shadow: 0 0 20px rgba(52, 211, 153, 0.3);
}

.action-btn.completed {
  background: var(--focus-button-bg, rgba(255, 255, 255, 0.06));
  color: var(--focus-text-muted, rgba(229, 231, 235, 0.4));
  cursor: not-allowed;
}

.action-btn.later {
  background: var(--focus-button-bg, rgba(255, 255, 255, 0.06));
  color: var(--focus-text, #e5e7eb);
  border-color: var(--focus-button-border, rgba(255, 255, 255, 0.1));
}

.action-btn.later:hover {
  background: var(--focus-button-hover-bg, rgba(255, 255, 255, 0.12));
  border-color: var(--focus-button-hover-border, rgba(255, 255, 255, 0.2));
}

.btn-icon {
  font-size: 16px;
}

/* 无任务状态 — floating glass card */
.no-task-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  padding: 40px;
  background: var(--focus-card, rgba(255, 255, 255, 0.05));
  border: 1px solid var(--focus-card-border, rgba(255, 255, 255, 0.1));
  border-radius: var(--radius-lg, 16px);
  backdrop-filter: blur(16px) saturate(1.15);
  -webkit-backdrop-filter: blur(16px) saturate(1.15);
  box-shadow:
    0 2px 8px rgba(0, 0, 0, 0.12),
    0 8px 32px rgba(0, 0, 0, 0.08);
}

.no-task-text {
  font-size: 18px;
  font-weight: 500;
  color: var(--focus-text-secondary, rgba(229, 231, 235, 0.6));
}

.no-task-actions {
  display: flex;
  gap: 16px;
}

.no-task-actions .action-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 28px;
  background: var(--focus-button-bg, rgba(255, 255, 255, 0.06));
  border: 1px solid var(--focus-button-border, rgba(255, 255, 255, 0.1));
  border-radius: var(--radius-md, 10px);
  color: var(--focus-text, #e5e7eb);
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
  backdrop-filter: blur(var(--glass-blur-medium));
}

.no-task-actions .action-btn:hover {
  background: var(--focus-button-hover-bg, rgba(255, 255, 255, 0.12));
  border-color: var(--focus-button-hover-border, rgba(255, 255, 255, 0.2));
  transform: translateY(-1px);
}

.no-task-actions .action-btn:active {
  transform: translateY(0);
}

.action-icon {
  font-size: 18px;
}

.action-text {
  font-size: 15px;
}

/* 响应式 */
@media (max-width: 768px) {
  .focus-task-card {
    max-width: 100%;
  }

  .task-card {
    padding: 24px;
    gap: 16px;
  }

  .task-icon {
    font-size: 24px;
  }

  .task-title {
    font-size: 20px;
  }

  .task-time {
    font-size: 14px;
  }

  .task-actions {
    flex-direction: column;
  }

  .action-btn {
    width: 100%;
  }

  .no-task-state {
    padding: 28px;
  }
}
</style>
