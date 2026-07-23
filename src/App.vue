<template>
  <!-- 迷你悬浮球模式：仅渲染 64×64 桌面悬浮球 -->
  <MiniAssistant v-if="isMiniAssistantMode" />

  <!-- 助手面板模式：仅渲染操作面板 -->
  <DesktopAssistant v-else-if="isAssistantMode" />

  <!-- 正常应用模式：完整布局 + 页面内悬浮球（Web 端） -->
  <template v-else>
    <a-layout
      class="app-shell"
      :class="{ 'app-shell--no-nav': !showNavigation }"
      role="application"
      aria-label="日程管理应用"
    >
      <!-- 主体布局 -->
      <div class="app-body" :class="{ 'app-body--full': !showNavigation }">
        <!-- 左侧导航（桌面端：图标侧边栏） -->
        <aside
          class="app-sidebar"
          v-if="showNavigation"
          role="navigation"
          aria-label="主导航菜单"
          data-onboarding="sidebar"
        >
          <div class="sidebar-header">
            <span class="sidebar-logo" aria-hidden="true">
              <IconApps :size="22" />
            </span>
          </div>

          <nav class="sidebar-nav" aria-label="主导航">
            <router-link
              to="/home"
              class="nav-item"
              :aria-current="route.path === '/home' ? 'page' : undefined"
              title="今日"
            >
              <IconCalendar :size="20" />
            </router-link>
            <router-link
              to="/plan"
              class="nav-item"
              :aria-current="route.path === '/plan' ? 'page' : undefined"
              title="计划"
            >
              <IconBook :size="20" />
            </router-link>
            <router-link
              to="/log"
              class="nav-item"
              :aria-current="route.path === '/log' ? 'page' : undefined"
              title="复盘"
            >
              <IconBarChart :size="20" />
            </router-link>
            <router-link
              to="/user/profile"
              class="nav-item"
              :aria-current="route.path === '/user/profile' ? 'page' : undefined"
              title="个人"
            >
              <IconUser :size="20" />
            </router-link>
          </nav>

          <!-- 用户信息 -->
          <div class="sidebar-user" v-if="user">
            <a-avatar :size="32" class="avatar-sidebar" @click="goProfile">
              <img :src="avatarUrl" alt="用户头像" />
            </a-avatar>
          </div>
        </aside>

        <!-- 主内容区域 -->
        <main class="app-main" role="main" tabindex="-1" ref="mainContent" :class="{ 'app-main--full': !showNavigation }">
          <router-view v-slot="{ Component, route }">
            <Transition name="page-fade" mode="out-in">
              <component :is="Component" :key="route.path" />
            </Transition>
          </router-view>
        </main>
      </div>

      <!-- 底部导航（移动端） -->
      <nav
        class="app-bottom-nav"
        v-if="showNavigation && isMobile"
        role="navigation"
        aria-label="底部导航"
      >
        <router-link
          to="/home"
          class="bottom-nav-item"
          :class="{ active: route.path === '/home' }"
          :aria-current="route.path === '/home' ? 'page' : undefined"
        >
          <IconCalendar :size="20" />
          <span class="bottom-nav-label">今日</span>
        </router-link>
        <router-link
          to="/plan"
          class="bottom-nav-item"
          :class="{ active: route.path === '/plan' }"
          :aria-current="route.path === '/plan' ? 'page' : undefined"
        >
          <IconBook :size="20" />
          <span class="bottom-nav-label">计划</span>
        </router-link>
        <router-link
          to="/log"
          class="bottom-nav-item"
          :class="{ active: route.path === '/log' }"
          :aria-current="route.path === '/log' ? 'page' : undefined"
        >
          <IconBarChart :size="20" />
          <span class="bottom-nav-label">复盘</span>
        </router-link>
        <router-link
          to="/user/profile"
          class="bottom-nav-item"
          :class="{ active: route.path === '/user/profile' }"
          :aria-current="route.path === '/user/profile' ? 'page' : undefined"
        >
          <IconUser :size="20" />
          <span class="bottom-nav-label">个人</span>
        </router-link>
      </nav>
    </a-layout>

    <!-- 桌面快捷助手（仅在非 Electron 环境显示页面内悬浮球） -->
    <DesktopAssistant v-if="!isElectronEnv" />

    <!-- 全局专注模式任务选择弹窗 -->
    <FocusTaskSelector
      v-model:visible="focusStore.showTaskSelector"
      :tasks="focusStore.todayTasks"
      @select="focusStore.selectTask"
    />
  </template>
