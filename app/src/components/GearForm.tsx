import { useState } from 'react';
import { CATEGORIES, type Category, type Frame, type Gear, type Shape } from '../types';
import { useStore } from '../store';
import { NumInput, parseDims } from './NumInput';

/** 장비 저장 버튼 옆 안내: 어디에 저장되는지 */
export const saveWhere = (share: boolean, sync: boolean) =>
  `저장 위치: 이 기기의 장비목록${sync ? ' + 내 다른 기기(동기화)' : ''}${share ? ' + 모두의 장비목록(다른 사용자에게 공유)' : ' (모두에게 공유 꺼짐)'}`;

const SHAPES: { id: Shape; label: string }[] = [
  { id: 'rect', label: '사각' },
  { id: 'tunnel', label: '터널' },
  { id: 'dome', label: '돔' },
  { id: 'hex', label: '육각(원폴)' },
  { id: 'round', label: '원형' },
  { id: 'tarp-hexa', label: '헥사 타프' },
  { id: 'tarp-rect', label: '렉타 타프' },
];
const FRAMES: { id: Frame; label: string }[] = [
  { id: 'none', label: '표시 안 함' },
  { id: 'dome-x', label: '돔 교차폴' },
  { id: 'arches', label: '터널 아치' },
  { id: 'onepole', label: '원폴' },
  { id: 'ridge', label: '양쪽 폴+능선' },
  { id: 'springbar', label: '스프링바' },
  { id: 'air', label: '에어프레임' },
];

type Draft = Omit<Gear, 'id'>;

