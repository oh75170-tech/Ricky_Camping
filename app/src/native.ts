/**
 * 안드로이드 앱(APK) 전용: 휴대폰 뒤로가기 버튼
 *  - 열린 창이 있으면 닫고, 앱 안에서 이전 화면이 있으면 그리로, 첫 화면이면 앱을 내림(종료 대신)
 *  - 플러그인이 없으면 안드로이드 기본 동작은 '앱 종료'라서 직접 처리함
 */
import { App } from '@capacitor/app';
import { isNativeApp } from './share';
import { closeTopLayer } from './nav';

export function startNativeBack() {
  if (!isNativeApp()) return;
  App.addListener('backButton', () => {
    if (closeTopLayer()) return;
    const idx = (history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) history.back();
    else App.minimizeApp();
  });
}
