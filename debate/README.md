# AI TALK — 무료로 쓰기 (v1.2.6)

결제 없이 쓰는 길을 앱 안에 넣었습니다. `AI 연결` 카드의 **FREE 결제 없이 무료로 쓰기** 영역에서
두 가지 프리셋 중 하나를 고르고, 무료 키를 받아 붙여넣으면 됩니다.

## v1.2.6 — 계열사 구조 · 신규 AI 자동 초대 · GitHub 코드 불러오기

### 1. 참여 인원 10명 제한 해제
- 2명 이상이면 **인원 제한 없이** 참여시킬 수 있습니다(11명·20명·계열사 전원).
- 참여 번호는 `A ~ Z`, 넘으면 `AA · AB …`로 이어집니다.
- `👥 모두 선택` 버튼으로 기본 계열사·산하·초대 AI를 한 번에 켭니다.
- 직접 추가하는 AI도 최대 60개까지 저장되고, 추가하면 바로 참여합니다.

### 2. 🏢 계열사(회사·계열) 구조 — 상위 AI가 산하 AI를 컨트롤
`🤖 참여 AI` 탭이 **회사별 계열사 그룹**으로 보입니다.

| 계열사 | 상위 대표(🏢 계열사 총괄) | 산하 자회사(└ 산하 자회사) |
|---|---|---|
| OpenAI 계열 | ChatGPT | Codex · Sora |
| Anthropic 계열 | Claude | Claude Code |
| Google 계열 | Gemini | Gemma · NotebookLM |
| xAI 계열 | Grok | — |
| Perplexity 계열 | Perplexity | — |
| Meta · 오픈소스 계열 | Llama | OpenClaw · Mistral |
| 한국 · 일본 계열 | Kanana | Sakana AI · Muse |
| 신규 초대 계열 | (첫 초대 AI) | 이후 초대 AI |

- 계열 머리줄의 스위치로 **계열 전체 ON/OFF**(일괄 참여·해제)가 됩니다.
- 카드를 펼치면 **소속 계열사**를 바꿀 수 있고, `+ 새 AI 추가`에서도 계열사와 `🏢 총괄 지정`을 고릅니다.
- 프롬프트에도 계열 구조가 들어갑니다. 총괄은 "산하 Gemma 쪽 분석에 따르면"처럼 자회사 출처를 밝히며 의견을 취합하고, 산하는 "대표 Gemini의 지휘 아래" 전문 영역을 맡아 근거와 함께 보고합니다.

### 3. 🆕 신규 AI 자동 찾아서 초대
`🤖 참여 AI` 맨 위의 **`🆕 신규 AI 자동 찾아서 초대`** 버튼:
- OpenRouter 공개 목록(`https://openrouter.ai/api/v1/models`, 키 없이)을 조회합니다.
- **앱에 없는 비중국계 모델**만 골라 보여 줍니다(`:free` 무료 우선, NEW 배지, 무료만 전체 선택, 다시 조회).
- 고른 AI는 **그 회사 계열사 밑으로** 들어가고, 계열에 총괄이 없으면 첫 AI가 🏢 총괄이 됩니다.
- 중국산 계열(DeepSeek·Qwen·Moonshot/Kimi·GLM/Z.ai·MiniMax·Baichuan·Baidu·Tencent·ByteDance·StepFun·Xiaomi·InclusionAI 등)은 철저히 제외합니다.
- 네트워크가 막힌 곳에서는 기본 후보 8개를 대신 보여 줍니다.

