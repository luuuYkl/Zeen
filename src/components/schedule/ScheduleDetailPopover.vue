<!--
  ═══════════════════════════════════════════════════════════════
  日程详情弹窗 (ScheduleDetailPopover.vue)
  ═══════════════════════════════════════════════════════════════

  【组件定位】
  在时间轴视图 hover 日程块时弹出的详情弹窗。

  【Props】
  - scheduleId: 日程ID

  【Events】
  - close: 请求关闭弹窗
-->
<template>
  <div
    class="schedule-popover"
    ref="popoverRef"
    @mouseenter="$emit('popoverEnter')"
    @mouseleave="$emit('popoverLeave')"
  >
    <!-- 头部：标题 + 状态 + 关闭 -->
    <div class="popover-header">
      <div class="header-left">
        <span class="status-dot" :class="{ done: schedule?.completed }"></span>
        <h3 class="schedule-title" :class="{ 'schedule-done': schedule?.completed }">
          {{ schedule?.title }}
        </h3>
      </div>
      <div class="header-right">
        <span class="status-tag" :class="{ done: schedule?.completed }">
          {{ schedule?.completed ? '✔ 已完成' : '● 进行中' }}
        </span>
        <button class="close-btn" @click="$emit('close')" title="关闭">✕</button>
      </div>
    </div>

    <!-- 元信息 -->
    <div class="popover-meta" v-if="schedule">
      <div class="meta-item" v-if="schedule.date">
        <span class="meta-icon">📅</span>
        <span class="meta-value">{{ dateText }}</span>
      </div>
      <div class="meta-item" v-if="schedule.start_time && schedule.end_time">
        <span class="meta-icon">🕐</span>
        <span class="meta-value">{{ schedule.start_time }} – {{ schedule.end_time }}</span>
      </div>
      <div class="meta-item" v-if="durationMinutes > 0">
        <span class="meta-icon">⏱</span>
        <span class="meta-value">{{ durationText }}</span>
      </div>
    </div>

    <!-- 描述 -->
    <div class="popover-section" v-if="schedule?.description">
      <div class="section-label">📝 描述</div>
      <div class="desc-content">
        <p>{{ schedule.description }}</p>
      </div>
    </div>

    <!-- AI 建议（精简） -->
    <div class="popover-section ai-section" v-if="aiInsight">
      <div class="section-label">🤖 智能建议</div>
      <p class="ai-insight">{{ aiInsight }}</p>
    </div>

    <!-- 操作按钮 -->
    <div class="popover-actions">
      <button
        class="action-btn primary"
        :class="{ 'secondary': schedule?.completed }"
        @click="toggleComplete"
        :disabled="toggling"
      >
        {{ schedule?.completed ? '↩ 撤销完成' : '✅ 标记完成' }}
      </button>
      <button class="action-btn outline" @click="editSchedule">
        ✏️ 编辑
      </button>
      <button class="action-btn danger-outline" @click="confirmDelete" :disabled="deleting">
        🗑 删除
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useScheduleStore } from '@/store/schedules'

const props = defineProps<{
  scheduleId: number
}>()

defineEmits<{
  close: []
  popoverEnter: []
  popoverLeave: []
}>()

const router = useRouter()
const scheduleStore = useScheduleStore()
const popoverRef = ref<HTMLElement | null>(null)
const toggling = ref(false)
const deleting = ref(false)

// 当前日程
const schedule = computed(() => scheduleStore.schedules.find(s => s.id === props.scheduleId))

// 时长
const durationMinutes = computed(() => {
  if (!schedule.value?.start_time || !schedule.value?.end_time) return 0
  const [sh, sm] = schedule.value.start_time.split(':').map(Number)
  const [eh, em] = schedule.value.end_time.split(':').map(Number)
  return Math.max(0, eh * 60 + em - (sh * 60 + sm))
})

const durationText = computed(() => {
  const m = durationMinutes.value
  if (m >= 60) {
    const h = Math.floor(m / 60)
    const r = m % 60
    return r > 0 ? `${h}小时${r}分钟` : `${h}小时`
  }
  return `${m}分钟`
})

// 日期文本
const dateText = computed(() => {
  if (!schedule.value?.date) return ''
  return formatDateReadable(schedule.value.date)
})

// AI 精简建议
const aiInsight = computed(() => {
  if (!schedule.value) return ''
  const duration = durationMinutes.value
  const today = new Date().toISOString().slice(0, 10)
  const { date, completed } = schedule.value

  if (completed) return '日程已完成，做得好！'
  if (date < today) return '日程日期已过，建议尽快处理。'
  if (date > today) return '日程尚未开始，提前做好准备。'
  if (duration > 120) return '日程耗时较长（>2h），建议合理安排休息。'
  return '日程安排合理，按计划执行即可。'
})

// 操作函数
async function toggleComplete() {
  if (!schedule.value) return
  toggling.value = true
  try {
    await scheduleStore.toggleComplete(schedule.value.id)
  } catch (err) {
    console.error('更新日程状态失败:', err)
  } finally {
    toggling.value = false
  }
}

