# 알파 에이전트 — AI 비서 홈 · 1인 AI 드림팀 · AI TALK 통합 앱

한 줄만 쓰면 알아서 처리합니다. 세 개의 앱(알파 홈 · 1인 AI 드림팀 · AI TALK)을 하나로 합친
멀티 AI 슈퍼 앱입니다. 웹(PWA)과 안드로이드 APK로 같은 화면을 씁니다.

- **웹(진입점)**: https://khh3369.github.io/jarvis/
- **앱(APK)**: https://khh3369.github.io/jarvis/jarvis-one-debug.apk *(v1.6.4부터 Release 서명 — v1.6.3이 설치돼 있으면 먼저 삭제 후 설치)*
- **워치 리모컨**: https://khh3369.github.io/jarvis/watch/
- **현재 버전**: v1.6.4 (versionCode 14) — 🛡️ **Play 프로텍트 차단 원인 제거**(통화·연락처·전체앱 조회 권한 삭제, Release 서명, debuggable=false, 평문 허용 제거) · 🏠 **Zero-Clutter 홈**(알파 마크 · 대화창 · 연결 도구 · 카테고리 6칩) · 🗄️ **카테고리 서랍**(지식 도서관 8서가·70권은 누르거나 말할 때만 열림)
- **v1.6.3**: 📚 **지식 도서관**(본체와 분리된 지식 데이터 · 날짜별·분야별 서가) · ⏰ 예약 태스크(WorkManager) · 💾 설치된 앱 APK 내보내기
- **v1.6.2**: 🧠 **알파 자율 엔진(Hermes Lite)**(계획→실행→자기 검증→자가 수정→스킬 학습) · 🛡️ ZeroClaw 승인 게이트·툴 영수증 · 🔑 gbrain+mem0 핵심 사실·[[위키링크]] 출처 · 🩺 자가 진단·다음 업데이트 컨펌 · 🛰️ OpenClaw 4층 구조·텔레그램 준비
- **v1.6.2 새 것**: ⚡ 공식 무료 AI 4대(Gemini · Groq · SambaNova · OpenRouter) 무중단 자동 릴레이(429가 나면 카운트다운은 뒤에서 돌리고 다른 엔진이 즉시 이어받음·카드에 경로 표시) · 🚀 무료 열쇠 1분 세팅 마법사(키 발급 페이지 → 복사 → 클립보드 자동 감지 → 1탭 저장·연결 확인) · 👋 Apple식 다국어 인사(안녕하세요·Hello·Bonjour·こんにちは·Hola·Ciao, 동작 줄이기 시 고정) · 🧹 GitHub Models 종료(2026-07-30) 반영 · Gemini 무료 모델 갱신(3.5 Flash-Lite·3.6/3.8 Flash)
- **v1.6.1**: 🛡️ 어벤져스 로고(앱·상단·코어) · 🌍 전 기기 호환 계층(폴리필·저장소 폴백·CSS 폴백) · ✨ 제미나이 스타일 다듬기 · 🎙️ 고인식률 음성 지시(빠른 인식+고정밀 AI 받아쓰기·한국어 보정) · 🔊 목소리 선택·속도·미리 듣기 · ☎️ 수신 전화 발신자 음성 안내 · ⌚ 갤럭시 워치 리모컨(알림 RemoteInput + 원형 웹)
- **v1.6.0**: 🏠 알파 홈(인사로 먼저 맞이) · 🎨 브랜드·앱 아이콘(알파 A) · ⏱️ 429 한도 실시간 카운트다운
- 릴리스 노트: [v1.6.4](docs/release-notes-v1.6.4.md) · [v1.6.3](docs/release-notes-v1.6.3.md) · [v1.6.2](docs/release-notes-v1.6.2.md) · [v1.6.1](docs/release-notes-v1.6.1.md) · [v1.6.0](docs/release-notes-v1.6.0.md) · [v1.5.0](docs/release-notes-v1.5.0.md) · [v1.4.3](docs/release-notes-v1.4.3.md) · [v1.4.2](docs/release-notes-v1.4.2.md) · [v1.4.1](docs/release-notes-v1.4.1.md) · [v1.4.0](docs/release-notes-v1.4.0.md)
- PC형 풀버전 설계: [docs/jarvis-hermes-pc-plan.md](docs/jarvis-hermes-pc-plan.md)
- 이전 앱은 그대로 남아 있습니다: `debate/`(AI TALK v1.3.4) · `dreamteam/`(1인 AI 드림팀 v1.0.0) · `legacy/jarvis/`(자비스 v1.0.0 · 옛 이름 보존)

