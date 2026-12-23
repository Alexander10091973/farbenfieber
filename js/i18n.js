// Farbenfieber – Übersetzungen (Deutsch, English, Italiano). Keine DOM-Pflicht, in Node testbar.
//
// Neue Sprache hinzufügen:
//   1. Den Block `de: { ... }` unten kopieren, Schlüssel z. B. `fr` nennen und alle Texte übersetzen.
//      Platzhalter wie {name} oder {count} unverändert lassen.
//   2. Den Code in LANGS eintragen (Reihenfolge = Reihenfolge der Knöpfe).
//   3. `node --test tests/*.test.mjs` prüft, dass kein Schlüssel fehlt und die Platzhalter stimmen.
// Fehlende Schlüssel fallen automatisch auf Deutsch zurück.
//
// Mehrzahl: Schlüssel mit `.one` / `.other` und tn(key, count, params) benutzen ({count} ist automatisch gesetzt).

export const DEFAULT_LANG = 'de';

const de = {
  _name: 'Deutsch',
  _locale: 'de-DE',
  loading: 'Lädt …',

  // Allgemein
  'common.back': 'Zurück',
  'common.yourName': 'Dein Name',
  'common.you': 'Du',
  'common.me': 'Ich',
  'common.bot': 'Bot',
  'common.online': 'online',
  'common.offline': 'offline',
  'common.guest': 'Gast',
  'common.someone': 'Jemand',
  'common.yes': 'Ja',
  'common.cancel': 'Abbrechen',
  'common.cards.one': '{count} Karte',
  'common.cards.other': '{count} Karten',

  // Karten und Farben
  'color.red': 'Rot',
  'color.yellow': 'Gelb',
  'color.green': 'Grün',
  'color.blue': 'Blau',
  'color.wild': 'Bunt',
  'value.skip': 'Aussetzen',
  'value.reverse': 'Richtungswechsel',
  'value.draw2': '+2',
  'value.wild': 'Farbwahl',
  'value.wild4': '+4 Farbwahl',
  'card.colored': '{color} {value}',
  'card.generic': 'Karte',
  'level.leicht': 'Leicht',
  'level.mittel': 'Mittel',
  'level.schwer': 'Schwer',

  // Start
  'start.tagline': 'Das bunte Ablegespiel',
  'start.namePlaceholder': 'z. B. Papa',
  'start.solo': 'Allein gegen Bots',
  'start.host': 'Spiel eröffnen',
  'start.join': 'Spiel beitreten',
  'start.board': 'Bestenliste',
  'start.settings': 'Einstellungen',
  'start.rules': 'Regeln',
  'start.pending.one': '{count} Ergebnis wartet auf Upload',
  'start.pending.other': '{count} Ergebnisse warten auf Upload',

  // Solo
  'solo.rename': 'Neuer Name',
  'solo.botCount': 'Anzahl Bots',
  'solo.fewer': 'Weniger',
  'solo.more': 'Mehr',
  'solo.all.leicht': 'Alle leicht',
  'solo.all.mittel': 'Alle mittel',
  'solo.all.schwer': 'Alle schwer',
  'solo.start': "Los geht's",

  // Zusatzregel Stapeln
  'stack.title': '+2 und +4 stapeln',
  'stack.help': 'Auf +2 darf man +2 oder +4 legen, auf +4 nur +4. Wer nicht drauflegt, zieht alles zusammen und setzt aus.',

  // Mehrere an einem Gerät
  'start.local': 'Zusammen an einem Gerät',
  'local.people': 'Personen an diesem Gerät',
  'local.person': 'Spieler {n}',
  'local.addPerson': 'Person hinzufügen',
  'local.bots': 'Bots',
  'local.seats': '{n} von 6 Plätzen besetzt',
  'local.howto': 'Ihr spielt reihum auf diesem Gerät. Die Handkarten bleiben verdeckt, bis die nächste Person auf „Karten zeigen“ tippt.',
  'table.local': 'Ein Gerät',
  'table.yourTurnName': '{name}, du bist dran!',
  'table.reveal': '{name}: Karten zeigen',
  'table.passTo': 'Gerät an {name} geben. Die anderen schauen kurz weg.',
  'table.covered': 'Karten verdeckt',
  'board.oneDevice': 'Ein Gerät',

  // Lobby
  'lobby.host': 'Host',
  'lobby.remove': 'Entfernen',
  'lobby.changeLevel': 'Stärke ändern',
  'lobby.roomCode': 'Raumcode',
  'lobby.room': 'Raum',
  'lobby.share': 'Teilen',
  'lobby.copyLink': 'Link kopieren',
  'lobby.copyCode': 'Code kopieren',
  'lobby.players': 'Spieler ({n}/6)',
  'lobby.addBot': 'Bot hinzufügen',
  'lobby.start': 'Spiel starten',
  'lobby.needMore': 'Zum Starten braucht es mindestens 2 Spieler: Warte, bis jemand beitritt, oder tippe auf „Bot hinzufügen“.',
  'lobby.connectingServer': 'Raum wird eingerichtet …',
  'lobby.howto': 'Mitspieler öffnen den Link oder geben den Code unter „Spiel beitreten“ ein. Funktioniert über WLAN und Mobilfunk.',
  'lobby.waitingRoom': 'Warteraum',
  'lobby.hostIs': 'Host: {name}',
  'lobby.waitForHost': 'Warte, bis der Host das Spiel startet …',
  'join.go': 'Beitreten',

  // Verbindungsstatus
  'status.starting': 'Raum wird eröffnet …',
  'status.open': 'Raum offen – warte auf Mitspieler',
  'status.connecting': 'Verbinde …',
  'status.connected': 'Verbunden',
  'status.reconnecting': 'Verbindung wird wiederhergestellt …',
  'status.closed': 'Verbindung beendet',
  'status.error': 'Verbindungsfehler',
  'banner.signalLost': 'Verbindung zum Vermittlungsserver unterbrochen – verbinde neu …',
  'banner.reconnecting': 'Verbindung unterbrochen – verbinde neu …',

  // Spieltisch
  'table.lastBadge': 'Letzte!',
  'table.youWon': 'Du hast gewonnen!',
  'table.playerWon': '{name} hat gewonnen!',
  'table.roundOver': 'Runde beendet',
  'table.drawnHint': 'Gezogene Karte legen oder behalten',
  'table.yourTurn': 'Du bist dran!',
  'table.othersTurn': '{name} ist dran …',
  'table.menu': 'Menü',
  'table.sound': 'Ton',
  'table.drawCard': 'Karte ziehen',
  'table.drawPending.one': '{count} Karte ziehen',
  'table.drawPending.other': '{count} Karten ziehen',
  'table.stackHint': 'Drauflegen oder {count} Karten ziehen',
  'table.direction': 'Spielrichtung',
  'table.cw': 'im Uhrzeigersinn',
  'table.ccw': 'gegen den Uhrzeigersinn',
  'table.keep': 'Behalten',
  'table.lastCard': 'Letzte Karte!',
  'table.solo': 'Solo-Spiel',
  'table.room': 'Raum {code}',
  'table.round': 'Runde {n}',
  'picker.title': 'Welche Farbe?',

  // Spielprotokoll (Engine-Log, siehe engine.js)
  'log.start': 'Neue Runde! Startkarte: {card}',
  'log.begins': '{name} beginnt',
  'log.reshuffle': 'Ablagestapel wird neu gemischt',
  'log.cantDraw': '{name} kann nicht ziehen – Stapel leer',
  'log.draws': '{name} zieht eine Karte',
  'log.pass': '{name} passt',
  'log.play': '{name} legt {card}',
  'log.choose': '{name} wählt {color}',
  'log.callLast': '{name} ruft: Letzte Karte!',
  'log.forgotLast': '{name} hat „Letzte Karte“ vergessen und zieht {count} Strafkarten',
  'log.skipped': '{name} setzt aus',
  'log.reverse': 'Richtungswechsel',
  'log.mustDraw': '{name} muss {count} ziehen und setzt aus',
  'log.win': '{name} gewinnt die Runde mit {points} Punkten!',
  'log.autoPlayed': '({name} ist offline – automatisch gespielt)',

  // Ereignis-Meldungen
  'ev.youSkipped': 'Du musst aussetzen!',
  'ev.skipped': '{name} setzt aus',
  'ev.reverse': 'Richtungswechsel!',
  'ev.youDraw.one': 'Du musst {count} Karte ziehen!',
  'ev.youDraw.other': 'Du musst {count} Karten ziehen!',
  'ev.draws.one': '{name} zieht {count} Karte',
  'ev.draws.other': '{name} zieht {count} Karten',
  'ev.color': '{name} wünscht sich {color}',
  'ev.youPenalty.one': '„Letzte Karte“ vergessen – {count} Strafkarte!',
  'ev.youPenalty.other': '„Letzte Karte“ vergessen – {count} Strafkarten!',
  'ev.penalty.one': '{name} hat „Letzte Karte“ vergessen – {count} Strafkarte!',
  'ev.penalty.other': '{name} hat „Letzte Karte“ vergessen – {count} Strafkarten!',

  // Rundenende
  'end.winner': '{name} gewinnt!',
  'end.points': '+{points} Punkte',
  'end.explain': 'Punkte = Wert der Handkarten. Der Gewinner bekommt die Summe aller anderen.',
  'end.again': 'Nochmal',
  'end.waitHost': 'Warte auf Host …',
  'end.menu': 'Menü',
  'end.noteUploading': 'Ergebnis lokal gespeichert, Upload zu GitHub läuft.',
  'end.noteLocalOnly': 'Ergebnis lokal gespeichert. Für die gemeinsame Bestenliste in den Einstellungen einen GitHub-Token eintragen.',
  'end.noteClient': 'Ergebnis lokal gespeichert. Der Host startet die nächste Runde.',

  // Bestenliste
  'board.loading': 'Lade Ergebnisse von GitHub …',
  'board.empty': 'Noch keine Ergebnisse.',
  'board.name': 'Name',
  'board.games': 'Spiele',
  'board.wins': 'Siege',
  'board.points': 'Punkte',
  'board.rate': 'Quote',
  'board.recent': 'Letzte Spiele',
  'board.online': 'Online',
  'board.solo': 'Solo',
  'board.local': 'Lokal',
  'board.reload': 'Neu laden',
  'board.noToken': 'Kein GitHub-Token eingetragen. Trage in den Einstellungen einen Token ein, um die gemeinsame Bestenliste zu sehen.',
  'board.loadFailed': 'Laden fehlgeschlagen',

  // Einstellungen
  'settings.language': 'Sprache',
  'settings.sound': 'Töne an',
  'settings.githubTitle': 'Ergebnisse auf GitHub',
  'settings.token': 'GitHub-Token',
  'settings.tokenHelp': 'Fine-grained Token mit Contents: Read and write nur für das Ergebnis-Repo. Der Token bleibt nur auf diesem Gerät.',
  'settings.repo': 'Repository (besitzer/name)',
  'settings.test': 'Verbindung testen',
  'settings.testing': 'Teste …',
  'settings.connTitle': 'Verbindung (fortgeschritten)',
  'settings.ice': 'Eigene ICE/TURN-Server (JSON)',
  'settings.iceHelp': 'Nur nötig, wenn Verbindungen über Mobilfunk scheitern. Leer lassen = Standard-STUN.',
  'settings.save': 'Speichern',

  // Regeln (dürfen <b> enthalten)
  'rules.goalTitle': 'Ziel',
  'rules.goal': 'Als Erste(r) alle Handkarten loswerden. 2–6 Spieler, jeder bekommt 7 Karten.',
  'rules.playTitle': 'Legen',
  'rules.play1': 'Lege eine Karte mit <b>gleicher Farbe</b> oder <b>gleichem Wert/Symbol</b> wie die oberste Karte.',
  'rules.play2': 'Farbwahl-Karten (Farbrad) gehen immer – danach wählst du die neue Farbe.',
  'rules.play3': 'Kannst oder willst du nicht legen, tippe auf den Nachziehstapel. Passt die gezogene Karte, darfst du sie legen oder <b>behalten</b>.',
  'rules.actionsTitle': 'Aktionskarten',
  'rules.skip': '<b>⊘ Aussetzen:</b> Der Nächste setzt aus.',
  'rules.reverse': '<b>⇄ Richtungswechsel:</b> Die Spielrichtung dreht sich (bei 2 Spielern wie Aussetzen).',
  'rules.draw2': '<b>+2:</b> Der Nächste zieht 2 Karten und setzt aus.',
  'rules.wild': '<b>Farbrad:</b> Du wählst die Farbe.',
  'rules.wild4': '<b>+4 Farbrad:</b> Du wählst die Farbe, der Nächste zieht 4 und setzt aus.',
  'rules.stack': '<b>Stapeln (Zusatzregel, vor dem Spiel einschaltbar):</b> Liegt eine +2 für dich, darfst du eine +2 oder +4 drauflegen, auf eine +4 nur eine +4. Dann trifft es den Nächsten mit allen Karten zusammen (4, 6, 8 …). Wer nicht drauflegt, zieht alle und setzt aus. Ohne diese Regel wird nicht gestapelt.',
  'rules.last': 'Bevor du deine vorletzte Karte legst, tippe auf <b>„Letzte Karte!“</b>. Vergisst du das, ziehst du 2 Strafkarten.',
  'rules.pointsTitle': 'Punkte',
  'rules.points': 'Wer zuerst keine Karten mehr hat, gewinnt die Runde und bekommt die Punkte aller Karten, die die anderen noch auf der Hand haben: Zahlen = Augenwert, Aktionskarten = 20, Farbrad-Karten = 50.',

  // Bestätigungen und Hinweise
  'confirm.closeRoom': 'Raum schließen? Alle Mitspieler werden getrennt.',
  'confirm.leaveGame': 'Spiel wirklich verlassen?',
  'confirm.leaveRoom': 'Raum verlassen?',
  'confirm.leave': 'Verlassen',
  'confirm.stay': 'Weiterspielen',
  'toast.uploadOk': 'Ergebnis bei GitHub gespeichert',
  'toast.uploadFailed': 'GitHub-Upload fehlgeschlagen – wird später erneut versucht',
  'toast.back': '{name} ist wieder da',
  'toast.joined': '{name} ist beigetreten',
  'toast.offline': '{name} ist offline',
  'toast.linkCopied': 'Link kopiert',
  'toast.codeCopied': 'Code kopiert',
  'toast.lastArmed': '„Letzte Karte!“ wird beim nächsten Legen gerufen',
  'toast.saved': 'Gespeichert',
  'share.text': 'Spiel Farbenfieber mit mir! Raumcode: {code}',

  // Fehler (Spielregeln, engine.js)
  'err.generic': 'Fehler',
  'err.noGame': 'Kein laufendes Spiel',
  'err.roundOver': 'Die Runde ist vorbei',
  'err.unknownPlayer': 'Unbekannter Spieler',
  'err.notYourTurn': 'Du bist nicht am Zug',
  'err.invalidAction': 'Ungültige Aktion',
  'err.alreadyDrawn': 'Du hast schon gezogen – lege die Karte oder passe',
  'err.passOnlyAfterDraw': 'Passen geht nur nach dem Ziehen',
  'err.unknownAction': 'Unbekannte Aktion',
  'err.notInHand': 'Diese Karte hast du nicht',
  'err.onlyDrawnCard': 'Nur die gezogene Karte darf gelegt werden',
  'err.cardDoesNotFit': 'Diese Karte passt nicht',
  'err.stackOrDraw': 'Jetzt geht nur eine passende +2 oder +4, sonst musst du ziehen',
  'err.chooseColor': 'Bitte eine Farbe wählen',
  // Fehler (Oberfläche)
  'err.notAllowed': 'Nicht erlaubt',
  'err.notYourTurnYet': 'Du bist noch nicht dran',
  'err.drawnKeep': 'Gezogene Karte legen oder „Behalten“ tippen',
  'err.cantDraw': 'Ziehen nicht möglich',
  'err.sendFailed': 'Senden fehlgeschlagen',
  'err.nameFirst': 'Bitte gib zuerst deinen Namen ein',
  'err.nameMissing': 'Bitte gib deinen Namen ein.',
  'err.codeLength': 'Der Raumcode hat 5 Zeichen.',
  'err.connectFailed': 'Verbindung fehlgeschlagen',
  'err.hostFailed': 'Raum konnte nicht eröffnet werden',
  'err.gameRunning': 'Das Spiel läuft bereits. Bitte nach der Runde erneut beitreten.',
  'err.roomFull': 'Der Raum ist voll (max. 6 Plätze).',
  'err.hostClosed': 'Der Host hat den Raum geschlossen.',
  'err.kicked': 'Du wurdest aus dem Raum entfernt.',
  'err.minPlayers': 'Mindestens 2 Spieler nötig',
  'err.iceInvalid': 'TURN/ICE-JSON ist ungültig',
  // Fehler (Verbindung, net.js)
  'err.no-peerjs': 'PeerJS ist nicht geladen – Online-Spiel nicht möglich',
  'err.browser-incompatible': 'Dieser Browser unterstützt kein WebRTC',
  'err.unavailable-id': 'Raumcode ist schon vergeben',
  'err.peer-unavailable': 'Raum nicht gefunden (Code prüfen, Host noch online?)',
  'err.invalid-id': 'Ungültiger Raumcode',
  'err.network': 'Keine Verbindung zum Vermittlungsserver',
  'err.server-error': 'Vermittlungsserver nicht erreichbar',
  'err.socket-error': 'Verbindungsfehler zum Vermittlungsserver',
  'err.socket-closed': 'Verbindung zum Vermittlungsserver getrennt',
  'err.ssl-unavailable': 'Sichere Verbindung nicht verfügbar',
  'err.webrtc': 'WebRTC-Fehler',
  'err.disconnected': 'Vom Vermittlungsserver getrennt',
  'err.timeout': 'Zeitüberschreitung beim Verbinden',
  'err.signal-timeout': 'Zeitüberschreitung beim Vermittlungsserver',
  // Fehler/Meldungen (GitHub, storage.js)
  'err.gh.repoInvalid': 'Repo-Angabe ungültig (Format: besitzer/repo)',
  'err.gh.offline': 'Keine Verbindung zu GitHub',
  'err.gh.tokenInvalid': 'Token ungültig',
  'err.gh.rateLimit': 'GitHub-Limit erreicht, bitte später erneut versuchen',
  'err.gh.noPermission': 'Keine Berechtigung (Token braucht Schreibrecht „Contents“ für das Repo)',
  'err.gh.repoNotFound': 'Repo nicht gefunden',
  'err.gh.error': 'GitHub-Fehler {status}{detail}',
  'err.gh.noResult': 'Kein Ergebnis',
  'err.gh.noTokenLocal': 'Kein GitHub-Token – nur lokal gespeichert',
  'err.gh.saved': 'Ergebnis bei GitHub gespeichert',
  'err.gh.uploadFailed': 'Upload fehlgeschlagen',
  'err.gh.noToken': 'Kein Token eingetragen',
  'err.gh.noWrite': 'Keine Berechtigung (Token darf nicht schreiben)',
  'err.gh.ok': 'Verbindung OK: {repo}',
  'err.gh.okPlain': 'Verbindung OK',
};

