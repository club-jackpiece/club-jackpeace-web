/**
 * CLUB JACKPEACE — 데이터 계층
 *
 * 모든 화면은 이 파일의 함수만 호출합니다.
 *   · .env 에 Supabase가 설정되어 있으면 → Supabase(Postgres + RLS + Realtime)에 직접 읽고 씁니다.
 *   · 설정이 없으면 → "미리보기 모드": 브라우저 localStorage의 샘플 데이터로 똑같이 동작합니다.
 */
import { supabase } from './supabase';
import * as demo from './demoStore';
import { OAUTH_ENABLED, type OAuthProvider } from '../config';
import { isValidHandle, normalizeHandle } from './format';
import type {
  Booking,
  BookingStatus,
  DmMessage,
  FollowCounts,
  ListingCategory,
  ListingStatus,
  LoungeMessage,
  MarketComment,
  MarketListing,
  Post,
  PostCategory,
  PostComment,
  Profile,
  Studio,
} from '../types';

/* ========================================================================== */
/* Auth                                                                        */
/* ========================================================================== */

export interface AppUser {
  id: string;
  email: string | null;
  user_metadata?: Record<string, unknown>;
}

export async function signUpWithEmail(input: {
  email: string;
  password: string;
  handle: string;
  displayName: string;
}): Promise<{ needsEmailConfirm: boolean }> {
  const handle = normalizeHandle(input.handle);
  const email = input.email.trim().toLowerCase();
  const displayName = input.displayName.trim() || handle;

  if (!isValidHandle(handle)) {
    throw new Error('invalid_handle');
  }
  if (input.password.length < 6) {
    throw new Error('Password should be at least 6 characters');
  }

  if (!supabase) {
    const state = demo.readDemoState();
    if (state.profiles.some((p) => p.email.toLowerCase() === email)) {
      throw new Error('이미 가입된 이메일이에요. 로그인해 주세요.');
    }
    if (state.profiles.some((p) => p.handle === handle)) {
      throw new Error('이미 사용 중인 인스타 아이디예요. 다른 아이디로 시도해 주세요.');
    }
    const row: demo.DemoProfileRow = {
      id: demo.newDemoProfileId(),
      handle,
      display_name: displayName,
      bio: '',
      verified: false,
      is_admin: false,
      verify_code: null,
      verify_requested_at: null,
      created_at: new Date().toISOString(),
      email,
      password: input.password,
    };
    state.profiles.push(row);
    state.sessionId = row.id;
    demo.saveDemoState(state, ['profiles', 'session']);
    return { needsEmailConfirm: false };
  }

  const available = await isHandleAvailable(handle);
  if (!available) {
    throw new Error('이미 사용 중인 인스타 아이디예요. 다른 아이디로 시도해 주세요.');
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password: input.password,
    options: {
      data: { handle, display_name: displayName },
      emailRedirectTo: `${window.location.origin}/login`,
    },
  });
  if (error) throw new Error(error.message);
  return { needsEmailConfirm: !data.session };
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  if (!supabase) {
    const state = demo.readDemoState();
    const row = state.profiles.find(
      (p) => p.email.toLowerCase() === email.trim().toLowerCase() && p.password === password
    );
    if (!row) throw new Error('Invalid login credentials');
    state.sessionId = row.id;
    demo.saveDemoState(state, ['profiles', 'session']);
    return;
  }
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(error.message);
}

/** 미리보기 모드 전용: 샘플 게스트 계정으로 입장 */
export async function signInAsDemoGuest(): Promise<void> {
  const state = demo.readDemoState();
  const row = state.profiles.find((p) => p.handle === demo.DEMO_GUEST_HANDLE);
  if (!row) throw new Error('미리보기 게스트 계정을 찾지 못했어요.');
  state.sessionId = row.id;
  demo.saveDemoState(state, ['profiles', 'session']);
}

export async function signOutCurrent(): Promise<void> {
  if (!supabase) {
    const state = demo.readDemoState();
    state.sessionId = null;
    demo.saveDemoState(state, ['profiles', 'session']);
    return;
  }
  await supabase.auth.signOut();
}

