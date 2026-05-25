<template>
  <div class="plan-flow-page">
    <!-- Workspace Header -->
    <header class="workspace-header">
      <div class="plan-meta">
        <span class="plan-badge">学习计划</span>
        <h1 class="plan-title">{{ currentPlan?.title || "任务管理" }}</h1>
        <p v-if="currentPlan?.description" class="plan-desc">{{ currentPlan.description }}</p>
        <div class="plan-meta-footer">
          <span class="plan-meta-item">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
              <rect x="2" y="3" width="12" height="11" rx="2" stroke="currentColor" stroke-width="1.5"/>
              <path d="M2 7h12M5 1v3M11 1v3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
            {{ formatDate(planStartDate) }} — {{ formatDate(planEndDate) }}
          </span>
          <span class="plan-meta-item">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
              <rect x="2" y="2" width="5" height="5" rx="1" stroke="currentColor" stroke-width="1.5"/>
              <rect x="9" y="2" width="5" height="5" rx="1" stroke="currentColor" stroke-width="1.5"/>
              <rect x="2" y="9" width="5" height="5" rx="1" stroke="currentColor" stroke-width="1.5"/>
              <rect x="9" y="9" width="5" height="5" rx="1" stroke="currentColor" stroke-width="1.5"/>
            </svg>
            {{ taskStats.total }} 个任务
          </span>
          <button class="calendar-link-btn" @click="goToCalendar">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
              <rect x="2" y="3" width="12" height="11" rx="2" stroke="currentColor" stroke-width="1.5"/>
              <path d="M2 7h12M5 1v3M11 1v3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
            日历视图
          </button>
        </div>
      </div>
      <div class="mini-progress" v-if="taskStats.total > 0">
        <svg viewBox="0 0 36 36">
          <path class="mini-progress-bg" pathLength="100" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
          <path class="mini-progress-fill" pathLength="100" :stroke-dasharray="`${completionRate} 100`" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
        </svg>
        <span class="mini-progress-text">{{ completionRate }}%</span>
      </div>
    </header>

    <!-- Progress Track -->
    <div class="progress-track" v-if="taskStats.total > 0">
      <div class="progress-fill" :style="{ width: completionRate > 0 ? completionRate + '%' : '8px' }"></div>
    </div>
    <div class="progress-caption" v-if="taskStats.total > 0">
      <span>计划进度</span>
      <span>{{ taskStats.completed }} / {{ taskStats.total }}</span>
    </div>

    <!-- TODAY Hero -->
    <section class="today-section">
      <div class="hero-glow">
        <div class="hero-glow-orb orb-1"></div>
        <div class="hero-glow-orb orb-2"></div>
      </div>
      <div class="hero-content">
        <h2 class="section-title">
          Today
          <span v-if="(todayGroup?.tasks.length || 0) + (overdueGroup?.tasks.length || 0) > 0" class="section-title-count">
            {{ (todayGroup?.tasks.length || 0) + (overdueGroup?.tasks.length || 0) }}
          </span>
        </h2>
        <p class="section-subtitle">这是今天最重要的事</p>
      </div>

      <div class="task-list">
        <!-- Today block -->
        <div v-if="todayGroup && todayGroup.tasks.length > 0" class="today-block">
          <div class="today-list">
            <div v-for="task in todayGroup.tasks" :key="task.isMerged ? 'm-'+task.repeat_group_id : task.id"
              class="today-card" :class="[{ completed: isTaskDone(task), editing: editingId === task.id }, getPriorityClass(task)]">
              <template v-if="editingId === task.id">
                <div class="task-edit-wrap">
                  <input v-model="editForm.title" type="text" class="task-edit-input" placeholder="任务名称" />
                  <div class="task-edit-actions">
                    <button class="edit-btn save" @click="saveEdit">保存</button>
                    <button class="edit-btn cancel" @click="cancelEdit">取消</button>
                  </div>
                </div>
              </template>
              <template v-else>
                <div class="today-card-inner">
                  <span class="today-priority-dot"></span>
                  <div class="today-card-body">
                    <h3 class="today-card-title">{{ task.title }}</h3>
                    <p v-if="task.note || task.isMerged" class="today-card-subtitle">
                      <template v-if="task.note">{{ task.note }}</template>
                      <template v-if="task.note && task.isMerged"> · </template>
                      <template v-if="task.isMerged">{{ task.repeat_type === "daily" ? "每日" : task.repeat_type === "weekly" ? "每周" : "每月" }} {{ task.doneCount }}/{{ task.totalCount }}</template>
                    </p>
                  </div>
                </div>
                <div class="today-card-actions">
                  <button class="today-action-btn" @click="startEdit(task)" title="编辑">
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <path d="M7 2.5H2a.5.5 0 00-.5.5v9a.5.5 0 00.5.5h9a.5.5 0 00.5-.5V7" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
                      <path d="M11.5 1.5a1.06 1.06 0 00-1.5 0L6 5.5V7h1.5l4-4a1.06 1.06 0 000-1.5z" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                  </button>
                  <button class="today-action-btn delete" @click="deleteTask(task)" title="删除">
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <path d="M2 3.5h10M5 3.5V2a1 1 0 011-1h2a1 1 0 011 1v1.5M5.5 6.5v5M8.5 6.5v5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
                    </svg>
                  </button>
                </div>
              </template>
            </div>
          </div>
        </div>

        <!-- Overdue block -->
        <div v-if="overdueGroup && overdueGroup.tasks.length > 0" class="overdue-block">
          <div class="subgroup-label overdue" v-if="todayGroup && todayGroup.tasks.length > 0">逾期</div>
          <div class="overdue-list">
            <div v-for="task in overdueTasksForHero" :key="task.isMerged ? 'm-'+task.repeat_group_id : task.id"
              class="today-card overdue-compact" :class="[{ completed: isTaskDone(task), editing: editingId === task.id }, getPriorityClass(task)]">
              <template v-if="editingId === task.id">
                <div class="task-edit-wrap">
                  <input v-model="editForm.title" type="text" class="task-edit-input" placeholder="任务名称" />
                  <div class="task-edit-actions">
                    <button class="edit-btn save" @click="saveEdit">保存</button>
                    <button class="edit-btn cancel" @click="cancelEdit">取消</button>
                  </div>
                </div>
              </template>
              <template v-else>
                <div class="today-card-inner">
                  <span class="today-priority-dot"></span>
                  <div class="today-card-body">
                    <h3 class="today-card-title">{{ task.title }}</h3>
                    <p v-if="task.note || task.isMerged" class="today-card-subtitle">
                      <template v-if="task.note">{{ task.note }}</template>
                      <template v-if="task.note && task.isMerged"> · </template>
                      <template v-if="task.isMerged">{{ task.repeat_type === "daily" ? "每日" : task.repeat_type === "weekly" ? "每周" : "每月" }} {{ task.doneCount }}/{{ task.totalCount }}</template>
                    </p>
                  </div>
                </div>
                <div class="today-card-actions">
                  <button class="today-action-btn" @click="startEdit(task)" title="编辑">
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <path d="M7 2.5H2a.5.5 0 00-.5.5v9a.5.5 0 00.5.5h9a.5.5 0 00.5-.5V7" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
                      <path d="M11.5 1.5a1.06 1.06 0 00-1.5 0L6 5.5V7h1.5l4-4a1.06 1.06 0 000-1.5z" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                  </button>
                  <button class="today-action-btn delete" @click="deleteTask(task)" title="删除">
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <path d="M2 3.5h10M5 3.5V2a1 1 0 011-1h2a1 1 0 011 1v1.5M5.5 6.5v5M8.5 6.5v5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
                    </svg>
                  </button>
                </div>
              </template>
            </div>
            <button
              v-if="hiddenOverdueCount > 0"
              class="overdue-more-btn"
              @click="showAllOverdueInHero = !showAllOverdueInHero"
            >
              {{ showAllOverdueInHero ? '收起逾期任务' : `还有 ${hiddenOverdueCount} 条逾期任务` }}
            </button>
          </div>
        </div>

        <div v-if="(!todayGroup || todayGroup.tasks.length === 0) && (!overdueGroup || overdueGroup.tasks.length === 0)" class="today-empty">
          <svg width="32" height="32" viewBox="0 0 48 48" fill="none">
            <rect x="10" y="8" width="28" height="32" rx="3" stroke="currentColor" stroke-width="1.5"/>
            <path d="M16 18h16M16 26h12M16 34h8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          </svg>
          <p>今天没有任务</p>
          <span>在下方添加你的第一个任务</span>
        </div>
      </div>
    </section>

    <!-- Quick Add -->
    <div class="quick-add-section">
      <div class="quick-add-bar">
        <button class="quick-add-btn" @click="quickAddTask" :disabled="submitting || !quickForm.title">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          </svg>
        </button>
        <input v-model.trim="quickForm.title" type="text" placeholder="添加新任务..." class="quick-input" @keyup.enter="quickAddTask" />
        <button class="quick-submit-btn" @click="quickAddTask" :disabled="submitting || !quickForm.title">
          创建任务
        </button>
        <button class="quick-expand-btn" @click="showAdvanced = !showAdvanced" :class="{ active: showAdvanced }">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" :class="{ rotated: showAdvanced }">
            <path d="M3 5l4 4 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
      </div>
      <transition name="expand">
        <div v-if="showAdvanced" class="advanced-panel">
          <div class="advanced-row">
            <label class="advanced-label">日期</label>
            <div class="advanced-inputs">
              <input v-model="quickForm.start_date" type="date" class="advanced-date" :min="planStartDate" :max="planEndDate" />
              <span class="advanced-sep">—</span>
              <input v-model="quickForm.end_date" type="date" class="advanced-date" :min="quickForm.start_date" :max="planEndDate" />
            </div>
          </div>
          <div class="advanced-row">
            <label class="advanced-label">重复</label>
            <select v-model="quickForm.repeat_type" class="advanced-select">
              <option value="none">不重复</option>
              <option value="daily">每日</option>
              <option value="weekly">每周</option>
              <option value="monthly">每月</option>
            </select>
          </div>
          <div class="advanced-row">
            <label class="advanced-label">优先级</label>
            <div class="priority-pills">
              <button v-for="p in priorityOptions" :key="p.value"
                :class="['priority-pill', { active: quickForm.priority === p.value }]"
                @click="quickForm.priority = p.value">
                <span class="priority-dot" :style="{ background: p.color }"></span>{{ p.label }}
              </button>
            </div>
          </div>
          <div class="advanced-row">
            <label class="advanced-label">标签</label>
            <div class="tag-pills">
              <button v-for="tag in tagPresets" :key="tag"
                :class="['tag-pill', { active: quickForm.tags.includes(tag) }]"
                @click="toggleTag(tag)">{{ tag }}</button>
            </div>
          </div>
        </div>
      </transition>
    </div>

    <!-- 3. Time Stream -->
    <section class="time-stream">
      <template v-for="group in upcomingGroups" :key="group.key">
        <div class="stream-group" v-if="group.tasks.length > 0">
          <div class="stream-header">
            <h3 class="stream-title">{{ group.title }}</h3>
            <span class="stream-subtitle">{{ getStreamSubtitle(group.key) }}</span>
          </div>
          <div class="stream-tasks">
            <div v-for="task in group.tasks" :key="task.isMerged ? 'm-'+task.repeat_group_id : task.id"
              class="stream-task" :class="{ completed: isTaskDone(task) }">
              <span class="stream-task-dot" :class="getTaskStatusDotClass(task)"></span>
              <div class="stream-task-content">
                <span class="stream-task-title">{{ task.title }}</span>
                <span v-if="task.isMerged" class="stream-task-badge">{{ task.doneCount }}/{{ task.totalCount }}</span>
              </div>

            </div>
          </div>
        </div>
      </template>
      <div v-if="upcomingGroups.length === 0" class="stream-empty">
        <p>暂无 upcoming 任务</p>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useTaskStore } from "@/store/tasks";
