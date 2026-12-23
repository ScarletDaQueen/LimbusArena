import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './data';
import './ui/styles.css';
import { App } from './ui/App';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => undefined); });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
