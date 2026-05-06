<!--
  ═══════════════════════════════════════════════════════════════
  新手引导组件 (OnboardingTour.vue)
  ═══════════════════════════════════════════════════════════════

  【功能】
  全屏遮罩 + 镂空高亮 + 浮动提示卡片的新手引导

  【使用】
  <OnboardingTour
    :active="onboarding.isActive"
    :step="onboarding.step"
    :current="onboarding.currentStep"
    :total="onboarding.totalSteps"
    @next="onboarding.nextStep"
    @prev="onboarding.prevStep"
    @skip="onboarding.skipTour"
    @complete="onboarding.completeTour"
  />
-->
<template>
  <Teleport to="body">
    <Transition name="onboarding-fade">
      <div v-if="active" class="onboarding-overlay" @click="handleOverlayClick">
        <!-- 中心内容（无目标元素时） -->
        <div v-if="!targetRect" class="onboarding-center">
          <div class="onboarding-card center-card">
            <div class="step-icon">🎯</div>
            <h3 class="step-title">{{ step.title }}</h3>
            <p class="step-content">{{ step.content }}</p>
            <div class="step-actions center-actions">
              <button v-if="!isFirst" class="btn-secondary" @click.stop="$emit('prev')">
                上一步
              </button>
              <button v-if="!isLast" class="btn-primary" @click.stop="$emit('next')">
                下一步
              </button>
              <button v-else class="btn-primary" @click.stop="$emit('complete')">
                开始使用
              </button>
            </div>
            <button class="skip-link" @click.stop="$emit('skip')">
              跳过引导
            </button>
          </div>
        </div>

        <!-- 高亮目标元素 + 浮动提示 -->
        <template v-else>
          <!-- 四边遮罩（围绕目标元素形成镂空） -->
          <div
            class="highlight-mask mask-top"
            :style="{ height: targetRect.top + 'px' }"
          />
          <div
            class="highlight-mask mask-bottom"
            :style="{ top: targetRect.bottom + 'px' }"
          />
          <div
            class="highlight-mask mask-left"
            :style="{
              top: targetRect.top + 'px',
              height: targetRect.height + 'px',
              width: targetRect.left + 'px',
            }"
          />
          <div
            class="highlight-mask mask-right"
            :style="{
              top: targetRect.top + 'px',
              height: targetRect.height + 'px',
              left: targetRect.right + 'px',
            }"
          />

          <!-- 高亮边框 -->
          <div
            class="highlight-box"
            :style="{
              top: targetRect.top - 4 + 'px',
              left: targetRect.left - 4 + 'px',
              width: targetRect.width + 8 + 'px',
              height: targetRect.height + 8 + 'px',
            }"
          />

          <!-- 浮动提示卡片 -->
          <div
            ref="tooltipRef"
            class="onboarding-tooltip"
            :class="tooltipPosition"
            :style="tooltipStyle"
          >
            <div class="tooltip-arrow" :class="tooltipPosition" />
            <div class="tooltip-header">
              <span class="step-number">{{ current + 1 }}/{{ total }}</span>
              <button class="tooltip-close" @click.stop="$emit('skip')">✕</button>
            </div>
            <h4 class="tooltip-title">{{ step.title }}</h4>
            <p class="tooltip-content">{{ step.content }}</p>
            <div class="tooltip-actions">
              <button
                v-if="!isFirst"
                class="btn-text"
                @click.stop="$emit('prev')"
              >
                上一步
              </button>
              <div class="actions-right">
                <button class="btn-text" @click.stop="$emit('skip')">
                  跳过
                </button>
                <button
                  v-if="!isLast"
                  class="btn-primary btn-small"
                  @click.stop="$emit('next')"
                >
                  下一步
                </button>
                <button
                  v-else
                  class="btn-primary btn-small"
                  @click.stop="$emit('complete')"
                >
                  完成
                </button>
              </div>
            </div>
          </div>
        </template>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from "vue";
import type { OnboardingStep } from "@/composables/useOnboarding";

const props = defineProps<{
  active: boolean;
  step: OnboardingStep;
  current: number;
  total: number;
  isFirst: boolean;
  isLast: boolean;
}>();

defineEmits<{
  next: [];
  prev: [];
  skip: [];
  complete: [];
}>();

const tooltipRef = ref<HTMLElement | null>(null);
const targetRect = ref<DOMRect | null>(null);
const tooltipPos = ref<string>("bottom");

const tooltipPosition = computed(() => `pos-${tooltipPos.value}`);

