import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import * as api from '../lib/api';
import { translateError } from '../lib/errors';
import { formatDate, timeAgo } from '../lib/format';
import { useRealtime } from '../lib/realtime';
import { useAuth } from '../context/AuthContext';
import { LoginRequired } from '../components/LoginRequired';
import { Monogram } from '../components/Monogram';
import { VerifiedBadge } from '../components/VerifiedBadge';
import { InstaLink } from '../components/Links';
import type { DmMessage, Profile } from '../types';

export function DmThreadPage() {
  const params = useParams<{ handle: string }>();
  const handle = (params.handle ?? '').toLowerCase();
  const { user, profile: me, ready } = useAuth();

  const [peer, setPeer] = useState<Profile | null>(null);
  const [peerLoaded, setPeerLoaded] = useState(false);
  const [messages, setMessages] = useState<DmMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const loadPeer = useCallback(async () => {
    try {
      setPeer(await api.getPublicProfileByHandle(handle));
    } catch (e) {
      setError(translateError(e));
    } finally {
      setPeerLoaded(true);
    }
  }, [handle]);

  useEffect(() => {
    setPeerLoaded(false);
    setPeer(null);
    void loadPeer();
  }, [loadPeer]);

  const loadMessages = useCallback(async () => {
    if (!user || !peer) {
      setMessages([]);
      return;
    }
    try {
      const rows = await api.listDmMessages(user.id, peer.id);
      setMessages(rows);
      setError(null);

      // 상대가 보낸 안 읽은 메시지가 있으면 읽음 처리 (받는 사람만 할 수 있음)
      const hasUnread = rows.some((m) => m.receiver_id === user.id && !m.read_at);
      if (hasUnread) {
        try {
          await api.markDmRead(user.id, peer.id);
        } catch (e) {
          console.error('[dm] 읽음 처리 실패', e);
        }
      }
    } catch (e) {
      setError(translateError(e));
    }
  }, [user, peer]);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  useRealtime(['dm_messages'], loadMessages);

  // 새 메시지가 오면 맨 아래로
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  const lastMineId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].sender_id === user?.id) return messages[i].id;
    }
    return null;
  }, [messages, user]);

  const onSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !peer || !input.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await api.sendDm(user.id, peer.id, input);
      setInput('');
      await loadMessages();
    } catch (err) {
      setError(translateError(err));
    } finally {
      setBusy(false);
    }
  };

  if (!ready)
    return (
      <div className="wrap page">
        <p className="text-[14px] text-muted">불러오는 중…</p>
      </div>
    );

  if (!user) {
    return (
      <div className="wrap page max-w-[760px]">
        <Link to="/messages" className="brand-meta hover:text-ink">
          ← 메시지
        </Link>
        <div className="mt-4">
          <LoginRequired message="1:1 메시지는 로그인한 회원만 볼 수 있어요." />
        </div>
      </div>
    );
  }

  if (!peerLoaded) {
    return (
      <div className="wrap page">
        <p className="text-[14px] text-muted">불러오는 중…</p>
      </div>
    );
  }

  if (!peer) {
    return (
      <div className="wrap page">
        <p className="text-[14px] text-muted mb-4">@{handle} 멤버를 찾을 수 없어요.</p>
        <Link to="/members" className="btn">
          멤버 목록으로
        </Link>
      </div>
    );
  }

  const isSelf = peer.id === user.id;

  return (
    <div className="wrap page max-w-[760px] flex flex-col" style={{ minHeight: '60dvh' }}>
      <Link to="/messages" className="brand-meta hover:text-ink">
        ← 메시지
      </Link>

      {/* 상대 정보 */}
      <div className="flex items-center gap-3 mt-3 pb-4 border-b border-line">
        <Monogram handle={peer.handle} size="md" verified={peer.verified} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[16px] font-bold">{peer.display_name}</span>
            {peer.verified && <VerifiedBadge />}
          </div>
          <div className="text-[13px] text-muted">@{peer.handle}</div>
        </div>
        <Link to={`/u/${peer.handle}`} className="btn btn-sm">
          프로필
        </Link>
        <InstaLink handle={peer.handle} label="인스타" />
      </div>

      {isSelf ? (
        <p className="text-[14px] text-muted mt-6">자기 자신에게는 메시지를 보낼 수 없어요.</p>
      ) : (
        <>
          <div className="flex-1 py-5 space-y-2.5 overflow-y-auto">
            {messages.length === 0 ? (
              <p className="text-[14px] text-muted text-center py-10">
                아직 대화가 없어요. @{peer.handle} 에게 첫 메시지를 보내보세요.
              </p>
            ) : (
              messages.map((m, i) => {
                const mine = m.sender_id === user.id;
                const prev = i > 0 ? messages[i - 1] : null;
                const showDate = !prev || formatDate(prev.created_at) !== formatDate(m.created_at);
                return (
                  <div key={m.id}>
                    {showDate && (
                      <div className="mono text-[11px] text-muted text-center py-2">
                        {formatDate(m.created_at)}
                      </div>
                    )}
                    <div className={`flex items-end gap-2 ${mine ? 'justify-end' : 'justify-start'}`}>
                      {!mine && <Monogram handle={peer.handle} size="sm" verified={peer.verified} />}
                      <div className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                        <div className={`bubble ${mine ? 'bubble-me' : 'bubble-peer'}`}>{m.body}</div>
                        <div className="mono text-[10.5px] text-muted mt-1">
                          {timeAgo(m.created_at)}
                          {mine && m.id === lastMineId ? (m.read_at ? ' · 읽음' : ' · 전송됨') : ''}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={endRef} />
          </div>

          {error && <p className="form-error mb-3">{error}</p>}

          <form onSubmit={onSend} className="sticky bottom-0 bg-bg pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] border-t border-line flex items-end gap-2">
            <textarea
              className="field flex-1"
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`@${peer.handle} 에게 메시지 보내기`}
              maxLength={2000}
              aria-label="메시지 입력"
            />
            <button type="submit" className="btn btn-primary" disabled={busy || !input.trim()}>
              {busy ? '…' : '보내기'}
            </button>
          </form>

          <p className="form-note mt-2">
            이 대화는 나(@{me?.handle})와 @{peer.handle} 만 볼 수 있습니다.
          </p>
        </>
      )}
    </div>
  );
}
