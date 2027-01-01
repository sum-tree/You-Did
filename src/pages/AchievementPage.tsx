import { ChartColumn } from "lucide-react";
import {
  mainlineFor,
  weekStart,
  stageWeeks,
} from "../domain.ts";
import type { AppData, Mainline } from "../domain.ts";
import { categoryIcon, Progress } from "../components.tsx";
import { archivedIds } from "../mainlines.ts";
import type { Update } from "../useAppStore.ts";
import { defaultNames } from "../achievementNames.ts";

import { useAchievementOrder } from "../useAchievementOrder.ts";
import { checkinHistory } from "../checkinHistory.ts";
import { CheckinGraph } from "./CheckinGraphs.tsx";

const MAINLINES: Mainline[] = ["job", "course", "speech"];

export function AchievementPage({
  data,
  today,
  update, onWeekly,
}: {
  data: AppData;
  today: string;
  update: Update; onWeekly: () => void;
}) {
  const week = weekStart(today);
  const plan = data.lines?.plan;
  const closed = archivedIds(data);
  const current = data.completions.filter(c => !closed.has(c.taskId));
  const history = checkinHistory(current, today);
  const names = plan?.names ?? defaultNames;
  const { order, list, move, warning } = useAchievementOrder((data.lines?.order ?? MAINLINES).filter(m=>names[m]), update);
  const mainline = plan?.focus ?? mainlineFor(data, week);
  return (
    <>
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
            {mode === mainline && <span className="line-focus">重点</span>}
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
      {order.length>0 && <button className="week-launch" aria-label="周总结" title="周总结" onClick={onWeekly}><ChartColumn size={22}/></button>}
    </>
  );
}
