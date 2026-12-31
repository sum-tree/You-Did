import { useState } from "react";
import { ChevronLeft, ChevronRight, ArrowLeft } from "lucide-react";
import { addDays, weekStart, type AppData } from "../domain.ts";
import { weeklyReport } from "../weeklyReport.ts";
import "./weekly.css";

const colors = {job:"#e6a46b",speech:"#90ab76",course:"#b4a1cb"};
export function WeeklyReport({data,today,back}:{data:AppData;today:string;back:()=>void}) {
  const [selected,select]=useState<string>();
  const current=weekStart(today);
  const start=selected ?? current;
  const {days,tasks,coins,active,lines}=weeklyReport(data,start);
  const max=Math.max(1,...days.flatMap(d=>[d.tasks,d.coins]));
  const end=days[6].date;
  const stops:string[]=[];
  let offset=0;
  const rows=lines.map((l,i)=>{
    const color=i<3?colors[l.category]:"hsl("+(i*137%360)+" 32% 64%)";
    const share=tasks?100*l.count/tasks:0;
    stops.push(color+" "+offset+"% "+(offset+share)+"%");
    offset+=share;
    return <div key={i}><i style={{background:color}}/>{l.name}<span>{l.count} 项</span><b>{Math.round(share)}%</b></div>;
  });
  return <div className="app-shell weekly">
    <header><button onClick={back} aria-label="返回成就"><ArrowLeft size={20}/></button><h1>周总结</h1></header>
    <main>
      <div className="week-picker">
        <button aria-label="上一周" onClick={()=>select(addDays(start,-7))}><ChevronLeft size={18}/></button>
        <strong aria-live="polite">{start.replaceAll("-",".")} — {(end.slice(0,4)===start.slice(0,4)?end.slice(5):end).replaceAll("-",".")}</strong>
        <button aria-label="下一周" disabled={start>=current} onClick={()=>select(addDays(start,7)===current?undefined:addDays(start,7))}><ChevronRight size={18}/></button>
      </div>
      <section className="week-totals">
        <div>完成任务<b>{tasks}</b></div><div>获得卡拉米<b>{coins}</b></div><div>活跃天数<b>{active}</b></div>
      </section>
      <section>
        <h2>每日完成情况</h2>
        <div className="week-key"><i/>完成任务<i/>获得卡拉米</div>
        <div className="week-bars">
          {days.map((d,i)=><div key={d.date} aria-label={d.date+" 完成"+d.tasks+"项，获得"+d.coins+"卡拉米"}>
            <div>{[d.tasks,d.coins].map((v,k)=><b key={k} style={{height:100*v/max+"%"}}>{d.date<=today&&<small>{v}</small>}</b>)}</div>
            <span aria-current={d.date===today?"date":undefined}>{"一二三四五六日"[i]}</span>
          </div>)}
        </div>
      </section>
      <section>
        <h2>主线完成占比</h2>
        <div className="week-share">
          <div className="week-ring" style={{background:tasks?"conic-gradient("+stops.join(",")+")":"#eeefe8"}}><b>{tasks}<small>项</small></b></div>
          <div className="week-lines">{rows}</div>
        </div>
      </section>
    </main>
  </div>;
}
