// Offline-Speicher anmelden und den Bildschirm beim Fahren wach halten
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('Offline-Modus nicht verfügbar', e));
{ let wach = null; const an = () => { if (!navigator.wakeLock || document.hidden || wach && !wach.released) return; navigator.wakeLock.request('screen').then(w => { wach = w; }).catch(() => {}); };
  addEventListener('pointerup', an); document.addEventListener('visibilitychange', an); }
