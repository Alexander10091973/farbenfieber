# Farbenfieber: Zusammenfassung

Stand: Version 1.12, 30.12.2026

Farbenfieber ist ein buntes Kartenablegespiel für 2 bis 6 Plätze. Es läuft im Browser, als Web-App auf iPhone und Android
und als Android-App (APK), ohne App Store und ohne Anmeldung.

- Spielen: https://alexander10091973.github.io/farbenfieber/
- Android-App: [downloads/Farbenfieber.apk](../downloads/Farbenfieber.apk)

## Was die App kann

- **Allein gegen Bots:** 1 bis 5 Bots in drei Stärken.
- **Zusammen an einem Gerät:** 2 bis 6 Personen reihum, auf Wunsch mit Bots. Die Karten bleiben verdeckt, bis die nächste Person sie aufdeckt.
- **Online:** Raum eröffnen, Code oder Link verschicken, gemeinsam spielen. Freie Plätze können Bots füllen.
- **Zusatzregel:** +2 und +4 stapeln, vor dem Spiel einschaltbar.
- **Sprachen:** Deutsch, Englisch, Italienisch, Koreanisch, Chinesisch (vereinfacht). Jedes Gerät zeigt seine eigene Sprache.
- **Bestenliste:** Lokal, Räume und Gesamt (siehe unten).

## Wie die Bestenlisten funktionieren

| Reiter | Was steht drin? | Wer sieht es? |
|---|---|---|
| Lokal | alle Runden auf diesem Gerät | nur dieses Gerät |
| Räume | Online-Runden aus Räumen, in denen man mitgespielt hat | alle, die im Raum mitgespielt haben |
| Gesamt | Runden, die der Host veröffentlicht hat | alle, die Farbenfieber öffnen |

- Der Host lädt das Ergebnis nach jeder Online-Runde automatisch hoch. Ohne Netz geschieht das später.
- Veröffentlicht wird nur, wenn der Host auf „Ergebnis veröffentlichen“ tippt. Zurückziehen können es alle aus dem Raum.
- Jeder Raum hat einen geheimen, zufälligen Schlüssel (nicht der fünfstellige Raumcode). Die Mitspieler bekommen ihn mit dem
  Rundenende. Ohne ihn gibt die Datenbank die Raumergebnisse nicht heraus.
- Der Schlüssel liegt auf dem Gerät. Wer die Browserdaten oder die App löscht, sieht alte Räume dort nicht mehr.
- Eine Anmeldung gibt es nicht. Wer die Technik kennt, könnte deshalb erfundene Ergebnisse in die Gesamtliste schreiben,
  fremde Raumergebnisse aber weder lesen noch ändern.

**Datenbank:** Firebase Realtime Database im kostenlosen Tarif Spark, Standort Belgien. Grenzen im Dezember 2026: 1 GB Speicher
und 10 GB Abrufe im Monat. 10.000 Spiele brauchen geschätzt rund 10 MB. Im Tarif Spark sind keine Zahlungsdaten nötig; wäre eine
Grenze erreicht, pausieren die Online-Listen bis zum Monatsende. Supabase kam nicht infrage, weil kostenlose Projekte dort nach
einer Woche ohne Nutzung pausiert werden.

## Verlauf

| Version | Neu |
|---|---|
| 1.0 | Erste Fassung: Bots, Online-Spiel, Ergebnisse über GitHub, Android-App |
| 1.1 | Deutsch, Englisch, Italienisch |
| 1.2 | Zusammen an einem Gerät |
| 1.3 | Schriftzug mit laufendem Farbverlauf |
| 1.5 | Zusatzregel „+2 und +4 stapeln“ |
| 1.6 | Beitritt ab drei Spielern repariert |
| 1.7 | Versionsnummer sichtbar |
| 1.8 | Knopf „App installieren“ |
| 1.9 | Bestenliste: bisherige Spiele nachladen, klarere Hinweise |
| 1.10 | Raumliste und Gesamtliste mit eigener Datenbank |
| 1.11 | GitHub-Token und GitHub-Liste entfernt, Bestenlisten in den Spielregeln erklärt, diese Zusammenfassung |
| 1.12 | Koreanisch und Chinesisch (vereinfacht) |

(1.4 wurde nicht veröffentlicht.) Runden aus der früheren GitHub-Liste wurden nicht in die Datenbank übernommen. Was auf einem
Gerät gespielt wurde, steht dort weiter unter „Lokal“.

## Wo was liegt

| Datei | Aufgabe |
|---|---|
| `js/engine.js`, `js/bots.js` | Spielregeln und Bots |
| `js/net.js` | direkte Verbindung zwischen den Handys (PeerJS/WebRTC) |
| `js/online.js`, `database.rules.json` | Raum- und Gesamtliste, Zugriffsregeln der Datenbank |
| `js/storage.js` | Einstellungen und lokale Ergebnisse |
| `js/ui.js`, `js/app.js`, `js/i18n.js` | Bildschirme, Ablauf, Texte in fünf Sprachen |
| `android/` | Hülle und Bauskript für die Android-App |
| `tests/` | automatische Tests |

## Neue Version veröffentlichen

1. Nummer in `js/version.js` und `android/AndroidManifest.xml` erhöhen (dort auch `versionCode`), Cache-Name in `sw.js` erhöhen.
2. APK mit `android/build.sh` bauen, immer mit demselben Signierschlüssel (liegt nicht im Repo), und nach `downloads/` kopieren.
3. Tests: `node --test tests/*.test.mjs`
4. Auf `main` übernehmen. GitHub testet und veröffentlicht dann von selbst.
