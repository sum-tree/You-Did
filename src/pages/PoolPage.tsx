import { useState } from "react";
import { Check, ChevronLeft, Pencil, Plus } from "lucide-react";
import { type AppData, type Task } from "../domain.ts";
import type { Update } from "../useAppStore.ts";
import { todoRows, toggleTodo } from "../todo.ts";

export function PoolPage({data, today, update, onBack, onAdd, onEdit}: {
  data: AppData;
  today: string;
  update: Update;
  onAdd: () => void;
  onBack: () => void;
  onEdit: (task:Task) => void;
}) {
  const [saving, setSaving] = useState(false);
  const rows = todoRows(data, today);
  async function toggle(id: string) {
    setSaving(true);
    try { await update(previous => toggleTodo(previous, today, id)); }
    finally { setSaving(false); }
  }
  return <>
    <div className="todo-title">
      <button aria-label="返回每日" onClick={onBack}><ChevronLeft size={20}/></button>
      <h1>待办</h1>
      <button className="todo-add" disabled={saving} aria-label="添加任务" onClick={onAdd}><Plus size={20}/></button>
    </div>
    <section className="todo-list" aria-label="待办清单">
      {rows.map(({task, selected}) =>
        <div className={selected ? "todo-item selected" : "todo-item"} key={task.id}>
          <span className="todo-name">{task.title}</span>
          <button className="todo-edit" disabled={saving} aria-label={"编辑任务："+task.title}
            onClick={()=>onEdit(task)}>
            <Pencil size={14}/>
          </button>
          <button className="todo-toggle" disabled={saving} aria-pressed={selected}
            aria-label={(selected ? "移出今天" : "加入今天") + task.title}
            onClick={() => void toggle(task.id)}>
            {selected && <Check size={17} strokeWidth={2.6}/>}
          </button>
        </div>)}
      {!rows.length && <p className="empty-line">暂无待办</p>}
    </section>
  </>;
}
