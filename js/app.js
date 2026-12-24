// Farbenfieber – Ablaufsteuerung (Solo, mehrere an einem Gerät, Online-Host, Online-Client)
import * as engine from './engine.js';
import * as bots from './bots.js';
import * as net from './net.js';
import * as storage from './storage.js';
import * as online from './online.js';
import * as ui from './ui.js';
import * as install from './install.js';
import { MAX_SEATS, MIN_HUMANS, buildSeats, seatInFront } from './local.js';
import { t, tn, setLang, getLang, LANGS, levelName, colorName, errText, applyStatic } from './i18n.js';

const BOT_DELAY_MS = 800;
const OFFLINE_AUTOPLAY_MS = 30000;
const END_SCREEN_DELAY_MS = 1600;
const HAND_HIDE_DELAY_MS = 1500;   // ein Gerät: so lange bleibt die Hand nach dem Zug noch offen
const JOIN_RETRY_MS = 35000;       // so lange wird beim Beitreten weiter probiert (Host evtl. kurz in WhatsApp)
const LEVELS = ['leicht', 'mittel', 'schwer'];
const BOT_NAMES = [
  'Robo-Rudi', 'Blech-Berta', 'Chip-Charlie', 'Pixel-Paula', 'Servo-Susi', 'Bit-Bernd',
  'Turbo-Tina', 'Kabel-Karl', 'Schraub-Schorsch', 'Volt-Vroni', 'Funk-Frieda', 'Zahnrad-Zoe',
  'Mecha-Max', 'Löt-Lotte', 'Byte-Benni', 'Cyber-Conni', 'Akku-Anton', 'Sensor-Sanne'
];

// ---------- Zustand ----------
let settings = storage.getSettings();
let screen = 'start';
let lastOn = false;          // „Letzte Karte!“-Schalter
let gen = 0;                 // Generationszähler, um alte Timer zu entwerten

/** Lokal geführtes Spiel (Solo, mehrere an einem Gerät oder Host). Bei mode 'local' ist myId die Person vorm Bildschirm. */
let game = null;   // { mode, myId, seats, state, startedAt, timer, ended, result, round, revealed, hideTimer }
/** Host-Raum */
let host = null;   // { room, code, status, seats, offlineSince:{} }
/** Client-Verbindung */
let client = null; // { conn, code, status, players, hostName, view, result, pendingUntil, hostClosed }
let soloBots = [];
let localHumans = null;      // Namen der Personen an diesem Gerät
let localBots = null;
let joinState = { code: '', status: '', error: '' };
let boardState = { tab: 'local', room: '' };
let settingsMsg = null;
let boardView = null;        // zuletzt gezeigte Bestenliste (für Sprachwechsel)
let endView = null;          // zuletzt gezeigtes Rundenende (für Sprachwechsel)

const myName = () => (settings.playerName || '').trim();
const rand = (n) => Math.floor(Math.random() * n);

// ---------- Hilfen ----------
function pickBotName(taken) {
  const used = new Set(taken.map((n) => n.toLowerCase()));
  const free = BOT_NAMES.filter((n) => !used.has(n.toLowerCase()));
  if (free.length) return free[rand(free.length)];
  let i = 2;
  while (used.has(`robo-${i}`)) i++;
  return `Robo-${i}`;
}

function uniqueName(name, taken) {
  const base = (name || t('common.guest')).trim().slice(0, 16) || t('common.guest');
  const used = new Set(taken.map((n) => n.toLowerCase()));
  if (!used.has(base.toLowerCase())) return base;
  for (let i = 2; ; i++) if (!used.has(`${base} ${i}`.toLowerCase())) return `${base} ${i}`;
}

function newBot(taken, level = 'mittel') {
  return { id: 'bot-' + Math.random().toString(36).slice(2, 9), name: pickBotName(taken), isBot: true, botLevel: level, connected: true };
}

function requireName() {
  const inp = document.getElementById('in-name');
  if (inp) saveName(inp.value);
  if (myName()) return true;
  ui.toast(t('err.nameFirst'), 'warn');
  if (inp) inp.focus();
  return false;
}

function saveName(v) {
  const name = String(v || '').trim().slice(0, 16);
  if (name !== settings.playerName) settings = storage.saveSettings({ playerName: name });
}

function setScreen(name) {
  screen = name;
  ui.closeModal();
  if (name !== 'start' && history.state?.ff !== 'inner') {
    try { history.pushState({ ff: 'inner' }, ''); } catch (e) { /* egal */ }
  }
}

function stackOn() { return settings.stackDraw === true; }
function soundOn() { return settings.sound !== false; }
function beep(kind) { if (soundOn()) ui.beep(kind); }

// ---------- Wake Lock ----------
let wakeLock = null;
let wantWake = false;
async function keepAwake(on) {
  wantWake = on;
  try {
    if (on && 'wakeLock' in navigator && document.visibilityState === 'visible' && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch (e) { wakeLock = null; }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && wantWake) keepAwake(true);
});

// ---------- Bildschirme ----------
function showStart() {
  setScreen('start');
  ui.banner(null);
  ui.startScreen({ name: settings.playerName || '', pending: storage.getPending ? storage.getPending().length : 0, install: install.showInstall() });
}

function showSolo() {
  setScreen('solo');
  if (!soloBots.length) {
    soloBots = [];
    for (let i = 0; i < 3; i++) soloBots.push(newBot([myName(), ...soloBots.map((b) => b.name)]));
  }
  ui.soloSetup({ bots: soloBots, stack: stackOn() });
}

function showLocal() {
  if (!localHumans) {
    const saved = Array.isArray(settings.localPlayers) ? settings.localPlayers.map(String) : [];
    localHumans = saved.slice(0, MAX_SEATS);
    while (localHumans.length < MIN_HUMANS) localHumans.push('');
    // Der erste Platz gehört der Person, deren Name auf dem Startbildschirm steht
    if (myName()) localHumans[0] = myName();
  }
  if (!localBots) {
    localBots = [];
    while (localBots.length < 2 && localHumans.length + localBots.length < MAX_SEATS) addLocalBot();
  }
  setScreen('local');
  renderLocalSetup();
}

function renderLocalSetup() {
  ui.localSetup({ humans: localHumans, bots: localBots, maxSeats: MAX_SEATS, minHumans: MIN_HUMANS, stack: stackOn() });
}

