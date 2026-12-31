import { defaultNames, modes, parsePlan } from "./achievementNames.ts";
import { newLines, validOrder } from "./mainlines.ts";
import { emptyData, normalizeData, upgradeData, validateData } from "./domain.ts";
import type { AppData } from "./domain.ts";

export const RECOVERY_KEY = "you-did:before-restore";
export const STORAGE_KEY = "you-did:v1";
export interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
export interface Snapshot {
  data: AppData;
  error: string;
  raw: string | null;
  migrating?: boolean;
}
export interface WriteLock {
  request<T>(name: string, callback: () => T | PromiseLike<T>): Promise<T>;
}
export type SaveResult = {
  status: "saved" | "conflict" | "error";
  snapshot: Snapshot;
  message: string;
  attempted?: AppData;
};
export const WRITE_LOCK = `${STORAGE_KEY}:write`;
export function loadData(storage: Store, preserveAwards = false): Snapshot {
  let raw: string | null = null;
  try {
    raw = storage.getItem(STORAGE_KEY);
    if (raw === null) return { data: emptyData(), error: "", raw: null };
    // Older versions are upgraded in memory; the stored text is rewritten only by
    // the next real save, so conflict checks still compare against what is stored.
    const data = upgradeData(JSON.parse(raw), preserveAwards);
    if (!data) throw new Error("invalid");
    return { data, error: "", raw };
  } catch {
    return {
      data: emptyData(),
      error:
        "无法读取本地记录。原数据已保留，请先导出原始记录，再导入有效备份。",
      raw,
    };
  }
}
// Read legacy preferences only before the first unified save. Never mutate
// storage during load; saving the plan and the ledger is a single locked write.
export function loadAppData(storage: Store): Snapshot {
  const snapshot = loadData(storage, true);
  if (snapshot.error || snapshot.data.lines) return snapshot;
  try {
    const rawPlan = storage.getItem("you-did:achievement-names");
    const plan = rawPlan ? parsePlan(rawPlan) : null;
    if (rawPlan && !plan) throw new Error();
    const rawOrder = storage.getItem("you-did:achievement-order");
    const order = rawOrder ? JSON.parse(rawOrder) : modes;
    if (!validOrder(order)) throw new Error();
    // First-time users start with an empty plan, never the legacy sample schedule.
    const initial = snapshot.raw === null && !plan ? {
      names: { ...defaultNames }, items: { job: [], course: [], speech: [] }, focus: "job" as const,
    } : plan;
    const data = { ...snapshot.data, lines: newLines(initial, order),
      ...(initial && !plan ? { planSchedule: true } : {}) };
    if (!validateData(data)) throw new Error();
    return { ...snapshot, data, migrating: snapshot.raw !== null || !!rawPlan || !!rawOrder };
  } catch {
    return { ...snapshot, error: "主线配置无法读取，原记录已保留，已暂停写入。" };
  }
}

// Old standalone exports have no plan. Never attach the destination device's habits.
export function readBackup(raw: string) {
  const data = upgradeData(JSON.parse(raw), true);
  if (!data) throw new Error("invalid");
  const value = normalizeData(data);
  const legacy = !value.lines;
  value.lines ??= newLines();
  if (!validateData(value)) throw new Error("invalid");
  return { value, legacy };
}

export function recoveryBackup(): string | null {
  try { return localStorage.getItem(RECOVERY_KEY); } catch { return null; }
}

// All app writes, including backup replacement, must use the same origin-wide lock.
// Comparing the raw snapshot also protects forms opened before a storage event arrives.
export async function saveChange(
  storage: Store,
  locks: WriteLock | undefined,
  base: Snapshot,
  change: (previous: AppData) => AppData,
  restore = false,
): Promise<SaveResult> {
  let attempted: AppData | undefined;
  try {
    attempted = change(base.data);
    if (!validateData(attempted))
      return {
        status: "error",
        snapshot: base,
        message: "本次改动无效，未写入记录。",
      };
    if (!locks)
      return {
        status: "error",
        snapshot: base,
        attempted,
        message:
          "当前浏览器不支持安全的多页面保存，已暂停写入。请导出待保存备份，再使用新版浏览器打开正式网站。",
      };
    return await locks.request(WRITE_LOCK, () => {
      const current = base.data.lines || base.error ? loadAppData(storage) : loadData(storage);
      if ((base.error && !restore) || (current.error && (!restore || current.raw === null)))
        return {
          status: "error",
          snapshot: current,
          attempted,
          message: current.error || base.error,
        };
      if (current.raw !== base.raw)
        return {
          status: "conflict",
          snapshot: current,
          attempted,
          message:
            "另一页面已更新记录，本次改动未保存。输入仍保留，可先导出待保存备份，再关闭并重新打开编辑窗口，核对最新记录。",
        };
      const raw = JSON.stringify(attempted);
      let previousRecovery: string | null = null;
      try {
        if (restore && current.raw !== null && raw !== current.raw) {
          previousRecovery = storage.getItem(RECOVERY_KEY);
          storage.setItem(RECOVERY_KEY, current.error ? current.raw : JSON.stringify(base.data));
        }
        if (raw !== current.raw) storage.setItem(STORAGE_KEY, raw);
        return {
          status: "saved",
          snapshot: { data: attempted!, raw, error: "" },
          message: "",
        };
      } catch {
        if (previousRecovery !== null) {
          try { storage.setItem(RECOVERY_KEY, previousRecovery); } catch { /* The main record is still intact. */ }
        }
        return {
          status: "error",
          snapshot: current,
          attempted,
          message:
            "本地保存失败，本次改动未写入。请导出待保存备份，并检查浏览器存储空间。",
        };
      }
    });
  } catch {
    return {
      status: "error",
      snapshot: base,
      attempted,
      message: "无法安全保存，本次改动未写入。请导出待保存备份后重试。",
    };
  }
}
