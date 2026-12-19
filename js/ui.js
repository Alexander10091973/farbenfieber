// Farbenfieber – Oberfläche (reines Rendering, keine Spiellogik)
// Ereignisse werden per data-act="..." an app.js delegiert.

export const COLOR_NAMES = { red: 'Rot', yellow: 'Gelb', green: 'Grün', blue: 'Blau', wild: 'Bunt' };
export const COLOR_VARS = { red: 'var(--red)', yellow: 'var(--yellow)', green: 'var(--green)', blue: 'var(--blue)', wild: '#888' };
export const LEVEL_NAMES = { leicht: 'Leicht', mittel: 'Mittel', schwer: 'Schwer' };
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
  const label = cardLabel(card);
  return `<div class="card ${isWild ? 'wild' : esc(color)} ${extra}" role="img" aria-label="${esc(label)}">
    <span class="corner tl">${corner}</span>${center}<span class="corner br">${corner}</span></div>`;
}

export function cardBack(extra = '') { return cardHTML(null, extra); }

export function cardLabel(card) {
  if (!card) return 'Karte';
  const v = { skip: 'Aussetzen', reverse: 'Richtungswechsel', draw2: '+2', wild: 'Farbwahl', wild4: '+4 Farbwahl' }[card.value] || card.value;
  return card.color === 'wild' ? v : `${COLOR_NAMES[card.color] || ''} ${v}`;
}

// ---------- Grundgerüst ----------
export function render(html) {
  const app = $('#app');
  app.innerHTML = html;
}

function topbar(title, backAct = 'go-start') {
  return `<div class="topbar"><button class="back" data-act="${backAct}" aria-label="Zurück">‹</button><h2>${esc(title)}</h2></div>`;
}

const SWIRL_SVG = `<svg class="swirl" viewBox="0 0 100 100" aria-hidden="true">
  <circle cx="50" cy="50" r="42" fill="#20263a"/>
  <path d="M50 50 L50 20 A30 30 0 0 1 80 50 Z" fill="#e5484d" transform="translate(4 -1.5) "/>
  <path d="M50 50 L80 50 A30 30 0 0 1 50 80 Z" fill="#f5c400" transform="translate(1.5 4)"/>
  <path d="M50 50 L50 80 A30 30 0 0 1 20 50 Z" fill="#30a46c" transform="translate(-4 1.5)"/>
  <path d="M50 50 L20 50 A30 30 0 0 1 50 20 Z" fill="#3e7bfa" transform="translate(-1.5 -4)"/>
  <circle cx="50" cy="50" r="6" fill="#fff"/></svg>`;

// ---------- Start ----------
export function startScreen({ name, pending }) {
  render(`<div class="screen"><div class="wrap">
    <div class="logo">${SWIRL_SVG}<h1>Farbenfieber</h1><p>Das bunte Ablegespiel</p></div>
    <label class="field"><span>Dein Name</span>
      <input id="in-name" type="text" maxlength="16" autocomplete="nickname" placeholder="z. B. Papa" value="${esc(name)}"></label>
    <button class="btn primary" data-act="go-solo"><span class="ico">🤖</span> Allein gegen Bots</button>
    <button class="btn blue" data-act="go-host"><span class="ico">📡</span> Spiel eröffnen</button>
    <button class="btn green" data-act="go-join"><span class="ico">🔗</span> Spiel beitreten</button>
    <div class="grid2" style="margin-top:6px">
      <button class="btn" data-act="go-board">🏆 Bestenliste</button>
      <button class="btn" data-act="go-settings">⚙️ Einstellungen</button>
    </div>
    <button class="btn ghost" data-act="go-rules" style="margin-top:10px">📖 Regeln</button>
    ${pending ? `<p class="small muted" style="text-align:center">${pending} Ergebnis(se) warten auf Upload</p>` : ''}
  </div></div>`);
}

