<!--
  ═══════════════════════════════════════════════════════════════
  今日页面 (HomePage.vue)
  ═══════════════════════════════════════════════════════════════
  
  【页面定位】
  应用的核心入口页，展示用户今日的任务安排和长期计划概览。
  
  【核心功能】
  1. 今日仪表盘 - 快速概览今日待办/已完成/专注/计划进度
  2. 时间轴视图 - 展示今日任务的时间分布，支持点击跳转详情
  
  【布局结构】
  ┌─────────────────────────────────────────────────────────┐
  │  顶栏:  今日 · 4月17日 星期四    [专注模式] [添加任务]   │
  ├─────────────────────────────────────────────────────────┤
  │  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────────────────┐      │
  │  │ 待办  │ │ 已完成│ │ 专注  │ │ 🎯 计划进度      │      │
  │  │  5   │ │  3   │ │ 2h30 │ │ ██████░░ 75%     │      │
  │  └──────┘ └──────┘ └──────┘ └──────────────────┘      │
  ├─────────────────────────────────────────────────────────┤
  │  [时间轴视图 - TimelineView]                             │
  └─────────────────────────────────────────────────────────┘
-->
<template>
  <PageScaffold 
    class="layer-context"
  >
    <!-- ========== 顶栏操作区 ========== -->
    <template #actions>
      <div class="desktop-cta priority-essential">
        <Button 
          variant="secondary" 
          size="small" 
          @click="goToFocusMode"
          class="focus-btn"
        >
          <span class="focus-icon"><IconFire :size="14" /></span>
          <span class="focus-text">专注模式</span>
        </Button>
        <Button 
          variant="primary" 
          size="small" 
          @click="goToCreateTask"
          class="cta-main"
        >
          <span class="cta-icon"><IconPlus :size="14" /></span>
          <span class="cta-text">添加任务</span>
        </Button>
      </div>
    </template>

    <!-- ========== Today Hero 区域 ========== -->
    <div class="today-hero">
      <p class="today-hero__eyebrow">{{ heroEyebrow }}</p>
      <h2 class="today-hero__title">{{ heroTitle }}</h2>
      <p class="today-hero__desc">{{ heroDesc }}</p>
      <div class="today-hero__footer">
        <span class="today-hero__status">{{ heroStatus }}</span>
        <div class="today-hero__actions">
          <Button variant="primary" size="small" @click="goToCreateTask">添加任务</Button>
          <Button variant="secondary" size="small" @click="goToFocusMode">专注模式</Button>
        </div>
      </div>
    </div>

    <!-- ========== 主内容区 ========== -->
    <div class="page-wrapper">
      <div class="home-content">

      <!-- 时间轴视图 - 展示今日任务的时间分布 -->
      <div class="timeline-section" data-onboarding="timeline">
        <TimelineView />
      </div>
    </div>
    </div>
    
    <!-- ========== 浮动操作区 ========== -->
    <div class="desktop-fab priority-low" data-onboarding="fab">
      <FloatingActionButton />
    </div>

    <!-- ========== 新手引导 ========== -->
    <OnboardingTour
      :active="onboarding.isActive.value"
      :step="onboarding.step.value"
      :current="onboarding.currentStep.value"
      :total="onboarding.totalSteps.value"
      :is-first="onboarding.isFirstStep.value"
      :is-last="onboarding.isLastStep.value"
      @next="onboarding.nextStep"
      @prev="onboarding.prevStep"
      @skip="onboarding.skipTour"
      @complete="onboarding.completeTour"
    />
  </PageScaffold>
</template>

<script setup lang="ts">
// ═══════════════════════════════════════════════════════════════
// 依赖导入
// ═══════════════════════════════════════════════════════════════
import { onMounted, onUnmounted, computed } from "vue";
import { useRouter } from "vue-router";

// 状态管理
import { useTaskStore } from "@/store/tasks";
import { useOnboarding, shouldShowOnboarding } from "@/composables/useOnboarding";       // 任务数据仓库
import { useScheduleStore } from "@/store/schedules"; // 日程数据仓库

// 子组件
import TimelineView from "@/components/home/TimelineView.vue";         // 时间轴组件
import PageScaffold from "@/components/common/PageScaffold.vue";
import OnboardingTour from "@/components/common/OnboardingTour.vue";       // 页面脚手架
import Button from "@/components/common/Button.vue";                   // 通用按钮
import FloatingActionButton from "@/components/common/FloatingActionButton.vue"; // 浮动操作按钮

// Arco Icons
import {
  IconFire,
  IconPlus,
} from "@arco-design/web-vue/es/icon";

// ═══════════════════════════════════════════════════════════════
// 初始化
// ═══════════════════════════════════════════════════════════════
const router = useRouter();
const taskStore = useTaskStore();
const onboarding = useOnboarding();
const scheduleStore = useScheduleStore();

const todayStr = new Date().toISOString().slice(0, 10);

// ========== Today Hero 文案 ==========
const todayTasks = computed(() =>
  taskStore.tasks.filter(t => t?.start_date <= todayStr && t?.end_date >= todayStr)
);
const doneCount = computed(() => todayTasks.value.filter(t => t.status === 'done').length);
const totalCount = computed(() => todayTasks.value.length);
const heroEyebrow = computed(() =>
  doneCount.value === totalCount.value && totalCount.value > 0 ? '今天全部完成了' : '今日概览'
);
const heroTitle = computed(() => {
  if (totalCount.value === 0) return '今天还没有安排';
  if (doneCount.value === totalCount.value) return '今天的任务都完成了';
  return `今天可以继续推进 ${totalCount.value - doneCount.value} 项任务`;
});
const heroDesc = computed(() =>
  doneCount.value === totalCount.value ? '可以看看明天的计划，或者休息一下' : '保持节奏，一项一项来'
);
const heroStatus = computed(() =>
  doneCount.value === totalCount.value ? '✓ 全部完成' : `${doneCount.value} / ${totalCount.value} 已完成`
);

