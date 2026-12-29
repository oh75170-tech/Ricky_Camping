import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { canLeave } from './nav';
import { useUpdateAvailable } from './update';
import { Home } from './pages/Home';
// 첫 화면을 빨리 띄우려고 각 화면은 필요할 때 불러옴 (배치: 캔버스, 일정: 지도)
const Catalog = lazy(() => import('./pages/Catalog').then((m) => ({ default: m.Catalog })));
const Planner = lazy(() => import('./pages/Planner').then((m) => ({ default: m.Planner })));
const Trips = lazy(() => import('./pages/Trips').then((m) => ({ default: m.Trips })));
import { joinRoom } from './sync';
import { getState } from './store';
import { IS_PREVIEW } from './env';

export type Page = 'home' | 'catalog' | 'planner' | 'trips';
interface Route {
  page: Page;
  /** 일정 화면에서 열어둔 일정 id ('new' = 새 일정) */
  tripId: string | null;
}

const hashOf = (r: Route) => (r.page === 'home' ? '#/' : `#/${r.page}${r.page === 'trips' && r.tripId ? `/${r.tripId}` : ''}`);

function parse(): Route {
  const [h, q] = location.hash.replace(/^#\/?/, '').split('?');
  const room = new URLSearchParams(q ?? '').get('room');
  if (room && /^[a-z0-9]{8,32}$/.test(room)) {
    const hasLocal = getState().placements.length > 0;
    if (!hasLocal || confirm('공동 편집 방에 참여할까요?\n현재 기기의 배치가 방의 배치로 바뀝니다.')) joinRoom(room);
    history.replaceState({ idx: 0 }, '', '#/planner');
    return { page: 'planner', tripId: null };
  }
  const m = h.match(/^trips(?:\/([\w-]+))?/);
  if (m) return { page: 'trips', tripId: m[1] ?? null };
  return { page: h === 'catalog' || h === 'planner' ? h : 'home', tripId: null };
}

/** 앱 안에서 몇 번째 화면인지 (0 이면 더 돌아갈 앱 화면이 없음) */
const depth = () => (history.state as { idx?: number } | null)?.idx ?? 0;

export default function App() {
  const [route, setRoute] = useState<Route>(() => (IS_PREVIEW ? { page: 'home', tripId: null } : parse()));
  const routeRef = useRef(route);
  routeRef.current = route;

  useEffect(() => {
    if (IS_PREVIEW) return;
    if (history.state == null) history.replaceState({ idx: 0 }, '', location.hash || '#/');
    const on = () => {
      // 저장 안 한 내용이 있으면 뒤로가기를 되돌리고 화면에서 물어봄
      if (!canLeave()) {
        history.pushState({ idx: depth() + 1 }, '', hashOf(routeRef.current));
        return;
      }
      setRoute(parse());
    };
    // 주소의 # 부분이 바뀌어도 popstate 가 오므로 이것만 들음 (hashchange 까지 들으면 두 번 처리됨)
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);

  /** 새 화면으로 이동 (뒤로가기로 돌아올 수 있게 기록) */
  const go = (page: Page, tripId: string | null = null) => {
    if (!canLeave()) return;
    const r = { page, tripId };
    if (!IS_PREVIEW) history.pushState({ idx: depth() + 1 }, '', hashOf(r));
    setRoute(r);
  };
  /** 뒤로: 앱 안에서 온 화면이 있으면 그리로, 없으면 지정한 화면으로 */
  const back = (fallback: Route) => {
    if (!canLeave()) return;
    if (!IS_PREVIEW && depth() > 0) return history.back();
    if (!IS_PREVIEW) history.replaceState({ idx: 0 }, '', hashOf(fallback));
    setRoute(fallback);
  };
  const toHome = () => back({ page: 'home', tripId: null });

  const update = useUpdateAvailable();
  const banner = update && (
    <div className="update-banner">
      새 버전이 나왔어요
      <button
        className="btn small"
        onClick={() => {
          // 저장 안 한 내용이 있으면 먼저 저장하도록
          if (!canLeave()) return;
          location.reload();
        }}
      >
        새로고침
      </button>
    </div>
  );
  const wrap = (n: ReactNode) => (
    <>
      {banner}
      <Suspense fallback={<div className="page-loading">불러오는 중…</div>}>{n}</Suspense>
    </>
  );
  if (route.page === 'catalog') return wrap(<Catalog onBack={toHome} onPlan={() => go('planner')} />);
  if (route.page === 'planner') return wrap(<Planner onBack={toHome} onOpenTrip={(id) => go('trips', id)} />);
  if (route.page === 'trips')
    return wrap(
      <Trips
        openId={route.tripId}
        onOpen={(id) => go('trips', id)}
        onCloseTrip={() => back({ page: 'trips', tripId: null })}
        onBack={toHome}
        onPlanner={() => go('planner')}
      />,
    );
  return wrap(<Home go={go} />);
}
