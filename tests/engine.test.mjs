import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COLORS, createDeck, createGame, isPlayable, legalActions, applyAction, viewFor, cardPoints,
} from '../js/engine.js';
import { logText } from '../js/i18n.js';

// Log ist strukturiert ({k, p}); für lesbare Prüfungen auf Deutsch rendern.
const L = (st) => st.log.map((e) => logText(e, 'de'));

const P = (n) => ['Mia', 'Tom', 'Ben', 'Lea', 'Max', 'Ida'].slice(0, n).map((name, i) => ({ id: 'p' + i, name, isBot: false }));
const C = (id, color, value) => ({ id, color, value });

function total(s) {
  return s.drawPile.length + s.discard.length + s.players.reduce((a, p) => a + p.hand.length, 0);
}

// Baut einen kontrollierten Zustand: Hände/Top-Karte vorgeben, Rest aus Deck in den Nachziehstapel.
function setup(n, hands, top, opts = {}) {
  const s = createGame({ players: P(n), seed: 1 });
  const used = new Set([...hands.flat().map((c) => c.id), top.id]);
  const all = createDeck();
  const byId = Object.fromEntries(all.map((c) => [c.id, c]));
  for (const id of used) assert.ok(byId[id], 'unbekannte Karte ' + id);
  s.players.forEach((p, i) => { p.hand = (hands[i] || []).map((c) => byId[c.id]); });
  s.discard = [byId[top.id]];
  s.drawPile = all.filter((c) => !used.has(c.id));
  s.color = opts.color ?? byId[top.id].color;
  s.current = opts.current ?? 0;
  s.direction = opts.direction ?? 1;
  return s;
}

test('Deck: 108 Karten, korrekte Zusammensetzung, eindeutige IDs', () => {
  const d = createDeck();
  assert.equal(d.length, 108);
  assert.equal(new Set(d.map((c) => c.id)).size, 108);
  for (const col of COLORS) {
    const cs = d.filter((c) => c.color === col);
    assert.equal(cs.length, 25);
    assert.equal(cs.filter((c) => c.value === '0').length, 1);
    for (let v = 1; v <= 9; v++) assert.equal(cs.filter((c) => c.value === String(v)).length, 2);
    for (const v of ['skip', 'reverse', 'draw2']) assert.equal(cs.filter((c) => c.value === v).length, 2);
  }
  assert.equal(d.filter((c) => c.color === 'wild' && c.value === 'wild').length, 4);
  assert.equal(d.filter((c) => c.color === 'wild' && c.value === 'wild4').length, 4);
  assert.ok(d.some((c) => c.id === 'r7a'));
  assert.ok(d.some((c) => c.id === 'w4c'));
});

test('cardPoints', () => {
  assert.equal(cardPoints(C('r7a', 'red', '7')), 7);
  assert.equal(cardPoints(C('r0a', 'red', '0')), 0);
  assert.equal(cardPoints(C('rsa', 'red', 'skip')), 20);
  assert.equal(cardPoints(C('rra', 'red', 'reverse')), 20);
  assert.equal(cardPoints(C('rda', 'red', 'draw2')), 20);
  assert.equal(cardPoints(C('wa', 'wild', 'wild')), 50);
  assert.equal(cardPoints(C('w4a', 'wild', 'wild4')), 50);
});

test('createGame: 7 Karten je Spieler, Zahlen-Startkarte, 108 gesamt, deterministisch', () => {
  for (let seed = 0; seed < 50; seed++) {
    const s = createGame({ players: P(6), seed });
    assert.equal(total(s), 108);
    for (const p of s.players) assert.equal(p.hand.length, 7);
    const top = s.discard.at(-1);
    assert.match(top.value, /^[0-9]$/);
    assert.equal(s.color, top.color);
    assert.equal(s.phase, 'play');
    assert.equal(s.direction, 1);
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
  }
  assert.deepEqual(createGame({ players: P(3), seed: 42 }), createGame({ players: P(3), seed: 42 }));
  assert.notDeepEqual(createGame({ players: P(3), seed: 42 }).drawPile, createGame({ players: P(3), seed: 43 }).drawPile);
  assert.throws(() => createGame({ players: P(1) }));
  assert.throws(() => createGame({ players: [...P(6), { id: 'x', name: 'X' }] }));
});