function localNames() { return [...localHumans, ...localBots.map((b) => b.name)]; }

function addLocalBot() {
  localBots.push(newBot(localNames(), localBots[localBots.length - 1]?.botLevel || 'mittel'));
}

function showJoin(prefill) {
  setScreen('join');
  if (prefill != null) joinState.code = net.normalizeRoomCode(prefill).slice(0, 5);
  ui.joinScreen({ code: joinState.code, name: settings.playerName || '', status: joinState.status, error: joinState.error });
}

function showSettings() {
  setScreen('settings');
  ui.settingsScreen({ s: settings, testMsg: settingsMsg?.message, testOk: settingsMsg?.ok });
}

function showRules() { setScreen('rules'); ui.rulesScreen(); }

async function showBoard(tab = boardState.tab) {
  boardState.tab = tab;
  setScreen('board');
  const local = storage.getLocalResults();
  const recent = local.slice(-10).reverse();
  const tabs = online.enabled() ? ['local', 'rooms', 'public', ...(settings.githubToken ? ['github'] : [])] : ['local', 'github'];
  const showB = (args) => { boardView = { tabs, ...args }; ui.leaderboard(boardView); };
  if (tab === 'local') {
    showB({ tab, stats: storage.computeStats(local), recent, myName: myName() });
    return;
  }
  if (tab === 'rooms' || tab === 'public') { await showOnlineBoard(tab, showB); return; }
  if (!settings.githubToken) {
    showB({ tab, noToken: true, myName: myName() });
    return;
  }
  showB({ tab, loading: true, myName: myName() });
  const myGen = gen;
  try {
    const remote = await storage.fetchRemoteResults();
    if (screen !== 'board' || boardState.tab !== 'github' || myGen !== gen) return;
    showB({ tab, stats: storage.computeStats(remote), recent: remote.slice(0, 10), myName: myName() });
  } catch (e) {
    if (screen !== 'board' || boardState.tab !== 'github') return;
    showB({ tab, error: errObj(e, 'board.loadFailed'), myName: myName() });
  }
}

async function showOnlineBoard(tab, showB) {
  const rooms = online.getRooms();
  if (!rooms.some((r) => r.key === boardState.room)) boardState.room = '';
  const room = boardState.room;
  const common = { tab, myName: myName(), ...(tab === 'rooms' ? { rooms, room } : {}) };
  const stale = () => screen !== 'board' || boardState.tab !== tab || boardState.room !== room;
  showB({ ...common, loading: true });
  try {
    await online.flush();
    const list = tab === 'rooms' ? await online.fetchRooms(room) : await online.fetchPublic();
    if (!stale()) showB({ ...common, stats: storage.computeStats(list), recent: list.slice(0, 20) });
  } catch (e) {
    if (!stale()) showB({ ...common, error: errObj(e, 'online.failed') });
  }
}

/** Ergebnis in die Gesamtliste stellen oder zurückziehen. true, wenn es geklappt hat. */
async function setPublished(key, result, on) {
  try {
    await online.setPublished(key, result, on);
    ui.toast(t(on ? 'toast.published' : 'toast.unpublished'), 'good');
    return true;
  } catch (e) {
    ui.toast(errText(errObj(e, 'online.failed')), 'warn', 4000);
    return false;
  }
}

// ---------- Lokales Spiel (Solo, ein Gerät, Host) ----------
function startLocalGame(mode, seats) {
  clearTimeout(game?.timer);
  const round = (game?.round || 0) + 1;
  // Startspieler rotiert von Runde zu Runde
  const rot = (round - 1) % seats.length;
  const order = seats.slice(rot).concat(seats.slice(0, rot));
  const state = engine.createGame({
    players: order.map((s) => ({ id: s.id, name: s.name, isBot: !!s.isBot, botLevel: s.botLevel || null })),
    seed: Math.floor(Math.random() * 4294967296),
    stackDraw: stackOn()
  });
  game = {
    mode, myId: mode === 'solo' ? 'me' : mode === 'local' ? seats.find((s) => !s.isBot).id : settings.clientId, seats, state,
    startedAt: Date.now(), timer: null, ended: false, result: null, round,
    revealed: mode !== 'local', hideTimer: null
  };
  lastOn = false;
  ui.resetTableMemory();
  setScreen('table');
  keepAwake(true);
  gen++;
  afterChange([]);
}

function applyLocal(playerId, action, { auto = false } = {}) {
  if (!game || game.ended) return { ok: false, code: 'noGame', error: 'Kein laufendes Spiel' };
  const r = engine.applyAction(game.state, playerId, action);
  if (!r.ok) return r;
  if (auto) {
    const p = r.state.players.find((x) => x.id === playerId);
    r.state.log.push({ k: 'autoPlayed', p: { name: p ? p.name : '?' } });
    while (r.state.log.length > 30) r.state.log.shift();
  }
  game.state = r.state;
  afterChange(r.events);
  return r;
}

function afterChange(events) {
  if (!game) return;
  const st = game.state;
  if (game.mode === 'host') pushViews(events);
  if (game.mode === 'local') updateSeatInFront();
  const myView = engine.viewFor(st, game.myId);
  const prevTurnMine = game.turnWasMine;
  handleEvents(events, myView.players);
  if (screen === 'table') renderTable(myView);
  if (game.mode === 'local') {
    // Ton bei jedem Wechsel zu einer Person, auch wenn vorher schon eine Person dran war
    const cur = st.players[st.current];
    game.turnWasMine = !cur.isBot && st.phase !== 'over' ? `${st.turn}` : false;
  } else {
    game.turnWasMine = myView.currentPlayerId === game.myId && st.phase !== 'over';
  }
  if (game.turnWasMine && game.turnWasMine !== prevTurnMine) { beep('turn'); ui.vibrate(30); }
  if (st.phase === 'over') onLocalRoundOver();
  else scheduleNext();
}

// ---------- Mehrere an einem Gerät: Karten verdecken und zeigen ----------
function updateSeatInFront() {
  const next = seatInFront({ viewerId: game.myId, revealed: game.revealed }, game.state.players[game.state.current]);
  game.myId = next.viewerId;
  if (!next.hideSoon) {
    clearTimeout(game.hideTimer);
    game.hideTimer = null;
  } else if (!game.hideTimer) {
    const g = game;
    g.hideTimer = setTimeout(() => { if (game === g) hideHand(); }, HAND_HIDE_DELAY_MS);
  }
}

