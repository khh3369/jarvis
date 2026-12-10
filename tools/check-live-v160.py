#!/usr/bin/env python3
"""알파 에이전트 v1.6.0 — 배포된 사이트 실시간 확인 (390×844)
   https://khh3369.github.io/jarvis/web/ 를 실제로 열어 브랜드·마중 홈·아이콘·콘솔 오류를 확인합니다.
실행: LD_LIBRARY_PATH=/workspace/work/libs/extract/usr/lib/x86_64-linux-gnu python3 tools/check-live-v160.py
"""
import sys, time
from playwright.sync_api import sync_playwright

URL = "https://khh3369.github.io/jarvis/web/"
OUT = "/workspace/downloads"
errors, fails = [], []

def ok(c, l):
    print(("  \u2713 " if c else "  \u2717 ") + l)
    if not c: fails.append(l)

try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append("PAGEERROR " + str(e)))
        page.on("console", lambda m: errors.append("CONSOLE " + m.text)
                if m.type == "error" and "Failed to load resource" not in m.text else None)
        page.goto(URL, wait_until="networkidle", timeout=60000)
        time.sleep(1.2)
        ok(page.title().startswith("알파 에이전트"), "라이브 타이틀 알파 에이전트: " + page.title())
        ok(page.locator(".brand-text h1").inner_text().strip() == "알파 에이전트", "라이브 상단 브랜드")
        ok(page.locator("#screen-home").is_visible(), "라이브 첫 화면 = AI 마중 홈")
        ok(page.locator("#kore-core").is_visible(), "숨 쉬는 코어 표시")
        ok(page.locator("#kore-chips .chip").count() >= 6, "빠른 지시 칩")
        ver = page.evaluate("() => J.VERSION")
        ok(ver == "1.6.0", "라이브 버전 " + str(ver))
        icons = page.evaluate("""async () => {
          const out = [];
          for (const s of ['icons/icon-512.png','icons/icon-192.png','icons/icon-maskable-512.png','icons/favicon-64.png','icons/icon.svg']) {
            const r = await fetch(s, {cache:'no-store'}); out.push([s, r.status, (await r.blob()).size]);
          }
          return out;
        }""")
        ok(all(s == 200 and n > 500 for _, s, n in icons), "라이브 아이콘 5종 로드 " + str(icons))
        ok(page.evaluate("() => document.documentElement.scrollWidth <= 391"), "가로 넘침 없음")
        ok(len(errors) == 0, "콘솔/페이지 오류 0 " + str(errors[:3]))
        page.screenshot(path=f"{OUT}/alpha-v160-11-live-390.png")
        b.close()
finally:
    pass

print("실패:", fails if fails else "없음")
sys.exit(1 if fails else 0)
