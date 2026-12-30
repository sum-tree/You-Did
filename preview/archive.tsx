import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { Check, RotateCcw } from "lucide-react";
import { emptyData, completeTask, addDays, weekStart, type AppData } from "../src/domain.ts";
import { defaultNames } from "../src/achievementNames.ts";
import { newLines } from "../src/mainlines.ts";
import { ArchivePanel } from "../src/ArchivePanel.tsx";
import "../src/styles.css";
import "../src/archive.css";

const today = "2026-12-30";
function example(): AppData {
  let data: AppData = { ...emptyData(), lines: newLines({
    names: { ...defaultNames, course: "课程作业 · 秋季学期" }, focus:"job",
    stages:{course:{start:"2026-09-07", end:"2026-12-06"}},
    items:{job:[],speech:[],course:[
      {id:"read",title:"阅读文献",frequency:2,priority:1},
      {id:"review",title:"复习课堂笔记",frequency:1,priority:1}
    ]},
  }) };
  for(let i=0;i<40;i++){
    const date=addDays("2026-09-07",Math.floor(i/3)*7+[0,2,5][i%3]);
    const id="demo-"+i;
    data.tasks.push({id,category:"course",title:i===39?"整理课程资料":i%3===2?"复习课堂笔记":"阅读文献",priority:1,
      kind:"course",amount:1,plannedWeek:weekStart(date),createdAt:date+"T12:00:00",dueDate:"",status:"open"});
    if(i<39) data=completeTask(data,id,date);
  }
  return data;
}
function Demo(){
  const [data,setData]=useState(example);
  const [revision,reset]=useState(0);
  return <div className="app-shell archive-demo">
    <header className="app-header"><div className="wordmark"><span className="brand-mark"><Check size={19}/></span>You Did<span className="brand-dot">!</span></div>
    <button className="text-button" onClick={()=>{setData(example());reset(revision+1)}}><RotateCcw size={14}/>重置示例</button></header>
    <main><p className="week-range">交互预览 · 示例数据，不会保存</p>
    <ArchivePanel key={revision} data={data} today={today} onSave={async next=>{setData(next);return true;}}/>
    </main>
  </div>
}
createRoot(document.getElementById("root")!).render(<Demo/>);
