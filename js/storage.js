// Farbenfieber – Ergebnisse lokal (localStorage) und zentral im GitHub-Repo (Contents API).
// Keine DOM-Zugriffe; in Node testbar (localStorage/fetch werden über globalThis gelesen).
// Meldungen: `message` ist deutscher Klartext, `code` (+ `params`) der i18n-Schlüssel 'err.<code>' für die Oberfläche.
import { detectLang } from './i18n.js';

const SETTINGS_KEY = 'ff.settings';
const RESULTS_KEY = 'ff.results';
const PENDING_KEY = 'ff.pending';
const MAX_LOCAL = 500;
const MAX_CONFLICT_RETRIES = 3;
const API = 'https://api.github.com';

export const DEFAULT_REPO = 'Alexander10091973/farbenfieber-ergebnisse';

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
    githubToken: '',
    githubRepo: DEFAULT_REPO,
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
  if (typeof next.githubToken === 'string') next.githubToken = next.githubToken.trim();
  if (typeof next.githubRepo === 'string') next.githubRepo = next.githubRepo.trim();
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

// ---------- Warteschlange ----------
export function getPending() {
  const arr = readJson(PENDING_KEY, []);
  return Array.isArray(arr) ? arr : [];
}
function setPending(arr) {
  writeJson(PENDING_KEY, arr.slice(-MAX_LOCAL));
}
function addPending(results) {
  const arr = getPending();
  for (const r of results) if (!arr.some((p) => p.id === r.id)) arr.push(r);
  setPending(arr);
}

/** Merkt alle Spiele dieses Geräts zum Hochladen vor, z. B. wenn der Token erst später eingetragen wird. Doppelte erkennt putMonth an der id. */
export function queueLocalResults() {
  addPending(getLocalResults().filter((r) => r && r.id));
  return getPending().length;
}