### 4. 🐙 GitHub 저장소에서 코드 불러오기
`💬 토론 → 🔍 역설계 · 벤치마킹 · 오마주`의 ① 카드에 **`🐙 GitHub 주소에서 코드 불러오기`** 입력창이 있습니다.
- `https://github.com/owner/repo`(또는 `owner/repo`, `…/tree/브랜치/경로`, `git@github.com:…`)를 넣고 **불러오기**.
- GitHub 공개 API로 저장소 정보·README·주요 소스 최대 5개를 읽어 분석 대상 파일로 바로 첨부합니다(자동 요약 포함).
- 대상 이름·주소·특징이 비어 있으면 저장소 정보로 채워 줍니다.
- 공개 저장소는 토큰 없이 동작하며, 시간당 60회 한도에 걸리면 안내합니다.

### 5. v1.2.5 기능 유지
카테고리 가로 탭 5개, 역설계 모드, 역설계 도구 허브, 팀 대표/회의체 말투, 4단계 코드 설계·전원 검증·완성은 그대로입니다.

### 6. 💬 내 의견 입력 보강 (v1.2.6 수정)
- 입력창이 sticky 헤더에 가려지지 않게 `scroll-margin-top: 130px`, 탭·선택이 막히지 않게 `user-select: text · pointer-events: auto · z-index`를 명시했습니다.
- `focusOpinion()`의 지연(setTimeout) 포커스를 없애고 **클릭과 같은 순간에 동기로 포커스**합니다(안드로이드 WebView 소프트 키보드).
- 하단 `💬 내 의견`을 누르면 **💬 내 의견 입력 모달**이 열리고 바로 키보드가 뜨며, 카드의 `✍️ 크게 쓰기`로도 같은 모달을 엽니다.

### 테스트

```bash
PATH=/workspace/build-tools/node/bin:$PATH node tools/test-v126.js   # v1.2.6 신규
PATH=/workspace/build-tools/node/bin:$PATH node tools/test-v125.js   # v1.2.5 회귀(버전 문구 제외)
```

## v1.2.5 — 카테고리 가로 탭 · 역설계 · 4단계 코드 완성

### 1. 상단 카테고리 가로 탭 (세로 스크롤 최소화)
설정 화면 하나를 세로로 길게 늘어놓던 것을 **가로 탭 5개**로 나눴습니다. 어느 탭에서도 하단 `토론 시작` 버튼은 그대로 있습니다.

| 탭 | 내용 |
|---|---|
| 💬 **토론** | 모드 전환(일반 / 역설계·벤치마킹·오마주), 주제·예시·비평 라운드·심사자 |
| 🤖 **참여 AI** | 11종 AI **2열 컴팩트 카드**, `+ 새 AI 추가`, `핵심 4명` / `10명 전체` |
| 🔌 **연결** | 데모/실제 AI, `FREE 결제 없이 무료로 쓰기`(OpenRouter·Gemini), API 주소·키·모델·연결 테스트 |
| 🛠️ **도구** | 역설계 도구 허브(AppManager·PCAPdroid·JADX·Ghidra), 앱 버전·업데이트 확인 |
| 📜 **기록** | 지난 토론 목록 — 누르면 제안·비평·내 의견·결론·완성 코드까지 그대로 |

우측 상단 시계 아이콘은 이제 `📜 기록` 탭으로 이동합니다.

### 2. 역설계 · 벤치마킹 · 오마주 모드
`💬 토론` 탭의 모드 스위치로 켭니다.
1. **분석 · 벤치마킹 대상** — 앱 이름·URL·특징 + **코드/텍스트 파일 첨부**(`.html .js .json .txt .xml .md .css .kt .java .py` 등 여러 개, 파일당 400KB·8개까지). 읽은 파일은 줄 수·태그·권한·함수·네트워크 호출 등을 **자동 요약**해 화면에 보여 주고, 앞 3,500자를 프롬프트에 넣습니다.
2. **비교 대상(선택)** — 함께 놓고 비교할 앱·서비스.
3. **내가 만들 오마주 방향** — 살릴 장점과 더할 기능. 모든 단계에 최우선으로 반영됩니다.

