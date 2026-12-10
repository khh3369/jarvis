#!/usr/bin/env python3
"""JARVIS ONE v1.5.0 — 실제 Chromium(390×844) E2E

검증
  A. 자율 실행 & 스킬 학습 — 계획→실행→검증→(수정)→학습 카드, 스킬 저장·재사용
  B. 자가 디버깅 — 미흡한 초안을 스스로 진단 → 수정 재실행 → 통과
  C. ZeroClaw 승인 게이트 — 실행 전 카드(무엇을·어디에·영향), 승인→전송+영수증, 취소→미실행
  D. gbrain + mem0 — 핵심 사실 자동 추출, 출처 인용, [[위키링크]] 연관 노드
  E. 🩺 자가 진단 — 부족한 부분 목록 + [컨펌하고 진행] → 다음 업데이트 요청서
  F. OpenClaw 4층 구조 + 텔레그램 토큰(로컬 저장·마스킹·연결 확인)
  G. 콘솔 에러 0 · 390px 가로 넘침 0 · 스크린샷 downloads/
실행: LD_LIBRARY_PATH=/workspace/work/libs/extract/usr/lib/x86_64-linux-gnu python3 tools/browser-e2e-v150.py
"""
import json, os, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = "/workspace/projects/jarvis/web"
OUT = "/workspace/downloads"
PORT = 8894
os.makedirs(OUT, exist_ok=True)

fails = []
def ok(cond, label, extra=""):
    if cond: print("  \u2713 " + label)
    else:
        fails.append(label); print("  \u2717 " + label + ("  \u2190 " + str(extra) if extra != "" else ""))

GKEY = "AIzaSyE2Ev150gemini00000000000000000000"
NOW = int(time.time() * 1000)

CORS = {"access-control-allow-origin": "*", "access-control-allow-headers": "*",
        "access-control-allow-methods": "POST, GET, OPTIONS"}

GOOD_JEJU = ("## 여수 가족여행 2박 3일 일정\n"
             "1. 1일차 — 여수 도착, 엑스포 산책과 야경\n"
             "2. 2일차 — 오동도와 돌산 케이블카, 향일암\n"
             "3. 3일차 — 아침 식사 후 귀가\n\n"
             "**예산** 60만원 안에서 숙소·식비·교통을 나눴습니다. 숙소는 조식 포함으로 잡았습니다.")
GOOD_TODO = ("## 이번 주 할 일\n"
             "1. 보험료 납입 확인 (25일)\n"
             "2. 여수 숙소 예약\n"
             "3. 카드값 정리\n\n"
             "이번 주 안에 끝낼 수 있게 순서대로 정리했습니다.")

def settings(extra=None):
    s = {"auto": True, "mode": "free", "paidAI": "claude", "theme": "light", "font": "normal", "kakao": False,
         "speak": False, "speechRate": 1.0, "demo": False, "trial": False, "trialNoticeSeen": False,
         "models": {"gemini": {"fast": "gemini-2.5-flash", "strong": "gemini-2.5-pro"},
                    "openrouter": {"fast": "google/gemma-4-31b-it:free", "strong": "nvidia/nemotron-3-ultra-550b-a55b:free"},
                    "openai": {"fast": "gpt-5-mini", "strong": "gpt-5.2"},
                    "anthropic": {"fast": "claude-haiku-4.5", "strong": "claude-sonnet-5"},
                    "local": {"fast": "hermes3", "strong": "hermes3"}},
         "keys": {"gemini": [{"id": "k1", "key": GKEY, "at": NOW, "label": "E2E"}],
                  "openrouter": [], "openai": [], "anthropic": []},
         "activeKey": {"gemini": "k1"}, "keyStatus": {},
         "local": {"base": "", "key": "magpie", "model": "hermes3"}, "lastMode": "auto", "seenIntro": True}
    if extra: s.update(extra)
    return s

def hermes_data(telegram=None, skills=None, receipts=None, diag=None):
    tg = {"token": "", "chatId": "", "enabled": False, "checkedAt": 0, "me": "", "lastError": ""}
    if telegram: tg.update(telegram)
    return {"ver": 1, "skills": skills or [], "runs": [], "receipts": receipts or [],
            "gateway": {"telegram": tg},
            "diag": diag or {"at": 0, "items": [], "done": {}},
            "settings": {"maxFixes": 2, "autoSkill": True}}

