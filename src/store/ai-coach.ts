// src/store/ai-coach.ts
// AI Coach 状态管理 — 对话历史、消息发送、流式接收、快捷操作

import { defineStore } from "pinia";
import { ref, computed } from "vue";
import type { CoachMessage, CoachRequest, QuickAction } from "@/services/ai-coach";
import {
  getAICoachHelp,
  streamAICoachHelp,
  QUICK_QUESTIONS,
} from "@/services/ai-coach";
import { aiLogger, parseAIJSON } from "@/services/ai-utils";

const STORAGE_KEY = "ai_coach_messages";
const STORAGE_TIMESTAMP_KEY = "ai_coach_last_active";
const MAX_HISTORY = 50; // 最多保留50条消息

/** AI Coach Store */
export const useAICoachStore = defineStore("ai-coach", () => {
  // ========== 状态 ==========

  /** 对话消息列表 */
  const messages = ref<CoachMessage[]>([]);

  /** 是否正在加载中 */
  const isLoading = ref(false);

  /** 是否流式输出中 */
  const isStreaming = ref(false);

  /** 当前流式内容（用于实时展示） */
  const streamContent = ref("");

  /** 面板是否打开 */
  const isOpen = ref(false);

  /** 未读消息数 */
  const unreadCount = ref(0);

  // ========== 计算属性 ==========

  /** 是否有消息 */
  const hasMessages = computed(() => messages.value.length > 0);

  /** 是否正在思考 */
  const isThinking = computed(() => isLoading.value && !isStreaming.value);

  /** 快捷问题列表 */
  const quickQuestions = computed(() => QUICK_QUESTIONS);

  // ========== 持久化 ==========

  /**
   * 从 localStorage 恢复对话历史
   */
  function restoreMessages(): void {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const lastActive = localStorage.getItem(STORAGE_TIMESTAMP_KEY);

      // 超过24小时的消息清空
      if (lastActive) {
        const hoursDiff =
          (Date.now() - Number(lastActive)) / (1000 * 60 * 60);
        if (hoursDiff > 24) {
          localStorage.removeItem(STORAGE_KEY);
          messages.value = [];
          return;
        }
      }

      if (saved) {
        const parsed = JSON.parse(saved) as CoachMessage[];
        messages.value = parsed.slice(-MAX_HISTORY);
      }
    } catch (e) {
      aiLogger.warn("恢复AI Coach对话历史失败:", e);
      messages.value = [];
    }
  }

  /**
   * 保存对话历史到 localStorage
   */
  function persistMessages(): void {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(messages.value.slice(-MAX_HISTORY)),
      );
      localStorage.setItem(STORAGE_TIMESTAMP_KEY, String(Date.now()));
    } catch (e) {
      aiLogger.warn("保存AI Coach对话历史失败:", e);
    }
  }

  // ========== 消息操作 ==========

  /**
   * 添加用户消息
   */
  function addUserMessage(content: string): CoachMessage {
    const message: CoachMessage = {
      id: `user_${Date.now()}`,
      role: "user",
      content,
      timestamp: Date.now(),
    };
    messages.value.push(message);
    persistMessages();
    return message;
  }

  /**
   * 添加助手消息
   */
  function addAssistantMessage(
    content: string,
    actions?: QuickAction[],
  ): CoachMessage {
    const message: CoachMessage = {
      id: `assistant_${Date.now()}`,
      role: "assistant",
      content,
      type: actions && actions.length > 0 ? "action" : "text",
      actions,
      timestamp: Date.now(),
    };
    messages.value.push(message);
    persistMessages();
    return message;
  }

  /**
   * 添加欢迎消息
   */
  function addWelcomeMessage(): void {
    if (messages.value.length === 0) {
      addAssistantMessage(
        "你好！我是你的AI学习助手 🤖\n\n在计划执行中遇到任何困难，都可以随时找我聊聊。我可以帮你：\n• 分析问题原因\n• 提供具体建议\n• 调整任务安排\n\n点击下方快捷问题，或直接输入你的困扰吧！",
      );
    }
  }

  // ========== 核心交互 ==========

  /**
   * 发送非流式消息
   */
  async function sendMessage(
    content: string,
    type: CoachRequest["type"] = "general",
  ): Promise<void> {
    if (!content.trim() || isLoading.value) return;

    // 添加用户消息
    addUserMessage(content);
    isLoading.value = true;

    try {
      const request: CoachRequest = {
        type,
        context: content,
        history: messages.value.slice(-10),
      };

      const response = await getAICoachHelp(request);

      // 组合输出内容
      const outputParts: string[] = [];
      if (response.empathy) outputParts.push(response.empathy);
      if (response.analysis) outputParts.push(`\n${response.analysis}`);
      if (response.suggestions?.length) {
        outputParts.push(
          "\n💡 建议：\n" +
            response.suggestions.map((s, i) => `${i + 1}. ${s}`).join("\n"),
        );
      }
      if (response.encouragement) outputParts.push(`\n${response.encouragement}`);

      addAssistantMessage(outputParts.join("\n"), response.quick_actions);
    } catch (error) {
      aiLogger.error("发送消息失败:", error);
      addAssistantMessage(
        "抱歉，我暂时遇到了一些问题。不过别担心，你可以尝试：\n1. 重新描述你的问题\n2. 换一个方式提问\n3. 或者直接去调整计划",
        [
          { label: "查看计划", action: "navigate", params: { to: "/plan" } },
          { label: "查看日程", action: "navigate", params: { to: "/schedule" } },
        ],
      );
    } finally {
      isLoading.value = false;
    }
  }

  /**
   * 发送流式消息（实时展示AI回复）
   */
  async function sendMessageStream(
    content: string,
    type: CoachRequest["type"] = "general",
    onChunk?: (chunk: string) => void,
  ): Promise<void> {
    if (!content.trim() || isLoading.value) return;

    // 添加用户消息
    addUserMessage(content);
    isLoading.value = true;
    isStreaming.value = true;
    streamContent.value = "";

    try {
      const request: CoachRequest = {
        type,
        context: content,
        history: messages.value.slice(-10),
      };

      let fullContent = "";
      for await (const chunk of streamAICoachHelp(request)) {
        fullContent += chunk;
        streamContent.value = fullContent;
        onChunk?.(chunk);
      }

      // 尝试解析为结构化数据
      const parsed = parseAIJSON<{
        empathy?: string;
        analysis?: string;
        suggestions?: string[];
        quick_actions?: QuickAction[];
        encouragement?: string;
      }>(fullContent);

      if (parsed) {
        const outputParts: string[] = [];
        if (parsed.empathy) outputParts.push(parsed.empathy);
        if (parsed.analysis) outputParts.push(`\n${parsed.analysis}`);
        if (parsed.suggestions?.length) {
          outputParts.push(
            "\n💡 建议：\n" +
              parsed.suggestions.map((s, i) => `${i + 1}. ${s}`).join("\n"),
          );
        }
        if (parsed.encouragement) outputParts.push(`\n${parsed.encouragement}`);

        addAssistantMessage(outputParts.join("\n"), parsed.quick_actions);
      } else {
        // 解析失败，直接使用原始文本
        addAssistantMessage(fullContent || "我已经收到了你的问题，让我想想...");
      }
    } catch (error) {
      aiLogger.error("流式发送消息失败:", error);
      addAssistantMessage(
        "抱歉，连接似乎不太稳定。让我再试一次，或者你可以直接告诉我需要做什么调整。",
      );
    } finally {
      isLoading.value = false;
      isStreaming.value = false;
      streamContent.value = "";
    }
  }

  /**
   * 发送快捷问题
   */
  async function sendQuickQuestion(
    type: CoachRequest["type"],
  ): Promise<void> {
    const question = QUICK_QUESTIONS.find((q) => q.type === type);
    if (!question) return;

    const label = question.label;
    await sendMessageStream(`${label}，能给我一些建议吗？`, type);
  }

  // ========== 快捷操作 ==========

  /**
   * 执行快捷操作（返回操作信息，由调用方处理具体逻辑）
   * @returns 操作信息，调用方根据 action 类型执行对应逻辑
   */
  function executeQuickAction(action: QuickAction): { action: string; params?: Record<string, any> } | null {
    switch (action.action) {
      case "navigate":
        return { action: "navigate", params: action.params };
      case "postpone":
        return { action: "postpone", params: action.params };
      case "break_down":
        return { action: "break_down", params: action.params };
      case "simplify":
        return { action: "simplify", params: action.params };
      case "skip":
        return { action: "skip", params: action.params };
      case "ask_help":
        return { action: "ask_help", params: action.params };
      default:
        return null;
    }
  }

  // ========== 面板控制 ==========

  function openPanel(): void {
    isOpen.value = true;
    unreadCount.value = 0;
    // 首次打开时显示欢迎消息
    addWelcomeMessage();
  }

  function closePanel(): void {
    isOpen.value = false;
  }

  function togglePanel(): void {
    if (isOpen.value) {
      closePanel();
    } else {
      openPanel();
    }
  }

  // ========== 消息管理 ==========

  function clearMessages(): void {
    messages.value = [];
    persistMessages();
  }

  /**
   * 增加未读计数
   */
  function incrementUnread(): void {
    if (!isOpen.value) {
      unreadCount.value++;
    }
  }

  // ========== 初始化 ==========

  restoreMessages();

  // ========== 导出 ==========

  return {
    // 状态
    messages,
    isLoading,
    isStreaming,
    streamContent,
    isOpen,
    unreadCount,

    // 计算属性
    hasMessages,
    isThinking,
    quickQuestions,

    // 方法
    sendMessage,
    sendMessageStream,
    sendQuickQuestion,
    executeQuickAction,
    addUserMessage,
    addAssistantMessage,
    addWelcomeMessage,
    openPanel,
    closePanel,
    togglePanel,
    clearMessages,
    incrementUnread,
    restoreMessages,
    persistMessages,
  };
});
