# Farbenfieber

Das bunte Ablegespiel für Familie und Freunde: 2 bis 6 Spieler online (WLAN oder Mobilfunk) zusammen an einem Gerät oder allein gegen 1 bis 5 Bots.
Läuft als Web-App (PWA) auf iPhone (ab XS, iOS 16+) und Android, ohne App Store.

## 1. Einmalig: App ins Netz stellen (GitHub Pages)

1. Im Repo **Settings → Pages**: bei *Source* „**GitHub Actions**“ wählen.
2. GitHub Pages für private Repos gibt es nur mit GitHub Pro. Ohne Pro: **Settings → General → Danger Zone → Change visibility → Public**.
   Das ist unkritisch: Im App-Repo liegen keine Namen, Ergebnisse oder Passwörter. Die Ergebnisse liegen im separaten,
   privaten Repo `farbenfieber-ergebnisse`.
3. Unter **Actions** den Lauf „Tests und Veröffentlichung“ starten (*Run workflow*) oder einfach etwas pushen.
   Danach ist die App erreichbar unter **https://alexander10091973.github.io/farbenfieber/**

## Android-App (APK) statt Web-App

In der Web-App auf dem Startbildschirm **📲 App installieren** antippen und der Anleitung folgen (geht in jedem Android-Browser).
Direkter Download: [downloads/Farbenfieber.apk](downloads/Farbenfieber.apk) (im Repo auf die Datei tippen → „Download“/„View raw“).
Auf dem Android-Handy öffnen und installieren. Beim ersten Mal fragt Android, ob der Browser bzw. die Dateien-App
„unbekannte Apps installieren“ darf: erlauben. Die APK enthält die komplette App und braucht kein GitHub Pages.
Neu bauen: `android/build.sh` (Pakete stehen im Skript). Für Updates muss immer derselbe Signierschlüssel benutzt werden,
sonst lässt sich die neue Version nicht über die alte installieren.

## 2. Auf dem Handy installieren

- **iPhone:** Link in **Safari** öffnen → Teilen-Symbol → „**Zum Home-Bildschirm**“.
- **Android:** Link in **Chrome** öffnen → Menü ⋮ → „**App installieren**“ bzw. „Zum Startbildschirm hinzufügen“.
  Klappt das nicht: Knopf **📲 App installieren** auf dem Startbildschirm der Web-App (lädt die APK).

Updates kommen automatisch beim nächsten Öffnen mit Internet.

## 3. Spielen

- **Allein gegen Bots:** 1–5 Bots, Stärke je Bot *leicht / mittel / schwer*.
- **Zusammen an einem Gerät:** 2–6 Personen spielen reihum auf demselben Bildschirm, mit oder ohne Bots (zusammen max. 6 Plätze).
  Die Handkarten sind verdeckt, bis die nächste Person auf „Karten zeigen“ tippt. Geht ohne Internet.
- **Spiel eröffnen:** Du bekommst einen 5-stelligen Raumcode und einen Link zum Teilen (WhatsApp usw.). Du kannst Bots dazunehmen (max. 6 Plätze).
- **Spiel beitreten:** Link antippen oder Code eingeben.
- Das Handy, das das Spiel eröffnet, ist der „Tisch“: Es muss während des Spiels offen bleiben (Bildschirm bleibt an).
  Wer kurz Funkloch hat, wird automatisch wieder verbunden. Ist jemand über 30 s weg und dran, spielt ein Bot für ihn einen Zug.

Verbindung: direkt von Handy zu Handy (WebRTC), vermittelt über den kostenlosen PeerJS-Server. In seltenen Mobilfunknetzen
klappt die direkte Verbindung nicht; dann hilft ein TURN-Server, den man unter *Einstellungen → Verbindung* als JSON eintragen kann,
z. B. `[{"urls":"turn:example.com:3478","username":"…","credential":"…"}]`.

## 4. Ergebnisse zentral in GitHub speichern

Jedes Gerät speichert Ergebnisse lokal. Zusätzlich lädt das Gerät, das ein Spiel eröffnet (bzw. das Solo-Spiel spielt),
das Ergebnis in das private Repo **`Alexander10091973/farbenfieber-ergebnisse`** hoch, Datei `results/JJJJ-MM.json`.

Einrichten (nur auf deinem Handy nötig, oder auf jedem, das hochladen soll):
1. https://github.com/settings/personal-access-tokens/new öffnen (*Fine-grained token*).
2. *Repository access*: „Only select repositories“ → `farbenfieber-ergebnisse`.
3. *Permissions → Repository permissions → Contents*: **Read and write**. Ablaufdatum nach Wunsch.
4. Token kopieren, in der App unter **Einstellungen → GitHub-Token** einfügen, „Verbindung testen“.

