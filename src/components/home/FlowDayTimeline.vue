<!--
  时间流日时间轴 (FlowDayTimeline.vue)
  自适应密度系统 + Hero/Compact 模式
  仅 hero-mode 启用分区密度映射
-->
<template>
  <div class="flow-day-timeline" :class="{ compact, 'hero-mode': heroMode }">
    <!-- ===== Zone Background Layers (hero-mode only) ===== -->
    <div v-if="heroMode" class="zone-backgrounds">
      <div
        v-for="zone in ZONES"
        :key="zone.key"
        class="zone-bg"
        :class="zone.bgClass"
        :style="{
          top: heroPercent(zone.startHour) + '%',
          height: (heroPercent(zone.endHour) - heroPercent(zone.startHour)) + '%',
          opacity: nightCollapsed && zone.canCollapse ? 0 : 1
        }"
      ></div>
    </div>

    <!-- ===== Night Collapse Toggle (hero-mode only) ===== -->
    <button
      v-if="heroMode && !nightCollapsed"
      class="night-collapse-btn"
      @click="toggleNight"
      title="Collapse night hours"
    >
      <span class="night-collapse-icon">🌙</span>
      <span class="night-collapse-label">Sleep Hours 00:00–07:00</span>
      <span class="night-collapse-action">Collapse</span>
    </button>
    <button
      v-if="heroMode && nightCollapsed"
      class="night-expand-btn"
      @click="toggleNight"
      title="Expand night hours"
    >
      <span class="night-collapse-icon">🌙</span>
      <span class="night-collapse-label">Night hours collapsed</span>
      <span class="night-collapse-action">Expand</span>
    </button>

    <!-- ===== Time Axis + Events ===== -->
    <div class="flow-timeline-body">
      <div class="flow-time-axis">
        <div
          v-for="hour in displayHours"
          :key="hour"
          class="flow-hour-mark"
          :class="{
            'current-hour': !compact && isCurrentHour(hour),
            'zone-dimmed': heroMode && isNightHour(hour)
          }"
          :style="{ top: resolvedPercent(hour) + '%' }"
        >
          <span class="flow-hour-label">{{ formatHour(hour) }}</span>
          <div class="flow-hour-line" :class="{ 'zone-dimmed-line': heroMode && isNightHour(hour) }"></div>
        </div>
      </div>

      <div class="flow-events-area" ref="eventsRef">
        <!-- Zone Dividers (hero-mode only) -->
        <template v-if="heroMode">
          <div
            v-for="divider in zoneDividers"
            :key="divider.key"
            class="zone-divider"
            :style="{ top: heroPercent(divider.hour) + '%' }"
          >
            <div class="zone-divider-line"></div>
            <span class="zone-divider-label">{{ divider.label }}</span>
            <div class="zone-divider-line"></div>
          </div>
        </template>

        <!-- Current time indicator -->
        <div
          v-if="!compact && isToday"
          class="flow-current-indicator"
          :style="{ top: resolvedPercent(currentHourDecimal) + '%' }"
        >
          <div class="flow-indicator-dot"></div>
          <div class="flow-indicator-line"></div>
        </div>

        <!-- Event blocks -->
        <div
          v-for="event in dayEvents"
          :key="event.id"
          class="flow-event-block"
          :data-event-id="event.id"
          :class="[
            event.type,
            { completed: event.completed, 'is-now': !compact && isEventNow(event) },
            heroMode && isNightEvent(event) ? 'zone-night-event' : ''
          ]"
          :style="getEventStyle(event)"
        :draggable="interactive && !event.completed"
        :tabindex="0"
        @click="$emit('eventClick', event)"
        @keydown.enter="$emit('eventClick', event)"
        @keydown.space.prevent="$emit('complete', event)"
        @keydown.up.prevent="focusAdjacent(-1)"
        @keydown.down.prevent="focusAdjacent(1)"
        @mouseenter="$emit('eventHover', { event: $event, data: event })"
        @mouseleave="$emit('eventLeave')"
        >
          <span class="flow-event-rim"></span>
          <span class="flow-event-icon">{{ getEventIcon(event) }}</span>
          <div class="flow-event-content">
            <span class="flow-event-title">{{ event.title }}</span>
            <span class="flow-event-meta">
              <span class="flow-event-time">{{ formatTimeRange(event) }}</span>
              <span v-if="event.crossDayLabel" class="flow-event-crossday">· {{ event.crossDayLabel }}</span>
            </span>
          </div>
          <div class="flow-event-actions" @click.stop>
            <button class="flow-event-action" :title="event.completed ? 'Reactivate' : 'Complete'" @click="$emit('complete', event)">
              <span v-if="event.completed">↩</span><span v-else>✓</span>
            </button>
            <button class="flow-event-action" title="Open detail" @click="$emit('open', event)">↗</button>
          </div>
          <div class="flow-event-progress" :style="{ width: event.completed ? '100%' : `${getProgressPercent(event)}%` }"></div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { DayFlowGroup, TimelineFlowEvent } from "@/composables/useTimelineSections";
