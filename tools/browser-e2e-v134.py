#!/usr/bin/env python3
"""AI TALK v1.3.4 — 실제 Chromium(390×844) E2E
   · 🔑 키-주소 불일치(401) 카드의 큰 제목·큰 주 버튼·보조 버튼
   · 🔄 주 버튼 한 번으로 주소 자동 맞춤 + 다시 받기
   · 😵 1단계 전원 실패 → 2단계 차단 + 화면 가운데 일괄 해결 카드
   · 🔌 연결 탭에서 시작해도 탭 표시가 '대화방'으로 / 대화 중 탭 전환
   · 390px 가로 넘침·겹침 없음, pageerror/console.error 0
"""
import json
import os
import subprocess
import sys
import time
from playwright.sync_api import sync_playwright

ROOT = "/workspace/projects/jarvis/debate"
OUT = "/workspace/downloads"
PORT = 8821
os.makedirs(OUT, exist_ok=True)

fails = []
def ok(cond, label, extra=""):
    if cond:
        print("  ✓ " + label)
    else:
        fails.append(label)
        print("  ✗ " + label + ("  ← " + str(extra) if extra else ""))

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                       cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.2)

OR = "https://openrouter.ai/api/v1"
GEM = "https://generativelanguage.googleapis.com/v1beta/openai"
GEM_KEY = "AIzaSyTESTgeminiKey000000000000000"
OR_KEY = "sk-or-v1-TESTopenrouter000000000000"
SSE_TEXT = ("제안명: 테스트 제안\n테스트용 답변이 도착했습니다. "
            "이 답은 자동 검사용으로 만든 것이고 카드에 그대로 표시됩니다.")


ALL_IDS = ["chatgpt", "codex", "sora", "claude", "claudecode", "gemini", "gemma", "notebooklm",
           "grok", "perplexity", "llama", "openclaw", "mistral", "kanana", "sakana", "muse"]
MODELS = {"chatgpt": "openai/gpt-4o-mini:free", "claude": "anthropic/claude-3.5-haiku:free",
          "gemini": "google/gemma-2-9b-it:free", "grok": "recursive/flint-v1.1:free"}


def settings(enabled_ids, base, key):
    ais = []
    for i in ALL_IDS:
        ais.append({"id": i, "model": MODELS.get(i, MODELS["chatgpt"]), "enabled": i in enabled_ids})
    return {
        "demo": False, "tab": "debate", "rounds": 1, "oneStop": False,
        "codeAuto": False, "codeAutoDefaultV130": True, "speedDefaultV123": True,
        "connection": {"preset": "openrouter", "baseUrl": base, "apiKey": key,
                       "model": "", "geminiFallbackKey": "", "keyVault": []},
        "ais": ais, "custom": [], "groups": []
    }


AI2 = ["chatgpt", "claude"]
AI3 = ["chatgpt", "claude", "gemini"]

def set_topic(page, text):
    page.evaluate("""(t) => { const el = document.getElementById('topic');
        el.value = t; el.dispatchEvent(new Event('input', { bubbles: true })); }""", text)

def overflow(page):
    return page.evaluate("""() => ({ docW: document.documentElement.scrollWidth,
        bodyW: document.body.scrollWidth, vw: window.innerWidth })""")

def tab_state(page):
    return page.evaluate("""() => ({
        vd: !document.getElementById('view-debate').hidden,
        vs: !document.getElementById('view-setup').hidden,
        on: [...document.querySelectorAll('#tabbar .tabbtn.on')].map(b => b.dataset.tab),
        panes: ['debate','ais','conn','tools','history'].filter(t => !document.getElementById('pane-'+t).hidden)
    })""")

