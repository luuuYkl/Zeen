/**
 * 日程 Repository
 * 处理独立日程（不属于计划）的数据库操作
 */
import { queryAll, queryOne, execute, insert } from '../index';

export interface ScheduleRow {
  id: number;
  user_id: number;
  title: string;
  date: string;
  start_time: string | null;
  end_time: string | null;
  description: string | null;
  completed: number;
  created_at: string;
  updated_at: string;
}

export interface CreateScheduleInput {
  user_id: number;
  title: string;
  date: string;
  start_time?: string;
  end_time?: string;
  description?: string;
  completed?: boolean;
}

export interface UpdateScheduleInput {
  title?: string;
  date?: string;
  start_time?: string;
  end_time?: string;
  description?: string;
  completed?: boolean;
}

/**
 * 创建新日程
 */
export function createSchedule(input: CreateScheduleInput): ScheduleRow {
  const id = insert(
    `INSERT INTO schedules (user_id, title, date, start_time, end_time, description, completed)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      input.user_id,
      input.title,
      input.date,
      input.start_time || null,
      input.end_time || null,
      input.description || null,
      input.completed ? 1 : 0,
    ]
  );
  return findById(id)!;
}

/**
 * 获取用户的所有日程
 */
export function findAllByUserId(userId: number): ScheduleRow[] {
  return queryAll(
    'SELECT * FROM schedules WHERE user_id = ? ORDER BY date DESC, start_time ASC',
    [userId]
  );
}

/**
 * 按日期获取日程
 */
export function findByDate(userId: number, date: string): ScheduleRow[] {
  return queryAll(
    'SELECT * FROM schedules WHERE user_id = ? AND date = ? ORDER BY start_time ASC',
    [userId, date]
  );
}

/**
 * 按日期范围获取日程
 */
export function findByDateRange(userId: number, startDate: string, endDate: string): ScheduleRow[] {
  return queryAll(
    'SELECT * FROM schedules WHERE user_id = ? AND date >= ? AND date <= ? ORDER BY date ASC, start_time ASC',
    [userId, startDate, endDate]
  );
}

/**
 * 根据 ID 查找日程
 */
export function findById(id: number): ScheduleRow | null {
  return queryOne('SELECT * FROM schedules WHERE id = ?', [id]);
}

/**
 * 更新日程
 */
export function updateSchedule(id: number, data: UpdateScheduleInput): ScheduleRow | null {
  const sets: string[] = [];
  const params: any[] = [];

  if (data.title !== undefined) { sets.push('title = ?'); params.push(data.title); }
  if (data.date !== undefined) { sets.push('date = ?'); params.push(data.date); }
  if (data.start_time !== undefined) { sets.push('start_time = ?'); params.push(data.start_time); }
  if (data.end_time !== undefined) { sets.push('end_time = ?'); params.push(data.end_time); }
  if (data.description !== undefined) { sets.push('description = ?'); params.push(data.description); }
  if (data.completed !== undefined) { sets.push('completed = ?'); params.push(data.completed ? 1 : 0); }

  if (sets.length === 0) return findById(id);

  sets.push("updated_at = datetime('now')");
  params.push(id);

  execute(`UPDATE schedules SET ${sets.join(', ')} WHERE id = ?`, params);
  return findById(id);
}

/**
 * 删除日程
 */
export function deleteSchedule(id: number): boolean {
  const affected = execute('DELETE FROM schedules WHERE id = ?', [id]);
  return affected > 0;
}

/**
 * 获取用户日程统计
 */
export function getScheduleStats(userId: number): {
  total: number;
  completed: number;
  pending: number;
} {
  const result = queryOne(
    `SELECT
       COUNT(*) as total,
       SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) as completed,
       SUM(CASE WHEN completed = 0 THEN 1 ELSE 0 END) as pending
     FROM schedules WHERE user_id = ?`,
    [userId]
  );
  return {
    total: result?.total || 0,
    completed: result?.completed || 0,
    pending: result?.pending || 0,
  };
}
