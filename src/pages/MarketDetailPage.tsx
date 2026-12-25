import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import * as api from '../lib/api';
import { translateError } from '../lib/errors';
import { formatDateTime, timeAgo, won } from '../lib/format';
import { useProfileMap } from '../lib/hooks';
import { useRealtime } from '../lib/realtime';
import { useAuth } from '../context/AuthContext';
import { Monogram } from '../components/Monogram';
import { VerifiedBadge } from '../components/VerifiedBadge';
import { HandleLink, InstaLink } from '../components/Links';
import {
  LISTING_STATUSES,
  LISTING_STATUS_LABEL,
  type ListingStatus,
  type MarketComment,
  type MarketListing,
} from '../types';

export function MarketDetailPage() {
  const params = useParams<{ id: string }>();
  const listingId = Number(params.id);
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { byId } = useProfileMap();

  const [listing, setListing] = useState<MarketListing | null>(null);
  const [comments, setComments] = useState<MarketComment[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [commentBody, setCommentBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!Number.isFinite(listingId)) {
      setLoaded(true);
      return;
    }
    try {
      const [l, c] = await Promise.all([api.getListing(listingId), api.listMarketComments(listingId)]);
      setListing(l);
      setComments(c);
      setError(null);
    } catch (e) {
      setError(translateError(e));
    } finally {
      setLoaded(true);
    }
  }, [listingId]);

  useEffect(() => {
    void load();
  }, [load]);

  useRealtime(['market_listings', 'market_comments'], load);

  if (!loaded) {
    return (
      <div className="wrap page">
        <p className="text-[14px] text-muted">불러오는 중…</p>
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="wrap page">
        <p className="text-[14px] text-muted mb-4">매물을 찾을 수 없어요. 삭제되었거나 주소가 잘못되었습니다.</p>
        <Link to="/market" className="btn">
          장터로 돌아가기
        </Link>
      </div>
    );
  }

  const seller = byId[listing.seller_id];
  const isOwner = Boolean(user && user.id === listing.seller_id);
  const statusTag =
    listing.status === 'active' ? 'tag-accent' : listing.status === 'reserved' ? 'tag-ink' : 'tag-muted';

  const onChangeStatus = async (status: ListingStatus) => {
    setActionError(null);
    setListing((prev) => (prev ? { ...prev, status } : prev));
    try {
      await api.updateListingStatus(listing.id, status);
    } catch (e) {
      setActionError(translateError(e));
      await load();
    }
  };

  const onDelete = async () => {
    if (!window.confirm('이 매물을 삭제할까요? 되돌릴 수 없어요.')) return;
    try {
      await api.deleteListing(listing.id);
      navigate('/market');
    } catch (e) {
      setActionError(translateError(e));
    }
  };

  const onSubmitComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!commentBody.trim()) return;
    setBusy(true);
    setActionError(null);
    try {
      await api.addMarketComment(listing.id, user.id, commentBody);
      setCommentBody('');
      await load();
    } catch (err) {
      setActionError(translateError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="wrap page max-w-[760px]">
      <Link to="/market" className="brand-meta hover:text-ink">
        ← 장터
      </Link>

      {error && <p className="form-error mt-3">{error}</p>}

      <div className="flex items-center gap-2 mt-3">
        <span className={`tag ${statusTag}`}>{LISTING_STATUS_LABEL[listing.status]}</span>
        <span className="text-[12px] text-muted">{formatDateTime(listing.created_at)}</span>
      </div>

      <h1 className="text-[24px] sm:text-[30px] font-bold leading-[1.25] tracking-[-0.01em] mt-2">{listing.title}</h1>
      <div className="display text-[32px] font-bold tracking-[0.02em] mt-1">{won(listing.price)}</div>

      {listing.image_url && (
        <div className="mt-4 border border-line bg-surface overflow-hidden">
          <img src={listing.image_url} alt={listing.title} className="w-full max-h-[520px] object-cover" />
        </div>
      )}

      {listing.description && (
        <p className="text-[15px] leading-[1.75] mt-4 whitespace-pre-wrap">{listing.description}</p>
      )}

      <div className="grid grid-cols-2 gap-px bg-line border border-line mt-5">
        <div className="bg-bg p-3">
          <div className="field-label">카테고리</div>
          <div className="text-[14px]">{listing.category}</div>
        </div>
        <div className="bg-bg p-3">
          <div className="field-label">사이즈</div>
          <div className="text-[14px]">{listing.size || '-'}</div>
        </div>
        <div className="bg-bg p-3 col-span-2">
          <div className="field-label">상태 메모</div>
          <div className="text-[14px] leading-relaxed">{listing.condition || '-'}</div>
        </div>
      </div>

      {/* 판매자 */}
      <section className="card p-4 mt-5">
        <div className="brand-meta mb-3">SELLER</div>
        <div className="flex items-center gap-3">
          <Monogram handle={seller?.handle ?? 'jp'} size="md" verified={seller?.verified} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[15px] font-bold truncate">{seller?.display_name ?? '판매자'}</span>
              {seller?.verified && <VerifiedBadge />}
            </div>
            <div className="text-[13px] text-muted">
              {seller ? <HandleLink profile={seller} /> : null}
            </div>
          </div>
        </div>

        {seller && !isOwner && (
          <div className="flex flex-wrap gap-2 mt-4">
            <Link to={`/messages/${seller.handle}`} className="btn btn-primary btn-sm">
              DM 보내기
            </Link>
            <InstaLink handle={seller.handle} label="인스타그램" />
            <Link to={`/u/${seller.handle}`} className="btn btn-sm">
              프로필 보기
            </Link>
          </div>
        )}

        {isOwner && (
          <div className="mt-4 pt-4 border-t border-line">
            <div className="brand-meta mb-2">내 매물 · 상태 변경</div>
            <div className="flex flex-wrap gap-2">
              {LISTING_STATUSES.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="chip"
                  aria-pressed={listing.status === s}
                  onClick={() => void onChangeStatus(s)}
                >
                  {LISTING_STATUS_LABEL[s]}
                </button>
              ))}
              <button type="button" className="btn btn-danger btn-sm ml-auto" onClick={() => void onDelete()}>
                삭제
              </button>
            </div>
          </div>
        )}
        {isOwner && profile && (
          <p className="form-note mt-3">내 인스타 아이디 @{profile.handle} 로 연락이 오면 이 페이지의 DM에 답할 수 있어요.</p>
        )}
      </section>

      {actionError && <p className="form-error mt-4">{actionError}</p>}

      {/* 댓글 */}
      <section className="mt-8">
        <div className="sechead">
          <h2 className="sechead-title">댓글</h2>
          <span className="sechead-sub">{comments.length}개</span>
        </div>

        {comments.length === 0 ? (
          <p className="text-[14px] text-muted py-4">아직 댓글이 없어요. 첫 질문을 남겨보세요.</p>
        ) : (
          <div>
            {comments.map((c) => {
              const author = byId[c.author_id];
              return (
                <div key={c.id} className="flex gap-3 py-3.5 border-b border-line">
                  <Monogram handle={author?.handle ?? 'jp'} size="sm" verified={author?.verified} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap text-[13px]">
                      <span className="font-semibold">{author?.display_name ?? '알 수 없음'}</span>
                      {author && <HandleLink profile={author} className="text-muted" />}
                      <span className="text-[12px] text-muted">{timeAgo(c.created_at)}</span>
                    </div>
                    <p className="text-[14.5px] leading-[1.65] mt-1 whitespace-pre-wrap">{c.body}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {user ? (
          <form onSubmit={onSubmitComment} className="mt-4 flex items-start gap-2">
            <textarea
              className="field flex-1"
              rows={2}
              value={commentBody}
              onChange={(e) => setCommentBody(e.target.value)}
              placeholder="질문이나 연락 내용을 남겨 주세요."
              maxLength={1000}
              aria-label="댓글 입력"
            />
            <button type="submit" className="btn btn-primary" disabled={busy || !commentBody.trim()}>
              등록
            </button>
          </form>
        ) : (
          <p className="form-note mt-4">
            댓글을 쓰려면{' '}
            <Link to={`/login?next=${encodeURIComponent(`/market/${listing.id}`)}`} className="underline text-ink">
              로그인
            </Link>
            이 필요해요.
          </p>
        )}
      </section>
    </div>
  );
}
