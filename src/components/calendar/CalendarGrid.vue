<template>
  <div class="calendar-grid" :class="`view-${viewType}`">
    <!-- 星期标题 -->
    <div v-if="viewType !== 'day'" class="week-header">
      <div v-for="d in weekDays" :key="d" class="week-day-name">{{ d }}</div>
    </div>

    <!-- 日视图：单列展示 -->
    <template v-if="viewType === 'day'">
      <div class="day-view-cell"
        :class="{
          'is-today': grid[0]?.date === today,
          'is-selected': grid[0]?.date === selectedDate,
        }"
        @click="handleClick(grid[0]?.date)"
      >
        <div class="cell-header">
          <span class="cell-date">{{ formatDayLabel(grid[0]?.date) }}</span>
          <span v-if="getPriorityMix(getTasks(grid[0]?.date))" class="priority-dot" :class="`priority-${getPriorityMix(getTasks(grid[0]?.date))}`"></span>
        </div>
        <div class="cell-tasks">
          <div v-for="(t, i) in visibleTasks(grid[0]?.date)" :key="t.id" class="cell-task"
            :class="{ done: t.status === 'done' }">
            <span class="task-time" v-if="t.start_time">{{ t.start_time }}</span>
            <span class="task-title">{{ t.title }}</span>
          </div>
          <div v-if="extraCount(grid[0]?.date) > 0" class="cell-more">+{{ extraCount(grid[0]?.date) }}</div>
        </div>
        <div v-if="!hasTasks(grid[0]?.date)" class="cell-empty">无任务</div>
      </div>
    </template>

    <!-- 周/月视图：矩阵网格 -->
    <template v-else>
      <div class="grid-body">
        <div
          v-for="cell in grid"
          :key="cell.date"
          class="grid-cell"
          :class="{
            'is-today': cell.date === today,
            'is-selected': cell.date === selectedDate,
            'out-of-month': cell.inCurrentMonth === false,
            [`density-${getDensity(cell.date)}`]: true,
          }"
          @click="handleClick(cell.date)"
        >
          <div class="cell-header">
            <span class="cell-date">{{ formatDateNum(cell.date) }}</span>
            <span v-if="getPriorityMix(getTasks(cell.date))" class="priority-dot"
              :class="`priority-${getPriorityMix(getTasks(cell.date))}`"></span>
          </div>
          <div class="cell-tasks">
            <div v-for="(t, i) in visibleTasks(cell.date)" :key="t.id" class="cell-task"
              :class="{ done: t.status === 'done' }">
              <span class="task-title">{{ t.title }}</span>
            </div>
            <div v-if="extraCount(cell.date) > 0" class="cell-more">+{{ extraCount(cell.date) }}</div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { GridCell } from "@/utils/calendar-grid";
import type { CalendarTask } from "@/utils/calendar-task-map";
import { getDateDensityLevel, getPriorityMix } from "@/utils/calendar-task-map";

interface Props {
  viewType: "day" | "week" | "month";
  grid: GridCell[];
  taskMap: Map<string, CalendarTask[]>;
  selectedDate: string;
  today: string;
}

const props = defineProps<Props>();
const emit = defineEmits<{ select: [date: string] }>();

const weekDays = ["一", "二", "三", "四", "五", "六", "日"];

function getTasks(date: string): CalendarTask[] {
  return props.taskMap.get(date) || [];
}

function hasTasks(date: string): boolean {
  return getTasks(date).length > 0;
}

function visibleTasks(date: string): CalendarTask[] {
  return getTasks(date).slice(0, 2);
}

function extraCount(date: string): number {
  const count = getTasks(date).length;
  return Math.max(0, count - 2);
}

function getDensity(date: string): number {
  return getDateDensityLevel(getTasks(date).length);
}

function formatDateNum(dateStr: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  return String(d.getDate());
}

function formatDayLabel(dateStr: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  const weekdays = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
  return `${d.getMonth() + 1}月${d.getDate()}日 ${weekdays[d.getDay()]}`;
}

function handleClick(date: string) {
  if (date) emit("select", date);
}
</script>

<style scoped>
.calendar-grid {
  display: flex;
  flex-direction: column;
  gap: 2px;
  background: rgba(255, 255, 255, 0.35);
  border-radius: 14px;
  padding: 12px;
  border: 1px solid rgba(255, 255, 255, 0.5);
}

/* Week header */
.week-header {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
  margin-bottom: 4px;
}
.week-day-name {
  text-align: center;
  font-size: 12px;
  font-weight: 700;
  color: var(--text-tertiary);
  padding: 4px 0;
}

/* Grid body (week/month) */
.grid-body {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
}

/* Common cell */
.grid-cell, .day-view-cell {
  position: relative;
  min-height: 80px;
  padding: 8px 6px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.42);
  border: 1px solid transparent;
  cursor: pointer;
  transition: all 180ms ease;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.grid-cell:hover, .day-view-cell:hover {
  background: rgba(255, 255, 255, 0.72);
  border-color: rgba(91, 127, 230, 0.18);
  box-shadow: 0 2px 8px rgba(91, 127, 230, 0.06);
}
.grid-cell.is-today, .day-view-cell.is-today {
  border-color: rgba(91, 127, 230, 0.35);
  background: rgba(91, 127, 230, 0.06);
}
.grid-cell.is-selected, .day-view-cell.is-selected {
  border-color: var(--accent);
  background: rgba(91, 127, 230, 0.10);
  box-shadow: 0 0 0 2px rgba(91, 127, 230, 0.10);
}
.grid-cell.out-of-month {
  opacity: 0.45;
}

/* Density backgrounds */
.grid-cell.density-1 { background: rgba(91, 127, 230, 0.04); }
.grid-cell.density-2 { background: rgba(91, 127, 230, 0.08); }
.grid-cell.density-3 { background: rgba(91, 127, 230, 0.12); }
.grid-cell.density-4 { background: rgba(91, 127, 230, 0.16); }

/* Cell header */
.cell-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}
.cell-date {
  font-size: 13px;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1;
}
.priority-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}
.priority-dot.priority-high { background: var(--warning); }
.priority-dot.priority-medium { background: var(--accent); }
.priority-dot.priority-low { background: var(--text-tertiary); }

/* Cell tasks */
.cell-tasks {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.cell-task {
  font-size: 11px;
  line-height: 1.35;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  padding: 2px 5px;
  background: rgba(255, 255, 255, 0.55);
  border-radius: 4px;
}
.cell-task.done {
  opacity: 0.45;
  text-decoration: line-through;
}
.cell-task .task-time {
  color: var(--text-tertiary);
  margin-right: 3px;
  font-size: 10px;
}
.cell-more {
  font-size: 10px;
  color: var(--text-tertiary);
  padding: 0 5px;
}
.cell-empty {
  font-size: 12px;
  color: var(--text-tertiary);
  text-align: center;
  margin-top: 8px;
}

/* Day view specific */
.view-day .day-view-cell {
  min-height: 200px;
  padding: 16px;
}
.view-day .cell-date {
  font-size: 18px;
  font-weight: 800;
}
.view-day .cell-task {
  font-size: 13px;
  padding: 6px 10px;
}

@media (max-width: 640px) {
  .grid-cell {
    min-height: 56px;
    padding: 4px 3px;
  }
  .cell-task {
    font-size: 10px;
    padding: 1px 3px;
  }
  .cell-date {
    font-size: 11px;
  }
}
</style>
