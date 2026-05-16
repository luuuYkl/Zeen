/**
 * 任务 Repository
 * 处理任务相关的数据库操作
 */
import { queryAll, queryOne, execute, insert } from '../index';

export interface TaskRow {
  id: number;
  plan_id: number;
  user_id: number;
  title: string;
  start_date: string;
  end_date: string;
  start_time: string | null;
  end_time: string | null;
  status: string;
  note: string | null;
  repeat_type: string;
  repeat_end_date: string | null;
  repeat_group_id: number | null;
  priority: string | null;
  tags: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateTaskInput {
  plan_id: number;
  user_id: number;
  title: string;
  start_date: string;
  end_date: string;
  start_time?: string | null;
  end_time?: string | null;
  status?: string;
  note?: string | null;
  repeat_type?: string;
  repeat_end_date?: string | null;
  repeat_group_id?: number | null;
  priority?: string | null;
  tags?: string | null;
}

export interface UpdateTaskInput {
  title?: string;
  start_date?: string;
  end_date?: string;
  start_time?: string | null;
  end_time?: string | null;
  status?: string;
  note?: string | null;
  repeat_type?: string;
  repeat_end_date?: string | null;
  repeat_group_id?: number | null;
  priority?: string | null;
  tags?: string | null;
}

/**
 * 创建新任务
 */
export function createTask(input: CreateTaskInput): TaskRow {
  const id = insert(
    `INSERT INTO tasks (plan_id, user_id, title, start_date, end_date, start_time, end_time, status, note, repeat_type, repeat_end_date, repeat_group_id, priority, tags)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.plan_id,
      input.user_id,
      input.title,
      input.start_date,
      input.end_date,
      input.start_time ?? null,
      input.end_time ?? null,
      input.status || 'pending',
      input.note ?? null,
      input.repeat_type || 'none',
      input.repeat_end_date ?? null,
      input.repeat_group_id ?? null,
      input.priority ?? 'medium',
      input.tags ?? null,
    ]
  );
  const row = findById(id);
  if (!row) {
    throw new Error(`创建任务后查询失败: id=${id}, title=${input.title}`);
  }
  return row;
}

/**
 * 获取用户的所有任务
 */
export function findAllByUserId(userId: number): TaskRow[] {
  return queryAll(
    'SELECT * FROM tasks WHERE user_id = ? ORDER BY start_date DESC, start_time ASC',
    [userId]
  );
}

/**
 * 按计划 ID 获取任务
 */
export function findByPlanId(planId: number): TaskRow[] {
  return queryAll(
    'SELECT * FROM tasks WHERE plan_id = ? ORDER BY start_date ASC, start_time ASC',
    [planId]
  );
}

/**
 * 按日期范围获取任务
 */
export function findByDateRange(userId: number, startDate: string, endDate: string): TaskRow[] {
  return queryAll(
    `SELECT * FROM tasks
     WHERE user_id = ? AND start_date <= ? AND end_date >= ?
     ORDER BY start_date ASC, start_time ASC`,
    [userId, endDate, startDate]
  );
}

/**
 * 按日期获取任务
 */
export function findByDate(userId: number, date: string): TaskRow[] {
  return queryAll(
    `SELECT * FROM tasks
     WHERE user_id = ? AND start_date <= ? AND end_date >= ?
     ORDER BY start_time ASC`,
    [userId, date, date]
  );
}

/**
 * 根据 ID 查找任务
 */
export function findById(id: number): TaskRow | null {
  return queryOne('SELECT * FROM tasks WHERE id = ?', [id]);
}

/**
 * 更新任务
 */
export function updateTask(id: number, data: UpdateTaskInput): TaskRow | null {
  const sets: string[] = [];
  const params: any[] = [];

  if (data.title !== undefined) { sets.push('title = ?'); params.push(data.title); }
  if (data.start_date !== undefined) { sets.push('start_date = ?'); params.push(data.start_date); }
  if (data.end_date !== undefined) { sets.push('end_date = ?'); params.push(data.end_date); }
  if (data.start_time !== undefined) { sets.push('start_time = ?'); params.push(data.start_time); }
  if (data.end_time !== undefined) { sets.push('end_time = ?'); params.push(data.end_time); }
  if (data.status !== undefined) { sets.push('status = ?'); params.push(data.status); }
  if (data.note !== undefined) { sets.push('note = ?'); params.push(data.note); }
  if (data.repeat_type !== undefined) { sets.push('repeat_type = ?'); params.push(data.repeat_type); }
  if (data.repeat_end_date !== undefined) { sets.push('repeat_end_date = ?'); params.push(data.repeat_end_date); }
  if (data.repeat_group_id !== undefined) { sets.push('repeat_group_id = ?'); params.push(data.repeat_group_id); }
  if (data.priority !== undefined) { sets.push('priority = ?'); params.push(data.priority); }
  if (data.tags !== undefined) { sets.push('tags = ?'); params.push(data.tags); }

  if (sets.length === 0) return findById(id);

  sets.push("updated_at = datetime('now')");
  params.push(id);

  execute(`UPDATE tasks SET ${sets.join(', ')} WHERE id = ?`, params);
  return findById(id);
}

/**
 * 更新任务状态
 */
export function updateTaskStatus(id: number, status: string): TaskRow | null {
  execute(
    "UPDATE tasks SET status = ?, updated_at = datetime('now') WHERE id = ?",
    [status, id]
  );
  return findById(id);
}

/**
 * 删除任务
 */
export function deleteTask(id: number): boolean {
  const affected = execute('DELETE FROM tasks WHERE id = ?', [id]);
  return affected > 0;
}

/**
 * 获取用户任务统计
 */
export function getTaskStats(userId: number): {
  total: number;
  done: number;
  pending: number;
  missed: number;
} {
  const result = queryOne(
    `SELECT
       COUNT(*) as total,
       SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) as done,
       SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
       SUM(CASE WHEN status = 'missed' THEN 1 ELSE 0 END) as missed
     FROM tasks WHERE user_id = ?`,
    [userId]
  );
  return {
    total: result?.total || 0,
    done: result?.done || 0,
    pending: result?.pending || 0,
    missed: result?.missed || 0,
  };
}