/** 미리보기 모드에서 현재 로그인한 프로필 */
export function getDemoSessionProfile(): Profile | null {
  const state = demo.readDemoState();
  const row = state.profiles.find((p) => p.id === state.sessionId);
  return row ? demo.toOwnProfile(row) : null;
}

/** 카카오/구글 로그인 (설정에서 켰을 때만 동작 — src/config.ts 참고) */
export async function startOAuth(provider: OAuthProvider): Promise<void> {
  if (!OAUTH_ENABLED[provider]) {
    throw new Error('아직 준비 중인 로그인 방식이에요.');
  }
  if (!supabase) {
    throw new Error('Supabase를 연결한 뒤 사용할 수 있어요.');
  }
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: `${window.location.origin}/login` },
  });
  if (error) throw new Error(error.message);
}

/* ========================================================================== */
/* Profiles                                                                    */
/* ========================================================================== */

const PUBLIC_PROFILE_COLUMNS = 'id, handle, display_name, bio, verified, created_at';

export async function listPublicProfiles(): Promise<Profile[]> {
  if (!supabase) {
    return demo
      .readDemoState()
      .profiles.map(demo.toPublicProfile)
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  }
  const { data, error } = await supabase
    .from('profiles_public')
    .select(PUBLIC_PROFILE_COLUMNS)
    .order('created_at', { ascending: false })
    .limit(500);
  if (error) throw new Error(error.message);
  return (data ?? []) as Profile[];
}

export async function getPublicProfileByHandle(handle: string): Promise<Profile | null> {
  const h = normalizeHandle(handle);
  if (!h) return null;
  if (!supabase) {
    const row = demo.readDemoState().profiles.find((p) => p.handle === h);
    return row ? demo.toPublicProfile(row) : null;
  }
  const { data, error } = await supabase
    .from('profiles_public')
    .select(PUBLIC_PROFILE_COLUMNS)
    .eq('handle', h)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Profile | null) ?? null;
}

export async function isHandleAvailable(handle: string): Promise<boolean> {
  const h = normalizeHandle(handle);
  if (!supabase) return !demo.readDemoState().profiles.some((p) => p.handle === h);
  const { data, error } = await supabase.from('profiles_public').select('id').eq('handle', h).maybeSingle();
  if (error) throw new Error(error.message);
  return !data;
}

/** 내 프로필 전체 (verify_code, is_admin 포함 — RLS상 본인/관리자만 조회 가능) */
export async function fetchOwnProfile(userId: string): Promise<Profile | null> {
  if (!supabase) {
    const row = demo.readDemoState().profiles.find((p) => p.id === userId);
    return row ? demo.toOwnProfile(row) : null;
  }
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Profile | null) ?? null;
}

/**
 * 로그인한 사용자의 프로필을 보장합니다.
 * 가입 트리거(on_auth_user_created)가 만들어 둔 행을 읽고,
 * 혹시 없다면 가입 때 저장한 메타데이터(handle, display_name)로 한 번 더 만들어 봅니다.
 */
export async function ensureMyProfile(user: AppUser): Promise<Profile | null> {
  const existing = await fetchOwnProfile(user.id);
  if (existing) return existing;

  const meta = (user.user_metadata ?? {}) as { handle?: string; display_name?: string };
  const handle = normalizeHandle(meta.handle ?? '');
  if (!isValidHandle(handle)) return null;
  const displayName = (meta.display_name ?? '').trim() || handle;

  if (!supabase) {
    const state = demo.readDemoState();
    const row: demo.DemoProfileRow = {
      id: user.id,
      handle,
      display_name: displayName,
      bio: '',
      verified: false,
      is_admin: false,
      verify_code: null,
      verify_requested_at: null,
      created_at: new Date().toISOString(),
      email: user.email ?? '',
      password: '',
    };
    state.profiles.push(row);
    demo.saveDemoState(state, ['profiles']);
    return demo.toOwnProfile(row);
  }

  const { error } = await supabase.from('profiles').insert({ id: user.id, handle, display_name: displayName });
  if (error) throw new Error(error.message);
  return fetchOwnProfile(user.id);
}

