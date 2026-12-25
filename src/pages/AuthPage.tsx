import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import * as api from '../lib/api';
import { translateError } from '../lib/errors';
import { isValidEmail, isValidHandle, normalizeHandle } from '../lib/format';
import { OAUTH_ENABLED, type OAuthProvider } from '../config';

type Mode = 'login' | 'signup';

function safeNext(raw: string | null): string {
  if (!raw) return '/';
  if (!raw.startsWith('/') || raw.startsWith('//')) return '/';
  return raw;
}

export function AuthPage() {
  const { user, ready, isDemo, signIn, signUp, signInDemoGuest } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const next = safeNext(searchParams.get('next'));

  const [mode, setMode] = useState<Mode>(searchParams.get('mode') === 'signup' ? 'signup' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [handle, setHandle] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // 이미 로그인되어 있으면 원래 가려던 곳으로
  useEffect(() => {
    if (ready && user) navigate(next, { replace: true });
  }, [ready, user, next, navigate]);

  const switchMode = (m: Mode) => {
    setMode(m);
    setError(null);
    setNotice(null);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (mode === 'login') {
      if (!email.trim() || !password) return setError('이메일과 비밀번호를 입력해 주세요.');
      setBusy(true);
      try {
        await signIn(email, password);
        // 성공하면 위 useEffect 가 next 로 이동시킵니다.
      } catch (err) {
        setError(translateError(err));
      } finally {
        setBusy(false);
      }
      return;
    }

    // 회원가입
    const h = normalizeHandle(handle);
    if (!isValidHandle(h)) {
      return setError('인스타 아이디는 영문 소문자·숫자·마침표·밑줄 2~30자로 입력해 주세요.');
    }
    if (displayName.trim().length > 40) {
      return setError('표시 이름은 40자 이하로 입력해 주세요.');
    }
    if (!isValidEmail(email)) {
      return setError('이메일 주소 형식이 올바르지 않아요.');
    }
    if (password.length < 6) {
      return setError('비밀번호는 6자 이상이어야 해요.');
    }

    setBusy(true);
    try {
      const result = await signUp({ email, password, handle: h, displayName });
      if (result.needsEmailConfirm) {
        setNotice(
          `${email.trim()} 로 가입 확인 메일을 보냈어요. 메일함에서 확인 링크를 누른 뒤 로그인해 주세요.`
        );
        setMode('login');
        setPassword('');
      }
    } catch (err) {
      setError(translateError(err));
    } finally {
      setBusy(false);
    }
  };

  const onOAuth = async (provider: OAuthProvider) => {
    setError(null);
    try {
      await api.startOAuth(provider);
    } catch (err) {
      setError(translateError(err));
    }
  };

  const onDemoGuest = async () => {
    setError(null);
    try {
      await signInDemoGuest();
    } catch (err) {
      setError(translateError(err));
    }
  };

  return (
    <div className="wrap page max-w-[520px]">
      <div className="sechead">
        <h1 className="sechead-title">MEMBER</h1>
        <span className="sechead-sub">인스타그램에서 오셨다면 인스타 아이디로 가입하세요</span>
      </div>

      <div className="flex gap-1.5 mb-5" role="tablist" aria-label="로그인 또는 가입">
        <button type="button" className="chip flex-1" aria-pressed={mode === 'login'} onClick={() => switchMode('login')}>
          로그인
        </button>
        <button type="button" className="chip flex-1" aria-pressed={mode === 'signup'} onClick={() => switchMode('signup')}>
          가입하기
        </button>
      </div>

      {notice && <p className="form-ok mb-4">{notice}</p>}
      {error && <p className="form-error mb-4">{error}</p>}

      <form onSubmit={onSubmit} className="space-y-4">
        {mode === 'signup' && (
          <>
            <div>
              <label className="field-label" htmlFor="au-handle">
                인스타 아이디 (필수)
              </label>
              <div className="flex items-center">
                <span className="mono text-[16px] text-muted px-3 min-h-[46px] flex items-center border border-r-0 border-line bg-surface">
                  @
                </span>
                <input
                  id="au-handle"
                  className="field flex-1"
                  value={handle}
                  onChange={(e) => setHandle(normalizeHandle(e.target.value).replace(/\s+/g, ''))}
                  placeholder="jackpeace.korea"
                  autoCapitalize="none"
                  autoCorrect="off"
                  autoComplete="username"
                  spellCheck={false}
                  maxLength={30}
                  required
                />
              </div>
              <p className="form-note mt-1.5">
                영문 소문자·숫자·마침표·밑줄 2~30자. 입력한 아이디는 멤버 목록에서 인스타그램 프로필로 연결됩니다.
              </p>
            </div>

            <div>
              <label className="field-label" htmlFor="au-name">
                표시 이름 (선택)
              </label>
              <input
                id="au-name"
                className="field"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="예: JACKPEACE 또는 이름 / 브랜드명"
                maxLength={40}
              />
            </div>
          </>
        )}

        <div>
          <label className="field-label" htmlFor="au-email">
            이메일
          </label>
          <input
            id="au-email"
            type="email"
            className="field"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            required
          />
        </div>

        <div>
          <label className="field-label" htmlFor="au-password">
            비밀번호
          </label>
          <input
            id="au-password"
            type="password"
            className="field"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={mode === 'signup' ? '6자 이상' : '비밀번호'}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            required
          />
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? '처리 중…' : mode === 'login' ? '로그인' : '가입하기'}
        </button>
      </form>

      {mode === 'signup' && (
        <div className="card p-4 mt-4">
          <div className="brand-meta mb-1.5">인스타 인증 배지 (선택)</div>
          <p className="text-[13px] text-muted leading-relaxed">
            가입 후 [내 프로필]에서 4자리 인증 코드를 받을 수 있어요. 그 코드를 인스타그램 프로필 소개(바이오)에 붙여넣거나 @jackpeace.korea
            로 DM을 보내면, 확인 후 프로필에 '인증' 배지가 붙습니다. 다른 사람이 내 아이디를 사칭하지 못하게 하는 장치입니다.
          </p>
        </div>
      )}

      <div className="flex items-center gap-3 my-6">
        <span className="h-px flex-1 bg-line" />
        <span className="brand-meta">또는</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className="btn"
          onClick={() => void onOAuth('kakao')}
          title={OAUTH_ENABLED.kakao ? '카카오 로그인' : '준비 중'}
        >
          카카오로 시작하기
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => void onOAuth('google')}
          title={OAUTH_ENABLED.google ? 'Google 로그인' : '준비 중'}
        >
          Google로 계속하기
        </button>
      </div>
      <p className="form-note mt-2">
        카카오·구글 로그인은 준비 중이에요. Supabase에서 소셜 로그인을 켜면 연결할 수 있습니다. (README 참고)
      </p>

      {isDemo && (
        <div className="card p-4 mt-6">
          <div className="brand-meta mb-1.5">미리보기 모드</div>
          <p className="text-[13px] text-muted leading-relaxed">
            지금은 Supabase가 연결되지 않아 모든 데이터가 이 브라우저에만 저장됩니다. 가입해도 체험용이며, 아래 버튼으로 샘플 계정에
            바로 들어갈 수 있어요. (체험 비밀번호: demo1234)
          </p>
          <button type="button" className="btn btn-primary btn-sm mt-3" onClick={() => void onDemoGuest()}>
            게스트로 둘러보기
          </button>
        </div>
      )}
    </div>
  );
}
