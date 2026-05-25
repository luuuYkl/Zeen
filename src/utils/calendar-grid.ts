/**
 * 日历日期网格生成器
 * 统一返回结构：Array<{ date: string; inCurrentMonth?: boolean }>
 * 月视图补齐前后占位日期，保证固定矩阵（6x7）
 */

function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function fromDateStr(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export interface GridCell {
  date: string;
  inCurrentMonth?: boolean;
}

/** 日视图：单天 */
export function buildDayGrid(anchorDate: string): GridCell[] {
  return [{ date: anchorDate }];
}

/** 周视图：7天，周一为周首 */
export function buildWeekGrid(anchorDate: string): GridCell[] {
  const d = fromDateStr(anchorDate);
  const day = d.getDay(); // 0=Sun
  const diff = day === 0 ? -6 : 1 - day;
  const start = new Date(d);
  start.setDate(d.getDate() + diff);
  const result: GridCell[] = [];
  for (let i = 0; i < 7; i++) {
    const cell = new Date(start);
    cell.setDate(start.getDate() + i);
    result.push({ date: toDateStr(cell) });
  }
  return result;
}

/** 月视图：6行 x 7列 = 42 天，补齐前后占位 */
export function buildMonthGrid(anchorDate: string): GridCell[] {
  const d = fromDateStr(anchorDate);
  const year = d.getFullYear();
  const month = d.getMonth();

  // 当月第一天
  const firstDay = new Date(year, month, 1);
  // 当月最后一天
  const lastDay = new Date(year, month + 1, 0);

  // 周首偏移（周一为0）
  const firstDayWeekday = firstDay.getDay(); // 0=Sun
  const leadDays = firstDayWeekday === 0 ? 6 : firstDayWeekday - 1;

  const result: GridCell[] = [];

  // 前月占位
  for (let i = leadDays - 1; i >= 0; i--) {
    const cell = new Date(firstDay);
    cell.setDate(firstDay.getDate() - i - 1);
    result.push({ date: toDateStr(cell), inCurrentMonth: false });
  }

  // 当月
  const daysInMonth = lastDay.getDate();
  for (let i = 0; i < daysInMonth; i++) {
    const cell = new Date(firstDay);
    cell.setDate(firstDay.getDate() + i);
    result.push({ date: toDateStr(cell), inCurrentMonth: true });
  }

  // 后月占位，补满 42 格
  const remaining = 42 - result.length;
  for (let i = 1; i <= remaining; i++) {
    const cell = new Date(lastDay);
    cell.setDate(lastDay.getDate() + i);
    result.push({ date: toDateStr(cell), inCurrentMonth: false });
  }

  return result;
}
