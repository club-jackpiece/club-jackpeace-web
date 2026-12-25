/**
 * 미리보기 모드 스모크 테스트 (jsdom)
 *   실행: npm test
 * Supabase 없이 동작하는 화면(홈·아카이브·장터·커뮤니티·스튜디오·멤버·DM·LOUNGE·회원가입·인증 코드·예약)을
 * 실제로 눌러 보며 확인합니다. 콘솔 오류가 하나라도 나면 실패합니다.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import App from '../src/App';

/* ------------------------------------------------------------------ */
/* jsdom 보완 + 헬퍼                                                     */
/* ------------------------------------------------------------------ */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let roots: Array<{ root: Root; container: HTMLElement }> = [];
let consoleErrors: string[] = [];

beforeAll(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  if (!window.matchMedia) {
    window.matchMedia = (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() {
        return false;
      },
    });
  }
  Element.prototype.scrollIntoView = () => {};
  window.scrollTo = (() => {}) as typeof window.scrollTo;
  window.confirm = () => true;
});

beforeEach(() => {
  window.localStorage.clear();
  consoleErrors = [];
  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    consoleErrors.push(args.map((a) => (a instanceof Error ? a.stack ?? a.message : String(a))).join(' '));
  });
});

afterEach(async () => {
  for (const { root, container } of roots) {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  }
  roots = [];
  vi.restoreAllMocks();
});

async function renderAt(path: string) {
  window.history.pushState({}, '', path);
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  roots.push({ root, container });
  await act(async () => {
    root.render(<App />);
  });
  await act(async () => {
    await sleep(80);
  });
  return container;
}

async function waitFor(fn: () => boolean, timeout = 2500) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (fn()) return true;
    await act(async () => {
      await sleep(25);
    });
  }
  return fn();
}

function text(container: HTMLElement) {
  return container.textContent ?? '';
}

function findButton(container: HTMLElement, label: string): HTMLButtonElement | null {
  const buttons = Array.from(container.querySelectorAll('button'));
  return (buttons.find((b) => (b.textContent ?? '').includes(label)) as HTMLButtonElement) ?? null;
}

async function click(el: Element | null | undefined) {
  expect(el, 'click target missing').toBeTruthy();
  await act(async () => {
    el!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    await sleep(60);
  });
}

async function submitForm(form: HTMLFormElement | null) {
  expect(form, 'form missing').toBeTruthy();
  await act(async () => {
    form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await sleep(80);
  });
}

function setValue(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null, value: string) {
  expect(el, 'field missing').toBeTruthy();
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : el instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')!.set!;
  setter.call(el!, value);
  el!.dispatchEvent(new Event('input', { bubbles: true }));
  el!.dispatchEvent(new Event('change', { bubbles: true }));
}

/** 미리보기 모드 세션만 비웁니다 (새 화면을 로그아웃 상태로 열기 위해) */
function logoutDemo() {
  const raw = window.localStorage.getItem('club-jackpeace-demo-v1');
  if (!raw) return;
  const state = JSON.parse(raw) as { sessionId: string | null };
  state.sessionId = null;
  window.localStorage.setItem('club-jackpeace-demo-v1', JSON.stringify(state));
}

/* ------------------------------------------------------------------ */
/* 테스트                                                               */
/* ------------------------------------------------------------------ */

