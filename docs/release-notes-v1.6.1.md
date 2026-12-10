# 알파 에이전트 v1.6.1 — 🛡️ 어벤져스 로고 · 🎙️ 고인식률 음성 · ☎️ 전화 안내 · ⌚ 워치 리모컨

- 배포: 2026-12-10
- 버전: `versionName 1.6.1` · `versionCode 11`
- 웹: https://khh3369.github.io/jarvis/web/ (루트 https://khh3369.github.io/jarvis/)
- 워치: https://khh3369.github.io/jarvis/watch/
- APK: https://khh3369.github.io/jarvis/jarvis-one-debug.apk
- 이전 판: [v1.6.0](release-notes-v1.6.0.md)

사용자 요청: *"어디서 쓰든 호환성에 문제없게 유지해주고 어벤져스 느낌 살작 묻혀서 로고 만들어주고 제미나이의 디자인 기능을 써서 섬세하게 다듬어줘"* ·
*"음성으로 명령내릴수있게 인식률 높은 프로그램 찾아서 만들어주고 목소리도 선택할 수 있게해줘"* ·
*"전화가 오면 누구한테 왔는지 알려주면 좋겠어. 리모컨용으로 갤럭시워치 울트라가지고 있으니까 시계로도 지시할 수 있게 해줘"*

> **기존 기능은 그대로입니다.** AI TALK · 스튜디오 · 두뇌 · 드림팀 · 자동화 허브 · 앱 분해 · 자율 엔진(Hermes Lite) · 열쇠 보관함 · 실시간 상태 바 · 429 카운트다운 · AI 마중 홈은 v1.6.0 그대로 살아 있고, 그 위에 음성·전화·워치를 얹었습니다.

---

## 1. 🛡️ 어벤져스 느낌의 새 로고 — 어디서든 깔끔하게

원본 `downloads/alpha-avengers-logo.png`(1254×1254)에서 **회색 프레임과 검은 여백을 걷어내고** `#06120D` 계열 바탕에 다시 합성했습니다. 흰색·검은색·둥근 사각형·원형 어느 마스크에서도 테두리가 보이지 않습니다.

| 쓰이는 곳 | 파일 |
| --- | --- |
| 웹/PWA | `icons/icon-512.png` · `icon-maskable-512.png` · `icon-192.png` · `favicon-64.png` · `apple-touch-icon.png` · `icon.svg` |
| 상단 헤더 | `icons/brand-mark-96.png` (기존 선 아이콘 교체) |
| 마중 홈 코어 | `icons/brand-orb-192.png` — 숨 쉬는 오브 자체가 로고, 둘레에 **에메랄드 에너지 링**(회전하는 아크 + 위/아래 셰브런 + 위성) |
| Android 런처 | `mipmap-mdpi~xxxhdpi` 의 `ic_launcher` · `ic_launcher_round` · `ic_launcher_foreground`(adaptive, 배경 `#06120D`) |
| 진입 페이지 | `index.html` 의 마크 |

- maskable 아이콘은 안전 영역(가운데 80%) 안에 문양을 넣어 어떤 런처의 원형·스퀘어클 마스크에서도 잘리지 않습니다.
- 생성 스크립트: `tools/make_icons_avengers.py` (원본만 있으면 언제든 같은 결과).

---

## 2. 🌍 전 기기 · 전 브라우저 호환성

