import {TaskNameHint} from "./Tutorial.tsx";
import { LineSetup } from "./LineSetup.tsx";
import type {Stage} from "./achievementNames.ts";
import { useRef, useLayoutEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Check, ChevronDown, Clock3, Minus, Plus, X } from "lucide-react";
import { defaultNames, modes } from "./achievementNames.ts";
import { KalamiIcon } from "./components.tsx";
import { addDays, dateObject, localDate, generatedSeries, type AppData, type Category } from "./domain.ts";
import { expectedReward, frequentNames, type NewTask } from "./taskCreation.ts";
import { planForTask } from "./todo.ts";
import { taskReward, type Task } from "./domain.ts";
import "./taskComposer.css";

function Counter({label,value,max,min=1,change}:{
  label:string; value:number; max:number; min?:number; change:(n:number)=>void;
}) {
  return <div className="tc-counter">
    <button type="button" aria-label={"减少"+label} disabled={value<=min} onClick={()=>change(value-1)}><Minus size={16}/></button>
    <input type="number" inputMode="numeric" required min={min} max={max} value={value || ""} aria-label={label}
      onChange={e=>change(Math.min(max,Math.max(0,Math.trunc(+e.target.value))))}/>
    <button type="button" aria-label={"增加"+label} disabled={value>=max} onClick={()=>change(Math.max(min,value+1))}><Plus size={16}/></button>
  </div>;
}

function Rating({label, levels, value, change}: {
  label:string; levels:string[]; value:number; change:(n:number)=>void;
}) {
  return <label className="tc-rating">
    <span>{label}</span>
    <input type="range" min={0} max={levels.length-1} step={1} value={value}
      aria-label={label} aria-valuetext={levels[value]}
      onChange={e=>change(e.currentTarget.valueAsNumber)}/>
    <strong>{levels[value]}</strong>
  </label>;
}

const options = [["fixed","固定"],["weekly","按周"],["monthly","按月"],["once","待办"]] as const;

