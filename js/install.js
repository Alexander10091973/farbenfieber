// Farbenfieber – App installieren: welcher Weg passt zu diesem Gerät?
import { platform } from './version.js';

export const APK_URL = './downloads/Farbenfieber.apk';

let promptEvent = null;      // vom Browser angebotene Installation (nur Chrome & Co., nicht immer)

/** 'android' | 'ios' | 'desktop' | null (läuft schon als App) */
export function installKind({ hostname, ua = '', touch = 0, standalone = false } = {}) {
  if (standalone || platform(hostname) === 'android') return null;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1)) return 'ios';
  // Android mit „Desktop-Website“ meldet sich als Linux mit Touchscreen
  if (/Android/.test(ua) || (/Linux/.test(ua) && touch > 0)) return 'android';
  return 'desktop';
}

export function currentKind() {
  return installKind({
    hostname: location.hostname,
    ua: navigator.userAgent,
    touch: navigator.maxTouchPoints || 0,
    standalone: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
  });
}

export const canPrompt = () => !!promptEvent;

/** Am PC gibt es ohne Angebot des Browsers nichts zu installieren, auf Handys geht immer ein Weg. */
export function showInstall(kind = currentKind()) {
  return kind === 'android' || kind === 'ios' || (kind === 'desktop' && canPrompt());
}

export function watchInstall(onChange) {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); promptEvent = e; onChange(); });
  window.addEventListener('appinstalled', () => { promptEvent = null; onChange(); });
}

/** Fragt den Browser; true, wenn zugestimmt wurde. Das Angebot gilt nur einmal. */
export async function promptInstall() {
  const e = promptEvent;
  promptEvent = null;
  if (!e) return false;
  try {
    await e.prompt();
    return (await e.userChoice).outcome === 'accepted';
  } catch (err) { return false; }
}
