import test from "node:test";
import assert from "node:assert/strict";
import { emptyData, completeTask, uncompleteTask, balance, dailyTasks, poolTasks, validateData } from "../src/domain.ts";
import { ensurePlanWeek, planFromTasks } from "../src/planWeek.ts";
import { archiveDetails, replaceLine, deleteArchive, focusFirst } from "../src/mainlines.ts";
import { STORAGE_KEY, RECOVERY_KEY, readBackup, loadAppData, saveChange } from "../src/storage.ts";

const day = "2026-12-28";
const plan = {
  names: {job:"求职", course:"秋季学期", speech:"口语"}, focus:"course",
  stages:{course:{start:"2026-10-05",end:"2027-01-03"}},
  items:{job:[],speech:[],course:[{id:"reading",title:"阅读",priority:1,frequency:2}]},
};
const order = ["course","speech","job"];
const lock = {request: (_, fn) => fn()};
function fixture() {
  const initial = ensurePlanWeek({...emptyData(),mainline:{[day]:"course"}},plan,day);
  const old = completeTask(initial,initial.tasks[0].id,day);
  const values = new Map([[STORAGE_KEY,JSON.stringify(old)],
    ["you-did:achievement-names",JSON.stringify(plan)],["you-did:achievement-order",JSON.stringify(order)]]);
  const storage = {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
  return {storage,old,values};
}

test("legacy preferences merge on save without changing the ledger, old plan or weekly focus",async()=>{
  const {storage,old,values}=fixture();
  const base=loadAppData(storage);
  assert.equal(base.error,"");
  assert.equal(values.get(STORAGE_KEY),JSON.stringify(old));
  const {lines,...records}=base.data;
  assert.deepEqual(records,old);
  assert.deepEqual(lines.plan,plan);
  assert.deepEqual(lines.order,order);
  assert.equal(new Set(Object.values(lines.ids)).size,3);
  assert.equal((await saveChange(storage,lock,base,d=>d)).status,"saved");
  values.delete("you-did:achievement-names");
  assert.deepEqual(loadAppData(storage).data,base.data);
  assert.deepEqual(readBackup(values.get(STORAGE_KEY)).value,base.data);
});

test("V1 awards keep the amounts originally earned through migration and restore",async()=>{
  const {storage,old,values}=fixture();
  old.version=1;
  old.rewards[0].amount=5;
  values.set(STORAGE_KEY,JSON.stringify(old));
  const base=loadAppData(storage);
  assert.equal(balance(base.data),5);
  assert.equal(balance(readBackup(base.raw).value),5);
  assert.equal((await saveChange(storage,lock,base,d=>d)).status,"saved");
  const restored=readBackup(values.get(STORAGE_KEY)).value;
  assert.equal(balance(restored),5);
  assert.deepEqual(restored.completions,old.completions);
});

test("repeated same-name semesters isolate task sets without replaying or revoking rewards",()=>{
  const {storage,old}=fixture();
  const {data}=loadAppData(storage);
  const id=data.lines.ids.course;
  const next=replaceLine(data,"course",day,{name:"秋季学期",carry:true});
  assert.notEqual(next.lines.ids.course,id);
  assert.equal(next.lines.ids.job,data.lines.ids.job);
  assert.notEqual(next.lines.plan.items.course[0].id,"reading");
  assert.equal(next.lines.archives[0].unfinished.length,1);
  assert.deepEqual(next.tasks[0],old.tasks[0]);
  assert.deepEqual(next.completions,old.completions);
  assert.deepEqual(next.rewards,old.rewards);
  assert.equal(uncompleteTask(next,old.tasks[0].id,day),next);
  const scheduled=ensurePlanWeek(next,next.lines.plan,day);
  const offered=dailyTasks(scheduled,day,next.lines.plan);
  assert.equal(offered.length,1);
  assert.ok(!old.tasks.some(t=>t.id===offered[0].id));
  const done=completeTask(scheduled,offered[0].id,day);
  const blank=replaceLine(done,"course",day,{name:"搬家",carry:false});
  assert.deepEqual(blank.lines.plan.items.course,[]);
  const saved=readBackup(JSON.stringify(blank)).value;
  assert.deepEqual(archiveDetails(saved,id).completions,old.completions);
  assert.equal(archiveDetails(saved,next.lines.ids.course).tasks.length,2);
  assert.deepEqual(saved.rewards,done.rewards);
  assert.equal(validateData(saved),true);
  saved.lines.archives[0].taskIds.push(old.tasks[0].id);
  assert.throws(()=>readBackup(JSON.stringify(saved)));
});

test("failed recovery write or stale import leaves original records in place",async()=>{
  const {storage,values,old}=fixture();
  const base=loadAppData(storage);
  const replacement=readBackup(JSON.stringify(emptyData())).value;
  const full={...storage,setItem:()=>{throw Error("quota")}};
  assert.equal((await saveChange(full,lock,base,()=>replacement,true)).status,"error");
  assert.equal(values.get(STORAGE_KEY),JSON.stringify(old));
  assert.equal((await saveChange(storage,lock,base,()=>replacement,true)).status,"saved");
  assert.deepEqual(readBackup(values.get(RECOVERY_KEY)).value,base.data);
  const conflict=await saveChange(storage,lock,base,d=>d,true);
  assert.equal(conflict.status,"conflict");
  assert.deepEqual(conflict.snapshot.data,replacement);
  assert.deepEqual(loadAppData(storage).data,replacement);
});

test("future semester keeps old tasks in history and starts recurring tasks on the start date",()=>{
  const {storage,old}=fixture();
  const {data}=loadAppData(storage);
  const stage={start:"2027-01-06",end:"2027-04-05"};
  const next=replaceLine(data,"course",day,{name:"春季学期",carry:true,stage});
  const current=next.lines.plan;
  assert.deepEqual(poolTasks(next,day,"current","course","done"),[]);
  assert.deepEqual(poolTasks(next,day,"archived","course","archived"),[]);
  assert.equal(ensurePlanWeek(next,current,"2027-01-05"),next);
  const started=ensurePlanWeek(next,current,stage.start);
  assert.equal(started.tasks.filter(t=>t.status==="open").length,2);
  assert.deepEqual(started.completions,old.completions);
  assert.deepEqual(started.rewards,old.rewards);
  assert.deepEqual(archiveDetails(started,data.lines.ids.course).completions,old.completions);
});

test("old weekly copies retain their shared ID and frequency including completed tasks",()=>{
  const {old}=fixture();
  const recovered=planFromTasks(old,day);
  assert.deepEqual(recovered.items,plan.items);
  assert.equal(ensurePlanWeek(old,recovered,day),old);
});

test("focus moves to the top without changing the other cards' order",()=>{
  assert.deepEqual(focusFirst(order,"job"),["job","course","speech"]);
  assert.deepEqual(focusFirst(order,"course"),order);
});

test("deleting one archive removes its records but preserves task, goal and tier coins",()=>{
  const {storage}=fixture();
  let data=loadAppData(storage).data;
  const job={...data.tasks[1],id:"cv",category:"job",title:"旧简历",kind:"resume",amount:22};
  data=completeTask({...data,mainline:{[day]:"job"},tasks:[...data.tasks,job],daily:{[day]:["cv",data.tasks[0].id]}},"cv",day);
  const id=data.lines.ids.job;
  data=replaceLine(data,"job",day,{name:"新目标",carry:false});
  data=replaceLine(data,"course",day,{name:"新学期",carry:false});
  assert.ok(data.rewards.some(r=>r.id.startsWith("bonus:")));
  const next=deleteArchive(data,id);
  assert.equal(next.lines.archives.length,1);
  assert.equal(next.lines.archives[0].category,"course");
  assert.deepEqual(next.daily[day],[data.tasks[0].id]);
  assert.equal(next.tasks.length,2);
  assert.equal(next.completions.length,1);
  assert.equal(JSON.stringify(next).includes("旧简历"),false);
  assert.equal(deleteArchive(next,id),next);
  const restored=readBackup(JSON.stringify(next)).value;
  assert.equal(balance(restored),balance(data));
  assert.deepEqual(restored.rewards,next.rewards);
});
