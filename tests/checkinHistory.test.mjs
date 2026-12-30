import test from "node:test";
import assert from "node:assert/strict";
import { checkinHistory } from "../src/checkinHistory.ts";

test("each mainline counts daily completions, not reward amounts or distinct titles", () => {
  const date = "2026-12-31";
  const { counts } = checkinHistory([
    { taskId: "plan:a:2026-12-28:0", category: "job", date, amount: 5 },
    { taskId: "temporary", category: "job", date, amount: 1 },
    { taskId: "auto:2026-12-28:english:1", category: "speech", date },
    { taskId: "course", category: "course", date },
  ], date);
  assert.deepEqual([...counts.job], [[date, 2]]);
  assert.deepEqual([...counts.course], [[date, 1]]);
  assert.deepEqual([...counts.speech], [[date, 1]]);
});
test("21 local weeks include today and exclude future and older completions", () => {
  const records = ["2026-08-09","2026-08-10","2027-01-01","2027-01-02"]
    .map(date => ({ date, category: "speech" }));
  const { dates, counts } = checkinHistory(records, "2027-01-01");
  assert.equal(dates[0], "2026-08-10");
  assert.equal(dates.at(-1), "2027-01-01");
  assert.deepEqual([...counts.speech.keys()], ["2026-08-10", "2027-01-01"]);
});
