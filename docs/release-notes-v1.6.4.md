# 알파 에이전트 v1.6.4 — 🛡️ Play 프로텍트 차단 원인 제거 · 정식 서명 · 미니멀 홈

- 배포: 2026-12-11
- 버전: `versionName 1.6.4` · `versionCode 14`
- 웹: https://khh3369.github.io/jarvis/web/ (루트 https://khh3369.github.io/jarvis/)
- APK: https://khh3369.github.io/jarvis/jarvis-one-debug.apk
- 이전 판: [v1.6.3](release-notes-v1.6.3.md)

사용자 요청:
1. *"v1.6.3 APK를 설치하려다 **Google Play 프로텍트 '유해한 앱 차단됨'** 경고를 받았다"* — 오탐 원인을 없애고 정식 서명으로 다시 만들어 달라.
2. *"알파 홈에는 알파 마크와 대화창, 연결 도구만 보이게 정돈된 UI로 디자인해줘"*
3. *"홈화면만 보이게 하고 나머지는 백데이터로 안 보이게 하고 카테고리로 보이게 한 다음 호출하면 열리게 해줘"*

> **기존 기능은 그대로입니다.** AI TALK · 스튜디오 · 두뇌 · 드림팀 · 자동화 허브 · 앱 분해 · 자율 엔진(Hermes Lite) · 지식 도서관(8서가·70권·중2 시험) · 예약 태스크 · APK 내보내기 · 무료 AI 4대 릴레이 · 429 카운트다운 · 음성/목소리 · 워치 리모컨은 모두 살아 있고, 이번 판은 **설치가 막히던 원인을 없애고 첫 화면을 정돈**했습니다.

---

## 0. ⚠️ 이번 판은 서명이 바뀝니다 — 설치 전에 꼭 확인하세요

| 항목 | v1.6.3 (지금 폰에 있는 것) | v1.6.4 (이번 판) |
| --- | --- | --- |
| 서명 | `C=US, O=Android, CN=Android Debug` (디버그 키) | `CN=Kang Hunhui, OU=Alpha Agent, O=Pickle` (전용 릴리스 키, RSA 2048) |
| 디버그 플래그 | `debuggable=true` | `debuggable=false` |
| 서명 방식 | v1 + v2(디버그 키) | **v1 + v2 (전용 릴리스 키)** |
| 인증서 SHA-256 | `d3cc8fbf…eed2d` | `047cad5d…a382` |

서명이 다르기 때문에 **기존 앱 위에 덮어 설치되지 않습니다**(`INSTALL_FAILED_UPDATE_INCOMPATIBLE`).
폰에서 **알파 에이전트(v1.6.3)를 먼저 삭제한 뒤** 새 APK를 설치해 주세요.

- 삭제하면 앱 안에 저장돼 있던 **AI 열쇠·설정·홈 대화 기록·지식 도서관 캐시**가 함께 지워집니다.
- 구글 자동 백업(`allowBackup=true`)이 켜져 있으면 재설치 때 일부가 되살아날 수 있지만 보장되지 않습니다.
- 열쇠는 재설치 후 **설정 › 🚀 무료 열쇠 1분 세팅**으로 1분이면 다시 넣습니다.
- 이후 판부터는 같은 릴리스 키로 서명되므로 **덮어쓰기 업데이트**가 됩니다(이번 한 번만 삭제).

---

## 1. 🛡️ Play 프로텍트 오탐 원인 제거

Play 프로텍트가 사이드로드 APK를 "유해한 앱"으로 판단할 때 보는 신호를 모두 걷어냈습니다.