import { usePlanStore } from "@/store/plans";
import { useUserStore } from "@/store/user";
import { generateRepeatTaskPayloads } from "@/services/repeat-task";

const route = useRoute();
const router = useRouter();
const taskStore = useTaskStore();
const planStore = usePlanStore();
const userStore = useUserStore();
const planId = Number(route.params.id);

function goToCalendar() {
  router.push({ path: `/plan/calendar/${planId}` });
}

const submitting = ref(false);
const editingId = ref<number | null>(null);
const showAdvanced = ref(false);

const quickForm = reactive({
  title: "",
  start_date: new Date().toISOString().slice(0, 10),
  end_date: new Date().toISOString().slice(0, 10),
  start_time: "",
  end_time: "",
  repeat_type: "none" as "none" | "daily" | "weekly" | "monthly",
  priority: "medium" as "high" | "medium" | "low",
  tags: [] as string[],
  note: "",
});

const editForm = reactive({
  id: 0,
  title: "",
  start_date: "",
  end_date: "",
  isMerged: false,
});

const priorityOptions = [
  { value: "high" as const, label: "高", color: "#D9903D" },
  { value: "medium" as const, label: "中", color: "#5E8CE6" },
  { value: "low" as const, label: "低", color: "#9E9BA8" },
];

const tagPresets = ["工作", "学习", "运动", "生活", "其他"];

