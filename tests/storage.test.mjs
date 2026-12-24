import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// ---- localStorage-Mock ----
class MemStorage {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
  clear() { this.m.clear(); }
}
globalThis.localStorage = new MemStorage();

const S = await import('../js/storage.js');

function result(id, winner = 'Jürgen', date = '2026-12-05T18:00:00.000Z') {
  return {
    id, date, mode: 'solo',
    players: [
      { name: winner, isBot: false, points: 0, cards: 0 },
      { name: 'Bot Ümit', isBot: true, points: 27, cards: 3 },
    ],
    winner, winnerPoints: 27, rounds: 1, durationSec: 300,
  };
}

beforeEach(() => localStorage.clear());

test('getSettings: Standardwerte und dauerhafte clientId', () => {
  globalThis.localStorage.clear();
  const s = S.getSettings();
  assert.equal(s.sound, true);
  assert.match(s.clientId, /^[0-9a-f-]{36}$/);
  assert.equal(S.getSettings().clientId, s.clientId);
  const s2 = S.saveSettings({ playerName: 'Mia', clientId: '' });
  assert.equal(s2.clientId, s.clientId);
  assert.equal(S.getSettings().playerName, 'Mia');
});

test('makeId ohne crypto.randomUUID', () => {
  const orig = globalThis.crypto.randomUUID;
  Object.defineProperty(globalThis.crypto, 'randomUUID', { value: undefined, configurable: true, writable: true });
  try {
    const id = S.makeId();
    assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  } finally {
    Object.defineProperty(globalThis.crypto, 'randomUUID', { value: orig, configurable: true, writable: true });
  }
});

test('lokale Ergebnisse: dedupe und max 500', () => {
  S.saveResultLocal(result('a'));
  S.saveResultLocal(result('a'));
  assert.equal(S.getLocalResults().length, 1);
  for (let i = 0; i < 510; i++) S.saveResultLocal(result('x' + i));
  const all = S.getLocalResults();
  assert.equal(all.length, 500);
  assert.equal(all[all.length - 1].id, 'x509');
});

test('alte GitHub-Daten werden vom Gerät gelöscht, der Rest bleibt', () => {
  localStorage.setItem('ff.settings', JSON.stringify({ playerName: 'Mia', clientId: 'c1', githubToken: 'geheim', githubRepo: 'a/b' }));
  localStorage.setItem('ff.pending', '[{"id":"1"}]');
  S.saveResultLocal({ id: 'r1' });
  S.removeGithubData();
  assert.deepEqual(JSON.parse(localStorage.getItem('ff.settings')), { playerName: 'Mia', clientId: 'c1' });
  assert.equal(localStorage.getItem('ff.pending'), null);
  assert.equal(S.getLocalResults().length, 1);
});

test('computeStats', () => {
  const rs = [
    result('1', 'Jürgen'), result('2', 'Jürgen'),
    { ...result('3', 'Mia'), players: [{ name: 'Mia', isBot: false }, { name: 'jürgen', isBot: false }], winnerPoints: 40 },
    { ...result('4', 'Bot Ümit'), players: [{ name: 'Bot Ümit', isBot: true }, { name: 'Mia', isBot: false }] },
  ];
  const st = S.computeStats(rs);
  assert.equal(st[0].name, 'Jürgen');
  assert.equal(st[0].games, 3);
  assert.equal(st[0].wins, 2);
  assert.equal(st[0].points, 54);
  assert.equal(st[0].winRate, 2 / 3);
  const mia = st.find((x) => x.name === 'Mia');
  assert.deepEqual({ g: mia.games, w: mia.wins, p: mia.points, r: mia.winRate }, { g: 2, w: 1, p: 40, r: 0.5 });
  const bot = st.find((x) => x.name === 'Bot Ümit');
  assert.equal(bot.isBot, true);
  assert.equal(bot.wins, 1);
  assert.equal(st[st.length - 1].wins <= st[0].wins, true);
  assert.deepEqual(S.computeStats(null), []);
});
