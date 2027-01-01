import { taskNameKey as nameKey, dailyTasks, chooseDaily, eligibleForDay, moveTasksToCurrentWeek, type AppData, type Task } from "./domain.ts";
import { modes, type PlannedItem } from "./achievementNames.ts";
import { weekStart, generatedSeries, inferContribution } from "./domain.ts";
import { ensurePlanWeek, planFromTasks } from "./planWeek.ts";
import type { NewTask } from "./taskCreation.ts";


export function todoRows(data: AppData, date: string) {
  const selected = new Set(dailyTasks(data, date, data.lines?.plan).map(t => t.id));
  const rows = new Map<string, {task: Task; selected: boolean}>();
  for (const task of data.tasks) {
    if (task.status !== "open") continue;
    const key = nameKey(task);
    const prev = rows.get(key);
    const active = selected.has(task.id);
    // Prefer the actual selection, then an eligible copy with the nearest deadline.
    if (!prev || (active && !prev.selected) || (!active && !prev.selected &&
      (eligibleForDay(task,date) !== eligibleForDay(prev.task,date)
        ? eligibleForDay(task,date)
        : (task.dueDate || "9999") < (prev.task.dueDate || "9999")))) {
      rows.set(key, {task, selected: active});
    }
  }
  return [...rows.values()];
}

// A completed or off-day habit has no open occurrence. Use a view-only
// task for editing its plan without modifying historical completion records.
function planRow(item: PlannedItem, category: Task["category"], date: string): Task {
  return {id:"plan:"+item.id+":template", category, title:item.title, kind:"none", amount:1,
    priority:item.priority, status:"open", plannedWeek:weekStart(date), createdAt:date+"T12:00:00",
    dueDate:item.until??"", target:item.target, coins:item.coins, rating:item.rating};
}

export function taskGroups(data: AppData, date: string) {
  const open = todoRows(data,date);
  const rows = open.map(row=>({...row, recurring:!!generatedSeries(row.task)||row.task.id.startsWith("plan:"), complete:false, available:true}));
  const plan = data.lines?.plan;
  const week = weekStart(date);
  if (plan) for (const category of modes) for (const item of plan.items[category]) {
    const start = item.cadence==="monthly" ? date.slice(0,7)+"-01" : item.cadence==="fixed" ? date : week;
    const prefix = "plan:"+item.id+":";
    const count = data.completions.filter(c=>c.date>=start && c.date<=date && c.taskId.startsWith(prefix)).length;
    const complete = count >= (item.cadence==="fixed" ? 1 : item.frequency);
    const row = rows.find(r=>r.task.id.startsWith(prefix));
    if (row) {
      if (complete && !row.selected) {row.complete=true;row.available=false}
      continue;
    }
    const stage = plan.stages?.[category];
    const available = !!stage && date < stage.start && !complete &&
      ensurePlanWeek(data,plan,date,item.id).tasks.some(t=>t.status==="open" && t.id.startsWith(prefix));
    const task = planRow(item,category,date);
    if (!rows.some(r=>nameKey(r.task)===nameKey(task)))
      rows.push({task,selected:false,recurring:true,complete,available});
  }
  return [rows.filter(r=>r.recurring).sort((a,b)=>Number(a.complete)-Number(b.complete)),rows.filter(r=>!r.recurring)];
}

export function toggleTodo(data: AppData, date: string, id: string): AppData {
  const plan = data.lines?.plan;
  if (plan && id.endsWith(":template")) {
    const row = taskGroups(data,date)[0].find(r=>r.task.id===id && r.available);
    if (!row) return data;
    const prefix = id.slice(0,-"template".length);
    const next = ensurePlanWeek(data,plan,date,prefix.slice(5,-1));
    const occurrence = next.tasks.find(t=>t.status==="open" && t.id.startsWith(prefix));
    return occurrence ? toggleTodo(next,date,occurrence.id) : data;
  }
  const task = data.tasks.find(t => t.id === id && t.status === "open");
  if (!task) return data;
  const current = dailyTasks(data, date, data.lines?.plan);
  const remaining = current.filter(t => nameKey(t) !== nameKey(task)).map(t => t.id);
  if (remaining.length !== current.length) return chooseDaily(data, date, remaining);
  const next = eligibleForDay(task, date) ? data : moveTasksToCurrentWeek(data, [id], date);
  return chooseDaily(next, date, [...remaining, id]);
}


export function planForTask(data: AppData, task: Task) {
  return data.lines?.plan?.items[task.category].find(item =>
    task.id.startsWith("plan:"+item.id+":") || (generatedSeries(task) && task.title===item.title));
}

// Only a series' open copies are replaced. Completed IDs remain attached to
// the old ledger and count towards this period when the series is edited.
export function changeTodo(data: AppData, date: string, id: string, edit?: NewTask): AppData {
  const old = data.tasks.find(t=>t.id===id && t.status==="open") ??
    (id.endsWith(":template") ? taskGroups(data,date)[0].find(r=>r.task.id===id)?.task : undefined);
  if (!old || !data.lines) return data;
  const series = generatedSeries(old);
  const plan = structuredClone(data.lines.plan ?? (series ? planFromTasks(data,date) : null));
  const item = planForTask({...data,lines:{...data.lines,plan}},old);
  const affected = new Set(data.tasks.filter(t=>t.status==="open" && (
    t.id===id || (item && t.id.startsWith("plan:"+item.id+":")) ||
    (series && generatedSeries(t)===series)
  )).map(t=>t.id));
  if (item && plan) plan.items[old.category] = plan.items[old.category].filter(i=>i.id!==item.id);
  let next: AppData = {...data,lines:{...data.lines,plan},tasks:data.tasks.filter(t=>!affected.has(t.id))};
  let replacement: Task | undefined;
  if (edit) {
    const {category,coins,rating,target,cadence,weekdays,frequency}=edit;
    const title=edit.title.trim();
    const priority = rating?.importance === -1 ? 2 : rating?.importance === 1 ? 0 : 1;
    if (cadence==="once") {
      const contribution = old.category===category && old.title===title && !item && !series
        ? {kind:old.kind,amount:old.amount}
        : target ? {kind:"none" as const,amount:1} : inferContribution(title,category);
      replacement={...old,...contribution,id:item||series?crypto.randomUUID():id,
        title,category,priority,coins,rating,target,dueDate:edit.dueDate};
      next.tasks.push(replacement);
    } else {
      const schedule=plan ?? planFromTasks(next,date);
      const seriesId=item?.id ?? crypto.randomUUID();
      schedule.items[category].push({id:seriesId,title,priority,frequency,cadence,weekdays,coins,rating,target});
      next=ensurePlanWeek({...next,lines:{...data.lines,plan:schedule}},schedule,date,dailyTasks(data,date).some(t=>affected.has(t.id)) ? seriesId : undefined);
      replacement=next.tasks.find(t=>t.status==="open" && t.id.startsWith("plan:"+seriesId+":"));
      if (replacement) {
        replacement.offered=old.offered;
        replacement.progress=old.progress;
        replacement.steps=old.steps;
      } else if (old.progress) {
        throw new Error("请先完成当前打卡再调整打卡日");
      }
    }
  }
  const updated = replacement?.id;
  next.daily=Object.fromEntries(Object.entries(data.daily).map(([day,ids])=>[
    day,[...new Set(ids.flatMap(key=>affected.has(key) ? (updated ? [updated] : []) : [key]))]
  ]));
  return next;
}
