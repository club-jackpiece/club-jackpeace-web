/** 아카이브(빈티지 셀렉트) 아이템 — src/data/archive.json 의 한 항목 */
export interface ArchiveItem {
  id: string;
  code: string;
  cat: string;
  brand: string;
  title: string;
  era: string;
  size: string;
  price: number;
  sold?: boolean;
  reserved?: boolean;
  url: string;
  photos: string[];
  cond: string;
  story: string;
}

/** 공개 프로필 (profiles_public 뷰 / 미리보기 모드) */
export interface Profile {
  id: string;
  handle: string;
  display_name: string;
  bio: string;
  verified: boolean;
  created_at: string;
  /** 아래 필드는 '내 프로필'을 불러올 때만 채워집니다 (본인 또는 관리자만 조회 가능) */
  is_admin?: boolean;
  verify_code?: string | null;
  verify_requested_at?: string | null;
}

export interface FollowCounts {
  profile_id: string;
  follower_count: number;
  following_count: number;
}

export interface DmMessage {
  id: number;
  sender_id: string;
  receiver_id: string;
  body: string;
  read_at: string | null;
  created_at: string;
}

export interface DmConversation {
  peer: Profile;
  last_message: DmMessage;
  unread: number;
}

export interface LoungeMessage {
  id: number;
  author_id: string;
  body: string;
  created_at: string;
}

export type PostCategory = 'chat' | 'fit' | 'work' | 'qna';

export interface Post {
  id: number;
  author_id: string;
  category: PostCategory;
  title: string;
  body: string;
  created_at: string;
  updated_at: string;
}

export interface PostComment {
  id: number;
  post_id: number;
  author_id: string;
  body: string;
  created_at: string;
}

export type ListingCategory = '의류' | '가방' | '신발' | '잡화' | '기타';
export type ListingStatus = 'active' | 'reserved' | 'sold';

export interface MarketListing {
  id: number;
  seller_id: string;
  title: string;
  description: string;
  price: number;
  category: ListingCategory;
  size: string;
  condition: string;
  status: ListingStatus;
  image_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface MarketComment {
  id: number;
  listing_id: number;
  author_id: string;
  body: string;
  created_at: string;
}

export interface Studio {
  id: number;
  owner_id: string;
  name: string;
  field: string;
  description: string;
  location: string;
  hours: string;
  contact: string;
  created_at: string;
  updated_at: string;
}

export type BookingStatus = 'pending' | 'confirmed' | 'declined' | 'cancelled';

export interface Booking {
  id: number;
  studio_id: number;
  requester_id: string;
  preferred_date: string | null;
  preferred_time: string;
  message: string;
  contact: string;
  status: BookingStatus;
  created_at: string;
  updated_at: string;
}

/* ---------- 화면에 보여 줄 한국어 이름 ---------- */

export const POST_CATEGORY_LABEL: Record<PostCategory, string> = {
  chat: '자유·수다',
  fit: '착장·자랑',
  work: '작품·사업',
  qna: '질문·정보',
};

export const POST_CATEGORIES: PostCategory[] = ['chat', 'fit', 'work', 'qna'];

export const LISTING_STATUS_LABEL: Record<ListingStatus, string> = {
  active: '판매중',
  reserved: '예약중',
  sold: '거래완료',
};

export const LISTING_STATUSES: ListingStatus[] = ['active', 'reserved', 'sold'];

export const LISTING_CATEGORIES: ListingCategory[] = ['의류', '가방', '신발', '잡화', '기타'];

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  pending: '요청',
  confirmed: '확정',
  declined: '거절',
  cancelled: '취소',
};