const currentPlan = computed(() => planStore.plans.find((p: any) => p.id === planId));
const planStartDate = computed(() => currentPlan.value?.start_date || "");
const planEndDate = computed(() => currentPlan.value?.end_date || "");

const OVERDUE_HERO_LIMIT = 2;
const showAllOverdueInHero = ref(false);
const overdueTasksForHero = computed(() => {
  const list = overdueGroup.value?.tasks || [];
  if (showAllOverdueInHero.value) return list;
  return list.slice(0, OVERDUE_HERO_LIMIT);
});
const hiddenOverdueCount = computed(() => {
  const total = overdueGroup.value?.tasks?.length || 0;
  return Math.max(0, total - OVERDUE_HERO_LIMIT);
});

const taskStats = computed(() => {
  const tasks = mergedTaskList.value;
  return { total: tasks.length, completed: tasks.filter(t => isTaskDone(t)).length };
});

const completionRate = computed(() => {
  const { total, completed } = taskStats.value;
  return total > 0 ? Math.round((completed / total) * 100) : 0;
});


const weeklyStats = computed(() => {
  const today = new Date();
  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() - today.getDay());
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  const ws = weekStart.toISOString().slice(0, 10);
  const we = weekEnd.toISOString().slice(0, 10);
  const wTasks = taskStore.tasks.filter(t => t.plan_id === planId && t.start_date <= we && t.end_date >= ws);
  const completed = wTasks.filter(t => t.status === "done").length;
  const total = wTasks.length;
  return { completed, total, completionRate: total > 0 ? Math.round((completed / total) * 100) : 0, remaining: total - completed };
});


const mergedTaskList = computed(() => {
  const tasks = taskStore.tasks.filter(t => t.plan_id === planId);
  const result: any[] = [];
  const groupMap = new Map<number, any[]>();
  for (const task of tasks) {
    if (task.repeat_group_id) {
      if (!groupMap.has(task.repeat_group_id)) groupMap.set(task.repeat_group_id, []);
      groupMap.get(task.repeat_group_id)!.push({ ...task });
    } else {
      result.push({ ...task, isMerged: false });
    }
  }
  for (const [, group] of groupMap) {
    const sorted = [...group].sort((a, b) => a.start_date.localeCompare(b.start_date));
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const doneCount = sorted.filter(t => t.status === "done").length;
    result.push({
      id: first.id, title: first.title, plan_id: first.plan_id,
      start_date: first.start_date, end_date: last.end_date,
      status: doneCount === sorted.length ? "done" : "partial",
      repeat_type: first.repeat_type, repeat_group_id: first.repeat_group_id,
      note: first.note, isMerged: true, totalCount: sorted.length, doneCount,
      subTasks: sorted,
    });
  }
  return result;
});

function isTaskDone(task: any): boolean {
  if (task.isMerged) return task.doneCount === task.totalCount;
  return task.status === "done";
}

function getTaskGroupDate(task: any): string {
  if (task.isMerged) {
    const undone = task.subTasks.find((st: any) => st.status !== "done");
    return undone ? undone.start_date : task.start_date;
  }
  return task.start_date;
}

