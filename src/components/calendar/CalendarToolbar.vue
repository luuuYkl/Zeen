<template>
  <div class="calendar-toolbar">
    <div class="toolbar-nav">
      <button class="nav-btn" @click="$emit('prev')" title="上一周期">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="M10 3L5 8l5 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </button>
      <span class="range-label">{{ headerLabel }}</span>
      <button class="nav-btn" @click="$emit('next')" title="下一周期">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="M6 3l5 5-5 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </button>
    </div>
    <div class="toolbar-center">
      <button class="today-btn" @click="$emit('today')">今天</button>
    </div>
    <div class="toolbar-views">
      <button
        v-for="v in viewOptions"
        :key="v.value"
        class="view-btn"
        :class="{ active: viewType === v.value }"
        @click="$emit('change-view', v.value)"
      >
        {{ v.label }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { CalendarViewType } from "@/composables/useCalendarViewState";

interface Props {
  viewType: CalendarViewType;
  headerLabel: string;
}

defineProps<Props>();

defineEmits<{
  prev: [];
  next: [];
  today: [];
  "change-view": [type: CalendarViewType];
}>();

const viewOptions = [
  { value: "day" as CalendarViewType, label: "日" },
  { value: "week" as CalendarViewType, label: "周" },
  { value: "month" as CalendarViewType, label: "月" },
];
</script>

<style scoped>
.calendar-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(12px);
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.6);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04), 0 4px 16px rgba(0, 0, 0, 0.03);
}
.toolbar-nav {
  display: flex;
  align-items: center;
  gap: 10px;
}
.nav-btn {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  border: 1px solid rgba(17, 24, 39, 0.08);
  background: rgba(255, 255, 255, 0.72);
  color: var(--text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 180ms ease;
}
.nav-btn:hover {
  background: rgba(91, 127, 230, 0.10);
  border-color: rgba(91, 127, 230, 0.25);
  color: var(--accent);
}
.range-label {
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
  letter-spacing: -0.3px;
  min-width: 140px;
  text-align: center;
}
.toolbar-center {
  flex: 1;
  display: flex;
  justify-content: center;
}
.today-btn {
  padding: 5px 14px;
  border-radius: 8px;
  border: 1px solid rgba(91, 127, 230, 0.22);
  background: rgba(91, 127, 230, 0.08);
  color: var(--accent);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 180ms ease;
}
.today-btn:hover {
  background: rgba(91, 127, 230, 0.14);
  border-color: rgba(91, 127, 230, 0.35);
}
.toolbar-views {
  display: flex;
  gap: 2px;
  padding: 2px;
  background: rgba(0, 0, 0, 0.03);
  border-radius: 8px;
}
.view-btn {
  padding: 5px 12px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--text-tertiary);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 180ms ease;
}
.view-btn.active {
  background: rgba(255, 255, 255, 0.85);
  color: var(--text-primary);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}
.view-btn:hover:not(.active) {
  color: var(--text-secondary);
}

@media (max-width: 640px) {
  .calendar-toolbar {
    flex-wrap: wrap;
    gap: 8px;
    padding: 10px 12px;
  }
  .range-label {
    font-size: 14px;
    min-width: auto;
  }
}
</style>