function hideHand() {
  game.hideTimer = null;
  game.revealed = false;
  lastOn = false;
  updateSeatInFront();
  rerender();
}

function revealHand() {
  if (!game || game.mode !== 'local' || game.ended || game.revealed) return;
  const cur = game.state.players[game.state.current];
  if (cur.isBot || cur.id !== game.myId) return;
  game.revealed = true;
  rerender();
}

function scheduleNext() {
  if (!game) return;
  clearTimeout(game.timer);
  const st = game.state;
  if (st.phase === 'over') return;
  const cur = st.players[st.current];
  const myGen = gen;
  const turn = st.turn;
  const stillValid = () => game && myGen === gen && !game.ended && game.state.turn === turn
    && game.state.players[game.state.current].id === cur.id;

  if (cur.isBot) {
    game.timer = setTimeout(() => { if (stillValid()) autoMove(cur.id, cur.botLevel || 'mittel', false); }, BOT_DELAY_MS);
    return;
  }
  if (game.mode === 'host' && cur.id !== game.myId) {
    const since = host?.offlineSince?.[cur.id];
    if (since != null) {
      const wait = Math.max(1500, OFFLINE_AUTOPLAY_MS - (Date.now() - since));
      game.timer = setTimeout(() => {
        if (stillValid() && host?.offlineSince?.[cur.id] != null) autoMove(cur.id, 'leicht', true);
      }, wait);
    }
  }
}

function autoMove(playerId, level, auto) {
  const view = engine.viewFor(game.state, playerId);
  let action = null;
  try { action = bots.chooseAction(view, level); } catch (e) { console.warn('Bot-Fehler', e); }
  let r = action ? applyLocal(playerId, action, { auto }) : { ok: false };
  if (!r.ok) {
    // Notfall: ziehen bzw. passen
    const fb = view.legal.find((a) => a.type === 'draw') || view.legal.find((a) => a.type === 'pass') || view.legal[0];
    if (fb) r = applyLocal(playerId, fb, { auto });
    if (!r.ok) console.warn('Bot konnte nicht ziehen', r.error);
  }
}

function buildResult() {
  const st = game.state;
  const hp = st.handPoints || {};
  const players = st.players.map((p) => ({
    name: p.name, isBot: !!p.isBot,
    points: hp[p.id] != null ? hp[p.id] : p.hand.reduce((s, c) => s + engine.cardPoints(c), 0),
    cards: p.hand.length
  }));
  const w = st.players.find((p) => p.id === st.winnerId);
  const winnerPoints = players.filter((p) => p.name !== w?.name).reduce((s, p) => s + p.points, 0);
  return {
    id: storage.makeId ? storage.makeId() : String(Date.now()) + Math.random().toString(16).slice(2),
    date: new Date().toISOString(),
    mode: game.mode === 'host' ? 'online' : game.mode,
    players,
    winner: w ? w.name : '',
    winnerPoints,
    rounds: 1,
    durationSec: Math.round((Date.now() - game.startedAt) / 1000)
  };
}

function onLocalRoundOver() {
  if (game.ended) return;
  game.ended = true;
  clearTimeout(game.timer);
  const result = buildResult();
  game.result = result;
  storage.saveResultLocal(result);
  const inRoom = game.mode === 'host' && !!host?.room;
  if (inRoom) host.room.broadcast(endMessage(host, result));
  const roomKey = inRoom && online.enabled() ? host.key : '';
  if (roomKey) {
    online.rememberRoom({ key: roomKey, code: host.code, hostName: myName(), isHost: true, date: result.date });
    online.submitResult(roomKey, result);
  }
  // Ein Gerät: Jede Person am Gerät zählt als „wir“
  const winner = game.state.players.find((p) => p.id === game.state.winnerId);
  const iWon = game.mode === 'local' ? !winner?.isBot : game.state.winnerId === game.myId;
  beep(iWon ? 'win' : 'lose');
  // Upload (nicht blockierend)
  if (settings.githubToken) {
    storage.uploadResult(result).then((r) => {
      if (r && r.ok) ui.toast(t('toast.uploadOk'), 'good');
      else if (r && !r.skipped) ui.toast(t('toast.uploadFailed'), 'warn');
    }).catch(() => ui.toast(t('toast.uploadFailed'), 'warn'));
  }
  const myGen = gen;
  setTimeout(() => {
    if (!game || myGen !== gen || screen !== 'table') return;
    showRoundEnd(result, game.mode === 'local' ? null : game.state.players.find((p) => p.id === game.myId)?.name, true,
      roomKey ? 'end.noteRoom' : settings.githubToken ? 'end.noteUploading' : online.enabled() ? 'end.noteLocal' : 'end.noteLocalOnly',
      roomKey);
  }, END_SCREEN_DELAY_MS);
}

/** Mit Raumschlüssel, damit auch die Gäste die Raumliste sehen (ältere App-Versionen ignorieren ihn). */
function endMessage(h, result) {
  return { t: 'end', result, ...(online.enabled() ? { board: { key: h.key, code: h.code, hostName: myName() } } : {}) };
}

// noteKey: i18n-Schlüssel des Hinweises (wird bei Sprachwechsel neu übersetzt)
// roomKey: nur beim Host eines Raums mit Online-Bestenliste; zeigt den Knopf „Ergebnis veröffentlichen“
function showRoundEnd(result, meName, canRestart, noteKey, roomKey = '') {
  setScreen('end');
  keepAwake(false);
  endView = { result, meName, canRestart, noteKey, roomKey, publish: roomKey ? { on: false, busy: false } : null };
  renderRoundEnd();
}

function renderRoundEnd() {
  const { result, meName, canRestart, noteKey, publish } = endView;
  const rows = result.players.map((p) => ({ ...p, winner: p.name === result.winner, me: p.name === meName }))
    .sort((a, b) => (b.winner - a.winner) || (a.points - b.points) || (a.cards - b.cards));
  ui.roundEnd({
    rows, winnerName: result.winner, winnerPoints: result.winnerPoints,
    iWon: result.winner === meName, canRestart,
    trophy: result.winner === meName || (result.mode === 'local' && rows.some((r) => r.winner && !r.isBot)), note: noteKey ? t(noteKey) : '', publish
  });
}

