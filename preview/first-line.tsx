import React,{useState,useLayoutEffect,useRef} from "react";
import {createRoot} from "react-dom/client";
import {Plus,Check,ChevronLeft,Trophy,ListTodo,CalendarDays,RotateCcw} from "lucide-react";
import "../src/styles.css";
import "../src/archive.css";
import {TaskComposer} from "../src/TaskComposer";
import {KalamiIcon,longDate} from "../src/components";
import {modes,validStage,type Plan,type Stage} from "../src/achievementNames";
import {localDate,emptyData,type Mainline} from "../src/domain";
import {newLines} from "../src/mainlines";
import "./first-line.css";

const today=localDate();
const blank:Plan={names:{job:"",course:"",speech:""},items:{job:[],course:[],speech:[]},focus:"job"};
function Arrow(){
 return <svg aria-hidden="true" viewBox="0 0 90 100" fill="none" stroke="#ffd3a9" strokeWidth="2.2" strokeLinecap="round"><path d="M6 96 Q49 94 54 76 C59 54 29 66 45 75 Q71 86 78 7 M67 16 L78 5 L85 19"/></svg>
}
function Setup({slot,cancel,confirm}:{slot:Mainline;cancel:()=>void;confirm:(name:string,stage?:Stage)=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [name,setName]=useState("");
 const [stage,setStage]=useState(false);
 const [start,setStart]=useState(today),[end,setEnd]=useState("");
 useLayoutEffect(()=>{dialog.current!.showModal()},[]);
 return <dialog className="first-setup" ref={dialog} onCancel={cancel}>
 <div className="todo-title"><button aria-label="返回添加任务" onClick={cancel}><ChevronLeft/></button><h1>主线管理</h1></div>
 <main className="archive-ui">
 <form onSubmit={e=>{e.preventDefault();confirm(name.trim(),stage?{start,end}:undefined)}}>
 <section className="goal-card">
 <label className="form-field-label">主线 {modes.indexOf(slot)+1} 名称<input className="tutorial-input" maxLength={40} placeholder="输入主线名称" value={name} onChange={e=>setName(e.target.value)}/></label>
 <div className="segmented-control">{["持续型","阶段型"].map((text,i)=><button key={text} type="button" className={"segment-btn "+(stage===!!i?"active":"")} aria-pressed={stage===!!i} onClick={()=>setStage(!!i)}>{text}</button>)}</div>
 {stage&&<div className="stage-dates">
 <label>开始日期<input className="tutorial-input" type="date" value={start} onChange={e=>setStart(e.target.value)}/></label>
 <label>结束日期<input className="tutorial-input" type="date" min={start} value={end} onChange={e=>setEnd(e.target.value)}/></label>
 </div>}
 {stage&&end&&start>end&&<p role="alert">结束日期不能早于开始日期</p>}
 </section>
 <button className="primary" disabled={!name.trim()||stage&&!validStage({start,end})}>确定</button>
 </form>
 </main></dialog>
}
function Demo(){
 const [plan,setPlan]=useState(blank);
 const [page,setPage]=useState(location.hash==="#add"?"add":"daily");
 const [hint,setHint]=useState(true);
 const [slot,setSlot]=useState<Mainline>();
 const [result,setResult]=useState("");
 const guide=!plan.names.job;
 const form=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{
 if(page!=="add")return;
 form.current?.querySelectorAll<HTMLButtonElement>(".tc-lines button").forEach((button,i)=>{
 button.setAttribute("aria-label",plan.names[modes[i]]||"新建主线 "+(i+1));
 button.disabled=guide&&i!==0;
 });
 },[page,plan]);
 if(page==="add")return <div ref={form} className={guide?"first-form guide":"first-form"}
 onClickCapture={e=>{
 const button=(e.target as Element).closest(".tc-lines button");
 if(!button)return;
 const key=modes[Array.from(button.parentElement!.children).indexOf(button)];
 if(!plan.names[key])setSlot(key);
 }}>
 <TaskComposer data={{...emptyData(),lines:newLines(plan)}} today={today} notice=""
 close={()=>setPage("daily")} save={async input=>{
 if(!plan.names[input.category]){setSlot(input.category);return false}
 setResult(input.title);setPage("saved");return true;
 }}/>
 {guide&&!slot&&<div className="line-guide"><Arrow/>轻点＋，创建第一条主线</div>}
 {slot&&<Setup slot={slot} cancel={()=>{setSlot(undefined);if(!guide)form.current?.querySelectorAll<HTMLButtonElement>(".tc-lines button")[modes.indexOf(plan.focus)].click()}}
 confirm={(name,stage)=>{
 setPlan({...plan,focus:slot,names:{...plan.names,[slot]:name},stages:{...plan.stages,[slot]:stage}});
 setSlot(undefined);
 }}/>}
 </div>;
 return <div className="app-shell">
 <header className="app-header"><div className="wordmark"><span className="brand-mark"><Check size={19}/></span>You Did<span className="brand-dot">!</span></div>
 <div className="header-actions"><span className="coin-pill"><KalamiIcon/>0 /0</span><div className={hint?"intro-target":"daily-add"}>
 <button className="add-button" aria-label="添加任务" onClick={()=>{setHint(false);setPage("add")}}><Plus size={20}/></button>
 {hint&&<aside><Arrow/>轻点＋，添加第一项任务</aside>}</div></div></header>
 {hint&&<button className="intro-shade" aria-label="关闭引导" onClick={()=>setHint(false)}/>}
 <main><div className="page-bar"><h1>{longDate(today,true)}</h1><span className="pill-button">任务集 〉</span></div>
 <p className="summary-line">今日完成 0 项 · 获得 <KalamiIcon size={14}/> ×0</p>
 <div className="daily-quiet"><div><span>✦</span><KalamiIcon size={62}/><span>✧</span></div>
 <h3>{result?"教学完成":"今天，慢慢来"}</h3><p>{result?"已添加「"+result+"」（仅预览）":"想做的事，记下来就好。"}</p>
 {result&&<button className="text-button" onClick={()=>location.reload()}><RotateCcw size={15}/>重新体验</button>}</div></main>
 <nav className="bottom-nav">{[Trophy,ListTodo,CalendarDays,KalamiIcon].map((Icon,i)=><button key={i} className={i===1?"active":""}><span><Icon size={21}/></span>{["成就","每日","日历","卡拉米"][i]}</button>)}</nav>
 </div>
}
createRoot(document.getElementById("root")!).render(<Demo/>);
