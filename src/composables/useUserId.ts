/**
 * useUserId - 获取当前用户 ID 的组合式函数
 *
 * 解决 Store 间循环依赖问题：
 * 多个 Store（tasks, plans, schedules, log）需要获取当前用户 ID，
 * 但直接 import useUserStore 会导致循环依赖。
 *
 * 此函数通过延迟加载（lazy import）方式获取 userId，
 * 避免在模块初始化时产生循环引用。
 */

import { ref, type Ref } from 'vue';

/** 缓存的用户 ID */
let cachedUserId: number | null = null;

/**
 * 获取当前用户 ID
 * 使用动态 import 避免循环依赖
 */
export async function getUserId(): Promise<number | null> {
  if (cachedUserId !== null) return cachedUserId;

  try {
    const { useUserStore } = await import('@/store/user');
    const userStore = useUserStore();
    const id = userStore.user?.id ?? null;
    cachedUserId = id;
    return id;
  } catch {
    return null;
  }
}

/**
 * 清除缓存的用户 ID
 * 在用户登出时调用
 */
export function clearUserIdCache(): void {
  cachedUserId = null;
}

/**
 * 响应式获取用户 ID
 * 返回一个 ref，在组件/Store 初始化时异步获取
 */
export function useUserId(): { userId: Ref<number | null>; loading: Ref<boolean> } {
  const userId = ref<number | null>(null);
  const loading = ref(true);

  getUserId().then((id) => {
    userId.value = id;
    loading.value = false;
  });

  return { userId, loading };
}
