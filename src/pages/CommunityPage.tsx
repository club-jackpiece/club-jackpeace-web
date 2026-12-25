import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import * as api from '../lib/api';
import { translateError } from '../lib/errors';
import { excerpt, timeAgo } from '../lib/format';
import { useProfileMap } from '../lib/hooks';
import { useRealtime } from '../lib/realtime';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import {
  POST_CATEGORIES,
  POST_CATEGORY_LABEL,
  type Post,
  type PostCategory,
} from '../types';

export function CommunityPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { byId } = useProfileMap();

  const [posts, setPosts] = useState<Post[]>([]);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [filter, setFilter] = useState<'ALL' | PostCategory>('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [p, c] = await Promise.all([api.listPosts(), api.listPostCommentCounts()]);
      setPosts(p);
      setCounts(c);
      setLoadError(null);
    } catch (e) {
      setLoadError(translateError(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useRealtime(['posts', 'post_comments'], load);

  useEffect(() => {
    if (searchParams.get('new') === '1' && user) {
      setFormOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, user, setSearchParams]);

  const filtered = useMemo(
    () => posts.filter((p) => filter === 'ALL' || p.category === filter),
    [posts, filter]
  );

  const openForm = () => {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent('/community?new=1')}`);
      return;
    }
    setFormOpen(true);
  };

  return (
    <div className="wrap page">
      <div className="sechead">
        <h1 className="sechead-title">커뮤니티</h1>
        <span className="sechead-sub">작업 · 제품 · 브랜드 이야기</span>
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar" role="group" aria-label="글 분류">
          <button type="button" className="chip" aria-pressed={filter === 'ALL'} onClick={() => setFilter('ALL')}>
            전체
          </button>
          {POST_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              className="chip"
              aria-pressed={filter === c}
              onClick={() => setFilter(c)}
            >
              {POST_CATEGORY_LABEL[c]}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={openForm}>
          + 글쓰기
        </button>
      </div>

      {loadError && <p className="form-error mt-4">{loadError}</p>}

      <div className="mt-3">
        {filtered.length === 0 ? (
          <p className="text-[14px] text-muted py-12 text-center">
            {posts.length === 0 ? '아직 올라온 글이 없어요. 첫 이야기를 남겨보세요.' : '이 분류에는 아직 글이 없어요.'}
          </p>
        ) : (
          filtered.map((p) => {
            const author = byId[p.author_id];
            return (
              <Link key={p.id} to={`/community/${p.id}`} className="row-item">
                <div className="flex items-center gap-2">
                  <span className="tag tag-muted">{POST_CATEGORY_LABEL[p.category] ?? p.category}</span>
                  <span className="text-[12px] text-muted">{timeAgo(p.created_at)}</span>
                </div>
                <div className="text-[16px] font-semibold mt-1.5 leading-snug">{p.title}</div>
                <p className="text-[13.5px] text-muted mt-1 leading-relaxed line-clamp-2">{excerpt(p.body, 110)}</p>
                <div className="flex items-center justify-between gap-2 mt-2 text-[12px] text-muted">
                  <span>@{author?.handle ?? 'unknown'}{author?.verified ? ' · 인증' : ''}</span>
                  <span className="mono whitespace-nowrap">댓글 {counts[p.id] ?? 0}</span>
                </div>
              </Link>
            );
          })
        )}
      </div>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="NEW POST">
        {user && (
          <PostForm
            userId={user.id}
            onDone={(created) => {
              setFormOpen(false);
              navigate(`/community/${created.id}`);
            }}
          />
        )}
      </Modal>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function PostForm({ userId, onDone }: { userId: string; onDone: (created: Post) => void }) {
  const [category, setCategory] = useState<PostCategory>('chat');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim()) return setError('제목을 입력해 주세요.');
    if (!body.trim()) return setError('내용을 입력해 주세요.');
    setBusy(true);
    try {
      const created = await api.createPost(userId, { category, title, body });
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
        <span className="field-label">분류</span>
        <div className="flex gap-1.5 flex-wrap">
          {POST_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              className="chip"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
            >
              {POST_CATEGORY_LABEL[c]}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="field-label" htmlFor="post-title">
          제목
        </label>
        <input
          id="post-title"
          className="field"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          placeholder="예: 90년대 워크자켓 기록"
          required
        />
      </div>

      <div>
        <label className="field-label" htmlFor="post-body">
          내용
        </label>
        <textarea
          id="post-body"
          className="field"
          rows={7}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="작업 과정, 제품 이야기, 브랜드 소식, 질문 무엇이든 좋습니다."
          required
        />
      </div>

      {error && <p className="form-error">{error}</p>}

      <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
        {busy ? '올리는 중…' : '글 올리기'}
      </button>
    </form>
  );
}
