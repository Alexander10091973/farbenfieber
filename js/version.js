// Farbenfieber – Versionsnummer, sichtbar auf dem Startbildschirm und in den Einstellungen.
// Muss zu android:versionName in android/AndroidManifest.xml passen (prüft tests/version.test.mjs).
export const VERSION = '1.11';

const ANDROID_HOST = 'appassets.androidplatform.net';   // siehe MainActivity.java

/** Läuft die Seite in der Android-App (APK) oder im Browser bzw. als Web-App? */
export function platform(hostname = globalThis.location?.hostname) {
  return hostname === ANDROID_HOST ? 'android' : 'web';
}