// ---------- Ereignisse → Toasts/Töne ----------
function handleEvents(events, players) {
  if (!events || !events.length) return;
  const me = currentMyId();
  const nameOf = (id) => (id === me ? t('common.you') : (players.find((p) => p.id === id)?.name || t('common.someone')));
  for (const e of events) {
    const mine = e.playerId === me;
    switch (e.type) {
      case 'play': beep('play'); break;
      case 'draw': beep('draw'); break;
      case 'skip':
        beep('skip');
        ui.toast(mine ? t('ev.youSkipped') : t('ev.skipped', { name: nameOf(e.playerId) }), mine ? 'warn' : '');
        break;
      case 'reverse': ui.toast('⇄ ' + t('ev.reverse')); break;
      case 'draw2':
      case 'wild4':
      {
        const count = e.count ?? (e.type === 'draw2' ? 2 : 4);
        ui.toast(mine ? tn('ev.youDraw', count) : tn('ev.draws', count, { name: nameOf(e.playerId) }), mine ? 'warn' : '');
      }
        if (mine) ui.vibrate(120);
        break;
      case 'color':
        if (!mine) ui.toast(t('ev.color', { name: nameOf(e.playerId), color: colorName(e.color) }));
        break;
      case 'penalty':
        beep('penalty');
        ui.toast(mine ? tn('ev.youPenalty', e.count ?? 2) : tn('ev.penalty', e.count ?? 2, { name: nameOf(e.playerId) }), 'warn', 3200);
        if (mine) ui.vibrate([80, 60, 80]);
        break;
      case 'reshuffle': ui.toast(t('log.reshuffle')); break;
      case 'win':
        ui.toast('🏆 ' + (mine ? t('table.youWon') : t('end.winner', { name: nameOf(e.playerId) })), 'good', 3000);
        break;
      default: break;
    }
  }
}

function currentMyId() {
  if (game) return game.mode === 'local' ? null : game.myId; // ein Gerät: Meldungen mit Namen statt „Du“
  if (client) return settings.clientId;
  return null;
}

// ---------- Tisch rendern ----------
function renderTable(view) {
  let title = t('table.solo');
  let offline = new Set();
  if (game?.mode === 'host') {
    title = `${t('table.room', { code: host?.code || '' })} · ${t('table.round', { n: game.round })}`;
    for (const s of game.seats) if (!s.isBot && s.id !== game.myId && host?.offlineSince?.[s.id] != null) offline.add(s.id);
  } else if (client) {
    title = t('table.room', { code: client.code });
    for (const p of client.players || []) if (!p.isBot && p.connected === false) offline.add(p.id);
  } else if (game) {
    title = `${t(game.mode === 'local' ? 'table.local' : 'table.solo')} · ${t('table.round', { n: game.round })}`;
  }
  ui.tableScreen(view, {
    offline, lastOn, title, sound: soundOn(),
    shared: game?.mode === 'local', covered: game?.mode === 'local' && !game.revealed
  });
}

function currentView() {
  if (game && !game.ended) return engine.viewFor(game.state, game.myId);
  if (client && client.view) return client.view;
  return null;
}

function rerender() {
  if (screen !== 'table') return;
  const v = currentView();
  if (v) renderTable(v);
}

// ---------- Eigene Aktionen ----------
function submit(action) {
  if (game) {
    const r = applyLocal(game.myId, action);
    if (!r.ok) { ui.toast(errText(errObj(r, 'notAllowed')), 'warn'); rerender(); }
    return;
  }
  if (client && client.conn) {
    if (client.pendingUntil && Date.now() < client.pendingUntil) return;
    client.pendingUntil = Date.now() + 4000;
    try { client.conn.send({ t: 'action', action }); } catch (e) { ui.toast(t('err.sendFailed'), 'warn'); client.pendingUntil = 0; }
  }
}

function handCovered() { return game?.mode === 'local' && !game.revealed; }

async function onPlay(cardId) {
  const v = currentView();
  if (!v || v.phase === 'over' || handCovered()) return;
  if (v.currentPlayerId !== v.me) { ui.toast(t('err.notYourTurnYet')); return; }
  const acts = (v.legal || []).filter((a) => a.type === 'play' && a.cardId === cardId);
  if (!acts.length) {
    ui.vibrate(40);
    ui.toast(t(v.phase === 'drawn' ? 'err.onlyDrawnCard' : v.pendingDraw ? 'err.stackOrDraw' : 'err.cardDoesNotFit'));
    return;
  }
  const card = v.hand.find((c) => c.id === cardId);
  const action = { type: 'play', cardId };
  if (card && (card.value === 'wild' || card.value === 'wild4')) {
    const color = await ui.colorPicker();
    if (!color) return;
    const v2 = currentView();
    if (!v2 || v2.turn !== v.turn || v2.currentPlayerId !== v2.me) return;
    action.chosenColor = color;
  }
  if (lastOn) action.callLast = true;
  lastOn = false;
  submit(action);
}

function onDraw() {
  const v = currentView();
  if (!v || v.phase === 'over' || handCovered()) return;
  if (v.currentPlayerId !== v.me) { ui.toast(t('err.notYourTurnYet')); return; }
  if (!(v.legal || []).some((a) => a.type === 'draw')) {
    ui.toast(t(v.phase === 'drawn' ? 'err.drawnKeep' : 'err.cantDraw'));
    return;
  }
  submit({ type: 'draw' });
}

function onPass() {
  const v = currentView();
  if (!v || !(v.legal || []).some((a) => a.type === 'pass')) return;
  submit({ type: 'pass' });
}

// ---------- Solo ----------
function startSolo() {
  const me = { id: 'me', name: myName() || t('common.me'), isBot: false };
  const seats = [me, ...soloBots.map((b) => ({ ...b }))];
  game = null;
  startLocalGame('solo', seats);
}

// ---------- Mehrere an einem Gerät ----------
function startLocal() {
  settings = storage.saveSettings({ localPlayers: localHumans.map((n) => n.trim()) });
  const seats = buildSeats(localHumans, localBots, (n) => t('local.person', { n }));
  game = null;
  startLocalGame('local', seats);
}

