import { useState } from "react";
import { Check, ChevronLeft, Pencil, Plus } from "lucide-react";
import { type AppData, type Task } from "../domain.ts";
import type { Update } from "../useAppStore.ts";
import { taskGroups, toggleTodo } from "../todo.ts";

export function PoolPage({data, today, update, onBack, onAdd, onEdit}: {
  data: AppData;
  today: string;
  update: Update;
  onAdd: () => void;
  onBack: () => void;
  onEdit: (task:Task) => void;
}) {
  const [saving, setSaving] = useState(false);
  const groups = taskGroups(data, today);
  async function toggle(id: string) {
    setSaving(true);
    try { await update(previous => toggleTodo(previous, today, id)); }
    finally { setSaving(false); }
  }
  return <>
    <div className="todo-title">
      <button aria-label="返回每日" onClick={onBack}><ChevronLeft size={20}/></button>
      <h1>任务集</h1>
      <button className="todo-add" disabled={saving} aria-label="添加任务" onClick={onAdd}><Plus size={20}/></button>
    </div>
    {groups.map((rows,index)=><section key={index} className="task-group">
      <h2>{index===0?"打卡任务":"待办任务"}</h2>
      <div className="todo-list">
      {rows.map(({task, selected, complete, available}) =>
        <div className={complete ? "todo-item period-complete" : selected ? "todo-item selected" : "todo-item"} key={task.id}>
          <span className="todo-name">{task.title}</span>
          <button className="todo-edit" disabled={saving} aria-label={"编辑任务："+task.title}
            onClick={()=>onEdit(task)}>
            <Pencil size={14}/>
          </button>
          <button className="todo-toggle" disabled={saving || !available} aria-pressed={selected}
            aria-label={complete?"本周期已完成"+task.title:!available?"今日不可安排"+task.title:(selected ? "移出今天" : "加入今天") + task.title}
            onClick={() => void toggle(task.id)}>
            {(selected || complete) && <Check size={17} strokeWidth={2.6}/>}
          </button>
        </div>)}
      {!rows.length && <p className="empty-line">{index===0?"暂无打卡任务":"暂无待办任务"}</p>}
      </div>
    </section>)}
  </>;
}
