import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './App';
import { setLang } from './lib/core';
import { get } from './lib/store';
import { applyTheme } from './lib/theme';

// Theme + language are applied before the first render so nothing flashes.
setLang(get().s.lang);
applyTheme(get().s);

createRoot(document.getElementById('app')!).render(<StrictMode><App /></StrictMode>);