describe('미리보기 모드 — 공개 화면', () => {
  it('홈: 승인된 소개 문구와 섹션', async () => {
    const c = await renderAt('/');
    await waitFor(() => text(c).includes('클럽 잭피스를 열었습니다'));
    const t = text(c);
    expect(t).toContain('안녕하세요, 클럽 잭피스입니다.');
    expect(t).toContain('작업과 제품, 브랜드의 이야기를 공유하고');
    expect(t).toContain('예약과 거래까지 한곳에서 이어집니다.');
    expect(t).toContain('지금 이곳에서 서로의 이야기를 나눠보세요.');
    expect(t).toContain('미리보기 모드');
    expect(t).toContain('COMMUNITY');
    expect(t).toContain('STUDIOS');
    expect(t).toContain('ARCHIVE');
    expect(t).toContain('JACKPEACE ARCHIVE');
    expect(consoleErrors).toEqual([]);
  });

  it('아카이브: 33개 아이템, 검색/필터, 상세 모달', async () => {
    const c = await renderAt('/archive');
    const items = c.querySelectorAll('.archive-item');
    expect(items.length).toBe(33);
    expect(text(c)).toContain('빈티지 셀렉트 33점 · 판매중 27');
    expect(text(c)).toContain('캐나다구스 여성 켄싱턴 블랙 롱파카 패딩');
    expect(text(c)).toContain('SOLD');

    // SOLD 필터 → 3개
    await click(findButton(c, 'SOLD') ?? Array.from(c.querySelectorAll('button')).find((b) => b.textContent === 'SOLD'));
    await waitFor(() => c.querySelectorAll('.archive-item').length === 3);

    // ALL 로 돌아가 검색
    const chips = Array.from(c.querySelectorAll('button.chip')) as HTMLButtonElement[];
    await click(chips.find((b) => b.textContent === 'ALL'));
    await waitFor(() => c.querySelectorAll('.archive-item').length === 33);

    const search = c.querySelector('input[type="search"]') as HTMLInputElement;
    await act(async () => {
      setValue(search, '랭글러');
      await sleep(60);
    });
    await waitFor(() => c.querySelectorAll('.archive-item').length === 3);

    // 상세 모달
    const first = c.querySelector('.archive-item') as HTMLButtonElement;
    await click(first);
    await waitFor(() => text(document.body).includes('아카이브 노트'));
    expect(text(document.body)).toContain('번개장터에서 구매하기');
    expect(text(document.body)).toContain('인스타 DM');
    expect(consoleErrors).toEqual([]);
  });

  it('장터 목록과 상세', async () => {
    const c = await renderAt('/market');
    await waitFor(() => text(c).includes('90s 워크 자켓 (카키)'));
    expect(text(c)).toContain('₩38,000');
    expect(text(c)).toContain('빈티지 데님 캡');

    const detail = await renderAt('/market/1');
    await waitFor(() => text(detail).includes('사이즈 실측 알 수 있을까요?'));
    expect(text(detail)).toContain('90s 워크 자켓 (카키)');
    expect(text(detail)).toContain('@vintage_tae');
    expect(text(detail)).toContain('DM 보내기');
    expect(text(detail)).toContain('댓글을 쓰려면');
    expect(consoleErrors).toEqual([]);
  });

  it('커뮤니티 목록과 상세', async () => {
    const c = await renderAt('/community');
    await waitFor(() => text(c).includes('리메이크 첫 작업 정리'));
    expect(text(c)).toContain('클럽 잭피스를 열었습니다');
    expect(text(c)).toContain('가죽 자켓 관리 어떻게 하세요?');

    const detail = await renderAt('/community/3');
    await waitFor(() => text(detail).includes('가죽 전용 크림을 얇게 바르고'));
    expect(text(detail)).toContain('가죽 자켓 관리 어떻게 하세요?');
    expect(text(detail)).toContain('@vintage_tae');
    expect(consoleErrors).toEqual([]);
  });

  it('스튜디오 목록과 상세 (비로그인)', async () => {
    const c = await renderAt('/studios');
    await waitFor(() => text(c).includes('JACKPEACE ARCHIVE'));
    expect(text(c)).toContain('한우드 공방');
    expect(text(c)).toContain('서울 리워크');

    const detail = await renderAt('/studios/1');
    await waitFor(() => text(detail).includes('OWNER'));
    expect(text(detail)).toContain('Archive · Apparel');
    expect(text(detail)).toContain('예약을 요청하려면 로그인이 필요해요');
    expect(consoleErrors).toEqual([]);
  });

  it('멤버 디렉터리 (인스타 링크) + LOUNGE', async () => {
    const c = await renderAt('/members');
    await waitFor(() => text(c).includes('@jackpeace.korea'));
    const t = text(c);
    expect(t).toContain('MEMBERS');
    expect(t).toContain('LOUNGE');
    expect(t).toContain('처음 왔습니다');
    const igLink = c.querySelector('a[href="https://www.instagram.com/jackpeace.korea/"]');
    expect(igLink, '인스타그램 프로필 링크').toBeTruthy();
    expect(t).toContain('팔로워 6');
    expect(consoleErrors).toEqual([]);
  });

  it('멤버 프로필 페이지', async () => {
    const c = await renderAt('/u/jackpeace.korea');
    await waitFor(() => text(c).includes('JACKPEACE ARCHIVE'));
    const t = text(c);
    expect(t).toContain('@jackpeace.korea');
    expect(t).toContain('인증');
    expect(t).toContain('팔로워');
    expect(t).toContain('POSTS');
    expect(t).toContain('STUDIO');
    expect(consoleErrors).toEqual([]);
  });

  it('로그인이 필요한 화면은 안내를 보여 준다', async () => {
    for (const path of ['/messages', '/me', '/messages/jackpeace.korea']) {
      const c = await renderAt(path);
      await waitFor(() => text(c).includes('로그인이 필요해요'));
      expect(text(c)).toContain('로그인 / 가입하기');
    }
    expect(consoleErrors).toEqual([]);
  });

  it('없는 주소는 404', async () => {
    const c = await renderAt('/nope');
    expect(text(c)).toContain('페이지를 찾을 수 없어요');
    expect(consoleErrors).toEqual([]);
  });
});

