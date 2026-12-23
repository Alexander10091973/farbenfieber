import { test } from 'node:test';
import assert from 'node:assert/strict';

assert.equal(typeof globalThis.Peer, 'undefined');
const N = await import('../js/net.js');

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

// ---- Mini-Mock für PeerJS ----
class Emitter {
  constructor() { this.h = {}; }
  on(e, f) { (this.h[e] ||= []).push(f); return this; }
  emit(e, ...a) { for (const f of this.h[e] || []) f(...a); }
}
function makeMockNet() {
  const peers = new Map();
  let n = 0;
  class MockConn extends Emitter {
    constructor(peer, opts) { super(); this.peer = peer; this.opts = opts; this.open = false; this.other = null; this.sent = []; }
    send(msg) {
      if (!this.open) throw new Error('not open');
      this.sent.push(msg);
      const o = this.other;
      setTimeout(() => o.open && o.emit('data', JSON.parse(JSON.stringify(msg))), 0);
    }
    close() {
      if (!this.open) return;
      this.open = false; this.emit('close');
      const o = this.other;
      if (o && o.open) { o.open = false; setTimeout(() => o.emit('close'), 0); }
    }
    // simuliert stilles Funkloch: keine Events
    silentDrop() { this.open = false; this.other.open = false; }
  }
  class MockPeer extends Emitter {
    constructor(id, opts) {
      super();
      if (typeof id === 'object') { opts = id; id = 'rnd' + (++n); }
      this.id = id; this.options = opts; this.destroyed = false; this.disconnected = false;
      MockPeer.instances.push(this);
      setTimeout(() => {
        if (peers.has(id)) { this.emit('error', { type: 'unavailable-id', message: 'taken' }); return; }
        peers.set(id, this);
        this.emit('open', id);
      }, 0);
    }
    connect(id, opts) {
      const local = new MockConn(id, opts);
      this.lastConn = local;
      setTimeout(() => {
        const host = peers.get(id);
        if (!host || host.destroyed) { this.emit('error', { type: 'peer-unavailable' }); return; }
        const remote = new MockConn(this.id, opts);
        local.other = remote; remote.other = local;
        host.emit('connection', remote);
        local.open = true; remote.open = true;
        remote.emit('open'); local.emit('open');
      }, 0);
      return local;
    }
    reconnect() { this.disconnected = false; this.reconnects = (this.reconnects || 0) + 1; this.emit('open', this.id); }
    destroy() { this.destroyed = true; if (peers.get(this.id) === this) peers.delete(this.id); }
  }
  MockPeer.instances = [];
  return { MockPeer, peers };
}

test('makeRoomCode: 5 Zeichen aus A–Z ohne I/O und 2–9', () => {
  const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const c = N.makeRoomCode();
    assert.match(c, /^[A-HJ-NP-Z2-9]{5}$/);
    seen.add(c);
  }
  assert.ok(seen.size > 1900);
  assert.equal(N.normalizeRoomCode(' ab-c d2 '), 'ABCD2');
});

test('ohne window.Peer: Fehler erst beim Aufruf', async () => {
  await assert.rejects(N.hostRoom({}), /PeerJS ist nicht geladen/);
  await assert.rejects(N.joinRoom({ code: 'ABCDE', name: 'x', clientId: 'c' }), /PeerJS ist nicht geladen/);
});