const en = {
  _name: 'English',
  _locale: 'en-GB',
  loading: 'Loading …',

  'common.back': 'Back',
  'common.yourName': 'Your name',
  'common.you': 'You',
  'common.me': 'Me',
  'common.bot': 'Bot',
  'common.online': 'online',
  'common.offline': 'offline',
  'common.guest': 'Guest',
  'common.someone': 'Someone',
  'common.yes': 'Yes',
  'common.cancel': 'Cancel',
  'common.cards.one': '{count} card',
  'common.cards.other': '{count} cards',

  'color.red': 'Red',
  'color.yellow': 'Yellow',
  'color.green': 'Green',
  'color.blue': 'Blue',
  'color.wild': 'Multicolour',
  'value.skip': 'Skip',
  'value.reverse': 'Reverse',
  'value.draw2': '+2',
  'value.wild': 'Colour Pick',
  'value.wild4': '+4 Colour Pick',
  'card.colored': '{color} {value}',
  'card.generic': 'Card',
  'level.leicht': 'Easy',
  'level.mittel': 'Medium',
  'level.schwer': 'Hard',

  'start.tagline': 'The colourful card-shedding game',
  'start.namePlaceholder': 'e.g. Dad',
  'start.solo': 'Play against bots',
  'start.host': 'Host a game',
  'start.join': 'Join a game',
  'start.board': 'Leaderboard',
  'start.settings': 'Settings',
  'start.rules': 'Rules',
  'start.pending.one': '{count} result waiting to upload',
  'start.pending.other': '{count} results waiting to upload',

  'solo.rename': 'New name',
  'solo.botCount': 'Number of bots',
  'solo.fewer': 'Fewer',
  'solo.more': 'More',
  'solo.all.leicht': 'All easy',
  'solo.all.mittel': 'All medium',
  'solo.all.schwer': 'All hard',
  'solo.start': "Let's go",

  // Zusatzregel Stapeln
  'stack.title': 'Stack +2 and +4',
  'stack.help': 'You can put +2 or +4 on a +2, but only +4 on a +4. Whoever doesn’t add one draws the whole total and misses a turn.',

  // Mehrere an einem Gerät
  'start.local': 'Together on one device',
  'local.people': 'People on this device',
  'local.person': 'Player {n}',
  'local.addPerson': 'Add person',
  'local.bots': 'Bots',
  'local.seats': '{n} of 6 seats taken',
  'local.howto': 'You take turns on this device. Cards stay hidden until the next person taps “Show cards”.',
  'table.local': 'One device',
  'table.yourTurnName': "{name}, it's your turn!",
  'table.reveal': '{name}: show cards',
  'table.passTo': 'Pass the device to {name}. Everyone else, look away.',
  'table.covered': 'Cards hidden',
  'board.oneDevice': 'One device',

  'lobby.host': 'Host',
  'lobby.remove': 'Remove',
  'lobby.changeLevel': 'Change difficulty',
  'lobby.roomCode': 'Room code',
  'lobby.room': 'Room',
  'lobby.share': 'Share',
  'lobby.copyLink': 'Copy link',
  'lobby.copyCode': 'Copy code',
  'lobby.players': 'Players ({n}/6)',
  'lobby.addBot': 'Add bot',
  'lobby.start': 'Start game',
  'lobby.needMore': 'You need at least 2 players to start: wait for someone to join, or tap “Add bot”.',
  'lobby.connectingServer': 'Setting up the room …',
  'lobby.howto': 'Other players open the link or enter the code under “Join a game”. Works over Wi-Fi and mobile data.',
  'lobby.waitingRoom': 'Waiting room',
  'lobby.hostIs': 'Host: {name}',
  'lobby.waitForHost': 'Waiting for the host to start the game …',
  'join.go': 'Join',

  'status.starting': 'Opening room …',
  'status.open': 'Room open – waiting for players',
  'status.connecting': 'Connecting …',
  'status.connected': 'Connected',
  'status.reconnecting': 'Reconnecting …',
  'status.closed': 'Connection closed',
  'status.error': 'Connection error',
  'banner.signalLost': 'Lost connection to the matchmaking server – reconnecting …',
  'banner.reconnecting': 'Connection lost – reconnecting …',

  'table.lastBadge': 'Last!',
  'table.youWon': 'You won!',
  'table.playerWon': '{name} won!',
  'table.roundOver': 'Round over',
  'table.drawnHint': 'Play the card you drew or keep it',
  'table.yourTurn': "It's your turn!",
  'table.othersTurn': "It's {name}'s turn …",
  'table.menu': 'Menu',
  'table.sound': 'Sound',
  'table.drawCard': 'Draw a card',
  'table.drawPending.one': 'Draw {count} card',
  'table.drawPending.other': 'Draw {count} cards',
  'table.stackHint': 'Add a card or draw {count}',
  'table.direction': 'Direction of play',
  'table.cw': 'clockwise',
  'table.ccw': 'anticlockwise',
  'table.keep': 'Keep',
  'table.lastCard': 'Last card!',
  'table.solo': 'Solo game',
  'table.room': 'Room {code}',
  'table.round': 'Round {n}',
  'picker.title': 'Which colour?',

  'log.start': 'New round! First card: {card}',
  'log.begins': '{name} goes first',
  'log.reshuffle': 'Shuffling the discard pile into a new deck',
  'log.cantDraw': "{name} can't draw – the deck is empty",
  'log.draws': '{name} draws a card',
  'log.pass': '{name} passes',
  'log.play': '{name} plays {card}',
  'log.choose': '{name} picks {color}',
  'log.callLast': '{name} calls: Last card!',
  'log.forgotLast': '{name} forgot to call “Last card” and draws {count} penalty cards',
  'log.skipped': '{name} misses a turn',
  'log.reverse': 'Direction reversed',
  'log.mustDraw': '{name} draws {count} and misses a turn',
  'log.win': '{name} wins the round with {points} points!',
  'log.autoPlayed': '({name} is offline – played automatically)',

  'ev.youSkipped': 'You miss a turn!',
  'ev.skipped': '{name} misses a turn',
  'ev.reverse': 'Direction reversed!',
  'ev.youDraw.one': 'You have to draw {count} card!',
  'ev.youDraw.other': 'You have to draw {count} cards!',
  'ev.draws.one': '{name} draws {count} card',
  'ev.draws.other': '{name} draws {count} cards',
  'ev.color': '{name} wants {color}',
  'ev.youPenalty.one': 'Forgot “Last card” – {count} penalty card!',
  'ev.youPenalty.other': 'Forgot “Last card” – {count} penalty cards!',
  'ev.penalty.one': '{name} forgot “Last card” – {count} penalty card!',
  'ev.penalty.other': '{name} forgot “Last card” – {count} penalty cards!',

  'end.winner': '{name} wins!',
  'end.points': '+{points} points',
  'end.explain': 'Points = value of the cards left in hand. The winner gets everyone else’s total.',
  'end.again': 'Play again',
  'end.waitHost': 'Waiting for host …',
  'end.menu': 'Menu',
  'end.noteUploading': 'Result saved on this device, uploading to GitHub.',
  'end.noteLocalOnly': 'Result saved on this device. To share a leaderboard, add a GitHub token in Settings.',
  'end.noteClient': 'Result saved on this device. The host will start the next round.',

  'board.loading': 'Loading results from GitHub …',
  'board.empty': 'No results yet.',
  'board.name': 'Name',
  'board.games': 'Games',
  'board.wins': 'Wins',
  'board.points': 'Points',
  'board.rate': 'Win %',
  'board.recent': 'Recent games',
  'board.online': 'Online',
  'board.solo': 'Solo',
  'board.local': 'This device',
  'board.reload': 'Reload',
  'board.noToken': 'No GitHub token set. Add a token in Settings to see the shared leaderboard.',
  'board.loadFailed': 'Loading failed',

  'settings.language': 'Language',
  'settings.sound': 'Sound on',
  'settings.githubTitle': 'Results on GitHub',
  'settings.token': 'GitHub token',
  'settings.tokenHelp': 'Fine-grained token with Contents: Read and write, only for the results repo. The token stays on this device.',
  'settings.repo': 'Repository (owner/name)',
  'settings.test': 'Test connection',
  'settings.testing': 'Testing …',
  'settings.connTitle': 'Connection (advanced)',
  'settings.ice': 'Custom ICE/TURN servers (JSON)',
  'settings.iceHelp': 'Only needed if connections over mobile data fail. Leave empty to use the default STUN servers.',
  'settings.save': 'Save',

  'rules.goalTitle': 'Goal',
  'rules.goal': 'Be the first to get rid of all your cards. 2–6 players, everyone gets 7 cards.',
  'rules.playTitle': 'Playing cards',
  'rules.play1': 'Play a card with the <b>same colour</b> or the <b>same number/symbol</b> as the top card.',
  'rules.play2': 'Colour Pick cards (colour wheel) can always be played – then you choose the new colour.',
  'rules.play3': 'If you can’t or don’t want to play, tap the draw pile. If the card you draw fits, you may play it or <b>keep</b> it.',
  'rules.actionsTitle': 'Action cards',
  'rules.skip': '<b>⊘ Skip:</b> The next player misses a turn.',
  'rules.reverse': '<b>⇄ Reverse:</b> The direction of play changes (with 2 players it works like Skip).',
  'rules.draw2': '<b>+2:</b> The next player draws 2 cards and misses a turn.',
  'rules.wild': '<b>Colour wheel:</b> You choose the colour.',
  'rules.wild4': '<b>+4 colour wheel:</b> You choose the colour, the next player draws 4 and misses a turn.',
  'rules.stack': '<b>Stacking (optional rule, switch it on before the game):</b> If a +2 is aimed at you, you can put a +2 or +4 on it; on a +4 only another +4. The next player then faces the whole total (4, 6, 8 …). Whoever doesn’t add a card draws them all and misses a turn. Without this rule there is no stacking.',
  'rules.last': 'Before you play your second-to-last card, tap <b>“Last card!”</b>. If you forget, you draw 2 penalty cards.',
  'rules.pointsTitle': 'Points',
  'rules.points': 'The first player with no cards left wins the round and scores the points of all cards still in the other players’ hands: numbers = face value, action cards = 20, colour wheel cards = 50.',

  'confirm.closeRoom': 'Close the room? All players will be disconnected.',
  'confirm.leaveGame': 'Really leave the game?',
  'confirm.leaveRoom': 'Leave the room?',
  'confirm.leave': 'Leave',
  'confirm.stay': 'Keep playing',
  'toast.uploadOk': 'Result saved to GitHub',
  'toast.uploadFailed': 'GitHub upload failed – will try again later',
  'toast.back': '{name} is back',
  'toast.joined': '{name} joined',
  'toast.offline': '{name} is offline',
  'toast.linkCopied': 'Link copied',
  'toast.codeCopied': 'Code copied',
  'toast.lastArmed': '“Last card!” will be called with your next card',
  'toast.saved': 'Saved',
  'share.text': 'Play Farbenfieber with me! Room code: {code}',

  'err.generic': 'Error',
  'err.noGame': 'No game in progress',
  'err.roundOver': 'The round is over',
  'err.unknownPlayer': 'Unknown player',
  'err.notYourTurn': "It's not your turn",
  'err.invalidAction': 'Invalid move',
  'err.alreadyDrawn': 'You already drew – play the card or pass',
  'err.passOnlyAfterDraw': 'You can only pass after drawing',
  'err.unknownAction': 'Unknown move',
  'err.notInHand': "You don't have that card",
  'err.onlyDrawnCard': 'You can only play the card you just drew',
  'err.cardDoesNotFit': "That card doesn't fit",
  'err.stackOrDraw': 'Only a matching +2 or +4 works now, otherwise you have to draw',
  'err.chooseColor': 'Please choose a colour',
  'err.notAllowed': 'Not allowed',
  'err.notYourTurnYet': "It's not your turn yet",
  'err.drawnKeep': 'Play the card you drew or tap “Keep”',
  'err.cantDraw': "You can't draw right now",
  'err.sendFailed': 'Sending failed',
  'err.nameFirst': 'Please enter your name first',
  'err.nameMissing': 'Please enter your name.',
  'err.codeLength': 'The room code has 5 characters.',
  'err.connectFailed': 'Connection failed',
  'err.hostFailed': 'Could not open the room',
  'err.gameRunning': 'The game has already started. Please join again after the round.',
  'err.roomFull': 'The room is full (max. 6 seats).',
  'err.hostClosed': 'The host closed the room.',
  'err.kicked': 'You were removed from the room.',
  'err.minPlayers': 'At least 2 players needed',
  'err.iceInvalid': 'The TURN/ICE JSON is not valid',
  'err.no-peerjs': 'PeerJS is not loaded – online play is not possible',
  'err.browser-incompatible': "This browser doesn't support WebRTC",
  'err.unavailable-id': 'This room code is already taken',
  'err.peer-unavailable': 'Room not found (check the code – is the host still online?)',
  'err.invalid-id': 'Invalid room code',
  'err.network': 'No connection to the matchmaking server',
  'err.server-error': 'Matchmaking server unreachable',
  'err.socket-error': 'Connection error with the matchmaking server',
  'err.socket-closed': 'Disconnected from the matchmaking server',
  'err.ssl-unavailable': 'Secure connection not available',
  'err.webrtc': 'WebRTC error',
  'err.disconnected': 'Disconnected from the matchmaking server',
  'err.timeout': 'Connection timed out',
  'err.signal-timeout': 'The matchmaking server timed out',
  'err.gh.repoInvalid': 'Invalid repo (format: owner/repo)',
  'err.gh.offline': 'No connection to GitHub',
  'err.gh.tokenInvalid': 'Invalid token',
  'err.gh.rateLimit': 'GitHub limit reached, please try again later',
  'err.gh.noPermission': 'No permission (the token needs “Contents” write access for the repo)',
  'err.gh.repoNotFound': 'Repo not found',
  'err.gh.error': 'GitHub error {status}{detail}',
  'err.gh.noResult': 'No result',
  'err.gh.noTokenLocal': 'No GitHub token – saved on this device only',
  'err.gh.saved': 'Result saved to GitHub',
  'err.gh.uploadFailed': 'Upload failed',
  'err.gh.noToken': 'No token entered',
  'err.gh.noWrite': 'No permission (the token cannot write)',
  'err.gh.ok': 'Connection OK: {repo}',
  'err.gh.okPlain': 'Connection OK',
};

