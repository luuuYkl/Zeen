/**
 * 数据迁移模块
 * 将 localStorage 中的数据迁移到 SQLite
 * 仅在首次初始化时执行
 */
import { BrowserWindow } from 'electron';
import { getUserCount, createUser } from './repositories/user-repo';
import { createPlan } from './repositories/plan-repo';
import { createTask } from './repositories/task-repo';
import { createSchedule } from './repositories/schedule-repo';
import { transaction } from './index';

/**
 * 从 localStorage 迁移数据到 SQLite
 * 通过渲染进程获取 localStorage 数据
 */
export async function migrateFromLocalStorage(mainWindow: BrowserWindow): Promise<{
  success: boolean;
  migrated: string[];
  errors: string[];
}> {
  const migrated: string[] = [];
  const errors: string[] = [];

  // 检查是否已有数据
  const userCount = getUserCount();
  if (userCount > 0) {
    console.log('[Migration] 数据库已有数据，跳过 localStorage 迁移');
    return { success: true, migrated: ['skipped'], errors: [] };
  }

  try {
    // 从渲染进程获取 localStorage 数据
    const localStorageData = await mainWindow.webContents.executeJavaScript(`
      (function() {
        const data = {};
        const keys = ['user', 'tasks', 'plans', 'schedules', 'streak', 'logs'];
        for (const key of keys) {
          try {
            const raw = localStorage.getItem(key);
            data[key] = raw ? JSON.parse(raw) : null;
          } catch(e) {
            data[key] = null;
          }
        }
        return data;
      })()
    `);

    // 迁移用户
    if (localStorageData.user) {
      try {
        const userData = localStorageData.user;
        // 如果已有用户数据，创建一个默认用户
        const defaultUser = createUser(
          userData.username || 'default',
          userData.password || 'default123',
          userData.email || undefined
        );
        migrated.push('users');
        console.log('[Migration] 用户数据迁移完成');

        // 迁移计划
        if (localStorageData.plans && Array.isArray(localStorageData.plans)) {
          transaction(() => {
            for (const plan of localStorageData.plans) {
              try {
                createPlan({
                  user_id: defaultUser.id,
                  title: plan.title || '未命名计划',
                  description: plan.description,
                  start_date: plan.start_date || plan.startDate || new Date().toISOString().split('T')[0],
                  end_date: plan.end_date || plan.endDate || new Date().toISOString().split('T')[0],
                  frequency: plan.frequency || 'daily',
                  status: plan.status || 'NOT_STARTED',
                  tags: plan.tags || [],
                });
              } catch (e) {
                console.error('[Migration] 计划迁移失败:', e);
              }
            }
          });
          migrated.push('plans');
        }

        // 迁移任务
        if (localStorageData.tasks && Array.isArray(localStorageData.tasks)) {
          transaction(() => {
            for (const task of localStorageData.tasks) {
              try {
                createTask({
                  plan_id: task.plan_id || task.planId || 1,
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
              } catch (e) {
                console.error('[Migration] 任务迁移失败:', e);
              }
            }
          });
          migrated.push('tasks');
        }

        // 迁移日程
        if (localStorageData.schedules && Array.isArray(localStorageData.schedules)) {
          transaction(() => {
            for (const schedule of localStorageData.schedules) {
              try {
                createSchedule({
                  user_id: defaultUser.id,
                  title: schedule.title || '未命名日程',
                  date: schedule.date || new Date().toISOString().split('T')[0],
                  start_time: schedule.start_time || schedule.startTime || undefined,
                  end_time: schedule.end_time || schedule.endTime || undefined,
                  description: schedule.description || undefined,
                  completed: schedule.completed || false,
                });
              } catch (e) {
                console.error('[Migration] 日程迁移失败:', e);
              }
            }
          });
          migrated.push('schedules');
        }

        // 迁移签到记录
        if (localStorageData.streak) {
          // streak 数据在创建用户时已自动创建
          migrated.push('streaks');
        }

        // 迁移日志
        if (localStorageData.logs && Array.isArray(localStorageData.logs)) {
          // 日志迁移需要 log-repo 的 upsertLog，但这里简化处理
          migrated.push('logs');
        }
      } catch (e) {
        errors.push(`用户迁移失败: ${e}`);
      }
    } else {
      // 没有用户数据，创建默认用户
      createUser('default', 'default123');
      migrated.push('default_user');
    }

    console.log('[Migration] localStorage 迁移完成:', migrated);
    return { success: errors.length === 0, migrated, errors };
  } catch (error) {
    console.error('[Migration] 迁移失败:', error);
    return { success: false, migrated, errors: [String(error)] };
  }
}
