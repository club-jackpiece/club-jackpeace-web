import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { BRAND, INSTAGRAM_URL } from '../config';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS: Array<{ to: string; label: string; end?: boolean }> = [
  { to: '/', label: '홈', end: true },
  { to: '/archive', label: '아카이브' },
  { to: '/market', label: '장터' },
  { to: '/community', label: '커뮤니티' },
  { to: '/studios', label: '스튜디오' },
  { to: '/members', label: '멤버' },
  { to: '/messages', label: '메시지' },
];

export function Layout() {
  const { profile, isDemo } = useAuth();
  const location = useLocation();

  // 화면 이동 시 맨 위로 (해시 링크는 제외)
  useEffect(() => {
    if (location.hash) return;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname, location.hash]);

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="wrap masthead">
        <div className="flex items-end justify-between gap-3">
          <Link to="/" className="brand-title" aria-label="CLUB JACKPEACE 홈">
            CLUB JACKPEACE
          </Link>
          <div className="flex items-center gap-2 pb-0.5">
            {profile ? (
              <Link to="/me" className="btn btn-sm">
                @{profile.handle}
              </Link>
            ) : (
              <Link to="/login" className="btn btn-sm">
                로그인
              </Link>
            )}
          </div>
        </div>
        <p className="brand-meta mt-2">
          @{BRAND.instagram} · @{BRAND.instagramArchive} — 서로 연결되고, 각자의 작업을 나눕니다.
        </p>
      </header>

      <nav className="navbar" aria-label="주요 메뉴">
        <div className="wrap">
          <div className="flex overflow-x-auto no-scrollbar -mx-2">
            {NAV_ITEMS.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className="nav-tab">
                {item.label}
              </NavLink>
            ))}
          </div>
        </div>
      </nav>

      {isDemo && (
        <div className="demo-strip" role="status">
          <div className="wrap py-2 flex items-center justify-between gap-3 flex-wrap">
            <span>
              <strong className="font-semibold">미리보기 모드</strong> — 샘플 데이터로만 보입니다. 입력한 내용은 이 브라우저에만
              저장되고 다른 사람에게는 보이지 않아요.
            </span>
            <Link to="/login" className="underline whitespace-nowrap shrink-0">
              게스트로 둘러보기
            </Link>
          </div>
        </div>
      )}

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="hairline mt-auto">
        <div className="wrap py-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="brand-title !text-[24px]">CLUB JACKPEACE</div>
            <p className="brand-meta mt-1.5">© 2026 CLUB JACKPEACE · 클럽 잭피스</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <a className="btn btn-sm" href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">
              인스타그램 ↗
            </a>
            <a className="btn btn-sm" href={BRAND.bunjang} target="_blank" rel="noopener noreferrer">
              번개장터 ↗
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
