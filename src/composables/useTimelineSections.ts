import { computed, ref, nextTick } from "vue";
import { useTaskStore } from "@/store/tasks";
import { useScheduleStore } from "@/store/schedules";

export interface DayFlowGroup {
  dateStr: string;
  weekday: string;
  events: TimelineFlowEvent[];
  isToday: boolean;
  heatLevel: number;
}

export interface WeekGroup {
  label: string;
  startDate: string;
  endDate: string;
  days: DayFlowGroup[];
}

export interface TimelineSection {
  key: "today" | "tomorrow" | "this-week" | "future";
  label: string;
  hierarchy: "primary" | "secondary" | "tertiary" | "quaternary";
  dateRange: { start: string; end: string };
  days: DayFlowGroup[];
  totalCount: number;
  collapsed: boolean;
  nextDeadline: string | null;
  canCollapse: boolean;
}

export interface TimelineFlowEvent {
  id: string | number;
  title: string;
  type: "task" | "work" | "study" | "exercise" | "meeting" | "focus" | "schedule" | "meal" | "break";
  startHour: number;
  endHour: number;
  completed: boolean;
  originalData: any;
  isCrossDay: boolean;
  crossDayLabel: string | null;
  columnIndex?: number;
  totalColumns?: number;
}

const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

function formatDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return formatDate(d);
}

function getMonday(dateStr: string): string {
  const d = new Date(dateStr);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return formatDate(d);
}

function getSunday(dateStr: string): string {
  return addDays(getMonday(dateStr), 6);
}

function parseTimeToHour(timeStr?: string | null): number {
  if (!timeStr) return 0;
  const [h, m] = timeStr.split(":").map(Number);
  const hour = h + (m || 0) / 60;
  return isNaN(hour) ? 0 : hour;
}

function getScheduleType(title: string): TimelineFlowEvent["type"] {
  const t = title.toLowerCase();
  if (t.includes("午餐") || t.includes("lunch") || t.includes("饭")) return "meal";
  if (t.includes("休息") || t.includes("break")) return "break";
  return "schedule";
}

function getTaskType(task: any): TimelineFlowEvent["type"] {
  const title = (task.title || "").toLowerCase();
  if (title.includes("专注") || title.includes("focus") || title.includes("番茄")) return "focus";
  if (title.includes("工作") || title.includes("work") || title.includes("开发") || title.includes("编码") || title.includes("code")) return "work";
  if (title.includes("学习") || title.includes("study") || title.includes("阅读") || title.includes("看书") || title.includes("课程")) return "study";
  if (title.includes("运动") || title.includes("exercise") || title.includes("健身") || title.includes("跑步") || title.includes("瑜伽")) return "exercise";
  if (title.includes("会议") || title.includes("meeting") || title.includes("讨论") || title.includes("汇报") || title.includes("review")) return "meeting";
  return "task";
}

function countOverlapMinutes(event1: TimelineFlowEvent, event2: TimelineFlowEvent): number {
  const overlapStart = Math.max(event1.startHour, event2.startHour);
  const overlapEnd = Math.min(event1.endHour, event2.endHour);
  return Math.max(0, overlapEnd - overlapStart);
}

function calculateHeatLevel(events: TimelineFlowEvent[]): number {
  if (events.length === 0) return 0;
  const totalDuration = events.reduce((sum, e) => sum + Math.max(0.5, e.endHour - e.startHour), 0);
  const totalOverlap = events.reduce((sum, e, i) => {
    let overlap = 0;
    for (let j = i + 1; j < events.length; j++) {
      overlap += countOverlapMinutes(e, events[j]);
    }
    return sum + overlap;
  }, 0);
  const score = totalDuration + totalOverlap * 0.5;
  if (score > 12) return 4;
  if (score > 6) return 3;
  if (score > 2) return 2;
  return 1;
}

const MAX_COLUMNS = 4;

function eventsOverlap(e1: TimelineFlowEvent, e2: TimelineFlowEvent): boolean {
  return e1.startHour < e2.endHour && e2.startHour < e1.endHour;
}