// ---------- Host ----------
async function openHost() {
  if (!requireName()) return;
  leaveAll(true);
  host = {
    room: null, code: '', status: 'starting', offlineSince: {},
    key: online.makeRoomKey(),   // geheim, für die Raumliste (nicht der fünfstellige Raumcode)
    seats: [{ id: settings.clientId, name: myName(), isBot: false, connected: true }]
  };
  setScreen('lobby');
  renderHostLobby();
  const myHost = host;
  try {
    const room = await net.hostRoom({
      iceServers: net.getIceServers(settings),
      hostClientId: settings.clientId,
      onClientJoin: (id, hello) => onClientJoin(myHost, id, hello),
      onClientMessage: (id, msg) => onClientMessage(myHost, id, msg),
      onClientLeave: (id) => onClientLeave(myHost, id),
      onStatus: (st, info) => {
        if (host !== myHost) return;
        if (st === 'reconnecting') ui.banner(t('banner.signalLost'));
        else if (st === 'connected') ui.banner(null);
        else if (st === 'error' && (info?.code || info?.message)) ui.toast(errText(info), 'warn');
      }
    });
    if (host !== myHost) { room.close(); return; }
    host.room = room;
    host.code = room.code;
    host.status = 'open';
  } catch (e) {
    if (host !== myHost) return;
    host.status = 'error';
    ui.toast(errText(errObj(e, 'hostFailed')), 'warn', 4000);
  }
  if (screen === 'lobby') renderHostLobby();
}

function renderHostLobby() {
  if (!host) return;
  const seats = host.seats.map((s) => ({ ...s, connected: s.isBot || s.id === settings.clientId || host.offlineSince[s.id] == null }));
  ui.hostLobby({ code: host.code, seats, hostId: settings.clientId, status: host.status, canShare: !!navigator.share, stack: stackOn() });
}

function lobbyPayload() {
  return {
    t: 'lobby',
    hostName: myName(),
    stack: stackOn(),
    players: host.seats.map((s) => ({
      id: s.id, name: s.name, isBot: !!s.isBot, botLevel: s.botLevel || null,
      connected: s.isBot || s.id === settings.clientId || host.offlineSince[s.id] == null
    }))
  };
}

function broadcastLobby() {
  if (host?.room) host.room.broadcast(lobbyPayload());
  if (screen === 'lobby') renderHostLobby();
}

function gameRunning() { return !!(game && game.mode === 'host' && !game.ended); }

function onClientJoin(h, id, hello) {
  if (host !== h) return;
  const seat = h.seats.find((s) => s.id === id);
  if (seat) {
    const wasOff = h.offlineSince[id] != null;
    delete h.offlineSince[id];
    if (!gameRunning() && hello?.name) seat.name = uniqueName(hello.name, h.seats.filter((s) => s !== seat).map((s) => s.name));
    if (wasOff) ui.toast(t('toast.back', { name: seat.name }), 'good');
    broadcastLobby();
    if (game && game.mode === 'host') {
      h.room.sendTo(id, { t: 'view', view: engine.viewFor(game.state, id) });
      if (game.ended && game.result) h.room.sendTo(id, endMessage(h, game.result));
      if (!game.ended) scheduleNext();
      rerender();
    }
    return;
  }
  if (gameRunning()) {
    h.room.sendTo(id, { t: 'error', code: 'gameRunning', message: 'Das Spiel läuft bereits. Bitte nach der Runde erneut beitreten.', closed: true });
    setTimeout(() => h.room.kick(id), 200);
    return;
  }
  if (h.seats.length >= MAX_SEATS) {
    h.room.sendTo(id, { t: 'error', code: 'roomFull', message: 'Der Raum ist voll (max. 6 Plätze).', closed: true });
    setTimeout(() => h.room.kick(id), 200);
    return;
  }
  const name = uniqueName(hello?.name || t('common.guest'), h.seats.map((s) => s.name));
  h.seats.push({ id, name, isBot: false, connected: true });
  ui.toast(t('toast.joined', { name }), 'good');
  beep('play');
  broadcastLobby();
}

function onClientMessage(h, id, msg) {
  if (host !== h || !msg) return;
  if (msg.t === 'action') {
    if (!game || game.mode !== 'host' || game.ended) { h.room.sendTo(id, { t: 'error', code: 'noGame', message: 'Kein laufendes Spiel' }); return; }
    const r = applyLocal(id, msg.action);
    if (!r.ok) {
      // code: jedes Gerät übersetzt selbst; message (deutsch) für ältere App-Versionen
      h.room.sendTo(id, { t: 'error', code: r.code || 'notAllowed', message: r.error || 'Nicht erlaubt' });
      h.room.sendTo(id, { t: 'view', view: engine.viewFor(game.state, id) });
    }
  }
}

function onClientLeave(h, id) {
  if (host !== h) return;
  const seat = h.seats.find((s) => s.id === id);
  if (!seat) return;
  h.offlineSince[id] = Date.now();
  ui.toast(t('toast.offline', { name: seat.name }), 'warn');
  broadcastLobby();
  if (gameRunning()) { scheduleNext(); rerender(); }
}

function pushViews(events) {
  if (!host?.room || !game) return;
  for (const s of game.seats) {
    if (s.isBot || s.id === game.myId) continue;
    if (host.offlineSince[s.id] != null) continue;
    host.room.sendTo(s.id, { t: 'view', view: engine.viewFor(game.state, s.id) });
    if (events && events.length) host.room.sendTo(s.id, { t: 'events', events });
  }
}

function hostStart() {
  if (!host || host.seats.length < 2 || !host.code) return;
  const seats = host.seats.map((s) => ({ ...s }));
  game = null;
  startLocalGame('host', seats);
}

async function shareRoom() {
  if (!host?.code) return;
  // In der Android-App ist die eigene Adresse intern: dann den öffentlichen Web-Link teilen
  const base = location.hostname === 'appassets.androidplatform.net'
    ? 'https://alexander10091973.github.io/farbenfieber/'
    : `${location.origin}${location.pathname}`;
  const url = `${base}?raum=${host.code}`;
  const text = t('share.text', { code: host.code });
  if (navigator.share) {
    try { await navigator.share({ title: 'Farbenfieber', text, url }); return; } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  copyText(url, t('toast.linkCopied'));
}

async function copyText(text, okMsg) {
  try {
    await navigator.clipboard.writeText(text);
    ui.toast(okMsg, 'good');
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); ui.toast(okMsg, 'good'); } catch (e2) { ui.toast(text); }
    ta.remove();
  }
}

