# Farbenfieber – technische Spezifikation (verbindlich für alle Module)

Eigenes Kartenspiel mit Regeln ähnlich bekannter Ablegespiele. NIE den Namen "Uno" oder dessen Logo/Design verwenden.
Eigener Look: dunkler Tisch, runde Karten-Ecken, Farben Rot/Gelb/Grün/Blau, eigene Symbole.

Reine Web-App (PWA), **kein Build-Schritt**, Vanilla JS als ES-Module (`<script type="module">`), läuft auf
iOS Safari 16+ (iPhone XS und neuer) und Android Chrome. UI-Texte in **Deutsch, English, Italiano** über `js/i18n.js` (`t(key, params)`, Fallback Deutsch); Sprache in Einstellungen `lang`. Gehostet später auf GitHub Pages
unter einem Unterpfad (z. B. `/farbenfieber/`), also **nur relative Pfade** verwenden.

## Dateien
```
index.html              App-Hülle (UI-Agent)
manifest.webmanifest    PWA (UI-Agent)
sw.js                   Service Worker, Offline-Cache (UI-Agent)
css/style.css           (UI-Agent)
icons/                  icon-192.png, icon-512.png, apple-touch-icon.png (180) (UI-Agent, per Skript erzeugen)
js/engine.js            Spielregeln, rein, keine DOM-Zugriffe (Engine-Agent)
js/bots.js              Bot-KI (Engine-Agent)
js/local.js             Mehrere an einem Gerät: Sitzliste, wer vorm Bildschirm sitzt (rein, ohne DOM)
js/net.js               Online-Mehrspieler via PeerJS (Netz-Agent)
js/storage.js           Ergebnisse lokal + GitHub (Netz-Agent)
js/i18n.js              Übersetzungen de/en/it, t(), tn(), cardName(), logText(), errText()
js/ui.js, js/app.js     Oberfläche + Ablaufsteuerung (UI-Agent)
js/vendor/peerjs.min.js PeerJS 1.5.5 UMD, setzt globales `window.Peer` (bereits vorhanden, in index.html per <script> laden)
tests/*.test.mjs        Node-Tests, `node --test tests/*.test.mjs` (Node 22, keine npm-Abhängigkeiten)
```

## Karten
Karte: `{ id: string, color: 'red'|'yellow'|'green'|'blue'|'wild', value }`
`value`: `'0'..'9'`, `'skip'` (Aussetzen), `'reverse'` (Richtungswechsel), `'draw2'` (+2), `'wild'` (Farbwahl), `'wild4'` (+4 Farbwahl).
Deck 108 Karten: je Farbe ein `0`, je zwei `1`–`9`, `skip`, `reverse`, `draw2`; dazu 4× `wild`, 4× `wild4` (color `'wild'`).
IDs eindeutig, z. B. `'r7a'`, `'w4c'`. Punkte: Zahl = Wert, skip/reverse/draw2 = 20, wild/wild4 = 50.

## Regeln
- 2–6 Spieler, jeder 7 Karten. Startkarte: so lange ziehen, bis eine Zahlenkarte oben liegt.
- Spielbar: gleiche Farbe (bzw. aktuelle Wunschfarbe `state.color`) oder gleicher Wert, oder wild/wild4 (immer erlaubt, keine Anfechtung).
- skip: nächster setzt aus. reverse: Richtung wechselt; bei 2 Spielern wirkt sie wie skip. draw2: nächster zieht 2 und setzt aus. wild4: nächster zieht 4 und setzt aus. Ohne Zusatzregel kein Stapeln.
- Zusatzregel Stapeln (`createGame({stackDraw:true})`, Einstellung `stackDraw`, Standard aus): Auf eine offene +2 passt +2 oder +4, auf eine offene +4 nur +4 (Farbe egal). Die Summe steht in `state.pendingDraw`. Hat der Nächste nichts zum Drauflegen, zieht er sofort alles und setzt aus; sonst kommt er dran und kann drauflegen oder per `draw` alles ziehen (danach ist sein Zug vorbei). Ist die letzte Karte eine +2/+4, zieht der Nächste die Summe ohne Stapelmöglichkeit und die Runde endet.
- Ziehen: Spieler am Zug kann statt Legen 1 Karte ziehen. Ist sie spielbar, darf er nur diese legen oder `pass`; sonst ist der Zug automatisch vorbei. (Phase `'drawn'`.)
- "Letzte Karte": Wer mit einem Zug auf 1 Karte kommt, muss die Aktion `play` mit `callLast: true` senden, sonst zieht er automatisch 2 Strafkarten (Event `penalty`).
- Nachziehstapel leer → Ablagestapel außer oberster Karte mischen.
- Runde endet, sobald jemand 0 Karten hat (Effekte wie +2 auf den Nächsten werden trotzdem ausgeführt, zählen für Punkte). Gewinner bekommt Summe der Punkte aller anderen Handkarten.

## engine.js (Exports)
```js
export const COLORS = ['red','yellow','green','blue'];
export function createDeck() -> Card[]
export function createGame({ players: [{id, name, isBot, botLevel}], seed?: number, stackDraw?: boolean }) -> State
export function isPlayable(card, topCard, color) -> boolean
export function legalActions(state, playerId) -> Action[]   // leer, wenn nicht am Zug
export function applyAction(state, playerId, action) -> { ok: boolean, error?: string, state, events: Event[] }
                       // reine Funktion: gibt NEUEN State zurück (structuredClone), alten nicht mutieren
export function viewFor(state, playerId) -> View            // geschwärzte Sicht, JSON-serialisierbar
export function cardPoints(card) -> number
```
Action: `{type:'play', cardId, chosenColor?, callLast?}` | `{type:'draw'}` | `{type:'pass'}`
(`chosenColor` Pflicht bei wild/wild4, eine aus COLORS.)

State (intern, JSON-serialisierbar, kein Function/Map): `{ players:[{id,name,isBot,botLevel,hand:Card[]}], drawPile, discard, color, current (index), direction (1|-1), phase: 'play'|'drawn'|'over', drawnCardId, stackDraw, pendingDraw, winnerId, scores:{[id]:number}, turn (Zähler), rngState, log: LogEntry[] (letzte 30) }`
LogEntry ist sprachneutral: `{ k, p }`, z. B. `{k:'play', p:{name, card:{color,value}}}`, `{k:'choose', p:{name,color}}`, `{k:'draws', p:{name}}`, `{k:'mustDraw', p:{name,count}}`, `{k:'win', p:{name,points}}`. Text erzeugt jedes Gerät selbst mit `i18n.logText(entry)` (Schlüssel `log.<k>`).
`applyAction` liefert bei Fehlern `{ok:false, code, error}`: `code` = i18n-Schlüssel `err.<code>`, `error` = deutscher Klartext.
Seedbarer PRNG (z. B. mulberry32) in `rngState`, damit Tests deterministisch sind.

View: `{ me: playerId, hand: Card[], players:[{id,name,isBot,cardCount}], topCard, color, currentPlayerId, direction, drawPileCount, phase, drawnCardId (nur wenn ich es bin, sonst null), pendingDraw, winnerId, scores, turn, log, legal: Action[] }`

Event: `{type:'play'|'draw'|'pass'|'skip'|'reverse'|'draw2'|'wild4'|'color'|'penalty'|'reshuffle'|'win', playerId, ...}` (für Animationen/Töne).

## bots.js
```js
export function chooseAction(view, level /* 'leicht'|'mittel'|'schwer' */) -> Action
```
Muss immer eine Aktion aus `view.legal` liefern (inkl. korrekter `chosenColor` und `callLast:true`, wenn die Hand danach 1 Karte hat; Bot "leicht" vergisst das in 30 % der Fälle).
leicht: zufällige legale Karte. mittel: bevorzugt Aktionskarten gegen Spieler mit wenig Karten, spart wilds, wählt häufigste Farbe der Hand. schwer: zusätzlich Blick auf Gegner mit wenigen Karten (Richtung, nächster Spieler), behält wild4 für Notfälle, Farbwechsel weg von vermuteter Farbe des Nächsten.

## net.js (PeerJS, Host ist autoritativ)
Der Host-Browser hält den echten State und schickt jedem Client nur `viewFor(...)`. Bots laufen beim Host.
```js
export function makeRoomCode() -> string          // 5 Zeichen, A–Z ohne I/O + 2–9
export async function hostRoom({ code?, iceServers?, onClientMessage(clientId, msg), onClientJoin(clientId, hello), onClientLeave(clientId) })
   -> { code, sendTo(clientId, msg), broadcast(msg), close() }
