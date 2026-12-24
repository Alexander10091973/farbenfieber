// Farbenfieber – Einstellungen, lokale Ergebnisse und Statistik (localStorage). Online-Listen: siehe online.js.
// Keine DOM-Zugriffe; in Node testbar (localStorage wird über globalThis gelesen).
import { detectLang } from './i18n.js';

const SETTINGS_KEY = 'ff.settings';
const RESULTS_KEY = 'ff.results';
const MAX_LOCAL = 500;

// ---------- localStorage-Hilfen (mit Fallback, falls nicht verfügbar, z. B. privater Modus) ----------
const memoryStore = new Map();
function store() {
  try {
    const ls = globalThis.localStorage;
    if (ls) return ls;
  } catch { /* Zugriff verweigert */ }
  return {
    getItem: (k) => (memoryStore.has(k) ? memoryStore.get(k) : null),
    setItem: (k, v) => { memoryStore.set(k, String(v)); },
    removeItem: (k) => { memoryStore.delete(k); },
  };
}
function readJson(key, fallback) {
  try {
    const raw = store().getItem(key);
    if (raw == null) return fallback;
    const v = JSON.parse(raw);
    return v ?? fallback;
  } catch {
    return fallback;
  }
}
function writeJson(key, value) {
  try {
    store().setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('Speichern fehlgeschlagen', key, e);
  }
}

// ---------- IDs ----------
export function makeId() {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') {
    try { return c.randomUUID(); } catch { /* unsicherer Kontext (http) */ }
  }
  const bytes = new Uint8Array(16);
  if (c && typeof c.getRandomValues === 'function') c.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// ---------- Einstellungen ----------
function defaultSettings() {
  return {
    playerName: '',
    clientId: '',
    iceServersJson: '',
    sound: true,
    lang: detectLang(globalThis.navigator && globalThis.navigator.language),
  };
}

export function getSettings() {
  const saved = readJson(SETTINGS_KEY, {});
  const s = { ...defaultSettings(), ...(saved && typeof saved === 'object' ? saved : {}) };
  if (!s.clientId) {
    s.clientId = makeId();
    writeJson(SETTINGS_KEY, s);
  }
  return s;
}

export function saveSettings(obj) {
  const cur = getSettings();
  const next = { ...cur, ...(obj || {}) };
  if (!next.clientId) next.clientId = cur.clientId; // clientId nie verlieren
  writeJson(SETTINGS_KEY, next);
  return next;
}

// ---------- Lokale Ergebnisse ----------
export function getLocalResults() {
  const arr = readJson(RESULTS_KEY, []);
  return Array.isArray(arr) ? arr : [];
}

export function saveResultLocal(result) {
  if (!result) return getLocalResults();
  if (!result.id) result.id = makeId();
  const arr = getLocalResults().filter((r) => r && r.id !== result.id);
  arr.push(result);
  while (arr.length > MAX_LOCAL) arr.shift();
  writeJson(RESULTS_KEY, arr);
  return arr;
}

/** Bis 1.10 gab es eine Bestenliste über GitHub: gespeicherten Token und Upload-Warteschlange vom Gerät löschen. */
export function removeGithubData() {
  const saved = readJson(SETTINGS_KEY, null);
  if (saved && ('githubToken' in saved || 'githubRepo' in saved)) {
    delete saved.githubToken;
    delete saved.githubRepo;
    writeJson(SETTINGS_KEY, saved);
  }
  try { store().removeItem('ff.pending'); } catch { /* egal */ }
}

// ---------- Statistik ----------
/**
 * @returns {{name, games, wins, points, winRate, isBot}[]} sortiert nach wins (dann winRate, points, Name).
 * points = Summe der gewonnenen Punkte (winnerPoints). winRate = wins/games (0..1).
 */
export function computeStats(results) {
  const map = new Map();
  for (const r of Array.isArray(results) ? results : []) {
    if (!r || !Array.isArray(r.players)) continue;
    const seenInGame = new Set();
    for (const p of r.players) {
      if (!p || !p.name) continue;
      const name = String(p.name).trim();
      const key = name.toLowerCase();
      if (!key || seenInGame.has(key)) continue;
      seenInGame.add(key);
      let e = map.get(key);
      if (!e) {
        e = { name, games: 0, wins: 0, points: 0, winRate: 0, isBot: true };
        map.set(key, e);
      }
      e.games++;
      if (!p.isBot) e.isBot = false;
    }
    const w = r.winner ? String(r.winner).trim().toLowerCase() : '';
    if (w && map.has(w) && seenInGame.has(w)) {
      const e = map.get(w);
      e.wins++;
      e.points += Number(r.winnerPoints) || 0;
    }
  }
  const out = [...map.values()];
  for (const e of out) e.winRate = e.games ? e.wins / e.games : 0;
  out.sort((a, b) => b.wins - a.wins || b.winRate - a.winRate || b.points - a.points || a.name.localeCompare(b.name, 'de'));
  return out;
}
