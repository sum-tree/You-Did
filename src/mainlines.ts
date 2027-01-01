import { modes, parsePlan, validStage, type Plan, type PlannedItem, type Stage } from "./achievementNames.ts";
import { validRating, validDate, type AppData, type Mainline, type Task } from "./domain.ts";

export type Archive = {
  id: string;
  category: Mainline;
  name: string;
  stage?: Stage;
  items: PlannedItem[];
  closed: string;
  taskIds: string[];
  unfinished: string[];
};
export type Lines = {
  schema: 1;
  ids: Record<Mainline, string>;
  order: Mainline[];
  plan: Plan | null;
  archives: Archive[];
};

export function validOrder(value: unknown): value is Mainline[] {
  return Array.isArray(value) && value.length === modes.length && modes.every(m => value.includes(m));
}

export function newLines(plan: Plan | null = null, order = modes): Lines {
  return {
    schema: 1, plan, order: [...order], archives: [],
    ids: { job: crypto.randomUUID(), course: crypto.randomUUID(), speech: crypto.randomUUID() },
  };
}

function validItems(items: PlannedItem[]) {
  return Array.isArray(items) && new Set(items.map(i => i?.id)).size === items.length &&
    items.every(i => i && typeof i.id === "string" && !!i.id && i.id.length <= 75 &&
      typeof i.title === "string" && !!i.title.trim() && i.title.length <= 200 &&
      validRating(i.rating) &&
      (i.coins === undefined || (Number.isInteger(i.coins) && i.coins >= 1 && i.coins <= 20)) &&
      (i.target === undefined || (Number.isInteger(i.target) && i.target >= 2 && i.target <= 999)) &&
      (!i.until || validDate(i.until)) &&
      (i.cadence === undefined || ["fixed","weekly","monthly"].includes(i.cadence)) &&
      (i.cadence !== "fixed" || (Array.isArray(i.weekdays) && i.weekdays.length > 0 &&
        i.weekdays.every(day => Number.isInteger(day) && day >= 0 && day <= 6))) &&
      Number.isInteger(i.frequency) && i.frequency >= 1 && i.frequency <= 100 && [0,1,2].includes(i.priority));
}

export function validLines(lines: Lines, tasks: Task[]): boolean {
  if (!lines || lines.schema !== 1 || !lines.ids || !validOrder(lines.order) || !Array.isArray(lines.archives)) return false;
  const { plan } = lines;
  if (!plan && lines.archives.length) return false;
  if (plan !== null && (!plan || !parsePlan(JSON.stringify(plan)) ||
    !modes.every(m => validItems(plan.items[m]) &&
      (plan.stages?.[m] === undefined || validStage(plan.stages[m]!))))) return false;
  const ids = modes.map(m => lines.ids[m]);
  const byId = new Map(tasks.map(t => [t.id, t]));
  const assigned = new Set<string>();
  for (const entry of lines.archives) {
    if (!entry || !modes.includes(entry.category) || typeof entry.name !== "string" || !entry.name.trim() ||
        !validDate(entry.closed) || (entry.stage !== undefined && !validStage(entry.stage)) ||
        !validItems(entry.items) || !Array.isArray(entry.taskIds) || !Array.isArray(entry.unfinished)) return false;
    ids.push(entry.id);
    const owned = new Set(entry.taskIds);
    for (const id of entry.taskIds) {
      const task = byId.get(id);
      if (!task || task.category !== entry.category || task.status === "open" || assigned.has(id)) return false;
      assigned.add(id);
    }
    if (entry.unfinished.some(id => !owned.has(id) || byId.get(id)?.status !== "archived")) return false;
  }
  return ids.every(id => typeof id === "string" && !!id.trim()) && new Set(ids).size === ids.length;
}

// Keep original task IDs, completions and ledger entries intact. Closed lines
// own an immutable set of task IDs. All other tasks belong to their active slot.
export function archivedIds(data: AppData) {
  return new Set(data.lines?.archives.flatMap(a => a.taskIds) ?? []);
}
export function archiveDetails(data: AppData, id: string) {
  const archive = data.lines?.archives.find(a => a.id === id);
  if (!archive) return null;
  const ids = new Set(archive.taskIds);
  return { archive, tasks: data.tasks.filter(t => ids.has(t.id)),
    completions: data.completions.filter(c => ids.has(c.taskId)) };
}

