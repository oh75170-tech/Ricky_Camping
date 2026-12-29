import { useRef } from 'react';
import { addDays, nightsOf } from '../trips';

/** 가는 날·오는 날 + 박수 버튼. 가는 날을 바꾸면 박수는 그대로 유지 */
export function DateRange({ start, end, onChange }: { start: string; end: string; onChange: (start: string, end: string) => void }) {
  // 날짜를 지웠다 다시 고르는 동안에도 박수를 기억
  const keep = useRef(1);
  if (start && end) keep.current = nightsOf(start, end);
  const n = keep.current;
  return (
    <>
      <div className="row nowrap">
        <label style={{ flex: 1 }}>
          가는 날
          <input type="date" value={start} onChange={(e) => onChange(e.target.value, e.target.value ? addDays(e.target.value, n) : end)} />
        </label>
        <label style={{ flex: 1 }}>
          오는 날
          <input type="date" value={end} min={start} onChange={(e) => onChange(start, e.target.value && e.target.value < start ? start : e.target.value)} />
        </label>
      </div>
      <div className="row nights">
        {[0, 1, 2, 3].map((d) => (
          <button type="button" key={d} className={`chip ${start && n === d ? 'on' : ''}`} disabled={!start} onClick={() => onChange(start, addDays(start, d))}>
            {d ? `${d}박` : '당일'}
          </button>
        ))}
      </div>
    </>
  );
}
