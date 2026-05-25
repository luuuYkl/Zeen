/**
 * Electron 主进程入口
 * 负责创建窗口、管理应用生命周期、系统托盘、全局快捷键、桌面通知
 */
import {
  app,
  BrowserWindow,
  shell,
  ipcMain,
  Tray,
  Menu,
  globalShortcut,
  Notification,
  nativeImage,
  screen,
} from 'electron';
import * as path from 'path';
import * as fs from 'fs';

// ── 运行环境检测 ──────────────────────────────
// ELECTRON_RUN_AS_NODE=1 会导致 app 等 API 不可用，必须提前拦截
if (process.env.ELECTRON_RUN_AS_NODE === '1') {
  console.error('[Electron] 错误：ELECTRON_RUN_AS_NODE=1 导致 Electron 以 Node 模式运行，主进程 API 不可用。');
  console.error('[Electron] 请确保启动脚本已设置 ELECTRON_RUN_AS_NODE=0。');
  process.exit(1);
}

if (!app) {
  console.error('[Electron] 错误：electron.app 未定义，Electron 可能未正确启动。');
  process.exit(1);
}

// 本地数据库
import { initDatabase, closeDatabase, getDbPath } from './database/index';
import { migrateFromLocalStorage } from './database/migration';
import { exportBackup, importBackup } from './database/backup';

// Repositories
import * as userRepo from './database/repositories/user-repo';
import * as planRepo from './database/repositories/plan-repo';
import * as taskRepo from './database/repositories/task-repo';
import * as scheduleRepo from './database/repositories/schedule-repo';
import * as streakRepo from './database/repositories/streak-repo';
import * as logRepo from './database/repositories/log-repo';

// 判断是否为开发模式
const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

// 判断是否使用字节码
const useBytecode = app.isPackaged;

// 全局窗口引用（防止被垃圾回收）
let mainWindow: BrowserWindow | null = null;
let assistantWindow: BrowserWindow | null = null;
let miniAssistantWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let isUserLoggedIn = false;

// ────────────────────────────────────────────
// 字节码加载器
// ────────────────────────────────────────────

function loadBytecodeModule(modulePath: string) {
  try {
    const bytenode = require('bytenode');
    const jscPath = modulePath.replace(/\.js$/, '.jsc');
    if (fs.existsSync(jscPath)) {
      return bytenode.runBytecodeFile(jscPath);
    }
    return require(modulePath);
  } catch (error) {
    console.error(`Failed to load module: ${modulePath}`, error);
    return null;
  }
}

// ────────────────────────────────────────────
// 图标加载（Tray 用）
// ────────────────────────────────────────────

function loadTrayIcon(): Electron.NativeImage {
  // 尝试加载 SVG 图标
  const svgPath = path.join(__dirname, '../public/vite.svg');
  if (fs.existsSync(svgPath)) {
    try {
      return nativeImage.createFromPath(svgPath);
    } catch {
      // 某些平台不支持 SVG Tray 图标
    }
  }

  // 回退：创建一个简单的 16x16 蓝色方块图标
  // PNG 文件头 + IHDR + IDAT + IEND 的最小合法 PNG
  const pngBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAABmJLR0QA/wD/AP+gvaeTAAAACXBIWXMAAA7DAAAOwwHHb6hkAAAAB3RJTUUH6QMVBxMZLbntZgAAAB1pVFh0Q29tbWVudAAAAAAAQ3JlYXRlZCB3aXRoIEdJTVBkLmUHAAAAbklEQVQ4y7VTQQ7AIAgT9P4H9+qD9qBJI1sYDXrYpA5MZ1rY3aGqYgYAQESIiN57IqKUUkop+Wwp5b9zzsz8X2ZGRHDe4+L38EVEqOqKiCjG2N77Xmt9M8bYOee9d+/dWnv/nHO+7/v+vu9f1zU3RMSf5wcXaE8W1jpiqwAAAABJRU5ErkJggg==';
  return nativeImage.createFromBuffer(Buffer.from(pngBase64, 'base64'));
}

