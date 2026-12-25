import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import * as api from '../lib/api';
import { translateError } from '../lib/errors';
import { todayISO } from '../lib/format';
import { useProfileMap } from '../lib/hooks';
import { useRealtime } from '../lib/realtime';
import { useAuth } from '../context/AuthContext';
import { Monogram } from '../components/Monogram';
import { VerifiedBadge } from '../components/VerifiedBadge';
import { HandleLink, InstaLink } from '../components/Links';
import { Modal } from '../components/Modal';
import { StudioForm } from '../components/StudioForm';
import { BookingItem } from '../components/BookingItem';
import type { Booking, Studio } from '../types';

export function StudioDetailPage() {
  const params = useParams<{ id: string }>();
  const studioId = Number(params.id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { byId } = useProfileMap();

  const [studio, setStudio] = useState<Studio | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [busy, setBusy] = useState(false);
  const [formOk, setFormOk] = useState<string | null>(null);
  const [formErr, setFormErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!Number.isFinite(studioId)) {
      setLoaded(true);
      return;
    }
    try {
      const s = await api.getStudio(studioId);
      setStudio(s);
      if (user) {
        const all = await api.listVisibleBookings(user.id);
        setBookings(all.filter((b) => b.studio_id === studioId));
      } else {
        setBookings([]);
      }
      setError(null);
    } catch (e) {
      setError(translateError(e));
    } finally {
      setLoaded(true);
    }
  }, [studioId, user]);

  useEffect(() => {
    void load();
  }, [load]);

  useRealtime(['studios', 'bookings'], load);

  if (!loaded) {
    return (
      <div className="wrap page">
        <p className="text-[14px] text-muted">불러오는 중…</p>
      </div>
    );
  }

  if (!studio) {
    return (
      <div className="wrap page">
        <p className="text-[14px] text-muted mb-4">스튜디오를 찾을 수 없어요. 삭제되었거나 주소가 잘못되었습니다.</p>
        <Link to="/studios" className="btn">
          스튜디오로 돌아가기
        </Link>
      </div>
    );
  }

  const owner = byId[studio.owner_id];
  const isOwner = Boolean(user && user.id === studio.owner_id);
  const myBookings = bookings.filter((b) => b.requester_id === user?.id);

  const onDelete = async () => {
    if (!window.confirm('이 스튜디오를 삭제할까요? 들어온 예약도 함께 지워집니다.')) return;
    try {
      await api.deleteStudio(studio.id);
      navigate('/studios');
    } catch (e) {
      setError(translateError(e));
    }
  };

  const onSubmitBooking = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFormErr(null);
    setFormOk(null);
    if (!date && !time.trim() && !message.trim()) {
      setFormErr('희망 날짜·시간 또는 문의 내용을 적어 주세요.');
      return;
    }
    setBusy(true);
    try {
      await api.createBooking(user.id, {
        studio_id: studio.id,
        preferred_date: date || null,
        preferred_time: time,
        message,
        contact,
      });
      setDate('');
      setTime('');
      setMessage('');
      setContact('');
      setFormOk('예약 요청을 보냈어요. 요청 내용은 나와 스튜디오 주인만 볼 수 있고, 확인되면 상태가 바뀝니다.');
      await load();
    } catch (err) {
      setFormErr(translateError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="wrap page max-w-[760px]">
      <Link to="/studios" className="brand-meta hover:text-ink">
        ← 스튜디오
      </Link>

      {error && <p className="form-error mt-3">{error}</p>}

      <div className="mono text-[11px] text-accent tracking-[0.04em] mt-4">{studio.field || 'STUDIO'}</div>
      <h1 className="text-[26px] sm:text-[34px] font-bold leading-[1.2] tracking-[-0.01em] mt-1">{studio.name}</h1>

      {studio.description && (
        <p className="text-[15.5px] leading-[1.8] mt-4 whitespace-pre-wrap">{studio.description}</p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-line border border-line mt-5">
        <div className="bg-bg p-3">
          <div className="field-label">지역</div>
          <div className="text-[14px]">{studio.location || '-'}</div>
        </div>
        <div className="bg-bg p-3">
          <div className="field-label">운영 시간</div>
          <div className="text-[14px]">{studio.hours || '-'}</div>
        </div>
        <div className="bg-bg p-3">
          <div className="field-label">연락 방법</div>
          <div className="text-[14px]">{studio.contact || '-'}</div>
        </div>
      </div>

      {/* 운영자 */}
      <section className="card p-4 mt-4">
        <div className="brand-meta mb-3">OWNER</div>
        <div className="flex items-center gap-3">
          <Monogram handle={owner?.handle ?? 'jp'} size="md" verified={owner?.verified} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[15px] font-bold">{owner?.display_name ?? '운영자'}</span>
              {owner?.verified && <VerifiedBadge />}
            </div>
            <div className="text-[13px] text-muted">{owner ? <HandleLink profile={owner} /> : null}</div>
          </div>
        </div>
        {owner && (
          <div className="flex flex-wrap gap-2 mt-4">
            {!isOwner && (
              <Link to={`/messages/${owner.handle}`} className="btn btn-primary btn-sm">
                DM 보내기
              </Link>
            )}
            <InstaLink handle={owner.handle} label="인스타그램" />
            <Link to={`/u/${owner.handle}`} className="btn btn-sm">
              프로필 보기
            </Link>
            {isOwner && (
              <>
                <button type="button" className="btn btn-sm" onClick={() => setEditOpen(true)}>
                  수정
                </button>
                <button type="button" className="btn btn-danger btn-sm" onClick={() => void onDelete()}>
                  삭제
                </button>
              </>
            )}
          </div>
        )}
      </section>

      {/* 예약 */}
      <section className="mt-10">
        <div className="sechead">
          <h2 className="sechead-title">{isOwner ? '들어온 예약' : '예약 요청'}</h2>
          <span className="sechead-sub">비공개 · 요청자와 스튜디오 주인만 확인</span>
        </div>

        {bookings.length > 0 && (
          <div className="grid gap-3 mb-5">
            {bookings.map((b) => (
              <BookingItem
                key={b.id}
                booking={b}
                studio={studio}
                requester={byId[b.requester_id]}
                currentUserId={user?.id ?? ''}
                onChanged={load}
              />
            ))}
          </div>
        )}

        {isOwner ? (
          bookings.length === 0 ? (
            <p className="text-[14px] text-muted py-4">아직 들어온 예약 요청이 없어요.</p>
          ) : (
            <p className="form-note">대기 중인 요청은 [예약 확정] 또는 [거절]로 상태를 바꿀 수 있어요.</p>
          )
        ) : user ? (
          <>
            {myBookings.length > 0 && (
              <p className="text-[13px] text-muted mb-4">위 목록은 내가 이 스튜디오에 보낸 예약 요청이에요.</p>
            )}
            <form onSubmit={onSubmitBooking} className="card p-4 space-y-4">
              <div className="text-[15px] font-bold">예약 · 문의 요청 보내기</div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="field-label" htmlFor="bk-date">
                    희망 날짜
                  </label>
                  <input
                    id="bk-date"
                    type="date"
                    className="field"
                    value={date}
                    min={todayISO()}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="bk-time">
                    희망 시간
                  </label>
                  <input
                    id="bk-time"
                    className="field"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    maxLength={80}
                    placeholder="예: 오후 2시 이후"
                  />
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="bk-message">
                  문의 내용
                </label>
                <textarea
                  id="bk-message"
                  className="field"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  maxLength={2000}
                  placeholder="어떤 일을 문의하는지 적어 주세요."
                />
              </div>
              <div>
                <label className="field-label" htmlFor="bk-contact">
                  연락 방법 (선택)
                </label>
                <input
                  id="bk-contact"
                  className="field"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  maxLength={120}
                  placeholder="예: 클럽 DM 또는 인스타 DM"
                />
              </div>

              {formErr && <p className="form-error">{formErr}</p>}
              {formOk && <p className="form-ok">{formOk}</p>}

              <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
                {busy ? '보내는 중…' : '예약 요청 보내기'}
              </button>
              <p className="form-note">
                보낸 내용은 나와 이 스튜디오 주인만 볼 수 있어요. 결제는 예약 확정 후 스튜디오와 직접 진행해 주세요.
              </p>
            </form>
          </>
        ) : (
          <div className="card p-4">
            <p className="text-[14px] text-muted leading-relaxed">
              예약을 요청하려면 로그인이 필요해요. 요청 내용은 나와 스튜디오 주인만 볼 수 있습니다.
            </p>
            <Link to={`/login?next=${encodeURIComponent(`/studios/${studio.id}`)}`} className="btn btn-primary btn-sm mt-3">
              로그인 / 가입하기
            </Link>
          </div>
        )}
      </section>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="EDIT STUDIO">
        {user && (
          <StudioForm
            ownerId={user.id}
            initial={studio}
            onDone={() => {
              setEditOpen(false);
              void load();
            }}
          />
        )}
      </Modal>
    </div>
  );
}
