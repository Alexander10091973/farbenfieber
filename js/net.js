// Farbenfieber – Online-Mehrspieler über PeerJS (WebRTC-Datenkanäle). Host ist autoritativ.
// PeerJS wird global als window.Peer per <script> geladen und hier erst beim Aufruf gelesen,
// damit dieses Modul auch ohne PeerJS (z. B. in Node-Tests) importierbar ist.

export const PEER_PREFIX = 'farbenfieber-';
export const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // ohne I, O, 0, 1
export const PING_INTERVAL_MS = 5000;
export const HEARTBEAT_TIMEOUT_MS = 15000;
export const OPEN_TIMEOUT_MS = 10000;
export const MAX_BACKOFF_MS = 30000;

export const DEFAULT_ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

function randomInt(max) {
  const c = globalThis.crypto;
  if (c && typeof c.getRandomValues === 'function') {
    const a = new Uint32Array(1);
    c.getRandomValues(a);
    return a[0] % max;
  }
  return Math.floor(Math.random() * max);
}

export function makeRoomCode() {
  let s = '';
  for (let i = 0; i < 5; i++) s += ROOM_ALPHABET[randomInt(ROOM_ALPHABET.length)];
  return s;
}

export function normalizeRoomCode(code) {
  return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/** Standard-STUN + zusätzliche Server aus settings.iceServersJson (Array, Objekt oder {iceServers:[...]}). */
export function getIceServers(settings) {
  const list = DEFAULT_ICE_SERVERS.map((s) => ({ ...s }));
  const raw = settings && settings.iceServersJson;
  if (!raw || !String(raw).trim()) return list;
  try {
    let parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (parsed && !Array.isArray(parsed) && Array.isArray(parsed.iceServers)) parsed = parsed.iceServers;
    if (!Array.isArray(parsed)) parsed = [parsed];
    for (const s of parsed) {
      if (!s) continue;
      if (typeof s === 'string') list.push({ urls: s });
      else if (typeof s === 'object' && (typeof s.urls === 'string' || Array.isArray(s.urls))) list.push(s);
    }
  } catch (e) {
    console.warn('iceServersJson ungültig, wird ignoriert', e);
  }
  return list;
}

function getPeerClass(PeerClass) {
  const P = PeerClass || globalThis.Peer;
  if (typeof P !== 'function') {
    const err = new Error('PeerJS ist nicht geladen – Online-Spiel nicht möglich');
    err.code = 'no-peerjs';
    throw err;
  }
  return P;
}

const PEER_ERROR_TEXT = {
  'browser-incompatible': 'Dieser Browser unterstützt kein WebRTC',
  'unavailable-id': 'Raumcode ist schon vergeben',
  'peer-unavailable': 'Raum nicht gefunden (Code prüfen, Host noch online?)',
  'invalid-id': 'Ungültiger Raumcode',
  network: 'Keine Verbindung zum Vermittlungsserver',
  'server-error': 'Vermittlungsserver nicht erreichbar',
  'socket-error': 'Verbindungsfehler zum Vermittlungsserver',
  'socket-closed': 'Verbindung zum Vermittlungsserver getrennt',
  'ssl-unavailable': 'Sichere Verbindung nicht verfügbar',
  webrtc: 'WebRTC-Fehler',
  timeout: 'Zeitüberschreitung beim Verbinden',
  'signal-timeout': 'Zeitüberschreitung beim Vermittlungsserver',
  disconnected: 'Vom Vermittlungsserver getrennt',
};

// code wird von der Oberfläche übersetzt (i18n 'err.<code>'); message bleibt deutscher Klartext.
function netError(code, fallback) {
  const err = new Error(PEER_ERROR_TEXT[code] || fallback || 'Netzwerkfehler');
  err.code = code || 'unknown';
  return err;
}

function addVisibilityListener(fn) {
  const cleanups = [];
  if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
    const h = () => { if (document.visibilityState === 'visible') fn(); };
    document.addEventListener('visibilitychange', h);
    cleanups.push(() => document.removeEventListener('visibilitychange', h));
  }
  if (typeof window !== 'undefined' && window && typeof window.addEventListener === 'function') {
    const h = () => fn();
    window.addEventListener('online', h);
    window.addEventListener('pageshow', h);
    cleanups.push(() => { window.removeEventListener('online', h); window.removeEventListener('pageshow', h); });
  }
  return () => cleanups.forEach((c) => c());
}

function safe(fn, ...args) {
  if (typeof fn !== 'function') return;
  try { fn(...args); } catch (e) { console.error(e); }
}

