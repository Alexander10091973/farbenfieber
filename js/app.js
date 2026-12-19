// Farbenfieber – Ablaufsteuerung (Solo, Online-Host, Online-Client)
import * as engine from './engine.js';
import * as bots from './bots.js';
import * as net from './net.js';
import * as storage from './storage.js';
import * as ui from './ui.js';

const BOT_DELAY_MS = 800;
const OFFLINE_AUTOPLAY_MS = 30000;
const END_SCREEN_DELAY_MS = 1600;
const MAX_SEATS = 6;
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

/** Lokal geführtes Spiel (Solo oder Host) */
let game = null;   // { mode, myId, seats, state, startedAt, timer, ended, result, round }
/** Host-Raum */
let host = null;   // { room, code, status, seats, offlineSince:{} }
/** Client-Verbindung */
let client = null; // { conn, code, status, players, hostName, view, result, pendingUntil, hostClosed }
let soloBots = [];
let joinState = { code: '', status: '', error: '' };
let boardState = { tab: 'local' };
let settingsMsg = null;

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
  const base = (name || 'Gast').trim().slice(0, 16) || 'Gast';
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
  ui.toast('Bitte gib zuerst deinen Namen ein', 'warn');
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
  ui.startScreen({ name: settings.playerName || '', pending: storage.getPending ? storage.getPending().length : 0 });
}

function showSolo() {
  setScreen('solo');
  if (!soloBots.length) {
    soloBots = [];
    for (let i = 0; i < 3; i++) soloBots.push(newBot([myName(), ...soloBots.map((b) => b.name)]));
  }
  ui.soloSetup({ bots: soloBots });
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
  if (tab === 'local') {
    ui.leaderboard({ tab, stats: storage.computeStats(local), recent, myName: myName() });
    return;
  }
  if (!settings.githubToken) {
    ui.leaderboard({ tab, error: 'Kein GitHub-Token eingetragen. Trage in den Einstellungen einen Token ein, um die gemeinsame Bestenliste zu sehen.', myName: myName() });
    return;
  }
  ui.leaderboard({ tab, loading: true, myName: myName() });
  const myGen = gen;
  try {
    const remote = await storage.fetchRemoteResults();
    if (screen !== 'board' || boardState.tab !== 'github' || myGen !== gen) return;
    ui.leaderboard({ tab, stats: storage.computeStats(remote), recent: remote.slice(0, 10), myName: myName() });
  } catch (e) {
    if (screen !== 'board' || boardState.tab !== 'github') return;
    ui.leaderboard({ tab, error: (e && e.message) || 'Laden fehlgeschlagen', myName: myName() });
  }
}

// ---------- Lokales Spiel (Solo + Host) ----------
function startLocalGame(mode, seats) {
  clearTimeout(game?.timer);
  const round = (game?.round || 0) + 1;
  // Startspieler rotiert von Runde zu Runde
  const rot = (round - 1) % seats.length;
  const order = seats.slice(rot).concat(seats.slice(0, rot));
  const state = engine.createGame({
    players: order.map((s) => ({ id: s.id, name: s.name, isBot: !!s.isBot, botLevel: s.botLevel || null })),
    seed: Math.floor(Math.random() * 4294967296)
  });
  game = {
    mode, myId: mode === 'solo' ? 'me' : settings.clientId, seats, state,
    startedAt: Date.now(), timer: null, ended: false, result: null, round
  };
  lastOn = false;
  ui.resetTableMemory();
  setScreen('table');
  keepAwake(true);
  gen++;
  afterChange([]);
}

