import { computed, ref } from "vue";

/**
 * 自适应时间轴密度系统
 *
 * 将 24h 逻辑时间映射到非均匀可视空间：
 *   - Night (00:00–07:00):  0.8× 压缩 — 暗色弱化
 *   - Focus (07:00–23:00):  1.5× 扩展 — 白日活跃区
 *   - Late  (23:00–24:00):  1.0× 正常 — 过渡
 */

export interface TimeZone {
  key: string;
  label: string;
  startHour: number;
  endHour: number;
  density: number;       // 倍率
  visualStart: number;   // 可视百分比起点
  visualEnd: number;     // 可视百分比终点
  bgClass: string;       // 背景 CSS 类
  step: number;          // 刻度间隔
  opacity: number;       // 整体透明度
  canCollapse: boolean;
  collapsedLabel: string;
}

export const ZONES: TimeZone[] = [
  {
    key: "night",
    label: "Night",
    startHour: 0,
    endHour: 7,
    density: 0.8,
    visualStart: 0,
    visualEnd: 6,
    bgClass: "zone-bg-night",
    step: 2,
    opacity: 0.25,
    canCollapse: true,
    collapsedLabel: "🌙 Sleep Hours 00:00 – 07:00",
  },
  {
    key: "focus",
    label: "Day Focus",
    startHour: 7,
    endHour: 23,
    density: 1.5,
    visualStart: 6,
    visualEnd: 96.7,
    bgClass: "zone-bg-active",
    step: 1,
    opacity: 1.0,
    canCollapse: false,
    collapsedLabel: "",
  },
  {
    key: "late",
    label: "Night Hours",
    startHour: 23,
    endHour: 24,
    density: 1.0,
    visualStart: 96.7,
    visualEnd: 100,
    bgClass: "zone-bg-night",
    step: 2,
    opacity: 0.35,
    canCollapse: false,
    collapsedLabel: "",
  },
];

export function hourToPercent(hour: number, nightCollapsed: boolean = false): number {
  if (nightCollapsed) {
    if (hour <= 7) return -1;
    if (hour <= 23) return ((hour - 7) / 16) * 96.0;
    if (hour <= 24) return 96.0 + ((hour - 23) / 1) * 4.0;
    return 100;
  }

  for (const zone of ZONES) {
    if (hour >= zone.startHour && hour <= zone.endHour) {
      const progress = (hour - zone.startHour) / (zone.endHour - zone.startHour);
      return zone.visualStart + progress * (zone.visualEnd - zone.visualStart);
    }
  }
  return hour > 24 ? 100 : 0;
}

export function getZoneAt(hour: number): TimeZone | null {
  for (const zone of ZONES) {
    if (hour >= zone.startHour && hour < zone.endHour) return zone;
  }
  return null;
}

export function useAdaptiveTimeline() {
  const nightCollapsed = ref(false);

  function toggleNight() {
    nightCollapsed.value = !nightCollapsed.value;
  }

  const activeZoneOpacity = computed(() =>
    (z: TimeZone) => z.opacity
  );

  const displayHours = computed(() => {
    if (nightCollapsed.value) {
      const hours = [];
      for (let h = 7; h <= 24; h += 1) hours.push(h);
      return hours;
    }
    const hours: number[] = [];
    for (const zone of ZONES) {
      for (let h = zone.startHour; h <= zone.endHour; h += zone.step) {
        hours.push(h);
      }
    }
    return hours;
  });

  const zoneDividers = computed(() => {
    if (nightCollapsed.value) return [];
    return [
      { hour: 7, label: "☀️ Day Focus", key: "focus" },
      { hour: 23, label: "🌙 Night Hours", key: "night" },
    ];
  });

  return {
    ZONES,
    nightCollapsed,
    toggleNight,
    displayHours,
    zoneDividers,
    activeZoneOpacity,
  };
}
