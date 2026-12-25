/**
 * 미리보기 모드 저장소.
 * .env 에 Supabase 값이 없을 때, 앱은 이 브라우저(localStorage)에만 저장되는 샘플 데이터로 동작합니다.
 * 실제 서비스 데이터가 아니며, 다른 사람과 공유되지 않습니다.
 */
import type {
  Booking,
  DmMessage,
  FollowCounts,
  LoungeMessage,
  MarketComment,
  MarketListing,
  Post,
  PostComment,
  Profile,
  Studio,
} from '../types';

export const DEMO_STORAGE_KEY = 'club-jackpeace-demo-v1';
export const DEMO_CHANGE_EVENT = 'jp-demo-change';
export const DEMO_GUEST_HANDLE = 'guest_demo';
export const DEMO_PASSWORD = 'demo1234';

/** 미리보기 모드에서만 쓰는 확장 프로필 (이메일/비밀번호는 이 브라우저 밖으로 나가지 않음) */
export interface DemoProfileRow extends Profile {
  email: string;
  password: string;
}

export interface DemoFollow {
  follower_id: string;
  following_id: string;
  created_at: string;
}

export interface DemoState {
  profiles: DemoProfileRow[];
  follows: DemoFollow[];
  dm_messages: DmMessage[];
  lounge_messages: LoungeMessage[];
  posts: Post[];
  post_comments: PostComment[];
  market_listings: MarketListing[];
  market_comments: MarketComment[];
  studios: Studio[];
  bookings: Booking[];
  sessionId: string | null;
}

