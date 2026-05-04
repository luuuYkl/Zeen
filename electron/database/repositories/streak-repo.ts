/**
 * 签到 Repository
 * 处理连续签到相关的数据库操作
 */
import { queryOne, execute, insert } from '../index';

export interface StreakRow {
  id: number;
  user_id: number;
  current_streak: number;
  longest_streak: number;
  last_checkin: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * 根据用户 ID 查找签到记录
 */
export function findByUserId(userId: number): StreakRow | null {
  return queryOne('SELECT * FROM streaks WHERE user_id = ?', [userId]);
}

/**
 * 执行签到
 * 自动处理连续/断签逻辑
 */
export function checkIn(userId: number): StreakRow | null {
  const streak = findByUserId(userId);
  if (!streak) return null;

  const today = new Date().toISOString().split('T')[0];

  // 如果今天已经打卡，直接返回
  if (streak.last_checkin === today) return streak;

  // 计算昨天日期
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = yesterdayDate.toISOString().split('T')[0];

  let newCurrentStreak: number;
  if (!streak.last_checkin || streak.last_checkin === yesterday) {
    // 首次打卡 或 昨天打卡了，连续累加
    newCurrentStreak = streak.current_streak + 1;
  } else {
    // 断签了，重新从1开始
    newCurrentStreak = 1;
  }

  const newLongestStreak = Math.max(newCurrentStreak, streak.longest_streak);

  execute(
    `UPDATE streaks
     SET current_streak = ?, longest_streak = ?, last_checkin = ?, updated_at = datetime('now')
     WHERE user_id = ?`,
    [newCurrentStreak, newLongestStreak, today, userId]
  );

  return findByUserId(userId);
}

/**
 * 创建签到记录（用户注册时自动调用）
 */
export function createStreak(userId: number): StreakRow {
  const id = insert(
    'INSERT INTO streaks (user_id, current_streak, longest_streak) VALUES (?, 0, 0)',
    [userId]
  );
  return queryOne('SELECT * FROM streaks WHERE id = ?', [id])!;
}

/**
 * 重置签到记录
 */
export function resetStreak(userId: number): boolean {
  const affected = execute(
    `UPDATE streaks
     SET current_streak = 0, last_checkin = NULL, updated_at = datetime('now')
     WHERE user_id = ?`,
    [userId]
  );
  return affected > 0;
}
