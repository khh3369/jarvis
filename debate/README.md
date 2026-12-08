# AI TALK — 무료로 쓰기 (v1.2.2)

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

## 무료 티어 한도 보호

무료 주소(OpenRouter·Gemini)를 쓰면 앱이 **요청을 한 번에 하나씩, 간격을 두고** 보냅니다.

| 주소 | 요청 간격 | 429·혼잡 시 재시도 |
|---|---|---|
| OpenRouter | 3.2초 (분당 약 18회) | 최대 4회, `Retry-After` 존중 |
| Gemini | 6.5초 (분당 약 9회) | 최대 3회 |

한도(HTTP 429)에 걸리면 카드에 `무료 한도 걸림 · N초 뒤 재시도`가 뜨고, 기다렸다 다시 보냅니다.
그래도 안 되면 "1~2분 뒤 다시 시도하거나 크레딧 1회 충전" 안내가 나옵니다.
요청은 3개 병렬이지만 무료 주소에서는 줄을 세우므로 실제로는 순서대로 나갑니다.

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

## 연결 테스트

`연결 테스트`는 OpenRouter에서 `/key`로 키 유효성을 먼저 확인합니다(모델 목록은 공개라 키 없이도 열림).
Gemini는 모델 목록 자체가 키를 요구하므로 잘못된 키면 바로 알려 줍니다.
