/**
 * Electron 类型定义
 */

declare module 'electron' {
  import { Component } from 'vue';

  interface BrowserWindow {
    loadURL(url: string): Promise<void>;
    loadFile(path: string): Promise<void>;
    webContents: {
      openDevTools(): void;
      setWindowOpenHandler(handler: (details: { url: string }) => { action: string }): void;
      on(event: string, listener: (...args: any[]) => void): void;
      send(channel: string, ...args: any[]): void;
      executeJavaScript(code: string, userGesture?: boolean): Promise<any>;
    };
    once(event: string, listener: () => void): void;
    show(): void;
    hide(): void;
    focus(): void;
    isVisible(): boolean;
    isMinimized(): boolean;
    on(event: string, listener: (...args: any[]) => void): void;
    close(): void;
    destroy(): void;
  }

  interface App {
    whenReady(): Promise<void>;
    on(event: string, listener: (...args: any[]) => void): void;
    quit(): void;
    isPackaged: boolean;
    getVersion(): string;
    getPath(name: string): string;
  }

  interface IpcMain {
    handle(channel: string, listener: (event: any, ...args: any[]) => Promise<any> | any): void;
    on(channel: string, listener: (event: any, ...args: any[]) => void): void;
  }

  interface IpcRenderer {
    invoke(channel: string, ...args: any[]): Promise<any>;
    on(channel: string, listener: (event: any, ...args: any[]) => void): void;
    send(channel: string, ...args: any[]): void;
  }

  interface ContextBridge {
    exposeInMainWorld(apiKey: string, api: any): void;
  }

  interface Shell {
    openExternal(url: string): Promise<void>;
  }

  interface Tray {
    setToolTip(tip: string): void;
    setContextMenu(menu: Menu): void;
    on(event: string, listener: (...args: any[]) => void): void;
  }

  interface Menu {
    static buildFromTemplate(template: any[]): Menu;
  }

  interface GlobalShortcut {
    register(accelerator: string, callback: () => void): boolean;
    unregisterAll(): void;
  }

  interface Notification {
    static isSupported(): boolean;
    constructor(options: { title?: string; body?: string; icon?: string; silent?: boolean }): Notification;
    on(event: string, listener: (...args: any[]) => void): void;
    show(): void;
  }

  interface NativeImage {
    static createFromPath(path: string): NativeImage;
    static createFromBuffer(buffer: Buffer): NativeImage;
    static createEmpty(): NativeImage;
  }

  interface Screen {
    getPrimaryDisplay(): { workAreaSize: { width: number; height: number } };
  }

  export const app: App;
  export const ipcMain: IpcMain;
  export const ipcRenderer: IpcRenderer;
  export const contextBridge: ContextBridge;
  export const shell: Shell;
  export const Tray: new (image: NativeImage) => Tray;
  export const Menu: typeof Menu;
  export const globalShortcut: GlobalShortcut;
  export const Notification: typeof Notification;
  export const nativeImage: typeof NativeImage;
  export const screen: Screen;

  export function BrowserWindow(options: {
    width: number;
    height: number;
    minWidth?: number;
    minHeight?: number;
    title?: string;
    icon?: string;
    webPreferences?: {
      nodeIntegration?: boolean;
      contextIsolation?: boolean;
      preload?: string;
      webSecurity?: boolean;
      devTools?: boolean;
    };
    x?: number;
    y?: number;
    frame?: boolean;
    transparent?: boolean;
    hasShadow?: boolean;
    resizable?: boolean;
    backgroundColor?: string;
    show?: boolean;
    alwaysOnTop?: boolean;
    skipTaskbar?: boolean;
  }): BrowserWindow;
}

// 全局类型扩展
declare global {
  interface Window {
    electronAPI?: {
      platform: string;
      secureStorage: {
        get: (key: string) => Promise<string | null>;
        set: (key: string, value: string) => Promise<boolean>;
      };
      app: {
        getVersion: () => Promise<string>;
        getPath: (name: string) => Promise<string>;
      };
      system: {
        isElectron: boolean;
        isDev: boolean;
      };
      user: {
        setLoginState: (loggedIn: boolean) => Promise<void>;
      };
      assistant: {
        toggle: () => Promise<boolean>;
        show: () => Promise<boolean>;
        hide: () => Promise<boolean>;
        notify: (options: { title: string; body: string }) => Promise<boolean>;
        isVisible: () => Promise<boolean>;
      };
      miniAssistant: {
        dragStart: (startX: number, startY: number) => Promise<void>;
        dragEnd: () => Promise<void>;
        snap: () => Promise<void>;
      };
      mainWindow: {
        isMinimized: () => Promise<boolean>;
      };
      onRequireLogin: (callback: (event: any, data: any) => void) => void;
      offRequireLogin: (callback: (event: any, data: any) => void) => void;
    };
  }
}

export {};
