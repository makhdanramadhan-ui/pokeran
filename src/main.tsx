import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { playUiSounds } from './audio/uiSounds.ts';
import { reloadAfterDeploy } from './staleBuild.ts';
import './styles.css';
import './table.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/sw.js');
}

reloadAfterDeploy();
playUiSounds();

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
