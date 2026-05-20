// src/services/generate-log.ts
// AI 日志生成服务 - 根据任务完成情况由 AI 自动生成每日总结

import type { Task, ScheduleItem, Plan } from "./api.types";
import { sendAIRequest, parseAIJSON, extractContentFromResponse, aiLogger, isAIAvailable } from "./ai-utils";

/** 日志条目数据模型 */
export interface LogEntry {
  id: number;
  user_id: number;
  date: string; // 日志日期 YYYY-MM-DD
  content: string; // AI 生成的日志内容
  tasks_done: number; // 已完成任务数
  tasks_total: number; // 总任务数
  schedules_done: number; // 已完成日程数
  schedules_total: number; // 总日程数
  created_at: string; // 创建时间戳
  
  // 新增字段
  mood?: 'happy' | 'calm' | 'anxious' | 'tired' | 'focused' | 'stressed'; // 当日情绪
  work_hours?: number; // 工作时长（小时）
  highlight?: string; // 当日亮点
  efficiency_periods?: string[]; // 高效时段
}

/** AI 日志响应格式 */
interface AILogResponse {
  summary: string;
  mood: 'happy' | 'calm' | 'anxious' | 'tired' | 'focused' | 'stressed';
  highlight: string;
  suggestions: string[];
}

/** AI 日志生成的扩展上下文（用于跨任务/跨计划综合分析） */
export interface GenerateLogContext {
  recentTasks?: Task[];
  recentPlans?: Plan[];
  /** 回看天数，默认 14，范围建议 3~30 */
  lookbackDays?: number;
}

/**
 * 计算工作时长（小时）
 */
function calculateWorkHours(tasks: Task[], schedules: ScheduleItem[]): number {
  let totalMinutes = 0;

  for (const task of tasks) {
    if (task.status === 'done' && task.start_time && task.end_time) {
      const [startHour, startMinute] = task.start_time.split(':').map(Number);
      const [endHour, endMinute] = task.end_time.split(':').map(Number);
      const duration = (endHour * 60 + endMinute) - (startHour * 60 + startMinute);
      totalMinutes += Math.max(0, duration);
    }
  }

  for (const schedule of schedules) {
    if (schedule.completed && schedule.start_time && schedule.end_time) {
      const [startHour, startMinute] = schedule.start_time.split(':').map(Number);
      const [endHour, endMinute] = schedule.end_time.split(':').map(Number);
      const duration = (endHour * 60 + endMinute) - (startHour * 60 + startMinute);
      totalMinutes += Math.max(0, duration);
    }
  }

  return Number((totalMinutes / 60).toFixed(1));
}

/**
 * 识别高效时段
 */
function identifyEfficiencyPeriods(tasks: Task[], schedules: ScheduleItem[]): string[] {
  const periodCounts = new Map<string, number>();

  for (const task of tasks) {
    if (task.status === 'done' && task.start_time) {
      const hour = parseInt(task.start_time.split(':')[0]);
      const period = getPeriod(hour);
      periodCounts.set(period, (periodCounts.get(period) || 0) + 1);
    }
  }

  for (const schedule of schedules) {
    if (schedule.completed && schedule.start_time) {
      const hour = parseInt(schedule.start_time.split(':')[0]);
      const period = getPeriod(hour);
      periodCounts.set(period, (periodCounts.get(period) || 0) + 1);
    }
  }

  const sortedPeriods = Array.from(periodCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([period]) => period);

  return sortedPeriods.length > 0 ? sortedPeriods : ['09:00-12:00', '14:00-17:00'];
}

function getPeriod(hour: number): string {
  if (hour >= 6 && hour < 9) return '06:00-09:00';
  if (hour >= 9 && hour < 12) return '09:00-12:00';
  if (hour >= 12 && hour < 14) return '12:00-14:00';
  if (hour >= 14 && hour < 17) return '14:00-17:00';
  if (hour >= 17 && hour < 20) return '17:00-20:00';
  if (hour >= 20 && hour < 23) return '20:00-23:00';
  return '23:00-06:00';
}

function shiftDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  date.setDate(date.getDate() + deltaDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isPlanActiveOnDate(plan: Plan, date: string): boolean {
  return plan.start_date <= date && plan.end_date >= date;
}

function isTaskInDateWindow(task: Task, startDate: string, endDate: string): boolean {
  return task.start_date <= endDate && task.end_date >= startDate;
}

function derivePlanProgressLabel(
  plan: Plan,
  completionRate: number,
  pendingCount: number,
  missedCount: number,
): string {
  if (plan.status === 'COMPLETED') return '计划已完成';
  if (plan.status === 'NOT_STARTED') return '尚未启动';

  if (missedCount > 0 && completionRate < 50) return '推进受阻';
  if (completionRate >= 80) return '推进良好';
  if (pendingCount >= missedCount) return '稳步推进';
  return '进度偏慢';
}

/**
 * 构建最近任务/计划综合上下文摘要（供 AI 进行跨任务分析）
 */
function buildRecentContextSummary(date: string, context?: GenerateLogContext): string {
  const tasks = context?.recentTasks ?? [];
  const plans = context?.recentPlans ?? [];

  if (tasks.length === 0 && plans.length === 0) {
    return '最近计划与任务上下文：暂无（仅基于当日数据分析）。';
  }

  const lookbackDaysRaw = context?.lookbackDays ?? 14;
  const lookbackDays = Math.min(30, Math.max(3, lookbackDaysRaw));
  const startDate = shiftDate(date, -(lookbackDays - 1));

  const windowTasks = tasks.filter((task) => isTaskInDateWindow(task, startDate, date));
  const doneTasks = windowTasks.filter((t) => t.status === 'done');
  const pendingTasks = windowTasks.filter((t) => t.status === 'pending');
  const missedTasks = windowTasks.filter((t) => t.status === 'missed');
  const overdueTasks = windowTasks.filter((t) => t.status !== 'done' && t.end_date < date);

  const doneExamples = doneTasks.slice(0, 5).map((t) => t.title);
  const overdueExamples = overdueTasks.slice(0, 5).map((t) => t.title);

  const activeFirstPlans = [...plans]
    .sort((a, b) => Number(isPlanActiveOnDate(b, date)) - Number(isPlanActiveOnDate(a, date)))
    .slice(0, 6);

  const planLines: string[] = [];
  for (const plan of activeFirstPlans) {
    const planTasks = windowTasks.filter((task) => task.plan_id === plan.id);
    const total = planTasks.length;
    const done = planTasks.filter((t) => t.status === 'done').length;
    const pending = planTasks.filter((t) => t.status === 'pending').length;
    const missed = planTasks.filter((t) => t.status === 'missed').length;
    const completionRate = total > 0 ? Math.round((done / total) * 100) : 0;
    const progress = derivePlanProgressLabel(plan, completionRate, pending, missed);
    const phase = isPlanActiveOnDate(plan, date) ? '进行中' : (plan.end_date < date ? '已截止' : '未开始');
    planLines.push(
      `- ${plan.title}（${phase}）：任务完成 ${done}/${total}（${completionRate}%），状态：${progress}`,
    );
  }

  const lines: string[] = [
    `最近${lookbackDays}天窗口：${startDate} ~ ${date}`,
    `任务统计：完成 ${doneTasks.length}/${windowTasks.length}，待办 ${pendingTasks.length}，失约 ${missedTasks.length}，逾期 ${overdueTasks.length}`,
    `近期完成样例：${doneExamples.length > 0 ? doneExamples.join('、') : '暂无'}`,
    `待关注未完成项：${overdueExamples.length > 0 ? overdueExamples.join('、') : '暂无'}`,
    '计划进展概览：',
    ...(planLines.length > 0 ? planLines : ['- 暂无可关联计划']),
  ];

  return lines.join('\n');
}

/**
 * 生成任务数据摘要（供 AI Prompt 使用）
 */
function buildTaskSummary(tasks: Task[], schedules: ScheduleItem[]): string {
  const tasksDone = tasks.filter(t => t.status === 'done');
  const tasksPending = tasks.filter(t => t.status === 'pending');
  const tasksMissed = tasks.filter(t => t.status === 'missed');
  const schedulesDone = schedules.filter(s => s.completed);
  
  const lines: string[] = [];
  
  // 任务统计
  lines.push(`总任务: ${tasks.length}, 完成: ${tasksDone.length}, 待办: ${tasksPending.length}, 未完成: ${tasksMissed.length}`);
  lines.push(`总日程: ${schedules.length}, 完成: ${schedulesDone.length}`);
  
  // 已完成任务列表
  if (tasksDone.length > 0) {
    lines.push('已完成任务:');
    for (const t of tasksDone) {
      const time = t.start_time && t.end_time ? ` (${t.start_time}-${t.end_time})` : '';
      lines.push(`  ✓ ${t.title}${time}`);
    }
  }
  
  // 已完成日程列表
  if (schedulesDone.length > 0) {
    lines.push('已完成日程:');
    for (const s of schedulesDone) {
      const time = s.start_time && s.end_time ? ` (${s.start_time}-${s.end_time})` : '';
      lines.push(`  ✓ ${s.title}${time}`);
    }
  }
  
  // 未完成任务
  if (tasksPending.length > 0 || tasksMissed.length > 0) {
    lines.push('未完成任务:');
    for (const t of [...tasksPending, ...tasksMissed]) {
      const status = t.status === 'missed' ? '✗' : '○';
      lines.push(`  ${status} ${t.title}`);
    }
  }
  
  // 辅助统计
  const workHours = calculateWorkHours(tasks, schedules);
  const efficiencyPeriods = identifyEfficiencyPeriods(tasks, schedules);
  
  if (workHours > 0) {
    lines.push(`工作时长: ${workHours}小时`);
  }
  if (efficiencyPeriods.length > 0) {
    lines.push(`高效时段: ${efficiencyPeriods.join(', ')}`);
  }
  
  return lines.join('\n');
}

/**
 * 生成降级日志内容（AI 不可用时的规则模板）
 */
function generateFallbackLog(
  tasks: Task[],
  schedules: ScheduleItem[],
  tasksDone: number,
  tasksTotal: number,
): string {
  const doneTasks = tasks.filter(t => t.status === 'done');
  const doneSchedules = schedules.filter(s => s.completed);
  const totalDone = tasksDone + schedules.filter(s => s.completed).length;

  if (totalDone === 0) {
    return '今日无完成任务。';
  }

  let content = '完成：\n';
  
  for (const t of doneTasks) {
    content += `- ${t.title}\n`;
  }
  for (const s of doneSchedules) {
    content += `- ${s.title}\n`;
  }

  const completionRate = tasksTotal > 0 ? Math.round((tasksDone / tasksTotal) * 100) : 0;
  if (completionRate >= 80) {
    content += `\n完成率 ${completionRate}%`;
  } else if (completionRate >= 50) {
    content += `\n完成率 ${completionRate}%，可优化任务分配`;
  } else {
    content += `\n完成率 ${completionRate}%，建议减少任务数量`;
  }

  return content;
}

function ensureCompletedItemsTraceability(
  content: string,
  tasks: Task[],
  schedules: ScheduleItem[],
): string {
  const doneItems = [
    ...tasks.filter((t) => t.status === 'done').map((t) => t.title),
    ...schedules.filter((s) => s.completed).map((s) => s.title),
  ];

  if (doneItems.length === 0) return content;

  const hasMissingDoneItem = doneItems.some((title) => !content.includes(title));
  if (!hasMissingDoneItem) return content;

  const doneList = doneItems.map((title) => `- ${title}`).join('\n');
  return `${content}\n\n已完成事项：\n${doneList}`;
}

/**
 * 根据 AI 分析结果判断情绪
 */
function inferMoodFromAI(
  aiResult: AILogResponse | null,
  tasksDone: number,
  tasksTotal: number,
): LogEntry['mood'] {
  if (aiResult?.mood) return aiResult.mood;
  
  const rate = tasksTotal > 0 ? tasksDone / tasksTotal : 0;
  if (rate >= 0.9) return 'happy';
  if (rate >= 0.7) return 'calm';
  if (rate >= 0.5) return 'focused';
  if (tasksTotal > 10) return 'anxious';
  if (tasksDone === 0) return 'tired';
  return 'stressed';
}

/**
 * 生成每日日志（AI 驱动）
 * @param userId 用户ID
 * @param tasks 当天的任务列表
 * @param schedules 当天的日程列表
 * @param targetDate 目标日期（默认今天）
 * @param focusTimeSeconds 当日番茄钟专注时间（秒），传入后优先于任务计划时长
 * @returns 生成的日志条目
 */
export async function generateDailyLog(
  userId: number,
  tasks: Task[],
  schedules: ScheduleItem[] = [],
  targetDate?: string,
  focusTimeSeconds?: number,
  context?: GenerateLogContext,
): Promise<LogEntry> {
  // 统计任务完成情况
  const tasksDone = tasks.filter(t => t.status === 'done').length;
  const tasksTotal = tasks.length;
  const schedulesDone = schedules.filter(s => s.completed).length;
  const schedulesTotal = schedules.length;

  const date = targetDate || new Date().toISOString().slice(0, 10);
  const taskWorkHours = calculateWorkHours(tasks, schedules);
  const workHours = focusTimeSeconds !== undefined
    ? Number((focusTimeSeconds / 3600).toFixed(1))
    : taskWorkHours;
  const efficiencyPeriods = identifyEfficiencyPeriods(tasks, schedules);

  console.log(`[日志生成] 开始 | 日期=${date} | 任务=${tasksDone}/${tasksTotal} | 日程=${schedulesDone}/${schedulesTotal}`);

  let content = '';
  let mood: LogEntry['mood'] = 'calm';
  let highlight: string | undefined;

  // 尝试 AI 生成
  if (!isAIAvailable()) {
    console.warn('[日志生成] AI 不可用（API Key 未配置或 AI_ENABLED=false），将使用规则模板');
  } else {
    console.log('[日志生成] 正在调用 DeepSeek API...');
    try {
      const taskSummary = buildTaskSummary(tasks, schedules);
      const recentContextSummary = buildRecentContextSummary(date, context);
      
      const systemPrompt = `你是「智远日程」的复盘助手。你要基于“当日执行结果 + 最近计划任务上下文”做综合分析。
必须遵循：
1) 输出严格 JSON，不要 Markdown，不要额外解释文字。
2) summary 使用 2-4 句话，至少 1 句体现跨任务/跨计划趋势判断（例如：某个任务完成，但相关计划整体推进偏慢）。
3) highlight 聚焦最值得记录的一件事，优先写具体任务或计划节点。
4) suggestions 给出 2-3 条可执行建议，尽量点名相关计划或任务，并包含下一步动作。
5) 不编造未提供的数据。
返回JSON：{"summary":"...","mood":"happy|calm|anxious|tired|focused|stressed","highlight":"...","suggestions":["..."]}`;

      const userPrompt = `日期：${date}
【当日执行数据】
${taskSummary}

【最近计划与任务上下文】
${recentContextSummary}

请据此生成日志总结。`;

      const result = await sendAIRequest(
        {
          model: 'deepseek-chat',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.7,
        },
        { label: '日志生成' },
      );
      
      if (!result.ok) {
        console.error(`[日志生成] AI 接口返回失败 | status=${result.status} | ${result.statusText || ''}`);
      } else if (!result.text) {
        console.warn('[日志生成] AI 返回内容为空');
      } else {
        const aiContent = extractContentFromResponse(result.text);
        if (!aiContent) {
          console.warn('[日志生成] 无法从响应中提取有效内容');
        } else {
          const aiResult = parseAIJSON<AILogResponse>(aiContent);
          if (!aiResult) {
            console.warn('[日志生成] AI 返回的 JSON 无法解析，原始内容:', aiContent.substring(0, 200));
          } else {
            const parts: string[] = [];
            if (aiResult.summary) parts.push(aiResult.summary);
            if (aiResult.highlight) {
              parts.push(`\n亮点：${aiResult.highlight}`);
              highlight = aiResult.highlight;
            }
            if (aiResult.suggestions?.length > 0) {
              parts.push(`\n建议：${aiResult.suggestions.join('；')}`);
            }
            content = parts.join('\n');
            content = ensureCompletedItemsTraceability(content, tasks, schedules);
            mood = aiResult.mood || 'calm';
            console.log(`[日志生成] AI 生成成功 | 内容长度=${content.length} | mood=${mood} | 亮点="${highlight?.substring(0, 30) || '无'}"`);
          }
        }
      }
    } catch (error) {
      aiLogger.warn('AI 日志生成失败，使用降级模板', error);
    }
  }

  // 降级到规则生成
  if (!content) {
    console.warn('[日志生成] 降级到规则模板生成');
    content = generateFallbackLog(tasks, schedules, tasksDone, tasksTotal);
    mood = inferMoodFromAI(null, tasksDone, tasksTotal);
  }

  return {
    id: Date.now(),
    user_id: userId,
    date,
    content,
    tasks_done: tasksDone,
    tasks_total: tasksTotal,
    schedules_done: schedulesDone,
    schedules_total: schedulesTotal,
    created_at: new Date().toISOString(),
    mood,
    work_hours: workHours > 0 ? workHours : undefined,
    highlight,
    efficiency_periods: efficiencyPeriods,
  };
}
