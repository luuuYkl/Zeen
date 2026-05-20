<template>
  <div class="plan-flow-page">
    <!-- 1. 极简进度条卡片 -->
    <section class="progress-strip">
      <div class="progress-strip-inner">
        <div class="progress-strip-text">
          <span class="progress-strip-label">本周完成率</span>
          <span class="progress-strip-value">{{ weeklyStats.completionRate }}%</span>
        </div>
        <div class="progress-strip-track">
          <div class="progress-strip-fill" :style="{ width: weeklyStats.completionRate + '%' }"></div>
        </div>
      </div>
    </section>

    <!-- 2. TODAY Hero -->
    <section class="today-hero">
      <div class="today-hero-header">
        <h1 class="today-hero-title">Today</h1>
        <span v-if="(todayGroup?.tasks.length || 0) + (overdueGroup?.tasks.length || 0) > 0" class="today-hero-count">
          {{ (todayGroup?.tasks.length || 0) + (overdueGroup?.tasks.length || 0) }}
        </span>
      </div>

      <div class="today-cards">
        <!-- Overdue -->
        <template v-if="overdueGroup && overdueGroup.tasks.length > 0">
          <div class="subgroup-label overdue">逾期</div>
          <div v-for="task in overdueGroup.tasks" :key="task.isMerged ? 'm-'+task.repeat_group_id : task.id"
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
                <button class="today-check-btn" :class="{ checked: isTaskDone(task) }" @click="toggleTask(task)">
                  <svg v-if="isTaskDone(task)" width="12" height="12" viewBox="0 0 14 14" fill="none">
                    <path d="M3 7l3 3 5-5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                </button>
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
        </template>

        <!-- Today subgroup label -->
        <div class="subgroup-label" v-if="overdueGroup && overdueGroup.tasks.length > 0 && todayGroup && todayGroup.tasks.length > 0">今天</div>

        <!-- Today tasks -->
        <template v-if="todayGroup && todayGroup.tasks.length > 0">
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
                <button class="today-check-btn" :class="{ checked: isTaskDone(task) }" @click="toggleTask(task)">
                  <svg v-if="isTaskDone(task)" width="12" height="12" viewBox="0 0 14 14" fill="none">
                    <path d="M3 7l3 3 5-5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                </button>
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
        </template>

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
              <button class="stream-check" :class="{ checked: isTaskDone(task) }" @click="toggleTask(task)" title="标记完成">
                <svg v-if="isTaskDone(task)" width="10" height="10" viewBox="0 0 12 12" fill="none">
                  <path d="M2 6l3 3 5-5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </button>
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
import { useRoute } from "vue-router";
import { useTaskStore } from "@/store/tasks";
import { usePlanStore } from "@/store/plans";
import { useUserStore } from "@/store/user";
import { generateRepeatTaskPayloads } from "@/services/repeat-task";

const route = useRoute();
const taskStore = useTaskStore();
const planStore = usePlanStore();
const userStore = useUserStore();
const planId = Number(route.params.id);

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

const taskStats = computed(() => {
  const tasks = taskStore.tasks.filter(t => t.plan_id === planId);
  return { total: tasks.length, completed: tasks.filter(t => t.status === "done").length };
});

const completionRate = computed(() => {
  const { total, completed } = taskStats.value;
  return total > 0 ? Math.round((completed / total) * 100) : 0;
});

const R = 52;
const circumference = 2 * Math.PI * R;
const progressOffset = computed(() => circumference - (completionRate.value / 100) * circumference);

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
/* ===== Root Layout ===== */
.plan-flow-page {
  max-width: 720px;
  margin: 0 auto;
  padding: 48px 24px 80px;
  display: flex;
  flex-direction: column;
  gap: 40px;
  min-height: 100vh;
}

