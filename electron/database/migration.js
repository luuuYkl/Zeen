"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.migrateFromLocalStorage = migrateFromLocalStorage;
const user_repo_1 = require("./repositories/user-repo");
const plan_repo_1 = require("./repositories/plan-repo");
const task_repo_1 = require("./repositories/task-repo");
const schedule_repo_1 = require("./repositories/schedule-repo");
const log_repo_1 = require("./repositories/log-repo");
const index_1 = require("./index");
/**
 * 从 localStorage 迁移数据到 SQLite
 * 通过渲染进程获取 localStorage 数据
 */
async function migrateFromLocalStorage(mainWindow) {
    const migrated = [];
    const errors = [];
    // 检查是否已有数据
    const userCount = (0, user_repo_1.getUserCount)();
    if (userCount > 0) {
        console.log('[Migration] 数据库已有数据，跳过 localStorage 迁移');
        return { success: true, migrated: ['skipped'], errors: [] };
    }
    try {
        // 从渲染进程获取 localStorage 数据
        // 尝试多种可能的键名（带前缀和不带前缀）
        const localStorageData = await mainWindow.webContents.executeJavaScript(`
      (function() {
        const data = {};
        // 尝试带 scheduleapp_ 前缀的键名（新版）
        const prefixedKeys = ['scheduleapp_users', 'scheduleapp_tasks', 'scheduleapp_plans', 'scheduleapp_schedules', 'scheduleapp_streaks', 'scheduleapp_logs'];
        // 尝试不带前缀的键名（旧版）
        const bareKeys = ['user', 'tasks', 'plans', 'schedules', 'streak', 'logs'];

        for (const key of prefixedKeys) {
          try {
            const raw = localStorage.getItem(key);
            if (raw) {
              const parsed = JSON.parse(raw);
              // 新版包装格式：{ version, data, updatedAt }
              if (parsed && parsed.data !== undefined) {
                data[key.replace('scheduleapp_', '')] = parsed.data;
              } else {
                data[key.replace('scheduleapp_', '')] = parsed;
              }
            }
          } catch(e) {
            // 忽略解析错误
          }
        }

        // 如果带前缀的没找到，尝试旧版裸键
        for (const key of bareKeys) {
          if (data[key] !== undefined) continue; // 已通过前缀找到
          try {
            const raw = localStorage.getItem(key);
            if (raw) {
              const parsed = JSON.parse(raw);
              // 新版包装格式
              if (parsed && parsed.data !== undefined) {
                data[key] = parsed.data;
              } else {
                data[key] = parsed;
              }
            }
          } catch(e) {
            data[key] = null;
          }
        }

        return data;
      })()
    `);
        // 迁移用户
        // 兼容 scheduleapp_users（解析到 data.users）和旧版 user（解析到 data.user）
        const userData = localStorageData.users || localStorageData.user;
        if (userData) {
            try {
                // 兼容 user 可能是数组或对象
                const userObj = Array.isArray(userData) ? userData[0] : userData;
                const defaultUser = (0, user_repo_1.createUser)(userObj.username || 'default', userObj.password || 'default123', userObj.email || undefined);
                migrated.push('users');
                console.log('[Migration] 用户数据迁移完成');
                // 建立旧 plan_id → 新 plan_id 的映射表
                const planIdMap = new Map();
                // 迁移计划
                if (localStorageData.plans && Array.isArray(localStorageData.plans)) {
                    (0, index_1.transaction)(() => {
                        for (const plan of localStorageData.plans) {
                            try {
                                const oldId = plan.id || plan.planId;
                                const newPlan = (0, plan_repo_1.createPlan)({
                                    user_id: defaultUser.id,
                                    title: plan.title || '未命名计划',
                                    description: plan.description,
                                    start_date: plan.start_date || plan.startDate || new Date().toISOString().split('T')[0],
                                    end_date: plan.end_date || plan.endDate || new Date().toISOString().split('T')[0],
                                    frequency: plan.frequency || 'daily',
                                    status: plan.status || 'NOT_STARTED',
                                    tags: plan.tags || [],
                                });
                                // 记录旧 ID → 新 ID 映射
                                if (oldId != null) {
                                    planIdMap.set(oldId, newPlan.id);
                                }
                            }
                            catch (e) {
                                errors.push(`计划迁移失败: ${e}`);
                            }
                        }
                    });
                    migrated.push('plans');
                }
                // 迁移任务
                if (localStorageData.tasks && Array.isArray(localStorageData.tasks)) {
                    (0, index_1.transaction)(() => {
                        for (const task of localStorageData.tasks) {
                            try {
                                // 通过映射表查找正确的 plan_id
                                const oldPlanId = task.plan_id || task.planId;
                                let resolvedPlanId;
                                if (oldPlanId != null && planIdMap.has(oldPlanId)) {
                                    resolvedPlanId = planIdMap.get(oldPlanId);
                                }
                                else if (planIdMap.size > 0) {
                                    // 使用第一个可用的 plan_id
                                    const firstPlanId = planIdMap.values().next().value;
                                    if (firstPlanId == null) {
                                        errors.push(`任务 "${task.title}" 无法迁移：没有可用的计划`);
                                        continue;
                                    }
                                    resolvedPlanId = firstPlanId;
                                    errors.push(`任务 "${task.title}" 的 plan_id(${oldPlanId}) 未找到映射，使用默认 plan_id(${resolvedPlanId})`);
                                }
                                else {
                                    // 没有计划，跳过任务迁移
                                    errors.push(`任务 "${task.title}" 无法迁移：没有可用的计划`);
                                    continue;
                                }
                                (0, task_repo_1.createTask)({
                                    plan_id: resolvedPlanId,
                                    user_id: defaultUser.id,
                                    title: task.title || '未命名任务',
                                    start_date: task.start_date || task.startDate || new Date().toISOString().split('T')[0],
                                    end_date: task.end_date || task.endDate || new Date().toISOString().split('T')[0],
                                    start_time: task.start_time || task.startTime || null,
                                    end_time: task.end_time || task.endTime || null,
                                    status: task.status || 'pending',
                                    note: task.note || null,
                                    repeat_type: task.repeat_type || task.repeatType || 'none',
                                    repeat_end_date: task.repeat_end_date || task.repeatEndDate || null,
                                    repeat_group_id: task.repeat_group_id || task.repeatGroupId || null,
                                });
                            }
                            catch (e) {
                                errors.push(`任务迁移失败: ${e}`);
                            }
                        }
                    });
                    migrated.push('tasks');
                }
                // 迁移日程
                if (localStorageData.schedules && Array.isArray(localStorageData.schedules)) {
                    (0, index_1.transaction)(() => {
                        for (const schedule of localStorageData.schedules) {
                            try {
                                (0, schedule_repo_1.createSchedule)({
                                    user_id: defaultUser.id,
                                    title: schedule.title || '未命名日程',
                                    date: schedule.date || new Date().toISOString().split('T')[0],
                                    start_time: schedule.start_time || schedule.startTime || undefined,
                                    end_time: schedule.end_time || schedule.endTime || undefined,
                                    description: schedule.description || undefined,
                                    completed: schedule.completed || false,
                                });
                            }
                            catch (e) {
                                errors.push(`日程迁移失败: ${e}`);
                            }
                        }
                    });
                    migrated.push('schedules');
                }
                // 迁移签到记录
                // 兼容 scheduleapp_streaks（解析到 data.streaks）和旧版 streak（解析到 data.streak）
                if (localStorageData.streaks || localStorageData.streak) {
                    // streak 数据在创建用户时已自动创建
                    migrated.push('streaks');
                }
                // 迁移日志
                if (localStorageData.logs && Array.isArray(localStorageData.logs)) {
                    (0, index_1.transaction)(() => {
                        for (const log of localStorageData.logs) {
                            try {
                                (0, log_repo_1.upsertLog)({
                                    user_id: defaultUser.id,
                                    date: log.date || new Date().toISOString().split('T')[0],
                                    content: log.content || '',
                                    tasks_done: log.tasks_done ?? 0,
                                    tasks_total: log.tasks_total ?? 0,
                                    schedules_done: log.schedules_done ?? 0,
                                    schedules_total: log.schedules_total ?? 0,
                                    mood: log.mood || null,
                                    work_hours: log.work_hours ?? null,
                                    highlight: log.highlight || null,
                                    efficiency_periods: log.efficiency_periods || null,
                                });
                            }
                            catch (e) {
                                errors.push(`日志迁移失败: ${e}`);
                            }
                        }
                    });
                    migrated.push('logs');
                }
            }
            catch (e) {
                errors.push(`用户迁移失败: ${e}`);
            }
        }
        else {
            // 没有用户数据，创建默认用户
            (0, user_repo_1.createUser)('default', 'default123');
            migrated.push('default_user');
        }
        console.log('[Migration] localStorage 迁移完成:', migrated);
        if (errors.length > 0) {
            console.warn('[Migration] 迁移过程中出现以下错误:', errors);
        }
        return { success: errors.length === 0, migrated, errors };
    }
    catch (error) {
        console.error('[Migration] 迁移失败:', error);
        return { success: false, migrated, errors: [String(error)] };
    }
}
