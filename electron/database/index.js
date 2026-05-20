"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getDbPath = getDbPath;
exports.initDatabase = initDatabase;
exports.getDatabase = getDatabase;
exports.closeDatabase = closeDatabase;
exports.queryAll = queryAll;
exports.queryOne = queryOne;
exports.execute = execute;
exports.insert = insert;
exports.transaction = transaction;
/**
 * 本地数据库核心模块
 * 使用 sql.js (SQLite WebAssembly) 在 Electron 主进程中运行
 * 数据文件存储在 app.getPath('userData')/schedule-app.db
 */
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const electron_1 = require("electron");
const sql_js_1 = __importDefault(require("sql.js"));
// 数据库文件路径
const DB_FILENAME = 'schedule-app.db';
let db = null;
let dbPath = '';
/**
 * 获取数据库文件路径
 */
function getDbPath() {
    if (!dbPath) {
        const userDataPath = electron_1.app.getPath('userData');
        dbPath = path.join(userDataPath, DB_FILENAME);
    }
    return dbPath;
}
/**
 * 保存数据库到磁盘
 */
function saveDatabase() {
    if (!db)
        return;
    try {
        const data = db.export();
        const buffer = Buffer.from(data);
        fs.writeFileSync(getDbPath(), buffer);
    }
    catch (error) {
        console.error('[Database] 保存数据库失败:', error);
    }
}
/**
 * 初始化数据库
 * 如果文件不存在则创建，并执行迁移
 */
async function initDatabase() {
    const SQL = await (0, sql_js_1.default)();
    const dbFilePath = getDbPath();
    const dbExists = fs.existsSync(dbFilePath);
    if (dbExists) {
        // 从文件加载
        const fileBuffer = fs.readFileSync(dbFilePath);
        db = new SQL.Database(fileBuffer);
        console.log('[Database] 从文件加载数据库:', dbFilePath);
    }
    else {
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
function getDatabase() {
    if (!db) {
        throw new Error('数据库未初始化，请先调用 initDatabase()');
    }
    return db;
}
/**
 * 关闭数据库连接
 */
function closeDatabase() {
    if (db) {
        saveDatabase();
        db.close();
        db = null;
        console.log('[Database] 数据库连接已关闭');
    }
}
/**
 * 加载迁移文件
 */
function loadMigrations() {
    const migrationsDir = path.join(__dirname, 'migrations');
    const migrations = [];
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
function getAppliedMigrations() {
    if (!db)
        return [];
    try {
        const result = db.exec("SELECT name FROM _migrations ORDER BY id");
        if (result.length === 0)
            return [];
        return result[0].values.map(row => String(row[0]));
    }
    catch {
        return [];
    }
}
/**
 * 执行数据库迁移
 */
async function runMigrations() {
    if (!db)
        return;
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
            db.run('INSERT INTO _migrations (name) VALUES (?)', [migration.name]);
            db.run('COMMIT');
            console.log(`[Database] 迁移完成: ${migration.name}`);
        }
        catch (error) {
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
function queryAll(sql, params = []) {
    const database = getDatabase();
    const stmt = database.prepare(sql);
    stmt.bind(params);
    const results = [];
    while (stmt.step()) {
        results.push(stmt.getAsObject());
    }
    stmt.free();
    return results;
}
/**
 * 执行查询并返回第一行
 */
function queryOne(sql, params = []) {
    const results = queryAll(sql, params);
    return results.length > 0 ? results[0] : null;
}
/**
 * 执行写操作（INSERT/UPDATE/DELETE）
 * 返回影响的行数
 */
function execute(sql, params = []) {
    const database = getDatabase();
    database.run(sql, params);
    saveDatabase();
    return database.getRowsModified();
}
/**
 * 执行 INSERT 并返回最后插入的 ID
 */
function insert(sql, params = []) {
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
function transaction(fn) {
    const database = getDatabase();
    try {
        database.run('BEGIN TRANSACTION');
        const result = fn();
        database.run('COMMIT');
        saveDatabase();
        return result;
    }
    catch (error) {
        database.run('ROLLBACK');
        throw error;
    }
}