BRAIN = {"ver": 1, "notes": [
    {"id": "n1", "title": "여수 가족여행 계획", "type": "note", "tags": ["여행", "가족"],
     "body": "여수 가족여행은 2027년 1월 12일부터 14일까지 2박 3일로 예정되어 있습니다.\n예산은 60만원입니다.\n아내는 조식 포함 숙소를 선호합니다.\n하남 집에서 출발합니다.",
     "createdAt": NOW - 86400000, "updatedAt": NOW - 3600000},
    {"id": "n2", "title": "보험료 납입", "type": "note", "tags": ["보험"],
     "body": "삼성화재 보험료는 매달 12,481원이고 납입일은 25일입니다.",
     "createdAt": NOW - 86400000, "updatedAt": NOW - 7200000},
    {"id": "n3", "title": "여수 숙소 후보", "type": "note", "tags": ["여행", "숙소"],
     "body": "여수 엑스포 근처 숙소를 알아보는 중입니다. 주차 가능한 곳을 선호합니다.",
     "createdAt": NOW - 86400000, "updatedAt": NOW - 1800000}
]}

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                       cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.0)

errors = []
state = {"answer": "good", "calls": 0, "tg": []}

def api(route, request):
    h = {k.lower(): v for k, v in request.headers.items()}
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers=CORS, body="")
    state["calls"] += 1
    body = ""
    try:
        body = request.post_data or ""
    except Exception:
        pass
    req_text = ""
    try:
        j = json.loads(body)
        msgs = j.get("messages") or []
        for m in msgs:
            if m.get("role") == "user":
                c = m.get("content")
                if isinstance(c, str): req_text = c
                elif isinstance(c, list):
                    req_text = " ".join(p.get("text", "") for p in c if isinstance(p, dict))
    except Exception:
        req_text = ""
    if state["answer"] == "badfirst" and state["calls"] == 1:
        text = "음... 여수는 좋은 곳입니다."
    elif "여수" in req_text:
        text = GOOD_JEJU
    elif "할 일" in req_text or "텔레그램" in req_text:
        text = GOOD_TODO
    else:
        text = GOOD_JEJU
    return route.fulfill(status=200, headers=dict(CORS, **{"content-type": "application/json"}),
                         body=json.dumps({"choices": [{"message": {"content": text}}]}, ensure_ascii=False))

def telegram(route, request):
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers=CORS, body="")
    state["tg"].append({"url": request.url, "method": request.method, "body": request.post_data or ""})
    if "/getMe" in request.url:
        return route.fulfill(status=200, headers=dict(CORS, **{"content-type": "application/json"}),
                             body=json.dumps({"ok": True, "result": {"id": 1, "is_bot": True, "first_name": "Jarvis", "username": "jarvis_test_bot"}}))
    if "/sendMessage" in request.url:
        return route.fulfill(status=200, headers=dict(CORS, **{"content-type": "application/json"}),
                             body=json.dumps({"ok": True, "result": {"message_id": 4242, "chat": {"id": 777}, "text": "ok"}}))
    return route.fulfill(status=404, headers=CORS, body="{}")

def new_page(ctx):
    page = ctx.new_page()
    page.route("**/*googleapis.com/**", api)
    page.route("**/openrouter.ai/**", api)
    page.route("**/api.openai.com/**", api)
    page.route("**/api.anthropic.com/**", api)
    page.route("**/api.telegram.org/**", telegram)
    page.route("https://api.github.com/**", lambda r, q: r.fulfill(status=200, content_type="application/json",
               headers=CORS, body=json.dumps({"total_count": 0, "items": []})))
    page.on("pageerror", lambda e: errors.append("PAGEERROR " + str(e)))
    page.on("console", lambda m: errors.append("CONSOLE " + m.text)
            if m.type == "error" and "Failed to load resource" not in m.text else None)
    return page

def seed(page, cfg, hdata, brain=None):
    page.add_init_script(
        "try{if(!localStorage.getItem('e2e-seed')){localStorage.setItem('e2e-seed','1');"
        "localStorage.setItem('jarvisOne.settings.v1', %s);"
        "localStorage.setItem('jarvisOne.hermes.v1', %s);"
        "%s}}catch(e){}" % (
            json.dumps(json.dumps(cfg, ensure_ascii=False)),
            json.dumps(json.dumps(hdata, ensure_ascii=False)),
            ("localStorage.setItem('jarvisOne.brain.v1', %s);" % json.dumps(json.dumps(brain, ensure_ascii=False))) if brain else ""))

