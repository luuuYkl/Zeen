// src/services/ai-coach.ts
// AI 辅导服务 — 实时执行辅导、对话式AI助手
// 复用 ai-utils 统一客户端、JSON解析、流处理

import { APP_CONFIG } from "@/config";
import {
  aiLogger,
  parseAIJSON,
  sendAIRequest,
  streamAIRequest,
  extractContentFromResponse,
  isAIAvailable,
} from "./ai-utils";

// ────────────────────────────────────────────
// 类型定义
// ────────────────────────────────────────────

/** 辅导消息 */
export interface CoachMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  type?: "text" | "suggestion" | "action";
  actions?: QuickAction[];
  timestamp: number;
}

/** 辅导请求 */
export interface CoachRequest {
  type: "stuck" | "motivation" | "time_conflict" | "difficulty" | "general";
  task?: { id?: number; title?: string };
  context?: string;
  history?: CoachMessage[];
}

/** 快捷操作 */
export interface QuickAction {
  label: string;
  action: "postpone" | "break_down" | "ask_help" | "skip" | "simplify" | "navigate";
  params?: Record<string, any>;
}

/** AI辅导响应（结构化） */
export interface CoachResponse {
  empathy: string;
  analysis: string;
  suggestions: string[];
  quick_actions: QuickAction[];
  encouragement: string;
}

/** 快捷问题预设 */
export interface QuickQuestion {
  type: CoachRequest["type"];
  icon: string;
  label: string;
}

// ────────────────────────────────────────────
// 快捷问题预设
// ────────────────────────────────────────────

export const QUICK_QUESTIONS: QuickQuestion[] = [
  { type: "stuck", icon: "🚧", label: "卡住了" },
  { type: "motivation", icon: "🔥", label: "动力不足" },
  { type: "time_conflict", icon: "⏰", label: "时间冲突" },
  { type: "difficulty", icon: "📈", label: "难度太大" },
  { type: "general", icon: "💬", label: "通用问题" },
];

// ────────────────────────────────────────────
// 系统 Prompt
// ────────────────────────────────────────────

const SYSTEM_PROMPT_COACH = `你是「智远日程」的AI学习助手，专门帮助用户解决计划执行中的困难。你的风格是温暖、鼓励、具体 actionable。

规则：
1. 直接输出纯JSON，禁止\`\`\`包裹，禁止额外文字
2. 分析要具体，建议要可执行
3. 共情要真诚，鼓励要个性化

输出格式：
{
  "empathy": "共情回应（1-2句，温暖真诚）",
  "analysis": "问题分析（2-3句，指出核心原因）",
  "suggestions": ["具体建议1", "具体建议2", "具体建议3"],
  "quick_actions": [
    {"label": "延后任务", "action": "postpone", "params": {}},
    {"label": "拆分任务", "action": "break_down", "params": {}},
    {"label": "简化目标", "action": "simplify", "params": {}},
    {"label": "跳过此步", "action": "skip", "params": {}},
    {"label": "查看计划", "action": "navigate", "params": {"to": "/plan"}}
  ],
  "encouragement": "鼓励语（1句，给用户力量）"
}`;

// ────────────────────────────────────────────
// 鼓励语库（Mock降级用）
// ────────────────────────────────────────────

export const ENCOURAGEMENTS: Record<CoachRequest["type"], string[]> = {
  stuck: [
    "遇到困难很正常，这说明你在挑战自己 💪",
    "每个专家都曾是初学者，继续加油！🌟",
    "暂时卡住不代表失败，休息一下再来！",
    "瓶颈期是成长的前奏，坚持过去就是突破 🚀",
  ],
  motivation: [
    "回想一下你开始这个计划的初心 ✨",
    "你已经坚持到现在了，这本身就是成就！",
    "小步前进也是前进，今天的你就是最好的你",
    "不要和别人比，只要比昨天的自己更好 🌱",
  ],
  time_conflict: [
    "时间就像海绵，挤一挤总会有 💧",
    "学会说不，把最重要的事放在第一位",
    "灵活调整计划也是能力的一部分",
    "优先完成核心任务，其他的可以稍后",
  ],
  difficulty: [
    "困难是成长的必经之路，你正在变得更强",
    "把大山拆成小台阶，一步一步来 ⛰️",
    "允许自己慢一点，但不要停下",
    "每次克服困难的背后，都是一次蜕变",
  ],
  general: [
    "有问题随时找我，我一直在这里 🤖",
    "相信过程，结果会自然到来",
    "保持好奇心，每一个问题都是进步的机会",
    "做最好的自己，其他的交给时间",
  ],
};

