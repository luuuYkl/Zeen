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
} from 'electron';
import * as path from 'path';
import * as fs from 'fs';

// 判断是否为开发模式
const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

// 判断是否使用字节码
const useBytecode = app.isPackaged;

// 全局窗口引用（防止被垃圾回收）
let mainWindow: BrowserWindow | null = null;
let assistantWindow: BrowserWindow | null = null;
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
// AI助手独立窗口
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
    assistantWindow.show();
    assistantWindow.focus();
    return assistantWindow;
  }

  assistantWindow = new BrowserWindow({
    width: 400,
    height: 600,
    minWidth: 320,
    minHeight: 480,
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
}

// ────────────────────────────────────────────
// 应用生命周期
// ────────────────────────────────────────────

app.whenReady().then(() => {
  createWindow();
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
