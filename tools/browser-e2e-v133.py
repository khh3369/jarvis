#!/usr/bin/env python3
"""AI TALK v1.3.3 — 실제 Chromium(390×844) E2E
   · 🔌 연결 탭의 보조 Gemini 무료 키 칸 · 🔑 API 키 보관함(추가·선택·삭제)
   · 390px 가로 넘침·겹침 없음, pageerror/console.error 0
"""
import json
import os
import subprocess
import sys
import time
from playwright.sync_api import sync_playwright

ROOT = "/workspace/projects/jarvis/debate"
OUT = "/workspace/downloads/ai-talk-v133-screenshots"
PORT = 8795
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

TABS = ["debate", "ais", "conn", "tools", "history"]

def overflow(page):
    return page.evaluate("""() => {
      const d = document.documentElement, b = document.body;
      return { docW: d.scrollWidth, bodyW: b.scrollWidth, vw: window.innerWidth };
    }""")

def boxes(page):
    return page.evaluate("""() => {
      const r = (s) => { const e = document.querySelector(s); if (!e) return null;
        const b = e.getBoundingClientRect(); return {x:Math.round(b.x), r:Math.round(b.right), w:Math.round(b.width), h:Math.round(b.height)}; };
      return { card: r('#conn-card'), kv: r('#keyvault'), fb: r('#f-gemini-fallback'), add: r('#kv-add'), list: r('#kv-list') };
    }""")

