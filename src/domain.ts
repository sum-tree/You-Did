import { archivedIds, focusFirst, validLines, type Lines } from "./mainlines.ts";
import type { Plan } from "./achievementNames.ts";
type Schedule = Mainline | Pick<Plan, "focus" | "items" | "stages"> | null;
export type Category = "job" | "speech" | "course";
export type Contribution =
  | "resume"
  | "interview"
  | "test"
  | "cantonese"
  | "english"
  | "listening"
  | "course"
  | "none";
export interface InterviewStep {
  id: string;
  title: string;
  done: boolean;
}
export type Rating = { importance: number; motivation: number };
export function validRating(rating?: Rating) {
  return rating === undefined || (!!rating && [-1,0,1].includes(rating.importance) && [0,1,2].includes(rating.motivation));
}
export interface Task {
  rating?: Rating;
  offered?: string[];
  id: string;
  title: string;
  category: Category;
  priority: 0 | 1 | 2;
  dueDate: string;
  plannedWeek: string;
  kind: Contribution;
  amount: number;
  status: "open" | "done" | "archived";
  createdAt: string;
  steps?: InterviewStep[];
  duration?: number;
  coins?: number;
  target?: number;
  progress?: number;
}
export interface Completion {
  taskId: string;
  title: string;
  category: Category;
  kind: Contribution;
  amount: number;
  date: string;
  week: string;
}
export interface Reward {
  retained?: true;
  legacyV1?: true;
  id: string;
  amount: number;
  label: string;
  date: string;
  week: string;
}
export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  kind: "interview" | "deadline" | "reminder";
  note: string;
}
// Weekly focus chosen on the achievement page. "speech" behaves like "job" for now.
export type Mainline = "job" | "course" | "speech";
export const MAINLINE_NAME: Record<Mainline, string> = {
  job: "香港揾工",
  course: "课程作业",
  speech: "大胆说口语",
};
export interface AppData {
  lines?: Lines;
  planSchedule?: boolean;
  // 2: reward rules of PRD v0.6. Version 1 records are recomputed on load.
  version: 2;
  tasks: Task[];
  completions: Completion[];
  rewards: Reward[];
  daily: Record<string, string[]>;
  events: CalendarEvent[];
  courseWeek: number;
  // Week whose generated tasks were created and whose predecessors were cleared.
  autoWeek?: string;
  // Mainline per week start; a week without an entry inherits the latest earlier one.
  mainline?: Record<string, Mainline>;
}
export const CATEGORY: Record<Category, { name: string; short: string }> = {
  job: { name: "香港揾工", short: "揾工" },
  speech: { name: "大胆说口语", short: "口语" },
  course: { name: "课程作业", short: "课程" },
};
export const KIND: Record<
  Contribution,
  { label: string; unit: string; category: Category | null }
> = {
  resume: { label: "简历投递", unit: "份", category: "job" },
  interview: { label: "面试", unit: "项", category: "job" },
  test: { label: "测试 / 笔试", unit: "项", category: "job" },
  cantonese: {
    label: "粤语练习（每次30分钟）",
    unit: "次",
    category: "speech",
  },
  english: { label: "英语面试题", unit: "题", category: "speech" },
  listening: { label: "粤语 / 英语听力", unit: "分钟", category: "speech" },
  course: { label: "课程 / 作业任务", unit: "项", category: "course" },
  none: { label: "普通任务（不计目标量）", unit: "项", category: null },
};
// The form has no contribution picker: keywords in the title choose the goal,
// and a number next to that goal's unit sets the quantity (default 1).
export function inferContribution(
  title: string,
  category: Category,
): { kind: Contribution; amount: number } {
  const count = (unit: RegExp) => {
    const match = new RegExp(`(\\d+)\\s*(?:${unit.source})`, "i").exec(title);
    return match ? Math.min(10000, Math.max(1, Number(match[1]))) : 0;
  };
  const times = () => {
    const match = /[x×*]\s*(\d+)/i.exec(title);
    return match ? Math.min(10000, Math.max(1, Number(match[1]))) : 0;
  };
  const one = (kind: Contribution) => ({ kind, amount: 1 });
  if (category === "course") return one("course");
  if (category === "job") {
    if (/面试|interview|录视频/i.test(title)) return one("interview");
    if (/测试|笔试|test/i.test(title)) return one("test");
    if (/简历|投递|cv|resume/i.test(title))
      return {
        kind: "resume",
        amount: count(/份|封|个|家/) || times() || 1,
      };
    return one("none");
  }
  if (/听力|listening/i.test(title))
    return {
      kind: "listening",
      amount: count(/分钟|min/) || count(/小时|h/) * 60 || 1,
    };
  if (/粤语|cantonese/i.test(title))
    return {
      kind: "cantonese",
      amount: count(/次/) || Math.max(1, Math.floor(count(/分钟|min/) / 30)),
    };
  if (/英语|面试题|english/i.test(title))
    return { kind: "english", amount: count(/题|道/) || 1 };
  return one("none");
}
export function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function dateObject(date: string): Date {
  return new Date(`${date}T12:00:00`);
}
export function addDays(date: string, amount: number): string {
  const value = dateObject(date);
  value.setDate(value.getDate() + amount);
  return localDate(value);
}
export function weekStart(date: string): string {
  const day = dateObject(date).getDay();
  return addDays(date, -(day === 0 ? 6 : day - 1));
}
export function validDate(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(dateObject(value).getTime()) &&
    localDate(dateObject(value)) === value
  );
}
export function stageWeeks(start: string, end: string, today: string) {
  // Local Mondays can be an hour apart from a whole number of weeks across DST.
  const first = dateObject(weekStart(start)).getTime();
  const index = (date: string) => 1 + Math.round((dateObject(weekStart(date)).getTime() - first) / 604800000);
  const total = index(end);
  const current = today < start ? 0 : today > end ? total : index(today);
  return { total, current };
}
// Tests and interviews both must be finished for the weekly job goal.
const gatesJob = (kind: Contribution) => kind === "interview" || kind === "test";
const TASK_REWARD: Record<Exclude<Contribution, "interview">, number> = {
  none: 2,
  resume: 4,
  test: 8,
  cantonese: 2,
  english: 4,
  listening: 2,
  course: 1,
};
export const GOAL_REWARD = { job: 10, speech: 7 } as const;
export const TIER_REWARD = { job: 4, speech: 2 } as const;
// Interview reward decays with days since the task was added (local dates),
// independent of its DDL, so moving the DDL never resets the clock.
function addedDate(task: Task): string {
  const created = new Date(task.createdAt);
  return Number.isNaN(created.getTime()) ? task.plannedWeek : localDate(created);
}
const INTERVIEW_TIERS = [
  { lastDay: 3, reward: 12 },
  { lastDay: 6, reward: 4 },
  { lastDay: 10, reward: 2 },
  { lastDay: Infinity, reward: 1 },
];
function daysSinceAdded(task: Task, date: string): number {
  return Math.max(
    0,
    Math.round(
      (dateObject(date).getTime() - dateObject(addedDate(task)).getTime()) /
        86400000,
    ),
  );
}
export function interviewReward(task: Task, date: string): number {
  const days = daysSinceAdded(task, date);
  return INTERVIEW_TIERS.find((tier) => days <= tier.lastDay)!.reward;
}
// For the card hint: today's reward and, if it will drop, the next value and
// how many days until then (a calm day count, not a countdown).
export function interviewRewardInfo(
  task: Task,
  date: string,
): { now: number; next?: number; inDays?: number } {
  const days = daysSinceAdded(task, date);
  const index = INTERVIEW_TIERS.findIndex((tier) => days <= tier.lastDay);
  const tier = INTERVIEW_TIERS[index];
  const next = INTERVIEW_TIERS[index + 1];
  return next
    ? { now: tier.reward, next: next.reward, inDays: tier.lastDay - days + 1 }
    : { now: tier.reward };
}
export function cantoneseReward(task: Task): number {
  if (task.duration === undefined) return TASK_REWARD.cantonese;
  const mins = Math.min(30, Math.floor(task.duration / 60));
  return mins >= 30 ? 2 : mins >= 15 ? 1 : 0;
}
// Job applications earn 1 kalami per application (capped by the ledger's 20 limit);
// the course-week "search" step earns 1.
export function taskReward(task: Task, date: string): number {
  if (task.coins !== undefined) return task.coins;
  if (task.kind === "interview") return interviewReward(task, date);
  if (task.kind === "cantonese") return cantoneseReward(task);
  if (task.kind === "resume") return Math.min(20, Math.max(1, task.amount));
  if (seriesOf(task.id) === "search") return SEARCH_REWARD;
  return TASK_REWARD[task.kind];
}
const SEARCH_REWARD = 1;
// Before per-application rewards, every job application task earned 4.
const LEGACY_RESUME_REWARD = 4;
export function emptyData(): AppData {
  return {
    version: 2,
    tasks: [],
    completions: [],
    rewards: [],
    daily: {},
    events: [],
    courseWeek: 6,
  };
}
export function balance(data: AppData): number {
  return data.rewards.reduce((total, reward) => total + reward.amount, 0);
}
export function monthBalance(data: AppData, month: string): number {
  return data.rewards
    .filter((reward) => reward.date.slice(0, 7) === month)
    .reduce((total, reward) => total + reward.amount, 0);
}
export interface MonthStat {
  month: string;
  monthNumber: number;
  total: number;
  fullJars: number;
  remCoins: number;
}
export function yearlyMonthsStats(data: AppData, year: number): MonthStat[] {
  const yearPrefix = `${year}-`;
  const monthlyTotals = new Map<string, number>();
  for (const reward of data.rewards) {
    if (reward.date.startsWith(yearPrefix)) {
      const month = reward.date.slice(0, 7);
      monthlyTotals.set(month, (monthlyTotals.get(month) ?? 0) + reward.amount);
    }
  }
  return Array.from({ length: 12 }, (_, i) => {
    const monthNumber = i + 1;
    const month = `${year}-${String(monthNumber).padStart(2, "0")}`;
    const total = monthlyTotals.get(month) ?? 0;
    return {
      month,
      monthNumber,
      total,
      fullJars: Math.floor(total / 100),
      remCoins: total % 100,
    };
  });
}

