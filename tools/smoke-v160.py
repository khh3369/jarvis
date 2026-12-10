#!/usr/bin/env python3
"""알파 에이전트 v1.6.0 — 기존 탭 회귀 스모크 (390×844)
   스튜디오·AI TALK·두뇌·드림팀·자동화·설정이 그대로 살아 있는지, 뒤로 가기가 홈으로 오는지,
   더보기에서 홈으로 갈 수 있는지, 콘솔 오류·가로 넘침이 없는지 확인합니다.
실행: LD_LIBRARY_PATH=/workspace/work/libs/extract/usr/lib/x86_64-linux-gnu python3 tools/smoke-v160.py
"""
import json, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = "/workspace/projects/jarvis/web"
OUT = "/workspace/downloads"
PORT = 8905
GKEY = "AIzaSyE2Ev160alpha0000000000000000000"
NOW = int(time.time() * 1000)
CORS = {"access-control-allow-origin": "*", "access-control-allow-headers": "*",
        "access-control-allow-methods": "POST, GET, OPTIONS"}

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                       cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.9)
errors, fails = [], []

def ok(c, l):
    print(("  \u2713 " if c else "  \u2717 ") + l)
    if not c: fails.append(l)

def api(route, request):
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers=CORS, body="")
    return route.fulfill(status=200, headers=dict(CORS, **{"content-type": "application/json"}),
                         body=json.dumps({"choices": [{"message": {"content": "좋습니다. 3가지를 정리했습니다.\n1. 하나\n2. 둘\n3. 셋"}}]}, ensure_ascii=False))

try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": 390, "height": 844}, locale="ko-KR")
        page = ctx.new_page()
        page.route("**/*googleapis.com/**", api)
        page.route("**/api.github.com/**", lambda r, q: r.fulfill(status=200, content_type="application/json", headers=CORS, body='{"total_count":0,"items":[]}'))
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
        cfg = {"seenIntro": True,
               "keys": {"gemini": [{"id": "k1", "key": GKEY, "at": NOW}], "openrouter": [], "openai": [], "anthropic": []},
               "activeKey": {"gemini": "k1"}, "limits": {}}
        page.add_init_script("try{localStorage.setItem('jarvisOne.settings.v1'," + json.dumps(json.dumps(cfg, ensure_ascii=False)) + ");}catch(e){}")
        page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
        time.sleep(0.7)

        page.click("#tab-more"); time.sleep(0.5)
        ok(page.locator("[data-mtab='home']").count() == 1, "더보기에 AI 마중 홈")
        page.click("[data-mtab='home']"); time.sleep(0.4)
        ok(page.locator("#screen-home").is_visible(), "더보기 → 홈 이동")

        page.click("#tabbar .tabbtn[data-tab='studio']"); time.sleep(0.4)
        ok(page.locator("#screen-studio").is_visible(), "스튜디오 탭 정상")
        page.fill("#st-input", "안녕"); page.click("#st-send"); time.sleep(1.6)
        ok(page.locator("#st-chat .msg.ai").count() >= 1, "스튜디오 답변 동작")

        page.click("#tabbar .tabbtn[data-tab='talk']"); time.sleep(0.5)
        ok(page.locator("#screen-talk").is_visible() and page.locator("#talk-rooms").count() == 1, "AI TALK 목록 동작")

        page.click("#tabbar .tabbtn[data-tab='brain']"); time.sleep(0.6)
        ok(page.locator("#screen-brain").is_visible() and page.locator("#br-canvas").count() == 1, "두뇌 그래프 동작")

        page.click("#tabbar .tabbtn[data-tab='dreamteam']"); time.sleep(0.4)
        ok(page.locator("#screen-dreamteam").is_visible() and page.locator("#dt-pipe").count() == 1, "드림팀 화면 동작")

        page.click("#tabbar .tabbtn[data-tab='hub']"); time.sleep(0.5)
        ok(page.locator("#screen-hub").is_visible(), "자동화 허브 동작")

        page.evaluate("() => J.app.go('settings')"); time.sleep(0.5)
        st = page.locator("#set-root").inner_text()
        ok("알파 에이전트" in st and "1.6.0" in st, "설정에 브랜드·버전 표시")
        ok(page.locator("#set-ver").inner_text().startswith("1.6.0"), "설정 하단 버전 1.6.0")

        page.evaluate("() => window.__jvBack()"); time.sleep(0.3)
        ok(page.locator("#screen-home").is_visible(), "뒤로 가기 → 홈")
        ok(page.evaluate("() => document.documentElement.scrollWidth <= 391"), "가로 넘침 없음")
        ok(len(errors) == 0, "콘솔 오류 0 " + str(errors[:2]))
        page.screenshot(path=f"{OUT}/alpha-v160-08-studio-smoke-390.png")
        b.close()
finally:
    srv.terminate()
    try: srv.wait(timeout=3)
    except Exception: pass

print("실패:", fails if fails else "없음")
sys.exit(1 if fails else 0)
