import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, SquarePen, Trash2 } from "lucide-react";
import { generatedSeries, type AppData, type Task } from "../domain.ts";
import type { Update } from "../useAppStore.ts";
import { changeTodo, planForTask, todoRows, toggleTodo } from "../todo.ts";

function TodoActions({task, recurring, close, edit, remove}: {
  task:Task; recurring:boolean; close:()=>void; edit:()=>void; remove:()=>Promise<boolean>;
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [confirm,setConfirm]=useState(false);
  const [busy,setBusy]=useState(false);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{dialog.current?.showModal()},[]);
  return <dialog ref={dialog} className="todo-actions" aria-labelledby="todo-action-title"
    onCancel={e=>{e.preventDefault();if(!busy)close()}}
    onClick={e=>{if(e.target===e.currentTarget&&!busy)close()}}>
    <h2 id="todo-action-title">{task.title}</h2>
    <div>
      {confirm ? <>
        <p>{recurring ? "删除这项打卡和所有未完成的重复任务？以后将停止派送，已完成记录和卡拉米会保留。" : "确定删除这项待办吗？"}</p>
        {failed&&<p role="alert">删除未保存，请重新打开待办后再试。</p>}
        <button disabled={busy} onClick={close}>取消</button>
        <button className="danger" disabled={busy} onClick={async()=>{
          setBusy(true);
          if(await remove()) close();
          else {setFailed(true);setBusy(false)}
        }}>确认删除<Trash2 size={18}/></button>
      </> : <>
        <button onClick={edit}>编辑<SquarePen size={18}/></button>
        <button className="danger" onClick={()=>setConfirm(true)}>删除<Trash2 size={18}/></button>
      </>}
    </div>
  </dialog>;
}

export function PoolPage({data, today, update, onBack, onEdit}: {
  data: AppData;
  today: string;
  update: Update;
  onBack: () => void;
  onEdit: (task:Task) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [menu,setMenu]=useState<{task:Task; source:AppData}|null>(null);
  const timer=useRef<number | undefined>(undefined);
  const start=useRef({x:0,y:0});
  function cancel(){window.clearTimeout(timer.current)}
  useEffect(()=>{window.addEventListener("blur",cancel);return ()=>{cancel();window.removeEventListener("blur",cancel)}},[]);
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
    </div>
    <section className="todo-list" aria-label="待办清单">
      {rows.map(({task, selected}) =>
        <div className={selected ? "todo-item selected" : "todo-item"} key={task.id}>
          <button className="todo-name" aria-haspopup="dialog" disabled={saving}
            onPointerDown={e=>{
              if(!e.isPrimary||e.button!==0)return;
              cancel();
              e.currentTarget.setPointerCapture(e.pointerId);
              start.current={x:e.clientX,y:e.clientY};
              timer.current=window.setTimeout(()=>setMenu({task,source:data}),450);
            }}
            onPointerMove={e=>{if(Math.hypot(e.clientX-start.current.x,e.clientY-start.current.y)>9)cancel()}}
            onPointerUp={cancel} onPointerCancel={cancel} onLostPointerCapture={cancel}
            onContextMenu={e=>{e.preventDefault();cancel();setMenu({task,source:data})}}
            onClick={e=>{if(e.detail===0)setMenu({task,source:data})}}>
            {task.title}
          </button>
          <button className="todo-toggle" disabled={saving} aria-pressed={selected}
            aria-label={(selected ? "移出今天" : "加入今天") + task.title}
            onClick={() => void toggle(task.id)}>
            {selected && <Check size={17} strokeWidth={2.6}/>}
          </button>
        </div>)}
      {!rows.length && <p className="empty-line">暂无待办</p>}
    </section>
    {menu && menu.source===data && <TodoActions task={menu.task}
      recurring={!!planForTask(data,menu.task)||!!generatedSeries(menu.task)}
      close={()=>setMenu(null)} edit={()=>onEdit(menu.task)}
      remove={async()=>!!(await update(previous=>changeTodo(previous,today,menu.task.id)))}/>}
  </>;
}