test('getIceServers', () => {
  const d = N.getIceServers({});
  assert.deepEqual(d.map((s) => s.urls), ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478']);
  const turn = { urls: 'turn:t.example:3478', username: 'u', credential: 'p' };
  assert.equal(N.getIceServers({ iceServersJson: JSON.stringify([turn]) }).length, 4);
  assert.deepEqual(N.getIceServers({ iceServersJson: JSON.stringify(turn) })[3], turn);
  assert.equal(N.getIceServers({ iceServersJson: JSON.stringify({ iceServers: [turn, turn] }) }).length, 5);
  assert.equal(N.getIceServers({ iceServersJson: '{kaputt' }).length, 3);
});

test('Host/Client: hello, Nachrichten, ping/pong, Reconnect ersetzt ohne Leave', async () => {
  const { MockPeer } = makeMockNet();
  const ev = [];
  const host = await N.hostRoom({
    code: 'abcde', PeerClass: MockPeer,
    onClientJoin: (id, hello, info) => ev.push(['join', id, hello.name, info.reconnect]),
    onClientMessage: (id, msg) => ev.push(['msg', id, msg.t]),
    onClientLeave: (id) => ev.push(['leave', id]),
  });
  assert.equal(host.code, 'ABCDE');
  assert.equal(MockPeer.instances[0].id, 'farbenfieber-ABCDE');
  assert.equal(MockPeer.instances[0].options.debug, 1);
  assert.ok(MockPeer.instances[0].options.config.iceServers.length >= 3);

  const got = [];
  const statuses = [];
  const cl = await N.joinRoom({
    code: 'ABCDE', name: 'Jürgen', clientId: 'dev1', PeerClass: MockPeer,
    onMessage: (m) => got.push(m), onStatus: (s) => statuses.push(s),
  });
  await tick(5);
  assert.deepEqual(ev[0], ['join', 'dev1', 'Jürgen', false]);
  const clientPeer = MockPeer.instances[1];
  assert.deepEqual(clientPeer.options.config.iceServers, N.DEFAULT_ICE_SERVERS);

  assert.ok(cl.send({ t: 'action', action: { type: 'draw' } }));
  await tick(5);
  assert.deepEqual(ev[1], ['msg', 'dev1', 'action']);
  assert.ok(host.sendTo('dev1', { t: 'view', view: { a: 1 } }));
  host.broadcast({ t: 'lobby', players: [] });
  await tick(5);
  assert.deepEqual(got.map((m) => m.t), ['view', 'lobby']);
  assert.deepEqual(statuses, ['connecting', 'connected']);

  // App neu gestartet: alte Verbindung ist tot, dieselbe clientId kommt neu → ersetzt ohne Leave
  clientPeer.lastConn.silentDrop();
  const cl2 = await N.joinRoom({ code: 'ABCDE', name: 'Jürgen', clientId: 'dev1', PeerClass: MockPeer, onMessage() {}, onStatus() {} });
  await tick(N.DUPLICATE_CHECK_MS + 50);
  assert.deepEqual(ev.filter((e) => e[0] === 'join').length, 2);
  assert.equal(ev[ev.length - 1][3], true);
  assert.equal(ev.some((e) => e[0] === 'leave'), false);
  assert.deepEqual(host.clientIds(), ['dev1']);

  cl.close(); cl2.close();
  await tick(10);
  assert.deepEqual(ev[ev.length - 1], ['leave', 'dev1']);
  host.close();
});

test('Zwei lebende Geräte mit gleicher clientId (auch gleich der des Hosts): beide bleiben im Raum', async () => {
  const { MockPeer } = makeMockNet();
  const joins = [];
  const host = await N.hostRoom({ code: 'DDDDD', PeerClass: MockPeer, hostClientId: 'dup', onClientJoin: (id, h) => joins.push([id, h.name]) });
  const newIds = [];
  const join = (name, clientId) => N.joinRoom({ code: 'DDDDD', name, clientId, PeerClass: MockPeer, onMessage: (m) => assert.notEqual(m.t, 'kicked'), onNewId: (id) => newIds.push(id) });
  const a = await join('A', 'x');
  await tick(5);
  const b = await join('B', 'x');
  const c = await join('C', 'dup');
  await tick(N.DUPLICATE_CHECK_MS + 50);
  assert.deepEqual(joins.map((j) => j[1]).sort(), ['A', 'B', 'C']);
  assert.equal(newIds.length, 2);
  assert.equal(new Set(host.clientIds()).size, 3);
  assert.ok(!host.clientIds().includes('dup'));
  assert.ok(a.isConnected() && b.isConnected() && c.isConnected());
  a.close(); b.close(); c.close(); host.close();
});

test('Beitritt probiert weiter, bis der Host da ist; Abbruch möglich', async () => {
  const { MockPeer } = makeMockNet();
  const st = [];
  const p = N.joinRoom({ code: 'WWWWW', name: 'a', clientId: 'c', PeerClass: MockPeer, retryForMs: 10000, onStatus: (s) => st.push(s) });
  await tick(300);
  const host = await N.hostRoom({ code: 'WWWWW', PeerClass: MockPeer });
  const cl = await p;
  assert.deepEqual(st, ['connecting', 'retrying', 'connected']);
  cl.close(); host.close();
  let stop = false;
  const q = N.joinRoom({ code: 'VVVVV', name: 'a', clientId: 'c', PeerClass: MockPeer, retryForMs: 10000, isCancelled: () => stop });
  setTimeout(() => { stop = true; }, 100);
  await assert.rejects(q, (e) => e.code === 'cancelled');
});

test('Raumcode vergeben -> unavailable-id, ohne Code wird neuer gewürfelt', async () => {
  const { MockPeer } = makeMockNet();
  const h1 = await N.hostRoom({ code: 'QQQQQ', PeerClass: MockPeer });
  await assert.rejects(N.hostRoom({ code: 'QQQQQ', PeerClass: MockPeer }), (e) => e.code === 'unavailable-id' && /vergeben/.test(e.message));
  const h2 = await N.hostRoom({ PeerClass: MockPeer });
  assert.match(h2.code, /^[A-HJ-NP-Z2-9]{5}$/);
  h1.close(); h2.close();
});

test('Raum nicht gefunden -> klare Fehlermeldung', async () => {
  const { MockPeer } = makeMockNet();
  const st = [];
  await assert.rejects(
    N.joinRoom({ code: 'ZZZZZ', name: 'a', clientId: 'c', PeerClass: MockPeer, onStatus: (s) => st.push(s) }),
    /Raum nicht gefunden/,
  );
  assert.deepEqual(st, ['connecting', 'error']);
});

test('Host: disconnected vom Signalserver -> reconnect()', async () => {
  const { MockPeer } = makeMockNet();
  const host = await N.hostRoom({ code: 'RRRRR', PeerClass: MockPeer });
  const p = MockPeer.instances[0];
  p.disconnected = true;
  p.emit('disconnected');
  await tick(1100);
  assert.equal(p.reconnects, 1);
  host.close();
});

test('Client: Abbruch -> reconnecting, sichtbar werden verbindet sofort neu, hello erneut, kein Leave', async () => {
  const { MockPeer } = makeMockNet();
  const visHandlers = [];
  globalThis.document = {
    visibilityState: 'visible',
    addEventListener: (e, f) => { if (e === 'visibilitychange') visHandlers.push(f); },
    removeEventListener: (e, f) => { const i = visHandlers.indexOf(f); if (i >= 0) visHandlers.splice(i, 1); },
  };
  try {
    const joins = [];
    const leaves = [];
    const host = await N.hostRoom({
      code: 'SSSSS', PeerClass: MockPeer,
      onClientJoin: (id, h, i) => joins.push([id, h.name, i.reconnect]),
      onClientLeave: (id) => leaves.push(id),
    });
    const st = [];
    const got = [];
    const cl = await N.joinRoom({ code: 'SSSSS', name: 'Mia', clientId: 'k1', PeerClass: MockPeer, onMessage: (m) => got.push(m), onStatus: (s) => st.push(s) });
    await tick(5);
    const firstClientPeer = MockPeer.instances[MockPeer.instances.length - 1];
    const conn = firstClientPeer.lastConn;
    assert.deepEqual(conn.opts, { reliable: true, serialization: 'json' });
    // Funkloch nur auf Client-Seite sichtbar (Host merkt nichts)
    conn.open = false;
    conn.emit('close');
    assert.equal(cl.isConnected(), false);
    assert.equal(cl.send({ t: 'action' }), false);
    assert.equal(st[st.length - 1], 'reconnecting');
    // App kommt aus dem Hintergrund -> sofort neu verbinden statt Backoff abwarten
    visHandlers.forEach((f) => f());
    await tick(20);
    assert.equal(cl.isConnected(), true);
    assert.equal(st[st.length - 1], 'connected');
    assert.ok(firstClientPeer.destroyed);
    assert.deepEqual(joins, [['k1', 'Mia', false], ['k1', 'Mia', true]]);
    assert.deepEqual(leaves, []);
    host.sendTo('k1', { t: 'view', view: {} });
    await tick(5);
    assert.equal(got[got.length - 1].t, 'view');
    // kicked beendet den Client
    host.kick('k1');
    await tick(5);
    assert.equal(st[st.length - 1], 'closed');
    assert.equal(got[got.length - 1].t, 'kicked');
    cl.close();
    host.close();
    assert.equal(visHandlers.length, 0);
  } finally {
    delete globalThis.document;
  }
});

test('Client: Backoff-Wiederverbindung ohne Sichtbarkeits-Event', async () => {
  const { MockPeer } = makeMockNet();
  const host = await N.hostRoom({ code: 'TTTTT', PeerClass: MockPeer });
  const st = [];
  const cl = await N.joinRoom({ code: 'TTTTT', name: 'A', clientId: 'z', PeerClass: MockPeer, onMessage() {}, onStatus: (s, info) => st.push([s, info.delayMs]) });
  const conn = MockPeer.instances[MockPeer.instances.length - 1].lastConn;
  conn.open = false;
  conn.emit('close');
  assert.deepEqual(st[st.length - 1], ['reconnecting', 1000]);
  await tick(1100);
  assert.equal(cl.isConnected(), true);
  cl.close();
  host.close();
});
