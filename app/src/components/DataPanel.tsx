import { useRef, useState } from 'react';
import { actions, getState, useStore } from '../store';
import { deletePhotos } from '../photos';
import { resetHistory } from '../history';
import { applyBackup, makeBackup, readBackup, type BackupFile, resolveConflict, syncNow, useCloudStatus } from '../cloud';
import { downloadBlob } from '../share';
import { getRestorePoint, previewTripMerge, restoreTrips, syncTripsNow, useTripSyncStatus } from '../tripsync';
import { ask, IS_PREVIEW } from '../env';
import { Icon } from './Icon';

/** 설정 화면의 "내 데이터": 서버 자동 동기화 + 백업 파일 */
export function DataPanel() {
  const code = useStore((s) => s.settings.syncCode);
  const passcode = useStore((s) => s.settings.passcode);
  const cloud = useCloudStatus();
  const syncTrips = useStore((s) => s.settings.syncTrips);
  const trip = useTripSyncStatus();
  const restore = getRestorePoint();
  const [preview, setPreview] = useState<{ busy: boolean; local?: number; remote?: number; merged?: number; removed?: number } | null>(null);
  const [draft, setDraft] = useState(code);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, setPending] = useState<({ name: string } & BackupFile) | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const time = (t: number | null) => (t ? new Date(t).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) : '');

  return (
    <section className="data-panel">
      <h4>내 데이터</h4>

      {!IS_PREVIEW && (
        <div className="data-box">
          <b>내 기기끼리 동기화</b>
          <p className="muted small">
            같은 동기화 코드를 넣은 내 기기들끼리 자동으로 맞춰져요. 다른 사람에게는 보이지 않아요. 앱을 다시 깔거나 다른 기기에서도 같은 코드를 넣으면 그대로 불러옵니다.
            {!passcode && ' (먼저 [AI·코드] 탭에서 AI 접속 코드를 넣고 저장해주세요)'}
          </p>
          <div className="row">
            <input
              id="sync-code"
              className="search"
              style={{ flex: 1, minWidth: 0 }}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="예: 리키캠핑-우리집-2026 (나만 아는 코드)"
              autoComplete="off"
            />
            <button
              type="button"
              className="btn small primary"
              disabled={!draft.trim() || !passcode}
              onClick={() => {
                actions.setSettings({ syncCode: draft.trim() });
                syncNow({ firstConnect: true });
                syncTripsNow();
              }}
            >
              {code && code === draft.trim() ? '다시 동기화' : '연결'}
            </button>
          </div>
          {code && (
            <div className="row small">
              <span className={`status-dot ${cloud.state === 'saved' ? 'on' : ''}`} />
              <span>
                {cloud.message || '대기 중'}
                {cloud.savedAt && cloud.state === 'saved' ? ` · ${time(cloud.savedAt)}` : ''}
              </span>
              <button
                type="button"
                className="link"
                onClick={() => {
                  actions.setSettings({ syncCode: '' });
                  setDraft('');
                  syncNow();
                }}
              >
                동기화 끄기
              </button>
            </div>
          )}
          {cloud.state === 'conflict' && cloud.remote && (
            <div className="notice small">
              <b>장비 목록</b>이 내 다른 기기(서버)와 이 기기가 서로 달라요. 어떻게 할까요? (일정은 여기와 상관없어요)
              <div className="form-actions" style={{ marginTop: 8 }}>
                <button type="button" className="btn small primary" onClick={() => resolveConflict('merge')}>
                  둘 다 합치기 (추천)
                </button>
                <button type="button" className="btn small" onClick={() => resolveConflict('server')}>
                  다른 기기 것으로 이 기기 바꾸기
                </button>
                <button type="button" className="btn small ghost" onClick={() => resolveConflict('local')}>
                  이 기기 것으로 다른 기기 바꾸기
                </button>
              </div>
            </div>
          )}
          <label className="sync-opt">
            <input type="checkbox" checked disabled /> 캠핑장비 (직접 추가 장비·고친 제원·보유/위시) — 항상
          </label>
          <label className="sync-opt">
            <input
              type="checkbox"
              checked={syncTrips}
              disabled={!code}
              onChange={async (e) => {
                if (!e.target.checked) return actions.setSettings({ syncTrips: false });
                // 켜기 전에 합친 결과를 먼저 보여주고 확인받음
                setPreview({ busy: true });
                try {
                  setPreview({ busy: false, ...(await previewTripMerge()) });
                } catch (err) {
                  setPreview(null);
                  setMsg((err as Error).message);
                }
              }}
            />{' '}
            캠핑일정·사진·집 위치 — 기기마다 합쳐져요 (지운 일정만 지워지고, 비어 있는 기기 때문에 일정이 사라지지 않아요)
          </label>
          {preview && (
            <div className="notice small">
              {preview.busy ? (
                '내 다른 기기(서버)의 일정을 확인하는 중…'
              ) : (
                <>
                  <b>합치기 미리보기</b>
                  <br />
                  이 기기 일정 {preview.local}개 + 내 다른 기기 일정 {preview.remote}개 → 합치면 <b>{preview.merged}개</b>
                  <br />
                  {preview.removed
                    ? `다른 기기에서 지운 일정 ${preview.removed}개는 이 기기에서도 지워져요(되돌리기 가능).`
                    : '양쪽 일정이 모두 남아요. 비어 있는 기기가 있어도 다른 기기 일정이 지워지지 않아요.'}
                  <div className="form-actions" style={{ marginTop: 8 }}>
                    <button type="button" className="btn small ghost" onClick={() => setPreview(null)}>
                      취소
                    </button>
                    <button
                      type="button"
                      className="btn small primary"
                      onClick={() => {
                        setPreview(null);
                        actions.setSettings({ syncTrips: true });
                        syncTripsNow();
                      }}
                    >
                      합치고 동기화 켜기
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
          {restore && (
            <div className="row small">
              <span className="muted">
                {new Date(restore.at).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' })} {restore.reason} 직전 상태 보관 중
              </span>
              <button
                type="button"
                className="link"
                onClick={() => {
                  if (ask(`일정을 동기화 직전 상태(일정 ${restore.doc.trips.length}개)로 되돌릴까요?\n되돌린 내용이 다른 기기에도 다시 반영돼요.`)) {
                    restoreTrips();
                    setMsg('일정을 되돌렸어요.');
                  }
                }}
              >
                되돌리기
              </button>
            </div>
          )}
          {code && syncTrips && trip.message && (
            <div className="row small">
              <span className={`status-dot ${trip.state === 'saved' ? 'on' : ''}`} />
              <span>{trip.message}</span>
            </div>
          )}
          <p className="muted small">배치 화면에서 하던 배치는 기기마다 따로예요(일정에 반영한 배치는 일정과 함께 동기화).</p>
          <p className="muted small">코드를 아는 사람은 같은 데이터를 볼 수 있으니, 남이 짐작하기 어려운 코드로 정해주세요.</p>
        </div>
      )}

      <div className="data-box">
        <b>백업 파일</b>
        <p className="muted small">지금 데이터를 파일로 저장해 두고, 나중에 불러올 수 있어요.</p>
        <div className="row">
          <button
            type="button"
            className="btn small"
            disabled={IS_PREVIEW}
            onClick={async () => {
              const d = new Date();
              const name = `campcanvas-backup-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`;
              try {
                const where = await downloadBlob(await makeBackup(), name);
                setMsg(where ? `백업을 저장했어요: ${where} 폴더의 ${name}` : `백업 파일(${name})을 저장했어요.`);
              } catch (e) {
                setMsg(`저장 실패: ${(e as Error).message}`);
              }
            }}
          >
            <Icon name="download" size={14} /> 백업 파일 저장
          </button>
          <button type="button" className="btn small" onClick={() => fileRef.current?.click()}>
            <Icon name="share" size={14} /> 백업 불러오기
          </button>
          <input
            ref={fileRef}
            id="backup-file"
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              try {
                setPending({ name: f.name, ...(await readBackup(f)) });
                setMsg(null);
              } catch (err) {
                setMsg((err as Error).message);
              }
            }}
          />
        </div>
        {IS_PREVIEW && <p className="muted small">미리보기에서는 파일 저장이 막혀 있어요. 설치한 앱에서 저장해주세요.</p>}
        {pending && (
          <div className="notice small">
            <b>{pending.name}</b> · 장비 {pending.data.customGear.length}개 직접 추가, 보유 {pending.data.owned.length}개, 배치 {pending.data.placements.length}개, 일정 {pending.data.trips?.length ?? 0}개{Object.keys(pending.photos).length ? `, 사진 ${Object.keys(pending.photos).length}장` : ''}
            <br />
            불러오면 지금 이 기기의 장비·보유목록·배치가 백업 내용으로 바뀝니다.
            <div className="form-actions" style={{ marginTop: 8 }}>
              <button type="button" className="btn small ghost" onClick={() => setPending(null)}>
                취소
              </button>
              <button
                type="button"
                className="btn small primary"
                onClick={async () => {
                  await applyBackup(pending);
                  setPending(null);
                  setMsg('백업을 불러왔어요.');
                }}
              >
                불러오기
              </button>
            </div>
          </div>
        )}
        {msg && <p className="small notice">{msg}</p>}
      </div>
      <div className="data-box">
        <b>처음 상태로 초기화</b>
        <p className="muted small">보유·위시 목록, 직접 추가한 장비, 배치, 캠핑일정·사진, 집 위치를 모두 지워요. 설정(코드)과 모두의 장비목록은 남아요. 내 데이터 동기화를 켜 두었다면 서버의 내 데이터도 비워져요.</p>
        <button
          type="button"
          className="btn small ghost danger"
          onClick={async () => {
            if (!ask('정말 모두 지울까요? 되돌릴 수 없어요.\n(필요하면 먼저 백업 파일을 저장하세요)')) return;
            const photos = getState().trips.flatMap((t) => t.photos ?? []);
            if (photos.length) await deletePhotos(photos);
            actions.resetData();
            resetHistory();
            setMsg('처음 상태로 초기화했어요.');
          }}
        >
          <Icon name="trash" size={14} /> 모두 지우고 새로 시작
        </button>
      </div>
    </section>
  );
}
