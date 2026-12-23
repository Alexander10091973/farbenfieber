import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { VERSION, platform } from '../js/version.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('Versionsnummer in Web-App und APK ist gleich', () => {
  assert.equal(read('android/AndroidManifest.xml').match(/android:versionName="([^"]+)"/)[1], VERSION);
});

test('Android-App wird an ihrer Adresse erkannt', () => {
  const host = read('android/src/de/farbenfieber/app/MainActivity.java').match(/HOST = "([^"]+)"/)[1];
  assert.equal(platform(host), 'android');
  assert.equal(platform('alexander10091973.github.io'), 'web');
  assert.equal(platform(undefined), 'web');
});

test('Service Worker speichert alle JS-Dateien für offline', () => {
  const sw = read('sw.js');
  for (const f of readdirSync(new URL('../js/', import.meta.url)).filter((n) => n.endsWith('.js'))) {
    assert.ok(sw.includes(`'./js/${f}'`), f);
  }
});
