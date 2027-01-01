import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './stil.css';
import { App } from './App';

createRoot(document.getElementById('wurzel')!).render(<StrictMode><App /></StrictMode>);

// Nur in der Web-Fassung: offline nutzbar und auf dem Handy installierbar.
if (window.isSecureContext && location.protocol.startsWith('http') && 'serviceWorker' in navigator) {
  const m = document.createElement('link');
  m.rel = 'manifest';
  m.href = './manifest.webmanifest';
  document.head.append(m);
  navigator.serviceWorker.register('./sw.js').catch(() => { /* ohne Offline-Modus läuft alles weiter */ });
}
