#!/usr/bin/env python3
"""AI TALK v1.3.2 — 라이브(깃허브 페이지) 실제 Chromium 390px 검증 + 스크린샷"""
import json
import os
import sys
import time
from playwright.sync_api import sync_playwright

URL = "https://khh3369.github.io/jarvis/debate/"
OUT = "/workspace/downloads/ai-talk-v132-screenshots"
os.makedirs(OUT, exist_ok=True)
fails = []
def ok(cond, label, extra=""):
    if cond:
        print("  ✓ " + label)
    else:
        fails.append(label)
        print("  ✗ " + label + ("  ← " + str(extra) if extra else ""))

ROOM = [{
    "id": "room-live-1",
    "createdAt": int(time.time() * 1000) - 3600000,
    "updatedAt": int(time.time() * 1000) - 60000,
    "topic": "지금 이 어플을 카카오톡을 벤치마킹하고 싶어",
    "rounds": 1, "demo": True,
    "ais": [{"name": "ChatGPT", "emoji": "🤖", "color": "#10a37f", "role": "균형 기획", "presetId": "chatgpt"}],
    "proposals": [{"label": "A안", "name": "ChatGPT", "emoji": "🤖", "color": "#10a37f",
                   "text": "카카오톡 구조를 3단계로 나눕니다. 대화목록, 대화방, 설정 순서예요.", "title": "카톡 구조 3단계"}],
    "critiques": [], "votes": {},
    "result": "## 🏆 최종 선정\n**선정: A안 — 카톡 구조 3단계**\n\n## 🌱 아주 쉬운 설명\n카카오톡처럼 대화목록 → 대화방 → 설정 순서로 만들면 됩니다.\n\n## 🛠️ 실행 단계\n- 1주차: 대화목록 화면 만들기\n- 2주차: 대화방과 말풍선 만들기\n- 3주차: 가족에게 보여 주고 고치기",
    "notes": [],
    "chat": [
        {"role": "user", "text": "영어로도 짧게 정리해 줘", "ts": int(time.time() * 1000) - 120000},
        {"role": "ai", "name": "ChatGPT", "emoji": "🤖", "color": "#10a37f",
         "text": "오, 좋은 질문이에요. 영어로 정리해 볼게요.\nThe plan is simple: start with one screen, keep the budget under 300,000 won, and test it with your family this weekend.",
         "ts": int(time.time() * 1000) - 110000}
    ],
    "code": None
}]

TABS = ["debate", "ais", "conn", "tools", "history"]

def state(page):
    return page.evaluate("""() => {
      const $ = (s) => document.querySelector(s);
      const tabs = ['debate','ais','conn','tools','history'];
      const panes = tabs.filter(t => { const p = document.getElementById('pane-'+t); return p && !p.hidden; });
      const on = [...document.querySelectorAll('#tabbar .tabbtn.on')].map(b=>b.dataset.tab);
      return { debate: !$('#view-debate').hidden, setup: !$('#view-setup').hidden, panes, on,
               sheet: $('#sheet-detail').getAttribute('aria-hidden'), overlay: $('#overlay').hidden };
    }""")

