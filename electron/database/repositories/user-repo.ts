/**
 * 用户 Repository
 * 处理用户相关的数据库操作
 */
import { queryAll, queryOne, execute, insert, transaction } from '../index';
import * as bcrypt from 'bcryptjs';

const SALT_ROUNDS = 10;

export interface UserRow {
  id: number;
  username: string;
  email: string | null;
  password_hash: string;
  created_at: string;
  updated_at: string;
}

export interface UserPublic {
  id: number;
  username: string;
  email: string | null;
}

/**
 * 创建新用户（密码自动哈希）
 */
export function createUser(username: string, password: string, email?: string): UserPublic {
  const passwordHash = bcrypt.hashSync(password, SALT_ROUNDS);

  const id = insert(
    'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
    [username, email || null, passwordHash]
  );

  // 同时创建签到记录
  execute(
    'INSERT INTO streaks (user_id, current_streak, longest_streak) VALUES (?, 0, 0)',
    [id]
  );

  return { id, username, email: email || null };
}

/**
 * 根据用户名查找用户
 */
export function findByUsername(username: string): UserRow | null {
  return queryOne('SELECT * FROM users WHERE username = ?', [username]);
}

/**
 * 根据 ID 查找用户
 */
export function findById(id: number): UserPublic | null {
  return queryOne('SELECT id, username, email FROM users WHERE id = ?', [id]);
}

/**
 * 验证用户密码
 */
export function verifyPassword(username: string, password: string): UserPublic | null {
  const user = findByUsername(username);
  if (!user) return null;

  const isValid = bcrypt.compareSync(password, user.password_hash);
  if (!isValid) return null;

  return { id: user.id, username: user.username, email: user.email };
}

/**
 * 更新密码
 */
export function updatePassword(id: number, newPassword: string): boolean {
  const passwordHash = bcrypt.hashSync(newPassword, SALT_ROUNDS);
  const affected = execute(
    'UPDATE users SET password_hash = ?, updated_at = datetime(\'now\') WHERE id = ?',
    [passwordHash, id]
  );
  return affected > 0;
}

/**
 * 获取所有用户列表
 */
export function listUsers(): UserPublic[] {
  return queryAll('SELECT id, username, email FROM users ORDER BY id');
}

/**
 * 删除用户
 */
export function deleteUser(id: number): boolean {
  const affected = execute('DELETE FROM users WHERE id = ?', [id]);
  return affected > 0;
}

/**
 * 检查用户名是否已存在
 */
export function isUsernameTaken(username: string): boolean {
  const user = queryOne('SELECT id FROM users WHERE username = ?', [username]);
  return user !== null;
}

/**
 * 获取用户总数
 */
export function getUserCount(): number {
  const result = queryOne('SELECT COUNT(*) as count FROM users');
  return result ? result.count : 0;
}
