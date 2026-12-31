import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import {ShoppingBag,Check,ChevronLeft,Shirt,CalendarDays,Trophy,ListTodo} from "lucide-react";
import {KalamiIcon} from "../src/components";
import "../src/styles.css";
import "./shop.css";

const categories=["卡拉米","装扮","瓶子","装饰"];
const names=[
 ["蜜桃粉","奶油黄","薰衣草紫","薄荷绿","晴空蓝","杏子橙"],
 ["小皇冠","嫩芽","草莓帽","蝴蝶结","小雏菊","圆框眼镜"],
 ["经典罐","奶糖瓶","星夜瓶"],
 ["樱桃结","小花环","星星挂坠","薄荷结","小雏菊","蜂蜜结"]
];
const palette=["#f7958c","#ffda79","#c6afe9","#95dfbf","#9ed6ef","#ffba81"];
const cost=[20,30,80,40];
const ink="#594c46";
function Trim({n}:{n:number}){
 return <g stroke={ink} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
 {n===0?<path d="M-14 3L-18-13 -7-6 0-19 7-6 18-13 14 3Z" fill="#ffcf62"/>:
 n===1?<><path d="M0 3 Q2-9 8-14" fill="none"/><path fill="#a9c880" d="M1-5Q-15-2-15-16Q-2-17 1-5M3-9Q4-23 18-19Q18-7 3-9"/></>:
 n===2?<><path fill="#ed7666" d="M-21 3Q-15-28 12-15Q20-12 21 3Z"/><path fill="#8db276" d="M-10-12L-4-20 0-16 7-22 10-12 3-15-2-10-4-15Z"/><path stroke="ivory" d="M-11-6v1M0-4v2M11-7v1"/></>:
 n===4?<>{[0,60,120,180,240,300].map(x=><ellipse key={x} transform={'rotate('+x+')'} cy="-9" rx="6" ry="9" fill="#fffdf2"/>)}<circle r="6" fill="#ffd166"/></>:
 n===5?<g fill="#fff6" strokeWidth="2.2"><circle r="10" cx="-12"/><circle r="10" cx="12"/><path d="M-2 0H2"/></g>:
 <g fill={n===6?"#89bfaa":n===7?"#f5bc61":"#f09087"}><path d="M0 0Q-24-20-22-1T0 0Q24 20 22 0T0 0Z"/><circle r="5"/></g>}
 </g>
}
function Bean({color=0,hat=-1}){
 return <g>
  <path d="M-29 3C-29-34 22-39 28-3C37 40-33 41-29 3Z" stroke="#645c54" strokeWidth="2.3" fill={palette[color]}/>
  <path d="M-26 10Q0 32 27 7Q24 27 0 28Q-20 28-26 10" fill="#9c493916"/>
  <path d="M-19-7Q-17-15-9-17" fill="none" stroke="#fff9" strokeWidth="5" strokeLinecap="round"/>
  <g fill="#514744"><circle cx="-11" r="2.8"/><circle cx="11" cy="-1" r="2.8"/><path d="M-5 4L5 3 0 10Z"/></g>
  {hat>=0&&<g transform={hat===5?"translate(0 -1)":"translate(3 -24) rotate(9)"}><Trim n={hat}/></g>}
 </g>
}
function Jar({look}:{look:number[]}){
 const [color,hat,shape,trim]=look;
 const glass=["#a0bfc1","#d39694","#998cbb"][shape];
 const neck=[42,28,35][shape];
 return <g strokeLinejoin="round">
 <ellipse cy="89" rx="79" ry="8" fill="#69583f19"/>
 <rect x={-neck} y="-86" width={neck*2} height="24" rx="6" fill="#e3ae78" stroke="#a57b55" strokeWidth="2"/>
 <path d="M-19-81l3 2M11-80l2-2M19-77h2M-5-76h2" stroke="#bf8a5c" strokeWidth="3" strokeLinecap="round"/>
 <path d={'M-'+neck+' -62V-52 '+['C-42-32-79-46-79-8V57Q-79 86-51 86H51Q79 86 79 57V-8C79-46 42-32 42-52','C-28-22-74-30-74 0V65Q-74 86-50 86H50Q74 86 74 65V0C74-30 28-22 28-52','C-35-26-84-34-84 20Q-84 86-32 86H32Q84 86 84 20C84-34 35-26 35-52'][shape]+'V-62Z'} fill={["#f2fcfa","#fff6f2","#e6e2fa"][shape]} stroke={glass} strokeWidth="3"/>
 <rect x={-neck-8} y="-69" width={neck*2+16} height="12" rx="6" stroke={glass} strokeWidth="2.5" fill="#fafffc"/>
 {Array.from({length:14},(_,i)=>{
 const y=Math.floor(i/5),x=i%5;
 return <g key={i} transform={'translate('+((x-(y===2?1.5:2))*28)+' '+(69-y*26-(x%2)*3)+') scale(.48) rotate('+((i*31)%42-21)+')'}><Bean color={i%3===0||i===12?color:i%3===1?3:4} hat={i===12?hat:-1}/></g>
 })}
 <path d="M-64 13V39M-64 47V50" stroke="white" opacity=".82" strokeWidth="6" strokeLinecap="round"/>
 {trim>=0&&<g transform="translate(0 -51)">
 <path d={'M-'+neck+' 0 Q0 7 '+neck+' 0'} fill="none" stroke={["#df8076","#96b277","#d7a756","#76b49b","#deb660","#dfa147"][trim]} strokeWidth="5"/>
 {trim===2?<path d="M0 2V27L6 36 17 38 9 46 11 57 0 52-11 57-9 46-17 38-6 36 0 27" stroke="#c6913d" fill="#ffdc75" strokeWidth="2"/>:
 trim===1?[-26,0,26].map(x=><g key={x} transform={'translate('+x+' 3) scale(.76)'}><Trim n={4}/></g>):
 <g transform="translate(0 4) scale(1.25)"><Trim n={[3,4,0,6,4,7][trim]}/></g>}
 </g>}
 </g>
}
function Art({look,cat}:{look:number[],cat:number}){
 return <svg aria-hidden="true" viewBox="-104 -101 208 202">
 {cat<2?<g transform="translate(0 12) scale(2.45)"><Bean color={look[0]} hat={look[1]}/></g>:<Jar look={look}/>}
 </svg>
}
function Shop(){
 const [page,go]=useState(location.hash==="#store"?"store":"home");
 const [owned,buy]=useState(["0:0","0:3","0:4","1:1","2:0","3:3"]);
 const [balance,pay]=useState(90);
 const [look,wear]=useState([0,-1,0,-1]);
 const [cat,tab]=useState(0);
 const [item,pick]=useState(1);
 const id=cat+":"+item, mine=owned.includes(id), active=look[cat]===item, closet=page==="closet";
 const next=look.map((n,i)=>i===cat?item:n);
 function open(mode:string){
   go(mode);tab(0);pick(mode==="store"?1:look[0]);window.scrollTo(0,0);
 }
 function chooseCategory(i:number){
   const firstNew=names[i].findIndex((_,j)=>!owned.includes(i+":"+j));
   tab(i);
   pick(closet||firstNew<0?look[i]:firstNew);
 }
 function apply(){
   if(!mine){pay(balance-cost[cat]);buy([...owned,id]);}
   wear(next);
 }
 const optional=cat===1||cat===3;
 return <div className="app-shell sample">
 {page==="home"?<>
 <header className="app-header"><div className="wordmark"><span className="brand-mark"><Check size={19}/></span>You Did<span className="brand-dot">!</span></div>
 <div className="header-actions"><span className="coin-pill"><KalamiIcon/>14 <small>/90</small></span><button className="bag" aria-label="卡拉米小铺" onClick={()=>open("store")}><ShoppingBag size={21}/></button></div></header>
 <div className="collection"><h2>我的卡拉米</h2><div>12 月 · 14 个</div><Art cat={2} look={look}/>
 <button onClick={()=>open("closet")}><Shirt size={17}/>装扮</button></div>
 <nav className="bottom-nav"><button disabled><span><Trophy/></span>成就</button><button disabled><span><ListTodo/></span>每日</button><button disabled><span><CalendarDays/></span>日历</button><button className="active"><span><KalamiIcon size={22}/></span>卡拉米</button></nav>
 </>:<>
 <header className="shop-head"><button aria-label="返回卡拉米" onClick={()=>open("home")}><ChevronLeft size={22}/></button><h1>{closet?"我的装扮":"卡拉米小铺"}</h1>
 <span aria-label={'可用余额'+balance}><KalamiIcon size={19}/>{balance}</span></header>
 <div className="shop-body">
 <div className="stage">
 <div className="awning">{Array.from({length:11},(_,i)=><i key={i}/>)}</div>
 <i>✦</i><i>✧</i><i>✦</i>
 <Art cat={cat} look={next}/>
 </div>
 <div className="shop-tabs">{categories.map((label,i)=><button key={label} aria-pressed={cat===i} onClick={()=>chooseCategory(i)}>{label}</button>)}</div>
 <div className="goods">
 {names[cat].map((name,i)=>{
 const got=owned.includes(cat+":"+i);
 if(closet&&!got)return null;
 return <button key={name} aria-pressed={item===i} onClick={()=>pick(i)}>
 <Art cat={cat} look={look.map((n,k)=>k===cat?i:n)}/><b>{name}</b>
 {got?<small>{look[cat]===i?"使用中":"已拥有"}</small>:<small><KalamiIcon size={15}/>{cost[cat]}</small>}
 </button>
 })}
 </div>
 </div>
 <div className="shop-checkout">
 <div><b>{names[cat][item]??"无装扮"}</b>{!mine&&item>=0&&<small><KalamiIcon size={16}/>{cost[cat]}</small>}</div>
 {active&&optional&&item>=0?<button onClick={()=>{wear(look.map((n,i)=>i===cat?-1:n));pick(-1)}}>取下</button>:
 <button disabled={active||(!mine&&balance<cost[cat])} onClick={apply}>{active?(item<0?"未佩戴":"使用中"):mine?"使用":balance<cost[cat]?"余额不足":"兑换并使用"}</button>}
 </div>
 </>}
 </div>
}
createRoot(document.getElementById("root")!).render(<Shop/>);