test('isPlayable', () => {
  const top = C('r7a', 'red', '7');
  assert.ok(isPlayable(C('r1a', 'red', '1'), top, 'red'));
  assert.ok(isPlayable(C('b7a', 'blue', '7'), top, 'red'));
  assert.ok(!isPlayable(C('b1a', 'blue', '1'), top, 'red'));
  assert.ok(isPlayable(C('wa', 'wild', 'wild'), top, 'red'));
  assert.ok(isPlayable(C('w4a', 'wild', 'wild4'), top, 'red'));
  const wtop = C('wa', 'wild', 'wild');
  assert.ok(isPlayable(C('b1a', 'blue', '1'), wtop, 'blue'));
  assert.ok(!isPlayable(C('r1a', 'red', '1'), wtop, 'blue'));
  assert.ok(isPlayable(C('gsa', 'green', 'skip'), C('rsa', 'red', 'skip'), 'red'));
});

test('Zahlenkarte legen: Log, Farbe, nächster Spieler, keine Mutation', () => {
  const s = setup(3, [[C('r1a'), C('b2a'), C('b3a')], [C('g1a'), C('g2a')], [C('y1a'), C('y2a')]], C('r7a'));
  const before = structuredClone(s);
  const r = applyAction(s, 'p0', { type: 'play', cardId: 'r1a' });
  assert.ok(r.ok, r.error);
  assert.deepEqual(s, before, 'Eingabe-State darf nicht verändert werden');
  assert.equal(r.state.current, 1);
  assert.equal(r.state.color, 'red');
  assert.equal(r.state.discard.at(-1).id, 'r1a');
  assert.equal(r.state.turn, s.turn + 1);
  assert.ok(L(r.state).includes('Mia legt Rot 1'));
  assert.equal(r.events[0].type, 'play');
  assert.equal(total(r.state), 108);
});

test('skip: nächster setzt aus', () => {
  const s = setup(3, [[C('rsa'), C('b2a'), C('b3a')], [C('g1a'), C('g2a')], [C('y1a'), C('y2a')]], C('r7a'));
  const r = applyAction(s, 'p0', { type: 'play', cardId: 'rsa' });
  assert.ok(r.ok);
  assert.equal(r.state.current, 2);
  assert.ok(r.events.some((e) => e.type === 'skip' && e.playerId === 'p1'));
  assert.ok(L(r.state).includes('Tom setzt aus'));
});

test('reverse mit 3 Spielern: Richtung wechselt', () => {
  const s = setup(3, [[C('rra'), C('b2a'), C('b3a')], [C('g1a'), C('g2a')], [C('y1a'), C('y2a')]], C('r7a'));
  const r = applyAction(s, 'p0', { type: 'play', cardId: 'rra' });
  assert.ok(r.ok);
  assert.equal(r.state.direction, -1);
  assert.equal(r.state.current, 2);
  assert.ok(r.events.some((e) => e.type === 'reverse'));
  // nächster Zug von p2 geht zu p1
  const r2 = applyAction(r.state, 'p2', { type: 'draw' });
  assert.ok(r2.ok);
  assert.equal(r2.state.current, r2.state.phase === 'drawn' ? 2 : 1);
});

test('reverse mit 2 Spielern wirkt wie skip', () => {
  const s = setup(2, [[C('rra'), C('b2a'), C('b3a')], [C('g1a'), C('g2a')]], C('r7a'));
  const r = applyAction(s, 'p0', { type: 'play', cardId: 'rra' });
  assert.ok(r.ok);
  assert.equal(r.state.current, 0);
  assert.equal(r.state.direction, -1);
  assert.ok(r.events.some((e) => e.type === 'skip' && e.playerId === 'p1'));
});

test('draw2: nächster zieht 2 und setzt aus', () => {
  const s = setup(3, [[C('rda'), C('b2a'), C('b3a')], [C('g1a'), C('g2a')], [C('y1a'), C('y2a')]], C('r7a'));
  const r = applyAction(s, 'p0', { type: 'play', cardId: 'rda' });
  assert.ok(r.ok);
  assert.equal(r.state.players[1].hand.length, 4);
  assert.equal(r.state.current, 2);
  assert.ok(r.events.some((e) => e.type === 'draw2' && e.playerId === 'p1' && e.count === 2));
  assert.ok(L(r.state).some((l) => l.startsWith('Tom muss 2 ziehen')));
  assert.equal(total(r.state), 108);
});

