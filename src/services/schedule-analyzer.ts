// src/services/schedule-analyzer.ts
// 日程整体质量分析器 - 从整体安排角度识别问题并给出具体可操作建议
//
// 核心分析维度：
// 1. 时段任务堆积 - 同一短时段内任务过多
// 2. 连续高强度安排 - 任务紧密衔接无缓冲
// 3. 截止时间集中 - 大量任务共享同一 deadline
// 4. 低优先级占用关键时段 - 非重要任务安排在高效时段
// 5. 任务密度不均 - 某些日期任务过多/过少

import type { Task } from "./api.types";

/** 日程问题类型 */
export type ScheduleProblemType =
  | "time_pileup"      // 时段堆积
  | "high_intensity"   // 连续高强度
  | "deadline_cluster" // 截止集中
  | "low_priority_key_slot" // 低优先级占关键时段
  | "density_uneven"; // 密度不均

/** 具体调整项 */
export interface ScheduleChange {
  taskId: number;
  taskName: string;
  changeType: "move" | "split" | "postpone" | "remove" | "add_buffer";
  from: string; // 描述调整前状态
  to: string;   // 描述调整后状态
  reason: string; // 为什么这样调整
}

/** 日程问题 */
export interface ScheduleProblem {
  type: ScheduleProblemType;
  severity: "low" | "medium" | "high";
  title: string;
  description: string;
  affectedTasks: Array<{ id: number; title: string }>;
  suggestedChanges: ScheduleChange[];
}

/** 日程质量报告 */
export interface ScheduleQualityReport {
  score: number; // 0-100
  problems: ScheduleProblem[];
  summary: string;
}

/** 关键时段定义（可按用户习惯扩展） */
const KEY_SLOTS = [
  { name: "上午高效", start: "09:00", end: "11:00" },
  { name: "下午高效", start: "14:00", end: "16:00" },
];

/** 解析时间字符串为分钟数 */
function parseTimeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/** 格式化分钟为时间字符串 */
function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** 计算两个时间的间隔（分钟） */
function timeGapMinutes(endTime: string, startTime: string): number {
  return parseTimeToMinutes(startTime) - parseTimeToMinutes(endTime);
}

/** 判断时间是否在关键时段内 */
function isInKeySlot(startTime: string, endTime: string): boolean {
  const s = parseTimeToMinutes(startTime);
  const e = parseTimeToMinutes(endTime);
  return KEY_SLOTS.some((slot) => {
    const ks = parseTimeToMinutes(slot.start);
    const ke = parseTimeToMinutes(slot.end);
    return s >= ks && e <= ke;
  });
}

/** 判断任务是否为低优先级（通过标题关键词） */
function isLowPriority(task: Task): boolean {
  const lowKeywords = [
    "阅读",
    "浏览",
    "整理",
    "备份",
    "清理",
    "归档",
    "更新资料",
    "查收",
    "闲逛",
    "optional",
  ];
  const title = task.title.toLowerCase();
  return lowKeywords.some((kw) => title.includes(kw.toLowerCase()));
}

/** 判断任务是否高优先级 */
function isHighPriority(task: Task): boolean {
  const highKeywords = [
    "重要",
    "紧急",
    "核心",
    "关键",
    "优先",
    "deadline",
    "提交",
    "汇报",
    "考试",
    "论文",
    "答辩",
    "面试",
    "交付",
  ];
  const title = task.title.toLowerCase();
  return highKeywords.some((kw) => title.includes(kw.toLowerCase()));
}

/**
 * 分析指定日期的日程质量
 * @param tasks 任务列表
 * @param targetDate 目标日期（默认今天）
 */
