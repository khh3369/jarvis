#!/usr/bin/env python3
"""v1.6.1 빠른 화면 확인용 (개발 중에만 사용)."""
import json, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = "/workspace/projects/jarvis/web"
OUT = "/workspace/downloads"
PORT = 8911
NOW = int(time.time() * 1000)
SET = {"auto": True, "mode": "free", "paidAI": "claude", "theme": "light", "font": "normal", "kakao": False,
       "speak": False, "speechRate": 1.0, "trial": False, "trialNoticeSeen": False, "seenIntro": True,
       "models": {"gemini": {"fast": "gemini-2.5-flash", "strong": "gemini-2.5-pro"},
                  "openrouter": {"fast": "google/gemma-4-31b-it:free", "strong": "x"},
                  "openai": {"fast": "gpt-5-mini", "strong": "gpt-5.2"},
                  "anthropic": {"fast": "claude-haiku-4.5", "strong": "claude-sonnet-5"},
                  "local": {"fast": "hermes3", "strong": "hermes3"}},
       "keys": {"gemini": [{"id": "k1", "key": "AIzaSyE2Ev161alpha0000000000000000000", "at": NOW, "label": "E2E"}],
                "openrouter": [], "openai": [], "anthropic": []},
       "activeKey": {"gemini": "k1"}, "keyStatus": {}, "limits": {},
       "local": {"base": "", "key": "magpie", "model": "hermes3"}, "lastMode": "auto",
       "voice": {"on": False, "rate": 1.0, "pitch": 1.0, "voiceURI": "", "stt": "auto", "autoSend": True, "correct": True, "lang": "ko-KR"},
       "callAnnounce": False, "watchRemote": False}

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                       cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
errs = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        for w, theme in [(390, "light"), (390, "dark"), (320, "light"), (1280, "light")]:
            ctx = b.new_context(viewport={"width": w, "height": 844}, device_scale_factor=2, locale="ko-KR")
            page = ctx.new_page()
            page.on("pageerror", lambda e: errs.append(str(e)))
            page.on("console", lambda m: errs.append("C:" + m.text) if m.type == "error" else None)
            cfg = dict(SET); cfg["theme"] = theme
            page.add_init_script("try{localStorage.setItem('jarvisOne.settings.v1', %s);}catch(e){}" % json.dumps(json.dumps(cfg, ensure_ascii=False)))
            page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
            time.sleep(0.9)
            tag = f"{w}-{theme}"
            page.screenshot(path=f"{OUT}/_v161-{tag}.png")
            if w == 390 and theme == "light":
                page.click("#kore-voice"); time.sleep(0.5)
                page.screenshot(path=f"{OUT}/_v161-voice-sheet.png")
                page.evaluate("J.closeSheet(true)")
                time.sleep(0.4)
                page.click("#tab-more"); time.sleep(0.4)
                page.click("[data-mtab='settings']"); time.sleep(0.7)
                page.screenshot(path=f"{OUT}/_v161-settings.png", full_page=True)
            print(tag, "overflow", page.evaluate("document.documentElement.scrollWidth>document.documentElement.clientWidth"), "errs", errs[-2:])
            ctx.close()
        b.close()
finally:
    srv.terminate()
print("files ->", OUT)