function ago(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

function futureDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function buildSeed(): DemoState {
  const profiles: DemoProfileRow[] = [
    {
      id: 'demo-p1',
      handle: 'jackpeace.korea',
      display_name: 'JACKPEACE',
      bio: '80s–00s 빈티지 아카이브 · 자체 제작 프로젝트. 협업과 실측 문의를 받습니다.',
      verified: true,
      is_admin: true,
      verify_code: null,
      verify_requested_at: null,
      created_at: ago(60 * 24 * 14),
      email: 'owner@demo.local',
      password: DEMO_PASSWORD,
    },
    {
      id: 'demo-p2',
      handle: 'jackpeace_88',
      display_name: 'JACK PEACE ARCHIVE',
      bio: '빈티지 의류 기록과 셀렉트.',
      verified: true,
      is_admin: false,
      verify_code: null,
      verify_requested_at: null,
      created_at: ago(60 * 24 * 12),
      email: 'archive@demo.local',
      password: DEMO_PASSWORD,
    },
    {
      id: 'demo-p3',
      handle: 'seoul.rework',
      display_name: '서울 리워크',
      bio: '헌 옷을 다시 입을 수 있게 고치는 리메이크 작업실.',
      verified: true,
      is_admin: false,
      verify_code: null,
      verify_requested_at: null,
      created_at: ago(60 * 24 * 9),
      email: 'rework@demo.local',
      password: DEMO_PASSWORD,
    },
    {
      id: 'demo-p4',
      handle: 'hanwood.studio',
      display_name: '한우드 공방',
      bio: '오래된 목재 가구 보수와 소품 제작.',
      verified: true,
      is_admin: false,
      verify_code: null,
      verify_requested_at: null,
      created_at: ago(60 * 24 * 8),
      email: 'wood@demo.local',
      password: DEMO_PASSWORD,
    },
    {
      id: 'demo-p5',
      handle: 'archive_min',
      display_name: '민',
      bio: '90년대 워크웨어를 모읍니다.',
      verified: false,
      is_admin: false,
      verify_code: null,
      verify_requested_at: null,
      created_at: ago(60 * 24 * 5),
      email: 'min@demo.local',
      password: DEMO_PASSWORD,
    },
    {
      id: 'demo-p6',
      handle: 'vintage_tae',
      display_name: '빈티지 태',
      bio: '옷과 잡화를 조금씩 정리합니다.',
      verified: false,
      is_admin: false,
      verify_code: null,
      verify_requested_at: null,
      created_at: ago(60 * 24 * 4),
      email: 'tae@demo.local',
      password: DEMO_PASSWORD,
    },
    {
      id: 'demo-p7',
      handle: DEMO_GUEST_HANDLE,
      display_name: '둘러보는 사람',
      bio: '미리보기 모드 체험용 계정입니다. 자유롭게 둘러보고 써 보세요.',
      verified: false,
      is_admin: false,
      verify_code: null,
      verify_requested_at: null,
      created_at: ago(60 * 24 * 1),
      email: 'guest@demo.local',
      password: DEMO_PASSWORD,
    },
  ];

  const follows: DemoFollow[] = [
    ['demo-p1', 'demo-p2'],
    ['demo-p1', 'demo-p3'],
    ['demo-p2', 'demo-p1'],
    ['demo-p3', 'demo-p1'],
    ['demo-p4', 'demo-p1'],
    ['demo-p5', 'demo-p1'],
    ['demo-p6', 'demo-p1'],
    ['demo-p6', 'demo-p3'],
    ['demo-p7', 'demo-p1'],
    ['demo-p7', 'demo-p3'],
  ].map(([follower_id, following_id], i) => ({
    follower_id,
    following_id,
    created_at: ago(60 * 24 * 3 + i * 37),
  }));

  const dm_messages: DmMessage[] = [
    {
      id: 1,
      sender_id: 'demo-p5',
      receiver_id: 'demo-p1',
      body: '안녕하세요! 장터에 올라온 워크 자켓 아직 판매 중인가요?',
      read_at: ago(28),
      created_at: ago(30),
    },
    {
      id: 2,
      sender_id: 'demo-p1',
      receiver_id: 'demo-p5',
      body: '안녕하세요, 네 판매 중입니다. 실측 필요하시면 알려주세요.',
      read_at: ago(24),
      created_at: ago(25),
    },
    {
      id: 3,
      sender_id: 'demo-p5',
      receiver_id: 'demo-p1',
      body: '감사합니다. 소매 실측이랑 상태 메모 다시 확인하고 싶어요.',
      read_at: null,
      created_at: ago(10),
    },
    {
      id: 4,
      sender_id: 'demo-p3',
      receiver_id: 'demo-p7',
      body: '리워크 작업 문의 남겨주셔서 감사합니다. 어떤 옷인지 알려주세요.',
      read_at: null,
      created_at: ago(60),
    },
    {
      id: 5,
      sender_id: 'demo-p1',
      receiver_id: 'demo-p7',
      body: '클럽 잭피스에 오신 걸 환영합니다. 궁금한 점은 여기로 보내주세요.',
      read_at: ago(180),
      created_at: ago(200),
    },
  ];

  const lounge_messages: LoungeMessage[] = [
    {
      id: 1,
      author_id: 'demo-p5',
      body: '안녕하세요, 처음 왔습니다. 여기서는 주로 어떤 이야기를 나누나요?',
      created_at: ago(300),
    },
    {
      id: 2,
      author_id: 'demo-p1',
      body: '환영합니다. 작업물, 장터 이야기, 질문 모두 편하게 남겨주세요.',
      created_at: ago(240),
    },
    {
      id: 3,
      author_id: 'demo-p3',
      body: '이번 주 리메이크 작업 기록 올려둘게요.',
      created_at: ago(120),
    },
  ];

  const posts: Post[] = [
    {
      id: 1,
      author_id: 'demo-p1',
      category: 'work',
      title: '클럽 잭피스를 열었습니다',
      body: '서로의 작품과 이야기를 편하게 공유하고, 필요한 거래나 작업 문의를 이어갈 수 있는 공간입니다.\n\n인스타그램에서 오신 분들은 홈 화면에 추가해 두면 앱처럼 열 수 있습니다.',
      created_at: ago(180),
      updated_at: ago(180),
    },
    {
      id: 2,
      author_id: 'demo-p5',
      category: 'fit',
      title: '90년대 워크자켓 기록',
      body: '헤비 코튼 원단이라 겨울 이너와 함께 입기 좋습니다. 어깨 52, 가슴 62, 소매 61, 총장 69cm입니다.',
      created_at: ago(90),
      updated_at: ago(90),
    },
    {
      id: 3,
      author_id: 'demo-p6',
      category: 'qna',
      title: '가죽 자켓 관리 어떻게 하세요?',
      body: '오래된 양가죽 봄버를 들였는데, 평소에 어떻게 보관하시는지 궁금합니다.',
      created_at: ago(45),
      updated_at: ago(45),
    },
    {
      id: 4,
      author_id: 'demo-p3',
      category: 'work',
      title: '리메이크 첫 작업 정리',
      body: '해진 밑단을 같은 톤의 데님으로 이어 붙이고, 안감을 새로 넣었습니다. 작업 전후 사진은 다음 글에 올릴게요.',
      created_at: ago(20),
      updated_at: ago(20),
    },
  ];

  const post_comments: PostComment[] = [
    { id: 1, post_id: 2, author_id: 'demo-p1', body: '실측 공유 감사합니다. 소매 길이도 궁금하네요.', created_at: ago(70) },
    { id: 2, post_id: 2, author_id: 'demo-p5', body: '소매 61cm입니다!', created_at: ago(65) },
    { id: 3, post_id: 3, author_id: 'demo-p1', body: '가죽 전용 크림을 얇게 바르고 통풍되는 곳에 걸어 두고 있어요.', created_at: ago(30) },
  ];

  const market_listings: MarketListing[] = [
    {
      id: 1,
      seller_id: 'demo-p6',
      title: '90s 워크 자켓 (카키)',
      description: '에이징된 카키 컬러 워크 자켓입니다. 개인 거래, 직거래·택배 모두 가능합니다.',
      price: 38000,
      category: '의류',
      size: 'L',
      condition: '메이저 오염 없음 · 소매 끝 약간의 마모',
      status: 'active',
      image_url: null,
      created_at: ago(120),
      updated_at: ago(120),
    },
    {
      id: 2,
      seller_id: 'demo-p5',
      title: '빈티지 데님 캡',
      description: '야구 모자 형태의 데님 캡. 워싱이 자연스럽게 빠져 있습니다.',
      price: 18000,
      category: '잡화',
      size: 'FREE',
      condition: '사용감 적음',
      status: 'active',
      image_url: null,
      created_at: ago(240),
      updated_at: ago(240),
    },
    {
      id: 3,
      seller_id: 'demo-p3',
      title: '가죽 토트백 (수선 완료)',
      description: '손잡이를 새 가죽으로 수선 완료했습니다. 가죽 컨디션 좋습니다.',
      price: 45000,
      category: '가방',
      size: 'FREE',
      condition: '손잡이 수선 완료 · 가죽 컨디션 좋음',
      status: 'reserved',
      image_url: null,
      created_at: ago(400),
      updated_at: ago(200),
    },
    {
      id: 4,
      seller_id: 'demo-p2',
      title: '울 블랭킷 셔츠',
      description: '두툼한 울 혼방 블랭킷 셔츠입니다.',
      price: 32000,
      category: '의류',
      size: 'M',
      condition: '보풀 약간',
      status: 'sold',
      image_url: null,
      created_at: ago(600),
      updated_at: ago(300),
    },
  ];

  const market_comments: MarketComment[] = [
    { id: 1, listing_id: 1, author_id: 'demo-p7', body: '사이즈 실측 알 수 있을까요?', created_at: ago(60) },
    { id: 2, listing_id: 1, author_id: 'demo-p6', body: '어깨 52, 가슴 62, 총장 69cm입니다.', created_at: ago(55) },
    { id: 3, listing_id: 2, author_id: 'demo-p1', body: '색감 좋네요.', created_at: ago(100) },
  ];

  const studios: Studio[] = [
    {
      id: 1,
      owner_id: 'demo-p1',
      name: 'JACKPEACE ARCHIVE',
      field: 'Archive · Apparel',
      description: '80s–00s 빈티지 아카이브 및 자체 제작 프로젝트. 협업과 실측 문의를 받습니다.',
      location: '온라인 · 서울/경기',
      hours: '상시 문의',
      contact: '@jackpeace.korea',
      created_at: ago(60 * 24 * 10),
      updated_at: ago(60 * 24 * 10),
    },
    {
      id: 2,
      owner_id: 'demo-p4',
      name: '한우드 공방',
      field: 'Woodwork · Repair',
      description: '오래된 목재 가구 보수와 소품 제작. 방문 상담은 예약 후 진행합니다.',
      location: '경기 남부',
      hours: '화–토 10:00–18:00',
      contact: '인스타 DM',
      created_at: ago(60 * 24 * 7),
      updated_at: ago(60 * 24 * 7),
    },
    {
      id: 3,
      owner_id: 'demo-p3',
      name: '서울 리워크',
      field: 'Remake · Repair',
      description: '헌 옷을 다시 입을 수 있게 고치는 리메이크와 의류 수선.',
      location: '서울',
      hours: '예약제',
      contact: '인스타 DM',
      created_at: ago(60 * 24 * 6),
      updated_at: ago(60 * 24 * 6),
    },
  ];

  const bookings: Booking[] = [
    {
      id: 1,
      studio_id: 1,
      requester_id: 'demo-p5',
      preferred_date: futureDate(5),
      preferred_time: '오후 2시 이후',
      message: '가죽 자켓 실측 문의드립니다. 방문 상담 가능할까요?',
      contact: '인스타 DM',
      status: 'pending',
      created_at: ago(50),
      updated_at: ago(50),
    },
    {
      id: 2,
      studio_id: 2,
      requester_id: 'demo-p6',
      preferred_date: futureDate(3),
      preferred_time: '오전 11시',
      message: '의자 다리 보수 견적 문의드려요.',
      contact: 'DM',
      status: 'confirmed',
      created_at: ago(300),
      updated_at: ago(280),
    },
  ];

  return {
    profiles,
    follows,
    dm_messages,
    lounge_messages,
    posts,
    post_comments,
    market_listings,
    market_comments,
    studios,
    bookings,
    sessionId: null,
  };
}

let memoryFallback: DemoState | null = null;
let storageAvailable: boolean | null = null;

/** localStorage를 쓸 수 있는 브라우저인지 한 번만 확인 (시크릿 모드 등에서는 메모리로만 동작) */
function canUseStorage(): boolean {
  if (storageAvailable !== null) return storageAvailable;
  try {
    const probe = '__club_jackpeace_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    storageAvailable = true;
  } catch {
    storageAvailable = false;
  }
  return storageAvailable;
}

export function readDemoState(): DemoState {
  if (canUseStorage()) {
    try {
      const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DemoState;
        if (parsed && Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
          return parsed;
        }
      }
    } catch {
      /* 깨진 저장값은 새 샘플로 대체 */
    }
    const seed = buildSeed();
    try {
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(seed));
    } catch {
      /* ignore */
    }
    return seed;
  }
  if (memoryFallback) return memoryFallback;
  memoryFallback = buildSeed();
  return memoryFallback;
}

