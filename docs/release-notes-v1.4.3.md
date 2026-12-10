# JARVIS ONE v1.4.3 — 열쇠 저장·거절 디버깅 · 실시간 AI 접속 상태 바

- 배포: 2026-12-10
- 버전: `versionName 1.4.3` · `versionCode 8`
- 웹: https://khh3369.github.io/jarvis/web/ (루트 https://khh3369.github.io/jarvis/)
- APK: https://khh3369.github.io/jarvis/jarvis-one-debug.apk

사용자 보고: *"열쇠보관함에 키 저장된거 맞아? 저장 눌렀더니 키가 없어지고 열쇠가 거절된다고 나오는데 확인해봐. 실시간으로 ai 접속중이면 메인에 접속되고 있다고 각 ai에 깔끔한 디자인으로 직관적으로 나타내줘"*

---

## 1. "키가 없어지고 열쇠가 거절된다" — 정확한 코드 원인

### 원인 A (핵심): `ai.test()` 가 **저장된 키를 싣지 않고** 요청했습니다

`web/js/settings.js` 의 열쇠 카드 **`연결 확인`** 버튼은 `J.ai.test(svc)` 를 **키 없이** 호출했습니다.

```js
// v1.4.2 engine.js — test()
var k = key || (svc === 'local' ? J.ST.settings.local.key : '');
```

`key` 인자가 없으면 `k = ''` 이고, 헤더 생성은

```js
// v1.4.2 engine.js — headersFor()
var h = { 'content-type': 'application/json' };
if (key) h.authorization = 'Bearer ' + key;   // ← 빈 키면 헤더 자체가 빠짐
```

이라서 **Authorization 헤더 없이** 요청이 나갔습니다. 그래서

- 키는 정상으로 저장돼 있고 실제 대화(`J.ai.ask`)에서는 `Bearer <키>` 가 실려 정상 동작하는데,
- **`연결 확인` 을 누르면 언제나 401** → `열쇠가 거절되었습니다(HTTP 401)`.

실측(Chromium 390×844, 모의 API): 저장 직후 localStorage에 `AIzaSy…` 정상 저장 → `연결 확인` 클릭 →
서버가 받은 `authorization` = `''` (빈 값), 응답 401, 토스트 "열쇠가 거절되었습니다(HTTP 401)".
같은 키로 `J.ai.ask()` 를 호출하면 `Bearer AIzaSy…` 가 실려 200 응답.

### 원인 B: 입력칸이 비워져 "키가 사라진 것처럼" 보임
저장 후 `render()` 가 카드를 다시 그리면서 입력칸이 비고, 남는 것은 `AIzaSy…0000` 마스크 칩 하나뿐이었습니다.
여기에 원인 A의 거짓 401이 겹쳐 "키가 없어졌다"고 보였습니다. 실제 저장 유지(새로고침 후에도 1개)는 정상이었습니다.

### 원인 C: 복사·붙여넣기에 섞인 문자와 잘못된 칸
- 앞에 붙은 제로폭 문자(`\u200B`)를 그대로 저장 → 접두어 감지 실패 → 나중에 401.
- Gemini 키(`AIza…`)를 OpenRouter 칸에 넣고 "그대로 저장" → 잘못된 칸에 저장되어 실제 호출에서 401.

---

## 2. 고친 것

| 구분 | v1.4.3 |
| --- | --- |
| 연결 확인 | `ai.test()` 가 **저장된 키를 직접 사용**(`key || J.activeKey(svc)`). 키가 없으면 요청 대신 "저장된 열쇠가 없습니다" |
| 키 정리 | `J.cleanKey()` — 앞뒤 공백·줄바꿈, 따옴표(`" ' “ ”`), 제로폭·비표시 문자, `Bearer ` 머리말, 중간 공백 제거. 지운 내용을 카드에 표시 |
| 접두어 감지 | `AIza…`(Gemini) · `sk-or-…`(OpenRouter) · `sk-ant-…`(Claude) · `sk-…`/`sk-proj-…`(OpenAI). 칸이 다르면 **"○○ 칸으로 옮겨 저장"** 시트 |
| 저장 검증 | 저장 직후 localStorage를 다시 읽어 확인. 실패(용량·보안 모드)면 "기기에 저장하지 못했습니다 + 이유"를 보여 주고 **저장됐다고 말하지 않음** |
| 저장 피드백 | 칩이 `사용 · AIzaSy…0000 · 방금 저장됨` 으로 즉시 하이라이트(카드 테두리 강조 + 칩 애니메이션) |
| 자동 확인 | 저장 직후 **가벼운 연결 확인 1회**(maxTokens 12) → `✓ 연결 정상 · 13ms · gemini-2.5-flash` 또는 `✕ AIzaSy…0000 · HTTP 401 · 키 값이 올바르지 않습니다(오타·일부만 복사)` |
| 거절 진단 | 401/403/402일 때 **서비스 · 키 마스크 · HTTP 상태 · 사유(제공사 원문)** 를 카드에 표시. 사유 해석: 키 값 오류 / 만료 / 권한·API 미사용 / Referer 제한 / 정지 / 크레딧 |
| 즉시 수정 | 대화 말풍선 안 `열쇠 거절` 카드에 `🔑 다른 키로 바꾸기` · `이 키 지우기` · `↻ 다시 시도`. 429(한도)와 **401(거절)을 구분**해 표시 |
| 한도/거절 분리 | 거절된 키를 429 쿨다운으로 세지 않음 → 상단 배지가 "무료 한도 N초"로 잘못 바뀌지 않음 |
| APK 저장 보강 | `domStorageEnabled` 유지 + 열쇠 보관함을 **SharedPreferences(`jarvis_vault`)** 에 한 벌 더 저장. WebView 저장소가 지워지면 앱을 열 때 자동 복원. 백업 규칙에 `root`·`database`·`sharedpref` 추가(WebView localStorage 인 `app_webview` 포함) |