export function getStartMonth(data: AppData, today = localDate()): string {
  let earliest: string | null = null;
  const consider = (dateStr?: string) => {
    if (!dateStr) return;
    const ym = dateStr.slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(ym)) {
      if (!earliest || ym < earliest) {
        earliest = ym;
      }
    }
  };
  for (const r of data.rewards) consider(r.date);
  for (const c of data.completions) consider(c.date);
  for (const t of data.tasks) consider(t.createdAt);
  return earliest ?? today.slice(0, 7);
}

export function visibleYearlyMonthsStats(
  data: AppData,
  year: number,
  today = localDate(),
): MonthStat[] {
  const startMonth = getStartMonth(data, today);
  const startYear = Number(startMonth.slice(0, 4));
  const startMonthNum = Number(startMonth.slice(5, 7));
  const allMonths = yearlyMonthsStats(data, year);

  if (year < startYear) {
    return [];
  }
  if (year === startYear) {
    return allMonths.filter((stat) => stat.monthNumber >= startMonthNum);
  }
  return allMonths;
}

// Speaking progress: 4 Cantonese units + 2 English units = 100%. Each unit is
// worth the same; a Cantonese session settled at 15-29 minutes is half a unit.
// Units beyond each cap are not counted for now.
export const SPEECH_TARGET = { cantonese: 4, english: 2 } as const;
export function speechUnits(
  completions: Completion[],
  tasks: Task[],
): { cantonese: number; english: number } {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  let cantonese = 0;
  let english = 0;
  for (const item of completions) {
    if (item.kind === "english") english += 1;
    if (item.kind !== "cantonese") continue;
    if (item.amount > 0) cantonese += item.amount;
    else if ((byId.get(item.taskId)?.duration ?? 0) >= 900) cantonese += 0.5;
  }
  return { cantonese, english };
}
export function speechGoalMet(units: { cantonese: number; english: number }) {
  return (
    units.cantonese >= SPEECH_TARGET.cantonese &&
    units.english >= SPEECH_TARGET.english
  );
}
function ratio(value: number, target: number): number {
  return target === 0 ? 1 : Math.min(1, value / target);
}
// Cantonese streak (PRD-New 2.x): one session a day. A missed day becomes a debt
// that extra sessions can repay within 3 days (by the end of missed day + 3);
// an unpaid debt past that breaks the streak. Extra sessions never bank ahead.
export const STREAK_GRACE_DAYS = 3;
export function cantoneseStreak(
  data: AppData,
  today: string,
): {
  streak: number;
  checkedInToday: boolean;
  owed: number;
  repayBy?: string;
} {
  const perDay = new Map<string, number>();
  for (const item of data.completions)
    if (item.kind === "cantonese" && validDate(item.date) && item.date <= today)
      perDay.set(item.date, (perDay.get(item.date) ?? 0) + 1);
  const checkedInToday = perDay.has(today);
  const first = [...perDay.keys()].sort()[0];
  let start: string | null = null;
  let debts: string[] = [];
  for (let day = first; day && day <= today; day = addDays(day, 1)) {
    if (start && debts.some((missed) => addDays(missed, STREAK_GRACE_DAYS) < day)) {
      start = null;
      debts = [];
    }
    let sessions = perDay.get(day) ?? 0;
    if (!start) {
      if (sessions === 0) continue;
      start = day;
    }
    if (sessions > 0) sessions -= 1;
    else if (day !== today) debts.push(day); // today is still in progress
    while (sessions > 0 && debts.length > 0) {
      debts.shift();
      sessions -= 1;
    }
  }
  if (!start) return { streak: 0, checkedInToday, owed: 0 };
  const end = checkedInToday ? today : addDays(today, -1);
  const streak =
    end < start
      ? 0
      : Math.round(
          (dateObject(end).getTime() - dateObject(start).getTime()) / 86400000,
        ) + 1;
  return debts.length
    ? {
        streak,
        checkedInToday,
        owed: debts.length,
        repayBy: addDays(debts[0], STREAK_GRACE_DAYS),
      }
    : { streak, checkedInToday, owed: 0 };
}
export function weekStats(data: AppData, week: string) {
  const records = data.completions.filter((item) => item.week === week);
  const sum = (kind: Contribution) =>
    records
      .filter((item) => item.kind === kind)
      .reduce((total, item) => total + item.amount, 0);
  const completedIds = new Set(
    records.filter((item) => gatesJob(item.kind)).map((item) => item.taskId),
  );
  // Cross-week work belongs to the completion week; archived interviews are not completions.
  const planned = data.tasks
    .filter((task) => gatesJob(task.kind) && task.plannedWeek === week)
    .map((task) => task.id);
  const interviewIds = new Set([...planned, ...completedIds]);
  // Finishing a planned interview early also satisfies its planned week; late completion does not.
  const earlyIds = new Set(
    data.completions
      .filter(
        (item) =>
          gatesJob(item.kind) &&
          item.week < week &&
          planned.includes(item.taskId),
      )
      .map((item) => item.taskId),
  );
  const interviewDone = [...interviewIds].filter(
    (id) => completedIds.has(id) || earlyIds.has(id),
  ).length;
  const resumes = sum("resume");
  const cantonese = sum("cantonese");
  const english = sum("english");
  const listening = sum("listening");
  const jobTarget = mainlineJobTarget(mainlineFor(data, week));
  const jobComplete = resumes >= jobTarget && interviewDone === interviewIds.size;
  const units = speechUnits(records, data.tasks);
  const speechComplete = speechGoalMet(units);
  const speechCounted =
    Math.min(units.cantonese, SPEECH_TARGET.cantonese) +
    Math.min(units.english, SPEECH_TARGET.english);
  const speechTotal = SPEECH_TARGET.cantonese + SPEECH_TARGET.english;
  const percent = (a: number, b: number, complete: boolean) =>
    complete ? 100 : Math.min(99, Math.floor((a + b) * 50));
  return {
    resumes,
    cantonese,
    english,
    listening,
    interviewDone,
    interviewTotal: interviewIds.size,
    jobComplete,
    speechComplete,
    // With no interview scheduled, progress is resumes alone (not a free 50%).
    jobTarget,
    jobPercent:
      interviewIds.size === 0
        ? percent(ratio(resumes, jobTarget), ratio(resumes, jobTarget), jobComplete)
        : percent(
            ratio(resumes, jobTarget),
            ratio(interviewDone, interviewIds.size),
            jobComplete,
          ),
    speechCantoneseUnits: units.cantonese,
    speechEnglishUnits: units.english,
    speechPercent: speechComplete
      ? 100
      : Math.min(99, Math.floor((speechCounted / speechTotal) * 100)),
    jobTiers: mainlineJobTiers(mainlineFor(data, week), resumes),
    speechTiers: Math.floor(listening / 10),
    completed: records.length,
    earned: data.rewards
      .filter((item) => item.week === week)
      .reduce((total, item) => total + item.amount, 0),
  };
}
export function settleRewards(
  data: AppData,
  week: string,
  date: string,
): AppData {
  const rewards = [...data.rewards];
  const ids = new Set(rewards.map((item) => item.id));
  const grant = (id: string, amount: number, label: string) => {
    if (!ids.has(id)) {
      rewards.push({ id, amount, label, date, week });
      ids.add(id);
    }
  };
  const stats = weekStats(data, week);
  if (stats.jobComplete) {
    grant(`goal:${week}:job`, GOAL_REWARD.job, "香港揾工 · 本周基础目标");
    for (let tier = 1; tier <= stats.jobTiers; tier++)
      grant(
        `bonus:${week}:job:${tier}`,
        TIER_REWARD.job,
        `香港揾工 · 额外3份简历（第${tier}档）`,
      );
  }
  if (stats.speechComplete) {
    grant(`goal:${week}:speech`, GOAL_REWARD.speech, "大胆说口语 · 本周基础目标");
    for (let tier = 1; tier <= stats.speechTiers; tier++)
      grant(
        `bonus:${week}:speech:${tier}`,
        TIER_REWARD.speech,
        `大胆说口语 · 听力10分钟（第${tier}档）`,
      );
  }
  return { ...data, rewards };
}
export function completeTask(
  data: AppData,
  id: string,
  date: string,
  duration?: number,
): AppData {
  const task = data.tasks.find((item) => item.id === id);
  if (
    !task ||
    task.status !== "open" ||
    data.completions.some((item) => item.taskId === id)
  )
    return data;
  if (task.kind === "cantonese" && duration !== undefined && duration < 900)
    return data;
  if (task.target && (task.progress ?? 0) + 1 < task.target) {
    return { ...data, tasks: data.tasks.map(t => t.id === id ? { ...t, progress: (t.progress ?? 0) + 1 } : t) };
  }
  const week = weekStart(date);
  let taskAmount = task.amount;
  if (task.kind === "cantonese" && duration !== undefined) {
    const mins = Math.min(30, Math.floor(duration / 60));
    taskAmount = mins >= 30 ? 1 : 0;
  }
  const updatedTask: Task = {
    ...task,
    status: "done",
    ...(task.target ? { progress: task.target } : {}),
    amount: taskAmount,
    ...(duration !== undefined ? { duration } : {}),
    ...(task.steps
      ? { steps: task.steps.map((s) => ({ ...s, done: true })) }
      : {}),
  };
  const completion: Completion = {
    taskId: id,
    title: task.title,
    category: task.category,
    kind: task.kind,
    amount: taskAmount,
    date,
    week,
  };
  return settleRewards(
    {
      ...data,
      tasks: data.tasks.map((item) => (item.id === id ? updatedTask : item)),
      completions: [...data.completions, completion],
      rewards: [
        ...data.rewards,
        {
          id: `task:${id}`,
          amount: taskReward(updatedTask, date),
          label: task.title,
          date,
          week,
        },
      ],
    },
    week,
    date,
  );
}
// Undo is limited to completions made on `date` (today), so earlier days' ledger is
// never rewritten. Goal and tier rewards are revoked only when they were granted
// today and this completion's goal no longer qualifies; an unrelated undo, or a
// later-added interview, cannot take back a reward this completion did not cause.
export function uncompleteTask(
  data: AppData,
  id: string,
  date: string,
): AppData {
  if (archivedIds(data).has(id)) return data;
  const record = data.completions.find((item) => item.taskId === id);
  const task = data.tasks.find((item) => item.id === id);
  if (!record || !task || record.date !== date || task.status !== "done")
    return data;
  const week = record.week;
  const revertTask = (item: Task): Task => {
    if (item.id !== id) return item;
    if (item.target) return { ...item, status: "open", progress: item.target - 1 };
    if (item.kind === "cantonese") {
      const { duration, ...rest } = item;
      return { ...rest, status: "open", amount: 1 };
    }
    if (item.steps && item.steps.length > 0) {
      const steps = [...item.steps];
      for (let i = steps.length - 1; i >= 0; i--) {
        if (steps[i].done) {
          steps[i] = { ...steps[i], done: false };
          break;
        }
      }
      return { ...item, status: "open", steps };
    }
    return { ...item, status: "open" };
  };
  const next: AppData = {
    ...data,
    tasks: data.tasks.map(revertTask),
    completions: data.completions.filter((item) => item.taskId !== id),
    rewards: data.rewards.filter((item) => item.id !== `task:${id}`),
  };
  const stats = weekStats(next, week);
  const job = record.kind === "resume" || gatesJob(record.kind);
  const speech = ["cantonese", "english", "listening"].includes(record.kind);
  if (!job && !speech) return next;
  const category = job ? "job" : "speech";
  const goalLost = job
    ? stats.resumes < stats.jobTarget ||
      (gatesJob(record.kind) && !stats.jobComplete)
    : record.kind !== "listening" && !stats.speechComplete;
  const maxTier = job ? stats.jobTiers : stats.speechTiers;
  const revoked = (reward: Reward) => {
    if (reward.retained || reward.date !== date || reward.week !== week) return false;
    if (reward.id === `goal:${week}:${category}`) return goalLost;
    const prefix = `bonus:${week}:${category}:`;
    if (!reward.id.startsWith(prefix)) return false;
    return goalLost || Number(reward.id.slice(prefix.length)) > maxTier;
  };
  return { ...next, rewards: next.rewards.filter((item) => !revoked(item)) };
}
export function saveTask(data: AppData, task: Task, date: string): AppData {
  const existing = data.tasks.find((item) => item.id === task.id);
  if (existing && existing.status !== "open") return data;
  const normalizedTask = existing
    ? task
    : { ...task, plannedWeek: weekStart(date) };
  return settleRewards(
    {
      ...data,
      tasks: existing
        ? data.tasks.map((item) => (item.id === task.id ? normalizedTask : item))
        : [...data.tasks, normalizedTask],
    },
    weekStart(date),
    date,
  );
}
export const VIDEO_INTERVIEW_STEPS = [
  "搜集问题",
  "写出所有问题的回答",
  "每个回答读 3 遍",
  "记住 2 道回答",
  "记住 5 道回答",
  "记住所有回答",
  "录一次视频",
  "回看视频，查找问题",
  "再录一次视频",
  "再次回看",
  "录最终视频",
] as const;