const filteredGroups = computed(() => {
  let tasks = [...mergedTaskList.value];
  const groups: Array<{key: string; type: string; icon: string; title: string; tasks: any[]}> = [];
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const now = new Date();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - now.getDay());
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  const ws = weekStart.toISOString().slice(0, 10);
  const we = weekEnd.toISOString().slice(0, 10);

  const todayTasks = tasks.filter(t => {
    if (t.isMerged) return t.subTasks.some((st: any) => st.start_date === today);
    return getTaskGroupDate(t) === today;
  });
  if (todayTasks.length > 0) groups.push({ key: "today", type: "today", icon: "", title: "今天", tasks: todayTasks });

  const tomorrowTasks = tasks.filter(t => {
    if (t.isMerged) return t.subTasks.some((st: any) => st.start_date === tomorrow) && !t.subTasks.some((st: any) => st.start_date === today);
    return getTaskGroupDate(t) === tomorrow;
  });
  if (tomorrowTasks.length > 0) groups.push({ key: "tomorrow", type: "future", icon: "", title: "明天", tasks: tomorrowTasks });

  const weekTasks = tasks.filter(t => {
    if (t.isMerged) {
      const hasToday = t.subTasks.some((st: any) => st.start_date === today);
      const hasTomorrow = t.subTasks.some((st: any) => st.start_date === tomorrow);
      const hasWeek = t.subTasks.some((st: any) => st.start_date >= ws && st.start_date <= we);
      return hasWeek && !hasToday && !hasTomorrow;
    }
    const gd = getTaskGroupDate(t);
    return gd !== today && gd !== tomorrow && gd >= ws && gd <= we;
  });
  if (weekTasks.length > 0) groups.push({ key: "this-week", type: "week", icon: "", title: "本周", tasks: weekTasks.sort((a, b) => a.start_date.localeCompare(b.start_date)) });

  const overdueTasks = tasks.filter(t => {
    if (t.isMerged) return t.subTasks.some((st: any) => st.end_date < today && st.status !== "done");
    return t.end_date < today && t.status !== "done";
  });
  if (overdueTasks.length > 0) groups.push({ key: "overdue", type: "overdue", icon: "", title: "逾期", tasks: overdueTasks.sort((a, b) => a.start_date.localeCompare(b.start_date)) });

  const futureTasks = tasks.filter(t => {
    if (t.isMerged) return t.subTasks.every((st: any) => st.start_date > we);
    return getTaskGroupDate(t) > we;
  });
  if (futureTasks.length > 0) groups.push({ key: "future", type: "future", icon: "", title: "未来", tasks: futureTasks.sort((a, b) => a.start_date.localeCompare(b.start_date)) });

  return groups;
});

const todayGroup = computed(() => filteredGroups.value.find(g => g.key === "today") || null);
const overdueGroup = computed(() => filteredGroups.value.find(g => g.key === "overdue") || null);
const upcomingGroups = computed(() => filteredGroups.value.filter(g => ["tomorrow", "this-week", "future"].includes(g.key)));


function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("zh-CN", { month: "short", day: "numeric" });
}

function getPercentClass(percent: number): string {
  if (percent >= 80) return "high";
  if (percent >= 50) return "medium";
  return "low";
}

function getPriorityClass(task: any): string {
  return `priority-${task.priority || "medium"}`;
}

function getTaskStatusDotClass(task: any): string {
  if (isTaskDone(task)) return "done";
  if (task.isMerged) return "partial";
  return "pending";
}

function toggleTag(tag: string) {
  const index = quickForm.tags.indexOf(tag);
  if (index > -1) quickForm.tags.splice(index, 1);
  else quickForm.tags.push(tag);
}

async function quickAddTask() {
  if (!quickForm.title) return;
  const userId = userStore.user?.id ?? Number(localStorage.getItem("user_id") || 0);
  if (!userId) return alert("请先登录");
  if (quickForm.start_date > quickForm.end_date) { alert("开始日期不能晚于结束日期"); return; }
  submitting.value = true;
  try {
    const basePayload = {
      plan_id: planId, user_id: userId, title: quickForm.title,
      start_date: quickForm.start_date, end_date: quickForm.end_date,
      start_time: null, end_time: null, status: "pending" as const,
      note: null, repeat_type: quickForm.repeat_type, repeat_end_date: quickForm.end_date,
    };
    if (quickForm.repeat_type !== "none") {
      const payloads = generateRepeatTaskPayloads(basePayload);
      for (const p of payloads) await taskStore.createTask(p);
    } else {
      await taskStore.createTask(basePayload);
    }
    quickForm.title = "";
    quickForm.start_date = new Date().toISOString().slice(0, 10);
    quickForm.end_date = new Date().toISOString().slice(0, 10);
    quickForm.repeat_type = "none";
    quickForm.priority = "medium";
    quickForm.tags = [];
    showAdvanced.value = false;
    await taskStore.loadTasks(planId);
  } catch (e: any) { alert(e?.message || "添加失败"); }
  finally { submitting.value = false; }
}

async function toggleTask(task: any) {
  if (task.isMerged) {
    const today = new Date().toISOString().slice(0, 10);
    const todaySub = task.subTasks.find((st: any) => st.start_date === today);
    const target = todaySub || task.subTasks.find((st: any) => st.status !== "done");
    if (target) await taskStore.toggleTaskStatus(target.id);
  } else {
    await taskStore.toggleTaskStatus(task.id);
  }
  await taskStore.loadTasks(planId);
}

function startEdit(task: any) {
  editingId.value = task.id;
  editForm.id = task.id;
  editForm.title = task.title;
  editForm.start_date = task.start_date;
  editForm.end_date = task.end_date;
  editForm.isMerged = !!task.isMerged;
}