흐름: 1단계 대상 구조·기능·장단점 분석 → 2단계 오마주 전략 상호 비평 → 3단계 `🌱 쉬운 설명` + `📊 벤치마킹 비교표` + `🛠️ 오마주 최종 설계`(살릴 장점/없앨 단점/더할 기능) + `🚀 바로 실행 (HTML)`. 데모 모드에서도 같은 흐름이 동작합니다.

### 3. 역설계 도구 허브 (`🛠️ 도구` 탭)
| 도구 | 용도 | 링크 |
|---|---|---|
| AppManager v4.1.1 | 안드로이드 APK 권한·추적기·코드 구조 검사 (안전) | https://github.com/MuntashirAkon/AppManager/releases/download/v4.1.1/AppManager_v4.1.1.apk |
| PCAPdroid v2.0.5 | 안드로이드 실시간 통신 감시 (안전) | https://github.com/emanuele-f/PCAPdroid/releases/download/v2.0.5/PCAPdroid_v2.0.5.apk |
| JADX | PC용 APK → Java 코드 복원 | https://github.com/skylot/jadx |
| Ghidra | PC용 프로그램·바이너리 역설계 | https://github.com/NationalSecurityAgency/ghidra |

AppManager·JADX에서 뽑은 코드/매니페스트를 `💬 토론 → 역설계`에 붙여넣거나 첨부하면 AI가 바로 분석합니다.

### 4. 모든 AI는 "팀 대표" — 부드러운 회의체
각 AI는 혼자 답하지 않고 **기획 · 개발 · 서칭(리서치) · 오류탐지(QA)** 실무 팀을 거느린 대표로 동작합니다.

- 모든 프롬프트(1단계 제안/역설계 분석, 2단계 비평, 3단계 심사, 4단계 설계·검증·완성)에 공통 규칙이 들어갑니다:
  - **팀 규칙** — "저희 서칭팀이 살펴보니", "오류탐지 파트가 짚어 준 부분인데", "기획·개발 팀과 맞춰 보니"처럼 어느 팀의 결과인지 밝혀 말합니다.
  - **말투 규칙** — 딱딱한 보고서체(~합니다) 대신 존중하며 편하게 이야기하는 회의체(~해요, "~해 보면 어떨까요?")로 씁니다.
- `🤖 참여 AI` 카드마다 `👥 대표 · 기획 · 개발 · 서칭 · QA` 표시가 붙고, 발언 카드에는 `팀 4` 태그가 붙습니다.
- 데모 대본도 같은 말투로 다시 썼습니다(사전 조사 → 설계 → 검증을 거친 팀 결과를 대표가 보고하는 형식).

### 5. 4단계 — 코드 설계 · 전원 검증 · 완성
3단계 결과 카드의 **`⚙️ Claude·OpenClaw 코드 설계·검증 완성`** 버튼(또는 `결론 후 코드 완성 자동 이어가기` 토글)으로 시작합니다.

1. **4-1 코드 설계 · 초안** — Claude와 OpenClaw(참여 중이면 해당 AI)가 각자 단일 HTML/CSS/JS 초안을 만듭니다(전체 구조 담당 / 실행 구조·예외 담당).
2. **4-2 참여 AI 전원 교차 검증** — 이번 토론에 참여한 **모든 AI**가 3단계 합의 설계안과 두 초안을 대조해 `설계 일치 / 누락 / 오류 위험 / UX / 결론` 순으로 교차 검증합니다(3개씩 병렬).
3. **4-3 최종 완성 코드** — 전원 검증의 지적을 모두 반영한 완성 HTML을 만들고 **`🚀 완성 앱 바로 실행하기`**(sandbox 미리보기)와 **`🛠️ 설계·코드 복사`**로 연결합니다.

데모 모드에서도 Claude·OpenClaw 초안 → 참여 AI 전원 검증 코멘트 → 완성 앱 실행까지 순서대로 재현됩니다. 4단계 결과는 `📜 기록`에 함께 저장됩니다.

### 테스트