export const MOCK_INTERVIEW_STEPS = [
  "搜集问题",
  "写出所有问题的回答",
  "每个回答读 3 遍",
  "记住 2 道回答",
  "记住 5 道回答",
  "记住所有回答",
  "Mock interview 10 题",
  "复盘薄弱项，复读 3 遍",
  "Mock interview 10 题",
  "复盘薄弱项，复读 3 遍",
  "完成面试",
] as const;

export type InterviewFormType = "video" | "interview";

export function buildInterviewSteps(
  typeOrCount: InterviewFormType | number = "interview",
): InterviewStep[] {
  if (typeOrCount === "video") {
    return VIDEO_INTERVIEW_STEPS.map((title, index) => ({
      id: `step-${index + 1}`,
      title,
      done: false,
    }));
  }
  if (typeOrCount === "interview") {
    return MOCK_INTERVIEW_STEPS.map((title, index) => ({
      id: `step-${index + 1}`,
      title,
      done: false,
    }));
  }
  const count = Math.min(50, Math.max(1, Math.floor(typeOrCount)));
  const titles: string[] = [
    "搜集问题",
    "写出所有问题的回答",
    "每个回答读3遍",
  ];
  if (count > 2) {
    titles.push("记住2道回答");
  }
  if (count > 5) {
    titles.push("记住5道回答");
  }
  titles.push(`记住所有回答（共${count}道）`);
  titles.push(
    "录一次视频",
    "回看视频，查找问题",
    "再录一次视频",
    "再次回看",
    "录最终视频",
  );
  return titles.map((title, index) => ({
    id: `step-${index + 1}`,
    title,
    done: false,
  }));
}

export const STEP_ENCOURAGEMENTS: Record<string, string> = {
  搜集问题: "太棒了，完成搜集问题！每一步都算数～",
  写出所有问题的回答: "写出回答就是胜利，思路越来越清晰了！",
  每个回答读3遍: "读了3遍，语感正在悄悄建立～",
  "每个回答读 3 遍": "读了3遍，语感正在悄悄建立～",
  记住2道回答: "记住2道啦！大脑正在高速建立神经连接！",
  "记住 2 道回答": "记住2道啦！大脑正在高速建立神经连接！",
  记住5道回答: "哇，已经记住5道了！记忆力超棒！",
  "记住 5 道回答": "哇，已经记住5道了！记忆力超棒！",
  记住所有回答: "所有回答都记住了，太了不起了！",
  录一次视频: "录了一次视频，敢于面对镜头就是巨大突破！",
  "回看视频，查找问题": "认真复盘查找问题，你正在变得更专业！",
  再录一次视频: "再次录制明显更从容了，状态大好！",
  再次回看: "又复盘了一遍，细节打磨得越来越好！",
  录最终视频: "最终视频完成！恭喜你征服了这场录制！",
  "Mock interview 10 题": "Mock 练习完成，面试手感渐入佳境！",
  "复盘薄弱项，复读 3 遍": "薄弱项复盘到位，自信心倍增！",
  完成面试: "恭喜完成面试！每一次全力以赴都值得骄傲！",
};

export function getStepEncouragement(stepTitle: string): string {
  for (const [key, msg] of Object.entries(STEP_ENCOURAGEMENTS)) {
    if (stepTitle.includes(key) || key.includes(stepTitle)) {
      return msg;
    }
  }
  return "太棒了，又迈出踏实的一小步！继续保持～";
}

export function shouldSuggestInterviewSplit(task: Task, today: string): boolean {
  if (task.kind !== "interview" || task.status !== "open" || !task.dueDate) {
    return false;
  }
  const overdueDays = Math.round(
    (dateObject(today).getTime() - dateObject(task.dueDate).getTime()) /
      86400000,
  );
  return overdueDays >= 3;
}
export const MAX_INTERVIEW_STEPS = 20;

export type JobFormMode = "other" | "video" | "interview";

export function detectJobFormMode(existing?: Task): JobFormMode {
  if (!existing || existing.category !== "job" || existing.kind !== "interview") {
    return "other";
  }
  if (existing.steps && existing.steps.length > 0) {
    if (existing.steps.some((s) => s.title.includes("视频"))) return "video";
    return "interview";
  }
  return "other";
}