def tab_hit(page, name):
    return page.evaluate("""(name) => {
      const b = document.querySelector('#tabbar [data-tab="'+name+'"]');
      const r = b.getBoundingClientRect();
      const el = document.elementFromPoint(r.left + r.width/2, r.top + r.height/2);
      return b.contains(el) ? 'ok' : (el && (el.id || el.className || el.tagName));
    }""", name)

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--no-sandbox"])
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    console_errors: list[str] = []
    page_errors: list[str] = []
    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: page_errors.append(str(e)))

    page.goto(URL, wait_until="networkidle")
    page.wait_for_selector("#btn-start", timeout=20000)
    ok(page.locator("#btn-update").inner_text().strip() == "v1.3.2", "라이브 상단 버전 v1.3.2", page.locator("#btn-update").inner_text())
    page.evaluate("""(room) => localStorage.setItem('aiDebate.history.v1', JSON.stringify(room))""", ROOM)
    page.reload(wait_until="networkidle")
    page.wait_for_selector("#btn-start", timeout=20000)
    page.wait_for_timeout(800)

    print("[1] 주제 입력창 ✨ 다듬기 · ⚡ 퀵 (라이브)")
    page.click('[data-refine-toggle="topic"]')
    page.fill("#topic", "음 그냥 내일 회의는 10시에 할 거야 그리고 자료도 준비해야 해요 항상 늦어요")
    page.wait_for_timeout(400)
    cards = page.locator("#refine-cards-topic .refine-card")
    ok(cards.count() == 3, "3색 카드 3장", cards.count())
    labels = [cards.nth(i).locator(".rc-badge").inner_text() for i in range(cards.count())]
    ok(labels == ["사실", "논리", "문장"], "사실·논리·문장 순서", labels)
    page.screenshot(path=os.path.join(OUT, "08-다듬기-3색카드-390.png"), full_page=False)
    page.click("#refine-cards-topic .refine-card.style .apply-btn")
    page.wait_for_timeout(300)
    ok("그냥" not in page.input_value("#topic"), "적용 → 입력창에 바로 반영", page.input_value("#topic"))
    page.click('[data-quick-toggle="topic"]')
    page.wait_for_timeout(250)
    page.screenshot(path=os.path.join(OUT, "09-퀵-템플릿-390.png"), full_page=False)
    page.click('#quick-row-topic [data-tpl="meeting"]')
    page.wait_for_timeout(250)
    ok("오늘 회의에서 정한 것:" in page.input_value("#topic"), "회의 정리 템플릿 삽입")
    page.click('[data-refine-toggle="topic"]')

    print("\n[2] 5개 탭 — 라이브")
    for t in TABS:
        hit = tab_hit(page, t)
        ok(hit == "ok", f"{t} 탭이 가려지지 않음", hit)
        page.click(f'#tabbar [data-tab="{t}"]')
        page.wait_for_timeout(250)
        s = state(page)
        ok(s["setup"] and not s["debate"] and s["panes"] == [t] and s["on"] == [t], f"{t} 탭 화면 정상", s)

    print("\n[3] 대화목록 → 방 열기 → 5개 탭 (라이브, 먹통 재현 시나리오)")
    page.click('#tabbar [data-tab="history"]')
    page.wait_for_timeout(300)
    ok(page.locator("#history-list .room-item").count() >= 1, "방 1개 이상")
    page.locator("#history-list .room-item").first.click()
    page.wait_for_timeout(700)
    s = state(page)
    ok(s["debate"] and not s["setup"], "restoreRoom 진입", s)
    ok(page.locator("#quick-row-opinion").is_hidden(), "입력창 퀵 메뉴는 기본 접힘")
    page.screenshot(path=os.path.join(OUT, "10-대화방-복원-390.png"), full_page=False)
    for t in ["ais", "conn", "tools", "debate", "history"]:
        hit = tab_hit(page, t)
        ok(hit == "ok", f"대화방 위 {t} 탭 눌림", hit)
        page.click(f'#tabbar [data-tab="{t}"]')
        page.wait_for_timeout(260)
        s = state(page)
        ok((not s["debate"]) and s["setup"] and s["panes"] == [t] and s["on"] == [t], f"대화방에서 {t} → 그 화면", s)

    print("\n[4] 대화목록 → ⋯ 상세 → 5개 탭 (라이브)")
    page.click('#tabbar [data-tab="history"]')
    page.wait_for_timeout(300)
    page.locator("#history-list .room-act[data-more]").first.click()
    page.wait_for_timeout(600)
    ok(state(page)["sheet"] == "false", "상세 시트 열림")
    page.screenshot(path=os.path.join(OUT, "11-상세시트-탭-390.png"), full_page=False)
    for t in ["ais", "tools", "history"]:
        hit = tab_hit(page, t)
        ok(hit == "ok", f"상세 위 {t} 탭 눌림", hit)
        page.click(f'#tabbar [data-tab="{t}"]')
        page.wait_for_timeout(280)
        s = state(page)
        ok(s["sheet"] == "true" and s["overlay"] is True and s["panes"] == [t], f"상세에서 {t} → 시트 닫히고 화면 정상", s)

    print("\n[5] 할 일 · 번역 (라이브 방)")
    page.click('#tabbar [data-tab="history"]')
    page.wait_for_timeout(250)
    page.locator("#history-list .room-item").first.click()
    page.wait_for_timeout(700)
    # 번역
    tr = page.locator("#chat-thread .chat-msg.ai .tr-btn").last
    ok(tr.count() >= 1, "외국어 AI 말풍선에 🌐 번역 보기")
    tr.click()
    page.wait_for_timeout(900)
    tr_text = page.locator("#chat-thread .chat-msg.ai .tr-text").last
    ok(tr_text.count() == 1 and len(tr_text.inner_text()) > 8, "번역문이 말풍선 안에 펼쳐짐", tr_text.inner_text()[:40] if tr_text.count() else "")
    page.screenshot(path=os.path.join(OUT, "12-번역보기-390.png"), full_page=False)
    # 할 일
    page.evaluate("""() => { const b = document.getElementById('think-board'); if (b) b.open = true; }""")
    page.wait_for_timeout(300)
    page.click('#think-body [data-think="split-todo"]')
    page.wait_for_timeout(500)
    todos = page.locator("#think-body .todo-item")
    ok(todos.count() >= 3, "결론 실행 단계가 할 일로", todos.count())
    ok("1주차" in page.locator("#think-body").inner_text(), "1주차 항목 표시")
    cb = page.locator("#think-body .todo-item input").first
    cb.check()
    page.wait_for_timeout(400)
    saved = page.evaluate("""() => JSON.parse(localStorage.getItem('ai_talk_todos_v1') || '{}')""")
    any_done = any(item.get("done") for lst in saved.values() for item in lst)
    ok(any_done, "체크가 localStorage에 저장")
    page.screenshot(path=os.path.join(OUT, "13-할일-체크리스트-390.png"), full_page=False)
    page.locator("#think-body .tb-sec").last.screenshot(path=os.path.join(OUT, "13b-할일섹션-390.png"))

    print("\n[6] 🧹 이모티콘 빼기 (라이브)")
    page.click('#tabbar [data-tab="conn"]')
    page.wait_for_timeout(300)
    ok(page.locator("#strip-emoji").count() == 1, "연결 탭에 이모티콘 빼기 토글")
    page.locator("#strip-emoji").check()
    page.wait_for_timeout(300)
    ok(page.locator(".v132-opt .sw-state").inner_text().strip() == "ON", "이모티콘 토글 ON 표시", page.locator(".v132-opt .sw-state").inner_text())
    page.locator(".v132-opt").screenshot(path=os.path.join(OUT, "14-연결-이모티콘옵션-390.png"))
    page.screenshot(path=os.path.join(OUT, "14b-연결탭-전체-390.png"), full_page=False)

    print("\n[7] 오류")
    ok(len(page_errors) == 0, "pageerror 0건", page_errors[:3])
    ok(len(console_errors) == 0, "console.error 0건", console_errors[:3])
    for c in console_errors[:5]:
        print("   console:", c)
    browser.close()

print("\n" + ("라이브 모두 통과" if not fails else f"라이브 실패 {len(fails)}건: {fails}"))
sys.exit(1 if fails else 0)
