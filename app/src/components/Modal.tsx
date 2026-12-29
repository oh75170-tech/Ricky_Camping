import { useEffect, useRef, type ReactNode } from 'react';
import { pushBackLayer } from '../nav';
import { Icon } from './Icon';

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  // 휴대폰 뒤로가기로 닫기
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => pushBackLayer(() => closeRef.current()), []);
  useEffect(() => {
    // 창이 열려 있는 동안 뒤 화면이 같이 스크롤되지 않게
    document.body.classList.add('modal-open');
    return () => {
      if (document.querySelectorAll('.modal-back').length <= 1) document.body.classList.remove('modal-open');
    };
  }, []);
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="닫기">
            <Icon name="close" />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
