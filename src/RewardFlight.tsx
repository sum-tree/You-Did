import { useLayoutEffect, useRef } from "react";
import { KalamiIcon } from "./components.tsx";

const position = {position:"fixed", top:"50%", left:"50%", translate:"-50% -50%", pointerEvents:"none", zIndex:20} as const;

export function RewardFlight(){
  const icon=useRef<HTMLDivElement>(null);
  const burst=useRef<SVGSVGElement>(null);
  useLayoutEffect(()=>{
    const bird=icon.current!;
    const target=document.querySelector<SVGElement>(".bottom-nav svg.kalami-icon");
    if(!target || !target.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r=target.getBoundingClientRect();
    const dx=r.x+r.width/2-innerWidth/2, dy=r.y+r.height/2-innerHeight/2;
    const arc=Array.from({length:51},(_,i)=>{
      const t=i/50;
      const u=t*(1.6-.6*t);
      const y=dy*u*u-135*u*(1-u);
      return {transform:"translate("+dx*u+"px,"+y+"px) scale("+(1-(1-r.width/48)*u)+")",opacity:1};
    });
    const animations=[
      bird.animate([
        {transform:"scale(.08)",opacity:0,offset:0},
        {transform:"scale(1.09)",opacity:1,offset:.34},
        {transform:"translateY(4px) scale(1.05,.94)",opacity:1,offset:.48},
        {transform:"translateY(-10px) scale(.98,1.03)",opacity:1,offset:.73},
        {transform:"scale(1)",opacity:1,offset:1}
      ],{duration:540,easing:"linear"}),
      ...Array.from(burst.current!.querySelectorAll<SVGElement>("g"),(el,i)=>{
        el.style.transformOrigin=i<6?"100px 100px":"center";
        if(i>=6)el.style.transformBox="fill-box";
        return el.animate([{transform:"scale(.4)",opacity:0},{transform:"scale(1)",opacity:1,offset:.36},{transform:"scale(1.1)",opacity:1,offset:.63},{transform:"scale(1.21)",opacity:0}],{delay:85+i*10,duration:440});
      }),
      bird.animate(arc,{delay:540,duration:480}),
      target.animate([{transform:"scale(1)"},{transform:"translateY(-4px) scale(1.48)"},{transform:"scale(.94)"},{transform:"scale(1)"}],{delay:1010,duration:250,easing:"ease-out"})
    ];
    return ()=>animations.forEach(a=>a.cancel());
  },[]);
  return <>
    <div ref={icon} style={{...position,opacity:0,lineHeight:0,filter:"drop-shadow(0 3px 3px #793c2524)"}}><KalamiIcon size={48}/></div>
    <svg ref={burst} width="100" height="100" viewBox="0 0 200 200" style={{...position,overflow:"visible"}} aria-hidden="true">
      {[4,84,133,185,273,319].map((angle,i)=><g key={angle} opacity="0">
        <path transform={"rotate("+angle+" 100 100)"} d={i%2?"M100 47 Q98 39 99 29":"M100 46 Q101 40 103 34"} stroke={i%2?"#e5a24c":"#ed8d74"} strokeWidth="4" strokeLinecap="round" fill="none"/>
      </g>)}
      {["translate(149 53)","translate(46 135) scale(.72)"].map(tr=><g key={tr} opacity="0"><path transform={tr} fill="#f6be56" stroke="#d48b37" strokeWidth="1.3" d="M0 -14 Q2 -2 12 0 Q2 2 0 14 Q-2 2 -12 0 Q-2 -2 0 -14Z"/></g>)}
    </svg>
  </>;
}
