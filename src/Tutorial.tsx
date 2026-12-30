import { focusFirst } from "./mainlines.ts";
import { useEffect, useRef, useState } from "react";
import App from "./App.tsx";
import { Check, Plus, Trash2 } from "lucide-react";
import { defaultNames, modes, validStage, type Plan, type PlannedItem } from "./achievementNames.ts";
import { planFromTasks } from "./planWeek.ts";
import { localDate, type Mainline } from "./domain.ts";
import { loadAppData, saveChange } from "./storage.ts";

const seen = "you-did:tutorial-seen";
const newItem = (): PlannedItem => ({ id: crypto.randomUUID(), title: "", frequency: 3, priority: 1 });
function initialPlan(): Plan {
  try {
    const data = loadAppData(localStorage).data;
    return data.lines?.plan ? structuredClone(data.lines.plan) : planFromTasks(data, localDate());
  } catch {
    return { names: { ...defaultNames }, items: { job: [], course: [], speech: [] }, focus: "job" };
  }
}
export function Tutorial() {
  const [open, setOpen] = useState(() => { try { return new URLSearchParams(location.search).get("tutorial") === "1" || localStorage.getItem(seen) !== "yes"; } catch { return true; } });
  const [step, setStep] = useState(1);
  const original = useRef<string | null>(null);
  const [base, setBase] = useState(initialPlan);
  const [draft, setDraft] = useState(() => structuredClone(base));
  const configKey = () => {
    try { return JSON.stringify(loadAppData(localStorage).data.lines?.plan ?? null); }
    catch { return "unavailable"; }
  };
  if (original.current === null) original.current = configKey();
  const [keep, setKeep] = useState<Partial<Record<Mainline, boolean>>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const reopen = (event: Event) => {
      const page = event instanceof CustomEvent ? event.detail : 1;
      const p = initialPlan();
      original.current = configKey();
      setBase(p);
      setDraft(structuredClone(p));
      setKeep({});
      setStep(page === 2 || page === 3 ? page : 1);
      setError("");
      setOpen(true);
    };
    window.addEventListener("you-did:show-tutorial", reopen);
    return () => window.removeEventListener("you-did:show-tutorial", reopen);
  }, []);
  useEffect(() => { if (open) window.scrollTo(0, 0); }, [open, step]);
  const close = () => { try { localStorage.setItem(seen, "yes"); } catch { /* Allow closing. */ } const url = new URL(location.href); url.searchParams.delete("tutorial"); history.replaceState(null, "", url); setOpen(false); };
  const changed = modes.filter(m => draft.names[m].trim() !== base.names[m]);
  const updateItems = (mode: Mainline, fn: (items: PlannedItem[]) => PlannedItem[]) =>
    setDraft(p => ({ ...p, items: { ...p.items, [mode]: fn(p.items[mode]) } }));
  const firstReady = modes.every(m => {
    const stage = draft.stages?.[m];
    return draft.names[m].trim() && (!stage || validStage(stage));
  });
  const next = () => {
    if (!firstReady) return;
    setDraft(p => ({ ...p, names: Object.fromEntries(modes.map(m => [m, p.names[m].trim()])) as Plan["names"] }));
    setStep(2);
  };
  const chooseKeep = (m: Mainline, value: boolean) => {
    setKeep(k => ({ ...k, [m]: value }));
    updateItems(m, () => value ? structuredClone(base.items[m]) : []);
  };
  async function saveSetup() {
    setSaving(true); setError("");
    try {
      const removed = changed.filter(m => keep[m] === false);
      const snapshot = loadAppData(localStorage);
      if (!snapshot.data.lines || snapshot.error) { setError(snapshot.error || "无法读取主线"); return; }
      if (JSON.stringify(snapshot.data.lines.plan) !== original.current) {
        setError("主线已在其他页面修改，请重新打开设置后再试。"); return;
      }
      const result = await saveChange(localStorage, navigator.locks, snapshot, p => {
        const hidden = new Set(p.tasks.filter(t => t.status === "open" && removed.includes(t.category)).map(t => t.id));
        return {
          ...p,
          lines: { ...p.lines!, plan: draft, order: focusFirst(p.lines!.order, draft.focus) },
          tasks: p.tasks.map(t => hidden.has(t.id) ? { ...t, status: "archived" as const } : t),
          daily: Object.fromEntries(Object.entries(p.daily).map(([d, ids]) => [d, ids.filter(id => !hidden.has(id))])),
        };
      });
      if (result.status !== "saved") { setError(result.message); return; }
      original.current = JSON.stringify(draft);
      setBase(structuredClone(draft));
      setKeep({});
      setStep(3);
    } finally { setSaving(false); }
  }
  function finish() {
    try { sessionStorage.setItem("you-did:daily-intro", "yes"); } catch { /* Navigation still works. */ }
    close();
  }
  if (!open) return <App />;
  const ready = changed.every(m => !base.items[m].length || keep[m] !== undefined) && modes.every(m => new Set(draft.items[m].map(i => i.title.trim())).size === draft.items[m].length && draft.items[m].every(i => i.title.trim() && Number.isInteger(i.frequency) && i.frequency >= 1 && i.frequency <= 100));
  const screen = (addTask?: () => void) => <div className="app-shell">
    <header className="app-header"><div className="wordmark"><span className="brand-mark"><Check size={19} strokeWidth={3}/></span>You Did<span className="brand-dot">!</span></div></header>
    <main>
      <p className="week-range">新手教学 · 第 {step} / 3 页</p>
      {step === 3 ? <>
        <button className="primary tutorial-add" onClick={addTask}><Plus size={18}/>设定临时任务</button>
        <p className="form-note">稍后可在设置-主线与任务中修改</p>
      </>
        : <h1>{step === 1 ? "设定三个当前主线" : "设定日常打卡任务"}</h1>}
      {step === 1 ? <>
        <p className="form-note">明确方向，减少内耗，三个不多也不少</p>
        {modes.map((m, i) => {
          const stage = draft.stages?.[m];
          const setStage = (value?: typeof stage) => setDraft(p => ({
            ...p, stages: { ...p.stages, [m]: value },
          }));
          return <section className="goal-card setup-line" key={m}>
            <div className="section-heading">
              <label className="form-field-label" htmlFor={m}>主线 {i + 1}</label>
              <label className="tutorial-focus"><input type="radio" name="focus" checked={draft.focus === m} onChange={() => setDraft(p => ({ ...p, focus: m }))}/> 本周重点</label>
            </div>
            <input id={m} className={draft.names[m] === defaultNames[m] ? "tutorial-input tutorial-default" : "tutorial-input"} value={draft.names[m]} maxLength={40} placeholder={defaultNames[m]} onChange={e => setDraft(p => ({ ...p, names: { ...p.names, [m]: e.target.value } }))}/>
            <div className="segmented-control" role="group" aria-label={draft.names[m] + "主线类型"}>
              <button className={stage ? "segment-btn" : "segment-btn active"} aria-pressed={!stage} onClick={() => setStage()}>持续型</button>
              <button className={stage ? "segment-btn active" : "segment-btn"} aria-pressed={!!stage} onClick={() => setStage(stage ?? { start: localDate(), end: "" })}>阶段型</button>
            </div>
            {stage && <>
              <div className="stage-dates">
                <label>开始日期<input className="tutorial-input" type="date" min="1900-01-01" max="9999-12-31" value={stage.start} onChange={e => setStage({ ...stage, start: e.target.value })}/></label>
                <label>结束日期<input className="tutorial-input" type="date" min={stage.start} max="9999-12-31" value={stage.end} onChange={e => setStage({ ...stage, end: e.target.value })}/></label>
              </div>
              {stage.start && stage.end && !validStage(stage) && <p role="alert" className="form-note">结束日期不能早于开始日期</p>}
            </>}
          </section>;
        })}
      </> : step === 2 && <>
        <p className="form-note">一种具有周期性的任务，培养好习惯</p>
        {modes.map(m => <section className="goal-card" key={m}>
          <div className="goal-heading"><h3>{draft.names[m]}</h3></div>
          {changed.includes(m) && base.items[m].length > 0 && <div className="settings-section">
            <p>原「{base.names[m]}」下有 {base.items[m].length} 个任务，要保留吗？</p>
            <label><input type="radio" checked={keep[m] === true} onChange={() => chooseKeep(m, true)}/> 保留任务</label>
            <label><input type="radio" checked={keep[m] === false} onChange={() => chooseKeep(m, false)}/> 不保留，重新设置</label>
          </div>}
          {draft.items[m].length > 0 && <div className="tutorial-columns tutorial-column-labels" aria-hidden="true"><span>任务</span><span>每周次数</span><span>优先级</span><span/></div>}
          {draft.items[m].map((item, index) => <div className="tutorial-columns" key={item.id}>
            <input aria-label={`任务 ${index + 1}`} className="tutorial-input" value={item.title} maxLength={100} placeholder="如 简历x5" onChange={e => updateItems(m, list => list.map((v, i) => i === index ? { ...v, title: e.target.value } : v))}/>
            <input aria-label={`每周次数 ${index + 1}`} className="tutorial-input" type="number" min="1" max="100" value={item.frequency} onChange={e => updateItems(m, list => list.map((v, i) => i === index ? { ...v, frequency: Number(e.target.value) } : v))}/>
            <select aria-label={`优先级 ${index + 1}`} className="tutorial-input" value={item.priority} onChange={e => updateItems(m, list => list.map((v, i) => i === index ? { ...v, priority: Number(e.target.value) as 0 | 1 | 2 } : v))}><option value={0}>P0</option><option value={1}>P1</option><option value={2}>P2</option></select>
            <button className="icon-button" aria-label="移除任务" onClick={() => updateItems(m, list => list.filter((_, i) => i !== index))}><Trash2 size={16}/></button>
          </div>)}
          <button className="text-button" onClick={() => updateItems(m, list => [...list, newItem()])}><Plus size={16}/> 添加任务</button>
        </section>)}
      </>}
      {error && <p role="alert" className="form-note">{error}</p>}
      <div className="section-heading tutorial-actions">
        <button className="text-button" disabled={saving} onClick={step === 1 ? close : () => setStep(step - 1)}>{step === 1 ? "稍后设置" : "上一步"}</button>
        <button className="pill-button" disabled={saving || (step === 1 ? !firstReady : step === 2 && !ready)} onClick={step === 1 ? next : step === 2 ? saveSetup : finish}>{saving ? "保存中" : step === 1 ? "下一步" : step === 2 ? "下一页" : "完成"}</button>
      </div>
    </main>
  </div>;
  return step === 3 ? <App key="temporary-tasks" tutorial={screen} /> : screen();
}
