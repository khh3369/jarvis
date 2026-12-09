# 1인 AI 드림팀 (Dream Team) v1.0.0

인스타그램 **@ai_margin_(노마드마진)** 카드뉴스 8장 *「클로드 팀장 하나 두고 GPT·제미나이 부리는 법」* 을 실제로 쓰는 앱으로 만든 것입니다.
주제 하나만 넣으면 **제미나이 조사 → 클로드 초안 → 챗GPT 검수·이미지 → 클로드 최종 합본** 4단계가 바통 터치로 이어집니다.

| | 주소 |
|---|---|
| 웹앱(PWA) | https://khh3369.github.io/jarvis/dreamteam/ |
| APK | https://khh3369.github.io/jarvis/dreamteam/dreamteam-debug.apk |
| 패키지 | `com.khh3369.dreamteam` · 앱 이름 `1인 AI 드림팀` · versionName `1.0.0` |
| 저장소 경로 | `khh3369/jarvis` → `dreamteam/` (기존 `debate/`는 손대지 않음) |

## 무엇이 들어 있나

1. **🚀 드림팀 실행** — 주제·유튜브 링크·참고 초안을 넣고 4단계 실행.
   - 단계마다 **바통 문장**을 직접 고치고 다음 AI에게 넘길 수 있습니다(수정 → 다음 단계).
   - **한 단계씩 확인**하며 넘기거나, **4단계 자동 진행**.
   - 결과 직접 수정, 복사, **웹 챗으로 넘기기**(프롬프트 복사 → Claude/ChatGPT/Gemini 열기 → 답변 붙여넣기).
   - API 키가 없어도 **체험 데모**로 4단계 흐름을 끝까지 볼 수 있습니다.
2. **⚖️ 무료/유료 선택** — `완전 무료 조합` 과 `유료 1개 드림팀(클로드/챗GPT/제미나이 중 택1)` 스위처.
   - 단계별 제공사·모델을 직접 바꿀 수 있고, 실제 호출 모델이 카드에 표시됩니다.
   - **멀티 API 키 보관함**: OpenRouter · Google Gemini · OpenAI · Anthropic. 키는 이 기기(localStorage)에만 저장되고 화면에는 앞뒤 4자만 보입니다.
3. **📋 복붙 프롬프트 10종** — 웹 챗에 그대로 붙여넣는 10종 + 역할 치트시트 + 바통 문구 3개 + 원터치 복사.
4. **📜 작업 기록** — 끝까지 실행하면 자동 저장. 다시 열기·삭제·`.md` 내보내기.

## 무료로 쓰는 법

| 모드 | 1단계 조사 | 2·4단계 초안/합본 | 3단계 검수 |
|---|---|---|---|
| 완전 무료 | Gemini 무료 키(`gemini-2.5-flash`) 또는 OpenRouter `:free` | OpenRouter `:free` | OpenRouter `:free` |
| 클로드 1개 유료 | Gemini 무료 | **Anthropic Claude** | OpenRouter `:free` |
| 챗GPT 1개 유료 | Gemini 무료 | OpenRouter `:free` | **OpenAI** |
| 제미나이 1개 유료 | **Gemini(결제 계정)** | OpenRouter `:free` | OpenRouter `:free` |

- 키 발급: [OpenRouter](https://openrouter.ai/settings/keys) · [Google AI Studio](https://aistudio.google.com/apikey) · [OpenAI](https://platform.openai.com/api-keys) · [Anthropic](https://console.anthropic.com/settings/keys)
- 무료 모델은 **`:free`가 붙은 모델만** 무료입니다(2026-12-09 OpenRouter 목록 기준 10종 내장, 모델 칸에서 직접 입력·새로고침 가능).
- 키가 없는 단계는 **무료 구간으로 자동 대체**하고, 그마저 없으면 **체험 데모**로 채웁니다.

## 벤치마킹 (실제로 반영한 것)

- **CrewAI** (61.6k★, role-based agents) — 에이전트마다 `role / goal / 업무 / 출력 형식`을 고정. → 단계별 시스템 프롬프트와 "출력 형식" 강제.
- **ChatDev** (34.9k★, chat chain) — 역할이 phase를 넘기며 이어지는 **chat chain**과 사용자가 reviewer로 끼어드는 Human-Agent Interaction. → 4단계 바통 터치 + 단계별 결과 수정·검수 반영표.
- **Dify / Flowise** (162.7k★ / 55.6k★) — 노드 기반 워크플로를 시각적으로 보여 주는 UX. → 파이프라인 카드·연결선·단계 상태(대기/진행/완료/오류).
- **Cherry Studio** (54.2k★) — 제공사·API 키·모델을 한 화면에서 관리, 어시스턴트 분리. → 멀티 키 보관함 + 제공사/모델 선택기.
- **claude-octopus** (4.5k★) — 같은 과제를 여러 모델에 돌려 의견 차이를 드러냄. → 역할별 다른 회사 모델 배치와 "실제 호출 모델" 표시.

## 검증

```bash
# 단위 테스트 (19)
PATH=/workspace/build-tools/node/bin:$PATH node tools/test-dreamteam-unit.js

# 실제 브라우저 390×844 E2E (탭·겹침·데모 완주·무료/유료·키·프롬프트 복사·기록·401 오류 카드)
LD_LIBRARY_PATH=/workspace/work/libs/x/usr/lib/x86_64-linux-gnu python3 tools/browser-e2e-dreamteam.py

# 실제 API 경로(응답 모킹): 바통 터치로 앞 단계 결과가 다음 요청에 들어가는지, 제공사별 헤더
LD_LIBRARY_PATH=/workspace/work/libs/x/usr/lib/x86_64-linux-gnu python3 tools/browser-e2e-dreamteam-realpath.py

# 배포된 실서비스 점검(PWA 서비스워커·데모 완주·프롬프트 복사)
LD_LIBRARY_PATH=/workspace/work/libs/x/usr/lib/x86_64-linux-gnu python3 tools/browser-live-dreamteam.py
```

- E2E 결과: 가로 넘침 0 · 요소 겹침 0(4개 탭) · 콘솔/페이지 오류 0 · 데모 4단계 완주 · 하단 탭이 내용을 가리지 않음.
- 스크린샷: `downloads/dreamteam-01-hero.png` … `dreamteam-14-realpath.png`

## APK 빌드

소스는 이 폴더의 `android/`에 함께 들어 있습니다(`android/README.md` 참고).

```bash
cd dreamteam/android
mkdir -p app/src/main/assets/www
cp -r ../*.html ../*.js ../*.css ../manifest.webmanifest ../sw.js ../icons app/src/main/assets/www/
JAVA_HOME=/workspace/build-tools/jdk-17.0.21.1+2 GRADLE_USER_HOME=/workspace/build-tools/gradle-home \
ANDROID_HOME=/workspace/build-tools/sdk ./gradlew --offline :app:assembleDebug
```

- 웹 자산을 `app/src/main/assets/www/`로 복사한 뒤 빌드합니다(위 경로의 파일이 곧 앱 화면).
- `https://appassets.androidplatform.net/assets/www/index.html` 로 열어 CORS 문제를 피합니다.
- `AndroidBridge.saveText()` 로 완성본을 `.md`로 저장할 수 있습니다.
