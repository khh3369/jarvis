# 알파 에이전트 v1.6.2 — ⚡ 공식 무료 AI 4대 무중단 릴레이 · 🚀 1분 키 마법사 · 👋 다국어 인사

- 배포: 2026-12-10
- 버전: `versionName 1.6.2` · `versionCode 12`
- 웹: https://khh3369.github.io/jarvis/web/ (루트 https://khh3369.github.io/jarvis/)
- 워치: https://khh3369.github.io/jarvis/watch/
- APK: https://khh3369.github.io/jarvis/jarvis-one-debug.apk
- 이전 판: [v1.6.1](release-notes-v1.6.1.md)

사용자 요청: *"안전하게 하자. 더 좋은 방법을 찾아봐. 불편하지 않게 지속적으로 쓸 방법을 찾고 프로그램을 만들 수 있으면 개발해줘."*
추가 요청: *"마중이라는 멘트는 없애주고 애플처럼 안녕하세요, hello 등이 나오게 해줘."*
그리고 *"코드는 수시로 오류 체크해주고 절단되지 않게 하고 시뮬 돌려서 자가점검해."*

> **기존 기능은 그대로입니다.** AI TALK · 스튜디오 · 두뇌 · 드림팀 · 자동화 허브 · 앱 분해 · 자율 엔진(Hermes Lite) · 실시간 상태 바 · 429 카운트다운 · 음성·전화·워치 모두 살아 있고, 그 위에 "끊기지 않는 무료 AI"를 얹었습니다.

---

## 0. 먼저 확인한 사실 — 계획서의 GitHub Models는 더 이상 없습니다

| 확인한 것 | 근거 | 결론 |
| --- | --- | --- |
| **GitHub Models 완전 종료** | GitHub 공식 변경로그 "GitHub Models is now retired" (**2026-07-30**) · docs.github.com/en/github-models "has been retired" | 계획서의 `models.inference.ai.azure.com`(그보다 앞서 폐기된 구 주소)·GPT-4o 무료 호출은 **지금은 불가능** → 넣지 않았습니다 |
| **Groq은 유효, 모델명은 변경** | Groq 공식 Rate Limits/Models · 2026-12-09 기준 무료 채팅 모델은 `openai/gpt-oss-120b`·`openai/gpt-oss-20b`·`qwen/qwen3.8-27b` (Llama 3.3 70B는 2026-08-16부터 유료 전용) · 2026-12-14부터 무료 한도 10 RPM·100 RPD | Groq은 넣되 **현재 무료 모델**로 |
| **네 번째 엔진 = SambaNova Cloud** | 공식 Rate limits: 카드 미등록 계정에 Free Tier(20 RPM·20 RPD·20만 토큰/일) · `gpt-oss-120b`·`gemma-4-31B-it` · OpenAI 호환 `https://api.sambanova.ai/v1` (2026-12-07 확인) | GitHub Models 자리를 SambaNova가 대신합니다 |
| Mistral 무료 API 종료(2026-11, 402) · Cerebras는 카드 필수 체험 크레딧 | 각 공식 문서 | 제외 |
| **Gemini 무료 모델 갱신** | 2026-12-01부터 `gemini-2.5-flash`→`gemini-3.5-flash-lite`, `gemini-2.5-pro`→`gemini-3.8-flash` 자동 라우팅, 2.0 계열 종료 | 무료 풀을 현재 모델로 교체 |

**그래서 이번 판의 무료 4대는 Gemini · Groq · SambaNova · OpenRouter 입니다.** (전부 공식, 카드 없이 무료)
GitHub 토큰(`ghp_…`/`github_pat_…`)을 붙여넣으면 "2026-07-30 종료 — 대신 Groq·SambaNova를 쓰세요"라고 그 자리에서 안내합니다.

---

## 1. ⚡ 4대 공식 무료 AI 엔진 (`core.js` · `engine.js` · `aibar.js` · `settings.js`)

