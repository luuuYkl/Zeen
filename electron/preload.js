"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Electron 预加载脚本
 * 在渲染进程中安全地暴露 Node.js API
 */
const electron_1 = require("electron");
// 定义暴露给渲染进程的 API
const electronAPI = {
    // 平台信息
    platform: process.platform,
    // 安全存储 API
    secureStorage: {
        get: (key) => electron_1.ipcRenderer.invoke('secure-storage:get', key),
        set: (key, value) => electron_1.ipcRenderer.invoke('secure-storage:set', key, value),
    },
    // 应用信息
    app: {
        getVersion: () => electron_1.ipcRenderer.invoke('app:getVersion'),
        getPath: (name) => electron_1.ipcRenderer.invoke('app:getPath', name),
    },
    // 系统信息
    system: {
        isElectron: true,
        isDev: process.env.NODE_ENV === 'development',
    },
    // ===== 用户登录状态同步 =====
    user: {
        setLoginState: (loggedIn) => electron_1.ipcRenderer.invoke('user:setLoginState', loggedIn),
    },
    // ===== AI助手（桌面助理）API =====
    assistant: {
        /** 切换AI助手窗口显示/隐藏 */
        toggle: () => electron_1.ipcRenderer.invoke('assistant:toggle'),
        /** 显示AI助手窗口 */
        show: () => electron_1.ipcRenderer.invoke('assistant:show'),
        /** 隐藏AI助手窗口 */
        hide: () => electron_1.ipcRenderer.invoke('assistant:hide'),
        /** 发送桌面通知 */
        notify: (options) => electron_1.ipcRenderer.invoke('assistant:notify', options),
        /** AI助手窗口是否可见 */
        isVisible: () => electron_1.ipcRenderer.invoke('assistant:isVisible'),
    },
    // ===== 应用事件监听 =====
    onRequireLogin: (callback) => electron_1.ipcRenderer.on('app:require-login', callback),
    offRequireLogin: (callback) => electron_1.ipcRenderer.off('app:require-login', callback),
    // 主窗口状态
    mainWindow: {
        isMinimized: () => electron_1.ipcRenderer.invoke('mainWindow:isMinimized'),
    },
};
// 通过 contextBridge 安全地暴露 API
electron_1.contextBridge.exposeInMainWorld('electronAPI', electronAPI);