### JS 안전 계층 (`web/js/compat.js`, core.js 보다 먼저 로드)
- **폴리필**: `Object.hasOwn` · `Object.assign/entries/values` · `Array.from/includes/find/findIndex/at` · `String.includes/startsWith/endsWith/padStart/padEnd/repeat/at` · `Number.isFinite/isInteger` · `Promise.finally` · `Element.remove/append/prepend/before/replaceWith/closest/matches` · `NodeList.forEach` · `requestAnimationFrame` · `requestIdleCallback` · `structuredClone` · `crypto.randomUUID` · **`AbortController` 스텁**(없으면 취소 불가 상태로라도 앱이 죽지 않게)
- **헬퍼**: `J.compat.uuid()` (file:// 처럼 crypto 가 없는 곳에서도) · `clone()` · `timeoutSignal(ms, outer)`(`AbortSignal.timeout` 폴백) · `at()` · `has()` · `scrollTop()` · `supports()` · `features()`(기기 진단)
- **저장소 예외 처리**: 시크릿 모드·용량 초과·차단된 `localStorage` 를 감지해 **메모리 저장으로 자동 전환**. 저장 실패를 '저장됨'으로 속이지 않습니다.
- **엔진**: `TextDecoder`/스트리밍 리더가 없는 WebView 에서는 자동으로 비스트리밍 경로로 내려갑니다.

### CSS 호환
- `min-height:100vh` → `100dvh` 2단 선언, 시트 `88vh → 88dvh`
- `inset` 단축 속성을 모르는 브라우저용 `top/right/bottom/left` 병기
- `color-mix()` 미지원 → `--glass-*` 단색 폴백 (`@supports` 로 현대 브라우저만 유리 효과)
- `-webkit-backdrop-filter` 병기, `-webkit-overflow-scrolling:touch`, `env(safe-area-inset-*)` 미지원 시 0px 고정(하단 탭에 내용이 가리지 않게)
- flex `gap` 미지원 WebView 대비 최소 간격 규칙, 한글 폰트 폴백(`Pretendard` → `Apple SD Gothic Neo` → `Noto Sans KR` → `Malgun Gothic` → `sans-serif`)
- `prefers-reduced-motion` 존중

### 다중 해상도
`320px`(초소형) · `390px`(표준) · `1280px`(PC)에서 **가로 넘침 0 · 탭 겹침 0 · 터치 영역 38px 이상**을 E2E로 측정했습니다. 320px 전용 여백·타이포·아이콘 크기 규칙을 새로 넣었습니다.

---

## 3. ✨ 제미나이 스타일 섬세한 다듬기

- 카드: 그라데이션 표면 + 1px 보더 + 부드러운 이중 그림자, hover 시 아주 살짝 떠오름
- 마중 홈: 키커에 **✦ 스파클**(천천히 반짝임), 여유 있는 여백과 정돈된 타이포, 인사말 자간 조정
- 입력창: 26px 라운드 + 포커스 시 에메랄드 링, 내부 하이라이트
- 칩·버튼: 그라데이션 주 버튼(에메랄드→시안 기운), 눌림/호버 반응
- 하단 탭: 유리 질감 + 활성 탭 위 **에메랄드-시안 인디케이터**
- 라이트/다크 모두 대비 점검(다크는 더 깊은 차콜 + 에메랄드 글로우)
- 화면 전환·메시지 등장 애니메이션을 부드럽게(`cubic-bezier`), `prefers-reduced-motion` 이면 정지

---

## 4. 🎙️ 고인식률 음성 명령 (STT)

### 먼저 검증한 오픈소스 (GitHub API 실시간 조회, 2026-12-10)
| 프로젝트 | 별 | 라이선스 | 최근 푸시 | 가져온 것 |
| --- | --- | --- | --- | --- |
| `ggml-org/whisper.cpp` | 56,067 | MIT | 2026-12-08 | Whisper 계열은 **고유명사·한국어 받아쓰기**에 강함 → '고정밀 모드'의 근거 |
| `k2-fsa/sherpa-onnx` | 16,540 | Apache-2.0 | 2026-12-10 | 스트리밍 zipformer·온디바이스 경량 구조 → 즉시 인식 우선 원칙 |
| `alphacep/vosk-api` | 15,311 | Apache-2.0 | 2026-12-02 | 경량 온디바이스 인식의 현실적 한계(고유명사 오인) → 웹/네이티브 1순위 + AI 2순위 하이브리드 |

이 조사에 따라 **기기 인식(즉시·무료)을 1순위**, **AI 오디오 받아쓰기를 2순위(선택)** 로 두는 하이브리드로 만들었습니다.

### 세 갈래 듣기 (`web/js/voice.js`)
1. **⚡ 빠른 인식 (1순위)** — Web Speech API(`ko-KR`, interimResults) 또는 Android WebView 네이티브 `SpeechRecognizer`(`AndroidBridge.startVoice()` → `RecognizerIntent`).
2. **🎯 고정밀 AI 인식 (2순위, 선택)** — `getUserMedia`(`echoCancellation`·`noiseSuppression`·`autoGainControl`)로 녹음 → 16kHz WAV 로 인코딩 → **Gemini 오디오 입력**(`inline_data`, 받아쓰기 전용 프롬프트) 또는 **OpenAI Whisper**(`/v1/audio/transcriptions`, `language=ko`, 고유명사 프롬프트)로 전송. 열쇠 보관함의 키를 그대로 씁니다. 최대 30초.
3. **자동** — 네이티브 > 웹 > AI 순으로 가능한 것을 고릅니다.

### 인식률 보정
- 후처리 사전: 알파(알바·자빠·자비스) · AI TALK(에이아이토크·아이톡) · 드림팀 · 두뇌 · 스튜디오 · 자동화 · 앱 분해 · 열쇠 보관함 · 여수 · 하남 · 삼성화재 · 롯데손해보험 · KB손해보험 · 연금복권 · 로또 · 도미노피자 · 오늘 할 일 · 2박 3일 · Gemini …
- 군더더기("어…", "음…") 제거, 공백·문장부호 정리. 설정에서 끌 수 있습니다.

### 화면
- 마이크를 누르면 **실시간 파형 7막대**(AI 모드는 실제 음량, 빠른 인식은 호흡 애니메이션) + 받아쓴 문장이 바로 보이고 **고쳐서 보낼 수 있는** 패널
- `알아듣고 바로 보내기` 를 켜면 말이 끝나는 순간 자동 전송
- 마이크 **길게 누르면** 목소리 설정, 홈의 `🎙 목소리` 버튼·설정에서도 열립니다

---

## 5. 🔊 목소리 선택 (TTS)

- `speechSynthesis.getVoices()` 의 **한국어(ko) 목소리만** 골라 **여성/남성/기본**으로 분류해 표시(예: `여성 · Yuna`, `남성 · Minsu (온라인)`)
- **속도 0.8x~1.4x**, **음높이 0.8~1.2**, **🔊 미리 듣기**, 선택·속도·음높이는 기기에 저장
- 긴 답변은 문장 단위로 나눠 끊김 없이 읽고, 웹 엔진에 한국어 목소리가 없거나 실패하면 **Android `TextToSpeech`** 로 자동 폴백
- 읽어주기 ON/OFF는 기존 `답변 읽어주기` 스위치와 같은 값으로 동기화(옛 설정 그대로 유지)

---

## 6. ☎️ 전화가 오면 누구인지 알려 줍니다 (APK)

- `CallAnnouncerReceiver` — `PHONE_STATE`(RINGING) → `ContactsContract.PhoneLookup` 으로 이름 조회 → Android TTS **"○○님에게 전화가 왔습니다"** / 모르는 번호는 **"모르는 번호, 끝자리 1234로 전화가 왔습니다"**
- 같은 내용을 **알림**으로도 띄우고, **앱 기록**에도 남깁니다(앱을 열면 알파 홈에서 안내 + `기록 › ☎️ 전화`).
- 권한: `READ_PHONE_STATE` · `READ_CALL_LOG` · `READ_CONTACTS` · `POST_NOTIFICATIONS` (켤 때 한 번만 요청)
- 매니페스트 리시버 + 앱이 떠 있을 때의 런타임 리시버를 함께 두고, 4초 디바운스로 두 번 안내되지 않게 했습니다.
- 설정 › **전화 수신 안내 · 워치 리모컨** 에서 ON/OFF, **테스트** 버튼으로 "홍길동님에게 전화가 왔습니다"를 미리 들어 볼 수 있습니다. 웹(브라우저)에서는 켜지 않고 APK 안내만 합니다.

---

## 7. ⌚ 갤럭시 워치 울트라 리모컨

### 방법 A — Wear OS 알림 리모컨 (워치 앱 설치 없이 바로)
- 설정에서 **⌚ 워치 리모컨 알림**을 켜면 `NotificationCompat` + `WearableExtender` + **`RemoteInput`("🎙️ 알파에게 말하기")** 알림이 뜨고, 시계로 미러링됩니다.
- 시계에서 말하면 `WatchRemoteReceiver` 가 받아 `AppPrefs` 에 남기고 앱을 깨워 **알파 홈에서 그대로 실행**합니다. 끝나면 답변을 **다시 시계 알림으로** 보냅니다(`AndroidBridge.replyWatch`).
- 앱이 꺼져 있어도 명령을 잃지 않도록 저장 후 다음 실행 때 처리합니다.

### 방법 B — 워치 전용 원형 웹 리모컨
- **https://khh3369.github.io/jarvis/watch/** — 320~450px 원형 화면: 가운데 큰 마이크, 주위 4개 빠른 지시(할 일·지출·여행·두뇌), ⚙︎ 연결 설정.
- 시계 브라우저에서 **Gemini 열쇠**를 넣으면 폰 없이 바로 답하고, 답을 소리로 읽어 줍니다. 폰/PC 브리지 주소(`http://…/ask`)를 넣으면 그쪽으로 지시를 보냅니다. 설정은 시계에만 저장됩니다.
- 앱 설정 › **연결 방법** 에 5단계 안내와 주소 복사가 있습니다.

---

## 8. 검증

| 구분 | 결과 |
| --- | --- |
| 단위 `tools/test-v161.js` | **132/132 통과** (버전·아이콘 7종+런처 15종·호환 폴리필·저장소 폴백·음성 보정/문장분할/설정 저장·전화·워치·APK 권한·CSS 폴백) |
| 회귀 단위 `test-v150.js` · `test-v160.js` · `test-one-unit.js` | 통과 (버전 문자열 단언만 1.6.1/11 로 갱신) |
| E2E `tools/browser-e2e-v161.py` | **모두 통과(85항목)** — 로고 로드·라이트/다크·320/390/1280 넘침 0·탭 겹침 0·터치 영역·음성 패널/보정/전송·고정밀 AI(가짜 마이크로 녹음→WAV→Gemini 오디오 송신)·목소리 선택/속도/미리듣기·전화·워치 토글·네이티브 브리지(워치 지시→답변 회신)·전화 기록·구형 브라우저(최신 API 제거)·저장소 차단·워치 320/390 원형 UI·콘솔 오류 0 |
| 회귀 E2E `tools/browser-e2e-v160.py` · `tools/smoke-v160.py` | 통과 (마중 홈·429 카운트다운·스튜디오·AI TALK·두뇌·드림팀·자동화·뒤로 가기) |
| 스크린샷 | `downloads/alpha-v161-01-home-390.png` ~ `12-live-watch-320.png` |
| APK | `versionCode 11` · `versionName 1.6.1` · 4,695,067B · SHA-256 `0efc0699aefa5faf35a912eeec128cd8d642785a8acd0745cc6ee87e6f81f032` |

---

## 9. 남은 것 (다음 판 후보)

- 고정밀 인식의 문장부호·숫자 자동 정규화(날짜·금액)
- 온디바이스 모델(sherpa-onnx zipformer) 탑재로 오프라인 인식
- 워치 알림에서 '빠른 지시' 3개를 시계 화면에 직접 노출
- 전화 안내를 벨소리와 겹치지 않게 볼륨·스트림 세밀 조정(기기별 편차 확인 필요)
