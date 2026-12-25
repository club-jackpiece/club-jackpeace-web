-- =============================================================================
-- CLUB JACKPEACE — Supabase 스키마 (supabase/schema.sql)
--
-- 사용법
--   Supabase 대시보드 → 왼쪽 SQL Editor → New query → 이 파일 전체를 붙여넣고 Run.
--   여러 번 다시 실행해도 안전하게 만들었습니다 (이미 있는 것은 건너뛰거나 갱신).
--
-- 이 파일이 하는 일
--   1. 테이블: profiles, follows, dm_messages, lounge_messages, posts, post_comments,
--             market_listings, market_comments, studios, bookings
--   2. 함수/트리거: 가입 시 프로필 자동 생성, 인스타 핸들 정규화, 권한 필드 보호,
--                  updated_at 자동 갱신, 인스타 인증 코드 발급, 예약 상태 보호
--   3. Row Level Security (RLS) — 표마다 "누가 무엇을 읽고 쓸 수 있는지" 규칙
--        · dm_messages  : 보낸 사람과 받는 사람만 읽을 수 있음 (1:1 비공개)
--        · bookings     : 예약 요청자와 해당 스튜디오 주인만 읽을 수 있음 (비공개)
--        · profiles     : 본인(과 관리자)만 전체를 읽음. 공개 정보는 profiles_public 뷰로 공개
--        · 나머지 공개 글/장터/스튜디오 : 누구나 읽고, 로그인한 본인만 자기 글로 씀
--   4. 뷰: profiles_public(공개 프로필), profile_follow_counts(팔로워/팔로잉 수)
--   5. Realtime: 실시간 반영이 필요한 표를 supabase_realtime publication에 추가
--
-- 보안 메모
--   · verified / is_admin / handle 은 일반 사용자가 직접 바꿀 수 없습니다 (트리거가 되돌림).
--   · 관리자 지정은 SQL Editor에서:  update public.profiles set is_admin = true where handle = '아이디';
--   · anon 키는 브라우저에 공개되는 키입니다. 이 스크립트의 RLS가 실제 보안 경계입니다.
-- =============================================================================

-- 0) 공통 ----------------------------------------------------------------------

grant usage on schema public to anon, authenticated, service_role;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- "@JackPeace.Korea" → "jackpeace.korea"
create or replace function public.normalize_handle(p text)
returns text
language sql
immutable
as $$
  select lower(regexp_replace(btrim(coalesce(p, '')), '^@+', ''));
$$;

-- 1) profiles ------------------------------------------------------------------

create table if not exists public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  handle              text not null unique,
  display_name        text not null,
  bio                 text not null default '',
  verified            boolean not null default false,
  verify_code         text,
  verify_requested_at timestamptz,
  is_admin            boolean not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint profiles_handle_format check (handle ~ '^[a-z0-9._]{2,30}$'),
  constraint profiles_display_name_len check (char_length(btrim(display_name)) between 1 and 40),
  constraint profiles_bio_len check (char_length(bio) <= 300),
  constraint profiles_verify_code_format check (verify_code is null or verify_code ~ '^[0-9]{4}$')
);

-- 관리자 판별 (security definer: profiles의 RLS를 우회해 안전하게 조회)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

-- 회원가입(auth.users insert) 때 프로필 자동 생성.
-- 앱은 signUp 할 때 options.data 에 { handle, display_name } 을 담아 보냅니다.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_handle text := public.normalize_handle(new.raw_user_meta_data ->> 'handle');
  v_name   text := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '');
