import React from "react";
import {createRoot} from "react-dom/client";
import {Check, RotateCcw, Trophy, ListTodo, CalendarDays} from "lucide-react";
import {KalamiIcon} from "../src/components";
import "../src/styles.css";

function Demo(){
  const [done,setDone]=React.useState(false);
  const running=React.useRef<Animation[]>([]);
  function play(){
    running.current.forEach(a=>a.cancel());
    setDone(true);
    const bird=document.querySelector("#bird")!;
    const target=document.querySelector(".bottom-nav svg.kalami-icon")!;
    const r=target.getBoundingClientRect();
    const dx=r.x+r.width/2-innerWidth/2, dy=r.y+r.height/2-innerHeight/2;
    const arc=Array.from({length:51},(_,i)=>{
      const t=i/50;
      const u=t*(1.6-.6*t);
      const y=dy*u*u-135*u*(1-u);
      return {transform:"translate("+dx*u+"px,"+y+"px) scale("+(1-.78*u)+")",opacity:1};
    });
    running.current=[
      bird.animate([
        {transform:"scale(.08)",opacity:0,offset:0},
        {transform:"scale(1.09)",opacity:1,offset:.34},
        {transform:"translateY(4px) scale(1.05,.94)",opacity:1,offset:.48},
        {transform:"translateY(-10px) scale(.98,1.03)",opacity:1,offset:.73},
        {transform:"scale(1)",opacity:1,offset:1}
      ],{duration:540,easing:"linear"}),
      ...Array.from(document.querySelectorAll<SVGElement>("#burst>*"),(el,i)=>{
        el.style.transformOrigin=i<6?"100px 100px":"center";
        if(i>=6)el.style.transformBox="fill-box";
        return el.animate([{transform:"scale(.4)",opacity:0},{transform:"scale(1)",opacity:1,offset:.36},{transform:"scale(1.1)",opacity:1,offset:.63},{transform:"scale(1.21)",opacity:0}],{delay:85+i*10,duration:440});
      }),
      bird.animate(arc,{delay:540,duration:480}),
      target.animate([{transform:"scale(1)"},{transform:"translateY(-4px) scale(1.48)"},{transform:"scale(.94)"},{transform:"scale(1)"}],{delay:1010,duration:250,easing:"ease-out"})
    ];
  }
  React.useEffect(()=>{const id=setTimeout(play,650);return ()=>clearTimeout(id)},[]);
  return <div className="app-shell">
    <header className="app-header"><div className="wordmark"><span className="brand-mark"><Check size={19}/></span>You Did<span className="brand-dot">!</span></div><button id="replay" onClick={play}><RotateCcw size={15}/>重播动画</button></header>
    <main><h2 style={{fontSize:19,marginBottom:14}}>今日任务</h2>
      <button id="demo" className={done?"done":""} onClick={play}><i>{done&&<Check size={16}/>}</i><b>粤语跟读30分钟</b><small>大胆说口语</small></button>
    </main>
    <nav className="bottom-nav">
      <button disabled><span><Trophy size={21}/></span>成就</button>
      <button disabled className="active"><span><ListTodo size={21}/></span>每日</button>
      <button disabled><span><CalendarDays size={21}/></span>日历</button>
      <button onClick={play}><span><KalamiIcon size={21}/></span>卡拉米</button>
    </nav>
    <div id="bird"><KalamiIcon size={96}/></div>
    <svg id="burst" width="200" height="200" viewBox="0 0 200 200" style={{opacity:1,overflow:"visible"}} aria-hidden="true">
      {[4,84,133,185,273,319].map((angle,i)=><g key={angle} opacity="0">
        <path transform={"rotate("+angle+" 100 100)"} d={i%2?"M100 47 Q98 39 99 29":"M100 46 Q101 40 103 34"} stroke={i%2?"#e5a24c":"#ed8d74"} strokeWidth="4" strokeLinecap="round" fill="none"/>
      </g>)}
      {["translate(149 53)","translate(46 135) scale(.72)"].map(tr=><g key={tr} opacity="0"><path transform={tr} fill="#f6be56" stroke="#d48b37" strokeWidth="1.3" d="M0 -14 Q2 -2 12 0 Q2 2 0 14 Q-2 2 -12 0 Q-2 -2 0 -14Z"/></g>)}
    </svg>
  </div>
}
createRoot(document.getElementById("root")!).render(<Demo/>);
