import { modes, type Plan } from "./achievementNames.ts";
import { weekStart, type AppData, type Task } from "./domain.ts";

export function ensurePlanWeek(data: AppData, plan: Plan, date: string): AppData {
  const week = weekStart(date);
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
    const existing = tasks.filter(t => t.category === category && t.title === item.title && t.plannedWeek === week && t.status !== "archived").length;
    for (let i = existing; i < item.frequency; i++) {
      const id = `plan:${item.id}:${week}:${i}`;
      if (tasks.some(t => t.id === id)) continue;
      const task: Task = { id, title: item.title, category, priority: item.priority, dueDate: "", plannedWeek: week, kind: "none", amount: 1, status: "open", createdAt: `${date}T12:00:00` };
      tasks.push(task); changed = true;
    }
  }
  return changed ? { ...data, tasks, planSchedule: true } : data;
}