function editSchedule() {
  if (schedule.value) {
    router.push(`/schedule/${schedule.value.id}/edit`)
  }
}

async function confirmDelete() {
  if (!schedule.value) return
  if (!confirm(`确定要删除日程「${schedule.value.title}」吗？此操作不可撤销。`)) return
  deleting.value = true
  try {
    await scheduleStore.remove(schedule.value.id)
  } catch (err) {
    console.error('删除日程失败:', err)
  } finally {
    deleting.value = false
  }
}

// 辅助函数
function formatDateReadable(dateStr: string): string {
  const today = new Date().toISOString().slice(0, 10)
  if (dateStr === today) return '今天'
  const d = new Date(dateStr + 'T00:00:00')
  const t = new Date(today + 'T00:00:00')
  const diff = Math.floor((d.getTime() - t.getTime()) / (1000 * 60 * 60 * 24))
  if (diff === 1) return '明天'
  if (diff === -1) return '昨天'
  return new Date(dateStr).toLocaleDateString('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  })
}
</script>

<style scoped>
.schedule-popover {
  width: 340px;
  max-height: 280px;
  overflow-y: auto;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: var(--radius-lg, 12px);
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.12), 0 2px 8px rgba(0, 0, 0, 0.08);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  z-index: var(--z-dropdown);
  backdrop-filter: blur(var(--glass-blur-medium));
  -webkit-backdrop-filter: blur(var(--glass-blur-medium));
}

/* 头部 */
.popover-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
  background: var(--color-brand-500, #2563eb);
}
.status-dot.done {
  background: var(--success, #22c55e);
}

.schedule-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-emphasis, #111827);
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.schedule-title.schedule-done {
  text-decoration: line-through;
  color: var(--text-muted, #9ca3af);
}

.status-tag {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
  background: var(--info-bg, #dbeafe);
  color: var(--info, #2563eb);
}
.status-tag.done {
  background: var(--success-bg, #dcfce7);
  color: var(--success, #22c55e);
}

.close-btn {
  background: none;
  border: none;
  font-size: 14px;
  color: var(--text-muted, #9ca3af);
  cursor: pointer;
  padding: 2px 4px;
  border-radius: 4px;
  transition: background 0.15s, color 0.15s;
}
.close-btn:hover {
  background: var(--bg-elevated, #f3f4f6);
  color: var(--text-main, #374151);
}

/* 元信息 */
.popover-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.meta-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  background: var(--bg-elevated, #f3f4f6);
  border-radius: var(--radius-sm, 6px);
  font-size: 12px;
  color: var(--text-main, #374151);
}

.meta-icon {
  font-size: 13px;
  flex-shrink: 0;
}

.meta-value {
  font-weight: 500;
  white-space: nowrap;
}

/* 分区 */
.popover-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.section-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary, #6b7280);
}

.desc-content {
  padding: 8px 10px;
  background: var(--bg-elevated, #f3f4f6);
  border-radius: var(--radius-sm, 6px);
  border-left: 3px solid var(--color-brand-500, #2563eb);
  max-height: 80px;
  overflow-y: auto;
}

.desc-content p {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-main, #374151);
}

/* AI 建议 */
.ai-section .ai-insight {
  margin: 0;
  padding: 8px 10px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-secondary, #6b7280);
  background: var(--bg-elevated, #f3f4f6);
  border-radius: var(--radius-sm, 6px);
}

/* 操作按钮 */
.popover-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  padding-top: 4px;
  border-top: 1px solid var(--border-main, #e5e7eb);
}

.action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 7px 12px;
  border-radius: var(--radius-sm, 6px);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  border: 1px solid transparent;
  transition: all 0.15s ease;
}

.action-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.action-btn.primary {
  background: var(--color-brand-500, #2563eb);
  color: #fff;
  border-color: var(--color-brand-500, #2563eb);
}
.action-btn.primary:hover:not(:disabled) {
  background: var(--color-brand-600, #1d4ed8);
}

.action-btn.secondary {
  background: var(--bg-elevated, #f3f4f6);
  color: var(--text-main, #374151);
  border-color: var(--border-main, #e5e7eb);
}
.action-btn.secondary:hover:not(:disabled) {
  background: var(--bg-hover, #e5e7eb);
}

.action-btn.outline {
  background: transparent;
  color: var(--text-main, #374151);
  border-color: var(--border-main, #d1d5db);
}
.action-btn.outline:hover:not(:disabled) {
  background: var(--bg-elevated, #f3f4f6);
}

.action-btn.danger-outline {
  background: transparent;
  color: var(--error, #ef4444);
  border-color: var(--error, #fca5a5);
}
.action-btn.danger-outline:hover:not(:disabled) {
  background: var(--error-bg, #fee2e2);
}

/* 滚动条 */
.schedule-popover::-webkit-scrollbar {
  width: 4px;
}
.schedule-popover::-webkit-scrollbar-track {
  background: transparent;
}
.schedule-popover::-webkit-scrollbar-thumb {
  background: var(--border-main, #d1d5db);
  border-radius: 2px;
}
</style>