begin
  if v_handle !~ '^[a-z0-9._]{2,30}$' then
    raise exception 'invalid_handle' using errcode = 'check_violation';
  end if;

  insert into public.profiles (id, handle, display_name)
  values (new.id, v_handle, coalesce(v_name, v_handle))
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 권한 필드 보호:
--   일반 사용자는 verified / is_admin / handle / id 를 바꿀 수 없고,
--   새 행을 직접 넣을 때도 verified=false, is_admin=false 로 강제됩니다.
--   (auth.uid() 가 없는 SQL Editor / service_role 실행은 그대로 통과)
create or replace function public.guard_profile_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_admin boolean := false;
begin
  new.handle := public.normalize_handle(new.handle);

  if v_uid is null then
    return new; -- SQL Editor / 서버 작업
  end if;

  if tg_op = 'INSERT' then
    new.id := v_uid;
    new.verified := false;
    new.verify_code := null;
    new.verify_requested_at := null;
    new.is_admin := false;
    return new;
  end if;

  -- UPDATE
  select coalesce(is_admin, false) into v_admin from public.profiles where id = v_uid;
  if v_admin then
    return new;
  end if;

  new.id := old.id;
  new.handle := old.handle;
  new.verified := old.verified;
  new.is_admin := old.is_admin;
  new.created_at := old.created_at;
  return new;
end;
$$;

drop trigger if exists trg_profiles_guard on public.profiles;
create trigger trg_profiles_guard
  before insert or update on public.profiles
  for each row execute function public.guard_profile_fields();

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 인스타 인증: 4자리 코드 발급 (로그인한 본인만, 아직 인증되지 않은 경우만)
create or replace function public.request_instagram_verification()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid      uuid := auth.uid();
  v_verified boolean;
  v_code     text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select verified into v_verified from public.profiles where id = v_uid;
  if not found then
    raise exception 'profile_not_found';
  end if;
  if v_verified then
    raise exception 'already_verified';
  end if;

  v_code := (1000 + floor(random() * 9000))::int::text; -- 1000~9999

  update public.profiles
     set verify_code = v_code,
         verify_requested_at = now()
   where id = v_uid;

  return v_code;
end;
$$;

alter table public.profiles enable row level security;

drop policy if exists "profiles: read own or admin" on public.profiles;
create policy "profiles: read own or admin"
  on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles: insert own" on public.profiles;
create policy "profiles: insert own"
  on public.profiles for insert to authenticated
  with check (id = auth.uid());

drop policy if exists "profiles: update own or admin" on public.profiles;
create policy "profiles: update own or admin"
  on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- 공개 프로필 뷰: 누구나 볼 수 있는 필드만 내보냄 (verify_code, is_admin 제외)
-- ※ 이 뷰는 소유자(postgres) 권한으로 profiles를 읽으므로 RLS를 우회합니다. 그게 의도된 공개 창구입니다.
drop view if exists public.profiles_public;
create view public.profiles_public
with (security_barrier = true)
as
  select id, handle, display_name, bio, verified, created_at
  from public.profiles;

-- 2) follows -------------------------------------------------------------------

create table if not exists public.follows (
  follower_id  uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint follows_no_self check (follower_id <> following_id)
);

create index if not exists follows_following_idx on public.follows (following_id);
create index if not exists follows_follower_idx on public.follows (follower_id);

alter table public.follows replica identity full;
alter table public.follows enable row level security;

drop policy if exists "follows: readable by everyone" on public.follows;
create policy "follows: readable by everyone"
  on public.follows for select to anon, authenticated
  using (true);

drop policy if exists "follows: follow as self" on public.follows;
create policy "follows: follow as self"
  on public.follows for insert to authenticated
  with check (follower_id = auth.uid());

drop policy if exists "follows: unfollow as self" on public.follows;
create policy "follows: unfollow as self"
  on public.follows for delete to authenticated
  using (follower_id = auth.uid());

-- 팔로워/팔로잉 수 (실시간 카운트는 앱이 follows 변경을 구독해 이 뷰를 다시 읽습니다)
drop view if exists public.profile_follow_counts;
create view public.profile_follow_counts
with (security_barrier = true)
as
  select
    p.id as profile_id,
    (select count(*)::int from public.follows f where f.following_id = p.id) as follower_count,
    (select count(*)::int from public.follows f where f.follower_id = p.id) as following_count
  from public.profiles p;

-- 3) dm_messages (1:1 비공개 메시지) ---------------------------------------------

create table if not exists public.dm_messages (
  id          bigint generated always as identity primary key,
  sender_id   uuid not null references public.profiles (id) on delete cascade,
  receiver_id uuid not null references public.profiles (id) on delete cascade,
  body        text not null,
  read_at     timestamptz,
  created_at  timestamptz not null default now(),
  constraint dm_no_self check (sender_id <> receiver_id),
  constraint dm_body_len check (char_length(btrim(body)) between 1 and 2000)
);

