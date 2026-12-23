import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { installKind, showInstall, APK_URL } from '../js/install.js';

const WEB = 'alexander10091973.github.io';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36';
const FIREFOX = 'Mozilla/5.0 (Android 14; Mobile; rv:132.0) Gecko/132.0 Firefox/132.0';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1';

test('Gerät wird erkannt', () => {
  assert.equal(installKind({ hostname: WEB, ua: ANDROID, touch: 5 }), 'android');
  assert.equal(installKind({ hostname: WEB, ua: FIREFOX, touch: 5 }), 'android');
  assert.equal(installKind({ hostname: WEB, ua: 'Mozilla/5.0 (X11; Linux x86_64)', touch: 5 }), 'android');
  assert.equal(installKind({ hostname: WEB, ua: IPHONE, touch: 5 }), 'ios');
  assert.equal(installKind({ hostname: WEB, ua: 'Mozilla/5.0 (Windows NT 10.0)' }), 'desktop');
});

test('kein Installieren-Knopf, wenn es schon als App läuft', () => {
  assert.equal(installKind({ hostname: WEB, ua: ANDROID, touch: 5, standalone: true }), null);
  assert.equal(installKind({ hostname: 'appassets.androidplatform.net', ua: ANDROID, touch: 5 }), null);
  assert.equal(showInstall(null), false);
});

test('auf Handys immer sichtbar, am PC nur mit Angebot des Browsers', () => {
  assert.equal(showInstall('android'), true);
  assert.equal(showInstall('ios'), true);
  assert.equal(showInstall('desktop'), false);
});

test('APK liegt bereit und wird mit veröffentlicht', () => {
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
  assert.ok(existsSync(new URL('../' + APK_URL, import.meta.url)));
  assert.match(read('.github/workflows/pages.yml'), /cp downloads\/Farbenfieber\.apk _site\/downloads\//);
});
