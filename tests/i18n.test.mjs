import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as I from '../js/i18n.js';

const placeholders = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

test('jede Sprache hat alle deutschen Schlüssel und keine zusätzlichen', () => {
  const de = I.DICTS.de;
  for (const lang of I.LANGS) {
    const d = I.DICTS[lang];
    const missing = Object.keys(de).filter((k) => !(k in d));
    const extra = Object.keys(d).filter((k) => !(k in de));
    assert.deepEqual(missing, [], `${lang}: fehlende Schlüssel`);
    assert.deepEqual(extra, [], `${lang}: unbekannte Schlüssel`);
    for (const [k, v] of Object.entries(d)) assert.ok(typeof v === 'string' && v.trim(), `${lang}.${k} leer`);
  }
});

test('Platzhalter stimmen in allen Sprachen überein', () => {
  const de = I.DICTS.de;
  for (const lang of I.LANGS) {
    for (const k of Object.keys(de)) {
      assert.deepEqual(placeholders(I.DICTS[lang][k]), placeholders(de[k]), `${lang}.${k}`);
    }
  }
});

test('alle im Code benutzten Schlüssel existieren', () => {
  const de = I.DICTS.de;
  const src = ['ui.js', 'app.js'].map((f) => readFileSync(new URL('../js/' + f, import.meta.url), 'utf8')).join('\n');
  const used = new Set();
  for (const m of src.matchAll(/\bt\(\s*'([\w.-]+)'/g)) used.add(m[1]);
  for (const m of src.matchAll(/\btn\(\s*'([\w.-]+)'/g)) { used.add(m[1] + '.one'); used.add(m[1] + '.other'); }
  for (const m of src.matchAll(/'((?:end|err|board|confirm|settings)\.[\w.-]+)'/g)) used.add(m[1]);
  // dynamische Präfixe wie t('status.' + s) überspringen
  const unknown = [...used].filter((k) => !k.endsWith('.') && !(k in de) && !(('err.' + k) in de));
  assert.deepEqual(unknown, []);
  // Engine-Log-Schlüssel
  const eng = readFileSync(new URL('../js/engine.js', import.meta.url), 'utf8');
  for (const m of eng.matchAll(/addLog\(\w+, '(\w+)'/g)) assert.ok(('log.' + m[1]) in de, 'log.' + m[1]);
  for (const m of eng.matchAll(/fail\(state, '(\w+)'/g)) assert.ok(('err.' + m[1]) in de, 'err.' + m[1]);
});

test('t(): Platzhalter, Fallback auf Deutsch, Mehrzahl', () => {
  I.setLang('en');
  assert.equal(I.getLang(), 'en');
  assert.equal(I.t('toast.joined', { name: 'Mia' }), 'Mia joined');
  assert.equal(I.tn('common.cards', 1), '1 card');
  assert.equal(I.tn('common.cards', 3), '3 cards');
  // fehlender Schlüssel in en → deutsch
  I.DICTS.en.__test = undefined; delete I.DICTS.en.__test;
  I.DICTS.de.__test = 'Nur deutsch {x}';
  assert.equal(I.t('__test', { x: 1 }), 'Nur deutsch 1');
  delete I.DICTS.de.__test;
  assert.equal(I.t('gibts.nicht'), 'gibts.nicht');
  assert.equal(I.t('gibts.nicht', null, ''), '');
  assert.equal(I.setLang('xx'), 'de');
  I.setLang('it');
  assert.equal(I.cardName({ color: 'red', value: '7' }), '7 Rosso');
  assert.equal(I.cardName({ color: 'wild', value: 'wild4' }), '+4 Cambia colore');
  assert.equal(I.colorName('blue', 'de'), 'Blau');
  assert.equal(I.levelName('schwer', 'en'), 'Hard');
  I.setLang('de');
});

test('errText: Codes, Fallbacks, Strings', () => {
  assert.equal(I.errText({ code: 'notYourTurn' }, 'en'), "It's not your turn");
  assert.equal(I.errText({ code: 'peer-unavailable', message: 'x' }, 'it').startsWith('Stanza non trovata'), true);
  assert.equal(I.errText({ code: 'toast.joined', params: { name: 'Mia' } }, 'en'), 'Mia joined');
  assert.equal(I.errText({ code: 'online.offline' }, 'en'), 'No connection to the leaderboard');
  assert.equal(I.errText({ code: 'unbekannt', message: 'Original' }, 'en'), 'Original');
  assert.equal(I.errText('Text'), 'Text');
  assert.equal(I.errText({}, 'en'), 'Error');
});

test('detectLang', () => {
  assert.equal(I.detectLang('en-US'), 'en');
  assert.equal(I.detectLang('it-IT'), 'it');
  assert.equal(I.detectLang('de-AT'), 'de');
  assert.equal(I.detectLang('ko-KR'), 'ko');
  assert.equal(I.detectLang('zh-CN'), 'zh');
  assert.equal(I.detectLang('zh-Hans-CN'), 'zh');
  assert.equal(I.detectLang('fr-FR'), 'de');
  assert.equal(I.detectLang(undefined), 'de');
});
