import { validDate, type Mainline, type Rating } from "./domain.ts";

export const modes: Mainline[] = ["job", "course", "speech"];
export type PlannedItem = {
  id: string;
  title: string;
  frequency: number;
  priority: 0 | 1 | 2;
  cadence?: "fixed" | "weekly" | "monthly";
  weekdays?: number[];
  until?: string;
  target?: number;
  coins?: number;
  rating?: Rating;
};
export type Stage = { start: string; end: string };
export function validStage(stage: Stage) {
  return !!stage && validDate(stage.start) && validDate(stage.end) && stage.start <= stage.end;
}
export type Plan = { stages?: Partial<Record<Mainline, Stage>>; names: Record<Mainline, string>; items: Record<Mainline, PlannedItem[]>; focus: Mainline };
export const defaultNames = { job: "香港揾工", course: "课程作业", speech: "大胆说口语" };
export function parsePlan(raw: string): Plan | null {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length === 3 && parsed.every(n => typeof n === "string" && n.trim()))
      return { names: { job: parsed[0], course: parsed[1], speech: parsed[2] }, items: { job: [], course: [], speech: [] }, focus: "job" };
    const p = parsed as Plan;
    if (p && p.names && p.items && modes.includes(p.focus) && modes.every(m => typeof p.names[m] === "string" && (p.names[m].trim() || (p.names[m] === "" && !p.stages?.[m] && p.items[m]?.length === 0)) && Array.isArray(p.items[m]) && p.items[m].every(t => typeof t.id === "string" && typeof t.title === "string" && Number.isInteger(t.frequency) && t.frequency >= 1 && t.frequency <= 100 && (t.priority === undefined || [0, 1, 2].includes(t.priority)))))
      {
        const stages: Plan["stages"] = {};
        for (const mode of modes) {
          const stage = p.stages?.[mode];
          if (stage && validStage(stage)) stages[mode] = stage;
        }
        return { ...p, stages, items: Object.fromEntries(modes.map(m =>
          [m, p.items[m].map(t => ({ ...t, priority: t.priority ?? 1 }))]
        )) as Plan["items"] };
      }
  } catch { /* Older versions stored just three names. */ }
  return null;
}
