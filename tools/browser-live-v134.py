#!/usr/bin/env python3
"""AI TALK v1.3.4 — 배포된 페이지(깃허브 페이지) 390×844 실브라우저 확인
   · 실제 배포본이 1.3.4인지, 401 키-주소 불일치 카드가 뜨는지
   · 전원 실패 시 가운데 일괄 해결 카드가 뜨고 2단계로 넘어가지 않는지
   · 390px 가로 넘침 0, pageerror 0
"""
import json
import os
import sys
from playwright.sync_api import sync_playwright

LIVE = "https://khh3369.github.io/jarvis/debate/"
OUT = "/workspace/downloads"
GEM_KEY = "AIzaSyLIVEgeminiKey0000000000000000"
fails = []

def ok(cond, label, extra=""):
    if cond:
        print("  ✓ " + label)
    else:
        fails.append(label)
        print("  ✗ " + label + ("  ← " + str(extra) if extra else ""))

ALL_IDS = ["chatgpt", "codex", "sora", "claude", "claudecode", "gemini", "gemma", "notebooklm",
           "grok", "perplexity", "llama", "openclaw", "mistral", "kanana", "sakana", "muse"]
MODEL = "openai/gpt-4o-mini:free"

def settings(enabled):
    return {
        "demo": False, "tab": "debate", "rounds": 1, "oneStop": False,
        "codeAuto": False, "codeAutoDefaultV130": True, "speedDefaultV123": True,
        "connection": {"preset": "openrouter", "baseUrl": "https://openrouter.ai/api/v1",
                       "apiKey": GEM_KEY, "model": "", "geminiFallbackKey": "", "keyVault": []},
        "ais": [{"id": i, "model": MODEL, "enabled": i in enabled} for i in ALL_IDS],
        "custom": [], "groups": []
    }

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--no-sandbox"])
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                              is_mobile=True, has_touch=True)
    page = ctx.new_page()
    page_errors, console_errors = [], []
    page.on("pageerror", lambda e: page_errors.append(str(e)))
    page.on("console", lambda m: console_errors.append(m.text)
            if (m.type == "error" and "Failed to load resource" not in m.text) else None)

    page.goto(LIVE, wait_until="networkidle", timeout=60000)
    page.wait_for_selector("#btn-start", timeout=30000)
    ver = page.evaluate("() => { const b = document.getElementById('btn-update'); return b ? b.textContent.trim() : ''; }")
    ok(ver == "v1.3.4", "배포본 버전 표시 " + ver, ver)
    page.evaluate("""(s) => localStorage.setItem('aiDebate.settings.v1', JSON.stringify(s))""",
                  settings(["chatgpt", "claude"]))
    page.reload(wait_until="networkidle")
    page.wait_for_selector("#btn-start", timeout=30000)
    page.wait_for_timeout(800)
    page.route("**/chat/completions", lambda route: route.fulfill(
        status=401, content_type="application/json",
        body=json.dumps({"error": {"message": "No auth credentials found", "code": 401}})))

    print("[1] 연결 탭에서 시작 → 탭 표시 '대화방'")
    page.click('#tabbar [data-tab="conn"]')
    page.wait_for_timeout(300)
    page.evaluate("""() => { const el = document.getElementById('topic');
        el.value = '배포본 확인'; el.dispatchEvent(new Event('input', { bubbles: true })); }""")
    page.click("#btn-start")
    page.wait_for_timeout(900)
    on = page.evaluate("() => [...document.querySelectorAll('#tabbar .tabbtn.on')].map(b => b.dataset.tab)")
    ok(on == ["debate"], "탭 표시가 대화방", on)

    print("\n[2] 401 카드 → 가운데 일괄 해결 카드")
    page.wait_for_selector(".speech-error", timeout=40000)
    title = page.locator(".speech-error .se-title").first.inner_text()
    ok("주소" in title, "키-주소 불일치 카드: " + title, title)
    page.wait_for_selector("#fix-panel:not([hidden])", timeout=60000)
    txt = page.locator("#fix-panel").inner_text()
    ok("모두 답을 못 받았어요" in txt, "일괄 해결 카드 제목")
    ok("HTTP" not in txt, "겉면에 코드 번호 없음")
    ok(page.evaluate("() => document.querySelectorAll('#critiques .crit').length") == 0, "2단계로 넘어가지 않음")
    box = page.evaluate("""() => { const c = document.querySelector('.fp-card').getBoundingClientRect();
        const b = document.querySelector('.fp-primary').getBoundingClientRect();
        return { top: c.top, bottom: c.bottom, vh: innerHeight, bw: b.width, bh: b.height }; }""")
    ok(box["top"] >= 0 and box["bottom"] <= box["vh"], "카드가 한 화면에", box)
    ok(box["bh"] >= 44 and box["bw"] > 200, "주 버튼이 큼직함", box)
    o = page.evaluate("() => ({ docW: document.documentElement.scrollWidth, vw: innerWidth })")
    ok(o["docW"] <= o["vw"] + 1, "390px 가로 넘침 없음", o)
    page.screenshot(path=os.path.join(OUT, "ai-talk-v134-live-390.png"))

    ok(len(page_errors) == 0, "pageerror 0건", page_errors[:3])
    ok(len(console_errors) == 0, "console.error 0건", console_errors[:3])
    browser.close()

print("\n" + ("모두 통과" if not fails else f"실패 {len(fails)}건: {fails}"))
sys.exit(1 if fails else 0)