Der Token bleibt nur auf dem Gerät gespeichert. Beim Eintragen werden auch die bisherigen Spiele dieses Geräts hochgeladen. Ohne Netz werden Ergebnisse gesammelt und später nachgeladen.
Die **Bestenliste** zeigt die lokalen Ergebnisse und (mit Token) die zentralen aus GitHub.
Lokal zählt jeder Browser und die installierte App für sich, mit getrennten Listen. Abgebrochene Runden werden nicht gespeichert.

## 5. Raumliste und Gesamtliste (Firebase, noch nicht eingeschaltet)

Solange `DB_URL` in `js/online.js` leer ist, bleibt alles wie in Abschnitt 4. Mit eingetragener Adresse einer
Firebase Realtime Database (kostenloser Tarif Spark) gibt es in der Bestenliste zwei weitere Reiter:
- **Räume**: Ergebnisse der Räume, in denen dieses Gerät mitgespielt hat. Der Host würfelt dafür einen geheimen Schlüssel
  und schickt ihn nach jeder Runde an die Mitspieler; ohne Schlüssel ist nichts lesbar.
- **Gesamt**: nur Ergebnisse, die der Host veröffentlicht hat (von Haus aus nichts). Zurückziehen können alle aus dem Raum.

Einschalten: Datenbank anlegen, `database.rules.json` unter *Regeln* einfügen, Adresse in `DB_URL` eintragen, neue Version veröffentlichen.
Die Adresse ist kein Geheimnis, den Schutz übernehmen die Regeln. Test der Regeln: siehe `tests/online.test.mjs`.

Grenzen: Es gibt keine Anmeldung. Wer die Technik kennt, könnte erfundene Ergebnisse in die Gesamtliste schreiben,
fremde Raumlisten aber weder lesen noch ändern.

## Sprache / Language / Lingua

Deutsch, English, Italiano: oben rechts auf dem Startbildschirm (**DE | EN | IT**), unter *Einstellungen → Sprache*
oder im Spiel über den Knopf neben dem Ton-Symbol. Beim ersten Start wird die Sprache des Handys genommen
(Englisch/Italienisch, sonst Deutsch). In Online-Spielen sieht jedes Gerät alles in **seiner eigenen** Sprache,
auch wenn die Mitspieler eine andere eingestellt haben.

**Neue Sprache hinzufügen** (alle Texte stehen in `js/i18n.js`):
1. Den Block `const de = { ... };` kopieren, z. B. in `const fr = { ... };` umbenennen und alle Texte übersetzen
   (`_name` = Name der Sprache, `_locale` z. B. `'fr-FR'`). Platzhalter wie `{name}`, `{count}` unverändert lassen,
   `<b>` in den Regeltexten darf bleiben.
2. In `export const DICTS = { de, en, it };` den neuen Code eintragen, z. B. `{ de, en, it, fr }`.
3. `node --test tests/*.test.mjs` ausführen: Der Test meldet fehlende Schlüssel und falsche Platzhalter.
Fehlt ein Text trotzdem, wird automatisch der deutsche angezeigt. Danach in `sw.js` die Cache-Version erhöhen.

## Regeln (kurz)

Gleiche Farbe oder gleiches Symbol ablegen. ⊘ Aussetzen, ⇄ Richtungswechsel, +2 (nächster zieht 2 und setzt aus),
Farbwahl, +4 Farbwahl. Wer nicht kann, zieht eine Karte und darf sie sofort legen, wenn sie passt.
Wer seine vorletzte Karte ablegt, drückt vorher „**Letzte Karte!**“, sonst gibt es 2 Strafkarten. Wer zuerst keine Karten mehr hat, gewinnt
und bekommt die Punkte der anderen Handkarten (Zahl = Wert, Aktionskarte 20, Farbwahl 50).

**Zusatzregel „+2 und +4 stapeln“** (Schalter vor dem Spielstart, Standard aus): Auf +2 darf man +2 oder +4 legen,
auf +4 nur +4. Die Karten addieren sich (4, 6, 8 …), wer nicht drauflegt, zieht alle und setzt aus.
Bei Online-Spielen entscheidet, wer das Spiel eröffnet.

## Entwicklung

Kein Build-Schritt, reines HTML/CSS/JS. Lokal starten: `python3 -m http.server` und http://localhost:8000 öffnen.
Neue Version: Nummer in `js/version.js` und `android/AndroidManifest.xml` (dort auch `versionCode`) sowie Cache-Name in `sw.js` erhöhen.
Tests: `node --test tests/*.test.mjs`. Aufbau siehe `docs/SPEC.md`.
