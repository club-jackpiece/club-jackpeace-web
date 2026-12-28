import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import archiveData from '../data/archive.json';
import type { ArchiveItem, Post, Studio } from '../types';
import { POST_CATEGORY_LABEL } from '../types';
import * as api from '../lib/api';
import { archivePhotoSrc, timeAgo, won } from '../lib/format';
import { useProfileMap } from '../lib/hooks';
import { useRealtime } from '../lib/realtime';
import { InstallPrompt } from '../components/InstallPrompt';

const ARCHIVE = archiveData as ArchiveItem[];

const TILES: Array<{ no: string; to: string; title: string; sub: string }> = [
  { no: '01', to: '/archive', title: '아카이브', sub: `선별 빈티지 ${ARCHIVE.length}` },
  { no: '02', to: '/market', title: '장터', sub: '개인 간 중고거래' },
  { no: '03', to: '/community', title: '커뮤니티', sub: '작업과 이야기' },
  { no: '04', to: '/studios', title: '스튜디오', sub: '소개와 예약' },
];

export function HomePage() {
  const { byId } = useProfileMap();
  const [posts, setPosts] = useState<Post[]>([]);
  const [studios, setStudios] = useState<Studio[]>([]);

  const load = useCallback(async () => {
    try {
      const [p, s] = await Promise.all([api.listPosts(), api.listStudios()]);
      setPosts(p);
      setStudios(s);
    } catch (e) {
      console.error('[home]', e);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useRealtime(['posts', 'studios'], load);

const HOME_FEATURED_IDS = ['jp-41', 'jp-40', 'jp-35', 'jp-24'];

  const archivePreview = useMemo(() => {
    const pinned = HOME_FEATURED_IDS.map((id) => ARCHIVE.find((it) => it.id === id && !it.sold)).filter(
      (it): it is ArchiveItem => Boolean(it)
    );
    if (pinned.length >= 4) return pinned.slice(0, 4);
    const rest = ARCHIVE.filter((it) => !it.sold && !HOME_FEATURED_IDS.includes(it.id));
    return [...pinned, ...rest].slice(0, 4);
  }, []);

  return (
    <div className="wrap page">
      {/* 승인된 소개 문구 */}
      <section className="pb-6 border-b border-line">
        <h1 className="text-[24px] sm:text-[34px] font-bold leading-[1.3] tracking-[-0.02em]">
          안녕하세요, 클럽 잭피스입니다.
        </h1>
        <p className="mt-3 text-[15px] sm:text-[18px] leading-[1.8] text-muted">
          작업과 제품, 브랜드의 이야기를 공유하고
          <br />
          예약과 거래까지 한곳에서 이어집니다.
          <br />
          지금 이곳에서 서로의 이야기를 나눠보세요.
        </p>
      </section>

      <section className="grid grid-cols-2 md:grid-cols-4 gap-2.5 mt-5">
        {TILES.map((t) => (
          <Link
            key={t.to}
            to={t.to}
            className="card px-4 py-4 hover:border-linestrong transition-colors"
          >
            <div className="mono text-[11px] text-accent mb-2.5">{t.no}</div>
            <div className="text-[16px] font-bold leading-tight">{t.title}</div>
            <div className="text-[12px] text-muted mt-1">{t.sub}</div>
          </Link>
        ))}
      </section>

      <div className="mt-4">
        <InstallPrompt />
      </div>

      {/* COMMUNITY */}
      <section className="mt-10">
        <div className="sechead">
          <h2 className="sechead-title">COMMUNITY</h2>
          <Link to="/community" className="btn btn-sm">
            더 보기
          </Link>
        </div>
        {posts.length === 0 ? (
          <p className="text-[14px] text-muted py-4">아직 올라온 이야기가 없어요.</p>
        ) : (
          <div>
            {posts.slice(0, 3).map((p) => {
              const author = byId[p.author_id];
              return (
                <Link key={p.id} to={`/community/${p.id}`} className="row-item">
                  <div className="flex items-center gap-2">
                    <span className="tag tag-muted">{POST_CATEGORY_LABEL[p.category] ?? p.category}</span>
                    <span className="text-[12px] text-muted">{timeAgo(p.created_at)}</span>
                  </div>
                  <div className="text-[15px] font-semibold mt-1.5 leading-snug">{p.title}</div>
                  <div className="text-[12px] text-muted mt-1">
                    {author ? `@${author.handle}` : '알 수 없음'}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* STUDIOS */}
      <section className="mt-10">
        <div className="sechead">
          <h2 className="sechead-title">STUDIOS</h2>
          <Link to="/studios" className="btn btn-sm">
            더 보기
          </Link>
        </div>
        {studios.length === 0 ? (
          <p className="text-[14px] text-muted py-4">아직 등록된 스튜디오가 없어요.</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {studios.slice(0, 3).map((s) => (
              <Link key={s.id} to={`/studios/${s.id}`} className="card p-4 hover:border-linestrong transition-colors">
                <div className="mono text-[11px] text-accent tracking-[0.04em]">{s.field || 'STUDIO'}</div>
                <div className="text-[16px] font-bold mt-1.5">{s.name}</div>
                <p className="text-[13px] text-muted mt-1.5 leading-relaxed line-clamp-2">{s.description}</p>
                <div className="brand-meta mt-3">{[s.location, s.hours].filter(Boolean).join(' · ')}</div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* ARCHIVE */}
      <section className="mt-10">
        <div className="sechead">
          <h2 className="sechead-title">ARCHIVE</h2>
          <Link to="/archive" className="btn btn-sm">
            더 보기
          </Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-3 gap-y-5">
          {archivePreview.map((it) => (
            <Link key={it.id} to="/archive" className="archive-item">
              <div className="archive-photo">
                <img src={archivePhotoSrc(it.photos[0])} alt={it.title} loading="lazy" />
              </div>
              <div className="display text-[15px] font-semibold tracking-[0.04em] text-muted uppercase mt-2">
                {it.brand}
              </div>
              <div className="text-[13.5px] font-medium leading-[1.4] mt-0.5 line-clamp-2">{it.title}</div>
              <div className="display text-[19px] font-bold tracking-[0.02em] mt-0.5">{won(it.price)}</div>
            </Link>
          ))}
        </div>
      </section>

      <p className="form-note mt-10 pt-4 border-t border-line">
        클럽 잭피스는 인스타그램에서 바로 들어오는 분들을 위해 만들었습니다. 홈 화면에 추가하면 앱처럼 열립니다.
      </p>
    </div>
  );
}
