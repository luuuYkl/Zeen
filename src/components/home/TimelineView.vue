<!--
  ═══════════════════════════════════════════════════════════════
  时间轴视图组件 (TimelineView.vue)
  ═══════════════════════════════════════════════════════════════
  
  【组件定位】
  今日页面的核心组件，以时间轴形式展示用户今日的任务和日程安排。
  
  【核心功能】
  1. 日期天气头部 - 显示今日日期、星期和实时天气
  2. 时间轴刻度 - 5:00-23:00 的垂直时间刻度
  3. 事件块展示 - 任务/日程以色块形式定位在时间轴上
  4. 当前时间指示器 - 红色横线标记当前时间位置
  5. 事件交互 - 点击事件块可跳转至详情页
  
  【视觉结构】
  ┌─────────────────────────────────────────────────────────┐
  │  周二                                    ☀️ 25° 晴      │
  │  3月10日                                北京            │
  ├─────────────────────────────────────────────────────────┤
  │  05:00 ─┬─────────────────────────────────────────────  │
  │         │                                              │
  │  06:00 ─┼─────────────────────────────────────────────  │
  │         │  ┌──────────────────────┐                    │
  │  07:00 ─┼──│ 📋 晨间计划          │                    │
  │         │  └──────────────────────┘                    │
  │  08:00 ─┼─────────────────────────────────────────────  │
  │         │  ●━━━━━━━━━━━━━━━━━►  (当前时间指示器)        │
  │  09:00 ─┼──┌──────────────────────┐                    │
  │         │  │ 🎯 专注工作          │                    │
  │  10:00 ─┼──└──────────────────────┘                    │
  │         │                                              │
  └─────────────────────────────────────────────────────────┘
  
  【事件类型与颜色】
  - task(任务):     蓝色边框 (#2563EB)
  - schedule(日程): 紫色边框 (#A855F7)
  - focus(专注):    红色边框 (#EF4444)
  - meal(用餐):     橙色边框 (#F59E0B)
  - break(休息):    绿色边框 (#22C55E)
  
  【数据来源】
  - taskStore: 任务数据仓库
  - scheduleStore: 日程数据仓库
  - wttr.in/Open-Meteo: 天气API (带1小时缓存)
  
  【Props】
  - planId?: 可选，筛选特定计划下的任务
-->
<template>
  <div class="timeline-container card">
    <!-- ========== 头部区域（扁平化布局） ========== -->
    <div class="header-compact">
      <!-- 左侧：日期信息组 -->
      <div class="date-section">
        <!-- 集成式日期选择器 -->
        <div class="date-picker">
          <span class="date-primary">{{ primaryDate }}</span>
          <span class="date-secondary">{{ yearMonth }}</span>
          
        </div>
        
        <!-- 胶囊视图切换器 -->
        <div class="view-switcher">
          <button 
            v-for="mode in viewModes" 
            :key="mode.value"
            class="view-mode-btn"
            :class="{ active: viewMode === mode.value }"
            @click="viewMode = mode.value"
          >
            {{ mode.label }}
          </button>
        </div>
      </div>
      
      <!-- 右侧：天气信息 -->
      <div class="weather-info-compact" v-if="weather">
        <span class="weather-icon">{{ weatherIcon }}</span>
        <div class="weather-main">
          <span class="weather-temp">{{ weather.temp }}°</span>
          <span class="weather-desc">{{ weather.description }}</span>
          <span class="weather-location" v-if="weather.location">· {{ weather.location }}</span>
        </div>
      </div>
    </div>

    <!-- ========== 管理模式（单日/三日/一周） ========== -->
    <div class="timeline-wrapper" :class="{ 'three-day-mode': viewMode === 'three-day' }">
      <!-- 左侧: 时间刻度列 (00:00 - 24:00) -->
      <div class="time-axis">
        <div 
          v-for="hour in hours" 
          :key="hour" 
          class="hour-mark"
          :class="{ 'current-hour': isCurrentHour(hour) }"
          :style="{ top: ((hour - START_HOUR) / TOTAL_HOURS * 100) + '%' }"
        >
          <span class="hour-label">{{ formatHour(hour) }}</span>
          <div class="hour-line"></div>
        </div>
      </div>

      <!-- ========== 单日视图 ========== -->
      <div 
        v-if="viewMode === 'single'"
        class="events-area" 
        ref="eventsAreaRef"
        @dragover="handleDragOver"
        @drop="handleDragEnd"
      >
        <!-- 当前时间指示器 -->
        <div 
          class="current-time-indicator" 
          :style="{ top: currentTimePosition + '%' }"
        >
          <div class="indicator-dot"></div>
          <div class="indicator-line"></div>
        </div>

        <!-- 事件块 -->
        <div 
          v-for="event in sortedEvents" 
          :key="event.id"
          class="event-block"
          :class="[
            event.type, 
            { completed: event.completed, dragging: draggedEvent?.id === event.id, 'is-now': isEventNow(event) }
          ]"
          :style="getEventStyle(event)"
          draggable="true"
          @mouseenter="handleMouseEnter($event, event)"
          @mouseleave="handleMouseLeave"
          @dragstart="handleDragStart($event, event)"
          @dragend="handleDragEnd"
          @click="handleEventClick(event)"
        >
          <div class="event-icon">{{ getEventIcon(event) }}</div>
          <div class="event-content">
            <div class="event-main-line">
              <span
                v-if="event.originalData?.priority"
                class="priority-dot"
                :class="event.originalData.priority"
              ></span>
              <span class="event-title">{{ event.title }}</span>
              <span
                v-if="event.endHour - event.startHour >= 0.75"
                class="event-time"
              >{{ formatEventTime(event) }}</span>
            </div>
            <div
              v-if="event.originalData?.progress !== undefined && event.endHour - event.startHour >= 1"
              class="event-progress"
            >
              <div class="progress-track">
                <div
                  class="progress-fill"
                  :style="{ width: event.originalData.progress + '%' }"
                ></div>
              </div>
            </div>
          </div>
          <!-- 顶部拉伸手柄 -->
          <div 
            class="resize-handle resize-handle-top" 
            @mousedown.stop="startResize($event, event, 'top')"
            @click.stop
          ></div>
          <!-- 底部拉伸手柄 -->
          <div 
            class="resize-handle resize-handle-bottom" 
            @mousedown.stop="startResize($event, event, 'bottom')"
            @click.stop
          ></div>
          <!-- 溢出指示器 -->
          <div 
            v-if="event.totalColumns && event.totalColumns > MAX_VISIBLE_COLUMNS && event.columnIndex === MAX_VISIBLE_COLUMNS - 1" 
            class="overflow-badge"
          >
            +{{ event.totalColumns - MAX_VISIBLE_COLUMNS }}
          </div>
        </div>

        <!-- 全局 Tooltip -->
        <EventTooltip
          :visible="!!activeTooltip && !!activeEvent"
          :event="activeEvent"
          :position="mousePosition"
          :format-event-time-detailed="formatEventTimeDetailed"
        />

        <!-- 拖拽反馈元素 -->
        <template v-if="isDragging && draggedEvent && dragDeltaHour !== 0">
          <!-- 预期落点矩形（极淡背景引导） -->
          <div 
            class="drop-placeholder"
            :style="{
              top: dragPreviewTop + '%',
              height: dragPreviewHeight + '%'
            }"
          ></div>
          
          <!-- 简洁时间提示（紧随占位框顶部） -->
          <div 
            class="drag-time-hint"
            :class="{ 'high-precision': isHighPrecision }"
            :style="{
              top: `calc(${dragPreviewTop}% - 24px)`,
              left: '50%',
              transform: 'translateX(-50%)'
            }"
          >
            <span class="hint-mode">{{ precisionLabel }}</span>
            <span class="hint-time">{{ formatSnapTime(snapStartHour) }}</span>
            <span class="hint-separator"></span>
            <span class="hint-time">{{ formatSnapTime(snapEndHour) }}</span>
          </div>

        </template>

        <!-- 空状态 -->
        <div v-if="sortedEvents.length === 0" class="empty-state">
          <span class="empty-icon">📅</span>
          <span class="empty-text">今天暂无日程安排</span>
        </div>
      </div>

      <!-- ========== 一周视图 ========== -->
      <div v-else-if="viewMode === 'week'" class="events-area-week">
        <div 
          v-for="day in weekDays" 
          :key="day.dateStr" 
          class="day-column"
          :class="{ 'is-today': day.isToday }"
        >
          <!-- 日期头部 -->
          <div class="day-header">
            <span class="day-label">{{ day.label }}</span>
            <span class="day-date">{{ day.shortDate }}</span>
          </div>
          <!-- 事件区域 -->
          <div class="day-events">
            <!-- 当前时间指示器（仅今天列显示） -->
            <div 
              v-if="day.isToday"
              class="current-time-indicator" 
              :style="{ top: currentTimePosition + '%' }"
            >
              <div class="indicator-dot"></div>
              <div class="indicator-line"></div>
            </div>

            <!-- 事件块 -->
            <div 
              v-for="event in getEventsForDay(day.dateStr || '', 2)" 
              :key="event.id"
              class="event-block"
              :class="[event.type, { completed: event.completed }]"
              :style="getEventStyle(event)"
              @mouseenter="handleMouseEnter($event, event)"
              @mouseleave="handleMouseLeave"
              @click="handleEventClick(event)"
            >
              <div class="event-icon">{{ getEventIcon(event) }}</div>
              <div class="event-content">
                <span class="event-title">{{ event.title }}</span>
              </div>
              <!-- 溢出指示器 -->
              <div 
                v-if="event.totalColumns && event.totalColumns > 2 && event.columnIndex === 1" 
                class="overflow-badge"
              >
                +{{ event.totalColumns - 2 }}
              </div>
            </div>

            <!-- 空状态 -->
            <div v-if="getEventsForDay(day.dateStr || '').length === 0" class="empty-state-mini">
              <span class="empty-icon-mini">-</span>
            </div>
          </div>
        </div>

        <!-- 全局 Tooltip -->
        <EventTooltip
          :visible="!!activeTooltip && !!activeEvent"
          :event="activeEvent"
          :position="mousePosition"
          :format-event-time-detailed="formatEventTimeDetailed"
        />
      </div>

      <!-- ========== 三日视图 ========== -->
      <div v-else class="events-area-multi">
        <div 
          v-for="(day, index) in threeDays" 
          :key="day.dateStr" 
          class="day-column"
          :class="{ 'is-today': index === 0 }"
        >
          <!-- 日期头部 -->
          <div class="day-header">
            <span class="day-label">{{ day.label }}</span>
            <span class="day-date">{{ day.shortDate }}</span>
          </div>
          <!-- 事件区域 -->
          <div 
            class="day-events"
            :ref="el => { if (el) dayEventsRefs[index] = el as HTMLElement }"
            @dragover="handleDragOver"
            @drop="handleDragEnd"
          >
            <!-- 当前时间指示器（仅今天列显示） -->
            <div 
              v-if="index === 0"
              class="current-time-indicator" 
              :style="{ top: currentTimePosition + '%' }"
            >
              <div class="indicator-dot"></div>
              <div class="indicator-line"></div>
            </div>

            <!-- 事件块 -->
            <div 
              v-for="event in getEventsForDay(day.dateStr, 3)" 
              :key="event.id"
              class="event-block"
              :class="[
                event.type, 
                { completed: event.completed, dragging: draggedEvent?.id === event.id }
              ]"
              :style="getEventStyle(event)"
              draggable="true"
              @mouseenter="handleMouseEnter($event, event)"
              @mouseleave="handleMouseLeave"
              @dragstart="handleDragStart($event, event)"
              @click="handleEventClick(event)"
            >
              <div class="event-icon">{{ getEventIcon(event) }}</div>
              <div class="event-content">
                <span class="event-title">{{ event.title }}</span>
                <span class="event-time">{{ formatEventTime(event) }}</span>
              </div>
              <!-- 溢出指示器 -->
              <div 
                v-if="event.totalColumns && event.totalColumns > 3 && event.columnIndex === 2" 
                class="overflow-badge"
              >
                +{{ event.totalColumns - 3 }}
              </div>
            </div>

            <!-- 空状态 -->
            <div v-if="getEventsForDay(day.dateStr).length === 0" class="empty-state-mini">
              <span class="empty-icon-mini">-</span>
            </div>
          </div>
        </div>

        <!-- 全局 Tooltip -->
        <EventTooltip
          :visible="!!activeTooltip && !!activeEvent"
          :event="activeEvent"
          :position="mousePosition"
          :format-event-time-detailed="formatEventTimeDetailed"
        />
      </div>
    </div>

    <!-- ========== 任务/日程详情弹窗（Teleport 到 body 避免父容器 transform 影响 fixed 定位） ========== -->
    <Teleport to="body">
      <transition name="popover-fade">
        <div
          v-if="popoverVisible && popoverTaskId !== null"
          ref="popoverAnchorRef"
          class="popover-anchor"
          :style="{
            left: popoverPosition.x + 'px',
            top: popoverPosition.y + 'px'
          }"
        >
          <TaskDetailPopover
            v-if="popoverType === 'task'"
            :taskId="popoverTaskId"
            :activeDate="popoverActiveDate"
            @close="closePopover"
            @split="handleSplit"
            @popoverEnter="handlePopoverEnter"
            @popoverLeave="handlePopoverLeave"
          />
          <ScheduleDetailPopover
            v-else
            :scheduleId="popoverTaskId"
            @close="closePopover"
            @popoverEnter="handlePopoverEnter"
            @popoverLeave="handlePopoverLeave"
          />
        </div>
      </transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted, watchEffect, nextTick } from "vue";