// ---------- Client ----------
async function doJoin() {
  const codeIn = document.getElementById('in-code');
  const nameIn = document.getElementById('in-name');
  if (nameIn) saveName(nameIn.value);
  const code = net.normalizeRoomCode(codeIn ? codeIn.value : joinState.code);
  joinState.code = code;
  if (!myName()) { joinState.error = { code: 'nameMissing' }; showJoin(); return; }
  if (code.length !== 5) { joinState.error = { code: 'codeLength' }; showJoin(); return; }
  leaveAll(true);
  joinState.error = ''; joinState.status = 'connecting';
  showJoin();
  const c = { conn: null, code, status: 'connecting', players: [], hostName: '', view: null, result: null, pendingUntil: 0, hostClosed: '' };
  client = c;
  try {
    const conn = await net.joinRoom({
      code, name: myName(), clientId: settings.clientId,
      iceServers: net.getIceServers(settings),
      retryForMs: JOIN_RETRY_MS,
      isCancelled: () => client !== c || (!c.conn && screen !== 'join'),
      onNewId: (id) => { settings = storage.saveSettings({ clientId: id }); },
      onMessage: (msg) => onHostMessage(c, msg),
      onStatus: (st, info) => onClientStatus(c, st, info)
    });
    if (client !== c) { conn.close(); return; }
    c.conn = conn;
    c.status = 'connected';
    joinState.status = '';
    if (screen === 'join') { setScreen('clientLobby'); renderClientLobby(); }
  } catch (e) {
    if (client !== c) return;
    client = null;
    joinState.status = '';
    if (e && e.code === 'cancelled') return;
    joinState.error = errObj(e, 'connectFailed');
    if (screen === 'join') showJoin();
  }
}

function renderClientLobby() {
  if (!client) return;
  ui.clientLobby({ code: client.code, players: client.players, hostName: client.hostName, stack: client.stack, myId: settings.clientId, status: client.status });
}

function onClientStatus(c, st) {
  if (client !== c) return;
  c.status = st;
  if (st === 'retrying') {
    joinState.status = 'retrying';
    // Nur den Hinweis tauschen, damit Eingaben im Formular nicht verloren gehen
    if (screen === 'join') ui.joinStatus('retrying');
    return;
  }
  if (st === 'reconnecting') ui.banner(t('banner.reconnecting'));
  else if (st === 'connected') ui.banner(null);
  else if (st === 'closed' || st === 'error') ui.banner(null);
  if (st === 'closed' && c.conn) {
    // vom Host beendet / entfernt
    const msg = c.hostClosed || (c.kicked ? { code: 'kicked' } : null);
    if (msg) {
      client = null;
      ui.toast(errText(msg), 'warn', 4000);
      if (screen !== 'end') { keepAwake(false); showStart(); }
    }
  }
  if (screen === 'clientLobby') renderClientLobby();
}

function onHostMessage(c, msg) {
  if (client !== c || !msg) return;
  switch (msg.t) {
    case 'lobby':
      c.players = msg.players || [];
      c.hostName = msg.hostName || '';
      c.stack = msg.stack === true;
      if (screen === 'join' || screen === 'clientLobby') { setScreen('clientLobby'); renderClientLobby(); }
      else if (screen === 'table') rerender();
      break;
    case 'view': {
      const prev = c.view;
      c.view = msg.view;
      c.pendingUntil = 0;
      const v = msg.view;
      if (v.phase !== 'over' && (screen !== 'table' || (prev && prev.phase === 'over'))) {
        // neue Runde oder erster View
        if (!prev || prev.phase === 'over' || screen !== 'table') { ui.resetTableMemory(); lastOn = false; c.result = null; }
        setScreen('table');
        keepAwake(true);
      }
      const nowMine = v.currentPlayerId === v.me && v.phase !== 'over';
      const wasMine = prev && prev.currentPlayerId === prev.me && prev.phase !== 'over' && prev.turn === v.turn;
      if (screen === 'table') renderTable(v);
      if (nowMine && !wasMine && (!prev || prev.turn !== v.turn)) { beep('turn'); ui.vibrate(30); }
      break;
    }
    case 'events':
      handleEvents(msg.events, (c.view && c.view.players) || c.players);
      break;
    case 'error':
      // closed: Der Host trennt gleich (kicked/close) – die Meldung wird dann einmal gezeigt
      if (msg.closed) c.hostClosed = errObj(msg, 'generic');
      else ui.toast(errText(errObj(msg, 'generic')), 'warn');
      c.pendingUntil = 0;
      break;
    case 'kicked':
      c.kicked = true;
      client = null;
      ui.toast(errText(c.hostClosed || { code: 'kicked' }), 'warn', 4000);
      keepAwake(false);
      if (screen !== 'end') showStart();
      break;
    case 'end': {
      const result = msg.result;
      if (!result || c.result?.id === result.id) break;
      c.result = result;
      storage.saveResultLocal(result);
      if (msg.board) online.rememberRoom({ ...msg.board, isHost: false, date: result.date });
      const meName = c.view?.players.find((p) => p.id === settings.clientId)?.name || myName();
      const myView = c.view;
      setTimeout(() => {
        if (client !== c || c.view !== myView) return;
        showRoundEnd(result, meName, false, 'end.noteClient');
      }, screen === 'table' ? END_SCREEN_DELAY_MS : 0);
      break;
    }
    default: break;
  }
}

// ---------- Verlassen ----------
function leaveAll(silent = false) {
  gen++;
  if (game) { clearTimeout(game.timer); game = null; }
  if (host) {
    const h = host;
    host = null;
    if (h.room) {
      try {
        h.room.broadcast({ t: 'error', code: 'hostClosed', message: 'Der Host hat den Raum geschlossen.', closed: true });
        for (const id of (h.room.clientIds ? h.room.clientIds() : [])) h.room.kick(id);
      } catch (e) { /* egal */ }
      setTimeout(() => { try { h.room.close(); } catch (e) { /* egal */ } }, 400);
    }
  }
  if (client) {
    const c = client;
    client = null;
    try { c.conn && c.conn.close(); } catch (e) { /* egal */ }
  }
  ui.banner(null);
  keepAwake(false);
  if (!silent) showStart();
}