---

## 무엇이 하나로 합쳐졌나

| 영역 | 내용 |
| --- | --- |
| 🏠 알파 홈 | 앱을 열면 **알파**가 다국어 인사로 기다립니다. 연결된 AI·두뇌 노트·학습 스킬을 반영한 인사, 한 줄 지시 → 의도 파악 → 자율 엔진·AI TALK·드림팀·두뇌를 뒤에서 돌려 **같은 화면 대화로 대령** |
| ✨ 스튜디오 | 한 개의 입력창(텍스트·📷카메라·📎파일/APK·🎤음성) → 의도를 파악해 ① 즉답 ② 4단계 드림팀 ③ AI 단톡방·앱 제작 중 **알맞은 길로 자동 실행** |
| 🧠 자율 엔진 | 계획→실행→자기 검증→자가 수정→스킬 학습 루프, 위험 동작 승인 게이트·영수증, 자가 진단, 4층 구조(게이트웨이·채널·노드·스킬) |
| 🚀 드림팀 | 제미나이 조사 → 클로드 초안 → 챗GPT 검수·썸네일 → 클로드 최종. 자동 완주, 단계별 확인, 중간 고치기, 웹 챗으로 넘기기 |
| 💬 AI TALK | 카톡 스타일 단톡방(하늘색 배경 토글·안 읽은 숫자), 3단계(제안→비평→통합), 다듬기·할 일·번역, 산하 에이전트 보고, 역설계·벤치마킹 |
| 🛠️ 앱 만들기 | 요구 정리 → 전원 교차 검증 → **GitHub 고스타 도구 검증** → 단일 HTML 코드 → **샌드박스 시뮬레이션·자가수정** → 미리보기·`.html` 저장·🚀 지금 실행 |
| 🤖 자동화 허브 | 모바일 우선. 원터치 레시피(사진·공유·유튜브·아이디어) + GitHub에서 실시간 검증한 안드로이드/PC 자동화 도구 + 로컬 브리지(웹훅) 연결 |
| 📚 지식 도서관 | 본체와 분리된 지식 서가 — AI 논문·시사·초1~고3 교과·대학 전공서적·1타 강사 분석을 날짜별로 쌓고, 단원을 누르면 AI 강의·변형 문제로 연결 |
| ⏰ 예약 태스크 | 매일 아침 지식만 자동 업데이트(웹 20초 폴링 · APK WorkManager 백그라운드) · 실행 로그 |
| 🧠 두뇌 | 옵시디언식 마크다운 노트·[[위키링크]]·#태그, Canvas 지식 그래프, 백링크·관련 자료, 내 볼트 RAG 질문, 내보내기 |
| 🧩 파트별 AI | 스튜디오·두뇌·드림팀·AI TALK·자동화·앱 분해마다 다른 성격의 AI를 배치하고, 결과를 두뇌로 이어 붙임 |
| 🗂️ 기록 | 알파 대화·드림팀 결과·AI TALK 방을 한곳에서 검색·복원 + 기억 알람 |
| 🎙️ 음성 | 빠른 기기 인식 + 고정밀 AI 받아쓰기(Gemini 오디오·Whisper) · 한국어 명령 보정 · 목소리 선택/속도/음높이/미리 듣기 · Android TTS 폴백 |
| ☎️ 전화 안내 | 전화가 오면 연락처 이름을 읽어 줍니다(APK) · 알림·기록에 남김 |
| ⌚ 워치 리모컨 | 갤럭시 워치 울트라 알림에서 말로 지시 → 결과를 시계로 · 원형 웹 리모컨 `/watch/` |
| ⚙️ 설정 | 열쇠 한 번만(제미나이·Groq·SambaNova·OpenRouter·OpenAI·Claude·내 서버) + 🚀 무료 열쇠 1분 세팅 마법사, 무료/유료 1개 전환, 무료 모델 자동 세팅, 프롬프트 10종 |