// =====================================================================================
// HOST
// =====================================================================================

function openHostPeer(P, code, iceServers) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const peer = new P(PEER_PREFIX + code, { config: { iceServers }, debug: 1 });
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try { peer.destroy(); } catch { /* */ }
      reject(netError('signal-timeout', 'Zeitüberschreitung beim Vermittlungsserver'));
    }, OPEN_TIMEOUT_MS + 5000);
    peer.on('open', () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(peer);
    });
    peer.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { peer.destroy(); } catch { /* */ }
      reject(netError(err && err.type, err && err.message));
    });
  });
}

/**
 * Eröffnet einen Raum. Ohne `code` wird ein freier Code gewürfelt (bis zu 5 Versuche).
 * Mit vorgegebenem, bereits belegtem Code: Promise wird mit err.code === 'unavailable-id' abgelehnt.
 * Zusätzliche optionale Parameter: onStatus(status, info), PeerClass (für Tests).
 * onClientJoin(clientId, hello, {reconnect}) wird auch bei Wiederverbindung erneut aufgerufen.
 */
export async function hostRoom({
  code, iceServers, onClientMessage, onClientJoin, onClientLeave, onStatus, PeerClass,
} = {}) {
  const P = getPeerClass(PeerClass);
  const ice = iceServers && iceServers.length ? iceServers : DEFAULT_ICE_SERVERS;

  let peer;
  let roomCode = code ? normalizeRoomCode(code) : '';
  if (roomCode) {
    peer = await openHostPeer(P, roomCode, ice);
  } else {
    let lastErr;
    for (let i = 0; i < 5 && !peer; i++) {
      roomCode = makeRoomCode();
      try {
        peer = await openHostPeer(P, roomCode, ice);
      } catch (e) {
        lastErr = e;
        if (e.code !== 'unavailable-id') throw e;
      }
    }
    if (!peer) throw lastErr;
  }

  let closed = false;
  const clients = new Map(); // clientId -> { conn, lastSeen, hello }
  let reconnectTimer = null;
  let reconnectDelay = 1000;

  const status = (s, info) => safe(onStatus, s, info);

  function currentFor(conn) {
    for (const [id, c] of clients) if (c.conn === conn) return id;
    return null;
  }

  function dropClient(clientId, reason) {
    const c = clients.get(clientId);
    if (!c) return;
    clients.delete(clientId);
    try { c.conn.close(); } catch { /* */ }
    safe(onClientLeave, clientId, reason);
  }

  function rawSend(conn, msg) {
    if (!conn || conn.open === false) return false;
    try { conn.send(msg); return true; } catch (e) { console.warn('Senden fehlgeschlagen', e); return false; }
  }

  function handleConnection(conn) {
    if (closed) { try { conn.close(); } catch { /* */ } return; }
    const pendingTimer = setTimeout(() => {
      // Kein hello innerhalb der Frist → verwerfen
      if (!currentFor(conn)) { try { conn.close(); } catch { /* */ } }
    }, HEARTBEAT_TIMEOUT_MS);

    conn.on('data', (msg) => {
      if (closed || !msg || typeof msg !== 'object') return;
      let clientId = currentFor(conn);
      if (msg.t === 'hello') {
        const id = String(msg.clientId || conn.peer || '');
        if (!id) return;
        clearTimeout(pendingTimer);
        const old = clients.get(id);
        const reconnect = !!old;
        // Erst neue Verbindung eintragen, dann alte schließen → deren close-Event löst kein onClientLeave aus
        clients.set(id, { conn, lastSeen: Date.now(), hello: msg });
        if (old && old.conn !== conn) {
          const oc = old.conn;
          // Lebt die alte Verbindung noch (z. B. zweiter Tab), soll sie nicht zurückkämpfen
          rawSend(oc, { t: 'kicked', reason: 'replaced' });
          setTimeout(() => { try { oc.close(); } catch { /* */ } }, 200);
        }
        safe(onClientJoin, id, msg, { reconnect });
        return;
      }
      if (!clientId) return; // vor hello nichts annehmen
      const c = clients.get(clientId);
      c.lastSeen = Date.now();
      if (msg.t === 'ping') { rawSend(conn, { t: 'pong' }); return; }
      safe(onClientMessage, clientId, msg);
    });

    const onGone = () => {
      clearTimeout(pendingTimer);
      const id = currentFor(conn);
      if (id) dropClient(id, 'closed');
    };
    conn.on('close', onGone);
    conn.on('error', onGone);
    conn.on('iceStateChanged', (state) => { if (state === 'failed' || state === 'closed') onGone(); });
  }

  peer.on('connection', handleConnection);

  function tryReconnectSignalling() {
    if (closed || reconnectTimer) return;
    if (peer.destroyed) return;
    if (!peer.disconnected) return;
    status('reconnecting', { delayMs: reconnectDelay });
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      if (closed || peer.destroyed || !peer.disconnected) return;
      try { peer.reconnect(); } catch (e) { console.warn(e); }
      reconnectDelay = Math.min(reconnectDelay * 2, MAX_BACKOFF_MS);
      // Falls es nicht klappt, kommt wieder 'disconnected'/'error' oder der Check unten
      setTimeout(() => { if (!closed && peer.disconnected) tryReconnectSignalling(); }, 5000);
    }, reconnectDelay);
  }

  peer.on('open', () => { reconnectDelay = 1000; status('connected', { code: roomCode }); });
  peer.on('disconnected', () => tryReconnectSignalling());
  peer.on('error', (err) => {
    const type = err && err.type;
    if (type === 'peer-unavailable') return;
    console.warn('PeerJS-Host-Fehler', type, err);
    status('error', { code: type, message: netError(type, err && err.message).message });
    if (['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected'].includes(type)) tryReconnectSignalling();
  });

  const heartbeat = setInterval(() => {
    const now = Date.now();
    for (const [id, c] of [...clients]) {
      if (now - c.lastSeen > HEARTBEAT_TIMEOUT_MS) dropClient(id, 'timeout');
    }
  }, PING_INTERVAL_MS);

  const removeVis = addVisibilityListener(() => {
    if (closed) return;
    if (peer.disconnected && !peer.destroyed) {
      if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
      reconnectDelay = 1000;
      try { peer.reconnect(); } catch { /* */ }
    }
  });

  status('connected', { code: roomCode });

  return {
    code: roomCode,
    sendTo(clientId, msg) {
      const c = clients.get(clientId);
      return c ? rawSend(c.conn, msg) : false;
    },
    broadcast(msg) {
      for (const c of clients.values()) rawSend(c.conn, msg);
    },
    kick(clientId) {
      const c = clients.get(clientId);
      if (!c) return;
      rawSend(c.conn, { t: 'kicked' });
      clients.delete(clientId);
      setTimeout(() => { try { c.conn.close(); } catch { /* */ } }, 300);
    },
    clientIds() { return [...clients.keys()]; },
    isConnected(clientId) { return clients.has(clientId); },
    close() {
      if (closed) return;
      closed = true;
      clearInterval(heartbeat);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      removeVis();
      for (const c of clients.values()) { try { c.conn.close(); } catch { /* */ } }
      clients.clear();
      try { peer.destroy(); } catch { /* */ }
      status('closed', {});
    },
  };
}

