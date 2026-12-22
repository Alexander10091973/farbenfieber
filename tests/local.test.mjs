import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSeats, seatInFront } from '../js/local.js';

const fb = (n) => `Spieler ${n}`;

test('buildSeats: Personen zuerst, leere Namen ersetzt, doppelte nummeriert', () => {
  const seats = buildSeats([' Mia ', '', 'mia'], [{ id: 'b1', name: 'Mia', botLevel: 'schwer' }], fb);
  assert.deepEqual(seats.map((s) => s.name), ['Mia', 'Spieler 2', 'mia 2', 'Mia 3']);
  assert.deepEqual(seats.map((s) => s.isBot), [false, false, false, true]);
  assert.equal(seats[3].botLevel, 'schwer');
  assert.equal(new Set(seats.map((s) => s.id)).size, 4);
});

test('buildSeats: höchstens 6 Plätze', () => {
  assert.equal(buildSeats(['a', 'b', 'c', 'd', 'e'], [{ id: 'x', name: 'x' }, { id: 'y', name: 'y' }], fb).length, 6);
});

test('seatInFront: offene Karten wechseln nie direkt zur nächsten Person', () => {
  const open = { viewerId: 'p1', revealed: true };
  assert.deepEqual(seatInFront(open, { id: 'p1', isBot: false }), { viewerId: 'p1', revealed: true, hideSoon: false });
  assert.deepEqual(seatInFront(open, { id: 'p2', isBot: false }), { viewerId: 'p1', revealed: true, hideSoon: true });
  assert.deepEqual(seatInFront(open, { id: 'b1', isBot: true }), { viewerId: 'p1', revealed: true, hideSoon: true });
});

test('seatInFront: verdeckt folgt der Platz der nächsten Person, nicht den Bots', () => {
  const hidden = { viewerId: 'p1', revealed: false };
  assert.deepEqual(seatInFront(hidden, { id: 'p2', isBot: false }), { viewerId: 'p2', revealed: false, hideSoon: false });
  assert.deepEqual(seatInFront(hidden, { id: 'b1', isBot: true }), { viewerId: 'p1', revealed: false, hideSoon: false });
});