## 📊 실시간 AI 접속 상태 바 (v1.4.3)

상단 헤더 바로 아래 한 줄로 **지금 어떤 AI가 실제로 접속돼 있고 무엇이 답하는 중인지** 보여 줍니다.
제미나이 · Groq · SambaNova · 오픈라우터(무료 4대 상시) · 챗GPT·클로드(열쇠가 있을 때) · 내 서버(주소가 있을 때만).

| 표시 | 뜻 |
| --- | --- |
| 🟢 `접속됨` | 열쇠가 있고 사용 가능 |
| ⚡ `생각 중` (펄스) | 지금 실제 API 호출 중 |
| ⏳ `⏱️ 00:27` | 429 한도 — 남은 시간이 1초마다 줄고, 0초에 자동 복구 |
| 🔴 `거절 401` | 그 서비스 키가 거절됨 — 탭해서 바로 고침 |
| ⚪ `미연결` | 열쇠 없음 — 탭하면 열쇠 연결 시트 |

## 🔑 열쇠 보관함 (v1.4.3)

- 붙여넣은 키의 **공백·줄바꿈·따옴표·제로폭 문자·`Bearer ` 머리말**을 자동으로 정리하고, 지운 내용을 카드에 적어 줍니다.
- 접두어(`AIza…` · `sk-or-…` · `sk-ant-…` · `sk-…`)로 서비스를 알아내 **잘못된 칸에 넣으면 "○○ 칸으로 옮겨 저장"** 을 제안합니다.
- 저장 직후 **기기 저장 여부를 다시 읽어 확인**하고(실패하면 이유와 함께 저장 실패라고 알림), **가벼운 연결 확인을 1회 자동 실행**합니다.
- 칩에 `사용 · AIzaSy…0000 · 방금 저장됨` 이 즉시 표시되고, 거절되면 **어느 서비스의 어떤 키가 왜(HTTP 상태·사유·제공사 원문)** 거절됐는지 보여 줍니다. (대화 말풍선에도 같은 카드 + `다른 키로 바꾸기`·`이 키 지우기`·`다시 시도`)

## 모듈 구조 (붙였다 떼기)

앱의 모든 기능은 모듈 레지스트리(`web/js/modules.js`)에 등록되어 있습니다.
`⚙️ 설정 › 모듈 관리`에서 스위치 하나로 붙이고 뗄 수 있고, 끈 모듈은 **하단 탭과 화면에서 바로 사라집니다.**

| 모듈 | 내용 | 끌 수 있음 |
| --- | --- | --- |
| 🏠 알파 홈 | 앱을 열면 **알파**가 다국어 인사로 기다립니다. 연결된 AI·두뇌 노트·학습 스킬을 반영한 인사, 한 줄 지시 → 의도 파악 → 자율 엔진·AI TALK·드림팀·두뇌를 뒤에서 돌려 **같은 화면 대화로 대령** |
| ✨ 스튜디오 | 한 줄 입력·자동 라우팅·카메라·음성 | 고정 |
| 🚀 드림팀 | 4단계 파이프라인 | O |
| 💬 AI TALK | 단톡방·앱 빌더 | O |
| 🤖 자동화 허브 | 레시피·도구 검증·브리지 | O |
| 🧠 자율 엔진 | Hermes Lite 자율 루프·승인 게이트·스킬·자가 진단·4층 구조 | O (기본 ON) |
| 🧠 두뇌 | 마크다운 노트·위키링크·Canvas 지식 그래프·백링크·RAG 질문 | O (기본 ON) |
| 🔍 앱 분해 | APK ZIP·매니페스트·권한·DEX·assets 분석 + 📱 설치 앱 스캔 + 🧬 이란성 쌍둥이 기획 | O (기본 ON) |
| 🗂️ 기록 | 통합 기록·기억 알람 | O |
| ⚙️ 설정 | 열쇠·화면·모듈 관리 | 고정 |

