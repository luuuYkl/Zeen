/**
 * 前端数据访问层
 * 通过 Electron IPC 调用主进程的本地数据库操作
 * 在非 Electron 环境下回退到 Mock 数据
 *
 * 注意：此文件仅在 Electron 环境下生效。
 * Web 环境下应使用 data-layer.ts。
 *
 * 类型定义统一使用 src/services/api.types.ts
 */
import type {
  User,
  Plan,
  Task,
  ScheduleItem as Schedule,
  Streak,
} from './api.types';

// Log 类型在 api.types.ts 中未定义，此处保留本地定义
export interface Log {
  id: number;
  user_id: number;
  date: string;
  content: string;
  tasks_done: number;
  tasks_total: number;
  schedules_done: number;
  schedules_total: number;
  mood: string | null;
  work_hours: number | null;
  highlight: string | null;
  efficiency_periods: string | null;
  created_at: string;
  updated_at: string;
}

// database.ts 始终尝试走 IPC，仅在非 Electron 环境回退 Mock
const USE_MOCK = false; // 强制 false，Electron 环境不走 Mock

// 检查是否在 Electron 环境中
function isElectron(): boolean {
  return typeof window !== 'undefined' && !!(window as any).electronAPI?.db;
}

/**
 * 获取 Electron API 的 db 模块
 */
function getDbAPI() {
  if (!isElectron()) {
    throw new Error('非 Electron 环境，请使用 Mock 数据');
  }
  return (window as any).electronAPI.db;
}

/**
 * 清理 IPC 数据，移除 Vue Proxy 等不可克隆对象
 * Electron 的 Structured Clone Algorithm 无法序列化 Proxy、函数等
 */
function sanitizeIPCData(data: any): any {
  if (data === null || typeof data !== 'object') return data;
  // 使用 structuredClone 替代 JSON.parse(JSON.stringify())，避免丢失 undefined 属性
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(data);
    } catch {
      // 降级到 JSON 方式
    }
  }
  try {
    return JSON.parse(JSON.stringify(data));
  } catch {
    return data;
  }
}

// ========================================
// 用户认证 API
// ========================================

export const authAPI = {
  async register(username: string, password: string, email?: string): Promise<{ success: boolean; user?: User; error?: string }> {
    if (USE_MOCK || !isElectron()) {
      // Mock: 模拟注册
      if (username === 'admin') {
        return { success: false, error: '用户名已存在' };
      }
      return { success: true, user: { id: 1, username, email: email || undefined } };
    }
    return getDbAPI().auth.register(username, password, email);
  },

  async login(username: string, password: string): Promise<{ success: boolean; user?: User; error?: string }> {
    if (USE_MOCK || !isElectron()) {
      // Mock: 模拟登录
      if (username === 'admin' && password === 'admin') {
        return { success: true, user: { id: 1, username: 'admin', email: undefined } };
      }
      return { success: false, error: '用户名或密码错误' };
    }
    return getDbAPI().auth.login(username, password);
  },

  async getUser(userId: number): Promise<User | null> {
    if (USE_MOCK || !isElectron()) return null;
    return getDbAPI().auth.getUser(userId);
  },

  async listUsers(): Promise<User[]> {
    if (USE_MOCK || !isElectron()) return [];
    return getDbAPI().auth.listUsers();
  },

  async changePassword(userId: number, newPassword: string): Promise<boolean> {
    if (USE_MOCK || !isElectron()) return true;
    return getDbAPI().auth.changePassword(userId, newPassword);
  },
};

// ========================================
// 计划 API
// ========================================

export const planAPI = {
  async create(data: {
    user_id: number;
    title: string;
    description?: string;
    start_date: string;
    end_date: string;
    frequency?: string;
    status?: string;
    tags?: string[];
  }): Promise<Plan> {
    if (USE_MOCK || !isElectron()) {
      return {
        id: Date.now(),
        ...data,
        description: data.description || null,
        frequency: data.frequency || 'daily',
        status: data.status || 'NOT_STARTED',
        tags: data.tags ? JSON.stringify(data.tags) : null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      } as unknown as Plan;
    }
    const result = await getDbAPI().plan.create(sanitizeIPCData(data));
    return sanitizeIPCData(result);
  },

  async list(userId: number): Promise<Plan[]> {
    if (USE_MOCK || !isElectron()) return [];
    return getDbAPI().plan.list(userId);
  },

  async get(id: number): Promise<Plan | null> {
    if (USE_MOCK || !isElectron()) return null;
    return getDbAPI().plan.get(id);
  },

  async update(id: number, data: Partial<Plan>): Promise<Plan | null> {
    if (USE_MOCK || !isElectron()) return null;
    const result = await getDbAPI().plan.update(id, sanitizeIPCData(data));
    return sanitizeIPCData(result);
  },

  async delete(id: number): Promise<boolean> {
    if (USE_MOCK || !isElectron()) return true;
    return getDbAPI().plan.delete(id);
  },
};