export function analyzeScheduleQuality(
  tasks: Task[],
  targetDate?: string
): ScheduleQualityReport {
  const date = targetDate || new Date().toISOString().slice(0, 10);

  // 筛选目标日期的未完成任务
  const dayTasks = tasks.filter(
    (t) =>
      t.start_date <= date &&
      t.end_date >= date &&
      t.status !== "done" &&
      t.start_time &&
      t.end_time
  );

  const problems: ScheduleProblem[] = [];

  if (dayTasks.length === 0) {
    return {
      score: 100,
      problems: [],
      summary: "今日暂无任务安排",
    };
  }

  // 按开始时间排序
  const sorted = [...dayTasks].sort((a, b) =>
    a.start_time!.localeCompare(b.start_time!)
  );

  // 1. 时段堆积检测
  const pileup = detectTimePileup(sorted, date);
  if (pileup) problems.push(pileup);

  // 2. 连续高强度检测
  const intensity = detectHighIntensity(sorted, date);
  if (intensity) problems.push(intensity);

  // 3. 截止集中检测（看未来3天）
  const deadline = detectDeadlineCluster(tasks, date);
  if (deadline) problems.push(deadline);

  // 4. 低优先级占关键时段检测
  const lowPriority = detectLowPriorityInKeySlot(sorted, date);
  if (lowPriority) problems.push(lowPriority);

  // 5. 密度不均检测（未来7天）
  const density = detectDensityUneven(tasks, date);
  if (density) problems.push(density);

  // 计算质量分数
  const score = Math.max(0, 100 - problems.reduce((sum, p) => {
    const weight = p.severity === "high" ? 25 : p.severity === "medium" ? 15 : 8;
    return sum + weight;
  }, 0));

  // 生成总结
  let summary: string;
  if (score >= 80) {
    summary = `日程安排良好（${score}分），今日 ${dayTasks.length} 项任务分布合理`;
  } else if (score >= 60) {
    summary = `日程有优化空间（${score}分），发现 ${problems.length} 处问题，建议查看具体调整方案`;
  } else {
    summary = `日程压力较大（${score}分），建议优先处理高优先级任务并适当分散安排`;
  }

  return { score, problems, summary };
}

/** 检测时段堆积：1小时内超过2个任务 */
function detectTimePileup(tasks: Task[], date: string): ScheduleProblem | null {
  const windows: { start: number; tasks: Task[] }[] = [];

  for (const task of tasks) {
    const startMins = parseTimeToMinutes(task.start_time!);
    // 找是否有60分钟内的窗口
    const window = windows.find((w) => startMins - w.start <= 60);
    if (window) {
      window.tasks.push(task);
    } else {
      windows.push({ start: startMins, tasks: [task] });
    }
  }

  const pileups = windows.filter((w) => w.tasks.length >= 3);
  if (pileups.length === 0) return null;

  const worst = pileups.reduce((a, b) =>
    a.tasks.length > b.tasks.length ? a : b
  );
  const startTime = formatMinutes(worst.start);
  const endTime = formatMinutes(worst.start + 60);

  const changes: ScheduleChange[] = [];
  // 建议将最后1-2个任务移到该时段之后
  const toMove = worst.tasks.slice(2);
  for (let i = 0; i < toMove.length; i++) {
    const task = toMove[i];
    const originalEnd = parseTimeToMinutes(task.end_time!);
    const newStart = originalEnd + 30 + i * 30; // 往后错开
    const duration = originalEnd - parseTimeToMinutes(task.start_time!);
    const newEnd = newStart + duration;

    changes.push({
      taskId: task.id,
      taskName: task.title,
      changeType: "move",
      from: `${task.start_time}-${task.end_time}`,
      to: `${formatMinutes(newStart)}-${formatMinutes(newEnd)}`,
      reason: `${startTime}-${endTime} 时段已有 ${worst.tasks.length} 项任务，建议错开安排`,
    });
  }

  return {
    type: "time_pileup",
    severity: worst.tasks.length >= 4 ? "high" : "medium",
    title: `${startTime}-${endTime} 时段任务堆积`,
    description: `该时段内安排了 ${worst.tasks.length} 项任务，超出合理承载量，建议将部分任务后移`,
    affectedTasks: worst.tasks.map((t) => ({ id: t.id, title: t.title })),
    suggestedChanges: changes,
  };
}

