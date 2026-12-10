import { useEffect, useState, type ReactNode } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { defaultNames, modes, readPlan, savePlan, type Plan, type PlannedItem } from "./achievementNames.ts";
import { localDate, weekStart, type Mainline } from "./domain.ts";
import { loadData, saveChange } from "./storage.ts";

const seen = "you-did:tutorial-seen";
const newItem = (): PlannedItem => ({ id: crypto.randomUUID(), title: "", frequency: 3, priority: 1 });
function initialPlan(): Plan {
  const saved = readPlan();
  if (saved) return structuredClone(saved);
  const items: Plan["items"] = { job: [], course: [], speech: [] };
  try {
    const data = loadData(localStorage).data;
    const week = weekStart(localDate());
    for (const task of data.tasks.filter(t => t.plannedWeek === week && t.status === "open")) {
      const list = items[task.category];
      const existing = list.find(i => i.title === task.title);
      if (existing) existing.frequency = Math.min(100, existing.frequency + 1);
      else list.push({ id: crypto.randomUUID(), title: task.title, frequency: 1, priority: task.priority });
    }
  } catch { /* Start with empty task lists if local records are unavailable. */ }
  return { names: { ...defaultNames }, items, focus: "job" };
}
export function Tutorial({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(() => { try { return new URLSearchParams(location.search).get("tutorial") === "1" || localStorage.getItem(seen) !== "yes"; } catch { return true; } });
  const [step, setStep] = useState(1);
  const [base, setBase] = useState(initialPlan);
  const [draft, setDraft] = useState(initialPlan);
  const [keep, setKeep] = useState<Partial<Record<Mainline, boolean>>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const reopen = () => { const p = initialPlan(); setBase(p); setDraft(structuredClone(p)); setKeep({}); setStep(1); setError(""); setOpen(true); };
    window.addEventListener("you-did:show-tutorial", reopen);
    return () => window.removeEventListener("you-did:show-tutorial", reopen);
  }, []);
  const close = () => { try { localStorage.setItem(seen, "yes"); } catch { /* Allow closing. */ } const url = new URL(location.href); url.searchParams.delete("tutorial"); history.replaceState(null, "", url); setOpen(false); };
  const changed = modes.filter(m => draft.names[m].trim() !== base.names[m]);
  const updateItems = (mode: Mainline, fn: (items: PlannedItem[]) => PlannedItem[]) =>
    setDraft(p => ({ ...p, items: { ...p.items, [mode]: fn(p.items[mode]) } }));
  const next = () => {
    if (modes.some(m => !draft.names[m].trim())) return;
    setDraft(p => ({ ...p, names: Object.fromEntries(modes.map(m => [m, p.names[m].trim()])) as Plan["names"] }));
    setStep(2);
  };
  const chooseKeep = (m: Mainline, value: boolean) => {
    setKeep(k => ({ ...k, [m]: value }));
    updateItems(m, () => value ? structuredClone(base.items[m]) : []);
  };
  async function finish() {
    setSaving(true); setError("");
    try {
      const removed = changed.filter(m => keep[m] === false);
      if (removed.length) {
        const snapshot = loadData(localStorage);
        const result = await saveChange(localStorage, navigator.locks, snapshot, p => ({ ...p, tasks: p.tasks.map(t => t.status === "open" && removed.includes(t.category) ? { ...t, status: "archived" as const } : t), daily: Object.fromEntries(Object.entries(p.daily).map(([d, ids]) => [d, ids.filter(id => !p.tasks.some(t => t.id === id && t.status === "open" && removed.includes(t.category)))])) }));
        if (result.status !== "saved") { setError(result.message); return; }
      }
      if (!savePlan(draft)) { setError("无法保存设置，请检查浏览器本地存储。"); return; }
      try { sessionStorage.setItem("you-did:daily-intro", "yes"); } catch { /* Navigation still works. */ }
      close();
    } finally { setSaving(false); }
  }
  if (!open) return <>{children}</>;
  const ready = changed.every(m => !base.items[m].length || keep[m] !== undefined) && modes.every(m => new Set(draft.items[m].map(i => i.title.trim())).size === draft.items[m].length && draft.items[m].every(i => i.title.trim() && Number.isInteger(i.frequency) && i.frequency >= 1 && i.frequency <= 100));
  return <div className="app-shell">
    <header className="app-header"><div className="wordmark"><span className="brand-mark"><Check size={19} strokeWidth={3}/></span>You Did<span className="brand-dot">!</span></div></header>
    <main>
      <p className="week-range">新手教学 · 第 {step} / 2 页</p>
      <h1>{step === 1 ? "设定三个任务大类" : "设定任务小类"}</h1>
      {step === 1 ? <>
        <p className="form-note">这是成就板块的一部分，三个不多也不少</p>
        {modes.map((m, i) => <section className="goal-card" key={m}>
          <label className="form-field-label">成就板块 {i + 1}
            <input className="tutorial-input" value={draft.names[m]} maxLength={40} placeholder={["找工作", "课程作业", "口语"][i]} onChange={e => setDraft(p => ({ ...p, names: { ...p.names, [m]: e.target.value } }))}/>
          </label>
        </section>)}
      </> : <>
        <p className="form-note">这是每日任务的一部分，记得选择一个板块为本周重点</p>
        <p className="form-note">完成所有任务，成就才能达到100%哦，注意量力而行</p>
        {modes.map(m => <section className="goal-card" key={m}>
          <div className="goal-heading"><h3>{draft.names[m]}</h3></div>
          {changed.includes(m) && base.items[m].length > 0 && <div className="settings-section">
            <p>原「{base.names[m]}」下有 {base.items[m].length} 个小任务，要保留吗？</p>
            <label><input type="radio" checked={keep[m] === true} onChange={() => chooseKeep(m, true)}/> 保留小任务</label>
            <label><input type="radio" checked={keep[m] === false} onChange={() => chooseKeep(m, false)}/> 不保留，重新设置</label>
          </div>}
          {draft.items[m].length > 0 && <div className="tutorial-columns tutorial-column-labels" aria-hidden="true"><span>小任务</span><span>每周次数</span><span>优先级</span><span/></div>}
          {draft.items[m].map((item, index) => <div className="tutorial-columns" key={item.id}>
            <input aria-label={`小任务 ${index + 1}`} className="tutorial-input" value={item.title} maxLength={100} placeholder="如 简历x5" onChange={e => updateItems(m, list => list.map((v, i) => i === index ? { ...v, title: e.target.value } : v))}/>
            <input aria-label={`每周次数 ${index + 1}`} className="tutorial-input" type="number" min="1" max="100" value={item.frequency} onChange={e => updateItems(m, list => list.map((v, i) => i === index ? { ...v, frequency: Number(e.target.value) } : v))}/>
            <select aria-label={`优先级 ${index + 1}`} className="tutorial-input" value={item.priority} onChange={e => updateItems(m, list => list.map((v, i) => i === index ? { ...v, priority: Number(e.target.value) as 0 | 1 | 2 } : v))}><option value={0}>P0</option><option value={1}>P1</option><option value={2}>P2</option></select>
            <button className="icon-button" aria-label="移除小任务" onClick={() => updateItems(m, list => list.filter((_, i) => i !== index))}><Trash2 size={16}/></button>
          </div>)}
          <button className="text-button" onClick={() => updateItems(m, list => [...list, newItem()])}><Plus size={16}/> 添加小任务</button>
          <label className="tutorial-focus"><input type="radio" name="focus" checked={draft.focus === m} onChange={() => setDraft(p => ({ ...p, focus: m }))}/> 本周重点</label>
        </section>)}
      </>}
      {error && <p role="alert" className="form-note">{error}</p>}
      <div className="section-heading tutorial-actions">
        <button className="text-button" onClick={step === 1 ? close : () => setStep(1)}>{step === 1 ? "稍后设置" : "上一步"}</button>
        <button className="pill-button" disabled={saving || (step === 1 ? modes.some(m => !draft.names[m].trim()) : !ready)} onClick={step === 1 ? next : () => void finish()}>{step === 1 ? "下一步" : saving ? "保存中" : "保存成就"}</button>
      </div>
    </main>
  </div>;
}
