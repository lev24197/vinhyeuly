import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { registerServiceWorker } from './components/layout/PwaInstallHint';
import { applyPerfModeToDocument } from './utils/perfProfile';
import { initializeDisplayPreferences } from './utils/themes';
import './index.css';

applyPerfModeToDocument();
initializeDisplayPreferences();
registerServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
