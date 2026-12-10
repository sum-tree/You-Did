import { useSyncExternalStore } from "react";
import type { Mainline } from "./domain.ts";

export const modes: Mainline[] = ["job", "course", "speech"];
export type PlannedItem = { id: string; title: string; frequency: number; priority: 0 | 1 | 2 };
export type Plan = { names: Record<Mainline, string>; items: Record<Mainline, PlannedItem[]>; focus: Mainline };
const key = "you-did:achievement-names";
const event = "you-did:achievement-names-changed";
export const defaultNames = { job: "香港揾工", course: "课程作业", speech: "大胆说口语" };
const read = () => { try { return localStorage.getItem(key) ?? ""; } catch { return ""; } };
const subscribe = (notify: () => void) => {
  window.addEventListener(event, notify);
  window.addEventListener("storage", notify);
  return () => { window.removeEventListener(event, notify); window.removeEventListener("storage", notify); };
};
export function parsePlan(raw: string): Plan | null {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length === 3 && parsed.every(n => typeof n === "string" && n.trim()))
      return { names: { job: parsed[0], course: parsed[1], speech: parsed[2] }, items: { job: [], course: [], speech: [] }, focus: "job" };
    const p = parsed as Plan;
    if (p && p.names && p.items && modes.includes(p.focus) && modes.every(m => typeof p.names[m] === "string" && p.names[m].trim() && Array.isArray(p.items[m]) && p.items[m].every(t => typeof t.id === "string" && typeof t.title === "string" && Number.isInteger(t.frequency) && t.frequency >= 1 && t.frequency <= 100 && (t.priority === undefined || [0, 1, 2].includes(t.priority)))))
      return { ...p, items: Object.fromEntries(modes.map(m => [m, p.items[m].map(t => ({ ...t, priority: t.priority ?? 1 }))])) as Plan["items"] };
  } catch { /* Older versions stored just three names. */ }
  return null;
}
export function readPlan(): Plan | null { return parsePlan(read()); }
export function usePlan(): Plan | null {
  const raw = useSyncExternalStore(subscribe, read, () => "");
  return parsePlan(raw);
}
export function savePlan(plan: Plan): boolean {
  try { localStorage.setItem(key, JSON.stringify(plan)); window.dispatchEvent(new Event(event)); return true; }
  catch { return false; }
}