**확장 슬롯**: 자동화 허브의 도구 카드에서 `＋ 모듈`, 또는 `프롬프트 모듈 / 링크 모듈`로 직접 추가하면
스튜디오 첫 화면에 내 모듈 버튼으로 나타납니다. 언제든 삭제할 수 있습니다.

## 화면 구성 (390px)

하단 탭 6개: **💬 AI TALK · ✨ 스튜디오 · 🧠 두뇌 · 🚀 드림팀 · 🤖 자동화 · ⋯ 더보기**.
`🧠 자율 엔진 · 🔍 앱 분해 · 🗂️ 기록 · ⚙️ 설정`은 **더보기** 시트(그리고 스튜디오의 빠른 가이드)에서 열립니다.
탭을 8개로 늘리면 390px에서 라벨이 겹치기 때문에, 핵심 5개만 남기고 나머지를 한 단계 안에 두었습니다.

## 🧠 자율 엔진 — 알파 자율 엔진(Hermes Lite)

| 단계 | 하는 일 | 화면 |
| --- | --- | --- |
| ① 의도·계획 | 종류(조사·작성·계획·만들기·실행) 분류, 담당 노드 배정, 위험 동작 감지 | 🐋 Orca |
| ② 실행 | 두뇌 핵심 사실·학습 스킬을 넣어 실제 AI 호출 | ✳️ 클로드 등 |
| ③ 자기 검증 | 내용·요청 반영·오류/깨진 값·형식(목록)·모순/중복·출처 (+분량) 점수 | 🩺 체크 + 점수 |
| ④ 자가 수정 | 미흡 원인을 적어 다시 작성 (최대 2회) | ↻ 수정 이력 |
| ⑤ 스킬 학습 | 실제 AI가 통과한 경우만 `📚 학습된 스킬`에 저장, 다음 유사 요청에 재사용 | 📚 배너 |

- **승인 게이트(ZeroClaw)**: 외부 전송·삭제·설정·결제·설치 전에 **무엇을 · 어디에 · 영향** 카드 → 승인/취소 모두 **영수증**. 창을 닫으면 취소로 처리합니다. 승인 후 텔레그램이 연결돼 있으면 실제 전송하고 `message_id`까지 남깁니다.
- **gbrain + mem0**: 두뇌 › 🔑 핵심 사실 — 노트에서 금액·날짜·일정·가족·취향·장소·규칙을 자동 추출, 출처 `[[노트]]`·연관 `[[위키링크]]` 표시. 노트가 바뀌면 그 노트만 갱신.
- **🩺 자가 진단**: 텔레그램·백그라운드 알림·PC 브리지·스킬·사실·핫워드를 스스로 점검하고 **[컨펌하고 진행]** 하면 영수증 + 두뇌에 다음 업데이트 요청서를 남깁니다. 구현 안 된 것은 "미구현"으로 표시합니다.
- **🛰️ 4층 구조**: 게이트웨이(이 기기 루프) · 채널(앱·웹·텔레그램·PC 브리지) · 노드(제미나이·챗GPT·클로드·그록·내 서버) · 스킬. 텔레그램 봇 토큰은 이 기기에만 저장하고 화면에는 마스킹합니다(`getMe` 연결 확인).
- **정직한 경계**: 텔레그램 **수신**(웹훅)과 **APK 백그라운드 알림·핫워드**는 아직 없습니다. 다음 업데이트 후보로 진단 패널에 표시됩니다.
- 설계 참고(코드 복사 없음): `NousResearch/hermes-agent`(개념) · `openclaw/openclaw`(4층) · `garrytan/gbrain`(두뇌) · `mem0ai/mem0`(기억) · `zeroclaw-labs/zeroclaw`(승인) · `langbot-app/LangBot`(IM).

## 🧠 두뇌 (v1.4.0)

