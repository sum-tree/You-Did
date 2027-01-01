import {lineNameTaken} from "./mainlines.ts";
import {LineSetup,LineTypeFields} from "./LineSetup.tsx";
import {createLine,focusFirst} from "./mainlines.ts";
import { useLayoutEffect, useRef, useState } from "react";
import { Archive, ArrowLeft, ArrowRight, Check, ChevronRight, CopyPlus, FilePlus2, Trash2 } from "lucide-react";
import { modes, validStage, type Stage } from "./achievementNames.ts";
import { archiveDetails, archivedIds, deleteArchive, replaceLine } from "./mainlines.ts";
import { categoryIcon } from "./components.tsx";
import { addDays, type Mainline, type AppData } from "./domain.ts";
import { checkinHistory } from "./checkinHistory.ts";
import { CheckinGraph } from "./pages/CheckinGraphs.tsx";

export function ArchivePanel({data,today,onSave}:{
  data: AppData; today:string; onSave:(next: AppData)=>Promise<boolean>;
}) {
  const [mode,setMode] = useState<Mainline>(data.lines?.order.find(m=>data.lines?.plan?.names[m]) ?? modes[0]);
  const [page,setPage] = useState<"choose"|"setup"|"history"|"detail">("choose");
  const root = useRef<HTMLDivElement>(null);
  const source = useRef(data);
  useLayoutEffect(() => {
    root.current?.closest("dialog")?.scrollTo(0, 0);
  }, [page]);
  const [creating,setCreating]=useState(false);
  const [carry,setCarry] = useState(true);
  const [name,setName] = useState("");
  const [stage,setStage] = useState(false);
  const [start,setStart] = useState("");
  const [end,setEnd] = useState("");
  const [id,setId] = useState("");
  const [deleting, setDeleting] = useState("");
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState("");
  const lines = data.lines!;
  const plan = lines.plan!;
  const old = plan.stages?.[mode];
  const closed = archivedIds(data);
  const tasks = data.tasks.filter(t=>t.category===mode && !closed.has(t.id));
  const pending = tasks.filter(t=>t.status==="open").length;
  const detail = archiveDetails(data,id);
  const dates = new Map(detail?.completions.map(c => [c.taskId, c.date]));
  const unfinished = new Set(detail?.archive.unfinished);
  const duplicate = lineNameTaken(plan,mode,name);
  const ready = !duplicate && !!name.trim() && (!stage || validStage({start,end}));
  function setup(reuse:boolean){
    source.current = data;
    setCarry(reuse);setStage(!!old);setName(reuse?plan.names[mode]:"");
    setStart(old && old.end>=today?addDays(old.end,1):today);setEnd("");setError("");setPage("setup");
  }
  async function remove() {
    if (!deleting || saving) return;
    if (source.current !== data) { setError("记录已更新，请取消后重新选择。"); return; }
    setSaving(true);
    try {
      if (await onSave(deleteArchive(data, deleting))) setDeleting("");
      else setError("删除未保存，请重试。");
    } catch { setError("删除失败，请重试。"); }
    finally { setSaving(false); }
  }
  async function save(){
    if(!ready || saving) return;
    if (source.current !== data) { setError('记录已更新，请返回主线管理重新选择。'); return; }
    setSaving(true);
    try{
      const next=replaceLine(data,mode,today,{name,carry,stage:stage?{start,end}:undefined});
      if(await onSave(next)) setPage("history");
      else setError("没有保存成功，请重试。");
    } catch { setError('归档失败，请检查主线名称和日期。'); } finally { setSaving(false); }
  }
  return <div ref={root} className="archive-ui">
    {page!=="choose" && <button className="text-button" disabled={saving} onClick={()=>{setDeleting("");setError("");setPage(page==="detail"?"history":"choose")}}><ArrowLeft size={16}/>{page==="detail"?"历史主线":"主线管理"}</button>}
    {page==="choose" && <>
      <div className="archive-row" style={{justifyContent:"flex-end"}}><button className="text-button" onClick={()=>setPage("history")}><Archive size={15}/>历史主线<ChevronRight size={14}/></button></div>
      <div className="segmented-control">{modes.map((m,i)=><button key={m} aria-pressed={mode===m} className={"segment-btn "+(mode===m?"active":"")} onClick={()=>setMode(m)}>主线 {i+1}</button>)}</div>
      {!plan.names[mode] ? <>
        <button className="archive-option" onClick={()=>setCreating(true)}><FilePlus2/>新建主线<ChevronRight/></button>
        {creating&&<LineSetup plan={plan} first={!modes.some(m=>plan.names[m])} slot={mode} today={today} cancel={()=>setCreating(false)} confirm={async(name,stage,focus)=>{
          if(!await onSave(createLine(data,mode,name,stage,focus)))return false;
          setCreating(false);
          return true;
        }}/>}
      </> : <>
      <section className={"goal-card "+mode}>
        <div className="archive-row">
          <div className="goal-heading"><span className="goal-icon">{categoryIcon(mode)}</span><h3>{plan.names[mode]}</h3></div>
          <button type="button" className="text-button focus-choice" aria-pressed={plan.focus===mode}
            disabled={saving} onClick={async()=>{
              if(plan.focus===mode)return;
              setSaving(true);
              try {
                if(!await onSave({...data,lines:{...lines,order:focusFirst(lines.order,mode),plan:{...plan,focus:mode}}})) setError("未能保存重点");
              } finally {setSaving(false)}
            }}>{plan.focus===mode&&<Check size={14}/>}重点</button>
        </div>
        <LineTypeEditor key={mode} current={old} today={today} save={async value=>{
          const stages={...plan.stages};
          if(value) stages[mode]=value;
          else delete stages[mode];
          return onSave({...data,lines:{...lines,plan:{...plan,stages}}});
        }}/>
      </section>
      <h2>新建主线</h2>
      <button className="archive-option" onClick={()=>setup(true)}><CopyPlus/><span><strong>归档并延续</strong><small>沿用打卡任务和频次，重新计算进度</small></span><ChevronRight/></button>
      <button className="archive-option" onClick={()=>setup(false)}><FilePlus2/><span><strong>归档并新建</strong><small>从空白主线开始，适合更换目标</small></span><ChevronRight/></button>
      </>}
    </>}
    {page==="setup" && <>
      <h1>{carry?"归档并延续":"归档并新建"}</h1>
      <p>将归档「{plan.names[mode]}」{pending>0 && `，其中 ${pending} 项未完成任务将停止派送`}。</p>
      <section className="goal-card">
        <label className="form-field-label">新主线名称<input className="tutorial-input" value={name} placeholder="输入新名称" maxLength={40} onChange={e=>setName(e.target.value)}/></label>
        {duplicate&&<p role="alert">已有同名主线，请换个名称</p>}
        <div className="segmented-control">{["持续型","阶段型"].map((label,i)=><button key={label} className={"segment-btn "+(stage===!!i?"active":"")} onClick={()=>setStage(!!i)}>{label}</button>)}</div>
        {stage && <div className="stage-dates">
          <label>开始日期<input type="date" className="tutorial-input" value={start} onChange={e=>setStart(e.target.value)}/></label>
          <label>结束日期<input type="date" className="tutorial-input" min={start} value={end} onChange={e=>setEnd(e.target.value)}/></label>
        </div>}
        {stage && end && start>end && <p role="alert">结束日期不能早于开始日期</p>}
      </section>
      {carry && plan.items[mode].length>0 && <><h2>沿用的日常任务</h2>{plan.items[mode].map(t=><div className="archive-row archive-task" key={t.id}><Check size={16}/><span>{t.title}</span><small>每{t.cadence === "monthly" ? "月" : "周"} {t.frequency} 次</small></div>)}</>}
      <p>原主线的完成记录可随时回看，卡拉米余额不变。</p>
      {error && <p role="alert">{error}</p>}
      <button disabled={!ready||saving} className="primary" onClick={save}>{carry?"确认归档并延续":"确认归档并新建"}<ArrowRight size={16}/></button>
    </>}
    {page==="history" && <>
      <h1>历史主线</h1>
      {!lines.archives.length && <p>归档后的主线会保存在这里。</p>}
      {lines.archives.map(a => <div key={a.id} className="archive-entry">
        <div className="archive-row">
          <button className="archive-option" disabled={saving} onClick={()=>{setDeleting("");setId(a.id);setPage("detail")}}>
            {categoryIcon(a.category)}<span><strong>{a.name}</strong><small>{a.stage?a.stage.start+" — "+a.stage.end:a.closed+" 归档"}</small><small>已完成 {archiveDetails(data,a.id)!.completions.length} 项任务</small></span><ChevronRight/>
          </button>
          <button className="icon-button archive-delete" aria-label={"删除「"+a.name+"」"} disabled={saving}
            onClick={()=>{source.current=data;setDeleting(a.id);setError("")}}><Trash2 size={18}/></button>
        </div>
        {deleting===a.id && <div className="inline-confirm" role="alert">
          <p>删除将永久移除主线「{a.name}」及其全部任务和完成记录。已获得的卡拉米会保留。是否确认删除？</p>
          {error && <p>{error}</p>}
          <div className="inline-confirm-actions">
            <button className="outline-button" disabled={saving} onClick={()=>setDeleting("")}>取消</button>
            <button className="confirm-danger-btn" disabled={saving} onClick={remove}>确认删除</button>
          </div>
        </div>}
      </div>)}
    </>}
    {page==="detail" && detail && <>
      <h1>{detail.archive.name}</h1>
      <p>{detail.archive.stage && detail.archive.stage.start+" — "+detail.archive.stage.end+" · "}已归档</p>
      <div className={"goal-card "+detail.archive.category}>
        <h3>共完成 {detail.completions.length} 项任务</h3>
        {detail.archive.items.length>0 && <CheckinGraph category={detail.archive.category} history={checkinHistory(detail.completions,detail.completions.reduce((last,c)=>c.date>last?c.date:last,"") || detail.archive.closed)}/>}
      </div>
      <h2>任务记录</h2>
      {detail.tasks.slice().reverse().map(t=><div key={t.id} className="archive-row archive-task">
        {t.status==="done"?<Check size={16}/>:<Archive size={16}/>}<span>{t.title}</span>
        <small>{dates.get(t.id)??(unfinished.has(t.id)?"未完成":"已清空")}</small>
      </div>)}
    </>}
  </div>;
}

function LineTypeEditor({current,today,save}:{
  current?:Stage; today:string; save:(value?:Stage)=>Promise<boolean>;
}){
  const [stage,setStage]=useState(!!current);
  const [start,setStart]=useState(current?.start??today);
  const [end,setEnd]=useState(current?.end??"");
  const [busy,setBusy]=useState(false);
  const [failed,setFailed]=useState(false);
  const changed=stage!==!!current || (stage && (start!==current?.start || end!==current?.end));
  return <>
    <LineTypeFields {...{stage,setStage,start,setStart,end,setEnd}}/>
    {changed && <button type="button" className="primary full" style={{marginTop:12}}
      disabled={busy || (stage&&!validStage({start,end}))}
      onClick={async()=>{
        setBusy(true);
        try {setFailed(!await save(stage?{start,end}:undefined))}
        catch {setFailed(true)}
        finally {setBusy(false)}
      }}>确定</button>}
    {failed && <p role="alert">主线类型未保存，请重试。</p>}
  </>;
}