function assignColumns(events: TimelineFlowEvent[]): TimelineFlowEvent[] {
  if (events.length === 0) return events;

  const sorted = [...events].sort((a, b) => a.startHour - b.startHour);
  const columnEndTimes: number[] = [];

  const result = sorted.map(event => {
    let col = 0;
    while (col < columnEndTimes.length && columnEndTimes[col] > event.startHour) {
      col++;
    }
    if (col >= columnEndTimes.length) {
      columnEndTimes.push(event.endHour);
    } else {
      columnEndTimes[col] = event.endHour;
    }
    return { ...event, columnIndex: col, totalColumns: 1 };
  });

  for (let i = 0; i < result.length; i++) {
    let maxCol = result[i].columnIndex + 1;
    for (let j = 0; j < result.length; j++) {
      if (i !== j && eventsOverlap(result[i], result[j])) {
        maxCol = Math.max(maxCol, result[j].columnIndex + 1);
      }
    }
    result[i].totalColumns = Math.min(maxCol, MAX_COLUMNS);
  }

  return result;
}

function getCrossDayLabel(task: any, dateStr: string): string | null {
  if (!task.start_date || !task.end_date) return null;
  if (task.start_date === task.end_date || task.start_date !== dateStr) return null;
  const start = new Date(task.start_date);
  const end = new Date(task.end_date);
  const today = new Date(dateStr);
  const totalDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  const elapsedDays = Math.ceil((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  const remainingDays = totalDays - elapsedDays;
  return `持续任务 · Day ${elapsedDays} · 剩余 ${remainingDays} 天`;
}

export function useTimelineSections(planId?: number) {
  const taskStore = useTaskStore();
  const scheduleStore = useScheduleStore();

  const futureEndOffset = ref(14);
  const futureCollapsed = ref(true);
  const loadingMore = ref(false);

  const todayStr = formatDate(new Date());

  const sections = computed<TimelineSection[]>(() => {
    const tasks = planId
      ? taskStore.tasks.filter((t) => t != null && t.plan_id === planId)
      : taskStore.tasks.filter((t) => t != null);

    const tomorrowStr = addDays(todayStr, 1);
    const mondayStr = getMonday(todayStr);
    const sundayStr = getSunday(todayStr);
    const futureStart = addDays(sundayStr, 1);
    const futureEnd = addDays(todayStr, futureEndOffset.value);

    const days = new Map<string, TimelineFlowEvent[]>();
    const startDateSet = new Map<string, boolean>();

    for (const t of tasks) {
      const startDate = t.start_date;
      const endDate = t.end_date;
      if (!startDate || !endDate) continue;

      const startHour = parseTimeToHour(t.start_time);
      const endHour = parseTimeToHour(t.end_time);
      const effectiveStart = (startHour === 0 && endHour === 0 && isNaN(startHour)) ? 9 : Math.max(0, startHour);
      const effectiveEnd = (startHour === 0 && endHour === 0 && isNaN(startHour)) ? 10 : Math.min(24, Math.max(effectiveStart + 1, endHour));

      if (!startDateSet.has(startDate)) {
        startDateSet.set(startDate, true);
      }

      const isCrossDay = startDate !== endDate;
      const event: TimelineFlowEvent = {
        id: "t-" + t.id,
        title: t.title,
        type: getTaskType(t),
        startHour: effectiveStart,
        endHour: effectiveEnd,
        completed: t.status === "done",
        originalData: t,
        isCrossDay,
        crossDayLabel: isCrossDay ? getCrossDayLabel(t, startDate) : null,
      };

      const dateKey = startDate;
      if (!days.has(dateKey)) days.set(dateKey, []);
      days.get(dateKey)!.push(event);
    }

    for (const dateStr of days.keys()) {
      const schedules = scheduleStore.getByDate(dateStr);
      for (const s of schedules) {
        const startHour = parseTimeToHour(s.start_time);
        const endHour = parseTimeToHour(s.end_time);
        days.get(dateStr)!.push({
          id: "s-" + s.id,
          title: s.title,
          type: getScheduleType(s.title),
          startHour: Math.max(0, startHour),
          endHour: Math.min(24, endHour),
          completed: s.completed || false,
          originalData: s,
          isCrossDay: false,
          crossDayLabel: null,
        });
      }
    }

    function makeDay(dateStr: string): DayFlowGroup {
      const d = new Date(dateStr);
      const events = assignColumns(days.get(dateStr) || []);
      return {
        dateStr,
        weekday: WEEKDAYS[d.getDay()],
        events,
        isToday: dateStr === todayStr,
        heatLevel: calculateHeatLevel(events),
      };
    }

    function collectDays(start: string, end: string): DayFlowGroup[] {
      const result: DayFlowGroup[] = [];
      let d = start;
      while (d <= end) {
        result.push(makeDay(d));
        d = addDays(d, 1);
      }
      return result;
    }

    const todaySection: TimelineSection = {
      key: "today",
      label: "今天",
      hierarchy: "primary",
      dateRange: { start: todayStr, end: todayStr },
      days: [makeDay(todayStr)],
      totalCount: (days.get(todayStr) || []).length,
      collapsed: false,
      nextDeadline: null,
      canCollapse: false,
    };

    const tomorrowSection: TimelineSection = {
      key: "tomorrow",
      label: "明天",
      hierarchy: "secondary",
      dateRange: { start: tomorrowStr, end: tomorrowStr },
      days: [makeDay(tomorrowStr)],
      totalCount: (days.get(tomorrowStr) || []).length,
      collapsed: false,
      nextDeadline: null,
      canCollapse: false,
    };

    const weekDays = collectDays(addDays(todayStr, 1), sundayStr);
    const weekTotal = weekDays.reduce((s, d) => s + d.events.length, 0);
    const thisWeekSection: TimelineSection = {
      key: "this-week",
      label: "本周",
      hierarchy: "tertiary",
      dateRange: { start: addDays(todayStr, 1), end: sundayStr },
      days: weekDays,
      totalCount: weekTotal,
      collapsed: false,
      nextDeadline: null,
      canCollapse: true,
    };

    const futureDays = collectDays(futureStart, futureEnd);
    const futureTotal = futureDays.reduce((s, d) => s + d.events.length, 0);
    let nextDeadline: string | null = null;
    for (const fd of futureDays) {
      if (fd.events.length > 0) {
        nextDeadline = `${fd.dateStr.slice(5)} ${fd.weekday}`;
        break;
      }
    }

    const futureSection: TimelineSection = {
      key: "future",
      label: "未来",
      hierarchy: "quaternary",
      dateRange: { start: futureStart, end: futureEnd },
      days: futureDays,
      totalCount: futureTotal,
      collapsed: futureCollapsed.value,
      nextDeadline,
      canCollapse: true,
    };

    return [todaySection, thisWeekSection];
  });

  function toggleFuture() {
    futureCollapsed.value = !futureCollapsed.value;
  }

  function loadMoreWeeks() {
    if (loadingMore.value) return;
    loadingMore.value = true;
    futureEndOffset.value += 7;
    nextTick(() => {
      loadingMore.value = false;
    });
  }

  const futureWeeks = computed<WeekGroup[]>(() => {
    const futureSection = sections.value.find((s) => s.key === "future");
    if (!futureSection || futureSection.collapsed) return [];

    const weeks: WeekGroup[] = [];
    const days = futureSection.days;
    for (let i = 0; i < days.length; i += 7) {
      const chunk = days.slice(i, i + 7);
      const start = chunk[0].dateStr;
      const end = chunk[chunk.length - 1].dateStr;
      const weekNum = Math.ceil((new Date(start).getTime() - new Date(futureSection.dateRange.start).getTime()) / (7 * 86400000)) + 1;
      weeks.push({
        label: `${start.slice(5)} — ${end.slice(5)} · 第${weekNum}周`,
        startDate: start,
        endDate: end,
        days: chunk,
      });
    }
    return weeks;
  });

  return {
    sections,
    futureWeeks,
    futureCollapsed,
    loadingMore,
    todayStr,
    toggleFuture,
    loadMoreWeeks,
  };
}