test('wild: Farbwahl Pflicht und gültig', () => {
  const s = setup(3, [[C('wa'), C('b2a'), C('b3a')], [C('g1a'), C('g2a')], [C('y1a'), C('y2a')]], C('r7a'));
  let r = applyAction(s, 'p0', { type: 'play', cardId: 'wa' });
  assert.equal(r.ok, false);
  assert.ok(r.error);
  assert.equal(r.state, s);
  r = applyAction(s, 'p0', { type: 'play', cardId: 'wa', chosenColor: 'wild' });
  assert.equal(r.ok, false);
  r = applyAction(s, 'p0', { type: 'play', cardId: 'wa', chosenColor: 'purple' });
  assert.equal(r.ok, false);
  r = applyAction(s, 'p0', { type: 'play', cardId: 'wa', chosenColor: 'blue' });
  assert.ok(r.ok);
  assert.equal(r.state.color, 'blue');
  assert.equal(r.state.current, 1);
  assert.ok(L(r.state).includes('Mia wählt Blau'));
  assert.ok(r.events.some((e) => e.type === 'color' && e.color === 'blue'));
  // Danach gilt Blau
  assert.deepEqual(legalActions(r.state, 'p1'), [{ type: 'draw' }]);
});

test('wild4: nächster zieht 4 und setzt aus, Farbe gesetzt', () => {
  const s = setup(4, [[C('w4a'), C('b2a'), C('b3a')], [C('g1a')], [C('y1a')], [C('y2a')]], C('r7a'));
  const r = applyAction(s, 'p0', { type: 'play', cardId: 'w4a', chosenColor: 'green' });
  assert.ok(r.ok);
  assert.equal(r.state.players[1].hand.length, 5);
  assert.equal(r.state.current, 2);
  assert.equal(r.state.color, 'green');
  assert.ok(r.events.some((e) => e.type === 'wild4' && e.playerId === 'p1'));
});

test('Effekte gegen Richtung (direction -1) und Umlauf', () => {
  const s = setup(4, [[C('rda'), C('b2a'), C('b3a')], [C('g1a')], [C('y1a')], [C('y2a')]], C('r7a'), { direction: -1 });
  const r = applyAction(s, 'p0', { type: 'play', cardId: 'rda' });
  assert.equal(r.state.players[3].hand.length, 3);
  assert.equal(r.state.current, 2);
});

test('Ziehen: spielbare Karte → Phase drawn, nur diese legen oder passen', () => {
  const s = setup(3, [[C('b1a'), C('b2a'), C('r1a')], [C('g1a'), C('g2a')], [C('y1a'), C('y2a')]], C('r7a'));
  // Oben auf den Nachziehstapel eine spielbare Karte legen
  const i = s.drawPile.findIndex((c) => c.id === 'r5a');
  const [c5] = s.drawPile.splice(i, 1); s.drawPile.push(c5);
  const r = applyAction(s, 'p0', { type: 'draw' });
  assert.ok(r.ok);
  assert.equal(r.state.phase, 'drawn');
  assert.equal(r.state.drawnCardId, 'r5a');
  assert.equal(r.state.current, 0);
  assert.deepEqual(legalActions(r.state, 'p0'), [{ type: 'play', cardId: 'r5a' }, { type: 'pass' }]);
  // andere (an sich spielbare) Karte ist verboten
  assert.equal(applyAction(r.state, 'p0', { type: 'play', cardId: 'r1a' }).ok, false);
  assert.equal(applyAction(r.state, 'p0', { type: 'draw' }).ok, false);
  const viaPlay = applyAction(r.state, 'p0', { type: 'play', cardId: 'r5a' });
  assert.ok(viaPlay.ok);
  assert.equal(viaPlay.state.current, 1);
  assert.equal(viaPlay.state.phase, 'play');
  const viaPass = applyAction(r.state, 'p0', { type: 'pass' });
  assert.ok(viaPass.ok);
  assert.equal(viaPass.state.current, 1);
  assert.equal(viaPass.state.players[0].hand.length, 4);
  assert.equal(viaPass.state.drawnCardId, null);
  assert.ok(L(viaPass.state).includes('Mia passt'));
});

