import { ref, computed } from "vue";

const STORAGE_KEY = "scheduleapp_onboarding_state";
const FIRST_LOGIN_KEY = "scheduleapp_first_login";

export interface OnboardingStep {
  target: string | null; // CSS selector, null for center modal
  title: string;
  content: string;
  position?: "top" | "bottom" | "left" | "right";
}

const defaultSteps: OnboardingStep[] = [
  {
    target: null,
    title: "欢迎使用智远日程",
    content:
      "这是一款帮你高效管理日常事务的智能日程应用。接下来花 1 分钟，带你熟悉核心功能。",
  },
  {
    target: '[data-onboarding="dashboard"]',
    title: "今日概览",
    content:
      "这里展示今天的待办数量、已完成数、专注时长和计划进度，一屏掌握全天状态。",
    position: "bottom",
  },
  {
    target: '[data-onboarding="timeline"]',
    title: "时间轴",
    content: "今日任务按时间顺序排列，点击可查看详情或快速标记完成。",
    position: "top",
  },
  {
    target: '[data-onboarding="fab"]',
    title: "快捷添加",
    content: "点击右下角按钮，可快速创建任务、日程或专注计时。",
    position: "left",
  },
  {
    target: '[data-onboarding="sidebar"]',
    title: "模块导航",
    content: "今日、计划、复盘、个人四大模块，随时切换管理你的日程。",
    position: "right",
  },
  {
    target: null,
    title: "准备就绪",
    content: "已了解基本操作，开始你的高效一天吧！",
  },
];

const currentStep = ref(0);
const isActive = ref(false);
const hasCompleted = ref(false);

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      hasCompleted.value = !!parsed.completed;
    }
  } catch {
    // ignore
  }
}

function saveState() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ completed: hasCompleted.value })
  );
}

export function useOnboarding() {
  // 初始化时加载状态
  loadState();

  const steps = computed(() => defaultSteps);
  const totalSteps = computed(() => defaultSteps.length);
  const step = computed(() => defaultSteps[currentStep.value]);
  const isFirstStep = computed(() => currentStep.value === 0);
  const isLastStep = computed(() => currentStep.value === totalSteps.value - 1);

  function startTour() {
    currentStep.value = 0;
    isActive.value = true;
  }

  function nextStep() {
    if (currentStep.value < totalSteps.value - 1) {
      currentStep.value++;
    } else {
      completeTour();
    }
  }

  function prevStep() {
    if (currentStep.value > 0) {
      currentStep.value--;
    }
  }

  function skipTour() {
    isActive.value = false;
  }

  function completeTour() {
    isActive.value = false;
    hasCompleted.value = true;
    saveState();
  }

  function resetTour() {
    hasCompleted.value = false;
    saveState();
  }

  return {
    isActive,
    currentStep,
    steps,
    totalSteps,
    step,
    isFirstStep,
    isLastStep,
    hasCompleted,
    startTour,
    nextStep,
    prevStep,
    skipTour,
    completeTour,
    resetTour,
  };
}

/** 标记当前用户为首次登录（注册成功后调用） */
export function markFirstLogin() {
  localStorage.setItem(FIRST_LOGIN_KEY, "true");
}

/** 检查是否为首次登录且未完成引导 */
export function shouldShowOnboarding(): boolean {
  try {
    const firstLogin = localStorage.getItem(FIRST_LOGIN_KEY);
    const stateRaw = localStorage.getItem(STORAGE_KEY);
    const state = stateRaw ? JSON.parse(stateRaw) : null;
    return firstLogin === "true" && !state?.completed;
  } catch {
    return false;
  }
}

/** 清除首次登录标记 */
export function clearFirstLogin() {
  localStorage.removeItem(FIRST_LOGIN_KEY);
}