// ────────────────────────────────────────────
// 主窗口
// ────────────────────────────────────────────

function createWindow(): BrowserWindow {
  if (mainWindow) {
    mainWindow.focus();
    return mainWindow;
  }

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    title: 'ScheduleApp - 日程管理',
    icon: path.join(__dirname, '../public/vite.svg'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: true,
      devTools: isDev,
    },
    frame: true,
    backgroundColor: '#ffffff',
    show: false,
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('http://localhost') && !url.startsWith('file://')) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  return mainWindow;
}

// ────────────────────────────────────────────
// 桌面迷你悬浮球窗口
// ────────────────────────────────────────────

function createMiniAssistantWindow() {
  if (miniAssistantWindow) {
    miniAssistantWindow.show();
    return miniAssistantWindow;
  }

  const { width: sw, height: sh } = screen.getPrimaryDisplay().workAreaSize;

  miniAssistantWindow = new BrowserWindow({
    width: 64,
    height: 64,
    x: sw - 84,
    y: sh - 84,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    transparent: true,
    hasShadow: false,
    thickFrame: false,
    focusable: false,
    backgroundColor: '#00000000',
    useContentSize: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: true,
      devTools: isDev,
    },
  });

  // 加载带 miniAssistant 参数的页面
  if (isDev) {
    miniAssistantWindow.loadURL('http://localhost:5173?miniAssistant=1');
  } else {
    const filePath = path.join(__dirname, '../dist/index.html');
    miniAssistantWindow.loadURL(`file://${filePath}?miniAssistant=1`);
  }

  miniAssistantWindow.once('ready-to-show', () => {
    miniAssistantWindow?.show();
  });

  miniAssistantWindow.on('closed', () => {
    miniAssistantWindow = null;
  });

  return miniAssistantWindow;
}

// 迷你悬浮球吸附阈值（像素）
const SNAP_THRESHOLD = 24;

let dragTimer: NodeJS.Timeout | null = null;
let dragTimeout: NodeJS.Timeout | null = null;
const DRAG_MAX_DURATION = 10000; // 最大拖拽时间 10 秒，兜底防止 dragEnd 丢失导致无限跟随

/**
 * 开始拖拽悬浮球
 * 主进程轮询全局鼠标位置来移动窗口，解决鼠标移出小窗口后事件丢失的问题
 * @param startX 鼠标按下时的屏幕 X 坐标
 * @param startY 鼠标按下时的屏幕 Y 坐标
 */
