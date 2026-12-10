#!/usr/bin/env python3
"""알파 에이전트 v1.6.2 — 배포된 사이트 실시간 확인 (390×844)

https://khh3369.github.io/jarvis/web/ 를 실제로 열어
버전 · 다국어 인사(마중 없음) · 무료 AI 4대 · 1분 세팅 마법사 · 넘침 · 콘솔 오류를 확인합니다.
실행: LD_LIBRARY_PATH=/workspace/work/libs/extract/usr/lib/x86_64-linux-gnu python3 tools/check-live-v162.py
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
        time.sleep(1.4)
        ok(page.title().startswith("알파 에이전트"), "라이브 타이틀: " + page.title())
        ok(page.locator(".brand-text h1").inner_text().strip() == "알파 에이전트", "라이브 상단 브랜드")
        ver = page.evaluate("() => J.VERSION")
        ok(ver == "1.6.2", "라이브 버전 " + str(ver))
        ok(page.locator("#screen-home").is_visible(), "라이브 첫 화면 = 알파 홈")
        body = page.inner_text("body")
        ok("마중" not in body, "화면에 '마중' 문구 없음")
        hi = page.locator("#kore-hi").inner_text()
        ok(hi in ["안녕하세요", "Hello", "Bonjour", "こんにちは", "Hola", "Ciao", "Hallo", "Olá"], "다국어 인사: " + hi)
        ok(page.locator("#kore-greet-sub").inner_text().startswith("알파입니다"), "부제 알파입니다")
        chips = page.locator(".ai-chip .ai-tx b").all_inner_texts()
        ok(len(chips) == 4, "상태 바 무료 4대: " + str(chips))
        ok(page.locator("#kore-chips .chip").count() >= 6, "빠른 지시 칩")
        page.evaluate("() => J.settings.wizard()")
        time.sleep(0.9)
        ok(page.locator(".wz-step").count() == 4, "1분 세팅 마법사 4단계")
        ok("2026-07-30" in page.locator(".wz-retired").inner_text(), "GitHub Models 종료 안내")
        page.screenshot(path=f"{OUT}/alpha-v162-13-live-wizard-390.png")
        page.evaluate("() => J.closeSheet(true)")
        time.sleep(0.4)
        ok(page.evaluate("() => document.documentElement.scrollWidth <= 391"), "가로 넘침 없음")
        ok(len(errors) == 0, "콘솔/페이지 오류 0 " + str(errors[:3]))
        page.screenshot(path=f"{OUT}/alpha-v162-14-live-home-390.png")
        b.close()
finally:
    pass

print("실패:", fails if fails else "없음")
sys.exit(1 if fails else 0)
