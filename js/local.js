// Farbenfieber – mehrere Personen an einem Gerät (rein, ohne DOM, in Node testbar).
export const MAX_SEATS = 6;
export const MIN_HUMANS = 2;

/**
 * Baut die Sitzliste: erst die Personen, dann die Bots. Leere Namen werden ersetzt, doppelte nummeriert
 * (Ergebnisse und Bestenliste unterscheiden Spieler nur am Namen).
 * @param {string[]} humans  @param {{id,name,botLevel}[]} bots  @param {(n:number)=>string} fallbackName
 */
export function buildSeats(humans, bots, fallbackName) {
  const used = new Set();
  const unique = (name) => {
    let out = name;
    for (let i = 2; used.has(out.toLowerCase()); i++) out = `${name} ${i}`;
    used.add(out.toLowerCase());
    return out;
  };
  return [
    ...humans.map((n, i) => ({ id: `p${i + 1}`, name: unique(String(n || '').trim().slice(0, 16) || fallbackName(i + 1)), isBot: false })),
    ...bots.map((b) => ({ ...b, name: unique(b.name), isBot: true }))
  ].slice(0, MAX_SEATS);
}

/**
 * Wer sitzt gerade vorm Bildschirm? Offene Karten bleiben nach dem Zug kurz sichtbar (hideSoon) und werden dann
 * verdeckt; erst danach wechselt der Platz unten am Bildschirm zur nächsten Person – immer mit verdeckten Karten.
 */
export function seatInFront({ viewerId, revealed }, current) {
  if (revealed) return { viewerId, revealed, hideSoon: current.id !== viewerId };
  return { viewerId: current.isBot ? viewerId : current.id, revealed: false, hideSoon: false };
}