function handleMiniAssistantDragStart(startX: number, startY: number) {
  if (!miniAssistantWindow || miniAssistantWindow.isDestroyed()) return;

  // 防御性校验：IPC 传入的参数必须是有效数字
  if (typeof startX !== 'number' || !Number.isFinite(startX) ||
      typeof startY !== 'number' || !Number.isFinite(startY)) {
    console.error('[MiniAssistant] dragStart 收到非法参数:', { startX, startY });
    return;
  }

  const [winX, winY] = miniAssistantWindow.getPosition();
  const offsetX = winX - startX;
  const offsetY = winY - startY;

  // 防御性校验：窗口位置必须是有效数字
  if (!Number.isFinite(offsetX) || !Number.isFinite(offsetY)) {
    console.error('[MiniAssistant] 窗口位置计算异常:', { winX, winY, startX, startY });
    return;
  }

  if (dragTimer) clearInterval(dragTimer);
  if (dragTimeout) clearTimeout(dragTimeout);

  dragTimer = setInterval(() => {
    if (!miniAssistantWindow || miniAssistantWindow.isDestroyed()) {
      if (dragTimer) { clearInterval(dragTimer); dragTimer = null; }
      if (dragTimeout) { clearTimeout(dragTimeout); dragTimeout = null; }
      return;
    }

    const point = screen.getCursorScreenPoint();
    const { width: sw, height: sh } = screen.getPrimaryDisplay().workAreaSize;
    const [ww, wh] = miniAssistantWindow.getSize();

    let newX = point.x + offsetX;
    let newY = point.y + offsetY;

    // 限制在屏幕工作区内
    newX = Math.max(0, Math.min(newX, sw - ww));
    newY = Math.max(0, Math.min(newY, sh - wh));

    // 防御性校验：setBounds 只接受整数，NaN/Infinity 会触发 conversion failure
    if (!Number.isFinite(newX) || !Number.isFinite(newY)) {
      console.error('[MiniAssistant] 坐标计算异常，停止拖拽:', { newX, newY, point, offsetX, offsetY });
      handleMiniAssistantDragEnd();
      return;
    }

    // 使用 setBounds 替代 setPosition，在 Windows 透明窗口上合成器行为更稳定
    // 同时降低刷新率到 ~30fps，给 DWM 足够时间清除旧帧，减少拖影/延伸
    miniAssistantWindow.setBounds({
      x: Math.round(newX),
      y: Math.round(newY),
      width: ww,
      height: wh,
    });
  }, 33); // ~30fps，降低合成器压力，减少透明窗口拖影

  // 兜底：如果 dragEnd IPC 丢失（如渲染进程崩溃、事件未送达），
  // 超过最大拖拽时间后自动停止，避免窗口无限跟随鼠标
  dragTimeout = setTimeout(() => {
    console.warn('[MiniAssistant] 拖拽超时兜底：未收到 dragEnd，自动停止拖拽');
    handleMiniAssistantDragEnd();
  }, DRAG_MAX_DURATION);
}

/**
 * 结束拖拽悬浮球
 * 停止轮询并触发边缘吸附
 */
function handleMiniAssistantDragEnd() {
  if (dragTimer) {
    clearInterval(dragTimer);
    dragTimer = null;
  }
  if (dragTimeout) {
    clearTimeout(dragTimeout);
    dragTimeout = null;
  }
  snapMiniAssistantToEdge();

  // 拖拽结束后做一次层级刷新，替代拖拽中每帧 moveTop
  if (miniAssistantWindow && !miniAssistantWindow.isDestroyed()) {
    miniAssistantWindow.moveTop();
  }

  // 拖拽结束时若助手面板可见，重新贴边
  repositionAssistantNearMini();
}

/**
 * 迷你悬浮球边缘吸附
 * 当靠近左右/上下边缘时自动贴边
 */
function snapMiniAssistantToEdge() {
  if (!miniAssistantWindow || miniAssistantWindow.isDestroyed()) return;

  const [x, y] = miniAssistantWindow.getPosition();
  const { width: sw, height: sh } = screen.getPrimaryDisplay().workAreaSize;
  const [ww, wh] = miniAssistantWindow.getSize();

  let newX = x;
  let newY = y;

  // 左侧吸附
  if (x < SNAP_THRESHOLD) {
    newX = 0;
  }
  // 右侧吸附
  else if (x + ww > sw - SNAP_THRESHOLD) {
    newX = sw - ww;
  }

  // 顶部吸附
  if (y < SNAP_THRESHOLD) {
    newY = 0;
  }
  // 底部吸附
  else if (y + wh > sh - SNAP_THRESHOLD) {
    newY = sh - wh;
  }

  if (newX !== x || newY !== y) {
    // 防御性校验
    if (Number.isFinite(newX) && Number.isFinite(newY)) {
      miniAssistantWindow.setBounds({
        x: Math.round(newX),
        y: Math.round(newY),
        width: ww,
        height: wh,
      });
      // 吸附后同样强制刷新 hit-test region
      miniAssistantWindow.moveTop();
    } else {
      console.error('[MiniAssistant] 吸附坐标异常:', { newX, newY, x, y });
    }
  }
}

// ────────────────────────────────────────────
// 助手面板跟随悬浮球定位
// ────────────────────────────────────────────