create index if not exists dm_messages_pair_idx on public.dm_messages (sender_id, receiver_id, created_at desc);
create index if not exists dm_messages_receiver_idx on public.dm_messages (receiver_id, created_at desc);

alter table public.dm_messages replica identity full;
alter table public.dm_messages enable row level security;

-- 읽기: 보낸 사람 또는 받는 사람만 (제3자는 어떤 경우에도 조회 불가)
drop policy if exists "dm: only sender or receiver can read" on public.dm_messages;
create policy "dm: only sender or receiver can read"
  on public.dm_messages for select to authenticated
  using (sender_id = auth.uid() or receiver_id = auth.uid());

-- 보내기: 내가 보낸 것으로만, 처음 보낼 때는 읽음 표시 없이
drop policy if exists "dm: send as self" on public.dm_messages;
create policy "dm: send as self"
  on public.dm_messages for insert to authenticated
  with check (sender_id = auth.uid() and read_at is null);

-- 읽음 처리: 받는 사람만 read_at 을 바꿀 수 있음 (아래 컬럼 권한으로 read_at 외에는 수정 불가)
drop policy if exists "dm: receiver marks as read" on public.dm_messages;
create policy "dm: receiver marks as read"
  on public.dm_messages for update to authenticated
  using (receiver_id = auth.uid())
  with check (receiver_id = auth.uid());

-- 삭제: 보낸 사람만 자기 메시지 삭제
drop policy if exists "dm: sender can delete own" on public.dm_messages;
create policy "dm: sender can delete own"
  on public.dm_messages for delete to authenticated
  using (sender_id = auth.uid());

-- 4) lounge_messages (공개 LOUNGE 톡) --------------------------------------------

create table if not exists public.lounge_messages (
  id         bigint generated always as identity primary key,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  body       text not null,
  created_at timestamptz not null default now(),
  constraint lounge_body_len check (char_length(btrim(body)) between 1 and 500)
);

create index if not exists lounge_messages_created_idx on public.lounge_messages (created_at desc);

alter table public.lounge_messages replica identity full;
alter table public.lounge_messages enable row level security;

drop policy if exists "lounge: readable by everyone" on public.lounge_messages;
create policy "lounge: readable by everyone"
  on public.lounge_messages for select to anon, authenticated
  using (true);

drop policy if exists "lounge: write as self" on public.lounge_messages;
create policy "lounge: write as self"
  on public.lounge_messages for insert to authenticated
  with check (author_id = auth.uid());

drop policy if exists "lounge: delete own" on public.lounge_messages;
create policy "lounge: delete own"
  on public.lounge_messages for delete to authenticated
  using (author_id = auth.uid());

-- 5) posts / post_comments (커뮤니티) ---------------------------------------------

create table if not exists public.posts (
  id         bigint generated always as identity primary key,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  category   text not null default 'chat',
  title      text not null,
  body       text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint posts_category_check check (category in ('chat', 'fit', 'work', 'qna')),
  constraint posts_title_len check (char_length(btrim(title)) between 1 and 120),
  constraint posts_body_len check (char_length(btrim(body)) between 1 and 5000)
);

create index if not exists posts_created_idx on public.posts (created_at desc);
create index if not exists posts_author_idx on public.posts (author_id);

alter table public.posts replica identity full;
alter table public.posts enable row level security;

drop policy if exists "posts: readable by everyone" on public.posts;
create policy "posts: readable by everyone"
  on public.posts for select to anon, authenticated
  using (true);

drop policy if exists "posts: write as self" on public.posts;
create policy "posts: write as self"
  on public.posts for insert to authenticated
  with check (author_id = auth.uid());

drop policy if exists "posts: update own" on public.posts;
create policy "posts: update own"
  on public.posts for update to authenticated
  using (author_id = auth.uid())
  with check (author_id = auth.uid());

drop policy if exists "posts: delete own" on public.posts;
create policy "posts: delete own"
  on public.posts for delete to authenticated
  using (author_id = auth.uid());

