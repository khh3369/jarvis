#!/usr/bin/env python3
"""JARVIS ONE v1.3.0 — 배포된 GitHub Pages 실주소 확인 (390×844)
   · /web/ 로드 → 앱 분해 탭 → '내 앱(JARVIS ONE)으로 해보기'로 배포 APK를 실제 내려받아 분석
실행: LD_LIBRARY_PATH=/workspace/tmp/chlibs/usr/lib/x86_64-linux-gnu python3 tools/browser-live-v130.py
"""
import os, sys, time
from playwright.sync_api import sync_playwright

URL = "https://khh3369.github.io/jarvis/web/"
OUT = "/workspace/downloads"
fails = []
def ok(c, label, extra=""):
    if c: print("  ✓ " + label)
    else:
        fails.append(label); print("  ✗ " + label + ("  ← " + str(extra) if extra else ""))

errors = []
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR", is_mobile=True, has_touch=True)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    def on_console(m):
        if m.type == "error" and "status of 403" not in m.text and "status of 429" not in m.text:
            errors.append(m.text)
    page.on("console", on_console)
    page.goto(URL, wait_until="load", timeout=60000)
    time.sleep(1.4)
    if page.locator("#intro-go").count():
        page.click("#intro-go"); time.sleep(0.4)

    print("\n[1] 배포 주소 · 버전")
    ok("JARVIS ONE" in page.title(), "페이지 제목", page.title())
    tabs = page.evaluate("() => [...document.querySelectorAll('#tabbar .tabbtn')].filter(b=>!b.hidden).map(b=>b.dataset.tab)")
    ok("inspector" in tabs, "배포본에 앱 분해 탭", tabs)
    page.click('[data-tab="settings"]'); time.sleep(0.5)
    ok("v1.3.0" in page.inner_text("#set-root"), "설정에 v1.3.0 표시")
    href = page.locator('#set-root a:has-text("APK")').first.get_attribute("href")
    ok(href == "https://khh3369.github.io/jarvis/jarvis-one-debug.apk", "APK 링크 절대 주소", href)

    print("\n[2] 배포 APK를 내려받아 실제 분석")
    page.click('[data-tab="inspector"]'); time.sleep(0.4)
    page.click("#insp-sample")
    page.wait_for_selector("#insp-result.ready", timeout=120000)
    time.sleep(0.8)
    head = page.inner_text(".insp-head")
    ok("com.pickle.jarvis" in head, "패키지명", head.split("\n")[:3])
    ok("v1.3.0" in head, "배포 APK 버전 1.3.0", head)
    ok("SHA-256" in head, "SHA-256")
    page.click('.insp-tabs [data-insp-tab="dex"]'); time.sleep(0.6)
    ok(page.locator(".dlrow").count() >= 2, "DEX 목록")
    page.click('.insp-tabs [data-insp-tab="assets"]'); time.sleep(0.6)
    ok(page.locator(".arow").count() >= 10, "assets 코드 목록")
    page.click('.insp-tabs [data-insp-tab="overview"]'); time.sleep(0.4)
    page.click("#insp-ai-go"); time.sleep(1.0)
    ok("한 줄 요약" in page.inner_text("#insp-ai-out"), "AI 요약(체험)")
    w = page.evaluate("() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)")
    ok(w <= 391, "가로 넘침 없음", w)
    path = os.path.join(OUT, "jarvis-v130-live-390-inspector.png")
    page.screenshot(path=path)
    print("    📸 " + path)

    ok(len(errors) == 0, "콘솔/페이지 오류 0", errors[:3])
    b.close()

print("\n결과: " + ("모두 통과" if not fails else f"{len(fails)}건 실패 → " + ", ".join(fails)))
sys.exit(0 if not fails else 1)