| # | 원인 | v1.6.3 | v1.6.4 |
| --- | --- | --- | --- |
| 1 | 고위험 제한 권한 `READ_CALL_LOG` | 있음 | **제거** |
| 2 | 고위험 제한 권한 `READ_PHONE_STATE` | 있음 | **제거** |
| 3 | 고위험 제한 권한 `READ_CONTACTS` | 있음 | **제거** |
| 4 | `QUERY_ALL_PACKAGES` (전체 앱 조회) | 있음 | **제거** |
| 5 | 디버그 서명 · `debuggable=true` | 있음 | **제거** (Release 서명, debuggable=false) |
| 6 | 전역 평문 허용 `usesCleartextTraffic="true"` | 있음 | **제거** (로컬 주소만 허용) |
| 7 | `PHONE_STATE` 수신 리시버 | 있음 | **제거** |

- 남은 권한은 `INTERNET · ACCESS_NETWORK_STATE · CAMERA · RECORD_AUDIO · MODIFY_AUDIO_SETTINGS · POST_NOTIFICATIONS` 와 WorkManager가 쓰는 보통 등급(`WAKE_LOCK · RECEIVE_BOOT_COMPLETED · FOREGROUND_SERVICE`) 뿐입니다. **런타임 위험 권한은 카메라·마이크·알림 3종**입니다.
- `🔍 앱 분해`·`💾 APK 내보내기`는 `QUERY_ALL_PACKAGES` 없이도 동작하도록 `<queries>`에 `MAIN/LAUNCHER` 인텐트를 넣었습니다 → **홈 화면에 아이콘이 있어 사용자가 직접 실행하는 앱**만 목록에 나옵니다.
- 네트워크: `usesCleartextTraffic`를 지우고 `network_security_config.xml`에서 **로컬만** 평문을 허용합니다.
  - `127.0.0.1` · `localhost` (같은 기기 Hermes/Ollama, 예: `http://127.0.0.1:8000/v1`)
  - `10.0.2.2` (에뮬레이터에서 본 PC)
  - `*.local` (같은 Wi-Fi PC를 mDNS 이름으로, 예: `http://my-pc.local:8000/v1`)
  - 그 밖의 주소는 모두 **https**입니다. 집 PC의 `http://192.168.x.x:8000` 같은 사설 IP 평문 주소는 안드로이드 정책상 더 이상 열리지 않습니다(mDNS 이름 또는 https 터널 사용).

## 2. 🔐 Release 서명 빌드

- 키스토어: `RSA 2048` · 유효 30년 · 별칭 `jarvis` — 저장소 **밖**(`/workspace/work/jarvis-release.jks`)에만 보관했고 `.gitignore`(`*.jks`)로 커밋을 막았습니다. 비밀번호는 환경변수로만 빌드에 전달합니다.
- `build.gradle.kts`: `release { isDebuggable = false; isMinifyEnabled = false; signingConfig = … }`, `versionCode 14`, `versionName 1.6.4`.
- 서명 확인: `apksigner verify` → **Verifies** · v1+v2 스킴 · 인증서 `CN=Kang Hunhui…` · **RSA 2048**.
- 기기에 따라 "출처를 알 수 없는 앱" 확인창은 뜰 수 있습니다(스토어 미등록 APK의 정상 절차). **"유해한 앱 차단됨" 위험 신호는 모두 제거**했습니다.

## 3. 🏠 Zero-Clutter 홈 — 마크 · 대화 · 연결 · 카테고리

첫 화면에 남긴 것은 네 가지뿐입니다.

1. **은은하게 빛나는 알파 마크**(어벤져스 A 로고)와 한 줄 인사
2. **대화 입력창 + 마이크**(카메라·자동 판단 표시·보내기)
3. **연결 도구 상태 바** — 제미나이 · Groq · Samba · 라우터의 점/상태(연결·한도 카운트다운). 누르면 그 AI의 접속 상태 시트
4. **카테고리 6칩** — 📚 지식 도서관 · 💬 AI TALK · 🚀 드림팀 · ✨ 스튜디오 · ⏰ 예약 · ⋯ 더보기

