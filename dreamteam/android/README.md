# 1인 AI 드림팀 — Android 껍데기

웹앱(`../`)을 WebView로 감싼 APK용 프로젝트입니다. 패키지 `com.khh3369.dreamteam`, 앱 이름 `1인 AI 드림팀`.

## 빌드

```bash
# 1) 웹 자산 동기화 (레포의 dreamteam/ → 앱 assets)
mkdir -p app/src/main/assets/www
cp -r ../*.html ../*.js ../*.css ../manifest.webmanifest ../sw.js ../icons app/src/main/assets/www/
rm -f app/src/main/assets/www/dreamteam-debug.apk

# 2) 빌드
JAVA_HOME=/workspace/build-tools/jdk-17.0.21.1+2 \
GRADLE_USER_HOME=/workspace/build-tools/gradle-home \
ANDROID_HOME=/workspace/build-tools/sdk \
./gradlew --offline :app:assembleDebug
# → app/build/outputs/apk/debug/app-debug.apk
```

빌드 결과를 `../dreamteam-debug.apk`로 복사하면 Pages 주소
`https://khh3369.github.io/jarvis/dreamteam/dreamteam-debug.apk` 로 그대로 배포됩니다.

## 왜 appassets인가

- `file://`로 열면 Origin이 `null`이라 OpenRouter·Gemini·OpenAI·Anthropic의 CORS/preflight가 막힙니다.
- `https://appassets.androidplatform.net/assets/www/index.html` 로 열면 정상 Origin이 붙어 `fetch`가 됩니다.
- `main.assets`의 파일을 `shouldInterceptRequest`가 그대로 돌려줍니다(외부 라이브러리 없음).
- 외부 링크(웹 챗·키 발급 페이지)는 기본 브라우저로 넘깁니다.
- `AndroidBridge.saveText(name, content)` 로 최종 완성본을 `.md`/`.txt`로 저장합니다.
- WebView 안에서는 서비스워커를 등록하지 않아 앱 업데이트가 캐시에 가리지 않습니다.

## 주의

- API 키는 앱의 `localStorage`(이 기기)에만 저장됩니다. 서버로 보내지 않습니다.
- `usesCleartextTraffic=false` — 호출하는 API는 모두 `https`입니다.
