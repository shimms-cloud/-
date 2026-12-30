import { TDSMobileAITProvider } from '@toss/tds-mobile-ait';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { saveLatest } from './gifts.ts';

// 공유 링크(?gift=)로 들어오면 목록 위에 상세를 열어요. 뒤로 가면 목록이 나와요.
const shared = new URLSearchParams(location.search).get('gift');
if (shared) {
  history.replaceState(null, '', location.pathname);
  location.hash = shared;
}

createRoot(document.getElementById('root')!).render(
  <TDSMobileAITProvider>
    <App />
  </TDSMobileAITProvider>,
);

saveLatest();
