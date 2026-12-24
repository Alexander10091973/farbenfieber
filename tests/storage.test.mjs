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

// ---- Fake GitHub (Contents API) ----
function b64(str) { return Buffer.from(str, 'utf8').toString('base64'); }
function unb64(s) { return Buffer.from(s, 'base64').toString('utf8'); }

function makeGitHub({ repoExists = true, status = null, conflicts = 0 } = {}) {
  const files = new Map(); // path -> {content(string), sha}
  let shaN = 0;
  const calls = [];
  let conflictsLeft = conflicts;
  const res = (code, body, raw) => ({
    ok: code >= 200 && code < 300,
    status: code,
    json: async () => (typeof body === 'string' ? JSON.parse(body) : body),
    text: async () => (raw !== undefined ? raw : JSON.stringify(body)),
  });
  const fetch = async (url, opts = {}) => {
    const method = opts.method || 'GET';
    calls.push({ url, method, opts });
    if (status) return res(status, { message: 'nope' });
    const m = url.match(/^https:\/\/api\.github\.com\/repos\/([^/]+\/[^/]+)(?:\/contents\/(.*))?$/);
    assert.ok(m, 'unerwartete URL ' + url);
    if (!repoExists) return res(404, { message: 'Not Found' });
    const path = m[2] ? decodeURIComponent(m[2]) : null;
    if (!path) return res(200, { full_name: m[1], permissions: { push: true } });
    const raw = (opts.headers.Accept || '').includes('raw');
    if (method === 'GET') {
      if (path === 'results') {
        const list = [...files.keys()].filter((p) => p.startsWith('results/'))
          .map((p) => ({ type: 'file', name: p.slice(8), path: p }));
        return list.length ? res(200, list) : res(404, { message: 'Not Found' });
      }
      const f = files.get(path);
      if (!f) return res(404, { message: 'Not Found' });
      if (raw) return res(200, null, f.content);
      // GitHub liefert Base64 mit Zeilenumbrüchen
      return res(200, { sha: f.sha, encoding: 'base64', content: b64(f.content).replace(/(.{60})/g, '$1\n') });
    }
    if (method === 'PUT') {
      const body = JSON.parse(opts.body);
      assert.equal(opts.headers.Authorization, 'Bearer tok123');
      const f = files.get(path);
      if (conflictsLeft > 0) { conflictsLeft--; return res(409, { message: 'conflict' }); }
      if (f && body.sha !== f.sha) return res(409, { message: 'sha mismatch' });
      if (!f && body.sha) return res(422, { message: 'sha bad' });
      const sha = 'sha' + (++shaN);
      files.set(path, { content: unb64(body.content), sha, message: body.message });
      return res(f ? 200 : 201, { content: { sha } });
    }
    return res(405, {});
  };
  return { fetch, files, calls };
}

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

beforeEach(() => {
  globalThis.localStorage.clear();
  S.saveSettings({ githubToken: 'tok123', githubRepo: 'owner/repo' });
});

