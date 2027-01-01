import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import {Check,ChevronLeft,ChevronRight,Ellipsis,Plus,Pencil,Trophy,ListTodo,CalendarDays} from "lucide-react";
import {KalamiIcon,longDate} from "../src/components";
import {localDate} from "../src/domain";
import "../src/styles.css";

const groups=["打卡任务","待办任务"];
const labels={speech:"大胆说口语",job:"香港揾工",course:"课程作业"};
const sample=[
 ["粤语跟读30分钟","speech",2,"固定",true,false],
 ["投递简历","job",4,"按周",true,false],
 ["阅读课程文献","course",2,"按月",false,false],
 ["听粤语播客","speech",1,"固定",false,true],
 ["整理面试笔记","job",3,"按周",false,true],
 ["整理课程资料","course",2,"按月",false,true],
 ["准备小组汇报","course",6,"",true,false],
 ["回复面试邮件","job",2,"",false,false]
] as const;
function Demo(){
 const [pool,setPool]=useState(location.hash==="#todo");
 const [tasks,setTasks]=useState(()=>sample.map(([title,line,coins,period,today,done],id)=>({id,title:String(title),line,coins,period,today:Boolean(today),done:Boolean(done)})));
 const patch=(id:number,fields:Partial<typeof tasks[number]>)=>setTasks(tasks.map(t=>t.id===id?{...t,...fields}:t));
 function go(value:boolean){setPool(value);window.scrollTo(0,0)}
 function add(){
   const title=prompt("待办任务名称");
   if(title?.trim())setTasks([...tasks,{id:tasks.length,title:title.trim(),line:"job",coins:2,period:"",today:!pool,done:false}]);
 }
 const daily=tasks.filter(t=>t.today);
 const done=daily.filter(t=>t.done);
 const earned=done.reduce((n,t)=>n+t.coins,0);
 return pool?<div className="app-shell pool-shell"><main>
 <div className="todo-title"><button aria-label="返回每日" onClick={()=>go(false)}><ChevronLeft size={20}/></button><h1>任务集</h1><button className="todo-add" onClick={add}><Plus size={20}/></button></div>
 {groups.map((name,k)=><section key={name} style={{marginBottom:22}}>
 <h2 style={{fontSize:15,margin:"0 3px 10px",color:"#52614c"}}>{name}</h2>
 <div className="todo-list">{tasks.filter(t=>k?!t.period&&!t.done:t.period).sort((a,b)=>Number(a.done)-Number(b.done)).map(t=>
 <div key={t.id} className={"todo-item"+(t.today&&!t.done?" selected":"")} style={{opacity:t.done?.45:1}}>
 <span className="todo-name">{t.title}</span>
 <button className="todo-edit" aria-label={"编辑"+t.title} onClick={()=>{const title=prompt("任务名称",t.title);if(title?.trim())patch(t.id,{title:title.trim()})}}><Pencil size={14}/></button>
 <button className="todo-toggle" disabled={t.done} aria-label={t.done?t.period+"已完成":(t.today?"移出今日":"加入今日")+t.title} aria-pressed={t.today&&!t.done} style={t.done?{opacity:1,border:"none"}:{}} onClick={()=>patch(t.id,{today:!t.today})}>{t.done?<Check size={17}/>:t.today?<Check size={17}/>:null}</button>
 </div>)}</div></section>)}
 </main></div>:<div className="app-shell">
 <header className="app-header"><div className="wordmark"><span className="brand-mark"><Check size={19}/></span>You Did<span className="brand-dot">!</span></div>
 <div className="header-actions"><span className="coin-pill"><KalamiIcon/>{14+earned}<small>/{90+earned}</small></span><button className="todo-add" style={{background:"#40583c",color:"white",width:42,height:42,borderRadius:13,display:"grid",placeItems:"center"}} onClick={add}><Plus size={21}/></button></div></header>
 <main><div className="page-bar"><h1>{longDate(localDate(),true)}</h1><button className="pill-button" onClick={()=>go(true)}>任务集<ChevronRight size={14}/></button></div>
 <p className="summary-line">今日完成 <strong>{done.length}</strong> 项 · 获得 <KalamiIcon size={14}/> <strong>×{earned}</strong></p>
 <div className="task-stack">{daily.map(t=><article key={t.id} className={"task-card"+(t.done?" is-done":"")}>
 <button aria-label={"打卡"+t.title} className={"task-check"+(t.done?" checked":"")} onClick={()=>patch(t.id,{done:!t.done})}>{t.done&&<Check size={15}/>}</button>
 <div className="task-content"><h3>{t.title}</h3><div className="task-meta"><span className={"tag "+t.line}>{labels[t.line]}</span>
 <span role="img" aria-label={t.coins+" 个卡拉米"} style={{display:"inline-flex",flexWrap:"wrap",alignItems:"center"}}>{Array.from({length:t.coins},(_,i)=><KalamiIcon key={i} size={17}/>)}</span>
 </div></div><span className="icon-button more"><Ellipsis size={19}/></span></article>)}</div></main>
 <nav className="bottom-nav"><button><span><Trophy size={21}/></span>成就</button><button className="active"><span><ListTodo size={21}/></span>每日</button><button><span><CalendarDays size={21}/></span>日历</button><button><span><KalamiIcon size={21}/></span>卡拉米</button></nav>
 </div>
}
createRoot(document.getElementById("root")!).render(<Demo/>);
