import React from 'react';
import ReactDOM from 'react-dom/client';
import './fonts.css';
import './index.css';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { applyTheme, DEFAULT_SEED, TEXT_SCALE } from './lib/theme';
import { appReady } from './lib/tauri';
import { installRipple } from './components/ui';
import { installTooltips } from './lib/tooltip';

// Apply the last used theme before the first paint (no light/dark or font flash)
try {
  const saved = JSON.parse(localStorage.getItem('app-theme') ?? 'null') as { seed?: string; mode?: 'system' | 'light' | 'dark' } | null;
  applyTheme(saved?.seed ?? DEFAULT_SEED, saved?.mode ?? 'system');
} catch {
  applyTheme(DEFAULT_SEED, 'system');
}

try {
  const look = JSON.parse(localStorage.getItem('app-look') ?? '{}') as { f?: boolean; g?: boolean; t?: keyof typeof TEXT_SCALE };
  document.documentElement.toggleAttribute('data-sysfont', !!look.f);
  document.documentElement.toggleAttribute('data-glass', !!look.g);
  document.documentElement.style.setProperty('--type-scale', String(TEXT_SCALE[look.t ?? 'medium'] ?? 1));
} catch { /* ignore */ }

installRipple();
installTooltips();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);

// The window is created hidden; reveal it once the first frame has been painted (no white screen).
// A fatal error before that point still reveals it so the error is visible.
requestAnimationFrame(() => requestAnimationFrame(() => void appReady()));
window.addEventListener('error', () => void appReady());
window.addEventListener('unhandledrejection', () => void appReady());
