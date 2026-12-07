# J.A.R.V.I.S. — 나만의 모바일 AI 비서

폰에서 **말하고, 찍고, 묻는** 개인 비서 앱입니다.
내 PC(또는 서버)에서 돌리는 **Hermes / OpenAI 호환 API** 에 직접 붙어서 동작하고,
대화·설정은 **이 기기 안에만** 저장합니다.

- **PWA**: GitHub Pages 주소를 Chrome 으로 열고 "앱 설치" → 홈 화면 아이콘
- **APK**: GitHub Releases 에서 `jarvis-debug.apk` 내려받아 설치 (갤럭시 S25 등 Android 8.0+)

| | 주소 |
|---|---|
| 저장소 | https://github.com/khh3369/jarvis |
| PWA (GitHub Pages) | https://khh3369.github.io/jarvis/ |
| APK 내려받기 | https://github.com/khh3369/jarvis/releases/latest |
| 예비 PWA 주소 (Pages 전) | https://rawcdn.githack.com/khh3369/jarvis/main/web/index.html |

| 첫 화면 | 대화 화면 |
|---|---|
| ![첫 화면](docs/screenshots/pwa-home.png) | ![대화](docs/screenshots/chat-view.png) |

---

## 1. 무엇을 할 수 있나

- **대화** — OpenAI 호환 `chat/completions` 스트리밍 응답. 대화는 여러 개로 나눠 보관.
- **카메라** — 앱 안에서 실시간 프리뷰(후면/전면 전환) + 셔터. 사진을 질문과 함께 보내면
  비전 모델이 설명합니다. 실시간 카메라가 막히는 환경에서는 **사진 찍기·갤러리 선택**으로 자동 안내.
- **음성 입력** — 한국어(ko-KR) 음성 인식. APK 에서는 안드로이드 음성 인식 화면을,
  웹에서는 브라우저 Web Speech 를 씁니다.
- **음성 출력** — 답변을 한국어 음성으로 읽어 줍니다(켜고 끔). APK 는 안드로이드 TTS,
  웹은 `speechSynthesis`. 답변마다 [읽기] 버튼으로 다시 들을 수 있습니다.
- **빠른 명령 칩** — "지금 보이는 것 설명", "3줄로", "번역", "코드 오류" 등 한 번에 실행.
- **HUD UI** — 어두운 아크리액터 스타일, 안전영역(`env(safe-area-inset-bottom)`) 대응,
  오프라인에서도 앱 껍데기는 열립니다(서비스 워커 캐시).

---

## 2. 연결 준비 (Hermes / OpenAI 호환 서버)

앱은 **OpenAI 형식**만 알면 됩니다. Hermes, Ollama, LM Studio, llama.cpp server, vLLM 모두 가능합니다.

```bash
# 예: Hermes (또는 사용하는 서버의 실행 명령)
hermes serve --host 0.0.0.0 --port 8000
```

> `--host 0.0.0.0` 으로 띄워야 폰에서 접속할 수 있습니다. 기본값이 `127.0.0.1` 이면 PC 안에서만 됩니다.

PC 의 내부 IP 를 확인합니다.

```bash
# macOS / Linux
ipconfig getifaddr en0        # macOS
hostname -I                   # Linux
# Windows
ipconfig                      # IPv4 주소 (예: 192.168.0.10)
```

앱 **⚙ 설정 → 서버 주소** 에 아래처럼 넣습니다.

```
http://192.168.0.10:8000/v1
```

- API 키가 필요하면 같이 넣습니다(없으면 비워 두세요).
- **모델 이름**은 [모델 불러오기] 로 서버 목록에서 고르거나 직접 입력합니다.
- **[연결 테스트]** → `연결됨 · 12ms · 모델 3개` 처럼 나오면 성공입니다.

### 주소 규칙

| 입력 | 실제로 호출하는 곳 |
|---|---|
| `http://192.168.0.10:8000/v1` | `.../v1/chat/completions` |
| `http://192.168.0.10:8000` | `.../v1/chat/completions` (자동 보정) |
| `https://abc.trycloudflare.com/v1` | `.../v1/chat/completions` |
| `.../v1/chat/completions` | 그대로 사용 |

### ⚠️ 웹(PWA)과 APK의 차이 — 꼭 읽어 주세요