export async function joinRoom({ code, name, clientId, iceServers?, onMessage(msg), onStatus(status: 'connecting'|'connected'|'reconnecting'|'closed'|'error', info) })
   -> { send(msg), close() }
```
PeerJS-ID des Hosts: `'farbenfieber-' + code`. Öffentlicher PeerJS-Cloud-Server (Standard). ICE: Standard-STUN von Google + `stun:stun.cloudflare.com:3478`, optional eigene (z. B. TURN) aus Einstellungen.
`clientId` ist eine dauerhafte zufällige ID pro Gerät (localStorage) → Wiederverbinden nach Funkloch übernimmt den alten Platz. Client versucht automatisch neu zu verbinden (exponentiell bis 30 s). Heartbeat alle 5 s.
Nachrichten (JSON):
Client→Host: `{t:'hello', name, clientId}`, `{t:'action', action}`, `{t:'ping'}`
Host→Client: `{t:'lobby', players:[{id,name,isBot,connected}], hostName, stack}`, `{t:'view', view}`, `{t:'events', events}`, `{t:'error', code, message}` (code wird beim Empfänger übersetzt), `{t:'kicked'}`, `{t:'pong'}`, `{t:'end', result, board?}` (board: `{key, code, hostName}` für die Raumliste, nur mit Online-Bestenliste, siehe js/online.js)
Raum max. 6 Plätze (Menschen + Bots). Zusätzlich exportieren: `export function createLoopbackPair()` o. ä. NICHT nötig; aber net.js muss ohne `window.Peer` importierbar sein (Fehler erst beim Aufruf), damit Node-Tests andere Module laden können.

## storage.js
```js
export function getSettings() / saveSettings(obj)    // localStorage 'ff.settings': {playerName, clientId, githubToken, githubRepo:'Alexander10091973/farbenfieber-ergebnisse', iceServersJson, sound:true}
export function saveResultLocal(result)               // localStorage 'ff.results' (Array, max 500)
export function getLocalResults() -> Result[]
export async function uploadResult(result)            // GitHub Contents API, s. u.; Fehler -> in Warteschlange 'ff.pending', später erneut
export async function flushPending()
export async function fetchRemoteResults() -> Result[] // liest alle Dateien aus results/ (oder Monats-Dateien)
export function computeStats(results) -> [{name, games, wins, points, winRate}] sortiert nach wins
```
Result: `{ id (uuid), date (ISO), mode:'solo'|'local'|'online', players:[{name,isBot,points (Handpunkte am Ende), cards}], winner: name, winnerPoints, rounds:1, durationSec }`
GitHub: Datei pro Monat `results/YYYY-MM.json` (Array). Ablauf: GET `https://api.github.com/repos/{repo}/contents/results/YYYY-MM.json` (404 → neu), anhängen (dedupe per id), PUT mit `sha`, Base64 UTF-8-sicher. Bei 409/422 (sha-Konflikt) bis zu 3× erneut. Header `Authorization: Bearer <token>`, `Accept: application/vnd.github+json`. Nur der Host eines Online-Spiels bzw. der Solo-Spieler lädt hoch; Clients speichern nur lokal. Ohne Token: nur lokal. Token wird nie ins Repo geschrieben.

