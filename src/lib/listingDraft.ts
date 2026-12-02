// Per-account draft of the "sell" form. Fields → localStorage, image files → IndexedDB.
export interface DraftFields {
  title: string; description: string; price_ils: number; category_id: string;
  region: string; condition: string; brand: string; model: string;
}
export const draftKey = (userId: string) => `netplex:listing-draft:${userId}`;

export function saveDraftFields(userId: string, f: DraftFields, store: Storage = localStorage) {
  try { store.setItem(draftKey(userId), JSON.stringify({ v: 1, savedAt: Date.now(), f })); return true; } catch { return false; }
}
export function loadDraftFields(userId: string, store: Storage = localStorage): { savedAt: number; f: DraftFields } | null {
  try {
    const raw = store.getItem(draftKey(userId));
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (p?.v !== 1 || typeof p.f !== "object" || !p.f) return null;
    const stringFields = ["title", "description", "category_id", "region", "condition", "brand", "model"];
    if (stringFields.some((k) => typeof p.f[k] !== "string") || !Number.isFinite(Number(p.f.price_ils))) return null;
    return { savedAt: Number(p.savedAt) || 0, f: { ...p.f, price_ils: Number(p.f.price_ils) } as DraftFields };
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
export interface DraftImage { file?: File; path?: string }
// Serialize writes (including clear) so a slow autosave cannot resurrect a submitted draft.
let imageWrites = Promise.resolve();
export function saveDraftImages(userId: string, files: (File | DraftImage)[]) {
  imageWrites = imageWrites.then(() => writeDraftImages(userId, files));
  return imageWrites;
}
async function writeDraftImages(userId: string, files: (File | DraftImage)[]) {
  const db = await openDb(); if (!db) return;
  await new Promise<void>((res) => {
    const tx = db.transaction(OS, "readwrite");
    tx.objectStore(OS).put(files.map((item) => { const f = item instanceof File ? item : item.file; return { name: f?.name, type: f?.type, blob: f, path: item instanceof File ? undefined : item.path }; }), draftKey(userId));
    tx.oncomplete = () => { db.close(); res(); }; tx.onerror = () => { db.close(); res(); }; tx.onabort = () => { db.close(); res(); };
  });
}
export async function loadDraftImages(userId: string): Promise<DraftImage[]> {
  await imageWrites;
  const db = await openDb(); if (!db) return [];
  return new Promise((res) => {
    const r = db.transaction(OS).objectStore(OS).get(draftKey(userId));
    r.onsuccess = () => {
      const images = Array.isArray(r.result) ? r.result.map((x: { name: string; type: string; blob?: Blob; path?: string }) => ({
        file: x.blob ? new File([x.blob], x.name, { type: x.type }) : undefined, path: x.path,
      })).filter((x: DraftImage) => x.file || x.path) : [];
      db.close(); res(images);
    };
    r.onerror = () => { db.close(); res([]); };
  });
}
export function clearDraftImages(userId: string) {
  return saveDraftImages(userId, []);
}
export function moveItem<T>(arr: T[], from: number, to: number): T[] {
  if (from < 0 || from >= arr.length || to < 0 || to >= arr.length || from === to) return arr;
  const next = arr.slice(); const [x] = next.splice(from, 1); next.splice(to, 0, x); return next;
}