describe('미리보기 모드 — 로그인 후 흐름', () => {
  async function loginAsGuest() {
    const c = await renderAt('/login');
    await waitFor(() => text(c).includes('게스트로 둘러보기'));
    await click(findButton(c, '게스트로 둘러보기'));
    await waitFor(() => text(c).includes('@guest_demo') && window.location.pathname === '/');
    return c;
  }

  it('게스트 로그인 → 헤더에 @guest_demo', async () => {
    const c = await loginAsGuest();
    expect(text(c)).toContain('@guest_demo');
    expect(consoleErrors).toEqual([]);
  });

  it('DM: 받은편지함 → 대화 → 메시지 전송', async () => {
    const c = await loginAsGuest();
    await click(Array.from(c.querySelectorAll('a')).find((a) => a.getAttribute('href') === '/messages'));
    await waitFor(() => text(c).includes('서울 리워크'));
    expect(text(c)).toContain('리워크 작업 문의 남겨주셔서');
    expect(text(c)).toContain('@jackpeace.korea');

    // 대화 열기
    await click(Array.from(c.querySelectorAll('a')).find((a) => a.getAttribute('href') === '/messages/seoul.rework'));
    await waitFor(() => text(c).includes('리워크 작업 문의 남겨주셔서 감사합니다'));
    expect(text(c)).toContain('이 대화는 나(@guest_demo)와 @seoul.rework 만 볼 수 있습니다');

    // 읽음 처리: 상대가 보낸 안 읽은 메시지에 read_at 이 채워진다
    await waitFor(() => {
      const raw = window.localStorage.getItem('club-jackpeace-demo-v1');
      if (!raw) return false;
      const st = JSON.parse(raw) as { dm_messages: Array<{ id: number; read_at: string | null }> };
      const m = st.dm_messages.find((x) => x.id === 4);
      return Boolean(m && m.read_at);
    });
    {
      const st = JSON.parse(window.localStorage.getItem('club-jackpeace-demo-v1')!) as {
        dm_messages: Array<{ id: number; read_at: string | null }>;
      };
      expect(st.dm_messages.find((x) => x.id === 4)?.read_at).toBeTruthy();
    }

    // 메시지 전송
    const ta = c.querySelector('textarea[aria-label="메시지 입력"]') as HTMLTextAreaElement;
    await act(async () => {
      setValue(ta, '네, 데님 자켓입니다. 실측 알려주세요.');
      await sleep(40);
    });
    await submitForm(c.querySelector('form'));
    await waitFor(() => text(c).includes('데님 자켓입니다. 실측 알려주세요'));
    expect(text(c)).toContain('전송됨');

    // 받은편지함으로 돌아가면 마지막 메시지가 반영
    await click(Array.from(c.querySelectorAll('a')).find((a) => a.getAttribute('href') === '/messages'));
    await waitFor(() => text(c).includes('데님 자켓입니다'));
    expect(consoleErrors).toEqual([]);
  });

  it('멤버: 팔로우 토글과 실시간 카운트', async () => {
    const c = await loginAsGuest();
    await click(Array.from(c.querySelectorAll('a')).find((a) => a.getAttribute('href') === '/members'));
    await waitFor(() => text(c).includes('@vintage_tae'));

    // guest_demo 는 이미 jackpeace.korea, seoul.rework 를 팔로우 중 → vintage_tae 카드의 팔로우 버튼 클릭
    const cards = Array.from(c.querySelectorAll('.card'));
    const taeCard = cards.find((el) => (el.textContent ?? '').includes('@vintage_tae'))!;
    expect(taeCard).toBeTruthy();
    const before = taeCard.textContent ?? '';
    expect(before).toContain('팔로워 0');
    const followBtn = Array.from(taeCard.querySelectorAll('button')).find((b) => b.textContent === '팔로우')!;
    await click(followBtn);
    await waitFor(() => (taeCard.textContent ?? '').includes('팔로워 1'));
    expect(taeCard.textContent).toContain('팔로잉');

    // 프로필 페이지에서도 반영
    await click(taeCard.querySelector('a[href="/u/vintage_tae"]'));
    await waitFor(() => text(c).includes('@vintage_tae'));
    expect(text(c)).toContain('팔로잉');
    expect(text(c)).toContain('DM 보내기');
    expect(consoleErrors).toEqual([]);
  });

  it('LOUNGE: 공개 톡 보내기', async () => {
    const c = await loginAsGuest();
    await click(Array.from(c.querySelectorAll('a')).find((a) => a.getAttribute('href') === '/members'));
    await waitFor(() => text(c).includes('처음 왔습니다'));
    const input = c.querySelector('input[aria-label="LOUNGE 메시지"]') as HTMLInputElement;
    await act(async () => {
      setValue(input, '안녕하세요, 게스트입니다.');
      await sleep(40);
    });
    await submitForm(input.closest('form'));
    await waitFor(() => text(c).includes('안녕하세요, 게스트입니다.'));
    expect(text(c)).toContain('나');
    expect(consoleErrors).toEqual([]);
  });

  it('장터: 새 매물 올리기 → 상세로 이동', async () => {
    const c = await loginAsGuest();
    await click(Array.from(c.querySelectorAll('a')).find((a) => a.getAttribute('href') === '/market'));
    await waitFor(() => text(c).includes('+ 매물 올리기'));
    await click(findButton(c, '매물 올리기'));
    await waitFor(() => document.body.querySelector('#ml-title') !== null);

    await act(async () => {
      setValue(document.body.querySelector('#ml-title') as HTMLInputElement, '테스트 빈티지 셔츠');
      setValue(document.body.querySelector('#ml-price') as HTMLInputElement, '25000');
      setValue(document.body.querySelector('#ml-desc') as HTMLTextAreaElement, '상태 좋습니다.');
      await sleep(40);
    });
    await submitForm(document.body.querySelector('.modal-panel form'));
    await waitFor(() => window.location.pathname.startsWith('/market/') && text(c).includes('테스트 빈티지 셔츠'));
    expect(text(c)).toContain('₩25,000');
    expect(text(c)).toContain('내 매물 · 상태 변경');
    // 상태 변경 → 거래완료
    await click(Array.from(c.querySelectorAll('button.chip')).find((b) => b.textContent === '거래완료'));
    await waitFor(() => text(c).includes('거래완료'));
    expect(text(c)).toContain('거래완료');
    expect(consoleErrors).toEqual([]);
  });

  it('커뮤니티: 새 글 → 상세, 댓글 쓰기, 삭제', async () => {
    const c = await loginAsGuest();
    await click(Array.from(c.querySelectorAll('a')).find((a) => a.getAttribute('href') === '/community'));
    await waitFor(() => text(c).includes('+ 글쓰기'));
    await click(findButton(c, '글쓰기'));
    await waitFor(() => document.body.querySelector('#post-title') !== null);

    await act(async () => {
      setValue(document.body.querySelector('#post-title') as HTMLInputElement, '게스트의 첫 글');
      setValue(document.body.querySelector('#post-body') as HTMLTextAreaElement, '안녕하세요. 잘 보입니다.');
      await sleep(40);
    });
    await submitForm(document.body.querySelector('.modal-panel form'));
    await waitFor(() => window.location.pathname.startsWith('/community/') && text(c).includes('게스트의 첫 글'));
    expect(text(c)).toContain('안녕하세요. 잘 보입니다.');

    const ta = c.querySelector('textarea[aria-label="댓글 입력"]') as HTMLTextAreaElement;
    await act(async () => {
      setValue(ta, '첫 댓글입니다.');
      await sleep(40);
    });
    await submitForm(ta.closest('form'));
    await waitFor(() => text(c).includes('첫 댓글입니다.'));

    // 삭제 → 목록으로
    await click(findButton(c, '삭제'));
    await waitFor(() => window.location.pathname === '/community');
    expect(consoleErrors).toEqual([]);
  });

  it('스튜디오: 등록 → 예약 요청 (요청자)', async () => {
    const c = await loginAsGuest();
    await click(Array.from(c.querySelectorAll('a')).find((a) => a.getAttribute('href') === '/studios'));
    await waitFor(() => text(c).includes('+ 내 사업 등록'));
    // 다른 사람 스튜디오에 예약 요청
    await click(Array.from(c.querySelectorAll('a')).find((a) => a.getAttribute('href') === '/studios/2'));
    await waitFor(() => text(c).includes('한우드 공방'));
    expect(text(c)).toContain('예약 · 문의 요청 보내기');
    const msg = c.querySelector('#bk-message') as HTMLTextAreaElement;
    await act(async () => {
      setValue(c.querySelector('#bk-date') as HTMLInputElement, '2026-12-30');
      setValue(c.querySelector('#bk-time') as HTMLInputElement, '오전 11시');
      setValue(msg, '의자 보수 문의드립니다.');
      await sleep(40);
    });
    await submitForm(msg.closest('form'));
    await waitFor(() => text(c).includes('예약 요청을 보냈어요'));
    expect(text(c)).toContain('의자 보수 문의드립니다.');
    expect(text(c)).toContain('내가 요청한 예약');

    // 내 스튜디오 등록
    await click(Array.from(c.querySelectorAll('a')).find((a) => a.getAttribute('href') === '/studios'));
    await waitFor(() => text(c).includes('+ 내 사업 등록'));
    await click(findButton(c, '내 사업 등록'));
    await waitFor(() => document.body.querySelector('#st-name') !== null);
    await act(async () => {
      setValue(document.body.querySelector('#st-name') as HTMLInputElement, '게스트 작업실');
      setValue(document.body.querySelector('#st-field') as HTMLInputElement, 'Test · Studio');
      await sleep(40);
    });
    await submitForm(document.body.querySelector('.modal-panel form'));
    await waitFor(() => window.location.pathname.startsWith('/studios/') && text(c).includes('게스트 작업실'));
    expect(text(c)).toContain('들어온 예약');
    expect(consoleErrors).toEqual([]);
  });

  it('스튜디오 주인: 예약 확정', async () => {
    // owner@demo.local (JACKPEACE) 로 로그인 → 들어온 예약 확정
    const c = await renderAt('/login');
    await waitFor(() => text(c).includes('로그인'));
    const emailInput = c.querySelector('#au-email') as HTMLInputElement;
    const pwInput = c.querySelector('#au-password') as HTMLInputElement;
    await act(async () => {
      setValue(emailInput, 'owner@demo.local');
      setValue(pwInput, 'demo1234');
      await sleep(40);
    });
    await submitForm(c.querySelector('form'));
    await waitFor(() => text(c).includes('@jackpeace.korea'));

    await click(Array.from(c.querySelectorAll('nav a')).find((a) => a.getAttribute('href') === '/studios'));
    await waitFor(() => text(c).includes('가죽 자켓 실측 문의드립니다'));
    expect(text(c)).toContain('내 스튜디오로 온 예약');
    await click(findButton(c, '예약 확정'));
    await waitFor(() => !text(c).includes('예약 확정'));
    expect(text(c)).toContain('확정');
    expect(consoleErrors).toEqual([]);
  });

  it('내 프로필: 프로필 저장 + 인스타 인증 코드 발급 + 관리자 인증', async () => {
    // 관리자(owner)로 로그인
    const c = await renderAt('/login');
    const emailInput = c.querySelector('#au-email') as HTMLInputElement;
    const pwInput = c.querySelector('#au-password') as HTMLInputElement;
    await act(async () => {
      setValue(emailInput, 'owner@demo.local');
      setValue(pwInput, 'demo1234');
      await sleep(40);
    });
    await submitForm(c.querySelector('form'));
    await waitFor(() => text(c).includes('@jackpeace.korea'));

    await click(Array.from(c.querySelectorAll('a')).find((a) => a.getAttribute('href') === '/me'));
    await waitFor(() => text(c).includes('내 프로필'));
    expect(text(c)).toContain('인스타 인증이 완료된 프로필입니다');
    expect(text(c)).toContain('ADMIN · 인증 요청');

    // 프로필 저장
    const bio = c.querySelector('#me-bio') as HTMLTextAreaElement;
    await act(async () => {
      setValue(bio, '테스트 소개로 수정');
      await sleep(40);
    });
    await submitForm(bio.closest('form'));
    await waitFor(() => text(c).includes('저장했어요'));

    // 관리자: 인증 요청 목록 (샘플에 없음 → 없음 안내)
    expect(text(c)).toContain('대기 중인 인증 요청이 없어요');

    // 로그아웃 → 헤더가 '로그인'으로 돌아간다
    await click(findButton(c, '로그아웃'));
    await waitFor(() => !text(c).includes('@jackpeace.korea') && text(c).includes('로그인'));
    expect(text(c)).toContain('로그인');
    expect(consoleErrors).toEqual([]);
  });

  it('인스타 인증 코드 발급 → 관리자 승인 → 인증 배지', async () => {
    // 1) 게스트로 로그인해 코드 발급
    const c = await renderAt('/login');
    await waitFor(() => text(c).includes('게스트로 둘러보기'));
    await click(findButton(c, '게스트로 둘러보기'));
    await waitFor(() => text(c).includes('@guest_demo'));
    await click(Array.from(c.querySelectorAll('a')).find((a) => a.getAttribute('href') === '/me'));
    await waitFor(() => text(c).includes('인스타 인증 코드 받기'));
    await click(findButton(c, '인스타 인증 코드 받기'));
    await waitFor(() => /인증 코드 \d{4} 가 발급됐어요/.test(text(c)));
    const codeMatch = text(c).match(/\d{4}/g);
    expect(codeMatch && codeMatch.length > 0).toBe(true);

    // 2) 관리자로 로그인해 승인
    for (const { root, container } of roots) {
      await act(async () => root.unmount());
      container.remove();
    }
    roots = [];
    logoutDemo();
    const admin = await renderAt('/login');
    await act(async () => {
      setValue(admin.querySelector('#au-email') as HTMLInputElement, 'owner@demo.local');
      setValue(admin.querySelector('#au-password') as HTMLInputElement, 'demo1234');
      await sleep(40);
    });
    await submitForm(admin.querySelector('form'));
    await waitFor(() => text(admin).includes('@jackpeace.korea'));
    await click(Array.from(admin.querySelectorAll('a')).find((a) => a.getAttribute('href') === '/me'));
    await waitFor(() => text(admin).includes('대기 중인 인증 요청') || /인증 완료/.test(text(admin)));
    await waitFor(() => text(admin).includes('@guest_demo'));
    expect(text(admin)).toContain('인증 완료');
    await click(findButton(admin, '인증 완료'));
    await waitFor(() => !text(admin).includes('guest_demo') || text(admin).includes('대기 중인 인증 요청이 없어요'));
    expect(consoleErrors).toEqual([]);
  });

  it('회원가입 (미리보기 모드) → 즉시 로그인', async () => {
    const c = await renderAt('/login?mode=signup');
    await waitFor(() => text(c).includes('가입하기'));
    const h = c.querySelector('#au-handle') as HTMLInputElement;
    await act(async () => {
      setValue(h, '@New.Member');
      await sleep(20);
    });
    expect(h.value).toBe('new.member'); // 정규화 확인
    await act(async () => {
      setValue(c.querySelector('#au-name') as HTMLInputElement, '새 멤버');
      setValue(c.querySelector('#au-email') as HTMLInputElement, 'new@demo.local');
      setValue(c.querySelector('#au-password') as HTMLInputElement, 'secret123');
      await sleep(40);
    });
    await submitForm(c.querySelector('form'));
    await waitFor(() => text(c).includes('@new.member'));
    expect(text(c)).toContain('@new.member');

    // 같은 핸들로 다시 가입 시도하면 막힌다
    logoutDemo();
    const c2 = await renderAt('/login?mode=signup');
    await act(async () => {
      setValue(c2.querySelector('#au-handle') as HTMLInputElement, 'new.member');
      setValue(c2.querySelector('#au-email') as HTMLInputElement, 'other@demo.local');
      setValue(c2.querySelector('#au-password') as HTMLInputElement, 'secret123');
      await sleep(40);
    });
    await submitForm(c2.querySelector('form'));
    await waitFor(() => text(c2).includes('이미 사용 중인 인스타 아이디'));
    expect(text(c2)).toContain('이미 사용 중인 인스타 아이디');

    // 잘못된 핸들
    logoutDemo();
    const c3 = await renderAt('/login?mode=signup');
    await act(async () => {
      setValue(c3.querySelector('#au-handle') as HTMLInputElement, 'a');
      setValue(c3.querySelector('#au-email') as HTMLInputElement, 'x@demo.local');
      setValue(c3.querySelector('#au-password') as HTMLInputElement, 'secret123');
      await sleep(40);
    });
    await submitForm(c3.querySelector('form'));
    await waitFor(() => text(c3).includes('인스타 아이디는 영문 소문자'));
    expect(consoleErrors).toEqual([]);
  });
});
