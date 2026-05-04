# 代码优化/重构方案

## 发现的问题

### 1. 数据层三层冗余
- `src/services/api.ts` — 旧 Mock/真实后端 API（已标记 deprecated）
- `src/services/database.ts` — Electron IPC 数据库层（重复定义了所有类型）
- `src/services/data-layer.ts` — 统一入口层（运行时动态判断环境）

**问题**：api.ts 和 database.ts 都包含完整的 Mock 实现，data-layer.ts 作为中间层做路由。三层结构复杂且冗余。

### 2. Store 职责重叠
- `src/store/tasks.ts` 和 `src/store/plans.ts` 都管理任务 CRUD
- `src/store/plans.ts` 同时管理计划和任务，职责不单一
- 5 个 store 使用 `await import('@/store/user')` 动态导入获取 userId（循环依赖规避）

### 3. 类型重复定义
- `src/services/api.types.ts` 定义了 User/Plan/Task/Schedule/Streak
- `src/services/database.ts` 重新定义了完全相同的接口

### 4. 废弃代码未清理
- `src/services/api.ts` 标记 deprecated 但仍被测试文件引用
- `src/services/local-storage.ts` 标记 deprecated 但仍被 3 个文件引用

## 实施步骤（按优先级）

### 第一阶段：类型系统统一
1. 移除 `database.ts` 中的重复类型定义，统一使用 `api.types.ts`
2. 确保所有类型字段一致

### 第二阶段：数据层精简
3. 将 `database.ts` 中的 Mock 回退逻辑移除（由 data-layer.ts 统一处理）
4. 清理 `api.ts` 中未被引用的代码

### 第三阶段：Store 优化 ✅
5. [待评估] 消除 `plans.ts` 中的任务管理职责，统一由 `tasks.ts` 管理任务
6. ✅ 创建 `composables/useUserId.ts` 替代各 store 中的动态 import 模式
   - 创建 `src/composables/useUserId.ts` — 提供 `getUserId()` 和 `useUserId()` 两个导出
   - 更新 `store/tasks.ts` — 用 `getUserId()` 替代 `await import('@/store/user')`
   - 更新 `store/plans.ts` — 用 `getUserId()` 替代两处动态 import
   - 更新 `store/schedules.ts` — 用 `getUserId()` 替代动态 import
   - 更新 `store/log.ts` — 用 `getUserId()` 替代动态 import
   - 效果：消除了 5 处动态 import 模式，统一通过 composable 获取 userId

### 第四阶段：废弃代码清理
7. 移除 `local-storage.ts` 中未被引用的导出
8. 更新测试文件引用
