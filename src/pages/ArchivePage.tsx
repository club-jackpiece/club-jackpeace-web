import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import archiveData from '../data/archive.json';
import type { ArchiveItem } from '../types';
import { BRAND, INSTAGRAM_DM_URL } from '../config';
import { archivePhotoSrc, won } from '../lib/format';
import { Modal } from '../components/Modal';

const ARCHIVE = archiveData as ArchiveItem[];

const CATS: Array<{ value: string; label: string }> = [
  { value: 'ALL', label: 'ALL' },
  { value: 'OUTER', label: 'OUTER' },
  { value: 'TOP', label: 'TOP' },
  { value: 'BOTTOM', label: 'BOTTOM' },
  { value: 'BAG', label: 'BAG' },
  { value: 'HEADWEAR', label: 'HEADWEAR' },
  { value: 'SOLD', label: 'SOLD' },
];

export function ArchivePage() {
  const [cat, setCat] = useState('ALL');
  const [query, setQuery] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [photoIdx, setPhotoIdx] = useState(0);

  const counts = useMemo(() => {
    const sold = ARCHIVE.filter((it) => it.sold).length;
    const reserved = ARCHIVE.filter((it) => !it.sold && it.reserved).length;
    return { total: ARCHIVE.length, sold, reserved, onSale: ARCHIVE.length - sold - reserved };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ARCHIVE.filter((it) => {
      if (cat === 'SOLD') {
        if (!it.sold) return false;
      } else if (cat !== 'ALL' && it.cat !== cat) {
        return false;
      }
      if (!q) return true;
      return [it.brand, it.title, it.era, it.size, it.story, it.cond].join(' ').toLowerCase().includes(q);
    });
  }, [cat, query]);

  const active = activeId ? ARCHIVE.find((it) => it.id === activeId) ?? null : null;

  const openItem = (it: ArchiveItem) => {
    setActiveId(it.id);
    setPhotoIdx(0);
  };

  return (
    <div className="wrap page">
      <div className="sechead">
        <h1 className="sechead-title">ARCHIVE</h1>
        <span className="sechead-sub">
          빈티지 셀렉트 {counts.total}점 · 판매중 {counts.onSale}
          {counts.reserved > 0 ? ` · 예약중 ${counts.reserved}` : ''}
        </span>
      </div>

      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1" role="group" aria-label="카테고리">
        {CATS.map((c) => (
          <button
            key={c.value}
            type="button"
            className="chip"
            aria-pressed={cat === c.value}
            onClick={() => setCat(c.value)}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2 mt-3 pb-1 border-b border-line">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="flex-1 min-w-0 min-h-10 bg-transparent text-[15px] outline-none placeholder:text-faint"
          placeholder="브랜드·아이템 검색 (예: 랭글러, 리바이스, 울, 모자)"
          aria-label="아카이브 검색"
        />
        {query && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQuery('')}>
            지우기
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <p className="text-[14px] text-muted py-12 text-center">조건에 맞는 아이템이 없어요.</p>
      ) : (
        <div className="archive-grid">
          {filtered.map((it) => (
            <button
              key={it.id}
              type="button"
              className={`archive-item ${it.sold ? 'is-sold' : it.reserved ? 'is-reserved' : ''}`}
              onClick={() => openItem(it)}
              aria-label={`${it.title} 상세 보기`}
            >
              <div className="archive-photo">
                {it.sold ? (
                  <span className="stamp stamp-sold">SOLD</span>
                ) : it.reserved ? (
                  <span className="stamp stamp-reserved">RESERVED</span>
                ) : null}
                <img src={archivePhotoSrc(it.photos[0])} alt={it.title} loading="lazy" />
                <span className="era-mark">{it.era}</span>
              </div>
              <div className="display text-[15px] font-semibold tracking-[0.04em] text-muted uppercase mt-2">
                {it.brand}
              </div>
              <div className="text-[14px] font-medium leading-[1.38] mt-0.5 line-clamp-2">{it.title}</div>
              <div
                className={`display text-[20px] font-bold tracking-[0.02em] mt-0.5 ${
                  it.sold ? 'text-muted line-through' : ''
                }`}
              >
                {it.sold ? `SOLD · ${won(it.price)}` : it.reserved ? `예약중 · ${won(it.price)}` : won(it.price)}
              </div>
            </button>
          ))}
        </div>
      )}

      <div className="form-note mt-10 pt-4 border-t border-line space-y-1">
        <p>
          배송비는 표시가 포함(택배 선불) 기준입니다. 단벌 빈티지 특성상 상세 상태·실측은 구매 전 번개장터 또는 인스타 DM으로 한 번 더
          확인해 주세요.
        </p>
        <p className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
          <a className="underline" href={BRAND.bunjang} target="_blank" rel="noopener noreferrer">
            번개장터 상점 ↗
          </a>
          <Link className="underline" to={`/messages/${BRAND.instagram}`}>
            클럽에서 DM 보내기 (@{BRAND.instagram})
          </Link>
        </p>
      </div>

      <Modal
        open={active !== null}
        onClose={() => setActiveId(null)}
        title={active ? active.code : ''}
      >
        {active && (
          <div>
            <div className="relative aspect-[3/4] bg-surface overflow-hidden">
              {active.sold ? (
                <span className="stamp stamp-sold">SOLD</span>
              ) : active.reserved ? (
                <span className="stamp stamp-reserved">RESERVED</span>
              ) : null}
              <img
                src={archivePhotoSrc(active.photos[photoIdx] ?? active.photos[0])}
                alt={active.title}
                className="w-full h-full object-cover"
              />
              {active.photos.length > 1 && (
                <div className="absolute bottom-2 right-2 flex gap-1.5">
                  {active.photos.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      className={`mono text-[12px] min-w-8 min-h-8 border ${
                        i === photoIdx
                          ? 'bg-ink text-bg border-ink'
                          : 'bg-bg/80 text-ink border-linestrong'
                      }`}
                      onClick={() => setPhotoIdx(i)}
                      aria-label={`사진 ${i + 1}`}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4">
              <div className="display text-[15px] font-semibold tracking-[0.04em] text-muted uppercase">
                {active.brand}
              </div>
              <h4 className="text-[19px] font-bold leading-snug mt-1">{active.title}</h4>
              <div className="flex items-baseline gap-2 mt-2">
                <span className={`display text-[28px] font-bold tracking-[0.02em] ${active.sold ? 'text-muted' : ''}`}>
                  {won(active.price)}
                </span>
                <span className="text-[12px] text-muted">택배비 포함 기준</span>
              </div>

              <div className="grid grid-cols-2 gap-px bg-line border border-line mt-4">
                <div className="bg-bg p-3">
                  <div className="field-label">시대 / 연식</div>
                  <div className="text-[14px]">{active.era}</div>
                </div>
                <div className="bg-bg p-3">
                  <div className="field-label">표기 사이즈</div>
                  <div className="text-[14px]">{active.size}</div>
                </div>
                <div className="bg-bg p-3 col-span-2">
                  <div className="field-label">상태 체크</div>
                  <div className="text-[14px] leading-relaxed">{active.cond}</div>
                </div>
              </div>

              <div className="mt-4">
                <div className="field-label">아카이브 노트</div>
                <p className="text-[14px] leading-[1.7]">{active.story}</p>
              </div>

              <div className="flex flex-col gap-2 mt-5">
                <a
                  className="btn btn-primary btn-block"
                  href={active.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {active.sold ? 'SOLD · 번개장터에서 보기' : '번개장터에서 구매하기'} ↗
                </a>
                <div className="grid grid-cols-2 gap-2">
                  <a className="btn" href={INSTAGRAM_DM_URL} target="_blank" rel="noopener noreferrer">
                    인스타 DM
                  </a>
                  <Link className="btn" to={`/messages/${BRAND.instagram}`} onClick={() => setActiveId(null)}>
                    클럽에서 DM
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