const it = {
  _name: 'Italiano',
  _locale: 'it-IT',
  loading: 'Caricamento …',

  'common.back': 'Indietro',
  'common.yourName': 'Il tuo nome',
  'common.you': 'Tu',
  'common.me': 'Io',
  'common.bot': 'Bot',
  'common.online': 'online',
  'common.offline': 'offline',
  'common.guest': 'Ospite',
  'common.someone': 'Qualcuno',
  'common.yes': 'Sì',
  'common.cancel': 'Annulla',
  'common.cards.one': '{count} carta',
  'common.cards.other': '{count} carte',

  'color.red': 'Rosso',
  'color.yellow': 'Giallo',
  'color.green': 'Verde',
  'color.blue': 'Blu',
  'color.wild': 'Multicolore',
  'value.skip': 'Salta turno',
  'value.reverse': 'Cambio giro',
  'value.draw2': '+2',
  'value.wild': 'Cambia colore',
  'value.wild4': '+4 Cambia colore',
  'card.colored': '{value} {color}',
  'card.generic': 'Carta',
  'level.leicht': 'Facile',
  'level.mittel': 'Medio',
  'level.schwer': 'Difficile',

  'start.tagline': 'Il coloratissimo gioco di carte',
  'start.namePlaceholder': 'es. Papà',
  'start.solo': 'Gioca contro i bot',
  'start.host': 'Crea una partita',
  'start.join': 'Unisciti a una partita',
  'start.board': 'Classifica',
  'start.settings': 'Impostazioni',
  'start.rules': 'Regole',
  'start.pending.one': '{count} risultato in attesa di caricamento',
  'start.pending.other': '{count} risultati in attesa di caricamento',

  'solo.rename': 'Nuovo nome',
  'solo.botCount': 'Numero di bot',
  'solo.fewer': 'Meno',
  'solo.more': 'Di più',
  'solo.all.leicht': 'Tutti facili',
  'solo.all.mittel': 'Tutti medi',
  'solo.all.schwer': 'Tutti difficili',
  'solo.start': 'Si parte!',

  // Zusatzregel Stapeln
  'stack.title': 'Accumulare +2 e +4',
  'stack.help': 'Su un +2 si può giocare +2 o +4, su un +4 solo +4. Chi non aggiunge una carta pesca il totale e salta il turno.',

  // Mehrere an einem Gerät
  'start.local': 'Insieme su un dispositivo',
  'local.people': 'Persone su questo dispositivo',
  'local.person': 'Giocatore {n}',
  'local.addPerson': 'Aggiungi persona',
  'local.bots': 'Bot',
  'local.seats': '{n} posti su 6 occupati',
  'local.howto': 'Giocate a turno su questo dispositivo. Le carte restano coperte finché la persona successiva non tocca «Mostra carte».',
  'table.local': 'Un dispositivo',
  'table.yourTurnName': '{name}, tocca a te!',
  'table.reveal': '{name}: mostra carte',
  'table.passTo': 'Passa il dispositivo a {name}. Gli altri non guardino.',
  'table.covered': 'Carte coperte',
  'board.oneDevice': 'Un dispositivo',

  'lobby.host': 'Host',
  'lobby.remove': 'Rimuovi',
  'lobby.changeLevel': 'Cambia difficoltà',
  'lobby.roomCode': 'Codice stanza',
  'lobby.room': 'Stanza',
  'lobby.share': 'Condividi',
  'lobby.copyLink': 'Copia link',
  'lobby.copyCode': 'Copia codice',
  'lobby.players': 'Giocatori ({n}/6)',
  'lobby.addBot': 'Aggiungi bot',
  'lobby.start': 'Inizia la partita',
  'lobby.needMore': 'Per iniziare servono almeno 2 giocatori: aspetta che qualcuno entri oppure tocca “Aggiungi bot”.',
  'lobby.connectingServer': 'Preparazione della stanza …',
  'lobby.howto': 'Gli altri aprono il link oppure inseriscono il codice in «Unisciti a una partita». Funziona con Wi-Fi e rete mobile.',
  'lobby.waitingRoom': "Sala d'attesa",
  'lobby.hostIs': 'Host: {name}',
  'lobby.waitForHost': "In attesa che l'host avvii la partita …",
  'join.go': 'Entra',

  'status.starting': 'Apertura della stanza …',
  'status.open': 'Stanza aperta: in attesa di giocatori',
  'status.connecting': 'Connessione …',
  'status.connected': 'Connesso',
  'status.reconnecting': 'Riconnessione in corso …',
  'status.closed': 'Connessione chiusa',
  'status.error': 'Errore di connessione',
  'banner.signalLost': 'Connessione al server di collegamento persa: riconnessione …',
  'banner.reconnecting': 'Connessione persa: riconnessione …',

  'table.lastBadge': 'Ultima!',
  'table.youWon': 'Hai vinto!',
  'table.playerWon': '{name} ha vinto!',
  'table.roundOver': 'Round finito',
  'table.drawnHint': 'Gioca la carta pescata oppure tienila',
  'table.yourTurn': 'Tocca a te!',
  'table.othersTurn': 'Tocca a {name} …',
  'table.menu': 'Menu',
  'table.sound': 'Suono',
  'table.drawCard': 'Pesca una carta',
  'table.drawPending.one': 'Pesca {count} carta',
  'table.drawPending.other': 'Pesca {count} carte',
  'table.stackHint': 'Aggiungi una carta o pescane {count}',
  'table.direction': 'Direzione di gioco',
  'table.cw': 'in senso orario',
  'table.ccw': 'in senso antiorario',
  'table.keep': 'Tieni',
  'table.lastCard': 'Ultima carta!',
  'table.solo': 'Partita in solitario',
  'table.room': 'Stanza {code}',
  'table.round': 'Round {n}',
  'picker.title': 'Quale colore?',

  'log.start': 'Nuovo round! Carta iniziale: {card}',
  'log.begins': 'Inizia {name}',
  'log.reshuffle': 'Gli scarti vengono rimescolati',
  'log.cantDraw': '{name} non può pescare: il mazzo è vuoto',
  'log.draws': '{name} pesca una carta',
  'log.pass': '{name} passa',
  'log.play': '{name} gioca {card}',
  'log.choose': '{name} sceglie {color}',
  'log.callLast': '{name} grida: Ultima carta!',
  'log.forgotLast': '{name} ha dimenticato «Ultima carta» e pesca {count} carte di penalità',
  'log.skipped': '{name} salta il turno',
  'log.reverse': 'Cambio di direzione',
  'log.mustDraw': '{name} pesca {count} carte e salta il turno',
  'log.win': '{name} vince il round con {points} punti!',
  'log.autoPlayed': '({name} è offline: mossa automatica)',

  'ev.youSkipped': 'Salti il turno!',
  'ev.skipped': '{name} salta il turno',
  'ev.reverse': 'Cambio di direzione!',
  'ev.youDraw.one': 'Devi pescare {count} carta!',
  'ev.youDraw.other': 'Devi pescare {count} carte!',
  'ev.draws.one': '{name} pesca {count} carta',
  'ev.draws.other': '{name} pesca {count} carte',
  'ev.color': '{name} vuole il colore {color}',
  'ev.youPenalty.one': 'Hai dimenticato «Ultima carta»: {count} carta di penalità!',
  'ev.youPenalty.other': 'Hai dimenticato «Ultima carta»: {count} carte di penalità!',
  'ev.penalty.one': '{name} ha dimenticato «Ultima carta»: {count} carta di penalità!',
  'ev.penalty.other': '{name} ha dimenticato «Ultima carta»: {count} carte di penalità!',

  'end.winner': 'Vince {name}!',
  'end.points': '+{points} punti',
  'end.explain': 'Punti = valore delle carte rimaste in mano. Chi vince prende la somma di quelle degli altri.',
  'end.again': 'Ancora',
  'end.waitHost': "In attesa dell'host …",
  'end.menu': 'Menu',
  'end.noteUploading': 'Risultato salvato su questo dispositivo, caricamento su GitHub in corso.',
  'end.noteLocalOnly': 'Risultato salvato su questo dispositivo. Per una classifica condivisa inserisci un token GitHub nelle Impostazioni.',
  'end.noteClient': "Risultato salvato su questo dispositivo. L'host avvierà il prossimo round.",

  'board.loading': 'Caricamento dei risultati da GitHub …',
  'board.empty': 'Ancora nessun risultato.',
  'board.name': 'Nome',
  'board.games': 'Partite',
  'board.wins': 'Vittorie',
  'board.points': 'Punti',
  'board.rate': '% vitt.',
  'board.recent': 'Ultime partite',
  'board.online': 'Online',
  'board.solo': 'Solitario',
  'board.local': 'Questo dispositivo',
  'board.reload': 'Ricarica',
  'board.noToken': 'Nessun token GitHub inserito. Aggiungi un token nelle Impostazioni per vedere la classifica condivisa.',
  'board.loadFailed': 'Caricamento non riuscito',

  'settings.language': 'Lingua',
  'settings.sound': 'Suoni attivi',
  'settings.githubTitle': 'Risultati su GitHub',
  'settings.token': 'Token GitHub',
  'settings.tokenHelp': 'Token «fine-grained» con Contents: Read and write, solo per il repository dei risultati. Il token resta su questo dispositivo.',
  'settings.repo': 'Repository (proprietario/nome)',
  'settings.test': 'Verifica connessione',
  'settings.testing': 'Verifica in corso …',
  'settings.connTitle': 'Connessione (avanzate)',
  'settings.ice': 'Server ICE/TURN personalizzati (JSON)',
  'settings.iceHelp': 'Serve solo se la connessione con la rete mobile non funziona. Lascia vuoto per usare i server STUN predefiniti.',
  'settings.save': 'Salva',

  'rules.goalTitle': 'Obiettivo',
  'rules.goal': 'Essere i primi a liberarsi di tutte le carte. Da 2 a 6 giocatori, ognuno riceve 7 carte.',
  'rules.playTitle': 'Come si gioca',
  'rules.play1': 'Gioca una carta dello <b>stesso colore</b> o con lo <b>stesso numero/simbolo</b> della carta in cima.',
  'rules.play2': 'Le carte Cambia colore (ruota dei colori) si possono giocare sempre: poi scegli tu il nuovo colore.',
  'rules.play3': 'Se non puoi o non vuoi giocare, tocca il mazzo per pescare. Se la carta pescata va bene, puoi giocarla oppure <b>tenerla</b>.',
  'rules.actionsTitle': 'Carte azione',
  'rules.skip': '<b>⊘ Salta turno:</b> il giocatore successivo salta il turno.',
  'rules.reverse': '<b>⇄ Cambio giro:</b> la direzione di gioco si inverte (in 2 giocatori vale come Salta turno).',
  'rules.draw2': '<b>+2:</b> il giocatore successivo pesca 2 carte e salta il turno.',
  'rules.wild': '<b>Ruota dei colori:</b> scegli tu il colore.',
  'rules.wild4': '<b>+4 ruota dei colori:</b> scegli il colore, il giocatore successivo pesca 4 carte e salta il turno.',
  'rules.stack': '<b>Accumulo (regola opzionale, si attiva prima della partita):</b> se ti tocca un +2, puoi giocarci sopra un +2 o un +4; su un +4 solo un altro +4. Il totale (4, 6, 8 …) passa al giocatore successivo. Chi non aggiunge una carta le pesca tutte e salta il turno. Senza questa regola non si accumula.',
  'rules.last': 'Prima di giocare la penultima carta tocca <b>«Ultima carta!»</b>. Se te ne dimentichi, peschi 2 carte di penalità.',
  'rules.pointsTitle': 'Punti',
  'rules.points': 'Chi resta per primo senza carte vince il round e prende i punti di tutte le carte rimaste in mano agli altri: numeri = valore indicato, carte azione = 20, carte con la ruota dei colori = 50.',

  'confirm.closeRoom': 'Chiudere la stanza? Tutti i giocatori verranno disconnessi.',
  'confirm.leaveGame': 'Vuoi davvero lasciare la partita?',
  'confirm.leaveRoom': 'Lasciare la stanza?',
  'confirm.leave': 'Esci',
  'confirm.stay': 'Continua a giocare',
  'toast.uploadOk': 'Risultato salvato su GitHub',
  'toast.uploadFailed': 'Caricamento su GitHub non riuscito: riproverò più tardi',
  'toast.back': '{name} è tornato',
  'toast.joined': '{name} è entrato',
  'toast.offline': '{name} è offline',
  'toast.linkCopied': 'Link copiato',
  'toast.codeCopied': 'Codice copiato',
  'toast.lastArmed': '«Ultima carta!» verrà detto con la prossima carta',
  'toast.saved': 'Salvato',
  'share.text': 'Gioca a Farbenfieber con me! Codice stanza: {code}',

  'err.generic': 'Errore',
  'err.noGame': 'Nessuna partita in corso',
  'err.roundOver': 'Il round è finito',
  'err.unknownPlayer': 'Giocatore sconosciuto',
  'err.notYourTurn': 'Non è il tuo turno',
  'err.invalidAction': 'Mossa non valida',
  'err.alreadyDrawn': 'Hai già pescato: gioca la carta o passa',
  'err.passOnlyAfterDraw': 'Puoi passare solo dopo aver pescato',
  'err.unknownAction': 'Mossa sconosciuta',
  'err.notInHand': 'Non hai questa carta',
  'err.onlyDrawnCard': 'Puoi giocare solo la carta appena pescata',
  'err.cardDoesNotFit': 'Questa carta non va bene',
  'err.stackOrDraw': 'Adesso va bene solo un +2 o +4 adatto, altrimenti devi pescare',
  'err.chooseColor': 'Scegli un colore',
  'err.notAllowed': 'Non consentito',
  'err.notYourTurnYet': 'Non è ancora il tuo turno',
  'err.drawnKeep': 'Gioca la carta pescata oppure tocca «Tieni»',
  'err.cantDraw': 'Adesso non puoi pescare',
  'err.sendFailed': 'Invio non riuscito',
  'err.nameFirst': 'Prima inserisci il tuo nome',
  'err.nameMissing': 'Inserisci il tuo nome.',
  'err.codeLength': 'Il codice della stanza ha 5 caratteri.',
  'err.connectFailed': 'Connessione non riuscita',
  'err.hostFailed': 'Impossibile aprire la stanza',
  'err.gameRunning': 'La partita è già iniziata. Riprova a entrare dopo il round.',
  'err.roomFull': 'La stanza è piena (max. 6 posti).',
  'err.hostClosed': "L'host ha chiuso la stanza.",
  'err.kicked': 'Sei stato rimosso dalla stanza.',
  'err.minPlayers': 'Servono almeno 2 giocatori',
  'err.iceInvalid': 'Il JSON TURN/ICE non è valido',
  'err.no-peerjs': 'PeerJS non è caricato: il gioco online non è possibile',
  'err.browser-incompatible': 'Questo browser non supporta WebRTC',
  'err.unavailable-id': 'Questo codice stanza è già in uso',
  'err.peer-unavailable': "Stanza non trovata (controlla il codice: l'host è ancora online?)",
  'err.invalid-id': 'Codice stanza non valido',
  'err.network': 'Nessuna connessione al server di collegamento',
  'err.server-error': 'Server di collegamento non raggiungibile',
  'err.socket-error': 'Errore di connessione con il server di collegamento',
  'err.socket-closed': 'Connessione al server di collegamento chiusa',
  'err.ssl-unavailable': 'Connessione sicura non disponibile',
  'err.webrtc': 'Errore WebRTC',
  'err.disconnected': 'Disconnesso dal server di collegamento',
  'err.timeout': 'Tempo scaduto durante la connessione',
  'err.signal-timeout': 'Il server di collegamento non risponde',
  'err.gh.repoInvalid': 'Repository non valido (formato: proprietario/repo)',
  'err.gh.offline': 'Nessuna connessione a GitHub',
  'err.gh.tokenInvalid': 'Token non valido',
  'err.gh.rateLimit': 'Limite di GitHub raggiunto, riprova più tardi',
  'err.gh.noPermission': 'Permesso negato (il token deve poter scrivere «Contents» nel repository)',
  'err.gh.repoNotFound': 'Repository non trovato',
  'err.gh.error': 'Errore GitHub {status}{detail}',
  'err.gh.noResult': 'Nessun risultato',
  'err.gh.noTokenLocal': 'Nessun token GitHub: salvato solo su questo dispositivo',
  'err.gh.saved': 'Risultato salvato su GitHub',
  'err.gh.uploadFailed': 'Caricamento non riuscito',
  'err.gh.noToken': 'Nessun token inserito',
  'err.gh.noWrite': 'Permesso negato (il token non può scrivere)',
  'err.gh.ok': 'Connessione OK: {repo}',
  'err.gh.okPlain': 'Connessione OK',
};