---

## 3. 실시간 AI 접속 상태 바 (메인 상단)

상단 헤더 바로 아래, 모든 화면 공통으로 붙는 한 줄 상태 바(`web/js/aibar.js`).

| 표시 | 상태 |
| --- | --- |
| 🟢 초록 점 + 선명한 로고 · `접속됨` | 열쇠가 있고 마지막 확인이 정상(또는 확인 전) |
| ⚡ 펄스 링 + `생각 중` | 지금 실제 API 호출 중 (`J.aiIsBusy(service)`) |
| ⏳ 주황 점 + `한도 27s` | 429 쿨다운 남은 초 (1초마다 갱신) |
| 🔴 빨간 점 + `거절 401` | 그 서비스의 활성 키가 거절됨 |
| ⚪ 흐림 + `미연결` | 열쇠 없음 · 탭하면 열쇠 연결 시트 |

- 구성: 제미나이 · 챗GPT · 클로드 · 그록(OpenRouter) · 내 서버(주소가 있을 때만)
- 390px 폭에서 **가로 넘침 0 · 이름 잘림 0** (칩 폭 자동 분배, 넘치면 가로 스크롤)
- 탭하면 상세 시트: 연결된 키 마스크 · 마지막 확인(ms·모델·시각 또는 401 사유·제공사 원문) · `연결 확인` · `열쇠 바꾸기`
- `prefers-reduced-motion` 이면 펄스 정지

---

## 4. 검증

- 단위(`tools/test-v143.js`): **63개 통과** — 버전·자산, 키 정리 6종, 접두어 감지, 저장 검증(정상/quota), 중복 방지, 칸 이동,
  연결 확인이 저장 키를 싣는지(회귀), 401 실패 정보, 사유 해석 5종, 거절 카드, 호출 중 상태, 429 쿨다운, 거절≠한도, 상태 바 매핑
- E2E(`tools/browser-e2e-v143.py`, Chromium 390×844): **전부 통과**
  - A 키 저장: 키 없음 → 공백·제로폭 섞인 키 저장 → 칩 하이라이트 + 기기 저장 확인 + 자동 연결 확인 정상 → 새로고침 후 유지 → 잘못된 칸 이동 → 빈 입력 거부
  - B 거절 진단: 설정 카드·토스트·상태 바·대화 말풍선 카드에 서비스/키/HTTP/사유/제공사 원문
  - C 상태 바: 접속됨 → 생각 중(펄스) → 복귀, 429 한도 대기 + 초 카운트다운, 미연결 탭 → 열쇠 넣기
  - D 회귀: 실제 대화에 키가 실리고 답이 온다
  - E 콘솔 에러 0 · 390px 가로 넘침 0
- 스크린샷: `downloads/jarvis-v143-01-nokey-390.png` … `jarvis-v143-09-chat-ok-390.png`

## 5. APK
`versionCode 8` · `versionName 1.4.3` (`android/app/build.gradle.kts`), `MainActivity` 버전 문자열도 1.4.3 으로 통일.

- `WebSettings.domStorageEnabled = true` / `databaseEnabled = true` (기존 유지) — Origin 은 `https://appassets.androidplatform.net` 로 고정이라 앱을 껐다 켜도 localStorage 가 그대로입니다.
- 새 `AndroidBridge.saveVault(json)` / `loadVault()` — 열쇠 보관함을 `SharedPreferences("jarvis_vault")` 에 미러링합니다. `J.load()` 에서 기기 저장소에 열쇠가 하나도 없으면 미러에서 자동 복원(브라우저에서는 동작하지 않음, 실패해도 조용히 넘어감).
- 백업 규칙(`backup_rules.xml`·`data_extraction_rules.xml`)에 `root`·`database`·`sharedpref` 도메인을 추가해 WebView 저장소(`app_webview`)까지 백업·기기 이전 대상에 포함.
- 서명·해시: `jarvis-one-debug.apk` (3,815,xxx bytes) — 빌드 후 루트에 복사, 로컬·배포본 sha256 일치 확인.