// ---------- Solo-Setup ----------
export function soloSetup({ bots }) {
  const rows = bots.map((b, i) => `<div class="bot-row">
      <div class="top">${avatar(b.name)}<span class="name" style="flex:1">${esc(b.name)}</span>
        <button class="iconbtn" data-act="solo-rename" data-i="${i}" aria-label="Neuer Name">🎲</button></div>
      <div class="seg">${['leicht', 'mittel', 'schwer'].map((l) =>
        `<button class="${b.botLevel === l ? 'on' : ''}" data-act="solo-level" data-i="${i}" data-level="${l}">${LEVEL_NAMES[l]}</button>`).join('')}</div>
    </div>`).join('');
  render(`<div class="screen"><div class="wrap">
    ${topbar('Allein gegen Bots')}
    <div class="panel">
      <p class="muted" style="text-align:center;margin:0">Anzahl Bots</p>
      <div class="stepper">
        <button data-act="solo-minus" aria-label="Weniger" ${bots.length <= 1 ? 'disabled' : ''}>−</button>
        <span class="num">${bots.length}</span>
        <button data-act="solo-plus" aria-label="Mehr" ${bots.length >= 5 ? 'disabled' : ''}>+</button>
      </div>
      <div class="seg">${['leicht', 'mittel', 'schwer'].map((l) =>
        `<button data-act="solo-all" data-level="${l}">Alle ${LEVEL_NAMES[l].toLowerCase()}</button>`).join('')}</div>
    </div>
    <div class="panel">${rows}</div>
    <button class="btn primary sticky-bottom" data-act="solo-start">▶ Los geht's</button>
  </div></div>`);
}

// ---------- Lobby Host ----------
function seatList(seats, { hostId, canEdit, myId }) {
  return `<ul class="list">${seats.map((s) => {
    const tags = [];
    if (s.id === hostId) tags.push('<span class="tag host">Host</span>');
    if (s.id === myId) tags.push('<span class="tag">Du</span>');
    if (s.isBot) tags.push(`<span class="tag">Bot · ${esc(LEVEL_NAMES[s.botLevel] || s.botLevel || '')}</span>`);
    else if (s.id !== hostId) tags.push(s.connected === false ? '<span class="tag off">offline</span>' : '<span class="tag on">online</span>');
    const rm = canEdit && s.id !== hostId
      ? `<button class="iconbtn" data-act="lobby-remove" data-id="${esc(s.id)}" aria-label="Entfernen">✕</button>` : '';
    const lvl = canEdit && s.isBot
      ? `<button class="iconbtn" data-act="lobby-botlevel" data-id="${esc(s.id)}" aria-label="Stärke ändern">⚡</button>` : '';
    return `<li>${avatar(s.name)}<span class="name">${esc(s.name)}</span>${tags.join('')}${lvl}${rm}</li>`;
  }).join('')}</ul>`;
}

export function hostLobby({ code, seats, hostId, status, canShare }) {
  const full = seats.length >= 6;
  render(`<div class="screen"><div class="wrap">
    ${topbar('Spiel eröffnen', 'leave-room')}
    <div class="panel" style="text-align:center">
      <p class="muted" style="margin:0">Raumcode</p>
      <div class="roomcode">${code ? esc(code) : '· · · · ·'}</div>
      <p class="small ${status === 'error' ? 'err' : 'muted'}">${esc(statusText(status))}</p>
      <div class="row">
        <button class="btn blue small" data-act="lobby-share" ${code ? '' : 'disabled'}>${canShare ? '📤 Teilen' : '📋 Link kopieren'}</button>
        <button class="btn small" data-act="lobby-copycode" ${code ? '' : 'disabled'}>Code kopieren</button>
      </div>
    </div>
    <div class="panel">
      <div class="row" style="margin-bottom:6px"><h3 style="flex:1;margin:0">Spieler (${seats.length}/6)</h3></div>
      ${seatList(seats, { hostId, canEdit: true, myId: hostId })}
      <div class="row" style="margin-top:10px">
        <button class="btn small" data-act="lobby-addbot" ${full ? 'disabled' : ''}>＋ Bot hinzufügen</button>
      </div>
    </div>
    <button class="btn primary sticky-bottom" data-act="lobby-start" ${seats.length >= 2 && code ? '' : 'disabled'}>▶ Spiel starten</button>
    <p class="small muted" style="text-align:center">Mitspieler öffnen den Link oder geben den Code unter „Spiel beitreten“ ein. Funktioniert über WLAN und Mobilfunk.</p>
  </div></div>`);
}

