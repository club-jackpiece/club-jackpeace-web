/**
 * CLUB JACKPEACE — 앱 공통 설정
 * 브랜드 이름, 인스타그램 계정, 그리고 "아직 준비 중"인 로그인 방식 스위치를 모아 둔 파일입니다.
 */
export const BRAND = {
  name: 'CLUB JACKPEACE',
  nameKo: '클럽 잭피스',
  instagram: 'jackpeace.korea',
  instagramArchive: 'jackpeace_88',
  /** 번개장터 상점 (vintage-shop 아카이브와 같은 주소) */
  bunjang: 'https://go.bgzt.shop/9wp4ivi',
} as const;

/** 클럽 공식 인스타그램 주소 (인증 코드를 DM으로 보낼 곳) */
export const INSTAGRAM_URL = `https://www.instagram.com/${BRAND.instagram}/`;
export const INSTAGRAM_DM_URL = `https://ig.me/m/${BRAND.instagram}`;

/** 인스타그램 아이디로 만드는 프로필 링크 */
export function instagramProfileUrl(handle: string): string {
  return `https://www.instagram.com/${encodeURIComponent(handle)}/`;
}

/**
 * 소셜 로그인(OAuth) 스위치.
 * 지금은 버튼만 준비되어 있고 기본값은 꺼져 있습니다(false).
 * Supabase 대시보드 → Authentication → Providers 에서 Kakao / Google 을 켠 뒤
 * 아래 값을 true 로 바꾸면 버튼이 실제 로그인 흐름을 시작합니다.
 * ※ 새 소셜 로그인 사용자는 인스타 아이디(@handle)가 없으므로,
 *   "첫 로그인 때 인스타 아이디를 입력받는 화면"을 한 단계 더 만들어야 합니다. (README 참고)
 */
export const OAUTH_ENABLED = {
  kakao: false,
  google: false,
} as const;

export type OAuthProvider = keyof typeof OAUTH_ENABLED;

/**
 * 공식 인스타그램 로그인(Instagram Login via Meta) 스위치는 아직 없습니다.
 * 지금은 4자리 코드 + 관리자 확인 방식의 "인스타 인증 배지"를 사용합니다. (README "인스타 인증 배지" 참고)
 */
export const INSTAGRAM_OAUTH_ENABLED = false;
