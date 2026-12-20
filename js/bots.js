// Farbenfieber – Bot-KI. Arbeitet nur auf der geschwärzten Sicht (viewFor).
import { COLORS, cardPoints } from './engine.js';

const ACTION_VALUES = ['skip', 'reverse', 'draw2', 'wild4'];

function pick(arr, rng) {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function colorCounts(hand, excludeId) {
  const counts = { red: 0, yellow: 0, green: 0, blue: 0 };
  for (const c of hand) if (c.id !== excludeId && counts[c.color] !== undefined) counts[c.color] += 1;
  return counts;
}

function bestColor(hand, excludeId, avoid) {
  const counts = colorCounts(hand, excludeId);
  let best = null;
  let bestScore = -Infinity;
  for (const c of COLORS) {
    // Punkte der Hand in der Farbe als Tiebreaker, vermiedene Farbe abwerten
    let score = counts[c] * 10;
    if (avoid && c === avoid) score -= 15;
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

// Log-Einträge sind strukturiert: {k, p:{name, card, color, ...}} (siehe engine.js)
function entryOf(line) {
  return line && typeof line === 'object' ? line : { k: '', p: {} };
}
// Farbe, die ein Log-Eintrag ins Spiel bringt (gelegte Farbkarte oder gewählte Farbe), sonst null
function colorOfEntry(e) {
  if (e.k === 'play' && e.p?.card && COLORS.includes(e.p.card.color)) return e.p.card.color;
  if (e.k === 'choose' && COLORS.includes(e.p?.color)) return e.p.color;
  return null;
}

// Vermutete Lieblingsfarbe eines Spielers aus dem Log (zuletzt gelegte/gewählte Farbe).
function guessColorOf(view, playerName) {
  if (!playerName) return null;
  const log = Array.isArray(view.log) ? view.log : [];
  for (let i = log.length - 1; i >= 0; i--) {
    const e = entryOf(log[i]);
    if (e.p?.name !== playerName) continue;
    const c = colorOfEntry(e);
    if (c) return c;
  }
  return null;
}

// Farbe, die der Spieler zuletzt nicht bedienen konnte (er hat gezogen, während diese Farbe lag)
function colorMissingOf(view, playerName) {
  if (!playerName) return null;
  let color = null;
  let missing = null;
  for (const line of Array.isArray(view.log) ? view.log : []) {
    const e = entryOf(line);
    const c = colorOfEntry(e);
    if (c) color = c;
    if (e.k === 'draws' && e.p?.name === playerName) missing = color;
    else if (e.k === 'play' && e.p?.name === playerName) missing = null;
  }
  return missing;
}

function nextPlayer(view, steps = 1) {
  const n = view.players.length;
  const idx = view.players.findIndex((p) => p.id === view.currentPlayerId);
  return view.players[(((idx + steps * view.direction) % n) + n) % n];
}

function withCallLast(action, view, level, rng) {
  const a = { ...action };
  if (a.type === 'play' && view.hand.length === 2) {
    if (level === 'leicht' && rng() < 0.3) delete a.callLast;
    else a.callLast = true;
  }
  return a;
}

function cardOf(view, id) {
  return view.hand.find((c) => c.id === id);
}

export function chooseAction(view, level = 'mittel', rng = Math.random) {
  const legal = Array.isArray(view?.legal) ? view.legal : [];
  if (legal.length === 0) return null;
  const plays = legal.filter((a) => a.type === 'play');
  const fallback = legal.find((a) => a.type === 'draw') || legal.find((a) => a.type === 'pass') || legal[0];
  if (plays.length === 0) return { ...fallback };

  // Gezogene Karte: fast immer legen (leicht immer zufällig).
  if (level === 'leicht' || !['mittel', 'schwer'].includes(level)) {
    // zufällige Karte; bei Farbwahl zufällige Farbe
    if (view.phase === 'drawn' && rng() < 0.2) return { ...fallback };
    return withCallLast(pick(plays, rng), view, 'leicht', rng);
  }

  const hard = level === 'schwer';
  const next = nextPlayer(view, 1);
  const nextCount = next ? next.cardCount : 99;
  const threat = nextCount <= 2;
  const anyLow = view.players.some((p) => p.id !== view.me && p.cardCount <= 2);
  const avoid = hard ? guessColorOf(view, next?.name) : null;
  const prefer = hard ? colorMissingOf(view, next?.name) : null;
  const myCount = view.hand.length;

  // Bewertung je Karte (Farbwahl wird separat entschieden)
  const byCard = new Map();
  for (const a of plays) if (!byCard.has(a.cardId)) byCard.set(a.cardId, a);

  let best = null;
  let bestScore = -Infinity;
  for (const [cardId, a] of byCard) {
    const card = cardOf(view, cardId);
    if (!card) continue;
    let score = 0;
    const isW = card.value === 'wild' || card.value === 'wild4';
    const isAct = ACTION_VALUES.includes(card.value);

    if (myCount === 1) score += 1000; // gewinnen
    // Punkte loswerden
    score += cardPoints(card) / 10;
    // Wilds sparen
    if (isW) score -= 30;
    if (hard && card.value === 'wild4') score -= 25;
    // Aktionskarten gegen Spieler mit wenig Karten
    if (isAct && threat) score += 60;
    else if (isAct && (hard ? false : anyLow)) score += 15;
    if (hard) {
      if (card.value === 'reverse' && view.players.length > 2) {
        const prev = nextPlayer(view, -1);
        if (threat && prev && prev.cardCount > 2) score += 20;
        if (prev && prev.cardCount <= 2 && !threat) score -= 40;
      }
      if (!isW && avoid && card.color === avoid) score -= 8;
      if (!isW && prefer && card.color === prefer) score += 12;
      // Farbe behalten, von der man viele hat
      if (!isW) score += colorCounts(view.hand, card.id)[card.color] * 2;
      // Im Endspiel Aktionskarten nicht verschwenden, wenn niemand bedroht ist
      if (isAct && !threat && myCount > 3) score -= 5;
    } else if (!isW) {
      score += colorCounts(view.hand, card.id)[card.color];
    }
    if (score > bestScore) {
      bestScore = score;
      best = a;
    }
  }

  // Schwer: gezogene Karte zurückhalten, wenn es eine wild4 ohne Not wäre
  if (hard && view.phase === 'drawn' && best) {
    const card = cardOf(view, best.cardId);
    if (card && card.value === 'wild4' && !threat && myCount > 3) return { ...fallback };
  }
  if (!best) return { ...fallback };

  let action = best;
  const card = cardOf(view, best.cardId);
  if (card && (card.value === 'wild' || card.value === 'wild4')) {
    let color = bestColor(view.hand, card.id, hard ? avoid : null);
    if (hard && prefer && colorCounts(view.hand, card.id)[prefer] > 0) color = prefer;
    action = plays.find((a) => a.cardId === card.id && a.chosenColor === color) || best;
  }
  return withCallLast(action, view, level, rng);
}