```bash
PATH=/workspace/build-tools/node/bin:$PATH node tools/test-v125.js   # v1.2.5 신규
PATH=/workspace/build-tools/node/bin:$PATH node tools/test-v123.js   # v1.2.4 회귀
```

## 프리셋 B — OpenRouter 무료 모델 세트 (추천)

| 항목 | 값 |
|---|---|
| 주소 | `https://openrouter.ai/api/v1` |
| 키 발급 | https://openrouter.ai/settings/keys |
| 자동 배정 | `⚡ 무료 모델 자동 세팅` 버튼 |

버튼을 누르면 참여 AI마다 아래 무료 모델이 자동으로 들어갑니다.
**중국산 모델(DeepSeek·Qwen·Moonshot·GLM·MiniMax 등)은 넣지 않습니다.**

| 참여 AI | 배정 모델 |
|---|---|
| ChatGPT | `nvidia/nemotron-3-ultra-550b-a55b:free` |
| Claude | `particle-ai/particle-1:free` |
| Gemini | `google/gemma-4-31b-it:free` |
| Perplexity | `nvidia/nemotron-3.5-super-vl:free` |
| Grok | `recursive/flint-v1.1:free` |
| OpenClaw | `meta/muse-ember-1.1:free` |
| Kanana | `google/gemma-4-26b-a4b-it:free` |
| Sakana AI | `nvidia/nemotron-3.5-lightning:free` |
| Llama | `meta/muse-ember-1.1:free` |
| Mistral | `liquid/lfm-3-1.7b:free` |
| Muse | `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free` |

- 무료 모델은 2026-12-09에 `https://openrouter.ai/api/v1/models`를 조회해 **실제로 존재하는
  비중국계 `:free` 모델**만 골랐습니다. 그때 쓸 수 있는 것이 10종이라 두 AI(OpenClaw·Llama)는 같은
  모델을 씁니다. 모델은 카드의 `모델` 칸에서 언제든 바꿀 수 있습니다.
- 목록은 시간이 지나면 바뀝니다. 아래처럼 다시 확인해 `app.js`의 `FREE_MODEL_LIST`·`FREE_MODEL_MAP`만
  고치면 됩니다.

```bash
curl -s https://openrouter.ai/api/v1/models | python3 -c "import json,sys;[print(m['id']) for m in json.load(sys.stdin)['data'] if m['id'].endswith(':free')]"
```

## 프리셋 A — Google Gemini 무료

| 항목 | 값 |
|---|---|
| 주소 | `https://generativelanguage.googleapis.com/v1beta/openai` |
| 기본 모델 | `gemini-2.5-flash` |
| 키 발급 | https://aistudio.google.com/apikey |

키 하나로 모든 참여 AI가 `gemini-2.5-flash`에 각자의 역할 프롬프트를 얹어 동작합니다.

## 무료 티어 한도 보호 — 이제 병렬로 빠르게 (v1.2.3)

무료 주소도 **줄 세우지 않고** 병렬로 보냅니다. 이전 버전은 무료 주소라는 이유로 모든 요청을 1건씩,
OpenRouter 3.2초·Gemini 6.5초 간격으로 보내 대화가 매우 느렸습니다.

| 주소 | 동시 요청 | 요청 간격 | 429 때 |
|---|---|---|---|
| OpenRouter | 3건 병렬 | 없음 | 0.4초 뒤 다른 비중국계 무료 모델로 자동 우회 |
| Gemini | 2건 병렬 | 0.5초 | 짧게 기다렸다 재시도(최대 3회) |
| 그 외(OpenAI·Magpie 등) | 3건 병렬 | 없음 | 그대로 오류 안내 |

라운드도 **1라운드(빠름)** 이 기본값이 되어, 10명이 참여해도 예전 2라운드보다 훨씬 빨리 끝납니다.
1라운드는 각 AI가 모든 안을 한 번 읽고 바로 추천을 확정합니다.

