import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="wrap page max-w-[560px]">
      <div className="brand-meta">404</div>
      <h1 className="text-[24px] font-bold mt-2">페이지를 찾을 수 없어요.</h1>
      <p className="text-[14px] text-muted mt-2 leading-relaxed">
        주소가 바뀌었거나 삭제된 페이지입니다. 아래에서 다시 둘러보세요.
      </p>
      <div className="flex gap-2 mt-5">
        <Link to="/" className="btn btn-primary">
          홈으로
        </Link>
        <Link to="/archive" className="btn">
          아카이브
        </Link>
      </div>
    </div>
  );
}