export async function updateMyProfile(
  userId: string,
  input: { display_name: string; bio: string }
): Promise<Profile> {
  const display_name = input.display_name.trim();
  const bio = input.bio.trim();
  if (!display_name) throw new Error('표시 이름을 입력해 주세요.');
  if (display_name.length > 40) throw new Error('표시 이름은 40자 이하로 입력해 주세요.');
  if (bio.length > 300) throw new Error('소개는 300자 이하로 입력해 주세요.');

  if (!supabase) {
    const state = demo.readDemoState();
    const row = state.profiles.find((p) => p.id === userId);
    if (!row) throw new Error('profile_not_found');
    row.display_name = display_name;
    row.bio = bio;
    demo.saveDemoState(state, ['profiles']);
    return demo.toOwnProfile(row);
  }
  const { data, error } = await supabase
    .from('profiles')
    .update({ display_name, bio })
    .eq('id', userId)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as Profile;
}

/* ---------- 인스타 인증 배지 ---------- */

export async function requestVerificationCode(userId: string): Promise<string> {
  if (!supabase) {
    const state = demo.readDemoState();
    const row = state.profiles.find((p) => p.id === userId);
    if (!row) throw new Error('profile_not_found');
    if (row.verified) throw new Error('already_verified');
    row.verify_code = String(1000 + Math.floor(Math.random() * 9000));
    row.verify_requested_at = new Date().toISOString();
    demo.saveDemoState(state, ['profiles']);
    return row.verify_code;
  }
  const { data, error } = await supabase.rpc('request_instagram_verification');
  if (error) throw new Error(error.message);
  return String(data);
}

export async function cancelVerificationRequest(userId: string): Promise<void> {
  if (!supabase) {
    const state = demo.readDemoState();
    const row = state.profiles.find((p) => p.id === userId);
    if (row) {
      row.verify_code = null;
      row.verify_requested_at = null;
      demo.saveDemoState(state, ['profiles']);
    }
    return;
  }
  const { error } = await supabase
    .from('profiles')
    .update({ verify_code: null, verify_requested_at: null })
    .eq('id', userId);
  if (error) throw new Error(error.message);
}