export function resolveTaskFormFields(params: {
  existing?: Task;
  title: string;
  category: Category;
  jobForm: JobFormMode;
}): { kind: Contribution; amount: number; steps?: InterviewStep[] } {
  const { existing, category, jobForm } = params;
  const title = params.title.trim();
  const initialMode = detectJobFormMode(existing);
  const sameCategory = existing?.category === category;
  const sameTitle = existing ? existing.title.trim() === title : false;

  if (category === "job") {
    if (jobForm === "video") {
      const keepExistingSteps =
        existing &&
        sameCategory &&
        initialMode === "video" &&
        existing.steps &&
        existing.steps.length > 0;
      return {
        kind: "interview",
        amount: 1,
        steps: keepExistingSteps ? existing.steps : buildInterviewSteps("video"),
      };
    }
    if (jobForm === "interview") {
      const keepExistingSteps =
        existing &&
        sameCategory &&
        initialMode === "interview" &&
        existing.steps &&
        existing.steps.length > 0;
      return {
        kind: "interview",
        amount: 1,
        steps: keepExistingSteps
          ? existing.steps
          : buildInterviewSteps("interview"),
      };
    }
    // jobForm === "other"
    const switchedFromTemplate = existing && sameCategory && initialMode !== "other";
    const preservedSteps =
      !switchedFromTemplate && sameCategory && existing?.steps?.length
        ? existing.steps
        : undefined;
    if (existing && sameCategory && !switchedFromTemplate && sameTitle) {
      return {
        kind: existing.kind,
        amount: existing.amount,
        ...(preservedSteps ? { steps: preservedSteps } : {}),
      };
    }
    const inf = inferContribution(title, "job");
    return {
      kind: inf.kind,
      amount: inf.amount,
      ...(preservedSteps && inf.kind !== "cantonese"
        ? { steps: preservedSteps }
        : {}),
    };
  }

  // Non-job categories ("speech" | "course")
  const preservedSteps =
    existing && sameCategory && existing.steps?.length
      ? existing.steps
      : undefined;
  if (existing && sameCategory && sameTitle) {
    return {
      kind: existing.kind,
      amount: existing.amount,
      ...(preservedSteps && existing.kind !== "cantonese"
        ? { steps: preservedSteps }
        : {}),
    };
  }
  const inf = inferContribution(title, category);
  return {
    kind: inf.kind,
    amount: inf.amount,
    ...(preservedSteps && inf.kind !== "cantonese"
      ? { steps: preservedSteps }
      : {}),
  };
}

export function setInterviewSteps(
  data: AppData,
  taskId: string,
  steps: InterviewStep[],
  date?: string,
): AppData {
  const task = data.tasks.find((item) => item.id === taskId);
  if (!task || task.status !== "open" || task.kind === "cantonese") return data;
  const cleaned = steps
    .map((s) => ({ ...s, title: s.title.trim() }))
    .filter((s) => s.title.length > 0)
    .slice(0, MAX_INTERVIEW_STEPS);
  if (cleaned.length === 0) {
    return {
      ...data,
      tasks: data.tasks.map((item) =>
        item.id === taskId ? { ...item, steps: undefined } : item,
      ),
    };
  }
  const doneCount = cleaned.filter((s) => s.done).length;
  const allDone = doneCount === cleaned.length;
  // Normalize completed flags as a contiguous prefix so sequential checking never deadlocks.
  // If all remaining steps are already done and `date` is supplied, complete and settle the task;
  // without `date`, leave the final step unchecked so an open task never sits at 100% done.
  const effectiveDoneCount = allDone && !date ? cleaned.length - 1 : doneCount;
  const aligned = cleaned.map((s, idx) => ({
    ...s,
    done: idx < effectiveDoneCount,
  }));
  const nextData: AppData = {
    ...data,
    tasks: data.tasks.map((item) =>
      item.id === taskId ? { ...item, steps: aligned } : item,
    ),
  };
  if (allDone && date) {
    return completeTask(nextData, taskId, date);
  }
  return nextData;
}
export function toggleInterviewStep(
  data: AppData,
  taskId: string,
  stepId: string,
  date: string,
): AppData {
  const task = data.tasks.find((item) => item.id === taskId);
  if (!task || task.status !== "open" || !task.steps) return data;
  const targetIndex = task.steps.findIndex((s) => s.id === stepId);
  if (targetIndex === -1) return data;
  const target = task.steps[targetIndex];

  // 严格顺序勾选：
  // 勾选某步时，前面所有步骤必须已完成
  if (!target.done) {
    const canCheck = task.steps.slice(0, targetIndex).every((s) => s.done);
    if (!canCheck) return data;
  } else {
    // 撤销某步时，后面所有步骤必须未完成（只能从后往前逐步撤销）
    const canUncheck = task.steps.slice(targetIndex + 1).every((s) => !s.done);
    if (!canUncheck) return data;
  }

  const steps = task.steps.map((s, idx) =>
    idx === targetIndex ? { ...s, done: !s.done } : s,
  );
  const allDone = steps.length > 0 && steps.every((s) => s.done);
  const nextData: AppData = {
    ...data,
    tasks: data.tasks.map((item) =>
      item.id === taskId ? { ...item, steps } : item,
    ),
  };
  if (allDone) {
    return completeTask(nextData, taskId, date);
  }
  return nextData;
}
export function archiveTasks(data: AppData, ids: string[]): AppData {
  return {
    ...data,
    tasks: data.tasks.map((task) =>
      ids.includes(task.id) && task.status === "open"
        ? { ...task, status: "archived" }
        : task,
    ),
  };
}
export function moveTasks(data: AppData, ids: string[], date: string): AppData {
  const week = weekStart(date);
  const nextWeek = addDays(week, 7);
  const moved = new Set(
    data.tasks
      .filter(
        (task) =>
          ids.includes(task.id) &&
          task.status === "open" &&
          task.plannedWeek < nextWeek,
      )
      .map((task) => task.id),
  );
  // Moving an open interview away can complete this week's goal; past weeks are never re-settled.
  return settleRewards(
    {
      ...data,
      tasks: data.tasks.map((task) =>
        moved.has(task.id)
          ? {
              ...task,
              plannedWeek: nextWeek,
              dueDate: task.dueDate
                ? task.dueDate < nextWeek
                  ? nextWeek
                  : task.dueDate
                : "",
            }
          : task,
      ),
      daily: Object.fromEntries(
        Object.entries(data.daily).map(([day, selected]) => [
          day,
          selected.filter((id) => !moved.has(id)),
        ]),
      ),
    },
    week,
    date,
  );
}
export function moveTasksToCurrentWeek(
  data: AppData,
  ids: string[],
  date: string,
): AppData {
  const week = weekStart(date);
  const moved = new Set(
    data.tasks
      .filter(
        (task) =>
          ids.includes(task.id) &&
          !isGenerated(task) &&
          task.status === "open" &&
          task.plannedWeek > week,
      )
      .map((task) => task.id),
  );
  if (moved.size === 0) return data;
  return {
    ...data,
    tasks: data.tasks.map((task) =>
      moved.has(task.id) ? { ...task, plannedWeek: week } : task,
    ),
  };
}

export interface CalendarDisplayItem {
  id: string;
  title: string;
  kind: "interview" | "deadline" | "reminder" | Category;
  done?: boolean;
  source: "event" | "task";
  event?: CalendarEvent;
  task?: Task;
  taskNote?: string;
}

