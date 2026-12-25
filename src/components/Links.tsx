import { Link } from 'react-router-dom';
import { instagramProfileUrl } from '../config';
import type { Profile } from '../types';

/** 클럽 안 프로필 페이지로 가는 링크 (@handle) */
export function HandleLink({
  profile,
  showAt = true,
  className = '',
}: {
  profile: Pick<Profile, 'handle'>;
  showAt?: boolean;
  className?: string;
}) {
  return (
    <Link to={`/u/${profile.handle}`} className={`hover:text-ink underline-offset-2 hover:underline ${className}`}>
      {showAt ? '@' : ''}
      {profile.handle}
    </Link>
  );
}

/** 인스타그램 프로필로 나가는 외부 링크 — https://www.instagram.com/<handle>/ */
export function InstaLink({
  handle,
  label,
  className = 'btn btn-sm',
}: {
  handle: string;
  label?: string;
  className?: string;
}) {
  return (
    <a href={instagramProfileUrl(handle)} target="_blank" rel="noopener noreferrer" className={className}>
      {label ?? '인스타그램'} ↗
    </a>
  );
}