test('Ziehen: unspielbare Karte → Zug automatisch vorbei; pass ohne Ziehen verboten', () => {
  const s = setup(3, [[C('b1a'), C('b2a')], [C('g1a'), C('g2a')], [C('y1a'), C('y2a')]], C('r7a'));
  assert.equal(applyAction(s, 'p0', { type: 'pass' }).ok, false);
  const i = s.drawPile.findIndex((c) => c.id === 'g5a');
  const [c5] = s.drawPile.splice(i, 1); s.drawPile.push(c5);
  const r = applyAction(s, 'p0', { type: 'draw' });
  assert.ok(r.ok);
  assert.equal(r.state.phase, 'play');
  assert.equal(r.state.current, 1);
  assert.equal(r.state.players[0].hand.length, 3);
  assert.ok(L(r.state).includes('Mia zieht eine Karte'));
  assert.deepEqual(r.events, [{ type: 'draw', playerId: 'p0', count: 1 }]);
});

test('Letzte Karte: ohne callLast 2 Strafkarten, mit callLast keine', () => {
  const s = setup(3, [[C('r1a'), C('b2a')], [C('g1a'), C('g2a')], [C('y1a'), C('y2a')]], C('r7a'));
  assert.deepEqual(legalActions(s, 'p0'), [{ type: 'play', cardId: 'r1a', callLast: true }, { type: 'draw' }]);
  const bad = applyAction(s, 'p0', { type: 'play', cardId: 'r1a' });
  assert.ok(bad.ok);
  assert.equal(bad.state.players[0].hand.length, 3);
  assert.ok(bad.events.some((e) => e.type === 'penalty' && e.playerId === 'p0' && e.count === 2));
  assert.equal(total(bad.state), 108);
  const good = applyAction(s, 'p0', { type: 'play', cardId: 'r1a', callLast: true });
  assert.equal(good.state.players[0].hand.length, 1);
  assert.ok(!good.events.some((e) => e.type === 'penalty'));
});

test('Letzte Karte gilt auch beim Legen der gezogenen Karte', () => {
  const s = setup(2, [[C('b1a')], [C('g1a'), C('g2a')]], C('r7a'));
  const i = s.drawPile.findIndex((c) => c.id === 'r5a');
  const [c5] = s.drawPile.splice(i, 1); s.drawPile.push(c5);
  const r = applyAction(s, 'p0', { type: 'draw' });
  assert.deepEqual(legalActions(r.state, 'p0')[0], { type: 'play', cardId: 'r5a', callLast: true });
  const pen = applyAction(r.state, 'p0', { type: 'play', cardId: 'r5a' });
  assert.ok(pen.events.some((e) => e.type === 'penalty'));
});

test('Nachziehstapel leer → Ablagestapel (ohne oberste Karte) wird gemischt', () => {
  const s = setup(2, [[C('b1a'), C('b2a')], [C('g1a'), C('g2a')]], C('r7a'));
  // Nachziehstapel komplett auf die Ablage legen, oberste bleibt r7a
  const top = s.discard.pop();
  s.discard = [...s.drawPile, top];
  s.drawPile = [];
  const r = applyAction(s, 'p0', { type: 'draw' });
  assert.ok(r.ok);
  assert.ok(r.events.some((e) => e.type === 'reshuffle'));
  assert.equal(r.state.discard.length, 1);
  assert.equal(r.state.discard[0].id, 'r7a');
  assert.equal(total(r.state), 108);
  assert.equal(r.state.players[0].hand.length, 3);
});

test('Nachziehstapel und Ablage leer → Ziehen beendet den Zug ohne Fehler', () => {
  const s = setup(2, [[C('b1a'), C('b2a')], [C('g1a'), C('g2a')]], C('r7a'));
  s.players[1].hand.push(...s.drawPile);
  s.drawPile = [];
  const r = applyAction(s, 'p0', { type: 'draw' });
  assert.ok(r.ok);
  assert.equal(r.state.current, 1);
  assert.equal(total(r.state), 108);
});