export function lineNameTaken(plan: Plan | null | undefined, mode: Mainline, name: string) {
  const key = (value:string) => value.normalize("NFKC").trim().replace(/\s+/g," ").toLowerCase();
  return !!plan && !!name.trim() && modes.some(m=>m!==mode && key(plan.names[m])===key(name));
}

export function replaceLine(data: AppData, category: Mainline, today: string,
  next: { name: string; stage?: Stage; carry: boolean }): AppData {
  const lines = data.lines;
  const plan = lines?.plan;
  if (!lines || !plan || lineNameTaken(plan,category,next.name) || !validDate(today) || !next.name.trim() || next.name.length > 40 ||
      (next.stage && !validStage(next.stage))) throw new Error("主线名称或日期无效");
  const previous = archivedIds(data);
  const owned = data.tasks.filter(t => t.category === category && !previous.has(t.id));
  const unfinished = new Set(owned.filter(t => t.status === "open").map(t => t.id));
  const archive: Archive = {
    id: lines.ids[category], category, name: plan.names[category], stage: plan.stages?.[category],
    items: structuredClone(plan.items[category]), closed: today,
    taskIds: owned.map(t => t.id), unfinished: [...unfinished],
  };
  const items = next.carry ? archive.items.map(({until: _oldDeadline, ...i}) => ({...i, id: crypto.randomUUID()})) : [];
  const stages = { ...plan.stages };
  if (next.stage) stages[category] = { ...next.stage };
  else delete stages[category];
  return {
    ...data,
    lines: { ...lines, ids: { ...lines.ids, [category]: crypto.randomUUID() },
      archives: [archive, ...lines.archives],
      plan: { ...plan, names: { ...plan.names, [category]: next.name.trim() }, stages,
        items: { ...plan.items, [category]: items } } },
    tasks: data.tasks.map(t => unfinished.has(t.id) ? { ...t, status: "archived" } : t),
    daily: Object.fromEntries(Object.entries(data.daily).map(([day, ids]) =>
      [day, day < today ? ids : ids.filter(id => !unfinished.has(id))])),
  };
}

export function createLine(data: AppData, mode: Mainline, name: string, stage?: Stage, focus = false): AppData {
  const lines = data.lines;
  const plan = lines?.plan;
  if (!lines || !plan || lineNameTaken(plan,mode,name) || plan.names[mode] || !name.trim() || (stage && !validStage(stage))) {
    throw new Error("主线信息无效");
  }
  const first = focus || !modes.some(m=>plan.names[m]);
  return {...data, lines:{...lines, order:first ? focusFirst(lines.order,mode) : lines.order,
    plan:{...plan, focus:first ? mode : plan.focus, names:{...plan.names,[mode]:name.trim()},
      stages:stage ? {...plan.stages,[mode]:stage} : plan.stages}}};
}

export function focusFirst(order: Mainline[], focus: Mainline): Mainline[] {
  return [focus, ...order.filter(m => m !== focus)];
}

export function deleteArchive(data: AppData, id: string): AppData {
  const lines = data.lines;
  const entry = lines?.archives.find(a => a.id === id);
  if (!lines || !entry) return data;
  const ids = new Set(entry.taskIds);
  const weeks = new Set(data.completions.filter(c => ids.has(c.taskId)).map(c => c.week));
  return {
    ...data,
    lines: { ...lines, archives: lines.archives.filter(a => a.id !== id) },
    tasks: data.tasks.filter(t => !ids.has(t.id)),
    completions: data.completions.filter(c => !ids.has(c.taskId)),
    daily: Object.fromEntries(Object.entries(data.daily).map(([date, list]) =>
      [date, list.filter(taskId => !ids.has(taskId))])),
    rewards: data.rewards.map(r => {
      // Keep earned coins without retaining task names or links to deleted records.
      if (r.id.startsWith("task:") && ids.has(r.id.slice(5))) {
        return { ...r, id: "retained:" + crypto.randomUUID(), label: "已删除主线的任务奖励" };
      }
      // Preserve weekly IDs so these awards cannot be granted a second time.
      if (/^(goal|bonus):/.test(r.id) && weeks.has(r.week) && r.id.split(":")[2] === entry.category) {
        return { ...r, retained: true as const };
      }
      return r;
    }),
  };
}
