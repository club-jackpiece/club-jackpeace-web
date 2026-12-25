import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

/**
 * .env 에 VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY 가 둘 다 있으면 true.
 * false 이면 앱 전체가 "미리보기 모드"(브라우저 localStorage에만 저장되는 샘플 데이터)로 동작합니다.
 */
export const isSupabaseConfigured = Boolean(url && anonKey && /^https?:\/\//.test(url));

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error('Supabase가 설정되지 않았습니다. (.env 파일을 확인해 주세요)');
  }
  return supabase;
}
