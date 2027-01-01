import { taskNameKey, chooseDaily, dailyTasks, inferContribution, saveTask, weekStart, type AppData, type Category, type Rating, type Task } from "./domain.ts";
import { type PlannedItem } from "./achievementNames.ts";
import { ensurePlanWeek, planFromTasks } from "./planWeek.ts";
import { archivedIds } from "./mainlines.ts";

// Slider positions run from low to high. PRD-New 4.1 gives 4/2/1 for
// ordinary work; use a twofold multiplier for high importance at each level.
export function expectedReward(importance: number, motivation: number): number {
  return Math.max(1, [4, 2, 1][motivation] * 2 ** importance);
}

export type NewTask = {
  joinToday?: boolean;
  rating?: Rating; title: string; category: Category; coins: number; target?: number; dueDate: string;
  cadence: NonNullable<PlannedItem["cadence"]> | "once"; frequency: number; weekdays?: number[];
};

export function frequentNames(data: AppData) {
  const names = new Map<string, {title:string; category:Category; count:number; latest:string}>();
  const closed = archivedIds(data);
  const seen = new Set<string>();
  for (const t of data.tasks) {
    if (t.status === "archived" || closed.has(t.id)) continue;
    const key = t.title.trim().toLowerCase();
    const series = t.id.startsWith("plan:") ? t.id.split(":")[1] : t.id;
    const row = names.get(key) ?? {title:t.title,category:t.category,count:0,latest:""};
    if (t.status === "done" || !seen.has(series)) row.count++;
    seen.add(series);
    if (t.createdAt >= row.latest) Object.assign(row,{latest:t.createdAt,category:t.category});
    names.set(key,row);
  }
  return [...names.values()].sort((a,b)=>b.count-a.count || b.latest.localeCompare(a.latest)).slice(0,8);
}

export function createTask(data: AppData, input: NewTask, date: string): AppData {
  const { category, rating, coins, target, dueDate, cadence, frequency, weekdays } = input;
  const title = input.title.trim();
  const id = crypto.randomUUID();
  let next: AppData;
  let occurrence: Task | undefined;
  if (cadence === "once") {
    occurrence = {
      id,title,category,coins,rating,target,dueDate,priority:rating?.importance === -1 ? 2 : rating?.importance === 1 ? 0 : 1,plannedWeek:weekStart(date),
      status:"open",createdAt:new Date().toISOString(),
      ...(target ? {kind:"none" as const,amount:1} : inferContribution(title,category)),
    };
    next = saveTask(data,occurrence,date);
  } else {
    if (!data.lines) throw new Error("主线不可用");
    const plan = structuredClone(data.lines.plan ?? planFromTasks(data,date));
    const items = plan.items[category];
    if (items.some(t=>t.title.trim()===title)) throw new Error("已有同名打卡任务");
    items.push({id,title,rating,priority:rating?.importance === -1 ? 2 : rating?.importance === 1 ? 0 : 1,frequency,cadence,coins,target,weekdays,until:dueDate});
    next = ensurePlanWeek({...data,lines:{...data.lines,plan}},plan,date,input.joinToday ? id : undefined);
    occurrence = next.tasks.find(t=>t.id.startsWith("plan:"+id+":"));
  }
  // Pin only this date, before a new candidate can displace today's tasks.
  if (!occurrence) return next;
  const key = taskNameKey(occurrence);
  const current = dailyTasks(data,date,data.lines?.plan);
  const ids = current.map(t=>t.id);
  if (input.joinToday && !current.some(t=>taskNameKey(t)===key)) {
    ids.push(occurrence.id);
  }
  return chooseDaily(next,date,ids);
}