// =====================================================================================
// CLIENT
// =====================================================================================

/**
 * Tritt einem Raum bei. Promise löst auf, sobald die erste Verbindung steht; schlägt der erste
 * Versuch fehl (z. B. Raum nicht gefunden), wird sie mit deutscher Fehlermeldung abgelehnt.
 * Danach: automatische Wiederverbindung mit Backoff (1 s … 30 s), hello wird jedes Mal neu gesendet.
 * Rückgabe zusätzlich: isConnected(), reconnectNow(). Optional PeerClass (Tests).
 */
export async function joinRoom({
  code, name, clientId, iceServers, onMessage, onStatus, PeerClass,
} = {}) {
  const P = getPeerClass(PeerClass);
  const ice = iceServers && iceServers.length ? iceServers : DEFAULT_ICE_SERVERS;
  const roomCode = normalizeRoomCode(code);
  if (!roomCode) throw netError('invalid-id');
  const hostId = PEER_PREFIX + roomCode;

  let closed = false;
  let connected = false;
  let connecting = false;
  let peer = null;
  let conn = null;
  let attempt = 0;
  let retryTimer = null;
  let pingTimer = null;
  let lastSeen = 0;
  let generation = 0;

  const status = (s, info = {}) => safe(onStatus, s, info);

  function teardown() {
    if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
    const c = conn; const p = peer;
    conn = null; peer = null;
    try { if (c) c.close(); } catch { /* */ }
    try { if (p) p.destroy(); } catch { /* */ }
  }

  // Ein Verbindungsversuch: neuer Peer → Verbindung zum Host → hello.
  function connectOnce() {
    const gen = ++generation;
    teardown();
    connecting = true;
    return new Promise((resolve, reject) => {
      let done = false;
      const finish = (err) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        connecting = false;
        if (err) { if (gen === generation) teardown(); reject(err); } else resolve();
      };
      const timer = setTimeout(() => finish(netError('timeout', 'Zeitüberschreitung beim Verbinden')), OPEN_TIMEOUT_MS);

      let p;
      try {
        p = new P({ config: { iceServers: ice }, debug: 1 });
      } catch (e) {
        finish(netError('browser-incompatible', e && e.message));
        return;
      }
      peer = p;
      p.on('error', (err) => {
        if (gen !== generation) return;
        const type = err && err.type;
        if (!done) finish(netError(type, err && err.message));
        else if (type === 'peer-unavailable' || type === 'network' || type === 'webrtc') lost();
      });
      p.on('open', () => {
        if (gen !== generation || done) return;
        const c = p.connect(hostId, { reliable: true, serialization: 'json' });
        if (!c) { finish(netError('peer-unavailable')); return; }
        conn = c;
        c.on('open', () => {
          if (gen !== generation) return;
          lastSeen = Date.now();
          try { c.send({ t: 'hello', name, clientId }); } catch (e) { finish(netError('webrtc', e.message)); return; }
          finish();
        });
        c.on('data', (msg) => {
          if (gen !== generation || !msg || typeof msg !== 'object') return;
          lastSeen = Date.now();
          if (msg.t === 'pong') return;
          if (msg.t === 'kicked') {
            safe(onMessage, msg);
            api.close('kicked');
            return;
          }
          safe(onMessage, msg);
        });
        const gone = () => {
          if (gen !== generation) return;
          if (!done) finish(netError('peer-unavailable', 'Verbindung zum Host abgebrochen'));
          else lost();
        };
        c.on('close', gone);
        c.on('error', gone);
        c.on('iceStateChanged', (st) => { if (st === 'failed' || st === 'closed') gone(); });
      });
    });
  }

  function startPing() {
    if (pingTimer) clearInterval(pingTimer);
    pingTimer = setInterval(() => {
      if (!connected || !conn) return;
      if (Date.now() - lastSeen > HEARTBEAT_TIMEOUT_MS) { lost(); return; }
      try { conn.send({ t: 'ping' }); } catch { lost(); }
    }, PING_INTERVAL_MS);
  }

  function onConnected() {
    connected = true;
    attempt = 0;
    startPing();
    status('connected', { code: roomCode });
  }

  function lost() {
    if (closed || !connected) return;
    connected = false;
    teardown();
    scheduleReconnect();
  }

  function scheduleReconnect(immediate = false) {
    if (closed || connected || connecting) return;
    if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
    const delay = immediate ? 0 : Math.min(1000 * 2 ** attempt, MAX_BACKOFF_MS);
    attempt++;
    status('reconnecting', { attempt, delayMs: delay });
    retryTimer = setTimeout(async () => {
      retryTimer = null;
      if (closed || connected) return;
      try {
        await connectOnce();
        if (closed) { teardown(); return; }
        onConnected();
      } catch (e) {
        if (closed) return;
        scheduleReconnect();
      }
    }, delay);
  }

  const removeVis = addVisibilityListener(() => {
    if (closed) return;
    if (connected) {
      // Nach Hintergrund sofort Lebenszeichen prüfen
      if (Date.now() - lastSeen > HEARTBEAT_TIMEOUT_MS) lost();
      else { try { conn && conn.send({ t: 'ping' }); } catch { lost(); } }
      return;
    }
    if (!connecting) { attempt = 0; scheduleReconnect(true); }
  });

  const api = {
    send(msg) {
      if (!connected || !conn) return false;
      try { conn.send(msg); return true; } catch { lost(); return false; }
    },
    isConnected() { return connected; },
    reconnectNow() { if (!closed && !connected && !connecting) { attempt = 0; scheduleReconnect(true); } },
    close(reason) {
      if (closed) return;
      closed = true;
      connected = false;
      generation++;
      if (retryTimer) clearTimeout(retryTimer);
      removeVis();
      teardown();
      status('closed', { reason: reason || 'user' });
    },
  };

  status('connecting', { code: roomCode });
  try {
    await connectOnce();
  } catch (e) {
    closed = true;
    removeVis();
    teardown();
    status('error', { code: e.code, message: e.message });
    throw e;
  }
  onConnected();
  return api;
}