function getAssistantPositionNearMini(): { x: number; y: number } {
  const defaultX = screen.getPrimaryDisplay().workAreaSize.width - 400;
  const defaultY = screen.getPrimaryDisplay().workAreaSize.height - 560;

  if (!miniAssistantWindow || miniAssistantWindow.isDestroyed()) {
    return { x: defaultX, y: defaultY };
  }

  const [bx, by] = miniAssistantWindow.getPosition();
  const [bw, bh] = miniAssistantWindow.getSize();
  const { width: sw, height: sh } = screen.getPrimaryDisplay().workAreaSize;

  const panelW = 380;
  const panelH = 520;
  const gap = 8;

  // 默认放右边
  let x = bx + bw + gap;
  // 右边超出则放左边
  if (x + panelW > sw) {
    x = bx - panelW - gap;
  }
  // 左边也不够就贴边
  if (x < 0) x = Math.max(0, sw - panelW);

  // y 对齐悬浮球顶部，上下夹紧
  let y = by;
  if (y + panelH > sh) y = sh - panelH;
  if (y < 0) y = 0;

  return { x: Math.round(x), y: Math.round(y) };
}

function repositionAssistantNearMini() {
  if (assistantWindow && !assistantWindow.isDestroyed()) {
    const { x, y } = getAssistantPositionNearMini();
    assistantWindow.setBounds({ ...assistantWindow.getBounds(), x, y });
  }
}

// ────────────────────────────────────────────
// AI助手独立窗口（面板）
// ────────────────────────────────────────────

function showMainWindowAndRequireLogin() {
  if (mainWindow) {
    mainWindow.show();
    mainWindow.focus();
    mainWindow.webContents.send('app:require-login', { reason: 'ai-assistant' });
  } else {
    const win = createWindow();
    win.once('ready-to-show', () => {
      win.webContents.send('app:require-login', { reason: 'ai-assistant' });
    });
  }
}

function createAssistantWindow() {
  if (!isUserLoggedIn) {
    showMainWindowAndRequireLogin();
    return null as any;
  }

  if (assistantWindow) {
    repositionAssistantNearMini();
    assistantWindow.show();
    assistantWindow.focus();
    return assistantWindow;
  }

  const { x, y } = getAssistantPositionNearMini();

  assistantWindow = new BrowserWindow({
    width: 380,
    height: 520,
    minWidth: 320,
    minHeight: 480,
    x,
    y,
    title: '快捷助手',
    icon: path.join(__dirname, '../public/vite.svg'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: true,
      devTools: isDev,
    },
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: false,
    show: false,
    backgroundColor: '#ffffff',
  });

  // 加载带 assistant 参数的页面
  if (isDev) {
    assistantWindow.loadURL('http://localhost:5173?assistant=1');
  } else {
    const filePath = path.join(__dirname, '../dist/index.html');
    assistantWindow.loadURL(`file://${filePath}?assistant=1`);
  }

  assistantWindow.once('ready-to-show', () => {
    assistantWindow?.show();
  });

  // 关闭时只是隐藏，不销毁（真正退出时除外）
  assistantWindow.on('close', (event) => {
    if (isQuitting) {
      return;
    }
    event.preventDefault();
    assistantWindow?.hide();
  });

  assistantWindow.on('closed', () => {
    assistantWindow = null;
  });

  return assistantWindow;
}

// 切换助手窗口显示/隐藏
function toggleAssistantWindow() {
  if (!isUserLoggedIn) {
    showMainWindowAndRequireLogin();
    return;
  }

  if (assistantWindow && assistantWindow.isVisible()) {
    assistantWindow.hide();
  } else {
    createAssistantWindow();
    repositionAssistantNearMini();
  }
}

// ────────────────────────────────────────────
// 系统托盘
// ────────────────────────────────────────────