/** 관리자 전용: 인증 코드를 신청한(아직 미인증) 프로필 목록 */
export async function listPendingVerifications(): Promise<Profile[]> {
  if (!supabase) {
    return demo
      .readDemoState()
      .profiles.filter((p) => !p.verified && p.verify_code)
      .map(demo.toOwnProfile)
      .sort((a, b) => ((a.verify_requested_at ?? '') < (b.verify_requested_at ?? '') ? -1 : 1));
  }
  const { data, error } = await supabase
    .from('profiles')
    .select('id, handle, display_name, bio, verified, created_at, verify_code, verify_requested_at')
    .eq('verified', false)
    .not('verify_code', 'is', null)
    .order('verify_requested_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as Profile[];
}

/** 관리자 전용: 인증 완료 처리 (verified = true) */
export async function approveVerification(userId: string): Promise<void> {
  if (!supabase) {
    const state = demo.readDemoState();
    const row = state.profiles.find((p) => p.id === userId);
    if (row) {
      row.verified = true;
      row.verify_code = null;
      row.verify_requested_at = null;
      demo.saveDemoState(state, ['profiles']);
    }
    return;
  }
  const { error } = await supabase
    .from('profiles')
    .update({ verified: true, verify_code: null, verify_requested_at: null })
    .eq('id', userId);
  if (error) throw new Error(error.message);
}

/** 관리자 전용: 신청 반려 (코드 지우기) */
export async function rejectVerification(userId: string): Promise<void> {
  if (!supabase) {
    const state = demo.readDemoState();
    const row = state.profiles.find((p) => p.id === userId);
    if (row) {
      row.verify_code = null;
      row.verify_requested_at = null;
      demo.saveDemoState(state, ['profiles']);
    }
    return;
  }
  const { error } = await supabase
    .from('profiles')
    .update({ verify_code: null, verify_requested_at: null })
    .eq('id', userId);
  if (error) throw new Error(error.message);
}

/* ========================================================================== */
/* Follows                                                                     */
/* ========================================================================== */

export async function listFollowCounts(): Promise<FollowCounts[]> {
  if (!supabase) return demo.computeFollowCounts(demo.readDemoState());
  const { data, error } = await supabase
    .from('profile_follow_counts')
    .select('profile_id, follower_count, following_count');
  if (error) throw new Error(error.message);
  return (data ?? []) as FollowCounts[];
}

export async function listMyFollowing(userId: string): Promise<string[]> {
  if (!supabase) {
    return demo
      .readDemoState()
      .follows.filter((f) => f.follower_id === userId)
      .map((f) => f.following_id);
  }
  const { data, error } = await supabase.from('follows').select('following_id').eq('follower_id', userId);
  if (error) throw new Error(error.message);
  return ((data ?? []) as Array<{ following_id: string }>).map((r) => r.following_id);
}

export async function followUser(followerId: string, followingId: string): Promise<void> {
  if (followerId === followingId) throw new Error('자기 자신은 팔로우할 수 없어요.');
  if (!supabase) {
    const state = demo.readDemoState();
    if (!state.follows.some((f) => f.follower_id === followerId && f.following_id === followingId)) {
      state.follows.push({
        follower_id: followerId,
        following_id: followingId,
        created_at: new Date().toISOString(),
      });
      demo.saveDemoState(state, ['follows']);
    }
    return;
  }
  const { error } = await supabase.from('follows').insert({ follower_id: followerId, following_id: followingId });
  if (error && error.code !== '23505') throw new Error(error.message); // 23505 = 이미 팔로우 중 → 무시
}

export async function unfollowUser(followerId: string, followingId: string): Promise<void> {
  if (!supabase) {
    const state = demo.readDemoState();
    state.follows = state.follows.filter(
      (f) => !(f.follower_id === followerId && f.following_id === followingId)
    );
    demo.saveDemoState(state, ['follows']);
    return;
  }
  const { error } = await supabase
    .from('follows')
    .delete()
    .eq('follower_id', followerId)
    .eq('following_id', followingId);
  if (error) throw new Error(error.message);
}

/* ========================================================================== */
/* 1:1 DM                                                                      */
/* ========================================================================== */

export interface DmInboxItem {
  peer_id: string;
  last_message: DmMessage;
  unread: number;
}

export async function listDmMessages(userId: string, peerId: string): Promise<DmMessage[]> {
  if (!supabase) {
    return demo
      .readDemoState()
      .dm_messages.filter(
        (m) =>
          (m.sender_id === userId && m.receiver_id === peerId) ||
          (m.sender_id === peerId && m.receiver_id === userId)
      )
      .sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
  }
  const { data, error } = await supabase
    .from('dm_messages')
    .select('*')
    .or(
      `and(sender_id.eq.${userId},receiver_id.eq.${peerId}),and(sender_id.eq.${peerId},receiver_id.eq.${userId})`
    )
    .order('created_at', { ascending: true })
    .limit(500);
  if (error) throw new Error(error.message);
  return (data ?? []) as DmMessage[];
}

export async function listDmInbox(userId: string): Promise<DmInboxItem[]> {
  const messages: DmMessage[] = supabase
    ? await (async () => {
        const { data, error } = await supabase
          .from('dm_messages')
          .select('*')
          .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
          .order('created_at', { ascending: false })
          .limit(500);
        if (error) throw new Error(error.message);
        return (data ?? []) as DmMessage[];
      })()
    : demo
        .readDemoState()
        .dm_messages.filter((m) => m.sender_id === userId || m.receiver_id === userId)
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));

  const byPeer = new Map<string, DmInboxItem>();
  for (const m of messages) {
    const peerId = m.sender_id === userId ? m.receiver_id : m.sender_id;
    const existing = byPeer.get(peerId);
    if (!existing) {
      byPeer.set(peerId, { peer_id: peerId, last_message: m, unread: 0 });
    }
    if (m.receiver_id === userId && !m.read_at) {
      const item = byPeer.get(peerId)!;
      item.unread += 1;
    }
  }
  return Array.from(byPeer.values()).sort((a, b) =>
    a.last_message.created_at < b.last_message.created_at ? 1 : -1
  );
}