import { useAdaptiveTimeline, hourToPercent, ZONES } from "@/composables/useAdaptiveTimeline";

const props = withDefaults(defineProps<{
  day: DayFlowGroup;
  compact?: boolean;
  interactive?: boolean;
  isToday?: boolean;
  heroMode?: boolean;
}>(), {
  compact: false,
  interactive: false,
  isToday: false,
  heroMode: false,
});

defineEmits<{
  eventClick: [event: TimelineFlowEvent];
  eventHover: [payload: { event: MouseEvent; data: TimelineFlowEvent }];
  eventLeave: [];
  complete: [event: TimelineFlowEvent];
  open: [event: TimelineFlowEvent];
}>();

const eventsRef = ref<HTMLElement | null>(null);

function focusAdjacent(direction: number) {
  if (!eventsRef.value) return;
  const blocks = eventsRef.value.querySelectorAll<HTMLElement>('.flow-event-block');
  if (blocks.length === 0) return;
  const currentIdx = Array.from(blocks).findIndex(b => b === document.activeElement);
  const nextIdx = currentIdx === -1 ? 0 : Math.max(0, Math.min(blocks.length - 1, currentIdx + direction));
  blocks[nextIdx]?.focus();
}

// Watch for completion — apply just-completed animation
const previousCompleted = ref(new Set<string>());
watch(() => props.day.events.map(e => `${e.id}:${e.completed}`), (newKeys) => {
  const nowCompleted = new Set(newKeys.filter(k => k.endsWith(':true')));
  for (const key of nowCompleted) {
    if (!previousCompleted.value.has(key)) {
      const id = key.split(':')[0];
      const el = eventsRef.value?.querySelector(`[data-event-id="${id}"]`);
      if (el) {
        el.classList.add('just-completed');
        setTimeout(() => el.classList.remove('just-completed'), 650);
      }
    }
  }
  previousCompleted.value = nowCompleted;
}, { immediate: true });

const { nightCollapsed, toggleNight, displayHours: adaptiveHours, zoneDividers } = useAdaptiveTimeline();

const startHour = computed(() => props.compact ? 6 : 0);
const endHour = computed(() => props.compact ? 22 : 24);
const totalHours = computed(() => endHour.value - startHour.value);

const displayHours = computed(() => {
  return props.heroMode ? adaptiveHours.value : defaultHours.value;
});

const defaultHours = computed(() => {
  const hours = [];
  const step = props.compact ? 2 : 1;
  for (let h = startHour.value; h <= endHour.value; h += step) hours.push(h);
  return hours;
});

const dayEvents = computed(() => props.day.events);

const currentMinute = computed(() => {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
});

const currentHourDecimal = computed(() => currentMinute.value / 60);

function resolvedPercent(hour: number): number {
  if (props.heroMode) {
    return hourToPercent(hour, nightCollapsed.value);
  }
  return ((hour - startHour.value) / totalHours.value) * 100;
}

function heroPercent(hour: number): number {
  return hourToPercent(hour, nightCollapsed.value);
}

function isNightHour(hour: number): boolean {
  return hour < 7 || hour >= 23;
}

function isNightEvent(event: TimelineFlowEvent): boolean {
  return event.startHour < 7 || event.startHour >= 23;
}

function formatHour(h: number): string {
  return `${h.toString().padStart(2, "0")}:00`;
}

function formatTimeRange(event: TimelineFlowEvent): string {
  const sh = Math.floor(event.startHour);
  const sm = Math.round((event.startHour - sh) * 60);
  const eh = Math.floor(event.endHour);
  const em = Math.round((event.endHour - eh) * 60);
  return `${sh.toString().padStart(2, "0")}:${sm.toString().padStart(2, "0")} — ${eh.toString().padStart(2, "0")}:${em.toString().padStart(2, "0")}`;
}

function getProgressPercent(event: TimelineFlowEvent): number {
  const now = currentHourDecimal.value;
  if (now < event.startHour) return 0;
  if (now >= event.endHour) return 100;
  return ((now - event.startHour) / (event.endHour - event.startHour)) * 100;
}

function isCurrentHour(hour: number): boolean {
  return hour === new Date().getHours();
}