</template>

<script setup lang="ts">
import { computed, onMounted, watch, ref, nextTick, defineAsyncComponent } from "vue";
import { useUserStore } from "@/store/user";
import { useFocusStore } from "@/store/focus";
import { useRoute, useRouter } from "vue-router";
import { Message } from "@arco-design/web-vue";

// Arco Design Icons
import {
  IconApps,
  IconCalendar,
  IconBook,
  IconBarChart,
  IconUser,
} from "@arco-design/web-vue/es/icon";

// 专注模式组件 — 异步加载，减少首屏负担
const FocusTaskSelector = defineAsyncComponent(
  () => import("@/components/focus/FocusTaskSelector.vue")
);

// 桌面快捷助手 — 异步加载，仅在特定模式渲染
const DesktopAssistant = defineAsyncComponent(
  () => import("@/components/common/DesktopAssistant/DesktopAssistant.vue")
);
const MiniAssistant = defineAsyncComponent(
  () => import("@/components/common/DesktopAssistant/MiniAssistant.vue")
);

// 移动端断点
const MOBILE_BREAKPOINT = 768;

// 路由
const route = useRoute();
const router = useRouter();

// 计算属性：判断是否显示导航栏（登录/注册页隐藏）
const showNavigation = computed(() => !route.meta.hideNav);

// 窗口模式检测
const isElectronEnv = computed(() => {
  return typeof window !== "undefined" && !!window.electronAPI?.system?.isElectron;
});

const isMiniAssistantMode = computed(() => {
  return typeof window !== "undefined" && new URLSearchParams(window.location.search).has("miniAssistant");
});

const isAssistantMode = computed(() => {
  return typeof window !== "undefined" && new URLSearchParams(window.location.search).has("assistant");
});

// 主内容区域引用
const mainContent = ref<HTMLElement | null>(null);

const userStore = useUserStore();
const focusStore = useFocusStore();
const user = computed(() => userStore.user);

// 响应式：检测是否为移动端
const isMobile = ref(false);
function checkMobile() {
  isMobile.value = window.innerWidth < MOBILE_BREAKPOINT;
}

onMounted(() => {
  checkMobile();
  window.addEventListener("resize", checkMobile);
});
const avatarUrl = computed(() =>
  user.value?.username
    ? `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(user.value.username)}`
    : "https://api.dicebear.com/7.x/identicon/svg?seed=default",
);

function goProfile() {
  router.push("/user/profile");
}

// 路由变化时聚焦到主内容区域（在 setup 顶层注册，避免重复）
router.afterEach(() => {
  nextTick(() => {
    if (mainContent.value) {
      mainContent.value.focus();
    }
  });
});

// 应用启动时初始化主题和恢复用户状态
onMounted(async () => {
  userStore.initTheme();

  // 尝试恢复用户登录状态
  try {
    await userStore.restore();
  } catch (e) {
    // 静默处理恢复失败
  }

  // 监听 Electron 主进程的登录要求事件
  if ((window as any).electronAPI?.onRequireLogin) {
    const handler = (_event: any, _data: any) => {
      Message.info("请先登录后使用 AI 助手");
      router.push("/login");
    };
    (window as any).electronAPI.onRequireLogin(handler);
  }
});

// 监视主题变化并应用到DOM
watch(
  () => userStore.theme,
  (newTheme) => {
    // 设置data-theme属性，让CSS Tokens自动生效
    document.documentElement.setAttribute("data-theme", newTheme);
    // 同步设置color-scheme，确保原生表单控件颜色正确
    document.documentElement.style.colorScheme = newTheme;
  },
  { immediate: true },
);
</script>

<style scoped>
/* ========================================
   🎨 应用壳层样式
   ======================================== */

/* 应用壳层样式 */
.app-shell {
  min-height: 100vh;
  background: var(--bg-main);
  color: var(--text-main);
  display: flex;
  flex-direction: column;
  transition: background-color var(--dur-slow) var(--ease-spring-gentle);
}

/* 主体布局 — 侧边栏始终 64px */
.app-body {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr);
  flex: 1;
  min-height: 0;
}

/* 无导航时全宽布局 */
.app-body--full {
  grid-template-columns: 1fr;
}

