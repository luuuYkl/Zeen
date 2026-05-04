// src/store/streak.ts
import { defineStore } from "pinia";
import { ref } from "vue";
// 使用宽松引用以兼容不同 services/api 导出命名
import * as API from "@/services/api";
const APIAny = API as any;

export const useStreakStore = defineStore("streak", () => {
  const streak = ref<any>(null);

  /** 获取今天的日期字符串 YYYY-MM-DD */
  function getTodayStr(): string {
    return new Date().toISOString().slice(0, 10);
  }

  /** 获取昨天的日期字符串 YYYY-MM-DD */
  function getYesterdayStr(): string {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toISOString().slice(0, 10);
  }

  // 加载用户签到（容错：若后端返回错误或为空则返回默认值）
  async function loadStreak(userId: number) {
    try {
      const fn = APIAny.fetchStreak || APIAny.getStreak || APIAny.loadStreak;
      if (!fn) {
        // 无后端接口时直接返回默认
        streak.value = {
          user_id: userId,
          current_streak: 0,
          longest_streak: 0,
          last_checkin: null,
        };
        return streak.value;
      }

      const res = await fn(userId);
      // 如果后端返回 null/undefined，使用默认
      streak.value = res ?? {
        user_id: userId,
        current_streak: 0,
        longest_streak: 0,
        last_checkin: null,
      };
      return streak.value;
    } catch (err: any) {
      // 记录日志并回退到默认数据，避免抛出未捕获错误到组件
      // eslint-disable-next-line no-console
      console.warn("[streak] loadStreak error:", err?.message ?? err);
      streak.value = {
        user_id: userId,
        current_streak: 0,
        longest_streak: 0,
        last_checkin: null,
      };
      return streak.value;
    }
  }

  /** 判断今天是否已经打卡 */
  function hasCheckedInToday(): boolean {
    if (!streak.value?.last_checkin) return false;
    return streak.value.last_checkin === getTodayStr();
  }

  async function doCheckIn(userId: number) {
    // 如果今天已经打卡，直接返回当前记录，防止重复打卡
    if (hasCheckedInToday()) {
      return streak.value;
    }

    try {
      const fn = APIAny.checkIn || APIAny.postCheckIn || APIAny.doCheckIn;
      if (!fn) {
        // mock 行为：处理断签逻辑
        const today = getTodayStr();
        const yesterday = getYesterdayStr();
        const lastCheckin = streak.value?.last_checkin;

        let newStreak: number;
        if (!lastCheckin) {
          // 首次打卡
          newStreak = 1;
        } else if (lastCheckin === yesterday) {
          // 昨天打卡了，连续累加
          newStreak = (streak.value?.current_streak ?? 0) + 1;
        } else if (lastCheckin === today) {
          // 今天已打卡（前面已拦截，此处为兜底）
          newStreak = streak.value?.current_streak ?? 1;
        } else {
          // 断签了，重新从1开始
          newStreak = 1;
        }

        streak.value = {
          user_id: userId,
          current_streak: newStreak,
          longest_streak: Math.max(
            streak.value?.longest_streak ?? 0,
            newStreak,
          ),
          last_checkin: today,
        };
        return streak.value;
      }
      const res = await fn(userId);
      streak.value = res ?? streak.value;
      return streak.value;
    } catch (err: any) {
      // eslint-disable-next-line no-console
      console.warn("[streak] doCheckIn error:", err?.message ?? err);
      return streak.value;
    }
  }

  return { streak, loadStreak, doCheckIn, hasCheckedInToday };
});
