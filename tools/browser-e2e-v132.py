#!/usr/bin/env python3
"""AI TALK v1.3.2 — 실제 Chromium(390px) E2E: 상단 5개 탭 먹통 버그 재현·검증"""
import json
import os
import subprocess
import sys
import time
from playwright.sync_api import sync_playwright

ROOT = "/workspace/projects/jarvis/debate"
OUT = "/workspace/downloads/ai-talk-v132-screenshots"
PORT = 8791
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

ROOM = [{
    "id": "room-live-1",
    "createdAt": int(time.time() * 1000) - 3600000,
    "updatedAt": int(time.time() * 1000) - 60000,
    "topic": "지금 이 어플을 카카오톡을 벤치마킹하고 싶어",
    "rounds": 1, "demo": True,
    "ais": [{"name": "ChatGPT", "emoji": "🤖", "color": "#10a37f", "role": "균형 기획", "presetId": "chatgpt"}],
    "proposals": [{"label": "A안", "name": "ChatGPT", "emoji": "🤖", "color": "#10a37f", "text": "카카오톡 구조를 3단계로 나눕니다. 대화목록, 대화방, 설정 순서예요.", "title": "카톡 구조 3단계"}],
    "critiques": [], "votes": {},
    "result": "## 🏆 최종 선정\n**선정: A안 — 카톡 구조 3단계**\n\n## 🛠️ 실행 단계\n- 1주차: 대화목록 화면 만들기\n- 2주차: 대화방과 말풍선 만들기\n- 3주차: 가족에게 보여 주고 고치기",
    "notes": [], "chat": [], "code": None
}]

TABS = ["debate", "ais", "conn", "tools", "history"]

def state(page):
    return page.evaluate("""() => {
      const $ = (s) => document.querySelector(s);
      const tabs = ['debate','ais','conn','tools','history'];
      const panes = tabs.filter(t => { const p = document.getElementById('pane-'+t); return p && !p.hidden; });
      const on = [...document.querySelectorAll('#tabbar .tabbtn.on')].map(b=>b.dataset.tab);
      const vis = (el) => { if (!el) return false; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return cs.display!=='none' && cs.visibility!=='hidden' && r.width>0 && r.height>0; };
      return {
        debate: !$('#view-debate').hidden && vis($('#view-debate')),
        setup: !$('#view-setup').hidden && vis($('#view-setup')),
        panes, on,
        sheet: $('#sheet-detail').getAttribute('aria-hidden'),
        overlay: $('#overlay').hidden,
        setupTop: Math.round($('#view-setup').getBoundingClientRect().top),
        tabBottom: Math.round($('#tabbar').getBoundingClientRect().bottom)
      };
    }""")

def tab_hit(page, name):
    """탭 버튼 한가운데가 실제로 그 버튼에 닿는지(가려지지 않았는지)"""
    return page.evaluate("""(name) => {
      const b = document.querySelector('#tabbar [data-tab="'+name+'"]');
      if (!b) return 'no-btn';
      const r = b.getBoundingClientRect();
      const el = document.elementFromPoint(r.left + r.width/2, r.top + r.height/2);
      if (!el) return 'none';
      return b.contains(el) ? 'ok' : (el.id || el.className || el.tagName);
    }""", name)

