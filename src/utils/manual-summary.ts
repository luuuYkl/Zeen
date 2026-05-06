/**
 * 主动总结日志状态管理
 * 用于标记今日是否已由用户主动生成日志
 * 主动总结后，当日自动日志生成功能将不再触发
 */

const STORAGE_KEY = "scheduleapp_manual_summary_date";

/** 检查今天是否已经主动总结过 */
export function isTodayManuallySummarized(): boolean {
  const date = localStorage.getItem(STORAGE_KEY);
  const today = new Date().toISOString().slice(0, 10);
  return date === today;
}

/** 标记今天已主动总结 */
export function markTodayAsManuallySummarized(): void {
  const today = new Date().toISOString().slice(0, 10);
  localStorage.setItem(STORAGE_KEY, today);
}

/** 清除主动总结标记（调试用，或用户手动重置） */
export function clearManualSummary(): void {
  localStorage.removeItem(STORAGE_KEY);
}
