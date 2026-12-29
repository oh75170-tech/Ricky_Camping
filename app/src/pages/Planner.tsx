import { useEffect, useMemo, useRef, useState } from 'react';
import { CanvasView, type CanvasHandle } from '../components/CanvasView';
import { GearPicker } from '../components/GearPicker';
import { GearForm } from '../components/GearForm';
import { LayerPanel } from '../components/LayerPanel';
import { MoreTents } from '../components/MoreTents';
import { ChatPanel } from '../components/ChatPanel';
import { SharePanel } from '../components/SharePanel';
import { SpecTable } from '../components/SpecTable';
import { SettingsModal } from '../components/SettingsModal';
import { CampsiteModal } from '../components/CampsiteModal';
import { CollabPanel } from '../components/CollabPanel';
import { SaveTripModal } from '../components/SaveTripModal';
import { endTripEdit, saveTripEdit, tripEditDirty } from '../trips';
import { Modal } from '../components/Modal';
import { setLeaveGuard } from '../nav';
import { redo, trackHistory, undo, useHistoryFlags } from '../history';
import { Icon } from '../components/Icon';
import { getSyncStatus, useSyncStatus } from '../sync';
import { actions, allBrands, allGear, getState, useStore } from '../store';
import type { Gear } from '../types';

type Tab = 'pick' | 'custom' | 'more' | 'collab' | 'layer' | 'chat' | 'share';
const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'pick', label: '장비 고르기', icon: 'pick' },
  { id: 'custom', label: '직접 입력', icon: 'edit' },
  { id: 'more', label: '텐트 더 놓기', icon: 'tent' },
  { id: 'collab', label: '같이 편집', icon: 'users' },
  { id: 'layer', label: '레이어', icon: 'layers' },
  { id: 'chat', label: 'AI 채팅', icon: 'chat' },
  { id: 'share', label: '공유하기', icon: 'share' },
];

const BIG = new Set(['tent', 'tarp']);

/** 새 장비 위치 계산 (m) */
function suggestPosition(g: Gear, siteId: string, forceNewColumn: boolean) {
  const s = getState();
  const gear = new Map(allGear(s).map((x) => [x.id, x]));
  const L = g.l / 100;
  const W = g.w / 100;
  const sitePl = s.placements.filter((p) => p.siteId === siteId);
  if (BIG.has(g.category)) {
    let maxRight = -Infinity;
    let refY = 1 + W / 2;
    const pool = forceNewColumn || sitePl.length === 0 ? s.placements : sitePl;
    for (const p of pool) {
      const pg = gear.get(p.gearId);
      if (!pg || !BIG.has(pg.category)) continue;
      const r = Math.max(pg.l, pg.w) / 200;
      if (p.x + r > maxRight) {
        maxRight = p.x + r;
        refY = p.y;
      }
    }
    if (maxRight === -Infinity) return { x: Math.round((1 + L / 2) * 10) / 10, y: Math.round(refY * 10) / 10 };
    // 오른쪽에 놓으면 사이트 밖으로 나갈 때는 사이트 안 빈자리를 먼저 찾음
    if (maxRight + 1.5 + L > s.campsite.w) {
      const boxes = s.placements.flatMap((p) => {
        const pg = gear.get(p.gearId);
        if (!pg || !BIG.has(pg.category)) return [];
        const a = (p.rot * Math.PI) / 180;
        const c = Math.abs(Math.cos(a));
        const n = Math.abs(Math.sin(a));
        return [{ x: p.x, y: p.y, hw: (pg.l * c + pg.w * n) / 200, hh: (pg.l * n + pg.w * c) / 200 }];
      });
      const gap = 0.5;
      for (let y = W / 2 + 0.5; y + W / 2 <= s.campsite.h; y += 0.5)
        for (let x = L / 2 + 0.5; x + L / 2 <= s.campsite.w; x += 0.5)
          if (boxes.every((b) => Math.abs(b.x - x) >= b.hw + L / 2 + gap || Math.abs(b.y - y) >= b.hh + W / 2 + gap))
            return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
    }
    return { x: Math.round((maxRight + 1.5 + L / 2) * 10) / 10, y: Math.round(refY * 10) / 10 };
  }
  // 가구: 사이트의 첫 텐트 근처 (조금씩 흩어서)
  const tent = sitePl.map((p) => ({ p, g: gear.get(p.gearId) })).find((x) => x.g && BIG.has(x.g.category));
  const n = sitePl.length;
  const jitter = ((n % 5) - 2) * 0.6;
  if (tent) return { x: Math.round((tent.p.x + jitter) * 10) / 10, y: Math.round((tent.p.y + ((n % 3) - 1) * 0.5) * 10) / 10 };
  return { x: s.campsite.w / 2 + jitter, y: s.campsite.h / 2 };
}

