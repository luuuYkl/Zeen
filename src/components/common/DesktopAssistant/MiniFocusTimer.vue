<template>
  <div class="mini-focus-timer">
    <!-- 未专注状态 -->
    <div v-if="!isFocusing" class="focus-idle">
      <div class="idle-icon">🎯</div>
      <p class="idle-hint">选择任务，开始专注</p>
      <a-select
        v-model="selectedTaskId"
        placeholder="选择要专注的任务"
        size="small"
        allow-clear
        style="width: 100%"
      >
        <a-option
          v-for="task in pendingTasks"
          :key="task.id"
          :value="task.id"
        >
          {{ task.title }}
        </a-option>
      </a-select>
      <a-button
        type="primary"
        size="small"
        long
        :disabled="!selectedTaskId"
        @click="startFocus"
      >
        开始专注
      </a-button>
    </div>

    <!-- 专注中状态 -->
    <div v-else class="focus-active">
      <div class="timer-circle">
        <span class="timer-display">{{ formattedTime }}</span>
      </div>
      <p class="focus-task-name">{{ currentTaskTitle }}</p>
      <div class="focus-actions">
        <a-button size="small" @click="togglePause">
          {{ isPaused ? "继续" : "暂停" }}
        </a-button>
        <a-button size="small" status="danger" @click="stopFocus">
          停止
        </a-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onUnmounted } from "vue";
import { useTaskStore } from "@/store/tasks";

const taskStore = useTaskStore();

const todayStr = new Date().toISOString().slice(0, 10);

const pendingTasks = computed(() =>
  taskStore.tasks.filter(
    (t) => t.start_date <= todayStr && t.end_date >= todayStr && t.status === "pending"
  )
);

const selectedTaskId = ref<number | undefined>(undefined);
const isFocusing = ref(false);
const isPaused = ref(false);
const elapsedSeconds = ref(0);
let timerInterval: ReturnType<typeof setInterval> | null = null;

const currentTaskTitle = computed(() => {
  if (!selectedTaskId.value) return "";
  const task = taskStore.tasks.find((t) => t.id === selectedTaskId.value);
  return task?.title ?? "";
});

const formattedTime = computed(() => {
  const h = Math.floor(elapsedSeconds.value / 3600);
  const m = Math.floor((elapsedSeconds.value % 3600) / 60);
  const s = elapsedSeconds.value % 60;
  if (h > 0) {
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
});

function startFocus() {
  if (!selectedTaskId.value) return;
  isFocusing.value = true;
  isPaused.value = false;
  elapsedSeconds.value = 0;
  timerInterval = setInterval(() => {
    if (!isPaused.value) {
      elapsedSeconds.value++;
    }
  }, 1000);
}

function togglePause() {
  isPaused.value = !isPaused.value;
}

function stopFocus() {
  isFocusing.value = false;
  isPaused.value = false;
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  selectedTaskId.value = undefined;
}

onUnmounted(() => {
  if (timerInterval) {
    clearInterval(timerInterval);
  }
});
</script>

<style scoped>
.mini-focus-timer {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.focus-idle {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-3);
  padding: var(--space-4);
}

.idle-icon {
  font-size: 40px;
  opacity: 0.7;
}

.idle-hint {
  font-size: 13px;
  color: var(--text-secondary);
  margin: 0;
}

.focus-active {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-3);
  padding: var(--space-4);
}

.timer-circle {
  width: 120px;
  height: 120px;
  border-radius: 50%;
  border: 3px solid var(--ai-main);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 0 20px rgba(37, 99, 235, 0.15);
}

.timer-display {
  font-size: 28px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--ai-main);
  letter-spacing: 1px;
}

.focus-task-name {
  font-size: 13px;
  color: var(--text-secondary);
  margin: 0;
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  padding: 0 var(--space-4);
}

.focus-actions {
  display: flex;
  gap: var(--space-2);
}
</style>