drop trigger if exists trg_posts_updated_at on public.posts;
create trigger trg_posts_updated_at
  before update on public.posts
  for each row execute function public.set_updated_at();

create table if not exists public.post_comments (
  id         bigint generated always as identity primary key,
  post_id    bigint not null references public.posts (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  body       text not null,
  created_at timestamptz not null default now(),
  constraint post_comments_body_len check (char_length(btrim(body)) between 1 and 1000)
);

create index if not exists post_comments_post_idx on public.post_comments (post_id, created_at asc);

alter table public.post_comments replica identity full;
alter table public.post_comments enable row level security;

drop policy if exists "post_comments: readable by everyone" on public.post_comments;
create policy "post_comments: readable by everyone"
  on public.post_comments for select to anon, authenticated
  using (true);

drop policy if exists "post_comments: write as self" on public.post_comments;
create policy "post_comments: write as self"
  on public.post_comments for insert to authenticated
  with check (author_id = auth.uid());

drop policy if exists "post_comments: delete own" on public.post_comments;
create policy "post_comments: delete own"
  on public.post_comments for delete to authenticated
  using (author_id = auth.uid());

-- 6) market_listings / market_comments (장터 · 중고거래) ---------------------------

create table if not exists public.market_listings (
  id          bigint generated always as identity primary key,
  seller_id   uuid not null references public.profiles (id) on delete cascade,
  title       text not null,
  description text not null default '',
  price       integer not null,
  category    text not null default '기타',
  size        text not null default '',
  condition   text not null default '',
  status      text not null default 'active',
  image_url   text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint market_title_len check (char_length(btrim(title)) between 1 and 120),
  constraint market_desc_len check (char_length(description) <= 3000),
  constraint market_price_range check (price >= 0 and price <= 100000000),
  constraint market_category_check check (category in ('의류', '가방', '신발', '잡화', '기타')),
  constraint market_status_check check (status in ('active', 'reserved', 'sold')),
  constraint market_image_url_http check (image_url is null or image_url ~ '^https?://')
);

create index if not exists market_listings_created_idx on public.market_listings (created_at desc);
create index if not exists market_listings_seller_idx on public.market_listings (seller_id);

alter table public.market_listings replica identity full;
alter table public.market_listings enable row level security;

drop policy if exists "market_listings: readable by everyone" on public.market_listings;
create policy "market_listings: readable by everyone"
  on public.market_listings for select to anon, authenticated
  using (true);

drop policy if exists "market_listings: post as self" on public.market_listings;
create policy "market_listings: post as self"
  on public.market_listings for insert to authenticated
  with check (seller_id = auth.uid());

drop policy if exists "market_listings: update own" on public.market_listings;
create policy "market_listings: update own"
  on public.market_listings for update to authenticated
  using (seller_id = auth.uid())
  with check (seller_id = auth.uid());

drop policy if exists "market_listings: delete own" on public.market_listings;
create policy "market_listings: delete own"
  on public.market_listings for delete to authenticated
  using (seller_id = auth.uid());

drop trigger if exists trg_market_listings_updated_at on public.market_listings;
create trigger trg_market_listings_updated_at
  before update on public.market_listings
  for each row execute function public.set_updated_at();

create table if not exists public.market_comments (
  id         bigint generated always as identity primary key,
  listing_id bigint not null references public.market_listings (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  body       text not null,
  created_at timestamptz not null default now(),
  constraint market_comments_body_len check (char_length(btrim(body)) between 1 and 1000)
);

create index if not exists market_comments_listing_idx on public.market_comments (listing_id, created_at asc);

alter table public.market_comments replica identity full;
alter table public.market_comments enable row level security;

drop policy if exists "market_comments: readable by everyone" on public.market_comments;
create policy "market_comments: readable by everyone"
  on public.market_comments for select to anon, authenticated
  using (true);

drop policy if exists "market_comments: write as self" on public.market_comments;
create policy "market_comments: write as self"
  on public.market_comments for insert to authenticated
  with check (author_id = auth.uid());

drop policy if exists "market_comments: delete own" on public.market_comments;
create policy "market_comments: delete own"
  on public.market_comments for delete to authenticated
  using (author_id = auth.uid());

-- 7) studios / bookings (스튜디오 소개 & 예약) --------------------------------------

