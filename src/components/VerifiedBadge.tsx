/** 인스타 인증 배지 — 4자리 코드 확인 후 관리자가 verified = true 로 바꾼 프로필에만 표시됩니다. */
export function VerifiedBadge({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 text-accent text-[11px] font-semibold leading-none whitespace-nowrap ${className}`}
      title="인스타그램 소유 확인 완료"
      aria-label="인스타 인증"
    >
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20 6L9 17l-5-5" />
      </svg>
      인증
    </span>
  );
}
