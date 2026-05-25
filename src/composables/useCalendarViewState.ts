/**
 * 日历视图状态管理
 * 统一用 YYYY-MM-DD 字符串，避免时区漂移
 */
import { ref, computed } from "vue";

export type CalendarViewType = "day" | "week" | "month";

export interface CalendarRange {
  start: string;
  end: string;
}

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

function addDays(s: string, n: number): string {
  const d = fromDateStr(s);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}

function addMonths(s: string, n: number): string {
  const d = fromDateStr(s);
  d.setMonth(d.getMonth() + n);
  return toDateStr(d);
}

function startOfWeek(s: string): string {
  const d = fromDateStr(s);
  const day = d.getDay(); // 0=Sun
  const diff = day === 0 ? -6 : 1 - day; // 周一为周首
  d.setDate(d.getDate() + diff);
  return toDateStr(d);
}

function endOfWeek(s: string): string {
  const start = fromDateStr(startOfWeek(s));
  start.setDate(start.getDate() + 6);
  return toDateStr(start);
}

function startOfMonth(s: string): string {
  const d = fromDateStr(s);
  d.setDate(1);
  return toDateStr(d);
}

function endOfMonth(s: string): string {
  const d = fromDateStr(s);
  d.setMonth(d.getMonth() + 1);
  d.setDate(0);
  return toDateStr(d);
}

function daysBetween(a: string, b: string): number {
  const d1 = fromDateStr(a).getTime();
  const d2 = fromDateStr(b).getTime();
  return Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
}

export function useCalendarViewState(initialDate?: string) {
  const today = toDateStr(new Date());
  const anchorDate = ref(initialDate || today);
  const selectedDate = ref(initialDate || today);
  const viewType = ref<CalendarViewType>("month");

  const visibleRange = computed<CalendarRange>(() => {
    switch (viewType.value) {
      case "day":
        return { start: anchorDate.value, end: anchorDate.value };
      case "week":
        return { start: startOfWeek(anchorDate.value), end: endOfWeek(anchorDate.value) };
      case "month":
        return { start: startOfMonth(anchorDate.value), end: endOfMonth(anchorDate.value) };
    }
  });

  const headerLabel = computed(() => {
    const d = fromDateStr(anchorDate.value);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    switch (viewType.value) {
      case "day":
        return `${y}年${m}月${d.getDate()}日`;
      case "week": {
        const ws = fromDateStr(visibleRange.value.start);
        const we = fromDateStr(visibleRange.value.end);
        return `${ws.getFullYear()}年${ws.getMonth() + 1}月${ws.getDate()}日 — ${we.getMonth() + 1}月${we.getDate()}日`;
      }
      case "month":
        return `${y}年${m}月`;
    }
  });

  function setViewType(type: CalendarViewType) {
    viewType.value = type;
  }

  function goPrev() {
    switch (viewType.value) {
      case "day":
        anchorDate.value = addDays(anchorDate.value, -1);
        break;
      case "week":
        anchorDate.value = addDays(anchorDate.value, -7);
        break;
      case "month":
        anchorDate.value = addMonths(anchorDate.value, -1);
        break;
    }
  }

  function goNext() {
    switch (viewType.value) {
      case "day":
        anchorDate.value = addDays(anchorDate.value, 1);
        break;
      case "week":
        anchorDate.value = addDays(anchorDate.value, 7);
        break;
      case "month":
        anchorDate.value = addMonths(anchorDate.value, 1);
        break;
    }
  }

  function goToday() {
    anchorDate.value = today;
    selectedDate.value = today;
  }

  function selectDate(date: string) {
    selectedDate.value = date;
  }

  return {
    viewType,
    anchorDate,
    selectedDate,
    today,
    visibleRange,
    headerLabel,
    setViewType,
    goPrev,
    goNext,
    goToday,
    selectDate,
  };
}