function isEventNow(event: TimelineFlowEvent): boolean {
  const h = currentHourDecimal.value;
  return h >= event.startHour && h <= event.endHour;
}

function getEventStyle(event: TimelineFlowEvent): Record<string, string> {
  const top = resolvedPercent(event.startHour);
  const bot = resolvedPercent(event.endHour);
  let height = bot - top;
  if (isNaN(top) || isNaN(height)) return { top: "0%", height: "4%" };
  if (height < 2) height = 2;

  const ci = event.columnIndex ?? 0;
  const tc = event.totalColumns ?? 1;
  const MAX_COLS = 4;
  const visible = Math.min(tc, MAX_COLS);
  const gap = 0.5;
  const wPct = (100 - gap * (visible - 1)) / visible;
  const lPct = ci * (wPct + gap);

  return {
    top: top + "%",
    height: height + "%",
    left: lPct + "%",
    width: wPct + "%",
  };
}

const EVENT_ICONS: Record<string, string> = {
  work: "💼", study: "📚", exercise: "🏃", meeting: "🤝",
  focus: "🎯", meal: "🍽️", "break": "☕", schedule: "📌", task: "📋",
};

function getEventIcon(event: TimelineFlowEvent): string {
  if (event.completed) return "✓";
  return EVENT_ICONS[event.type] || "📋";
}
</script>

<style scoped>
.flow-day-timeline {
  display: flex;
  flex-direction: column;
  position: relative;
  min-height: 0;
}

/* Flow body (time-axis + events row) */
.flow-timeline-body {
  display: flex;
  position: relative;
  flex: 1;
  min-height: 0;
}

/* ===== Zone Backgrounds ===== */
.zone-backgrounds {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
}

.zone-bg {
  position: absolute;
  left: 0;
  right: 0;
  border-radius: var(--radius-sm);
  transition: opacity var(--dur-slow) var(--ease-spring-gentle);
}

.zone-bg-night {
  background: rgba(0, 0, 0, 0.02);
}

.zone-bg-active {
  background: transparent;
}

/* ===== Night Collapse Toggle ===== */
.night-collapse-btn,
.night-expand-btn {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: 3px 8px;
  margin: 0 0 var(--space-1) 56px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--glass-bg);
  color: var(--text-muted);
  font-size: 10px;
  font-weight: 400;
  cursor: pointer;
  transition: background var(--dur-fast);
  opacity: 0.35;
}

.night-collapse-btn:hover,
.night-expand-btn:hover {
  background: var(--bg-elevated);
  opacity: 0.8;
}

.night-expand-btn {
  opacity: 0.35;
}

.night-collapse-icon {
  font-size: 12px;
  opacity: 0.6;
}

.night-collapse-label {
  flex: 1;
  text-align: left;
}

.night-collapse-action {
  color: var(--ai-main);
  font-weight: 500;
  opacity: 0.7;
}

/* ===== Time Axis ===== */
.flow-time-axis {
  width: 52px;
  flex-shrink: 0;
  position: relative;
}

.flow-hour-mark {
  position: absolute;
  width: 100%;
  display: flex;
  align-items: center;
  height: 0;
}

.flow-hour-label {
  font-size: 11px;
  opacity: 0.42;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
  width: 40px;
  text-align: right;
  padding-right: var(--space-2);
  font-weight: 400;
  transition: color var(--dur-fast);
}

.zone-dimmed .flow-hour-label {
  font-size: 8px;
}

.flow-hour-mark.current-hour .flow-hour-label {
  color: var(--ai-main);
  font-weight: 600;
}

.flow-hour-line {
  flex: 1;
  height: 1px;
  background: var(--border-subtle);
}

.zone-dimmed-line {
  opacity: 0.25;
}

.flow-hour-mark.current-hour .flow-hour-line {
  background: var(--ai-main);
}

/* ===== Events Area ===== */
.flow-events-area {
  flex: 1;
  position: relative;
  margin-left: var(--space-2);
  background: var(--bg-card);
  border-radius: var(--radius-md);
  min-height: 400px;
  padding: var(--space-3) var(--space-3) var(--space-3) 28px;
}

.compact .flow-events-area {
  min-height: 280px;
}

/* ===== Zone Dividers ===== */
.zone-divider {
  position: absolute;
  left: var(--space-1);
  right: var(--space-1);
  display: flex;
  align-items: center;
  gap: var(--space-2);
  z-index: var(--z-elevated);
  transform: translateY(-50%);
}

.zone-divider-line {
  flex: 1;
  height: 1px;
  background: var(--border-subtle);
  opacity: 0.2;
}

