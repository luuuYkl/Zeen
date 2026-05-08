// src/store/user.ts
// 用户状态管理 - 处理用户认证、登录、注册和会话恢复

import { defineStore } from "pinia";
import { ref } from "vue";
import { authAPI } from "@/services/data-layer";
import {
  getSecureAuthJson,
  getSecureAuthValue,
  migrateLegacyAuthStorageIfNeeded,
  removeSecureAuthValue,
  setSecureAuthJson,
  setSecureAuthValue,
} from "@/services/secure-storage";
import { markFirstLogin } from "@/composables/useOnboarding";
import { APP_CONFIG } from "@/config";

/**
 * 用户 Store
 * 管理用户登录状态、token 和用户信息
 */
export const useUserStore = defineStore("user", () => {
  // ========== 状态 ==========

  /** 当前登录用户信息 */
  const user = ref<any>(null);

  /** 认证令牌 */
  const token = ref<string | null>(null);

  /** 主题模式：dark 或 light */
  const theme = ref<"dark" | "light">(
    (localStorage.getItem("theme") as "dark" | "light") || "light",
  );

  async function hydrateAuthFromStorage() {
    await migrateLegacyAuthStorageIfNeeded();

    if (!token.value) {
      const tokenResult = await getSecureAuthValue("token");
      if (tokenResult.ok) token.value = tokenResult.data.value;
    }

    if (!user.value) {
      user.value = await getSecureAuthJson("user");
    }
  }

  async function persistAuth() {
    if (token.value) {
      await setSecureAuthValue("token", token.value);
    } else {
      await removeSecureAuthValue("token");
    }

    if (user.value) {
      await setSecureAuthJson("user", user.value);
    } else {
      await removeSecureAuthValue("user");
    }
  }

  // ========== 方法 ==========

  /**
   * 同步登录状态到 Electron 主进程
   */
  function syncLoginStateToMain() {
    if (typeof window !== "undefined" && (window as any).electronAPI?.user?.setLoginState) {
      (window as any).electronAPI.user.setLoginState(!!token.value);
    }
  }

  /**
   * 恢复用户会话
   * 优先从内存读取，其次从 Bridge 安全存储回填
   * @returns 用户信息或 null
   */
  async function restore() {
    try {
      // 已有用户和 token，直接返回（避免重复请求）
      if (user.value && token.value) return user.value;

      await hydrateAuthFromStorage();
      const tk = token.value;
      if (!tk) {
        syncLoginStateToMain();
        return null;
      }

      if (user.value) {
        syncLoginStateToMain();
        return user.value;
      }

      // 无可用的用户信息，返回 null
      syncLoginStateToMain();
      return null;
    } catch (e) {
      // 发生错误时清理所有数据
      token.value = null;
      user.value = null;
      await persistAuth();
      syncLoginStateToMain();
      // eslint-disable-next-line no-console
      console.error("[user.store] restore error:", e);
      return null;
    }
  }

  /**
   * 用户登录
   * @param username 用户名
   * @param password 密码
   * @returns 用户信息
   */
  async function login(username: string, password: string) {
    try {
      const result: any = await authAPI.login(username, password);
      // 兼容两种返回格式：{ success, user } 或直接 User 对象
      if (result && result.success !== undefined) {
        if (result.success && result.user) {
          token.value = `local-token-${result.user.id}-${Date.now()}`;
          user.value = result.user;
        } else {
          throw new Error(result.error || '登录失败');
        }
      } else if (result && result.id) {
        // 直接返回 User 对象（Mock 模式）
        token.value = `local-token-${result.id}-${Date.now()}`;
        user.value = result;
      } else {
        throw new Error('登录失败');
      }
    } catch (e: any) {
      // eslint-disable-next-line no-console
      console.error("[user.store] login error:", e);
      throw e;
    }
    await persistAuth();
    syncLoginStateToMain();
    return user.value;
  }

  /**
   * 用户注册
   * @param payload 注册信息（用户名、邮箱、密码）
   * @returns 用户信息
   */
  async function register(payload: any) {
    try {
      const result: any = await authAPI.register(payload.username, payload.password, payload.email);
      // 兼容两种返回格式：{ success, user } 或直接 User 对象
      if (result && result.success !== undefined) {
        if (result.success && result.user) {
          token.value = `local-token-${result.user.id}-${Date.now()}`;
          user.value = result.user;
        } else {
          throw new Error(result.error || '注册失败');
        }
      } else if (result && result.id) {
        // 直接返回 User 对象（Mock 模式）
        token.value = `local-token-${result.id}-${Date.now()}`;
        user.value = result;
      } else {
        throw new Error('注册失败');
      }
    } catch (e: any) {
      // eslint-disable-next-line no-console
      console.error("[user.store] register error:", e);
      throw e;
    }
    await persistAuth();
    syncLoginStateToMain();
    markFirstLogin(); // 标记首次登录，触发新手引导
    return user.value;
  }

  /**
   * 用户登出
   * 清除内存和本地存储的所有用户数据
   */
  async function logout() {
    token.value = null;
    user.value = null;
    await persistAuth();
    syncLoginStateToMain();
  }

  /**
   * 切换主题模式
   * @param newTheme 新的主题模式（可选，不指定则切换）
   */
  function toggleTheme(newTheme?: "dark" | "light") {
    if (newTheme) {
      theme.value = newTheme;
    } else {
      theme.value = theme.value === "dark" ? "light" : "dark";
    }
    // 持久化到 localStorage
    localStorage.setItem("theme", theme.value);
    if (APP_CONFIG.DEBUG_MODE) {
      // eslint-disable-next-line no-console
      console.log("[Theme] 切换到:", theme.value);
    }
  }

  /**
   * 初始化主题
   * 在应用启动时调用，应用保存的主题设置
   */
  function initTheme() {
    const savedTheme =
      (localStorage.getItem("theme") as "dark" | "light") || "light";
    theme.value = savedTheme;
    if (APP_CONFIG.DEBUG_MODE) {
      // eslint-disable-next-line no-console
      console.log("[Theme] 初始化主题:", savedTheme);
    }
  }

  // ========== 导出 ==========

  return {
    user,
    token,
    theme,
    restore,
    login,
    register,
    logout,
    toggleTheme,
    initTheme,
  };
});
