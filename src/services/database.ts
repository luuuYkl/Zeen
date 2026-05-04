/**
 * 前端数据访问层
 * 通过 Electron IPC 调用主进程的本地数据库操作
 * 在非 Electron 环境下回退到 Mock 数据
 *
 * 注意：此文件仅在 Electron 环境下生效。
 * USE_MOCK 配置不影响此文件的行为——在 Electron 中始终走 IPC SQLite。
 * Web 环境下应使用 data-layer.ts 或 api.ts。
 */
import { APP_CONFIG } from '../config';
// 在 Electron 环境下，USE_MOCK 不影响 database.ts 的行为
// database.ts 始终尝试走 IPC，仅在非 Electron 环境回退 Mock
const USE_MOCK = false; // 强制 false，Electron 环境不走 Mock

// 类型定义
export interface User {
  id: number;
  username: string;
  email: string | null;
}

export interface Plan {
  id: number;
  user_id: number;
  title: string;
  description: string | null;
  start_date: string;
  end_date: string;
  frequency: string;
  status: string;
  tags: string | null;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: number;
  plan_id: number;
  user_id: number;
  title: string;
  start_date: string;
  end_date: string;
  start_time: string | null;
  end_time: string | null;
  status: string;
  note: string | null;
  repeat_type: string;
  repeat_end_date: string | null;
  repeat_group_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface Schedule {
  id: number;
  user_id: number;
  title: string;
  date: string;
  start_time: string | null;
  end_time: string | null;
  description: string | null;
  completed: number;
  created_at: string;
  updated_at: string;
}

export interface Streak {
  id: number;
  user_id: number;
  current_streak: number;
  longest_streak: number;
  last_checkin: string | null;
  created_at: string;
  updated_at: string;
}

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
      return { success: true, user: { id: 1, username, email: email || null } };
    }
    return getDbAPI().auth.register(username, password, email);
  },

  async login(username: string, password: string): Promise<{ success: boolean; user?: User; error?: string }> {
    if (USE_MOCK || !isElectron()) {
      // Mock: 模拟登录
      if (username === 'admin' && password === 'admin') {
        return { success: true, user: { id: 1, username: 'admin', email: null } };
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
      } as Plan;
    }
    return getDbAPI().plan.create(data);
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
    return getDbAPI().plan.update(id, data);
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
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      } as Task;
    }
    return getDbAPI().task.create(data);
  },

  async list(userId: number): Promise<Task[]> {
    if (USE_MOCK || !isElectron()) return [];
    return getDbAPI().task.list(userId);
  },

  async get(id: number): Promise<Task | null> {
    if (USE_MOCK || !isElectron()) return null;
    return getDbAPI().task.get(id);
  },

  async update(id: number, data: Partial<Task>): Promise<Task | null> {
    if (USE_MOCK || !isElectron()) return null;
    return getDbAPI().task.update(id, data);
  },

  async delete(id: number): Promise<boolean> {
    if (USE_MOCK || !isElectron()) return true;
    return getDbAPI().task.delete(id);
  },

  async updateStatus(id: number, status: string): Promise<Task | null> {
    if (USE_MOCK || !isElectron()) return null;
    return getDbAPI().task.updateStatus(id, status);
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
      } as Schedule;
    }
    return getDbAPI().schedule.create(data);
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
    return getDbAPI().schedule.update(id, data);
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
    return getDbAPI().streak.checkIn(userId);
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
      } as Log;
    }
    return getDbAPI().log.upsert(data);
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