function cancelEdit() { editingId.value = null; }

async function saveEdit() {
  if (editForm.isMerged) {
    const task = mergedTaskList.value.find(t => t.id === editForm.id);
    if (task?.isMerged && task.subTasks) {
      for (const sub of task.subTasks) await taskStore.updateTask(sub.id, { title: editForm.title });
    }
  } else {
    await taskStore.updateTask(editForm.id, { title: editForm.title, start_date: editForm.start_date, end_date: editForm.end_date });
  }
  editingId.value = null;
  await taskStore.loadTasks(planId);
}

async function deleteTask(task: any) {
  if (task.isMerged) {
    if (!confirm(`确认删除重复任务「${task.title}」及其所有 ${task.totalCount} 个子任务？`)) return;
    for (const sub of task.subTasks) await taskStore.deleteTask(sub.id);
  } else {
    if (!confirm(`确认删除任务「${task.title}」？`)) return;
    await taskStore.deleteTask(task.id);
  }
  await taskStore.loadTasks(planId);
}

function getStreamSubtitle(key: string): string {
  if (key === "tomorrow") return "即将到来";
  if (key === "this-week") return "本周内";
  if (key === "future") return "更远";
  return "";
}

onMounted(async () => {
  await Promise.all([taskStore.loadTasks(planId), planStore.loadPlans()]);
});
</script>

<style scoped>
/* ═══════════════════════════════════════════
   Premium Daily Planning Workspace
   Inspired by Things3 · Linear · Apple
   ═══════════════════════════════════════════ */

/* ===== Design Tokens ===== */
:root {
  --surface-0: #F5F3EF;
  --surface-1: #EDEAE4;
  --surface-2: rgba(255, 255, 255, 0.55);
  --surface-3: rgba(255, 255, 255, 0.80);
  --text-primary: #1A1A2E;
  --text-secondary: #6B6B7B;
  --text-tertiary: #A0A0B0;
  --text-muted: #B8B8C4;
  --accent: #5B7FE6;
  --accent-soft: rgba(91, 127, 230, 0.08);
  --accent-hover: #4A6DD4;
  --success: #4CAF7A;
  --success-soft: rgba(76, 175, 122, 0.10);
  --warning: #D9903D;
  --error: #C95A64;
  --shadow-xs: 0 0.5px 1.5px rgba(0,0,0,0.03), 0 1px 3px rgba(0,0,0,0.02);
  --shadow-sm: 0 1px 3px rgba(0,0,0,0.04), 0 2px 8px rgba(0,0,0,0.03);
  --shadow-md: 0 4px 12px rgba(0,0,0,0.05), 0 1px 3px rgba(0,0,0,0.03);
  --shadow-lg: 0 8px 24px rgba(0,0,0,0.06), 0 2px 6px rgba(0,0,0,0.03);
  --radius-sm: 10px;
  --radius-md: 14px;
  --radius-lg: 18px;
  --radius-xl: 24px;
}

/* ===== Root Layout ===== */
.plan-flow-page {
  max-width: 720px;
  margin: 0 auto;
  padding: 56px 32px 96px;
  display: flex;
  flex-direction: column;
  gap: 48px;
  min-height: 100vh;
  background: linear-gradient(180deg, #F5F3EF 0%, #EDEAE4 40%, #E8E5DE 100%);
}

/* ===== Workspace Header ===== */
.workspace-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 32px;
  padding-bottom: 8px;
}
.plan-meta {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.plan-badge {
  align-self: flex-start;
  font-size: 11px;
  font-weight: 650;
  color: var(--accent);
  text-transform: uppercase;
  letter-spacing: 1.2px;
  background: var(--accent-soft);
  padding: 5px 14px;
  border-radius: 999px;
}
.plan-title {
  font-size: 28px;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0;
  letter-spacing: -0.6px;
  line-height: 1.15;
}
.plan-desc {
  font-size: 14px;
  color: var(--text-secondary);
  margin: 0;
  line-height: 1.55;
  max-width: 420px;
}
.plan-meta-footer {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 4px;
}
.plan-meta-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: rgba(63, 63, 70, 0.72);
  font-weight: 500;
}
.plan-meta-item svg {
  color: var(--text-muted);
  opacity: 0.7;
  flex-shrink: 0;
}
.calendar-link-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 8px;
  border: 1px solid rgba(91, 127, 230, 0.18);
  background: rgba(91, 127, 230, 0.06);
  color: var(--accent);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 180ms ease;
  margin-left: auto;
}
.calendar-link-btn:hover {
  background: rgba(91, 127, 230, 0.12);
  border-color: rgba(91, 127, 230, 0.30);
}
.calendar-link-btn svg {
  flex-shrink: 0;
}

/* Mini Progress Ring */
.mini-progress {
  position: relative;
  width: 56px;
  height: 56px;
  flex-shrink: 0;
}
.mini-progress svg {
  width: 56px;
  height: 56px;
  transform: rotate(-90deg);
}
.mini-progress-bg {
  fill: none;
  stroke: rgba(31, 41, 55, 0.10);
  stroke-width: 3.5;
  stroke-linecap: round;
}
.mini-progress-fill {
  fill: none;
  stroke: var(--accent, #4f46e5);
  stroke-width: 4;
  stroke-linecap: round;
  transition: stroke-dasharray 1s cubic-bezier(0.25, 0.1, 0.25, 1);
}
.mini-progress-text {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 700;
  color: var(--text-primary);
  letter-spacing: -0.3px;
}

/* ===== Progress Bar ===== */
.progress-track {
  height: 6px;
  background: rgba(31, 41, 55, 0.10);
  border-radius: 999px;
  overflow: hidden;
  position: relative;
}
.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--accent, #4f46e5), #60a5fa);
  border-radius: 999px;
  transition: width 0.8s cubic-bezier(0.25, 0.1, 0.25, 1);
  position: relative;
}
.progress-fill::after {
  content: "";
  position: absolute;
  top: 0; right: 0; bottom: 0;
  width: 20px;
  background: linear-gradient(90deg, transparent, rgba(255,255,255,0.18));
  border-radius: 0 999px 999px 0;
}
.progress-caption {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-tertiary);
}

