import { useState } from 'react';
import * as api from '../lib/api';
import { translateError } from '../lib/errors';
import { formatDate, timeAgo } from '../lib/format';
import { BOOKING_STATUS_LABEL, type Booking, type BookingStatus, type Profile, type Studio } from '../types';

/**
 * 예약 한 건 표시.
 * - 스튜디오 주인에게는 [예약 확정] [거절] 버튼
 * - 요청자에게는 [예약 취소] 버튼 (대기 중일 때)
 * 예약 내용은 RLS상 요청자와 스튜디오 주인만 볼 수 있습니다.
 */
export function BookingItem({
  booking,
  studio,
  requester,
  currentUserId,
  onChanged,
}: {
  booking: Booking;
  studio: Studio | undefined;
  requester: Profile | undefined;
  currentUserId: string;
  onChanged: () => void | Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isOwner = studio?.owner_id === currentUserId;
  const isRequester = booking.requester_id === currentUserId;

  const setStatus = async (status: BookingStatus) => {
    setBusy(true);
    setError(null);
    try {
      await api.updateBookingStatus(booking.id, status);
      await onChanged();
    } catch (e) {
      setError(translateError(e));
    } finally {
      setBusy(false);
    }
  };

  const statusTag =
    booking.status === 'pending'
      ? 'tag-accent'
      : booking.status === 'confirmed'
        ? 'tag-ink'
        : 'tag-muted';

  const when = [formatDate(booking.preferred_date), booking.preferred_time].filter(Boolean).join(' · ');

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between gap-2">
        <span className={`tag ${statusTag}`}>{BOOKING_STATUS_LABEL[booking.status]}</span>
        <span className="text-[12px] text-muted">{timeAgo(booking.created_at)}</span>
      </div>

      <div className="text-[15px] font-semibold mt-2 leading-snug">
        {studio?.name ?? '스튜디오'}
        <span className="text-[12px] font-normal text-muted ml-2">
          {isOwner ? '내 스튜디오로 온 예약' : isRequester ? '내가 요청한 예약' : ''}
        </span>
      </div>

      <div className="text-[13px] text-muted mt-1">
        {when || '날짜 미정'}
        {requester && isOwner ? ` · @${requester.handle}` : ''}
      </div>

      {booking.message && (
        <p className="text-[14px] leading-[1.65] mt-2 whitespace-pre-wrap">{booking.message}</p>
      )}
      {booking.contact && <div className="form-note mt-1.5">연락처: {booking.contact}</div>}

      {error && <p className="form-error mt-2">{error}</p>}

      {booking.status === 'pending' && (isOwner || isRequester) && (
        <div className="flex flex-wrap gap-2 mt-3">
          {isOwner && (
            <>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busy}
                onClick={() => void setStatus('confirmed')}
              >
                예약 확정
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={busy}
                onClick={() => void setStatus('declined')}
              >
                거절
              </button>
            </>
          )}
          {isRequester && (
            <button
              type="button"
              className="btn btn-danger btn-sm"
              disabled={busy}
              onClick={() => void setStatus('cancelled')}
            >
              예약 취소
            </button>
          )}
        </div>
      )}
    </div>
  );
}