try:
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox"])
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                                  is_mobile=True, has_touch=True)
        page = ctx.new_page()
        console_errors = []
        page_errors = []
        page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: page_errors.append(str(e)))

        page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
        page.wait_for_selector("#btn-start", timeout=15000)
        page.evaluate("""(room) => { localStorage.setItem('aiDebate.history.v1', JSON.stringify(room)); }""", ROOM)
        page.reload(wait_until="networkidle")
        page.wait_for_selector("#btn-start", timeout=15000)
        page.wait_for_timeout(900)

        print("[1] 첫 화면 — 5개 탭 차례로 실제 클릭")
        for t in TABS:
            hit = tab_hit(page, t)
            ok(hit == "ok", f"{t} 탭이 가려지지 않음 (hit={hit})")
            page.click(f'#tabbar [data-tab="{t}"]')
            page.wait_for_timeout(220)
            s = state(page)
            ok(s["setup"] and not s["debate"], f"{t}: 설정 화면이 보이고 대화방은 닫힘", s)
            ok(s["panes"] == [t] and s["on"] == [t], f"{t}: 해당 패널만 + 탭 표시", s)
            ok(s["setupTop"] >= s["tabBottom"] - 2, f"{t}: 탭 바와 내용이 겹치지 않음 ({s['tabBottom']} ≤ {s['setupTop']})")

        print("\n[2] 대화목록 → 방 클릭(restoreRoom) → 5개 탭")
        page.click('#tabbar [data-tab="history"]')
        page.wait_for_timeout(250)
        rooms = page.locator("#history-list .room-item")
        ok(rooms.count() >= 1, "대화목록에 방이 있음", rooms.count())
        rooms.first.click()
        page.wait_for_timeout(600)
        s = state(page)
        ok(s["debate"] and not s["setup"], "방을 누르면 대화방 화면으로 들어감", s)
        ok(page.locator("#d-topic").inner_text().strip() == "지금 이 어플을 카카오톡을 벤치마킹하고 싶어", "방 주제 표시")
        page.screenshot(path=os.path.join(OUT, "01-대화방-탭먹통-재현전-390.png"), full_page=False)

        for t in ["ais", "conn", "tools", "debate", "history"]:
            hit = tab_hit(page, t)
            ok(hit == "ok", f"대화방 위에서 {t} 탭이 가려지지 않음 (hit={hit})")
            page.click(f'#tabbar [data-tab="{t}"]')
            page.wait_for_timeout(260)
            s = state(page)
            ok((not s["debate"]) and s["setup"] and s["panes"] == [t] and s["on"] == [t],
               f"대화방에서 {t} 탭 → 그 화면 100% 표시", s)
            if t == "ais":
                page.screenshot(path=os.path.join(OUT, "02-대화방에서-참여AI탭-390.png"), full_page=False)
            if t == "conn":
                page.screenshot(path=os.path.join(OUT, "03-연결탭-이모티콘옵션-390.png"), full_page=True)
            if t == "tools":
                page.screenshot(path=os.path.join(OUT, "04-도구탭-390.png"), full_page=True)

        print("\n[3] 대화목록 → ⋯ 상세(sheet) → 5개 탭")
        page.click('#tabbar [data-tab="history"]')
        page.wait_for_timeout(250)
        page.locator("#history-list .room-act[data-more]").first.click()
        page.wait_for_timeout(500)
        s = state(page)
        ok(s["sheet"] == "false" and s["overlay"] is False, "상세 시트가 열림", s)
        page.screenshot(path=os.path.join(OUT, "05-상세시트-탭확인-390.png"), full_page=False)
        for t in ["ais", "conn", "tools", "debate", "history"]:
            hit = tab_hit(page, t)
            ok(hit == "ok", f"상세 시트 위에서도 {t} 탭이 눌림 (hit={hit})")
            page.click(f'#tabbar [data-tab="{t}"]')
            page.wait_for_timeout(260)
            s = state(page)
            ok(s["sheet"] == "true" and s["overlay"] is True, f"{t} 탭을 누르면 상세 시트가 닫힘", s)
            ok((not s["debate"]) and s["setup"] and s["panes"] == [t], f"상세 뒤 {t} 화면 정상", s)

        print("\n[4] 방 열기 → 5개 탭 두 바퀴 반복")
        page.click('#tabbar [data-tab="history"]')
        page.wait_for_timeout(250)
        page.locator("#history-list .room-item").first.click()
        page.wait_for_timeout(500)
        bad = []
        for r in range(2):
            for t in TABS:
                page.click(f'#tabbar [data-tab="{t}"]')
                page.wait_for_timeout(140)
                s = state(page)
                if s["debate"] or not s["setup"] or s["panes"] != [t] or s["on"] != [t]:
                    bad.append((r, t, s))
        ok(not bad, "방을 열고 5개 탭 ×2바퀴 = 10회 모두 정상", bad[:2])

        print("\n[5] 새 대화방에서도 탭 (데모 시작 → 탭)")
        page.click('#tabbar [data-tab="debate"]')
        page.wait_for_timeout(200)
        page.fill("#topic", "주말 가족 캠핑 앱")
        page.click("#btn-start")
        page.wait_for_timeout(1200)
        s = state(page)
        ok(s["debate"], "데모 대화방 진입", s)
        page.screenshot(path=os.path.join(OUT, "06-대화방-진행중-390.png"), full_page=False)
        page.click('#tabbar [data-tab="tools"]')
        page.wait_for_timeout(300)
        s = state(page)
        ok((not s["debate"]) and s["setup"] and s["panes"] == ["tools"], "진행 중 대화방에서 도구 탭 → 화면 전환", s)
        page.click('#tabbar [data-tab="history"]')
        page.wait_for_timeout(300)
        ok(page.locator("#history-list .room-item").count() >= 1, "진행한 방이 대화목록에 저장됨")

        page.screenshot(path=os.path.join(OUT, "07-대화목록-390.png"), full_page=False)

        print("\n[6] 오류 점검")
        ok(len(page_errors) == 0, "pageerror 0건", page_errors[:3])
        ok(len(console_errors) == 0, "console.error 0건", console_errors[:3])
        if console_errors:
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
