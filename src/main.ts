// src/main.ts
import { createApp } from "vue";
import { createPinia } from "pinia";
import router from "./router";
import App from "./App.vue";

// Arco Design Vue
import ArcoVue from "@arco-design/web-vue";
import "@arco-design/web-vue/dist/arco.css";

// Arco Design 主题覆盖（必须在 arco.css 之后导入）
import "./styles/arco-theme.css";

// 设计系统样式（按顺序导入：tokens → base → components）
import "./style.css";


// AI复盘定时任务
import { initAIReviewScheduler } from "./services/ai-review";

const app = createApp(App);

// Vue 全局错误处理器：捕获未处理的渲染/生命周期错误，防止白屏
app.config.errorHandler = (err, instance, info) => {
  console.error('[Vue Error]', err);
  console.error('[Vue Error] Component:', instance);
  console.error('[Vue Error] Info:', info);
};

app.use(createPinia()); // 必须先注册 Pinia
app.use(router);
app.use(ArcoVue);

app.mount("#app");

// 全局 JS 错误处理器
window.onerror = (message, source, lineno, colno, error) => {
  console.error('[Global Error]', { message, source, lineno, colno, error });
};

// 全局未捕获 Promise 拒绝处理器
window.addEventListener('unhandledrejection', (event) => {
  console.error('[Unhandled Rejection]', event.reason);
});

// 初始化AI复盘定时任务（每日凌晨4点自动执行，复盘前一天数据）
initAIReviewScheduler();

// 调试：打印注册路由（此处应该能看到 /plan/:id/tasks）
console.log(
  "Registered routes:",
  router.getRoutes().map((r) => ({ name: r.name, path: r.path })),
);