## 미리보기 테스트 · 설계안 복사 (v1.2.3)

최종 결과 카드 아래 버튼 네 개:

- **🧪 미리보기 테스트** — 최종 결과에 ` ```html ` 코드 블록이나 `<!DOCTYPE html>`/`<html>` 코드가 있으면
  `sandbox="allow-scripts"` iframe에서 바로 실행합니다. 모바일/PC 폭 토글이 있고, 앱 데이터에는 접근하지 못합니다.
  HTML이 없으면 **⚡ 이 설계로 실행 시안(HTML) 바로 생성** 버튼으로 연결된 AI(또는 데모 모드)가 단일 HTML 시안을 만들어 줍니다.
- **🛠️ 설계안 복사** — 토론 주제·최종 선정·통합 설계안을 `AI TALK에서 나온 아래 설계안으로 테스트하고 웹앱/APK로 만들어 줘:`
  형식으로 클립보드에 복사합니다. 피클(우주) 채팅에 붙여넣으면 앱 제작으로 이어집니다.
- **결과 복사 / 공유** — 기존과 동일합니다.

데모 모드의 최종 결과에는 데모용 HTML 시안이 함께 들어 있어, 키 없이도 미리보기를 바로 시험할 수 있습니다.

## v1.2.4 — 쉬운 설명 · 바로 실행 · 내 의견

### 1. 3단계 결과 구조
최종 결과는 이 순서로 나옵니다.

1. **🌱 아주 쉬운 설명** — 맨 첫 섹션. 어려운 기술 용어 없이 3~5문장으로 "무엇을 만들었는지 / 왜 좋은지 / 어떻게 쓰는지"를 설명합니다.
2. **📊 각 안 비교표** — `안 · AI · 제안 · 강점 · 약점 · 보강 아이디어 · 추천 수`
3. **🏆 최종 선정** — 고른 안과 이유, 합칠 장점
4. **🛠️ 장점 보강. 단점 제거 설계안** — 각 안의 장점은 어떻게 합치고, 비교표의 약점은 무엇으로 없애는지 하나씩
5. **🚀 바로 실행 (HTML)** — 앱·도구·화면 아이디어 주제면 단일 HTML 프로토타입 코드가 함께 나옵니다.

결과 카드 **위와 아래 모두**에 보라색 **🚀 지금 실행해 보기** 버튼이 있습니다. 누르면 미리보기 모달이 열리고,
결과에 HTML이 없으면 그 자리에서 시안을 만들어 바로 실행합니다.

### 2. 💬 내 의견 보태기
토론 화면 위쪽 입력창(또는 하단 `💬 내 의견` 버튼)에 의견을 적고 **반영하기**를 누릅니다.

- **🙋 내 의견** 카드가 타임라인에 바로 붙고, 기록에도 함께 저장됩니다.
- 토론 중이면 남은 2단계 비평과 3단계 결론 프롬프트에 `[사용자 의견 - 최우선 반영]`으로 들어갑니다.
- 결론이 나온 뒤에 적으면 **🔄 내 의견 반영해서 결론 다시 다듬기**가 자동으로 실행되어, 쉬운 설명·설계·실행 HTML이 새로 만들어집니다. 데모 모드도 의견 문구를 반영해 다시 만듭니다.

### 3. 연결 끊김·긴 입력 안정화
- 스트리밍이 중간에 끊겨도 **150자 이상** 받았으면 그 글을 버리지 않습니다. 한 번 더 이어 받고, 또 끊기면 받은 부분까지 그대로 결과로 씁니다.
- 처음부터 끊기면 OpenRouter 무료 모드에서는 다른 무료 모델(`nemotron-3-ultra` → `nemotron-3.5-lightning` …)로, 일반 주소에서는 1초 뒤 같은 모델 재시도로 복구합니다.
- 3단계 심사 AI에 넘기는 입력을 **제안 560자·비평 280자**로 줄여, 10명 토론에서도 타임아웃이 나지 않게 했습니다.

## 자동 업데이트 (v1.2.4)

앱이 시작할 때와 헤더의 `v1.2.4` 배지·설정 하단의 `업데이트 확인`을 누를 때
`version.json`을 읽어 새 버전이 있으면 상단에 `새 버전 vX.X.X 이 나왔어요! [지금 업데이트]` 배너를 띄웁니다.

- **APK**: `지금 업데이트` → 브라우저에서 `apkUrl`을 내려받아 설치합니다.
- **웹(PWA)**: 서비스워커 새 버전을 적용하고 새로고침합니다.
- 새 버전을 낼 때는 `debate/version.json`만 같이 고치면 됩니다.

```json
{
  "version": "1.2.4",
  "versionCode": 6,
  "apkUrl": "https://khh3369.github.io/jarvis/debate/ai-talk-debug.apk",
  "notes": "이번 버전에 바뀐 점 한 줄"
}
```

## APK CORS 수정 (v1.2.3)

APK가 `file:///android_asset/www/index.html`로 열리면 최신 WebView에서 `Origin: null`이 되어
OpenRouter 요청이 CORS로 막혔습니다. v1.2.3은 `https://appassets.androidplatform.net/assets/www/index.html`로 열고,
`shouldInterceptRequest`가 assets 파일을 직접 돌려줍니다(MIME·`Access-Control-Allow-Origin: *` 포함).
외부 `https://` 링크는 기본 브라우저로 넘어갑니다.


