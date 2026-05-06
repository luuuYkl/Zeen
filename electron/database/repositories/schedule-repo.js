"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createSchedule = createSchedule;
exports.findAllByUserId = findAllByUserId;
exports.findByDate = findByDate;
exports.findByDateRange = findByDateRange;
exports.findById = findById;
exports.updateSchedule = updateSchedule;
exports.deleteSchedule = deleteSchedule;
exports.getScheduleStats = getScheduleStats;
/**
 * 日程 Repository
 * 处理独立日程（不属于计划）的数据库操作
 */
const index_1 = require("../index");
/**
 * 创建新日程
 */
function createSchedule(input) {
    const id = (0, index_1.insert)(`INSERT INTO schedules (user_id, title, date, start_time, end_time, description, completed)
     VALUES (?, ?, ?, ?, ?, ?, ?)`, [
        input.user_id,
        input.title,
        input.date,
        input.start_time || null,
        input.end_time || null,
        input.description || null,
        input.completed ? 1 : 0,
    ]);
    return findById(id);
}
/**
 * 获取用户的所有日程
 */
function findAllByUserId(userId) {
    return (0, index_1.queryAll)('SELECT * FROM schedules WHERE user_id = ? ORDER BY date DESC, start_time ASC', [userId]);
}
/**
 * 按日期获取日程
 */
function findByDate(userId, date) {
    return (0, index_1.queryAll)('SELECT * FROM schedules WHERE user_id = ? AND date = ? ORDER BY start_time ASC', [userId, date]);
}
/**
 * 按日期范围获取日程
 */
function findByDateRange(userId, startDate, endDate) {
    return (0, index_1.queryAll)('SELECT * FROM schedules WHERE user_id = ? AND date >= ? AND date <= ? ORDER BY date ASC, start_time ASC', [userId, startDate, endDate]);
}
/**
 * 根据 ID 查找日程
 */
function findById(id) {
    return (0, index_1.queryOne)('SELECT * FROM schedules WHERE id = ?', [id]);
}
/**
 * 更新日程
 */
function updateSchedule(id, data) {
    const sets = [];
    const params = [];
    if (data.title !== undefined) {
        sets.push('title = ?');
        params.push(data.title);
    }
    if (data.date !== undefined) {
        sets.push('date = ?');
        params.push(data.date);
    }
    if (data.start_time !== undefined) {
        sets.push('start_time = ?');
        params.push(data.start_time);
    }
    if (data.end_time !== undefined) {
        sets.push('end_time = ?');
        params.push(data.end_time);
    }
    if (data.description !== undefined) {
        sets.push('description = ?');
        params.push(data.description);
    }
    if (data.completed !== undefined) {
        sets.push('completed = ?');
        params.push(data.completed ? 1 : 0);
    }
    if (sets.length === 0)
        return findById(id);
    sets.push("updated_at = datetime('now')");
    params.push(id);
    (0, index_1.execute)(`UPDATE schedules SET ${sets.join(', ')} WHERE id = ?`, params);
    return findById(id);
}
/**
 * 删除日程
 */
function deleteSchedule(id) {
    const affected = (0, index_1.execute)('DELETE FROM schedules WHERE id = ?', [id]);
    return affected > 0;
}
/**
 * 获取用户日程统计
 */
function getScheduleStats(userId) {
    const result = (0, index_1.queryOne)(`SELECT
       COUNT(*) as total,
       SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) as completed,
       SUM(CASE WHEN completed = 0 THEN 1 ELSE 0 END) as pending
     FROM schedules WHERE user_id = ?`, [userId]);
    return {
        total: result?.total || 0,
        completed: result?.completed || 0,
        pending: result?.pending || 0,
    };
}