function applyLocal(playerId, action, { auto = false } = {}) {
  if (!game || game.ended) return { ok: false, error: 'Kein laufendes Spiel' };
  const r = engine.applyAction(game.state, playerId, action);
  if (!r.ok) return r;
  if (auto) {
    const p = r.state.players.find((x) => x.id === playerId);
    r.state.log.push(`(${p ? p.name : 'Spieler'} ist offline – automatisch gespielt)`);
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
  const myView = engine.viewFor(st, game.myId);
  const prevTurnMine = game.turnWasMine;
  handleEvents(events, myView.players);
  if (screen === 'table') renderTable(myView);
  game.turnWasMine = myView.currentPlayerId === game.myId && st.phase !== 'over';
  if (game.turnWasMine && !prevTurnMine) { beep('turn'); ui.vibrate(30); }
  if (st.phase === 'over') onLocalRoundOver();
  else scheduleNext();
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
    mode: game.mode === 'solo' ? 'solo' : 'online',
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
  if (game.mode === 'host' && host?.room) host.room.broadcast({ t: 'end', result });
  const iWon = game.state.winnerId === game.myId;
  beep(iWon ? 'win' : 'lose');
  // Upload (nicht blockierend)
  if (settings.githubToken) {
    storage.uploadResult(result).then((r) => {
      if (r && r.ok) ui.toast('Ergebnis bei GitHub gespeichert', 'good');
      else if (r && !r.skipped) ui.toast('GitHub-Upload fehlgeschlagen – wird später erneut versucht', 'warn');
    }).catch(() => ui.toast('GitHub-Upload fehlgeschlagen – wird später erneut versucht', 'warn'));
  }
  const myGen = gen;
  setTimeout(() => {
    if (!game || myGen !== gen || screen !== 'table') return;
    showRoundEnd(result, game.state.players.find((p) => p.id === game.myId)?.name, true,
      settings.githubToken ? 'Ergebnis lokal gespeichert, Upload zu GitHub läuft.' : 'Ergebnis lokal gespeichert. Für die gemeinsame Bestenliste in den Einstellungen einen GitHub-Token eintragen.');
  }, END_SCREEN_DELAY_MS);
}

function showRoundEnd(result, meName, canRestart, note) {
  setScreen('end');
  keepAwake(false);
  const rows = result.players.map((p) => ({ ...p, winner: p.name === result.winner, me: p.name === meName }))
    .sort((a, b) => (b.winner - a.winner) || (a.points - b.points) || (a.cards - b.cards));
  ui.roundEnd({
    rows, winnerName: result.winner, winnerPoints: result.winnerPoints,
    iWon: result.winner === meName, canRestart, note
  });
}

// ---------- Ereignisse → Toasts/Töne ----------
function handleEvents(events, players) {
  if (!events || !events.length) return;
  const me = currentMyId();
  const nameOf = (id) => (id === me ? 'Du' : (players.find((p) => p.id === id)?.name || 'Jemand'));
  for (const e of events) {
    const mine = e.playerId === me;
    switch (e.type) {
      case 'play': beep('play'); break;
      case 'draw': beep('draw'); break;
      case 'skip':
        beep('skip');
        ui.toast(mine ? 'Du musst aussetzen!' : `${nameOf(e.playerId)} setzt aus`, mine ? 'warn' : '');
        break;
      case 'reverse': ui.toast('⇄ Richtungswechsel!'); break;
      case 'draw2':
      case 'wild4':
        ui.toast(mine ? `Du musst ${e.count ?? (e.type === 'draw2' ? 2 : 4)} Karten ziehen!` : `${nameOf(e.playerId)} zieht ${e.count ?? (e.type === 'draw2' ? 2 : 4)} Karten`, mine ? 'warn' : '');
        if (mine) ui.vibrate(120);
        break;
      case 'color':
        if (!mine) ui.toast(`${nameOf(e.playerId)} wünscht sich ${ui.COLOR_NAMES[e.color] || e.color}`);
        break;
      case 'penalty':
        beep('penalty');
        ui.toast(mine ? '„Letzte Karte“ vergessen – 2 Strafkarten!' : `${nameOf(e.playerId)} hat „Letzte Karte“ vergessen – 2 Strafkarten!`, 'warn', 3200);
        if (mine) ui.vibrate([80, 60, 80]);
        break;
      case 'reshuffle': ui.toast('Ablagestapel wird neu gemischt'); break;
      case 'win':
        ui.toast(mine ? '🏆 Du hast gewonnen!' : `🏆 ${nameOf(e.playerId)} gewinnt!`, 'good', 3000);
        break;
      default: break;
    }
  }
}

function currentMyId() {
  if (game) return game.myId;
  if (client) return settings.clientId;
  return null;
}

// ---------- Tisch rendern ----------
function renderTable(view) {
  let title = 'Solo-Spiel';
  let offline = new Set();
  if (game?.mode === 'host') {
    title = `Raum ${host?.code || ''} · Runde ${game.round}`;
    for (const s of game.seats) if (!s.isBot && s.id !== game.myId && host?.offlineSince?.[s.id] != null) offline.add(s.id);
  } else if (client) {
    title = `Raum ${client.code}`;
    for (const p of client.players || []) if (!p.isBot && p.connected === false) offline.add(p.id);
  } else if (game) {
    title = `Solo-Spiel · Runde ${game.round}`;
  }
  ui.tableScreen(view, { offline, lastOn, title, sound: soundOn() });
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
    if (!r.ok) { ui.toast(r.error || 'Nicht erlaubt', 'warn'); rerender(); }
    return;
  }
  if (client && client.conn) {
    if (client.pendingUntil && Date.now() < client.pendingUntil) return;
    client.pendingUntil = Date.now() + 4000;
    try { client.conn.send({ t: 'action', action }); } catch (e) { ui.toast('Senden fehlgeschlagen', 'warn'); client.pendingUntil = 0; }
  }
}