create table if not exists public.studios (
  id          bigint generated always as identity primary key,
  owner_id    uuid not null references public.profiles (id) on delete cascade,
  name        text not null,
  field       text not null default '',
  description text not null default '',
  location    text not null default '',
  hours       text not null default '',
  contact     text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint studios_name_len check (char_length(btrim(name)) between 1 and 80),
  constraint studios_field_len check (char_length(field) <= 80),
  constraint studios_desc_len check (char_length(description) <= 2000),
  constraint studios_location_len check (char_length(location) <= 80),
  constraint studios_hours_len check (char_length(hours) <= 80),
  constraint studios_contact_len check (char_length(contact) <= 120)
);

create index if not exists studios_owner_idx on public.studios (owner_id);

-- 스튜디오 주인 판별 (studios 표가 만들어진 뒤에 정의해야 합니다 — SQL 함수 본문은 생성 시점에 검사됩니다)
create or replace function public.owns_studio(p_studio_id bigint)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.studios s
    where s.id = p_studio_id and s.owner_id = auth.uid()
  );
$$;

alter table public.studios replica identity full;
alter table public.studios enable row level security;

drop policy if exists "studios: readable by everyone" on public.studios;
create policy "studios: readable by everyone"
  on public.studios for select to anon, authenticated
  using (true);

drop policy if exists "studios: create as self" on public.studios;
create policy "studios: create as self"
  on public.studios for insert to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "studios: update own" on public.studios;
create policy "studios: update own"
  on public.studios for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "studios: delete own" on public.studios;
create policy "studios: delete own"
  on public.studios for delete to authenticated
  using (owner_id = auth.uid());

drop trigger if exists trg_studios_updated_at on public.studios;
create trigger trg_studios_updated_at
  before update on public.studios
  for each row execute function public.set_updated_at();

create table if not exists public.bookings (
  id             bigint generated always as identity primary key,
  studio_id      bigint not null references public.studios (id) on delete cascade,
  requester_id   uuid not null references public.profiles (id) on delete cascade,
  preferred_date date,
  preferred_time text not null default '',
  message        text not null default '',
  contact        text not null default '',
  status         text not null default 'pending',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint bookings_status_check check (status in ('pending', 'confirmed', 'declined', 'cancelled')),
  constraint bookings_time_len check (char_length(preferred_time) <= 80),
  constraint bookings_message_len check (char_length(message) <= 2000),
  constraint bookings_contact_len check (char_length(contact) <= 120)
);

create index if not exists bookings_studio_idx on public.bookings (studio_id, created_at desc);
create index if not exists bookings_requester_idx on public.bookings (requester_id, created_at desc);

alter table public.bookings replica identity full;
alter table public.bookings enable row level security;

-- 읽기: 예약을 요청한 본인 또는 그 스튜디오의 주인만 (비공개)
drop policy if exists "bookings: requester or studio owner can read" on public.bookings;
create policy "bookings: requester or studio owner can read"
  on public.bookings for select to authenticated
  using (requester_id = auth.uid() or public.owns_studio(studio_id));

drop policy if exists "bookings: request as self" on public.bookings;
create policy "bookings: request as self"
  on public.bookings for insert to authenticated
  with check (requester_id = auth.uid() and status = 'pending');

drop policy if exists "bookings: requester or studio owner can update" on public.bookings;
create policy "bookings: requester or studio owner can update"
  on public.bookings for update to authenticated
  using (requester_id = auth.uid() or public.owns_studio(studio_id))
  with check (requester_id = auth.uid() or public.owns_studio(studio_id));