- 홈에서는 상단 AI 상태 바와 하단 탭바를 숨겨 화면을 비웁니다(다른 화면에서는 그대로).
- 이전에 홈에 있던 추천 칩 6개·현황 카운터·설명 카드는 **첫 화면에서 걷어냈습니다**(기능은 카테고리·더보기·설정에 그대로).

## 4. 🗄️ 데이터는 백데이터로 — 부를 때만 서랍이 열립니다

- 지식 도서관의 8서가·논문·교과·전공서적 70권·강사 28명 데이터는 **화면에 미리 뿌리지 않습니다.** 로컬 JSON/캐시(`jarvisOne.knowledgeLibrary.v1`)에만 대기합니다.
- 여는 방법 두 가지:
  1. 카테고리 칩(📚 등)을 탭 → 해당 화면이 **전면 서랍**으로 열립니다.
  2. 대화창에 **"지식 도서관" · "중2 시험" · "AI 논문" · "오늘의 복습"** 처럼 말하면 그 서랍이 열리고, 말한 내용이 **서가/검색어로 반영**됩니다(예: "중2 시험" → 중등 교과 서가 + 중2 시험 카드). 이 경로는 AI를 부르지 않아 무료 한도를 쓰지 않습니다.
- 닫기는 **✕ · 뒤로가기 · Esc · 서랍 바깥 탭** 어느 쪽이든 즉시 깨끗한 홈으로 돌아갑니다.
- 서랍 안에서도 각 화면은 그대로 동작합니다(서가 필터·리더·AI 해설·예약 실행·채팅 등).

## 5. 검증 (자가 점검)

| 구분 | 결과 |
| --- | --- |
| 문법 | `node --check` — `web/js/*.js` 25개 + `sw.js` + `tools/*.js` 전부 통과 |
| 새 단위 `tools/test-v164-unit.js` | 통과 — 버전 1.6.4, 카테고리 11종·가드, "지식 도서관/중2 시험/AI 논문" 감지(열기 8문장) vs 일반 문장 5개(열지 않음) |
| 회귀 단위 | `test-one-unit` · `test-brain-unit` · `test-inspector-unit` · `test-twin-unit` · `test-parts-unit` · `test-fallback-429` · `test-dreamteam-unit` 모두 통과 |
| 새 E2E `tools/browser-e2e-v164.py` | **전부 통과** — 390×844: 홈 4요소만·데이터 0·카테고리 6 / 서랍 열고 닫기(X·Esc·뒤로가기) / 대화 "중2 시험"→서가 반영·AI 호출 0 / 카테고리 4종 / 지식 기능(9분야·중2 시험·CLRS·챕터 30+·AI 해설) / 320·390·1280 넘침 0 / 다크 / 저장소 차단 / 콘솔 오류 0 |
| APK | **4,345,909B** · `versionCode 14` · `versionName 1.6.4` · SHA-256 `4ddd2ac4c28c7a462d1761302e325c18ccfa4e85d6f8a07e5df4601a896be40a` · Release 서명(RSA 2048, v2, `CN=Kang Hunhui…`) · `debuggable=false` · 제한 권한 0 · `apksigner verify` = Verifies |
| 스크린샷 | `downloads/alpha-v164-01-clean-home-390.png` ~ `08-storage-blocked-360.png` |

## 6. 남은 것

- 집 PC의 사설 IP 평문(`http://192.168.x.x:8000`)은 안드로이드 정책상 막힙니다 → mDNS 이름(`*.local`)이나 https 터널로 안내.
- 릴리스 키 분실 시 이후 업데이트가 불가능합니다 → `/workspace/work/jarvis-release.jks`와 비밀번호를 안전하게 보관.
- GitHub Actions 워크플로(`docs/workflows/build-apk.yml`)는 아직 **디버그 APK**를 만듭니다(릴리스 키는 저장소에 없는 것이 정상). 필요하면 Secrets로 릴리스 서명을 붙입니다.