.zone-divider-label {
  font-size: 10px;
  opacity: 0.35;
  color: var(--text-muted);
  white-space: nowrap;
  flex-shrink: 0;
  font-weight: 400;
}

/* ===== Current Time Indicator ===== */
.flow-current-indicator {
  position: absolute;
  left: var(--space-3);
  right: var(--space-3);
  display: flex;
  align-items: center;
  z-index: var(--z-header);
  transform: translateY(-50%);
}

.flow-indicator-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--ai-main);
  box-shadow: 0 0 6px var(--ai-main);
  backdrop-filter: blur(2px);
}

.flow-indicator-line {
  flex: 1;
  height: 1.5px;
  background: linear-gradient(90deg, var(--ai-main), transparent);
  opacity: 0.7;
}

/* ===== Event Card ===== */
.flow-event-block {
  position: absolute;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: 10px 14px;
  border-radius: 20px;
  cursor: pointer;
  transition:
    transform var(--dur-fast) var(--ease-spring-smooth),
    box-shadow var(--dur-fast) var(--ease-spring-smooth),
    border-color var(--dur-fast) var(--ease-spring-smooth),
    backdrop-filter var(--dur-fast) ease,
    background var(--dur-fast) ease;
  min-height: 36px;
  background: rgba(255, 255, 255, 0.68);
  border: 1px solid var(--border-subtle);
  backdrop-filter: blur(var(--glass-blur));
  box-shadow:
    var(--shadow-xs),
    inset 0 1px 0 rgba(255, 255, 255, 0.04);
  overflow: hidden;
  outline: none;
  -webkit-font-smoothing: antialiased;
}

/* Night zone events — slightly dimmed */
.zone-night-event {
  opacity: 0.6;
  backdrop-filter: blur(var(--glass-blur-medium));
}

.zone-night-event:hover {
  opacity: 0.85;
}

/* Inner rim */
.flow-event-rim {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  background: linear-gradient(180deg, rgba(255,255,255,0.05) 0%, transparent 50%, rgba(0,0,0,0.02) 100%);
}

.flow-event-block:focus-visible {
  outline: 2px solid var(--ai-main);
  outline-offset: 2px;
  box-shadow: 0 0 0 4px var(--ai-bg), var(--shadow-md);
}

.flow-event-block:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-float-hover), inset 0 1px 0 rgba(255,255,255,0.06);
  border-color: var(--border-emphasis);
  backdrop-filter: blur(calc(var(--glass-blur) + 4px)) saturate(1.5);
}

.flow-event-block:active {
  transform: scale(0.993);
}

/* Type colors */
.flow-event-block.task { background: var(--event-task-bg); border-left: 2px solid var(--event-task); }
.flow-event-block.work { background: var(--event-work-bg); border-left: 2px solid var(--event-work); }
.flow-event-block.study { background: var(--event-study-bg); border-left: 2px solid var(--event-study); }
.flow-event-block.exercise { background: var(--event-exercise-bg); border-left: 2px solid var(--event-exercise); }
.flow-event-block.meeting { background: var(--event-meeting-bg); border-left: 2px solid var(--event-meeting); }
.flow-event-block.schedule { background: var(--event-schedule-bg); border-left: 2px solid var(--event-schedule); }
.flow-event-block.focus { background: var(--event-focus-bg); border-left: 2px solid var(--event-focus); }
.flow-event-block.meal { background: var(--event-meal-bg); border-left: 2px solid var(--event-meal); }
.flow-event-block.break { background: var(--event-break-bg); border-left: 2px solid var(--event-break); }

.flow-event-block.completed {
  opacity: 0.5;
  transform: scale(0.985);
}

.flow-event-block.completed:hover {
  opacity: 0.7;
  transform: translateY(-2px) scale(0.985);
}

.flow-event-block.completed .flow-event-title {
  text-decoration: line-through;
  text-decoration-color: var(--text-muted);
  text-decoration-thickness: 1px;
}

.flow-event-block.just-completed {
  animation: card-complete var(--dur-gentle) var(--ease-spring-gentle);
}

@keyframes card-complete {
  0% { transform: scale(1); filter: brightness(1.2); }
  30% { transform: scale(1.04); filter: brightness(1.3); }
  60% { transform: scale(0.975); filter: brightness(1); }
  100% { transform: scale(1); filter: brightness(1); opacity: 0.5; }
}

.flow-event-block.is-now {
  filter: brightness(1.08) saturate(1.08);
  animation: card-now-pulse 3s ease-in-out infinite;
}