async function confirmLeave() {
  const inGame = (game && !game.ended) || (client && client.view && client.view.phase !== 'over');
  const text = t(host ? 'confirm.closeRoom' : (inGame ? 'confirm.leaveGame' : 'confirm.leaveRoom'));
  if (await ui.confirmDialog(text, t('confirm.leave'), t('confirm.stay'))) leaveAll();
}

// ---------- Klick-Delegation ----------
const actions = {
  'go-start': () => showStart(),
  'go-solo': () => { if (requireName()) showSolo(); },
  'go-local': () => {
    const inp = document.getElementById('in-name');
    if (inp) saveName(inp.value);
    if (localHumans && myName()) localHumans[0] = myName();
    showLocal();
  },
  'go-host': () => openHost(),
  'go-join': () => { const inp = document.getElementById('in-name'); if (inp) saveName(inp.value); joinState.error = ''; showJoin(); },
  'go-board': () => showBoard('local'),
  'go-settings': () => { settingsMsg = null; showSettings(); },
  'go-rules': () => showRules(),
  'install': () => ui.installModal({ kind: install.currentKind(), direct: install.canPrompt() }),
  'install-close': () => ui.closeModal(),
  'install-direct': async () => {
    ui.closeModal();
    const ok = await install.promptInstall();
    ui.toast(t(ok ? 'install.started' : 'install.failed'), ok ? 'good' : 'warn');
  },

  'solo-plus': () => { if (soloBots.length < 5) soloBots.push(newBot([myName(), ...soloBots.map((b) => b.name)], soloBots[soloBots.length - 1]?.botLevel || 'mittel')); showSolo(); },
  'solo-minus': () => { if (soloBots.length > 1) soloBots.pop(); showSolo(); },
  'solo-level': (el) => { const b = soloBots[+el.dataset.i]; if (b) b.botLevel = el.dataset.level; showSolo(); },
  'solo-all': (el) => { soloBots.forEach((b) => { b.botLevel = el.dataset.level; }); showSolo(); },
  'solo-rename': (el) => {
    const b = soloBots[+el.dataset.i];
    if (b) b.name = pickBotName([myName(), ...soloBots.map((x) => x.name)]);
    showSolo();
  },
  'solo-start': () => startSolo(),

  'toggle-stack': () => {
    settings = storage.saveSettings({ stackDraw: !stackOn() });
    if (screen === 'lobby') broadcastLobby(); else rerenderScreen();
  },

  'local-addperson': () => {
    if (localHumans.length + localBots.length >= MAX_SEATS) return;
    localHumans.push('');
    renderLocalSetup();
    document.querySelector(`.in-person[data-i="${localHumans.length - 1}"]`)?.focus();
  },
  'local-removeperson': (el) => { if (localHumans.length > MIN_HUMANS) localHumans.splice(+el.dataset.i, 1); renderLocalSetup(); },
  'local-addbot': () => { if (localHumans.length + localBots.length < MAX_SEATS) addLocalBot(); renderLocalSetup(); },
  'local-removebot': (el) => { localBots.splice(+el.dataset.i, 1); renderLocalSetup(); },
  'local-level': (el) => { const b = localBots[+el.dataset.i]; if (b) b.botLevel = el.dataset.level; renderLocalSetup(); },
  'local-rename': (el) => { const b = localBots[+el.dataset.i]; if (b) b.name = pickBotName(localNames()); renderLocalSetup(); },
  'local-start': () => startLocal(),
  'reveal': () => revealHand(),

  'lobby-share': () => shareRoom(),
  'lobby-copycode': () => host?.code && copyText(host.code, t('toast.codeCopied')),
  'lobby-addbot': () => {
    if (!host || host.seats.length >= MAX_SEATS) return;
    host.seats.push(newBot([myName(), ...host.seats.map((s) => s.name)]));
    broadcastLobby();
  },
  'lobby-remove': (el) => {
    if (!host) return;
    const id = el.dataset.id;
    const seat = host.seats.find((s) => s.id === id);
    if (!seat || id === settings.clientId) return;
    host.seats = host.seats.filter((s) => s.id !== id);
    delete host.offlineSince[id];
    if (!seat.isBot && host.room) host.room.kick(id);
    broadcastLobby();
  },
  'lobby-botlevel': (el) => {
    const seat = host?.seats.find((s) => s.id === el.dataset.id);
    if (!seat) return;
    seat.botLevel = LEVELS[(LEVELS.indexOf(seat.botLevel) + 1) % LEVELS.length];
    ui.toast(`${seat.name}: ${levelName(seat.botLevel)}`);
    broadcastLobby();
  },
  'lobby-start': () => hostStart(),
  'leave-room': () => confirmLeave(),

  'join-go': () => doJoin(),

  'play': (el) => onPlay(el.dataset.card),
  'draw': () => onDraw(),
  'pass': () => onPass(),
  'toggle-last': () => { lastOn = !lastOn; if (lastOn) ui.toast(t('toast.lastArmed')); rerender(); },
  'set-lang': (el) => changeLang(el.dataset.lang),
  'cycle-lang': () => changeLang(LANGS[(LANGS.indexOf(getLang()) + 1) % LANGS.length]),
  'toggle-sound': () => { settings = storage.saveSettings({ sound: !soundOn() }); if (soundOn()) ui.unlockAudio(); rerender(); },
  'table-menu': () => confirmLeave(),

  'again': () => {
    if (game && game.mode !== 'host') { startLocalGame(game.mode, game.seats); return; }
    if (game && game.mode === 'host' && host) {
      // aktuelle Sitzliste (inkl. neuer Mitspieler zwischen den Runden)
      if (host.seats.length < 2) { ui.toast(t('err.minPlayers'), 'warn'); return; }
      const seats = host.seats.map((s) => ({ ...s }));
      startLocalGame('host', seats);
    }
  },
  'end-menu': () => {
    if (host || client) confirmLeave(); else leaveAll();
  },

  'board-tab': (el) => showBoard(el.dataset.tab),
  'board-reload': () => showBoard(),
  'board-publish': async (el) => {
    const r = boardView?.recent?.find((x) => x.id === el.dataset.id);
    if (!r?.roomKey) return;
    el.disabled = true;
    const ok = await setPublished(r.roomKey, r, !r.pub);
    if (ok) r.pub = !r.pub;
    if (screen === 'board' && boardView?.recent?.includes(r)) ui.leaderboard(boardView);
  },
  'end-publish': async () => {
    const v = endView;
    if (!v?.publish || v.publish.busy) return;
    v.publish.busy = true;
    renderRoundEnd();
    const ok = await setPublished(v.roomKey, v.result, !v.publish.on);
    v.publish = { on: ok ? !v.publish.on : v.publish.on, busy: false };
    if (screen === 'end' && endView === v) renderRoundEnd();
  },

  'settings-test': async () => {
    const vals = readSettingsForm();
    settingsMsg = { ok: false, message: { code: 'settings.testing' } };
    showSettingsKeep(vals);
    let r;
    try { r = await storage.testGithubConnection(vals); } catch (e) { r = { ok: false, ...errObj(e, 'generic') }; }
    settingsMsg = { ok: !!(r && r.ok), message: errObj(r || {}, r && r.ok ? 'gh.okPlain' : 'generic') };
    if (screen === 'settings') showSettingsKeep(vals);
  },
  'settings-save': () => {
    const vals = readSettingsForm();
    if (vals.iceServersJson.trim()) {
      try { JSON.parse(vals.iceServersJson); } catch (e) { ui.toast(t('err.iceInvalid'), 'warn'); return; }
    }
    const before = settings;
    settings = storage.saveSettings(vals);
    ui.toast(t('toast.saved'), 'good');
    if (settings.githubToken) {
      // Neuer Token oder neues Repo: auch die bisherigen Spiele dieses Geräts hochladen
      const isNew = settings.githubToken !== before.githubToken || settings.githubRepo !== before.githubRepo;
      if (isNew) storage.queueLocalResults();
      storage.flushPending().then((r) => {
        if (!isNew) return;
        if (r.remaining) ui.toast(t('toast.uploadFailed'), 'warn');
        else if (r.sent) ui.toast(t('toast.uploadedAll'), 'good');
      }).catch(() => {});
    }
    showStart();
  }
};

