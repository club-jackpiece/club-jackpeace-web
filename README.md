# 클럽 잭피스 — CLUB JACKPEACE (웹앱 · PWA)

인스타그램에서 바로 들어오는 방문자를 위한 **모바일 우선 웹앱**입니다. 앱스토어 출시 없이 주소 하나(`clubjackpeace.com`)로 열리고, 홈 화면에 추가하면 앱처럼 쓸 수 있습니다(PWA).

- 홈 · 아카이브(빈티지 33점) · 장터 · 커뮤니티 · 스튜디오(소개·예약) · 멤버(팔로우) · 1:1 비공개 DM · 공개 LOUNGE
- 회원가입: 이메일/비밀번호 + **인스타 아이디(@handle) 필수**
- 데이터·보안: **Supabase**(PostgreSQL + Row Level Security + Realtime)
- 디자인: 다크 미니멀 에디토리얼(배경 `#121210`, 표면 `#1B1B18`, 글자 `#F4F1EA`, 포인트 `#E06332`)

> **처음 실행하면 "미리보기 모드"로 열립니다.**
> Supabase를 연결하기 전까지는 샘플 데이터로만 보이고, 입력한 내용은 그 브라우저(내 기기)에만 저장됩니다. 실제 서비스 데이터가 아니니 안심하고 눌러 보셔도 됩니다. 화면 맨 위에 항상 "미리보기 모드" 띠가 표시됩니다.

---

## 목차