test('getSettings: Standardwerte und dauerhafte clientId', () => {
  globalThis.localStorage.clear();
  const s = S.getSettings();
  assert.equal(s.githubRepo, 'Alexander10091973/farbenfieber-ergebnisse');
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

test('Base64 UTF-8 mit Umlauten', () => {
  const s = 'Jürgen größer Ärger ß 🎉';
  const enc = S.utf8ToBase64(s);
  assert.equal(enc, b64(s));
  assert.equal(S.base64ToUtf8(enc), s);
  assert.equal(S.base64ToUtf8(enc.replace(/(.{4})/g, '$1\n')), s);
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

test('uploadResult legt Monatsdatei bei 404 an', async () => {
  const gh = makeGitHub();
  globalThis.fetch = gh.fetch;
  const r = await S.uploadResult(result('r1'));
  assert.equal(r.ok, true, r.message);
  const f = gh.files.get('results/2026-12.json');
  assert.ok(f);
  const list = JSON.parse(f.content);
  assert.equal(list.length, 1);
  assert.equal(list[0].winner, 'Jürgen');
  assert.equal(list[0].players[1].name, 'Bot Ümit');
  assert.equal(f.message, 'Ergebnis: Jürgen gewinnt (2026-12-05)');
  const put = gh.calls.find((c) => c.method === 'PUT');
  assert.equal(JSON.parse(put.opts.body).sha, undefined);
  assert.equal(put.opts.headers.Accept, 'application/vnd.github+json');
  assert.ok(put.url.endsWith('/repos/owner/repo/contents/results/2026-12.json'));
});

test('uploadResult hängt mit sha an und dedupliziert', async () => {
  const gh = makeGitHub();
  globalThis.fetch = gh.fetch;
  await S.uploadResult(result('r1'));
  const r2 = await S.uploadResult(result('r2', 'Mia'));
  assert.equal(r2.ok, true);
  const puts = gh.calls.filter((c) => c.method === 'PUT');
  assert.equal(puts.length, 2);
  assert.equal(JSON.parse(puts[1].opts.body).sha, 'sha1');
  // gleiches Ergebnis nochmal -> kein PUT
  const r3 = await S.uploadResult(result('r2', 'Mia'));
  assert.equal(r3.ok, true);
  assert.equal(gh.calls.filter((c) => c.method === 'PUT').length, 2);
  const list = JSON.parse(gh.files.get('results/2026-12.json').content);
  assert.deepEqual(list.map((r) => r.id), ['r1', 'r2']);
});

test('409-Konflikt wird erneut versucht', async () => {
  const gh = makeGitHub({ conflicts: 2 });
  globalThis.fetch = gh.fetch;
  const r = await S.uploadResult(result('r1'));
  assert.equal(r.ok, true);
  assert.equal(gh.calls.filter((c) => c.method === 'PUT').length, 3);
  assert.equal(S.getPending().length, 0);
});

test('Zu viele Konflikte -> Warteschlange', async () => {
  const gh = makeGitHub({ conflicts: 10 });
  globalThis.fetch = gh.fetch;
  const r = await S.uploadResult(result('r1'));
  assert.equal(r.ok, false);
  assert.equal(r.queued, true);
  assert.equal(gh.calls.filter((c) => c.method === 'PUT').length, 4); // 1 + 3 Wiederholungen
  assert.equal(S.getPending().length, 1);
});

test('Netzfehler -> pending, flushPending lädt nach (ein Commit pro Monat)', async () => {
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  const a = await S.uploadResult(result('p1'));
  const b = await S.uploadResult(result('p2', 'Mia'));
  const c = await S.uploadResult(result('p3', 'Mia', '2026-11-30T10:00:00.000Z'));
  assert.equal(a.queued, true);
  assert.equal(a.message, 'Keine Verbindung zu GitHub');
  assert.ok(b.queued && c.queued);
  await S.uploadResult(result('p1')); // doppelt -> nicht doppelt in Queue
  assert.equal(S.getPending().length, 3);

  const gh = makeGitHub();
  globalThis.fetch = gh.fetch;
  const out = await S.flushPending();
  assert.deepEqual(out, { sent: 3, remaining: 0 });
  assert.equal(S.getPending().length, 0);
  assert.equal(JSON.parse(gh.files.get('results/2026-12.json').content).length, 2);
  assert.equal(JSON.parse(gh.files.get('results/2026-11.json').content).length, 1);
  assert.match(gh.files.get('results/2026-12.json').message, /^Ergebnisse: 2 Spiele nachgetragen/);
  assert.equal(gh.calls.filter((x) => x.method === 'PUT').length, 2);
});

test('erfolgreicher Upload reicht wartende Ergebnisse nach', async () => {
  globalThis.fetch = async () => { throw new TypeError('offline'); };
  await S.uploadResult(result('old1'));
  const gh = makeGitHub();
  globalThis.fetch = gh.fetch;
  const r = await S.uploadResult(result('new1'));
  assert.equal(r.ok, true);
  assert.equal(S.getPending().length, 0);
  assert.equal(JSON.parse(gh.files.get('results/2026-12.json').content).length, 2);
});

test('ohne Token nur lokal', async () => {
  S.saveSettings({ githubToken: '' });
  let called = false;
  globalThis.fetch = async () => { called = true; };
  const r = await S.uploadResult(result('n1'));
  assert.equal(r.skipped, true);
  assert.equal(called, false);
  assert.equal(S.getPending().length, 0);
});

test('Token erst später eingetragen: bisherige Spiele werden nachgeladen, nichts doppelt', async () => {
  const gh = makeGitHub();
  globalThis.fetch = gh.fetch;
  const a = { id: 'alt-1', date: '2026-12-23T18:00:00.000Z', winner: 'Papa', players: [{ name: 'Papa' }] };
  const b = { id: 'alt-2', date: '2026-12-23T18:10:00.000Z', winner: 'Sohn', players: [{ name: 'Sohn' }] };
  S.saveResultLocal(a); S.saveResultLocal(b);
  S.saveSettings({ githubToken: '' });
  assert.equal((await S.uploadResult(a)).skipped, true);
  S.saveSettings({ githubToken: 'tok123' });
  assert.equal(S.queueLocalResults(), 2);
  assert.deepEqual(await S.flushPending(), { sent: 2, remaining: 0 });
  S.queueLocalResults();
  await S.flushPending();
  assert.deepEqual((await S.fetchRemoteResults()).map((r) => r.id).sort(), ['alt-1', 'alt-2']);
});

test('Fehlermeldungen 401/403/404 auf Deutsch', async () => {
  globalThis.fetch = makeGitHub({ status: 401 }).fetch;
  assert.equal((await S.uploadResult(result('e1'))).message, 'Token ungültig');
  globalThis.fetch = makeGitHub({ status: 403 }).fetch;
  assert.match((await S.uploadResult(result('e2'))).message, /^Keine Berechtigung/);
  globalThis.fetch = makeGitHub({ repoExists: false }).fetch;
  assert.equal((await S.uploadResult(result('e3'))).message, 'Repo nicht gefunden');
  assert.equal(S.getPending().length, 3);
  await assert.rejects(S.fetchRemoteResults(), /Repo nicht gefunden/);
});

test('testGithubConnection', async () => {
  globalThis.fetch = makeGitHub().fetch;
  assert.deepEqual(await S.testGithubConnection(), { ok: true, code: 'gh.ok', params: { repo: 'owner/repo' }, message: 'Verbindung OK: owner/repo' });
  globalThis.fetch = makeGitHub({ status: 401 }).fetch;
  assert.deepEqual(await S.testGithubConnection(), { ok: false, code: 'gh.tokenInvalid', message: 'Token ungültig' });
  globalThis.fetch = makeGitHub({ repoExists: false }).fetch;
  assert.equal((await S.testGithubConnection()).message, 'Repo nicht gefunden');
  assert.equal((await S.testGithubConnection({ githubToken: '' })).ok, false);
  assert.equal((await S.testGithubConnection({ githubRepo: 'kaputt' })).ok, false);
});

test('fetchRemoteResults liest alle Monatsdateien (raw) und dedupliziert', async () => {
  const gh = makeGitHub();
  globalThis.fetch = gh.fetch;
  assert.deepEqual(await S.fetchRemoteResults(), []); // Ordner fehlt, Repo existiert
  await S.uploadResult(result('m1', 'Jürgen', '2026-11-02T10:00:00.000Z'));
  await S.uploadResult(result('m2', 'Mia', '2026-12-02T10:00:00.000Z'));
  gh.files.set('results/2026-10.json', { sha: 'x', content: JSON.stringify([result('m1', 'Jürgen', '2026-11-02T10:00:00.000Z')]) });
  const all = await S.fetchRemoteResults();
  assert.deepEqual(all.map((r) => r.id).sort(), ['m1', 'm2']);
  assert.equal(all[0].id, 'm2'); // neueste zuerst
  const rawCalls = gh.calls.filter((c) => c.method === 'GET' && c.opts.headers.Accept === 'application/vnd.github.raw+json');
  assert.equal(rawCalls.length, 3);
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
