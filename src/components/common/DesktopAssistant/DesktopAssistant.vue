<template>
  <div class="desktop-assistant" :class="{ 'is-electron': isElectron }">
    <!-- 悬浮球（非独立窗口模式显示） -->
    <button
      v-if="!isStandalone"
      class="assistant-fab"
      @click="togglePanel"
      aria-label="快捷助手"
      :aria-expanded="isOpen"
    >
      <span class="fab-icon">⚡</span>
    </button>

    <!-- 操作面板 -->
    <transition name="panel-slide">
      <div
        v-if="isOpen || isStandalone"
        class="assistant-panel"
        :class="{ 'is-standalone': isStandalone }"
        ref="panelRef"
      >
        <!-- 面板头部：Tab 切换 -->
        <div class="panel-header">
          <div class="header-tabs">
            <button
              v-for="tab in tabs"
              :key="tab.key"
              class="tab-btn"
              :class="{ active: activeTab === tab.key }"
              @click="activeTab = tab.key"
            >
              {{ tab.label }}
            </button>
          </div>
          <button
            class="close-btn"
            @click="handleClose"
            title="关闭"
            aria-label="关闭"
          >
            <IconClose :size="14" />
          </button>
        </div>

        <!-- 面板内容 -->
        <div class="panel-body">
          <TodayQuickView
            v-show="activeTab === 'today'"
            @switch-tab="activeTab = $event"
          />
          <QuickCreateTask
            v-show="activeTab === 'create'"
            @created="handleTaskCreated"
          />
          <MiniFocusTimer v-show="activeTab === 'focus'" />
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from "vue";
import { useRouter } from "vue-router";
import { IconClose } from "@arco-design/web-vue/es/icon";
import { Message } from "@arco-design/web-vue";
import { useUserStore } from "@/store/user";

import TodayQuickView from "./TodayQuickView.vue";
import QuickCreateTask from "./QuickCreateTask.vue";
import MiniFocusTimer from "./MiniFocusTimer.vue";

const router = useRouter();
const userStore = useUserStore();

// ========== 状态 ==========
const isOpen = ref(false);
const activeTab = ref("today");
const panelRef = ref<HTMLDivElement | null>(null);

const tabs = [
  { key: "today", label: "今日" },
  { key: "create", label: "创建" },
  { key: "focus", label: "专注" },
];

// ========== 环境检测 ==========
const isElectron = computed(() => {
  return typeof window !== "undefined" && !!window.electronAPI?.system?.isElectron;
});

const isStandalone = computed(() => {
  return isElectron.value && new URLSearchParams(window.location.search).has("assistant");
});

// ========== 事件处理 ==========
function togglePanel() {
  // 未登录时提示并引导到登录页
  if (!userStore.token) {
    Message.info("请先登录后使用快捷助手");
    router.push("/login");
    return;
  }
  isOpen.value = !isOpen.value;
}

function handleClose() {
  if (isStandalone.value && window.electronAPI?.assistant) {
    window.electronAPI.assistant.hide();
  } else {
    isOpen.value = false;
  }
}

function handleTaskCreated() {
  // 创建成功后切回今日 Tab
  activeTab.value = "today";
}

// ========== 点击外部关闭 ==========
function handleClickOutside(e: MouseEvent) {
  if (!isOpen.value || isStandalone.value) return;
  const target = e.target as Node;
  const fab = (e.target as HTMLElement)?.closest(".assistant-fab");
  if (panelRef.value && !panelRef.value.contains(target) && !fab) {
    isOpen.value = false;
  }
}

onMounted(() => {
  // 独立窗口模式下自动展开
  if (isStandalone.value) {
    isOpen.value = true;
  }
  document.addEventListener("click", handleClickOutside);
});

onUnmounted(() => {
  document.removeEventListener("click", handleClickOutside);
});
</script>

<style scoped>
/* ========== 根容器 ========== */
.desktop-assistant {
  position: fixed;
  bottom: calc(var(--bottom-nav-height, 64px) + 20px);
  right: 20px;
  z-index: var(--z-tooltip);
}

@media (min-width: 769px) {
  .desktop-assistant {
    bottom: 24px;
    right: 24px;
  }
}

/* ========== 悬浮球 ========== */
.assistant-fab {
  width: 48px;
  height: 48px;
  border-radius: var(--radius-full);
  background: var(--ai-main);
  color: white;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: var(--shadow-lg);
  transition: all 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
  position: relative;
  z-index: var(--z-elevated);
}

.assistant-fab:hover {
  background: var(--ai-dark);
  transform: translateY(-2px) scale(1.05);
  box-shadow: var(--shadow-xl);
}

.assistant-fab:active {
  transform: translateY(0) scale(0.98);
}

.fab-icon {
  font-size: 22px;
  line-height: 1;
  filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.2));
}

/* ========== 面板 ========== */
.assistant-panel {
  position: absolute;
  bottom: 56px;
  right: 0;
  width: 340px;
  height: 480px;
  background: var(--bg-card);
  border: 1px solid var(--border-main);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-xl);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* 独立窗口模式 */
.assistant-panel.is-standalone {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  border-radius: 0;
  border: none;
}

/* 移动端适配 */
@media (max-width: 768px) {
  .assistant-panel {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    top: 0;
    width: 100%;
    height: 100%;
    border-radius: 0;
    border: none;
    z-index: var(--z-modal);
  }
}

/* ========== 面板头部 ========== */
.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-2) var(--space-3);
  border-bottom: 1px solid var(--border-subtle);
  background: var(--bg-card);
  flex-shrink: 0;
}

.header-tabs {
  display: flex;
  gap: 2px;
  background: var(--bg-card-hover);
  padding: 2px;
  border-radius: var(--radius-md);
}

.tab-btn {
  padding: 4px 12px;
  border-radius: var(--radius-sm);
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 150ms var(--ease-standard);
}

.tab-btn:hover {
  color: var(--text-main);
}

.tab-btn.active {
  background: var(--bg-card);
  color: var(--ai-main);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
}

.close-btn {
  width: 28px;
  height: 28px;
  border-radius: var(--radius-md);
  border: none;
  background: transparent;
  color: var(--text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 150ms var(--ease-standard);
}

.close-btn:hover {
  background: var(--bg-card-hover);
  color: var(--text-main);
}

/* ========== 面板内容 ========== */
.panel-body {
  flex: 1;
  overflow: hidden;
  min-height: 0;
}

.panel-body > * {
  height: 100%;
}

/* ========== 面板动画 ========== */
.panel-slide-enter-active,
.panel-slide-leave-active {
  transition: all 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
  transform-origin: bottom right;
}

.panel-slide-enter-from,
.panel-slide-leave-to {
  opacity: 0;
  transform: translateY(12px) scale(0.96);
}

/* ========== 性能优化 ========== */
@media (prefers-reduced-motion: reduce) {
  .assistant-fab,
  .panel-slide-enter-active,
  .panel-slide-leave-active,
  .tab-btn {
    animation: none !important;
    transition: none !important;
  }
}
</style>