| 기능 | 내용 |
| --- | --- |
| 자료 자동 연결 | 스튜디오 대화·드림팀 결과·AI TALK 결론·APK 분석·자동화 레시피를 한 번에 노트로 (중복 없이 갱신) |
| 노트 | 마크다운 + `[[위키링크]]` + `#태그`, 백링크·관련 자료, 관련 노트 자동 `[[링크]]` 연결 |
| 파일 | `.md`/`.txt`/`.json` 여러 개 가져오기, 옵시디언 호환 `.md`·`.json` 내보내기 |
| 그래프 | Canvas Force-Directed(직접 구현) — 드래그·두 손가락 확대·노드 탭, 유형 색, 검색·필터 |
| 묻기 | 내 볼트에서 근거를 찾아 답변(RAG). 열쇠 없으면 기기 안 규칙 요약, 답변을 노트로 저장 후 AI TALK·드림팀으로 연결 |

모든 노트는 기기(localStorage)에만 저장됩니다.

## 🧩 파트별 AI 배치 (v1.4.0)

| 파트 | 성격 | 기본 AI(대체 순서) | 결과물 |
| --- | --- | --- | --- |
| 💬 AI TALK | 진행자형 | 제미나이·챗GPT·클로드 3관점 + 진행자 | 제안 3 → 비평 3 → 최종 통합안(+앱) |
| 🏠 알파 홈 | 앱을 열면 **알파**가 다국어 인사로 기다립니다. 연결된 AI·두뇌 노트·학습 스킬을 반영한 인사, 한 줄 지시 → 의도 파악 → 자율 엔진·AI TALK·드림팀·두뇌를 뒤에서 돌려 **같은 화면 대화로 대령** |
| ✨ 스튜디오 | 조율형 비서 | Gemini → Groq → SambaNova → OpenRouter → OpenAI → Claude | 즉답 또는 알맞은 파트로 넘긴 작업 |
| 🧠 두뇌 | 사서형 | Claude(strong) → Gemini → Groq → SambaNova → OpenAI → OpenRouter | 근거 붙은 답변 노트·연결 그래프 |
| 🚀 드림팀 | 팀장형 | 제미나이(조사) → 클로드(초안) → 챗GPT(검수) → 클로드(완성) | 조사표 → 초안 → 검수 → 완성본 |
| 🤖 자동화 | 설계자형 | Gemini → Groq → SambaNova → OpenRouter | 레시피·도구 카드 |
| 🔍 앱 분해 | 분석가형 | Claude(strong) → Gemini | 구조·권한 보고서·쌍둥이 기획 |

각 화면 상단의 접이식 **파트 배너**에서 "이 파트가 할 수 있는 일 · 배치된 AI · 나오는 결과물"을 보고,
**🧠 두뇌 지식 연결**로 앞선 결과를 다음 작업의 맥락으로 불러옵니다.

## 📱 내 폰 설치 앱 · 🧬 이란성 쌍둥이 (v1.4.0)

- 안드로이드 앱에서 `QUERY_ALL_PACKAGES`로 설치된 앱(플레이 스토어 포함)을 스캔하고, `publicSourceDir`의 `base.apk`를 2MB 단위로 읽어 **폰 안에서** 분해합니다.
- 브라우저에서는 안내 문구와 `APK 파일 고르기`를 제공합니다.
- 분석 결과의 **🧬 이란성 쌍둥이 앱** 버튼: 원본의 목적·화면·권한·SDK를 다시 해석해 "살릴 것 / 뺄 것 / 새로 만들 것 / 화면 설계 / 데이터 모델" 기획을 만들고, 두뇌에 저장한 뒤 AI TALK·드림팀으로 제작에 연결합니다. 원본 코드·상표는 쓰지 않습니다.

## 자동화 허브 (모바일 우선)