test('Rundenende: Punkte = Summe der anderen Hände, Phase over, +2 wird noch ausgeführt', () => {
  const s = setup(3, [[C('rda')], [C('g1a'), C('wa')], [C('y9a'), C('bsa')]], C('r7a'));
  // Karten, die p1 ziehen wird, festlegen: r3a, r4a oben
  for (const id of ['r3a', 'r4a']) {
    const i = s.drawPile.findIndex((c) => c.id === id);
    const [c] = s.drawPile.splice(i, 1); s.drawPile.push(c);
  }
  const r = applyAction(s, 'p0', { type: 'play', cardId: 'rda' });
  assert.ok(r.ok);
  assert.equal(r.state.phase, 'over');
  assert.equal(r.state.winnerId, 'p0');
  assert.equal(r.state.players[1].hand.length, 4);
  // p1: 1 + 50 + 3 + 4 = 58, p2: 9 + 20 = 29
  assert.equal(r.state.scores.p0, 87);
  assert.equal(r.state.scores.p1, 0);
  assert.deepEqual(r.state.handPoints, { p0: 0, p1: 58, p2: 29 });
  assert.ok(r.events.some((e) => e.type === 'win' && e.playerId === 'p0' && e.points === 87));
  assert.ok(L(r.state).at(-1).includes('Mia gewinnt'));
  assert.deepEqual(legalActions(r.state, 'p1'), []);
  assert.deepEqual(legalActions(r.state, 'p0'), []);
  assert.equal(applyAction(r.state, 'p1', { type: 'draw' }).ok, false);
});

test('Illegale Züge werden abgelehnt, State unverändert', () => {
  const s = setup(3, [[C('r1a'), C('b2a'), C('b3a')], [C('g1a'), C('r2a')], [C('y1a'), C('y2a')]], C('r7a'));
  const snap = structuredClone(s);
  const cases = [
    ['p1', { type: 'play', cardId: 'r2a' }],            // nicht am Zug
    ['p1', { type: 'draw' }],                          // nicht am Zug
    ['p0', { type: 'play', cardId: 'b2a' }],            // nicht spielbar
    ['p0', { type: 'play', cardId: 'g1a' }],            // nicht in der Hand
    ['p0', { type: 'play', cardId: 'nope' }],
    ['p0', { type: 'pass' }],                          // passen ohne Ziehen
    ['p0', { type: 'fly' }],
    ['p0', null],
    ['zz', { type: 'draw' }],
  ];
  for (const [pid, a] of cases) {
    const r = applyAction(s, pid, a);
    assert.equal(r.ok, false, JSON.stringify([pid, a]));
    assert.equal(typeof r.error, 'string');
    assert.equal(typeof r.code, 'string');
    assert.deepEqual(r.events, []);
    assert.equal(r.state, s);
  }
  assert.deepEqual(s, snap);
  assert.deepEqual(legalActions(s, 'p1'), []);
});

test('legalActions: Wilds mit allen vier Farben, draw immer dabei', () => {
  const s = setup(2, [[C('wa'), C('b2a'), C('r3a')], [C('g1a')]], C('r7a'));
  const acts = legalActions(s, 'p0');
  assert.equal(acts.filter((a) => a.cardId === 'wa').length, 4);
  assert.deepEqual(acts.filter((a) => a.cardId === 'wa').map((a) => a.chosenColor).sort(), [...COLORS].sort());
  assert.ok(acts.some((a) => a.cardId === 'r3a'));
  assert.ok(!acts.some((a) => a.cardId === 'b2a'));
  assert.deepEqual(acts.at(-1), { type: 'draw' });
});

test('viewFor verbirgt fremde Hände und ist JSON-serialisierbar', () => {
  const s = createGame({ players: P(4), seed: 7 });
  const v = viewFor(s, 'p1');
  assert.equal(v.me, 'p1');
  assert.deepEqual(v.hand, s.players[1].hand);
  assert.equal(v.players.length, 4);
  for (const p of v.players) {
    assert.deepEqual(Object.keys(p).sort(), ['cardCount', 'id', 'isBot', 'name']);
    assert.equal(p.cardCount, 7);
  }
  const json = JSON.stringify(v);
  for (const other of [s.players[0], s.players[2], s.players[3]]) {
    for (const c of other.hand) {
      if (!s.players[1].hand.some((h) => h.id === c.id) && c.id !== v.topCard.id) {
        assert.ok(!json.includes(`"${c.id}"`), 'fremde Karte sichtbar: ' + c.id);
      }
    }
  }
  for (const c of s.drawPile) assert.ok(!json.includes(`"${c.id}"`), 'Nachziehkarte sichtbar');
  assert.deepEqual(JSON.parse(json), v);
  assert.equal(v.currentPlayerId, 'p0');
  assert.deepEqual(v.legal, []);
  assert.equal(v.drawPileCount, s.drawPile.length);
  assert.deepEqual(viewFor(s, 'p0').legal, legalActions(s, 'p0'));
  // drawnCardId nur für den Ziehenden
  const t = structuredClone(s); t.phase = 'drawn'; t.drawnCardId = t.players[0].hand[0].id;
  assert.equal(viewFor(t, 'p0').drawnCardId, t.drawnCardId);
  assert.equal(viewFor(t, 'p1').drawnCardId, null);
  // Zuschauer
  assert.deepEqual(viewFor(s, 'xx').hand, []);
});

