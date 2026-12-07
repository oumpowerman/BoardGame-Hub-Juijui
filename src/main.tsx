import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined') {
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

createRoot(document.getElementById('root')!).render(<App />);