| | APK | PWA (GitHub Pages) |
|---|---|---|
| `http://192.168.x.x` 로컬 서버 | ✅ 바로 됨 | ❌ 브라우저가 https→http 혼합 콘텐츠를 차단 |
| 외부 https 터널 주소 | ✅ | ✅ |
| 실시간 카메라 | ✅ | ✅ (https 이므로) |
| 음성 인식 | 안드로이드 음성 인식 화면 | Chrome/삼성 인터넷 Web Speech |
| 음성 출력 | 안드로이드 TTS | 브라우저 TTS(기기에 따라 다름) |

**집 안 Wi-Fi에서 쓰려면 APK 를 쓰세요.** PWA 로 로컬 서버를 쓰려면 서버를 https 로 열어야 합니다:

```bash
# Cloudflare Tunnel (무료, 설치 필요)
cloudflared tunnel --url http://localhost:8000
# → https://xxxx-xxxx.trycloudflare.com 주소를 /v1 과 함께 설정에 입력
```

### CORS

브라우저/WebView 에서 서버를 직접 부르므로 서버가 CORS 를 허용해야 합니다.

- 대부분의 로컬 서버는 기본 허용입니다.
- Ollama: `OLLAMA_ORIGINS=* ollama serve`
- 직접 만든 서버라면 `Access-Control-Allow-Origin: *` (또는 `null`, `https://khh3369.github.io`) 와
  `Access-Control-Allow-Headers: authorization, content-type` 를 응답에 넣어 주세요.
- APK 는 `file://` 페이지에서 요청하므로 `Origin: null` 로 보입니다.

---

## 3. APK 설치 (갤럭시 S25)

1. 폰에서 **https://github.com/khh3369/jarvis/releases/latest** 를 엽니다.
2. `jarvis-debug.apk` 를 내려받습니다.
3. 내려받은 파일을 누르면 "출처를 알 수 없는 앱" 안내가 나옵니다 →
   **설정 → 앱 → Chrome(또는 내 파일) → 앱 설치 허용** 을 켭니다.
4. 설치 후 앱을 엽니다. 첫 실행에서 **카메라·마이크 권한**을 허용합니다.
5. ⚙ 설정에서 서버 주소를 넣고 연결 테스트를 합니다.

> 이 APK 는 **디버그 키로 서명된 테스트 빌드**입니다. 스토어 배포용이 아니며,
> 업데이트할 때는 새 APK 를 다시 설치하면 됩니다(대화 기록은 유지).

---

## 4. PWA 설치

1. 폰 Chrome 에서 **https://khh3369.github.io/jarvis/** 를 엽니다.
2. 오른쪽 위 ⋮ → **앱 설치**(또는 **홈 화면에 추가**).
3. 홈 화면의 **JARVIS** 아이콘으로 실행하면 주소창 없는 앱처럼 열립니다.

> GitHub Pages 가 아직 켜지지 않았다면 저장소 **Settings → Pages → Source: GitHub Actions** 를
> 한 번 선택해 주세요. 이후 `web/` 이 바뀔 때마다 자동 배포됩니다.
>
> **Pages 없이 쓰는 예비 주소** (저장소가 공개이므로 바로 열립니다):
> `https://cdn.jsdelivr.net/gh/khh3369/jarvis@main/web/index.html`
> `https://raw.githack.com/khh3369/jarvis/main/web/index.html`
> 이 주소들도 https 라서 카메라·설치가 되지만, 서비스 워커/설치 동작은 GitHub Pages 쪽이 가장 안정적입니다.

---

## 5. 앱 사용법

| 버튼 | 기능 |
|---|---|
| ☰ | 대화 목록 (여러 대화, 삭제, 새 대화) |
| ⚙ | 서버 주소 · API 키 · 모델 · 시스템 프롬프트 · 음성 · 화면 켜두기 |
| 📷 (왼쪽) | 실시간 카메라 → 셔터 → 사진이 첨부됨 |
| 🖼 (입력창 안) | 갤러리에서 사진 선택 (최대 4장) |
| 🎤 | 음성 입력 (다시 누르면 정지) |
| ➤ | 전송 |

- 답변 아래 **[복사] [읽기]** 로 다시 복사하거나 읽어 들을 수 있습니다.
- 전송 중에는 **[중단]** 으로 스트리밍을 멈출 수 있습니다.
- 사진은 최대 1280px JPEG 로 줄여 보내고, 대화 기록에도 그대로 남습니다.
- 대화·설정은 `localStorage` 에만 저장됩니다. **내보내기**(JSON)로 백업할 수 있습니다.

