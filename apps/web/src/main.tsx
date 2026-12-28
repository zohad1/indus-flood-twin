import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/big-shoulders-stencil/wght.css';
import '@fontsource-variable/sofia-sans/wght.css';
import '@fontsource-variable/noto-nastaliq-urdu/wght.css';
import './base.css';
import App from './App.tsx';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
