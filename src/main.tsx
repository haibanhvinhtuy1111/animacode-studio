import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/studio.css';
import { mountHeadlessRenderBridge } from './playerBridge';
import App from './App';

// If opened by Python Playwright Chromium worker (?render=1), mount zero-chrome frame renderer!
const isHeadlessRender = mountHeadlessRenderBridge();

if (!isHeadlessRender) {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