| 엔진 | 주소 | 무료 키 | 무료 모델(기본) | 키 생김새 |
| --- | --- | --- | --- | --- |
| ✨ Gemini | `generativelanguage.googleapis.com/v1beta/openai` | Google AI Studio | 3.5 Flash-Lite / 3.8 Flash (풀: 3.6 Flash·Gemma 4) | `AIza…` |
| ⚡ Groq | `api.groq.com/openai/v1` | console.groq.com/keys (구글 로그인) | GPT-OSS 20B / GPT-OSS 120B (풀: Qwen 3.8 27B) | `gsk_…` |
| 🌊 SambaNova | `api.sambanova.ai/v1` | cloud.sambanova.ai/apis (카드 없음) | GPT-OSS 120B (풀: Gemma 4 31B) | UUID 형식 |
| 🌐 OpenRouter | `openrouter.ai/api/v1` | openrouter.ai/settings/keys | `:free` 무료 모델 다수 | `sk-or-…` |
| (기존) 챗GPT · 클로드 · 내 서버 | 그대로 | 그대로 | 그대로 | `sk-…` · `sk-ant-…` |

- 열쇠 보관함이 6칸 + 내 서버로 늘었고, 상단 상태 바는 **무료 4대를 항상** 보여 주며 유료·내 서버는 연결했을 때만 붙습니다.
- 키 접두어 자동 판별에 `gsk_`(Groq)와 UUID(SambaNova)를 추가했습니다.
- 스튜디오·드림팀·두뇌·AI TALK·자동화의 엔진 배치 순서도 `Gemini → Groq → SambaNova → OpenRouter → (유료) → 내 서버`로 맞췄습니다.

---

## 2. 🔁 무중단 자동 릴레이 (0.1초 스마트 우회)

- 한 엔진이 `429`(무료 한도)·`5xx`·키 거절로 막히면 **그 엔진의 카운트다운 타이머만 뒤에서 계속 돌리고**, 지금 요청은 다음 공식 무료 엔진으로 **즉시** 갈아타 답을 이어받습니다(엔진당 최대 2회 시도 후 넘김 — 모델별 한도도 한 번은 확인).
- 기다리는 시간은 사라졌습니다. 예전에는 한 엔진이 막히면 2.5~12초를 기다려 다시 시도했지만, 이제 **다른 엔진이 곧바로 답합니다.**
- 응답 카드 아래에 경로를 투명하게 표시합니다:
  `⚡ Gemini 한도(429) → Groq(GPT-OSS 20B)로 자동 우회 완료 · 2번 갈아탐`
  (알파 홈 · 스튜디오 · AI TALK 답변 말풍선 · 드림팀 단계)
- 상단 상태 바에는 그동안 `⏱️ 00:20 후 풀림`이 1초씩 줄어들고, 시간이 다 되면 자동으로 `접속됨`으로 돌아옵니다(기기 저장 유지).

---

## 3. 🚀 무료 열쇠 1분 세팅 마법사 (설정 › 열쇠 보관함 · 알파 홈)

1. **키 발급 페이지 바로 열기** — 4개 엔진마다 `키 받기 ↗` (APK는 Chrome으로, 웹은 새 탭). 로그인·발급 방법과 키 생김새를 한 줄로 안내.
2. **복사하고 돌아오면 자동 감지** — `navigator.clipboard.readText()`로 앱이 다시 보일 때(`visibilitychange`·focus) 클립보드를 확인해 **어떤 엔진의 키인지 스스로 판별**합니다.
3. **1탭 저장 + 즉시 연결 확인** — `저장하고 연결 확인`을 누르면 저장 → 기기에 실제 저장됐는지 확인 → 그 키로 실제 호출 1회 → `✓ 연결 정상 · 412ms · 모델명`까지 마법사 안에서 보여 줍니다.
4. **붙여넣기 폴백** — 클립보드 권한이 없는 브라우저/WebView에서도 `붙여넣기로 넣기` 칸으로 똑같이 됩니다.
5. GitHub 토큰을 넣으면 **종료 안내**(2026-07-30)로 막고 대안을 알려 줍니다.

