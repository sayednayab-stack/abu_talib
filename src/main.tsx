import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/saira/wdth.css';
import './styles.css';
import { App } from './App';

// The splash screen is on the screen before the work begins
requestAnimationFrame(() => setTimeout(() => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)));
