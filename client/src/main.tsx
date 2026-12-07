import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

const DebugTrollConsole = lazy(() => import('./components/debug/DebugTrollConsole'));

const isStandaloneDebug =
  typeof window !== 'undefined' &&
  (window.location.pathname === '/debug' ||
    new URLSearchParams(window.location.search).get('debug') === '1');

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {isStandaloneDebug ? (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#090B10] text-amber-300 flex items-center justify-center font-mono text-sm">
            Đang tải Debug &amp; Troll Console...
          </div>
        }
      >
        <DebugTrollConsole mode="standalone" />
      </Suspense>
    ) : (
      <App />
    )}
  </React.StrictMode>
);