export const DICTS = { de, en, it };
export const LANGS = Object.keys(DICTS);

let current = DEFAULT_LANG;

/** Sprache aus navigator.language ableiten: „en-…“ → en, „it-…“ → it, sonst de. */
export function detectLang(navLang) {
  const l = String(navLang || '').toLowerCase();
  for (const code of LANGS) if (code !== DEFAULT_LANG && l.startsWith(code)) return code;
  return DEFAULT_LANG;
}

export function getLang() { return current; }

/** Setzt die Sprache (unbekannt → Deutsch) und das lang-Attribut von <html>. Gibt die gesetzte Sprache zurück. */
export function setLang(lang) {
  current = DICTS[lang] ? lang : DEFAULT_LANG;
  try {
    if (typeof document !== 'undefined' && document.documentElement) document.documentElement.lang = current;
  } catch (e) { /* ohne DOM egal */ }
  return current;
}

export function langName(lang) { return (DICTS[lang] || de)._name; }
export function locale(lang = current) { return (DICTS[lang] || de)._locale; }

/** Gibt es den Schlüssel (in der Sprache oder als deutschen Fallback)? */
export function has(key, lang = current) {
  return (DICTS[lang] && key in DICTS[lang]) || key in de;
}

function fill(str, params) {
  if (!params) return str;
  return str.replace(/\{(\w+)\}/g, (m, k) => (params[k] != null ? String(params[k]) : m));
}

