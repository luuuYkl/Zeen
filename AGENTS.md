# ScheduleApp Agent 指南

## 项目概述

**ScheduleApp（智远日程）** 是一款移动优先的日程与任务管理应用，支持 AI 智能优化，帮助用户高效管理日常事务。

- **应用名称**：智远日程
- **目标平台**：Web（移动优先）+ Electron 桌面端
- **当前阶段**：活跃开发中

---

## 技术栈

| 类别 | 技术 |
|------|------|
| 前端框架 | Vue 3 (`<script setup>`) + TypeScript |
| 构建工具 | Vite 7 |
| UI 组件库 | Arco Design Web Vue |
| 状态管理 | Pinia |
| 路由 | Vue Router 4 |
| 单元测试 | Vitest + @vue/test-utils |
| HTTP 客户端 | Axios |
| 桌面端 | Electron 33 + electron-builder |
| 代码保护 | bytenode + javascript-obfuscator |

---

## 项目结构

```
ScheduleApp/
├── src/
│   ├── assets/          # 静态资源（图片、字体等）
│   ├── components/      # 组件（按功能模块分组）
│   │   ├── calendar/    # 日历相关组件
│   │   ├── common/      # 通用基础组件
│   │   ├── focus/       # 专注模式组件
│   │   ├── home/        # 首页组件
│   │   ├── log/         # 日志组件
│   │   ├── plan/        # 计划组件
│   │   ├── schedule/    # 日程组件
│   │   └── task/        # 任务组件
│   ├── composables/     # Vue 组合式函数（复用逻辑）
│   ├── pages/           # 页面级组件（与路由对应）
│   │   ├── Auth/        # 认证页面
│   │   ├── Calendar/    # 日历页面
│   │   ├── Focus/       # 专注页面
│   │   ├── Home/        # 首页
│   │   ├── Log/         # 日志页面
│   │   ├── Plan/        # 计划页面
│   │   ├── Schedule/    # 日程页面
│   │   ├── Task/        # 任务页面
│   │   ├── Test/        # 测试页面
│   │   └── User/        # 用户页面
│   ├── router/          # Vue Router 配置
│   ├── services/        # API 服务层（含 __tests__）
│   ├── store/           # Pinia Store（含 __tests__）
│   ├── styles/          # 全局样式、主题变量
│   ├── utils/           # 工具函数
│   ├── App.vue          # 根组件
│   ├── config.ts        # 全局配置文件（Mock/API 切换、AI 配置）
│   └── main.ts          # 入口文件
├── server/              # 后端服务（独立 Node.js 项目）
│   ├── src/
│   ├── migrations/      # 数据库迁移
│   ├── package.json
│   └── tsconfig.json
├── electron/            # Electron 桌面端代码
│   ├── main.ts          # 主进程
│   ├── preload.ts       # 预加载脚本
│   └── electron.d.ts    # 类型声明
├── docs/                # 项目文档
├── public/              # 静态公共资源
├── scripts/             # 构建脚本（含字节码编译）
├── deploy/              # 部署配置
└── dist/                # 构建输出目录
```

---

## 开发命令

```bash
# 开发服务器
npm run dev

# 构建生产版
npm run build

# 预览生产构建
npm run preview

# 运行单元测试
npm run test
npm run test:ui       # Vitest UI 模式
npm run coverage      # 测试覆盖率报告

# Electron 桌面端
npm run electron:dev       # Electron 开发模式
npm run electron:build     # 构建 Electron（全平台）
npm run electron:build:win # 构建 Windows 版

# 代码保护构建（生产发布用）
npm run build:protected    # 构建 + 字节码编译 + 混淆 + 打包
```

---

## 核心配置

### 全局配置 `src/config.ts`

```typescript
// Mock / 真实 API 切换
USE_MOCK: true              // true=本地Mock, false=真实后端

// API 地址
API_BASE_URL: "http://localhost:3000/api"

// AI 功能配置
AI_ENABLED: true
AI_API_KEY: ""              // OpenAI/DeepSeek API Key
AI_API_BASE_URL: "https://api.deepseek.com/v1"
AI_MODEL: "deepseek-chat"
```

