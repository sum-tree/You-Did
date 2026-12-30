import { ChevronDown, Lock } from "lucide-react";
import {
  addDays,
  canChangeMainline,
  mainlineFor,
  weekStart,
  stageWeeks,
} from "../domain.ts";
import type { AppData, Mainline } from "../domain.ts";
import { categoryIcon, Progress, shortDate } from "../components.tsx";
import { archivedIds, focusFirst } from "../mainlines.ts";
import type { Update } from "../useAppStore.ts";
import { defaultNames } from "../achievementNames.ts";

import { useAchievementOrder } from "../useAchievementOrder.ts";
import { checkinHistory } from "../checkinHistory.ts";
import { CheckinGraph } from "./CheckinGraphs.tsx";

const MAINLINES: Mainline[] = ["job", "course", "speech"];

export function AchievementPage({
  data,
  today,
  update,
  onMainline,
}: {
  data: AppData;
  today: string;
  update: Update;
  onMainline: (mode: Mainline) => void;
}) {
  const week = weekStart(today);
  const plan = data.lines?.plan;
  const closed = archivedIds(data);
  const current = data.completions.filter(c => !closed.has(c.taskId));
  const history = checkinHistory(current, today);
  const names = plan?.names ?? defaultNames;
  const { order, list, move, warning } = useAchievementOrder(data.lines?.order ?? MAINLINES, update);
  const mainline = plan?.focus ?? mainlineFor(data, week);
  const mainlineOpen = Boolean(plan) || canChangeMainline(data, today);
  return (
    <>
      <div className="week-row">
        <p className="week-range">
          本周 · {shortDate(week)} — {shortDate(addDays(week, 6))}
        </p>
        <label
          className={`mainline-chip ${mainlineOpen ? "" : "locked"}`}
          title={
            plan ? "选择本周重点，同优先级时优先安排" : mainlineOpen
              ? "本周主线：完成揾工任务前可更换"
              : "本周已完成揾工任务，主线已锁定"
          }
        >
          <span className="visually-hidden">本周重点</span>
          <select
            value={mainline}
            disabled={!mainlineOpen}
            onChange={(e) => { const focus = e.target.value as Mainline; if (plan) void update(p => ({ ...p, lines: { ...p.lines!, order: focusFirst(p.lines!.order, focus), plan: { ...p.lines!.plan!, focus } } })); else onMainline(focus); }}
          >
            {MAINLINES.map((mode) => (
              <option key={mode} value={mode}>
                {names[mode]}
              </option>
            ))}
          </select>
          {mainlineOpen ? <ChevronDown size={13} /> : <Lock size={12} />}
        </label>
      </div>
      <h2 className="section-title">本周成就</h2>
      {warning && <p role="status">{warning}</p>}
      <div ref={list} className="achievement-list">
      {order.map((mode, index) => {
        const stage = plan?.stages?.[mode];
        const progress = stage && stageWeeks(stage.start, stage.end, today);
        const completed = current.filter(c => c.week === week && c.category === mode);
        const items = plan?.items[mode] ?? [];
        return <section className={`goal-card achievement-line ${mode}`} key={mode}
          tabIndex={0} aria-label={names[mode]} aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
          title="长按拖动排序，或按 Alt + ↑ / ↓ 调整顺序"
          onContextMenu={e => e.preventDefault()}
          onKeyDown={e => {
            if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
              e.preventDefault();
              move(index, index + (e.key === "ArrowUp" ? -1 : 1));
            }
          }}>
          <div className="goal-heading">
            <span className="goal-icon">{categoryIcon(mode)}</span>
            <h3>{names[mode]}</h3>
            {mode === mainline && <span className="line-focus">本周重点</span>}
          </div>
          {stage && progress && <div className="stage-progress">
            {today >= stage.start && <>
            <div className="section-heading">
              <strong>{today > stage.end ? "阶段已结束" : `第 ${progress.current} 周`}</strong>
              <small>共 {progress.total} 周</small>
            </div>
            <Progress value={progress.current / progress.total * 100} label={names[mode] + "周次进度"}/>
            </>}
            <small>{stage.start.replaceAll("-", ".")} — {stage.end.replaceAll("-", ".")}</small>
          </div>}
          {completed.length > 0 && <p className="goal-note">本周已完成 {completed.length} 项{mode === "course" && names[mode] === defaultNames.course ? "作业" : "任务"}</p>}
          {items.length > 0 && <CheckinGraph history={history} category={mode}/>}
        </section>;
      })}
      </div>
    </>
  );
}
