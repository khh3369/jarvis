#!/usr/bin/env python3
"""AI TALK v1.3.3 — 라이브(깃허브 페이지) 실제 Chromium 390px 검증"""
import os
import sys
from playwright.sync_api import sync_playwright

URL = "https://khh3369.github.io/jarvis/debate/"
OUT = "/workspace/downloads/ai-talk-v133-screenshots"
os.makedirs(OUT, exist_ok=True)
fails = []
def ok(cond, label, extra=""):
    if cond:
        print("  ✓ " + label)
    else:
        fails.append(label)
        print("  ✗ " + label + ("  ← " + str(extra) if extra else ""))

try:
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox"])
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                                  is_mobile=True, has_touch=True, service_workers="block")
        page = ctx.new_page()
        console_errors, page_errors = [], []
        page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: page_errors.append(str(e)))

        page.goto(URL, wait_until="networkidle")
        page.wait_for_selector("#btn-start", timeout=20000)
        page.wait_for_timeout(1200)

        print("[1] 라이브 버전 표시")
        ok(page.inner_text("#btn-update").strip() == "v1.3.3", "상단 버전 v1.3.3", page.inner_text("#btn-update"))
        ver = page.evaluate("() => fetch('version.json?x=' + Date.now()).then(r => r.json()).then(j => j.version)")
        ok(ver == "1.3.3", "라이브 version.json 1.3.3", ver)

        print("\n[2] 연결 탭 — 보조 Gemini 키 · 키 보관함 (390px)")
        page.click('#tabbar [data-tab="conn"]')
        page.wait_for_timeout(300)
        page.click('#mode-seg [data-mode="real"]')
        page.wait_for_timeout(300)
        ok(page.locator("#keyvault").is_visible(), "🔑 키 보관함 표시")
        ok(page.locator("#f-gemini-fallback").is_visible(), "보조 Gemini 무료 키 칸 표시")
        o = page.evaluate("() => ({docW: document.documentElement.scrollWidth, vw: window.innerWidth})")
        ok(o["docW"] <= o["vw"] + 1, "390px 가로 넘침 없음", o)

        page.select_option("#kv-service", "openrouter")
        page.fill("#kv-key", "sk-or-live-check-0001")
        page.click("#kv-add-btn")
        page.wait_for_timeout(300)
        ok(page.locator("#kv-list .kv-item").count() == 1, "보관함에 키 추가")
        ok("OpenRouter #1" in page.locator("#kv-list").inner_text(), "자동 라벨 OpenRouter #1")
        page.locator("#kv-list .kv-item .kv-main").first.click()
        page.wait_for_timeout(300)
        ok(page.input_value("#f-key") == "sk-or-live-check-0001", "누르면 주 키로 전환", page.input_value("#f-key"))
        page.screenshot(path=os.path.join(OUT, "01-라이브-연결탭-키보관함-390.png"), full_page=True)

        print("\n[3] 5개 탭")
        for t in ["debate", "ais", "conn", "tools", "history"]:
            page.click(f'#tabbar [data-tab="{t}"]')
            page.wait_for_timeout(180)
            vis = page.evaluate("""(t) => { const p = document.getElementById('pane-'+t);
                return !!p && !p.hidden && getComputedStyle(p).display !== 'none'; }""", t)
            ok(vis, f"{t} 탭 표시")

        print("\n[4] 오류 점검")
        ok(len(page_errors) == 0, "pageerror 0건", page_errors[:3])
        ok(len(console_errors) == 0, "console.error 0건", console_errors[:3])
        for c in console_errors[:5]:
            print("   console:", c)
        browser.close()
finally:
    pass

print("\n" + ("모두 통과" if not fails else f"실패 {len(fails)}건: {fails}"))
sys.exit(1 if fails else 0)