export async function sendDm(senderId: string, receiverId: string, body: string): Promise<DmMessage> {
  const text = body.trim();
  if (!text) throw new Error('메시지를 입력해 주세요.');
  if (text.length > 2000) throw new Error('메시지는 2000자 이하로 보내주세요.');
  if (senderId === receiverId) throw new Error('자기 자신에게는 보낼 수 없어요.');

  if (!supabase) {
    const state = demo.readDemoState();
    const msg: DmMessage = {
      id: demo.nextDemoId(state.dm_messages),
      sender_id: senderId,
      receiver_id: receiverId,
      body: text,
      read_at: null,
      created_at: new Date().toISOString(),
    };
    state.dm_messages.push(msg);
    demo.saveDemoState(state, ['dm_messages']);
    return msg;
  }
  const { data, error } = await supabase
    .from('dm_messages')
    .insert({ sender_id: senderId, receiver_id: receiverId, body: text })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as DmMessage;
}

export async function markDmRead(userId: string, peerId: string): Promise<void> {
  if (!supabase) {
    const state = demo.readDemoState();
    let changed = false;
    for (const m of state.dm_messages) {
      if (m.receiver_id === userId && m.sender_id === peerId && !m.read_at) {
        m.read_at = new Date().toISOString();
        changed = true;
      }
    }
    if (changed) demo.saveDemoState(state, ['dm_messages']);
    return;
  }
  const { error } = await supabase
    .from('dm_messages')
    .update({ read_at: new Date().toISOString() })
    .eq('receiver_id', userId)
    .eq('sender_id', peerId)
    .is('read_at', null);
  if (error) throw new Error(error.message);
}

/* ========================================================================== */
/* LOUNGE (공개 톡)                                                             */
/* ========================================================================== */

export async function listLounge(): Promise<LoungeMessage[]> {
  if (!supabase) {
    return [...demo.readDemoState().lounge_messages].sort((a, b) =>
      a.created_at < b.created_at ? -1 : 1
    );
  }
  const { data, error } = await supabase
    .from('lounge_messages')
    .select('id, author_id, body, created_at')
    .order('created_at', { ascending: true })
    .limit(200);
  if (error) throw new Error(error.message);
  return (data ?? []) as LoungeMessage[];
}

export async function sendLounge(authorId: string, body: string): Promise<LoungeMessage> {
  const text = body.trim();
  if (!text) throw new Error('한 마디를 입력해 주세요.');
  if (text.length > 500) throw new Error('500자 이하로 입력해 주세요.');

  if (!supabase) {
    const state = demo.readDemoState();
    const msg: LoungeMessage = {
      id: demo.nextDemoId(state.lounge_messages),
      author_id: authorId,
      body: text,
      created_at: new Date().toISOString(),
    };
    state.lounge_messages.push(msg);
    demo.saveDemoState(state, ['lounge_messages']);
    return msg;
  }
  const { data, error } = await supabase
    .from('lounge_messages')
    .insert({ author_id: authorId, body: text })
    .select('id, author_id, body, created_at')
    .single();
  if (error) throw new Error(error.message);
  return data as LoungeMessage;
}

/* ========================================================================== */
/* 커뮤니티 (posts / post_comments)                                              */
/* ========================================================================== */

export async function listPosts(): Promise<Post[]> {
  if (!supabase) {
    return [...demo.readDemoState().posts].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  }
  const { data, error } = await supabase
    .from('posts')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return (data ?? []) as Post[];
}

export async function getPost(id: number): Promise<Post | null> {
  if (!supabase) return demo.readDemoState().posts.find((p) => p.id === id) ?? null;
  const { data, error } = await supabase.from('posts').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Post | null) ?? null;
}

export async function createPost(
  authorId: string,
  input: { category: PostCategory; title: string; body: string }
): Promise<Post> {
  const title = input.title.trim();
  const body = input.body.trim();
  if (!title) throw new Error('제목을 입력해 주세요.');
  if (!body) throw new Error('내용을 입력해 주세요.');
  if (title.length > 120) throw new Error('제목은 120자 이하로 입력해 주세요.');

  if (!supabase) {
    const state = demo.readDemoState();
    const now = new Date().toISOString();
    const post: Post = {
      id: demo.nextDemoId(state.posts),
      author_id: authorId,
      category: input.category,
      title,
      body,
      created_at: now,
      updated_at: now,
    };
    state.posts.push(post);
    demo.saveDemoState(state, ['posts']);
    return post;
  }
  const { data, error } = await supabase
    .from('posts')
    .insert({ author_id: authorId, category: input.category, title, body })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as Post;
}

