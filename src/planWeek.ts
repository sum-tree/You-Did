import { archivedIds } from "./mainlines.ts";
import { defaultNames, modes, type Plan } from "./achievementNames.ts";
import { isGenerated, mainlineFor, weekStart, type AppData, type Task } from "./domain.ts";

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

export function ensurePlanWeek(data: AppData, plan: Plan, date: string): AppData {
  const week = weekStart(date);
  const closed = archivedIds(data);
  const tasks = data.tasks.map(t => {
    if (t.id.startsWith("plan:") && t.plannedWeek < week && t.status === "open") return { ...t, status: "archived" as const };
    if (t.id.startsWith("plan:") && t.status === "open") {
      const item = plan.items[t.category].find(i => t.id.startsWith(`plan:${i.id}:`));
      if (!item) return { ...t, status: "archived" as const };
      if (item && (t.title !== item.title || t.priority !== item.priority)) return { ...t, title: item.title, priority: item.priority };
    }
    return t;
  });
  let changed = !data.planSchedule || tasks.some((t, i) => t !== data.tasks[i]);
  for (const category of modes) for (const item of plan.items[category]) {
    const stage = plan.stages?.[category];
    if (stage && (date < stage.start || date > stage.end)) continue;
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