export function calendarDayItems(
  data: AppData,
  today: string,
  showAllTasks = false,
  schedule?: Schedule,
): Map<string, CalendarDisplayItem[]> {
  const map = new Map<string, CalendarDisplayItem[]>();
  const eventTitlesByDate = new Map<string, Set<string>>();

  for (const event of data.events) {
    if (!event.date) continue;
    const trimmed = event.title.trim();
    let titles = eventTitlesByDate.get(event.date);
    if (!titles) {
      titles = new Set();
      eventTitlesByDate.set(event.date, titles);
    }
    if (titles.has(trimmed)) continue;
    titles.add(trimmed);
    const list = map.get(event.date) ?? [];
    list.push({
      id: `ev-${event.id}`,
      title: event.title,
      kind: event.kind,
      source: "event",
      event,
    });
    map.set(event.date, list);
  }

  if (!showAllTasks) {
    return map;
  }

  const tasksById = new Map(data.tasks.map((t) => [t.id, t]));
  const addedTaskIdsByDate = new Map<string, Set<string>>();

  const addTaskOnDate = (
    date: string,
    task: Task,
    done: boolean,
    taskNote: string,
  ) => {
    if (!date || task.status === "archived") return;
    const seenIds = addedTaskIdsByDate.get(date) ?? new Set<string>();
    if (seenIds.has(task.id)) return;
    if (eventTitlesByDate.get(date)?.has(task.title.trim())) return;
    seenIds.add(task.id);
    addedTaskIdsByDate.set(date, seenIds);

    const list = map.get(date) ?? [];
    list.push({
      id: `task-${task.id}`,
      title: task.title,
      kind: task.kind === "interview" ? "interview" : task.category,
      done,
      source: "task",
      task,
      taskNote,
    });
    map.set(date, list);
  };

  const openTasksWithDue = data.tasks
    .filter((t) => t.status === "open" && Boolean(t.dueDate))
    .sort(
      (a, b) =>
        a.priority - b.priority || a.createdAt.localeCompare(b.createdAt),
    );
  for (const task of openTasksWithDue) {
    addTaskOnDate(task.dueDate, task, false, "截止任务");
  }

  for (const task of dailyTasks(data, today, schedule)) {
    if (task.status === "open") {
      addTaskOnDate(
        today,
        task,
        false,
        task.dueDate === today ? "今日截止" : "今日安排",
      );
    }
  }

  for (const [date, ids] of Object.entries(data.daily)) {
    if (date <= today) continue;
    for (const id of ids) {
      const task = tasksById.get(id);
      if (task && task.status === "open") {
        addTaskOnDate(date, task, false, "计划安排");
      }
    }
  }

  for (const comp of data.completions) {
    const task = tasksById.get(comp.taskId);
    if (task && task.status === "done") {
      addTaskOnDate(comp.date, task, true, "已完成");
    }
  }

  return map;
}
function speechRank(a: Task, b: Task): number {
  if (a.kind === "cantonese" && b.kind === "english") return -1;
  if (a.kind === "english" && b.kind === "cantonese") return 1;
  return 0;
}
export function taskNameKey(task: Pick<Task,"title"|"category"> & {id?:string;taskId?:string}) {
  const recurring = /^(plan|auto):/.test(task.id ?? task.taskId ?? "");
  return task.category + ":" + recurring + ":" + task.title.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

// Keep yesterday's position stable even after today's choices are recorded.
export function recordAssignments(data: AppData, date: string) {
  const selected = new Set(dailyTasks(data,date,data.lines?.plan).map(t=>t.id));
  if (!data.tasks.some(t=>selected.has(t.id) && !t.offered?.includes(date))) return data;
  return {...data,tasks:data.tasks.map(t=>selected.has(t.id) && !t.offered?.includes(date)
    ? {...t,offered:[...(t.offered ?? []),date].sort().slice(-2)} : t)};
}
export const WEEKLY_TASKS = [
  {
    series: "resume",
    title: "香港岗位投递x5",
    category: "job",
    kind: "resume",
    amount: 5,
    count: 3,
    priority: 1,
  },
  {
    series: "cantonese",
    title: "粤语30分钟",
    category: "speech",
    kind: "cantonese",
    amount: 1,
    count: 7,
    priority: 1,
  },
  {
    series: "english",
    title: "英语面试练习3题",
    category: "speech",
    kind: "english",
    amount: 3,
    count: 3,
    priority: 1,
  },
  // Course-mainline job cycle: search → apply → apply → search → ...
  {
    series: "search",
    title: "检索合适的4个岗位",
    category: "job",
    kind: "none",
    amount: 1,
    count: 4,
    priority: 1,
  },
  {
    series: "apply",
    title: "香港岗位投递x2",
    category: "job",
    kind: "resume",
    amount: 2,
    count: 7,
    priority: 1,
  },
] as const;
type Series = (typeof WEEKLY_TASKS)[number]["series"];
function seriesOf(id: string): Series | undefined {
  return /^auto:\d{4}-\d{2}-\d{2}:(resume|english|cantonese|search|apply):\d+$/.exec(
    id,
  )?.[1] as Series | undefined;
}
export const isGenerated = (task: Task) => seriesOf(task.id) !== undefined;
export const generatedSeries = (task: Task) => seriesOf(task.id);
// The todo list shows each weekly series as one calm row without quantities;
// daily cards keep the task titles with their amounts.
export const SERIES_NAME: Record<Series, string> = {
  resume: "香港岗位投递",
  cantonese: "粤语口语练习",
  english: "英语口语练习",
  search: "检索合适岗位",
  apply: "香港岗位投递（课程周）",
};
const LEGACY_RESUME_TITLE = "香港秋招简历x5";
const JOB_SERIES: readonly Series[] = ["resume", "search", "apply"];
const CYCLE_SERIES: readonly Series[] = ["search", "apply"];
// Course weeks need 14 applications (7 × apply x2); other weeks keep 15.
export function mainlineJobTarget(mode: Mainline): number {
  return mode === "course" ? 14 : 15;
}
export function mainlineJobTiers(mode: Mainline, resumes: number): number {
  return mode === "course" ? 0 : Math.floor(Math.max(0, resumes - 15) / 3);
}
// The course mainline was first chosen for the week of 2026-11-16; records that
// never stored a mainline start from there.
const INITIAL_MAINLINE: Record<string, Mainline> = { "2026-11-16": "course" };
function mainlineEntries(data: AppData, week: string) {
  return data.mainline ?? (week >= "2026-11-16" ? INITIAL_MAINLINE : {});
}
export function mainlineFor(data: AppData, week: string): Mainline {
  const entries = mainlineEntries(data, week);
  const keys = Object.keys(entries)
    .filter((key) => key <= week)
    .sort();
  return keys.length ? entries[keys[keys.length - 1]] : "job";
}
function weeklyPlan(mode: Mainline) {
  return WEEKLY_TASKS.filter((item) =>
    mode === "course" ? item.series !== "resume" : !CYCLE_SERIES.includes(item.series),
  );
}
// The mainline can change until a job task of this week is completed.
export function canChangeMainline(data: AppData, date: string): boolean {
  const week = weekStart(date);
  return !data.completions.some(
    (item) => item.week === week && item.category === "job",
  );
}
export function setMainline(
  data: AppData,
  date: string,
  mode: Mainline,
): AppData {
  const week = weekStart(date);
  if (!canChangeMainline(data, date)) return data;
  if (data.mainline?.[week] === mode) return data;
  const mainline = { ...mainlineEntries(data, week), [week]: mode };
  const lines = data.lines;
  return ensureWeek({ ...data, mainline, ...(lines ? { lines: { ...lines, order: focusFirst(lines.order, mode) } } : {}) }, date);
}
// Next step of the course-week job cycle: search when applications have caught up
// with twice the searches, otherwise apply; stops once 14 applications are in.
function cycleNext(data: AppData, open: Task[], week: string): Task | undefined {
  const records = data.completions.filter((item) => item.week === week);
  const applied = records
    .filter((item) => item.kind === "resume")
    .reduce((total, item) => total + item.amount, 0);
  if (applied >= mainlineJobTarget("course")) return undefined;
  const count = (series: Series) =>
    records.filter((item) => seriesOf(item.taskId) === series).length;
  const earliest = (series: Series) =>
    open
      .filter((task) => seriesOf(task.id) === series && task.plannedWeek === week)
      .sort((a, b) => a.id.localeCompare(b.id))[0];
  const wantSearch = count("apply") >= 2 * count("search");
  return wantSearch
    ? (earliest("search") ?? earliest("apply"))
    : (earliest("apply") ?? earliest("search"));
}
export const SEMESTER_START_WEEK = "2026-08-31";

export function computeCourseWeek(date: string): number {
  const week = weekStart(date);
  const diffDays = Math.round(
    (new Date(`${week}T00:00:00`).getTime() -
      new Date(`${SEMESTER_START_WEEK}T00:00:00`).getTime()) /
      86400000,
  );
  const diffWeeks = Math.floor(diffDays / 7);
  return Math.min(15, Math.max(1, 1 + diffWeeks));
}

// Runs once per week: archives earlier generated tasks still open (the Sunday-midnight
// clear), then creates this week's set. IDs and timestamps are deterministic so
// concurrent tabs write identical records. Restored or archived ones are left alone.
// Also advances courseWeek automatically as calendar weeks progress.
export function ensureWeek(data: AppData, date: string): AppData {
  const week = weekStart(date);
  const expectedCourseWeek = computeCourseWeek(date);

  let nextCourseWeek = data.courseWeek;
  if (!data.autoWeek) {
    nextCourseWeek = expectedCourseWeek;
  } else if (data.autoWeek < week) {
    const diffDays = Math.round(
      (new Date(`${week}T00:00:00`).getTime() -
        new Date(`${data.autoWeek}T00:00:00`).getTime()) /
        86400000,
    );
    const elapsedWeeks = Math.floor(diffDays / 7);
    nextCourseWeek = Math.min(15, Math.max(1, data.courseWeek + elapsedWeeks));
  } else if (data.courseWeek < expectedCourseWeek) {
    nextCourseWeek = expectedCourseWeek;
  }

  const courseWeekChanged = nextCourseWeek !== data.courseWeek;
  const mainline = data.mainline ?? (week >= "2026-11-16" ? INITIAL_MAINLINE : undefined);
  const mode = mainlineFor({ ...data, mainline }, week);
  const plan = weeklyPlan(mode);
  // Open job tasks of this week that belong to the other mainline are replaced.
  const stray = (task: Task) => {
    const series = seriesOf(task.id);
    return (
      !!series &&
      JOB_SERIES.includes(series) &&
      !plan.some((item) => item.series === series) &&
      task.status === "open" &&
      task.plannedWeek === week &&
      task.id.startsWith(`auto:${week}:`)
    );
  };
  const renamable = (task: Task) =>
    seriesOf(task.id) === "resume" &&
    task.status === "open" &&
    task.title === LEGACY_RESUME_TITLE;
  const hasStray = data.tasks.some(stray);
  const hasRename = data.tasks.some(renamable);
  const hasMissingWeeklyTasks = plan.some((item) => {
    for (let n = 1; n <= item.count; n++) {
      if (!data.tasks.some((t) => t.id === `auto:${week}:${item.series}:${n}`)) {
        return true;
      }
    }
    return false;
  });
  if (
    data.autoWeek &&
    data.autoWeek >= week &&
    !courseWeekChanged &&
    !hasMissingWeeklyTasks &&
    !hasStray &&
    !hasRename &&
    mainline === data.mainline
  )
    return data;

  const existing = new Set(data.tasks.map((task) => task.id));
  const tasks: Task[] = data.tasks
    .filter((task) => {
      // 往周未完成的周固定自动任务在跨周后直接清理，不移入「已清空」造成列表堆积
      if (
        isGenerated(task) &&
        task.status === "open" &&
        task.plannedWeek < week
      ) {
        return false;
      }
      return !stray(task);
    })
    .map((task) => {
      if (!isGenerated(task)) return task;
      if (renamable(task)) task = { ...task, title: WEEKLY_TASKS[0].title };
      if (task.status === "open" && task.priority === 0) {
        return { ...task, priority: 1 };
      }
      return task;
    });
  for (const item of plan)
    for (let n = 1; n <= item.count; n++) {
      const id = `auto:${week}:${item.series}:${n}`;
      if (existing.has(id)) continue;
      tasks.push({
        id,
        title: item.title,
        category: item.category,
        priority: item.priority,
        dueDate: "",
        plannedWeek: week,
        kind: item.kind,
        amount: item.amount,
        status: "open",
        createdAt: `${week}T00:00:00`,
      });
    }
  // Saved day plans may still list last week's removed auto tasks; drop those
  // references, otherwise the rolled-over record fails validation and never saves.
  const kept = new Set(tasks.map((task) => task.id));
  const daily = Object.fromEntries(
    Object.entries(data.daily).map(([day, ids]) => [
      day,
      ids.filter((id) => kept.has(id)),
    ]),
  );
  return {
    ...data,
    tasks,
    daily,
    autoWeek: week,
    courseWeek: nextCourseWeek,
    ...(mainline ? { mainline } : {}),
  };
}
// Open tasks planned up to this week, or already due, may be placed on a day.
export function schedulable(task: Task, date: string): boolean {
  return (
    task.status === "open" &&
    (task.plannedWeek <= weekStart(date) ||
      (!!task.dueDate && task.dueDate <= date))
  );
}
export function eligibleForDay(task: Task, date: string): boolean {
  return schedulable(task, date) || Boolean(task.status === "open" && task.dueDate && task.dueDate <= addDays(date, 2));
}

// Clean up duplicate non-generated open tasks (e.g. accidentally added twice),
// and purge legacy auto-archived generated tasks / duplicate archived items from "已清空".
// Ensures "已清空" strictly contains tasks intentionally cleared by the user.
export function cleanupDuplicateTasks(data: AppData): AppData {
  const seen = new Map<string, Task>();
  const toDelete = new Set<string>();

  const openCustom = data.tasks.filter(
    (t) => !isGenerated(t) && t.status === "open",
  );

  for (const task of openCustom) {
    const key = `${task.category}:${task.title.trim().toLowerCase()}`;
    const existing = seen.get(key);
    if (!existing) {
      seen.set(key, task);
      continue;
    }
    if (existing.dueDate && !task.dueDate) {
      toDelete.add(task.id);
    } else if (!existing.dueDate && task.dueDate) {
      toDelete.add(existing.id);
      seen.set(key, task);
    } else {
      toDelete.add(task.id);
    }
  }

  // 1. 清理历史上由系统跨周自动标记为 archived 的生成任务（保证已清空只包含用户手动清空的任务）
  for (const task of data.tasks) {
    if (isGenerated(task) && task.status === "archived") {
      toDelete.add(task.id);
    }
  }

  // 2. 清理历史上因去重被标记为 archived 的重复副本（与现有 open 任务同分类同名的 archived 副本）
  const openKeys = new Set(
    data.tasks
      .filter(
        (t) => !isGenerated(t) && t.status === "open" && !toDelete.has(t.id),
      )
      .map((t) => `${t.category}:${t.title.trim().toLowerCase()}`),
  );
  for (const task of data.tasks) {
    if (!isGenerated(task) && task.status === "archived") {
      const key = `${task.category}:${task.title.trim().toLowerCase()}`;
      if (openKeys.has(key)) {
        toDelete.add(task.id);
      }
    }
  }

  if (toDelete.size === 0) return data;

  return {
    ...data,
    tasks: data.tasks.filter((t) => !toDelete.has(t.id)),
    daily: Object.fromEntries(
      Object.entries(data.daily).map(([day, ids]) => [
        day,
        ids.filter((id) => !toDelete.has(id)),
      ]),
    ),
  };
}
export type PoolWeekFilter = "current" | "next" | "past" | "archived";
export type PoolStatusFilter = "open" | "done" | "archived";

export function poolTasks(
  data: AppData,
  date: string,
  weekView: PoolWeekFilter = "current",
  categoryFilter: Category | "all" = "all",
  statusFilter: PoolStatusFilter = "open",
): Task[] {
  const week = weekStart(date);
  const isArchived = statusFilter === "archived" || weekView === "archived";
  const closed = archivedIds(data);
  return data.tasks.filter((task) => {
    if (closed.has(task.id)) return false;
    if (categoryFilter !== "all" && task.category !== categoryFilter) return false;
    if (isArchived) return task.status === "archived";
    if (statusFilter === "done") {
      if (task.status !== "done") return false;
      const comp = data.completions.find((c) => c.taskId === task.id);
      const taskWeek = comp ? comp.week : task.plannedWeek;
      return weekView === "current"
        ? taskWeek === week
        : weekView === "next"
          ? taskWeek === addDays(week, 7)
          : taskWeek < week;
    }
    if (task.status !== "open") return false;
    const isDueThisWeekOrOverdue = Boolean(
      task.dueDate && task.dueDate <= addDays(week, 6),
    );
    return weekView === "current"
      ? task.plannedWeek <= week || isDueThisWeekOrOverdue
      : weekView === "next"
        ? task.plannedWeek === addDays(week, 7) && !isDueThisWeekOrOverdue
        : task.plannedWeek < week;
  });
}
export function dailyTasks(data: AppData, date: string, schedule?: Schedule): Task[] {
  const manual = data.daily[date];
  const stages = (typeof schedule === "object" && schedule?.stages) || data.lines?.plan?.stages;
  const open = data.tasks.filter(task => eligibleForDay(task, date) &&
    (manual !== undefined || (stages?.[task.category]?.start ?? "") <= date));
  if (manual !== undefined) {
    // Explicit selection takes precedence; all urgent tasks remain in the reminder area.
    return [...new Set(manual)]
      .map((id) => open.find((task) => task.id === id))
      .filter((task): task is Task => Boolean(task));
  }
  const week = weekStart(date);
  const plan = typeof schedule === "object" ? schedule : data.lines?.plan;
  const focus = typeof schedule === "string" ? schedule : plan?.focus ?? mainlineFor(data, week);
  const cutoff = addDays(date, 2);
  const near = (task: Task) => task.dueDate && task.dueDate <= cutoff ? task.dueDate : "9999";
  // Pre-slider records without a coin override retain their explicit ranking.
  const importance = (task: Task) => task.rating ? 1-task.rating.importance : task.coins !== undefined ? 1 : task.priority;
  const waitingSince = (task: Task) => task.offered?.filter(d=>d<date).at(-1) ?? addedDate(task);
  const compare = (a: Task, b: Task) =>
    near(a).localeCompare(near(b)) ||
    importance(a) - importance(b) ||
    Number(b.category === focus) - Number(a.category === focus) ||
    taskReward(b,date) - taskReward(a,date) ||
    waitingSince(a).localeCompare(waitingSince(b)) ||
    a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);

  // A completed task still uses today's slot. The remaining weekly copies
  // of that habit must not be offered again until tomorrow.
  const closed = archivedIds(data);
  const done = data.completions.filter(c => c.date === date && !closed.has(c.taskId));
  const slots = Math.max(0, 3 - done.length);
  if (!slots) return [];
  const seen = new Set<string>();
  const titles = new Set<string>();
  const habitKey = (t: Task | Completion) => {
    const id = "taskId" in t ? t.taskId : t.id;
    const series = seriesOf(id);
    if (series && CYCLE_SERIES.includes(series)) return "cycle";
    if (series) return "auto:" + series;
    return /^plan:(.+):\d{4}-\d{2}-\d{2}:\d+$/.exec(id)?.[1];
  };
  // Lowering a weekly frequency must not erase saved tasks or manual choices.
  const remaining = new Map<string, number>();
  if (plan) {
    const monthly = new Set<string>();
    for (const item of Object.values(plan.items).flat()) {
      remaining.set(item.id, item.frequency);
      if (item.cadence === "monthly") monthly.add(item.id);
    }
    for (const record of data.completions) {
      if (closed.has(record.taskId)) continue;
      const key = habitKey(record);
      if (!key) continue;
      const id = seriesOf(record.taskId)
        ? plan.items[record.category].find(item => item.title === record.title)?.id
        : key;
      if (!id || !remaining.has(id)) continue;
      if (monthly.has(id) ? record.date.slice(0,7) !== date.slice(0,7) : record.week !== week) continue;
      remaining.set(id, remaining.get(id)! - 1);
    }
  }
  for (const record of done) {
    const key = habitKey(record);
    if (key) seen.add(key);
    titles.add(taskNameKey(record));
  }

  // Keep the ordering prerequisites of the built-in weekly series.
  const cycle = cycleNext(data, open, week);
  const englishReady = data.completions.filter(c => c.week === week && c.kind === "cantonese").length >= 2;
  const picked: Task[] = [];
  for (const task of open.sort(compare)) {
    const series = seriesOf(task.id);
    if (series && CYCLE_SERIES.includes(series) && task !== cycle) continue;
    if (series === "english" && !englishReady && !data.planSchedule && near(task) === "9999") continue;
    const key = habitKey(task);
    if (titles.has(taskNameKey(task))) continue;
    if (key) {
      if (seen.has(key)) continue;
      const id = series ? plan?.items[task.category].find(item => item.title === task.title)?.id : key;
      if (id && (remaining.get(id) ?? Infinity) <= 0) continue;
      seen.add(key);
    }
    titles.add(taskNameKey(task));
    picked.push(task);
    if (picked.length === slots) break;
  }
  return picked;
}
// Open core tasks first, then tasks actually completed that day; each ID appears once.
export function dailyView(data: AppData, date: string, schedule?: Schedule): Task[] {
  const closed = archivedIds(data);
  const view = dailyTasks(data, date, schedule);
  const seen = new Set(view.map((task) => task.id));
  const tasks = new Map(data.tasks.map((task) => [task.id, task]));
  for (const item of data.completions) {
    const task = tasks.get(item.taskId);
    if (item.date !== date || !task || seen.has(task.id) || closed.has(task.id)) continue;
    seen.add(task.id);
    view.push(task);
  }
  return view;
}
// Candidates for the manual arrange panel. Each weekly generated series
// (resume, Cantonese, English) appears at most once: the open task already in `selection` if any,
// otherwise the earliest open one of this week. A series with nothing left open
// this week does not appear at all.
export function chooserCandidates(
  data: AppData,
  date: string,
  selection: string[] = [],
): Task[] {
  const currentWeek = weekStart(date);
  const open = data.tasks.filter((task) => eligibleForDay(task, date));
  const picked = new Map<Series, Task>();
  // The course-week cycle offers only its next step (or a step already selected).
  const cycleTask =
    open.find(
      (task) =>
        CYCLE_SERIES.includes(seriesOf(task.id)!) &&
        task.plannedWeek === currentWeek &&
        selection.includes(task.id),
    ) ?? cycleNext(data, open, currentWeek);
  if (cycleTask) picked.set("search", cycleTask);
  for (const task of open) {
    const series = seriesOf(task.id);
    if (!series || task.plannedWeek !== currentWeek) continue;
    if (CYCLE_SERIES.includes(series)) continue;
    const current = picked.get(series);
    const taskSelected = selection.includes(task.id);
    const currentSelected = current ? selection.includes(current.id) : false;
    if (
      !current ||
      (taskSelected && !currentSelected) ||
      (taskSelected === currentSelected && task.id.localeCompare(current.id) < 0)
    ) {
      picked.set(series, task);
    }
  }
  const representatives = new Set(picked.values());
  return open
    .filter((task) => !isGenerated(task) || representatives.has(task))
    .sort((a, b) => a.priority - b.priority || speechRank(a, b));
}
export function chooseDaily(
  data: AppData,
  date: string,
  ids: string[],
): AppData {
  const eligible = new Set(
    data.tasks
      .filter((task) => eligibleForDay(task, date))
      .map((task) => task.id),
  );
  return {
    ...data,
    daily: {
      ...data.daily,
      [date]: [...new Set(ids)].filter((id) => eligible.has(id)),
    },
  };
}
// Backups may carry unknown fields; persist only the validated schema.
export function normalizeData(data: AppData): AppData {
  return {
    version: 2,
    ...(data.lines ? { lines: structuredClone(data.lines) } : {}),
    ...(data.mainline ? { mainline: { ...data.mainline } } : {}),
    ...(data.planSchedule ? { planSchedule: true } : {}),
    tasks: data.tasks.map((t) => ({
      id: t.id,
      title: t.title,
      category: t.category,
      priority: t.status === "open" && isGenerated(t) && t.priority === 0 ? 1 : t.priority,
      dueDate: t.dueDate,
      plannedWeek: t.plannedWeek,
      kind: t.kind,
      amount: t.amount,
      status: t.status,
      createdAt: t.createdAt,
      ...(t.steps
        ? {
            steps: t.steps.map((s) => ({
              id: s.id,
              title: s.title,
              done: s.done,
            })),
          }
        : {}),
      ...(t.rating ? {rating:{...t.rating}} : {}),
      ...(t.offered ? {offered:[...t.offered]} : {}),
      ...(t.coins !== undefined ? { coins: t.coins } : {}),
      ...(t.target !== undefined ? { target: t.target } : {}),
      ...(t.progress !== undefined ? { progress: t.progress } : {}),
      ...(typeof t.duration === "number" ? { duration: t.duration } : {}),
    })),
    completions: data.completions.map((c) => ({
      taskId: c.taskId,
      title: c.title,
      category: c.category,
      kind: c.kind,
      amount: c.amount,
      date: c.date,
      week: c.week,
    })),
    rewards: data.rewards.map((r) => ({
      id: r.id,
      ...(r.retained ? {retained: true as const} : {}),
      ...(r.legacyV1 ? {legacyV1: true as const} : {}),
      amount: r.amount,
      label: r.label,
      date: r.date,
      week: r.week,
    })),
    daily: Object.fromEntries(
      Object.entries(data.daily).map(([date, ids]) => [date, [...ids]]),
    ),
    events: data.events.map((e) => ({
      id: e.id,
      title: e.title,
      date: e.date,
      time: e.time,
      kind: e.kind,
      note: e.note,
    })),
    courseWeek: data.courseWeek,
    ...(data.autoWeek ? { autoWeek: data.autoWeek } : {}),
  };
}
// Version 1 paid flat amounts (5 per task, 20 per goal, 10/5 per tier); version 2
// uses the current reward table. Structure and consistency rules are shared.
function validateRecord(value: unknown, version: 1 | 2): boolean {
  if (!value || typeof value !== "object") return false;
  const d = value as Omit<AppData, "version"> & { version: unknown };
  const text = (v: unknown, max = 200) =>
    typeof v === "string" && v.length <= max;
  const category = (v: unknown) =>
    v === "job" || v === "speech" || v === "course";
  const amount = (v: unknown) =>
    typeof v === "number" && Number.isSafeInteger(v) && v >= 0 && v <= 10000;
  const contribution = (k: unknown, c: Category) =>
    typeof k === "string" &&
    Object.hasOwn(KIND, k) &&
    (!KIND[k as Contribution].category ||
      KIND[k as Contribution].category === c);
  const list = (v: unknown): v is unknown[] =>
    Array.isArray(v) && v.length <= 20000;
  if (
    d.version !== version ||
    !list(d.tasks) ||
    !list(d.completions) ||
    !list(d.rewards) ||
    !list(d.events) ||
    !Number.isInteger(d.courseWeek) ||
    d.courseWeek < 1 ||
    d.courseWeek > 15 ||
    !d.daily ||
    typeof d.daily !== "object" ||
    Array.isArray(d.daily) ||
    (d.autoWeek !== undefined &&
      !(validDate(d.autoWeek) && weekStart(d.autoWeek) === d.autoWeek)) ||
    (d.mainline !== undefined &&
      (!d.mainline ||
        typeof d.mainline !== "object" ||
        Array.isArray(d.mainline) ||
        Object.keys(d.mainline).length > 2000 ||
        !Object.entries(d.mainline).every(
          ([week, mode]) =>
            validDate(week) &&
            weekStart(week) === week &&
            ["job", "course", "speech"].includes(mode as string),
        )))
  )
    return false;
  const step = (s: unknown) =>
    Boolean(
      s &&
        typeof s === "object" &&
        text((s as InterviewStep).id, 100) &&
        Boolean((s as InterviewStep).id) &&
        text((s as InterviewStep).title, 200) &&
        Boolean((s as InterviewStep).title.trim()) &&
        typeof (s as InterviewStep).done === "boolean",
    );
  const stepsList = (v: unknown): v is InterviewStep[] =>
    v === undefined ||
    (Array.isArray(v) && v.length <= 20 && v.every(step));
  if (
    !d.tasks.every(
      (t) =>
        t &&
        text(t.id, 100) &&
        !!t.id &&
        text(t.title) &&
        !!t.title.trim() &&
        category(t.category) &&
        [0, 1, 2].includes(t.priority) &&
        (t.dueDate === "" || validDate(t.dueDate)) &&
        validDate(t.plannedWeek) &&
        weekStart(t.plannedWeek) === t.plannedWeek &&
        contribution(t.kind, t.category) &&
        amount(t.amount) &&
        (!["interview", "test", "course", "none"].includes(t.kind) ||
          t.amount === 1) &&
        ["open", "done", "archived"].includes(t.status) &&
        text(t.createdAt, 50) &&
        (t.steps === undefined || (version === 2 && stepsList(t.steps))) &&
        validRating(t.rating) &&
        (t.offered === undefined || (Array.isArray(t.offered) && t.offered.length <= 2 && t.offered.every(validDate))) &&
        (t.coins === undefined || (Number.isInteger(t.coins) && t.coins >= 1 && t.coins <= 20)) &&
        (t.target === undefined || (Number.isInteger(t.target) && t.target >= 2 && t.target <= 999)) &&
        (t.progress === undefined || (t.target !== undefined && Number.isInteger(t.progress) && t.progress >= 0 && t.progress <= t.target)) &&
        (t.duration === undefined ||
          (typeof t.duration === "number" &&
            Number.isSafeInteger(t.duration) &&
            t.duration >= 0 &&
            t.duration <= 86400)),
    )
  )
    return false;
  if (
    !d.completions.every(
      (c) =>
        c &&
        text(c.taskId, 100) &&
        !!c.taskId &&
        text(c.title) &&
        category(c.category) &&
        contribution(c.kind, c.category) &&
        amount(c.amount) &&
        validDate(c.date) &&
        c.week === weekStart(c.date),
    )
  )
    return false;
  if (
    !d.rewards.every(
      (r) =>
        r &&
        text(r.id, 150) &&
        (r.retained === undefined || (version === 2 && r.retained === true && /^(goal|bonus):/.test(r.id))) &&
        (r.legacyV1 === undefined || r.legacyV1 === true) &&
        text(r.label) &&
        typeof r.amount === "number" &&
        Number.isSafeInteger(r.amount) &&
        r.amount >= 1 &&
        r.amount <= 20 &&
        validDate(r.date) &&
        validDate(r.week) &&
        weekStart(r.week) === r.week,
    )
  )
    return false;
  if (
    !d.events.every(
      (e) =>
        e &&
        text(e.id, 100) &&
        text(e.title) &&
        !!e.title.trim() &&
        validDate(e.date) &&
        typeof e.time === "string" &&
        (e.time === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(e.time)) &&
        ["interview", "deadline", "reminder"].includes(e.kind) &&
        text(e.note, 1000),
    )
  )
    return false;
  if (
    Object.keys(d.daily).length > 20000 ||
    !Object.entries(d.daily).every(
      ([date, ids]) =>
        validDate(date) &&
        Array.isArray(ids) &&
        ids.length <= 100 &&
        ids.every((id) => text(id, 100)),
    )
  )
    return false;
  const unique = (items: string[]) => new Set(items).size === items.length;
  if (
    !unique(d.tasks.map((t) => t.id)) ||
    !unique(d.completions.map((c) => c.taskId)) ||
    !unique(d.rewards.map((r) => r.id)) ||
    !unique(d.events.map((e) => e.id))
  )
    return false;
  const tasks = new Map(d.tasks.map((t) => [t.id, t]));
  const completions = new Map(d.completions.map((c) => [c.taskId, c]));
  const rewards = new Map(d.rewards.map((r) => [r.id, r]));
  if (!d.tasks.every((t) => (t.status === "done") === completions.has(t.id)))
    return false;
  if (
    !Object.values(d.daily).every(
      (ids) => unique(ids) && ids.every((id) => tasks.has(id)),
    )
  )
    return false;

  const totals = new Map<
    string,
    { resumes: number; cantonese: number; english: number; listening: number }
  >();
  for (const completion of d.completions) {
    const task = tasks.get(completion.taskId);
    const reward = rewards.get(`task:${completion.taskId}`);
    if (
      !task ||
      task.status !== "done" ||
      task.title !== completion.title ||
      task.category !== completion.category ||
      task.kind !== completion.kind ||
      task.amount !== completion.amount ||
      !reward ||
      (reward.amount !==
        (version === 1 || reward.legacyV1 ? 5 : taskReward(task, completion.date)) &&
        // Applications completed before per-application rewards earned 4.
        !(version === 2 &&
          task.kind === "resume" &&
          reward.amount === LEGACY_RESUME_REWARD)) ||
      reward.date !== completion.date ||
      reward.week !== completion.week ||
      reward.label !== completion.title
    )
      return false;
    const week = totals.get(completion.week) ?? {
      resumes: 0,
      cantonese: 0,
      english: 0,
      listening: 0,
    };
    if (completion.kind === "resume") week.resumes += completion.amount;
    if (completion.kind === "cantonese") week.cantonese += completion.amount;
    if (completion.kind === "english") week.english += completion.amount;
    if (completion.kind === "listening") week.listening += completion.amount;
    totals.set(completion.week, week);
  }
  for (const reward of d.rewards) {
    if (weekStart(reward.date) !== reward.week) return false;
    if (version === 2 && /^retained:[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(reward.id)
      && reward.label === "已删除主线的任务奖励") continue;
    if (reward.id.startsWith("task:")) {
      if (!completions.has(reward.id.slice(5))) return false;
      continue;
    }
    const goal = /^goal:(\d{4}-\d{2}-\d{2}):(job|speech)$/.exec(reward.id);
    const bonus = /^bonus:(\d{4}-\d{2}-\d{2}):(job|speech):([1-9]\d*)$/.exec(
      reward.id,
    );
    const match = goal ?? bonus;
    if (!match || match[1] !== reward.week) return false;
    const week = totals.get(reward.week);
    const category = match[2] as "job" | "speech";
    // Added interviews can lower present progress after a legitimate reward was earned.
    // Only immutable quantities can be checked; do not require the current goal to be complete.
    // Speaking goals granted before the 4+2 rule used 2 sessions + 9 questions;
    // either rule is accepted so earlier weeks' rewards stay valid.
    const mode = mainlineFor(d as AppData, reward.week);
    if (!reward.retained && (!week || (
      category === "job"
        ? week.resumes < mainlineJobTarget(mode)
        : (week.cantonese < 2 || week.english < 9) &&
          !speechGoalMet(
            speechUnits(
              d.completions.filter((item) => item.week === reward.week),
              d.tasks,
            ),
          )
    )))
      return false;
    if (goal) {
      if (reward.amount !== (version === 1 || reward.legacyV1 ? 20 : GOAL_REWARD[category]))
        return false;
    } else {
      const tier = Number(match[3]);
      const maxTier =
        category === "job"
          ? mainlineJobTiers(mode, week?.resumes ?? 0)
          : Math.floor((week?.listening ?? 0) / 10);
      if (
        !Number.isSafeInteger(tier) ||
        (!reward.retained && tier > maxTier) ||
        reward.amount !==
          (version === 1 || reward.legacyV1
            ? category === "job"
              ? 10
              : 5
            : TIER_REWARD[category]) ||
        !rewards.has(`goal:${reward.week}:${category}`)
      )
        return false;
    }
  }
  return true;
}
export function validateData(value: unknown): value is AppData {
  if (!validateRecord(value, 2)) return false;
  const data = value as AppData;
  return data.lines === undefined || validLines(data.lines, data.tasks);
}
// Loads current records as they are; version 1 records are checked against the
// old rules and then recomputed under the current table, as the user chose.
// Old interview tasks titled as tests or written exams become `test`.
export function upgradeData(value: unknown, preserveAwards = false): AppData | null {
  if (validateData(value)) return value;
  if (!validateRecord(value, 1)) return null;
  const legacy = value as Omit<AppData, "version">;
  if (preserveAwards) {
    const kept = { ...legacy, version: 2, rewards: legacy.rewards.map(r => ({ ...r, legacyV1: true })) };
    return validateData(kept) ? kept : null;
  }
  const kindOf = (task: Task): Contribution =>
    task.kind === "interview" &&
    inferContribution(task.title, "job").kind === "test"
      ? "test"
      : task.kind;
  const tasks = legacy.tasks.map((task) => ({ ...task, kind: kindOf(task) }));
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const completions = legacy.completions.map((item) => ({
    ...item,
    kind: byId.get(item.taskId)!.kind,
  }));
  const doneOn = new Map(completions.map((item) => [item.taskId, item.date]));
  const rewards = legacy.rewards.map((reward) => {
    if (reward.id.startsWith("task:")) {
      const id = reward.id.slice(5);
      return { ...reward, amount: taskReward(byId.get(id)!, doneOn.get(id)!) };
    }
    const category = reward.id.split(":")[2] as "job" | "speech";
    return {
      ...reward,
      amount: reward.id.startsWith("goal:")
        ? GOAL_REWARD[category]
        : TIER_REWARD[category],
    };
  });
  const upgraded: AppData = {
    ...legacy,
    version: 2,
    tasks,
    completions,
    rewards,
  };
  return validateData(upgraded) ? upgraded : null;
}
