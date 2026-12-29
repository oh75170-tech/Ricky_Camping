import { useEffect, useState } from 'react';

/** 숫자 입력칸: 0.5·음수·지우고 다시 쓰기가 끊기지 않게 입력 중에는 글자 그대로 두고, 올바른 숫자일 때만 반영 */
export function NumInput({
  value,
  onChange,
  min,
  max,
  placeholder,
  onPaste,
  ariaLabel,
}: {
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  min?: number;
  max?: number;
  placeholder?: string;
  /** 붙여넣은 글자를 직접 처리했으면 true */
  onPaste?: (text: string) => boolean;
  ariaLabel?: string;
}) {
  const show = (v: number | undefined) => (v == null ? '' : String(v));
  const [text, setText] = useState(show(value));
  const [focus, setFocus] = useState(false);
  useEffect(() => {
    if (!focus) setText(show(value)); // 입력 중인 "2." 등은 건드리지 않음
  }, [value, focus]);
  const ok = (n: number) => Number.isFinite(n) && (min == null || n >= min) && (max == null || n <= max);
  return (
    <input
      type="text"
      inputMode={min != null && min >= 0 ? 'decimal' : 'text'}
      autoComplete="off"
      aria-label={ariaLabel}
      placeholder={placeholder}
      value={text}
      onFocus={(e) => {
        setFocus(true);
        e.target.select(); // 누르면 바로 새 숫자를 쓸 수 있게
      }}
      onBlur={() => setFocus(false)}
      onPaste={(e) => {
        if (onPaste?.(e.clipboardData.getData('text'))) {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      onChange={(e) => {
        const v = e.target.value.replace(',', '.').replace(/[^\d.-]/g, '');
        setText(v);
        if (v === '') return onChange(undefined);
        if (/^-?\d*\.?\d*$/.test(v) && /\d/.test(v) && ok(Number(v))) onChange(Number(v));
      }}
    />
  );
}

/** "625x405x205cm" 같은 치수 글자 → [길이, 너비, 높이] (cm). mm·m 단위도 알아봄 */
export function parseDims(text: string): number[] | null {
  const m = text.replace(/,(?=\d{3})/g, '').match(/\d+(?:\.\d+)?/g);
  if (!m || m.length < 2 || m.length > 3 || !/[x×X*✕/]/.test(text)) return null;
  const k = /mm/i.test(text) ? 0.1 : /\d\s*m(?![a-z])/i.test(text) ? 100 : 1;
  return m.map((x) => Math.round(Number(x) * k * 10) / 10);
}
