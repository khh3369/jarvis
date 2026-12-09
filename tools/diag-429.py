#!/usr/bin/env python3
"""v1.4.1 진단: 모든 호출을 429로 막았을 때 말풍선 도배 · 배지 상태 확인"""
import json, os, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = "/workspace/projects/jarvis/web"
PORT = 8871
OUT = "/workspace/downloads"
os.makedirs(OUT, exist_ok=True)
NOW = int(time.time() * 1000)

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                       cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.0)

settings = {"auto": True, "mode": "free", "paidAI": "claude", "theme": "light", "font": "normal",
            "kakao": False, "speak": False, "speechRate": 1.0, "demo": False, "trial": False,
            "trialNoticeSeen": False,
            "models": {"gemini": {"fast": "gemini-2.5-flash", "strong": "gemini-2.5-pro"},
                       "openrouter": {"fast": "google/gemma-4-31b-it:free", "strong": "nvidia/nemotron-3-ultra-550b-a55b:free"},
                       "openai": {"fast": "gpt-5-mini", "strong": "gpt-5.2"},
                       "anthropic": {"fast": "claude-haiku-4.5", "strong": "claude-sonnet-5"},
                       "local": {"fast": "hermes3", "strong": "hermes3"}},
            "keys": {"gemini": [{"id": "k1", "key": "AIzaSyDiagGemini00000000000000000000", "at": NOW, "label": "열쇠 1"}],
                     "openrouter": [], "openai": [], "anthropic": []},
            "activeKey": {"gemini": "k1"},
            "local": {"base": "", "key": "magpie", "model": "hermes3"}, "lastMode": "auto", "seenIntro": True}

hits = []

def limiter(route, request):
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST, GET, OPTIONS"}, body="")
    hits.append(time.time())
    route.fulfill(status=429, headers={"content-type": "application/json", "access-control-allow-origin": "*", "retry-after": "8"},
                  body=json.dumps({"error": {"code": 429, "message": "Resource has been exhausted (e.g. check quota).", "status": "RESOURCE_EXHAUSTED"}}))

try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page = ctx.new_page()
        page.route("**/chat/completions", limiter)
        page.route("https://api.github.com/**", lambda r, q: r.fulfill(status=200, content_type="application/json", body='{"total_count":0,"items":[]}'))
        page.add_init_script("try{localStorage.setItem('jarvisOne.settings.v1', %s);}catch(e){}" % json.dumps(json.dumps(settings, ensure_ascii=False)))
        page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
        time.sleep(0.8)
        print("BADGE(before):", page.locator("#brand-state").inner_text())
        page.click('#tabbar [data-tab="talk"]')
        time.sleep(0.4)
        page.click("#talk-new")
        page.fill("#nr-topic", "자비스원과 같은 의미를 가진 이름으로 변경하고 싶어 이름을 만들어")
        page.click("#nr-go")
        t0 = time.time()
        page.wait_for_function("() => window.J && window.J.talk && window.J.talk.running === false", timeout=120000)
        print("elapsed %.1fs, calls=%d" % (time.time() - t0, len(hits)))
        stream = page.locator("#talk-stream").inner_text()
        n429 = stream.count("무료 한도(429)")
        print("429 bubbles:", n429)
        print("sys count:", stream.count("단계"))
        print("BADGE(after):", page.locator("#brand-state").inner_text())
        page.screenshot(path=f"{OUT}/diag-429-before.png", full_page=True)
finally:
    srv.terminate()