- **한 번 누르면 되는 자동화**: 사진 → 설명·할 일, 유튜브 → 블로그 글, 회의 메모 → 할 일, 아이디어 → 앱.
- **레시피 빌더**: 트리거(지금/공유/매일) → AI 기획 → GitHub 도구 탐색 → 실행 → 저장·웹훅 전송. 저장해 두면 버튼 하나로 반복합니다.
- **검증된 안드로이드 도구**: Termux, Shizuku, AutoJs6, Termux:Tasker, scrcpy — 스타·포크·최근 푸시·라이선스·아카이브·공식 여부를 GitHub API로 확인해 100점 안전도와 주의사항을 표시합니다. GitHub 한도(429/403)에 걸리면 마지막 확인값으로 대체합니다.
- **로컬 브리지(선택)**: n8n 웹훅·Hermes/Ollama·Termux 주소를 넣으면 레시피 결과를 실제로 POST합니다. 서버가 CORS를 허용해야 합니다.
- **정직한 경계**: 웹/WebView는 PC OS나 다른 안드로이드 앱을 직접 조작할 수 없습니다. 그래서 앱은 "자동 설치 완료" 같은 거짓 표시를 하지 않고, 공식 릴리스 링크·설치 명령 복사·로컬 브리지 연결까지만 제공합니다.

## 🔍 앱 분해 (APK 정적 분석 · v1.3.0)

다운로드한 APK를 **폰 안에서만** 뜯어보는 모듈입니다. 파일은 서버로 보내지 않습니다.

| 단계 | 하는 일 |
| --- | --- |
| ① ZIP | 중앙 디렉터리를 읽어 파일 수·압축 전 크기·`assets/`·`res/`·`lib/`·`classes*.dex`·`META-INF/` 구성과 ABI를 정리 |
| ② AndroidManifest.xml | 바이너리 AXML을 직접 해석해 패키지·versionName/Code·minSdk/targetSdk·권한·컴포넌트·첫 화면·intent-filter를 추출. 권한은 **위험/특수/보통**으로 자동 분류 |
| ③ classes*.dex | 문자열 풀·클래스 서명·패키지·메서드 수를 읽고, Flutter·React Native·Cordova/Capacitor·WebView·OkHttp·Retrofit·Firebase·AdMob·Kakao·국내 결제(PortOne) 등 **프레임워크/SDK를 탐지**. 앱 안의 HTTP(S) 주소와 키·평문 http 의심 패턴도 표시 |
| ④ assets 코드 | 웹뷰·하이브리드 앱의 실제 HTML/JS/CSS/JSON을 목록에서 눌러 바로 열람·복사·저장 |
| ⑤ AI 운영 방식 요약 | 추출값을 AI에게 넘겨 "어떤 구조로 어떻게 작동하는지" 한국어 설명. 열쇠가 없으면 기기 안 규칙으로 요약(체험) |
| ⑥ 오마주 연결 | `🛠️ 이 구조로 앱 만들기`(AI TALK 앱 빌더), `💬 오마주 토론`(역설계 단톡방)으로 한 번에 이동 |
| ⑦ 심화 디컴파일 | 난독화된 전체 Java/Kotlin이 필요할 때 JADX(PC)·AppManager(폰)·Apktool 안내 + 공식 릴리스 링크 |

- **구현 방식**: JSZip 같은 라이브러리를 끼워 넣지 않고, ZIP(DEFLATE)·AXML·DEX 형식을 직접 구현했습니다. `DecompressionStream('deflate-raw')`이 없는 환경에서는 자체 inflate로 풀립니다.
- **검증한 오픈소스**(GitHub API 실시간, 앱 안에서도 표시): `skylot/jadx` ★52,274 · `iBotPeaches/Apktool` ★27,510 · `MuntashirAkon/AppManager` ★9,873 · `androguard/androguard` ★6,487 · `chenquincy/app-info-parser` ★533 · `Stuk/jszip` ★10,408 · `DeviceFarmer/adbkit-apkreader`(Apache-2.0) · `hsiafan/apk-parser`(아카이브).
- **정직한 경계**: 코드를 복사하지 않았고, 라이브러리는 형식 대조에만 참고했습니다. 리소스 ID로 앱 이름·아이콘을 풀어내는 `resources.arsc` 해석과 전체 디컴파일은 하지 않습니다(그건 JADX/AppManager 영역).

## "Jarvis OS" 조사 결과 (2026-12-10, GitHub 실제 조회)