// ========================================
// 任务 API
// ========================================

export const taskAPI = {
  async create(data: {
    plan_id: number;
    user_id: number;
    title: string;
    start_date: string;
    end_date: string;
    start_time?: string | null;
    end_time?: string | null;
    status?: string;
    note?: string | null;
    repeat_type?: string;
    repeat_end_date?: string | null;
    repeat_group_id?: number | null;
    priority?: string | null;
    tags?: string | null;
  }): Promise<Task> {
    if (USE_MOCK || !isElectron()) {
      return {
        id: Date.now(),
        ...data,
        start_time: data.start_time ?? null,
        end_time: data.end_time ?? null,
        status: data.status || 'pending',
        note: data.note ?? null,
        repeat_type: data.repeat_type || 'none',
        repeat_end_date: data.repeat_end_date ?? null,
        repeat_group_id: data.repeat_group_id ?? null,
        priority: data.priority ?? 'medium',
        tags: data.tags ?? null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      } as unknown as Task;
    }
    const result = await getDbAPI().task.create(sanitizeIPCData(data));
    return sanitizeIPCData(result);
  },

  async list(userId: number): Promise<Task[]> {
    if (USE_MOCK || !isElectron()) return [];
    return getDbAPI().task.list(userId);
  },

  async get(id: number): Promise<Task | null> {
    if (USE_MOCK || !isElectron()) return null;
    const result = await getDbAPI().task.get(id);
    return sanitizeIPCData(result);
  },

  async update(id: number, data: Partial<Task>): Promise<Task | null> {
    if (USE_MOCK || !isElectron()) return null;
    const result = await getDbAPI().task.update(id, sanitizeIPCData(data));
    return sanitizeIPCData(result);
  },

  async delete(id: number): Promise<boolean> {
    if (USE_MOCK || !isElectron()) return true;
    return getDbAPI().task.delete(id);
  },

  async updateStatus(id: number, status: string): Promise<Task | null> {
    if (USE_MOCK || !isElectron()) return null;
    const result = await getDbAPI().task.updateStatus(id, status);
    return sanitizeIPCData(result);
  },

  async getByDate(userId: number, date: string): Promise<Task[]> {
    if (USE_MOCK || !isElectron()) return [];
    return getDbAPI().task.getByDate(userId, date);
  },

  async getByDateRange(userId: number, startDate: string, endDate: string): Promise<Task[]> {
    if (USE_MOCK || !isElectron()) return [];
    return getDbAPI().task.getByDateRange(userId, startDate, endDate);
  },

  async getStats(userId: number): Promise<{ total: number; done: number; pending: number; missed: number }> {
    if (USE_MOCK || !isElectron()) return { total: 0, done: 0, pending: 0, missed: 0 };
    return getDbAPI().task.getStats(userId);
  },
};

// ========================================
// 日程 API
// ========================================