---

### 자동 빌드(Actions) 켜기

지금 APK 는 같은 설정으로 직접 빌드해 Release 에 올려 두었습니다.
`main` 에 푸시할 때마다 자동으로 APK 를 다시 만들고 싶다면, 아래 두 파일을
저장소의 `.github/workflows/` 로 옮기면 됩니다.

- `docs/workflows/build-apk.yml` → `.github/workflows/build-apk.yml`
- `docs/workflows/pages.yml` → `.github/workflows/pages.yml`

GitHub 웹에서 **Add file → Create new file** 로 경로 `.github/workflows/build-apk.yml` 을 입력하고
`docs/workflows/build-apk.yml` 내용을 붙여 넣으면 됩니다. (Pickle 의 GitHub 연결에는
워크플로 파일을 만들 권한이 없어, 이 두 파일은 `docs/` 에 보관해 두었습니다.)

## 6. 저장소 구조

```
web/                       PWA (그대로 GitHub Pages 로 배포)
  index.html               화면 구조
  app.css                  HUD 스타일 (외부 CDN·폰트 없음)
  app.js                   설정·대화·카메라·음성·API 스트리밍
  manifest.json            PWA 설치 정보
  sw.js                    서비스 워커 (앱 껍데기 오프라인 캐시)
  icons/                   SVG + PNG 아이콘
android/                   Android Studio / Gradle Kotlin 프로젝트
  app/src/main/java/com/pickle/jarvis/MainActivity.kt
  app/src/main/AndroidManifest.xml
  app/src/main/assets/www/ web/ 복사본 (tools/sync-assets.sh 로 갱신)
docs/workflows/
  build-apk.yml            APK 빌드 → Artifact + Release(v1.0.0)  (자동 빌드용, 아래 설명 참고)
  pages.yml                web/ → GitHub Pages 배포               (Actions 배포용)
.github/workflows/         (아직 없음 — 아래 "자동 빌드" 참고)
tools/
  make_icons.py            아이콘 생성
  sync-assets.sh           web/ → android assets 동기화
  verify.py                문법·구조 검사
```

### 로컬 빌드

```bash
# APK (JDK 17 + Android SDK 필요)
cd android
./gradlew assembleDebug
# → app/build/outputs/apk/debug/app-debug.apk

# 웹만 확인
cd web && python3 -m http.server 8000   # https 가 아니라서 카메라는 갤러리 폴백
```

웹을 고친 뒤에는 `./tools/sync-assets.sh` 를 실행해 APK assets 를 맞춰 주세요.
(GitHub Actions 는 빌드 직전에 항상 자동으로 복사합니다.)

---

## 7. 문제 해결

| 증상 | 확인할 것 |
|---|---|
| `연결하지 못했습니다` | 서버가 켜져 있는지, `--host 0.0.0.0`, 같은 Wi-Fi, PC 방화벽 포트 허용 |
| PWA 에서만 실패 | https 페이지 → http 서버는 차단됩니다. APK 를 쓰거나 https 터널 사용 |
| `HTTP 404` | 주소 끝 `/v1` 확인, 서버가 OpenAI 경로를 제공하는지 확인 |
| `HTTP 401` | API 키 확인 |
| 카메라가 안 열림 | 권한 허용 여부, 다른 앱이 카메라 사용 중인지 확인. 그래도 안 되면 [사진 찍기·선택] |
| 음성이 안 됨 | 마이크 권한, 기기의 음성 인식 서비스(Google 앱) 설치 여부 |
| 답변이 비어 있음 | 모델 이름 확인, 서버 로그 확인 |
| 저장 공간 부족 | 대화 목록에서 오래된 대화 삭제 또는 JSON 내보내기 후 정리 |

---

## 8. 개인정보

- 서버 주소·API 키·대화·사진은 **브라우저/앱의 로컬 저장소**에만 있습니다. 이 저장소에는 아무 것도 올라가지 않습니다.
- 앱은 입력한 서버 주소로만 요청을 보냅니다(중계 서버 없음).
- 공용 PC 에서 쓰지 마세요. 폰을 잃어버렸다면 설정 → **이 기기의 모든 데이터 삭제**.
- 이 저장소는 공개 저장소입니다. **API 키를 파일에 적어 커밋하지 마세요.**

## 라이선스

개인 사용 목적의 프로젝트입니다. 아이콘과 UI 는 이 저장소에서 직접 만들었습니다.