| 검색 | 결과 |
| --- | --- |
| `jarvis os` | 총 1,169개. 1위 `blogminhquy/javis-os` ★1,043 (MIT, 2026-12-09 푸시, 에이전트 오케스트레이션/MCP 하네스) · `Grominet95/jarvis-OS` ★183 (AGPL-3.0) · `MAL19INDUSTRIES/알파-OS-V.2` ★143 (MIT) |
| `jarvisos` | 총 109개. 1위 `JarvisOSLinux/jarvisos` ★18 (GPL-3.0) — 사실상 소규모 |
| `jarvis assistant` | `jev-chat/jev-chat-jarvis` ★8,641, `sukeesh/Jarvis` ★3,852, `Priler/jarvis` ★3,033(비활성 2026-02) 등 |

**결론**: 이름이 `Jarvis OS`인 저장소 중 널리 검증된 베이스는 없습니다(최상위가 ★1,043, 설명·문서 없음).
그래서 코드를 그대로 가져오지 않고, 실제로 검증된 **모듈형 구조(모듈 레지스트리 + 의도 기반 라우팅 + OS형 홈/독 + 상태 표시)** 를
자체 구현해 기본 베이스로 삼았습니다. 참고한 설계 요소는 `blogminhquy/javis-os`의 토픽(agent-orchestration·MCP·harness)과
`n8n`·`activepieces`의 워크플로우(트리거→실행→전송) 개념입니다. 라이선스가 있는 코드를 복사한 부분은 없습니다.

## 자동화 규칙

- **의도 카드**: 실행 전에 "목적·대상·결과물"을 카드로 보여 주고, 틀리면 그 자리에서 고칩니다. 고친 의도가 모든 프롬프트에 들어갑니다.
- **429·한도·키 거절·모델 없음·네트워크 끊김**: 한 엔진이 막히면 그 엔진의 카운트다운만 뒤에서 돌리고, **Gemini → Groq → SambaNova → OpenRouter**(그다음 유료·내 서버) 순서로 즉시 갈아타 답을 이어받습니다. 응답 카드 아래에 `⚡ Gemini 한도(429) → Groq(GPT-OSS 20B)로 자동 우회 완료`처럼 경로를 표시합니다.
- **키-주소 불일치**(`AIza…`를 OpenRouter 칸에 붙여넣는 등)는 저장 전에 감지해 알맞은 칸으로 한 번에 옮깁니다.
- **GitHub 도구 검증**: 스타·포크·최근 푸시·라이선스·아카이브·공식 조직 여부를 GitHub 공개 API로 확인해 100점 안전도와 체크리스트로 보여 줍니다. 설치가 필요한 프로그램은 **공식 릴리스 열기 / 설치 명령 복사**로 연결하며, 앱이 몰래 설치하지 않습니다.
- **시뮬레이션**: 만든 앱을 샌드박스 iframe에서 실제로 실행해 오류를 모으고, 최대 2회 스스로 고칩니다. `localStorage`는 샌드박스 안에서 메모리 저장소로 바뀝니다.

## 화면 · 글자

- 웜 화이트 `#F7F7F5` + 차콜 `#141619` + 딥그린 `#0F5132`/`#10A37F`, 다크 모드 지원.
- 본문 **16px**(설정에서 15px·18px), 보조 설명 13~14px, 터치 타깃 44px 이상, 8px 그리드.
- 카톡 하늘색 배경, 글자 크게 모드, 답변 읽어주기(TTS).

## 저장 · 개인정보

- API 열쇠·대화·기록은 **이 기기의 localStorage에만** 저장됩니다. 서버로 보내지 않습니다.
- 앱에서 나가는 요청은 사용자가 고른 AI 서비스와 GitHub 공개 검색 API뿐입니다.

## 구조

