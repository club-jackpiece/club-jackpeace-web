import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import * as api from '../lib/api';
import { translateError } from '../lib/errors';
import { instagramProfileUrl } from '../config';
import { timeAgo } from '../lib/format';
import { useFollowState, useProfileMap } from '../lib/hooks';
import { useRealtime } from '../lib/realtime';
import { useAuth } from '../context/AuthContext';
import { Monogram } from '../components/Monogram';
import { VerifiedBadge } from '../components/VerifiedBadge';
import type { LoungeMessage } from '../types';

export function MembersPage() {
  const { user, profile: me } = useAuth();
  const { profiles, byId, error } = useProfileMap();
  const { following, counts, toggle } = useFollowState(user?.id);
  const location = useLocation();

  const [lounge, setLounge] = useState<LoungeMessage[]>([]);
  const [loungeInput, setLoungeInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [loungeError, setLoungeError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadLounge = useCallback(async () => {
    try {
      setLounge(await api.listLounge());
      setLoungeError(null);
    } catch (e) {
      setLoungeError(translateError(e));
    }
  }, []);

  useEffect(() => {
    void loadLounge();
  }, [loadLounge]);

  useRealtime(['lounge_messages'], loadLounge);

  // /members#lounge 로 들어오면 LOUNGE 섹션으로 스크롤
  useEffect(() => {
    if (location.hash === '#lounge') {
      const t = setTimeout(() => {
        document.getElementById('lounge')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
      return () => clearTimeout(t);
    }
  }, [location.hash]);

  const onToggleFollow = async (targetId: string) => {
    setActionError(null);
    try {
      await toggle(targetId);
    } catch (e) {
      setActionError(translateError(e));
    }
  };

  const onSendLounge = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !loungeInput.trim()) return;
    setBusy(true);
    setLoungeError(null);
    try {
      await api.sendLounge(user.id, loungeInput);
      setLoungeInput('');
      await loadLounge();
    } catch (err) {
      setLoungeError(translateError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="wrap page">
      <div className="sechead">
        <h1 className="sechead-title">MEMBERS</h1>
        <span className="sechead-sub">인스타 아이디 · 팔로우 · 1:1 DM</span>
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-[13px] text-muted">
          {me ? `@${me.handle} 로 참여 중${me.verified ? ' · 인증됨' : ''}` : '로그인하면 팔로우와 1:1 DM을 쓸 수 있어요.'}
        </p>
        <Link to={me ? '/me' : '/login?next=/members'} className="btn btn-sm">
          {me ? '내 프로필' : '로그인 / 가입'}
        </Link>
      </div>

      {error && <p className="form-error mt-4">{translateError(error)}</p>}
      {actionError && <p className="form-error mt-4">{actionError}</p>}

      {profiles.length === 0 ? (
        <p className="text-[14px] text-muted py-12 text-center">아직 등록된 멤버가 없어요.</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 mt-4">
          {profiles.map((p) => {
            const isMe = user?.id === p.id;
            const isFollowing = following.has(p.id);
            const c = counts[p.id];
            return (
              <div key={p.id} className="card p-4 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/u/${p.handle}`} aria-label={`${p.display_name} 프로필`}>
                    <Monogram handle={p.handle} size="md" verified={p.verified} />
                  </Link>
                  {p.verified && <VerifiedBadge />}
                </div>

                <Link to={`/u/${p.handle}`} className="mt-3 block min-w-0">
                  <div className="text-[15px] font-bold leading-tight truncate">{p.display_name}</div>
                </Link>
                <a
                  href={instagramProfileUrl(p.handle)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[12.5px] text-muted hover:text-ink truncate"
                >
                  @{p.handle} ↗
                </a>

                <div className="mono text-[11px] text-muted mt-2">
                  팔로워 {c?.follower_count ?? 0} · 팔로잉 {c?.following_count ?? 0}
                </div>

                <div className="flex gap-1.5 mt-3 pt-3 border-t border-line">
                  {isMe ? (
                    <Link to="/me" className="btn btn-sm flex-1">
                      내 프로필
                    </Link>
                  ) : user ? (
                    <>
                      <button
                        type="button"
                        className={`btn btn-sm flex-1 ${isFollowing ? '' : 'btn-primary'}`}
                        aria-pressed={isFollowing}
                        onClick={() => void onToggleFollow(p.id)}
                      >
                        {isFollowing ? '팔로잉' : '팔로우'}
                      </button>
                      <Link to={`/messages/${p.handle}`} className="btn btn-sm">
                        DM
                      </Link>
                    </>
                  ) : (
                    <>
                      <Link to={`/login?next=${encodeURIComponent(`/u/${p.handle}`)}`} className="btn btn-primary btn-sm flex-1">
                        팔로우
                      </Link>
                      <Link to={`/messages/${p.handle}`} className="btn btn-sm">
                        DM
                      </Link>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* LOUNGE */}
      <section id="lounge" className="mt-12 scroll-mt-16">
        <div className="sechead">
          <h2 className="sechead-title">LOUNGE</h2>
          <span className="sechead-sub">공개 톡 · 모든 멤버에게 보임</span>
        </div>

        {lounge.length === 0 ? (
          <p className="text-[14px] text-muted py-4">아직 남긴 이야기가 없어요. 첫 마디를 남겨보세요.</p>
        ) : (
          <div>
            {lounge.map((m) => {
              const author = byId[m.author_id];
              const mine = user?.id === m.author_id;
              return (
                <div key={m.id} className="flex gap-3 py-3.5 border-b border-line">
                  <Monogram handle={author?.handle ?? 'jp'} size="sm" verified={author?.verified} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap text-[13px]">
                      <span className="font-semibold">{author?.display_name ?? '알 수 없음'}</span>
                      {author && (
                        <a
                          href={instagramProfileUrl(author.handle)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-muted hover:text-ink"
                        >
                          @{author.handle} ↗
                        </a>
                      )}
                      <span className="text-[12px] text-muted">{timeAgo(m.created_at)}</span>
                      {mine && <span className="tag tag-muted">나</span>}
                    </div>
                    <p className="text-[14.5px] leading-[1.65] mt-1 whitespace-pre-wrap break-words">{m.body}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {loungeError && <p className="form-error mt-3">{loungeError}</p>}

        {user ? (
          <form onSubmit={onSendLounge} className="flex gap-2 mt-4">
            <input
              className="field flex-1"
              value={loungeInput}
              onChange={(e) => setLoungeInput(e.target.value)}
              placeholder="한 마디 남기기"
              maxLength={500}
              aria-label="LOUNGE 메시지"
            />
            <button type="submit" className="btn btn-primary" disabled={busy || !loungeInput.trim()}>
              보내기
            </button>
          </form>
        ) : (
          <p className="form-note mt-4">
            공개 톡에 글을 남기려면{' '}
            <Link to={`/login?next=${encodeURIComponent('/members')}`} className="underline text-ink">
              로그인
            </Link>
            이 필요해요.
          </p>
        )}

        <p className="form-note mt-4">
          LOUNGE는 모든 멤버가 함께 보는 공개 공간입니다. 1:1 메시지는 프로필의 [DM] 버튼으로 보내고, 그 대화는 나와 상대만 볼 수
          있습니다.
        </p>
      </section>
    </div>
  );
}
