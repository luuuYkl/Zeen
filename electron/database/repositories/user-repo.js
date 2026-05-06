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
Object.defineProperty(exports, "__esModule", { value: true });
exports.createUser = createUser;
exports.findByUsername = findByUsername;
exports.findById = findById;
exports.verifyPassword = verifyPassword;
exports.updatePassword = updatePassword;
exports.listUsers = listUsers;
exports.deleteUser = deleteUser;
exports.isUsernameTaken = isUsernameTaken;
exports.getUserCount = getUserCount;
/**
 * 用户 Repository
 * 处理用户相关的数据库操作
 */
const index_1 = require("../index");
const bcrypt = __importStar(require("bcryptjs"));
const SALT_ROUNDS = 10;
/**
 * 创建新用户（密码自动哈希）
 */
function createUser(username, password, email) {
    const passwordHash = bcrypt.hashSync(password, SALT_ROUNDS);
    const id = (0, index_1.insert)('INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)', [username, email || null, passwordHash]);
    // 同时创建签到记录
    (0, index_1.execute)('INSERT INTO streaks (user_id, current_streak, longest_streak) VALUES (?, 0, 0)', [id]);
    return { id, username, email: email || null };
}
/**
 * 根据用户名查找用户
 */
function findByUsername(username) {
    return (0, index_1.queryOne)('SELECT * FROM users WHERE username = ?', [username]);
}
/**
 * 根据 ID 查找用户
 */
function findById(id) {
    return (0, index_1.queryOne)('SELECT id, username, email FROM users WHERE id = ?', [id]);
}
/**
 * 验证用户密码
 */
function verifyPassword(username, password) {
    const user = findByUsername(username);
    if (!user)
        return null;
    const isValid = bcrypt.compareSync(password, user.password_hash);
    if (!isValid)
        return null;
    return { id: user.id, username: user.username, email: user.email };
}
/**
 * 更新密码
 */
function updatePassword(id, newPassword) {
    const passwordHash = bcrypt.hashSync(newPassword, SALT_ROUNDS);
    const affected = (0, index_1.execute)('UPDATE users SET password_hash = ?, updated_at = datetime(\'now\') WHERE id = ?', [passwordHash, id]);
    return affected > 0;
}
/**
 * 获取所有用户列表
 */
function listUsers() {
    return (0, index_1.queryAll)('SELECT id, username, email FROM users ORDER BY id');
}
/**
 * 删除用户
 */
function deleteUser(id) {
    const affected = (0, index_1.execute)('DELETE FROM users WHERE id = ?', [id]);
    return affected > 0;
}
/**
 * 检查用户名是否已存在
 */
function isUsernameTaken(username) {
    const user = (0, index_1.queryOne)('SELECT id FROM users WHERE username = ?', [username]);
    return user !== null;
}
/**
 * 获取用户总数
 */
function getUserCount() {
    const result = (0, index_1.queryOne)('SELECT COUNT(*) as count FROM users');
    return result ? result.count : 0;
}