import { useTaskStore } from "@/store/tasks";
import { useScheduleStore } from "@/store/schedules";
import { useRouter } from "vue-router";
import TaskDetailPopover from "@/components/task/TaskDetailPopover.vue";
import ScheduleDetailPopover from "@/components/schedule/ScheduleDetailPopover.vue";
import EventTooltip from "./EventTooltip.vue";

interface TimelineEvent {
  id: string | number;
  title: string;
  type: 'task' | 'work' | 'study' | 'exercise' | 'meeting' | 'focus' | 'schedule' | 'meal' | 'break';
  startHour: number;
  endHour: number;
  completed: boolean;
  originalData: any;
  columnIndex?: number; // 贪心分配到的列号
  totalColumns?: number; // 所在重叠组的总列数
  columnSpan?: number;   // 右侧扩展后占用的列数
  groupId?: number;      // 重叠组ID
}

const MAX_VISIBLE_COLUMNS = 4;

// ========== Google Calendar 风格重叠布局 ==========

// 统一分钟精度，消除浮点误差（如 14:00 ≠ 14.00000001）
const rh = (h: number) => Math.round(h * 60) / 60;

function eventsOverlap(e1: TimelineEvent, e2: TimelineEvent): boolean {
  return rh(e1.startHour) < rh(e2.endHour) && rh(e2.startHour) < rh(e1.endHour);
}

// 按 startHour 升序、endHour 降序排序（长事件优先）
function sortEvents(events: TimelineEvent[]): TimelineEvent[] {
  return [...events].sort((a, b) => a.startHour - b.startHour || b.endHour - a.endHour);
}

// 将重叠事件分组（任何时间交集都算同组）
function groupOverlappingEvents(events: TimelineEvent[]): TimelineEvent[][] {
  if (events.length === 0) return [];
  const sorted = sortEvents(events);
  const groups: TimelineEvent[][] = [];
  let current: TimelineEvent[] = [sorted[0]];
  let groupMaxEnd = sorted[0].endHour;

  for (let i = 1; i < sorted.length; i++) {
    if (rh(sorted[i].startHour) < rh(groupMaxEnd)) {
      current.push(sorted[i]);
      groupMaxEnd = Math.max(groupMaxEnd, sorted[i].endHour);
    } else {
      groups.push(current);
      current = [sorted[i]];
      groupMaxEnd = sorted[i].endHour;
    }
  }
  groups.push(current);
  return groups;
}

// 组内贪心分列：找第一个可用列，start == end 时复用列
function assignWithinGroup(group: TimelineEvent[]): TimelineEvent[] {
  const sorted = sortEvents(group);
  const colEnds: number[] = [];

  const result = sorted.map(evt => {
    let col = 0;
    while (col < colEnds.length && rh(colEnds[col]) > rh(evt.startHour)) col++;
    if (col >= colEnds.length) colEnds.push(evt.endHour);
    else colEnds[col] = evt.endHour;
    return { ...evt, columnIndex: col, totalColumns: 0, columnSpan: 1 };
  });

  const totalCols = colEnds.length;
  for (const evt of result) evt.totalColumns = totalCols;
  return result;
}

// 右侧扩展：检查右侧列是否有冲突事件，无冲突则扩占领列
function expandRight(group: TimelineEvent[]): TimelineEvent[] {
  for (const evt of group) {
    for (let c = evt.columnIndex! + 1; c < evt.totalColumns!; c++) {
      const conflict = group.some(
        other => other.columnIndex === c && eventsOverlap(evt, other)
      );
      if (conflict) break;
      evt.columnSpan!++;
    }
  }
  return group;
}

// 主入口
function assignColumnsToEvents(events: TimelineEvent[], maxColumns: number = MAX_VISIBLE_COLUMNS): TimelineEvent[] {
  if (events.length === 0) return events;

  const groups = groupOverlappingEvents(events);
  const result: TimelineEvent[] = [];

  groups.forEach((group, gid) => {
    const assigned = assignWithinGroup(group);
    const expanded = expandRight(assigned);
    for (const evt of expanded) {
      evt.groupId = gid;
      evt.totalColumns = Math.min(evt.totalColumns!, maxColumns);
      evt.columnSpan = Math.min(evt.columnSpan!, maxColumns - evt.columnIndex!);
    }
    result.push(...expanded);
  });

  return result;
}

function getOverlapGroup(events: TimelineEvent[], targetEvent: TimelineEvent): TimelineEvent[] {
  return events.filter(e => eventsOverlap(e, targetEvent));
}

const props = defineProps<{ planId?: number }>();

const taskStore = useTaskStore();
const scheduleStore = useScheduleStore();
const router = useRouter();

const todayStr = new Date().toISOString().slice(0, 10);

const hours = Array.from({ length: 25 }, (_, i) => i); // 0:00 - 24:00

// 当前时间相关
const currentMinute = ref(new Date().getHours() * 60 + new Date().getMinutes());
let timeUpdateInterval: number | null = null;

// 拖拽状态
const draggedEvent = ref<TimelineEvent | null>(null);
const dragDeltaHour = ref(0);
const eventsAreaRef = ref<HTMLElement | null>(null);
const isDragging = ref(false);
const dragMouseY = ref(0);
const dragPreviewTop = ref(0);
const dragPreviewHeight = ref(0);

// ========== 速度感知高精度拖动配置 ==========
// 标准吸附间隔：15分钟
const NORMAL_INTERVAL = 0.25;
// 高精度吸附间隔：5分钟
const HIGH_PRECISION_INTERVAL = 1 / 12;
// 速度阈值（像素/毫秒），低于此值进入高精度模式
const DRAG_SPEED_THRESHOLD = 0.05;
// 退出高精度模式的阈值（滞后，防止频繁切换）
const DRAG_SPEED_EXIT_THRESHOLD = DRAG_SPEED_THRESHOLD * 1.5;


// 速度检测状态
let lastDragTime = 0;
let lastDragY = 0;
const speedHistory: number[] = []; // 移动平均滤波
const isHighPrecision = ref(false);


// 当前使用的吸附间隔（根据速度动态切换）
const currentSnapInterval = computed(() =>
  isHighPrecision.value ? HIGH_PRECISION_INTERVAL : NORMAL_INTERVAL
);

