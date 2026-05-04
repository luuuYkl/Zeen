/**
 * 备份与导入导出模块
 * 支持将 SQLite 数据库导出为 JSON 文件，以及从 JSON 文件恢复
 */
import * as fs from 'fs';
import * as path from 'path';
import { dialog, app } from 'electron';
import { getDatabase, transaction, queryAll } from './index';

/**
 * 导出所有数据为 JSON 对象
 */
export function exportAllData(): Record<string, any[]> {
  const db = getDatabase();
  const tables = ['users', 'plans', 'tasks', 'schedules', 'streaks', 'logs'];
  const result: Record<string, any[]> = {};

  for (const table of tables) {
    try {
      result[table] = queryAll(`SELECT * FROM ${table}`);
    } catch {
      result[table] = [];
    }
  }

  return result;
}

/**
 * 从 JSON 对象恢复数据
 */
export function restoreFromData(data: Record<string, any[]>): void {
  const db = getDatabase();

  transaction(() => {
    // 清空所有表（按外键依赖顺序）
    db.run('DELETE FROM logs');
    db.run('DELETE FROM streaks');
    db.run('DELETE FROM schedules');
    db.run('DELETE FROM tasks');
    db.run('DELETE FROM plans');
    db.run('DELETE FROM users');

    // 恢复用户
    if (data.users) {
      for (const user of data.users) {
        db.run(
          'INSERT INTO users (id, username, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
          [user.id, user.username, user.email, user.password_hash, user.created_at, user.updated_at]
        );
      }
    }

    // 恢复计划
    if (data.plans) {
      for (const plan of data.plans) {
        db.run(
          'INSERT INTO plans (id, user_id, title, description, start_date, end_date, frequency, status, tags, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [plan.id, plan.user_id, plan.title, plan.description, plan.start_date, plan.end_date, plan.frequency, plan.status, plan.tags, plan.created_at, plan.updated_at]
        );
      }
    }

    // 恢复任务
    if (data.tasks) {
      for (const task of data.tasks) {
        db.run(
          'INSERT INTO tasks (id, plan_id, user_id, title, start_date, end_date, start_time, end_time, status, note, repeat_type, repeat_end_date, repeat_group_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [task.id, task.plan_id, task.user_id, task.title, task.start_date, task.end_date, task.start_time, task.end_time, task.status, task.note, task.repeat_type, task.repeat_end_date, task.repeat_group_id, task.created_at, task.updated_at]
        );
      }
    }

    // 恢复日程
    if (data.schedules) {
      for (const schedule of data.schedules) {
        db.run(
          'INSERT INTO schedules (id, user_id, title, date, start_time, end_time, description, completed, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [schedule.id, schedule.user_id, schedule.title, schedule.date, schedule.start_time, schedule.end_time, schedule.description, schedule.completed, schedule.created_at, schedule.updated_at]
        );
      }
    }

    // 恢复签到
    if (data.streaks) {
      for (const streak of data.streaks) {
        db.run(
          'INSERT INTO streaks (id, user_id, current_streak, longest_streak, last_checkin, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [streak.id, streak.user_id, streak.current_streak, streak.longest_streak, streak.last_checkin, streak.created_at, streak.updated_at]
        );
      }
    }

    // 恢复日志
    if (data.logs) {
      for (const log of data.logs) {
        db.run(
          'INSERT INTO logs (id, user_id, date, content, tasks_done, tasks_total, schedules_done, schedules_total, mood, work_hours, highlight, efficiency_periods, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [log.id, log.user_id, log.date, log.content, log.tasks_done, log.tasks_total, log.schedules_done, log.schedules_total, log.mood, log.work_hours, log.highlight, log.efficiency_periods, log.created_at, log.updated_at]
        );
      }
    }
  });
}

/**
 * 导出备份（弹出保存对话框）
 */
export async function exportBackup(): Promise<{ success: boolean; filePath?: string; error?: string }> {
  try {
    const result = await dialog.showSaveDialog({
      title: '导出数据备份',
      defaultPath: path.join(app.getPath('documents'), `schedule-backup-${new Date().toISOString().split('T')[0]}.json`),
      filters: [
        { name: '备份文件', extensions: ['json'] },
        { name: '所有文件', extensions: ['*'] },
      ],
    });

    if (result.canceled || !result.filePath) {
      return { success: false, error: '用户取消' };
    }

    const data = exportAllData();
    const backupData = {
      version: 1,
      exportedAt: new Date().toISOString(),
      appName: '智远日程',
      data,
    };

    fs.writeFileSync(result.filePath, JSON.stringify(backupData, null, 2), 'utf-8');
    return { success: true, filePath: result.filePath };
  } catch (error) {
    return { success: false, error: String(error) };
  }
}

/**
 * 导入备份（弹出打开对话框）
 */
export async function importBackup(): Promise<{ success: boolean; error?: string }> {
  try {
    const result = await dialog.showOpenDialog({
      title: '导入数据备份',
      filters: [
        { name: '备份文件', extensions: ['json'] },
        { name: '所有文件', extensions: ['*'] },
      ],
      properties: ['openFile'],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { success: false, error: '用户取消' };
    }

    const filePath = result.filePaths[0];
    const raw = fs.readFileSync(filePath, 'utf-8');
    const backupData = JSON.parse(raw);

    // 验证备份文件格式
    if (!backupData.data || !backupData.version) {
      return { success: false, error: '无效的备份文件格式' };
    }

    restoreFromData(backupData.data);
    return { success: true };
  } catch (error) {
    return { success: false, error: String(error) };
  }
}

/**
 * 获取备份目录路径
 */
export function getBackupDir(): string {
  const backupDir = path.join(app.getPath('userData'), 'backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }
  return backupDir;
}
