import {lineNameTaken} from "./mainlines.ts";
import {useState,useLayoutEffect,useRef} from "react";
import {Check,ChevronLeft} from "lucide-react";
import {type Plan,modes,validStage,type Stage} from "./achievementNames.ts";
import type {Mainline} from "./domain.ts";

export function LineSetup({plan,slot,cancel,confirm,today,first}:{plan?:Plan|null;first:boolean;today:string;slot:Mainline;cancel:()=>void;confirm:(name:string,stage:Stage|undefined,focus:boolean)=>Promise<boolean>}){
 const [saving,setSaving]=useState(false);
 const [error,setError]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null);
 const [focus,setFocus]=useState(first);
 const [name,setName]=useState("");
 const duplicate=lineNameTaken(plan,slot,name);
 const [stage,setStage]=useState(false);
 const [start,setStart]=useState(today),[end,setEnd]=useState("");
 useLayoutEffect(()=>{dialog.current!.showModal()},[]);
 return <dialog aria-label="新建主线" className="first-setup" ref={dialog} onCancel={e=>{e.preventDefault();if(!saving)cancel()}}>
 <div className="todo-title"><button aria-label="返回添加任务" disabled={saving} onClick={cancel}><ChevronLeft/></button></div>
 <main className="archive-ui">
 <form onSubmit={async e=>{
   e.preventDefault();
   if(saving||duplicate)return;
   setSaving(true);
   try { if(!await confirm(name.trim(),stage?{start,end}:undefined,focus)) setError(true); }
   catch {setError(true)}
   finally {setSaving(false)}
 }}>
 <section className="goal-card">
 <input aria-describedby="line-description" aria-label={"主线 "+(modes.indexOf(slot)+1)+" 名称"} className="tutorial-input" maxLength={40} placeholder="输入主线名称" value={name} onChange={e=>setName(e.target.value)}/>
 {duplicate&&<p role="alert">已有同名主线，请换个名称</p>}
 <p id="line-description">主线是你现阶段想专注的方向，比如学门外语、搞点副业、成为武林高手</p>
 <LineTypeFields {...{stage,setStage,start,setStart,end,setEnd}}/>
 <label className="line-priority">设为近期重点<input aria-describedby="focus-tip" type="checkbox" checked={focus} disabled={first} onChange={e=>setFocus(e.target.checked)}/><span aria-hidden="true"><Check size={15} strokeWidth={3}/></span></label>
 <p id="focus-tip">仅1条主线可被设为重点</p>
 </section>
 {error&&<p role="alert">主线未保存，请返回后重试。</p>}
 <button className="primary" disabled={saving||duplicate||!name.trim()||stage&&!validStage({start,end})}>确定</button>
 </form>
 </main></dialog>
}

export function LineTypeFields({stage,setStage,start,setStart,end,setEnd}:{
 stage:boolean; setStage:(value:boolean)=>void;
 start:string; setStart:(value:string)=>void;
 end:string; setEnd:(value:string)=>void;
}){
 return <>
 <div className="segmented-control">{["持续型","阶段型"].map((text,i)=><button key={text} type="button" className={"segment-btn "+(stage===!!i?"active":"")} aria-pressed={stage===!!i} onClick={()=>setStage(!!i)}>{text}</button>)}</div>
 {stage&&<div className="stage-dates">
 <label>开始日期<input className="tutorial-input" type="date" value={start} onChange={e=>setStart(e.target.value)}/></label>
 <label>结束日期<input className="tutorial-input" type="date" min={start} value={end} onChange={e=>setEnd(e.target.value)}/></label>
 </div>}
 {stage&&end&&start>end&&<p role="alert">结束日期不能早于开始日期</p>}
 </>
}
