// Der erste Teil läuft überall. Die Prüfung der Zugriffsregeln braucht den Firebase-Emulator:
//   java -jar firebase-database-emulator-v4.11.2.jar --port 9000
//   FF_DB_EMULATOR=http://127.0.0.1:9000 node --test tests/online.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as online from '../js/online.js';

const EMU = process.env.FF_DB_EMULATOR;
const realFetch = globalThis.fetch;
let mem;
function reset() {
  mem = new Map();
  globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
  globalThis.fetch = realFetch;
  online.configure('https://db.example');
}

const game = (id, date = '2026-12-24T12:00:00.000Z') => ({
  id, date, mode: 'online', winner: 'Mia', winnerPoints: 20, durationSec: 60, rounds: 1,
  players: [{ name: 'Mia', isBot: false, points: 0, cards: 0 }, { name: 'Tom', isBot: false, points: 20, cards: 2 }]
});
const json = (v, status = 200) => new Response(JSON.stringify(v), { status });

test('ohne Adresse ist alles aus', async () => {
  reset();
  online.configure('');
  assert.equal(online.enabled(), false);
  globalThis.fetch = () => assert.fail('kein Netzzugriff erwartet');
  assert.equal(await online.flush(), false);
});

test('Räume: neuester zuerst, nicht doppelt, ungültige Schlüssel ignoriert', () => {
  reset();
  const a = online.makeRoomKey(), b = online.makeRoomKey();
  assert.ok(online.isRoomKey(a));
  online.rememberRoom({ key: a, code: 'AAAAA', isHost: true });
  online.rememberRoom({ key: b, code: 'BBBBB' });
  online.rememberRoom({ key: a, code: 'AAAAA', isHost: true });
  online.rememberRoom({ key: '../public', code: 'X' });
  assert.deepEqual(online.getRooms().map((r) => r.code), ['AAAAA', 'BBBBB']);
});

test('ohne Netz bleibt das Ergebnis in der Warteschlange und geht später raus', async () => {
  reset();
  const key = online.makeRoomKey();
  globalThis.fetch = async () => { throw new TypeError('offline'); };
  assert.equal(await online.submitResult(key, game('g1')), false);
  const sent = [];
  globalThis.fetch = async (url, o) => { sent.push([o.method, url]); return json({}); };
  assert.equal(await online.flush(), true);
  assert.deepEqual(sent, [['PUT', `https://db.example/rooms/${key}/g1.json`]]);
});

test('schon vorhandenes Ergebnis gilt als hochgeladen, ein abgelehntes hält andere nicht auf', async () => {
  reset();
  const key = online.makeRoomKey();
  globalThis.fetch = async (url, o) => (o.method === 'PUT' ? json({ error: 'Permission denied' }, 401) : json(url.endsWith('/da.json') ? { date: 'x' } : null));
  await online.submitResult(key, game('weg'));
  await online.submitResult(key, game('da'));
  assert.deepEqual(JSON.parse(mem.get('ff.roomQueue')).map((q) => q.id), ['weg']);
});

test('Daten aus dem Netz werden bereinigt', async () => {
  reset();
  globalThis.fetch = async () => json({ x: { date: '2026', winner: 'A', winnerPoints: '<b>', players: { 0: { name: 'A' }, 2: { name: 'B', isBot: true } } }, y: null });
  const [r, ...rest] = await online.fetchPublic();
  assert.equal(rest.length, 0);
  assert.equal(r.winnerPoints, 0);
  assert.deepEqual(r.players.map((p) => [p.name, p.isBot]), [['A', false], ['B', true]]);
});

test('Zugriffsregeln (Emulator)', { skip: !EMU && 'FF_DB_EMULATOR nicht gesetzt' }, async (t) => {
  reset();
  const ns = '?ns=farbenfieber';
  const admin = { headers: { Authorization: 'Bearer owner' } };
  const rules = readFileSync(new URL('../database.rules.json', import.meta.url), 'utf8');
  const put = await realFetch(`${EMU}/.settings/rules.json${ns}`, { ...admin, method: 'PUT', body: rules });
  assert.equal(put.status, 200, await put.text());
  await realFetch(`${EMU}/.json${ns}`, { ...admin, method: 'DELETE' });
  globalThis.fetch = (url, o) => realFetch(url + (url.includes('?') ? '&' : '?') + 'ns=farbenfieber', o);
  online.configure(EMU);
  const call = async (method, path, body, q = '') => (await fetch(`${EMU}/${path}.json${q}`, { method, body: body === undefined ? undefined : JSON.stringify(body) })).status;

  const key = online.makeRoomKey(), other = online.makeRoomKey();
  online.rememberRoom({ key, code: 'AAAAA', isHost: true });
  const g = game('g1');
  assert.equal(await online.submitResult(key, g), true);

  await t.test('Raum: mit Schlüssel lesbar, nicht auflistbar, nicht änderbar', async () => {
    assert.deepEqual((await online.fetchRooms()).map((r) => [r.id, r.pub]), [['g1', false]]);
    for (const p of ['', 'rooms', 'proof', 'proof/g1']) assert.equal(await call('GET', p), 401, p);
    assert.equal(await call('DELETE', `rooms/${key}/g1`), 401);
    assert.equal(await call('DELETE', `rooms/${key}`), 401);
    assert.equal(await call('PUT', `rooms/${key}/g1/winner`, 'Böse'), 401);
    assert.equal(await call('PUT', `rooms/${key}/g2`, { date: 'x' }), 401);
    assert.equal(await call('PUT', `rooms/${key}/g2`, { ...g, hack: 1 }), 401);
    assert.equal(await call('PUT', 'rooms/kurz/g2', g), 401);
  });

  await t.test('Gesamtliste: von Haus aus leer, nur mit Raumschlüssel veröffentlichen', async () => {
    assert.deepEqual(await online.fetchPublic(), []);
    const { players, date, winner, winnerPoints } = g;
    const rec = { date, winner, winnerPoints, players: players.map(({ name }) => ({ name })) };
    assert.equal(await call('PUT', 'public/g1', rec), 401);
    assert.equal(await call('PATCH', '', { 'public/g1': rec, 'proof/g1': `${other}:1` }), 401);
    await online.setPublished(key, g, true);
    assert.deepEqual((await online.fetchPublic()).map((r) => r.id), ['g1']);
    assert.equal((await online.fetchRooms())[0].pub, true);
    assert.equal(await call('GET', 'public'), 401, 'ohne Begrenzung nicht lesbar');
  });

  await t.test('Fremde können Veröffentlichtes weder löschen noch ändern, der Raum schon', async () => {
    assert.equal(await call('DELETE', 'public/g1'), 401);
    assert.equal(await call('DELETE', 'public'), 401);
    assert.equal(await call('PUT', 'public/g1/winner', 'Böse'), 401);
    assert.equal(await call('PATCH', '', { 'public/g1': null, 'proof/g1': `${other}:0` }), 401);
    assert.equal(await call('DELETE', 'proof/g1'), 401);
    // Trick: dieselbe Spiel-ID in einem eigenen Raum anlegen und damit „zurückziehen“
    assert.equal(await call('PUT', `rooms/${other}/g1`, { date: g.date, winner: 'X', winnerPoints: 1, players: [{ name: 'X' }] }), 200);
    assert.equal(await call('PATCH', '', { 'public/g1': null, 'proof/g1': `${other}:0` }), 401);
    await online.setPublished(key, g, false);
    assert.deepEqual(await online.fetchPublic(), []);
    await online.setPublished(key, g, true);
    assert.equal((await online.fetchPublic()).length, 1);
  });
});