/** 检测连续高强度：连续任务无缓冲超过3小时 */
function detectHighIntensity(tasks: Task[], date: string): ScheduleProblem | null {
  if (tasks.length < 2) return null;

  const changes: ScheduleChange[] = [];
  let totalContinuousMinutes = 0;
  let continuousStart = "";
  let continuousTasks: Task[] = [];

  for (let i = 0; i < tasks.length - 1; i++) {
    const current = tasks[i];
    const next = tasks[i + 1];
    const gap = timeGapMinutes(current.end_time!, next.start_time!);

    if (gap <= 15) {
      // 无缓冲或缓冲很短
      if (continuousTasks.length === 0) {
        continuousTasks = [current];
        continuousStart = current.start_time!;
      }
      continuousTasks.push(next);
    } else {
      // 有缓冲，检查之前是否有连续高强度
      if (continuousTasks.length >= 3) {
        const last = continuousTasks[continuousTasks.length - 1];
        const totalMins =
          parseTimeToMinutes(last.end_time!) -
          parseTimeToMinutes(continuousStart);
        if (totalMins >= 180) {
          totalContinuousMinutes += totalMins;

          // 在连续段中间插入15分钟缓冲
          const insertIndex = Math.floor(continuousTasks.length / 2);
          const beforeTask = continuousTasks[insertIndex];
          const bufferStart = parseTimeToMinutes(beforeTask.end_time!);
          const bufferEnd = bufferStart + 15;

          changes.push({
            taskId: beforeTask.id,
            taskName: beforeTask.title,
            changeType: "add_buffer",
            from: `结束于 ${beforeTask.end_time}，下项 ${continuousTasks[insertIndex + 1]?.start_time || "无"}`,
            to: `结束于 ${formatMinutes(bufferEnd)}，新增15分钟缓冲`,
            reason: `从 ${continuousStart} 开始已连续工作 ${Math.round(totalMins / 60 * 10) / 10} 小时，建议插入休息缓冲`,
          });
        }
      }
      continuousTasks = [];
    }
  }

  // 检查末尾
  if (continuousTasks.length >= 3) {
    const last = continuousTasks[continuousTasks.length - 1];
    const totalMins =
      parseTimeToMinutes(last.end_time!) -
      parseTimeToMinutes(continuousStart);
    if (totalMins >= 180) {
      const insertIndex = Math.floor(continuousTasks.length / 2);
      const beforeTask = continuousTasks[insertIndex];
      changes.push({
        taskId: beforeTask.id,
        taskName: beforeTask.title,
        changeType: "add_buffer",
        from: `结束于 ${beforeTask.end_time}`,
        to: `延后15分钟结束，插入缓冲`,
        reason: `从 ${continuousStart} 开始已连续工作 ${Math.round(totalMins / 60 * 10) / 10} 小时，建议插入休息缓冲`,
      });
    }
  }

  if (changes.length === 0) return null;

  return {
    type: "high_intensity",
    severity: totalContinuousMinutes >= 300 ? "high" : "medium",
    title: "连续高强度工作",
    description: `检测到连续工作超过 ${Math.round(totalContinuousMinutes / 60)} 小时无明显休息，长期如此容易疲劳，建议在中间插入缓冲`,
    affectedTasks: changes.map((c) => ({ id: c.taskId, title: c.taskName })),
    suggestedChanges: changes,
  };
}

/** 检测截止集中：未来3天内超过5个任务共享同一 end_date */
function detectDeadlineCluster(tasks: Task[], date: string): ScheduleProblem | null {
  const deadlineMap = new Map<string, Task[]>();
  const today = new Date(date);

  for (const task of tasks) {
    const end = new Date(task.end_date);
    const diffDays =
      (end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24);
    if (diffDays >= 0 && diffDays <= 3 && task.status !== "done") {
      const list = deadlineMap.get(task.end_date) || [];
      list.push(task);
      deadlineMap.set(task.end_date, list);
    }
  }

  const clusters = Array.from(deadlineMap.entries()).filter(
    ([, list]) => list.length >= 4
  );
  if (clusters.length === 0) return null;

  // 找最严重的
  const worst = clusters.reduce((a, b) => (a[1].length > b[1].length ? a : b));
  const [deadlineDate, list] = worst;

  const changes: ScheduleChange[] = [];
  // 建议将非紧急任务的截止日期分散开
  const nonUrgent = list.filter((t) => !isHighPriority(t)).slice(0, 2);
  for (const task of nonUrgent) {
    const newDate = new Date(deadlineDate);
    newDate.setDate(newDate.getDate() + 1);
    changes.push({
      taskId: task.id,
      taskName: task.title,
      changeType: "postpone",
      from: deadlineDate,
      to: newDate.toISOString().slice(0, 10),
      reason: `${deadlineDate} 有 ${list.length} 项任务截止，建议将非紧急项延后一天分散压力`,
    });
  }

  return {
    type: "deadline_cluster",
    severity: list.length >= 6 ? "high" : "medium",
    title: `${deadlineDate} 截止任务集中`,
    description: `该日期有 ${list.length} 项任务截止，时间压力较大，建议将部分非紧急任务适当延后`,
    affectedTasks: list.map((t) => ({ id: t.id, title: t.title })),
    suggestedChanges: changes,
  };
}

