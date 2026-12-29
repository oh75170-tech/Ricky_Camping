/**
 * 화면을 떠날 때 확인 (저장 안 한 내용이 있을 때)
 *  - guard 가 false 를 돌려주면 뒤로가기(기기 버튼 포함)를 막고, 화면이 직접 저장 여부를 물어봄
 */
let guard: (() => boolean) | null = null;
export function setLeaveGuard(fn: (() => boolean) | null) {
  guard = fn;
}
export function canLeave(): boolean {
  return guard ? guard() : true;
}

// ───────── 열린 창(모달·사진 보기)을 뒤로가기로 닫기 ─────────
const layers: (() => void)[] = [];
/** 창이 열릴 때 등록, 닫힐 때 반환된 함수로 해제 */
export function pushBackLayer(close: () => void) {
  layers.push(close);
  return () => {
    const i = layers.lastIndexOf(close);
    if (i >= 0) layers.splice(i, 1);
  };
}
/** 가장 위의 창을 닫음 (닫을 창이 있었으면 true) */
export function closeTopLayer(): boolean {
  const close = layers[layers.length - 1];
  if (!close) return false;
  close();
  return true;
}
// 키보드가 있는 기기: Esc 로 맨 위 창 닫기
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !e.isComposing && closeTopLayer()) e.stopImmediatePropagation();
});
