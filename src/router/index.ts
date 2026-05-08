import { createRouter, createWebHashHistory } from "vue-router";
import HomePage from "@/pages/Home/HomePage.vue";
import LoginPage from "@/pages/Auth/LoginPage.vue";
import RegisterPage from "@/pages/Auth/RegisterPage.vue";
import { useUserStore } from "@/store/user";

// 懒加载非首屏页面，减少初始 bundle 体积
const PlanCreatePage = () => import("@/pages/Plan/PlanCreatePage.vue");
const PlanOverviewPage = () => import("@/pages/Plan/PlanOverviewPage.vue");
const DynamicCalendarPage = () => import("@/pages/Calendar/DynamicCalendarPage.vue");
const PlanTasksPage = () => import("@/pages/Plan/PlanTasksPage.vue");
const PlanCalendarPage = () => import("@/pages/Plan/PlanCalendarPage.vue");
const LogPage = () => import("@/pages/Log/LogPage.vue");
const TaskDetailPage = () => import("@/pages/Task/TaskDetailPage.vue");
const TaskEditPage = () => import("@/pages/Task/TaskEditPage.vue");
const TaskCreatePage = () => import("@/pages/Task/TaskCreatePage.vue");
const SchedulePage = () => import("@/pages/Schedule/SchedulePage.vue");
const ProfilePage = () => import("@/pages/User/ProfilePage.vue");
const NotificationSettings = () => import("@/pages/User/NotificationSettings.vue");
const FocusPage = () => import("@/pages/Focus/FocusPage.vue");
const FocusStatsPage = () => import("@/pages/Focus/FocusStatsPage.vue");

const routes = [
  { path: "/", redirect: "/home" },
  { path: "/home", component: HomePage, meta: { requiresAuth: true } },
  { path: "/focus", component: FocusPage, meta: { requiresAuth: true, hideNav: true } },
  { path: "/focus/stats", component: FocusStatsPage, meta: { requiresAuth: true } },
  { path: "/plan", component: PlanOverviewPage, meta: { requiresAuth: true } },
  {
    path: "/plan/create",
    component: PlanCreatePage,
    meta: { requiresAuth: true },
  },
  {
    path: "/plan/:id/tasks",
    component: PlanTasksPage,
    props: true,
    meta: { requiresAuth: true },
  },
  {
    path: "/calendar",
    component: DynamicCalendarPage,
    meta: { requiresAuth: true },
  },
  {
    path: "/plan/calendar/:id",
    component: PlanCalendarPage,
    props: true,
    meta: { requiresAuth: true },
  },
  { path: "/log", component: LogPage, meta: { requiresAuth: true } },
  {
    path: "/task/create",
    component: TaskCreatePage,
    meta: { requiresAuth: true },
  },
  {
    path: "/task/:id",
    component: TaskDetailPage,
    props: true,
    meta: { requiresAuth: true },
  },
  {
    path: "/task/:id/edit",
    component: TaskEditPage,
    props: true,
    meta: { requiresAuth: true },
  },
  {
    path: "/user/profile",
    component: ProfilePage,
    meta: { requiresAuth: true },
  },
  {
    path: "/user/notifications",
    component: NotificationSettings,
    meta: { requiresAuth: true },
  },
  { path: "/schedule", component: SchedulePage, meta: { requiresAuth: true } },
  { path: "/login", component: LoginPage, meta: { hideNav: true } },
  {
    path: "/register",
    component: RegisterPage,
    meta: { hideNav: true },
  },
];
const router = createRouter({
  history: createWebHashHistory(),
  routes,
});

router.beforeEach(async (to, _from) => {
  const store = useUserStore();

  // 尝试恢复用户信息（从安全存储或后端）
  try {
    await store.restore();
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn("[ROUTER] user restore failed:", e);
  }

  const token = store.token;

  // 需要认证但未登录 → 跳转登录页
  if (to.meta.requiresAuth && !token) {
    return { path: "/login", query: { redirect: to.fullPath } };
  }

  // 已登录访问登录/注册页 → 跳转首页
  if ((to.path === "/login" || to.path === "/register") && token) {
    return { path: "/home" };
  }

  return true;
});

export default router;