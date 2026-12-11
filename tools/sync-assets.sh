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
# v1.6.4 — 문서(.md)는 APK 자산에 넣지 않습니다(앱 크기·해시 고정, v1.6.3과 동일 정책)
find android/app/src/main/assets/www -name "*.md" -delete
echo "synced $(find android/app/src/main/assets/www -type f | wc -l) files"