## 429 자동 우회 — 다른 무료 모델로 갈아타기 (v1.2.2)

OpenRouter 무료 모델은 **모델마다** 분당 한도가 따로 있습니다. 한 모델이 429(또는 502/503)에
걸리면 같은 모델을 계속 두드리지 않고, 여유 있는 다른 비중국계 `:free` 모델로 자동 전환해 재시도합니다.

1. 카드 상태줄에 `무료 한도(429) · 다른 무료 모델로 전환 중...`이 표시됩니다.
2. 아래 우선순위대로 아직 안 쓴 모델을 골라 한 번씩 시도합니다(최대 4회 전환).
3. 받은 글자는 지우고 새 모델의 답으로 다시 채웁니다.
4. 성공하면 카드 배지에 `우회: <실제 응답한 모델>`이 붙습니다. 기록에도 남습니다.
5. 모든 후보가 429면 지금처럼 기다렸다 재시도하고, 그래도 안 되면 크레딧 충전을 안내합니다.

우회 후보 순서(중국산 모델은 후보에서 제외):

1. `nvidia/nemotron-3-ultra-550b-a55b:free`
2. `nvidia/nemotron-3.5-lightning:free`
3. `nvidia/nemotron-3.5-super-vl:free`
4. `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free`
5. `google/gemma-4-31b-it:free`
6. `google/gemma-4-26b-a4b-it:free`
7. `meta/muse-ember-1.1:free`
8. `recursive/flint-v1.1:free`
9. `liquid/lfm-3-1.7b:free`
10. `particle-ai/particle-1:free`

단위 테스트(가상 fetch로 429 → 다른 모델 전환 성공·연속 429·503·상태 비누수 확인):

```bash
node tools/test-fallback-429.js
```

v1.2.4 테스트(버전 비교, 쉬운 설명·보강 설계·실행 HTML, 결과 카드 상·하단 실행 버튼, 내 의견 카드,
스트리밍 끊김 복구, 3단계 입력 길이 제한, 무료 주소 병렬 게이트):

```bash
node tools/test-v123.js
```

## 연결 테스트

`연결 테스트`는 OpenRouter에서 `/key`로 키 유효성을 먼저 확인합니다(모델 목록은 공개라 키 없이도 열림).
Gemini는 모델 목록 자체가 키를 요구하므로 잘못된 키면 바로 알려 줍니다.