export async function deletePost(id: number): Promise<void> {
  if (!supabase) {
    const state = demo.readDemoState();
    state.posts = state.posts.filter((p) => p.id !== id);
    state.post_comments = state.post_comments.filter((c) => c.post_id !== id);
    demo.saveDemoState(state, ['posts', 'post_comments']);
    return;
  }
  const { error } = await supabase.from('posts').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function listPostComments(postId: number): Promise<PostComment[]> {
  if (!supabase) {
    return demo
      .readDemoState()
      .post_comments.filter((c) => c.post_id === postId)
      .sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
  }
  const { data, error } = await supabase
    .from('post_comments')
    .select('*')
    .eq('post_id', postId)
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as PostComment[];
}

/** 커뮤니티 목록의 댓글 수 표시용: { post_id: 댓글 수 } */
export async function listPostCommentCounts(): Promise<Record<number, number>> {
  let rows: Array<{ post_id: number }>;
  if (!supabase) {
    rows = demo.readDemoState().post_comments.map((c) => ({ post_id: c.post_id }));
  } else {
    const { data, error } = await supabase.from('post_comments').select('post_id').limit(5000);
    if (error) throw new Error(error.message);
    rows = (data ?? []) as Array<{ post_id: number }>;
  }
  const counts: Record<number, number> = {};
  for (const r of rows) counts[r.post_id] = (counts[r.post_id] ?? 0) + 1;
  return counts;
}

export async function addPostComment(postId: number, authorId: string, body: string): Promise<PostComment> {
  const text = body.trim();
  if (!text) throw new Error('댓글을 입력해 주세요.');
  if (text.length > 1000) throw new Error('댓글은 1000자 이하로 입력해 주세요.');

  if (!supabase) {
    const state = demo.readDemoState();
    const comment: PostComment = {
      id: demo.nextDemoId(state.post_comments),
      post_id: postId,
      author_id: authorId,
      body: text,
      created_at: new Date().toISOString(),
    };
    state.post_comments.push(comment);
    demo.saveDemoState(state, ['post_comments']);
    return comment;
  }
  const { data, error } = await supabase
    .from('post_comments')
    .insert({ post_id: postId, author_id: authorId, body: text })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as PostComment;
}

/* ========================================================================== */
/* 장터 (market_listings / market_comments)                                      */
/* ========================================================================== */

export interface ListingInput {
  title: string;
  description: string;
  price: number;
  category: ListingCategory;
  size: string;
  condition: string;
  image_url: string | null;
}

export async function listListings(): Promise<MarketListing[]> {
  if (!supabase) {
    return [...demo.readDemoState().market_listings].sort((a, b) =>
      a.created_at < b.created_at ? 1 : -1
    );
  }
  const { data, error } = await supabase
    .from('market_listings')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return (data ?? []) as MarketListing[];
}

export async function getListing(id: number): Promise<MarketListing | null> {
  if (!supabase) return demo.readDemoState().market_listings.find((l) => l.id === id) ?? null;
  const { data, error } = await supabase.from('market_listings').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as MarketListing | null) ?? null;
}

export async function createListing(sellerId: string, input: ListingInput): Promise<MarketListing> {
  const title = input.title.trim();
  const description = input.description.trim();
  if (!title) throw new Error('제목을 입력해 주세요.');
  if (!Number.isFinite(input.price) || input.price < 0) throw new Error('가격을 0원 이상으로 입력해 주세요.');
  const image_url = input.image_url?.trim() || null;
  if (image_url && !/^https?:\/\//.test(image_url)) {
    throw new Error('이미지 주소는 http:// 또는 https:// 로 시작해야 해요.');
  }

  const payload = {
    seller_id: sellerId,
    title,
    description,
    price: Math.round(input.price),
    category: input.category,
    size: input.size.trim(),
    condition: input.condition.trim(),
    status: 'active' as ListingStatus,
    image_url,
  };

  if (!supabase) {
    const state = demo.readDemoState();
    const now = new Date().toISOString();
    const listing: MarketListing = {
      id: demo.nextDemoId(state.market_listings),
      ...payload,
      created_at: now,
      updated_at: now,
    };
    state.market_listings.push(listing);
    demo.saveDemoState(state, ['market_listings']);
    return listing;
  }
  const { data, error } = await supabase.from('market_listings').insert(payload).select('*').single();
  if (error) throw new Error(error.message);
  return data as MarketListing;
}

