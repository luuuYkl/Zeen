<!--
  ═══════════════════════════════════════════════════════════════
  专注统计页面 (FocusStatsPage.vue)
  ═══════════════════════════════════════════════════════════════

  【页面定位】
  专注数据的可视化统计页面，回答两个问题：
  1. 用户到底在上面花了多少时间
  2. 这些时间花得够不够平稳

  【核心统计】
  - 周趋势图：最近7天每日专注时长
  - 核心指标：总时长、完成次数、连续天数、单次最长、平均时长、稳定性
  - 任务维度：各任务累计专注时长排行
-->
<template>
  <PageScaffold title="专注统计" back-to="/user/profile">
    <div class="stats-page">
      <!-- 1. 周趋势图 -->
      <section class="trend-section">
        <h2 class="section-title">
          <IconBarChart :size="18" /> 最近7天专注趋势
        </h2>
        <div class="trend-chart-container">
          <div class="trend-chart">
            <div
              v-for="(bar, index) in weeklyBars"
              :key="index"
              class="trend-bar-wrapper"
            >
              <div class="trend-bar-track">
                <div
                  class="trend-bar-fill"
                  :style="{ height: bar.height + '%' }"
                  :title="`${bar.label} ${bar.displayValue}`"
                ></div>
              </div>
              <span class="trend-bar-label">{{ bar.label }}</span>
              <span class="trend-bar-value">{{ bar.displayValue }}</span>
            </div>
          </div>
          <!-- 平稳性提示 -->
          <div v-if="stabilityTip" class="stability-tip" :class="stabilityTip.type">
            <span class="tip-icon">{{ stabilityTip.icon }}</span>
            <span>{{ stabilityTip.text }}</span>
          </div>
        </div>
      </section>

      <!-- 2. 核心指标卡片 -->
      <section class="stats-grid">
        <div
          v-for="stat in coreStats"
          :key="stat.key"
          class="stat-card"
        >
          <div class="stat-icon">{{ stat.icon }}</div>
          <div class="stat-value">{{ stat.value }}</div>
          <div class="stat-name">{{ stat.name }}</div>
          <div v-if="stat.desc" class="stat-desc">{{ stat.desc }}</div>
        </div>
      </section>

      <!-- 3. 任务专注排行 -->
      <section v-if="taskRankings.length > 0" class="task-ranking-section">
        <h2 class="section-title">
          <IconClockCircle :size="18" /> 任务专注排行
        </h2>
        <div class="task-ranking-list">
          <div
            v-for="(item, index) in taskRankings"
            :key="item.taskId"
            class="ranking-item"
          >
            <span class="ranking-num">{{ index + 1 }}</span>
            <div class="ranking-info">
              <span class="ranking-title">{{ item.title }}</span>
              <div class="ranking-bar">
                <div
                  class="ranking-fill"
                  :style="{ width: item.percentage + '%' }"
                ></div>
              </div>
            </div>
            <span class="ranking-time">{{ item.displayTime }}</span>
          </div>
        </div>
      </section>

      <!-- 空状态 -->
      <section v-else class="empty-section">
        <div class="empty-icon">📊</div>
        <p class="empty-text">暂无专注记录</p>
        <p class="empty-hint">完成几次专注后，这里会展示你的数据统计</p>
        <Button variant="primary" @click="router.push('/focus')">
          去专注
        </Button>
      </section>
    </div>
  </PageScaffold>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRouter } from "vue-router";
import { useFocusStore } from "@/store/focus";
import { useTaskStore } from "@/store/tasks";
import PageScaffold from "@/components/common/PageScaffold.vue";
import Button from "@/components/common/Button.vue";
import {
  IconBarChart,
  IconClockCircle,
} from "@arco-design/web-vue/es/icon";

const router = useRouter();
const focusStore = useFocusStore();
const taskStore = useTaskStore();

// 格式化时长
function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}秒`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}小时${m}分钟`;
  return `${m}分钟`;
}

function formatShortDuration(seconds: number): string {
  if (seconds < 3600) return `${Math.floor(seconds / 60)}分钟`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return m > 0 ? `${h}h${m}m` : `${h}h`;
}

// 周趋势柱状图数据
const weeklyBars = computed(() => {
  const trend = focusStore.weeklyTrend;
  const maxSeconds = Math.max(...trend.map((d) => d.seconds), 1);
  return trend.map((d) => ({
    label: d.label,
    height: Math.max((d.seconds / maxSeconds) * 100, 4),
    displayValue: d.seconds > 0 ? formatShortDuration(d.seconds) : "—",
    rawSeconds: d.seconds,
  }));
});

// 平稳性提示
const stabilityTip = computed(() => {
  const score = focusStore.focusStability;
  const trend = focusStore.weeklyTrend;
  const validDays = trend.filter((d) => d.seconds > 0).length;
  if (validDays < 3) return null;

  if (score >= 70) {
    return { type: "good", icon: "✅", text: "专注节奏很稳定，保持得不错" };
  } else if (score >= 40) {
    return { type: "normal", icon: "⚠️", text: "专注节奏尚可，建议固定每日时段" };
  } else {
    // 检测是否连续下降
    const values = trend.map((d) => d.seconds);
    let declineCount = 0;
    for (let i = 1; i < values.length; i++) {
      if (values[i] < values[i - 1]) declineCount++;
    }
    if (declineCount >= 3) {
      return { type: "warn", icon: "📉", text: "连续几天专注时长下降，建议及时调整安排" };
    }
    return { type: "warn", icon: "📉", text: "专注节奏波动较大，建议规律安排时间" };
  }
});

