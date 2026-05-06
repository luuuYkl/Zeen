"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.upsertLog = upsertLog;
exports.findByUserId = findByUserId;
exports.findByDateRange = findByDateRange;
exports.findByUserAndDate = findByUserAndDate;
exports.findById = findById;
exports.deleteLog = deleteLog;
exports.getLogStats = getLogStats;
/**
 * 日志 Repository
 * 处理 AI 生成的每日总结日志的数据库操作
 */
const index_1 = require("../index");
/**
 * 创建或更新日志（按用户+日期唯一）
 */
function upsertLog(input) {
    const existing = findByUserAndDate(input.user_id, input.date);
    if (existing) {
        (0, index_1.execute)(`UPDATE logs SET
        content = ?, tasks_done = ?, tasks_total = ?,
        schedules_done = ?, schedules_total = ?,
        mood = ?, work_hours = ?, highlight = ?,
        efficiency_periods = ?, updated_at = datetime('now')
       WHERE id = ?`, [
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
        ]);
        return findByUserAndDate(input.user_id, input.date);
    }
    const id = (0, index_1.insert)(`INSERT INTO logs (user_id, date, content, tasks_done, tasks_total, schedules_done, schedules_total, mood, work_hours, highlight, efficiency_periods)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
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
    ]);
    return findById(id);
}
/**
 * 获取用户的所有日志
 */
function findByUserId(userId) {
    return (0, index_1.queryAll)('SELECT * FROM logs WHERE user_id = ? ORDER BY date DESC', [userId]);
}
/**
 * 按日期范围获取日志
 */
function findByDateRange(userId, startDate, endDate) {
    return (0, index_1.queryAll)('SELECT * FROM logs WHERE user_id = ? AND date >= ? AND date <= ? ORDER BY date DESC', [userId, startDate, endDate]);
}
/**
 * 按用户和日期查找日志
 */
function findByUserAndDate(userId, date) {
    return (0, index_1.queryOne)('SELECT * FROM logs WHERE user_id = ? AND date = ?', [userId, date]);
}
/**
 * 根据 ID 查找日志
 */
function findById(id) {
    return (0, index_1.queryOne)('SELECT * FROM logs WHERE id = ?', [id]);
}
/**
 * 删除日志
 */
function deleteLog(id) {
    const affected = (0, index_1.execute)('DELETE FROM logs WHERE id = ?', [id]);
    return affected > 0;
}
/**
 * 获取用户日志统计
 */
function getLogStats(userId) {
    const result = (0, index_1.queryOne)(`SELECT
       COUNT(*) as total,
       SUM(CASE WHEN mood IS NOT NULL THEN 1 ELSE 0 END) as hasMood
     FROM logs WHERE user_id = ?`, [userId]);
    return {
        total: result?.total || 0,
        hasMood: result?.hasMood || 0,
    };
}
