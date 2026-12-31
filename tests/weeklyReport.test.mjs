import test from "node:test";
import assert from "node:assert/strict";
import {weeklyReport} from "../src/weeklyReport.ts";

test("weekly totals cross years, keep archived names and count distinct days",()=>{
  const c={date:"2026-12-31",category:"job",taskId:"a"};
  const report=weeklyReport({lines:{archives:[{name:"旧目标",category:"job",taskIds:["a"]}]},
    completions:[c,{...c,taskId:"b"},{...c,date:"2027-01-04"}],
    rewards:[{date:c.date,amount:4},{date:"2027-01-03",amount:2},{date:"2026-12-27",amount:3}]},"2027-01-01");
  assert.deepEqual([report.tasks,report.coins,report.active],[2,6,1]);
  assert.equal(report.days[3].tasks,2);
  assert.equal(report.lines.find(l=>l.name==="旧目标").count,1);
});
