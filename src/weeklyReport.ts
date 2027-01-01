import { addDays, weekStart, type AppData } from "./domain.ts";
import { defaultNames, modes } from "./achievementNames.ts";

export function weeklyReport(data: AppData, date: string) {
  const start = weekStart(date);
  const days = Array.from({length:7}, (_,i) => ({date:addDays(start,i), tasks:0, coins:0}));
  const names = data.lines?.plan?.names ?? defaultNames;
  const lines = (data.lines?.order ?? modes).map(category => ({category, name:names[category], count:0}));
  const archives = new Map<string, typeof lines[number]>();
  for (const a of data.lines?.archives ?? []) {
    const line = {category:a.category, name:a.name, count:0};
    for (const id of a.taskIds) archives.set(id,line);
    lines.push(line);
  }
  for (const c of data.completions) {
    const day = days.find(d=>d.date===c.date);
    if (!day) continue;
    day.tasks++;
    const line = archives.get(c.taskId) ?? lines.find(l=>l.category===c.category)!;
    line.count++;
  }
  for (const r of data.rewards) {
    const day = days.find(d=>d.date===r.date);
    if (day) day.coins+=r.amount;
  }
  const tasks = days.reduce((n,d)=>n+d.tasks,0);
  const coins = days.reduce((n,d)=>n+d.coins,0);
  return {days,tasks,coins,active:days.filter(d=>d.tasks).length,lines:lines.filter((l,i)=>(i<3 && l.name)||l.count)};
}
