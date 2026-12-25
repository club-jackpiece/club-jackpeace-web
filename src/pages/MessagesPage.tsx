import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '../lib/api';
import { translateError } from '../lib/errors';
import { excerpt, timeAgo } from '../lib/format';
import { useProfileMap } from '../lib/hooks';
import { useRealtime } from '../lib/realtime';
import { useAuth } from '../context/AuthContext';
import { LoginRequired } from '../components/LoginRequired';
import { Monogram } from '../components/Monogram';
import { VerifiedBadge } from '../components/VerifiedBadge';

export function MessagesPage() {
  const { user, ready } = useAuth();
  const { byId } = useProfileMap();

  const [items, setItems] = useState<api.DmInboxItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setItems([]);
      setLoaded(true);
      return;
    }
    try {
      setItems(await api.listDmInbox(user.id));
      setError(null);
    } catch (e) {
      setError(translateError(e));
    } finally {
      setLoaded(true);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  useRealtime(['dm_messages'], load);

  if (!ready) {
    return (
      <div className="wrap page">
        <p className="text-[14px] text-muted">불러오는 중…</p>
      </div>
    );
  }

  return (
    <div className="wrap page max-w-[760px]">
      <div className="sechead">
        <h1 className="sechead-title">메시지</h1>
        <span className="sechead-sub">1:1 비공개 대화</span>
      </div>

      {!user ? (
        <LoginRequired message="메시지는 로그인하면 볼 수 있어요. 나와 상대만 읽을 수 있는 1:1 비공개 대화입니다." />
      ) : error ? (
        <p className="form-error">{error}</p>
      ) : !loaded ? (
        <p className="text-[14px] text-muted py-6">불러오는 중…</p>
      ) : items.length === 0 ? (
        <div className="card p-5">
          <p className="text-[14px] text-muted leading-relaxed">
            아직 대화가 없어요. 멤버 목록이나 장터·스튜디오 페이지에서 [DM 보내기]를 눌러 첫 메시지를 보내보세요.
          </p>
          <Link to="/members" className="btn btn-primary btn-sm mt-3">
            멤버 둘러보기
          </Link>
        </div>
      ) : (
        <div>
          {items.map((it) => {
            const peer = byId[it.peer_id];
            const mine = it.last_message.sender_id === user.id;
            return (
              <Link key={it.peer_id} to={`/messages/${peer?.handle ?? it.peer_id}`} className="row-item">
                <div className="flex items-center gap-3">
                  <Monogram handle={peer?.handle ?? 'jp'} size="md" verified={peer?.verified} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[15px] font-bold truncate">{peer?.display_name ?? '알 수 없음'}</span>
                      {peer?.verified && <VerifiedBadge />}
                      <span className="text-[12px] text-muted ml-auto whitespace-nowrap">
                        {timeAgo(it.last_message.created_at)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <p className="text-[13.5px] text-muted truncate flex-1">
                        {mine ? '나: ' : ''}
                        {excerpt(it.last_message.body, 60)}
                      </p>
                      {it.unread > 0 && (
                        <span className="tag tag-solid mono">{it.unread}</span>
                      )}
                    </div>
                    <div className="text-[12px] text-muted">@{peer?.handle ?? ''}</div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <p className="form-note mt-8 pt-4 border-t border-line">
        메시지는 보낸 사람과 받는 사람만 읽을 수 있습니다. 데이터베이스 보안 규칙(RLS)이 다른 회원의 접근을 차단합니다.
      </p>
    </div>
  );
}
