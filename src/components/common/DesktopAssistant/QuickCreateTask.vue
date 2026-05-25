<template>
  <div class="quick-create-task">
    <a-form :model="form" layout="vertical" size="small">
      <a-form-item label="任务标题" hide-label>
        <a-input
          v-model="form.title"
          placeholder="输入任务名称..."
          allow-clear
          size="small"
        />
      </a-form-item>

      <a-form-item label="所属计划" hide-label>
        <a-select
          v-model="form.planId"
          placeholder="选择计划（可选）"
          allow-clear
          size="small"
        >
          <a-option
            v-for="plan in planStore.plans"
            :key="plan.id"
            :value="plan.id"
          >
            {{ plan.title }}
          </a-option>
        </a-select>
      </a-form-item>

      <a-form-item label="日期" hide-label>
        <a-date-picker
          v-model="form.date"
          style="width: 100%"
          size="small"
        />
      </a-form-item>

      <a-button
        type="primary"
        size="small"
        long
        :disabled="!form.title.trim() || submitting"
        :loading="submitting"
        @click="submit"
      >
        添加任务
      </a-button>
    </a-form>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, onMounted } from "vue";
import { useTaskStore } from "@/store/tasks";
import { usePlanStore } from "@/store/plans";
import { useUserStore } from "@/store/user";
import type { CreateTaskPayload } from "@/services/api.types";

const emit = defineEmits<{
  (e: "created"): void;
}>();

const taskStore = useTaskStore();
const planStore = usePlanStore();
const userStore = useUserStore();

const submitting = ref(false);

const form = reactive({
  title: "",
  planId: undefined as number | undefined,
  date: new Date().toISOString().slice(0, 10),
});

async function submit() {
  if (!form.title.trim()) return;

  submitting.value = true;
  try {
    const payload: CreateTaskPayload = {
      plan_id: form.planId ?? 0,
      user_id: userStore.user?.id ?? 0,
      title: form.title.trim(),
      start_date: form.date,
      end_date: form.date,
      status: "pending",
      note: null,
      repeat_type: "none",
      repeat_end_date: null,
      repeat_group_id: null,
    };

    await taskStore.createTask(payload);

    // 跨窗口同步通知：写入心跳键，首页监听到后自动刷新
    try {
      localStorage.setItem("scheduleapp_tasks_updated_at", String(Date.now()));
    } catch { /* ignore */ }

    // 重置表单
    form.title = "";
    form.planId = undefined;
    form.date = new Date().toISOString().slice(0, 10);

    emit("created");
  } catch (e) {
    // store 中已记录错误
  } finally {
    submitting.value = false;
  }
}

onMounted(async () => {
  if (planStore.plans.length === 0) {
    await planStore.loadPlans();
  }
});
</script>

<style scoped>
.quick-create-task {
  padding: var(--space-3);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

:deep(.arco-form-item) {
  margin-bottom: var(--space-2);
}

:deep(.arco-form-item-label) {
  font-size: 12px;
  color: var(--text-secondary);
}
</style>
