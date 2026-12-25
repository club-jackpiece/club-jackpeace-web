import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/** 로그인이 필요한 화면에서 보여 주는 안내 카드 */
export function LoginRequired({ message }: { message?: string }) {
  const location = useLocation();
  const { isDemo } = useAuth();
  const next = encodeURIComponent(location.pathname + location.search);

  return (
    <div className="card p-5 sm:p-6 max-w-xl">
      <div className="brand-meta mb-2">MEMBERS ONLY</div>
      <h2 className="text-[18px] font-bold">로그인이 필요해요</h2>
      <p className="text-[14px] text-muted mt-1.5 leading-relaxed">
        {message ?? '이 기능은 클럽 잭피스 회원으로 로그인하면 사용할 수 있어요.'}
      </p>
      <div className="flex flex-wrap gap-2 mt-4">
        <Link to={`/login?next=${next}`} className="btn btn-primary">
          로그인 / 가입하기
        </Link>
      </div>
      {isDemo && (
        <p className="form-note mt-3">
          지금은 미리보기 모드예요. 로그인 화면에서 "게스트로 둘러보기"를 누르면 가입 없이 바로 체험할 수 있습니다.
        </p>
      )}
    </div>
  );
}
