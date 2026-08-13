import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppProvider } from './store/AppContext.jsx';
import { App } from './App.jsx';
import './index.css';

// Запись сессии для отладки. Условие проверяется на этапе сборки, поэтому
// в собранное приложение ни этот вызов, ни сам модуль не попадают.
if (import.meta.env.DEV) {
  import('./lib/devlog.js').then(({ startDevLog }) => startDevLog());
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppProvider>
      <App />
    </AppProvider>
  </StrictMode>,
);
