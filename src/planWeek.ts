import { archivedIds } from "./mainlines.ts";
import { defaultNames, modes, type Plan } from "./achievementNames.ts";
import { dateObject, isGenerated, mainlineFor, weekStart, type AppData, type Task } from "./domain.ts";

// Older installations may only have weekly task copies, with no saved plan.
export function planFromTasks(data: AppData, date: string): Plan {
  const week = weekStart(date);
  const items: Plan["items"] = { job: [], course: [], speech: [] };
  for (const task of data.tasks) {
    if (task.plannedWeek !== week || task.status === "archived") continue;
    const id = /^plan:(.+):\d{4}-\d{2}-\d{2}:\d+$/.exec(task.id)?.[1];
    if (!id && !isGenerated(task)) continue;
    const list = items[task.category];
    const existing = list.find(i => id ? i.id === id : i.title === task.title);
    if (existing) existing.frequency = Math.min(100, existing.frequency + 1);
    else list.push({ id: id ?? crypto.randomUUID(), title: task.title, frequency: 1, priority: task.priority });
  }
  return { names: { ...defaultNames }, items, focus: mainlineFor(data, week) };
}

export function ensurePlanWeek(data: AppData, plan: Plan, date: string, manualId?: string): AppData {
  const week = weekStart(date);
  const closed = archivedIds(data);
  // New schedules expose only one occurrence at a time. Legacy weekly copies
  // still use their original IDs, including any that were already completed.
  const scheduled = new Map<string, Task>();
  for (const category of modes) for (const item of plan.items[category]) {
    if (!item.cadence) continue;
    const stage = plan.stages?.[category];
    if ((stage && date > stage.end) || (item.until && date > item.until)) continue;
    if (item.cadence === "fixed" && !item.weekdays?.includes(dateObject(date).getDay())) continue;
    const start = item.cadence === "monthly" ? date.slice(0,7)+"-01" : item.cadence === "fixed" ? date : week;
    const prefix = "plan:" + item.id + ":";
    const completed = data.completions.filter(c => c.taskId.startsWith(prefix) && c.date >= start && c.date <= date);
    if (completed.some(c => c.date === date) || completed.length >= item.frequency) continue;
    const active = data.tasks.find(t => t.id.startsWith(prefix) && t.status === "open" && t.createdAt.slice(0,10) >= start);
    if (stage && date < stage.start && !active && manualId !== item.id) continue;
    const id = active?.id ?? prefix + date + ":0";
    if (!active && data.tasks.some(t => t.id === id)) continue;
    scheduled.set(id, active ?? {
      id, category, title:item.title, priority:item.priority, dueDate:item.until ?? "", plannedWeek:week,
      kind:"none", amount:1, status:"open", createdAt:date+"T12:00:00", coins:item.coins, rating:item.rating, target:item.target
    });
  }
  const tasks = data.tasks.map(t => {
    if (scheduled.delete(t.id)) {
      const item = plan.items[t.category].find(i => t.id.startsWith("plan:"+i.id+":"));
      if (!item) return t;
      return t.title === item.title && t.priority === item.priority ? t : {...t,title:item.title,priority:item.priority};
    }
    if (t.id.startsWith("plan:") && t.plannedWeek < week && t.status === "open") return { ...t, status: "archived" as const };
    if (t.id.startsWith("plan:") && t.status === "open") {
      const item = plan.items[t.category].find(i => t.id.startsWith(`plan:${i.id}:`));
      if (!item || item.cadence) return { ...t, status: "archived" as const };
      if (item && (t.title !== item.title || t.priority !== item.priority)) return { ...t, title: item.title, priority: item.priority };
    }
    return t;
  });
  tasks.push(...scheduled.values());
  let changed = !data.planSchedule || tasks.some((t, i) => t !== data.tasks[i]);
  for (const category of modes) for (const item of plan.items[category]) {
    if (item.cadence) continue;
    const stage = plan.stages?.[category];
    if (stage && ((date < stage.start && manualId !== item.id) || date > stage.end)) continue;
    const existing = tasks.filter(t => !closed.has(t.id) && t.category === category &&
      (t.id.startsWith(`plan:${item.id}:`) || (t.id.startsWith("auto:") && t.title === item.title)) &&
      t.plannedWeek === week && t.status !== "archived").length;
    for (let i = existing; i < item.frequency; i++) {
      const id = `plan:${item.id}:${week}:${i}`;
      if (tasks.some(t => t.id === id)) continue;
      const task: Task = { id, title: item.title, category, priority: item.priority, dueDate: "", plannedWeek: week, kind: "none", amount: 1, status: "open", createdAt: `${date}T12:00:00` };
      tasks.push(task); changed = true;
    }
  }
  return changed ? { ...data, tasks, planSchedule: true } : data;
}