test('Log enthält höchstens 30 Einträge', () => {
  let s = createGame({ players: P(2), seed: 3 });
  for (let i = 0; i < 100 && s.phase !== 'over'; i++) {
    const pid = s.players[s.current].id;
    const a = legalActions(s, pid).find((x) => x.type === 'draw' || x.type === 'pass');
    s = applyAction(s, pid, a).state;
    assert.ok(s.log.length <= 30);
  }
});

test('Log ist sprachneutral: strukturierte Einträge ohne Texte', () => {
  const s = setup(3, [[C('wa'), C('b2a'), C('b3a')], [C('g1a'), C('g2a')], [C('y1a'), C('y2a')]], C('r7a'));
  const r = applyAction(s, 'p0', { type: 'play', cardId: 'wa', chosenColor: 'green' });
  assert.ok(r.ok);
  const tail = r.state.log.slice(-2);
  assert.deepEqual(tail, [
    { k: 'play', p: { name: 'Mia', card: { color: 'wild', value: 'wild' } } },
    { k: 'choose', p: { name: 'Mia', color: 'green' } },
  ]);
  const g = createGame({ players: P(2), seed: 5 });
  assert.equal(g.log[0].k, 'start');
  assert.ok(g.log[0].p.card && g.log[0].p.card.value);
  assert.deepEqual(g.log[1], { k: 'begins', p: { name: 'Mia' } });
  for (const e of [...g.log, ...r.state.log]) {
    assert.equal(typeof e.k, 'string');
    assert.deepEqual(JSON.parse(JSON.stringify(e)), e);
  }
  // Jede Sprache rendert denselben Eintrag selbst
  assert.equal(logText(tail[1], 'de'), 'Mia wählt Grün');
  assert.equal(logText(tail[1], 'en'), 'Mia picks Green');
  assert.equal(logText(tail[1], 'it'), 'Mia sceglie Verde');
  assert.equal(logText({ k: 'play', p: { name: 'Tom', card: { color: 'red', value: 'skip' } } }, 'en'), 'Tom plays Red Skip');
});

test('Fehler haben Codes', () => {
  const s = setup(2, [[C('wa'), C('b2a')], [C('g1a')]], C('r7a'));
  assert.equal(applyAction(s, 'p1', { type: 'draw' }).code, 'notYourTurn');
  assert.equal(applyAction(s, 'p0', { type: 'play', cardId: 'b2a' }).code, 'cardDoesNotFit');
  assert.equal(applyAction(s, 'p0', { type: 'play', cardId: 'wa' }).code, 'chooseColor');
});

// ---------- Zusatzregel: +2/+4 stapeln ----------
const D2 = (c, k = 'a') => C(`${c}d${k}`);
const W4 = (k) => C(`w4${k}`);
const N = (id) => C(id);
function stackSetup(n, hands, opts) {
  const s = setup(n, hands, C('r5a', 'red', '5'), opts);
  s.stackDraw = true;
  return s;
}
function act(s, id, action) {
  const r = applyAction(s, id, action);
  assert.ok(r.ok, r.error);
  return r;
}
const FILL = [N('g1a'), N('g2a'), N('g3a')];

