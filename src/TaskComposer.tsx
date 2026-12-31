import { useLayoutEffect, useMemo, useState } from "react";
import { CalendarDays, Check, ChevronDown, Clock3, Minus, Plus, X } from "lucide-react";
import { defaultNames, modes } from "./achievementNames.ts";
import { KalamiIcon } from "./components.tsx";
import { dateObject, generatedSeries, type AppData, type Category } from "./domain.ts";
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

export function TaskComposer({data,today,close,save,notice,existing,remove,defaultToday}:{
  defaultToday:boolean;
  remove?:()=>Promise<boolean>;
  existing?: Task; data: AppData; today:string; close:()=>void; save:(input:NewTask)=>Promise<boolean>; notice:string;
}) {
  useLayoutEffect(() => {
    const scroll = window.scrollY;
    window.scrollTo(0,0);
    return () => window.scrollTo(0,scroll);
  }, []);
  const plan=data.lines?.plan;
  const item = existing && planForTask(data,existing);
  const rating = existing?.rating ?? item?.rating;
  const common=useMemo(()=>frequentNames(data),[data]);
  const [show,setShow]=useState(false);
  const [title,setTitle]=useState(existing?.title ?? "");
  const [category,setCategory]=useState<Category>(existing?.category ?? plan?.focus ?? "job");
  const [joinToday,setJoinToday]=useState(defaultToday);
  const [counted,setCounted]=useState(!!existing?.target);
  const [target,setTarget]=useState(existing?.target ?? 3);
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
    (!recurring || !stage || (stage.start<=today && today<=stage.end));
  const issue = !title.trim() ? "请填写任务名称" :
    recurring && plan?.items[category].some(t=>t.id!==item?.id && t.title.trim()===title.trim()) ? "这条主线已有同名打卡任务" :
    recurring && stage && today>stage.end ? "这条主线已结束，请选择其他主线" :
    existing?.progress && cadence==="fixed" && !days.includes(dateObject(today).getDay()) ? "已记录打卡进度，请保留今天的打卡日" :
    existing?.progress && (!counted || target <= existing.progress) ? "目标次数需高于已打卡次数，以保留当前进度" :
    cadence==="fixed" && !days.length ? "请选择打卡日" : "";
  return <form className="app-shell task-composer" onKeyDown={e=>{
    if(e.key==="Escape"&&!saving) { if(show)setShow(false);else close(); }
  }} onSubmit={async e=>{
    e.preventDefault();
    if (saving) return;
    if(issue){setError(issue);window.scrollTo(0,0);return;}
    setSaving(true);
    try {
      const saved=await save({title,category,joinToday:joinToday && availableToday,rating:custom ? undefined : {importance,motivation},dueDate:recurring?"":dueDate,coins,cadence,frequency,
        weekdays:cadence==="fixed"?days:undefined,target:counted?target:undefined});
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
        <p className="tc-tip" id="line-tip">如需修改主线，请前往设置</p>
      </div>
      <section className="tc-box">
        <div className="tc-options tc-lines" role="group" aria-labelledby="tc-line-heading" aria-describedby="line-tip">
          {modes.map(m=><button key={m} type="button" aria-pressed={category===m}
            onClick={()=>{setCategory(m);setError("")}}>
            {plan?.names[m]??defaultNames[m]}
          </button>)}
        </div>
      </section>
      <div className="tc-label">
        <button type="button" aria-expanded={show} onClick={()=>setShow(!show)}><Clock3 size={14}/>常用名称<ChevronDown size={13}/></button>
      </div>
      <input id="new-title" className="tc-title" aria-label="任务名称" name="title" maxLength={200} placeholder="例如，粤语跟读30分钟" value={title} onChange={e=>setTitle(e.target.value)}/>
      {show&&<div className="tc-names">
        {!common.length&&<p>添加任务后，常用名称会自动出现在这里。</p>}
        {common.map(t=><button type="button" key={t.title} onClick={()=>{setTitle(t.title);setCategory(t.category);setShow(false);setError("")}}>{t.title}</button>)}
      </div>}
      <h2>打卡目标</h2>
      <section className="tc-box">
        <div className="tc-options">{["单次打卡","统计次数"].map((text,i)=><button type="button" key={text} aria-pressed={counted===!!i} onClick={()=>setCounted(!!i)}>{text}</button>)}</div>
        {counted&&<div className="tc-row">每次目标（次）<Counter label="目标次数" min={2} max={999} value={target} change={setTarget}/></div>}
      </section>
      <h2>打卡频次</h2>
      <p className="tc-tip">按能力的60%设定频次会坚持的更久哦</p>
      <section className="tc-box">
        <div className="tc-options">{options.map(([key,text])=><button type="button" key={key} aria-pressed={cadence===key} onClick={()=>{setCadence(key);setError("")}}>{text}</button>)}</div>
        {cadence==="fixed"&&<div className="tc-days">{[1,2,3,4,5,6,0].map(d=><button type="button" key={d} aria-pressed={days.includes(d)} onClick={()=>{setDays(days.includes(d)?days.filter(x=>x!==d):[...days,d]);setError("")}}>{"日一二三四五六"[d]}</button>)}</div>}
        {cadence==="weekly"&&<div className="tc-row">每周打卡（天）<Counter label="每周天数" max={Math.max(7,item?.frequency ?? 0)} value={weekly} change={setWeekly}/></div>}
        {cadence==="monthly"&&<div className="tc-row">每月打卡（天）<Counter label="每月天数" max={31} value={monthly} change={setMonthly}/></div>}
      </section>
      {!existing && <label className="tc-join">
        加入今日
        <input type="checkbox" checked={availableToday && joinToday} disabled={!availableToday}
          onChange={e=>setJoinToday(e.target.checked)}/>
        <span aria-hidden="true"><Check size={15} strokeWidth={3}/></span>
      </label>}
      {!recurring && <section className="tc-box tc-deadline">
        <div className="tc-row">截止日期
          <div className="tc-date">
            <label className="tc-value"><CalendarDays size={16}/>{dueDate?dateObject(dueDate).toLocaleDateString("zh-CN"):null}
              <input type="date" aria-label="截止日期" name="dueDate" onClick={e=>{try{e.currentTarget.showPicker?.()}catch{ /* Native date input handles unsupported pickers. */ }}} min="1900-01-01" max="2100-12-31" value={dueDate} onChange={e=>setDue(e.target.value)}/>
            </label>
            {dueDate&&<button type="button" aria-label="清除截止日期" onClick={()=>setDue("")}><X size={14}/></button>}
          </div>
        </div>
      </section>}
      <h2 className="tc-reward-title">期望奖励
        <output aria-live="polite" aria-label="完成奖励"><KalamiIcon size={20}/>× {coins || "—"}</output>
      </h2>
      <section className="tc-box tc-reward">
        <div className="tc-options" role="group" aria-label="奖励方式">
          <button type="button" aria-pressed={!custom} onClick={()=>setCustom(false)}>自动计算</button>
          <button type="button" aria-pressed={custom} onClick={()=>setCustom(true)}>自定义</button>
        </div>
        {custom ? <div className="tc-row">
          <span>卡拉米（1–20）</span>
          <Counter label="卡拉米数量" max={20} value={coins} change={setCustomCoins}/>
        </div> : <>
          <Rating label="重要性" levels={["一般","重要"]} value={importance} change={setImportance}/>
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
}
