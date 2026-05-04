import { defineStore } from "pinia";
import { ref } from "vue";
import { scheduleAPI } from "@/services/data-layer";
import { getUserId } from "@/composables/useUserId";
import type {
  ScheduleItem,
  CreateSchedulePayload,
  UpdateSchedulePayload,
} from "@/services/api.types";

export const useScheduleStore = defineStore("schedules", () => {
  const schedules = ref<ScheduleItem[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);

  async function load(date?: string) {
    loading.value = true;
    error.value = null;
    try {
      const userId = await getUserId();
      if (userId) {
        if (date) {
          schedules.value = await scheduleAPI.getByDate(userId, date) as any;
        } else {
          schedules.value = await scheduleAPI.list(userId) as any;
        }
      } else {
        schedules.value = [];
      }
    } catch (e: any) {
      error.value = e.message || "加载失败";
    } finally {
      loading.value = false;
    }
  }

  async function create(payload: CreateSchedulePayload) {
    const item = await scheduleAPI.create(payload as any) as any;
    schedules.value.push(item);
    return item;
  }

  async function update(id: number, payload: UpdateSchedulePayload) {
    const updated = await scheduleAPI.update(id, payload as any) as any;
    const idx = schedules.value.findIndex((s) => s.id === id);
    if (idx !== -1) schedules.value[idx] = updated;
    return updated;
  }

  async function remove(id: number) {
    await scheduleAPI.delete(id);
    const idx = schedules.value.findIndex((s) => s.id === id);
    if (idx !== -1) schedules.value.splice(idx, 1);
  }

  async function toggleComplete(id: number) {
    const item = schedules.value.find((s) => s.id === id);
    if (!item) return;
    const newCompleted = !item.completed;
    await update(id, { completed: newCompleted });
  }

  return {
    schedules,
    loading,
    error,
    load,
    create,
    update,
    remove,
    toggleComplete,
  };
});
