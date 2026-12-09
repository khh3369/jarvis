# JARVIS ONE — 자비스 · 1인 AI 드림팀 · AI TALK 통합 앱

한 줄만 쓰면 알아서 처리합니다. 세 개의 앱(자비스 · 1인 AI 드림팀 · AI TALK)을 하나로 합친
멀티 AI 슈퍼 앱입니다. 웹(PWA)과 안드로이드 APK로 같은 화면을 씁니다.

- **웹(진입점)**: https://khh3369.github.io/jarvis/
- **앱(APK)**: https://khh3369.github.io/jarvis/jarvis-one-debug.apk
- 이전 앱은 그대로 남아 있습니다: `debate/`(AI TALK v1.3.4) · `dreamteam/`(1인 AI 드림팀 v1.0.0) · `legacy/jarvis/`(자비스 v1.0.0)

---

## 무엇이 하나로 합쳐졌나

| 영역 | 내용 |
| --- | --- |
| ✨ 스튜디오 | 한 개의 입력창(텍스트·📷카메라·📎파일/APK·🎤음성) → 의도를 파악해 ① 즉답 ② 4단계 드림팀 ③ AI 단톡방·앱 제작 중 **알맞은 길로 자동 실행** |
| 🚀 드림팀 | 제미나이 조사 → 클로드 초안 → 챗GPT 검수·썸네일 → 클로드 최종. 자동 완주, 단계별 확인, 중간 고치기, 웹 챗으로 넘기기 |
| 💬 AI TALK | 카톡 스타일 단톡방(하늘색 배경 토글·안 읽은 숫자), 3단계(제안→비평→통합), 다듬기·할 일·번역, 산하 에이전트 보고, 역설계·벤치마킹 |
| 🛠️ 앱 만들기 | 요구 정리 → 전원 교차 검증 → **GitHub 고스타 도구 검증** → 단일 HTML 코드 → **샌드박스 시뮬레이션·자가수정** → 미리보기·`.html` 저장·🚀 지금 실행 |
| 🗂️ 기록 | 자비스 대화·드림팀 결과·AI TALK 방을 한곳에서 검색·복원 + 기억 알람 |
| ⚙️ 설정 | 열쇠 한 번만(제미나이·OpenRouter·OpenAI·Claude·내 서버), 무료/유료 1개 전환, 무료 모델 자동 세팅, 프롬프트 10종 |

## 자동화 규칙

- **의도 카드**: 실행 전에 "목적·대상·결과물"을 카드로 보여 주고, 틀리면 그 자리에서 고칩니다. 고친 의도가 모든 프롬프트에 들어갑니다.
- **429·한도·키 거절·모델 없음·네트워크 끊김**: 같은 서비스의 다음 열쇠 → OpenRouter 비중국계 무료 모델 → 보조 Gemini 무료 키 순서로 손 대지 않고 넘어갑니다.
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
  index.html             껍데기 · 5개 화면
  css/app.css            디자인 시스템
  js/core.js             상태·저장·열쇠·라우터·마크다운
  js/engine.js           API 호출·429/키 로테이션·데모
  js/data-dt.js          드림팀 데이터(역할·4단계·프롬프트 10종·무료 모델)
  js/data.js             AI TALK 참여자·프롬프트
  js/intent.js           의도 파악 · GitHub 검증 · 실행 연결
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
# → app/build/outputs/apk/debug/app-debug.apk  (com.pickle.jarvis, versionCode 2, v1.1.0)
```

APK는 `https://appassets.androidplatform.net/assets/www/index.html` 로 엽니다(정상 Origin → API CORS 해결).
카메라·마이크 권한, 사진 선택/촬영, **다른 앱에서 공유(ACTION_SEND)**, `AndroidBridge.saveText/saveFile`, 음성 인식·TTS, 뒤로 가기를 지원합니다.

## 테스트

```bash
# 단위 (라우터·열쇠·모델 사슬·의도·GitHub 검증·마크다운)
PATH=/workspace/build-tools/node/bin:$PATH node tools/test-one-unit.js

# 실브라우저 E2E 390×844 (모킹 API 실제 호출 경로)
LD_LIBRARY_PATH=/workspace/work/libs/extract/usr/lib/x86_64-linux-gnu python3 tools/e2e-one.py
```

E2E는 5개 화면 전환, 가로 넘침 0, 주요 버튼 44px, 콘솔/페이지 오류 0,
자비스 즉답 · 드림팀 4단계 완주 · AI TALK 3단계 · GitHub 도구 검증 · 앱 제작 시뮬레이션 ·
무료/유료 전환 · 키 종류 자동 감지 · 다크 모드/큰 글자를 확인합니다.