export function TaskComposer({onboarding,data,today,close,save,notice,existing,remove,createLine}:{
  createLine:(mode:Category,name:string,stage:Stage|undefined,focus:boolean)=>Promise<boolean>;
  remove?:()=>Promise<boolean>;
  onboarding?:boolean; existing?: Task; data: AppData; today:string; close:()=>void; save:(input:NewTask)=>Promise<boolean>; notice:string;
}) {
  useLayoutEffect(() => {
    const scroll = window.scrollY;
    window.scrollTo(0,0);
    return () => window.scrollTo(0,scroll);
  }, []);
  const plan=data.lines?.plan;
  const [slot,setSlot]=useState<Category>();
  const [nameHint,setNameHint]=useState(!!onboarding && !!plan && modes.some(m=>!!plan.names[m]));
  const guide= !!plan && modes.every(m=>!plan.names[m]);
  const item = existing && planForTask(data,existing);
  const rating = existing?.rating ?? item?.rating;
  const common=useMemo(()=>frequentNames(data),[data]);
  const [show,setShow]=useState(false);
  const [title,setTitle]=useState(existing?.title ?? "");
  const [category,setCategory]=useState<Category>(existing?.category ?? plan?.focus ?? "job");
  const [joinToday,setJoinToday]=useState(!!onboarding);
  const [cadence,setCadence]=useState<NewTask["cadence"]>(item ? item.cadence ?? "weekly" : existing && generatedSeries(existing) ? "weekly" : "once");
  const [days,setDays]=useState(item?.weekdays ?? [1,2,3,4,5,6,0]);
  const [weekly,setWeekly]=useState(item && (!item.cadence || item.cadence==="weekly") ? item.frequency : 3);
  const [monthly,setMonthly]=useState(item?.cadence==="monthly"?item.frequency:8);
  const [dueDate,setDue]=useState(existing?.dueDate ?? "");
  const [importance,setImportance]=useState(rating?.importance ?? 0);
  const [motivation,setMotivation]=useState(rating?.motivation ?? 1);
  const [custom,setCustom]=useState(!!existing && !rating);
  const [customCoins,setCustomCoins]=useState<number | null>(existing && !rating ? taskReward(existing,today) : null);
  const suggested=expectedReward(importance,motivation);
  const coins=custom ? (customCoins ?? suggested) : suggested;
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const recurring=cadence!=="once";
  const frequency=cadence==="fixed"?days.length:cadence==="weekly"?weekly:monthly;
  const stage=plan?.stages?.[category];
  const availableToday = (cadence!=="fixed" || days.includes(dateObject(today).getDay())) &&
    (!recurring || !stage || (today<=stage.end));
  const issue = !title.trim() ? "请填写任务名称" :
    recurring && plan?.items[category].some(t=>t.id!==item?.id && t.title.trim()===title.trim()) ? "这条主线已有同名打卡任务" :
    recurring && stage && today>stage.end ? "这条主线已结束，请选择其他主线" :
    existing?.progress && cadence==="fixed" && !days.includes(dateObject(today).getDay()) ? "已记录打卡进度，请保留今天的打卡日" :
    cadence==="fixed" && !days.length ? "请选择打卡日" : "";
  return <>
  <form className="app-shell task-composer" onClickCapture={e=>{
    const el=e.target as Element;
    if ((guide&&!el.closest(".blank-slot:first-child")) || (nameHint&&!el.matches("#new-title"))) {e.preventDefault();e.stopPropagation()}
  }} onKeyDown={e=>{
    if(e.key==="Escape"&&!saving&&!guide&&!nameHint) { if(show)setShow(false);else close(); }
  }} onSubmit={async e=>{
    e.preventDefault();
    if (saving || slot || guide || nameHint) return;
    if (plan && !plan.names[category]) {setSlot(category);return;}
    if(issue){setError(issue);window.scrollTo(0,0);return;}
    setSaving(true);
    try {
      const saved=await save({title,category,joinToday:joinToday && availableToday,rating:custom ? undefined : {importance,motivation},dueDate:recurring?"":dueDate,coins,cadence,frequency,
        weekdays:cadence==="fixed"?days:undefined,target:existing?.target});
      if(!saved)setError("没有保存成功，请检查后重试。");
    } finally {setSaving(false);}
  }} onChange={()=>setError("")}>
    <header className="app-header">
      <button type="button" aria-label={existing?"退出编辑任务":"退出添加任务"} disabled={saving} onClick={close}><X size={23}/></button>
      <h1>{existing?"编辑任务":"添加任务"}</h1>
      <button type="submit" aria-label="保存任务" disabled={saving}><Check size={23} strokeWidth={2.6}/></button>
    </header>
    <main className="tc-body">
      {(error||notice)&&<p role="alert">{notice||error}</p>}
      <div className="tc-line-header">
        <h2 id="tc-line-heading">主线</h2>
      </div>
      <section className={guide?"tc-box line-onboarding":"tc-box"}>
        <div className="tc-options tc-lines" role="group" aria-labelledby="tc-line-heading">
          {modes.map((m,i)=>plan&&!plan.names[m]?
            <button key={m} type="button" className="blank-slot" disabled={guide&&i!==0}
              aria-label={"新建主线 "+(i+1)} onClick={()=>setSlot(m)}><Plus size={17}/></button>:
            <button key={m} type="button" aria-pressed={category===m}
            onClick={()=>{setCategory(m);setError("")}}>
            {plan?.names[m]??defaultNames[m]}
          </button>)}
        </div>
        {guide && !slot && <div className="line-shade" aria-hidden="true"/>}
        {guide && !slot && <aside><svg aria-hidden="true" viewBox="0 0 90 100" fill="none" stroke="#ffd3a9" strokeWidth="2.2" strokeLinecap="round"><path d="M6 96 Q49 94 54 76 C59 54 29 66 45 75 Q71 86 78 7 M67 16 L78 5 L85 19"/></svg>轻点＋，创建第一条主线</aside>}
      </section>
      <div className="tc-label">
        <h2><label htmlFor="new-title">任务</label></h2>
        <button type="button" aria-expanded={show} onClick={()=>setShow(!show)}><Clock3 size={14}/>常用名称<ChevronDown size={13}/></button>
      </div>
      <div className={nameHint?"name-onboarding":undefined}>
        <input id="new-title" className="tc-title" aria-label="任务名称" name="title" maxLength={200} placeholder="在这里输入任务名称" value={title} onChange={e=>setTitle(e.target.value)} aria-describedby={nameHint?"task-name-tip":undefined} onClick={()=>setNameHint(false)} onInput={()=>setNameHint(false)}/>
        {nameHint&&<TaskNameHint/>}
      </div>
      {show&&<div className="tc-names">
        {!common.length&&<p>添加任务后，常用名称会自动出现在这里。</p>}
        {common.map(t=><button type="button" key={t.title} onClick={()=>{setTitle(t.title);setCategory(t.category);setShow(false);setError("")}}>{t.title}</button>)}
      </div>}
      <h2>任务频次</h2>
      <p className="tc-tip">按能力的60%设定频次会坚持的更久哦</p>
      <section className="tc-box">
        <div className="tc-options">{options.map(([key,text])=><button type="button" key={key} aria-pressed={cadence===key} onClick={()=>{setCadence(key);setError("")}}>{text}</button>)}</div>
        {cadence==="fixed"&&<div className="tc-days">{[1,2,3,4,5,6,0].map(d=><button type="button" key={d} aria-pressed={days.includes(d)} onClick={()=>{setDays(days.includes(d)?days.filter(x=>x!==d):[...days,d]);setError("")}}>{"日一二三四五六"[d]}</button>)}</div>}
        {cadence==="weekly"&&<div className="tc-row">每周打卡（天）<Counter label="每周天数" max={Math.max(7,item?.frequency ?? 0)} value={weekly} change={setWeekly}/></div>}
        {cadence==="monthly"&&<div className="tc-row">每月打卡（天）<Counter label="每月天数" max={31} value={monthly} change={setMonthly}/></div>}
      </section>
      {!recurring && <Deadline value={dueDate} today={today} change={setDue}/>}
      {!existing && <div className="tc-box tc-join"><label className="tc-row">
        加入今日
        <input type="checkbox" checked={availableToday && joinToday} disabled={!availableToday}
          onChange={e=>setJoinToday(e.target.checked)}/>
        <span aria-hidden="true"><Check size={15} strokeWidth={3}/></span>
      </label></div>}
      <h2 className="tc-reward-title">期望奖励
        <output aria-live="polite" aria-label="完成奖励"><KalamiIcon size={20}/>× {coins || "—"}</output>
      </h2>
      <section className="tc-box tc-reward">
        <div className="tc-options" role="group" aria-label="奖励方式">
          <button type="button" aria-pressed={!custom} onClick={()=>setCustom(false)}>按权重计算</button>
          <button type="button" aria-pressed={custom} onClick={()=>setCustom(true)}>自定义</button>
        </div>
        {custom ? <div className="tc-row">
          <span>卡拉米（1–20）</span>
          <Counter label="卡拉米数量" max={20} value={coins} change={setCustomCoins}/>
        </div> : <>
          <Rating label="重要性" levels={["不重要","一般","重要"]} value={importance+1} change={position=>setImportance(position-1)}/>
          <Rating label="积极性" levels={["不想做","一般","想做"]} value={motivation} change={setMotivation}/>
        </>}
      </section>
      {existing && remove && <button type="button" className="tc-delete" disabled={saving}
        onClick={async()=>{
          const message = item || generatedSeries(existing)
            ? "删除「"+existing.title+"」和所有未完成的重复任务？以后将停止派送，已完成记录和卡拉米会保留。"
            : "确定删除「"+existing.title+"」吗？";
          if (!window.confirm(message)) return;
          setSaving(true);
          try {
            if (!await remove()) {
              setError("删除未保存，请重新打开任务后再试。");
              window.scrollTo(0,0);
            }
          } finally {setSaving(false);}
        }}>删除任务</button>}
    </main>
  </form>
  {slot && <LineSetup plan={plan} first={guide} slot={slot} today={today} cancel={()=>{setSlot(undefined)}}
    confirm={async(name,dates,focus)=>{
      if(!await createLine(slot,name,dates,focus))return false;
      if (!existing && plan && modes.every(m=>!plan.names[m]) && !title.trim()) setNameHint(true);
      setCategory(slot);
      setSlot(undefined);
      setError("");
      return true;
    }}/>}
  </>
}

