import test from "node:test";
import assert from "node:assert/strict";
import { dailyTasks, emptyData, completeTask, validateData } from "../src/domain.ts";
import { loadAppData } from "../src/storage.ts";
import { ensurePlanWeek } from "../src/planWeek.ts";
import { createTask } from "../src/taskCreation.ts";
import { taskGroups, changeTodo, todoRows, toggleTodo } from "../src/todo.ts";

const date = "2026-12-28";
const task = (id,title,extra={})=>({id,title,status:"open",category:"course",priority:1,
  amount:1,kind:"none",dueDate:"",plannedWeek:date,createdAt:date+"T12:00:00",...extra});

test("a new installation starts without sample tasks or storage writes",()=>{
  const {data,error}=loadAppData({getItem:()=>null});
  assert.equal(error,"");
  assert.equal(ensurePlanWeek(data,data.lines.plan,date).tasks.length,0);
  assert.ok(validateData(data));
});
test("pending rows fold repeated habits and identical temporary titles without deleting copies",()=>{
  const items=[task("a","阅读"),task("b"," 阅读 "),task("plan:r:2026-12-28:0","练习"),
    task("plan:r:2026-12-28:1","练习"),task("e","清空",{status:"archived"}),task("f","完成")];
  const data=completeTask({...emptyData(),tasks:items,daily:{[date]:["b"]}},"f",date);
  assert.deepEqual(todoRows(data,date).map(r=>[r.task.id,r.selected]),[["b",true],["plan:r:2026-12-28:0",false]]);
  const next=toggleTodo(toggleTodo(data,date,"b"),date,items[2].id);
  assert.deepEqual(dailyTasks(next,date).map(t=>t.id),[items[2].id]);
  assert.deepEqual(next.tasks,data.tasks);
  assert.deepEqual(next.rewards,data.rewards);
  assert.deepEqual(next.completions,data.completions);
});
test("adding a future task keeps the current selection and original deadline",()=>{
  const data={...emptyData(),tasks:[task("a","A"),task("b","B",{plannedWeek:"2027-01-04",dueDate:"2027-01-07"})]};
  const next=toggleTodo(data,date,"b");
  assert.deepEqual(next.daily[date],["a","b"]);
  assert.equal(next.tasks[1].dueDate,"2027-01-07");
  assert.deepEqual(toggleTodo(next,date,"a").daily[date],["b"]);
  assert.ok(validateData(next));
});

test("editing and deleting a habit preserves prior completions and rewards",()=>{
  const input={title:"阅读",category:"course",frequency:3,cadence:"weekly",coins:4,dueDate:""};
  const data=createTask(loadAppData({getItem:()=>null}).data,input,date);
  const done=completeTask(data,data.tasks[0].id,date);
  const tomorrow="2026-12-29";
  const refreshed=ensurePlanWeek(done,done.lines.plan,tomorrow);
  const edited=changeTodo(refreshed,tomorrow,todoRows(refreshed,tomorrow)[0].task.id,{...input,title:"阅读新版"});
  const row=todoRows(edited,tomorrow)[0];
  assert.equal(row.task.title,"阅读新版");
  const deleted=changeTodo(edited,tomorrow,row.task.id);
  assert.ok(validateData(deleted));
  assert.deepEqual(deleted.rewards,done.rewards);
  assert.deepEqual(deleted.completions,done.completions);
  assert.equal(ensurePlanWeek(deleted,deleted.lines.plan,"2027-01-04").tasks.length,1);
});
test("near deadlines precede importance, then rewards and waiting time",()=>{
  const tasks=[task("a","A",{coins:8,offered:["2026-12-27"]}),task("b","B",{coins:8,createdAt:"2026-12-25T12:00:00"}),
    task("c","C",{coins:1,rating:{importance:1,motivation:1}}),task("d","D",{coins:1,dueDate:"2026-12-30"})];
  assert.deepEqual(dailyTasks({...emptyData(),tasks},date).map(t=>t.id),["d","c","b"]);
});

test("a new month within the same week renews monthly assignments",()=>{
  const last="2026-12-31", first="2027-01-01";
  const data=createTask(loadAppData({getItem:()=>null}).data,
    {title:"月度整理",category:"course",frequency:1,cadence:"monthly",coins:2,dueDate:""},last);
  const done=completeTask(data,data.tasks[0].id,last);
  const next=ensurePlanWeek(done,done.lines.plan,first);
  const assigned=dailyTasks(next,first);
  assert.equal(assigned.length,1);
  assert.notEqual(assigned[0].id,data.tasks[0].id);
});

for(const [cadence,reset] of [["fixed","2026-12-29"],["weekly","2027-01-04"],["monthly","2027-01-01"]]){
  test(cadence+" habit stays in the collection, dims at quota and resets next period",()=>{
    const input={title:"阅读",category:"course",frequency:cadence==="fixed"?7:2,cadence,coins:2,dueDate:"",
      weekdays:cadence==="fixed"?[0,1,2,3,4,5,6]:undefined};
    let data=createTask(loadAppData({getItem:()=>null}).data,input,date);
    let day=date;
    const finish=()=>completeTask(data,taskGroups(data,day)[0][0].task.id,day);
    data=finish();
    if(cadence!=="fixed"){
      assert.equal(taskGroups(data,day)[0][0].complete,false);
      day="2026-12-29";
      data=ensurePlanWeek(data,data.lines.plan,day);
      data=finish();
    }
    const [[row],once]=taskGroups(data,day);
    assert.equal(row.complete,true);
    assert.equal(once.length,0);
    const edited=changeTodo(data,day,row.task.id,{...input,title:"阅读文献"});
    assert.deepEqual(edited.completions,data.completions);
    assert.deepEqual(edited.rewards,data.rewards);
    assert.equal(taskGroups(edited,day)[0][0].task.title,"阅读文献");
    const next=ensurePlanWeek(edited,edited.lines.plan,reset);
    assert.equal(taskGroups(next,reset)[0][0].complete,false);
    assert.equal(taskGroups(next,reset)[0][0].available,true);
  });
}