export const scheduleAPI = {
  async create(data: {
    user_id: number;
    title: string;
    date: string;
    start_time?: string;
    end_time?: string;
    description?: string;
    completed?: boolean;
  }): Promise<Schedule> {
    if (USE_MOCK || !isElectron()) {
      return {
        id: Date.now(),
        ...data,
        start_time: data.start_time || null,
        end_time: data.end_time || null,
        description: data.description || null,
        completed: data.completed ? 1 : 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      } as unknown as Schedule;
    }
    const result = await getDbAPI().schedule.create(sanitizeIPCData(data));
    return sanitizeIPCData(result);
  },

  async list(userId: number): Promise<Schedule[]> {
    if (USE_MOCK || !isElectron()) return [];
    return getDbAPI().schedule.list(userId);
  },

  async get(id: number): Promise<Schedule | null> {
    if (USE_MOCK || !isElectron()) return null;
    return getDbAPI().schedule.get(id);
  },

  async update(id: number, data: Partial<Schedule>): Promise<Schedule | null> {
    if (USE_MOCK || !isElectron()) return null;
    const result = await getDbAPI().schedule.update(id, sanitizeIPCData(data));
    return sanitizeIPCData(result);
  },

  async delete(id: number): Promise<boolean> {
    if (USE_MOCK || !isElectron()) return true;
    return getDbAPI().schedule.delete(id);
  },

  async getByDate(userId: number, date: string): Promise<Schedule[]> {
    if (USE_MOCK || !isElectron()) return [];
    return getDbAPI().schedule.getByDate(userId, date);
  },

  async getByDateRange(userId: number, startDate: string, endDate: string): Promise<Schedule[]> {
    if (USE_MOCK || !isElectron()) return [];
    return getDbAPI().schedule.getByDateRange(userId, startDate, endDate);
  },
};

// ========================================
// 签到 API
// ========================================

export const streakAPI = {
  async get(userId: number): Promise<Streak | null> {
    if (USE_MOCK || !isElectron()) return null;
    return getDbAPI().streak.get(userId);
  },

  async checkIn(userId: number): Promise<Streak | null> {
    if (USE_MOCK || !isElectron()) return null;
    const result = await getDbAPI().streak.checkIn(userId);
    return sanitizeIPCData(result);
  },
};

// ========================================
// 日志 API
// ========================================

export const logAPI = {
  async upsert(data: {
    user_id: number;
    date: string;
    content: string;
    tasks_done?: number;
    tasks_total?: number;
    schedules_done?: number;
    schedules_total?: number;
    mood?: string;
    work_hours?: number;
    highlight?: string;
    efficiency_periods?: string;
  }): Promise<Log> {
    if (USE_MOCK || !isElectron()) {
      return {
        id: Date.now(),
        ...data,
        tasks_done: data.tasks_done ?? 0,
        tasks_total: data.tasks_total ?? 0,
        schedules_done: data.schedules_done ?? 0,
        schedules_total: data.schedules_total ?? 0,
        mood: data.mood ?? null,
        work_hours: data.work_hours ?? null,
        highlight: data.highlight ?? null,
        efficiency_periods: data.efficiency_periods ?? null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      } as unknown as Log;
    }
    const result = await getDbAPI().log.upsert(sanitizeIPCData(data));
    return sanitizeIPCData(result);
  },

  async list(userId: number): Promise<Log[]> {
    if (USE_MOCK || !isElectron()) return [];
    return getDbAPI().log.list(userId);
  },

  async getByDate(userId: number, date: string): Promise<Log | null> {
    if (USE_MOCK || !isElectron()) return null;
    return getDbAPI().log.getByDate(userId, date);
  },

  async getByDateRange(userId: number, startDate: string, endDate: string): Promise<Log[]> {
    if (USE_MOCK || !isElectron()) return [];
    return getDbAPI().log.getByDateRange(userId, startDate, endDate);
  },

  async delete(id: number): Promise<boolean> {
    if (USE_MOCK || !isElectron()) return true;
    return getDbAPI().log.delete(id);
  },
};

// ========================================
// 备份/导入导出 API
// ========================================

export const backupAPI = {
  async export(): Promise<{ success: boolean; filePath?: string; error?: string }> {
    if (USE_MOCK || !isElectron()) return { success: false, error: '仅 Electron 环境支持' };
    return getDbAPI().backup.export();
  },

  async import(): Promise<{ success: boolean; error?: string }> {
    if (USE_MOCK || !isElectron()) return { success: false, error: '仅 Electron 环境支持' };
    return getDbAPI().backup.import();
  },
};

// ========================================
// 数据迁移 API
// ========================================

export const migrationAPI = {
  async fromLocalStorage(): Promise<{ success: boolean; migrated: string[]; errors: string[] }> {
    if (USE_MOCK || !isElectron()) return { success: false, migrated: [], errors: ['仅 Electron 环境支持'] };
    return getDbAPI().migration.fromLocalStorage();
  },
};

// ========================================
// 数据库信息
// ========================================

export async function getDbPath(): Promise<string> {
  if (USE_MOCK || !isElectron()) return '';
  return getDbAPI().getPath();
}