### 环境变量 `.env.local`

```bash
VITE_API_BASE_URL=http://localhost:3000/api
VITE_APP_NAME=智远日程
VITE_DEBUG_MODE=true
VITE_AI_ENABLED=true
VITE_OPENAI_API_KEY=your_api_key_here
VITE_AI_API_BASE_URL=https://api.deepseek.com/v1
VITE_AI_MODEL=deepseek-chat
```

---

## 开发规范

### Vue 单文件组件
- 使用 **`<script setup>`** 语法
- 组件名使用 PascalCase
- 页面组件放在 `src/pages/` 下，按模块分子目录
- 可复用组件放在 `src/components/` 下，按模块分组

### TypeScript
- 所有新代码必须使用 TypeScript
- 类型定义优先使用接口（interface）
- 避免使用 `any`，必要时使用 `unknown`

### 状态管理
- 使用 Pinia 进行全局状态管理
- Store 按模块拆分（如 `useTaskStore`、`useUserStore`）
- 优先使用组合式 API（composables）封装可复用逻辑

### 样式
- 使用 Arco Design 组件库主题系统
- 全局样式在 `src/styles/` 中维护
- 支持深色模式切换（配置在 `src/config.ts` 中）

### API 服务
- 所有 HTTP 请求统一封装在 `src/services/` 中
- 支持 Mock / 真实 API 无缝切换（通过 `src/config.ts`）
- 使用 Axios 拦截器处理认证、错误等

---

## 测试规范

- 单元测试使用 **Vitest** + **@vue/test-utils**
- 测试文件放在 `__tests__` 目录中（如 `src/services/__tests__/`）
- 组件测试优先测试交互行为，而非实现细节

---

## 代码保护与构建

项目支持生产环境代码保护：

1. **JavaScript 混淆**：使用 `javascript-obfuscator` + `vite-plugin-javascript-obfuscator`
2. **字节码编译**：使用 `bytenode` 将主进程代码编译为字节码
3. **构建流程**：`npm run build:protected`

> ⚠️ 修改构建配置时，请同步更新 `scripts/compile-bytecode.js` 和 `electron-builder.yml`

---

## 后端服务

后端代码位于 `server/` 目录，是一个独立的 Node.js/TypeScript 项目：

```bash
cd server
npm install
npm run dev    # 启动后端开发服务器
```

- 数据库迁移文件在 `server/migrations/`
- 后端环境变量参考 `server/.env.example`

---

## 文档目录

项目文档集中在 `docs/` 目录：

| 文档 | 说明 |
|------|------|
| `AI功能优化指导方案.md` | AI 功能实现指南 |
| `FAB优化实施报告.md` | 悬浮按钮优化方案 |
| `UI_AESTHETIC_MASTER_PLAN.md` | UI 美学总体规划 |
| `TASK_DATE_RANGE_MIGRATION_GUIDE.md` | 任务日期范围迁移指南 |
| `CODE_PROTECTION_GUIDE.md` | 代码保护实施指南 |
| `ISSUE_REPAIR_MAINTENANCE.md` | 问题修复与维护记录 |
| `PROJECT_OPTIMIZATION_OVERVIEW.md` | 项目优化总览 |

---

## Agent 注意事项

1. **Mock 优先**：默认 `USE_MOCK: true`，修改 API 相关代码时需同时更新 Mock 数据和真实服务层
2. **AI 功能**：涉及 AI 的改动需检查 `src/config.ts` 中的 AI 配置和环境变量
3. **Electron 兼容性**：修改全局对象或 DOM API 时，需考虑 Electron 环境
4. **代码保护**：生产构建涉及混淆和字节码编译，修改构建流程后需验证 `build:protected` 是否正常
5. **国际化**：当前为中文应用，UI 文本保持中文