// ────────────────────────────────────────────
// 非流式辅导
// ────────────────────────────────────────────

/**
 * 获取AI辅导建议（非流式，带自动降级）
 */
export async function getAICoachHelp(
  request: CoachRequest,
  signal?: AbortSignal,
): Promise<CoachResponse> {
  // AI不可用时降级为Mock
  if (!isAIAvailable()) {
    aiLogger.log("AI不可用，返回Mock辅导建议");
    return generateMockCoachResponse(request);
  }

  try {
    const prompt = buildCoachPrompt(request);

    const payload = {
      model: APP_CONFIG.AI_MODEL,
      messages: [
        { role: "system", content: SYSTEM_PROMPT_COACH },
        { role: "user", content: prompt },
      ],
      temperature: 0.8,
      max_tokens: 2000,
      stream: false,
    };

    const result = await sendAIRequest(payload, {
      label: "AI辅导",
      signal,
      retries: 1,
    });

    if (!result.ok || !result.text) {
      aiLogger.warn("AI辅导请求失败，降级到Mock");
      return generateMockCoachResponse(request);
    }

    const content = extractContentFromResponse(result.text);
    if (!content) {
      aiLogger.warn("AI辅导响应内容为空，降级到Mock");
      return generateMockCoachResponse(request);
    }

    const parsed = parseAIJSON<CoachResponse>(content);
    if (parsed) return parsed;

    aiLogger.warn("AI辅导响应解析失败，降级到Mock");
    return generateMockCoachResponse(request);
  } catch (error) {
    aiLogger.error("AI辅导失败:", error);
    return generateMockCoachResponse(request);
  }
}

// ────────────────────────────────────────────
// 流式辅导
// ────────────────────────────────────────────

/**
 * 流式AI辅导 — 逐chunk yield内容
 * 返回原始文本流，由调用方解析为结构化数据
 */
export async function* streamAICoachHelp(
  request: CoachRequest,
  signal?: AbortSignal,
): AsyncGenerator<string, void, unknown> {
  if (!isAIAvailable()) {
    // Mock流式输出
    const mockResponse = generateMockCoachResponse(request);
    const jsonStr = JSON.stringify(mockResponse);
    for (let i = 0; i < jsonStr.length; i += 15) {
      yield jsonStr.slice(i, i + 15);
      await new Promise((r) => setTimeout(r, 15));
    }
    return;
  }

  try {
    const prompt = buildCoachPrompt(request);

    const payload = {
      model: APP_CONFIG.AI_MODEL,
      messages: [
        { role: "system", content: SYSTEM_PROMPT_COACH },
        { role: "user", content: prompt },
      ],
      temperature: 0.8,
      max_tokens: 2000,
    };

    for await (const chunk of streamAIRequest(payload, {
      label: "AI辅导-流式",
      signal,
    })) {
      yield chunk;
    }
  } catch (error) {
    aiLogger.error("AI辅导流式请求失败:", error);
    throw error;
  }
}

// ────────────────────────────────────────────
// Prompt 构建
// ────────────────────────────────────────────

function buildCoachPrompt(request: CoachRequest): string {
  const { type, task, context, history } = request;

  const typeLabels: Record<string, string> = {
    stuck: "遇到困难卡住了",
    motivation: "缺乏动力",
    time_conflict: "时间安排冲突",
    difficulty: "任务难度太大",
    general: "通用问题",
  };

  let prompt = `用户遇到的问题类型：${typeLabels[type] || type}`;

  if (task?.title) {
    prompt += `\n相关任务：${task.title}`;
  }

  if (context) {
    prompt += `\n用户描述：${context}`;
  }

  if (history && history.length > 0) {
    prompt += `\n\n对话历史：\n${history
      .slice(-6)
      .map((m) => `${m.role === "user" ? "用户" : "助手"}：${m.content}`)
      .join("\n")}`;
  }

  prompt += `\n\n请根据以上信息，给出温暖、具体、可执行的辅导建议。`;

  return prompt;
}

// ────────────────────────────────────────────
// Mock 响应生成
// ────────────────────────────────────────────