/**
 * Übersetzt `key` mit Platzhaltern {name}. Fehlt der Schlüssel, wird Deutsch genommen,
 * fehlt er auch dort, `fallback` (falls angegeben) bzw. der Schlüssel selbst.
 */
export function t(key, params = null, fallback = undefined, lang = current) {
  const d = DICTS[lang] || de;
  let str = d[key];
  if (str == null) str = de[key];
  if (str == null) return fallback !== undefined ? fallback : key;
  return fill(str, params);
}

/** Mehrzahl: nutzt `${key}.one` bei count === 1, sonst `${key}.other`; {count} ist gesetzt. */
export function tn(key, count, params = null, lang = current) {
  return t(`${key}.${count === 1 ? 'one' : 'other'}`, { ...(params || {}), count }, undefined, lang);
}

export function colorName(color, lang = current) {
  return t('color.' + color, null, String(color ?? ''), lang);
}

export function levelName(level, lang = current) {
  return t('level.' + level, null, String(level ?? ''), lang);
}

/** Kartenname, z. B. „Rot 7“ / „Red Skip“ / „7 Rosso“, „+4 Farbwahl“. */
export function cardName(card, lang = current) {
  if (!card) return '';
  const value = ['skip', 'reverse', 'draw2', 'wild', 'wild4'].includes(card.value)
    ? t('value.' + card.value, null, undefined, lang) : String(card.value);
  if (card.color === 'wild' || card.value === 'wild' || card.value === 'wild4') return value;
  return t('card.colored', { color: colorName(card.color, lang), value }, undefined, lang);
}

