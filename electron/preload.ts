/**
 * Electron 预加载脚本
 * 在渲染进程中安全地暴露 Node.js API
 */
import { contextBridge, ipcRenderer } from 'electron';

// 定义暴露给渲染进程的 API
const electronAPI = {
  // 平台信息
  platform: process.platform,

  // 安全存储 API
  secureStorage: {
    get: (key: string): Promise<string | null> =>
      ipcRenderer.invoke('secure-storage:get', key),
    set: (key: string, value: string): Promise<boolean> =>
      ipcRenderer.invoke('secure-storage:set', key, value),
  },

  // 应用信息
  app: {
    getVersion: (): Promise<string> =>
      ipcRenderer.invoke('app:getVersion'),
    getPath: (name: string): Promise<string> =>
      ipcRenderer.invoke('app:getPath', name),
  },

  // 系统信息
  system: {
    isElectron: true,
    isDev: process.env.NODE_ENV === 'development',
  },

  // ===== 用户登录状态同步 =====
  user: {
    setLoginState: (loggedIn: boolean): Promise<void> =>
      ipcRenderer.invoke('user:setLoginState', loggedIn),
  },

  // ===== AI助手（桌面助理）API =====
  assistant: {
    /** 切换AI助手窗口显示/隐藏 */
    toggle: (): Promise<boolean> =>
      ipcRenderer.invoke('assistant:toggle'),
    /** 显示AI助手窗口 */
    show: (): Promise<boolean> =>
      ipcRenderer.invoke('assistant:show'),
    /** 隐藏AI助手窗口 */
    hide: (): Promise<boolean> =>
      ipcRenderer.invoke('assistant:hide'),
    /** 发送桌面通知 */
    notify: (options: { title: string; body: string }): Promise<boolean> =>
      ipcRenderer.invoke('assistant:notify', options),
    /** AI助手窗口是否可见 */
    isVisible: (): Promise<boolean> =>
      ipcRenderer.invoke('assistant:isVisible'),
  },

  // ===== 桌面迷你悬浮球 API =====
  miniAssistant: {
    /** 开始拖拽悬浮球 */
    dragStart: (startX: number, startY: number): Promise<void> =>
      ipcRenderer.invoke('miniAssistant:dragStart', startX, startY),
    /** 结束拖拽悬浮球 */
    dragEnd: (): Promise<void> =>
      ipcRenderer.invoke('miniAssistant:dragEnd'),
    /** 吸附到边缘 */
    snap: (): Promise<void> =>
      ipcRenderer.invoke('miniAssistant:snap'),
  },

  // ===== 应用事件监听 =====
  onRequireLogin: (callback: (event: any, data: any) => void) =>
    ipcRenderer.on('app:require-login', callback),
  offRequireLogin: (callback: (event: any, data: any) => void) =>
    ipcRenderer.off('app:require-login', callback),

  // 主窗口状态
  mainWindow: {
    isMinimized: (): Promise<boolean> =>
      ipcRenderer.invoke('mainWindow:isMinimized'),
  },

  // ========================================
  // 本地数据库 API
  // ========================================
  db: {
    // 数据库信息
    getPath: (): Promise<string> =>
      ipcRenderer.invoke('db:getPath'),

    // 用户认证
    auth: {
      register: (username: string, password: string, email?: string): Promise<{ success: boolean; user?: any; error?: string }> =>
        ipcRenderer.invoke('auth:register', username, password, email),
      login: (username: string, password: string): Promise<{ success: boolean; user?: any; error?: string }> =>
        ipcRenderer.invoke('auth:login', username, password),
      getUser: (userId: number): Promise<any> =>
        ipcRenderer.invoke('auth:getUser', userId),
      listUsers: (): Promise<any[]> =>
        ipcRenderer.invoke('auth:listUsers'),
      changePassword: (userId: number, newPassword: string): Promise<boolean> =>
        ipcRenderer.invoke('auth:changePassword', userId, newPassword),
    },

    // 计划
    plan: {
      create: (data: any): Promise<any> =>
        ipcRenderer.invoke('plan:create', data),
      list: (userId: number): Promise<any[]> =>
        ipcRenderer.invoke('plan:list', userId),
      get: (id: number): Promise<any> =>
        ipcRenderer.invoke('plan:get', id),
      update: (id: number, data: any): Promise<any> =>
        ipcRenderer.invoke('plan:update', id, data),
      delete: (id: number): Promise<boolean> =>
        ipcRenderer.invoke('plan:delete', id),
    },

    // 任务
    task: {
      create: (data: any): Promise<any> =>
        ipcRenderer.invoke('task:create', data),
      list: (userId: number): Promise<any[]> =>
        ipcRenderer.invoke('task:list', userId),
      get: (id: number): Promise<any> =>
        ipcRenderer.invoke('task:get', id),
      update: (id: number, data: any): Promise<any> =>
        ipcRenderer.invoke('task:update', id, data),
      delete: (id: number): Promise<boolean> =>
        ipcRenderer.invoke('task:delete', id),
      updateStatus: (id: number, status: string): Promise<any> =>
        ipcRenderer.invoke('task:updateStatus', id, status),
      getByDate: (userId: number, date: string): Promise<any[]> =>
        ipcRenderer.invoke('task:getByDate', userId, date),
      getByDateRange: (userId: number, startDate: string, endDate: string): Promise<any[]> =>
        ipcRenderer.invoke('task:getByDateRange', userId, startDate, endDate),
      getStats: (userId: number): Promise<any> =>
        ipcRenderer.invoke('task:getStats', userId),
    },

    // 日程
    schedule: {
      create: (data: any): Promise<any> =>
        ipcRenderer.invoke('schedule:create', data),
      list: (userId: number): Promise<any[]> =>
        ipcRenderer.invoke('schedule:list', userId),
      get: (id: number): Promise<any> =>
        ipcRenderer.invoke('schedule:get', id),
      update: (id: number, data: any): Promise<any> =>
        ipcRenderer.invoke('schedule:update', id, data),
      delete: (id: number): Promise<boolean> =>
        ipcRenderer.invoke('schedule:delete', id),
      getByDate: (userId: number, date: string): Promise<any[]> =>
        ipcRenderer.invoke('schedule:getByDate', userId, date),
      getByDateRange: (userId: number, startDate: string, endDate: string): Promise<any[]> =>
        ipcRenderer.invoke('schedule:getByDateRange', userId, startDate, endDate),
    },

    // 签到
    streak: {
      get: (userId: number): Promise<any> =>
        ipcRenderer.invoke('streak:get', userId),
      checkIn: (userId: number): Promise<any> =>
        ipcRenderer.invoke('streak:checkIn', userId),
    },

    // 日志
    log: {
      upsert: (data: any): Promise<any> =>
        ipcRenderer.invoke('log:upsert', data),
      list: (userId: number): Promise<any[]> =>
        ipcRenderer.invoke('log:list', userId),
      getByDate: (userId: number, date: string): Promise<any> =>
        ipcRenderer.invoke('log:getByDate', userId, date),
      getByDateRange: (userId: number, startDate: string, endDate: string): Promise<any[]> =>
        ipcRenderer.invoke('log:getByDateRange', userId, startDate, endDate),
      delete: (id: number): Promise<boolean> =>
        ipcRenderer.invoke('log:delete', id),
    },

    // 备份/导入导出
    backup: {
      export: (): Promise<{ success: boolean; filePath?: string; error?: string }> =>
        ipcRenderer.invoke('backup:export'),
      import: (): Promise<{ success: boolean; error?: string }> =>
        ipcRenderer.invoke('backup:import'),
    },

    // 数据迁移
    migration: {
      fromLocalStorage: (): Promise<{ success: boolean; migrated: string[]; errors: string[] }> =>
        ipcRenderer.invoke('migration:fromLocalStorage'),
    },
  },
};

// 通过 contextBridge 安全地暴露 API
contextBridge.exposeInMainWorld('electronAPI', electronAPI);

// 类型定义（供渲染进程使用）
export type ElectronAPI = typeof electronAPI;