1. [폴더 구조](#1-폴더-구조)
2. [내 컴퓨터에서 먼저 열어보기](#2-내-컴퓨터에서-먼저-열어보기)
3. [실제 서비스로 만들기 (5단계)](#3-실제-서비스로-만들기-5단계)
4. [무료로 배포하기 — Vercel](#4-무료로-배포하기--vercel)
5. [도메인 clubjackpeace.com 연결하기](#5-도메인-clubjackpeacecom-연결하기)
6. [인스타그램 프로필에 링크 넣기](#6-인스타그램-프로필에-링크-넣기)
7. [홈 화면에 앱처럼 추가하기 (PWA)](#7-홈-화면에-앱처럼-추가하기-pwa)
8. [인스타 인증 배지는 어떻게 동작하나](#8-인스타-인증-배지는-어떻게-동작하나)
9. [나중에 공식 인스타그램 로그인(Meta OAuth) 붙이기](#9-나중에-공식-인스타그램-로그인meta-oauth-붙이기)
10. [카카오 · 구글 로그인 붙이기](#10-카카오--구글-로그인-붙이기)
11. [비용 정리 (정직하게)](#11-비용-정리-정직하게)
12. [보안 — 무엇이 누구에게 보이나](#12-보안--무엇이-누구에게-보이나)
13. [자주 겪는 문제](#13-자주-겪는-문제)
14. [관리자용 자주 쓰는 SQL](#14-관리자용-자주-쓰는-sql)

---

## 1. 폴더 구조

```
club-jackpeace-web/
├─ index.html                화면의 뼈대 (제목·PWA 메타태그·폰트)
├─ package.json              설치할 라이브러리와 명령어
├─ vite.config.ts            Vite 설정
├─ vitest.config.ts          자동 점검(npm test) 설정
├─ tsconfig.json             TypeScript 설정
├─ vercel.json               Vercel 배포 설정 (주소 새로고침 대응, sw.js 캐시 금지)
├─ .env.example              Supabase 키를 넣는 파일의 견본
├─ supabase/
│  └─ schema.sql             ★ 데이터베이스 전체 설계도 (표·보안규칙·실시간)
├─ public/
│  ├─ manifest.json          PWA 앱 정보 (이름·아이콘·색)
│  ├─ sw.js                  서비스 워커 (오프라인에서도 앱 껍데기를 엶)
│  ├─ icon.svg               앱 아이콘 원본 (SVG)
│  ├─ icons/                 앱 아이콘 PNG (192·512·마스커블·애플터치)
│  ├─ archive/img/           아카이브 빈티지 사진 34장 (index.html에서 복사)
│  ├─ _redirects             Cloudflare Pages·Netlify용 새로고침 설정
│  └─ _headers               Cloudflare Pages용 캐시 설정
├─ tests/
│  └─ smoke.test.tsx         미리보기 모드 자동 점검 20건 (npm test)
└─ src/
   ├─ main.tsx               앱 시작점 (서비스 워커 등록)
   ├─ App.tsx                주소(라우트) 목록
   ├─ index.css              디자인 토큰과 공통 스타일 (Tailwind v4)
   ├─ config.ts              브랜드 이름·인스타 계정·로그인 스위치
   ├─ types.ts               데이터 타입과 한국어 이름표
   ├─ data/archive.json      ★ 빈티지 33점 데이터 (제목·가격·SOLD/예약중·번개장터 링크)
   ├─ context/AuthContext.tsx  로그인 상태 관리
   ├─ lib/
   │  ├─ supabase.ts         Supabase 클라이언트 (키가 없으면 미리보기 모드)
   │  ├─ api.ts              ★ 모든 읽기·쓰기 함수 (실제 DB ↔ 미리보기 자동 전환)
   │  ├─ demoStore.ts        미리보기 모드용 샘플 데이터 (브라우저 localStorage)
   │  ├─ realtime.ts         실시간 구독 훅
   │  ├─ hooks.ts            프로필·팔로우 상태 훅
   │  ├─ format.ts           가격·날짜·핸들 정리 함수
   │  └─ errors.ts           오류 메시지를 한국어로
   ├─ components/            공통 부품 (Layout, Modal, Monogram, VerifiedBadge …)
   └─ pages/                 화면들
      HomePage · ArchivePage · MarketPage · MarketDetailPage
      CommunityPage · PostDetailPage · StudiosPage · StudioDetailPage
      MembersPage · MemberProfilePage · MessagesPage · DmThreadPage
      AuthPage · MePage · NotFoundPage
```

---

## 2. 내 컴퓨터에서 먼저 열어보기

**준비물:** [Node.js](https://nodejs.org) 20.19 이상(또는 22.12 이상) LTS 버전. 설치되어 있지 않다면 사이트에서 "LTS" 버튼으로 받아 설치하세요.

터미널(맥은 터미널, 윈도우는 PowerShell)을 열고 이 폴더로 이동한 뒤:

```bash
npm install        # 필요한 라이브러리 설치 (처음 한 번)
npm run dev        # 개발 서버 실행
```

브라우저에서 **http://localhost:5173** 을 열면 됩니다. (휴대폰에서 보려면 같은 와이파이에 연결하고 터미널에 뜨는 `Network: http://192.168.x.x:5173` 주소를 열어 보세요.)

지금은 `.env` 파일이 없으므로 **미리보기 모드**로 열립니다.

- **로그인 화면 → "게스트로 둘러보기"** 를 누르면 샘플 계정(@guest_demo)으로 바로 체험할 수 있습니다.
- 샘플 계정 비밀번호는 모두 `demo1234` 입니다. (예: `owner@demo.local` = 관리자, `rework@demo.local` = 서울 리워크)
- 직접 "가입하기"로 새 계정을 만들어도 되지만, 이 브라우저에만 저장되는 체험용입니다.

다른 명령어:

```bash
npm run build      # 배포용 파일을 dist/ 에 만듭니다 (타입 검사 포함)
npm run preview    # 방금 만든 배포용 파일을 로컬에서 미리 봅니다
npm run typecheck  # 타입 검사만
npm test           # 미리보기 모드 화면 20가지를 자동으로 눌러 보며 점검
```

---

## 3. 실제 서비스로 만들기 (5단계)

아래 순서대로 하면 됩니다. 모두 무료로 시작할 수 있습니다.

### 1단계. Supabase 프로젝트 만들기

1. https://supabase.com 접속 → **Start your project** → GitHub 계정으로 로그인(또는 이메일 가입)
2. **New project**
   - Project name: `club-jackpeace`
   - Database Password: 어려운 비밀번호를 만들고 **꼭 따로 저장**하세요 (나중에 DB에 직접 접속할 때 필요)
   - Region: 한국/일본에 가까운 곳(예: `Northeast Asia (Seoul)` 또는 `Tokyo`) — 목록에 있는 것 중 가까운 곳
   - Plan: **Free**
3. 프로젝트가 준비될 때까지 1~3분 기다립니다.

### 2단계. `schema.sql` 실행하기 (표 만들기)

1. Supabase 왼쪽 메뉴 → **SQL Editor** → **New query**
2. 이 프로젝트의 **`supabase/schema.sql` 파일 내용을 전부 복사**해서 붙여넣고 **Run** (오른쪽 아래 또는 `Ctrl+Enter`)
3. `Success. No rows returned` 가 나오면 성공입니다.

이 파일이 한 번에 만들어 주는 것:

- 표 10개: `profiles`, `follows`, `dm_messages`, `lounge_messages`, `posts`, `post_comments`, `market_listings`, `market_comments`, `studios`, `bookings`
- 조회용 뷰 2개: `profiles_public`(공개 프로필), `profile_follow_counts`(팔로워·팔로잉 수)
- 자동 기능: 가입 시 프로필 자동 생성, 인스타 아이디 정리(`@JackPeace` → `jackpeace`), `verified`/`is_admin` 권한 보호, 인스타 인증 코드 발급 함수, 예약 상태 보호
- **Row Level Security(RLS)**: 표마다 누가 무엇을 읽고 쓸 수 있는지 규칙 (아래 [12장](#12-보안--무엇이-누구에게-보이나) 참고)
- **Realtime**: DM·LOUNGE·팔로우·예약 등이 새로고침 없이 바로 반영되도록 설정

> 같은 파일을 다시 실행해도 안전합니다. 이미 있는 것은 그대로 두거나 갱신합니다.

> 실시간이 잘 안 되면: Database → Publications → `supabase_realtime` 에 위 표들이 들어 있는지 확인하세요. (스크립트가 자동으로 넣어 줍니다)

### 3단계. 로그인(인증) 설정 확인

1. 왼쪽 메뉴 → **Authentication** → **Sign In / Providers** (또는 Providers)
   - **Email** 이 켜져 있는지 확인
   - **Confirm email** 스위치
     - **끄는 것을 권장**합니다. 끄면 가입하자마자 바로 로그인되고 모든 기능이 즉시 열립니다.
     - 켜 두면 "가입 확인 메일"을 누른 뒤에만 로그인됩니다. 원하면 그대로 켜 두어도 됩니다(앱이 안내 문구를 보여 줍니다).
2. 왼쪽 메뉴 → **Authentication** → **URL Configuration**
   - **Site URL**: 배포 후 주소 (예: `https://clubjackpeace.com`) — 일단은 나중에 바꿔도 됩니다
   - **Redirect URLs** 에 아래 두 줄을 추가:
     - `http://localhost:5173/**` (내 컴퓨터 테스트용)
     - `https://clubjackpeace.com/**` (배포 후)
     - `https://www.clubjackpeace.com/**` (www 주소도 쓰는 경우)

### 4단계. Supabase 키 확인 → `.env` 파일 만들기

1. Supabase 왼쪽 메뉴 → **Project Settings**(톱니바퀴) → **API** (또는 **API Keys**)
   - **Project URL** 복사: `https://xxxxxxxxxxxx.supabase.co`
   - **anon / public** 키 복사 (`eyJ...` 로 시작하는 긴 문자열)
2. 이 프로젝트 폴더에 **`.env`** 라는 이름의 파일을 만들고 아래처럼 채웁니다. (`.env.example` 파일을 복사해서 이름만 바꿔도 됩니다)

```env
VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...여기에_anon_키...
```

3. 개발 서버를 다시 켜면 (`npm run dev`) 터미널에 "미리보기 모드" 띠가 사라지고 진짜 계정으로 가입·로그인이 됩니다.

> ⚠️ **`service_role` 키는 절대 넣지 마세요.** 모든 보안을 우회하는 마스터 키입니다. 이 앱은 `anon` 키만 씁니다.
> `anon` 키는 브라우저 소스에 그대로 보이는 공개 키가 맞습니다. 실제 보안은 2단계에서 켠 **RLS**가 담당합니다.

4. **Vercel에도 같은 두 값을 넣어야 합니다** (4장 참고). `.env` 파일은 GitHub에 올라가지 않으므로 Vercel에는 대시보드에서 따로 입력합니다.

### 5단계. 관리자(오너) 계정 만들고 관리자로 지정하기

1. `npm run dev` 로 열린 앱에서 **로그인 → 가입하기** 로 본인 계정을 만듭니다.
   - 인스타 아이디 예: `jackpeace.korea`
2. Supabase **SQL Editor** 에서 아래 한 줄을 실행합니다 (`jackpeace.korea` 부분은 본인 아이디로):

```sql
update public.profiles
   set is_admin = true, verified = true
 where handle = 'jackpeace.korea';
```

3. 앱에서 새로고침하면 **내 프로필** 페이지 아래에 **ADMIN · 인증 요청** 칸이 생깁니다. 여기서 다른 회원의 인스타 인증을 승인할 수 있습니다.

---

## 4. 무료로 배포하기 — Vercel

### 4-0. (권장) 먼저 GitHub에 올리기

Vercel은 GitHub 저장소와 연결하면 "코드를 고치면 자동으로 다시 배포"가 됩니다.

1. https://github.com → **New repository** → 이름 `club-jackpeace-web` → Private(비공개) 또는 Public → Create
2. 이 폴더에서 (Git이 설치되어 있어야 합니다):

```bash
git init
git add .
git commit -m "CLUB JACKPEACE web app"
git branch -M main
git remote add origin https://github.com/<내 깃허브 아이디>/club-jackpeace-web.git
git push -u origin main
```

> `.gitignore` 에 `.env` 와 `node_modules`, `dist` 가 들어 있어서 비밀 키는 올라가지 않습니다.

### 4-1. Vercel 배포

1. https://vercel.com → **Sign Up** → **Continue with GitHub**
2. **Add New…** → **Project** → `club-jackpeace-web` 저장소 **Import**
3. 설정 화면에서:
   - Framework Preset: **Vite** (자동 인식)
   - Build Command: `npm run build` (자동)
   - Output Directory: `dist` (자동)
   - **Environment Variables** 에 두 개 추가 (4단계의 값):
     - `VITE_SUPABASE_URL` = `https://xxxxxxxxxxxx.supabase.co`
     - `VITE_SUPABASE_ANON_KEY` = `eyJ...`
4. **Deploy** → 1~2분 뒤 `https://club-jackpeace-web.vercel.app` 같은 주소가 나옵니다.
5. 앱을 열어서 동작하는지 확인하세요. (미리보기 모드 띠가 보이면 환경변수가 빠진 것 → Settings → Environment Variables 에서 추가 후 **Redeploy**)

> **저장소 없이** 배포하고 싶다면 Vercel CLI(`npm i -g vercel` → `vercel`)를 쓰거나, 폴더를 끌어다 놓으면 됩니다. 다만 이후 수정·재배포는 GitHub 연결이 훨씬 편합니다.

> **Cloudflare Pages를 쓴다면**: Build command `npm run build`, Build output directory `dist` — 같은 흐름입니다. `public/_redirects` 와 `public/_headers` 가 들어 있어 새로고침 주소와 캐시 설정까지 자동으로 처리됩니다.

---

## 5. 도메인 `clubjackpeace.com` 연결하기

도메인은 **아직 사지 않으셨으니** 아래 순서로 구입하고 연결하세요. (지금은 `vercel.app` 주소로도 충분히 테스트할 수 있습니다.)

### 5-1. 도메인 구입

- 어디서 사도 됩니다: **가비아**(gabia.com), **Namecheap**, **Cloudflare Registrar**, **GoDaddy** 등
- 원하는 이름: `clubjackpeace.com` (되고, `clubjackpeace.kr` 도 함께 사 두면 좋습니다)
- 가격대(2026년 기준 대략): `.com` 연 **1만 5천~2만 원 안팎**, `.kr` 연 **1만~2만 원 안팎** — 업체·첫해 프로모션에 따라 다릅니다
- 구입 후 등록처의 **DNS 관리(네임서버 설정)** 화면을 열어 둡니다.

### 5-2. Vercel에 도메인 추가

1. Vercel → 내 프로젝트 → **Settings** → **Domains**
2. `clubjackpeace.com` 입력 → **Add**
3. 필요하면 `www.clubjackpeace.com` 도 추가 → Vercel이 둘 중 하나로 자동으로 연결(리디렉트)해 줍니다.
4. Vercel이 화면에 **DNS 레코드 값을 알려 줍니다.** 보통 아래와 같습니다:

| 종류 | 이름(Host) | 값(Value) |
|---|---|---|
| A | `@` (루트 도메인, 비워 두기도 함) | `76.76.21.21` |
| CNAME | `www` | `cname.vercel-dns.com` |

> **반드시 Vercel 화면에 실제로 표시된 값을 그대로 쓰세요.** 위 값은 일반적인 예시이고, 계정/시점에 따라 다를 수 있습니다.

### 5-3. 도메인 등록처 DNS에 위 레코드 넣기

- 가비아: **My가비아 → 도메인 → DNS 관리** → 레코드 추가
- Namecheap: Domain → **Advanced DNS** → Add New Record
- Cloudflare: DNS → Records → Add record (프록시 주황 구름은 꺼 두면 문제가 적습니다)
- 다른 업체도 "DNS 레코드" 메뉴에서 똑같이 추가하면 됩니다.

Vercel 화면에서 도메인 옆 상태가 **"Valid Configuration"** 으로 바뀌면 성공입니다. 인증서(HTTPS)는 보통 몇 분~몇 시간 안에 자동 발급됩니다.

### 5-4. Supabase에도 새 주소 반영

- Supabase → **Authentication** → **URL Configuration**
  - **Site URL**: `https://clubjackpeace.com`
  - **Redirect URLs** 에 `https://clubjackpeace.com/**`, `https://www.clubjackpeace.com/**` 추가
- (선택) Supabase → **Project Settings** → **Auth** → **Email Templates** 의 확인 메일 링크 주소는 Supabase가 Site URL을 기준으로 만듭니다.

---

## 6. 인스타그램 프로필에 링크 넣기

1. 인스타그램 앱 → 내 프로필 → **프로필 편집**
2. **웹사이트** 칸에 `https://clubjackpeace.com` 입력 → 저장
3. 인스타그램은 일반 계정에서 링크를 **하나만** 넣을 수 있습니다. (여러 링크는 유료 기능) 그래서 클럽 잭피스 안에서 아카이브·장터·스튜디오·인스타까지 이어지도록 만들었습니다.
4. 인스타그램 앱 안에서 바로 열지 말고, 프로필 링크를 눌러 **Safari / Chrome 브라우저**로 열리게 하세요. 그래야 "홈 화면에 추가"가 됩니다.

---

## 7. 홈 화면에 앱처럼 추가하기 (PWA)

- **아이폰 (Safari)** : `https://clubjackpeace.com` 을 Safari로 엶 → 아래 **공유** 버튼 → **홈 화면에 추가** → 추가
- **안드로이드 (Chrome)** : 사이트를 엶 → 오른쪽 위 **⋮** 메뉴 → **앱 설치** (또는 **홈 화면에 추가**)
- 추가하면 다른 앱처럼 아이콘으로 열리고, 주소창 없이 전체 화면으로 열립니다.
- 홈 화면에는 "홈 화면에 추가하면 앱처럼 열려요" 안내 카드가 뜹니다(한 번 닫으면 다시 안 뜸).

**앱 아이콘 바꾸기:** `public/icons/` 의 PNG 파일들을 같은 크기(192×192, 512×512)로 덮어쓰면 됩니다. 지금 아이콘은 `CJ` 모노그램 + 번트 러스트 태그의 다크 미니멀 디자인입니다. (`public/icon.svg` 는 SVG 원본)

**앱 정보 바꾸기:** `public/manifest.json` (이름, 짧은 이름, 색) 과 `index.html` 의 제목·설명·`og:` 태그들.

> `public/sw.js` 를 고친 뒤에는 첫 줄의 `CACHE = 'club-jackpeace-v1'` 숫자를 올려 주세요. 배포하면 예전 캐시가 자동으로 정리됩니다.

---

## 8. 인스타 인증 배지는 어떻게 동작하나

인스타그램 공식 로그인(Meta OAuth)은 Meta의 앱 심사가 필요해서 바로 쓸 수 없습니다. 그동안 **누군가 다른 사람의 인스타 아이디를 사칭해 가입하는 것**을 막기 위한 가벼운 장치입니다.

**회원 입장**

1. 가입 후 **내 프로필** → **인스타 인증 코드 받기**
2. 4자리 숫자(예: `4827`)가 나옵니다. (이 숫자는 "인스타 인증" 칸에만 보이고 다른 회원에게는 보이지 않습니다)
3. 아래 둘 중 하나를 합니다:
   - 인스타그램 **프로필 소개(바이오)** 에 그 4자리 숫자를 잠깐 적어 둔다, 또는
   - 클럽 공식 계정 **@jackpeace.korea** 로 그 숫자를 DM으로 보낸다.
4. 운영자가 확인하고 **[인증 완료]** 를 누르면 프로필에 **✓ 인증** 배지가 붙습니다. (회원은 바이오에서 숫자를 지워도 됩니다)

**운영자(관리자) 입장**

1. 5단계에서 `is_admin = true` 로 지정된 계정으로 로그인 → **내 프로필** 맨 아래 **ADMIN · 인증 요청** 칸
2. 신청한 회원의 `@아이디`와 4자리 코드가 보입니다.
3. 인스타그램에서 그 `@아이디` 프로필(바이오 또는 DM)에 **같은 숫자가 있는지 직접 확인**한 뒤 **[인증 완료]** 를 누릅니다. 아니면 **[반려]**.

**정직한 한계**

- 확인은 관리자가 인스타그램을 직접 보는 방식입니다. 100% 자동이 아니고, 운영자가 자리를 비우면 승인이 늦어집니다.
- 인증 배지는 "이 클럽 안에서 이 인스타 아이디의 주인이 확인됐다"는 표시일 뿐, 인스타그램 공식 인증이 아닙니다.
- 일반 회원은 `verified` 값을 직접 바꿀 수 없습니다. (데이터베이스 트리거가 되돌립니다)

---

## 9. 나중에 공식 인스타그램 로그인(Meta OAuth) 붙이기

원하시면 나중에 "인스타그램으로 로그인"을 정식으로 붙일 수 있습니다. 지금 코드에는 이 기능이 **들어 있지 않고**, 붙일 자리만 비워 두었습니다.

대략적인 순서(개념 이해용):

1. **Meta for Developers**(https://developers.facebook.com) 에서 앱을 만들고 **Instagram(Instagram Login / Instagram API)** 제품을 추가합니다.
2. 연결할 인스타그램 계정을 **프로페셔널(비즈니스/크리에이터)** 로 두고, 앱에 테스트 사용자로 등록합니다.
3. 필요한 권한(프로필 기본 정보 등)을 요청하는 **App Review** 를 신청합니다. — 여기서 **Meta 비즈니스 인증**과 개인정보처리방침·앱 설명이 요구되고, 심사에 보통 **며칠~몇 주**가 걸립니다. 권한 종류와 요건은 Meta 정책에 따라 바뀝니다.
4. 승인되면 App ID / App Secret 으로 **Supabase → Authentication → Providers → (Custom) OAuth (Instagram)** 를 설정하고, 콜백 주소는 `https://<프로젝트>.supabase.co/auth/v1/callback` 을 Meta 앱의 OAuth Redirect URI에 등록합니다.
5. 앱에 "인스타그램으로 계속하기" 버튼을 추가하고 `src/lib/api.ts` 의 `startOAuth()` 와 같은 방식(`supabase.auth.signInWithOAuth({ provider: 'instagram' })` 등)으로 호출합니다.
6. 첫 로그인 때 인스타 아이디(`@handle`)가 없는 사용자를 위해 **"인스타 아이디 입력" 단계**를 한 번 더 보여 줘야 합니다. (지금 `profiles.handle` 은 필수이고 가입 시 받도록 되어 있습니다)

그 전까지는 **8장의 4자리 인증 코드 + 관리자 확인** 방식으로 충분합니다. 비용도 0원, 심사도 없습니다.

---

## 10. 카카오 · 구글 로그인 붙이기

로그인 화면의 **카카오로 시작하기 / Google로 계속하기** 버튼은 미리 만들어 두었고, 지금은 "준비 중" 안내만 나옵니다. 켜는 방법:

1. **Supabase → Authentication → Providers** 에서 원하는 제공자를 켜고, 각 서비스 개발자 콘솔에서 받은 Client ID / Secret 을 넣습니다.
   - 콜백(Redirect) URI: `https://<프로젝트>.supabase.co/auth/v1/callback`
   - **Google**: Google Cloud Console → APIs & Services → Credentials → OAuth 클라이언트 ID
   - **Kakao**: developers.kakao.com → 내 애플리케이션 → 카카오 로그인 활성화 (Redirect URI 등록)
2. 이 프로젝트의 **`src/config.ts`** 에서 해당 값을 `true` 로 바꿉니다:

```ts
export const OAUTH_ENABLED = {
  kakao: true,   // ← 켰을 때만 버튼이 실제로 동작
  google: false,
} as const;
```

3. ⚠️ **꼭 알아 둘 점:** 카카오/구글 계정에는 "인스타 아이디"가 없습니다. 지금 데이터베이스는 가입할 때 인스타 아이디를 필수로 받기 때문에, 소셜 신규 사용자는 그냥 로그인하면 프로필이 만들어지지 않습니다. 소셜 로그인을 실제로 열려면 **"첫 로그인 후 인스타 아이디를 입력받는 화면"** 을 한 단계 더 만들어야 합니다. (그 전까지는 이메일 가입만 쓰시는 것을 권장합니다)

---

## 11. 비용 정리 (정직하게)

| 항목 | 비용 | 비고 |
|---|---|---|
| **도메인 `clubjackpeace.com`** | **연 1만 5천~2만 원 안팎** | **유일하게 꼭 드는 돈.** `.kr` 은 별도, 연 1만~2만 원 안팎 |
| Supabase | **무료**로 시작 | Free 플랜으로 소규모 클럽(수백~수천 명)에는 충분한 경우가 많습니다. 한도·미사용 시 일시정지 정책 등은 Supabase 정책에 따라 바뀌므로 대시보드의 Usage에서 확인하세요. 사용자가 크게 늘면 유료(월 $25~)로 올려야 할 수 있습니다 |
| Vercel | **무료**(Hobby) | 개인·비영리 프로젝트 기준 무료 플랜입니다. **상업적 서비스**로 쓰는 경우 약관상 Pro 플랜(월 $20 안팎)이 필요할 수 있으니, 정식 판매를 시작할 때 Vercel 약관을 확인하세요. 대안: Cloudflare Pages(무료 플랜) |
| 이메일(가입 확인용) | **무료** | Supabase 기본 메일 발송을 씁니다(발송량 제한이 있습니다). 가입자가 많아지면 Resend 등 별도 메일 서비스 연결을 검토하세요 |
| 인스타 인증 배지 | **0원** | 심사·외부 서비스 없음. 관리자가 직접 확인 |

> 즉, **도메인 값만 내면 나머지는 0원으로 시작할 수 있습니다.** 광고·결제 대행은 이 앱에 들어 있지 않습니다.

---

## 12. 보안 — 무엇이 누구에게 보이나

실제 보안은 Supabase의 **RLS(Row Level Security)** 가 담당합니다. 앱(브라우저)에는 `anon` 키만 있고, 이 키로는 RLS가 허용한 것만 볼 수 있습니다.

| 데이터 | 읽기 | 쓰기 | 비밀 여부 |
|---|---|---|---|
| `profiles` (원본: 이메일·인증코드·관리자 여부 포함) | **본인과 관리자만** | 본인(이름·소개만, `verified`/`is_admin`/`handle`은 변경 불가) | 비공개 |
| `profiles_public` (공개 프로필 뷰) | 누구나 | — | 공개 (아이디·표시이름·소개·인증 배지) |
| `follows` | 누구나 (숫자·목록) | 본인만 (내가 팔로우/해제) | 공개 |
| **`dm_messages` (1:1 DM)** | **보낸 사람과 받는 사람만** | 보낸 사람만 새 메시지, 받는 사람은 `read_at`(읽음)만 | **비공개** |
| `lounge_messages` | 누구나(로그인 전에도) | 본인 이름으로만 | 공개 |
| `posts` · `post_comments` | 누구나 | 본인 이름으로만, 본인 글만 수정·삭제 | 공개 |
| `market_listings` · `market_comments` | 누구나 | 판매자 본인(매물), 작성자 본인(댓글)만 | 공개 |
| `studios` | 누구나 | 스튜디오 주인만 | 공개 |
| **`bookings` (예약·문의)** | **요청한 사람과 그 스튜디오 주인만** | 요청자는 취소만, 스튜디오 주인은 확정/거절만 | **비공개** |

- 1:1 DM은 상대가 아니라면 **어떤 방법으로도** 조회되지 않습니다. (앱 화면뿐 아니라 데이터베이스 규칙에서 차단)
- 예약 내용도 제3자·다른 스튜디오에는 보이지 않습니다.
- 실시간(Realtime) 알림도 RLS를 통과한 행만 전달됩니다.
- 관리자 지정은 SQL Editor에서만 할 수 있습니다. 앱 안에는 "관리자 되기" 버튼이 없습니다.

---

## 13. 자주 겪는 문제

**Q. 화면 위에 "미리보기 모드" 띠가 계속 보여요.**
A. `.env` 파일이 없거나 값이 비어 있다는 뜻입니다. `.env`(로컬) 또는 Vercel의 Environment Variables(배포)에 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` 를 넣고 다시 시작/Redeploy 하세요.

**Q. 가입할 때 "이미 사용 중인 인스타 아이디예요" 가 나와요.**
A. 그 아이디로 이미 가입된 계정이 있습니다. (이메일이 아니라 **인스타 아이디**가 겹친 것) 다른 아이디를 쓰거나 로그인하세요. 정말 본인 것이라면 14장의 SQL로 확인할 수 있습니다.

**Q. 가입할 때 "가입을 마치지 못했어요…" 또는 `Database error saving new user` 가 나와요.**
A. 대부분 인스타 아이디 중복입니다. 아이디를 바꿔 보세요. 그래도 안 되면 2단계 `schema.sql` 을 끝까지 실행했는지 확인하세요.

**Q. 가입 확인 메일이 안 와요.**
A. 스팸함을 확인하세요. Supabase 기본 메일은 발송량 제한이 있고 늦게 올 수 있습니다. 빨리 쓰시려면 Authentication → Providers → Email 의 **Confirm email** 을 끄면 메일 없이 바로 가입·로그인됩니다.

**Q. 내 프로필에 "ADMIN · 인증 요청" 칸이 안 보여요.**
A. 그 계정이 관리자가 아닙니다. 5단계의 `update public.profiles set is_admin = true where handle = '...'` 를 SQL Editor에서 실행하세요.

**Q. 1:1 DM을 보내면 상대가 안 보여요.**
A. 상대가 **로그인한 상태**에서 메시지 화면을 열어야 보입니다. 상대가 로그인하면 실시간으로 도착합니다. (알림 푸시는 아직 없습니다)

**Q. 매물 사진을 직접 올리고 싶어요.**
A. 지금 장터는 **이미지 주소(URL)** 만 붙일 수 있습니다. 사진 업로드를 붙이려면 Supabase → Storage에서 버킷(예: `listing-images`)을 만들고 업로드 권한 정책을 추가한 뒤, 장터 작성 폼에 파일 선택 칸을 더하면 됩니다. (보안상 공개 버킷이어도 "본인만 업로드" 정책을 꼭 넣으세요)

**Q. 실수로 올린 글·매물을 지우고 싶어요.**
A. 본인 글·매물 상세 페이지의 **[삭제]** 버튼으로 지울 수 있습니다. 예약은 **[예약 취소]**, 스튜디오는 상세 페이지의 **[삭제]**.

**Q. 데이터 백업은?**
A. 무료 플랜에서는 자동 백업이 제공되지 않을 수 있습니다. 가끔 Supabase → **Table Editor** 에서 표를 CSV로 내보내거나, SQL Editor에서 `select * from public.posts;` 결과를 복사해 두세요. 유료 플랜은 자동 백업이 포함됩니다.

**Q. 주소를 새로고침하면 404가 떠요.**
A. `vercel.json`(Vercel) 또는 `public/_redirects`(Cloudflare/Netlify)가 모든 주소를 앱으로 돌려 주도록 되어 있어야 합니다. 이 파일들이 배포에 포함됐는지 확인하세요. 다른 호스팅을 쓴다면 "SPA fallback / rewrite to /index.html" 설정을 켜세요.

**Q. 디자인 색·글꼴을 바꾸고 싶어요.**
A. `src/index.css` 맨 위 `@theme { ... }` 의 색 값만 바꾸면 앱 전체에 반영됩니다.

---

## 14. 관리자용 자주 쓰는 SQL

Supabase → **SQL Editor** 에서 실행합니다.

```sql
-- 관리자 지정 / 해제
update public.profiles set is_admin = true  where handle = 'jackpeace.korea';
update public.profiles set is_admin = false where handle = 'jackpeace.korea';

-- 직접 인증 배지 주기 / 빼기
update public.profiles set verified = true,  verify_code = null, verify_requested_at = null where handle = 'some.handle';
update public.profiles set verified = false where handle = 'some.handle';

-- 인증 대기 목록 보기
select handle, display_name, verify_code, verify_requested_at
  from public.profiles
 where verified = false and verify_code is not null
 order by verify_requested_at;

-- 전체 회원 목록
select handle, display_name, verified, is_admin, created_at
  from public.profiles
 order by created_at;

-- 팔로워 많은 순
select p.handle, c.follower_count, c.following_count
  from public.profile_follow_counts c
  join public.profiles p on p.id = c.profile_id
 order by c.follower_count desc;

-- 부적절한 글/매물 지우기 (작성자와 무관하게)
delete from public.posts where id = 123;
delete from public.market_listings where id = 123;
delete from public.lounge_messages where id = 123;

-- 회원 계정 자체를 지우려면 (프로필·글·DM 등이 함께 지워집니다) — 신중히!
-- delete from auth.users where email = 'someone@example.com';
```

---

## 참고 · 이 버전에서 확인한 것

- `npm run build` (TypeScript 검사 + Vite 배포 빌드) **통과** — Vite 8 · React 19 · TypeScript 5.9 · Tailwind CSS 4 · @supabase/supabase-js 2
- 미리보기 모드에서 홈·아카이브·장터·커뮤니티·스튜디오·멤버·DM·LOUNGE·회원가입·인증 코드·관리자 승인·예약 흐름을 자동 점검(`npm test`, jsdom 스모크 테스트 20건)으로 확인 — 모두 통과
- `supabase/schema.sql` 은 PostgreSQL 파서로 문법 검사(pglast)를 통과했습니다. **실제 Supabase 프로젝트에 연결해 본 것은 아닙니다** — 2~5단계를 진행한 뒤 앱에서 가입·글쓰기·DM을 한 번씩 눌러 확인해 주세요.

Made for CLUB JACKPEACE · 클럽 잭피스
