import {taskGroups,toggleTodo} from "../src/todo.ts";
import { createLine } from "../src/mainlines.ts";
import { dailyTasks } from "../src/domain.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { completeTask, uncompleteTask, balance, validateData } from "../src/domain.ts";
import { expectedReward, createTask, frequentNames } from "../src/taskCreation.ts";
import { ensurePlanWeek } from "../src/planWeek.ts";
import { loadAppData, readBackup } from "../src/storage.ts";

const monday = "2026-12-28";
const empty = () => loadAppData({ getItem: () => null }).data;
const fresh = () => createLine(empty(),"course","课程作业");
const input = {title:"阅读文献",category:"course",cadence:"once",coins:6,frequency:1,dueDate:""};
const refresh = (data,day) => ensurePlanWeek(data,data.lines.plan,day);
const open = data => data.tasks.filter(t=>t.status==="open");
const restore = data => readBackup(JSON.stringify(data)).value;

test("counted task preserves partial progress and pays only on the last tap",()=>{
  let data=createTask(fresh(),{...input,target:3},monday);
  const id=data.tasks[0].id;
  data=restore(completeTask(data,id,monday));
  assert.equal(data.tasks[0].progress,1);
  data=completeTask(data,id,monday);
  assert.equal(balance(data),0);
  assert.equal(data.completions.length,0);
  data=restore(completeTask(data,id,monday));
  assert.equal(balance(completeTask(data,id,monday)),6);
  assert.equal(data.completions.length,1);
  const undone=uncompleteTask(data,id,monday);
  assert.equal(undone.tasks[0].progress,2);
  assert.equal(balance(undone),0);
  assert.equal(balance(completeTask(undone,id,monday)),6);
});

test("fixed days skip other dates, expire at the deadline and keep completion records",()=>{
  let data=createTask(fresh(),{...input,cadence:"fixed",frequency:2,weekdays:[2,4],dueDate:"2026-12-31"},monday);
  assert.equal(open(data).length,0);
  data=refresh(restore(data),"2026-12-29");
  assert.equal(open(data).length,1);
  data=completeTask(data,open(data)[0].id,"2026-12-29");
  assert.equal(open(refresh(data,"2026-12-29")).length,0);
  assert.equal(open(refresh(data,"2026-12-30")).length,0);
  data=refresh(data,"2026-12-31");
  assert.equal(open(data).length,1);
  data=refresh(data,"2027-01-05");
  assert.equal(open(data).length,0);
  assert.equal(balance(restore(data)),6);
});

test("weekly quota resets Monday, monthly quota resets on the first, without duplicate awards",()=>{
  for(const cadence of ["weekly","monthly"]){
    let data=createTask(fresh(),{...input,cadence,frequency:2},monday);
    for(const day of [monday,"2026-12-29"]){
      data=refresh(data,day);
      assert.equal(open(data).length,1);
      data=completeTask(data,open(data)[0].id,day);
      assert.equal(open(refresh(data,day)).length,0);
    }
    assert.equal(open(refresh(data,"2026-12-31")).length,0);
    data=refresh(restore(data),"2027-01-01");
    assert.equal(open(data).length,cadence==="weekly"?0:1);
    data=refresh(data,"2027-01-04");
    assert.equal(open(data).length,1);
    assert.equal(refresh(data,"2027-01-04"),data);
    assert.equal(balance(data),12);
    assert.equal(validateData(data),true);
    assert.equal(frequentNames(data).length,1);
  }
});

test("common names rank repeat use, not automatically generated open copies",()=>{
  let data=createTask(fresh(),input,monday);
  data=createTask(data,{...input,title:"散步"},monday);
  data=createTask(data,input,monday);
  assert.deepEqual(frequentNames(data).map(x=>x.title),["阅读文献","散步"]);
  assert.equal(validateData(createTask(data,{...input,coins:21},monday)),false);
});

