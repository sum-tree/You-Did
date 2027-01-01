import { createLine } from "./mainlines.ts";
import { WeeklyReport } from "./pages/WeeklyReport.tsx";
import { RewardFlight } from "./RewardFlight.tsx";
import { changeTodo } from "./todo.ts";
import { TaskComposer } from "./TaskComposer.tsx";
import { createTask } from "./taskCreation.ts";
import { useEffect, useState } from "react";
import {
  CalendarDays,
  Check,
  ListTodo,
  Plus,
  Settings,
  Trophy,
} from "lucide-react";
import {
  balance,
  chooseDaily,
  completeTask,
  dailyTasks,
  getStepEncouragement,
  localDate,
  monthBalance,
  saveTask,
  toggleInterviewStep,
  uncompleteTask,
} from "./domain.ts";
import type { CalendarEvent, Task } from "./domain.ts";
import { download, EventForm, KalamiIcon, Modal, TaskForm } from "./components.tsx";
import { useAppStore, useDraft } from "./useAppStore.ts";
import {
  DaySheet,
  InterviewSplitSheet,
  SettingsSheet,
  TaskMenuSheet,
} from "./sheets.tsx";
import type { SyncNotice } from "./sheets.tsx";
import { AchievementPage } from "./pages/AchievementPage.tsx";
import { CalendarPage } from "./pages/CalendarPage.tsx";
import { DailyPage } from "./pages/DailyPage.tsx";
import { PoolPage } from "./pages/PoolPage.tsx";
import { KalamiPage } from "./pages/KalamiPage.tsx";

// Bottom navigation tabs: 成就, 每日, 日历, 卡拉米; pool (待办) lives under daily.
type Page = "achievement" | "daily" | "calendar" | "kalami" | "pool" | "weekly";