// 核心指标
const coreStats = computed(() => {
  const stats = [
    {
      key: "totalWeek",
      icon: "⏱️",
      value: formatDuration(focusStore.totalFocusTimeThisWeek),
      name: "本周专注",
      desc: "近7天累计",
    },
    {
      key: "completed",
      icon: "🍅",
      value: String(focusStore.completedPomodoroCount),
      name: "完成番茄",
      desc: "完整专注时段",
    },
    {
      key: "streak",
      icon: "🔥",
      value: `${focusStore.consecutiveFocusDays}天`,
      name: "连续坚持",
      desc: "不间断天数",
    },
    {
      key: "average",
      icon: "📏",
      value: formatDuration(focusStore.averageSingleFocusDuration),
      name: "平均单次",
      desc: "每次专注时长",
    },
    {
      key: "max",
      icon: "🏆",
      value: formatDuration(focusStore.maxSingleFocusDuration),
      name: "单次最长",
      desc: "最佳记录",
    },
    {
      key: "stability",
      icon: "📊",
      value: `${focusStore.focusStability}分`,
      name: "稳定性",
      desc: "节奏平稳程度",
    },
  ];
  return stats;
});

// 任务专注排行
const taskRankings = computed(() => {
  const map = focusStore.taskFocusTimeMap;
  if (map.size === 0) return [];

  const totalSeconds = Array.from(map.values()).reduce((a, b) => a + b, 0);
  if (totalSeconds === 0) return [];

  const items = Array.from(map.entries())
    .map(([taskId, seconds]) => {
      const task = taskStore.tasks.find((t) => t.id === taskId);
      return {
        taskId,
        title: task?.title || "未知任务",
        seconds,
        percentage: Math.round((seconds / totalSeconds) * 100),
        displayTime: formatDuration(seconds),
      };
    })
    .sort((a, b) => b.seconds - a.seconds)
    .slice(0, 5);

  return items;
});
</script>

<style scoped>
.stats-page {
  max-width: 800px;
  margin: 0 auto;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 32px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-main);
  margin: 0 0 16px 0;
}

/* 趋势图 */
.trend-chart-container {
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  padding: 24px;
}

.trend-chart {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  height: 180px;
  padding-bottom: 8px;
}

.trend-bar-wrapper {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.trend-bar-track {
  width: 100%;
  height: 140px;
  background: var(--bg-elevated);
  border-radius: var(--radius-sm);
  display: flex;
  align-items: flex-end;
  overflow: hidden;
}

.trend-bar-fill {
  width: 100%;
  background: linear-gradient(to top, var(--ai-main), var(--ai-light, #8FB9F5));
  border-radius: var(--radius-sm) var(--radius-sm) 0 0;
  transition: height 0.5s ease;
  min-height: 4px;
  opacity: 1;
}

.trend-bar-label {
  font-size: 12px;
  color: var(--text-secondary);
}

.trend-bar-value {
  font-size: 11px;
  color: var(--text-muted);
}

/* 平稳性提示 */
.stability-tip {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 16px;
  padding: 12px 16px;
  border-radius: var(--radius-md);
  font-size: 14px;
}

.stability-tip.good {
  background: rgba(52, 211, 153, 0.1);
  color: #34d399;
}

.stability-tip.normal {
  background: rgba(251, 191, 36, 0.1);
  color: #fbbf24;
}

.stability-tip.warn {
  background: rgba(248, 113, 113, 0.1);
  color: #f87171;
}

.tip-icon {
  font-size: 16px;
}

/* 核心指标网格 */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.stat-card {
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  padding: 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 6px;
  transition: all 0.2s ease;
}

.stat-card:hover {
  box-shadow: var(--shadow-md);
  transform: translateY(-2px);
}

.stat-icon {
  font-size: 28px;
  margin-bottom: 4px;
}

.stat-value {
  font-size: 22px;
  font-weight: 700;
  color: var(--text-main);
}

.stat-name {
  font-size: 13px;
  color: var(--text-secondary);
}

.stat-desc {
  font-size: 11px;
  color: var(--text-muted);
}

/* 任务排行 */
.task-ranking-section {
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  padding: 24px;
}

.task-ranking-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ranking-item {
  display: flex;
  align-items: center;
  gap: 12px;
}

.ranking-num {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-elevated);
  border-radius: 50%;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
  flex-shrink: 0;
}

.ranking-item:nth-child(1) .ranking-num {
  background: rgba(251, 191, 36, 0.2);
  color: #fbbf24;
}

.ranking-item:nth-child(2) .ranking-num {
  background: rgba(156, 163, 175, 0.2);
  color: #9ca3af;
}

.ranking-item:nth-child(3) .ranking-num {
  background: rgba(180, 83, 9, 0.2);
  color: #b45309;
}

.ranking-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ranking-title {
  font-size: 14px;
  color: var(--text-main);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ranking-bar {
  height: 6px;
  background: var(--bg-elevated);
  border-radius: 3px;
  overflow: hidden;
}

.ranking-fill {
  height: 100%;
  background: var(--ai-main);
  border-radius: 3px;
  transition: width 0.5s ease;
  opacity: 1;
  min-width: 2px;
}

.ranking-time {
  font-size: 13px;
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* 空状态 */
.empty-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 60px 24px;
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
}

.empty-icon {
  font-size: 48px;
}

.empty-text {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-main);
  margin: 0;
}

.empty-hint {
  font-size: 14px;
  color: var(--text-secondary);
  margin: 0 0 8px 0;
}

/* 响应式 */
@media (max-width: 768px) {
  .stats-page {
    padding: 16px;
    gap: 24px;
  }

  .stats-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .trend-chart {
    height: 140px;
  }

  .trend-bar-track {
    height: 100px;
  }

  .stat-card {
    padding: 16px;
  }

  .stat-value {
    font-size: 18px;
  }
}
</style>
