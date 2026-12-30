import type { Mainline } from "../domain.ts";
import type { checkinHistory } from "../checkinHistory.ts";

export function CheckinGraph({ history, category }: {
  history: ReturnType<typeof checkinHistory>;
  category: Mainline;
}) {
  const { dates, today } = history;
  const counts = history.counts[category];
  const months = dates.flatMap((date, i) => {
    if (i && !date.endsWith("-01")) return [];
    return [{ column: Math.floor(i / 7) + 1, label: Number(date.slice(5, 7)) + "月" }];
  });
  return (
    <div className="checkin-card">
      <div className="checkin-heading">
        <small>已打卡 <strong>{counts.size}</strong> 天</small>
      </div>
      <div className="checkin-months" aria-hidden="true">
        {months.map(({ column, label }, i) =>
          (months[i + 1]?.column ?? Infinity) - column >= 3 &&
          <span key={label} style={{ gridColumn: column }}>{label}</span>)}
      </div>
      <div className="checkin-grid" role="img" aria-label={`已打卡 ${counts.size} 天`}>
        {dates.map(date => {
          const count = counts.get(date) ?? 0;
          return <i key={date} data-level={Math.min(count, 3)} aria-current={date === today ? "date" : undefined}
            title={`${date} · 完成 ${count} 项`}/>;
        })}
      </div>
    </div>
  );
}