-- 상태 보호: 스튜디오 주인은 확정/거절만, 요청자는 취소만 할 수 있게 트리거가 강제
create or replace function public.guard_booking_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_owner boolean;
begin
  if v_uid is null then
    return new;
  end if;

  v_owner := public.owns_studio(old.studio_id);

  new.studio_id := old.studio_id;
  new.requester_id := old.requester_id;
  new.created_at := old.created_at;

  if v_owner then
    -- 스튜디오 주인: 예약 내용은 그대로 두고 상태만 바꿀 수 있음
    new.preferred_date := old.preferred_date;
    new.preferred_time := old.preferred_time;
    new.message := old.message;
    new.contact := old.contact;
    if old.status = 'cancelled' then
      new.status := 'cancelled'; -- 취소된 예약은 되살릴 수 없음
    elsif new.status not in ('pending', 'confirmed', 'declined') then
      new.status := old.status;
    end if;
    return new;
  end if;

  -- 요청자: 대기 중일 때만 취소 가능, 그 외에는 상태 변경 불가
  if old.status = 'pending' and new.status in ('pending', 'cancelled') then
    return new;
  end if;
  new.status := old.status;
  if old.status <> 'pending' then
    new.preferred_date := old.preferred_date;
    new.preferred_time := old.preferred_time;
    new.message := old.message;
    new.contact := old.contact;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_bookings_guard on public.bookings;
create trigger trg_bookings_guard
  before update on public.bookings
  for each row execute function public.guard_booking_fields();

drop trigger if exists trg_bookings_updated_at on public.bookings;
create trigger trg_bookings_updated_at
  before update on public.bookings
  for each row execute function public.set_updated_at();

-- 8) 권한 (Grants) -------------------------------------------------------------
-- Supabase는 기본으로 anon/authenticated에 모든 권한을 주지만,
-- 여기서 필요한 것만 다시 지정해 실수로 열리는 문을 줄입니다. (실제 통제는 RLS)

-- profiles: 테이블 원본은 본인/관리자만. 공개 정보는 profiles_public 뷰로만.
revoke all on public.profiles from anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
revoke all on public.profiles_public from anon, authenticated;
grant select on public.profiles_public to anon, authenticated;

-- 공개 읽기 + 본인 쓰기 표
revoke all on public.follows, public.lounge_messages, public.posts, public.post_comments,
  public.market_listings, public.market_comments, public.studios
  from anon, authenticated;
grant select on public.follows, public.lounge_messages, public.posts, public.post_comments,
  public.market_listings, public.market_comments, public.studios
  to anon, authenticated;
grant insert, delete on public.follows to authenticated;
grant insert, delete on public.lounge_messages, public.post_comments, public.market_comments to authenticated;
grant insert, delete on public.market_listings, public.studios to authenticated;
grant update on public.market_listings, public.studios, public.posts to authenticated;
grant insert on public.posts to authenticated;

revoke all on public.profile_follow_counts from anon, authenticated;
grant select on public.profile_follow_counts to anon, authenticated;

-- 비공개 표: 로그인한 사람에게만, 그리고 RLS가 허용한 행만
revoke all on public.dm_messages from anon, authenticated;
grant select, insert, delete on public.dm_messages to authenticated;
grant update (read_at) on public.dm_messages to authenticated; -- 읽음 처리만

revoke all on public.bookings from anon, authenticated;
grant select, insert, update on public.bookings to authenticated;

-- 시퀀스 (identity 컬럼용)
grant usage, select on all sequences in schema public to authenticated;

-- 함수 실행 권한
revoke all on function public.is_admin() from public;
revoke all on function public.owns_studio(bigint) from public;
revoke all on function public.request_instagram_verification() from public;
grant execute on function public.is_admin() to authenticated, service_role;
grant execute on function public.owns_studio(bigint) to authenticated, service_role;
grant execute on function public.request_instagram_verification() to authenticated, service_role;

-- 9) Realtime ------------------------------------------------------------------
-- 실시간 반영이 필요한 표를 supabase_realtime publication에 추가합니다.

do $$
declare
  t text;
begin
  foreach t in array array[
    'dm_messages', 'lounge_messages', 'follows', 'posts', 'post_comments',
    'market_listings', 'market_comments', 'studios', 'bookings'
  ]
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;

-- PostgREST(API 서버)가 새 표·뷰를 바로 인식하도록 스키마 캐시를 새로 고칩니다.
notify pgrst, 'reload schema';

-- 끝. 이제 앱의 .env 파일에 Project URL과 anon 키를 넣고 배포하면 됩니다.
