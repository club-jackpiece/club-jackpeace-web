interface MonogramProps {
  handle: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  verified?: boolean;
  className?: string;
}

const SIZES: Record<NonNullable<MonogramProps['size']>, { px: number; font: number }> = {
  sm: { px: 28, font: 13 },
  md: { px: 40, font: 18 },
  lg: { px: 64, font: 28 },
  xl: { px: 88, font: 38 },
};

/** 프로필 사진 대신 인스타 핸들 앞 두 글자로 만드는 모노그램 (사진 업로드 없이도 깔끔한 프로필 표시) */
export function Monogram({ handle, size = 'md', verified = false, className = '' }: MonogramProps) {
  const s = SIZES[size];
  const letters = (handle.replace(/[^a-z0-9]/gi, '').slice(0, 2) || 'JP').toUpperCase();
  return (
    <span
      className={`monogram ${verified ? 'monogram-verified' : ''} ${className}`}
      style={{ width: s.px, height: s.px, fontSize: s.font }}
      aria-hidden="true"
    >
      {letters}
    </span>
  );
}
