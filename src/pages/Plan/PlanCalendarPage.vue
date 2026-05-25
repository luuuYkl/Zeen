<template>
  <div class="plan-calendar-page">
    <!-- Header -->
    <header class="calendar-header-bar">
      <button class="back-btn" @click="router.push('/plan')">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="M10 3L5 8l5 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        返回计划
      </button>
      <h1 class="calendar-title">{{ planTitle }}</h1>
      <button class="list-view-btn" @click="router.push(`/plan/${planId}/tasks`)">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <path d="M2 3.5h10M2 7h10M2 10.5h10" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
        </svg>
        列表视图
      </button>
    </header>

    <!-- Loading -->
    <div v-if="loading" class="calendar-loading">
      <div class="spinner"></div>
      <p>加载中...</p>
    </div>

    <!-- Error -->
    <div v-else-if="error" class="calendar-error">
      <p>{{ error }}</p>
      <button class="retry-btn" @click="loadData">重试</button>
    </div>

    <!-- Empty plan -->
    <div v-else-if="!plan" class="calendar-empty">
      <p>计划不存在</p>
      <button class="retry-btn" @click="router.push('/plan')">返回计划列表</button>
    </div>

    <!-- Calendar content -->
    <template v-else>
      <!-- Toolbar -->
      <CalendarToolbar
        :view-type="viewType"
        :header-label="headerLabel"
        @prev="goPrev"
        @next="goNext"
        @today="goToday"
        @change-view="setViewType"
      />

      <!-- Main grid + task panel -->
      <div class="calendar-main" :class="{ 'has-panel': selectedDateTasks.length > 0 || true }">
        <CalendarGrid
          :view-type="viewType"
          :grid="grid"
          :task-map="taskMap"
          :selected-date="selectedDate"
          :today="today"
          @select="selectDate"
        />
        <CalendarTaskPanel
          :date="selectedDate"
          :tasks="selectedDateTasks"
          @toggle-task="handleToggleTask"
        />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { usePlanStore } from "@/store/plans";
import { useTaskStore } from "@/store/tasks";
import { useCalendarViewState } from "@/composables/useCalendarViewState";
import { buildDayGrid, buildWeekGrid, buildMonthGrid } from "@/utils/calendar-grid";
import { mapTasksToDates } from "@/utils/calendar-task-map";
import type { CalendarTask } from "@/utils/calendar-task-map";
import CalendarToolbar from "@/components/calendar/CalendarToolbar.vue";
import CalendarGrid from "@/components/calendar/CalendarGrid.vue";
import CalendarTaskPanel from "@/components/calendar/CalendarTaskPanel.vue";

const route = useRoute();
const router = useRouter();
const planStore = usePlanStore();
const taskStore = useTaskStore();

const planId = computed(() => Number(route.params.id));
const loading = ref(false);
const error = ref("");

const {
  viewType,
  anchorDate,
  selectedDate,
  today,
  visibleRange,
  headerLabel,
  setViewType,
  goPrev,
  goNext,
  goToday,
  selectDate,
} = useCalendarViewState();

const plan = computed(() => {
  return planStore.plans.find((p: any) => p.id === planId.value);
});

const planTitle = computed(() => plan.value?.title || "计划日历");

// Grid generation
const grid = computed(() => {
  switch (viewType.value) {
    case "day":
      return buildDayGrid(anchorDate.value);
    case "week":
      return buildWeekGrid(anchorDate.value);
    case "month":
      return buildMonthGrid(anchorDate.value);
  }
});

// Task mapping
const calendarTasks = computed<CalendarTask[]>(() => {
  return (taskStore.tasks || []).map((t: any) => ({
    id: t.id,
    title: t.title,
    start_date: t.start_date,
    end_date: t.end_date,
    status: t.status,
    priority: t.priority,
    note: t.note,
    start_time: t.start_time,
    end_time: t.end_time,
    repeat_type: t.repeat_type,
  }));
});

const taskMap = computed(() => {
  return mapTasksToDates(calendarTasks.value, visibleRange.value);
});

const selectedDateTasks = computed<CalendarTask[]>(() => {
  return taskMap.value.get(selectedDate.value) || [];
});

async function loadData() {
  loading.value = true;
  error.value = "";
  try {
    await planStore.loadPlans();
    await taskStore.loadTasks(planId.value);
  } catch (e: any) {
    error.value = e?.message || "加载失败，请重试";
  } finally {
    loading.value = false;
  }
}

async function handleToggleTask(taskId: number) {
  await taskStore.toggleTaskStatus(taskId);
  await taskStore.loadTasks(planId.value);
}

watch(planId, () => {
  loadData();
});

onMounted(() => {
  loadData();
});
</script>

<style scoped>
.plan-calendar-page {
  max-width: 960px;
  margin: 0 auto;
  padding: 24px 20px 60px;
  min-height: 100vh;
  background: linear-gradient(180deg, #F5F3EF 0%, #EDEAE4 40%, #E8E5DE 100%);
}

.calendar-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 20px;
}
.back-btn, .list-view-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.5);
  background: rgba(255, 255, 255, 0.42);
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 180ms ease;
}
.back-btn:hover, .list-view-btn:hover {
  background: rgba(255, 255, 255, 0.72);
  border-color: rgba(255, 255, 255, 0.8);
}
.calendar-title {
  font-size: 20px;
  font-weight: 800;
  color: var(--text-primary);
  margin: 0;
  letter-spacing: -0.5px;
  flex: 1;
  text-align: center;
}

.calendar-main {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
  margin-top: 16px;
}

@media (min-width: 860px) {
  .calendar-main.has-panel {
    grid-template-columns: 1fr 320px;
  }
}

.calendar-loading,
.calendar-error,
.calendar-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 80px 20px;
  gap: 16px;
  text-align: center;
  color: var(--text-muted);
}
.spinner {
  width: 36px;
  height: 36px;
  border: 3px solid var(--border-main);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}
.retry-btn {
  padding: 8px 18px;
  border-radius: 8px;
  border: none;
  background: var(--accent);
  color: white;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 180ms ease;
}
.retry-btn:hover {
  filter: brightness(1.05);
}
</style>