function setupTray() {
  if (tray) return;

  const icon = loadTrayIcon();
  tray = new Tray(icon);
  tray.setToolTip('智远日程 - 快捷助手');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '打开主窗口',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        } else {
          createWindow();
        }
      },
    },
    {
      label: '打开快捷助手',
      accelerator: 'CmdOrCtrl+Shift+A',
      click: () => {
        toggleAssistantWindow();
      },
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);

  // 单击托盘图标：切换主窗口
  tray.on('click', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.hide();
      } else {
        mainWindow.show();
        mainWindow.focus();
      }
    } else {
      createWindow();
    }
  });

  // 双击托盘图标：打开AI助手
  tray.on('double-click', () => {
    toggleAssistantWindow();
  });
}

// ────────────────────────────────────────────
// 全局快捷键
// ────────────────────────────────────────────

function setupGlobalShortcuts() {
  // Ctrl+Shift+A / Cmd+Shift+A 切换AI助手窗口
  const shortcutRegistered = globalShortcut.register('CmdOrCtrl+Shift+A', () => {
    toggleAssistantWindow();
  });

  if (shortcutRegistered) {
    console.log('[Electron] 全局快捷键 CmdOrCtrl+Shift+A 注册成功');
  } else {
    console.warn('[Electron] 全局快捷键 CmdOrCtrl+Shift+A 注册失败，可能已被其他应用占用');
  }
}

// ────────────────────────────────────────────
// 桌面通知
// ────────────────────────────────────────────

function showNotification(title: string, body: string, onClick?: () => void) {
  if (!Notification.isSupported()) {
    console.warn('[Electron] 桌面通知不受支持');
    return;
  }

  const notification = new Notification({
    title,
    body,
    icon: path.join(__dirname, '../public/vite.svg'),
    silent: false,
  });

  if (onClick) {
    notification.on('click', onClick);
  }

  notification.show();
}

// ────────────────────────────────────────────
// IPC 处理
// ────────────────────────────────────────────

