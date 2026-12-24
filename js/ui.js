// Farbenfieber – Oberfläche (reines Rendering, keine Spiellogik)
// Ereignisse werden per data-act="..." an app.js delegiert. Alle Texte über i18n.js (t()).
import { t, tn, cardName, colorName, levelName, logText, errText, getLang, locale, LANGS, langName } from './i18n.js';
import { VERSION, platform } from './version.js';
import { APK_URL } from './install.js';

export const COLOR_VARS = { red: 'var(--red)', yellow: 'var(--yellow)', green: 'var(--green)', blue: 'var(--blue)', wild: '#888' };
const AVATAR_COLORS = ['#e5484d', '#f59e0b', '#30a46c', '#3e7bfa', '#a855f7', '#ec4899', '#14b8a6', '#64748b'];

const $ = (sel) => document.querySelector(sel);

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function hash(str) {
  let h = 0;
  for (const ch of String(str)) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h);
}

export function avatar(name, extraClass = '') {
  const n = String(name || '?').trim();
  const initials = n.split(/[\s-]+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?';
  const bg = AVATAR_COLORS[hash(n) % AVATAR_COLORS.length];
  return `<span class="avatar ${extraClass}" style="background:${bg}">${esc(initials)}</span>`;
}

// ---------- Karten ----------
function symbol(value) {
  switch (value) {
    case 'skip': return '⊘';
    case 'reverse': return '⇄';
    case 'draw2': return '+2';
    case 'wild4': return '+4';
    case 'wild': return '';
    default: return esc(value);
  }
}

export function cardHTML(card, extra = '') {
  if (!card) return `<div class="card back ${extra}"><div class="badge"><div class="swirl-mini"></div></div></div>`;
  const { color, value } = card;
  const isWild = value === 'wild' || value === 'wild4';
  const corner = isWild
    ? (value === 'wild4' ? '+4' : '<span class="mini-wheel"></span>')
    : symbol(value);
  let center;
  if (isWild) {
    center = `<div class="wheel">${value === 'wild4' ? '<b>+4</b>' : ''}</div>`;
  } else {
    const s = symbol(value);
    center = `<div class="badge">${value === 'draw2' ? `<span class="sym-small">${s}</span>` : s}</div>`;
  }
  const label = cardName(card);
  return `<div class="card ${isWild ? 'wild' : esc(color)} ${extra}" role="img" aria-label="${esc(label)}">
    <span class="corner tl">${corner}</span>${center}<span class="corner br">${corner}</span></div>`;
}

export function cardBack(extra = '') { return cardHTML(null, extra); }

export function cardLabel(card) { return card ? cardName(card) : t('card.generic'); }

// Sprachwahl: kleine Knöpfe „DE | EN | IT“
export function langPicker(extra = '') {
  const cur = getLang();
  return `<div class="lang-pick ${extra}" role="group" aria-label="${esc(t('settings.language'))}">${LANGS.map((l) =>
    `<button class="${l === cur ? 'on' : ''}" data-act="set-lang" data-lang="${l}" lang="${l}" aria-pressed="${l === cur}" aria-label="${esc(langName(l))}">${l.toUpperCase()}</button>`).join('<span aria-hidden="true">|</span>')}</div>`;
}

// ---------- Grundgerüst ----------
export function render(html) {
  const app = $('#app');
  app.innerHTML = html;
}

function topbar(title, backAct = 'go-start') {
  return `<div class="topbar"><button class="back" data-act="${backAct}" aria-label="${esc(t('common.back'))}">‹</button><h2>${esc(title)}</h2></div>`;
}

const SWIRL_SVG = `<svg class="swirl" viewBox="0 0 100 100" aria-hidden="true">
  <circle cx="50" cy="50" r="42" fill="#20263a"/>
  <path d="M50 50 L50 20 A30 30 0 0 1 80 50 Z" fill="#e5484d" transform="translate(4 -1.5) "/>
  <path d="M50 50 L80 50 A30 30 0 0 1 50 80 Z" fill="#f5c400" transform="translate(1.5 4)"/>
  <path d="M50 50 L50 80 A30 30 0 0 1 20 50 Z" fill="#30a46c" transform="translate(-4 1.5)"/>
  <path d="M50 50 L20 50 A30 30 0 0 1 50 20 Z" fill="#3e7bfa" transform="translate(-1.5 -4)"/>
  <circle cx="50" cy="50" r="6" fill="#fff"/></svg>`;

// ---------- Start ----------
function versionLine() {
  return `<p class="version">${esc(t('app.version.' + platform(), { version: VERSION }))}</p>`;
}

export function startScreen({ name, pending, install }) {
  render(`<div class="screen"><div class="wrap">
    ${langPicker('corner')}
    <div class="logo">${SWIRL_SVG}<h1>Farbenfieber</h1><p>${esc(t('start.tagline'))}</p></div>
    <label class="field"><span>${esc(t('common.yourName'))}</span>
      <input id="in-name" type="text" maxlength="16" autocomplete="nickname" placeholder="${esc(t('start.namePlaceholder'))}" value="${esc(name)}"></label>
    <button class="btn primary" data-act="go-solo"><span class="ico">🤖</span> ${esc(t('start.solo'))}</button>
    <button class="btn accent" data-act="go-local"><span class="ico">👨‍👩‍👧</span> ${esc(t('start.local'))}</button>
    <button class="btn blue" data-act="go-host"><span class="ico">📡</span> ${esc(t('start.host'))}</button>
    <button class="btn green" data-act="go-join"><span class="ico">🔗</span> ${esc(t('start.join'))}</button>
    <div class="grid2" style="margin-top:6px">
      <button class="btn" data-act="go-board">🏆 ${esc(t('start.board'))}</button>
      <button class="btn" data-act="go-settings">⚙️ ${esc(t('start.settings'))}</button>
    </div>
    <button class="btn ghost" data-act="go-rules" style="margin-top:10px">📖 ${esc(t('start.rules'))}</button>
    <button class="btn install" id="btn-install" data-act="install" style="margin-top:10px"${install ? '' : ' hidden'}>📲 ${esc(t('install.button'))}</button>
    ${pending ? `<p class="small muted" style="text-align:center">${esc(tn('start.pending', pending))}</p>` : ''}
    ${versionLine()}
  </div></div>`);
}

// ---------- Solo-Setup ----------
const LEVELS = ['leicht', 'mittel', 'schwer'];
// prefix: 'solo' oder 'local' → data-act="<prefix>-rename" / "<prefix>-level" / "<prefix>-removebot"
function botRows(bots, prefix, removable = false) {
  return bots.map((b, i) => `<div class="bot-row">
      <div class="top">${avatar(b.name)}<span class="name" style="flex:1">${esc(b.name)}</span>
        <button class="iconbtn" data-act="${prefix}-rename" data-i="${i}" aria-label="${esc(t('solo.rename'))}">🎲</button>
        ${removable ? `<button class="iconbtn" data-act="${prefix}-removebot" data-i="${i}" aria-label="${esc(t('lobby.remove'))}">✕</button>` : ''}</div>
      <div class="seg">${LEVELS.map((l) =>
        `<button class="${b.botLevel === l ? 'on' : ''}" data-act="${prefix}-level" data-i="${i}" data-level="${l}">${esc(levelName(l))}</button>`).join('')}</div>
    </div>`).join('');
}

// Schalter für die optionale Stapelregel (Solo, ein Gerät, Lobby)
function stackSwitch(on) {
  return `<div class="panel"><button class="switch-row" role="switch" aria-checked="${!!on}" data-act="toggle-stack">
      <span class="txt"><b>${esc(t('stack.title'))}</b><span class="small muted">${esc(t('stack.help'))}</span></span>
      <span class="switch" aria-hidden="true"></span></button></div>`;
}

export function soloSetup({ bots, stack }) {
  const rows = botRows(bots, 'solo');
  render(`<div class="screen"><div class="wrap">
    ${topbar(t('start.solo'))}
    <div class="panel">
      <p class="muted" style="text-align:center;margin:0">${esc(t('solo.botCount'))}</p>
      <div class="stepper">
        <button data-act="solo-minus" aria-label="${esc(t('solo.fewer'))}" ${bots.length <= 1 ? 'disabled' : ''}>−</button>
        <span class="num">${bots.length}</span>
        <button data-act="solo-plus" aria-label="${esc(t('solo.more'))}" ${bots.length >= 5 ? 'disabled' : ''}>+</button>
      </div>
      <div class="seg">${LEVELS.map((l) =>
        `<button data-act="solo-all" data-level="${l}">${esc(t('solo.all.' + l))}</button>`).join('')}</div>
    </div>
    ${stackSwitch(stack)}
    <div class="panel">${rows}</div>
    <button class="btn primary sticky-bottom" data-act="solo-start">▶ ${esc(t('solo.start'))}</button>
  </div></div>`);
}

// ---------- Mehrere an einem Gerät: Setup ----------
export function localSetup({ humans, bots, maxSeats, minHumans, stack }) {
  const count = humans.length + bots.length;
  const full = count >= maxSeats ? 'disabled' : '';
  render(`<div class="screen"><div class="wrap">
    ${topbar(t('start.local'))}
    <p class="hint">${esc(t('local.howto'))}</p>
    <div class="panel">
      <h3>${esc(t('local.people'))}</h3>
      ${humans.map((name, i) => `<div class="person-row">
        <input class="in-person" type="text" maxlength="16" autocomplete="off" data-i="${i}" value="${esc(name)}"
          placeholder="${esc(t('local.person', { n: i + 1 }))}" aria-label="${esc(t('local.person', { n: i + 1 }))}">
        ${humans.length > minHumans ? `<button class="iconbtn" data-act="local-removeperson" data-i="${i}" aria-label="${esc(t('lobby.remove'))}">✕</button>` : ''}
      </div>`).join('')}
      <button class="btn small" data-act="local-addperson" ${full}>＋ ${esc(t('local.addPerson'))}</button>
    </div>
    ${stackSwitch(stack)}
    <div class="panel">
      <h3>${esc(t('local.bots'))}</h3>
      ${botRows(bots, 'local', true)}
      <button class="btn small" style="margin-top:10px" data-act="local-addbot" ${full}>＋ ${esc(t('lobby.addBot'))}</button>
    </div>
    <p class="small muted" style="text-align:center">${esc(t('local.seats', { n: count }))}</p>
    <button class="btn primary sticky-bottom" data-act="local-start">▶ ${esc(t('solo.start'))}</button>
  </div></div>`);
}

// ---------- Lobby Host ----------
function seatList(seats, { hostId, canEdit, myId }) {
  return `<ul class="list">${seats.map((s) => {
    const tags = [];
    if (s.id === hostId) tags.push(`<span class="tag host">${esc(t('lobby.host'))}</span>`);
    if (s.id === myId) tags.push(`<span class="tag">${esc(t('common.you'))}</span>`);
    if (s.isBot) tags.push(`<span class="tag">${esc(t('common.bot'))} · ${esc(levelName(s.botLevel))}</span>`);
    else if (s.id !== hostId) tags.push(s.connected === false ? `<span class="tag off">${esc(t('common.offline'))}</span>` : `<span class="tag on">${esc(t('common.online'))}</span>`);
    const rm = canEdit && s.id !== hostId
      ? `<button class="iconbtn" data-act="lobby-remove" data-id="${esc(s.id)}" aria-label="${esc(t('lobby.remove'))}">✕</button>` : '';
    const lvl = canEdit && s.isBot
      ? `<button class="iconbtn" data-act="lobby-botlevel" data-id="${esc(s.id)}" aria-label="${esc(t('lobby.changeLevel'))}">⚡</button>` : '';
    return `<li>${avatar(s.name)}<span class="name">${esc(s.name)}</span>${tags.join('')}${lvl}${rm}</li>`;
  }).join('')}</ul>`;
}

export function hostLobby({ code, seats, hostId, status, canShare, stack }) {
  const full = seats.length >= 6;
  render(`<div class="screen"><div class="wrap">
    ${topbar(t('start.host'), 'leave-room')}
    <div class="panel" style="text-align:center">
      <p class="muted" style="margin:0">${esc(t('lobby.roomCode'))}</p>
      <div class="roomcode">${code ? esc(code) : '· · · · ·'}</div>
      <p class="small ${status === 'error' ? 'err' : 'muted'}">${esc(statusText(status))}</p>
      <div class="row">
        <button class="btn blue small" data-act="lobby-share" ${code ? '' : 'disabled'}>${canShare ? '📤 ' + esc(t('lobby.share')) : '📋 ' + esc(t('lobby.copyLink'))}</button>
        <button class="btn small" data-act="lobby-copycode" ${code ? '' : 'disabled'}>${esc(t('lobby.copyCode'))}</button>
      </div>
    </div>
    <div class="panel">
      <div class="row" style="margin-bottom:6px"><h3 style="flex:1;margin:0">${esc(t('lobby.players', { n: seats.length }))}</h3></div>
      ${seatList(seats, { hostId, canEdit: true, myId: hostId })}
      <div class="row" style="margin-top:10px">
        <button class="btn small" data-act="lobby-addbot" ${full ? 'disabled' : ''}>＋ ${esc(t('lobby.addBot'))}</button>
      </div>
    </div>
    ${stackSwitch(stack)}
    ${!code ? `<p class="hint center">${esc(t('lobby.connectingServer'))}</p>` : seats.length < 2 ? `<p class="hint center">${esc(t('lobby.needMore'))}</p>` : ''}
    <button class="btn primary sticky-bottom" data-act="lobby-start" ${seats.length >= 2 && code ? '' : 'disabled'}>▶ ${esc(t('lobby.start'))}</button>
    <p class="small muted" style="text-align:center">${esc(t('lobby.howto'))}</p>
  </div></div>`);
}

function statusText(status) {
  return status ? t('status.' + status, null, '') : '';
}

// ---------- Beitreten ----------
export function joinScreen({ code, name, status, error }) {
  const busy = status === 'connecting' || status === 'retrying';
  render(`<div class="screen"><div class="wrap">
    ${topbar(t('start.join'))}
    <div class="panel">
      <label class="field"><span>${esc(t('common.yourName'))}</span>
        <input id="in-name" type="text" maxlength="16" autocomplete="nickname" value="${esc(name)}" placeholder="${esc(t('common.yourName'))}"></label>
      <label class="field"><span>${esc(t('lobby.roomCode'))}</span>
        <input id="in-code" class="code-input" type="text" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(code)}" placeholder="ABCDE"></label>
      ${error ? `<p class="err small">${esc(errText(error))}</p>` : ''}
      ${status ? `<p class="small muted" id="join-status">${esc(statusText(status))}</p>` : ''}
      <button class="btn green" data-act="join-go" ${busy ? 'disabled' : ''}>${esc(busy ? t('status.connecting') : t('join.go'))}</button>
    </div>
  </div></div>`);
}

export function joinStatus(status) {
  const el = document.getElementById('join-status');
  if (el) el.textContent = statusText(status);
}

export function clientLobby({ code, players, hostName, myId, status, stack }) {
  render(`<div class="screen"><div class="wrap">
    ${topbar(t('lobby.waitingRoom'), 'leave-room')}
    <div class="panel" style="text-align:center">
      <p class="muted" style="margin:0">${esc(t('lobby.room'))}</p>
      <div class="roomcode">${esc(code)}</div>
      <p class="small muted">${hostName ? `${esc(t('lobby.hostIs', { name: hostName }))} · ` : ''}${esc(statusText(status))}</p>
    </div>
    <div class="panel"><h3>${esc(t('lobby.players', { n: players.length }))}</h3>
      ${seatList(players, { hostId: players[0]?.id, canEdit: false, myId })}</div>
    ${stack ? `<p class="hint center"><b>${esc(t('stack.title'))}:</b> ${esc(t('stack.help'))}</p>` : ''}
    <p class="muted" style="text-align:center">${esc(t('lobby.waitForHost'))}</p>
  </div></div>`);
}

// ---------- Spieltisch ----------
let lastTopId = null;
let lastHandIds = new Set();

export function resetTableMemory() { lastTopId = null; lastHandIds = new Set(); }

/**
 * view: View aus engine.viewFor
 * opts: { offline:Set<id>, lastOn:boolean, title, connStatus, shared, covered }
 * shared: mehrere Personen an einem Gerät (Namen statt „Du“); covered: Handkarten verdeckt
 */
export function tableScreen(view, opts = {}) {
  const app = $('#app');
  const prevHand = app.querySelector('.hand');
  const scroll = prevHand ? prevHand.scrollLeft : null;

  const me = view.me;
  const n = view.players.length;
  const myIdx = Math.max(0, view.players.findIndex((p) => p.id === me));
  // Gegner in Sitzreihenfolge ab dem Spieler nach mir
  const opps = [];
  for (let k = 1; k < n; k++) opps.push(view.players[(myIdx + k) % n]);
  const covered = !!opts.covered;
  const atTurn = view.currentPlayerId === me && view.phase !== 'over';
  const isMyTurn = atTurn && !covered;
  const legal = view.legal || [];
  const playableIds = new Set(legal.filter((a) => a.type === 'play').map((a) => a.cardId));
  const canDraw = isMyTurn && legal.some((a) => a.type === 'draw');
  const canPass = isMyTurn && legal.some((a) => a.type === 'pass');
  const current = view.players.find((p) => p.id === view.currentPlayerId);
  const offline = opts.offline || new Set();

  const oppHTML = opps.map((p, i) => {
    const tt = opps.length > 1 ? Math.sin(Math.PI * (i + 0.5) / opps.length) : 1;
    const dy = Math.round((1 - tt) * 26);
    const cls = ['opp', p.id === view.currentPlayerId ? 'current' : '', offline.has(p.id) ? 'offline' : ''].join(' ');
    return `<div class="${cls}" style="margin-top:${dy}px">
      ${p.cardCount === 1 ? `<span class="badge-last">${esc(t('table.lastBadge'))}</span>` : ''}
      ${avatar(p.name)}
      <span class="oname">${esc(p.name)}</span>
      <span class="ocards">${cardBack('sm')}${p.cardCount}</span>
      ${p.isBot ? `<span class="bot-ico">${esc(t('common.bot'))}</span>` : ''}${offline.has(p.id) ? `<span class="badge-off">${esc(t('common.offline'))}</span>` : ''}
    </div>`;
  }).join('');

  const top = view.topCard;
  const fresh = top && top.id !== lastTopId ? 'fresh' : '';
  lastTopId = top ? top.id : null;
  const cc = COLOR_VARS[view.color] || '#fff';

  const hand = covered ? [] : (view.hand || []);
  const handHTML = hand.map((c) => {
    const playable = isMyTurn && playableIds.has(c.id);
    const cls = ['slot', playable ? 'playable' : (isMyTurn ? 'dim' : ''),
      view.drawnCardId === c.id ? 'drawn' : '', lastHandIds.size && !lastHandIds.has(c.id) ? 'new' : ''].join(' ');
    return `<button class="${cls}" data-act="play" data-card="${esc(c.id)}" aria-label="${esc(cardLabel(c))}" ${playable ? '' : 'aria-disabled="true"'}>${cardHTML(c)}</button>`;
  }).join('');
  lastHandIds = new Set(hand.map((c) => c.id));

  let hint;
  if (view.phase === 'over') {
    const w = view.players.find((p) => p.id === view.winnerId);
    hint = esc(w ? (w.id === me && !opts.shared ? t('table.youWon') : t('table.playerWon', { name: w.name })) : t('table.roundOver'));
  } else if (isMyTurn) {
    hint = esc(view.phase === 'drawn' ? t('table.drawnHint')
      : view.pendingDraw ? t('table.stackHint', { count: view.pendingDraw })
      : opts.shared ? t('table.yourTurnName', { name: current.name }) : t('table.yourTurn'));
  } else {
    hint = current ? esc(t('table.othersTurn', { name: current.name })) : '';
  }
  const lastLog = (view.log && view.log.length) ? logText(view.log[view.log.length - 1]) : '';
  const showLastHint = isMyTurn && hand.length === 2 && playableIds.size > 0;
  const meP = view.players[myIdx];
  const meName = meP?.name || t('common.me');
  // Verdeckt: nur Rückseiten ins DOM schreiben, nie die echten Karten
  const handArea = covered ? `<div class="hand-cover">
      <div class="backs" aria-hidden="true">${cardBack('sm').repeat(Math.min(meP?.cardCount || 0, 10))}</div>
      ${atTurn ? `<button class="btn primary" data-act="reveal">${esc(t('table.reveal', { name: meName }))}</button>
      <p class="small">${esc(t('table.passTo', { name: meName }))}</p>` : `<p class="small">${esc(t('table.covered'))}</p>`}
    </div>` : `<div class="hand ${hand.length <= 5 ? 'few' : ''}">${handHTML}</div>`;

  app.innerHTML = `<div class="table">
    <div class="table-head">
      <button class="iconbtn" data-act="table-menu" aria-label="${esc(t('table.menu'))}">☰</button>
      <div class="info">${esc(opts.title || '')}</div>
      <button class="iconbtn lang-btn" data-act="cycle-lang" aria-label="${esc(t('settings.language'))}">${getLang().toUpperCase()}</button>
      <button class="iconbtn" data-act="toggle-sound" aria-label="${esc(t('table.sound'))}">${opts.sound ? '🔊' : '🔇'}</button>
    </div>
    <div class="opponents">${oppHTML}</div>
    <div class="center-area">
      <div class="piles">
        <div class="dir" aria-hidden="true"></div>
        <button class="pile-draw ${canDraw ? 'can' : ''}" data-act="draw" aria-label="${esc(view.pendingDraw ? tn('table.drawPending', view.pendingDraw) : t('table.drawCard'))}" ${canDraw ? '' : 'aria-disabled="true"'}>
          ${cardBack()}${view.pendingDraw ? `<span class="pending">+${view.pendingDraw}</span>` : ''}<span class="count">${esc(tn('common.cards', view.drawPileCount))}</span></button>
        <div class="pile-discard" style="--cc:${cc}"><div class="ring"></div>${top ? cardHTML(top, fresh) : cardBack()}</div>
      </div>
      <div class="status-line">
        <span class="color-chip" style="--cc:${cc}"><i></i>${esc(view.color ? colorName(view.color) : '')}</span>
        <span class="dir-ind ${view.direction === -1 ? 'ccw' : 'cw'}" title="${esc(t('table.direction'))}">${view.direction === -1 ? '↺' : '↻'}</span>
        <span class="small muted">${esc(view.direction === -1 ? t('table.ccw') : t('table.cw'))}</span>
      </div>
      <div class="turn-hint ${isMyTurn ? 'mine' : ''}">${hint}</div>
      <div class="log-line">${esc(lastLog)}</div>
    </div>
    <div class="me-bar ${atTurn ? 'current' : ''}">
      ${avatar(meName)}
      <span class="me-name">${esc(meName)} · ${esc(tn('common.cards', meP?.cardCount ?? hand.length))}</span>
      ${canPass ? `<button class="btn-keep" data-act="pass">${esc(t('table.keep'))}</button>` : ''}
      ${covered ? '' : `<button class="btn-last ${opts.lastOn ? 'on' : ''} ${showLastHint ? 'hint' : ''}" data-act="toggle-last" aria-pressed="${opts.lastOn ? 'true' : 'false'}">${esc(t('table.lastCard'))}</button>`}
    </div>
    ${handArea}
  </div>`;

  const newHand = app.querySelector('.hand');
  if (newHand) {
    if (scroll != null) newHand.scrollLeft = scroll;
    else {
      const first = newHand.querySelector('.playable');
      if (first) first.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
  }
}

// ---------- Rundenende ----------
/** rows: [{name, points, cards, isBot, winner, me}] sortiert */
export function roundEnd({ rows, winnerName, winnerPoints, iWon, trophy = iWon, canRestart, note, publish }) {
  render(`<div class="screen"><div class="wrap">
    <div class="trophy">${trophy ? '🏆' : '🎉'}</div>
    <h2 class="end-title">${esc(iWon ? t('table.youWon') : t('end.winner', { name: winnerName }))}</h2>
    <p class="muted" style="text-align:center">${esc(t('end.points', { points: winnerPoints }))}</p>
    <div class="panel"><ul class="list ranking">${rows.map((r, i) => `<li class="${r.winner ? 'win' : ''}">
        <span style="width:22px;text-align:center;font-weight:800">${i + 1}.</span>
        ${avatar(r.name)}<span class="name">${esc(r.name)}${r.me ? ` (${esc(t('common.you'))})` : ''}${r.isBot ? ` <span class="tag">${esc(t('common.bot'))}</span>` : ''}</span>
        <span class="small muted">${r.winner ? '' : `${esc(tn('common.cards', r.cards))} · `}</span>
        <span class="pts">${r.winner ? `+${winnerPoints}` : r.points}</span></li>`).join('')}</ul>
      <p class="small muted" style="margin:8px 0 0">${esc(t('end.explain'))}</p>
    </div>
    ${note ? `<p class="small muted" style="text-align:center">${esc(note)}</p>` : ''}
    ${publish ? `<button class="btn" data-act="end-publish" ${publish.busy ? 'disabled' : ''}>${esc(publish.on ? '↩︎ ' + t('board.withdraw') : '🌍 ' + t('end.publish'))}</button>` : ''}
    <button class="btn primary" data-act="again" ${canRestart ? '' : 'disabled'}>${esc(canRestart ? '🔁 ' + t('end.again') : t('end.waitHost'))}</button>
    <button class="btn" data-act="end-menu">${esc(t('end.menu'))}</button>
  </div></div>`);
}

// ---------- Bestenliste ----------
const TAB_LABEL = { local: 'board.local', rooms: 'board.rooms', public: 'board.public' };
export function leaderboard({ tab, tabs, stats, loading, error, noToken, recent, myName, rooms, room }) {
  const isOnline = tab === 'rooms' || tab === 'public';
  let body;
  if (loading) body = `<p class="muted" style="text-align:center">${esc(t(isOnline ? 'board.loadingOnline' : 'board.loading'))}</p>`;
  else if (noToken) body = `<p class="muted">${esc(t('board.noToken'))}</p>
    <button class="btn small" data-act="go-settings">⚙️ ${esc(t('start.settings'))}</button>`;
  else if (error) body = `<p class="err">${esc(errText(error))}</p>`;
  else if (!stats || !stats.length) body = `<p class="muted" style="text-align:center">${esc(t({ local: 'board.emptyLocal', rooms: 'board.emptyRooms', public: 'board.emptyPublic' }[tab] || 'board.empty'))}</p>`;
  else {
    body = `<table class="stats"><thead><tr><th>#</th><th>${esc(t('board.name'))}</th><th>${esc(t('board.games'))}</th><th>${esc(t('board.wins'))}</th><th>${esc(t('board.points'))}</th><th>${esc(t('board.rate'))}</th></tr></thead><tbody>
      ${stats.map((s, i) => `<tr class="${s.name === myName ? 'me' : ''}"><td>${i + 1}</td><td>${esc(s.name)}</td><td>${s.games}</td><td>${s.wins}</td><td>${s.points}</td><td>${Math.round((s.winRate || 0) * (s.winRate > 1 ? 1 : 100))}%</td></tr>`).join('')}
    </tbody></table>`;
  }
  const recentHTML = recent && recent.length ? `<div class="panel"><h3>${esc(t('board.recent'))}</h3><ul class="list">
    ${recent.map((r) => `<li><span class="name">${esc(fmtDate(r.date))} · ${esc(r.mode === 'online' ? t('board.online') : r.mode === 'local' ? t('board.oneDevice') : t('board.solo'))}<br>
      <span class="small muted">${esc((r.players || []).map((p) => p.name).join(', '))}</span></span>
      <span class="tag host">🏆 ${esc(r.winner)} +${r.winnerPoints}</span>${publishRow(r)}</li>`).join('')}</ul></div>` : '';
  render(`<div class="screen"><div class="wrap">
    ${topbar(t('start.board'))}
    <div class="seg tabs">
      ${tabs.map((k) => `<button class="${tab === k ? 'on' : ''}" data-act="board-tab" data-tab="${k}">${esc(TAB_LABEL[k] ? t(TAB_LABEL[k]) : 'GitHub')}</button>`).join('')}
    </div>
    ${isOnline ? `<p class="small muted" style="text-align:center">${esc(t(tab === 'rooms' ? 'board.roomsHelp' : 'board.publicHelp'))}</p>` : ''}
    ${rooms && rooms.length > 1 ? `<select id="board-room" class="board-room" aria-label="${esc(t('board.rooms'))}">
      <option value="">${esc(t('board.allRooms'))}</option>
      ${rooms.map((r) => `<option value="${esc(r.key)}" ${r.key === room ? 'selected' : ''}>${esc(`${r.code} · ${r.hostName} · ${fmtDate(r.date)}`)}</option>`).join('')}
    </select>` : ''}
    <div class="panel">${body}</div>
    ${tab !== 'local' && !loading && !noToken ? `<button class="btn small" data-act="board-reload" style="margin:0 auto 12px">↻ ${esc(t('board.reload'))}</button>` : ''}
    ${recentHTML}
  </div></div>`);
}

/** Raumliste: Der Host kann veröffentlichen, zurückziehen können alle aus dem Raum. */
function publishRow(r) {
  if (!r.roomKey || (!r.pub && !r.isHost)) return '';
  return `<span class="pub">${r.pub ? `<span class="tag on">🌍 ${esc(t('board.isPublic'))}</span>` : ''}
    <button class="btn small" data-act="board-publish" data-id="${esc(r.id)}">${esc(t(r.pub ? 'board.withdraw' : 'board.publish'))}</button></span>`;
}

function fmtDate(iso) {
  try {
    return new Date(iso).toLocaleString(locale(), { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
  } catch (e) { return iso || ''; }
}

// ---------- Einstellungen ----------
export function settingsScreen({ s, testMsg, testOk }) {
  const cur = getLang();
  render(`<div class="screen"><div class="wrap">
    ${topbar(t('start.settings'))}
    <div class="panel">
      <h3>${esc(t('settings.language'))}</h3>
      <div class="seg">${LANGS.map((l) =>
        `<button class="${l === cur ? 'on' : ''}" data-act="set-lang" data-lang="${l}" lang="${l}">${esc(langName(l))}</button>`).join('')}</div>
    </div>
    <div class="panel">
      <label class="field"><span>${esc(t('common.yourName'))}</span>
        <input id="set-name" type="text" maxlength="16" value="${esc(s.playerName || '')}"></label>
      <label class="field" style="display:flex;align-items:center;gap:12px;min-height:44px;margin:0">
        <input id="set-sound" type="checkbox" ${s.sound !== false ? 'checked' : ''} style="width:26px;height:26px">
        <span style="margin:0;color:var(--text);font-size:1rem">${esc(t('settings.sound'))}</span></label>
    </div>
    <div class="panel">
      <h3>${esc(t('settings.githubTitle'))}</h3>
      <label class="field"><span>${esc(t('settings.token'))}</span>
        <input id="set-token" type="password" autocomplete="off" spellcheck="false" value="${esc(s.githubToken || '')}" placeholder="github_pat_…">
        <div class="help">${esc(t('settings.tokenHelp'))}</div></label>
      <label class="field"><span>${esc(t('settings.repo'))}</span>
        <input id="set-repo" type="text" autocomplete="off" spellcheck="false" autocapitalize="off" value="${esc(s.githubRepo || '')}"></label>
      <button class="btn small" data-act="settings-test">${esc(t('settings.test'))}</button>
      ${testMsg ? `<p class="small ${testOk ? 'okc' : 'err'}" style="margin-top:10px">${esc(errText(testMsg))}</p>` : ''}
    </div>
    <div class="panel">
      <h3>${esc(t('settings.connTitle'))}</h3>
      <label class="field"><span>${esc(t('settings.ice'))}</span>
        <textarea id="set-ice" spellcheck="false" placeholder='[{"urls":"turn:turn.example.com:3478","username":"u","credential":"p"}]'>${esc(s.iceServersJson || '')}</textarea>
        <div class="help">${esc(t('settings.iceHelp'))}</div></label>
    </div>
    <button class="btn primary" data-act="settings-save">${esc(t('settings.save'))}</button>
    ${versionLine()}
  </div></div>`);
}

// ---------- Regeln ----------
// Regeltexte enthalten bewusst <b>-Auszeichnung (aus dem eigenen Wörterbuch, nicht aus Nutzereingaben).
export function rulesScreen() {
  const li = (keys) => `<ul>${keys.map((k) => `<li>${t(k)}</li>`).join('')}</ul>`;
  render(`<div class="screen"><div class="wrap rules">
    ${topbar(t('start.rules'))}
    <div class="panel">
      <h3>${esc(t('rules.goalTitle'))}</h3>
      <p>${t('rules.goal')}</p>
      <h3>${esc(t('rules.playTitle'))}</h3>
      ${li(['rules.play1', 'rules.play2', 'rules.play3'])}
      <h3>${esc(t('rules.actionsTitle'))}</h3>
      ${li(['rules.skip', 'rules.reverse', 'rules.draw2', 'rules.wild', 'rules.wild4', 'rules.stack'])}
      <h3>${esc(t('table.lastCard'))}</h3>
      <p>${t('rules.last')}</p>
      <h3>${esc(t('rules.pointsTitle'))}</h3>
      <p>${t('rules.points')}</p>
    </div>
  </div></div>`);
}

// ---------- Dialoge ----------
export function colorPicker() {
  return new Promise((resolve) => {
    const m = $('#modal');
    m.innerHTML = `<div class="box" role="dialog" aria-label="${esc(t('picker.title'))}"><h3>${esc(t('picker.title'))}</h3>
      <div class="color-grid">${['red', 'yellow', 'green', 'blue'].map((c) =>
        `<button data-color="${c}" style="--cc:${COLOR_VARS[c]}">${esc(colorName(c))}</button>`).join('')}</div>
      <button class="btn ghost" data-color="">${esc(t('common.cancel'))}</button></div>`;
    m.hidden = false;
    const onClick = (e) => {
      const b = e.target.closest('[data-color]');
      if (!b && e.target !== m) return;
      e.stopPropagation();
      m.removeEventListener('click', onClick);
      m.hidden = true; m.innerHTML = '';
      resolve(b ? (b.dataset.color || null) : null);
    };
    m.addEventListener('click', onClick);
  });
}

export function confirmDialog(text, okText = t('common.yes'), cancelText = t('common.cancel')) {
  return new Promise((resolve) => {
    const m = $('#modal');
    m.innerHTML = `<div class="box" role="dialog"><h3>${esc(text)}</h3>
      <button class="btn primary" data-ok="1">${esc(okText)}</button>
      <button class="btn ghost" data-ok="0">${esc(cancelText)}</button></div>`;
    m.hidden = false;
    const onClick = (e) => {
      const b = e.target.closest('[data-ok]');
      if (!b && e.target !== m) return;
      e.stopPropagation();
      m.removeEventListener('click', onClick);
      m.hidden = true; m.innerHTML = '';
      resolve(b ? b.dataset.ok === '1' : false);
    };
    m.addEventListener('click', onClick);
  });
}

/** Anleitung zum Installieren; auf Android immer mit APK-Download, weil der Browser selbst nicht immer etwas anbietet. */
export function installModal({ kind, direct }) {
  const steps = (keys) => `<ol class="steps">${keys.map((k) => `<li>${esc(t(k))}</li>`).join('')}</ol>`;
  const directBtn = direct ? `<button class="btn primary" data-act="install-direct">${esc(t('install.direct'))}</button>` : '';
  let body = `<p>${esc(t('install.desktop'))}</p>${directBtn}`;
  if (kind === 'ios') body = steps(['install.ios1', 'install.ios2', 'install.ios3']);
  if (kind === 'android') {
    body = `<p>${esc(t('install.apkIntro'))}</p>${steps(['install.apk1', 'install.apk2', 'install.apk3'])}
      <a class="btn primary" href="${APK_URL}" download="Farbenfieber.apk">⬇️ ${esc(t('install.apk'))}</a>
      ${direct ? directBtn.replace('primary', 'blue') : ''}
      <p class="help">${esc(t('install.apkNote'))}</p>`;
  }
  const m = $('#modal');
  m.innerHTML = `<div class="box install-box" role="dialog" aria-modal="true"><h3>📲 ${esc(t('install.button'))}</h3>${body}
    <button class="btn ghost" data-act="install-close">${esc(t('install.close'))}</button></div>`;
  m.hidden = false;
}

export function closeModal() {
  const m = $('#modal');
  if (m && !m.hidden) { m.hidden = true; m.innerHTML = ''; }
}

// ---------- Toasts / Banner ----------
export function toast(msg, kind = '', ms = 2600) {
  const box = $('#toasts');
  if (!box || !msg) return;
  while (box.children.length >= 3) box.firstChild.remove();
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, ms);
}

export function banner(text) {
  const b = $('#banner');
  if (!b) return;
  if (text) { b.textContent = text; b.hidden = false; } else { b.hidden = true; b.textContent = ''; }
}

// ---------- Töne (WebAudio-Pieptöne) ----------
let actx = null;
export function unlockAudio() {
  try {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      actx = new AC();
    }
    if (actx.state === 'suspended') actx.resume();
  } catch (e) { /* ignorieren */ }
}

const SOUNDS = {
  play: [[520, 0.06]],
  draw: [[300, 0.06]],
  turn: [[660, 0.08], [880, 0.1]],
  penalty: [[220, 0.15], [180, 0.2]],
  skip: [[400, 0.08], [300, 0.08]],
  win: [[523, 0.12], [659, 0.12], [784, 0.12], [1046, 0.25]],
  lose: [[392, 0.15], [330, 0.15], [262, 0.3]]
};

export function beep(kind) {
  if (!actx || actx.state !== 'running' || !SOUNDS[kind]) return;
  try {
    let t = actx.currentTime + 0.01;
    for (const [freq, dur] of SOUNDS[kind]) {
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.type = 'triangle';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(actx.destination);
      o.start(t); o.stop(t + dur + 0.02);
      t += dur;
    }
  } catch (e) { /* ignorieren */ }
}

export function vibrate(ms) {
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ignorieren */ }
}
