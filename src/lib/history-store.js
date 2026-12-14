export const HIST_KEY = 'sab3a_history';
const DB_NAME = 'mohandis-alhosas-history';
const STORE = 'plans';
const FILE_STORE = 'lesson-files';
const MAX_HISTORY = 10;
const MAX_LOCAL_BYTES = 3 * 1024 * 1024;

const idFor = (item, index) => String(item.id || `${item.t || 0}-${index}`);
const sorted = (items) => [...items].sort((a, b) => Number(b.t || 0) - Number(a.t || 0));
const bytes = (value) => new TextEncoder().encode(JSON.stringify(value)).byteLength;

function localHistory() {
  try { return JSON.parse(localStorage.getItem(HIST_KEY) || '[]').map((item, i) => ({ ...item, id: idFor(item, i) })); } catch { return []; }
}
function saveLocal(items) {
  try {
    const kept = sorted(items).slice(0, MAX_HISTORY);
    while (kept.length && bytes(kept) > MAX_LOCAL_BYTES) kept.pop();
    localStorage.setItem(HIST_KEY, JSON.stringify(kept));
    return true;
  } catch { return false; }
}
function openDB() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 2);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'id' });
      if (!req.result.objectStoreNames.contains(FILE_STORE)) req.result.createObjectStore(FILE_STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('history_db_open_failed'));
  });
}
function request(req) { return new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); }); }
async function allInDB(db) { return request(db.transaction(STORE, 'readonly').objectStore(STORE).getAll()); }
async function getFilePayload(db, id) { return request(db.transaction(FILE_STORE, 'readonly').objectStore(FILE_STORE).get(String(id))); }
async function putPayload(db, id, files) {
  const tx = db.transaction(FILE_STORE, 'readwrite');
  if (files?.length) tx.objectStore(FILE_STORE).put({ id: String(id), files });
  else tx.objectStore(FILE_STORE).delete(String(id));
  await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error); });
}
async function migrateLegacy(db) {
  const stored = (await allInDB(db)).map((item, i) => ({ ...item, id: idFor(item, i) }));
  const legacy = localHistory();
  if (!legacy.length) return stored;
  const merged = new Map(stored.map((item) => [item.id, item]));
  for (const item of legacy) if (!merged.has(item.id)) merged.set(item.id, item);
  const result = sorted([...merged.values()]).slice(0, MAX_HISTORY);
  await replacePlans(db, result);
  try { localStorage.removeItem(HIST_KEY); } catch { /* keep the existing copy if cleanup is unavailable */ }
  return result;
}
async function replacePlans(db, items) {
  const tx = db.transaction(STORE, 'readwrite');
  const store = tx.objectStore(STORE);
  store.clear();
  for (const item of items) store.put(item);
  await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error); });
}

export async function loadHistory() {
  try {
    const db = await openDB();
    if (!db) return sorted(localHistory()).slice(0, MAX_HISTORY);
    const result = await migrateLegacy(db);
    db.close();
    return result;
  } catch { return sorted(localHistory()).slice(0, MAX_HISTORY); }
}

export async function loadHistoryEntry(id) {
  const entry = (await loadHistory()).find((item) => item.id === String(id));
  if (!entry) return null;
  try {
    const db = await openDB();
    if (!db) return entry;
    const payload = await getFilePayload(db, id);
    db.close();
    return { ...entry, files: payload?.files || [] };
  } catch { return entry; }
}

export async function addHistory(entry) {
  const id = String(entry.id || `${entry.t || Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const { files = [], ...meta } = entry;
  const item = { ...meta, id, hasFiles: files.length > 0 };
  try {
    const db = await openDB();
    if (!db) {
      const list = localHistory();
      const fallbackItem = { ...item, hasFiles: false };
      const ok = saveLocal([fallbackItem, ...list.filter((x) => x.id !== id)]);
      return { ...fallbackItem, files: [], saved: ok, filesOmitted: files.length > 0 };
    }
    await migrateLegacy(db);
    await putPayload(db, id, files);
    const old = (await allInDB(db)).map((x, i) => ({ ...x, id: idFor(x, i) }));
    const prior = old.find((x) => x.id === id);
    const merged = sorted([item, ...old.filter((x) => x.id !== id)]).slice(0, MAX_HISTORY);
    await replacePlans(db, merged);
    if (prior?.hasFiles && !files.length) await putPayload(db, id, []);
    const keepIds = new Set(merged.map((x) => x.id));
    const oldPayloads = await request(db.transaction(FILE_STORE, 'readonly').objectStore(FILE_STORE).getAll());
    const tx = db.transaction(FILE_STORE, 'readwrite');
    for (const payload of oldPayloads) if (!keepIds.has(payload.id)) tx.objectStore(FILE_STORE).delete(payload.id);
    await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error); });
    db.close();
    return { ...item, files, saved: true, filesOmitted: false };
  } catch {
    const list = localHistory();
    const fallbackItem = { ...item, hasFiles: false };
    const ok = saveLocal([fallbackItem, ...list.filter((x) => x.id !== id)]);
    return { ...fallbackItem, files: [], saved: ok, filesOmitted: files.length > 0 };
  }
}

export async function deleteHistory(id) {
  try {
    const db = await openDB();
    if (!db) { saveLocal(localHistory().filter((x) => x.id !== String(id))); return; }
    await migrateLegacy(db);
    const tx = db.transaction([STORE, FILE_STORE], 'readwrite');
    tx.objectStore(STORE).delete(String(id));
    tx.objectStore(FILE_STORE).delete(String(id));
    await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error); });
    db.close();
  } catch { saveLocal(localHistory().filter((x) => x.id !== String(id))); }
}