/* ===== Section Title ===== */
.section-title {
  font-size: 72px;
  font-weight: 800;
  background: linear-gradient(135deg, #1f2937 0%, #374151 45%, #4f46e5 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  color: var(--text-primary);
  margin: 0;
  letter-spacing: -2.5px;
  line-height: 1;
}
.section-title-count {
  font-size: 20px;
  font-weight: 600;
  color: var(--text-muted);
  margin-left: 14px;
  vertical-align: middle;
  background: none;
  -webkit-text-fill-color: var(--text-muted);
}
.section-subtitle {
  font-size: 16px;
  font-weight: 600;
  color: #4b5563;
  margin: 10px 0 0 0;
  letter-spacing: 0.3px;
}

/* ===== Today Hero Section ===== */
.today-section {
  display: flex;
  flex-direction: column;
  position: relative;
  padding: 48px 32px 40px;
  margin: 0 -32px;
  border-radius: 32px;
  overflow: visible;
}
.hero-glow {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: visible;
  z-index: 0;
}
.hero-glow-orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(100px);
  opacity: 0.35;
}
.hero-glow-orb.orb-1 {
  width: 400px;
  height: 400px;
  background: radial-gradient(circle, rgba(91, 127, 230, 0.20), transparent 70%);
  top: -120px;
  right: -80px;
}
.hero-glow-orb.orb-2 {
  width: 300px;
  height: 300px;
  background: radial-gradient(circle, rgba(76, 175, 122, 0.12), transparent 70%);
  bottom: -60px;
  left: -40px;
}
.hero-content {
  position: relative;
  z-index: 1;
  margin-bottom: 32px;
}

/* Task Cards (Interactive Productivity Objects) */
.task-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.today-card {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 22px 28px;
  border-radius: 18px;
  position: relative;
  background: rgba(255, 255, 255, 0.50);
  backdrop-filter: blur(16px) saturate(1.2);
  -webkit-backdrop-filter: blur(16px) saturate(1.2);
  box-shadow: 0 1px 3px rgba(0,0,0,0.04), 0 4px 16px rgba(0,0,0,0.03), 0 12px 40px rgba(0,0,0,0.02);
  border: 1px solid rgba(255,255,255,0.65);
  transition: transform 180ms cubic-bezier(0.25, 0.1, 0.25, 1),
              box-shadow 180ms cubic-bezier(0.25, 0.1, 0.25, 1),
              background-color 180ms cubic-bezier(0.25, 0.1, 0.25, 1),
              opacity 180ms cubic-bezier(0.25, 0.1, 0.25, 1);
  cursor: default;
}
.today-card:hover {
  background: rgba(255, 255, 255, 0.78);
  transform: translateY(-5px);
  box-shadow: 0 4px 16px rgba(0,0,0,0.06), 0 12px 40px rgba(0,0,0,0.05), 0 24px 64px rgba(91, 127, 230, 0.06);
  border-color: rgba(255,255,255,0.9);
}
.today-card:focus-within {
  outline: none;
  box-shadow: 0 0 0 3px rgba(91, 127, 230, 0.10), 0 8px 24px rgba(0,0,0,0.06);
}
.today-card.completed {
  opacity: 0.65;
  transform: scale(0.985);
  background: rgba(255, 255, 255, 0.38);
  box-shadow: 0 0.5px 2px rgba(0,0,0,0.02);
}
.today-card.completed:hover {
  opacity: 0.75;
  transform: scale(0.99);
}
.today-card.completed .today-card-title {
  text-decoration: line-through;
  color: var(--text-muted);
  opacity: 0.82;
}
.today-card.completed .today-priority-dot {
  opacity: 0.25;
}

/* Overdue compact cards in Hero */
.today-card.overdue-compact {
  padding: 14px 22px;
}
.today-card.overdue-compact .today-card-inner {
  min-height: 36px;
}
.today-card.overdue-compact .today-card-body {
  gap: 2px;
}
.today-card.overdue-compact .today-card-title {
  font-size: 15px;
  line-height: 1.35;
}
.today-card.overdue-compact .today-card-subtitle {
  display: none;
}

/* Overdue expand/collapse button */
.overdue-more-btn {
  margin: 6px 0 2px;
  padding: 6px 10px;
  border: 1px solid rgba(201, 90, 100, 0.18);
  border-radius: 8px;
  background: rgba(201, 90, 100, 0.06);
  color: var(--error);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 180ms ease;
}
.overdue-more-btn:hover {
  background: rgba(201, 90, 100, 0.10);
  border-color: rgba(201, 90, 100, 0.30);
}

/* Today / Overdue block containers */
.today-block {
  display: flex;
  flex-direction: column;
}
.overdue-block {
  display: flex;
  flex-direction: column;
  margin-bottom: 14px;
}
.today-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.overdue-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.overdue-block .subgroup-label.overdue {
  padding: 0 0 8px;
  margin: 0;
}