/* ===== Progress Strip ===== */
.progress-strip {
  background: rgba(255,255,255,0.5);
  backdrop-filter: blur(20px) saturate(1.4);
  -webkit-backdrop-filter: blur(20px) saturate(1.4);
  border-radius: 16px;
  padding: 20px 24px;
  box-shadow: 0 2px 16px -4px rgba(0,0,0,0.04), 0 1px 4px -1px rgba(0,0,0,0.02);
}
.progress-strip-inner {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.progress-strip-text {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
.progress-strip-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--color-text-secondary);
}
.progress-strip-value {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text-primary);
}
.progress-strip-track {
  height: 3px;
  background: rgba(0,0,0,0.04);
  border-radius: 999px;
  overflow: hidden;
}
.progress-strip-fill {
  height: 100%;
  background: linear-gradient(90deg, #8FB8FF, #5DBB8A);
  border-radius: 999px;
  transition: width 0.8s cubic-bezier(0.25, 0.1, 0.25, 1);
}

/* ===== TODAY Hero ===== */
.today-hero {
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.today-hero-header {
  display: flex;
  align-items: baseline;
  gap: 12px;
  padding: 0 4px;
}
.today-hero-title {
  font-size: 48px;
  font-weight: 800;
  color: var(--color-text-primary);
  margin: 0;
  letter-spacing: -1.5px;
  line-height: 1;
}
.today-hero-count {
  font-size: 20px;
  font-weight: 600;
  color: var(--color-text-muted);
  background: rgba(0,0,0,0.04);
  padding: 4px 12px;
  border-radius: 999px;
}

/* Today Cards */
.today-cards {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.today-card {
  background: #ffffff;
  border-radius: 14px;
  padding: 16px 18px;
  position: relative;
  transition: all 0.5s cubic-bezier(0.25, 0.1, 0.25, 1);
  box-shadow: 0 0.5px 2px rgba(0,0,0,0.02), 0 2px 8px -2px rgba(0,0,0,0.04);
  cursor: default;
}
.today-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px -6px rgba(0,0,0,0.08), 0 2px 6px -2px rgba(0,0,0,0.03);
}
.today-card.completed {
  opacity: 0.3;
  transform: scale(0.97);
  pointer-events: none;
}
.today-card.completed .today-card-title {
  text-decoration: line-through;
  color: var(--color-text-muted);
}
.today-card-inner {
  display: flex;
  align-items: center;
  gap: 14px;
}

/* Priority dot */
.today-priority-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
  background: var(--color-brand-500);
}
.today-card.priority-high .today-priority-dot {
  background: var(--color-warning);
}
.today-card.priority-medium .today-priority-dot {
  background: var(--color-brand-500);
}
.today-card.priority-low .today-priority-dot {
  background: var(--color-text-muted);
}

/* Card body */
.today-card-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.today-card-title {
  font-size: 15px;
  font-weight: 500;
  color: var(--color-text-primary);
  line-height: 1.4;
  word-break: break-word;
  margin: 0;
  letter-spacing: -0.2px;
}
.today-card-subtitle {
  font-size: 12px;
  color: var(--color-text-muted);
  line-height: 1.4;
  margin: 0;
}

/* Circle check — right side, hidden by default */
.today-check-btn {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 1.5px solid rgba(0,0,0,0.1);
  background: transparent;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  opacity: 0;
  transform: scale(0.8);
  transition: all 0.25s cubic-bezier(0.25, 0.1, 0.25, 1);
}
.today-card:hover .today-check-btn {
  opacity: 1;
  transform: scale(1);
}
.today-check-btn:hover {
  border-color: var(--color-success);
  background: rgba(93,187,138,0.06);
}
.today-check-btn.checked {
  opacity: 1;
  transform: scale(1);
  background: var(--color-success);
  border-color: var(--color-success);
  box-shadow: 0 2px 6px rgba(93,187,138,0.2);
}
.today-check-btn svg {
  transform: scale(0);
  transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.today-check-btn.checked svg {
  transform: scale(1);
}

/* Card actions — top-right, hidden by default */
.today-card-actions {
  position: absolute;
  top: 10px;
  right: 10px;
  display: flex;
  gap: 2px;
  opacity: 0;
  transition: opacity 0.2s;
}
.today-card:hover .today-card-actions {
  opacity: 1;
}
.today-action-btn {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  border: none;
  background: transparent;
  color: var(--color-text-muted);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s;
}
.today-action-btn:hover {
  background: rgba(0,0,0,0.04);
  color: var(--color-text-secondary);
}
.today-action-btn.delete:hover {
  background: rgba(201,90,100,0.08);
  color: var(--color-error);
}

/* Subgroup label */
.subgroup-label {
  font-size: 12px;
  font-weight: 700;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.8px;
  padding: 8px 4px 4px;
}
.subgroup-label.overdue {
  color: var(--color-error);
}

/* Today empty */
.today-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 56px 20px;
  text-align: center;
  gap: 8px;
  color: var(--color-text-muted);
}
.today-empty svg {
  opacity: 0.3;
  margin-bottom: 4px;
}
.today-empty p {
  font-size: 16px;
  font-weight: 600;
  color: var(--color-text-secondary);
  margin: 0;
}
.today-empty span {
  font-size: 13px;
  color: var(--color-text-muted);
}

/* ===== Quick Add ===== */
.quick-add-section {
  display: flex;
  flex-direction: column;
  gap: 0;
}
.quick-add-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  background: rgba(255,255,255,0.6);
  backdrop-filter: blur(12px);
  border-radius: 16px;
  padding: 12px 16px;
  transition: all 0.3s cubic-bezier(0.25, 0.1, 0.25, 1);
  box-shadow: 0 1px 4px -1px rgba(0,0,0,0.03);
}
.quick-add-bar:focus-within {
  background: rgba(255,255,255,0.85);
  box-shadow: 0 0 0 4px rgba(91,139,239,0.06), 0 4px 12px -2px rgba(91,139,239,0.08);
}
.quick-add-btn {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  border: none;
  background: var(--color-brand-500);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.2s;
}
.quick-add-btn:hover:not(:disabled) {
  background: var(--color-brand-600);
  transform: scale(1.05);
}
.quick-add-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.quick-input {
  flex: 1;
  border: none;
  background: transparent;
  font-size: 15px;
  color: var(--color-text-primary);
  outline: none;
  min-width: 0;
  padding: 0;
}
.quick-input::placeholder {
  color: var(--color-text-muted);
}
.quick-expand-btn {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  border: 1px solid rgba(0,0,0,0.06);
  background: transparent;
  color: var(--color-text-muted);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.2s;
}
.quick-expand-btn:hover {
  border-color: rgba(91,139,239,0.2);
  color: var(--color-text-secondary);
  background: rgba(91,139,239,0.04);
}
.quick-expand-btn.active {
  background: rgba(91,139,239,0.08);
  border-color: rgba(91,139,239,0.15);
  color: var(--color-brand-500);
}
.quick-expand-btn svg {
  transition: transform 0.25s;
}
.quick-expand-btn svg.rotated {
  transform: rotate(180deg);
}