def no_overflow(page):
    return page.evaluate("() => document.documentElement.scrollWidth <= 391")

def wait_run(page, timeout=15000):
    page.wait_for_selector("#hm-run-card", timeout=timeout)
    page.wait_for_function("() => { const p=document.querySelector('#hm-run-card .hm-run-head .pill'); return p && /검증 통과|검토 필요|취소|오류|연결 필요/.test(p.textContent); }", timeout=timeout)
    time.sleep(0.3)

def ls(page, key):
    return page.evaluate("(k) => { try { return JSON.parse(localStorage.getItem(k)); } catch(e) { return null; } }", key)

try:
    with sync_playwright() as p:
        b = p.chromium.launch()

        # ================================================== A. 자율 실행 · 스킬 학습
        print("\n[A] 자율 실행 — 계획→실행→검증→학습, 스킬 저장·재사용")
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page = new_page(ctx)
        seed(page, settings(), hermes_data())
        page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); time.sleep(0.8)
        page.evaluate("() => J.app.go('hermes')"); time.sleep(0.4)
        ok(page.locator("#screen-hermes").is_visible(), "자율 엔진 화면 열림")
        ok(page.locator("#hm-tabs .chip").count() == 5, "탭 5개(실행·스킬·영수증·진단·4층)")
        page.fill("#hm-input", "여수 가족여행 2박 3일 일정을 정리해줘")
        page.click("#hm-go")
        wait_run(page)
        pill = page.locator("#hm-run-card .hm-run-head > .pill").inner_text()
        ok("검증 통과" in pill, "실행 결과: 검증 통과", pill)
        steps = page.locator("#hm-run-card .hm-step")
        ok(steps.count() == 5, "단계 5개 표시", steps.count())
        ok(page.locator("#hm-run-card .hm-step.done").count() >= 4, "계획·실행·검증·학습 완료 표시")
        ok(page.locator("#hm-run-card .hm-check.ok").count() >= 4, "자가 디버깅 체크 통과 표시")
        ok(page.locator("#hm-run-card .hm-learned").count() == 1, "📚 학습된 스킬 저장 배너")
        data = ls(page, "jarvisOne.hermes.v1")
        ok(len(data["skills"]) == 1, "스킬이 기기에 저장됨", data["skills"])
        ok(data["runs"] and data["runs"][0]["status"] == "ok", "실행 기록 저장(ok)")
        ok(page.locator("#hm-run-card .hm-answer").inner_text().count("여수") >= 1, "결과 본문 표시")
        page.screenshot(path=f"{OUT}/jarvis-v150-01-run-pass-390.png")

        # 재사용
        page.fill("#hm-input", "여수 가족여행 3박 4일 일정을 정리해줘")
        page.click("#hm-go")
        page.wait_for_function("() => { const p=document.querySelector('#hm-run-card .hm-run-head .pill'); return p && /검증 통과/.test(p.textContent); }", timeout=15000)
        time.sleep(0.3)
        first_step = page.locator("#hm-run-card .hm-step").first.inner_text()
        ok("스킬 재사용" in first_step, "2차 실행은 학습된 스킬 재사용", first_step.replace("\n", " "))
        data = ls(page, "jarvisOne.hermes.v1")
        ok(data["skills"][0]["uses"] >= 2, "스킬 사용 횟수 증가", data["skills"][0]["uses"])
        ok(no_overflow(page), "390px 가로 넘침 없음")
        page.evaluate("() => J.hermes.showView('skills')"); time.sleep(0.4)
        ok(page.locator("#hm-skills .hm-skill").count() >= 1, "스킬 탭에 카드 표시")
        page.screenshot(path=f"{OUT}/jarvis-v150-02-skills-390.png")

        # ================================================== B. 자가 디버깅 (수정 1회)
        print("\n[B] 자가 디버깅 — 미흡한 초안을 스스로 고침")
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page = new_page(ctx)
        state["answer"] = "badfirst"; state["calls"] = 0
        seed(page, settings(), hermes_data())
        page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); time.sleep(0.8)
        page.evaluate("() => J.app.go('hermes')"); time.sleep(0.3)
        page.fill("#hm-input", "여수 가족여행 2박 3일 일정을 정리해줘")
        page.click("#hm-go")
        wait_run(page)
        ok("검증 통과" in page.locator("#hm-run-card .hm-run-head > .pill").inner_text(), "수정 후 검증 통과")
        fix_step = page.locator("#hm-run-card .hm-step").nth(3).inner_text()
        ok("1회 고쳐" in fix_step, "자가 수정 1회 완료 표시", fix_step.replace("\n", " "))
        ok(page.locator("#hm-run-card .hm-fixline").count() == 1, "수정 이력 1건 표시")
        data = ls(page, "jarvisOne.hermes.v1")
        ok(data["runs"][0]["fixes"] == 1, "수정 횟수 기록", data["runs"][0]["fixes"])
        ok(data["runs"][0]["attempts"] == 2, "AI 호출 2회 기록", data["runs"][0]["attempts"])
        page.screenshot(path=f"{OUT}/jarvis-v150-03-selfdebug-390.png")
        state["answer"] = "good"

        # ================================================== C. 승인 게이트
        print("\n[C] ZeroClaw 승인 게이트 — 승인/취소 · 영수증 · 텔레그램")
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page = new_page(ctx)
        state["tg"] = []
        tok = "123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw"
        seed(page, settings(), hermes_data({"token": tok, "chatId": "777", "enabled": True, "checkedAt": NOW, "me": "jarvis_test_bot"}))
        page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); time.sleep(0.8)
        page.evaluate("() => J.app.go('hermes')"); time.sleep(0.3)
        page.fill("#hm-input", "이번 주 할 일을 정리해서 텔레그램으로 보내줘")
        page.click("#hm-go")
        page.wait_for_selector("#hm-ap-yes", timeout=8000); time.sleep(0.2)
        gate_tx = page.locator("#sheet-host").inner_text()
        ok("무엇을" in gate_tx and "어디에" in gate_tx and "영향" in gate_tx, "승인 카드에 무엇을·어디에·영향", gate_tx[:80].replace("\n", " "))
        ok("실행 전 승인" in gate_tx, "실행 전 승인 표시")
        page.screenshot(path=f"{OUT}/jarvis-v150-04-approval-390.png")
        page.click("#hm-ap-yes")
        wait_run(page)
        ok("검증 통과" in page.locator("#hm-run-card .hm-run-head > .pill").inner_text(), "승인 후 실행 완료")
        send_tx = page.locator("#hm-run-card .hm-step").nth(4).inner_text()
        ok("전송 완료" in send_tx, "전송 단계 완료 표시", send_tx.replace("\n", " "))
        sends = [t for t in state["tg"] if "/sendMessage" in t["url"]]
        ok(len(sends) == 1, "텔레그램으로 실제 전송 1건", len(sends))
        ok(sends and "이번 주 할 일" in sends[0]["body"], "전송 본문에 결과 포함")
        rec = ls(page, "jarvisOne.hermes.v1")["receipts"]
        ok(any(r["status"] == "done" and r["action"] == "run:send" for r in rec), "전송 영수증 저장", rec[:2])
        ok(any(r["action"] == "run:external" or r["status"] == "approved" for r in rec), "승인 영수증 저장")
        page.screenshot(path=f"{OUT}/jarvis-v150-05-sent-390.png")

        # 취소 — 전송하지 않음
        before = len([t for t in state["tg"] if "/sendMessage" in t["url"]])
        page.fill("#hm-input", "이번 주 할 일을 정리해서 텔레그램으로 보내줘")
        page.click("#hm-go")
        page.wait_for_selector("#hm-ap-no", timeout=8000)
        page.click("#hm-ap-no")
        page.wait_for_function("() => { const p=document.querySelector('#hm-run-card .hm-run-head .pill'); return p && /취소/.test(p.textContent); }", timeout=8000)
        time.sleep(0.2)
        after = len([t for t in state["tg"] if "/sendMessage" in t["url"]])
        ok(after == before, "승인 취소하면 전송하지 않음", f"{before}->{after}")
        ok("실행하지 않았습니다" in page.locator("#hm-run-card .hm-answer").inner_text(), "취소 결과를 분명히 표시")
        rec = ls(page, "jarvisOne.hermes.v1")["receipts"]
        ok(any(r["status"] == "cancelled" for r in rec), "취소 영수증 저장")
        page.evaluate("() => J.hermes.showView('receipts')"); time.sleep(0.4)
        ok(page.locator("#hm-receipts .hm-receipt").count() >= 3, "영수증 탭에 기록 표시", page.locator("#hm-receipts .hm-receipt").count())
        page.screenshot(path=f"{OUT}/jarvis-v150-06-receipts-390.png")

        # ================================================== D. mem0 · 위키링크
        print("\n[D] gbrain + mem0 — 핵심 사실 · 출처 인용 · [[위키링크]]")
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page = new_page(ctx)
        seed(page, settings(), hermes_data(), BRAIN)
        page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); time.sleep(0.8)
        page.evaluate("() => J.app.go('brain')"); time.sleep(0.5)
        page.click('[data-brtab="facts"]'); time.sleep(0.5)
        ok(page.locator("#br-facts-body .hm-fact").count() >= 4, "노트에서 핵심 사실 자동 추출", page.locator("#br-facts-body .hm-fact").count())
        facts_tx = page.locator("#br-facts-body").inner_text()
        ok("12,481" in facts_tx or "60만원" in facts_tx, "금액 사실 표시")
        ok("출처" in facts_tx and "[[" in facts_tx, "출처 인용([[노트]]) 표시")
        ok(page.locator("#br-facts-body .hm-wl").count() >= 1, "[[위키링크]] 연관 노드 표시")
        ok(no_overflow(page), "핵심 사실 화면 가로 넘침 없음")
        page.screenshot(path=f"{OUT}/jarvis-v150-07-facts-390.png", full_page=True)
        page.locator("#br-facts-body .hm-factgroup-head").first.click(); time.sleep(0.5)
        ok(page.locator("#br-note-facts .hm-fact").count() >= 2, "노트 상세에도 핵심 사실 표시", page.locator("#br-note-facts .hm-fact").count())
        page.screenshot(path=f"{OUT}/jarvis-v150-08-note-facts-390.png")

        # ================================================== E. 자가 진단
        print("\n[E] 🩺 자가 진단 — 부족한 부분 + [컨펌하고 진행]")
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page = new_page(ctx)
        seed(page, settings(), hermes_data(), BRAIN)
        page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); time.sleep(0.8)
        page.evaluate("() => J.app.go('hermes')"); time.sleep(0.3)
        page.evaluate("() => J.hermes.showView('diag')"); time.sleep(0.5)
        items = page.locator("#hm-diag-body .hm-diag")
        ok(items.count() >= 5, "진단 항목 5개 이상", items.count())
        diag_tx = page.locator("#hm-diag-body").inner_text()
        ok("텔레그램" in diag_tx and "백그라운드" in diag_tx and "PC 연동 브리지" in diag_tx, "미완 항목(텔레그램·백그라운드·PC 브리지) 표시")
        ok("미완" in diag_tx or "미구현" in diag_tx or "미연결" in diag_tx, "부족한 부분을 정직하게 표시")
        ok(no_overflow(page), "진단 화면 가로 넘침 없음")
        page.screenshot(path=f"{OUT}/jarvis-v150-09-diag-390.png", full_page=True)
        page.locator('[data-diaggo="bgpush"]').click(); time.sleep(0.3)
        ok("다음 단계를 진행할까요" in page.locator("#sheet-host").inner_text(), "컨펌 시트 표시")
        page.click("#hm-dg-yes"); time.sleep(0.6)
        rec = ls(page, "jarvisOne.hermes.v1")
        ok(any(r["action"] == "next-update" for r in rec["receipts"]), "[컨펌하고 진행] → 영수증")
        ok(rec["diag"]["done"].get("bgpush"), "승인한 다음 업데이트 기록")
        notes = page.evaluate("() => J.brain.notes().map(n => n.title)")
        ok(any("다음 업데이트 요청" in t for t in notes), "다음 업데이트 요청서가 두뇌에 저장", notes)
        page.screenshot(path=f"{OUT}/jarvis-v150-10-diag-progress-390.png")

        # ================================================== F. 4층 구조 · 텔레그램 UI
        print("\n[F] OpenClaw 4층 구조 · 텔레그램 토큰(로컬 저장·마스킹)")
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page = new_page(ctx)
        state["tg"] = []
        seed(page, settings(), hermes_data())
        page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); time.sleep(0.8)
        page.evaluate("() => J.app.go('hermes')"); time.sleep(0.3)
        page.evaluate("() => J.hermes.showView('stack')"); time.sleep(0.5)
        ok(page.locator("#hm-stack .hm-layer").count() == 4, "4층 카드 4개", page.locator("#hm-stack .hm-layer").count())
        stack_tx = page.locator("#hm-stack").inner_text()
        ok("게이트웨이" in stack_tx and "채널" in stack_tx and "노드" in stack_tx and "스킬" in stack_tx, "게이트웨이·채널·노드·스킬 표시")
        ok(page.locator("#hm-stack .hm-node").count() >= 9, "채널 4 + 노드 5 이상 표시", page.locator("#hm-stack .hm-node").count())
        ok(no_overflow(page), "4층 화면 가로 넘침 없음")
        page.screenshot(path=f"{OUT}/jarvis-v150-11-stack-390.png", full_page=True)
        ok(page.get_attribute("#hm-tg-token", "type") == "password", "토큰 입력은 password 타입")
        tok = "123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw"
        page.fill("#hm-tg-token", tok)
        page.fill("#hm-tg-chat", "777")
        page.click("#hm-tg-save"); time.sleep(1.2)
        stack_tx = page.locator("#hm-stack").inner_text()
        ok("저장된 토큰" in stack_tx and "••••" in stack_tx, "저장 후 마스킹 표시")
        ok(tok not in stack_tx, "화면에 토큰 원문이 보이지 않음")
        ok(any("/getMe" in t["url"] for t in state["tg"]), "저장 직후 연결 확인(getMe) 호출")
        ok("@jarvis_test_bot" in stack_tx, "연결 확인 결과 표시", stack_tx[-120:].replace("\n", " "))
        saved = page.evaluate("() => J.hermes.telegram()")
        ok(saved["token"] == tok and saved["chatId"] == "777", "토큰·대화 ID가 이 기기에 저장됨")
        page.screenshot(path=f"{OUT}/jarvis-v150-12-telegram-390.png", full_page=True)

        # ================================================== H. 더보기 · 모듈
        print("\n[H] 더보기 · 모듈 관리 연결")
        page.evaluate("() => J.app.go('studio')"); time.sleep(0.3)
        page.click("#tab-more"); time.sleep(0.4)
        ok("자율 엔진" in page.locator("#sheet-host").inner_text(), "더보기 시트에 자율 엔진")
        page.evaluate("() => J.closeSheet(true)"); time.sleep(0.2)
        page.evaluate("() => J.modules.sheet()"); time.sleep(0.3)
        ok(page.locator('[data-mod="hermes"]').count() == 1, "모듈 관리에 자율 엔진 스위치")
        page.click('[data-mod="hermes"]'); time.sleep(0.4)
        off = page.evaluate("() => J.modules.isOn('hermes')")
        page.evaluate("() => J.closeSheet(true)"); time.sleep(0.2)
        page.evaluate("() => J.app.go('hermes')"); time.sleep(0.3)
        ok(off is False and page.locator("#screen-studio").is_visible(), "모듈을 끄면 자율 엔진 화면이 숨고 스튜디오로")
        page.evaluate("() => J.modules.setOn('hermes', true)"); time.sleep(0.2)
        page.evaluate("() => J.app.go('hermes')"); time.sleep(0.3)
        ok(page.locator("#screen-hermes").is_visible(), "모듈을 다시 켜면 복귀")

        # ================================================== G. 화면 회귀
        print("\n[G] 화면 회귀 — 콘솔 에러 · 가로 넘침")
        page.evaluate("() => J.app.go('studio')"); time.sleep(0.3)
        ok(page.locator("#screen-studio").is_visible(), "스튜디오 정상")
        page.evaluate("() => J.app.go('hermes')"); time.sleep(0.3)
        for v in ["run", "skills", "receipts", "diag", "stack"]:
            page.evaluate("(v) => J.hermes.showView(v)", v); time.sleep(0.25)
            ok(no_overflow(page), f"{v} 탭 가로 넘침 없음")
        page.evaluate("() => J.app.go('brain')"); time.sleep(0.4)
        page.click('[data-brtab="facts"]'); time.sleep(0.3)
        ok(no_overflow(page), "두뇌 핵심 사실 가로 넘침 없음")
        ok(len(errors) == 0, "콘솔·페이지 오류 0", errors[:3])
        page.screenshot(path=f"{OUT}/jarvis-v150-13-final-390.png")
        b.close()
finally:
    srv.terminate()

print("\n────────────────────────────")
print("실패 " + str(len(fails)) + " · " + ("전부 통과" if not fails else " | ".join(fails)))
sys.exit(1 if fails else 0)