export function emitDemoChange(tables: string[]) {
  try {
    window.dispatchEvent(new CustomEvent<string[]>(DEMO_CHANGE_EVENT, { detail: tables }));
  } catch {
    /* ignore */
  }
}

export function saveDemoState(next: DemoState, changedTables: string[]) {
  memoryFallback = next;
  if (canUseStorage()) {
    try {
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }
  if (!changedTables.includes('session')) emitDemoChange(changedTables);
}

export function nextDemoId(rows: Array<{ id: number }>): number {
  return rows.reduce((max, r) => Math.max(max, r.id), 0) + 1;
}

export function toPublicProfile(p: DemoProfileRow): Profile {
  return {
    id: p.id,
    handle: p.handle,
    display_name: p.display_name,
    bio: p.bio,
    verified: p.verified,
    created_at: p.created_at,
  };
}

export function toOwnProfile(p: DemoProfileRow): Profile {
  return {
    ...toPublicProfile(p),
    is_admin: p.is_admin ?? false,
    verify_code: p.verify_code ?? null,
    verify_requested_at: p.verify_requested_at ?? null,
  };
}

export function computeFollowCounts(state: DemoState): FollowCounts[] {
  return state.profiles.map((p) => ({
    profile_id: p.id,
    follower_count: state.follows.filter((f) => f.following_id === p.id).length,
    following_count: state.follows.filter((f) => f.follower_id === p.id).length,
  }));
}

/** 미리보기 모드에서 새 계정을 만들 때 쓰는 고유 id */
export function newDemoProfileId(): string {
  return `demo-u${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
}