/** 检测低优先级占用关键时段 */
function detectLowPriorityInKeySlot(tasks: Task[], date: string): ScheduleProblem | null {
  const lowInKey = tasks.filter(
    (t) => isLowPriority(t) && isInKeySlot(t.start_time!, t.end_time!)
  );

  if (lowInKey.length === 0) return null;

  const changes: ScheduleChange[] = [];
  for (const task of lowInKey) {
    // 建议移到下午低效时段（16:30-17:30）或午休后
    const duration =
      parseTimeToMinutes(task.end_time!) -
      parseTimeToMinutes(task.start_time!);
    const newStart = 16 * 60 + 30;
    const newEnd = newStart + duration;

    changes.push({
      taskId: task.id,
      taskName: task.title,
      changeType: "move",
      from: `${task.start_time}-${task.end_time}`,
      to: `${formatMinutes(newStart)}-${formatMinutes(newEnd)}`,
      reason: "该任务重要性较低，建议将其移出上午/下午高效时段，把黄金时间留给核心任务",
    });
  }

  return {
    type: "low_priority_key_slot",
    severity: "medium",
    title: "低优先级任务占用高效时段",
    description: `有 ${lowInKey.length} 项非核心任务安排在上午/下午高效时段，建议调整至低效时段，让关键任务获得最佳精力支持`,
    affectedTasks: lowInKey.map((t) => ({ id: t.id, title: t.title })),
    suggestedChanges: changes,
  };
}

/** 检测密度不均：未来7天某些日期任务过多/过少 */
function detectDensityUneven(tasks: Task[], date: string): ScheduleProblem | null {
  const dateMap = new Map<string, number>();
  const today = new Date(date);

  for (let i = 0; i < 7; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    const ds = d.toISOString().slice(0, 10);
    const count = tasks.filter(
      (t) => t.start_date <= ds && t.end_date >= ds && t.status !== "done"
    ).length;
    dateMap.set(ds, count);
  }

  const entries = Array.from(dateMap.entries());
  const counts = entries.map(([, c]) => c);
  const maxCount = Math.max(...counts);
  const minCount = Math.min(...counts);

  if (maxCount - minCount <= 3) return null;

  const heavyDays = entries.filter(([, c]) => c >= maxCount - 1);
  const lightDays = entries.filter(([, c]) => c <= minCount + 1);

  if (heavyDays.length === 0 || lightDays.length === 0) return null;

  const changes: ScheduleChange[] = [];
  // 从任务最多的日期移1-2项到任务最少的日期
  const fromDate = heavyDays[0][0];
  const toDate = lightDays[0][0];
  const fromTasks = tasks.filter(
    (t) =>
      t.start_date <= fromDate &&
      t.end_date >= fromDate &&
      t.status !== "done" &&
      !isHighPriority(t)
  );

  for (let i = 0; i < Math.min(2, fromTasks.length); i++) {
    const task = fromTasks[i];
    changes.push({
      taskId: task.id,
      taskName: task.title,
      changeType: "move",
      from: fromDate,
      to: toDate,
      reason: `${fromDate} 有 ${heavyDays[0][1]} 项任务，${toDate} 仅 ${lightDays[0][1]} 项，建议将非紧急任务分散过去平衡负荷`,
    });
  }

  return {
    type: "density_uneven",
    severity: maxCount >= 10 ? "high" : "medium",
    title: "任务密度不均",
    description: `${fromDate} 安排 ${heavyDays[0][1]} 项任务，而 ${toDate} 仅 ${lightDays[0][1]} 项，建议将部分非紧急任务分散到空闲日期`,
    affectedTasks: changes.map((c) => ({ id: c.taskId, title: c.taskName })),
    suggestedChanges: changes,
  };
}

/**
 * 批量应用选中的调整项
 * @param changes 用户选中的调整项
 * @param updateTask 任务更新方法
 */
export async function applyScheduleChanges(
  changes: ScheduleChange[],
  updateTask: (id: number, data: Record<string, any>) => Promise<void>
): Promise<{ applied: number; failed: number }> {
  let applied = 0;
  let failed = 0;

  for (const change of changes) {
    try {
      const updates: Partial<Task> = {};

      switch (change.changeType) {
        case "move":
        case "add_buffer": {
          const [newStart, newEnd] = change.to.split("-");
          if (newStart && newEnd && newStart.includes(":")) {
            updates.start_time = newStart;
            updates.end_time = newEnd;
          } else if (!newStart.includes(":")) {
            // 日期调整
            updates.start_date = newStart;
            updates.end_date = newEnd || newStart;
          }
          break;
        }
        case "postpone": {
          updates.start_date = change.to;
          updates.end_date = change.to;
          break;
        }
        case "split":
        case "remove":
          // 暂不支持
          break;
      }

      if (Object.keys(updates).length > 0) {
        await updateTask(change.taskId, updates);
        applied++;
      }
    } catch {
      failed++;
    }
  }

  return { applied, failed };
}
