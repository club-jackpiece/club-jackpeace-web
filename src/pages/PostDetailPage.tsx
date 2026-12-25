import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import * as api from '../lib/api';
import { translateError } from '../lib/errors';
import { formatDateTime, timeAgo } from '../lib/format';
import { useProfileMap } from '../lib/hooks';
import { useRealtime } from '../lib/realtime';
import { useAuth } from '../context/AuthContext';
import { Monogram } from '../components/Monogram';
import { VerifiedBadge } from '../components/VerifiedBadge';
import { HandleLink } from '../components/Links';
import { POST_CATEGORY_LABEL, type Post, type PostComment } from '../types';

export function PostDetailPage() {
  const params = useParams<{ id: string }>();
  const postId = Number(params.id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { byId } = useProfileMap();

  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [commentBody, setCommentBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!Number.isFinite(postId)) {
      setLoaded(true);
      return;
    }
    try {
      const [p, c] = await Promise.all([api.getPost(postId), api.listPostComments(postId)]);
      setPost(p);
      setComments(c);
      setError(null);
    } catch (e) {
      setError(translateError(e));
    } finally {
      setLoaded(true);
    }
  }, [postId]);

  useEffect(() => {
    void load();
  }, [load]);

  useRealtime(['posts', 'post_comments'], load);

  if (!loaded) {
    return (
      <div className="wrap page">
        <p className="text-[14px] text-muted">불러오는 중…</p>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="wrap page">
        <p className="text-[14px] text-muted mb-4">글을 찾을 수 없어요. 삭제되었거나 주소가 잘못되었습니다.</p>
        <Link to="/community" className="btn">
          커뮤니티로 돌아가기
        </Link>
      </div>
    );
  }

  const author = byId[post.author_id];
  const isOwner = Boolean(user && user.id === post.author_id);

  const onDelete = async () => {
    if (!window.confirm('이 글을 삭제할까요? 댓글도 함께 지워져요.')) return;
    try {
      await api.deletePost(post.id);
      navigate('/community');
    } catch (e) {
      setError(translateError(e));
    }
  };

  const onSubmitComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !commentBody.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await api.addPostComment(post.id, user.id, commentBody);
      setCommentBody('');
      await load();
    } catch (err) {
      setError(translateError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="wrap page max-w-[760px]">
      <Link to="/community" className="brand-meta hover:text-ink">
        ← 커뮤니티
      </Link>

      <div className="flex items-center gap-2 mt-3">
        <span className="tag tag-muted">{POST_CATEGORY_LABEL[post.category] ?? post.category}</span>
        <span className="text-[12px] text-muted">{formatDateTime(post.created_at)}</span>
      </div>

      <h1 className="text-[24px] sm:text-[30px] font-bold leading-[1.25] tracking-[-0.01em] mt-2">{post.title}</h1>

      <div className="flex items-center gap-3 mt-4 pb-4 border-b border-line">
        <Monogram handle={author?.handle ?? 'jp'} size="md" verified={author?.verified} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[15px] font-bold">{author?.display_name ?? '알 수 없음'}</span>
            {author?.verified && <VerifiedBadge />}
          </div>
          <div className="text-[13px] text-muted">{author ? <HandleLink profile={author} /> : null}</div>
        </div>
        {isOwner && (
          <button type="button" className="btn btn-danger btn-sm" onClick={() => void onDelete()}>
            삭제
          </button>
        )}
      </div>

      <div className="text-[15.5px] leading-[1.8] mt-5 whitespace-pre-wrap">{post.body}</div>

      {error && <p className="form-error mt-4">{error}</p>}

      <section className="mt-10">
        <div className="sechead">
          <h2 className="sechead-title">댓글</h2>
          <span className="sechead-sub">{comments.length}개</span>
        </div>

        {comments.length === 0 ? (
          <p className="text-[14px] text-muted py-4">아직 댓글이 없어요. 첫 댓글을 남겨보세요.</p>
        ) : (
          <div>
            {comments.map((c) => {
              const cAuthor = byId[c.author_id];
              return (
                <div key={c.id} className="flex gap-3 py-3.5 border-b border-line">
                  <Monogram handle={cAuthor?.handle ?? 'jp'} size="sm" verified={cAuthor?.verified} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap text-[13px]">
                      <span className="font-semibold">{cAuthor?.display_name ?? '알 수 없음'}</span>
                      {cAuthor && <HandleLink profile={cAuthor} className="text-muted" />}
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
              placeholder="댓글을 입력해 주세요."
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
            <Link to={`/login?next=${encodeURIComponent(`/community/${post.id}`)}`} className="underline text-ink">
              로그인
            </Link>
            이 필요해요.
          </p>
        )}
      </section>
    </div>
  );
}
