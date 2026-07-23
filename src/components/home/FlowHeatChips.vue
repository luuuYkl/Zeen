<!--
  热力芯片组件 (FlowHeatChips.vue)
  This Week 段落使用 — Mon-Sun 热力芯片快速感知每日任务密度
  点击某天展开当日事件详情
-->
<template>
  <div class="heat-chips">
    <div class="heat-chips-row">
      <div
        v-for="day in days"
        :key="day.dateStr"
        class="heat-chip"
        :class="{ 'heat-chip--active': expandedDay === day.dateStr }"
        @click="toggleDay(day.dateStr)"
      >
        <span class="heat-chip-weekday">{{ day.weekday }}</span>
        <div class="heat-chip-dots">
          <span
            v-for="i in 4"
            :key="i"
            class="heat-chip-dot"
            :class="{ 'heat-chip-dot--filled': i <= day.heatLevel }"
          ></span>
        </div>
        <span v-if="day.events.length > 0" class="heat-chip-count">{{ day.events.length }}项</span>
      </div>
    </div>

    <div v-if="expandedDayData" class="heat-expanded">
      <div class="heat-expanded-header">
        <span>{{ expandedDayData.weekday }} {{ expandedDayData.dateStr.slice(5) }}</span>
        <button class="heat-expanded-close" @click="expandedDay = null">×</button>
      </div>
      <div class="heat-expanded-events">
        <div
          v-for="event in expandedDayData.events"
          :key="event.id"
          class="heat-expanded-event"
          :class="[event.type, { completed: event.completed }]"
          @click="$emit('eventClick', event)"
        >
          <span class="heat-expanded-icon">{{ getEventIcon(event) }}</span>
          <span class="heat-expanded-title">{{ event.title }}</span>
          <span class="heat-expanded-time">
            {{ formatTime(event.startHour) }} — {{ formatTime(event.endHour) }}
          </span>
        </div>
        <p v-if="expandedDayData.events.length === 0" class="heat-expanded-empty">
          当日无安排
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import type { DayFlowGroup, TimelineFlowEvent } from "@/composables/useTimelineSections";

const props = defineProps<{ days: DayFlowGroup[] }>();

defineEmits<{ eventClick: [event: TimelineFlowEvent] }>();

const expandedDay = ref<string | null>(null);

function toggleDay(dateStr: string) {
  expandedDay.value = expandedDay.value === dateStr ? null : dateStr;
}

const expandedDayData = computed(() => {
  if (!expandedDay.value) return null;
  return props.days.find((d) => d.dateStr === expandedDay.value) || null;
});

function formatTime(hour: number): string {
  const h = Math.floor(hour);
  const m = Math.round((hour - h) * 60);
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}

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
.heat-chips {
  padding: var(--space-2) 0;
}

.heat-chips-row {
  display: flex;
  gap: var(--space-2);
  flex-wrap: wrap;
}

.heat-chip {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 14px;
  border-radius: var(--radius-md);
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  cursor: pointer;
  transition:
    background-color var(--dur-fast) var(--ease-standard),
    border-color var(--dur-fast) var(--ease-standard),
    transform var(--dur-fast) var(--ease-spring-smooth);
  min-width: 64px;
}

.heat-chip:hover {
  background: var(--bg-elevated);
  border-color: var(--border-main);
  transform: translateY(-2px);
}

.heat-chip--active {
  background: var(--ai-bg);
  border-color: var(--ai-main);
}

.heat-chip-weekday {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-secondary);
}

.heat-chip--active .heat-chip-weekday {
  color: var(--ai-main);
  font-weight: 600;
}

.heat-chip-dots {
  display: flex;
  gap: 2px;
}

.heat-chip-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--border-subtle);
  transition: background-color var(--dur-fast);
}

.heat-chip-dot--filled {
  background: var(--ai-main);
}

.heat-chip-count {
  font-size: 10px;
  color: var(--text-muted);
}

.heat-expanded {
  margin-top: var(--space-4);
  padding: var(--space-4);
  background: var(--bg-card);
  border-radius: var(--radius-md);
  border: 1px solid var(--border-subtle);
}

.heat-expanded-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-main);
  margin-bottom: var(--space-3);
}

.heat-expanded-close {
  border: none;
  background: none;
  font-size: 18px;
  color: var(--text-muted);
  cursor: pointer;
  padding: 0 4px;
  line-height: 1;
}

.heat-expanded-close:hover { color: var(--text-main); }

.heat-expanded-events {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.heat-expanded-event {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: 8px 12px;
  border-radius: var(--radius-sm);
  background: var(--glass-bg);
  border-left: 2px solid var(--event-task);
  cursor: pointer;
  transition: background-color var(--dur-fast);
}

.heat-expanded-event:hover {
  background: var(--bg-elevated);
}

.heat-expanded-event.work { border-left-color: var(--event-work); }
.heat-expanded-event.study { border-left-color: var(--event-study); }
.heat-expanded-event.exercise { border-left-color: var(--event-exercise); }
.heat-expanded-event.meeting { border-left-color: var(--event-meeting); }
.heat-expanded-event.focus { border-left-color: var(--event-focus); }
.heat-expanded-event.meal { border-left-color: var(--event-meal); }
.heat-expanded-event.break { border-left-color: var(--event-break); }
.heat-expanded-event.schedule { border-left-color: var(--event-schedule); }

.heat-expanded-event.completed {
  opacity: 0.5;
}

.heat-expanded-icon {
  font-size: 14px;
  width: 20px;
  text-align: center;
  flex-shrink: 0;
}

.heat-expanded-title {
  font-size: 13px;
  color: var(--text-main);
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.heat-expanded-time {
  font-size: 11px;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}

.heat-expanded-empty {
  text-align: center;
  font-size: 13px;
  color: var(--text-muted);
  padding: var(--space-4);
}
</style>
