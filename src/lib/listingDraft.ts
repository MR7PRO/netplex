// Per-account draft of the "sell" form. Fields → localStorage, image files → IndexedDB.
export interface DraftFields {
  title: string; description: string; price_ils: number; category_id: string;
  region: string; condition: string; brand: string; model: string;
}
export const draftKey = (userId: string) => `netplex:listing-draft:${userId}`;

export function saveDraftFields(userId: string, f: DraftFields, store: Storage = localStorage) {
  try { store.setItem(draftKey(userId), JSON.stringify({ v: 1, savedAt: Date.now(), f })); } catch { /* quota */ }
}
export function loadDraftFields(userId: string, store: Storage = localStorage): { savedAt: number; f: DraftFields } | null {
  try {
    const raw = store.getItem(draftKey(userId));
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (p?.v !== 1 || typeof p.f !== "object" || !p.f) return null;
    return { savedAt: Number(p.savedAt) || 0, f: p.f as DraftFields };
  } catch { return null; }
}
export function clearDraftFields(userId: string, store: Storage = localStorage) {
  try { store.removeItem(draftKey(userId)); } catch { /* ignore */ }
}
export const isDraftEmpty = (f: Partial<DraftFields>) =>
  !f.title && !f.description && !f.price_ils && !f.category_id && !f.region && !f.condition && !f.brand && !f.model;

// ---- images in IndexedDB ----
const DB = "netplex-drafts", OS = "images";
function openDb(): Promise<IDBDatabase | null> {
  return new Promise((res) => {
    if (typeof indexedDB === "undefined") return res(null);
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(OS);
    r.onsuccess = () => res(r.result);
    r.onerror = () => res(null);
  });
}
export async function saveDraftImages(userId: string, files: File[]) {
  const db = await openDb(); if (!db) return;
  await new Promise<void>((res) => {
    const tx = db.transaction(OS, "readwrite");
    tx.objectStore(OS).put(files.map((f) => ({ name: f.name, type: f.type, blob: f })), draftKey(userId));
    tx.oncomplete = () => res(); tx.onerror = () => res(); tx.onabort = () => res();
  });
}
export async function loadDraftImages(userId: string): Promise<File[]> {
  const db = await openDb(); if (!db) return [];
  return new Promise((res) => {
    const r = db.transaction(OS).objectStore(OS).get(draftKey(userId));
    r.onsuccess = () => res(Array.isArray(r.result)
      ? r.result.map((x: { name: string; type: string; blob: Blob }) => new File([x.blob], x.name, { type: x.type }))
      : []);
    r.onerror = () => res([]);
  });
}
export async function clearDraftImages(userId: string) {
  const db = await openDb(); if (!db) return;
  db.transaction(OS, "readwrite").objectStore(OS).delete(draftKey(userId));
}
export function moveItem<T>(arr: T[], from: number, to: number): T[] {
  if (to < 0 || to >= arr.length || from === to) return arr;
  const next = arr.slice(); const [x] = next.splice(from, 1); next.splice(to, 0, x); return next;
}
