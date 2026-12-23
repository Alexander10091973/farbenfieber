// Farbenfieber – Spielregeln (rein, ohne DOM). Läuft im Browser und in Node.
// Das Log ist sprachneutral: Einträge {k: Schlüssel, p: Parameter}, z. B.
// {k:'play', p:{name:'Mia', card:{color:'red', value:'7'}}}. Jedes Gerät übersetzt selbst (i18n.logText).

export const COLORS = ['red', 'yellow', 'green', 'blue'];

const COLOR_LETTER = { red: 'r', yellow: 'y', green: 'g', blue: 'b' };
const LOG_MAX = 30;
const HAND_SIZE = 7;

export const NUMBER_VALUES = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
export const ACTION_VALUES = ['skip', 'reverse', 'draw2'];

// ---------- PRNG (mulberry32) ----------
function nextRandom(state) {
  let t = (state.rngState = (state.rngState + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function shuffleInPlace(arr, state) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(state) * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

// ---------- Karten ----------
export function createDeck() {
  const deck = [];
  const suffix = 'abcd';
  for (const color of COLORS) {
    const c = COLOR_LETTER[color];
    deck.push({ id: `${c}0a`, color, value: '0' });
    for (const value of NUMBER_VALUES.slice(1)) {
      for (let k = 0; k < 2; k++) deck.push({ id: `${c}${value}${suffix[k]}`, color, value });
    }
    const short = { skip: 's', reverse: 'r', draw2: 'd' };
    for (const value of ACTION_VALUES) {
      for (let k = 0; k < 2; k++) deck.push({ id: `${c}${short[value]}${suffix[k]}`, color, value });
    }
  }
  for (let k = 0; k < 4; k++) {
    deck.push({ id: `w${suffix[k]}`, color: 'wild', value: 'wild' });
    deck.push({ id: `w4${suffix[k]}`, color: 'wild', value: 'wild4' });
  }
  return deck;
}

export function cardPoints(card) {
  if (!card) return 0;
  if (card.value === 'wild' || card.value === 'wild4') return 50;
  if (ACTION_VALUES.includes(card.value)) return 20;
  const n = Number(card.value);
  return Number.isFinite(n) ? n : 0;
}

export function isNumberCard(card) {
  return !!card && NUMBER_VALUES.includes(card.value);
}

export function isWild(card) {
  return !!card && (card.value === 'wild' || card.value === 'wild4');
}

export function isPlayable(card, topCard, color) {
  if (!card) return false;
  if (isWild(card)) return true;
  if (card.color === color) return true;
  if (topCard && card.value === topCard.value && !isWild(topCard)) return true;
  return false;
}

// Stapelregel: Auf eine offene +2 passt +2 oder +4, auf eine offene +4 nur +4 (Farbe egal).
export function canStack(card, topCard) {
  if (!card || !topCard) return false;
  if (card.value === 'wild4') return topCard.value === 'draw2' || topCard.value === 'wild4';
  return card.value === 'draw2' && topCard.value === 'draw2';
}

// ---------- Hilfen ----------
function topOf(state) {
  return state.discard[state.discard.length - 1] || null;
}

// Log-Eintrag: k = Schlüssel (i18n 'log.<k>'), p = Parameter (Namen, Karten, Zahlen – keine Texte)
function addLog(state, k, p = {}) {
  state.log.push({ k, p });
  if (state.log.length > LOG_MAX) state.log.splice(0, state.log.length - LOG_MAX);
}

function offset(state, steps) {
  const n = state.players.length;
  return (((state.current + steps * state.direction) % n) + n) % n;
}

function indexOfPlayer(state, playerId) {
  return state.players.findIndex((p) => p.id === playerId);
}

// Zieht bis zu `count` Karten (mischt bei Bedarf). Gibt gezogene Karten zurück.
function drawCards(state, playerIdx, count, events) {
  const drawn = [];
  for (let i = 0; i < count; i++) {
    if (state.drawPile.length === 0) {
      if (state.discard.length <= 1) break;
      const top = state.discard.pop();
      const rest = state.discard;
      state.discard = [top];
      state.drawPile = shuffleInPlace(rest, state);
      events.push({ type: 'reshuffle', playerId: state.players[playerIdx].id, count: state.drawPile.length });
      addLog(state, 'reshuffle');
    }
    const card = state.drawPile.pop();
    state.players[playerIdx].hand.push(card);
    drawn.push(card);
  }
  return drawn;
}

// Der Spieler zieht alle offenen Strafkarten aus +2/+4
function takePending(state, playerIdx, events) {
  const victim = state.players[playerIdx];
  const count = state.pendingDraw;
  state.pendingDraw = 0;
  const got = drawCards(state, playerIdx, count, events);
  events.push({ type: topOf(state).value, playerId: victim.id, count: got.length });
  addLog(state, 'mustDraw', { name: victim.name, count });
}

function finishTurn(state, steps) {
  state.current = offset(state, steps);
  state.phase = 'play';
  state.drawnCardId = null;
  state.turn += 1;
}

// ---------- Spiel erzeugen ----------
// stackDraw: optionale Regel, +2/+4 dürfen gestapelt werden
export function createGame({ players, seed, stackDraw = false } = {}) {
  if (!Array.isArray(players) || players.length < 2 || players.length > 6) {
    throw new Error('Es werden 2 bis 6 Spieler benötigt');
  }
  const ids = new Set(players.map((p) => p.id));
  if (ids.size !== players.length) throw new Error('Spieler-IDs müssen eindeutig sein');

  const s = Number.isFinite(seed) ? seed : Math.floor(Math.random() * 4294967296);
  const state = {
    players: players.map((p) => ({
      id: String(p.id),
      name: String(p.name ?? p.id),
      isBot: !!p.isBot,
      botLevel: p.botLevel ?? null,
      hand: [],
    })),
    drawPile: [],
    discard: [],
    color: null,
    current: 0,
    direction: 1,
    phase: 'play',
    drawnCardId: null,
    stackDraw: !!stackDraw,
    pendingDraw: 0,
    winnerId: null,
    scores: {},
    handPoints: {},
    turn: 0,
    rngState: s >>> 0,
    log: [],
  };
  for (const p of state.players) state.scores[p.id] = 0;

  state.drawPile = shuffleInPlace(createDeck(), state);
  for (let r = 0; r < HAND_SIZE; r++) {
    for (const p of state.players) p.hand.push(state.drawPile.pop());
  }
  // Startkarte: ziehen, bis eine Zahlenkarte oben liegt
  for (;;) {
    const card = state.drawPile.pop();
    state.discard.push(card);
    if (isNumberCard(card)) break;
  }
  state.color = topOf(state).color;
  addLog(state, 'start', { card: cardRef(topOf(state)) });
  addLog(state, 'begins', { name: state.players[0].name });
  return state;
}

// ---------- Legale Aktionen ----------
function playActionsFor(card, handSize) {
  const callLast = handSize === 2 ? { callLast: true } : {};
  if (isWild(card)) {
    return COLORS.map((c) => ({ type: 'play', cardId: card.id, chosenColor: c, ...callLast }));
  }
  return [{ type: 'play', cardId: card.id, ...callLast }];
}

export function legalActions(state, playerId) {
  if (!state || state.phase === 'over') return [];
  const idx = indexOfPlayer(state, playerId);
  if (idx < 0 || idx !== state.current) return [];
  const player = state.players[idx];
  const top = topOf(state);
  if (state.phase === 'drawn') {
    const card = player.hand.find((c) => c.id === state.drawnCardId);
    const acts = card && isPlayable(card, top, state.color) ? playActionsFor(card, player.hand.length) : [];
    acts.push({ type: 'pass' });
    return acts;
  }
  const acts = [];
  for (const card of player.hand) {
    if (state.pendingDraw ? canStack(card, top) : isPlayable(card, top, state.color)) acts.push(...playActionsFor(card, player.hand.length));
  }
  acts.push({ type: 'draw' });
  return acts;
}

// ---------- Aktion anwenden ----------
// error: deutscher Klartext (Abwärtskompatibilität/Tests), code: Schlüssel für i18n ('err.<code>')
function fail(state, code, error) {
  return { ok: false, code, error, state, events: [] };
}

function cardRef(card) {
  return card ? { color: card.color, value: card.value } : null;
}

export function applyAction(state, playerId, action) {
  if (!state) return fail(state, 'noGame', 'Kein Spiel');
  if (state.phase === 'over') return fail(state, 'roundOver', 'Die Runde ist vorbei');
  const idx = indexOfPlayer(state, playerId);
  if (idx < 0) return fail(state, 'unknownPlayer', 'Unbekannter Spieler');
  if (idx !== state.current) return fail(state, 'notYourTurn', 'Du bist nicht am Zug');
  if (!action || typeof action !== 'object') return fail(state, 'invalidAction', 'Ungültige Aktion');

  const s = structuredClone(state);
  const events = [];
  const player = s.players[idx];
  const name = player.name;

  if (action.type === 'draw') {
    if (s.phase !== 'play') return fail(state, 'alreadyDrawn', 'Du hast schon gezogen – lege die Karte oder passe');
    if (s.pendingDraw) {
      // Nicht weiter gestapelt: alles zusammen ziehen und aussetzen
      takePending(s, idx, events);
      finishTurn(s, 1);
      return { ok: true, state: s, events };
    }
    const drawn = drawCards(s, idx, 1, events);
    events.push({ type: 'draw', playerId: player.id, count: drawn.length });
    if (drawn.length === 0) {
      addLog(s, 'cantDraw', { name });
      finishTurn(s, 1);
      return { ok: true, state: s, events };
    }
    addLog(s, 'draws', { name });
    const card = drawn[0];
    if (isPlayable(card, topOf(s), s.color)) {
      s.phase = 'drawn';
      s.drawnCardId = card.id;
    } else {
      finishTurn(s, 1);
    }
    return { ok: true, state: s, events };
  }

  if (action.type === 'pass') {
    if (s.phase !== 'drawn') return fail(state, 'passOnlyAfterDraw', 'Passen geht nur nach dem Ziehen');
    events.push({ type: 'pass', playerId: player.id });
    addLog(s, 'pass', { name });
    finishTurn(s, 1);
    return { ok: true, state: s, events };
  }

  if (action.type !== 'play') return fail(state, 'unknownAction', 'Unbekannte Aktion');

  const cardIdx = player.hand.findIndex((c) => c.id === action.cardId);
  if (cardIdx < 0) return fail(state, 'notInHand', 'Diese Karte hast du nicht');
  const card = player.hand[cardIdx];
  if (s.phase === 'drawn' && card.id !== s.drawnCardId) {
    return fail(state, 'onlyDrawnCard', 'Du darfst nur die gezogene Karte legen');
  }
  if (s.pendingDraw && !canStack(card, topOf(s))) return fail(state, 'stackOrDraw', 'Jetzt geht nur eine passende +2 oder +4, sonst musst du ziehen');
  if (!s.pendingDraw && !isPlayable(card, topOf(s), s.color)) return fail(state, 'cardDoesNotFit', 'Diese Karte passt nicht');
  if (isWild(card) && !COLORS.includes(action.chosenColor)) return fail(state, 'chooseColor', 'Bitte eine Farbe wählen');

  // Karte legen
  player.hand.splice(cardIdx, 1);
  s.discard.push(card);
  s.phase = 'play';
  s.drawnCardId = null;
  events.push({ type: 'play', playerId: player.id, card, callLast: !!action.callLast });
  addLog(s, 'play', { name, card: cardRef(card) });

  if (isWild(card)) {
    s.color = action.chosenColor;
    events.push({ type: 'color', playerId: player.id, color: s.color });
    addLog(s, 'choose', { name, color: s.color });
  } else {
    s.color = card.color;
  }

  // Letzte Karte
  if (player.hand.length === 1) {
    if (action.callLast) {
      addLog(s, 'callLast', { name });
    } else {
      const pen = drawCards(s, idx, 2, events);
      events.push({ type: 'penalty', playerId: player.id, count: pen.length });
      addLog(s, 'forgotLast', { name, count: pen.length });
    }
  }

  // Effekte
  const n = s.players.length;
  let steps = 1;
  if (card.value === 'skip') {
    const victim = s.players[offset(s, 1)];
    events.push({ type: 'skip', playerId: victim.id });
    addLog(s, 'skipped', { name: victim.name });
    steps = 2;
  } else if (card.value === 'reverse') {
    s.direction = -s.direction;
    events.push({ type: 'reverse', playerId: player.id, direction: s.direction });
    addLog(s, 'reverse');
    if (n === 2) {
      const victim = s.players[offset(s, 1)];
      events.push({ type: 'skip', playerId: victim.id });
      addLog(s, 'skipped', { name: victim.name });
      steps = 2;
    }
  } else if (card.value === 'draw2' || card.value === 'wild4') {
    s.pendingDraw = (s.pendingDraw || 0) + (card.value === 'draw2' ? 2 : 4);
    const vIdx = offset(s, 1);
    // Mit Stapelregel kommt der Nächste nur dran, wenn er etwas drauflegen kann; sonst zieht er sofort
    const mayStack = s.stackDraw && player.hand.length > 0 && s.players[vIdx].hand.some((c) => canStack(c, card));
    if (!mayStack) {
      takePending(s, vIdx, events);
      steps = 2;
    }
  }

  // Rundenende
  if (player.hand.length === 0) {
    let points = 0;
    for (const p of s.players) {
      const hp = p.hand.reduce((sum, c) => sum + cardPoints(c), 0);
      s.handPoints[p.id] = hp;
      if (p.id !== player.id) points += hp;
    }
    s.scores[player.id] = (s.scores[player.id] || 0) + points;
    s.phase = 'over';
    s.winnerId = player.id;
    s.turn += 1;
    events.push({ type: 'win', playerId: player.id, points });
    addLog(s, 'win', { name, points });
    return { ok: true, state: s, events };
  }

  finishTurn(s, steps);
  return { ok: true, state: s, events };
}

// ---------- Sicht für einen Spieler ----------
export function viewFor(state, playerId) {
  const me = state.players.find((p) => p.id === playerId);
  const isCurrent = !!me && state.players[state.current].id === playerId;
  const over = state.phase === 'over';
  return {
    me: playerId,
    hand: me ? structuredClone(me.hand) : [],
    players: state.players.map((p) => ({
      id: p.id,
      name: p.name,
      isBot: p.isBot,
      cardCount: p.hand.length,
      ...(over ? { hand: structuredClone(p.hand) } : {}),
    })),
    topCard: structuredClone(topOf(state)),
    color: state.color,
    currentPlayerId: state.players[state.current].id,
    direction: state.direction,
    drawPileCount: state.drawPile.length,
    phase: state.phase,
    drawnCardId: isCurrent ? state.drawnCardId : null,
    pendingDraw: state.pendingDraw || 0,
    winnerId: state.winnerId,
    scores: { ...state.scores },
    handPoints: { ...(state.handPoints || {}) },
    turn: state.turn,
    log: structuredClone(state.log),
    legal: legalActions(state, playerId),
  };
}
