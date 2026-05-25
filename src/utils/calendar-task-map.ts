/**
 * 任务日期映射层
 * 规则：任务跨天时落到覆盖区间内每一天
 */

export interface CalendarTask {
  id: number;
  title: string;
  start_date: string;
  end_date: string;
  status: string;
  priority?: string | null;
  note?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  repeat_type?: string | null;
}

function fromDateStr(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${mo}-${day}`;
}

function daysBetween(a: string, b: string): number {
  const d1 = fromDateStr(a).getTime();
  const d2 = fromDateStr(b).getTime();
  return Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
}

/** 将任务映射到日期范围 */
export function mapTasksToDates(
  tasks: CalendarTask[],
  range: { start: string; end: string }
): Map<string, CalendarTask[]> {
  const map = new Map<string, CalendarTask[]>();
  const rangeStart = fromDateStr(range.start);
  const rangeEnd = fromDateStr(range.end);

  for (const task of tasks) {
    const taskStart = fromDateStr(task.start_date);
    const taskEnd = fromDateStr(task.end_date);

    // 计算与可视范围的重叠区间
    const overlapStart = taskStart < rangeStart ? rangeStart : taskStart;
    const overlapEnd = taskEnd > rangeEnd ? rangeEnd : taskEnd;

    if (overlapStart > overlapEnd) continue;

    const dayCount = daysBetween(toDateStr(overlapStart), toDateStr(overlapEnd));
    for (let i = 0; i <= dayCount; i++) {
      const cellDate = new Date(overlapStart);
      cellDate.setDate(overlapStart.getDate() + i);
      const dateStr = toDateStr(cellDate);
      const list = map.get(dateStr) || [];
      list.push(task);
      map.set(dateStr, list);
    }
  }

  return map;
}

/** 获取日期密度等级 0~4 */
export function getDateDensityLevel(count: number): number {
  if (count === 0) return 0;
  if (count <= 2) return 1;
  if (count <= 4) return 2;
  if (count <= 6) return 3;
  return 4;
}

/** 获取日期单元优先级提示点（取最高优先级） */
export function getPriorityMix(tasks: CalendarTask[]): string | null {
  if (!tasks || tasks.length === 0) return null;
  const priorities = tasks.map((t) => t.priority).filter(Boolean) as string[];
  if (priorities.includes("high")) return "high";
  if (priorities.includes("medium")) return "medium";
  if (priorities.includes("low")) return "low";
  return null;
}
