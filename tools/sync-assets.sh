#!/usr/bin/env bash
# web/ 의 통합 앱을 APK assets(www) 로 복사합니다. (web 을 고친 뒤 실행)
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf android/app/src/main/assets/www
mkdir -p android/app/src/main/assets/www
cp -r web/. android/app/src/main/assets/www/
# APK 안에서는 버전 쿼리를 쓰지 않습니다.
if [ -f android/app/src/main/assets/www/index.html ]; then
  sed -i 's/\.css?v=[0-9.]*/.css/g; s/\.js?v=[0-9.]*/.js/g' android/app/src/main/assets/www/index.html || true
fi
echo "synced $(find android/app/src/main/assets/www -type f | wc -l) files"