test("both sliders determine the saved reward without changing earlier awards",()=>{
  let data = fresh();
  const rewards = [];
  for (const importance of [-1,0,1]) {
    for (const motivation of [0,1,2]) {
      const coins = expectedReward(importance,motivation);
      data = createTask(data,{...input,coins,rating:{importance,motivation}},monday);
      data = restore(completeTask(data,data.tasks.at(-1).id,monday));
      rewards.push(coins);
      assert.deepEqual(data.rewards.map(r=>r.amount),rewards);
    }
  }
  assert.deepEqual(rewards,[2,1,1,4,2,1,8,4,2]);
});

test("inbox additions wait until tomorrow even with available slots",()=>{
  let data=createTask(fresh(),input,monday);
  data=createTask(data,{...input,title:"跟读",cadence:"weekly",frequency:3,joinToday:false},monday);
  assert.equal(dailyTasks(restore(data),monday).length,0);
  assert.equal(dailyTasks(refresh(data,"2026-12-29"),"2026-12-29").length,2);
});
test("adding a fourth task appends it and leaves tomorrow automated",()=>{
  let data=fresh();
  for(const title of ["甲","乙","丙","丁"]) data=createTask(data,{...input,title,joinToday:true,rating:{importance:title==="丁"?1:0,motivation:1}},monday);
  const tomorrow="2026-12-29";
  assert.deepEqual(dailyTasks(data,monday).map(t=>t.title),["甲","乙","丙","丁"]);
  assert.equal(dailyTasks(data,tomorrow).length,3);
  assert.equal(dailyTasks(data,tomorrow)[0].title,"丁");
});

test("only the eight most frequent names are suggested",()=>{
  let data=fresh();
  for(let i=1;i<=9;i++) for(let j=0;j<i;j++)
    data=createTask(data,{...input,title:String(i)},monday);
  assert.deepEqual(frequentNames(data).map(t=>t.title),["9","8","7","6","5","4","3","2"]);
  assert.deepEqual(dailyTasks(data,monday),[]);
});

test("blank plans and partial plans survive restore without resetting completed work",()=>{
  const initial=restore(empty());
  assert.deepEqual(Object.values(initial.lines.plan.names),["","",""]);
  const first=createLine(initial,"job","求职");
  const work=createTask(first,{...input,category:"job"},monday);
  const done=completeTask(work,work.tasks[0].id,monday);
  const second=restore(createLine(done,"course","春季学期",{start:monday,end:"2027-04-01"}));
  assert.deepEqual(second.lines.plan.names,{job:"求职",course:"春季学期",speech:""});
  assert.deepEqual(second.completions,done.completions);
  assert.deepEqual(second.rewards,done.rewards);
  assert.throws(()=>createLine(second,"job","替换"));
});

test("same title stays distinct across lines and task types",()=>{
  let data=createLine(fresh(),"job","求职");
  for(const changes of [{},{category:"job"},{cadence:"weekly"}])
    data=createTask(data,{...input,...changes,joinToday:true},monday);
  assert.deepEqual(taskGroups(data,monday).map(group=>group.length),[1,2]);
  assert.equal(dailyTasks(data,monday).length,3);
  assert.equal(dailyTasks({...data,daily:{}},monday).length,3);
  assert.equal(dailyTasks(toggleTodo(data,monday,data.tasks[0].id),monday).length,2);
});

test("future stage only allows explicit selection before start",()=>{
  const stage={start:"2027-01-04",end:"2027-05-01"};
  for(const cadence of ["once","weekly","monthly","fixed"]){
    const initial=createLine(empty(),"course","课程",stage);
    const task={...input,cadence,weekdays:[1]};
    const data=createTask(initial,task,monday);
    assert.equal(dailyTasks({...data,daily:{}},monday).length,0);
    const row=taskGroups(data,monday).flat()[0];
    assert.equal(row.available,true);
    for(const chosen of [toggleTodo(data,monday,row.task.id),createTask(initial,{...task,joinToday:true},monday)]){
      const next=refresh(restore(chosen),monday);
      assert.equal(dailyTasks(next,monday).length,1);
      assert.equal(dailyTasks({...next,daily:{}},monday).length,0);
    }
  }
});
test("active line names ignore surrounding whitespace and full width",()=>{
  const data=createLine(empty(),"job","ABC");
  assert.throws(()=>createLine(data,"course"," Ａbc "));
});