function Deadline({value,today,change}:{value:string;today:string;change:(date:string)=>void}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [month,setMonth]=useState("");
  const start=month || (value||today).slice(0,7)+"-01";
  const first=dateObject(start);
  const shift=(amount:number)=>localDate(new Date(first.getFullYear(),first.getMonth()+amount,1,12));
  const length=dateObject(addDays(shift(1),-1)).getDate();
  function choose(date:string){
    change(date);
    dialog.current?.close();
  }
  return <section className="tc-box tc-deadline">
    <div className="tc-row">截止日期
      <div className="tc-date">
        <button className="tc-value" type="button" aria-label="截止日期" aria-haspopup="dialog"
          onClick={()=>{setMonth("");dialog.current?.showModal()}}>
          <CalendarDays size={16}/>{value && dateObject(value).toLocaleDateString("zh-CN")}
        </button>
        {value&&<button type="button" aria-label="清除截止日期" onClick={()=>choose("")}><X size={14}/></button>}
      </div>
    </div>
    <dialog ref={dialog} aria-label="选择截止日期" className="date-sheet"
      onKeyDown={e=>e.stopPropagation()} onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close()}}>
      <div>
        <div className="date-tools">
          <button type="button" aria-label="上个月" disabled={start<="1900-01-01"} onClick={()=>setMonth(shift(-1))}><ChevronLeft size={18}/></button>
          <strong>{first.getFullYear()} 年 {first.getMonth()+1} 月</strong>
          <button type="button" aria-label="下个月" disabled={start>="2100-12-01"} onClick={()=>setMonth(shift(1))}><ChevronRight size={18}/></button>
        </div>
        <div className="date-days">
          {Array.from("一二三四五六日",d=><span key={d}>{d}</span>)}
          {Array.from({length},(_,i)=>{
            const day=addDays(start,i);
            return <button type="button" key={day} aria-label={day} aria-pressed={day===value}
              aria-current={day===today?"date":undefined} style={{gridColumn:i?undefined:(first.getDay()+6)%7+1}}
              onClick={()=>choose(day)}>{i+1}</button>
          })}
        </div>
        <div className="date-tools">
          <button type="button" onClick={()=>choose("")}>还原</button>
          <button type="button" onClick={()=>choose(today)}>今天</button>
          <button type="button" onClick={()=>dialog.current?.close()}>取消</button>
        </div>
      </div>
    </dialog>
  </section>
}
