import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import * as api from '../lib/api';
import { translateError } from '../lib/errors';
import { excerpt, formatDate, timeAgo } from '../lib/format';
import { useRealtime } from '../lib/realtime';
import { BRAND, INSTAGRAM_DM_URL } from '../config';
import { LoginRequired } from '../components/LoginRequired';
import { Monogram } from '../components/Monogram';
import { VerifiedBadge } from '../components/VerifiedBadge';
import type { Profile } from '../types';

export function MePage() {
  const { user, profile, ready, isDemo, refreshProfile, updateProfile, signOut } = useAuth();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [initialized, setInitialized] = useState(false);
  const [saving, setSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyErr, setVerifyErr] = useState<string | null>(null);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);

  const [pending, setPending] = useState<Profile[]>([]);
  const [adminErr, setAdminErr] = useState<string | null>(null);
  const [adminBusyId, setAdminBusyId] = useState<string | null>(null);

  // 폼 초기값 (처음 프로필이 들어왔을 때 한 번만)
  useEffect(() => {
    if (profile && !initialized) {
      setDisplayName(profile.display_name);
      setBio(profile.bio);
      setInitialized(true);
    }
  }, [profile, initialized]);

  const loadPending = useCallback(async () => {
    if (!profile?.is_admin) {
      setPending([]);
      return;
    }
    try {
      setPending(await api.listPendingVerifications());
      setAdminErr(null);
    } catch (e) {
      setAdminErr(translateError(e));
    }
  }, [profile?.is_admin]);

  useEffect(() => {
    void loadPending();
  }, [loadPending]);

  // 관리자 인증 처리 등으로 내 프로필이 바뀌면 바로 반영
  useRealtime(['profiles'], () => {
    if (user) void refreshProfile();
  });

  if (!ready) {
    return (
      <div className="wrap page">
        <p className="text-[14px] text-muted">불러오는 중…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="wrap page max-w-[760px]">
        <LoginRequired message="내 프로필은 로그인하면 볼 수 있어요." />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="wrap page max-w-[760px]">
        <p className="form-error">
          로그인은 되었지만 프로필을 찾지 못했어요. supabase/schema.sql 을 실행했는지 확인한 뒤 다시 로그인해 주세요.
        </p>
      </div>
    );
  }

  const onSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setProfileErr(null);
    if (!displayName.trim()) {
      setProfileErr('표시 이름을 입력해 주세요.');
      return;
    }
    setSaving(true);
    try {
      await updateProfile({ display_name: displayName, bio });
      setProfileMsg('저장했어요.');
    } catch (err) {
      setProfileErr(translateError(err));
    } finally {
      setSaving(false);
    }
  };

  const onRequestCode = async () => {
    setVerifyBusy(true);
    setVerifyErr(null);
    setVerifyMsg(null);
    try {
      const code = await api.requestVerificationCode(user.id);
      await refreshProfile();
      setVerifyMsg(`인증 코드 ${code} 가 발급됐어요. 아래 안내대로 인스타그램에 남겨주세요.`);
    } catch (err) {
      setVerifyErr(translateError(err));
    } finally {
      setVerifyBusy(false);
    }
  };

  const onCancelCode = async () => {
    setVerifyBusy(true);
    setVerifyErr(null);
    setVerifyMsg(null);
    try {
      await api.cancelVerificationRequest(user.id);
      await refreshProfile();
    } catch (err) {
      setVerifyErr(translateError(err));
    } finally {
      setVerifyBusy(false);
    }
  };

  const onApprove = async (id: string) => {
    setAdminBusyId(id);
    setAdminErr(null);
    try {
      await api.approveVerification(id);
      await loadPending();
      await refreshProfile();
    } catch (err) {
      setAdminErr(translateError(err));
    } finally {
      setAdminBusyId(null);
    }
  };

  const onReject = async (id: string) => {
    setAdminBusyId(id);
    setAdminErr(null);
    try {
      await api.rejectVerification(id);
      await loadPending();
    } catch (err) {
      setAdminErr(translateError(err));
    } finally {
      setAdminBusyId(null);
    }
  };

  const onSignOut = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <div className="wrap page max-w-[760px]">
      <div className="sechead">
        <h1 className="sechead-title">내 프로필</h1>
        <span className="sechead-sub">@{profile.handle}</span>
      </div>

      {/* 프로필 머리 */}
      <section className="flex items-center gap-4">
        <Monogram handle={profile.handle} size="lg" verified={profile.verified} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[20px] font-bold leading-tight">{profile.display_name}</span>
            {profile.verified && <VerifiedBadge />}
          </div>
          <a
            href={`https://www.instagram.com/${encodeURIComponent(profile.handle)}/`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[14px] text-muted hover:text-ink"
          >
            @{profile.handle} ↗
          </a>
          <div className="text-[12px] text-muted mt-1">
            {formatDate(profile.created_at)} 가입
            {user.email ? ` · ${user.email}` : ''}
            {profile.is_admin ? ' · 관리자' : ''}
          </div>
        </div>
        <Link to={`/u/${profile.handle}`} className="btn btn-sm">
          공개 프로필 보기
        </Link>
      </section>

      {/* 프로필 수정 */}
      <section className="mt-8">
        <div className="sechead">
          <h2 className="sechead-title">PROFILE</h2>
          <span className="sechead-sub">표시 이름 · 소개</span>
        </div>
        <form onSubmit={onSaveProfile} className="space-y-4">
          <div>
            <label className="field-label" htmlFor="me-name">
              표시 이름
            </label>
            <input
              id="me-name"
              className="field"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={40}
              required
            />
          </div>
          <div>
            <label className="field-label" htmlFor="me-bio">
              소개
            </label>
            <textarea
              id="me-bio"
              className="field"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={300}
              placeholder="어떤 활동을 하는지 한두 줄로 적어 주세요."
            />
            <p className="form-note mt-1">{bio.length} / 300</p>
          </div>
          <div className="form-note">
            인스타 아이디(@{profile.handle})는 바꿀 수 없어요. 아이디를 바꿔야 하면 운영자에게 문의해 주세요.
          </div>
          {profileErr && <p className="form-error">{profileErr}</p>}
          {profileMsg && <p className="form-ok">{profileMsg}</p>}
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? '저장 중…' : '저장'}
          </button>
        </form>
      </section>

      {/* 인스타 인증 배지 */}
      <section className="mt-10">
        <div className="sechead">
          <h2 className="sechead-title">인스타 인증</h2>
          <span className="sechead-sub">선택 · 사칭 방지</span>
        </div>

        {profile.verified ? (
          <div className="card p-4">
            <div className="flex items-center gap-2">
              <VerifiedBadge />
              <span className="text-[14.5px] font-semibold">인스타 인증이 완료된 프로필입니다.</span>
            </div>
            <p className="text-[13px] text-muted leading-relaxed mt-2">
              이제 멤버 목록과 내 글 옆에 인증 배지가 표시됩니다. 인스타그램 아이디 @{profile.handle} 의 소유가 확인되었습니다.
            </p>
          </div>
        ) : profile.verify_code ? (
          <div className="card p-4">
            <div className="brand-meta">내 인증 코드</div>
            <div className="mono text-[46px] font-bold tracking-[0.28em] text-accent leading-none mt-2 select-all">
              {profile.verify_code}
            </div>
            <ol className="text-[13.5px] text-muted leading-relaxed mt-4 pl-5 list-decimal space-y-1.5">
              <li>
                인스타그램 프로필 소개(바이오)에 위 4자리 숫자를 붙여넣거나,{' '}
                <a href={INSTAGRAM_DM_URL} target="_blank" rel="noopener noreferrer" className="underline text-ink">
                  @{BRAND.instagram} DM
                </a>
                으로 같은 숫자를 보내주세요.
              </li>
              <li>운영자가 인스타그램에서 코드를 확인하면 프로필에 '인증' 배지가 붙습니다.</li>
            </ol>
            <div className="text-[12px] text-muted mt-3">신청 시각: {timeAgo(profile.verify_requested_at)}</div>
            <div className="flex flex-wrap gap-2 mt-4">
              <button type="button" className="btn btn-sm" disabled={verifyBusy} onClick={() => void onRequestCode()}>
                코드 다시 발급
              </button>
              <button type="button" className="btn btn-danger btn-sm" disabled={verifyBusy} onClick={() => void onCancelCode()}>
                신청 취소
              </button>
            </div>
          </div>
        ) : (
          <div className="card p-4">
            <p className="text-[14px] text-muted leading-relaxed">
              인스타 인증 배지는 내 인스타그램 아이디(@{profile.handle})가 정말 내 것임을 확인해 주는 장치예요. 다른 사람이 내 아이디를
              사칭하지 못하게 막아 줍니다.
            </p>
            <ol className="text-[13.5px] text-muted leading-relaxed mt-3 pl-5 list-decimal space-y-1">
              <li>아래 버튼을 눌러 4자리 코드를 받습니다.</li>
              <li>인스타그램 프로필 소개(바이오)에 코드를 붙여넣거나 @{BRAND.instagram} DM으로 보냅니다.</li>
              <li>운영자가 확인하면 배지가 붙습니다. (확인 후 코드는 지워도 됩니다)</li>
            </ol>
            <button type="button" className="btn btn-primary btn-sm mt-4" disabled={verifyBusy} onClick={() => void onRequestCode()}>
              {verifyBusy ? '발급 중…' : '인스타 인증 코드 받기'}
            </button>
          </div>
        )}

        {verifyErr && <p className="form-error mt-3">{verifyErr}</p>}
        {verifyMsg && <p className="form-ok mt-3">{verifyMsg}</p>}
      </section>

      {/* 관리자 전용 */}
      {profile.is_admin && (
        <section className="mt-10">
          <div className="sechead">
            <h2 className="sechead-title">ADMIN · 인증 요청</h2>
            <span className="sechead-sub">관리자만 보임</span>
          </div>

          {adminErr && <p className="form-error mb-3">{adminErr}</p>}

          {pending.length === 0 ? (
            <p className="text-[14px] text-muted py-3">대기 중인 인증 요청이 없어요.</p>
          ) : (
            <div className="grid gap-3">
              {pending.map((p) => (
                <div key={p.id} className="card p-4 flex flex-wrap items-center gap-3">
                  <Monogram handle={p.handle} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] font-bold">
                      {p.display_name} <span className="text-muted font-normal">@{p.handle}</span>
                    </div>
                    <div className="text-[12px] text-muted">
                      신청 {timeAgo(p.verify_requested_at)}
                      {p.bio ? ` · ${excerpt(p.bio, 46)}` : ''}
                    </div>
                  </div>
                  <div className="mono text-[24px] font-bold tracking-[0.2em] text-accent select-all">{p.verify_code}</div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={adminBusyId === p.id}
                      onClick={() => void onApprove(p.id)}
                    >
                      인증 완료
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={adminBusyId === p.id}
                      onClick={() => void onReject(p.id)}
                    >
                      반려
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <p className="form-note mt-3">
            인스타그램에서 해당 @아이디 프로필(소개 또는 DM)에 위 4자리 코드가 있는지 확인한 뒤 [인증 완료]를 눌러 주세요. 확인 전에는
            누르지 마세요.
          </p>
        </section>
      )}

      {/* 계정 */}
      <section className="mt-10">
        <div className="sechead">
          <h2 className="sechead-title">ACCOUNT</h2>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-[13px] text-muted">
            {user.email ? `로그인 이메일: ${user.email}` : '로그인됨'}
            {isDemo ? ' · 미리보기 모드(이 브라우저에만 저장)' : ''}
          </div>
          <button type="button" className="btn btn-sm" onClick={() => void onSignOut()}>
            로그아웃
          </button>
        </div>
      </section>

      <p className="form-note mt-10 pt-4 border-t border-line">
        내 프로필 표시 이름·소개는 누구나 볼 수 있어요. 이메일, 인증 코드, 관리자 여부는 다른 회원에게 보이지 않습니다.
      </p>
    </div>
  );
}
