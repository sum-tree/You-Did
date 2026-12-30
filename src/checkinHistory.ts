import { addDays, weekStart, type Completion } from "./domain.ts";

const weeks = 21;

export function checkinHistory(completions: Completion[], today: string) {
  const start = addDays(weekStart(today), -7 * (weeks - 1));
  const dates = Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i))
    .filter(date => date <= today);
  const counts = { job: new Map<string, number>(), course: new Map<string, number>(), speech: new Map<string, number>() };
  for (const { date, category } of completions) {
    if (date < start || date > today) continue;
    const days = counts[category];
    days.set(date, (days.get(date) ?? 0) + 1);
  }
  return { dates, counts, today };
}