const tooltipStyle = computed(() => {
  if (!targetRect.value) return {};
  const rect = targetRect.value;
  const padding = 16;
  const tooltipWidth = 320;
  const tooltipHeight = tooltipRef.value?.offsetHeight || 180;

  let top: number;
  let left: number;

  switch (tooltipPos.value) {
    case "top":
      top = rect.top - tooltipHeight - padding - 12;
      left = rect.left + rect.width / 2 - tooltipWidth / 2;
      break;
    case "bottom":
      top = rect.bottom + padding + 12;
      left = rect.left + rect.width / 2 - tooltipWidth / 2;
      break;
    case "left":
      top = rect.top + rect.height / 2 - tooltipHeight / 2;
      left = rect.left - tooltipWidth - padding - 12;
      break;
    case "right":
      top = rect.top + rect.height / 2 - tooltipHeight / 2;
      left = rect.right + padding + 12;
      break;
    default:
      top = rect.bottom + padding + 12;
      left = rect.left + rect.width / 2 - tooltipWidth / 2;
  }

  // 视口边界保护
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (left < 16) left = 16;
  if (left + tooltipWidth > vw - 16) left = vw - tooltipWidth - 16;
  if (top < 16) {
    // 上方空间不足，改为下方
    top = rect.bottom + padding + 12;
  }
  if (top + tooltipHeight > vh - 16) {
    top = rect.top - tooltipHeight - padding - 12;
  }

  return {
    top: `${top}px`,
    left: `${left}px`,
    width: `${tooltipWidth}px`,
  };
});

function updateTarget() {
  if (!props.step.target) {
    targetRect.value = null;
    return;
  }

  const el = document.querySelector(props.step.target);
  if (!el) {
    targetRect.value = null;
    return;
  }

  targetRect.value = el.getBoundingClientRect();

  // 计算最佳 tooltip 位置
  const rect = targetRect.value;
  const vh = window.innerHeight;
  const vw = window.innerWidth;

  const spaceTop = rect.top;
  const spaceBottom = vh - rect.bottom;
  const spaceLeft = rect.left;
  const spaceRight = vw - rect.right;

  // 优先使用配置的位置，空间不足时自动调整
  const preferred = props.step.position || "bottom";
  const spaces: Record<string, number> = {
    top: spaceTop,
    bottom: spaceBottom,
    left: spaceLeft,
    right: spaceRight,
  };

  if (spaces[preferred] > 200) {
    tooltipPos.value = preferred;
  } else {
    // 选空间最大的方向
    const best = Object.entries(spaces).sort((a, b) => b[1] - a[1])[0][0];
    tooltipPos.value = best;
  }
}

function handleOverlayClick(e: MouseEvent) {
  // 只有点击遮罩本身才响应，不拦截子元素点击
  if (e.target === e.currentTarget) {
    // 可选：点击遮罩跳过
  }
}

// 窗口大小变化时更新位置
function handleResize() {
  if (props.active) {
    nextTick(updateTarget);
  }
}

watch(
  () => [props.active, props.current, props.step.target],
  () => {
    if (props.active) {
      nextTick(updateTarget);
    }
  },
  { immediate: true }
);

onMounted(() => {
  window.addEventListener("resize", handleResize);
  window.addEventListener("scroll", handleResize, true);
});

onUnmounted(() => {
  window.removeEventListener("resize", handleResize);
  window.removeEventListener("scroll", handleResize, true);
});
</script>

<style scoped>
.onboarding-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  pointer-events: auto;
}

/* 高亮遮罩 */
.highlight-mask {
  position: fixed;
  background: rgba(0, 0, 0, 0.65);
  pointer-events: auto;
  transition: all 0.3s ease;
}

.mask-top {
  top: 0;
  left: 0;
  right: 0;
}

.mask-bottom {
  left: 0;
  right: 0;
  bottom: 0;
}

.mask-left {
  left: 0;
}

.mask-right {
  right: 0;
}

/* 高亮边框 */
.highlight-box {
  position: fixed;
  border: 2px solid var(--primary, #2563eb);
  border-radius: 8px;
  box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.15), 0 0 20px rgba(37, 99, 235, 0.3);
  pointer-events: none;
  z-index: 1;
  animation: highlight-pulse 2s ease-in-out infinite;
}

@keyframes highlight-pulse {
  0%, 100% {
    box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.15), 0 0 20px rgba(37, 99, 235, 0.3);
  }
  50% {
    box-shadow: 0 0 0 8px rgba(37, 99, 235, 0.08), 0 0 30px rgba(37, 99, 235, 0.5);
  }
}

