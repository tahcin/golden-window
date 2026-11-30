// Saved checks live in IndexedDB on this device only. Nothing here is uploaded.
import type { TestRecord } from "./types";

const DB = "golden-window";
const STORE = "tests";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const r = run(db.transaction(STORE, mode).objectStore(STORE));
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export async function saveTest(t: TestRecord) {
  try {
    await tx("readwrite", (s) => s.put(t));
  } catch {
    /* private window or storage blocked: the result still shows */
  }
}

export async function listTests(): Promise<TestRecord[]> {
  try {
    const all = await tx<TestRecord[]>("readonly", (s) => s.getAll());
    return all.sort((a, b) => a.at - b.at);
  } catch {
    return [];
  }
}

export async function deleteTest(id: string) {
  try {
    await tx("readwrite", (s) => s.delete(id));
  } catch {
    /* ignore */
  }
}