export default function App() {
  const [settings, setSettings] = useState(false);
  const app = useAppStore(() => setSettings(true));
  const [flight, setFlight] = useState(0);
  const { snapshot, data, today, update, setToast } = app;
  const schedule = data.lines?.plan;
  const [page, setPage] = useState<Page>("daily");
  const [tutorial, setTutorial] = useState(() => {
    try {
      const progress = localStorage.getItem("you-did:tutorial-seen");
      if (app.blocked || data.tasks.length || progress === "yes") return false;
      if (progress === "adding") return "adding";
      return snapshot.current.raw === null && !localStorage.getItem("you-did:achievement-names");
    } catch { return false; }
  });
  const hint = !!tutorial && page === "daily" && !app.blocked && !data.tasks.length;
  function dismissHint() {
    setTutorial(false);
    try { localStorage.setItem("you-did:tutorial-seen", "yes"); } catch { /* Session only. */ }
  }
  const [taskForm, setTaskForm, taskFormBase] = useDraft<Task | "new" | null>(
    snapshot,
    tutorial === "adding" ? "new" : null,
  );
  const [taskMenu, setTaskMenu, taskMenuBase] = useDraft<Task | null>(
    snapshot,
    null,
  );
  const [eventForm, setEventForm, eventFormBase] = useDraft<
    CalendarEvent | "new" | null
  >(snapshot, null);
  const [daySheet, setDaySheet, daySheetBase] = useDraft<string | null>(
    snapshot,
    null,
  );
  const [splitTask, setSplitTask, splitTaskBase] = useDraft<Task | null>(
    snapshot,
    null,
  );
  const [month, setMonth] = useState(() => `${localDate().slice(0, 7)}-01`);
  const [selectedDate, setSelectedDate] = useState(localDate);
  const [showAllCalendarTasks, setShowAllCalendarTasks] = useState(false);
  async function finish(task: Task) {
    if (!app.canChange()) return;
    const date = localDate();
    app.setToday(date);
    const base = snapshot.current;
    if (task.status === "done") {
      const isToday = data.completions.some(
        (item) => item.taskId === task.id && item.date === date,
      );
      if (!isToday) {
        setToast("只能撤销今天完成的任务。");
        return;
      }
      const result = await update((previous) => {
        const undone = uncompleteTask(previous, task.id, date);
        const currentDaily = undone.daily[date];
        if (!currentDaily) return undone;
        const nextDaily = currentDaily.includes(task.id)
          ? currentDaily
          : [task.id, ...currentDaily];
        return {
          ...undone,
          daily: {
            ...undone.daily,
            [date]: nextDaily,
          },
        };
      }, base);
      if (!result) return;
      const taken = balance(base.data) - balance(result.snapshot.data);
      setFlight(0);
      setToast(`已撤销完成，收回${taken}卡拉米。`);
      return;
    }
    if (task.status === "open" && task.steps && task.steps.length > 0) {
      const allDone = task.steps.every((s) => s.done);
      if (!allDone) {
        setToast("请在细分子菜单中按顺序完成各准备步骤～");
        return;
      }
    }
    const result = await update(
      (previous) => completeTask(previous, task.id, date),
      base,
    );
    if (!result) return;
    const earned = balance(result.snapshot.data) - balance(base.data);
    if (task.target && !result.snapshot.data.completions.some(c => c.taskId === task.id)) {
      setToast("已记录一次打卡");
      return;
    }
    if (earned > 0) setFlight(n => n + 1);
    setToast(earned > 0 ? "" : "任务已完成");
  }
  async function toggleStep(task: Task, stepId: string) {
    if (!app.canChange()) return;
    const date = localDate();
    app.setToday(date);
    const base = snapshot.current;
    const targetStep = task.steps?.find((s) => s.id === stepId);
    const willBeDone = targetStep ? !targetStep.done : false;

    const result = await update(
      (previous) => toggleInterviewStep(previous, task.id, stepId, date),
      base,
    );
    if (!result) return;
    const earned = balance(result.snapshot.data) - balance(base.data);
    if (earned > 0) {
      setToast("");
      setFlight(n => n + 1);
    } else if (willBeDone && targetStep) {
      setToast(getStepEncouragement(targetStep.title));
    }
  }
  async function commitTask(
    task: Task,
    todaySelected: boolean,
    addToCalendar?: boolean,
  ) {
    if (!app.canChange()) return;
    const date = localDate();
    const result = await update((previous) => {
      let next = saveTask(previous, task, date);
      if (todaySelected) {
        next = chooseDaily(next, date, [
          ...dailyTasks(previous, date, schedule).map((item) => item.id),
          task.id,
        ]);
      }
      if (addToCalendar && task.dueDate) {
        const exists = next.events.some(
          (e) => e.date === task.dueDate && e.title === task.title,
        );
        if (!exists) {
          next = {
            ...next,
            events: [
              ...next.events,
              {
                id: crypto.randomUUID(),
                title: task.title,
                date: task.dueDate,
                time: "",
                kind: task.kind === "interview" ? "interview" : "deadline",
                note: "",
              },
            ],
          };
        }
      }
      return next;
    }, taskFormBase.current);
    if (!result) return;
    setTaskForm(null);
    setToast(
      addToCalendar && task.dueDate
        ? "任务已保存，并已加入日历提醒。"
        : "任务已保存，小小的一步也很棒。",
    );
  }
  const pendingBackup = app.pendingBackup;
  const sync: SyncNotice = {
    notice: app.saveIssue,
    exportPending: pendingBackup
      ? () =>
          download(
            JSON.stringify(pendingBackup, null, 2),
            `you-did-pending-${localDate()}.json`,
          )
      : undefined,
  };
  const changePage = (next: Page) => {
    setPage(next);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  useEffect(() => {
    if (!flight) return;
    if (taskForm || page !== "daily") {
      setFlight(0);
      return;
    }
    const timer = window.setTimeout(() => setFlight(0), 1400);
    return () => window.clearTimeout(timer);
  }, [flight, taskForm, page]);

  if (page === "weekly") return <WeeklyReport data={data} today={today} back={() => changePage("achievement")} />;
  if (taskForm === "new" || (taskForm && (page === "pool" || page === "daily"))) {
    const existing = taskForm === "new" ? undefined : taskForm;
    return <TaskComposer onboarding={hint} createLine={async (mode,name,stage,focus)=>{
        const result=await update(previous=>createLine(previous,mode,name,stage,focus),taskFormBase.current);
        if(!result)return false;
        taskFormBase.current=result.snapshot;
        return true;
      }} existing={existing} data={taskFormBase.current.data} today={today} notice={app.saveIssue}
      close={() => setTaskForm(null)}
      remove={existing ? async () => {
        const result = await update(previous => changeTodo(previous,localDate(),existing.id),taskFormBase.current);
        if (!result) return false;
        setTaskForm(null);
        setToast("任务已删除");
        return true;
      } : undefined}
      save={async input => {
        const result = await update(previous => existing ? changeTodo(previous,localDate(),existing.id,input) : createTask(previous, input, localDate()), taskFormBase.current);
        if (!result) return false;
        if (hint) dismissHint();
        setTaskForm(null);
        setToast("任务已保存");
        return true;
      }}/>;
  }
  return (
    <div onClickCapture={e=>{if(hint && !(e.target as Element).closest(".intro-target .add-button")){e.preventDefault();e.stopPropagation()}}} className={page === "pool" ? "app-shell pool-shell" : "app-shell"}>
      {page !== "pool" && <header className="app-header">
        <a
          className="wordmark"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            changePage("daily");
          }}
        >
          <span className="brand-mark">
            <Check size={19} strokeWidth={3} />
          </span>
          You Did<span className="brand-dot">!</span>
        </a>
        <div className="header-actions">
          <button
            className={`coin-pill ${page === "kalami" ? "active" : ""}`}
            aria-label={`卡拉米：本月 ${monthBalance(data, today.slice(0, 7))}，总计 ${balance(data)}`}
            onClick={() => changePage("kalami")}
          >
            <KalamiIcon size={18} />
            <strong>{monthBalance(data, today.slice(0, 7))}</strong>
            <span className="coin-pill-sub">/{balance(data)}</span>
          </button>
          {page === "achievement" && (
            <button
              className="icon-button"
              aria-label="设置与数据备份"
              onClick={() => setSettings(true)}
            >
              <Settings size={19} />
            </button>
          )}
          {page === "daily" && (
            <div className={hint ? "intro-target" : "daily-add"}>
              <button className="add-button" aria-label="添加任务"
                aria-describedby={hint ? "first-task-tip" : undefined}
                onClick={() => {
                  if (hint) {
                    try { localStorage.setItem("you-did:tutorial-seen","adding"); } catch { /* Session only. */ }
                  }
                  setTaskForm("new");
                }}>
                <Plus size={20} />
              </button>
              {hint && <aside id="first-task-tip">
                <svg aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 90 100" fill="none" stroke="#ffd3a9" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M6 96 Q49 94 54 76 C59 54 29 66 45 75 Q71 86 78 7 M67 16 L78 5 L85 19"/>
                </svg>
                轻点＋，添加第一项任务
              </aside>}
            </div>
          )}
          {page === "calendar" && (
            <button
              className="add-button"
              aria-label="添加提醒"
              onClick={() => setEventForm("new")}
            >
              <Plus size={20} />
            </button>
          )}
        </div>
      </header>}
      {hint && <div className="intro-shade" aria-hidden="true" />}
      {(app.error || app.saveIssue || pendingBackup) && (
        <div className="storage-warning" role="alert">
          {app.error || app.saveIssue || "有一份待保存备份，可在设置中导出。"}
          <button onClick={() => setSettings(true)}>数据备份</button>
        </div>
      )}
      <main>
        {page === "daily" && (
          <DailyPage
            data={data}
            today={today}
            onFinish={finish}
            onMenu={(task) => setTaskMenu(task)}
            onTodo={() => changePage("pool")}
            onToggleStep={toggleStep}
            onOpenSplit={(task) => setSplitTask(task)}
          />
        )}
        {page === "achievement" && (
          <AchievementPage onWeekly={() => changePage("weekly")}
            update={update}
            data={data}
            today={today}
          />
        )}
        {page === "pool" && (
          <PoolPage onAdd={()=>setTaskForm("new")}
            onEdit={task=>setTaskForm(task)}
            data={data}
            today={today}
            update={update}
            onBack={() => changePage("daily")}
          />
        )}
        {page === "calendar" && (
          <CalendarPage
            data={data}
            today={today}
            month={month}
            setMonth={setMonth}
            selectedDate={selectedDate}
            setSelectedDate={setSelectedDate}
            showAllTasks={showAllCalendarTasks}
            setShowAllTasks={setShowAllCalendarTasks}
            openDay={(date) => setDaySheet(date)}
          />
        )}
        {page === "kalami" && <KalamiPage data={data} today={today} />}
      </main>
      {page !== "pool" && <nav className="bottom-nav" aria-label="主要导航">
        {[
          {
            key: "achievement" as const,
            label: "成就",
            renderIcon: (active: boolean) => (
              <Trophy size={21} strokeWidth={active ? 2.2 : 1.7} />
            ),
          },
          {
            key: "daily" as const,
            label: "每日",
            renderIcon: (active: boolean) => (
              <ListTodo size={21} strokeWidth={active ? 2.2 : 1.7} />
            ),
          },
          {
            key: "calendar" as const,
            label: "日历",
            renderIcon: (active: boolean) => (
              <CalendarDays size={21} strokeWidth={active ? 2.2 : 1.7} />
            ),
          },
          {
            key: "kalami" as const,
            label: "卡拉米",
            renderIcon: (active: boolean) => (
              <KalamiIcon
                size={21}
                variant="red"
                className={active ? "kalami-active-bounce" : ""}
              />
            ),
          },
        ].map(({ key, label, renderIcon }) => {
          const active = page === key;
          return (
            <button
              key={key}
              aria-current={active ? "page" : undefined}
              className={active ? "active" : ""}
              onClick={() => changePage(key)}
            >
              <span>{renderIcon(active)}</span>
              {label}
            </button>
          );
        })}
      </nav>}
      {flight > 0 && <RewardFlight key={flight} />}
      {app.toast && (
        <div className="toast" role="status">
          <KalamiIcon size={18} />
          {app.toast}
        </div>
      )}
      {taskForm && (
        <Modal
          {...sync}
          title="调整任务"
          close={() => setTaskForm(null)}
        >
          <TaskForm
            plan={schedule}
            existing={taskForm}
            today={today}
            close={() => setTaskForm(null)}
            commit={commitTask}
          />
        </Modal>
      )}
      {taskMenu && (
        <TaskMenuSheet daily={page === "daily"}
          sync={sync}
          update={update}
          notify={setToast}
          close={() => setTaskMenu(null)}
          task={taskMenu}
          base={taskMenuBase.current}
          data={data}
          today={today}
          onEdit={(task, base) => {
            setTaskForm(task, base);
            setTaskMenu(null);
          }}
          onSplit={(task, base) => {
            setSplitTask(task, base);
            setTaskMenu(null);
          }}
        />
      )}
      {splitTask && (
        <InterviewSplitSheet
          sync={sync}
          update={update}
          notify={setToast}
          close={() => setSplitTask(null)}
          task={splitTask}
          base={splitTaskBase.current}
        />
      )}
      {daySheet && (
        <DaySheet
          sync={sync}
          update={update}
          notify={setToast}
          close={() => setDaySheet(null)}
          date={daySheet}
          data={data}
          today={today}
          showAllTasks={showAllCalendarTasks}
          base={daySheetBase.current}
          onEdit={(event, base) => {
            setEventForm(event, base);
            setDaySheet(null);
          }}
          onOpenTask={(task, base) => {
            setTaskMenu(task, base);
            setDaySheet(null);
          }}
          rebase={(next) => setDaySheet(daySheet, next)}
        />
      )}
      {eventForm && (
        <Modal
          {...sync}
          title={eventForm === "new" ? "添加提醒" : "编辑重要事项"}
          close={() => setEventForm(null)}
        >
          <EventForm
            existing={eventForm === "new" ? undefined : eventForm}
            date={selectedDate}
            commit={async (event) => {
              const result = await update(
                (previous) => ({
                  ...previous,
                  events: previous.events.some((item) => item.id === event.id)
                    ? previous.events.map((item) =>
                        item.id === event.id ? event : item,
                      )
                    : [...previous.events, event],
                }),
                eventFormBase.current,
              );
              if (!result) return;
              setEventForm(null);
              setSelectedDate(event.date);
              setMonth(`${event.date.slice(0, 7)}-01`);
              setToast("重要事项已记好。");
            }}
          />
        </Modal>
      )}
      {settings && (
        <SettingsSheet
          sync={sync}
          update={update}
          notify={setToast}
          close={() => setSettings(false)}
          data={data}
          today={today}
          blocked={app.blocked}
          rawRecovery={app.rawRecovery}
          hasPending={Boolean(pendingBackup)}
          discardPending={() => app.setPendingBackup(null)}
          snapshot={snapshot}
        />
      )}
    </div>
  );
}
