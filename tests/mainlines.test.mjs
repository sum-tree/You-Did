import test from "node:test";
import assert from "node:assert/strict";
import { stageWeeks, completeTask, emptyData, dailyTasks, chooseDaily, calendarDayItems } from "../src/domain.ts";
import { parsePlan, validStage } from "../src/achievementNames.ts";
import { ensurePlanWeek } from "../src/planWeek.ts";

const day = "2026-12-28";
const planFor = (frequency) => ({
  focus: "course", names: {job:"A", course:"B", speech:"C"},
  items: {job:[], course:[{ id:"reading", title:"阅读", priority:1, frequency }], speech:[]},
});
test("stage weeks use local Mondays and inclusive endpoints", () => {
  assert.deepEqual(stageWeeks("2026-11-09","2027-02-21","2026-12-30"),{current:8,total:15});
  assert.deepEqual(stageWeeks("2026-12-27",day,"2026-12-26"),{current:0,total:2});
  assert.deepEqual(stageWeeks(day,day,"2026-12-29"),{current:1,total:1});
  assert.deepEqual(stageWeeks("2026-03-02","2026-03-15","2026-03-09"),{current:2,total:2});
});
test("stages are optional and invalid ranges don't discard a plan", () => {
  const plan = planFor(3);
  assert.deepEqual(parsePlan(JSON.stringify(plan)).stages,{});
  const job = {start:day,end:"2027-01-03"};
  const course = {start:day,end:"2026-12-27"};
  assert.equal(validStage(course),false);
  assert.deepEqual(parsePlan(JSON.stringify({...plan,stages:{job,course}})).stages,{job});
});
test("same-title one-off does not consume a habit occurrence", () => {
  const plan = planFor(2);
  const tasks = [{ id:"once",category:"course",title:"阅读",plannedWeek:day,status:"open" }];
  const data = ensurePlanWeek({...emptyData(),tasks}, plan, day);
  assert.equal(data.tasks.length,3);
  assert.equal(ensurePlanWeek(data,plan,day),data);
});
test("lower frequency stops automatic scheduling but keeps manual choices and history", () => {
  const data = ensurePlanWeek(emptyData(),planFor(5),day);
  const done = completeTask(data,data.tasks[0].id,day);
  const tomorrow = "2026-12-29";
  const plan = planFor(1);
  assert.equal(dailyTasks(done,tomorrow,plan).length,0);
  assert.equal(calendarDayItems(done,tomorrow,true,plan).get(tomorrow)?.length ?? 0,0);
  assert.equal(dailyTasks(done,tomorrow,planFor(2)).length,1);
  const manual = chooseDaily(done,tomorrow,[data.tasks[1].id]);
  assert.equal(dailyTasks(manual,tomorrow,plan).length,1);
  assert.equal(manual.completions.length,1);
});
