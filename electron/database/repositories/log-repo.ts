/**
 * 日志 Repository
 * 处理 AI 生成的每日总结日志的数据库操作
 */
import { queryAll, queryOne, execute, insert } from '../index';

export interface LogRow {
  id: number;
  user_id: number;
  date: string;
  content: string;
  tasks_done: number;
  tasks_total: number;
  schedules_done: number;
  schedules_total: number;
  mood: string | null;
  work_hours: number | null;
  highlight: string | null;
  efficiency_periods: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateLogInput {
  user_id: number;
  date: string;
  content: string;
  tasks_done?: number;
  tasks_total?: number;
  schedules_done?: number;
  schedules_total?: number;
  mood?: string;
  work_hours?: number;
  highlight?: string;
  efficiency_periods?: string;
}

/**
 * 创建或更新日志（按用户+日期唯一）
 */
export function upsertLog(input: CreateLogInput): LogRow {
  const existing = findByUserAndDate(input.user_id, input.date);

  if (existing) {
    execute(
      `UPDATE logs SET
        content = ?, tasks_done = ?, tasks_total = ?,
        schedules_done = ?, schedules_total = ?,
        mood = ?, work_hours = ?, highlight = ?,
        efficiency_periods = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [
        input.content,
        input.tasks_done ?? existing.tasks_done,
        input.tasks_total ?? existing.tasks_total,
        input.schedules_done ?? existing.schedules_done,
        input.schedules_total ?? existing.schedules_total,
        input.mood ?? existing.mood,
        input.work_hours ?? existing.work_hours,
        input.highlight ?? existing.highlight,
        input.efficiency_periods ?? existing.efficiency_periods,
        existing.id,
      ]
    );
    return findByUserAndDate(input.user_id, input.date)!;
  }

  const id = insert(
    `INSERT INTO logs (user_id, date, content, tasks_done, tasks_total, schedules_done, schedules_total, mood, work_hours, highlight, efficiency_periods)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.user_id,
      input.date,
      input.content,
      input.tasks_done ?? 0,
      input.tasks_total ?? 0,
      input.schedules_done ?? 0,
      input.schedules_total ?? 0,
      input.mood ?? null,
      input.work_hours ?? null,
      input.highlight ?? null,
      input.efficiency_periods ?? null,
    ]
  );
  return findById(id)!;
}

/**
 * 获取用户的所有日志
 */
export function findByUserId(userId: number): LogRow[] {
  return queryAll(
    'SELECT * FROM logs WHERE user_id = ? ORDER BY date DESC',
    [userId]
  );
}

/**
 * 按日期范围获取日志
 */
export function findByDateRange(userId: number, startDate: string, endDate: string): LogRow[] {
  return queryAll(
    'SELECT * FROM logs WHERE user_id = ? AND date >= ? AND date <= ? ORDER BY date DESC',
    [userId, startDate, endDate]
  );
}

/**
 * 按用户和日期查找日志
 */
export function findByUserAndDate(userId: number, date: string): LogRow | null {
  return queryOne(
    'SELECT * FROM logs WHERE user_id = ? AND date = ?',
    [userId, date]
  );
}

/**
 * 根据 ID 查找日志
 */
export function findById(id: number): LogRow | null {
  return queryOne('SELECT * FROM logs WHERE id = ?', [id]);
}

/**
 * 删除日志
 */
export function deleteLog(id: number): boolean {
  const affected = execute('DELETE FROM logs WHERE id = ?', [id]);
  return affected > 0;
}

/**
 * 获取用户日志统计
 */
export function getLogStats(userId: number): {
  total: number;
  hasMood: number;
} {
  const result = queryOne(
    `SELECT
       COUNT(*) as total,
       SUM(CASE WHEN mood IS NOT NULL THEN 1 ELSE 0 END) as hasMood
     FROM logs WHERE user_id = ?`,
    [userId]
  );
  return {
    total: result?.total || 0,
    hasMood: result?.hasMood || 0,
  };
}
