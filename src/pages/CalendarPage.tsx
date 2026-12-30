import { useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  addDays,
  calendarDayItems,
  dateObject,
  localDate,
  weekStart,
} from "../domain.ts";
import type { AppData } from "../domain.ts";
import { longDate } from "../components.tsx";

export function CalendarPage({
  data,
  today,
  month,
  setMonth,
  selectedDate,
  setSelectedDate,
  showAllTasks,
  setShowAllTasks,
  openDay,
}: {
  data: AppData;
  today: string;
  month: string;
  setMonth: (month: string) => void;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  showAllTasks: boolean;
  setShowAllTasks: (value: boolean) => void;
  openDay: (date: string) => void;
}) {
  const firstOfMonth = `${month.slice(0, 7)}-01`;
  const shiftMonth = (amount: number) => {
    const d = dateObject(firstOfMonth);
    d.setMonth(d.getMonth() + amount, 1);
    setMonth(localDate(d));
  };

  const schedule = data.lines?.plan;
  const itemsByDate = useMemo(
    () => calendarDayItems(data, today, showAllTasks, schedule),
    [data, today, showAllTasks, schedule],
  );

  return (
    <section className="calendar-card">
      <div className="month-heading">
        <button
          className="icon-button"
          aria-label="上个月"
          onClick={() => shiftMonth(-1)}
        >
          <ChevronLeft size={20} />
        </button>
        <h2>
          {dateObject(firstOfMonth).toLocaleDateString("zh-CN", {
            year: "numeric",
            month: "long",
          })}
        </h2>
        <button
          className="icon-button"
          aria-label="下个月"
          onClick={() => shiftMonth(1)}
        >
          <ChevronRight size={20} />
        </button>
      </div>
      <div className="calendar-weekdays">
        {"一二三四五六日".split("").map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="calendar-grid">
        {Array.from({ length: 42 }, (_, i) =>
          addDays(weekStart(firstOfMonth), i),
        ).map((date) => {
          const items = itemsByDate.get(date) ?? [];
          const count = items.length;
          // Narrowed by one row height: 4 rows max per cell.
          // If > 4 items, show first 3 items and display +N on the bottom-most row.
          const hasOverflow = count > 4;
          const displayItems = hasOverflow ? items.slice(0, 3) : items;
          const moreCount = hasOverflow ? count - 3 : 0;

          return (
            <button
              key={date}
              aria-label={`${longDate(date)}${date === today ? "，今天" : ""}，${count ? `${count}项任务事项` : "无事项"}`}
              aria-pressed={selectedDate === date}
              className={`calendar-day-btn ${date < today ? "is-past" : ""} ${date.slice(0, 7) !== month.slice(0, 7) ? "other-month" : ""} ${date === today ? "today" : ""} ${date === selectedDate ? "selected" : ""}`}
              onClick={() => {
                setSelectedDate(date);
                openDay(date);
              }}
            >
              <div className="cal-day-header">
                <span className="cal-day-num">{dateObject(date).getDate()}</span>
              </div>
              {count > 0 && (
                <div className="cal-day-pills">
                  {displayItems.map((item) => (
                    <span
                      key={item.id}
                      className={`cal-task-pill ${item.kind} ${item.done ? "done" : ""}`}
                      title={item.title}
                    >
                      {item.title}
                    </span>
                  ))}
                  {moreCount > 0 && (
                    <span className="cal-task-pill cal-more-pill">
                      +{moreCount}
                    </span>
                  )}
                </div>
              )}
            </button>
          );
        })}
      </div>
      <div className="calendar-footer">
        <div
          className="cal-view-switch"
          role="group"
          aria-label="日历显示模式"
        >
          <button
            type="button"
            aria-pressed={!showAllTasks}
            className={!showAllTasks ? "active" : ""}
            onClick={() => setShowAllTasks(false)}
          >
            仅日历事项
          </button>
          <button
            type="button"
            aria-pressed={showAllTasks}
            className={showAllTasks ? "active" : ""}
            onClick={() => setShowAllTasks(true)}
          >
            显示全部任务
          </button>
        </div>
        <button
          type="button"
          className="text-button calendar-today"
          onClick={() => {
            setMonth(`${today.slice(0, 7)}-01`);
            setSelectedDate(today);
          }}
        >
          回到今天
        </button>
      </div>
    </section>
  );
}