function generateMockCoachResponse(request: CoachRequest): CoachResponse {
  const { type, task, context } = request;
  const encouragements = ENCOURAGEMENTS[type] || ENCOURAGEMENTS.general;
  const encouragement =
    encouragements[Math.floor(Math.random() * encouragements.length)];

  const taskName = task?.title ? `「${task.title}」` : "当前任务";

  const responses: Record<CoachRequest["type"], CoachResponse> = {
    stuck: {
      empathy: `遇到${taskName}的瓶颈了？这恰恰说明你正在走出舒适区，这是成长的好信号。`,
      analysis:
        "卡住通常是因为：1）对下一步不够清晰；2）完美主义导致不敢开始；3）信息或资源不足。找出具体卡在哪里是关键。",
      suggestions: [
        "把卡住的具体点写下来，越具体越容易解决",
        "尝试「5分钟法则」：先强制做5分钟， momentum会带你继续",
        "换个环境或休息15分钟，有时大脑需要后台处理时间",
      ],
      quick_actions: [
        { label: "拆分步骤", action: "break_down" },
        { label: "延后处理", action: "postpone" },
        { label: "查看计划", action: "navigate", params: { to: "/plan" } },
      ],
      encouragement,
    },
    motivation: {
      empathy: "动力低谷是每个人都会经历的，不是你不够好，而是人的注意力曲线本就如此。",
      analysis:
        "动力不足往往源于：1）目标太远，缺乏即时反馈；2）重复性工作产生倦怠；3）看不到进展。需要重新连接「为什么做」。",
      suggestions: [
        "写下你开始这个计划的3个理由，贴在工作区",
        "设置一个极小的「微目标」（比如只做一个番茄钟），完成后给自己奖励",
        "回顾已完成的部分，用成就感对冲倦怠感",
      ],
      quick_actions: [
        { label: "简化目标", action: "simplify" },
        { label: "跳过此步", action: "skip" },
        { label: "查看成就", action: "navigate", params: { to: "/user/profile" } },
      ],
      encouragement,
    },
    time_conflict: {
      empathy: "时间不够用是现代人的共同焦虑，学会取舍本身就是一种智慧。",
      analysis:
        "时间冲突的本质是优先级不清晰。所有事情都想做=没有重点。需要用「重要紧急矩阵」重新梳理。",
      suggestions: [
        "列出今天的所有事项，按「重要紧急四象限」分类",
        "把不那么重要的事项勇敢延后或委托",
        "为每个任务设定明确的时间上限，防止无限膨胀",
      ],
      quick_actions: [
        { label: "调整日程", action: "navigate", params: { to: "/schedule" } },
        { label: "延后任务", action: "postpone" },
        { label: "跳过此步", action: "skip" },
      ],
      encouragement,
    },
    difficulty: {
      empathy: "觉得${taskName}太难？这说明你选对了挑战方向——太容易的事不会带来成长。",
      analysis:
        "感到困难通常有两种情况：1）任务确实超出了当前能力圈，需要分解或补充知识；2）心理上把困难放大了，实际没那么难。",
      suggestions: [
        "把任务拆成「最小可执行单元」，每次只做一步",
        "查找类似任务的成功案例，学习他人的方法",
        "允许自己先完成一个「60分版本」，再迭代优化",
      ],
      quick_actions: [
        { label: "拆分任务", action: "break_down" },
        { label: "简化目标", action: "simplify" },
        { label: "寻求帮助", action: "ask_help" },
      ],
      encouragement,
    },
    general: {
      empathy: context
        ? "感谢你分享这些，我愿意帮你一起想办法。"
        : "随时为你效劳！有什么我可以帮你的吗？",
      analysis:
        "通用问题需要更多信息才能给出精准建议。建议先明确：当前最困扰你的是什么？你希望达到什么结果？",
      suggestions: [
        "尝试用一句话描述你当前最大的困扰",
        "回顾本周的计划执行情况，找出最大的卡点",
        "如果没有任何限制，你希望事情变成什么样？",
      ],
      quick_actions: [
        { label: "查看计划", action: "navigate", params: { to: "/plan" } },
        { label: "查看日程", action: "navigate", params: { to: "/schedule" } },
        { label: "今日复盘", action: "navigate", params: { to: "/log" } },
      ],
      encouragement,
    },
  };

  return responses[type] || responses.general;
}

// ────────────────────────────────────────────
// 快捷操作执行器
// ────────────────────────────────────────────

/**
 * 获取快捷操作的友好描述
 */
export function getActionDescription(action: QuickAction["action"]): string {
  const descriptions: Record<string, string> = {
    postpone: "将任务延后到更合适的时间",
    break_down: "把大任务拆分成小步骤",
    ask_help: "寻求外部帮助或资源",
    skip: "跳过当前步骤，继续后续任务",
    simplify: "降低任务难度或简化目标",
    navigate: "跳转到相关页面",
  };
  return descriptions[action] || action;
}
