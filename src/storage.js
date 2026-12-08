const KEY = 'jm-history';
const MAX = 10;

function store() {
  try {
    const s = window.localStorage;
    const probe = '__jm_probe__';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

export function storageAvailable() {
  return store() !== null;
}

export function getPref(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function setPref(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage unavailable: ignore silently */
  }
}

export function loadHistory() {
  try {
    const raw = store()?.getItem(KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function save(list) {
  try {
    store()?.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
  } catch {
    /* quota or privacy mode: ignore silently */
  }
}

/** Add an entry (newest first, max 10). */
export function addHistory(entry) {
  const list = loadHistory().filter((e) => e.id !== entry.id);
  list.unshift(entry);
  save(list);
  return list.slice(0, MAX);
}

export function deleteHistory(id) {
  const list = loadHistory().filter((e) => e.id !== id);
  save(list);
  return list;
}

export function clearHistory() {
  try {
    store()?.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
