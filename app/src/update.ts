/**
 * 웹(설치 안 한 브라우저·아이폰 홈 화면 앱)에서 새 버전이 배포되면 알려줌
 *  - 열어둔 화면은 예전 파일을 계속 쓰므로, 화면으로 돌아올 때 index.html 을 다시 받아 비교
 */
import { useSyncExternalStore } from 'react';
import { IS_PREVIEW } from './env';
import { isNativeApp } from './share';

let available = false;
const ls = new Set<() => void>();
export const useUpdateAvailable = () =>
  useSyncExternalStore(
    (l) => (ls.add(l), () => ls.delete(l)),
    () => available,
  );

const mine = () => document.querySelector<HTMLScriptElement>('script[type=module][src*="assets/index-"]')?.src.split('/').pop() ?? '';

async function check() {
  if (available) return;
  try {
    const html = await (await fetch('./index.html', { cache: 'no-store' })).text();
    const latest = html.match(/assets\/(index-[\w-]+\.js)/)?.[1];
    const cur = mine();
    if (latest && cur && latest !== cur) {
      available = true;
      ls.forEach((l) => l());
    }
  } catch {
    /* 오프라인 */
  }
}

export function startUpdateCheck() {
  if (IS_PREVIEW || isNativeApp() || !import.meta.env.PROD) return;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
  setInterval(check, 30 * 60 * 1000);
}