/* 浮动提示卡片 */
.onboarding-tooltip {
  position: fixed;
  z-index: 2;
  background: var(--bg-card, #fff);
  border: 1px solid var(--border-subtle, #e5e7eb);
  border-radius: 12px;
  padding: 16px 20px;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
  transition: top 0.3s ease, left 0.3s ease;
  pointer-events: auto;
}

.tooltip-arrow {
  position: absolute;
  width: 12px;
  height: 12px;
  background: var(--bg-card, #fff);
  border: 1px solid var(--border-subtle, #e5e7eb);
  transform: rotate(45deg);
}

.tooltip-arrow.pos-top {
  bottom: -7px;
  left: 50%;
  margin-left: -6px;
  border-top: none;
  border-left: none;
}

.tooltip-arrow.pos-bottom {
  top: -7px;
  left: 50%;
  margin-left: -6px;
  border-bottom: none;
  border-right: none;
}

.tooltip-arrow.pos-left {
  right: -7px;
  top: 50%;
  margin-top: -6px;
  border-bottom: none;
  border-left: none;
}

.tooltip-arrow.pos-right {
  left: -7px;
  top: 50%;
  margin-top: -6px;
  border-top: none;
  border-right: none;
}

.tooltip-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.step-number {
  font-size: 12px;
  font-weight: 600;
  color: var(--primary, #2563eb);
  background: var(--primary-subtle, rgba(37, 99, 235, 0.1));
  padding: 2px 10px;
  border-radius: 20px;
}

.tooltip-close {
  background: none;
  border: none;
  font-size: 16px;
  color: var(--text-muted, #9ca3af);
  cursor: pointer;
  padding: 4px;
  line-height: 1;
}

.tooltip-close:hover {
  color: var(--text-main, #1f2937);
}

.tooltip-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-main, #1f2937);
  margin: 0 0 8px 0;
}

.tooltip-content {
  font-size: 14px;
  color: var(--text-secondary, #6b7280);
  line-height: 1.6;
  margin: 0 0 16px 0;
}

.tooltip-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.actions-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* 中心弹窗 */
.onboarding-center {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.65);
  z-index: 2;
}

.onboarding-card {
  background: var(--bg-card, #fff);
  border: 1px solid var(--border-subtle, #e5e7eb);
  border-radius: 16px;
  padding: 32px;
  max-width: 400px;
  width: 90%;
  text-align: center;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
}

.step-icon {
  font-size: 48px;
  margin-bottom: 12px;
}

.step-title {
  font-size: 22px;
  font-weight: 700;
  color: var(--text-main, #1f2937);
  margin: 0 0 12px 0;
}

.step-content {
  font-size: 15px;
  color: var(--text-secondary, #6b7280);
  line-height: 1.6;
  margin: 0 0 24px 0;
}

.step-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.skip-link {
  background: none;
  border: none;
  font-size: 13px;
  color: var(--text-muted, #9ca3af);
  cursor: pointer;
  margin-top: 16px;
  text-decoration: underline;
}

.skip-link:hover {
  color: var(--text-secondary, #6b7280);
}

/* 按钮 */
.btn-primary {
  background: var(--primary, #2563eb);
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 8px 20px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-primary:hover {
  background: var(--primary-hover, #1d4ed8);
  transform: translateY(-1px);
}

.btn-secondary {
  background: var(--bg-elevated, #f3f4f6);
  color: var(--text-main, #1f2937);
  border: 1px solid var(--border-subtle, #e5e7eb);
  border-radius: 8px;
  padding: 8px 20px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-secondary:hover {
  background: var(--bg-main, #e5e7eb);
}

.btn-text {
  background: none;
  border: none;
  color: var(--text-secondary, #6b7280);
  font-size: 13px;
  cursor: pointer;
  padding: 6px 10px;
  transition: color 0.2s;
}

.btn-text:hover {
  color: var(--text-main, #1f2937);
}

.btn-small {
  padding: 6px 16px;
  font-size: 13px;
}

/* 过渡动画 */
.onboarding-fade-enter-active,
.onboarding-fade-leave-active {
  transition: opacity 0.3s ease;
}

.onboarding-fade-enter-from,
.onboarding-fade-leave-to {
  opacity: 0;
}

/* 响应式 */
@media (max-width: 768px) {
  .onboarding-tooltip {
    width: calc(100vw - 32px) !important;
    left: 16px !important;
    right: 16px;
  }

  .highlight-box {
    border-radius: 6px;
  }
}
</style>