// ---------- Base64 UTF-8-sicher ----------
export function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
  }
  return btoa(bin);
}
export function base64ToUtf8(b64) {
  const bin = atob(String(b64 || '').replace(/\s+/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

// ---------- GitHub ----------
class GitHubError extends Error {
  constructor(message, status, code = 'gh.error', params = undefined) {
    super(message);
    this.name = 'GitHubError';
    this.status = status;
    this.code = code;
    if (params) this.params = params;
  }
}

function monthOf(result) {
  const d = result && result.date ? new Date(result.date) : new Date();
  const dd = isNaN(d.getTime()) ? new Date() : d;
  return dd.toISOString().slice(0, 7);
}
function dayOf(result) {
  const d = result && result.date ? new Date(result.date) : new Date();
  const dd = isNaN(d.getTime()) ? new Date() : d;
  return dd.toISOString().slice(0, 10);
}

function repoOf(settings) {
  const repo = String(settings.githubRepo || DEFAULT_REPO).trim().replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '').replace(/\/+$/, '');
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new GitHubError('Repo-Angabe ungültig (Format: besitzer/repo)', 0, 'gh.repoInvalid');
  return repo;
}

function headers(token, accept = 'application/vnd.github+json', json = false) {
  const h = { Accept: accept, 'X-GitHub-Api-Version': '2022-11-28' };
  if (token) h.Authorization = `Bearer ${token}`;
  if (json) h['Content-Type'] = 'application/json';
  return h;
}

async function ghFetch(url, opts) {
  const f = globalThis.fetch;
  if (typeof f !== 'function') throw new GitHubError('Keine Verbindung zu GitHub (fetch fehlt)', 0, 'gh.offline');
  try {
    return await f(url, { cache: 'no-store', ...opts });
  } catch (e) {
    throw new GitHubError('Keine Verbindung zu GitHub', 0, 'gh.offline');
  }
}

async function errorFor(res, ctx = '') {
  let detail = '';
  try { detail = (await res.json()).message || ''; } catch { /* ignorieren */ }
  if (res.status === 401) return new GitHubError('Token ungültig', 401, 'gh.tokenInvalid');
  if (res.status === 403) {
    if (/rate limit/i.test(detail)) return new GitHubError('GitHub-Limit erreicht, bitte später erneut versuchen', 403, 'gh.rateLimit');
    return new GitHubError('Keine Berechtigung (Token braucht Schreibrecht „Contents“ für das Repo)', 403, 'gh.noPermission');
  }
  if (res.status === 404) return new GitHubError('Repo nicht gefunden', 404, 'gh.repoNotFound');
  return new GitHubError(`GitHub-Fehler ${res.status}${ctx ? ' bei ' + ctx : ''}${detail ? ': ' + detail : ''}`, res.status, 'gh.error', { status: res.status, detail: detail ? ': ' + detail : '' });
}

function contentsUrl(repo, path) {
  return `${API}/repos/${repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}`;
}

async function getMonthFile(repo, token, path) {
  const res = await ghFetch(contentsUrl(repo, path), { method: 'GET', headers: headers(token) });
  if (res.status === 404) return { sha: null, list: [] };
  if (!res.ok) throw await errorFor(res, 'Lesen');
  const data = await res.json();
  let text = '';
  if (data && typeof data.content === 'string' && data.content.length > 0 && data.encoding !== 'none') {
    text = base64ToUtf8(data.content);
  } else {
    // Große Dateien (> 1 MB): Inhalt roh nachladen
    const raw = await ghFetch(contentsUrl(repo, path), { method: 'GET', headers: headers(token, 'application/vnd.github.raw+json') });
    if (!raw.ok) throw await errorFor(raw, 'Lesen');
    text = await raw.text();
  }
  let list = [];
  try {
    const parsed = JSON.parse(text || '[]');
    list = Array.isArray(parsed) ? parsed : [];
  } catch {
    list = [];
  }
  return { sha: data.sha || null, list };
}

function commitMessage(results) {
  if (results.length === 1) {
    const r = results[0];
    return `Ergebnis: ${r.winner || '?'} gewinnt (${dayOf(r)})`;
  }
  return `Ergebnisse: ${results.length} Spiele nachgetragen (${dayOf(results[results.length - 1])})`;
}

// Hängt Ergebnisse (alle aus demselben Monat) an die Monatsdatei an. Wirft GitHubError.
async function putMonth(repo, token, month, results) {
  const path = `results/${month}.json`;
  for (let attempt = 0; ; attempt++) {
    const { sha, list } = await getMonthFile(repo, token, path);
    const known = new Set(list.map((r) => r && r.id));
    const add = results.filter((r) => !known.has(r.id));
    if (add.length === 0) return { added: 0 };
    const next = list.concat(add);
    const body = {
      message: commitMessage(add),
      content: utf8ToBase64(JSON.stringify(next, null, 1) + '\n'),
    };
    if (sha) body.sha = sha;
    const res = await ghFetch(contentsUrl(repo, path), {
      method: 'PUT',
      headers: headers(token, 'application/vnd.github+json', true),
      body: JSON.stringify(body),
    });
    if (res.ok) return { added: add.length };
    if ((res.status === 409 || res.status === 422) && attempt < MAX_CONFLICT_RETRIES) continue;
    throw await errorFor(res, 'Schreiben');
  }
}

function groupByMonth(results) {
  const m = new Map();
  for (const r of results) {
    const k = monthOf(r);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(r);
  }
  return m;
}

/**
 * Lädt ein Ergebnis ins GitHub-Repo. Wirft nie; Rückgabe:
 *  {ok:true} | {ok:false, skipped:true, message} (kein Token) | {ok:false, queued:true, message}
 */
export async function uploadResult(result) {
  const s = getSettings();
  if (!result) return { ok: false, skipped: true, code: 'gh.noResult', message: 'Kein Ergebnis' };
  if (!result.id) result.id = makeId();
  if (!s.githubToken) return { ok: false, skipped: true, code: 'gh.noTokenLocal', message: 'Kein GitHub-Token – nur lokal gespeichert' };
  try {
    const repo = repoOf(s);
    await putMonth(repo, s.githubToken, monthOf(result), [result]);
    // Entfernen, falls es noch in der Warteschlange lag
    setPending(getPending().filter((p) => p.id !== result.id));
    // Alte Einträge bei Gelegenheit nachreichen
    if (getPending().length) {
      try { await flushPending(); } catch { /* egal */ }
    }
    return { ok: true, code: 'gh.saved', message: 'Ergebnis bei GitHub gespeichert' };
  } catch (e) {
    addPending([result]);
    return { ok: false, queued: true, code: (e && e.code) || 'gh.uploadFailed', params: e && e.params, message: (e && e.message) || 'Upload fehlgeschlagen', status: e && e.status };
  }
}

/** Versucht alle wartenden Ergebnisse hochzuladen. Rückgabe {sent, remaining, message?}. Wirft nie. */
export async function flushPending() {
  const s = getSettings();
  const pending = getPending();
  if (!pending.length) return { sent: 0, remaining: 0 };
  if (!s.githubToken) return { sent: 0, remaining: pending.length, message: 'Kein GitHub-Token' };
  let repo;
  try { repo = repoOf(s); } catch (e) { return { sent: 0, remaining: pending.length, message: e.message }; }
  let sent = 0;
  let lastError;
  const done = new Set();
  for (const [month, list] of groupByMonth(pending)) {
    try {
      await putMonth(repo, s.githubToken, month, list);
      for (const r of list) done.add(r.id);
      sent += list.length;
    } catch (e) {
      lastError = e;
      if (e && (e.status === 401 || e.status === 403 || e.status === 404 || e.status === 0)) break;
    }
  }
  // Neu laden, falls während des Uploads etwas hinzugekommen ist
  const rest = getPending().filter((p) => !done.has(p.id));
  setPending(rest);
  const out = { sent, remaining: rest.length };
  if (lastError) out.message = lastError.message;
  return out;
}

/** Liest alle Monatsdateien aus results/. Wirft GitHubError mit deutscher Meldung. */
export async function fetchRemoteResults() {
  const s = getSettings();
  const repo = repoOf(s);
  const token = s.githubToken || '';
  const res = await ghFetch(contentsUrl(repo, 'results'), { method: 'GET', headers: headers(token) });
  if (res.status === 404) {
    // Ordner fehlt (noch keine Ergebnisse) oder Repo fehlt?
    const r2 = await ghFetch(`${API}/repos/${repo}`, { method: 'GET', headers: headers(token) });
    if (r2.ok) return [];
    throw await errorFor(r2, 'Lesen');
  }
  if (!res.ok) throw await errorFor(res, 'Lesen');
  const entries = await res.json();
  const files = (Array.isArray(entries) ? entries : [])
    .filter((e) => e && e.type === 'file' && /\.json$/i.test(e.name))
    .sort((a, b) => a.name.localeCompare(b.name));
  const lists = await Promise.all(files.map(async (f) => {
    const r = await ghFetch(contentsUrl(repo, f.path || `results/${f.name}`), {
      method: 'GET',
      headers: headers(token, 'application/vnd.github.raw+json'),
    });
    if (!r.ok) throw await errorFor(r, 'Lesen');
    const text = await r.text();
    let parsed;
    try { parsed = JSON.parse(text); } catch { return []; }
    // Falls doch JSON-Metadaten statt Rohinhalt kamen
    if (parsed && !Array.isArray(parsed) && typeof parsed.content === 'string') {
      try { parsed = JSON.parse(base64ToUtf8(parsed.content)); } catch { return []; }
    }
    return Array.isArray(parsed) ? parsed : [];
  }));
  const seen = new Set();
  const out = [];
  for (const list of lists) {
    for (const r of list) {
      if (!r || !r.id || seen.has(r.id)) continue;
      seen.add(r.id);
      out.push(r);
    }
  }
  out.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  return out;
}

/** Prüft Token + Repo für den Einstellungs-Bildschirm. Rückgabe {ok, message}. Wirft nie. */
export async function testGithubConnection(overrides) {
  const s = { ...getSettings(), ...(overrides || {}) };
  const token = String(s.githubToken || '').trim();
  if (!token) return { ok: false, code: 'gh.noToken', message: 'Kein Token eingetragen' };
  let repo;
  try { repo = repoOf(s); } catch (e) { return { ok: false, code: e.code, message: e.message }; }
  try {
    const res = await ghFetch(`${API}/repos/${repo}`, { method: 'GET', headers: headers(token) });
    if (!res.ok) {
      const e = await errorFor(res, 'Test');
      return { ok: false, code: e.code, ...(e.params ? { params: e.params } : {}), message: e.message };
    }
    const data = await res.json();
    if (data && data.permissions && data.permissions.push === false) {
      return { ok: false, code: 'gh.noWrite', message: 'Keine Berechtigung (Token darf nicht schreiben)' };
    }
    const name = data && data.full_name ? data.full_name : repo;
    return { ok: true, code: 'gh.ok', params: { repo: name }, message: `Verbindung OK: ${name}` };
  } catch (e) {
    return { ok: false, code: (e && e.code) || 'gh.offline', message: (e && e.message) || 'Keine Verbindung zu GitHub' };
  }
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
