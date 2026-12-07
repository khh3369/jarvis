#!/usr/bin/env bash
# web/ 의 PWA 를 APK assets 로 복사합니다. (web 을 고친 뒤 실행)
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf android/app/src/main/assets/www
mkdir -p android/app/src/main/assets/www
cp -r web/. android/app/src/main/assets/www/

# APK 내부(file://)에서는 버전 쿼리가 필요 없으므로 제거합니다.
if [ -f android/app/src/main/assets/www/index.html ]; then
  sed -i 's/\.css?v=[0-9.]*/\.css/g; s/\.js?v=[0-9.]*/\.js/g' android/app/src/main/assets/www/index.html || true
fi

echo "synced $(find android/app/src/main/assets/www -type f | wc -l) files"