try:
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox"])
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                                  is_mobile=True, has_touch=True)
        page = ctx.new_page()
        console_errors, page_errors = [], []
        page.on("console", lambda m: console_errors.append(m.text)
                if (m.type == "error" and "Failed to load resource" not in m.text) else None)
        page.on("pageerror", lambda e: page_errors.append(str(e)))

        mode = {"kind": "401"}   # 401 | ok

        def handle(route):
            if mode["kind"] == "401":
                route.fulfill(status=401, content_type="application/json",
                              body=json.dumps({"error": {"message": "No auth credentials found", "code": 401}}))
            else:
                chunk = json.dumps({"choices": [{"delta": {"content": SSE_TEXT}}]})
                route.fulfill(status=200, content_type="text/event-stream",
                              body="data: " + chunk + "\n\ndata: [DONE]\n\n")

        page.route("**/chat/completions", handle)
        page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
        page.wait_for_selector("#btn-start")
        page.evaluate("""(s) => localStorage.setItem('aiDebate.settings.v1', JSON.stringify(s))""",
                      settings(AI3, OR, GEM_KEY))
        page.reload(wait_until="networkidle")
        page.wait_for_selector("#btn-start")
        page.wait_for_timeout(600)

        print("[1] 🔌 연결 탭에서 대화 시작 → 탭 표시가 '대화방'으로")
        page.click('#tabbar [data-tab="conn"]')
        page.wait_for_timeout(300)
        ok(tab_state(page)["on"] == ["conn"], "연결 탭 선택")
        set_topic(page, "키가 안 맞는 상황 재현")
        page.click("#btn-start")
        page.wait_for_timeout(900)
        st = tab_state(page)
        ok(st["vd"] and not st["vs"], "대화방 화면으로 들어감", st)
        ok(st["on"] == ["debate"], "상단 탭도 '대화방'으로 바뀜", st["on"])
        ok(st["panes"] == ["debate"], "설정 화면의 다른 패널은 닫힘", st["panes"])

        print("\n[2] 🔑 401 키-주소 불일치 카드 — 큰 제목 · 큰 주 버튼")
        page.wait_for_selector(".speech-error", timeout=25000)
        page.wait_for_timeout(500)
        # 화면 캡처용: 진행 팝업을 닫고 카드형으로 바꿔 오류 카드를 한눈에
        try:
            if page.locator("#lsp-close").is_visible():
                page.click("#lsp-close")
            page.click('#talk-seg [data-talk="card"]')
            page.wait_for_timeout(300)
        except Exception as e:
            print("   (화면 준비)", e)
        box = page.locator(".speech-error").first
        title = box.locator(".se-title").inner_text()
        ok("주소" in title and "키" in title, "한 줄 제목: " + title, title)
        why = box.locator(".se-why").inner_text()
        ok("Gemini" in why and "OpenRouter" in why, "설명에 어떤 키·주소인지", why)
        ok("401" not in why and "401" not in title, "겉면에 코드 번호 없음", why)
        code_chip = box.locator(".se-code").inner_text()
        ok("401" in code_chip, "작은 배지에만 HTTP 401", code_chip)
        primary = box.locator(".se-primary")
        ok("주소로 바꾸고" in primary.inner_text(), "주 버튼: " + primary.inner_text(), primary.inner_text())
        geom = page.evaluate("""() => {
            const b = document.querySelector('.speech-error .se-primary').getBoundingClientRect();
            const c = document.querySelector('.speech-error').getBoundingClientRect();
            const secs = [...document.querySelectorAll('.speech-error .se-secondary')].map(e => e.getBoundingClientRect());
            return { bw: b.width, bh: b.height, cw: c.width, secs: secs.map(r => [r.x, r.width]) };
        }""")
        ok(geom["bh"] >= 40, f"주 버튼이 큼직함 (h={round(geom['bh'])})", geom)
        ok(geom["bw"] >= geom["cw"] - 30, f"주 버튼이 카드 폭을 채움 (b={round(geom['bw'])}, c={round(geom['cw'])})", geom)
        if len(geom["secs"]) >= 2:
            (x1, w1), (x2, w2) = geom["secs"][0], geom["secs"][1]
            same_row = abs(x1 - x2) > 1
            ok(not same_row or x1 + w1 <= x2 + 1, "보조 버튼이 겹치지 않음", geom["secs"])
        o = overflow(page)
        ok(o["docW"] <= o["vw"] + 1, f"390px 가로 넘침 없음 ({o['docW']}/{o['vw']})", o)
        page.locator(".speech-error").first.scroll_into_view_if_needed()
        page.wait_for_timeout(300)
        page.screenshot(path=os.path.join(OUT, "ai-talk-v134-error-recovery.png"))
        page.locator(".speech-error").first.screenshot(path=os.path.join(OUT, "ai-talk-v134-error-card.png"))

        print("\n[3] 🔄 주 버튼 한 번 → 주소 자동 맞춤 + 다시 받기")
        mode["kind"] = "ok"
        if page.evaluate("() => !document.getElementById('fix-panel').hidden"):
            page.click('[data-fpact="close"]')
            page.wait_for_timeout(200)
        primary.click()
        page.wait_for_timeout(1500)
        conn = page.evaluate("""() => { try { const s = JSON.parse(localStorage.getItem('aiDebate.settings.v1')||'{}');
            return { base: (s.connection||{}).baseUrl, model: (s.connection||{}).model }; } catch(e) { return {}; } }""")
        ok(conn.get("base") == GEM, "연결 주소가 Gemini로 바뀜", conn)
        ok(conn.get("model") == "gemini-2.5-flash", "모델도 Gemini에 맞게", conn)
        page.wait_for_timeout(4000)
        got = page.evaluate("""() => [...document.querySelectorAll('#proposals .proposal')].map(p => ({
            body: p.querySelector('.speech-body').textContent.trim().length,
            err: !!p.querySelector('.speech-error') }))""")
        ok(any(g["body"] > 20 for g in got), "다시 받은 답이 카드에 붙음", got)

        print("\n[4] 😵 전원 실패 → 2단계 차단 + 화면 가운데 일괄 해결 카드")
        mode["kind"] = "401"
        page.evaluate("""(s) => localStorage.setItem('aiDebate.settings.v1', JSON.stringify(s))""",
                      settings(AI2, OR, GEM_KEY))
        page.reload(wait_until="networkidle")
        page.wait_for_selector("#btn-start")
        page.wait_for_timeout(500)
        set_topic(page, "전원 실패 재현")
        page.click("#btn-start")
        page.wait_for_selector("#fix-panel:not([hidden])", timeout=40000)
        page.wait_for_timeout(500)
        panel = page.locator("#fix-panel")
        ptext = panel.inner_text()
        ok("모두 답을 못 받았어요" in ptext, "카드 제목 표시", ptext[:80])
        ok("키-주소" in ptext or "키" in ptext, "대표 실패 이유 표시", ptext[:120])
        ok("HTTP" not in ptext, "겉면에 코드 번호 없음", ptext[:120])
        stage = page.evaluate("""() => ({ stage: document.getElementById('run-stage').textContent,
            crit: document.querySelectorAll('#critiques .crit').length,
            prop: [...document.querySelectorAll('#proposals .proposal')].map(p => p.querySelector('.proposal-status, .prop-status').textContent) })""")
        ok(stage["crit"] == 0, "2단계(상호 비평)로 넘어가지 않음", stage)
        fp = page.evaluate("""() => {
            const c = document.querySelector('.fp-card').getBoundingClientRect();
            const b = document.querySelector('.fp-primary').getBoundingClientRect();
            const vh = window.innerHeight, vw = window.innerWidth;
            return { cTop: c.top, cBottom: c.bottom, cLeft: c.left, cRight: c.right,
                     bw: b.width, bh: b.height, vh, vw, scroll: window.scrollY };
        }""")
        ok(fp["cTop"] >= 0 and fp["cBottom"] <= fp["vh"], f"카드가 화면 안에 들어옴 (top={round(fp['cTop'])}, bottom={round(fp['cBottom'])})", fp)
        ok(fp["bw"] > 200 and fp["bh"] >= 44, f"주 버튼이 큼직함 (w={round(fp['bw'])}, h={round(fp['bh'])})", fp)
        o = overflow(page)
        ok(o["docW"] <= o["vw"] + 1, "가운데 카드에서 가로 넘침 없음", o)
        page.screenshot(path=os.path.join(OUT, "ai-talk-v134-allfailed.png"))
        panel.locator(".fp-card").screenshot(path=os.path.join(OUT, "ai-talk-v134-allfailed-card.png"))

        print("\n[5] 😵 카드의 주 버튼 하나로 전체 다시 시도")
        mode["kind"] = "ok"
        page.click(".fp-primary")
        page.wait_for_timeout(1200)
        ok(page.evaluate("() => document.getElementById('fix-panel').hidden"), "카드가 닫힘")
        page.wait_for_function("""() => [...document.querySelectorAll('#proposals .proposal')]
            .filter(p => p.querySelector('.speech-body').textContent.trim().length > 20).length >= 2""", timeout=40000)
        ok(True, "모든 AI가 다시 받아 카드가 채워짐")
        page.wait_for_timeout(1500)
        ok(page.evaluate("() => document.querySelectorAll('#critiques .crit').length") > 0, "이어서 2단계가 시작됨")

        print("\n[6] 🔌 대화 중 상단 탭 5개 전환")
        page.wait_for_timeout(600)
        for t in ["conn", "ais", "tools", "history", "debate"]:
            page.click(f'#tabbar [data-tab="{t}"]')
            page.wait_for_timeout(250)
            st = tab_state(page)
            ok((not st["vd"]) and st["vs"] and st["on"] == [t] and st["panes"] == [t]
               and page.locator(f'#pane-{t}').is_visible(), f"대화 중 {t} 탭 → 그 화면만 표시", st)

        print("\n[7] 오류 점검")
        ok(len(page_errors) == 0, "pageerror 0건", page_errors[:3])
        ok(len(console_errors) == 0, "console.error 0건", console_errors[:3])
        for c in console_errors[:4]:
            print("   console:", c)
        page.screenshot(path=os.path.join(OUT, "ai-talk-v134-final-390.png"))
        browser.close()
finally:
    srv.terminate()
    try:
        srv.wait(timeout=3)
    except Exception:
        srv.kill()

print("\n" + ("모두 통과" if not fails else f"실패 {len(fails)}건: {fails}"))
sys.exit(1 if fails else 0)
