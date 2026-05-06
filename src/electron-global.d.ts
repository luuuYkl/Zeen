/**
 * Electron 全局类型声明
 * 供渲染进程识别 window.electronAPI
 */

export interface ElectronAPI {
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
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

export {};
