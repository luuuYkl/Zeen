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
    // ===== 桌面迷你悬浮球 API =====
    miniAssistant: {
        /** 开始拖拽悬浮球 */
        dragStart: (startX, startY) => electron_1.ipcRenderer.invoke('miniAssistant:dragStart', startX, startY),
        /** 结束拖拽悬浮球 */
        dragEnd: () => electron_1.ipcRenderer.invoke('miniAssistant:dragEnd'),
        /** 吸附到边缘 */
        snap: () => electron_1.ipcRenderer.invoke('miniAssistant:snap'),
    },
    // ===== 应用事件监听 =====
    onRequireLogin: (callback) => electron_1.ipcRenderer.on('app:require-login', callback),
    offRequireLogin: (callback) => electron_1.ipcRenderer.off('app:require-login', callback),
    // 主窗口状态
    mainWindow: {
        isMinimized: () => electron_1.ipcRenderer.invoke('mainWindow:isMinimized'),
    },
    // ========================================
    // 本地数据库 API
    // ========================================
    db: {
        // 数据库信息
        getPath: () => electron_1.ipcRenderer.invoke('db:getPath'),
        // 用户认证
        auth: {
            register: (username, password, email) => electron_1.ipcRenderer.invoke('auth:register', username, password, email),
            login: (username, password) => electron_1.ipcRenderer.invoke('auth:login', username, password),
            getUser: (userId) => electron_1.ipcRenderer.invoke('auth:getUser', userId),
            listUsers: () => electron_1.ipcRenderer.invoke('auth:listUsers'),
            changePassword: (userId, newPassword) => electron_1.ipcRenderer.invoke('auth:changePassword', userId, newPassword),
        },
        // 计划
        plan: {
            create: (data) => electron_1.ipcRenderer.invoke('plan:create', data),
            list: (userId) => electron_1.ipcRenderer.invoke('plan:list', userId),
            get: (id) => electron_1.ipcRenderer.invoke('plan:get', id),
            update: (id, data) => electron_1.ipcRenderer.invoke('plan:update', id, data),
            delete: (id) => electron_1.ipcRenderer.invoke('plan:delete', id),
        },
        // 任务
        task: {
            create: (data) => electron_1.ipcRenderer.invoke('task:create', data),
            list: (userId) => electron_1.ipcRenderer.invoke('task:list', userId),
            get: (id) => electron_1.ipcRenderer.invoke('task:get', id),
            update: (id, data) => electron_1.ipcRenderer.invoke('task:update', id, data),
            delete: (id) => electron_1.ipcRenderer.invoke('task:delete', id),
            updateStatus: (id, status) => electron_1.ipcRenderer.invoke('task:updateStatus', id, status),
            getByDate: (userId, date) => electron_1.ipcRenderer.invoke('task:getByDate', userId, date),
            getByDateRange: (userId, startDate, endDate) => electron_1.ipcRenderer.invoke('task:getByDateRange', userId, startDate, endDate),
            getStats: (userId) => electron_1.ipcRenderer.invoke('task:getStats', userId),
        },
        // 日程
        schedule: {
            create: (data) => electron_1.ipcRenderer.invoke('schedule:create', data),
            list: (userId) => electron_1.ipcRenderer.invoke('schedule:list', userId),
            get: (id) => electron_1.ipcRenderer.invoke('schedule:get', id),
            update: (id, data) => electron_1.ipcRenderer.invoke('schedule:update', id, data),
            delete: (id) => electron_1.ipcRenderer.invoke('schedule:delete', id),
            getByDate: (userId, date) => electron_1.ipcRenderer.invoke('schedule:getByDate', userId, date),
            getByDateRange: (userId, startDate, endDate) => electron_1.ipcRenderer.invoke('schedule:getByDateRange', userId, startDate, endDate),
        },
        // 签到
        streak: {
            get: (userId) => electron_1.ipcRenderer.invoke('streak:get', userId),
            checkIn: (userId) => electron_1.ipcRenderer.invoke('streak:checkIn', userId),
        },
        // 日志
        log: {
            upsert: (data) => electron_1.ipcRenderer.invoke('log:upsert', data),
            list: (userId) => electron_1.ipcRenderer.invoke('log:list', userId),
            getByDate: (userId, date) => electron_1.ipcRenderer.invoke('log:getByDate', userId, date),
            getByDateRange: (userId, startDate, endDate) => electron_1.ipcRenderer.invoke('log:getByDateRange', userId, startDate, endDate),
            delete: (id) => electron_1.ipcRenderer.invoke('log:delete', id),
        },
        // 备份/导入导出
        backup: {
            export: () => electron_1.ipcRenderer.invoke('backup:export'),
            import: () => electron_1.ipcRenderer.invoke('backup:import'),
        },
        // 数据迁移
        migration: {
            fromLocalStorage: () => electron_1.ipcRenderer.invoke('migration:fromLocalStorage'),
        },
    },
};
// 通过 contextBridge 安全地暴露 API
electron_1.contextBridge.exposeInMainWorld('electronAPI', electronAPI);