function setupIPC() {
  // 安全存储
  ipcMain.handle('secure-storage:get', async (_event, key: string) => {
    const store = app.getPath('userData');
    const storagePath = path.join(store, 'secure-storage.json');
    try {
      if (fs.existsSync(storagePath)) {
        const data = JSON.parse(fs.readFileSync(storagePath, 'utf-8'));
        return data[key];
      }
    } catch {
      return null;
    }
    return null;
  });

  ipcMain.handle('secure-storage:set', async (_event, key: string, value: string) => {
    const store = app.getPath('userData');
    const storagePath = path.join(store, 'secure-storage.json');
    try {
      let data: Record<string, string> = {};
      if (fs.existsSync(storagePath)) {
        data = JSON.parse(fs.readFileSync(storagePath, 'utf-8'));
      }
      data[key] = value;
      fs.writeFileSync(storagePath, JSON.stringify(data), 'utf-8');
      return true;
    } catch {
      return false;
    }
  });

  // 应用信息（preload 中已暴露，补充 handler）
  ipcMain.handle('app:getVersion', async () => {
    return app.getVersion();
  });

  ipcMain.handle('app:getPath', async (_event, name: string) => {
    return app.getPath(name as any);
  });

  // ===== 用户登录状态同步 =====

  ipcMain.handle('user:setLoginState', async (_event, loggedIn: boolean) => {
    isUserLoggedIn = loggedIn;
  });

  // ===== AI助手相关 IPC =====

  // 切换AI助手窗口
  ipcMain.handle('assistant:toggle', async () => {
    toggleAssistantWindow();
    return assistantWindow?.isVisible() ?? false;
  });

  // 显示AI助手窗口
  ipcMain.handle('assistant:show', async () => {
    const win = createAssistantWindow();
    repositionAssistantNearMini();
    return win?.isVisible() ?? false;
  });

  // 隐藏AI助手窗口
  ipcMain.handle('assistant:hide', async () => {
    assistantWindow?.hide();
    return false;
  });

  // 发送桌面通知
  ipcMain.handle('assistant:notify', async (_event, { title, body }: { title: string; body: string }) => {
    showNotification(title, body, () => {
      // 点击通知时打开主窗口或AI助手
      if (mainWindow) {
        mainWindow.show();
        mainWindow.focus();
      }
    });
    return true;
  });

  // 检查AI助手窗口是否可见
  ipcMain.handle('assistant:isVisible', async () => {
    return assistantWindow?.isVisible() ?? false;
  });

  // 获取主窗口是否最小化（用于判断是否需要通知）
  ipcMain.handle('mainWindow:isMinimized', async () => {
    return mainWindow?.isMinimized() ?? false;
  });

  // ===== 桌面迷你悬浮球 IPC =====

  // 开始拖拽悬浮球
  ipcMain.handle('miniAssistant:dragStart', async (_event, startX: number, startY: number) => {
    handleMiniAssistantDragStart(startX, startY);
  });

  // 结束拖拽悬浮球
  ipcMain.handle('miniAssistant:dragEnd', async () => {
    handleMiniAssistantDragEnd();
  });

  // 吸附到边缘（外部调用）
  ipcMain.handle('miniAssistant:snap', async () => {
    snapMiniAssistantToEdge();
  });

  // ========================================
  // 本地数据库 IPC Handlers
  // ========================================

  // ---- 数据库信息 ----
  ipcMain.handle('db:getPath', async () => {
    return getDbPath();
  });

  // ---- 用户认证 ----
  ipcMain.handle('auth:register', async (_event, username: string, password: string, email?: string) => {
    try {
      if (userRepo.isUsernameTaken(username)) {
        return { success: false, error: '用户名已存在' };
      }
      const user = userRepo.createUser(username, password, email);
      return { success: true, user };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle('auth:login', async (_event, username: string, password: string) => {
    try {
      const user = userRepo.verifyPassword(username, password);
      if (!user) {
        return { success: false, error: '用户名或密码错误' };
      }
      return { success: true, user };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  });

  ipcMain.handle('auth:getUser', async (_event, userId: number) => {
    return userRepo.findById(userId);
  });

  ipcMain.handle('auth:listUsers', async () => {
    return userRepo.listUsers();
  });

  ipcMain.handle('auth:changePassword', async (_event, userId: number, newPassword: string) => {
    return userRepo.updatePassword(userId, newPassword);
  });

  // ---- 计划 CRUD ----
  ipcMain.handle('plan:create', async (_event, data: any) => {
    return planRepo.createPlan(data);
  });

  ipcMain.handle('plan:list', async (_event, userId: number) => {
    return planRepo.findAllByUserId(userId);
  });

  ipcMain.handle('plan:get', async (_event, id: number) => {
    return planRepo.findById(id);
  });

  ipcMain.handle('plan:update', async (_event, id: number, data: any) => {
    return planRepo.updatePlan(id, data);
  });

  ipcMain.handle('plan:delete', async (_event, id: number) => {
    return planRepo.deletePlan(id);
  });

  // ---- 任务 CRUD ----
  ipcMain.handle('task:create', async (_event, data: any) => {
    return taskRepo.createTask(data);
  });

  ipcMain.handle('task:list', async (_event, userId: number) => {
    return taskRepo.findAllByUserId(userId);
  });

  ipcMain.handle('task:get', async (_event, id: number) => {
    return taskRepo.findById(id);
  });

  ipcMain.handle('task:update', async (_event, id: number, data: any) => {
    return taskRepo.updateTask(id, data);
  });

  ipcMain.handle('task:delete', async (_event, id: number) => {
    return taskRepo.deleteTask(id);
  });

  ipcMain.handle('task:updateStatus', async (_event, id: number, status: string) => {
    return taskRepo.updateTaskStatus(id, status);
  });

  ipcMain.handle('task:getByDate', async (_event, userId: number, date: string) => {
    return taskRepo.findByDate(userId, date);
  });

  ipcMain.handle('task:getByDateRange', async (_event, userId: number, startDate: string, endDate: string) => {
    return taskRepo.findByDateRange(userId, startDate, endDate);
  });

  ipcMain.handle('task:getStats', async (_event, userId: number) => {
    return taskRepo.getTaskStats(userId);
  });

  // ---- 日程 CRUD ----
  ipcMain.handle('schedule:create', async (_event, data: any) => {
    return scheduleRepo.createSchedule(data);
  });

  ipcMain.handle('schedule:list', async (_event, userId: number) => {
    return scheduleRepo.findAllByUserId(userId);
  });

  ipcMain.handle('schedule:get', async (_event, id: number) => {
    return scheduleRepo.findById(id);
  });

  ipcMain.handle('schedule:update', async (_event, id: number, data: any) => {
    return scheduleRepo.updateSchedule(id, data);
  });

  ipcMain.handle('schedule:delete', async (_event, id: number) => {
    return scheduleRepo.deleteSchedule(id);
  });

  ipcMain.handle('schedule:getByDate', async (_event, userId: number, date: string) => {
    return scheduleRepo.findByDate(userId, date);
  });

  ipcMain.handle('schedule:getByDateRange', async (_event, userId: number, startDate: string, endDate: string) => {
    return scheduleRepo.findByDateRange(userId, startDate, endDate);
  });

  // ---- 签到 ----
  ipcMain.handle('streak:get', async (_event, userId: number) => {
    return streakRepo.findByUserId(userId);
  });

  ipcMain.handle('streak:checkIn', async (_event, userId: number) => {
    return streakRepo.checkIn(userId);
  });

  // ---- 日志 ----
  ipcMain.handle('log:upsert', async (_event, data: any) => {
    return logRepo.upsertLog(data);
  });

  ipcMain.handle('log:list', async (_event, userId: number) => {
    return logRepo.findByUserId(userId);
  });

  ipcMain.handle('log:getByDate', async (_event, userId: number, date: string) => {
    return logRepo.findByUserAndDate(userId, date);
  });

  ipcMain.handle('log:getByDateRange', async (_event, userId: number, startDate: string, endDate: string) => {
    return logRepo.findByDateRange(userId, startDate, endDate);
  });

  ipcMain.handle('log:delete', async (_event, id: number) => {
    return logRepo.deleteLog(id);
  });

  // ---- 备份/导入导出 ----
  ipcMain.handle('backup:export', async () => {
    return exportBackup();
  });

  ipcMain.handle('backup:import', async () => {
    return importBackup();
  });

  // ---- 数据迁移 ----
  ipcMain.handle('migration:fromLocalStorage', async () => {
    if (!mainWindow) return { success: false, error: '主窗口未创建' };
    return migrateFromLocalStorage(mainWindow);
  });
}

// ────────────────────────────────────────────
// 应用生命周期
// ────────────────────────────────────────────

app.whenReady().then(async () => {
  // 初始化本地数据库
  try {
    await initDatabase();
    console.log('[App] 本地数据库初始化成功');
  } catch (error) {
    console.error('[App] 本地数据库初始化失败:', error);
  }

  createWindow();
  createMiniAssistantWindow();
  setupTray();
  setupGlobalShortcuts();
  setupIPC();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// 所有窗口关闭时不退出（因为有托盘）
app.on('window-all-closed', () => {
  // macOS 除外
  if (process.platform !== 'darwin') {
    // 如果有托盘，不退出；否则退出
    if (!tray) {
      app.quit();
    }
  }
});

// 应用即将退出时设置标志，允许窗口正常关闭
app.on('before-quit', () => {
  isQuitting = true;
});

// 应用退出前清理
app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (tray) {
    tray.destroy();
    tray = null;
  }
  // 确保迷你窗口正常关闭
  if (miniAssistantWindow && !miniAssistantWindow.isDestroyed()) {
    miniAssistantWindow.destroy();
    miniAssistantWindow = null;
  }
});

// 安全：禁止新窗口创建
app.on('web-contents-created', (_event, contents) => {
  contents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
});

// 应用信息
console.log('ScheduleApp Electron v' + app.getVersion());
console.log('Running in:', isDev ? 'development' : 'production', 'mode');