try:
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox"])
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                                  is_mobile=True, has_touch=True)
        page = ctx.new_page()
        console_errors, page_errors = [], []
        page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: page_errors.append(str(e)))

        page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
        page.wait_for_selector("#btn-start", timeout=15000)
        page.wait_for_timeout(800)

        print("[1] 연결 탭 열기 · 실제 AI 모드")
        page.click('#tabbar [data-tab="conn"]')
        page.wait_for_timeout(300)
        page.click('#mode-seg [data-mode="real"]')
        page.wait_for_timeout(300)
        ok(page.locator("#real-fields").is_visible(), "실제 AI 설정이 보임")
        ok(page.locator("#f-gemini-fallback").is_visible(), "보조 Gemini 무료 키 칸이 보임")
        ok(page.locator("#keyvault").is_visible(), "🔑 키 보관함이 보임")
        ok("보조 Gemini 무료 키" in page.locator("#pane-conn").inner_text(), "보조 Gemini 무료 키 안내 문구")
        o = overflow(page)
        ok(o["docW"] <= o["vw"] + 1, f"390px 가로 넘침 없음 (docW={o['docW']}, vw={o['vw']})", o)
        b = boxes(page)
        ok(b["card"] and b["kv"] and b["kv"]["r"] <= b["card"]["r"] + 1, "보관함이 카드 폭 안에 있음", b)
        ok(b["fb"] and b["fb"]["w"] > 150, f"보조 키 입력 칸이 충분히 넓음 (w={b['fb'] and b['fb']['w']})", b)
        page.screenshot(path=os.path.join(OUT, "01-연결탭-키보관함-390.png"), full_page=True)

        print("\n[2] 보관함에 키 추가 — OpenRouter 2개, Gemini 1개")
        def add_key(svc, label, key):
            page.select_option("#kv-service", svc)
            page.fill("#kv-label", label)
            page.fill("#kv-key", key)
            page.click("#kv-add-btn")
            page.wait_for_timeout(250)

        add_key("openrouter", "", "sk-or-v133-first-aaaa")
        ok(page.locator("#kv-list .kv-item").count() == 1, "첫 키가 목록에 추가됨", page.locator("#kv-list").inner_text()[:120])
        ok("OpenRouter #1" in page.locator("#kv-list").inner_text(), "자동 라벨 OpenRouter #1")
        add_key("openrouter", "", "sk-or-v133-second-bbbb")
        ok(page.locator("#kv-list .kv-item").count() == 2, "두 번째 키 추가")
        ok("OpenRouter #2" in page.locator("#kv-list").inner_text(), "자동 라벨 OpenRouter #2")
        add_key("gemini", "가족용 Gemini", "AIza-v133-gemini-cccc")
        ok(page.locator("#kv-list .kv-item").count() == 3, "Gemini 키도 따로 저장")
        ok("가족용 Gemini" in page.locator("#kv-list").inner_text(), "직접 붙인 라벨")
        ok(page.locator("#kv-list").inner_text().count("sk-o") <= 4, "키 전문은 화면에 드러나지 않음", page.locator("#kv-list").inner_text())
        ok(page.locator("#kv-list .kv-item.on").count() == 2, "서비스마다 '사용 중' 키 하나씩(OpenRouter·Gemini)",
           page.locator("#kv-list").inner_text()[:160])
        o = overflow(page)
        ok(o["docW"] <= o["vw"] + 1, "키를 넣어도 가로 넘침 없음", o)
        page.screenshot(path=os.path.join(OUT, "02-키보관함-3개-390.png"), full_page=True)

        print("\n[3] 목록에서 한 번 눌러 키 전환")
        page.locator("#kv-list .kv-item .kv-main").first.click()
        page.wait_for_timeout(350)
        ok(page.input_value("#f-key") == "sk-or-v133-first-aaaa", "누른 키가 주 키 칸에 들어감", page.input_value("#f-key"))
        ok(page.input_value("#f-base") == "https://openrouter.ai/api/v1", "주소도 OpenRouter로 맞춰짐", page.input_value("#f-base"))
        ok("OpenRouter #1" in page.locator("#kv-list .kv-item.on").first.inner_text(), "누른 키가 '사용 중'으로")
        saved = page.evaluate("""() => { try { const s = JSON.parse(localStorage.getItem('aiDebate.settings.v1')||'{}');
            return ((s.connection||{}).keyVault||[]).map(e => e.label + ':' + e.key); } catch(e){ return []; } }""")
        ok(len(saved) == 3, f"보관함 3개가 localStorage에 저장됨 ({len(saved)})", saved)
        page.screenshot(path=os.path.join(OUT, "03-키전환-사용중-390.png"), full_page=False)

        print("\n[4] 보조 Gemini 키 입력 · 저장")
        page.fill("#f-gemini-fallback", "AIza-fallback-v133")
        page.wait_for_timeout(300)
        gk = page.evaluate("""() => { try { const s = JSON.parse(localStorage.getItem('aiDebate.settings.v1')||'{}');
            return (s.connection||{}).geminiFallbackKey || ''; } catch(e){ return ''; } }""")
        ok(gk == "AIza-fallback-v133", "보조 Gemini 키가 저장됨", gk)
        page.click("#btn-show-fallback-key")
        page.wait_for_timeout(120)
        ok(page.get_attribute("#f-gemini-fallback", "type") == "text", "보기 버튼으로 키 확인")
        page.click("#btn-show-fallback-key")
        page.wait_for_timeout(120)
        ok(page.get_attribute("#f-gemini-fallback", "type") == "password", "다시 가려짐")

        print("\n[5] 프리셋 전환 시 키 자동 매칭")
        page.click('#preset-chips [data-preset="gemini"]')
        page.wait_for_timeout(350)
        ok(page.input_value("#f-key") == "AIza-v133-gemini-cccc", "Gemini로 바꾸면 Gemini 키가 자동으로", page.input_value("#f-key"))
        page.click('#preset-chips [data-preset="openrouter"]')
        page.wait_for_timeout(350)
        ok(page.input_value("#f-key") == "sk-or-v133-first-aaaa", "OpenRouter로 바꾸면 OpenRouter 키가 자동으로", page.input_value("#f-key"))

        print("\n[6] 보관함 키 삭제")
        before = page.locator("#kv-list .kv-item").count()
        page.locator("#kv-list .kv-item").nth(1).locator(".kv-del").click()
        page.wait_for_timeout(300)
        ok(page.locator("#kv-list .kv-item").count() == before - 1, "삭제하면 목록에서 빠짐", page.locator("#kv-list").inner_text()[:120])
        o = overflow(page)
        ok(o["docW"] <= o["vw"] + 1, "삭제 뒤에도 가로 넘침 없음", o)
        page.screenshot(path=os.path.join(OUT, "04-연결탭-최종-390.png"), full_page=False)

        print("\n[7] 5개 탭 실제 클릭 (회귀)")
        for t in TABS:
            page.click(f'#tabbar [data-tab="{t}"]')
            page.wait_for_timeout(200)
            vis = page.evaluate("""(t) => { const p = document.getElementById('pane-'+t);
                return !!p && !p.hidden && getComputedStyle(p).display !== 'none'; }""", t)
            ok(vis, f"{t} 탭 화면 표시")

        print("\n[8] 오류 점검")
        ok(len(page_errors) == 0, "pageerror 0건", page_errors[:3])
        ok(len(console_errors) == 0, "console.error 0건", console_errors[:3])
        for c in console_errors[:5]:
            print("   console:", c)

        browser.close()
finally:
    srv.terminate()
    try:
        srv.wait(timeout=3)
    except Exception:
        srv.kill()

print("\n" + ("모두 통과" if not fails else f"실패 {len(fails)}건: {fails}"))
sys.exit(1 if fails else 0)