function statusText(status) {
  return ({
    starting: 'Raum wird eröffnet …',
    open: 'Raum offen – warte auf Mitspieler',
    connecting: 'Verbinde …',
    connected: 'Verbunden',
    reconnecting: 'Verbindung wird wiederhergestellt …',
    closed: 'Verbindung beendet',
    error: 'Verbindungsfehler'
  })[status] || '';
}

// ---------- Beitreten ----------
export function joinScreen({ code, name, status, error }) {
  const busy = status === 'connecting';
  render(`<div class="screen"><div class="wrap">
    ${topbar('Spiel beitreten')}
    <div class="panel">
      <label class="field"><span>Dein Name</span>
        <input id="in-name" type="text" maxlength="16" autocomplete="nickname" value="${esc(name)}" placeholder="Dein Name"></label>
      <label class="field"><span>Raumcode</span>
        <input id="in-code" class="code-input" type="text" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(code)}" placeholder="ABCDE"></label>
      ${error ? `<p class="err small">${esc(error)}</p>` : ''}
      ${status ? `<p class="small muted">${esc(statusText(status))}</p>` : ''}
      <button class="btn green" data-act="join-go" ${busy ? 'disabled' : ''}>${busy ? 'Verbinde …' : 'Beitreten'}</button>
    </div>
  </div></div>`);
}

export function clientLobby({ code, players, hostName, myId, status }) {
  render(`<div class="screen"><div class="wrap">
    ${topbar('Warteraum', 'leave-room')}
    <div class="panel" style="text-align:center">
      <p class="muted" style="margin:0">Raum</p>
      <div class="roomcode">${esc(code)}</div>
      <p class="small muted">${hostName ? `Host: ${esc(hostName)} · ` : ''}${esc(statusText(status))}</p>
    </div>
    <div class="panel"><h3>Spieler (${players.length}/6)</h3>
      ${seatList(players, { hostId: players[0]?.id, canEdit: false, myId })}</div>
    <p class="muted" style="text-align:center">Warte, bis der Host das Spiel startet …</p>
  </div></div>`);
}

// ---------- Spieltisch ----------
let lastTopId = null;
let lastHandIds = new Set();

export function resetTableMemory() { lastTopId = null; lastHandIds = new Set(); }

