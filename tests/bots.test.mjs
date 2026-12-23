import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, createDeck, applyAction, viewFor, legalActions } from '../js/engine.js';
import { chooseAction } from '../js/bots.js';

const LEVELS = ['leicht', 'mittel', 'schwer'];

function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const total = (s) => s.drawPile.length + s.discard.length + s.players.reduce((a, p) => a + p.hand.length, 0);

// Legal = gleiche Aktion wie in view.legal; callLast darf nur bei "leicht" fehlen.
function isLegalChoice(action, legal, level) {
  return legal.some((l) => {
    if (l.type !== action.type || l.cardId !== action.cardId || l.chosenColor !== action.chosenColor) return false;
    if (l.callLast && !action.callLast) return level === 'leicht';
    return !!l.callLast === !!action.callLast;
  });
}

function setupHands(n, hands, topId, opts = {}) {
  const s = createGame({ players: ['A', 'B', 'C', 'D', 'E', 'F'].slice(0, n).map((name, i) => ({ id: 'p' + i, name, isBot: true })), seed: 5 });
  const all = createDeck();
  const byId = Object.fromEntries(all.map((c) => [c.id, c]));
  const used = new Set([...hands.flat(), topId]);
  s.players.forEach((p, i) => { p.hand = hands[i].map((id) => byId[id]); });
  s.discard = [byId[topId]];
  s.drawPile = all.filter((c) => !used.has(c.id));
  s.color = opts.color ?? byId[topId].color;
  s.current = 0;
  s.direction = opts.direction ?? 1;
  return s;
}

test('Bot liefert immer legale Aktion, auch ohne spielbare Karte', () => {
  const s = setupHands(2, [['b1a', 'b2a'], ['g1a']], 'r7a');
  for (const lv of LEVELS) assert.deepEqual(chooseAction(viewFor(s, 'p0'), lv), { type: 'draw' });
});

test('Bot wählt bei Farbwahl eine gültige Farbe (mittel: häufigste Farbe der Hand)', () => {
  const s = setupHands(2, [['wa', 'b1a', 'b2a', 'b3a', 'g1b'], ['g1a', 'g2a', 'g3a']], 'r7a');
  const a = chooseAction(viewFor(s, 'p0'), 'mittel');
  assert.equal(a.cardId, 'wa');
  assert.equal(a.chosenColor, 'blue');
});

test('mittel spart Wilds, wenn eine normale Karte passt', () => {
  const s = setupHands(2, [['wa', 'r1a', 'b2a', 'b3a'], ['g1a', 'g2a', 'g3a', 'g4a']], 'r7a');
  assert.equal(chooseAction(viewFor(s, 'p0'), 'mittel').cardId, 'r1a');
  assert.equal(chooseAction(viewFor(s, 'p0'), 'schwer').cardId, 'r1a');
});

test('mittel/schwer: Aktionskarte gegen Nächsten mit wenig Karten', () => {
  const s = setupHands(3, [['r1a', 'rda', 'b2a', 'b3a'], ['g1a'], ['y1a', 'y2a', 'y3a']], 'r7a');
  assert.equal(chooseAction(viewFor(s, 'p0'), 'mittel').cardId, 'rda');
  assert.equal(chooseAction(viewFor(s, 'p0'), 'schwer').cardId, 'rda');
});

test('schwer behält +4 für Notfälle', () => {
  const s = setupHands(2, [['w4a', 'r1a', 'b2a', 'b3a', 'g5a'], ['g1a', 'g2a', 'g3a', 'g4a', 'g6a']], 'r7a');
  assert.equal(chooseAction(viewFor(s, 'p0'), 'schwer').cardId, 'r1a');
  const t = setupHands(2, [['w4a', 'b1a', 'b2a', 'b3a'], ['g1a']], 'r7a');
  assert.equal(chooseAction(viewFor(t, 'p0'), 'schwer').cardId, 'w4a');
});

test('callLast: mittel/schwer immer, leicht vergisst es manchmal (~30 %)', () => {
  const s = setupHands(2, [['r1a', 'b2a'], ['g1a', 'g2a']], 'r7a');
  const v = viewFor(s, 'p0');
  for (const lv of ['mittel', 'schwer']) assert.equal(chooseAction(v, lv).callLast, true);
  const rng = mulberry32(9);
  let forgot = 0;
  const N = 2000;
  for (let i = 0; i < N; i++) if (!chooseAction(v, 'leicht', rng).callLast) forgot++;
  assert.ok(forgot / N > 0.22 && forgot / N < 0.38, 'Quote ' + forgot / N);
});

test('Bot gewinnt mit letzter Karte', () => {
  const s = setupHands(2, [['r1a'], ['g1a', 'g2a']], 'r7a');
  for (const lv of LEVELS) assert.equal(chooseAction(viewFor(s, 'p0'), lv).cardId, 'r1a');
});