@keyframes card-now-pulse {
  0%, 100% { box-shadow: 0 0 10px var(--ai-bg), var(--shadow-md), inset 0 1px 0 rgba(255,255,255,0.06); }
  50% { box-shadow: 0 0 18px var(--ai-bg), var(--shadow-float-hover), inset 0 1px 0 rgba(255,255,255,0.08); }
}

/* ===== Card Internals ===== */
.flow-event-icon {
  font-size: 14px;
  flex-shrink: 0;
  width: 20px;
  text-align: center;
}

.flow-event-content {
  display: flex;
  flex-direction: column;
  gap: 4px;
  overflow: hidden;
  min-width: 0;
  flex: 1;
}

.flow-event-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-main);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  letter-spacing: -0.15px;
}

.flow-event-meta {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  font-size: 10px;
  color: var(--text-muted);
  font-weight: 400;
  white-space: nowrap;
  overflow: hidden;
  opacity: 0.58;
}

.flow-event-time {
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.flow-event-crossday { color: var(--text-muted); opacity: 0.65; font-style: italic; }

/* Hover actions */
.flow-event-actions {
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  gap: 4px;
  opacity: 0;
  transition: opacity var(--dur-micro) ease;
  z-index: 2;
}

.flow-event-block:hover .flow-event-actions { opacity: 1; }

.flow-event-action {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1px solid var(--border-subtle);
  background: var(--bg-elevated);
  color: var(--text-secondary);
  font-size: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition:
    background var(--dur-micro) ease,
    border-color var(--dur-micro) ease,
    color var(--dur-micro) ease,
    box-shadow var(--dur-micro) ease;
  outline: none;
  flex-shrink: 0;
}

.flow-event-action:hover {
  background: var(--ai-bg);
  border-color: var(--ai-main);
  color: var(--ai-main);
  box-shadow: 0 0 10px var(--ai-bg);
}

.flow-event-action:focus-visible {
  outline: 1.5px solid var(--ai-main);
  outline-offset: 1px;
}

/* Progress bar */
.flow-event-progress {
  position: absolute;
  bottom: 0;
  left: 0;
  height: 2px;
  background: linear-gradient(90deg, var(--ai-main), var(--ai-soft));
  border-radius: 0 0 20px 20px;
  transition: width var(--dur-normal) var(--ease-spring-smooth);
  pointer-events: none;
}

/* ===== Compact Mode ===== */
.compact .flow-event-block {
  padding: 7px 12px;
  min-height: 30px;
  border-radius: var(--radius-md);
  backdrop-filter: blur(var(--glass-blur-medium));
}

.compact .flow-event-block:hover { transform: translateY(-1.5px); }
.compact .flow-event-meta { font-size: 10px; gap: 2px; }
.compact .flow-event-actions { right: 6px; }
.compact .flow-event-action { width: 22px; height: 22px; border-radius: 50%; font-size: 11px; }
.compact .flow-event-progress { height: 1.5px; }
.compact .flow-event-icon { font-size: 12px; width: 16px; }
.compact .flow-event-title { font-size: 12px; }
.compact .flow-event-content { gap: 2px; }

/* ===== Hero Mode Overrides ===== */
.hero-mode .flow-events-area {
  background: transparent;
  border-radius: 0;
  min-height: 320px;
  padding: var(--space-2);
}

.hero-mode .flow-event-block {
  min-height: 42px;
  padding: 12px 18px;
  border-radius: 20px;
  backdrop-filter: blur(calc(var(--glass-blur) + 2px)) saturate(var(--glass-saturate));
}

.hero-mode .flow-event-block:hover { transform: translateY(-2px); }
.hero-mode .flow-event-icon { font-size: 15px; width: 22px; }
.hero-mode .flow-event-title { font-size: 15px; font-weight: 600; }
.hero-mode .flow-event-meta { font-size: 11px; }
.hero-mode .flow-event-actions { right: 10px; }
.hero-mode .flow-event-action { width: 28px; height: 28px; border-radius: 50%; font-size: 14px; }

@media (max-width: 768px) {
  .flow-time-axis { width: 40px; }
  .flow-hour-label { font-size: 9px; width: 30px; }
  .flow-event-block { padding: 8px 10px; min-height: 32px; }
  .flow-event-title { font-size: 12px; }
  .flow-event-meta { font-size: 10px; }
  .flow-event-actions { right: 4px; }
  .flow-event-action { width: 22px; height: 22px; font-size: 11px; }
  .night-collapse-btn, .night-expand-btn { margin-left: 44px; font-size: 10px; }
  .zone-divider-label { font-size: 10px; }
}
</style>
