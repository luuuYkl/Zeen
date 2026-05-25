<template>
  <div class="today-quick-view">
    <div v-if="loading" class="state-empty">
      <a-spin size="small" />
      <span>加载中...</span>
    </div>
    <div v-else-if="todayTasks.length === 0" class="state-empty">
      <span class="empty-icon">📋</span>
      <p>今日暂无任务</p>
      <a-button size="mini" type="primary" @click="$emit('switch-tab', 'create')">
        添加任务
      </a-button>
    </div>
    <div v-else class="task-list">
      <div
        v-for="task in todayTasks"
        :key="task.id"
        class="task-item"
        :class="{ done: task.status === 'done' }"
      >
        <a-checkbox
          :model-value="task.status === 'done'"
          @change="toggleTask(task.id)"
        />
        <div class="task-meta">
          <span class="task-title">{{ task.title }}</span>
          <span v-if="task.start_time" class="task-time">{{ task.start_time }}</span>
        </div>
      </div>
      <div class="progress-footer">
        <div class="progress-track">
          <div class="progress-fill" :style="{ width: progressPercent + '%' }" />
        </div>
        <span class="progress-text">{{ doneCount }}/{{ todayTasks.length }} 已完成</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useTaskStore } from "@/store/tasks";
import type { Task } from "@/services/api.types";

defineEmits<{
  (e: "switch-tab", tab: string): void;
}>();

const taskStore = useTaskStore();
const loading = ref(false);

const todayStr = new Date().toISOString().slice(0, 10);

const todayTasks = computed<Task[]>(() => {
  return taskStore.tasks
    .filter((t) => t.start_date <= todayStr && t.end_date >= todayStr)
    .sort((a, b) => {
      // 先按状态排序（待办在前），再按时间排序
      if (a.status !== b.status) return a.status === "done" ? 1 : -1;
      return (a.start_time || "") > (b.start_time || "") ? 1 : -1;
    });
});

const doneCount = computed(() => todayTasks.value.filter((t) => t.status === "done").length);
const progressPercent = computed(() => {
  if (todayTasks.value.length === 0) return 0;
  return Math.round((doneCount.value / todayTasks.value.length) * 100);
});

async function toggleTask(id: number) {
  try {
    await taskStore.toggleTaskStatus(id);
    // 跨窗口同步通知：写入心跳键，首页监听到后自动刷新
    try {
      localStorage.setItem("scheduleapp_tasks_updated_at", String(Date.now()));
    } catch { /* ignore */ }
  } catch (e) {
    // 静默处理，store 中已记录错误
  }
}

onMounted(async () => {
  if (taskStore.tasks.length === 0) {
    loading.value = true;
    try {
      await taskStore.loadTasks();
    } finally {
      loading.value = false;
    }
  }
});
</script>

<style scoped>
.today-quick-view {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.state-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  color: var(--text-secondary);
  font-size: 13px;
}

.empty-icon {
  font-size: 32px;
  opacity: 0.6;
}

.task-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: var(--space-2);
}

.task-item {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-md);
  transition: background 150ms;
  cursor: pointer;
}

.task-item:hover {
  background: var(--bg-card-hover);
}

.task-item.done .task-title {
  text-decoration: line-through;
  color: var(--text-tertiary);
}

.task-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}

.task-title {
  font-size: 13px;
  color: var(--text-main);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.task-time {
  font-size: 11px;
  color: var(--text-tertiary);
}

.progress-footer {
  margin-top: auto;
  padding: var(--space-3) var(--space-2);
  border-top: 1px solid var(--border-subtle);
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.progress-track {
  flex: 1;
  height: 6px;
  background: var(--bg-card-hover);
  border-radius: var(--radius-full);
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: var(--ai-main);
  border-radius: var(--radius-full);
  transition: width 300ms ease;
}

.progress-text {
  font-size: 11px;
  color: var(--text-tertiary);
  white-space: nowrap;
}
</style>
