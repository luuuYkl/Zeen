/**
 * 统一数据层入口
 * 根据运行环境自动选择数据源：
 * - Electron 环境 → 通过 IPC 调用 SQLite（src/services/database.ts）
 * - Web 环境 → 使用旧 API 层（src/services/api.ts，Mock 或真实后端）
 *
 * 各 Store 应从此文件导入 API，而非直接导入 api.ts
 */

import { APP_CONFIG } from '@/config';

// 判断是否在 Electron 环境中
function isElectron(): boolean {
  return typeof window !== 'undefined' && !!(window as any).electronAPI?.db;
}

// ========================================
// 统一导出接口
// 保持与 api.ts 和 database.ts 兼容的签名
// 注意：不使用 require()，改用动态 import() 以兼容 Vite 浏览器环境
// ========================================

// 用户认证
export const authAPI = {
  async register(username: string, password: string, email?: string) {
    if (isElectron()) {
      const { authAPI } = await import('./database');
      return authAPI.register(username, password, email);
    }
    const { register } = await import('./api');
    return register({ username, email, password });
  },

  async login(username: string, password: string) {
    if (isElectron()) {
      const { authAPI } = await import('./database');
      return authAPI.login(username, password);
    }
    const { login } = await import('./api');
    return login(username, password);
  },

  async getUser(userId: number) {
    if (isElectron()) {
      const { authAPI } = await import('./database');
      return authAPI.getUser(userId);
    }
    return null;
  },

  async listUsers() {
    if (isElectron()) {
      const { authAPI } = await import('./database');
      return authAPI.listUsers();
    }
    return [];
  },

  async changePassword(userId: number, newPassword: string) {
    if (isElectron()) {
      const { authAPI } = await import('./database');
      return authAPI.changePassword(userId, newPassword);
    }
    return true;
  },
};

// 计划
export const planAPI = {
  async create(data: any) {
    if (isElectron()) {
      const { planAPI } = await import('./database');
      return planAPI.create(data);
    }
    const { API } = await import('./api');
    return API.addPlan(data);
  },

  async list(userId: number) {
    if (isElectron()) {
      const { planAPI } = await import('./database');
      return planAPI.list(userId);
    }
    const { API } = await import('./api');
    return API.fetchPlans();
  },

  async get(id: number) {
    if (isElectron()) {
      const { planAPI } = await import('./database');
      return planAPI.get(id);
    }
    return null;
  },

  async update(id: number, data: any) {
    if (isElectron()) {
      const { planAPI } = await import('./database');
      return planAPI.update(id, data);
    }
    const { API } = await import('./api');
    return API.updatePlan(id, data);
  },

  async delete(id: number) {
    if (isElectron()) {
      const { planAPI } = await import('./database');
      return planAPI.delete(id);
    }
    const { API } = await import('./api');
    await API.deletePlan(id);
    return true;
  },
};

// 任务
export const taskAPI = {
  async create(data: any) {
    if (isElectron()) {
      const { taskAPI } = await import('./database');
      return taskAPI.create(data);
    }
    const { API } = await import('./api');
    return API.createTask(data);
  },

  async list(userId: number) {
    if (isElectron()) {
      const { taskAPI } = await import('./database');
      return taskAPI.list(userId);
    }
    const { API } = await import('./api');
    return API.fetchTasks();
  },

  async get(id: number) {
    if (isElectron()) {
      const { taskAPI } = await import('./database');
      return taskAPI.get(id);
    }
    return null;
  },

  async update(id: number, data: any) {
    if (isElectron()) {
      const { taskAPI } = await import('./database');
      return taskAPI.update(id, data);
    }
    const { API } = await import('./api');
    return API.updateTask(id, data);
  },

  async delete(id: number) {
    if (isElectron()) {
      const { taskAPI } = await import('./database');
      return taskAPI.delete(id);
    }
    const { API } = await import('./api');
    await API.deleteTask(id);
    return true;
  },

  async updateStatus(id: number, status: string) {
    if (isElectron()) {
      const { taskAPI } = await import('./database');
      return taskAPI.updateStatus(id, status);
    }
    const { API } = await import('./api');
    return API.updateTaskStatus(id, status as any);
  },

  async getByDate(userId: number, date: string) {
    if (isElectron()) {
      const { taskAPI } = await import('./database');
      return taskAPI.getByDate(userId, date);
    }
    return [];
  },

  async getByDateRange(userId: number, startDate: string, endDate: string) {
    if (isElectron()) {
      const { taskAPI } = await import('./database');
      return taskAPI.getByDateRange(userId, startDate, endDate);
    }
    return [];
  },

  async getStats(userId: number) {
    if (isElectron()) {
      const { taskAPI } = await import('./database');
      return taskAPI.getStats(userId);
    }
    return { total: 0, done: 0, pending: 0, missed: 0 };
  },
};