export function GearForm({
  initial,
  brands,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: Partial<Gear>;
  brands: string[];
  submitLabel: string;
  onSubmit: (g: Draft) => void;
  onCancel?: () => void;
}) {
  const shareGear = useStore((s) => s.settings.shareGear);
  const syncOn = useStore((s) => !!s.settings.syncCode);
  const [d, setD] = useState<Draft>({
    brand: initial?.brand ?? '',
    category: initial?.category ?? 'tent',
    name: initial?.name ?? '',
    model: initial?.model,
    l: initial?.l ?? 0,
    w: initial?.w ?? 0,
    h: initial?.h ?? 0,
    material: initial?.material ?? '',
    weight: initial?.weight,
    shape: initial?.shape ?? 'rect',
    frame: initial?.frame ?? 'none',
    frameCount: initial?.frameCount,
    inner: initial?.inner,
    ground: initial?.ground,
    style: initial?.style,
    units: initial?.units,
    verified: initial?.verified ?? false,
    note: initial?.note,
    source: initial?.source,
  });
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  /** "625x405x205"처럼 한 번에 붙여넣으면 세 칸에 나눠 넣기 */
  const pasteDims = (text: string) => {
    const v = parseDims(text);
    if (!v) return false;
    setD((x) => ({ ...x, l: v[0], w: v[1], h: v[2] ?? x.h }));
    return true;
  };
  // 종류를 바꾸면 그림 모양도 그 종류에 맞게
  const setCategory = (category: Category) =>
    setD((x) => ({
      ...x,
      category,
      style: undefined,
      shape: category === 'tarp' ? 'tarp-hexa' : 'rect',
      frame: category === 'tarp' ? 'ridge' : 'none',
    }));
  const isTent = d.category === 'tent';
  const valid = d.name.trim() && d.brand.trim() && d.l > 0 && d.w > 0;

  return (
    <form
      className="gear-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSubmit({ ...d, brand: d.brand.trim(), name: d.name.trim() });
      }}
    >
      <div className="grid2">
        <label>
          브랜드
          <input list="brand-list" value={d.brand} onChange={(e) => set('brand', e.target.value)} placeholder="예: 콜맨" />
          <datalist id="brand-list">
            {brands.map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>
        </label>
        <label>
          종류
          <select value={d.category} onChange={(e) => setCategory(e.target.value as Category)}>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        제품명
        <input value={d.name} onChange={(e) => set('name', e.target.value)} placeholder="예: 랜드락" />
      </label>
      <div className="grid3">
        <label>
          길이(cm)
          <NumInput min={0} value={d.l || undefined} onChange={(v) => set('l', v ?? 0)} onPaste={pasteDims} />
        </label>
        <label>
          너비(cm)
          <NumInput min={0} value={d.w || undefined} onChange={(v) => set('w', v ?? 0)} onPaste={pasteDims} />
        </label>
        <label>
          높이(cm)
          <NumInput min={0} value={d.h || undefined} onChange={(v) => set('h', v ?? 0)} onPaste={pasteDims} />
        </label>
      </div>
      <p className="muted small">"625x405x205"처럼 복사한 치수를 길이 칸에 붙여넣으면 세 칸에 나눠 들어가요.</p>
      <details className="sub-details" open={isTent || d.category === 'tarp' || undefined}>
        <summary>그림 모양 · 재질 (선택)</summary>
      <label>
        재질
        <input value={d.material ?? ''} onChange={(e) => set('material', e.target.value)} placeholder="예: 폴리에스터 / 알루미늄" />
      </label>
      <div className="grid2">
        <label>
          평면 모양
          <select value={d.shape} onChange={(e) => set('shape', e.target.value as Shape)}>
            {SHAPES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        {d.category === 'table' && (
          <label>
            상판 형태
            <select value={d.style ?? 'slat'} onChange={(e) => set('style', e.target.value as Draft['style'])}>
              <option value="slat">원목·대나무 (판재 줄)</option>
              <option value="fabric">패브릭 (헬리녹스형)</option>
              <option value="plate">판재 (스테인리스·하드탑)</option>
              <option value="igt">IGT 프레임</option>
            </select>
          </label>
        )}
        {d.category === 'chair' && (
          <label>
            의자 형태
            <select value={d.style ?? 'sling'} onChange={(e) => set('style', e.target.value as Draft['style'])}>
              <option value="sling">헬리녹스형 (로우백)</option>
              <option value="sling-high">하이백형</option>
              <option value="arm">팔걸이형 (로우체어)</option>
            </select>
          </label>
        )}
        {d.category === 'table' && d.style === 'igt' && (
          <label>
            IGT 유닛 수
            <NumInput min={1} max={8} value={d.units ?? 3} onChange={(v) => v && set('units', Math.round(v))} />
          </label>
        )}
        {(isTent || d.category === 'tarp') && (
          <label>
            프레임
            <select value={d.frame} onChange={(e) => set('frame', e.target.value as Frame)}>
              {FRAMES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      </details>
      {isTent && (
        <details className="sub-details" open={!!d.inner || !!d.ground}>
          <summary>이너텐트 / 그라운드시트 (선택)</summary>
          {(['inner', 'ground'] as const).map((k) => (
            <div key={k} className="grid3">
              <label>
                {k === 'inner' ? '이너' : '그라운드'} 길이
                <NumInput min={0} value={d[k]?.l || undefined} onChange={(v) => set(k, { l: v ?? 0, w: d[k]?.w ?? 0, offset: d[k]?.offset ?? 0 })} />
              </label>
              <label>
                너비
                <NumInput min={0} value={d[k]?.w || undefined} onChange={(v) => set(k, { l: d[k]?.l ?? 0, w: v ?? 0, offset: d[k]?.offset ?? 0 })} />
              </label>
              <label>
                중심 오프셋
                <NumInput value={d[k]?.offset ?? 0} onChange={(v) => set(k, { l: d[k]?.l ?? 0, w: d[k]?.w ?? 0, offset: v ?? 0 })} />
              </label>
            </div>
          ))}
          <p className="muted small">오프셋: 텐트 중심에서 길이 방향으로 이동한 거리(cm). 이너가 뒤쪽에 있으면 +값</p>
        </details>
      )}
      <label className="inline">
        <input type="checkbox" checked={!!d.verified} onChange={(e) => set('verified', e.target.checked)} /> 공식 제원으로 확인함
      </label>
      <p className="muted small save-where">{saveWhere(shareGear, syncOn)}</p>
      <div className="form-actions">
        {onCancel && (
          <button type="button" className="btn ghost" onClick={onCancel}>
            취소
          </button>
        )}
        <button type="submit" className="btn primary" disabled={!valid}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
