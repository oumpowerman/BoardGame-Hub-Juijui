import {createRoot} from 'react-dom/client';
import {MotionConfig} from 'motion/react';
import App from './App.tsx';
import './index.css';
import { startAppAutoUpdater } from './utils/appAutoUpdate';

if (typeof window !== 'undefined') {
  startAppAutoUpdater();

  let scrollIdleTimer = 0;
  window.addEventListener(
    'scroll',
    () => {
      document.documentElement.classList.add('is-scrolling');
      if (scrollIdleTimer) window.clearTimeout(scrollIdleTimer);
      scrollIdleTimer = window.setTimeout(() => {
        document.documentElement.classList.remove('is-scrolling');
      }, 650);
    },
    {passive: true, capture: true}
  );
}

createRoot(document.getElementById('root')!).render(
  <MotionConfig reducedMotion="user">
    <App />
  </MotionConfig>
);