/**
 * Text für einen Log-Eintrag der Engine ({k, p}). Alte Text-Einträge (Strings) werden unverändert gezeigt.
 * Karten (p.card) und Farben (p.color) werden in der jeweiligen Sprache benannt.
 */
export function logText(entry, lang = current) {
  if (entry == null) return '';
  if (typeof entry === 'string') return entry;
  const p = { ...(entry.p || {}) };
  if (p.card && typeof p.card === 'object') p.card = cardName(p.card, lang);
  if (p.color) p.color = colorName(p.color, lang);
  return t('log.' + entry.k, p, String(entry.k ?? ''), lang);
}

/**
 * Meldung/Fehler anzeigen. Akzeptiert Strings (unverändert), Error-Objekte oder {code, params, message}.
 * Gesucht wird 'err.<code>', dann '<code>'; sonst die mitgelieferte message bzw. „Fehler“.
 */
export function errText(e, lang = current) {
  if (e == null || e === '') return '';
  if (typeof e === 'string') return e;
  const code = e.code;
  if (code) {
    if (has('err.' + code, lang)) return t('err.' + code, e.params, undefined, lang);
    if (has(code, lang)) return t(code, e.params, undefined, lang);
  }
  return e.message || t('err.generic', null, undefined, lang);
}

/** Statische Texte in index.html (Elemente mit data-i18n="schlüssel") übersetzen. */
export function applyStatic(root = typeof document !== 'undefined' ? document : null) {
  if (!root || typeof root.querySelectorAll !== 'function') return;
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
}