/**
 * view: View aus engine.viewFor
 * opts: { offline:Set<id>, lastOn:boolean, title, connStatus }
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
  const isMyTurn = view.currentPlayerId === me && view.phase !== 'over';
  const legal = view.legal || [];
  const playableIds = new Set(legal.filter((a) => a.type === 'play').map((a) => a.cardId));
  const canDraw = isMyTurn && legal.some((a) => a.type === 'draw');
  const canPass = isMyTurn && legal.some((a) => a.type === 'pass');
  const current = view.players.find((p) => p.id === view.currentPlayerId);
  const offline = opts.offline || new Set();

  const oppHTML = opps.map((p, i) => {
    const t = opps.length > 1 ? Math.sin(Math.PI * (i + 0.5) / opps.length) : 1;
    const dy = Math.round((1 - t) * 26);
    const cls = ['opp', p.id === view.currentPlayerId ? 'current' : '', offline.has(p.id) ? 'offline' : ''].join(' ');
    return `<div class="${cls}" style="margin-top:${dy}px">
      ${p.cardCount === 1 ? '<span class="badge-last">Letzte!</span>' : ''}
      ${avatar(p.name)}
      <span class="oname">${esc(p.name)}</span>
      <span class="ocards">${cardBack('sm')}${p.cardCount}</span>
      ${p.isBot ? '<span class="bot-ico">Bot</span>' : ''}${offline.has(p.id) ? '<span class="badge-off">offline</span>' : ''}
    </div>`;
  }).join('');

  const top = view.topCard;
  const fresh = top && top.id !== lastTopId ? 'fresh' : '';
  lastTopId = top ? top.id : null;
  const cc = COLOR_VARS[view.color] || '#fff';

  const hand = view.hand || [];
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
    hint = w ? `${esc(w.id === me ? 'Du hast' : w.name + ' hat')} gewonnen!` : 'Runde beendet';
  } else if (isMyTurn) {
    hint = view.phase === 'drawn' ? 'Gezogene Karte legen oder behalten' : 'Du bist dran!';
  } else {
    hint = current ? `${esc(current.name)} ist dran …` : '';
  }
  const lastLog = (view.log && view.log.length) ? view.log[view.log.length - 1] : '';
  const showLastHint = isMyTurn && hand.length === 2 && playableIds.size > 0;
  const meP = view.players[myIdx];

  app.innerHTML = `<div class="table">
    <div class="table-head">
      <button class="iconbtn" data-act="table-menu" aria-label="Menü">☰</button>
      <div class="info">${esc(opts.title || '')}</div>
      <button class="iconbtn" data-act="toggle-sound" aria-label="Ton">${opts.sound ? '🔊' : '🔇'}</button>
    </div>
    <div class="opponents">${oppHTML}</div>
    <div class="center-area">
      <div class="piles">
        <div class="dir" aria-hidden="true"></div>
        <button class="pile-draw ${canDraw ? 'can' : ''}" data-act="draw" aria-label="Karte ziehen" ${canDraw ? '' : 'aria-disabled="true"'}>
          ${cardBack()}<span class="count">${view.drawPileCount} Karten</span></button>
        <div class="pile-discard" style="--cc:${cc}"><div class="ring"></div>${top ? cardHTML(top, fresh) : cardBack()}</div>
      </div>
      <div class="status-line">
        <span class="color-chip" style="--cc:${cc}"><i></i>${esc(COLOR_NAMES[view.color] || '')}</span>
        <span class="dir-ind ${view.direction === -1 ? 'ccw' : 'cw'}" title="Spielrichtung">${view.direction === -1 ? '↺' : '↻'}</span>
        <span class="small muted">${view.direction === -1 ? 'gegen den Uhrzeigersinn' : 'im Uhrzeigersinn'}</span>
      </div>
      <div class="turn-hint ${isMyTurn ? 'mine' : ''}">${hint}</div>
      <div class="log-line">${esc(lastLog)}</div>
    </div>
    <div class="me-bar ${isMyTurn ? 'current' : ''}">
      ${avatar(meP?.name || 'Ich')}
      <span class="me-name">${esc(meP?.name || 'Ich')} · ${hand.length} ${hand.length === 1 ? 'Karte' : 'Karten'}</span>
      ${canPass ? '<button class="btn-keep" data-act="pass">Behalten</button>' : ''}
      <button class="btn-last ${opts.lastOn ? 'on' : ''} ${showLastHint ? 'hint' : ''}" data-act="toggle-last" aria-pressed="${opts.lastOn ? 'true' : 'false'}">Letzte Karte!</button>
    </div>
    <div class="hand ${hand.length <= 5 ? 'few' : ''}">${handHTML}</div>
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
export function roundEnd({ rows, winnerName, winnerPoints, iWon, canRestart, note }) {
  render(`<div class="screen"><div class="wrap">
    <div class="trophy">${iWon ? '🏆' : '🎉'}</div>
    <h2 class="end-title">${iWon ? 'Du hast gewonnen!' : `${esc(winnerName)} gewinnt!`}</h2>
    <p class="muted" style="text-align:center">+${winnerPoints} Punkte</p>
    <div class="panel"><ul class="list ranking">${rows.map((r, i) => `<li class="${r.winner ? 'win' : ''}">
        <span style="width:22px;text-align:center;font-weight:800">${i + 1}.</span>
        ${avatar(r.name)}<span class="name">${esc(r.name)}${r.me ? ' (Du)' : ''}${r.isBot ? ' <span class="tag">Bot</span>' : ''}</span>
        <span class="small muted">${r.winner ? '' : `${r.cards} ${r.cards === 1 ? 'Karte' : 'Karten'} · `}</span>
        <span class="pts">${r.winner ? `+${winnerPoints}` : r.points}</span></li>`).join('')}</ul>
      <p class="small muted" style="margin:8px 0 0">Punkte = Wert der Handkarten. Der Gewinner bekommt die Summe aller anderen.</p>
    </div>
    ${note ? `<p class="small muted" style="text-align:center">${esc(note)}</p>` : ''}
    <button class="btn primary" data-act="again" ${canRestart ? '' : 'disabled'}>${canRestart ? '🔁 Nochmal' : 'Warte auf Host …'}</button>
    <button class="btn" data-act="end-menu">Menü</button>
  </div></div>`);
}

// ---------- Bestenliste ----------
export function leaderboard({ tab, stats, loading, error, recent, myName }) {
  let body;
  if (loading) body = '<p class="muted" style="text-align:center">Lade Ergebnisse von GitHub …</p>';
  else if (error) body = `<p class="err">${esc(error)}</p>`;
  else if (!stats || !stats.length) body = '<p class="muted" style="text-align:center">Noch keine Ergebnisse.</p>';
  else {
    body = `<table class="stats"><thead><tr><th>#</th><th>Name</th><th>Spiele</th><th>Siege</th><th>Punkte</th><th>Quote</th></tr></thead><tbody>
      ${stats.map((s, i) => `<tr class="${s.name === myName ? 'me' : ''}"><td>${i + 1}</td><td>${esc(s.name)}</td><td>${s.games}</td><td>${s.wins}</td><td>${s.points}</td><td>${Math.round((s.winRate || 0) * (s.winRate > 1 ? 1 : 100))}%</td></tr>`).join('')}
    </tbody></table>`;
  }
  const recentHTML = recent && recent.length ? `<div class="panel"><h3>Letzte Spiele</h3><ul class="list">
    ${recent.map((r) => `<li><span class="name">${esc(fmtDate(r.date))} · ${r.mode === 'online' ? 'Online' : 'Solo'}<br>
      <span class="small muted">${esc((r.players || []).map((p) => p.name).join(', '))}</span></span>
      <span class="tag host">🏆 ${esc(r.winner)} +${r.winnerPoints}</span></li>`).join('')}</ul></div>` : '';
  render(`<div class="screen"><div class="wrap">
    ${topbar('Bestenliste')}
    <div class="seg tabs">
      <button class="${tab === 'local' ? 'on' : ''}" data-act="board-tab" data-tab="local">Lokal</button>
      <button class="${tab === 'github' ? 'on' : ''}" data-act="board-tab" data-tab="github">GitHub</button>
    </div>
    <div class="panel">${body}</div>
    ${tab === 'github' && !loading ? '<button class="btn small" data-act="board-reload" style="margin:0 auto 12px">↻ Neu laden</button>' : ''}
    ${recentHTML}
  </div></div>`);
}

function fmtDate(iso) {
  try {
    return new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
  } catch (e) { return iso || ''; }
}

// ---------- Einstellungen ----------
export function settingsScreen({ s, testMsg, testOk }) {
  render(`<div class="screen"><div class="wrap">
    ${topbar('Einstellungen')}
    <div class="panel">
      <label class="field"><span>Dein Name</span>
        <input id="set-name" type="text" maxlength="16" value="${esc(s.playerName || '')}"></label>
      <label class="field" style="display:flex;align-items:center;gap:12px;min-height:44px;margin:0">
        <input id="set-sound" type="checkbox" ${s.sound !== false ? 'checked' : ''} style="width:26px;height:26px">
        <span style="margin:0;color:var(--text);font-size:1rem">Töne an</span></label>
    </div>
    <div class="panel">
      <h3>Ergebnisse auf GitHub</h3>
      <label class="field"><span>GitHub-Token</span>
        <input id="set-token" type="password" autocomplete="off" spellcheck="false" value="${esc(s.githubToken || '')}" placeholder="github_pat_…">
        <div class="help">Fine-grained Token mit Contents: Read and write nur für das Ergebnis-Repo. Der Token bleibt nur auf diesem Gerät.</div></label>
      <label class="field"><span>Repository (besitzer/name)</span>
        <input id="set-repo" type="text" autocomplete="off" spellcheck="false" autocapitalize="off" value="${esc(s.githubRepo || '')}"></label>
      <button class="btn small" data-act="settings-test">Verbindung testen</button>
      ${testMsg ? `<p class="small ${testOk ? 'okc' : 'err'}" style="margin-top:10px">${esc(testMsg)}</p>` : ''}
    </div>
    <div class="panel">
      <h3>Verbindung (fortgeschritten)</h3>
      <label class="field"><span>Eigene ICE/TURN-Server (JSON)</span>
        <textarea id="set-ice" spellcheck="false" placeholder='[{"urls":"turn:turn.example.com:3478","username":"u","credential":"p"}]'>${esc(s.iceServersJson || '')}</textarea>
        <div class="help">Nur nötig, wenn Verbindungen über Mobilfunk scheitern. Leer lassen = Standard-STUN.</div></label>
    </div>
    <button class="btn primary" data-act="settings-save">Speichern</button>
  </div></div>`);
}

// ---------- Regeln ----------
export function rulesScreen() {
  render(`<div class="screen"><div class="wrap rules">
    ${topbar('Regeln')}
    <div class="panel">
      <h3>Ziel</h3>
      <p>Als Erste(r) alle Handkarten loswerden. 2–6 Spieler, jeder bekommt 7 Karten.</p>
      <h3>Legen</h3>
      <ul>
        <li>Lege eine Karte mit <b>gleicher Farbe</b> oder <b>gleichem Wert/Symbol</b> wie die oberste Karte.</li>
        <li>Farbwahl-Karten (Farbrad) gehen immer – danach wählst du die neue Farbe.</li>
        <li>Kannst oder willst du nicht legen, tippe auf den Nachziehstapel. Passt die gezogene Karte, darfst du sie legen oder <b>behalten</b>.</li>
      </ul>
      <h3>Aktionskarten</h3>
      <ul>
        <li><b>⊘ Aussetzen:</b> Der Nächste setzt aus.</li>
        <li><b>⇄ Richtungswechsel:</b> Die Spielrichtung dreht sich (bei 2 Spielern wie Aussetzen).</li>
        <li><b>+2:</b> Der Nächste zieht 2 Karten und setzt aus.</li>
        <li><b>Farbrad:</b> Du wählst die Farbe.</li>
        <li><b>+4 Farbrad:</b> Du wählst die Farbe, der Nächste zieht 4 und setzt aus.</li>
        <li>Strafkarten werden nicht gestapelt.</li>
      </ul>
      <h3>Letzte Karte!</h3>
      <p>Bevor du deine vorletzte Karte legst, tippe auf <b>„Letzte Karte!“</b>. Vergisst du das, ziehst du 2 Strafkarten.</p>
      <h3>Punkte</h3>
      <p>Wer zuerst keine Karten mehr hat, gewinnt die Runde und bekommt die Punkte aller Karten, die die anderen noch auf der Hand haben: Zahlen = Augenwert, Aktionskarten = 20, Farbrad-Karten = 50.</p>
    </div>
  </div></div>`);
}

// ---------- Dialoge ----------
export function colorPicker() {
  return new Promise((resolve) => {
    const m = $('#modal');
    m.innerHTML = `<div class="box" role="dialog" aria-label="Farbe wählen"><h3>Welche Farbe?</h3>
      <div class="color-grid">${['red', 'yellow', 'green', 'blue'].map((c) =>
        `<button data-color="${c}" style="--cc:${COLOR_VARS[c]}">${COLOR_NAMES[c]}</button>`).join('')}</div>
      <button class="btn ghost" data-color="">Abbrechen</button></div>`;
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

export function confirmDialog(text, okText = 'Ja', cancelText = 'Abbrechen') {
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