진입점: 알파 홈의 `🚀 무료 열쇠 1분 세팅` 칩 · 설정 첫 화면 · 열쇠 보관함 머리 · 키가 없을 때 뜨는 안내 카드.

---

## 4. 👋 Apple식 다국어 인사 — '마중' 문구 제거

- `알파 · 마중` → **`✦ ALPHA`** 로 바꾸고, 코어 아래 큰 글씨가 **안녕하세요 → Hello → Bonjour → こんにちは → Hola → Ciao → Hallo → Olá** 순으로 3.2초마다 페이드(+) 이동으로 바뀝니다.
- 그 아래 작게 **`알파입니다 · 좋은 아침입니다`**(시간대 맞춤)가 표시됩니다.
- `prefers-reduced-motion` 이면 **'안녕하세요'로 고정**(애니메이션·전환 없음).
- 앱 타이틀·설명·매니페스트·더보기 탭 이름에서도 '마중'을 걷어냈습니다.

---

## 5. 검증 (자가 점검)

| 구분 | 결과 |
| --- | --- |
| 문법 검사 | `node --check` — `web/js/*.js` 24개 + `sw.js` 전부 통과(절단·구문 오류 0) |
| 단위 `tools/test-v162.js` | **121/121 통과** — 버전·빌드, 4대 엔진 정의/엔드포인트/모델, 키 판별 6종+종료 키, 저장·순서, **Gemini 429 → Groq 즉시 우회**, 3곳 연속 실패 → SambaNova, Gemini 모델 이전, 마법사·인사·CSS |
| 회귀 단위 | `test-v150` 111 · `test-v160` 69 · `test-v161` 132 · `test-one-unit` · `test-brain-unit` · `test-parts-unit` · `test-twin-unit` · `test-inspector-unit` · `test-dreamteam-unit` · `test-fallback-429` 모두 통과(버전 문자열 단언만 1.6.2/12로 갱신) |
| E2E `tools/browser-e2e-v162.py` | **모두 통과** — 390×844: 마중 0·인사 전환·동작 줄이기 고정 / 상태 바 4대 / 열쇠 6칸 / 마법사 4단계·클립보드 자동 감지·1탭 저장·연결 정상 / GitHub 종료 안내 / **Gemini 429 → Groq 우회 + 카드 경로 + 카운트다운 유지** / 320·390·1280 넘침 0·탭 겹침 0·터치 38px↑ / 마법사 320px 넘침 0 / 다크 / 구형 브라우저·저장소 차단 / 콘솔 오류 0 |
| 회귀 E2E | `browser-e2e-v161.py` · `browser-e2e-v160.py` · `smoke-v160.py` 통과 |
| 라이브 스모크 `tools/check-live-v162.py` | **통과** — 배포된 https://khh3369.github.io/jarvis/web/ 에서 버전 1.6.2 · '마중' 0 · 다국어 인사 · 무료 4대 · 마법사 4단계 · 넘침 0 · 콘솔 오류 0 |
| 스크린샷 | `downloads/alpha-v162-01-home-390.png` ~ `12-old-browser-360.png` |
| APK | `versionCode 12` · `versionName 1.6.2` · **4,679,187B** · SHA-256 `eeae4bc0bbc79d0332f7ce8fe0287932274712a54726b31bca96c656601141fa` |

---

## 6. 남은 것 (다음 판 후보)

- 두 엔진 모두 429일 때의 "자동 재시도 예약"을 엔진별로 나눠 표시
- Groq 2026-12-14 한도 축소(10 RPM·100 RPD)에 맞춘 엔진 우선순위 자동 조정
- 마법사에서 워치 리모컨용 Gemini 키까지 한 번에
- SambaNova 일일 20회 한도를 고려한 "보조 엔진" 자동 표시
