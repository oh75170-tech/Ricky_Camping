import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { startCloudSync } from './cloud';
import { startSharedCatalog } from './catalog';
import { startTripSync } from './tripsync';
import { startNativeBack } from './native';
import { startUpdateCheck } from './update';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

startCloudSync();
startSharedCatalog();
startTripSync();
startNativeBack();
startUpdateCheck();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

// 첫 화면이 뜬 뒤 여유 있을 때 다른 화면도 미리 받아둠 (오프라인 캠핑장에서도 열리도록 캐시)
const warm = () => {
  void import('./pages/Catalog');
  void import('./pages/Planner');
  void import('./pages/Trips');
};
window.addEventListener('load', () => setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(warm) : warm()), 2500));

// 브라우저가 저장공간이 모자랄 때 사진·일정을 지우지 않도록 요청 (지원하는 기기만)
navigator.storage?.persist?.().catch(() => {});