/* Advanced Panel */
.advanced-panel {
  background: rgba(255,255,255,0.6);
  backdrop-filter: blur(12px);
  border-radius: 0 0 16px 16px;
  padding: 18px 20px 22px;
  margin-top: -6px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.advanced-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.advanced-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--color-text-muted);
  min-width: 52px;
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
  padding: 7px 10px;
  border: 1px solid rgba(0,0,0,0.06);
  border-radius: 10px;
  background: rgba(255,255,255,0.5);
  color: var(--color-text-primary);
  font-size: 13px;
  outline: none;
  transition: border-color 0.2s;
}
.advanced-date:focus,
.advanced-select:focus {
  border-color: rgba(91,139,239,0.25);
}
.advanced-date { flex: 1; }
.advanced-select { min-width: 120px; }
.advanced-sep {
  color: var(--color-text-muted);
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
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid rgba(0,0,0,0.06);
  background: rgba(255,255,255,0.4);
  color: var(--color-text-secondary);
  font-size: 13px;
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
  background: rgba(91,139,239,0.08);
  border-color: rgba(91,139,239,0.2);
  color: var(--color-brand-500);
}
.priority-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

/* ===== Edit mode ===== */
.task-edit-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding-left: 22px;
}
.task-edit-input {
  flex: 1;
  padding: 10px 14px;
  border: 1px solid rgba(0,0,0,0.08);
  border-radius: 12px;
  background: rgba(255,255,255,0.7);
  color: var(--color-text-primary);
  font-size: 16px;
  outline: none;
  transition: border-color 0.2s, box-shadow 0.2s;
}
.task-edit-input:focus {
  border-color: rgba(91,139,239,0.25);
  box-shadow: 0 0 0 4px rgba(91,139,239,0.06);
}
.task-edit-actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}
.edit-btn {
  padding: 8px 16px;
  border-radius: 10px;
  border: none;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}
.edit-btn.save {
  background: var(--color-brand-500);
  color: white;
}
.edit-btn.save:hover {
  background: var(--color-brand-600);
}
.edit-btn.cancel {
  background: rgba(0,0,0,0.04);
  color: var(--color-text-secondary);
}
.edit-btn.cancel:hover {
  background: rgba(0,0,0,0.08);
}

/* ===== Time Stream ===== */
.time-stream {
  display: flex;
  flex-direction: column;
  gap: 36px;
}
.stream-group {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.stream-header {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 0 4px;
}
.stream-title {
  font-size: 20px;
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0;
  letter-spacing: -0.3px;
}
.stream-subtitle {
  font-size: 13px;
  font-weight: 500;
  color: var(--color-text-muted);
}
.stream-tasks {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.stream-task {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 12px;
  transition: all 0.25s;
  cursor: default;
}
.stream-task:hover {
  background: rgba(0,0,0,0.02);
}
.stream-task.completed .stream-task-title {
  text-decoration: line-through;
  color: var(--color-text-muted);
}
.stream-task-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
  background: rgba(0,0,0,0.06);
}
.stream-task-dot.done { background: var(--color-success); }
.stream-task-dot.partial { background: linear-gradient(135deg, var(--color-success), var(--color-warning)); }
.stream-task-dot.pending { background: var(--color-warning); }
.stream-task-content {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}
.stream-task-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--color-text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.stream-task-badge {
  font-size: 11px;
  font-weight: 600;
  color: var(--color-text-muted);
  background: rgba(0,0,0,0.04);
  padding: 2px 8px;
  border-radius: 999px;
  flex-shrink: 0;
}
.stream-check {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 1.5px solid rgba(0,0,0,0.08);
  background: transparent;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  opacity: 0;
  transition: all 0.2s;
}
.stream-task:hover .stream-check {
  opacity: 1;
}
.stream-check:hover {
  border-color: var(--color-success);
  background: rgba(93,187,138,0.06);
}
.stream-check.checked {
  opacity: 1;
  background: var(--color-success);
  border-color: var(--color-success);
}
.stream-empty {
  padding: 20px 0;
  text-align: center;
  color: var(--color-text-muted);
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
  .today-hero-title {
    font-size: 36px;
  }
  .today-card {
    padding: 16px 18px;
  }
  .today-card-actions {
    opacity: 1;
  }
  .stream-check {
    opacity: 1;
  }
}
</style>