async function onPlay(cardId) {
  const v = currentView();
  if (!v || v.phase === 'over') return;
  if (v.currentPlayerId !== v.me) { ui.toast('Du bist noch nicht dran'); return; }
  const acts = (v.legal || []).filter((a) => a.type === 'play' && a.cardId === cardId);
  if (!acts.length) {
    ui.vibrate(40);
    ui.toast(v.phase === 'drawn' ? 'Nur die gezogene Karte darf gelegt werden' : 'Diese Karte passt nicht');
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
  if (!v || v.phase === 'over') return;
  if (v.currentPlayerId !== v.me) { ui.toast('Du bist noch nicht dran'); return; }
  if (!(v.legal || []).some((a) => a.type === 'draw')) {
    ui.toast(v.phase === 'drawn' ? 'Gezogene Karte legen oder „Behalten“ tippen' : 'Ziehen nicht möglich');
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
  const me = { id: 'me', name: myName() || 'Ich', isBot: false };
  const seats = [me, ...soloBots.map((b) => ({ ...b }))];
  game = null;
  startLocalGame('solo', seats);
}

// ---------- Host ----------
async function openHost() {
  if (!requireName()) return;
  leaveAll(true);
  host = {
    room: null, code: '', status: 'starting', offlineSince: {},
    seats: [{ id: settings.clientId, name: myName(), isBot: false, connected: true }]
  };
  setScreen('lobby');
  renderHostLobby();
  const myHost = host;
  try {
    const room = await net.hostRoom({
      iceServers: net.getIceServers(settings),
      onClientJoin: (id, hello) => onClientJoin(myHost, id, hello),
      onClientMessage: (id, msg) => onClientMessage(myHost, id, msg),
      onClientLeave: (id) => onClientLeave(myHost, id),
      onStatus: (st, info) => {
        if (host !== myHost) return;
        if (st === 'reconnecting') ui.banner('Verbindung zum Vermittlungsserver unterbrochen – verbinde neu …');
        else if (st === 'connected') ui.banner(null);
        else if (st === 'error' && info?.message) ui.toast(info.message, 'warn');
      }
    });
    if (host !== myHost) { room.close(); return; }
    host.room = room;
    host.code = room.code;
    host.status = 'open';
  } catch (e) {
    if (host !== myHost) return;
    host.status = 'error';
    ui.toast((e && e.message) || 'Raum konnte nicht eröffnet werden', 'warn', 4000);
  }
  if (screen === 'lobby') renderHostLobby();
}

function renderHostLobby() {
  if (!host) return;
  const seats = host.seats.map((s) => ({ ...s, connected: s.isBot || s.id === settings.clientId || host.offlineSince[s.id] == null }));
  ui.hostLobby({ code: host.code, seats, hostId: settings.clientId, status: host.status, canShare: !!navigator.share });
}

function lobbyPayload() {
  return {
    t: 'lobby',
    hostName: myName(),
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
    if (wasOff) ui.toast(`${seat.name} ist wieder da`, 'good');
    broadcastLobby();
    if (game && game.mode === 'host') {
      h.room.sendTo(id, { t: 'view', view: engine.viewFor(game.state, id) });
      if (game.ended && game.result) h.room.sendTo(id, { t: 'end', result: game.result });
      if (!game.ended) scheduleNext();
      rerender();
    }
    return;
  }
  if (gameRunning()) {
    h.room.sendTo(id, { t: 'error', message: 'Das Spiel läuft bereits. Bitte nach der Runde erneut beitreten.', closed: true });
    setTimeout(() => h.room.kick(id), 200);
    return;
  }
  if (h.seats.length >= MAX_SEATS) {
    h.room.sendTo(id, { t: 'error', message: 'Der Raum ist voll (max. 6 Plätze).', closed: true });
    setTimeout(() => h.room.kick(id), 200);
    return;
  }
  const name = uniqueName(hello?.name || 'Gast', h.seats.map((s) => s.name));
  h.seats.push({ id, name, isBot: false, connected: true });
  ui.toast(`${name} ist beigetreten`, 'good');
  beep('play');
  broadcastLobby();
}

function onClientMessage(h, id, msg) {
  if (host !== h || !msg) return;
  if (msg.t === 'action') {
    if (!game || game.mode !== 'host' || game.ended) { h.room.sendTo(id, { t: 'error', message: 'Kein laufendes Spiel' }); return; }
    const r = applyLocal(id, msg.action);
    if (!r.ok) {
      h.room.sendTo(id, { t: 'error', message: r.error || 'Nicht erlaubt' });
      h.room.sendTo(id, { t: 'view', view: engine.viewFor(game.state, id) });
    }
  }
}

function onClientLeave(h, id) {
  if (host !== h) return;
  const seat = h.seats.find((s) => s.id === id);
  if (!seat) return;
  h.offlineSince[id] = Date.now();
  ui.toast(`${seat.name} ist offline`, 'warn');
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
  const text = `Spiel Farbenfieber mit mir! Raumcode: ${host.code}`;
  if (navigator.share) {
    try { await navigator.share({ title: 'Farbenfieber', text, url }); return; } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  copyText(url, 'Link kopiert');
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
  if (!myName()) { joinState.error = 'Bitte gib deinen Namen ein.'; showJoin(); return; }
  if (code.length !== 5) { joinState.error = 'Der Raumcode hat 5 Zeichen.'; showJoin(); return; }
  leaveAll(true);
  joinState.error = ''; joinState.status = 'connecting';
  showJoin();
  const c = { conn: null, code, status: 'connecting', players: [], hostName: '', view: null, result: null, pendingUntil: 0, hostClosed: '' };
  client = c;
  try {
    const conn = await net.joinRoom({
      code, name: myName(), clientId: settings.clientId,
      iceServers: net.getIceServers(settings),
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
    joinState.error = (e && e.message) || 'Verbindung fehlgeschlagen';
    if (screen === 'join') showJoin();
  }
}

function renderClientLobby() {
  if (!client) return;
  ui.clientLobby({ code: client.code, players: client.players, hostName: client.hostName, myId: settings.clientId, status: client.status });
}

function onClientStatus(c, st) {
  if (client !== c) return;
  c.status = st;
  if (st === 'reconnecting') ui.banner('Verbindung unterbrochen – verbinde neu …');
  else if (st === 'connected') ui.banner(null);
  else if (st === 'closed' || st === 'error') ui.banner(null);
  if (st === 'closed' && c.conn) {
    // vom Host beendet / entfernt
    const msg = c.hostClosed || (c.kicked ? 'Du wurdest aus dem Raum entfernt.' : '');
    if (msg) {
      client = null;
      ui.toast(msg, 'warn', 4000);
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
      if (msg.closed) c.hostClosed = msg.message;
      ui.toast(msg.message || 'Fehler', 'warn');
      c.pendingUntil = 0;
      break;
    case 'kicked':
      c.kicked = true;
      client = null;
      ui.toast(c.hostClosed || 'Du wurdest aus dem Raum entfernt.', 'warn', 4000);
      keepAwake(false);
      if (screen !== 'end') showStart();
      break;
    case 'end': {
      const result = msg.result;
      if (!result || c.result?.id === result.id) break;
      c.result = result;
      storage.saveResultLocal(result);
      const meName = c.view?.players.find((p) => p.id === settings.clientId)?.name || myName();
      const myView = c.view;
      setTimeout(() => {
        if (client !== c || c.view !== myView) return;
        showRoundEnd(result, meName, false, 'Ergebnis lokal gespeichert. Der Host startet die nächste Runde.');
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
        h.room.broadcast({ t: 'error', message: 'Der Host hat den Raum geschlossen.', closed: true });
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
  const text = host ? 'Raum schließen? Alle Mitspieler werden getrennt.' : (inGame ? 'Spiel wirklich verlassen?' : 'Raum verlassen?');
  if (await ui.confirmDialog(text, 'Verlassen', 'Weiterspielen')) leaveAll();
}

// ---------- Klick-Delegation ----------
const actions = {
  'go-start': () => showStart(),
  'go-solo': () => { if (requireName()) showSolo(); },
  'go-host': () => openHost(),
  'go-join': () => { const inp = document.getElementById('in-name'); if (inp) saveName(inp.value); joinState.error = ''; showJoin(); },
  'go-board': () => showBoard('local'),
  'go-settings': () => { settingsMsg = null; showSettings(); },
  'go-rules': () => showRules(),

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

  'lobby-share': () => shareRoom(),
  'lobby-copycode': () => host?.code && copyText(host.code, 'Code kopiert'),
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
    ui.toast(`${seat.name}: ${ui.LEVEL_NAMES[seat.botLevel]}`);
    broadcastLobby();
  },
  'lobby-start': () => hostStart(),
  'leave-room': () => confirmLeave(),

  'join-go': () => doJoin(),

  'play': (el) => onPlay(el.dataset.card),
  'draw': () => onDraw(),
  'pass': () => onPass(),
  'toggle-last': () => { lastOn = !lastOn; if (lastOn) ui.toast('„Letzte Karte!“ wird beim nächsten Legen gerufen'); rerender(); },
  'toggle-sound': () => { settings = storage.saveSettings({ sound: !soundOn() }); if (soundOn()) ui.unlockAudio(); rerender(); },
  'table-menu': () => confirmLeave(),

  'again': () => {
    if (game && game.mode === 'solo') { startLocalGame('solo', game.seats); return; }
    if (game && game.mode === 'host' && host) {
      // aktuelle Sitzliste (inkl. neuer Mitspieler zwischen den Runden)
      if (host.seats.length < 2) { ui.toast('Mindestens 2 Spieler nötig', 'warn'); return; }
      const seats = host.seats.map((s) => ({ ...s }));
      startLocalGame('host', seats);
    }
  },
  'end-menu': () => {
    if (host || client) confirmLeave(); else leaveAll();
  },

  'board-tab': (el) => showBoard(el.dataset.tab),
  'board-reload': () => showBoard('github'),

  'settings-test': async () => {
    const vals = readSettingsForm();
    settingsMsg = { ok: false, message: 'Teste …' };
    showSettingsKeep(vals);
    let r;
    try { r = await storage.testGithubConnection(vals); } catch (e) { r = { ok: false, message: (e && e.message) || 'Fehler' }; }
    settingsMsg = { ok: !!(r && r.ok), message: (r && r.message) || (r && r.ok ? 'Verbindung OK' : 'Fehlgeschlagen') };
    if (screen === 'settings') showSettingsKeep(vals);
  },
  'settings-save': () => {
    const vals = readSettingsForm();
    if (vals.iceServersJson.trim()) {
      try { JSON.parse(vals.iceServersJson); } catch (e) { ui.toast('TURN/ICE-JSON ist ungültig', 'warn'); return; }
    }
    settings = storage.saveSettings(vals);
    ui.toast('Gespeichert', 'good');
    if (settings.githubToken && storage.flushPending) storage.flushPending().catch(() => {});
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

document.addEventListener('input', (e) => {
  if (e.target.id === 'in-name') saveName(e.target.value);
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
function boot() {
  try { history.replaceState({ ff: 'root' }, ''); } catch (e) { /* egal */ }
  const params = new URLSearchParams(location.search);
  const raum = params.get('raum');
  if (raum) showJoin(raum);
  else showStart();
  if (settings.githubToken && storage.flushPending) storage.flushPending().catch(() => {});
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  }
}

boot();