// 吸附后的开始和结束时间
const snapStartHour = computed(() => {
  if (!draggedEvent.value) return 0;
  return draggedEvent.value.startHour + dragDeltaHour.value;
});

const snapEndHour = computed(() => {
  if (!draggedEvent.value) return 0;
  return draggedEvent.value.endHour + dragDeltaHour.value;
});

// 精度模式标签
const precisionLabel = computed(() =>
  isHighPrecision.value ? '精细' : '标准'
);



// 时间格式化
function formatSnapTime(hour: number): string {
  const h = Math.floor(hour);
  const m = Math.round((hour - h) * 60);
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

// 监听拖拽状态，更新预览位置
watchEffect(() => {
  if (!draggedEvent.value || dragDeltaHour.value === 0) return;
  const newStartHour = draggedEvent.value.startHour + dragDeltaHour.value;
  const duration = draggedEvent.value.endHour - draggedEvent.value.startHour;
  
  dragPreviewTop.value = ((newStartHour - START_HOUR) / TOTAL_HOURS) * 100;
  dragPreviewHeight.value = (duration / TOTAL_HOURS) * 100;
});

// 调整大小状态
const resizingEvent = ref<TimelineEvent | null>(null);
const resizeEdge = ref<'top' | 'bottom'>('bottom');
const resizeDeltaHour = ref(0);

// 三日视图的事件区域引用
const dayEventsRefs = ref<HTMLElement[]>([]);

// ========== Tooltip 状态管理 ==========
const activeTooltip = ref<string | number | null>(null);
const mousePosition = ref({ x: 0, y: 0 });
const activeEvent = ref<TimelineEvent | null>(null);

// ========== Popover 状态管理（任务/日程详情弹窗） ==========
const popoverTaskId = ref<number | null>(null);
const popoverActiveDate = ref(todayStr);
const popoverVisible = ref(false);
const popoverPosition = ref({ x: 0, y: 0 });
const popoverType = ref<'task' | 'schedule'>('task');
let showPopoverTimer: number | null = null;
let hidePopoverTimer: number | null = null;
let pendingPopoverEvent: HTMLElement | null = null;
let pendingPopoverMouse = { x: 0, y: 0 };
const popoverAnchorRef = ref<HTMLElement | null>(null);

function clearPopoverTimers() {
  if (showPopoverTimer) { clearTimeout(showPopoverTimer); showPopoverTimer = null; }
  if (hidePopoverTimer) { clearTimeout(hidePopoverTimer); hidePopoverTimer = null; }
  // 清除延迟期间的 mousemove 追踪
  if (pendingPopoverEvent) {
    pendingPopoverEvent.removeEventListener('mousemove', trackPendingMouse);
    pendingPopoverEvent = null;
  }
}

function trackPendingMouse(e: MouseEvent) {
  pendingPopoverMouse.x = e.clientX;
  pendingPopoverMouse.y = e.clientY;
}

function handlePopoverEnter() {
  // 鼠标进入弹窗，取消隐藏定时器
  if (hidePopoverTimer) { clearTimeout(hidePopoverTimer); hidePopoverTimer = null; }
}

function handlePopoverLeave() {
  // 鼠标离开弹窗，延迟渐隐
  hidePopoverTimer = window.setTimeout(() => {
    closePopover();
  }, 200);
}


  async function handleSplit() {
    if (popoverTaskId.value === null) return;
    try {
      await taskStore.splitTask(popoverTaskId.value, popoverActiveDate.value);
    } catch (err) {
      console.error('拆解任务失败:', err);
    }
    // 延迟关闭 popover，让 Vue 先完成 DOM 更新，避免过渡动画占用渲染批次
    nextTick(() => closePopover());
  }

function closePopover() {
  clearPopoverTimers();
  if (popoverVisible.value) {
    // 先触发渐隐动画（popoverVisible = false 触发 transition leave）
    popoverVisible.value = false;
    // 延迟清除 taskId，让 transition 动画完整播放（匹配 CSS 0.25s 过渡时间）
    setTimeout(() => {
      popoverTaskId.value = null;
      popoverType.value = 'task';
    }, 250);
  } else {
    popoverTaskId.value = null;
    popoverType.value = 'task';
  }
}

// ========== 视图模式（单日/三日/一周） ==========
const viewMode = ref<'single' | 'three-day' | 'week'>('single');

const threeDays = computed(() => {
  const today = new Date();
  return [0, 1, 2].map(offset => {
    const date = new Date(today);
    date.setDate(today.getDate() + offset);
    const dateStr = date.toISOString().slice(0, 10);
    const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    return {
      dateStr,
      label: offset === 0 ? '今天' : offset === 1 ? '明天' : '后天',
      weekday: weekdays[date.getDay()],
      shortDate: `${date.getMonth() + 1}/${date.getDate()}`
    };
  });
});

const weekDays = computed(() => {
  const today = new Date();
  const dayOfWeek = today.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(today);
  monday.setDate(today.getDate() + mondayOffset);
  return [0, 1, 2, 3, 4, 5, 6].map(offset => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + offset);
    const dateStr = date.toISOString().slice(0, 10);
    const weekdays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    const isToday = dateStr === todayStr;
    return {
      dateStr,
      label: weekdays[offset],
      shortDate: `${date.getMonth() + 1}/${date.getDate()}`,
      isToday
    };
  });
});

const viewModes: { value: 'single' | 'three-day' | 'week'; label: string }[] = [
  { value: 'single', label: '单日' },
  { value: 'three-day', label: '三日' },
  { value: 'week', label: '一周' }
];
const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

const primaryDate = computed(() => {
  if (viewMode.value === 'single') {
    return `${weekdayText.value} ${todayDate.value}`;
  } else {
    const days = viewMode.value === 'three-day' ? threeDays.value : weekDays.value;
    return `${days[0].shortDate}-${days[days.length - 1].shortDate}`;
  }
});

const yearMonth = computed(() => {
  const today = new Date();
  return `${today.getFullYear()}年${today.getMonth() + 1}月`;
});

const todayDate = computed(() => {
  const today = new Date();
  return today.getDate();
});

const weekdayText = computed(() => WEEKDAYS[new Date().getDay()]);


function handleGlobalKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    activeTooltip.value = null;
    activeEvent.value = null;
    closePopover();
  }
}

interface WeatherData {
  temp: number;
  description: string;
  icon: string;
  humidity?: number;
  windSpeed?: number;
  location?: string;
}

const weather = ref<WeatherData | null>(null);
const weatherLoading = ref(true);

// 天气代码到图标的映射 (基于 wttr.in weatherCode)
const weatherCodeToIcon: Record<string, string> = {
  // 晴天
  '113': '☀️',  // Sunny
  '116': '⛅',  // Partly cloudy
  '119': '🌤️', // Cloudy  
  '122': '☁️',  // Overcast
  
  // 雾
  '143': '🌫️', // Mist
  '248': '🌫️', // Fog
  '260': '🌫️', // Freezing fog
  
  // 雨
  '176': '🌦️', // Patchy rain
  '179': '🌨️', // Patchy snow
  '182': '🌧️', // Patchy sleet
  '185': '🌧️', // Patchy freezing drizzle
  '200': '⛈️', // Thunder
  '227': '❄️', // Blowing snow
  '230': '❄️', // Blizzard
  '263': '🌦️', // Patchy light drizzle
  '266': '🌦️', // Light drizzle
  '281': '🌧️', // Freezing drizzle
  '284': '🌧️', // Heavy freezing drizzle
  '293': '🌦️', // Patchy light rain
  '296': '🌧️', // Light rain
  '299': '🌧️', // Moderate rain
  '302': '🌧️', // Heavy rain
  '305': '🌧️', // Heavy rain
  '308': '🌧️', // Heavy rain
  '311': '🌧️', // Freezing rain
  '314': '🌧️', // Heavy freezing rain
  '317': '🌨️', // Sleet
  '320': '🌨️', // Heavy sleet
  '323': '🌨️', // Patchy snow
  '326': '🌨️', // Light snow
  '329': '❄️', // Moderate snow
  '332': '❄️', // Heavy snow
  '335': '❄️', // Heavy snow
  '338': '❄️', // Heavy snow
  '350': '🌨️', // Ice pellets
  '353': '🌦️', // Rain shower
  '356': '🌧️', // Heavy rain shower
  '359': '🌧️', // Torrential rain
  '362': '🌨️', // Sleet showers
  '365': '🌨️', // Heavy sleet showers
  '368': '🌨️', // Snow showers
  '371': '❄️', // Heavy snow showers
  '374': '🌨️', // Ice pellets
  '377': '🌨️', // Heavy ice pellets
  '386': '⛈️', // Thunder with rain
  '389': '⛈️', // Thunder with heavy rain
  '392': '⛈️', // Thunder with snow
  '395': '⛈️', // Heavy thunder snow
};

// 天气描述到图标的映射
const weatherDescToIcon: Record<string, string> = {
  '晴': '☀️',
  '晴天': '☀️',
  'Sunny': '☀️',
  'Clear': '☀️',
  '多云': '⛅',
  'Partly cloudy': '⛅',
  'Cloudy': '🌤️',
  '阴': '☁️',
  '阴天': '☁️',
  'Overcast': '☁️',
  '小雨': '🌦️',
  '中雨': '🌧️',
  '大雨': '🌧️',
  '暴雨': '⛈️',
  'Rain': '🌧️',
  'Light rain': '🌦️',
  'Heavy rain': '🌧️',
  '雷阵雨': '⛈️',
  'Thunderstorm': '⛈️',
  '小雪': '🌨️',
  '中雪': '❄️',
  '大雪': '❄️',
  'Snow': '❄️',
  '雾': '🌫️',
  '霾': '🌫️',
  'Fog': '🌫️',
  'Mist': '🌫️',
  'Haze': '🌫️',
};

