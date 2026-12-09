# JARVIS ONE v1.3.0 — 🔍 앱 분해 (APK 정적 분석)

- 배포일: 2026-12-10
- versionCode 4 / versionName 1.3.0
- 웹: https://khh3369.github.io/jarvis/ · APK: https://khh3369.github.io/jarvis/jarvis-one-debug.apk
- 기존 `debate/`(AI TALK v1.3.4), `dreamteam/`(v1.0.0), `legacy/jarvis/`는 그대로 둡니다.

## 새 모듈

`🔍 앱 분해` — 다운로드한 APK를 **기기 안에서만** 뜯어보는 정식 모듈. 모듈 레지스트리에 등록되어
`⚙️ 설정 › 모듈 관리`에서 끄고 켤 수 있고(기본 ON), 하단 탭·스튜디오 칩(APK 뜯어보기)에서 바로 엽니다.

| 단계 | 구현 |
| --- | --- |
| ZIP | EOCD·중앙 디렉터리·ZIP64 대응, 항목·압축 전 크기·폴더 비중·ABI·큰 파일 목록 |
| AndroidManifest.xml | 바이너리 AXML(문자열 풀·start/end element·typed value) 직접 해석 → 패키지·버전·SDK·권한·컴포넌트·첫 화면·intent-filter·meta-data |
| 권한 | 70여 개 권한 + 규칙 기반 분류(위험/특수/보통/기타)와 한국어 설명 |
| DEX | 문자열 풀(MUTF-8)·클래스 정의·타입·메서드/필드 수, 패키지 상위, SDK/프레임워크 36종 탐지, HTTP(S) 주소, 키·비밀번호 의심 문자열 |
| assets | HTML/JS/CSS/JSON/XML 등 텍스트 코드 목록 → 시트에서 열람·복사·저장 |
| AI | 추출 요약을 AI에 넘겨 구조·운영 방식 해설. 열쇠 없으면 기기 안 규칙 요약(체험) |
| 연결 | `🛠️ 이 구조로 앱 만들기`(AI TALK 앱 빌더) · `💬 오마주 토론`(역설계) · `.md` 보고서 · 매니페스트 `.xml` 저장 |
| 심화 | JADX(PC)·AppManager(폰)·Apktool 안내와 공식 릴리스 링크 |

## 직접 구현한 부분

- `DecompressionStream('deflate-raw')`이 있으면 그것을 쓰고, 없으면 **자체 raw DEFLATE 해제기**(fixed/dynamic/stored, length·distance)로 풉니다.
- ZIP·AXML·DEX 파서는 라이브러리를 번들하지 않고 형식 사양대로 작성했습니다.
- 파일은 전송하지 않습니다. AI 요약을 누를 때 추출 요약문만 전송합니다.

## 검증한 오픈소스 (GitHub API, 2026-12-10)

| 저장소 | 스타 | 라이선스 | 최근 푸시 | 역할 |
| --- | --- | --- | --- | --- |
| skylot/jadx | 52,274 | Apache-2.0 | 2026-12-09 | 전체 Java/Kotlin 디컴파일 |
| iBotPeaches/Apktool | 27,510 | Apache-2.0 | 2026-12-07 | 매니페스트·리소스 디코딩 표준 |
| MuntashirAkon/AppManager | 9,873 | 커스텀(기타) | 2026-11-03 | 폰에서 앱 상세·권한 확인 |
| androguard/androguard | 6,487 | Apache-2.0 | 2026-10-25 | 파이썬 정적 분석 |
| Stuk/jszip | 10,408 | MIT(저장소 표기 기타) | 2026-09-09 | ZIP 구조 대조 |
| chenquincy/app-info-parser | 533 | MIT | 2026-02-03 | JS AXML 해석 대조 |
| DeviceFarmer/adbkit-apkreader | 14 | Apache-2.0 | 2026-12-03 | Node APK 리더 대조 |
| hsiafan/apk-parser | 1,280 | BSD-2-Clause | 2022-05-21 (아카이브) | 권한·컴포넌트 모델 참고 |

`gh search repos "apk parser"`, `"app-info-parser"`로 후보를 찾고, `gh api repos/{owner}/{repo}`로
스타·포크·최근 푸시·라이선스·아카이브 여부를 확인했습니다. 코드는 복사하지 않았습니다.

## 테스트

- 단위 테스트 `tools/test-inspector-unit.js` — **55개 통과**
  - 자체 inflate ↔ `zlib.deflateRawSync` 바이트 대조(level 0·1·6·9, 난수·반복·혼합 65만B)
  - 실제 APK(jarvis-one-debug.apk): 패키지·버전·minSdk/targetSdk·권한·첫 화면·AXML 직렬화·DEX 클래스/메서드/문자열·서명 흔적
  - **aapt2 dump badging과 패키지·versionCode·versionName·minSdk·targetSdk·권한 6개 전부 일치**
  - AppManager v4.1.1(28MB) 교차 확인: 권한 63개, activity 39, DEX 6, 주소 16, 문자열 상한 150,000
- E2E `tools/e2e-v130-inspector.py` — **58개 통과** (실제 Chromium 390×844)
  - 탭 7개(최소 폭 53px), 모듈 OFF/ON, 실제 APK 분석, 권한·구성요소·DEX 검색·assets 코드 열람·AI 요약·오픈소스 카드
  - 두 APK 모두 가로 넘침 0, 콘솔/페이지 오류 0
  - 보고서 .md 다운로드, AI TALK 오마주 토론 연결까지 확인
  - 스크린샷: `downloads/jarvis-v130-390-inspector-01~10*.png`
- 기존 회귀: `tools/test-one-unit.js`, `tools/e2e-one.py`(49개) 모두 통과
- 배포 실주소 확인 `tools/browser-live-v130.py` — **12개 통과**: GitHub Pages `/web/`에서 앱 분해 탭 → 배포 APK를 실제 내려받아 분석(v1.3.0·SHA-256·DEX·assets·AI 요약), `downloads/jarvis-v130-live-390-inspector.png`
- 배포 확인: `/`, `/web/`, `/web/js/inspector.js`, `/web/sw.js`, `/jarvis-one-debug.apk` 모두 HTTP 200 · 서버 APK SHA-256 `d8fec47d…d54708e`(로컬과 동일)

## 한계

- `resources.arsc`를 풀지 않아 앱 이름·아이콘은 리소스 참조로 표시됩니다.
- 난독화된 메서드 본문 전체 디컴파일은 하지 않습니다(JADX/AppManager 영역).
- 160MB를 넘는 APK·XAPK·분할 APK는 지원하지 않습니다.
- 문자열 검색은 앞 150,000개까지입니다.
