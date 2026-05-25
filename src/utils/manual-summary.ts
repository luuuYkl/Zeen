/**
 * 主动总结日志状态管理
 * 用于标记今日是否已由用户主动生成日志
 * 主动总结后，当日自动日志生成功能将不再触发
 */

const LEGACY_KEY = "scheduleapp_manual_summary_date";

function getKey(userId: number): string {
  return `scheduleapp_manual_summary_date_${userId}`;
}

/** 检查今天是否已经主动总结过 */
export function isTodayManuallySummarized(userId: number): boolean {
  if (!userId) return false;
  const today = new Date().toISOString().slice(0, 10);
  // 先读新 key，不存在则兼容旧 key
  let date = localStorage.getItem(getKey(userId));
  if (!date) date = localStorage.getItem(LEGACY_KEY);
  return date === today;
}

/** 标记今天已主动总结 */
export function markTodayAsManuallySummarized(userId: number): void {
  if (!userId) return;
  const today = new Date().toISOString().slice(0, 10);
  localStorage.setItem(getKey(userId), today);
}

/** 清除主动总结标记（调试用，或用户手动重置） */
export function clearManualSummary(userId: number): void {
  if (!userId) return;
  localStorage.removeItem(getKey(userId));
}
