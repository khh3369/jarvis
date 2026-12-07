#!/usr/bin/env bash
# web/ 의 PWA 를 APK assets 로 복사합니다. (web 을 고친 뒤 실행)
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf android/app/src/main/assets/www
mkdir -p android/app/src/main/assets/www
cp -r web/. android/app/src/main/assets/www/
echo "synced $(find android/app/src/main/assets/www -type f | wc -l) files"
