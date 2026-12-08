# AI TALK — 무료로 쓰기 (v1.2.3)

결제 없이 쓰는 길을 앱 안에 넣었습니다. `AI 연결` 카드의 **FREE 결제 없이 무료로 쓰기** 영역에서
두 가지 프리셋 중 하나를 고르고, 무료 키를 받아 붙여넣으면 됩니다.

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

## 자동 업데이트 (v1.2.3)

앱이 시작할 때와 헤더의 `v1.2.3` 배지·설정 하단의 `업데이트 확인`을 누를 때
`version.json`을 읽어 새 버전이 있으면 상단에 `새 버전 vX.X.X 이 나왔어요! [지금 업데이트]` 배너를 띄웁니다.

- **APK**: `지금 업데이트` → 브라우저에서 `apkUrl`을 내려받아 설치합니다.
- **웹(PWA)**: 서비스워커 새 버전을 적용하고 새로고침합니다.
- 새 버전을 낼 때는 `debate/version.json`만 같이 고치면 됩니다.

```json
{
  "version": "1.2.3",
  "versionCode": 5,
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

v1.2.3 테스트(버전 비교, HTML 실행 코드 추출, 설계안 복사 형식, 데모 시안, 무료 주소 병렬 게이트):

```bash
node tools/test-v123.js
```

## 연결 테스트

`연결 테스트`는 OpenRouter에서 `/key`로 키 유효성을 먼저 확인합니다(모델 목록은 공개라 키 없이도 열림).
Gemini는 모델 목록 자체가 키를 요구하므로 잘못된 키면 바로 알려 줍니다.
