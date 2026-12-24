// Farbenfieber – Online-Bestenlisten (Firebase Realtime Database, REST, ohne SDK und ohne Anmeldung).
//
// rooms/<Schlüssel>/<Spiel>  Ergebnisse eines Raums. Der Schlüssel ist geheim und zufällig (128 Bit); der Host
//                            würfelt ihn und schickt ihn nach jeder Runde an die Mitspieler. Nur wer ihn hat, kann lesen.
// public/<Spiel>             freigegebene Ergebnisse, für alle lesbar.
// proof/<Spiel>              "<Schlüssel>:1|0", für niemanden lesbar: belegt, dass die Freigabe aus dem Raum kommt.
// Die Zugriffsregeln stehen in database.rules.json.
//
// Keine DOM-Zugriffe; in Node testbar.

/** Adresse der Datenbank. Leer = Online-Bestenlisten aus, die App verhält sich wie ohne dieses Modul. */
export const DB_URL = 'https://farbenfieber-e5355-default-rtdb.europe-west1.firebasedatabase.app';

const ROOMS_KEY = 'ff.rooms';
const QUEUE_KEY = 'ff.roomQueue';
const MAX_ROOMS = 100;
const MAX_FETCH_ROOMS = 30;   // „Alle Räume“ lädt höchstens so viele auf einmal
const PUBLIC_LIMIT = 1000;    // muss zu database.rules.json passen
const TIMEOUT_MS = 15000;

let base = DB_URL;
export function configure(url) { base = String(url || '').replace(/\/+$/, ''); }
export const enabled = () => !!base;

function read(key) {
  try {
    const v = JSON.parse(globalThis.localStorage.getItem(key));
    return Array.isArray(v) ? v : [];
  } catch { return []; }
}
function write(key, value) {
  try { globalThis.localStorage.setItem(key, JSON.stringify(value)); } catch (e) { console.warn('Speichern fehlgeschlagen', key, e); }
}

export function makeRoomKey() {
  return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
}
export const isRoomKey = (k) => typeof k === 'string' && /^[0-9a-f]{32}$/.test(k);

// ---------- Räume, in denen dieses Gerät mitgespielt hat ----------
/** Neueste zuerst: {key, code, hostName, isHost, date} */
export function getRooms() { return read(ROOMS_KEY).filter((r) => r && isRoomKey(r.key)); }

export function rememberRoom({ key, code, hostName, isHost, date }) {
  if (!isRoomKey(key)) return;
  const room = { key, code: String(code || '').slice(0, 5), hostName: String(hostName || '').slice(0, 24), isHost: !!isHost, date };
  write(ROOMS_KEY, [room, ...getRooms().filter((r) => r.key !== key)].slice(0, MAX_ROOMS));
}

// ---------- Netz ----------
function onlineError(code, status = 0) {
  return Object.assign(new Error(code), { code, status });
}

async function request(path, { method = 'GET', body, query = '' } = {}) {
  let res;
  try {
    res = await fetch(`${base}/${path}.json${query ? '?' + query : ''}`, {
      method, cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS),
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
  } catch { throw onlineError('online.offline'); }
  if (!res.ok) throw onlineError('online.failed', res.status);
  return res.json();
}

/** Nur was in die Bestenliste gehört, passend zu den Regeln. */
function toRecord(result) {
  return {
    date: result.date,
    winner: String(result.winner || '').slice(0, 24),
    winnerPoints: Number(result.winnerPoints) || 0,
    durationSec: Number(result.durationSec) || 0,
    players: (result.players || []).map((p) => ({ name: String(p.name).slice(0, 24), isBot: !!p.isBot, points: Number(p.points) || 0 }))
  };
}

/** Daten aus dem Netz nie ungeprüft weitergeben. */
function toResults(data, extra = {}) {
  return Object.entries(data && typeof data === 'object' ? data : {})
    .filter(([, g]) => g && typeof g === 'object' && g.players)
    .map(([id, g]) => ({
      id, mode: 'online', date: String(g.date || ''), winner: String(g.winner || ''),
      winnerPoints: Number(g.winnerPoints) || 0, durationSec: Number(g.durationSec) || 0, pub: g.pub === true,
      players: Object.values(g.players).filter((p) => p && p.name)
        .map((p) => ({ name: String(p.name), isBot: p.isBot === true, points: Number(p.points) || 0 })),
      ...extra
    }));
}
const newestFirst = (list) => list.sort((a, b) => b.date.localeCompare(a.date));

// ---------- Hochladen (nur der Host) ----------
let flushing = null;

/** Merkt ein Ergebnis zum Hochladen vor und versucht es gleich. */
export function submitResult(key, result) {
  write(QUEUE_KEY, [...read(QUEUE_KEY).filter((q) => q.id !== result.id), { key, id: result.id, record: toRecord(result) }].slice(-500));
  return flush();
}

/** Lädt Wartendes hoch. Wirft nie; true, wenn nichts mehr wartet. */
export function flush() {
  if (!enabled()) return Promise.resolve(false);
  // Nacheinander, damit während eines Laufs Dazugekommenes sicher mitgeht
  const run = (flushing || Promise.resolve()).then(flushOnce);
  flushing = run;
  return run;
}

/** So viele Ergebnisse warten noch auf den Upload. */
export const pendingCount = () => (enabled() ? read(QUEUE_KEY).length : 0);

async function flushOnce() {
  for (const q of read(QUEUE_KEY)) {
    const path = `rooms/${q.key}/${q.id}`;
    try {
      try {
        await request(path, { method: 'PUT', body: q.record });
      } catch (e) {
        // Abgelehnt, weil es schon da ist (Antwort ging beim letzten Mal verloren)?
        if (e.status !== 401 || !(await request(path))) throw e;
      }
      write(QUEUE_KEY, read(QUEUE_KEY).filter((x) => x.id !== q.id));
    } catch (e) {
      if (e.code === 'online.offline') return false;
      console.warn('Ergebnis nicht hochgeladen', e);
    }
  }
  return read(QUEUE_KEY).length === 0;
}

// ---------- Lesen ----------
/** Ergebnisse eines Raums oder (ohne key) aller Räume dieses Geräts, neueste zuerst. */
export async function fetchRooms(key) {
  const rooms = getRooms().filter((r) => !key || r.key === key).slice(0, MAX_FETCH_ROOMS);
  const lists = await Promise.all(rooms.map(async (r) => toResults(await request(`rooms/${r.key}`), { roomKey: r.key, isHost: r.isHost })));
  return newestFirst(lists.flat());
}

/** Veröffentlichte Ergebnisse aller Räume (die neuesten 1000), neueste zuerst. */
export async function fetchPublic() {
  return newestFirst(toResults(await request('public', { query: `orderBy="date"&limitToLast=${PUBLIC_LIMIT}` })));
}

// ---------- Veröffentlichen / zurückziehen ----------
/** Beides geht nur mit dem Raumschlüssel. Wirft bei Fehlern. */
export async function setPublished(key, result, on) {
  await flush();   // das Ergebnis muss erst im Raum stehen
  await request('', {
    method: 'PATCH',
    body: {
      [`public/${result.id}`]: on ? toRecord(result) : null,
      [`proof/${result.id}`]: `${key}:${on ? 1 : 0}`,
      [`rooms/${key}/${result.id}/pub`]: !!on
    }
  });
}
