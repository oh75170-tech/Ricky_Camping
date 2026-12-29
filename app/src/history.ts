/**
 * 배치 화면 되돌리기/다시 하기 (화면을 열어둔 동안만 기억)
 *  - 일정 배치 수정을 시작·끝낼 때, 같이 편집에서 다른 사람 변경을 받을 때는 기록을 비워 서로 섞이지 않게 함
 */
import { useSyncExternalStore } from 'react';
import { getState, setState, subscribeStore, type AppState } from './store';

type Snap = Pick<AppState, 'sites' | 'placements' | 'campsite'>;
const MAX = 50;
const take = (): Snap => {
  const { sites, placements, campsite } = getState();
  return { sites, placements, campsite };
};
let past: Snap[] = [];
let future: Snap[] = [];
let cur: Snap = take();
let editing: string | null = null;
let applying = false;
let flags = { undo: false, redo: false };
const ls = new Set<() => void>();
const notify = () => {
  flags = { undo: past.length > 0, redo: future.length > 0 };
  ls.forEach((l) => l());
};

export function resetHistory() {
  past = [];
  future = [];
  cur = take();
  editing = getState().editingTripId;
  notify();
}

/** 배치 화면이 열려 있는 동안 기록 */
export function trackHistory() {
  resetHistory();
  const off = subscribeStore(() => {
    if (applying) return;
    const s = getState();
    if (s.editingTripId !== editing) return resetHistory();
    if (s.sites === cur.sites && s.placements === cur.placements && s.campsite === cur.campsite) return;
    past = [...past, cur].slice(-MAX);
    future = [];
    cur = take();
    notify();
  });
  return () => {
    off();
    past = [];
    future = [];
  };
}

function go(from: Snap[], to: Snap[]) {
  const target = from.pop();
  if (!target) return;
  to.push(cur);
  applying = true;
  setState((s) => ({ ...s, ...target }));
  applying = false;
  cur = target;
  notify();
}
export const undo = () => go(past, future);
export const redo = () => go(future, past);
export const useHistoryFlags = () =>
  useSyncExternalStore(
    (l) => (ls.add(l), () => ls.delete(l)),
    () => flags,
  );