function readSettingsForm() {
  const val = (id) => (document.getElementById(id)?.value ?? '');
  return {
    playerName: val('set-name').trim().slice(0, 16),
    githubToken: val('set-token').trim(),
    githubRepo: val('set-repo').trim() || storage.DEFAULT_REPO || '',
    iceServersJson: val('set-ice'),
    sound: !!document.getElementById('set-sound')?.checked
  };
}

function showSettingsKeep(vals) {
  setScreen('settings');
  ui.settingsScreen({ s: { ...settings, ...vals }, testMsg: settingsMsg?.message, testOk: settingsMsg?.ok });
}

document.addEventListener('click', (e) => {
  ui.unlockAudio();
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el, e); }
});

document.addEventListener('change', (e) => {
  if (e.target.id === 'board-room') { boardState.room = e.target.value; showBoard('rooms'); }
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'in-name') saveName(e.target.value);
  if (e.target.classList.contains('in-person')) localHumans[+e.target.dataset.i] = e.target.value;
  if (e.target.id === 'in-code') {
    const v = net.normalizeRoomCode(e.target.value).slice(0, 5);
    if (v !== e.target.value) e.target.value = v;
    joinState.code = v;
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  if (e.target.id === 'in-code' || (screen === 'join' && e.target.id === 'in-name')) { e.preventDefault(); doJoin(); }
});

// Pinch-Zoom auf iOS verhindern (Doppeltipp-Zoom verhindert touch-action: manipulation)
document.addEventListener('gesturestart', (e) => e.preventDefault());

// Android-Zurück-Taste
window.addEventListener('popstate', () => {
  if (screen === 'start') return;
  const active = (game && !game.ended) || host || client;
  if (active) {
    try { history.pushState({ ff: 'inner' }, ''); } catch (e) { /* egal */ }
    confirmLeave();
  } else {
    showStart();
  }
});

// ---------- Start ----------
// ---------- Sprache ----------
// Fehler/Meldung als übersetzbares Objekt {code, params, message}: code → i18n 'err.<code>', message = Klartext-Fallback
function errObj(e, fallbackCode) {
  if (!e) return { code: fallbackCode };
  if (typeof e === 'string') return { message: e };
  const o = { code: e.code || fallbackCode, params: e.params, message: e.message || e.error || '' };
  return o;
}

function changeLang(lang) {
  if (!LANGS.includes(lang)) return;
  // Eingaben des aktuellen Bildschirms nicht verlieren
  const keepSettings = screen === 'settings' ? readSettingsForm() : null;
  if (screen === 'join') {
    const ci = document.getElementById('in-code');
    if (ci) joinState.code = net.normalizeRoomCode(ci.value).slice(0, 5);
  }
  const ni = document.getElementById('in-name');
  if (ni) saveName(ni.value);
  settings = storage.saveSettings({ lang });
  setLang(lang);
  applyStatic();
  rerenderScreen(keepSettings);
}

/** Zeichnet den aktuellen Bildschirm in der neuen Sprache neu (auch mitten im Spiel). */
function rerenderScreen(keepSettings) {
  switch (screen) {
    case 'start': ui.startScreen({ name: settings.playerName || '', pending: storage.getPending ? storage.getPending().length : 0 }); break;
    case 'solo': ui.soloSetup({ bots: soloBots, stack: stackOn() }); break;
    case 'local': renderLocalSetup(); break;
    case 'join': ui.joinScreen({ code: joinState.code, name: settings.playerName || '', status: joinState.status, error: joinState.error }); break;
    case 'settings': ui.settingsScreen({ s: { ...settings, ...(keepSettings || {}) }, testMsg: settingsMsg?.message, testOk: settingsMsg?.ok }); break;
    case 'rules': ui.rulesScreen(); break;
    case 'board': if (boardView) ui.leaderboard(boardView); break;
    case 'lobby': renderHostLobby(); break;
    case 'clientLobby': renderClientLobby(); break;
    case 'table': rerender(); break;
    case 'end': if (endView) renderRoundEnd(); break;
    default: break;
  }
}

function boot() {
  setLang(settings.lang);
  applyStatic();
  install.watchInstall(() => {
    const b = document.getElementById('btn-install');
    if (b) b.hidden = !install.showInstall();
  });
  try { history.replaceState({ ff: 'root' }, ''); } catch (e) { /* egal */ }
  const params = new URLSearchParams(location.search);
  const raum = params.get('raum');
  if (raum) showJoin(raum);
  else showStart();
  if (settings.githubToken && storage.flushPending) storage.flushPending().catch(() => {});
  online.flush();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  }
}

boot();