export function Planner({ onBack, onOpenTrip }: { onBack: () => void; onOpenTrip: (id: string) => void }) {
  const [showTrip, setShowTrip] = useState(false);
  const editTrip = useStore((s) => (s.editingTripId ? s.trips.find((t) => t.id === s.editingTripId) ?? null : null));
  const dirty = useStore((s) => (s.editingTripId ? tripEditDirty(s) : false));
  const [leave, setLeave] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  // 기기 뒤로가기 포함: 저장 안 한 일정 배치가 있으면 나가기 전에 물어봄
  useEffect(() => {
    setLeaveGuard(() => {
      if (getState().editingTripId && tripEditDirty()) {
        setLeave(true);
        return false;
      }
      return true;
    });
    return () => {
      setLeaveGuard(null);
      // 저장할 게 없으면 수정을 끝내고 하던 배치로 복귀
      if (getState().editingTripId && !tripEditDirty()) endTripEdit();
    };
  }, []);
  const finishEdit = () => {
    endTripEdit();
    setLeave(false);
    onBack();
  };
  const back = () => (editTrip && dirty ? setLeave(true) : editTrip ? finishEdit() : onBack());
  const canvasRef = useRef<CanvasHandle>(null);
  const [tab, setTab] = useState<Tab | null>('pick');
  const [selected, setSelected] = useState<string | null>(null);
  const [activeSite, setActiveSite] = useState(() => getState().sites[0].id);
  const [showSettings, setShowSettings] = useState(false);
  const confirmed = useStore((s) => s.campsite.confirmed);
  const campsite = useStore((s) => s.campsite);
  const [showCampsite, setShowCampsite] = useState(() => !confirmed && !getState().placements.length && !getSyncStatus().roomId);
  const sync = useSyncStatus();
  const [specOpen, setSpecOpen] = useState(() => window.innerWidth >= 760 || window.innerHeight > 900);
  const sites = useStore((s) => s.sites);
  const placements = useStore((s) => s.placements);
  const extraBrands = useStore((s) => s.extraBrands);
  const customGear = useStore((s) => s.customGear);
  const sharedGear = useStore((s) => s.sharedGear);
  const brands = useMemo(() => allBrands(getState()), [extraBrands, customGear, sharedGear]);
  const site = sites.find((s) => s.id === activeSite) ?? sites[0];
  const selPl = placements.find((p) => p.id === selected);

  const hist = useHistoryFlags();
  useEffect(() => trackHistory(), []);
  const isPhone = () => window.innerWidth < 760;
  // 짧은 알림 (되돌리기 버튼 포함)
  const [toast, setToast] = useState<{ text: string; key: number; bottom: number } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(id);
  }, [toast]);
  // 폰에서는 아래 패널이나 선택 막대 바로 위에 표시
  const say = (text: string, keepSheet = false) => {
    const sheet = keepSheet ? document.querySelector<HTMLElement>('.side-panel')?.offsetHeight ?? 0 : 0;
    setToast({ text, key: Date.now(), bottom: sheet ? sheet + 8 : isPhone() ? 112 : 70 });
  };
  const doUndo = () => {
    undo();
    setSelected(null);
    setToast(null);
  };
  const removeSelected = (id: string) => {
    actions.removePlacement(id);
    setSelected(null);
    say('장비를 뺐어요', isPhone() && !!tab);
  };
  const clearAll = () => {
    const n = getState().placements.length;
    if (!n) return;
    actions.clearLayout();
    setSelected(null);
    say(`장비 ${n}개를 모두 뺐어요${getState().editingTripId ? ' (일정에는 아직 저장 안 됨)' : ''}`, isPhone() && !!tab);
  };
  const duplicate = (p: { gearId: string; siteId: string; x: number; y: number; rot: number }) =>
    setSelected(actions.place(p.gearId, p.siteId, p.x + 0.5, p.y + 0.5, p.rot));

  // 태블릿 키보드·PC 단축키: Delete, 방향키(10cm, Shift 1m), R 회전, Ctrl+D 복제, Ctrl+Z / Ctrl+Shift+Z
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest?.('input, textarea, select') || document.querySelector('.modal-back')) return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) {
        e.preventDefault();
        if (k === 'y' || e.shiftKey) redo();
        else doUndo();
        return;
      }
      const p = getState().placements.find((x) => x.id === selected);
      if (!p) return;
      const step = e.shiftKey ? 1 : 0.1;
      const r = (v: number) => Math.round(v * 10) / 10;
      const move: Record<string, [number, number]> = { arrowleft: [-step, 0], arrowright: [step, 0], arrowup: [0, -step], arrowdown: [0, step] };
      if (move[k]) actions.movePlacement(p.id, { x: r(p.x + move[k][0]), y: r(p.y + move[k][1]) });
      else if (k === 'delete' || k === 'backspace') removeSelected(p.id);
      else if (k === 'r' && !e.ctrlKey && !e.metaKey) actions.movePlacement(p.id, { rot: (p.rot + (e.shiftKey ? 345 : 15)) % 360 });
      else if (k === 'd' && (e.ctrlKey || e.metaKey)) duplicate(p);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [selected, tab]);

  const placeGear = (g: Gear, siteId = site.id, newCol = false, keepOpen = false) => {
    const pos = suggestPosition(g, siteId, newCol);
    const id = actions.place(g.id, siteId, pos.x, pos.y, 0);
    setSelected(id);
    say(`${g.name} 놓았어요`, isPhone() && keepOpen);
    if (!isPhone()) return;
    if (!keepOpen) return setTab(null); // 폰: 패널 닫고 캔버스 보이기
    // 폰에서 여러 개 고르는 중: 패널은 두고, 가려지지 않은 위쪽에 전체가 보이게
    const sheet = document.querySelector<HTMLElement>('.side-panel')?.offsetHeight ?? 0;
    setTimeout(() => canvasRef.current?.fit(sheet), 0);
  };

  const panel = () => {
    switch (tab) {
      case 'pick':
        return <GearPicker onPick={(g) => placeGear(g, site.id, false, true)} />;
      case 'custom':
        return (
          <div className="panel-body">
            <p className="muted small">DB에 없는 장비는 직접 입력하세요. 입력한 장비는 "장비제원"에도 저장됩니다.</p>
            <GearForm
              brands={brands}
              submitLabel="추가하고 배치"
              onSubmit={(d) => {
                const g = actions.addGear(d);
                actions.toggleOwned(g.id);
                placeGear(g);
              }}
            />
          </div>
        );
      case 'more':
        return (
          <MoreTents
            activeSiteId={site.id}
            onActiveSite={setActiveSite}
            onAddTentForSite={(g, sid, isNew) => placeGear(g, sid, isNew)}
          />
        );
      case 'collab':
        return <CollabPanel onOpenSettings={() => setShowSettings(true)} />;
      case 'layer':
        return <LayerPanel />;
      case 'chat':
        return <ChatPanel onOpenSettings={() => setShowSettings(true)} onPlace={(g) => placeGear(g)} />;
      case 'share':
        return <SharePanel getMap={() => canvasRef.current!.snapshot()} />;
      default:
        return null;
    }
  };

  return (
    <div className="planner">
      <header className="topbar">
        <button className="icon-btn" onClick={back} aria-label="뒤로">
          <Icon name="back" />
        </button>
        <h1>
          {editTrip ? "일정 배치 수정" : "장비 배치"}
          {campsite.name && <small className="topbar-sub">{campsite.name}</small>}
        </h1>
        {sync.roomId && (
          <button className="site-badge" onClick={() => setTab('collab')} title="공동 편집 중">
            <span className={`status-dot ${sync.connected ? 'on' : ''}`} />
            <Icon name="users" size={14} /> {sync.peers}
          </button>
        )}
        <button className="site-badge" onClick={() => setShowCampsite(true)} title="캠핑장 크기">
          <Icon name="ruler" size={14} /> {campsite.w}×{campsite.h}m
        </button>
        <button className="site-badge hide-xs" onClick={() => setTab('more')}>
          <span className="dot" style={{ background: site.color }} />
          {site.name}
        </button>
        {!editTrip && (
          <button className="site-badge" onClick={() => setShowTrip(true)} disabled={!placements.length} title="지금 배치를 캠핑 일정에 반영">
            <Icon name="calendar" size={14} /> 일정에 반영
          </button>
        )}
        <button className="icon-btn" onClick={() => setShowSettings(true)} aria-label="설정">
          <Icon name="settings" />
        </button>
      </header>
      {editTrip && (
        <div className="trip-bar">
          <Icon name="calendar" size={16} />
          <span className="trip-bar-text">
            <b>{editTrip.title || editTrip.place.name || '일정'}</b>
            <small>{dirty ? '저장 안 됨' : savedFlash ? '✔ 저장했어요' : '저장된 상태'}</small>
          </span>
          <button
            className="btn small"
            disabled={!dirty}
            onClick={() => {
              saveTripEdit();
              setSavedFlash(true);
              setTimeout(() => setSavedFlash(false), 2500);
            }}
          >
            일정에 저장
          </button>
          <button className="btn small ghost" onClick={back}>
            끝내기
          </button>
        </div>
      )}
      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => {
              if (t.id === 'share') setSelected(null); // 내보내기 이미지에 선택 표시 제외
              if (t.id === 'chat' && window.innerWidth < 760) setSpecOpen(false); // 폰: 채팅 입력창 공간 확보
              setTab(tab === t.id ? null : t.id);
            }}>
            <Icon name={t.icon} size={20} />
            {t.label}
          </button>
        ))}
      </nav>
      <div className="planner-main">
        {tab && (
          <aside className="side-panel">
            <div className="sheet-handle" onClick={() => setTab(null)}>
              <span />
              <b>{TABS.find((t) => t.id === tab)?.label}</b>
              <button className="icon-btn" aria-label="패널 닫기">
                <Icon name="close" />
              </button>
            </div>
            <div className="side-scroll">{panel()}</div>
          </aside>
        )}
        <div className="stage-area">
          <CanvasView ref={canvasRef} selectedId={selected} onSelect={setSelected} />
          <div className="zoom-ctl">
            <button onClick={() => canvasRef.current?.zoom(1.25)} aria-label="확대">
              <Icon name="plus" />
            </button>
            <button onClick={() => canvasRef.current?.zoom(0.8)} aria-label="축소">
              <Icon name="minus" />
            </button>
            <button onClick={() => canvasRef.current?.fit()} aria-label="전체 보기">
              <Icon name="fit" />
            </button>
          </div>
          <div className="edit-ctl">
            <button onClick={doUndo} disabled={!hist.undo} aria-label="되돌리기" title="되돌리기 (Ctrl+Z)">
              <Icon name="undo" />
            </button>
            <button onClick={() => (redo(), setSelected(null))} disabled={!hist.redo} aria-label="다시 하기" title="다시 하기 (Ctrl+Shift+Z)">
              <Icon name="redo" />
            </button>
            <button onClick={clearAll} disabled={!placements.length} aria-label="모두 비우기" title="모두 비우기">
              <Icon name="trash" />
            </button>
          </div>
          {toast && (
            <div className="toast" key={toast.key} role="status" style={{ bottom: toast.bottom }}>
              <span>{toast.text}</span>
              {hist.undo && <button onClick={doUndo}>되돌리기</button>}
            </div>
          )}
          {selPl && (
            <div className="sel-bar">
              <button onClick={() => actions.movePlacement(selPl.id, { rot: (selPl.rot - 15 + 360) % 360 })}><Icon name="rotl" size={15} /> 15°</button>
              <button onClick={() => actions.movePlacement(selPl.id, { rot: (selPl.rot + 15) % 360 })}><Icon name="rotr" size={15} /> 15°</button>
              <button onClick={() => actions.movePlacement(selPl.id, { rot: (selPl.rot + 90) % 360 })}>90°</button>
              <button onClick={() => actions.reorder(selPl.id, 'front')}>앞으로</button>
              <button onClick={() => actions.reorder(selPl.id, 'back')}>뒤로</button>
              <button
                onClick={() => duplicate(selPl)}
              >
                복제
              </button>
              <button
                className="danger"
                onClick={() => removeSelected(selPl.id)}
              >
                삭제
              </button>
            </div>
          )}
          {placements.length === 0 && (
            <div className="empty-hint">
              "장비 고르기"에서 텐트부터 골라보세요.
              <br />
              두 손가락으로 확대/축소, 빈 곳을 끌면 화면 이동
            </div>
          )}
        </div>
      </div>
      <footer className={`spec-bar ${specOpen ? 'open' : ''}`}>
        <button className="spec-toggle" onClick={() => setSpecOpen((o) => !o)}>
          내가 고른 장비 제원 ({placements.length}) <span className="muted">{specOpen ? '접기' : '펼치기'}</span>
        </button>
        {specOpen && <SpecTable selectedId={selected} onSelect={setSelected} />}
      </footer>
      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
      {leave && editTrip && (
        <Modal title="저장하지 않은 배치가 있어요" onClose={() => setLeave(false)}>
          <div className="gear-form">
            <p style={{ color: 'var(--ink)' }}>
              "{editTrip.title || editTrip.place.name || '일정'}" 일정의 배치를 고쳤어요. 일정에 저장할까요?
            </p>
            <div className="form-actions">
              <button className="btn ghost" onClick={() => setLeave(false)}>
                계속 수정
              </button>
              <button className="btn" onClick={finishEdit}>
                저장 안 함
              </button>
              <button className="btn primary" onClick={() => (saveTripEdit(), finishEdit())}>
                저장하고 나가기
              </button>
            </div>
          </div>
        </Modal>
      )}
      {showTrip && <SaveTripModal onClose={() => setShowTrip(false)} onOpenTrip={onOpenTrip} />}
      {showCampsite && (
        <CampsiteModal
          onClose={() => {
            if (!getState().campsite.confirmed) actions.setCampsite(campsite.w, campsite.h);
            setShowCampsite(false);
            setTimeout(() => canvasRef.current?.fit(), 50);
          }}
        />
      )}
    </div>
  );
}
