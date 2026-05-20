/**
 * 本地数据库核心模块
 * 使用 sql.js (SQLite WebAssembly) 在 Electron 主进程中运行
 * 数据文件存储在 app.getPath('userData')/schedule-app.db
 */
import * as fs from 'fs';
import * as path from 'path';
import { app } from 'electron';
import initSqlJs from 'sql.js';
import type { SqlJsDatabase } from 'sql.js';

// 数据库文件路径
const DB_FILENAME = 'schedule-app.db';

let db: SqlJsDatabase | null = null;
let dbPath: string = '';

/**
 * 获取数据库文件路径
 */
export function getDbPath(): string {
  if (!dbPath) {
    const userDataPath = app.getPath('userData');
    dbPath = path.join(userDataPath, DB_FILENAME);
  }
  return dbPath;
}

/**
 * 保存数据库到磁盘
 */
function saveDatabase(): void {
  if (!db) return;
  try {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(getDbPath(), buffer);
  } catch (error) {
    console.error('[Database] 保存数据库失败:', error);
  }
}

/**
 * 初始化数据库
 * 如果文件不存在则创建，并执行迁移
 */
export async function initDatabase(): Promise<void> {
  const SQL = await initSqlJs();

  const dbFilePath = getDbPath();
  const dbExists = fs.existsSync(dbFilePath);

  if (dbExists) {
    // 从文件加载
    const fileBuffer = fs.readFileSync(dbFilePath);
    db = new SQL.Database(fileBuffer);
    console.log('[Database] 从文件加载数据库:', dbFilePath);
  } else {
    // 创建新数据库
    db = new SQL.Database();
    console.log('[Database] 创建新数据库:', dbFilePath);
  }

  // 启用 WAL 模式（通过 pragma）
  db.run('PRAGMA journal_mode=WAL');
  db.run('PRAGMA foreign_keys=ON');

  // 执行迁移
  await runMigrations();

  // 保存初始状态
  saveDatabase();

  console.log('[Database] 数据库初始化完成');
}

/**
 * 获取数据库实例
 */
export function getDatabase(): SqlJsDatabase {
  if (!db) {
    throw new Error('数据库未初始化，请先调用 initDatabase()');
  }
  return db;
}

/**
 * 关闭数据库连接
 */
export function closeDatabase(): void {
  if (db) {
    saveDatabase();
    db.close();
    db = null;
    console.log('[Database] 数据库连接已关闭');
  }
}

// ========================================
// 迁移引擎
// ========================================

interface Migration {
  name: string;
  sql: string;
}

/**
 * 加载迁移文件
 */
function loadMigrations(): Migration[] {
  const migrationsDir = path.join(__dirname, 'migrations');
  const migrations: Migration[] = [];

  if (!fs.existsSync(migrationsDir)) {
    console.warn('[Database] 迁移目录不存在:', migrationsDir);
    return migrations;
  }

  const files = fs.readdirSync(migrationsDir)
    .filter(f => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const filePath = path.join(migrationsDir, file);
    const sql = fs.readFileSync(filePath, 'utf-8');
    const name = file.replace(/\.sql$/, '');
    migrations.push({ name, sql });
  }

  return migrations;
}

/**
 * 获取已应用的迁移列表
 */
function getAppliedMigrations(): string[] {
  if (!db) return [];
  try {
    const result = db.exec("SELECT name FROM _migrations ORDER BY id");
    if (result.length === 0) return [];
    return result[0].values.map(row => String(row[0]));
  } catch {
    return [];
  }
}

/**
 * 执行数据库迁移
 */
async function runMigrations(): Promise<void> {
  if (!db) return;

  const migrations = loadMigrations();
  const applied = getAppliedMigrations();

  for (const migration of migrations) {
    if (applied.includes(migration.name)) {
      console.log(`[Database] 迁移已应用，跳过: ${migration.name}`);
      continue;
    }

    console.log(`[Database] 应用迁移: ${migration.name}`);
    try {
      // 在一个事务中执行迁移
      db.run('BEGIN TRANSACTION');

      // 先移除注释行，再分割 SQL 语句
      const sqlWithoutComments = migration.sql
        .split('\n')
        .filter(line => !line.trim().startsWith('--'))
        .join('\n');

      const statements = sqlWithoutComments
        .split(';')
        .map(s => s.trim())
        .filter(s => s.length > 0);

      for (const stmt of statements) {
        db.run(stmt);
      }

      // 记录迁移
      db.run(
        'INSERT INTO _migrations (name) VALUES (?)',
        [migration.name]
      );

      db.run('COMMIT');
      console.log(`[Database] 迁移完成: ${migration.name}`);
    } catch (error) {
      db.run('ROLLBACK');
      console.error(`[Database] 迁移失败: ${migration.name}`, error);
      throw error;
    }
  }
}

// ========================================
// 工具函数
// ========================================

/**
 * 执行查询并返回所有行
 */
export function queryAll(sql: string, params: any[] = []): any[] {
  const database = getDatabase();
  const stmt = database.prepare(sql);
  stmt.bind(params);

  const results: any[] = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject());
  }
  stmt.free();
  return results;
}

/**
 * 执行查询并返回第一行
 */
export function queryOne(sql: string, params: any[] = []): any | null {
  const results = queryAll(sql, params);
  return results.length > 0 ? results[0] : null;
}

/**
 * 执行写操作（INSERT/UPDATE/DELETE）
 * 返回影响的行数
 */
export function execute(sql: string, params: any[] = []): number {
  const database = getDatabase();
  database.run(sql, params);
  saveDatabase();
  return database.getRowsModified();
}

/**
 * 执行 INSERT 并返回最后插入的 ID
 */
export function insert(sql: string, params: any[] = []): number {
  const database = getDatabase();
  database.run(sql, params);
  const rowsModified = database.getRowsModified();
  const rowid = Number(database.exec('SELECT last_insert_rowid()')[0].values[0][0]);
  console.log(`[DB insert] rowsModified=${rowsModified} rowid=${rowid} sql=${sql.substring(0, 80)} params=${JSON.stringify(params)}`);
  if (rowid === 0 || rowsModified === 0) {
    console.warn(`[DB insert] 警告：INSERT 可能未成功写入！rowsModified=${rowsModified} rowid=${rowid}`);
  }
  saveDatabase();
  return rowid;
}

/**
 * 在事务中执行多个操作
 */
export function transaction<T>(fn: () => T): T {
  const database = getDatabase();
  try {
    database.run('BEGIN TRANSACTION');
    const result = fn();
    database.run('COMMIT');
    saveDatabase();
    return result;
  } catch (error) {
    database.run('ROLLBACK');
    throw error;
  }
}
