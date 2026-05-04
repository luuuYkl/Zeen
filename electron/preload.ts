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
};

// 通过 contextBridge 安全地暴露 API
contextBridge.exposeInMainWorld('electronAPI', electronAPI);

// 类型定义（供渲染进程使用）
export type ElectronAPI = typeof electronAPI;