test('Bot in Phase drawn: legt oder passt, nie andere Karte', () => {
  const s = setupHands(2, [['b1a', 'r2a', 'r5a'], ['g1a', 'g2a']], 'r7a');
  s.phase = 'drawn'; s.drawnCardId = 'r5a';
  for (const lv of LEVELS) {
    for (let i = 0; i < 20; i++) {
      const a = chooseAction(viewFor(s, 'p0'), lv);
      assert.ok(isLegalChoice(a, legalActions(s, 'p0'), lv), JSON.stringify(a));
    }
  }
});

test('Bot gibt null zurück, wenn nicht am Zug', () => {
  const s = setupHands(2, [['b1a'], ['g1a']], 'r7a');
  assert.equal(chooseAction(viewFor(s, 'p1'), 'mittel'), null);
});

for (const stackDraw of [false, true]) test(`Simulation: 300 komplette Bot-Spiele (2–6 Spieler, gemischte Stärken${stackDraw ? ', mit Stapeln' : ''})`, () => {
  const rng = mulberry32(12345);
  let totalTurns = 0;
  let maxPending = 0;
  const wins = { leicht: 0, mittel: 0, schwer: 0 };
  for (let g = 0; g < 300; g++) {
    const n = 2 + (g % 5);
    const players = Array.from({ length: n }, (_, i) => ({
      id: 'b' + i, name: 'Bot' + i, isBot: true, botLevel: LEVELS[Math.floor(rng() * 3)],
    }));
    let s = createGame({ players, seed: g * 7919 + 1, stackDraw });
    assert.equal(total(s), 108);
    let steps = 0;
    while (s.phase !== 'over') {
      assert.ok(steps < 2000, `Spiel ${g} endet nicht`);
      const cur = s.players[s.current];
      const view = viewFor(s, cur.id);
      // Andere sehen keine Aktionen
      for (const p of s.players) if (p.id !== cur.id) assert.equal(viewFor(s, p.id).legal.length, 0);
      const action = chooseAction(JSON.parse(JSON.stringify(view)), cur.botLevel, rng);
      assert.ok(action && isLegalChoice(action, view.legal, cur.botLevel), `illegal: ${JSON.stringify(action)}`);
      const r = applyAction(s, cur.id, action);
      assert.ok(r.ok, r.error);
      s = r.state;
      maxPending = Math.max(maxPending, s.pendingDraw);
      assert.equal(total(s), 108, 'Kartenzahl verletzt');
      const ids = new Set([...s.drawPile, ...s.discard, ...s.players.flatMap((p) => p.hand)].map((c) => c.id));
      assert.equal(ids.size, 108, 'doppelte Karte');
      assert.ok(s.log.length <= 30);
      steps++;
    }
    assert.ok(s.winnerId);
    const w = s.players.find((p) => p.id === s.winnerId);
    assert.equal(w.hand.length, 0);
    const expected = s.players.filter((p) => p !== w).reduce((a, p) => a + p.hand.reduce((x, c) => x + ({ wild: 50, wild4: 50, skip: 20, reverse: 20, draw2: 20 }[c.value] ?? Number(c.value)), 0), 0);
    assert.equal(s.scores[w.id], expected);
    wins[w.botLevel]++;
    totalTurns += steps;
  }
  assert.ok(stackDraw ? maxPending >= 4 : maxPending === 0, `maxPending ${maxPending}`);
  console.log('Durchschnittliche Aktionen pro Spiel:', (totalTurns / 300).toFixed(1), 'Siege:', wins);
});

test('schwer liest das strukturierte Log: Farbe, die der Nächste nicht hatte, wird gewünscht', () => {
  const hand = [{ id: 'wa', color: 'wild', value: 'wild' }, { id: 'r3a', color: 'red', value: '3' },
    { id: 'g5a', color: 'green', value: '5' }, { id: 'g6a', color: 'green', value: '6' }];
  const view = {
    me: 'p0', hand, phase: 'play', direction: 1, currentPlayerId: 'p0', drawnCardId: null,
    topCard: { id: 'b7a', color: 'blue', value: '7' }, color: 'blue',
    players: [{ id: 'p0', name: 'A', cardCount: 4 }, { id: 'p1', name: 'B', cardCount: 5 }, { id: 'p2', name: 'C', cardCount: 5 }],
    log: [
      { k: 'play', p: { name: 'C', card: { color: 'red', value: '7' } } },
      { k: 'draws', p: { name: 'B' } },
      { k: 'play', p: { name: 'C', card: { color: 'blue', value: '7' } } },
    ],
    legal: [...['red', 'yellow', 'green', 'blue'].map((c) => ({ type: 'play', cardId: 'wa', chosenColor: c })), { type: 'draw' }],
  };
  assert.equal(chooseAction(view, 'schwer', () => 0.5).chosenColor, 'red');
  // Ohne Log-Hinweis: häufigste eigene Farbe
  assert.equal(chooseAction({ ...view, log: [] }, 'schwer', () => 0.5).chosenColor, 'green');
  // Alte Text-Einträge brechen nichts
  assert.ok(chooseAction({ ...view, log: ['B zieht eine Karte'] }, 'schwer', () => 0.5));
});
