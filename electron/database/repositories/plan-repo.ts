/**
 * 计划 Repository
 * 处理计划相关的数据库操作
 */
import { queryAll, queryOne, execute, insert } from '../index';

export interface PlanRow {
  id: number;
  user_id: number;
  title: string;
  description: string | null;
  start_date: string;
  end_date: string;
  frequency: string;
  status: string;
  tags: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * 创建新计划
 */
export function createPlan(plan: {
  user_id: number;
  title: string;
  description?: string;
  start_date: string;
  end_date: string;
  frequency?: string;
  status?: string;
  tags?: string[];
}): PlanRow {
  if (plan.user_id == null || plan.user_id <= 0) {
    throw new Error("创建计划失败：缺少有效的 user_id");
  }
  const id = insert(
    `INSERT INTO plans (user_id, title, description, start_date, end_date, frequency, status, tags)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      plan.user_id,
      plan.title,
      plan.description || null,
      plan.start_date,
      plan.end_date,
      plan.frequency || 'daily',
      plan.status || 'NOT_STARTED',
      plan.tags ? JSON.stringify(plan.tags) : null,
    ]
  );
  const created = findById(id);
  if (!created) {
    console.error(`[plan-repo] createPlan 插入后回查失败 | id=${id} | user_id=${plan.user_id} title="${plan.title}"`);
    throw new Error(`创建计划失败：插入后无法回查 id=${id}`);
  }
  return created;
}

/**
 * 获取用户的所有计划
 */
export function findAllByUserId(userId: number): PlanRow[] {
  return queryAll(
    'SELECT * FROM plans WHERE user_id = ? ORDER BY start_date DESC',
    [userId]
  );
}

/**
 * 根据 ID 查找计划
 */
export function findById(id: number): PlanRow | null {
  return queryOne('SELECT * FROM plans WHERE id = ?', [id]);
}

/**
 * 更新计划
 */
export function updatePlan(id: number, data: {
  title?: string;
  description?: string;
  start_date?: string;
  end_date?: string;
  frequency?: string;
  status?: string;
  tags?: string[];
}): PlanRow | null {
  const sets: string[] = [];
  const params: any[] = [];

  if (data.title !== undefined) { sets.push('title = ?'); params.push(data.title); }
  if (data.description !== undefined) { sets.push('description = ?'); params.push(data.description); }
  if (data.start_date !== undefined) { sets.push('start_date = ?'); params.push(data.start_date); }
  if (data.end_date !== undefined) { sets.push('end_date = ?'); params.push(data.end_date); }
  if (data.frequency !== undefined) { sets.push('frequency = ?'); params.push(data.frequency); }
  if (data.status !== undefined) { sets.push('status = ?'); params.push(data.status); }
  if (data.tags !== undefined) { sets.push('tags = ?'); params.push(JSON.stringify(data.tags)); }

  if (sets.length === 0) return findById(id);

  sets.push("updated_at = datetime('now')");
  params.push(id);

  execute(
    `UPDATE plans SET ${sets.join(', ')} WHERE id = ?`,
    params
  );

  return findById(id);
}

/**
 * 删除计划（级联删除关联任务）
 */
export function deletePlan(id: number): boolean {
  // 先删除关联任务
  execute('DELETE FROM tasks WHERE plan_id = ?', [id]);
  // 再删除计划
  const affected = execute('DELETE FROM plans WHERE id = ?', [id]);
  return affected > 0;
}

/**
 * 获取用户计划总数
 */
export function getPlanCount(userId: number): number {
  const result = queryOne('SELECT COUNT(*) as count FROM plans WHERE user_id = ?', [userId]);
  return result ? result.count : 0;
}