/* 左侧导航 — 始终折叠（仅图标） */
.app-sidebar {
  background: var(--glass-bg);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-right: 1px solid var(--glass-border);
  width: 64px;
  display: flex;
  flex-direction: column;
  align-items: center;
  height: 100vh;
  position: sticky;
  top: 0;
  overflow: visible;
}

.sidebar-header {
  padding: var(--space-4) 0 var(--space-2);
  display: flex;
  align-items: center;
  justify-content: center;
}

.sidebar-logo {
  font-size: 22px;
}

.sidebar-nav {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: var(--space-2);
  flex: 1;
  overflow-y: auto;
  width: 100%;
}

.sidebar-nav .nav-item {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-3);
  border-radius: var(--radius-md);
  color: var(--text-secondary);
  text-decoration: none;
  font-size: 14px;
  font-weight: 500;
  transition:
    background-color var(--dur-normal) var(--ease-spring-smooth),
    color var(--dur-normal) var(--ease-spring-smooth);
}

.sidebar-nav .nav-item:hover,
.sidebar-nav .nav-item:focus {
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-main);
  outline: none;
}

.sidebar-nav .nav-item:focus-visible {
  box-shadow: inset 0 0 0 2px var(--focus-ring);
}

.sidebar-nav .nav-item.router-link-active {
  background: var(--ai-bg);
  color: var(--ai-main);
  box-shadow: none;
}

.nav-icon {
  font-size: 20px;
  text-align: center;
}

/* 侧边栏底部用户信息 */
.sidebar-user {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-3);
  border-top: 1px solid var(--border-subtle);
}

.avatar-sidebar {
  border-radius: 50%;
  border: 2px solid var(--ai-main);
  background: var(--bg-card);
  flex-shrink: 0;
  cursor: pointer;
  transition:
    box-shadow var(--dur-normal) var(--ease-spring-smooth),
    transform var(--dur-spring) var(--ease-spring-bounce);
}

.avatar-sidebar:hover {
  box-shadow: 0 0 0 4px var(--ai-bg);
  transform: translateY(-1px);
}

/* 主内容区域 */
.app-main {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  min-height: 0;
  outline: none;
  padding: var(--space-6) var(--space-8) var(--space-8);
}

/* 无导航时全宽无padding */
.app-main--full {
  padding: 0;
}

.app-main > * {
  flex: 1;
  width: 100%;
}

/* ========================================
   📱 底部导航（移动端）
   ======================================== */
.app-bottom-nav {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  height: var(--bottom-nav-height);
  background: var(--bg-card);
  border-top: 1px solid var(--border-main);
  backdrop-filter: blur(var(--glass-blur-medium));
  -webkit-backdrop-filter: blur(var(--glass-blur-medium));
  z-index: var(--z-fixed);
  display: flex;
  align-items: center;
  justify-content: space-around;
  padding: 0 var(--space-2);
  padding-bottom: env(safe-area-inset-bottom, 0);
}

.bottom-nav-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;
  height: 100%;
  gap: 2px;
  color: var(--text-secondary);
  text-decoration: none;
  font-size: 11px;
  font-weight: 500;
  transition:
    color var(--dur-normal) var(--ease-spring-smooth),
    background-color var(--dur-normal) var(--ease-spring-smooth);
  border-radius: var(--radius-sm);
  padding: var(--space-1) 0;
}

.bottom-nav-item:hover,
.bottom-nav-item:focus {
  color: var(--text-main);
  background: var(--bg-card-hover);
  outline: none;
}

.bottom-nav-item.active {
  color: var(--ai-main);
}

.bottom-nav-label {
  font-size: 11px;
  line-height: 1.2;
}

/* ========================================
   📱 响应式适配
   ======================================== */
@media (max-width: 768px) {
  /* 移动端：隐藏侧边栏 */
  .app-sidebar {
    display: none !important;
  }

  /* 移动端：主体全宽 */
  .app-body {
    grid-template-columns: 1fr !important;
  }

  /* 移动端：主内容区减少 padding，为底部导航留空间 */
  .app-main {
    padding: var(--space-4) var(--space-4) calc(var(--bottom-nav-height) + var(--space-4));
  }
}

@media (min-width: 769px) {
  /* 桌面端：隐藏底部导航 */
  .app-bottom-nav {
    display: none !important;
  }
}
</style>
