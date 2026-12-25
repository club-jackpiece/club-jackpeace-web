/** 숫자를 "₩279,000" 형태로 */
export function won(n: number): string {
  return '₩' + Math.round(n).toLocaleString('ko-KR');
}

/** "@JackPeace.Korea " → "jackpeace.korea" */
export function normalizeHandle(input: string): string {
  return input.trim().replace(/^@+/, '').toLowerCase();
}

/** 인스타그램 아이디 형식: 영문 소문자·숫자·마침표·밑줄 2~30자 */
export function isValidHandle(handle: string): boolean {
  return /^[a-z0-9._]{2,30}$/.test(handle);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** 오늘 날짜 (YYYY-MM-DD, 기기 시간대 기준) */
export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** 2026.12.25 */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}.${pad2(d.getMonth() + 1)}.${pad2(d.getDate())}`;
}

/** 2026.12.25 14:05 */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${formatDate(iso)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** 방금 전 / 5분 전 / 3시간 전 / 2일 전 / 2026.12.25 */
export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  const t = d.getTime();
  if (Number.isNaN(t)) return '';
  const diff = Date.now() - t;
  if (diff < 60_000) return '방금 전';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}분 전`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}시간 전`;
  if (diff < 86_400_000 * 7) return `${Math.floor(diff / 86_400_000)}일 전`;
  return formatDate(iso);
}

/** 긴 글의 줄바꿈을 유지한 미리보기용 짧은 글 */
export function excerpt(text: string, max = 90): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > max ? flat.slice(0, max - 1) + '…' : flat;
}

/** 아카이브 사진 경로: archive.json 의 "img/xxx.jpg" → "/archive/img/xxx.jpg" */
export function archivePhotoSrc(photo: string): string {
  if (/^https?:\/\//.test(photo)) return photo;
  return `/archive/${photo.replace(/^\/+/, '')}`;
}