// 日程
export const scheduleAPI = {
  async create(data: any) {
    if (isElectron()) {
      const { scheduleAPI } = await import('./database');
      return scheduleAPI.create(data);
    }
    const { API } = await import('./api');
    return API.createSchedule(data);
  },

  async list(userId: number) {
    if (isElectron()) {
      const { scheduleAPI } = await import('./database');
      return scheduleAPI.list(userId);
    }
    const { API } = await import('./api');
    return API.fetchSchedules();
  },

  async get(id: number) {
    if (isElectron()) {
      const { scheduleAPI } = await import('./database');
      return scheduleAPI.get(id);
    }
    return null;
  },

  async update(id: number, data: any) {
    if (isElectron()) {
      const { scheduleAPI } = await import('./database');
      return scheduleAPI.update(id, data);
    }
    const { API } = await import('./api');
    return API.updateSchedule(id, data);
  },

  async delete(id: number) {
    if (isElectron()) {
      const { scheduleAPI } = await import('./database');
      return scheduleAPI.delete(id);
    }
    const { API } = await import('./api');
    await API.deleteSchedule(id);
    return true;
  },

  async getByDate(userId: number, date: string) {
    if (isElectron()) {
      const { scheduleAPI } = await import('./database');
      return scheduleAPI.getByDate(userId, date);
    }
    const { API } = await import('./api');
    return API.fetchSchedules(date);
  },

  async getByDateRange(userId: number, startDate: string, endDate: string) {
    if (isElectron()) {
      const { scheduleAPI } = await import('./database');
      return scheduleAPI.getByDateRange(userId, startDate, endDate);
    }
    return [];
  },
};

// 签到
export const streakAPI = {
  async get(userId: number) {
    if (isElectron()) {
      const { streakAPI } = await import('./database');
      return streakAPI.get(userId);
    }
    return null;
  },

  async checkIn(userId: number) {
    if (isElectron()) {
      const { streakAPI } = await import('./database');
      return streakAPI.checkIn(userId);
    }
    return null;
  },
};

// 日志
export const logAPI = {
  async upsert(data: any) {
    if (isElectron()) {
      const { logAPI } = await import('./database');
      return logAPI.upsert(data);
    }
    return null;
  },

  async list(userId: number) {
    if (isElectron()) {
      const { logAPI } = await import('./database');
      return logAPI.list(userId);
    }
    return [];
  },

  async getByDate(userId: number, date: string) {
    if (isElectron()) {
      const { logAPI } = await import('./database');
      return logAPI.getByDate(userId, date);
    }
    return null;
  },

  async getByDateRange(userId: number, startDate: string, endDate: string) {
    if (isElectron()) {
      const { logAPI } = await import('./database');
      return logAPI.getByDateRange(userId, startDate, endDate);
    }
    return [];
  },

  async delete(id: number) {
    if (isElectron()) {
      const { logAPI } = await import('./database');
      return logAPI.delete(id);
    }
    return true;
  },
};

// 备份
export const backupAPI = {
  async export() {
    if (isElectron()) {
      const { backupAPI } = await import('./database');
      return backupAPI.export();
    }
    return { success: false, error: '仅 Electron 环境支持' } as const;
  },

  async import() {
    if (isElectron()) {
      const { backupAPI } = await import('./database');
      return backupAPI.import();
    }
    return { success: false, error: '仅 Electron 环境支持' } as const;
  },
};

// 数据迁移
export const migrationAPI = {
  async fromLocalStorage() {
    if (isElectron()) {
      const { migrationAPI } = await import('./database');
      return migrationAPI.fromLocalStorage();
    }
    return { success: false, migrated: [], errors: ['仅 Electron 环境支持'] } as const;
  },
};

// 数据库路径
export async function getDbPath(): Promise<string> {
  if (isElectron()) {
    const { getDbPath } = await import('./database');
    return getDbPath();
  }
  return '';
}

// ========================================
// 兼容旧 API 接口（供 store/user.ts 等使用）
// ========================================

// 用户认证函数（兼容 api.ts 的 login/register 导出）
export async function login(username: string, password: string) {
  const result = await authAPI.login(username, password);
  return result;
}

export async function register(payload: { username: string; email?: string; password: string }) {
  const result = await authAPI.register(payload.username, payload.password, payload.email);
  return result;
}

export async function logout() {
  // 清除本地认证信息
  try {
    const { removeSecureAuthValue } = await import('@/services/secure-storage');
    await removeSecureAuthValue('token');
    await removeSecureAuthValue('user');
  } catch {
    // 忽略
  }
}