// ═══════════════════════════════════════════════════════════════
// 导航函数 - 路由跳转
// ═══════════════════════════════════════════════════════════════
function goToCreatePlan() {
  router.push('/plan/create');  // 跳转至计划创建页
}

function goToCreateTask() {
  router.push('/task/create');  // 跳转至任务创建页
}

function goToFocusMode() {
  router.push('/focus');  // 跳转至专注模式页
}

function goToCreateSchedule() {
  router.push('/schedule');     // 跳转至日程页
}

function goToCalendar() {
  router.push('/calendar');     // 跳转至日历页
}

// ═══════════════════════════════════════════════════════════════
// 生命周期 - 数据初始化
// ═══════════════════════════════════════════════════════════════
onMounted(() => {
  // 页面加载时获取任务和日程数据
  taskStore.loadTasks();
  scheduleStore.load(todayStr);

  // 首次登录用户延迟启动新手引导
  if (shouldShowOnboarding()) {
    setTimeout(() => {
      onboarding.startTour();
    }, 800);
  }

  // === 跨窗口同步：悬浮球勾选后自动刷新首页任务 ===

  let refreshTimer: ReturnType<typeof setTimeout> | null = null;
  const SYNC_KEY = "scheduleapp_tasks_updated_at";
  let lastKnownTs = localStorage.getItem(SYNC_KEY);

  const debouncedRefresh = () => {
    if (refreshTimer) clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      taskStore.loadTasks();
    }, 300);
  };

  const handleStorage = (e: StorageEvent) => {
    if (e.key === SYNC_KEY) {
      debouncedRefresh();
    }
  };
  window.addEventListener("storage", handleStorage);

  const handleVisibilityChange = () => {
    if (document.visibilityState === "visible") {
      const currentTs = localStorage.getItem(SYNC_KEY);
      if (currentTs && currentTs !== lastKnownTs) {
        lastKnownTs = currentTs;
        debouncedRefresh();
      }
    }
  };
  document.addEventListener("visibilitychange", handleVisibilityChange);
  window.addEventListener("focus", handleVisibilityChange);

  onUnmounted(() => {
    if (refreshTimer) clearTimeout(refreshTimer);
    window.removeEventListener("storage", handleStorage);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    window.removeEventListener("focus", handleVisibilityChange);
  });
});
</script>

<style scoped>
.page-wrapper {
  max-width: 950px;
  margin: 0 auto;
  background: transparent;
  border: none;
  box-shadow: none;
  padding: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.home-content {
  max-width: 950px;
  margin: 0 auto;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0;
  gap: var(--space-6);
}

.timeline-section {
  width: 100%;
  max-width: 950px;
  flex: 1;
}

/* ===== Today Hero ===== */
.today-hero {
  max-width: 950px;
  margin: 0 auto var(--space-6);
  padding: var(--space-6);
  border-radius: var(--radius-xl);
  background: linear-gradient(180deg, var(--bg-card) 0%, rgba(255, 255, 255, 0.02) 100%);
  border: 1px solid var(--border-subtle);
  box-shadow: var(--shadow-sm);
}

.today-hero__eyebrow {
  margin: 0 0 var(--space-2);
  color: var(--ai-main);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
}

.today-hero__title {
  margin: 0;
  color: var(--text-main);
  font-size: clamp(26px, 4vw, 40px);
  font-weight: var(--font-weight-semibold);
  line-height: 1.15;
  letter-spacing: -0.04em;
}

.today-hero__desc {
  max-width: 560px;
  margin: var(--space-3) 0 0;
  color: var(--text-secondary);
  font-size: var(--font-size-md);
  line-height: 1.7;
}

.today-hero__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  margin-top: var(--space-5);
}

.today-hero__status {
  color: var(--text-muted);
  font-size: var(--font-size-sm);
}

.today-hero__actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

/* ===== 顶栏按钮轻量化 ===== */
.desktop-cta {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.desktop-cta .focus-btn {
  background: transparent;
  color: var(--text-secondary);
  border-color: var(--border-subtle);
  box-shadow: none;
}

.desktop-cta .focus-btn:hover {
  color: var(--text-main);
  background: var(--bg-card);
}

.desktop-cta .cta-main {
  box-shadow: none;
}

.focus-btn {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.focus-icon { font-size: 16px; }
.focus-text { font-size: 14px; font-weight: 500; }

.cta-main {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.cta-icon { font-size: 16px; font-weight: 600; }
.cta-text { font-size: 14px; font-weight: 500; }

/* ===== FAB 低优先级 ===== */
.desktop-fab {
  position: fixed;
  bottom: 2rem;
  right: 2rem;
  z-index: var(--z-fixed);
  opacity: 0.85;
  transition: opacity var(--dur-fast);
}

.desktop-fab:hover {
  opacity: 1;
}

/* ===== 响应式 ===== */
@media (max-width: 768px) {
  .today-hero {
    margin: 0 var(--space-3) var(--space-4);
    padding: var(--space-5);
    border-radius: var(--radius-lg);
  }

  .today-hero__title {
    font-size: 28px;
  }

  .today-hero__footer {
    flex-direction: column;
    align-items: flex-start;
  }

  .today-hero__actions {
    width: 100%;
  }

  .today-hero__actions > * {
    flex: 1;
  }

  .page-wrapper {
    max-width: 100%;
    padding: var(--space-3);
  }

  .home-content {
    max-width: 100%;
  }

  .timeline-section {
    max-width: 100%;
  }
}
</style>
