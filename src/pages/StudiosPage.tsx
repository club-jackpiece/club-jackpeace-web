import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import * as api from '../lib/api';
import { translateError } from '../lib/errors';
import { useProfileMap } from '../lib/hooks';
import { useRealtime } from '../lib/realtime';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import { StudioForm } from '../components/StudioForm';
import { BookingItem } from '../components/BookingItem';
import type { Booking, Studio } from '../types';

export function StudiosPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { byId } = useProfileMap();

  const [studios, setStudios] = useState<Studio[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const s = await api.listStudios();
      setStudios(s);
      if (user) setBookings(await api.listVisibleBookings(user.id));
      else setBookings([]);
      setError(null);
    } catch (e) {
      setError(translateError(e));
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  useRealtime(['studios', 'bookings'], load);

  const studiosById = useMemo(() => {
    const m: Record<number, Studio> = {};
    for (const s of studios) m[s.id] = s;
    return m;
  }, [studios]);

  const openForm = () => {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent('/studios?new=1')}`);
      return;
    }
    setFormOpen(true);
  };

  // 로그인 후 ?new=1 로 돌아오면 등록 폼을 바로 열어 줍니다.
  useEffect(() => {
    if (user && searchParams.get('new') === '1') {
      setFormOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, user, setSearchParams]);

  return (
    <div className="wrap page">
      <div className="sechead">
        <h1 className="sechead-title">스튜디오</h1>
        <span className="sechead-sub">사업 · 브랜드 · 작업실 소개와 예약</span>
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-[13px] text-muted">사업·브랜드·작업실 소개 및 예약 연결</p>
        <button type="button" className="btn btn-primary btn-sm" onClick={openForm}>
          + 내 사업 등록
        </button>
      </div>

      {error && <p className="form-error mt-4">{error}</p>}

      {studios.length === 0 ? (
        <p className="text-[14px] text-muted py-12 text-center">아직 등록된 스튜디오가 없어요.</p>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
          {studios.map((s) => {
            const owner = byId[s.owner_id];
            return (
              <Link key={s.id} to={`/studios/${s.id}`} className="card p-4 hover:border-linestrong transition-colors flex flex-col">
                <div className="mono text-[11px] text-accent tracking-[0.04em]">{s.field || 'STUDIO'}</div>
                <div className="text-[17px] font-bold mt-1.5">{s.name}</div>
                {s.description && (
                  <p className="text-[13.5px] text-muted mt-1.5 leading-relaxed line-clamp-3">{s.description}</p>
                )}
                <div className="brand-meta mt-3">{[s.location, s.hours].filter(Boolean).join(' · ')}</div>
                <div className="text-[12px] text-muted mt-2 pt-2 border-t border-line">
                  {owner ? `@${owner.handle}${owner.verified ? ' · 인증' : ''}` : ' '}
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {user && (
        <section className="mt-10">
          <div className="sechead">
            <h2 className="sechead-title">내 예약</h2>
            <span className="sechead-sub">요청한 예약 · 내 스튜디오로 온 예약</span>
          </div>
          {bookings.length === 0 ? (
            <p className="text-[14px] text-muted py-4">
              아직 예약이 없어요. 스튜디오 페이지에서 예약을 요청해 보세요.
            </p>
          ) : (
            <div className="grid md:grid-cols-2 gap-3">
              {bookings.map((b) => (
                <BookingItem
                  key={b.id}
                  booking={b}
                  studio={studiosById[b.studio_id]}
                  requester={byId[b.requester_id]}
                  currentUserId={user.id}
                  onChanged={load}
                />
              ))}
            </div>
          )}
          <p className="form-note mt-4">
            예약 요청 내용은 요청한 사람과 해당 스튜디오 주인만 볼 수 있습니다. 다른 회원에게는 보이지 않아요.
          </p>
        </section>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="MY STUDIO">
        {user && (
          <StudioForm
            ownerId={user.id}
            onDone={(created) => {
              setFormOpen(false);
              if (created) navigate(`/studios/${created.id}`);
              else void load();
            }}
          />
        )}
      </Modal>
    </div>
  );
}
