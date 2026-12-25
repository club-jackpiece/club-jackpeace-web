import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import * as api from '../lib/api';
import { translateError } from '../lib/errors';
import { timeAgo, won } from '../lib/format';
import { useFollowState } from '../lib/hooks';
import { useRealtime } from '../lib/realtime';
import { useAuth } from '../context/AuthContext';
import { Monogram } from '../components/Monogram';
import { VerifiedBadge } from '../components/VerifiedBadge';
import { InstaLink } from '../components/Links';
import {
  LISTING_STATUS_LABEL,
  POST_CATEGORY_LABEL,
  type MarketListing,
  type Post,
  type Profile,
  type Studio,
} from '../types';

export function MemberProfilePage() {
  const params = useParams<{ handle: string }>();
  const handle = (params.handle ?? '').toLowerCase();
  const { user } = useAuth();
  const { following, counts, toggle } = useFollowState(user?.id);

  const [profile, setProfile] = useState<Profile | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [listings, setListings] = useState<MarketListing[]>([]);
  const [studios, setStudios] = useState<Studio[]>([]);

  const loadProfile = useCallback(async () => {
    try {
      const p = await api.getPublicProfileByHandle(handle);
      setProfile(p);
      setError(null);
    } catch (e) {
      setError(translateError(e));
    } finally {
      setLoaded(true);
    }
  }, [handle]);

  useEffect(() => {
    setLoaded(false);
    void loadProfile();
  }, [loadProfile]);

  useRealtime(['profiles'], loadProfile);

  // 이 사람이 남긴 글 · 매물 · 스튜디오
  useEffect(() => {
    if (!profile) {
      setPosts([]);
      setListings([]);
      setStudios([]);
      return;
    }
    let active = true;
    void (async () => {
      try {
        const [ps, ls, ss] = await Promise.all([api.listPosts(), api.listListings(), api.listStudios()]);
        if (!active) return;
        setPosts(ps.filter((p) => p.author_id === profile.id).slice(0, 5));
        setListings(ls.filter((l) => l.seller_id === profile.id).slice(0, 5));
        setStudios(ss.filter((s) => s.owner_id === profile.id));
      } catch {
        /* 목록은 있어도 없어도 되는 보조 정보 */
      }
    })();
    return () => {
      active = false;
    };
  }, [profile]);

  if (!loaded) {
    return (
      <div className="wrap page">
        <p className="text-[14px] text-muted">불러오는 중…</p>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="wrap page">
        <p className="text-[14px] text-muted mb-4">
          @{handle} 프로필을 찾을 수 없어요. 인스타그램 아이디(영문 소문자)를 확인해 주세요.
        </p>
        <Link to="/members" className="btn">
          멤버 목록으로
        </Link>
      </div>
    );
  }

  const isMe = user?.id === profile.id;
  const isFollowing = following.has(profile.id);
  const c = counts[profile.id];

  const onToggleFollow = async () => {
    setActionError(null);
    try {
      await toggle(profile.id);
    } catch (e) {
      setActionError(translateError(e));
    }
  };

  return (
    <div className="wrap page max-w-[760px]">
      <Link to="/members" className="brand-meta hover:text-ink">
        ← 멤버
      </Link>

      {error && <p className="form-error mt-3">{error}</p>}

      <section className="flex items-start gap-4 sm:gap-5 mt-4">
        <Monogram handle={profile.handle} size="xl" verified={profile.verified} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-[22px] sm:text-[28px] font-bold leading-tight">{profile.display_name}</h1>
            {profile.verified && <VerifiedBadge />}
          </div>
          <a
            href={`https://www.instagram.com/${encodeURIComponent(profile.handle)}/`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[14px] text-muted hover:text-ink"
          >
            @{profile.handle} ↗
          </a>
          {profile.bio && (
            <p className="text-[14.5px] leading-[1.65] mt-2.5 whitespace-pre-wrap">{profile.bio}</p>
          )}
        </div>
      </section>

      <div className="flex items-center gap-5 mt-5 pb-4 border-b border-line">
        <div>
          <span className="display text-[24px] font-bold">{c?.follower_count ?? 0}</span>
          <span className="text-[12px] text-muted ml-1.5">팔로워</span>
        </div>
        <div>
          <span className="display text-[24px] font-bold">{c?.following_count ?? 0}</span>
          <span className="text-[12px] text-muted ml-1.5">팔로잉</span>
        </div>
        <div className="ml-auto text-[12px] text-muted">{timeAgo(profile.created_at)}에 가입</div>
      </div>

      {actionError && <p className="form-error mt-3">{actionError}</p>}

      <div className="flex flex-wrap gap-2 mt-4">
        {isMe ? (
          <Link to="/me" className="btn btn-primary btn-sm">
            내 프로필 편집
          </Link>
        ) : user ? (
          <>
            <button
              type="button"
              className={`btn btn-sm ${isFollowing ? '' : 'btn-primary'}`}
              aria-pressed={isFollowing}
              onClick={() => void onToggleFollow()}
            >
              {isFollowing ? '팔로잉' : '팔로우'}
            </button>
            <Link to={`/messages/${profile.handle}`} className="btn btn-sm">
              DM 보내기
            </Link>
          </>
        ) : (
          <>
            <Link to={`/login?next=${encodeURIComponent(`/u/${profile.handle}`)}`} className="btn btn-primary btn-sm">
              팔로우
            </Link>
            <Link to={`/messages/${profile.handle}`} className="btn btn-sm">
              DM 보내기
            </Link>
          </>
        )}
        <InstaLink handle={profile.handle} label="인스타그램" />
      </div>

      {studios.length > 0 && (
        <section className="mt-10">
          <div className="sechead">
            <h2 className="sechead-title">STUDIO</h2>
            <span className="sechead-sub">{studios.length}곳</span>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {studios.map((s) => (
              <Link key={s.id} to={`/studios/${s.id}`} className="card p-4 hover:border-linestrong transition-colors">
                <div className="mono text-[11px] text-accent tracking-[0.04em]">{s.field || 'STUDIO'}</div>
                <div className="text-[16px] font-bold mt-1.5">{s.name}</div>
                <p className="text-[13px] text-muted mt-1.5 leading-relaxed line-clamp-2">{s.description}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {posts.length > 0 && (
        <section className="mt-10">
          <div className="sechead">
            <h2 className="sechead-title">POSTS</h2>
            <span className="sechead-sub">최근 글</span>
          </div>
          <div>
            {posts.map((p) => (
              <Link key={p.id} to={`/community/${p.id}`} className="row-item">
                <div className="flex items-center gap-2">
                  <span className="tag tag-muted">{POST_CATEGORY_LABEL[p.category] ?? p.category}</span>
                  <span className="text-[12px] text-muted">{timeAgo(p.created_at)}</span>
                </div>
                <div className="text-[15px] font-semibold mt-1.5 leading-snug">{p.title}</div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {listings.length > 0 && (
        <section className="mt-10">
          <div className="sechead">
            <h2 className="sechead-title">MARKET</h2>
            <span className="sechead-sub">장터 매물</span>
          </div>
          <div>
            {listings.map((l) => (
              <Link key={l.id} to={`/market/${l.id}`} className="row-item">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`tag ${
                      l.status === 'active' ? 'tag-accent' : l.status === 'reserved' ? 'tag-ink' : 'tag-muted'
                    }`}
                  >
                    {LISTING_STATUS_LABEL[l.status]}
                  </span>
                  <span className="display text-[18px] font-bold">{won(l.price)}</span>
                </div>
                <div className="text-[15px] font-semibold mt-1.5">{l.title}</div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