/* Priority Dot */
.today-priority-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  flex-shrink: 0;
  background: var(--accent);
  box-shadow: 0 0 0 4px rgba(91, 127, 230, 0.08);
  transition: opacity 0.18s;
}
.today-card.priority-high .today-priority-dot { background: var(--warning); box-shadow: 0 0 0 3px rgba(217, 144, 61, 0.08); }
.today-card.priority-medium .today-priority-dot { background: var(--accent); box-shadow: 0 0 0 3px rgba(91, 127, 230, 0.08); }
.today-card.priority-low .today-priority-dot { background: var(--text-tertiary); box-shadow: 0 0 0 3px rgba(160, 160, 176, 0.08); }

/* Card Body */
.today-card-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.today-card-title {
  font-size: 17px;
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.45;
  word-break: break-word;
  margin: 0;
  letter-spacing: -0.2px;
  transition: color 0.18s;
}
.today-card-subtitle {
  font-size: 14px;
  color: var(--text-tertiary);
  line-height: 1.5;
  margin: 0;
  font-weight: 400;
}

/* Card Actions */
.today-card-actions {
  position: absolute;
  top: 12px;
  right: 14px;
  display: flex;
  gap: 4px;
  opacity: 0.45;
  transition: opacity 0.18s;
}
.today-card:hover .today-card-actions {
  opacity: 1;
}
.today-action-btn {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--text-tertiary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.18s;
}
.today-action-btn svg {
  stroke: currentColor;
}
.today-action-btn:hover {
  background: rgba(0,0,0,0.04);
  color: var(--text-secondary);
}
.today-action-btn.delete:hover {
  background: rgba(201, 90, 100, 0.08);
  color: var(--error);
}

/* Subgroup Label */
.subgroup-label {
  font-size: 11px;
  font-weight: 700;
  color: var(--text-tertiary);
  text-transform: uppercase;
  letter-spacing: 0.9px;
  padding: 20px 16px 8px;
  margin: 0;
}
.subgroup-label.overdue {
  color: var(--error);
}

/* Today Empty */
.today-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 64px 20px;
  text-align: center;
  gap: 10px;
  color: var(--text-muted);
}
.today-empty svg {
  opacity: 0.25;
  margin-bottom: 4px;
}
.today-empty p {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-secondary);
  margin: 0;
}
.today-empty span {
  font-size: 13px;
  color: var(--text-tertiary);
}