const weatherIcon = computed(() => {
  if (!weather.value) return '🌤️';
  
  // 优先使用天气代码匹配
  const code = weather.value.icon;
  if (code && weatherCodeToIcon[code]) {
    return weatherCodeToIcon[code];
  }
  
  // 然后尝试描述匹配
  const desc = weather.value.description;
  if (desc) {
    // 精确匹配
    if (weatherDescToIcon[desc]) {
      return weatherDescToIcon[desc];
    }
    // 模糊匹配
    for (const [key, icon] of Object.entries(weatherDescToIcon)) {
      if (desc.toLowerCase().includes(key.toLowerCase()) || 
          key.toLowerCase().includes(desc.toLowerCase())) {
        return icon;
      }
    }
  }
  
  return '🌤️';
});

// 获取天气数据 - 多数据源方案
async function fetchWeather() {
  weatherLoading.value = true;
  
  const cacheKey = 'weather_cache';
  const cachedData = localStorage.getItem(cacheKey);
  
  if (cachedData) {
    try {
      const cache = JSON.parse(cachedData);
      const cacheTime = cache.timestamp || 0;
      if (Date.now() - cacheTime < 60 * 60 * 1000) {
        weather.value = cache.data;
        weatherLoading.value = false;
        return;
      }
    } catch { /* ignore */ }
  }
  
  // 定位：优先 GPS → 回退 IP
  let location = '';
  let geoLat: number | null = null;
  let geoLon: number | null = null;

  // 步骤1: 尝试浏览器 GPS
  try {
    const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000, maximumAge: 600000 });
    });
    geoLat = pos.coords.latitude;
    geoLon = pos.coords.longitude;
    // 反向地理编码获取城市名
    try {
      const revRes = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${geoLat}&lon=${geoLon}&zoom=10`, {
        signal: AbortSignal.timeout(3000)
      });
      if (revRes.ok) {
        const revData = await revRes.json();
        location = revData.address?.city || revData.address?.town || revData.address?.county || '';
      }
    } catch { /* ignore */ }
  } catch {
    // GPS 不可用，回退 IP 定位
    try {
      const ipResponse = await fetch('https://ipapi.co/json/', { signal: AbortSignal.timeout(3000) });
      if (ipResponse.ok) {
        const ipData = await ipResponse.json();
        location = ipData.city || '';
        geoLat = ipData.latitude;
        geoLon = ipData.longitude;
      }
    } catch { /* ignore */ }
  }
  
  // 步骤2: 主数据源 wttr.in
  try {
    const weatherUrl = location
      ? `https://wttr.in/${encodeURIComponent(location)}?format=j1&lang=zh`
      : 'https://wttr.in/?format=j1&lang=zh';
      
    const response = await fetch(weatherUrl, { signal: AbortSignal.timeout(5000) });
    
    if (response.ok) {
      const data = await response.json();
      const currentCondition = data.current_condition?.[0];
      
      if (currentCondition) {
        let description = currentCondition.lang_zh?.[0]?.value || '';
        if (!description) {
          description = currentCondition.weatherDesc?.[0]?.value || '';
          const translations: Record<string, string> = {
            'Sunny': '晴', 'Clear': '晴', 'Partly cloudy': '多云', 'Cloudy': '多云',
            'Overcast': '阴', 'Mist': '薄雾', 'Fog': '雾',
            'Light rain': '小雨', 'Rain': '雨', 'Heavy rain': '大雨',
            'Light snow': '小雪', 'Snow': '雪', 'Heavy snow': '大雪', 'Thunderstorm': '雷阵雨',
          };
          description = translations[description] || description;
        }
        
        const weatherData: WeatherData = {
          temp: parseInt(currentCondition.temp_C) || 0,
          description: description || '晴',
          icon: currentCondition.weatherCode || '113',
          humidity: parseInt(currentCondition.humidity) || 0,
          windSpeed: parseInt(currentCondition.windspeedKmph) || 0,
          location: location || ''
        };
        
        localStorage.setItem(cacheKey, JSON.stringify({ timestamp: Date.now(), data: weatherData }));
        weather.value = weatherData;
        weatherLoading.value = false;
        return;
      }
    }
  } catch { /* wttr.in failed, try fallback */ }
  
  // 步骤3: 备用 Open-Meteo（使用实际坐标或 IP 定位坐标，不再硬编码北京）
  try {
    const lat = geoLat ?? 39.9042;
    const lon = geoLon ?? 116.4074;
    
    const response = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=Asia/Shanghai`,
      { signal: AbortSignal.timeout(5000) }
    );
    
    if (response.ok) {
      const data = await response.json();
      const current = data.current;
      
      if (current) {
        const wmoCodeToDesc: Record<number, string> = {
          0: '晴', 1: '晴', 2: '多云', 3: '阴', 45: '雾', 48: '雾',
          51: '小雨', 53: '小雨', 55: '中雨', 61: '小雨', 63: '中雨', 65: '大雨',
          71: '小雪', 73: '中雪', 75: '大雪', 80: '阵雨', 81: '阵雨', 82: '暴雨',
          95: '雷阵雨', 96: '雷阵雨', 99: '雷阵雨'
        };
        
        const weatherData: WeatherData = {
          temp: Math.round(current.temperature_2m) || 0,
          description: wmoCodeToDesc[current.weather_code] || '晴',
          icon: String(current.weather_code) || '0',
          location: location || (geoLat ? '' : '')
        };
        
        localStorage.setItem(cacheKey, JSON.stringify({ timestamp: Date.now(), data: weatherData }));
        weather.value = weatherData;
        weatherLoading.value = false;
        return;
      }
    }
  } catch { /* Open-Meteo failed */ }
  
  // 最终兜底
  weather.value = { temp: 20, description: '晴', icon: '113', humidity: 50, windSpeed: 10, location: location || '' };
  weatherLoading.value = false;
}

// 时间轴配置
const START_HOUR = 0;
const END_HOUR = 24;
const TOTAL_HOURS = END_HOUR - START_HOUR;

// 合并任务和日程为时间轴事件（带列分配）
const sortedEvents = computed<TimelineEvent[]>(() => {
  const events: TimelineEvent[] = [];

  // 处理日程
  scheduleStore.schedules
    .filter(s => s.date === todayStr)
    .forEach(s => {
      const startHour = parseTimeToHour(s.start_time);
      const endHour = parseTimeToHour(s.end_time);
      
      events.push({
        id: 's-' + s.id,
        title: s.title,
        type: getScheduleType(s.title),
        startHour: Math.max(START_HOUR, startHour),
        endHour: Math.min(END_HOUR, endHour),
        completed: s.completed || false,
        originalData: s
      });
    });

  // 处理任务 - 显示所有今日任务
  const todayTasks = taskStore.tasks.filter(
    t => t != null && t.start_date <= todayStr && t.end_date >= todayStr && (!props.planId || t.plan_id === props.planId)
  );
  
  todayTasks.forEach((t) => {
    let startHour = parseTimeToHour(t.start_time);
    let endHour = parseTimeToHour(t.end_time);
    
    // 如果任务没有时间信息，给它分配一个默认位置
    if ((startHour === 0 && endHour === 0) || isNaN(startHour) || isNaN(endHour)) {
      // 从9点开始，默认1小时
      startHour = 9;
      endHour = 10;
    } else {
      // 确保时间有效，最短 15 分钟可见
      startHour = Math.max(START_HOUR, startHour);
      endHour = Math.min(END_HOUR, Math.max(startHour + 0.25, endHour));
    }
    
    events.push({
      id: 't-' + t.id,
      title: t.title,
      type: getTaskType(t),
      startHour,
      endHour,
      completed: t.status === 'done',
      originalData: t
    });
  });

  // 为重叠事件分配列索引
  return assignColumnsToEvents(events);
});

// 当前时间指示器位置
const currentTimePosition = computed(() => {
  const currentHour = currentMinute.value / 60;
  return ((currentHour - START_HOUR) / TOTAL_HOURS) * 100;
});

// ========== 三日视图：获取指定日期的事件 ==========
function getEventsForDay(dateStr: string | null, maxColumns: number = MAX_VISIBLE_COLUMNS): TimelineEvent[] {
  const events: TimelineEvent[] = [];

  // 如果dateStr为null，返回空数组
  if (!dateStr) return events;

  // 处理日程
  scheduleStore.getByDate(dateStr)
    .forEach(s => {
      const startHour = parseTimeToHour(s.start_time);
      const endHour = parseTimeToHour(s.end_time);
      
      events.push({
        id: 's-' + s.id + '-' + dateStr,
        title: s.title,
        type: getScheduleType(s.title),
        startHour: Math.max(START_HOUR, startHour),
        endHour: Math.min(END_HOUR, endHour),
        completed: s.completed || false,
        originalData: s
      });
    });

  // 处理任务
  const dayTasks = taskStore.tasks.filter(
    t => t != null && t.start_date <= dateStr && t.end_date >= dateStr && (!props.planId || t.plan_id === props.planId)
  );
  
  const occupiedSlots: number[] = [];
  
  dayTasks.forEach((t) => {
    let startHour = parseTimeToHour(t.start_time);
    let endHour = parseTimeToHour(t.end_time);
    
    if ((startHour === 0 && endHour === 0) || isNaN(startHour) || isNaN(endHour)) {
      let defaultHour = 9;
      while (occupiedSlots.includes(defaultHour) && defaultHour < END_HOUR) {
        defaultHour++;
      }
      startHour = defaultHour;
      endHour = defaultHour + 1;
      occupiedSlots.push(defaultHour);
    } else {
      startHour = Math.max(START_HOUR, startHour);
      endHour = Math.min(END_HOUR, Math.max(startHour + 0.25, endHour));
      for (let h = Math.floor(startHour); h < Math.floor(endHour); h++) {
        occupiedSlots.push(h);
      }
    }
    
    events.push({
      id: 't-' + t.id + '-' + dateStr,
      title: t.title,
      type: getTaskType(t),
      startHour,
      endHour,
      completed: t.status === 'done',
      originalData: t
    });
  });

  // 为重叠事件分配列索引
  return assignColumnsToEvents(events, maxColumns);
}

// 辅助函数
function parseTimeToHour(timeStr?: string | null): number {
  if (!timeStr) return 0;
  const [h, m] = timeStr.split(':').map(Number);
  const hour = h + (m || 0) / 60;
  return isNaN(hour) ? 0 : hour;
}

function getScheduleType(title: string): TimelineEvent['type'] {
  const lowerTitle = title.toLowerCase();
  if (lowerTitle.includes('lunch') || lowerTitle.includes('午餐') || lowerTitle.includes('饭')) {
    return 'meal';
  }
  if (lowerTitle.includes('break') || lowerTitle.includes('休息')) {
    return 'break';
  }
  return 'schedule';
}

function getTaskType(task: any): TimelineEvent['type'] {
  const title = (task.title || '').toLowerCase();
  if (title.includes('focus') || title.includes('专注') || title.includes('番茄')) {
    return 'focus';
  }
  if (title.includes('work') || title.includes('工作') || title.includes('开发') || title.includes('编码') || title.includes('code')) {
    return 'work';
  }
  if (title.includes('study') || title.includes('学习') || title.includes('阅读') || title.includes('看书') || title.includes('课程')) {
    return 'study';
  }
  if (title.includes('exercise') || title.includes('运动') || title.includes('健身') || title.includes('跑步') || title.includes('run') || title.includes('瑜伽')) {
    return 'exercise';
  }
  if (title.includes('meeting') || title.includes('会议') || title.includes('讨论') || title.includes('汇报') || title.includes('review')) {
    return 'meeting';
  }
  return 'task';
}

function getEventIcon(event: TimelineEvent): string {
  if (event.completed) return '✓';

  switch (event.type) {
    case 'work': return '💼';
    case 'study': return '📚';
    case 'exercise': return '🏃';
    case 'meeting': return '🤝';
    case 'focus': return '🎯';
    case 'meal': return '🍽️';
    case 'break': return '☕';
    case 'schedule': return '📌';
    case 'task':
    default: return '📋';
  }
}

/** 判断事件块是否在当前时间指针上 */
function isEventNow(event: TimelineEvent): boolean {
  const currentHour = currentMinute.value / 60;
  return currentHour >= event.startHour && currentHour <= event.endHour;
}

function getEventStyle(event: TimelineEvent): Record<string, string> {
  let top = ((event.startHour - START_HOUR) / TOTAL_HOURS) * 100;
  let height = ((event.endHour - event.startHour) / TOTAL_HOURS) * 100;
  
  // 安全检查：防止 NaN 导致所有块堆叠在顶部
  if (isNaN(top)) top = 0;
  if (isNaN(height)) height = 4;
  
  // 如果正在调整这个事件的大小，动态更新高度
  if (resizingEvent.value?.id === event.id && resizeDeltaHour.value !== 0) {
    if (resizeEdge.value === 'top') {
      const newStartHour = event.startHour + resizeDeltaHour.value;
      top = ((newStartHour - START_HOUR) / TOTAL_HOURS) * 100;
      height = ((event.endHour - newStartHour) / TOTAL_HOURS) * 100;
    } else {
      const newEndHour = event.endHour + resizeDeltaHour.value;
      height = ((newEndHour - event.startHour) / TOTAL_HOURS) * 100;
    }
    if (isNaN(top)) top = 0;
    if (isNaN(height)) height = 4;
  }
  
  // 处理重叠事件的列布局 — columnIndex / columnSpan / totalColumns
  const col = event.columnIndex ?? 0;
  const span = event.columnSpan ?? 1;
  const total = event.totalColumns ?? 1;

  const leftPct = (col / total) * 100;
  const widthPct = (span / total) * 100;

  return {
    top: `${top}%`,
    height: `${Math.max(height, 4)}%`,
    left: `calc(var(--space-2) + ${leftPct}%)`,
    width: `calc(${widthPct}% - var(--space-2))`,
    zIndex: String(col + 1),
  };
}

function formatHour(hour: number): string {
  return `${hour.toString().padStart(2, '0')}:00`;
}

function formatEventTime(event: TimelineEvent): string {
  const startH = Math.floor(event.startHour);
  const endH = Math.floor(event.endHour);
  return `${startH} - ${endH}`;
}

function formatEventTimeDetailed(event: TimelineEvent): string {
  const formatHourMinute = (hour: number) => {
    const h = Math.floor(hour);
    const m = Math.round((hour - h) * 60);
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
  };
  return `${formatHourMinute(event.startHour)} - ${formatHourMinute(event.endHour)}`;
}

function formatDateLabel(dateStr: string): string {
  const date = new Date(dateStr);
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return `${date.getMonth() + 1}月${date.getDate()}日 ${weekdays[date.getDay()]}`;
}

function isCurrentHour(hour: number): boolean {
  const currentHour = Math.floor(currentMinute.value / 60);
  return hour === currentHour;
}

// ========== Tooltip 辅助函数 ==========

// 获取类型标签
function getTypeLabel(type: TimelineEvent['type']): string {
  const labels: Record<TimelineEvent['type'], string> = {
    task: '任务',
    work: '工作',
    study: '学习',
    exercise: '运动',
    meeting: '会议',
    schedule: '日程',
    focus: '专注',
    meal: '用餐',
    break: '休息'
  };
  return labels[type] || type;
}

// 获取优先级标签
function getPriorityLabel(priority: string | undefined): string {
  if (!priority) return '';
  const labels: Record<string, string> = {
    high: '高',
    medium: '中',
    low: '低'
  };
  return labels[priority] || priority;
}

// 获取状态标签
function getStatusLabel(status: string | undefined): string {
  if (!status) return '';
  const labels: Record<string, string> = {
    todo: '待办',
    in_progress: '进行中',
    done: '已完成',
    cancelled: '已取消'
  };
  return labels[status] || status;
}

// ========== Tooltip 事件处理 ==========

function handleMouseEnter(event: MouseEvent, timelineEvent: TimelineEvent) {
  clearPopoverTimers();

  const isTask = timelineEvent.id.toString().startsWith('t-');

  // 任务和日程都使用大弹窗
  activeTooltip.value = null;
  activeEvent.value = null;

  // 追踪延迟期间的鼠标位置，弹窗显示时使用最新位置
  pendingPopoverMouse = { x: event.clientX, y: event.clientY };
  const target = event.currentTarget as HTMLElement;
  if (target) {
    pendingPopoverEvent = target;
    target.addEventListener('mousemove', trackPendingMouse);
  }

  showPopoverTimer = window.setTimeout(async () => {
    const POPOVER_W = 340;
    const OFFSET = 3;

    let x = pendingPopoverMouse.x + OFFSET;
    let y = pendingPopoverMouse.y + OFFSET;

    // 右边缘检测
    if (pendingPopoverMouse.x + POPOVER_W + OFFSET > window.innerWidth) {
      x = pendingPopoverMouse.x - POPOVER_W - OFFSET;
    }
    if (x < 0) x = OFFSET;

    // 先设置初步位置并渲染弹窗（暂不做底部检测）
    popoverPosition.value = { x, y };

    // 弹窗已定位，移除 mousemove 追踪
    if (pendingPopoverEvent) {
      pendingPopoverEvent.removeEventListener('mousemove', trackPendingMouse);
      pendingPopoverEvent = null;
    }

    popoverTaskId.value = timelineEvent.originalData.id;
    const idStr = String(timelineEvent.id);
    const datePart = idStr.split('-').slice(2).join('-');
    popoverActiveDate.value = datePart || todayStr;
    popoverType.value = isTask ? 'task' : 'schedule';
    popoverVisible.value = true;

    // 等待 DOM 渲染后测量实际高度，精确修正垂直位置
    await nextTick();
    if (popoverAnchorRef.value) {
      const actualH = popoverAnchorRef.value.offsetHeight;
      if (pendingPopoverMouse.y + actualH + OFFSET > window.innerHeight) {
        y = pendingPopoverMouse.y - actualH - OFFSET;
      }
      if (y < 0) y = OFFSET;
      popoverPosition.value = { x, y };
    }
  }, 300);
}

function handleMouseLeave() {
  const wasTask = activeEvent.value?.type === 'task' || popoverVisible.value;

  if (popoverVisible.value || showPopoverTimer) {
    // 如果弹窗正在显示或即将显示，延迟隐藏
    if (showPopoverTimer) { clearTimeout(showPopoverTimer); showPopoverTimer = null; }
    hidePopoverTimer = window.setTimeout(() => {
      closePopover();
    }, 200);
  }

  activeTooltip.value = null;
  activeEvent.value = null;
}

function handleEventClick(_event: TimelineEvent) {
  // 点击任务不再跳转详情页，由 hover 弹窗替代
}

// ========== 拖拽功能 ==========
function handleDragStart(event: DragEvent, timelineEvent: TimelineEvent) {
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(timelineEvent.id));
  }
  draggedEvent.value = timelineEvent;
  dragDeltaHour.value = 0;
  isDragging.value = true;
  // 拖拽开始时关闭详情弹窗（触发渐隐动画）
  closePopover();
  // 重置速度检测状态，避免继承上一次拖动模式
  lastDragTime = Date.now();
  lastDragY = event.clientY;
  isHighPrecision.value = false;
}

function handleDragOver(event: DragEvent) {
  event.preventDefault();
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move';
  }
  
  if (!draggedEvent.value || !eventsAreaRef.value) return;
  
  // === 速度检测（移动平均滤波 + 滞后判断） ===
  const now = Date.now();
  const currentY = event.clientY;
  const timeDelta = now - lastDragTime;
  
  if (timeDelta > 0 && lastDragTime > 0) {
    const distance = Math.abs(currentY - lastDragY);
    const speed = distance / timeDelta; // 像素/毫秒
    
    // 移动平均滤波（取最近3次）
    speedHistory.push(speed);
    if (speedHistory.length > 3) speedHistory.shift();
    const avgSpeed = speedHistory.reduce((a, b) => a + b, 0) / speedHistory.length;
    
    // 带滞后的判断：进入高精度用较低阈值，退出用较高阈值防止频繁切换
    if (isHighPrecision.value) {
      // 已经在高精度模式：需要速度超过退出阈值才切回标准
      isHighPrecision.value = avgSpeed < DRAG_SPEED_EXIT_THRESHOLD;
    } else {
      // 在标准模式：速度低于进入阈值才切到高精度
      isHighPrecision.value = avgSpeed < DRAG_SPEED_THRESHOLD;
    }
  }
  
  lastDragTime = now;
  lastDragY = currentY;
  
  // 更新鼠标Y坐标
  dragMouseY.value = event.clientY;
  
  // 计算拖拽位置对应的时间
  const rect = eventsAreaRef.value.getBoundingClientRect();
  const y = event.clientY - rect.top;
  const percentage = y / rect.height;
  const newStartHour = START_HOUR + percentage * TOTAL_HOURS;
  
  // 根据速度选择吸附精度（快速=15分钟，慢速=5分钟）
  const snapInterval = currentSnapInterval.value;
  const delta = newStartHour - draggedEvent.value.startHour;
  dragDeltaHour.value = Math.round(delta / snapInterval) * snapInterval;
}



function handleDragEnd(event?: DragEvent) {
  if (event) {
    event.preventDefault();
  }
  if (draggedEvent.value && dragDeltaHour.value !== 0) {
    // 更新事件时间
    updateEventTime(draggedEvent.value, dragDeltaHour.value);
  }
  draggedEvent.value = null;
  dragDeltaHour.value = 0;
  isDragging.value = false;
  lastDragTime = 0;
  lastDragY = 0;
  isHighPrecision.value = false;
}

async function updateEventTime(event: TimelineEvent, deltaHour: number) {
  const newStartHour = event.startHour + deltaHour;
  const newEndHour = event.endHour + deltaHour;
  
  // 确保时间在有效范围内
  if (newStartHour < START_HOUR || newEndHour > END_HOUR) {
    return;
  }
  
  const formatHourToTime = (hour: number) => {
    const h = Math.floor(hour);
    const m = Math.round((hour - h) * 60);
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
  };
  
  const newStartTime = formatHourToTime(newStartHour);
  const newEndTime = formatHourToTime(newEndHour);
  
  try {
    if (event.id.toString().startsWith('s-')) {
      // 更新日程
      await scheduleStore.update(event.originalData.id, {
        start_time: newStartTime,
        end_time: newEndTime
      });
      await scheduleStore.load(todayStr);
    } else if (event.id.toString().startsWith('t-')) {
      // 更新任务
      await taskStore.updateTask(event.originalData.id, {
        start_time: newStartTime,
        end_time: newEndTime
      });
      await taskStore.loadTasks();
    }
  } catch (error) {
    console.error('更新时间失败:', error);
  }
}

// ========== 调整大小功能（速度感知） ==========
// 调整大小速度检测状态
let resizeLastTime = 0;
let resizeLastY = 0;
const resizeIsHighPrecision = ref(false);

function startResize(event: MouseEvent, timelineEvent: TimelineEvent, edge: 'top' | 'bottom' = 'bottom') {
  event.preventDefault();
  event.stopPropagation();
  
  resizingEvent.value = timelineEvent;
  resizeEdge.value = edge;
  resizeDeltaHour.value = 0;
  resizeLastTime = 0;
  resizeLastY = 0;
  resizeIsHighPrecision.value = false;
  
  // 添加全局鼠标事件
  document.addEventListener('mousemove', handleResize);
  document.addEventListener('mouseup', endResize);
}

function handleResize(event: MouseEvent) {
  if (!resizingEvent.value || !eventsAreaRef.value) return;
  
  // === 速度检测 ===
  const now = Date.now();
  const currentY = event.clientY;
  const timeDelta = now - resizeLastTime;
  
  if (timeDelta > 0 && resizeLastTime > 0) {
    const distance = Math.abs(currentY - resizeLastY);
    const speed = distance / timeDelta;
    resizeIsHighPrecision.value = speed <= DRAG_SPEED_THRESHOLD;
  }
  
  resizeLastTime = now;
  resizeLastY = currentY;
  
  const rect = eventsAreaRef.value.getBoundingClientRect();
  const y = event.clientY - rect.top;
  const percentage = Math.max(0, Math.min(1, y / rect.height));
  const targetHour = START_HOUR + percentage * TOTAL_HOURS;
  
  // 根据速度选择吸附精度
  const resizeInterval = resizeIsHighPrecision.value ? HIGH_PRECISION_INTERVAL : 0.5;
  const snapHour = Math.round(targetHour / resizeInterval) * resizeInterval;

  if (resizeEdge.value === 'top') {
    // 顶部拖拽：调整 startHour，保持 endHour 不变
    if (snapHour >= START_HOUR && snapHour < resizingEvent.value.endHour - 0.5) {
      resizeDeltaHour.value = snapHour - resizingEvent.value.startHour;
    }
  } else {
    // 底部拖拽：调整 endHour，保持 startHour 不变
    if (snapHour > resizingEvent.value.startHour + 0.5 && snapHour <= END_HOUR) {
      resizeDeltaHour.value = snapHour - resizingEvent.value.endHour;
    }
  }
}


function endResize() {
  if (resizingEvent.value && resizeDeltaHour.value !== 0) {
    updateEventDuration(resizingEvent.value, resizeDeltaHour.value);
  }
  
  resizingEvent.value = null;
  resizeDeltaHour.value = 0;
  resizeLastTime = 0;
  resizeLastY = 0;
  resizeIsHighPrecision.value = false;
  
  // 移除全局鼠标事件
  document.removeEventListener('mousemove', handleResize);
  document.removeEventListener('mouseup', endResize);
}

async function updateEventDuration(event: TimelineEvent, deltaHour: number) {
  const newEndHour = event.endHour + deltaHour;
  
  // 确保时间有效
  if (newEndHour <= event.startHour || newEndHour > END_HOUR) {
    return;
  }
  
  const formatHourToTime = (hour: number) => {
    const h = Math.floor(hour);
    const m = Math.round((hour - h) * 60);
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
  };
  
  const newEndTime = formatHourToTime(newEndHour);
  const startTime = formatHourToTime(event.startHour);
  
  try {
    if (event.id.toString().startsWith('s-')) {
      // 更新日程
      await scheduleStore.update(event.originalData.id, {
        start_time: startTime,
        end_time: newEndTime
      });
      await scheduleStore.load(todayStr);
    } else if (event.id.toString().startsWith('t-')) {
      // 更新任务
      await taskStore.updateTask(event.originalData.id, {
        start_time: startTime,
        end_time: newEndTime
      });
      await taskStore.loadTasks();
    }
  } catch (error) {
    console.error('更新时长失败:', error);
  }
}

// 更新当前时间
function updateCurrentTime() {
  const now = new Date();
  currentMinute.value = now.getHours() * 60 + now.getMinutes();
}

onMounted(async () => {
  await taskStore.loadTasks(props.planId);

  const endDate = new Date(todayStr);
  endDate.setDate(endDate.getDate() + 14);
  await scheduleStore.loadRange(todayStr, endDate.toISOString().slice(0, 10));

  await scheduleStore.load(todayStr);

  fetchWeather();

  timeUpdateInterval = window.setInterval(updateCurrentTime, 60000);

  // Escape to dismiss
  document.addEventListener('keydown', handleGlobalKeydown);
});

onUnmounted(() => {
  if (timeUpdateInterval) {
    clearInterval(timeUpdateInterval);
  }
  document.removeEventListener('keydown', handleGlobalKeydown);
});
</script>

<style scoped>
/* 覆盖全局 card hover/active 缩放，避免拖拽时父容器合成层重采样 */
.timeline-container.card:hover,
.timeline-container.card:active {
  transform: none;
}

.timeline-container {
  padding: var(--space-6);
  overflow: hidden;
  min-width: 380px;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.date-section {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.date-picker {
  display: flex;
  align-items: baseline;
  gap: var(--space-3);
  padding: 8px 14px;
  background: var(--glass-bg);
  border-radius: var(--radius-lg);
  cursor: pointer;
  transition: background-color var(--dur-fast) var(--ease-standard);
  user-select: none;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.date-picker:hover {
  background: var(--bg-elevated);
}

.date-picker:active {
  transform: scale(0.98);
}

.date-primary {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-main);
  font-variant-numeric: tabular-nums;
}

/* ========== 扁平化头部布局 ========== */
.header-compact {
  display: flex;
  align-items: center;  /* 统一基准线对齐 */
  justify-content: space-between;
  gap: var(--space-4);
  height: 44px;  /* 压缩纵向空间 */
  padding: 0 var(--space-4);
  border-bottom: 1px solid var(--border-subtle);
}

/* 日期信息组 */
.date-section {
  display: flex;
  align-items: center;
  gap: var(--space-4);
}

/* 集成式日期选择器 */
.date-picker {
  display: flex;
  align-items: baseline;  /* 基线对齐 */
  gap: var(--space-3);
  padding: 6px 10px;
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: all 0.2s ease;
  user-select: none;
}

.date-picker:hover {
  border-color: var(--ai-main);
  background: var(--ai-bg);
}

.date-picker:active {
  transform: scale(0.98);
}

/* 主日期：等高视觉权重 */
.date-primary {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-main);
  font-variant-numeric: tabular-nums;
}

/* 次要日期：通过留白平衡，而非字号差异 */
.date-secondary {
  font-size: 15px;
  font-weight: 400;
  color: var(--text-secondary);
}

.header-compact {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  height: 48px;
  padding: 0 var(--space-5);
}

.view-switcher {
  display: flex;
  gap: 4px;
  padding: 4px;
  background: var(--bg-subtle);
  border-radius: var(--radius-md);
}

.view-mode-btn {
  padding: 5px 14px;
  border: none;
  border-radius: var(--radius-btn-sm);
  background: transparent;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all var(--dur-fast) var(--ease-standard);
  white-space: nowrap;
}

.view-mode-btn:hover {
  color: var(--text-main);
  background: rgba(255, 255, 255, 0.04);
}

.view-mode-btn.active {
  background: var(--glass-bg);
  color: var(--ai-main);
  font-weight: 600;
  box-shadow: var(--shadow-sm);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.date-icon {
  font-size: 16px;
  opacity: 0.6;
  transition: opacity 0.2s;
}

.date-picker:hover .date-icon {
  opacity: 1;
}

/* 胶囊视图切换器 */
.view-switcher {
  display: flex;
  gap: 2px;
  padding: 3px;
  background: var(--bg-subtle);
  border-radius: var(--radius-md);
}

.view-mode-btn {
  padding: 4px 12px;
  border: none;
  border-radius: 6px;
  background: transparent;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.2s ease;
  white-space: nowrap;
}

.view-mode-btn:hover {
  color: var(--text-main);
}

.view-mode-btn.active {
  background: var(--bg-elevated);
  color: var(--ai-main);
  font-weight: 600;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
}

/* 天气信息 — 融入头部，零视觉重量 */
.weather-info-compact {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  opacity: 0.85;
}

.weather-icon {
  font-size: 18px;
  line-height: 1;
}

.weather-main {
  display: flex;
  align-items: baseline;
  gap: var(--space-2);
}

.weather-temp {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-main);
  font-variant-numeric: tabular-nums;
}

.weather-desc {
  font-size: 12px;
  color: var(--text-secondary);
}

.weather-location {
  font-size: 12px;
  color: var(--text-muted);
}

.timeline-wrapper {
  display: flex;
  position: relative;
  flex: 1;
  min-height: 0;
  padding: var(--space-3) var(--space-2);
}

.time-axis {
  width: 56px;
  flex-shrink: 0;
  position: relative;
}

.hour-label {
  font-size: 11px;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
  width: 44px;
  text-align: right;
  padding-right: var(--space-2);
  font-weight: 500;
}

.hour-line {
  flex: 1;
  height: 1px;
  background: var(--border-subtle);
}

.hour-mark.current-hour .hour-label {
  color: var(--ai-main);
  font-weight: 600;
}

.hour-mark.current-hour .hour-line {
  background: var(--ai-main);
}

.events-area {
  flex: 1;
  position: relative;
  margin-left: var(--space-2);
  background: var(--bg-card);
  border-radius: var(--radius-md);
  min-height: 0;
  padding: var(--space-3);
}

/* 时间轴刻度 */
.time-axis {
  width: 48px;
  flex-shrink: 0;
  position: relative;
}

.hour-mark {
  position: absolute;
  width: 100%;
  display: flex;
  align-items: center;
  height: 0;
}

.hour-label {
  font-size: 11px;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
  width: 40px;
  text-align: right;
  padding-right: var(--space-2);
}

.hour-line {
  flex: 1;
  height: 1px;
  background: var(--border-subtle);
}

.hour-mark.current-hour .hour-label {
  color: var(--ai-main);
  font-weight: 600;
}

.hour-mark.current-hour .hour-line {
  background: var(--ai-main);
}

/* 事件区域 */
.events-area {
  flex: 1;
  position: relative;
  margin-left: var(--space-2);
  background: var(--bg-card);
  border-radius: var(--radius-sm);
  min-height: 650px;
  padding: var(--space-2);
}

/* 当前时间指示器 */
.current-time-indicator {
  position: absolute;
  left: var(--space-3);
  right: var(--space-3);
  display: flex;
  align-items: center;
  z-index: var(--z-header);
  transform: translateY(-50%);
}

.indicator-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--ai-main);
  box-shadow: 0 0 6px var(--ai-main);
  backdrop-filter: blur(2px);
}

.indicator-line {
  flex: 1;
  height: 1.5px;
  background: linear-gradient(90deg, var(--ai-main), transparent);
  opacity: 0.7;
}

/* 事件块 */
.event-block {
  position: absolute;
  left: var(--space-2);
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: 10px 14px;
  border-radius: var(--radius-md);
  cursor: pointer;
  transition:
    transform var(--dur-fast) var(--ease-spring-smooth),
    box-shadow var(--dur-fast) var(--ease-spring-smooth),
    backdrop-filter var(--dur-fast) var(--ease-spring-smooth);
  min-height: 36px;
  background: var(--glass-bg);
  border: 1px solid var(--border-subtle);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  box-shadow: var(--shadow-xs);
  -webkit-font-smoothing: antialiased;
  contain: paint;
  z-index: 1;
}

.event-block:hover {
  transform: translateY(-1px);
  box-shadow: var(--shadow-float);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

.event-block:active {
  transform: scale(0.995);
}

.event-block.task {
  background: var(--event-task-bg);
  border-left: 1.5px solid var(--event-task);
  box-shadow: 0 0 8px var(--event-task-bg), var(--shadow-xs);
}

.event-block.work {
  background: var(--event-work-bg);
  border-left: 1.5px solid var(--event-work);
  box-shadow: 0 0 8px var(--event-work-bg), var(--shadow-xs);
}

.event-block.study {
  background: var(--event-study-bg);
  border-left: 1.5px solid var(--event-study);
  box-shadow: 0 0 8px var(--event-study-bg), var(--shadow-xs);
}

.event-block.exercise {
  background: var(--event-exercise-bg);
  border-left: 1.5px solid var(--event-exercise);
  box-shadow: 0 0 8px var(--event-exercise-bg), var(--shadow-xs);
}

.event-block.meeting {
  background: var(--event-meeting-bg);
  border-left: 1.5px solid var(--event-meeting);
  box-shadow: 0 0 8px var(--event-meeting-bg), var(--shadow-xs);
}

.event-block.schedule {
  background: var(--event-schedule-bg);
  border-left: 1.5px solid var(--event-schedule);
  box-shadow: 0 0 8px var(--event-schedule-bg), var(--shadow-xs);
}

.event-block.focus {
  background: var(--event-focus-bg);
  border-left: 1.5px solid var(--event-focus);
  box-shadow: 0 0 8px var(--event-focus-bg), var(--shadow-xs);
}

.event-block.meal {
  background: var(--event-meal-bg);
  border-left: 1.5px solid var(--event-meal);
  box-shadow: 0 0 8px var(--event-meal-bg), var(--shadow-xs);
}

.event-block.break {
  background: var(--event-break-bg);
  border-left: 1.5px solid var(--event-break);
  box-shadow: 0 0 8px var(--event-break-bg), var(--shadow-xs);
}

.event-block.completed {
  opacity: 0.5;
}

.event-block.completed .event-title {
  text-decoration: line-through;
  text-decoration-color: var(--text-muted);
  text-decoration-thickness: 1px;
}

/* ========== 当前时间指针上的事件块高亮（仅今日视图） ========== */
.event-block.is-now {
  z-index: var(--z-header);
  filter: brightness(1.15) saturate(1.1);
  animation: now-pulse 3.6s ease-in-out infinite;
}

@keyframes now-pulse {
  0%, 100% {
    box-shadow:
      0 0 12px var(--ai-bg),
      0 0 24px var(--ai-bg);
  }
  50% {
    box-shadow:
      0 0 20px var(--event-task-bg),
      0 0 36px var(--event-task-bg);
  }
}

/* ========== 全局 Tooltip 样式 ========== */

/* 全局 Tooltip 容器 */
.event-tooltip-global {
  position: absolute;
  background: var(--bg-elevated);
  border: 1px solid var(--border-main);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-lg);
  z-index: var(--z-dropdown);
  min-width: 280px;
  max-width: 320px;
  white-space: normal;
  pointer-events: none;
}

/* Tooltip 进入/离开动画 */
.tooltip-fade-enter-active,
.tooltip-fade-leave-active {
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.tooltip-fade-enter-from,
.tooltip-fade-leave-to {
  opacity: 0;
  transform: translateX(-10px);
}

.tooltip-fade-enter-to,
.tooltip-fade-leave-from {
  opacity: 1;
  transform: translateX(0);
}

/* Tooltip 内容容器 */
.tooltip-content {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3);
}

/* 头部：标题 + 类型标签 */
.tooltip-header {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding-bottom: var(--space-2);
  border-bottom: 1px solid var(--border-subtle);
}

.tooltip-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-main);
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tooltip-type-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: var(--radius-sm);
  background: var(--ai-bg);
  color: var(--ai-main);
  font-weight: 500;
  flex-shrink: 0;
}

/* 信息行 */
.tooltip-row {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  font-size: 12px;
  line-height: 1.5;
}

.tooltip-icon {
  flex-shrink: 0;
  width: 16px;
  text-align: center;
  opacity: 0.6;
}

.tooltip-label {
  color: var(--text-secondary);
  flex-shrink: 0;
  font-weight: 500;
}

.tooltip-value {
  color: var(--text-main);
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 描述文本 */
.tooltip-description {
  color: var(--text-secondary);
  font-size: 12px;
  line-height: 1.5;
  max-height: 60px;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  -webkit-box-orient: vertical;
  word-wrap: break-word;
}

/* 进度条 */
.tooltip-progress {
  margin-top: var(--space-2);
}

.progress-bar {
  height: 4px;
  background: var(--bg-subtle);
  border-radius: 2px;
  overflow: hidden;
  margin-top: var(--space-1);
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--ai-main), var(--event-progress-end));
  border-radius: 2px;
  transition: width 0.3s ease;
}

/* 溢出指示器 */
.overflow-badge {
  position: absolute;
  right: 4px;
  top: 50%;
  transform: translateY(-50%);
  background: var(--ai-main);
  color: white;
  font-size: 9px;
  font-weight: 600;
  padding: 2px 4px;
  border-radius: var(--radius-full);
  min-width: 18px;
  text-align: center;
}

/* 拖拽状态 */
.event-block.dragging {
  opacity: 0.7;
  transform: none;
  filter: none;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  cursor: grabbing;
}

.event-block:active {
  cursor: grabbing;
}

/* 调整大小手柄 */
.resize-handle {
  position: absolute;
  left: 0;
  right: 0;
  height: 8px;
  cursor: ns-resize;
  background: transparent;
  transition: background 0.15s;
}

.resize-handle-bottom {
  bottom: 0;
  border-radius: 0 0 var(--radius-sm) var(--radius-sm);
}

.resize-handle-top {
  top: 0;
  border-radius: var(--radius-sm) var(--radius-sm) 0 0;
}

.resize-handle:hover {
  background: linear-gradient(to top, rgba(0, 0, 0, 0.08), transparent);
}

.resize-handle-top:hover {
  background: linear-gradient(to bottom, rgba(0, 0, 0, 0.08), transparent);
}

.resize-handle::after {
  content: '';
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  width: 32px;
  height: 2px;
  background: rgba(0, 0, 0, 0.2);
  border-radius: 1px;
  opacity: 0;
  transition: opacity 0.15s;
}

.resize-handle-bottom::after {
  bottom: 2px;
}

.resize-handle-top::after {
  top: 2px;
}

.resize-handle:hover::after {
  opacity: 1;
}

.event-icon {
  font-size: 16px;
  flex-shrink: 0;
  width: 22px;
  text-align: center;
}

.event-block.completed .event-icon {
  color: var(--success);
}

.event-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  min-width: 0;
}

.event-main-line {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.priority-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}

.priority-dot.high {
  background: var(--color-error);
  box-shadow: 0 0 4px rgba(239, 68, 68, 0.4);
}

.priority-dot.medium {
  background: var(--color-warning);
}

.priority-dot.low {
  background: var(--color-success);
}

.event-title {
  flex: 1;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-main);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  letter-spacing: 0.2px;
}

.event-time {
  font-size: 11px;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}

.event-progress {
  margin-top: 2px;
}

.progress-track {
  height: 2px;
  background: rgba(0, 0, 0, 0.08);
  border-radius: 1px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: var(--color-brand-500);
  border-radius: 1px;
  transition: width var(--dur-fast) var(--ease-standard);
}

/* 空状态 */
.empty-state {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-4);
  opacity: 0.6;
}

.empty-icon {
  font-size: 36px;
  opacity: 0.3;
  filter: grayscale(0.3);
}

.empty-text {
  font-size: 14px;
  color: var(--text-muted);
  font-weight: 400;
  letter-spacing: 0.3px;
}

/* ========== 拖拽反馈系统（重构后） ========== */

/* 预期落点矩形 - 极淡背景引导 */
.drop-placeholder {
  position: absolute;
  left: var(--space-2);
  right: var(--space-2);
  border: 1px dashed rgba(var(--ai-main-rgb, 59, 130, 246), 0.2);
  border-radius: var(--radius-sm);
  background: rgba(var(--ai-main-rgb, 59, 130, 246), 0.015);
  z-index: var(--z-elevated);
  pointer-events: none;
  transition: top 0.15s ease-out, height 0.15s ease-out;
}

/* 简洁时间提示 - 紧随占位框顶部 */
.drag-time-hint {
  position: absolute;
  background: var(--bg-elevated);
  border: 1px solid rgba(var(--ai-main-rgb, 59, 130, 246), 0.3);
  border-radius: 6px;
  padding: 6px 12px;
  box-shadow: var(--shadow-md);
  z-index: var(--z-header);
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  font-size: 13px;
  font-weight: 500;
}

.hint-mode {
  font-size: 11px;
  color: var(--text-muted);
  padding: 1px 5px;
  border-radius: 3px;
  background: var(--bg-subtle);
  font-weight: 400;
}

.drag-time-hint.high-precision .hint-mode {
  color: var(--ai-main);
  background: var(--ai-bg);
  font-weight: 600;
}

.drag-time-hint.high-precision {
  border-color: var(--ai-main);
  box-shadow: 0 0 12px rgba(var(--ai-main-rgb, 59, 130, 246), 0.2);
}

.hint-time {
  color: var(--ai-main);
}

.hint-separator {
  width: 1px;
  height: 14px;
  background: rgba(var(--ai-main-rgb, 59, 130, 246), 0.3);
}


/* ========== 一周视图样式 ========== */
.hour-mark.highlighted {
  background: var(--ai-bg);
}

.hour-mark.highlighted .hour-label {
  color: var(--ai-main);
  font-weight: 600;
}

.hour-mark.highlighted .hour-line {
  background: var(--ai-main);
  height: 2px;
}

/* ========== 一周视图样式 ========== */
.events-area-week {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
  background: var(--border-subtle);
  border-radius: var(--radius-md);
  overflow: hidden;
  margin-left: var(--space-2);
  min-height: 650px;
}

.events-area-week .day-column {
  display: flex;
  flex-direction: column;
  background: var(--bg-card);
  min-width: 0;
}

.events-area-week .day-column.is-today {
  background: var(--glass-bg);
}

.events-area-week .day-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--space-2) var(--space-1);
  border-bottom: 1px solid var(--border-subtle);
  background: var(--bg-card);
}

.events-area-week .day-column.is-today .day-header {
  background: var(--ai-bg);
  border-bottom-color: transparent;
}

.events-area-week .day-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-secondary);
}

.events-area-week .day-column.is-today .day-label {
  color: var(--ai-main);
}

.events-area-week .day-date {
  font-size: 11px;
  color: var(--text-muted);
}

.events-area-week .day-column.is-today .day-date {
  color: var(--ai-light);
}

.events-area-week .day-events {
  flex: 1;
  position: relative;
  min-height: 0;
}

.events-area-week .event-block {
  left: 4px;
  right: 4px;
  padding: 4px 6px;
  min-height: 28px;
  border-radius: var(--radius-sm);
}

.events-area-week .event-icon {
  font-size: 11px;
  width: 14px;
}

.events-area-week .event-title {
  font-size: 11px;
  line-height: 1.3;
}

.events-area-week .current-time-indicator {
  left: 4px;
  right: 4px;
}

.events-area-week .indicator-dot {
  width: 5px;
  height: 5px;
}

.events-area-week .indicator-line {
  height: 1px;
}

.events-area-week .overflow-badge {
  font-size: 8px;
  padding: 1px 3px;
  min-width: 14px;
  right: 3px;
}
/* 一周视图响应式 */
@media (max-width: 768px) {
  .events-area-week .day-header {
    padding: var(--space-1);
  }
  
  .events-area-week .day-label {
    font-size: 10px;
  }
  
  .events-area-week .day-date {
    font-size: 9px;
  }
  
  .events-area-week .day-events {
    min-height: 400px;
  }
  
  .events-area-week .event-block {
    padding: 1px 2px;
    min-height: 20px;
  }
  
  .events-area-week .event-title {
    font-size: 9px;
  }
}

/* ========== 三日视图样式 ========== */
.events-area-multi {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  background: var(--border-subtle);
  border-radius: var(--radius-md);
  overflow: hidden;
  margin-left: var(--space-2);
  min-height: 650px;
}

.events-area-multi .day-column {
  display: flex;
  flex-direction: column;
  background: var(--bg-card);
  min-width: 0;
}

.events-area-multi .day-column.is-today {
  background: var(--glass-bg);
}

.events-area-multi .day-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--space-2) var(--space-2);
  border-bottom: 1px solid var(--border-subtle);
  background: var(--bg-card);
}

.events-area-multi .day-column.is-today .day-header {
  background: var(--ai-bg);
  border-bottom-color: transparent;
}

.events-area-multi .day-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
}

.events-area-multi .day-column.is-today .day-label {
  color: var(--ai-main);
}

.events-area-multi .day-date {
  font-size: 12px;
  color: var(--text-muted);
}

.events-area-multi .day-events {
  flex: 1;
  position: relative;
  min-height: 0;
}

.events-area-multi .event-block {
  left: 4px;
  right: 4px;
  padding: 6px 8px;
  min-height: 32px;
  border-radius: var(--radius-sm);
}

.events-area-multi .event-icon {
  font-size: 12px;
  width: 16px;
}

.events-area-multi .event-title {
  font-size: 12px;
}

.events-area-multi .event-time {
  font-size: 11px;
}

.events-area-multi .current-time-indicator {
  left: 4px;
  right: 4px;
}

.events-area-multi .indicator-dot {
  width: 5px;
  height: 5px;
}

.events-area-multi .indicator-line {
  height: 1px;
}

.events-area-multi .empty-state-mini {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}

.events-area-multi .empty-icon-mini {
  font-size: 16px;
  color: var(--text-muted);
  opacity: 0.3;
}

/* 三日视图溢出指示器 */
.events-area-multi .overflow-badge {
  font-size: 8px;
  padding: 1px 3px;
  min-width: 14px;
  right: 2px;
}

/* 响应式调整 */
@media (max-width: 768px) {
  .timeline-container {
    padding: var(--space-3);
  }
  
  .events-area {
    min-height: 350px;
  }
  
  .time-axis {
    width: 40px;
  }
  
  .hour-label {
    font-size: 10px;
    width: 32px;
  }
  
  .event-block {
    padding: var(--space-1) var(--space-2);
    min-height: 28px;
  }
  
  .event-title {
    font-size: 12px;
  }
  
  .event-time {
    font-size: 10px;
  }
}

/* ========== 任务详情弹窗定位 ========== */
.popover-anchor {
  position: fixed;
  z-index: var(--z-dropdown);
  pointer-events: auto;
}

/* 弹窗过渡动画 */
.popover-fade-enter-active,
.popover-fade-leave-active {
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}

.popover-fade-enter-from,
.popover-fade-leave-to {
  opacity: 0;
  transform: translateX(-8px) scaleX(0.96);
}

.popover-fade-enter-to,
.popover-fade-leave-from {
  opacity: 1;
  transform: translateX(0) scaleX(1);
}
</style>
