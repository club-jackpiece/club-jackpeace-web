import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'jp-install-dismissed';

/**
 * PWA "홈 화면에 추가" 안내.
 * - 안드로이드 크롬: 브라우저가 설치를 제안할 때 버튼을 보여 주고, 누르면 설치 창을 엽니다.
 * - 아이폰 사파리: 설치 API가 없어서 "공유 → 홈 화면에 추가" 안내 문구를 보여 줍니다.
 * - 이미 앱(standalone)으로 열려 있으면 보이지 않습니다.
 */
export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    try {
      if (window.matchMedia('(display-mode: standalone)').matches) return;
      if (window.localStorage.getItem(DISMISS_KEY) === '1') return;
    } catch {
      return;
    }

    const ua = navigator.userAgent;
    const ios = /iphone|ipad|ipod/i.test(ua);
    if (ios) {
      setIsIOS(true);
      setVisible(true);
      return;
    }

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setVisible(true);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* ignore */
    }
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
    setVisible(false);
  };

  return (
    <div className="card flex items-start justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <div className="text-[14px] font-semibold">홈 화면에 추가하면 앱처럼 열려요</div>
        <p className="text-[12px] text-muted mt-0.5 leading-relaxed">
          {isIOS
            ? '사파리 아래 공유 버튼을 누르고 "홈 화면에 추가"를 선택하세요.'
            : '한 번 추가해 두면 아이콘만 눌러 바로 들어올 수 있습니다.'}
        </p>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        {!isIOS && (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => void install()}>
            추가
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-sm" onClick={dismiss}>
          닫기
        </button>
      </div>
    </div>
  );
}