/* ===== Quick Add ===== */
.quick-add-section {
  display: flex;
  flex-direction: column;
  gap: 0;
  background: linear-gradient(180deg, rgba(255,255,255,0.60) 0%, rgba(255,255,255,0.50) 100%);
  border: 1px solid rgba(255,255,255,0.48);
  box-shadow: 0 8px 22px rgba(15, 23, 42, 0.08);
  border-radius: 16px;
  overflow: hidden;
}
.quick-add-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  background: rgba(255, 255, 255, 0.56);
  backdrop-filter: blur(14px) saturate(1.15);
  -webkit-backdrop-filter: blur(14px) saturate(1.15);
  border-radius: 16px;
  padding: 10px 14px;
  transition: all 0.3s cubic-bezier(0.25, 0.1, 0.25, 1);
  box-shadow: var(--shadow-xs);
  border: 1px solid rgba(255,255,255,0.52);
}
.quick-add-bar:focus-within {
  background: var(--surface-3);
  box-shadow: var(--shadow-md);
  border-color: rgba(91, 127, 230, 0.15);
}
.quick-add-btn {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  border: 1px solid rgba(255,255,255,0.50);
  background: rgba(255,255,255,0.36);
  color: var(--text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.2s;
}
.quick-add-btn svg {
  stroke: currentColor;
}
.quick-add-btn:hover:not(:disabled) {
  background: var(--accent-hover);
  transform: scale(1.05);
}
.quick-add-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.quick-input {
  flex: 1;
  background: rgba(255,255,255,0.42);
  border: 1px solid rgba(17, 24, 39, 0.08);
  font-size: 15px;
  color: var(--text-primary);
  outline: none;
  min-width: 0;
  padding: 0;
}
.quick-input::placeholder {
  color: var(--text-muted);
}
.quick-input:focus {
  background: rgba(255,255,255,0.58);
  border-color: rgba(91, 127, 230, 0.32);
  box-shadow: 0 0 0 2px rgba(91, 127, 230, 0.10);
}
.quick-submit-btn {
  padding: 0 14px;
  height: 30px;
  border-radius: 9px;
  border: none;
  background: linear-gradient(135deg, #5b7fe6 0%, #4f46e5 100%);
  box-shadow: 0 4px 12px rgba(79, 70, 229, 0.22);
  color: white;
  font-size: 12px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.2s;
}
.quick-submit-btn:hover:not(:disabled) {
  box-shadow: 0 7px 16px rgba(79, 70, 229, 0.26);
  filter: brightness(1.01);
}
.quick-submit-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.quick-expand-btn {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  border: 1px solid rgba(255,255,255,0.50);
  background: rgba(255,255,255,0.36);
  color: var(--text-tertiary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.2s;
}
.quick-expand-btn:hover {
  border-color: rgba(91, 127, 230, 0.2);
  color: var(--text-secondary);
  background: var(--accent-soft);
}
.quick-expand-btn.active {
  background: var(--accent-soft);
  border-color: rgba(91, 127, 230, 0.15);
  color: var(--accent);
}
.quick-expand-btn svg {
  transition: transform 0.25s;
  stroke: currentColor;
}
.quick-expand-btn svg.rotated {
  transform: rotate(180deg);
}

/* Advanced Panel */
.advanced-panel {
  background: var(--surface-2);
  backdrop-filter: blur(16px) saturate(1.3);
  -webkit-backdrop-filter: blur(16px) saturate(1.3);
  border-radius: 0 0 16px 16px;
  padding: 16px 18px 20px;
  margin-top: -4px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  border: 1px solid rgba(255,255,255,0.5);
  border-top: none;
}
.advanced-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.advanced-label {
  font-size: 12px;
  font-weight: 550;
  color: var(--text-tertiary);
  min-width: 48px;
  flex-shrink: 0;
}
.advanced-inputs {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
}
.advanced-date,
.advanced-select {
  padding: 6px 10px;
  border: 1px solid rgba(0,0,0,0.06);
  border-radius: 8px;
  background: rgba(255,255,255,0.4);
  color: var(--text-primary);
  font-size: 13px;
  outline: none;
  transition: border-color 0.2s, box-shadow 0.2s;
}
.advanced-date:focus,
.advanced-select:focus {
  border-color: rgba(91, 127, 230, 0.25);
  box-shadow: 0 0 0 3px rgba(91, 127, 230, 0.06);
}
.advanced-date { flex: 1; }
.advanced-select { min-width: 110px; }
.advanced-sep {
  color: var(--text-muted);
  font-size: 13px;
}
.priority-pills,
.tag-pills {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.priority-pill,
.tag-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid rgba(0,0,0,0.06);
  background: rgba(255,255,255,0.35);
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}
.priority-pill:hover,
.tag-pill:hover {
  border-color: rgba(0,0,0,0.1);
  background: rgba(255,255,255,0.7);
}
.priority-pill.active,
.tag-pill.active {
  background: var(--accent-soft);
  border-color: rgba(91, 127, 230, 0.18);
  color: var(--accent);
}
.priority-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

/* ===== Edit mode ===== */
.task-edit-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding-left: 22px;
}
.task-edit-input {
  flex: 1;
  padding: 8px 12px;
  border: 1px solid rgba(0,0,0,0.08);
  border-radius: 10px;
  background: rgba(255,255,255,0.6);
  color: var(--text-primary);
  font-size: 15px;
  outline: none;
  transition: border-color 0.2s, box-shadow 0.2s;
}
.task-edit-input:focus {
  border-color: rgba(91, 127, 230, 0.25);
  box-shadow: 0 0 0 3px rgba(91, 127, 230, 0.06);
}
.task-edit-actions {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}
.edit-btn {
  padding: 7px 14px;
  border-radius: 9px;
  border: none;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}
.edit-btn.save {
  background: var(--accent);
  color: white;
}
.edit-btn.save:hover {
  background: var(--accent-hover);
}
.edit-btn.cancel {
  background: rgba(0,0,0,0.04);
  color: var(--text-secondary);
}
.edit-btn.cancel:hover {
  background: rgba(0,0,0,0.08);
}

/* ===== Time Stream ===== */
.time-stream {
  display: flex;
  flex-direction: column;
  gap: 40px;
}
.stream-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.stream-header {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 0 4px;
  margin-bottom: 4px;
}
.stream-title {
  font-size: 13px;
  font-weight: 700;
  color: rgba(55, 65, 81, 0.88);
  margin: 0;
  text-transform: uppercase;
  letter-spacing: 0.6px;
}
.stream-subtitle {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-muted);
}
.stream-tasks {
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.stream-task {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-radius: var(--radius-sm);
  background: rgba(255, 255, 255, 0.62);
  border: 1px solid rgba(17, 24, 39, 0.06);
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05);
  transition: background 180ms ease, box-shadow 180ms ease, transform 180ms ease, border-color 180ms ease;
  cursor: default;
}
.stream-task:hover {
  background: rgba(255, 255, 255, 0.86);
  transform: translateY(-2px);
  box-shadow: 0 8px 20px rgba(15, 23, 42, 0.10);
}
.stream-task.completed {
  background: rgba(248, 250, 252, 0.72);
}
.stream-task.completed .stream-task-title {
  text-decoration: line-through;
  color: var(--text-muted);
}
.stream-task-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
  background: var(--text-muted);
}
.stream-task-dot.done { background: var(--success); }
.stream-task-dot.partial { background: linear-gradient(135deg, var(--success), var(--warning)); }
.stream-task-dot.pending { background: #f59e0b; box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.18); }
.stream-task-content {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}
.stream-task-title {
  font-size: 14px;
  font-weight: 450;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.stream-task-badge {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
  background: rgba(0,0,0,0.03);
  padding: 2px 7px;
  border-radius: 999px;
  flex-shrink: 0;
}
.stream-empty {
  padding: 20px 0;
  text-align: center;
  color: var(--text-muted);
  font-size: 13px;
}

/* ===== Animations ===== */
.expand-enter-active {
  transition: all 0.3s cubic-bezier(0.25, 0.1, 0.25, 1);
  max-height: 400px;
}
.expand-enter-from,
.expand-leave-to {
  opacity: 0;
  max-height: 0;
  overflow: hidden;
}
.expand-leave-active {
  transition: all 0.2s cubic-bezier(0.4, 0, 1, 1);
  max-height: 400px;
  overflow: hidden;
}

/* ===== Responsive ===== */
@media (max-width: 640px) {
  .plan-flow-page {
    padding: 24px 16px 48px;
    gap: 28px;
  }
  .workspace-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
  }
  .section-title {
    font-size: clamp(44px, 11vw, 60px);
    letter-spacing: -1.5px;
  }
  .today-card-actions {
    opacity: 1;
  }

}
</style>