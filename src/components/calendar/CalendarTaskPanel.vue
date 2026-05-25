<template>
  <div class="calendar-task-panel">
    <div class="panel-header">
      <span class="panel-date">{{ formatDateLabel(date) }}</span>
      <span class="panel-count">{{ tasks.length }} 个任务</span>
    </div>

    <div v-if="tasks.length === 0" class="panel-empty">
      <svg width="28" height="28" viewBox="0 0 48 48" fill="none">
        <rect x="10" y="8" width="28" height="32" rx="3" stroke="currentColor" stroke-width="1.5"/>
        <path d="M16 18h16M16 26h12M16 34h8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
      </svg>
      <p>当天没有任务</p>
    </div>

    <div v-else class="panel-list">
      <div
        v-for="task in tasks"
        :key="task.id"
        class="panel-task"
        :class="{ done: task.status === 'done' }"
      >
        <div class="task-row">
          <span class="task-priority" :class="`priority-${task.priority || 'medium'}`"></span>
          <span class="task-title">{{ task.title }}</span>
          <button
            v-if="task.status !== 'done'"
            class="task-check"
            @click="$emit('toggle-task', task.id)"
            title="标记完成"
          >
            <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
              <path d="M2 6l3 3 5-5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
          <span v-else class="task-check checked">
            <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
              <path d="M2 6l3 3 5-5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </span>
        </div>
        <div v-if="task.start_time || task.note" class="task-meta">
          <span v-if="task.start_time" class="meta-time">
            {{ task.start_time }}
            <span v-if="task.end_time"> — {{ task.end_time }}</span>
          </span>
          <span v-if="task.note" class="meta-note">{{ task.note }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { CalendarTask } from "@/utils/calendar-task-map";

interface Props {
  date: string;
  tasks: CalendarTask[];
}

defineProps<Props>();
defineEmits<{ "toggle-task": [taskId: number] }>();

function formatDateLabel(dateStr: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  const weekdays = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${weekdays[d.getDay()]}`;
}
</script>

<style scoped>
.calendar-task-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(12px);
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.6);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04), 0 4px 16px rgba(0, 0, 0, 0.03);
  padding: 16px;
  min-height: 200px;
}
.panel-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 10px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.04);
}
.panel-date {
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
  letter-spacing: -0.2px;
}
.panel-count {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-tertiary);
}
.panel-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  gap: 8px;
  color: var(--text-muted);
}
.panel-empty svg {
  opacity: 0.25;
}
.panel-empty p {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
  margin: 0;
}
.panel-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.panel-task {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.50);
  border: 1px solid rgba(255, 255, 255, 0.6);
  transition: all 180ms ease;
}
.panel-task:hover {
  background: rgba(255, 255, 255, 0.72);
  border-color: rgba(255, 255, 255, 0.85);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}
.panel-task.done {
  opacity: 0.45;
}
.panel-task.done .task-title {
  text-decoration: line-through;
  color: var(--text-muted);
}
.task-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.task-priority {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.task-priority.priority-high { background: var(--warning); }
.task-priority.priority-medium { background: var(--accent); }
.task-priority.priority-low { background: var(--text-tertiary); }
.task-title {
  flex: 1;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.task-check {
  width: 20px;
  height: 20px;
  border-radius: 6px;
  border: 1.5px solid rgba(0, 0, 0, 0.10);
  background: rgba(255, 255, 255, 0.5);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 180ms ease;
}
.task-check:hover {
  border-color: var(--success);
  background: var(--success-soft);
}
.task-check.checked {
  background: var(--success);
  border-color: var(--success);
  color: white;
}
.task-check svg {
  transform: scale(0.85);
}
.task-check.checked svg {
  transform: scale(1);
}
.task-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding-left: 18px;
}
.meta-time {
  font-size: 12px;
  color: var(--text-tertiary);
  font-weight: 500;
}
.meta-note {
  font-size: 12px;
  color: var(--text-tertiary);
  line-height: 1.4;
}
</style>