## UI (ui.js/app.js)
Bildschirme: Start (Name eingeben, Buttons "Allein gegen Bots", "Zusammen an einem Gerät", "Spiel eröffnen", "Spiel beitreten", "Bestenliste", "Einstellungen", "Regeln") ·
Solo-Setup (1–5 Bots, Stärke je Bot) ·
Ein-Gerät-Setup (2–6 Personen mit Namen, Bots optional, zusammen max. 6; Hand nach jedem Zug nach 1,5 s verdeckt, nächste Person deckt mit „Karten zeigen“ auf) · Lobby Host (Raumcode groß + teilen-Button via `navigator.share`/Link `?raum=CODE`, Spielerliste, Bots hinzufügen/entfernen bis 6, Start ab 2) ·
Beitreten (Code eingeben, Link mit `?raum=` füllt automatisch) · Spieltisch (Gegner oben im Halbkreis mit Kartenanzahl, Ablage + Nachziehstapel Mitte, eigene Hand unten scrollbar/fächerförmig, Farbwahl-Dialog, Knopf "Letzte Karte!" (toggle, setzt callLast), Hinweis wer dran ist, Richtungsanzeige, Log-Zeile) ·
Rundenende (Punkte, Nochmal, Menü) · Bestenliste (lokal + GitHub, Tabs) · Einstellungen (Name, GitHub-Token, Repo, TURN-JSON, Ton).
Touch-optimiert, Hochformat, `safe-area-inset`, keine Zoom-Gesten, große Tap-Ziele, Bot-Züge mit ~800 ms Verzögerung, kleine CSS-Animationen. WebAudio-Pieptöne optional.
`apple-mobile-web-app-capable`, `theme-color`, Manifest `display: standalone`, `start_url: './'`.
