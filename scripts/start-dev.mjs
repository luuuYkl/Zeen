/**
 * Electron 开发环境启动脚本
 *
 * 解决以下问题：
 * 1. 端口冲突：通过 Vite JavaScript API 直接启动，获取实际绑定端口
 * 2. ELECTRON_RUN_AS_NODE：Electron 检查该变量是否存在（而非值是否为 1），
 *    因此必须彻底删除而非设为 0
 * 3. 进程管理：Vite / Electron 任一退出时自动清理另一进程
 */
import { createServer } from 'vite';
import { spawn, execSync } from 'child_process';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import path from 'path';
import waitOn from 'wait-on';

const WAIT_TIMEOUT = 30000;

async function startDev() {
  console.log('[Dev] Starting Vite dev server...');

  const server = await createServer({
    configFile: './vite.config.ts',
    server: {
      port: 5173,
      host: true,
    },
  });

  await server.listen();

  const address = server.httpServer.address();
  const port =
    typeof address === 'string'
      ? parseInt(address.split(':').pop(), 10)
      : address.port;

  console.log(`[Dev] Vite 已启动，实际端口: ${port}`);

  await waitOn({
    resources: [`http://localhost:${port}`],
    timeout: WAIT_TIMEOUT,
  });

  console.log('[Dev] Vite 就绪，启动 Electron...');

  // 编译 Electron TypeScript → JavaScript（确保主进程运行最新代码）
  console.log('[Dev] 编译 Electron TypeScript...');
  try {
    execSync('npx tsc -b tsconfig.electron.json --force', { stdio: 'inherit' });
    console.log('[Dev] Electron TypeScript 编译完成');
  } catch (err) {
    console.error('[Dev] Electron TypeScript 编译失败，请检查 ts 文件错误');
    server.close().then(() => process.exit(1));
    return;
  }

  // 直接获取 electron 可执行文件路径，绕过 .cmd / cli.js 脚本
  const require = createRequire(import.meta.url);
  const electronPath = require('electron');

  console.log(`[Dev] Electron 可执行文件: ${electronPath}`);

  // Electron 检查 ELECTRON_RUN_AS_NODE 的"存在性"而非值。
  // 即使设为 '0'，只要变量存在就会进入 Node 模式。
  // 因此必须彻底从 env 中删除该键。
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  env.NODE_ENV = 'development';

  console.log('[Dev] env.ELECTRON_RUN_AS_NODE 已彻底移除');

  const electron = spawn(electronPath, ['.'], {
    env,
    stdio: 'inherit',
    windowsHide: false,
  });

  electron.on('close', (code) => {
    console.log(`[Dev] Electron 已退出 (code: ${code})，关闭 Vite...`);
    server.close().then(() => process.exit(code ?? 0));
  });

  electron.on('error', (err) => {
    console.error('[Dev] Electron 启动错误:', err);
    server.close().then(() => process.exit(1));
  });

  const shutdown = () => {
    console.log('[Dev] 收到终止信号，关闭所有进程...');
    electron.kill();
    server.close().then(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startDev().catch((err) => {
  console.error('[Dev] 启动失败:', err);
  process.exit(1);
});