```
web/                     통합 앱 (진입점)
  index.html             껍데기 · 7개 화면
  css/app.css            디자인 시스템
  js/core.js             상태·저장·열쇠·라우터·마크다운
  js/engine.js           API 호출·429/키 로테이션·데모
  js/data-dt.js          드림팀 데이터(역할·4단계·프롬프트 10종·무료 모델)
  js/data.js             AI TALK 참여자·프롬프트
  js/intent.js           의도 파악 · GitHub 검증 · 실행 연결
  js/brain.js            🧠 두뇌(노트·위키링크·Canvas 그래프·백링크·RAG·동기화·내보내기)
  js/hermes.js           🧠 자율 엔진(Hermes Lite 루프·승인 게이트·스킬·mem0·진단·4층)
  js/parts.js            🧩 파트별 AI 배치·배너·두뇌 지식 연결
  js/twin.js             🧬 이란성 쌍둥이 기획(재해석·기획서·프롬프트)
  js/modules.js          모듈 레지스트리(붙였다 떼기) · 확장 슬롯
  js/hub.js              자동화 허브(모바일 레시피·도구 검증·브리지)
  js/inspector.js        🔍 앱 분해(APK ZIP·AXML·DEX·assets·AI 요약)
  js/studio.js           스튜디오
  js/dreamteam.js        드림팀 파이프라인
  js/talk.js             AI TALK · 앱 빌더 · 시뮬레이션
  js/library.js          기록 · 기억 알람
  js/settings.js         설정
  js/boot.js             탭·테마·안드로이드 브리지
  manifest.json, sw.js, icons/
android/                 APK (WebView, appassets 출처)
  app/src/main/java/com/pickle/jarvis/MainActivity.kt
  app/src/main/assets/www/   ← tools/sync-assets.sh 로 web/ 복사
debate/, dreamteam/      기존 앱 보존 (라이브)
legacy/jarvis/           이전 자비스 PWA 보존
tools/                   빌드·테스트 스크립트
```

## 빌드

```bash
# 웹 → APK 자산 동기화
bash tools/sync-assets.sh

# APK
cd android
JAVA_HOME=/workspace/build-tools/jdk-17.0.21.1+2 \
GRADLE_USER_HOME=/workspace/build-tools/gradle-home \
ANDROID_HOME=/workspace/build-tools/sdk \
./gradlew --offline :app:assembleDebug
# → app/build/outputs/apk/debug/app-debug.apk  (com.pickle.jarvis, versionCode 9, v1.5.0)
```

APK는 `https://appassets.androidplatform.net/assets/www/index.html` 로 엽니다(정상 Origin → API CORS 해결).
카메라·마이크 권한, 사진 선택/촬영, **다른 앱에서 공유(ACTION_SEND)**, `AndroidBridge.saveText/saveFile`, 음성 인식·TTS, 뒤로 가기를 지원합니다.

## 테스트

```bash
# 단위 (라우터·열쇠·모델 사슬·의도·GitHub 검증·마크다운)
PATH=/workspace/build-tools/node/bin:$PATH node tools/test-one-unit.js
# 두뇌 · 파트 배치 · 이란성 쌍둥이
PATH=/workspace/build-tools/node/bin:$PATH node tools/test-brain-unit.js
PATH=/workspace/build-tools/node/bin:$PATH node tools/test-parts-unit.js
PATH=/workspace/build-tools/node/bin:$PATH node tools/test-twin-unit.js
# 자율 엔진(v1.5.0)
PATH=/workspace/build-tools/node/bin:$PATH node tools/test-v150.js

# 실브라우저 E2E 390×844 (모킹 API 실제 호출 경로)
LD_LIBRARY_PATH=/workspace/work/libs/extract/usr/lib/x86_64-linux-gnu python3 tools/browser-e2e-v150.py
LD_LIBRARY_PATH=/workspace/work/libs/extract/usr/lib/x86_64-linux-gnu python3 tools/browser-e2e-v140.py
LD_LIBRARY_PATH=/workspace/work/libs/extract/usr/lib/x86_64-linux-gnu python3 tools/e2e-one.py
```

E2E는 화면 전환, 가로 넘침 0, 주요 버튼 44px, 콘솔/페이지 오류 0,
모듈 ON/OFF(탭에서 사라짐·복귀), 확장 슬롯 추가, 자동화 허브 도구 검증,
알파 즉답 · 드림팀 4단계 완주 · AI TALK 3단계 · GitHub 도구 검증 · 앱 제작 시뮬레이션 ·
무료/유료 전환 · 키 종류 자동 감지 · 다크 모드/큰 글자를 확인합니다.
