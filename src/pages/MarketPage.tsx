import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import * as api from '../lib/api';
import { translateError } from '../lib/errors';
import { timeAgo, won } from '../lib/format';
import { useProfileMap } from '../lib/hooks';
import { useRealtime } from '../lib/realtime';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import {
  LISTING_CATEGORIES,
  LISTING_STATUS_LABEL,
  type ListingCategory,
  type ListingStatus,
  type MarketListing,
} from '../types';

const FILTERS: Array<{ value: 'ALL' | ListingStatus; label: string }> = [
  { value: 'ALL', label: '전체' },
  { value: 'active', label: '판매중' },
  { value: 'reserved', label: '예약중' },
  { value: 'sold', label: '거래완료' },
];

export function MarketPage() {
  const { user, isDemo } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { byId } = useProfileMap();

  const [listings, setListings] = useState<MarketListing[]>([]);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [filter, setFilter] = useState<'ALL' | ListingStatus>('ALL');
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [rows, c] = await Promise.all([api.listListings(), api.listMarketCommentCounts()]);
      setListings(rows);
      setCounts(c);
      setLoadError(null);
    } catch (e) {
      setLoadError(translateError(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useRealtime(['market_listings', 'market_comments'], load);

  // 로그인 후 ?new=1 로 돌아오면 새 매물 폼을 바로 열어 줍니다.
  useEffect(() => {
    if (searchParams.get('new') === '1' && user) {
      setFormOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, user, setSearchParams]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return listings.filter((l) => {
      if (filter !== 'ALL' && l.status !== filter) return false;
      if (!q) return true;
      return [l.title, l.description, l.category, l.size].join(' ').toLowerCase().includes(q);
    });
  }, [listings, filter, query]);

  const openForm = () => {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent('/market?new=1')}`);
      return;
    }
    setFormOpen(true);
  };

  return (
    <div className="wrap page">
      <div className="sechead">
        <h1 className="sechead-title">장터</h1>
        <span className="sechead-sub">개인 간 중고거래 · 댓글 또는 DM</span>
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar" role="group" aria-label="상태 필터">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              className="chip"
              aria-pressed={filter === f.value}
              onClick={() => setFilter(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={openForm}>
          + 매물 올리기
        </button>
      </div>

      <div className="flex items-center gap-2 mt-3 pb-1 border-b border-line">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="flex-1 min-w-0 min-h-10 bg-transparent text-[15px] outline-none placeholder:text-faint"
          placeholder="매물 검색 (제목·설명)"
          aria-label="매물 검색"
        />
        {query && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQuery('')}>
            지우기
          </button>
        )}
      </div>

      {loadError && <p className="form-error mt-4">{loadError}</p>}

      <div className="mt-1">
        {filtered.length === 0 ? (
          <p className="text-[14px] text-muted py-12 text-center">
            {listings.length === 0 ? '아직 올라온 매물이 없어요. 첫 매물을 올려보세요.' : '조건에 맞는 매물이 없어요.'}
          </p>
        ) : (
          filtered.map((l) => {
            const seller = byId[l.seller_id];
            const statusTag =
              l.status === 'active' ? 'tag-accent' : l.status === 'reserved' ? 'tag-ink' : 'tag-muted';
            return (
              <Link key={l.id} to={`/market/${l.id}`} className="row-item">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`tag ${statusTag}`}>{LISTING_STATUS_LABEL[l.status]}</span>
                    <span className="text-[12px] text-muted">{timeAgo(l.created_at)}</span>
                  </div>
                  <span className="display text-[20px] font-bold tracking-[0.02em] whitespace-nowrap">
                    {won(l.price)}
                  </span>
                </div>
                <div className="text-[16px] font-semibold mt-1.5 leading-snug">{l.title}</div>
                {l.description && (
                  <p className="text-[13.5px] text-muted mt-1 line-clamp-2 leading-relaxed">{l.description}</p>
                )}
                <div className="flex items-center justify-between gap-2 mt-2 text-[12px] text-muted">
                  <span className="truncate">
                    {seller ? `@${seller.handle}` : ' '}
                    {[l.category, l.size].filter(Boolean).length > 0
                      ? ` · ${[l.category, l.size].filter(Boolean).join(' · ')}`
                      : ''}
                  </span>
                  <span className="mono whitespace-nowrap">댓글 {counts[l.id] ?? 0}</span>
                </div>
              </Link>
            );
          })
        )}
      </div>

      <p className="form-note mt-8 pt-4 border-t border-line">
        거래는 개인 간에 직접 진행됩니다. 클럽 잭피스는 결제를 대신하지 않으니 안전한 거래를 위해 상대의 인스타 아이디와 인증 배지를
        확인하고, 클럽의 1:1 DM으로 대화를 남겨 두세요.
      </p>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="NEW LISTING">
        {user && (
          <ListingForm
            userId={user.id}
            isDemo={isDemo}
            onDone={(created) => {
              setFormOpen(false);
              navigate(`/market/${created.id}`);
            }}
          />
        )}
      </Modal>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function ListingForm({
  userId,
  isDemo,
  onDone,
}: {
  userId: string;
  isDemo: boolean;
  onDone: (created: MarketListing) => void;
}) {
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState<ListingCategory>('의류');
  const [size, setSize] = useState('');
  const [condition, setCondition] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const numericPrice = Number(price.replace(/[^0-9]/g, ''));
    if (!title.trim()) return setError('제목을 입력해 주세요.');
    if (!price.trim() || Number.isNaN(numericPrice)) return setError('가격을 숫자로 입력해 주세요.');

    setBusy(true);
    try {
      const created = await api.createListing(userId, {
        title,
        description,
        price: numericPrice,
        category,
        size,
        condition,
        image_url: imageUrl.trim() || null,
      });
      onDone(created);
    } catch (err) {
      setError(translateError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label className="field-label" htmlFor="ml-title">
          제목
        </label>
        <input
          id="ml-title"
          className="field"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          placeholder="예: 90s 워크 자켓 (카키)"
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="field-label" htmlFor="ml-price">
            가격 (원)
          </label>
          <input
            id="ml-price"
            className="field"
            inputMode="numeric"
            value={price}
            onChange={(e) => setPrice(e.target.value.replace(/[^0-9]/g, ''))}
            placeholder="38000"
            required
          />
        </div>
        <div>
          <label className="field-label" htmlFor="ml-category">
            카테고리
          </label>
          <select
            id="ml-category"
            className="field"
            value={category}
            onChange={(e) => setCategory(e.target.value as ListingCategory)}
          >
            {LISTING_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="field-label" htmlFor="ml-size">
            사이즈 (선택)
          </label>
          <input
            id="ml-size"
            className="field"
            value={size}
            onChange={(e) => setSize(e.target.value)}
            maxLength={30}
            placeholder="예: L / FREE"
          />
        </div>
        <div>
          <label className="field-label" htmlFor="ml-condition">
            상태 메모 (선택)
          </label>
          <input
            id="ml-condition"
            className="field"
            value={condition}
            onChange={(e) => setCondition(e.target.value)}
            maxLength={60}
            placeholder="예: 오염 없음, 소매 약간 마모"
          />
        </div>
      </div>

      <div>
        <label className="field-label" htmlFor="ml-desc">
          설명
        </label>
        <textarea
          id="ml-desc"
          className="field"
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="실측, 거래 방식, 상태 등을 적어 주세요."
        />
      </div>

      <div>
        <label className="field-label" htmlFor="ml-image">
          이미지 주소 (선택)
        </label>
        <input
          id="ml-image"
          className="field"
          value={imageUrl}
          onChange={(e) => setImageUrl(e.target.value)}
          placeholder="https://..."
          inputMode="url"
        />
        <p className="form-note mt-1.5">
          사진은 아직 링크(URL)로만 붙일 수 있어요. 사진 업로드 기능은 Supabase Storage를 켜면 추가할 수 있습니다.
        </p>
      </div>

      {error && <p className="form-error">{error}</p>}

      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary flex-1" disabled={busy}>
          {busy ? '올리는 중…' : '매물 올리기'}
        </button>
      </div>
      {isDemo && (
        <p className="form-note">미리보기 모드: 올린 매물은 이 브라우저에만 저장됩니다.</p>
      )}
    </form>
  );
}