export async function updateListingStatus(id: number, status: ListingStatus): Promise<void> {
  if (!supabase) {
    const state = demo.readDemoState();
    const row = state.market_listings.find((l) => l.id === id);
    if (row) {
      row.status = status;
      row.updated_at = new Date().toISOString();
      demo.saveDemoState(state, ['market_listings']);
    }
    return;
  }
  const { error } = await supabase.from('market_listings').update({ status }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteListing(id: number): Promise<void> {
  if (!supabase) {
    const state = demo.readDemoState();
    state.market_listings = state.market_listings.filter((l) => l.id !== id);
    state.market_comments = state.market_comments.filter((c) => c.listing_id !== id);
    demo.saveDemoState(state, ['market_listings', 'market_comments']);
    return;
  }
  const { error } = await supabase.from('market_listings').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function listMarketComments(listingId: number): Promise<MarketComment[]> {
  if (!supabase) {
    return demo
      .readDemoState()
      .market_comments.filter((c) => c.listing_id === listingId)
      .sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
  }
  const { data, error } = await supabase
    .from('market_comments')
    .select('*')
    .eq('listing_id', listingId)
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as MarketComment[];
}

export async function listMarketCommentCounts(): Promise<Record<number, number>> {
  let rows: Array<{ listing_id: number }>;
  if (!supabase) {
    rows = demo.readDemoState().market_comments.map((c) => ({ listing_id: c.listing_id }));
  } else {
    const { data, error } = await supabase.from('market_comments').select('listing_id').limit(5000);
    if (error) throw new Error(error.message);
    rows = (data ?? []) as Array<{ listing_id: number }>;
  }
  const counts: Record<number, number> = {};
  for (const r of rows) counts[r.listing_id] = (counts[r.listing_id] ?? 0) + 1;
  return counts;
}

export async function addMarketComment(
  listingId: number,
  authorId: string,
  body: string
): Promise<MarketComment> {
  const text = body.trim();
  if (!text) throw new Error('댓글을 입력해 주세요.');
  if (text.length > 1000) throw new Error('댓글은 1000자 이하로 입력해 주세요.');

  if (!supabase) {
    const state = demo.readDemoState();
    const comment: MarketComment = {
      id: demo.nextDemoId(state.market_comments),
      listing_id: listingId,
      author_id: authorId,
      body: text,
      created_at: new Date().toISOString(),
    };
    state.market_comments.push(comment);
    demo.saveDemoState(state, ['market_comments']);
    return comment;
  }
  const { data, error } = await supabase
    .from('market_comments')
    .insert({ listing_id: listingId, author_id: authorId, body: text })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as MarketComment;
}

/* ========================================================================== */
/* 스튜디오 & 예약 (studios / bookings)                                          */
/* ========================================================================== */

export interface StudioInput {
  name: string;
  field: string;
  description: string;
  location: string;
  hours: string;
  contact: string;
}

export async function listStudios(): Promise<Studio[]> {
  if (!supabase) {
    return [...demo.readDemoState().studios].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  }
  const { data, error } = await supabase
    .from('studios')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return (data ?? []) as Studio[];
}

export async function getStudio(id: number): Promise<Studio | null> {
  if (!supabase) return demo.readDemoState().studios.find((s) => s.id === id) ?? null;
  const { data, error } = await supabase.from('studios').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Studio | null) ?? null;
}

export async function createStudio(ownerId: string, input: StudioInput): Promise<Studio> {
  const name = input.name.trim();
  if (!name) throw new Error('스튜디오 이름을 입력해 주세요.');
  const payload = {
    owner_id: ownerId,
    name,
    field: input.field.trim(),
    description: input.description.trim(),
    location: input.location.trim(),
    hours: input.hours.trim(),
    contact: input.contact.trim(),
  };

  if (!supabase) {
    const state = demo.readDemoState();
    const now = new Date().toISOString();
    const studio: Studio = {
      id: demo.nextDemoId(state.studios),
      ...payload,
      created_at: now,
      updated_at: now,
    };
    state.studios.push(studio);
    demo.saveDemoState(state, ['studios']);
    return studio;
  }
  const { data, error } = await supabase.from('studios').insert(payload).select('*').single();
  if (error) throw new Error(error.message);
  return data as Studio;
}

export async function updateStudio(id: number, input: StudioInput): Promise<void> {
  const name = input.name.trim();
  if (!name) throw new Error('스튜디오 이름을 입력해 주세요.');
  const payload = {
    name,
    field: input.field.trim(),
    description: input.description.trim(),
    location: input.location.trim(),
    hours: input.hours.trim(),
    contact: input.contact.trim(),
  };

  if (!supabase) {
    const state = demo.readDemoState();
    const row = state.studios.find((s) => s.id === id);
    if (row) {
      Object.assign(row, payload, { updated_at: new Date().toISOString() });
      demo.saveDemoState(state, ['studios']);
    }
    return;
  }
  const { error } = await supabase.from('studios').update(payload).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteStudio(id: number): Promise<void> {
  if (!supabase) {
    const state = demo.readDemoState();
    state.studios = state.studios.filter((s) => s.id !== id);
    state.bookings = state.bookings.filter((b) => b.studio_id !== id);
    demo.saveDemoState(state, ['studios', 'bookings']);
    return;
  }
  const { error } = await supabase.from('studios').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

/**
 * 내가 볼 수 있는 예약 = 내가 요청한 예약 + 내가 주인인 스튜디오로 들어온 예약.
 * 실제 모드에서는 RLS가 이미 그 범위로 걸러 주고, 미리보기 모드에서는 여기서 같은 규칙으로 거릅니다.
 */
export async function listVisibleBookings(userId: string): Promise<Booking[]> {
  if (!supabase) {
    const state = demo.readDemoState();
    const myStudioIds = new Set(state.studios.filter((s) => s.owner_id === userId).map((s) => s.id));
    return state.bookings
      .filter((b) => b.requester_id === userId || myStudioIds.has(b.studio_id))
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  }
  const { data, error } = await supabase
    .from('bookings')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return (data ?? []) as Booking[];
}

export async function createBooking(
  requesterId: string,
  input: {
    studio_id: number;
    preferred_date: string | null;
    preferred_time: string;
    message: string;
    contact: string;
  }
): Promise<Booking> {
  const message = input.message.trim();
  if (!input.preferred_date && !input.preferred_time.trim() && !message) {
    throw new Error('희망 날짜·시간 또는 문의 내용을 적어 주세요.');
  }
  const payload = {
    studio_id: input.studio_id,
    requester_id: requesterId,
    preferred_date: input.preferred_date || null,
    preferred_time: input.preferred_time.trim(),
    message,
    contact: input.contact.trim(),
    status: 'pending' as BookingStatus,
  };

  if (!supabase) {
    const state = demo.readDemoState();
    const now = new Date().toISOString();
    const booking: Booking = {
      id: demo.nextDemoId(state.bookings),
      ...payload,
      created_at: now,
      updated_at: now,
    };
    state.bookings.push(booking);
    demo.saveDemoState(state, ['bookings']);
    return booking;
  }
  const { data, error } = await supabase.from('bookings').insert(payload).select('*').single();
  if (error) throw new Error(error.message);
  return data as Booking;
}

export async function updateBookingStatus(id: number, status: BookingStatus): Promise<void> {
  if (!supabase) {
    const state = demo.readDemoState();
    const row = state.bookings.find((b) => b.id === id);
    if (row) {
      row.status = status;
      row.updated_at = new Date().toISOString();
      demo.saveDemoState(state, ['bookings']);
    }
    return;
  }
  const { error } = await supabase.from('bookings').update({ status }).eq('id', id);
  if (error) throw new Error(error.message);
}