test('Stapeln: +2 auf +2 auf +2, der Übernächste zieht 6 und setzt aus', () => {
  let s = stackSetup(4, [[D2('r'), N('b1a'), N('b2a')], [D2('b'), N('b3a'), N('b4a')], [D2('y'), N('b6a'), N('b7a')], FILL]);
  s = act(s, 'p0', { type: 'play', cardId: 'rda' }).state;
  assert.equal(s.current, 1);
  assert.equal(viewFor(s, 'p1').pendingDraw, 2);
  assert.equal(s.players[1].hand.length, 3);
  // Farbe egal, aber nur Stapelkarten oder ziehen
  assert.deepEqual(viewFor(s, 'p1').legal, [{ type: 'play', cardId: 'bda' }, { type: 'draw' }]);
  assert.equal(applyAction(s, 'p1', { type: 'play', cardId: 'b3a' }).code, 'stackOrDraw');
  s = act(s, 'p1', { type: 'play', cardId: 'bda' }).state;
  const r = act(s, 'p2', { type: 'play', cardId: 'yda' });
  s = r.state;
  // p3 kann nicht stapeln → zieht sofort 6, p0 ist dran
  assert.equal(s.players[3].hand.length, 9);
  assert.equal(s.current, 0);
  assert.equal(s.pendingDraw, 0);
  assert.equal(s.color, 'yellow');
  assert.deepEqual(r.events.filter((e) => e.type === 'draw2'), [{ type: 'draw2', playerId: 'p3', count: 6 }]);
  assert.equal(total(s), 108);
});

test('Stapeln: freiwillig ziehen nimmt die ganze Summe und beendet den Zug', () => {
  let s = stackSetup(3, [[D2('r'), N('b1a'), N('b2a')], [D2('b'), N('b3a'), N('b4a')], FILL]);
  s = act(s, 'p0', { type: 'play', cardId: 'rda' }).state;
  s = act(s, 'p1', { type: 'draw' }).state;
  assert.equal(s.players[1].hand.length, 5);
  assert.equal(s.current, 2);
  assert.equal(s.phase, 'play');
  assert.equal(s.pendingDraw, 0);
});

test('Stapeln: +4 auf +2 geht, +2 auf +4 nicht, +4 auf +4 geht', () => {
  let s = stackSetup(4, [[D2('r'), N('b1a'), N('b2a')], [W4('a'), N('b3a'), N('b4a')], [D2('b'), W4('b'), N('b6a')], [D2('b', 'b'), ...FILL]]);
  s = act(s, 'p0', { type: 'play', cardId: 'rda' }).state;
  s = act(s, 'p1', { type: 'play', cardId: 'w4a', chosenColor: 'blue' }).state;
  assert.equal(s.pendingDraw, 6);
  // Trotz passender Wunschfarbe Blau: keine +2 auf +4
  assert.equal(applyAction(s, 'p2', { type: 'play', cardId: 'bda' }).code, 'stackOrDraw');
  s = act(s, 'p2', { type: 'play', cardId: 'w4b', chosenColor: 'blue' }).state;
  // p3 hat nur eine +2 → zieht 2+4+4
  assert.equal(s.players[3].hand.length, 14);
  assert.equal(s.current, 0);
});

test('Stapeln zu zweit: wer nicht kann, zieht und der andere ist wieder dran', () => {
  let s = stackSetup(2, [[D2('r'), N('b1a'), N('b2a')], FILL]);
  s = act(s, 'p0', { type: 'play', cardId: 'rda' }).state;
  assert.equal(s.players[1].hand.length, 5);
  assert.equal(s.current, 0);
});

test('Stapeln: +2 als letzte Karte beendet die Runde, der Nächste zieht die Summe', () => {
  let s = stackSetup(2, [[D2('r'), N('b1a'), N('b2a')], [D2('b')]]);
  s = act(s, 'p0', { type: 'play', cardId: 'rda' }).state;
  s = act(s, 'p1', { type: 'play', cardId: 'bda' }).state;
  assert.equal(s.phase, 'over');
  assert.equal(s.winnerId, 'p1');
  assert.equal(s.players[0].hand.length, 6);
});

test('Ohne Zusatzregel wird nicht gestapelt', () => {
  let s = setup(3, [[D2('r'), N('b1a'), N('b2a')], [D2('b'), N('b3a')], FILL], C('r5a', 'red', '5'));
  s = act(s, 'p0', { type: 'play', cardId: 'rda' }).state;
  assert.equal(s.players[1].hand.length, 4);
  assert.equal(s.current, 2);
});
