/**
 * Supabase / 네트워크 오류 메시지를 화면에 보여 줄 한국어로 바꿔 줍니다.
 * 모르는 오류는 원문을 그대로 보여 줍니다 (원인을 숨기지 않기 위해).
 */
const RULES: Array<[RegExp, string]> = [
  [/invalid login credentials/i, '이메일 또는 비밀번호가 올바르지 않아요.'],
  [/email not confirmed/i, '이메일 확인이 아직 안 됐어요. 받은편지함의 확인 링크를 누른 뒤 로그인해 주세요.'],
  [/user already registered|already been registered/i, '이미 가입된 이메일이에요. 로그인해 주세요.'],
  [/password should be at least/i, '비밀번호는 6자 이상이어야 해요.'],
  [/invalid email|unable to validate email/i, '이메일 주소 형식이 올바르지 않아요.'],
  [/rate limit|too many requests/i, '요청이 너무 잦아요. 잠시 후 다시 시도해 주세요.'],
  [/invalid_handle/i, '인스타 아이디는 영문 소문자·숫자·마침표·밑줄 2~30자로 입력해 주세요.'],
  [/profiles_handle_key|duplicate key value violates unique constraint "profiles_handle_key"/i, '이미 사용 중인 인스타 아이디예요. 다른 아이디로 시도해 주세요.'],
  [/database error saving new user/i, '가입을 마치지 못했어요. 이미 사용 중인 인스타 아이디일 수 있어요.'],
  [/already_verified/i, '이미 인증된 프로필이에요.'],
  [/profile_not_found/i, '프로필을 찾을 수 없어요. 새로고침 후 다시 시도해 주세요.'],
  [/not_authenticated/i, '로그인이 필요해요. 다시 로그인해 주세요.'],
  [/row-level security/i, '권한이 없어요. 로그인 상태를 확인해 주세요.'],
  [/jwt expired|invalid jwt/i, '로그인이 만료됐어요. 다시 로그인해 주세요.'],
  [/failed to fetch|networkerror|load failed|fetch failed/i, '네트워크에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.'],
  [/permission denied/i, '권한이 없어요. supabase/schema.sql 을 실행했는지 확인해 주세요.'],
];

export function translateError(error: unknown): string {
  const raw =
    typeof error === 'string'
      ? error
      : error && typeof error === 'object' && 'message' in error
        ? String((error as { message: unknown }).message)
        : String(error);

  for (const [pattern, korean] of RULES) {
    if (pattern.test(raw)) return korean;
  }
  return raw || '알 수 없는 오류가 발생했어요.';
}
