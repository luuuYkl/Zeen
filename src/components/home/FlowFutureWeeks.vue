<!--
  未来周视图 (FlowFutureWeeks.vue)
  Future 段落 — 默认折叠，展开后按周分组显示
-->
<template>
  <div class="flow-future">
    <div v-if="collapsed" class="flow-future-collapsed" @click="$emit('toggle')">
      <span class="flow-future-dots">··</span>
      <span>{{ label }}</span>
      <span v-if="nextDeadline" class="flow-future-deadline">下一个截止 · {{ nextDeadline }}</span>
      <span class="flow-future-toggle">展开 ⌄</span>
    </div>

    <div v-else class="flow-future-expanded">
      <div class="flow-future-header" @click="$emit('toggle')">
        <span class="flow-future-dots">··</span>
        <span>{{ label }}</span>
        <span class="flow-future-toggle">收起 △</span>
      </div>

      <div class="flow-future-weeks">
        <div v-for="week in weeks" :key="week.startDate" class="flow-future-week">
          <div class="flow-future-week-label">{{ week.label }}</div>
          <div class="flow-future-week-days">
            <div
              v-for="day in week.days"
              :key="day.dateStr"
              class="flow-future-day"
              :class="{ 'has-events': day.events.length > 0 }"
            >
              <div class="flow-future-day-header">
                <span class="flow-future-day-date">{{ day.weekday }} {{ day.dateStr.slice(5) }}</span>
                <span v-if="day.events.length > 0" class="flow-future-day-count">{{ day.events.length }}项</span>
              </div>
              <div v-if="day.events.length > 0" class="flow-future-day-events">
                <div
                  v-for="event in day.events"
                  :key="event.id"
                  class="flow-future-event"
                  :class="[event.type, { completed: event.completed }]"
                  @click="$emit('eventClick', event)"
                >
                  <span class="flow-future-event-icon">{{ getEventIcon(event) }}</span>
                  <span class="flow-future-event-title">{{ event.title }}</span>
                </div>
              </div>
              <div v-else class="flow-future-day-empty">—</div>
            </div>
          </div>
        </div>

        <div v-if="hasMore" class="flow-future-more" @click="$emit('loadMore')">
          <span v-if="loadingMore" class="flow-future-loading">加载中…</span>
          <span v-else>加载更多 ⌄</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { WeekGroup, TimelineFlowEvent } from "@/composables/useTimelineSections";

const props = defineProps<{
  label: string;
  weeks: WeekGroup[];
  collapsed: boolean;
  totalCount: number;
  nextDeadline: string | null;
  loadingMore: boolean;
  hasMore: boolean;
}>();

defineEmits<{
  toggle: [];
  loadMore: [];
  eventClick: [event: TimelineFlowEvent];
}>();

const EVENT_ICONS: Record<string, string> = {
  work: "💼", study: "📚", exercise: "🏃", meeting: "🤝",
  focus: "🎯", meal: "🍽️", "break": "☕", schedule: "📌", task: "📋",
};

function getEventIcon(event: TimelineFlowEvent): string {
  if (event.completed) return "✓";
  return EVENT_ICONS[event.type] || "📋";
}
</script>

<style scoped>
.flow-future {
  width: 100%;
}

.flow-future-collapsed {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-4);
  border-radius: var(--radius-md);
  background: var(--bg-card);
  border: 1px dashed var(--border-subtle);
  cursor: pointer;
  font-size: 13px;
  color: var(--text-muted);
  transition:
    background-color var(--dur-fast) var(--ease-standard),
    border-color var(--dur-fast) var(--ease-standard);
}

.flow-future-collapsed:hover {
  background: var(--bg-elevated);
  border-color: var(--border-main);
}

.flow-future-dots {
  font-size: 18px;
  letter-spacing: 2px;
  opacity: 0.4;
}

.flow-future-deadline {
  color: var(--ai-main);
  font-weight: 500;
}

.flow-future-toggle {
  margin-left: auto;
  font-size: 12px;
  opacity: 0.6;
}

.flow-future-expanded {
  border-radius: var(--radius-md);
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  overflow: hidden;
}

.flow-future-header {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-4);
  cursor: pointer;
  font-size: 13px;
  color: var(--text-secondary);
  border-bottom: 1px solid var(--border-subtle);
}

.flow-future-weeks {
  padding: var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.flow-future-week-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  margin-bottom: var(--space-2);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.flow-future-week-days {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.flow-future-day {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-sm);
  background: var(--bg-elevated);
}

.flow-future-day.has-events {
  background: var(--bg-card);
}

.flow-future-day-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.flow-future-day-date {
  font-size: 12px;
  color: var(--text-secondary);
  font-weight: 500;
}

.flow-future-day-count {
  font-size: 11px;
  color: var(--text-muted);
}

.flow-future-day-events {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.flow-future-event {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: 4px 8px;
  border-radius: 4px;
  background: var(--glass-bg);
  border-left: 1.5px solid var(--event-task);
  cursor: pointer;
  transition: background-color var(--dur-fast);
}

.flow-future-event:hover {
  background: var(--bg-elevated);
}

.flow-future-event.work { border-left-color: var(--event-work); }
.flow-future-event.study { border-left-color: var(--event-study); }
.flow-future-event.exercise { border-left-color: var(--event-exercise); }
.flow-future-event.meeting { border-left-color: var(--event-meeting); }
.flow-future-event.focus { border-left-color: var(--event-focus); }
.flow-future-event.meal { border-left-color: var(--event-meal); }
.flow-future-event.break { border-left-color: var(--event-break); }
.flow-future-event.schedule { border-left-color: var(--event-schedule); }

.flow-future-event.completed {
  opacity: 0.45;
}

.flow-future-event.completed .flow-future-event-title {
  text-decoration: line-through;
}

.flow-future-event-icon {
  font-size: 12px;
  width: 16px;
  text-align: center;
  flex-shrink: 0;
}

.flow-future-event-title {
  font-size: 12px;
  color: var(--text-main);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.flow-future-day-empty {
  font-size: 11px;
  color: var(--text-muted);
  opacity: 0.4;
  text-align: center;
}

.flow-future-more {
  text-align: center;
  padding: var(--space-3);
  font-size: 12px;
  color: var(--text-muted);
  cursor: pointer;
  border-top: 1px dashed var(--border-subtle);
  transition: color var(--dur-fast);
}

.flow-future-more:hover {
  color: var(--ai-main);
}
</style>
