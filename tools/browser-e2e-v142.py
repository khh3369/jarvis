#!/usr/bin/env python3
"""JARVIS ONE v1.4.2 — 실제 Chromium(390×844) E2E

검증
  A. 상단 배지·연결 상태·전송 게이트 일치
     A1 키 없음 / A2 설정에서 키 저장(즉시) / A3 키 삭제(즉시) / A4 이전 AI TALK 키 가져오기(즉시)
  B. 429 복구
     B1 같은 서비스의 다른 무료 모델로 순환 성공
     B2 다른 서비스 키로 자동 전환 성공
     B3 대안 없이 전원 429 → 말풍선 도배 없이 복구 카드 1장
     B4 복구 카드 [⏱️ 잠시 후 자동 재시도] → 성공
  C. 전체 시뮬레이션 (AI TALK 3라운드 · 단톡방 · 스튜디오 · 드림팀 · 두뇌 · 앱 분해 · 체험 모드)
     콘솔 에러 0 · 가로 넘침 0
실행: LD_LIBRARY_PATH=/workspace/work/libs/extract/usr/lib/x86_64-linux-gnu python3 tools/browser-e2e-v142.py
"""
import json, os, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright

ROOT = "/workspace/projects/jarvis/web"
OUT = "/workspace/downloads"
PORT = 8890
os.makedirs(OUT, exist_ok=True)

fails = []
def ok(cond, label, extra=""):
    if cond: print("  \u2713 " + label)
    else:
        fails.append(label); print("  \u2717 " + label + ("  \u2190 " + str(extra) if extra else ""))

Q = "자비스원과 같은 의미를 가진 이름으로 변경하고 싶어 이름을 만들어"
NOW = int(time.time() * 1000)

PROPOSAL = "**이름 후보**\n1. 세비 — 알아채다\n2. 도담 — 정겨움\n3. 온새 — 차분함\n\n**추천**: 세비"
CRITIQUE = "**맹점**\n· 일정이 빠졌습니다.\n\n**더 나은 대안**\n1. 두 음절로 좁히기\n\n**한 줄 판정**: 짧게 가되 뜻은 남기기"
SYNTH = "**이름 3개로 좁히면**\n\n| 이름 | 뜻 |\n| --- | --- |\n| 세비 | 알아채다 |\n\n**추천**: 세비"
CHAT = "**본질·구조 분석 관점**\n이름은 뜻이 먼저입니다. 세비를 추천합니다."
SUMMARY = "**정리**\n· 챗GPT: 발상\n· 클로드: 구조\n· 제미나이: 검증\n\n**더 나은 결론**: 세비로 가되 상표를 먼저 확인하세요."

def sse(text, chunk=24):
    parts = []
    for i in range(0, len(text), chunk):
        parts.append("data: " + json.dumps({"choices": [{"delta": {"content": text[i:i+chunk]}}]}, ensure_ascii=False) + "\n\n")
    parts.append("data: [DONE]\n\n")
    return "".join(parts)

def sys_of(body):
    s = body.get("system", "") or ""
    for m in body.get("messages", []):
        if m.get("role") == "system":
            c = m.get("content")
            s += c if isinstance(c, str) else " ".join(p.get("text", "") for p in c)
    return s

def pick(sysmsg):
    if "맹점" in sysmsg or "비평" in sysmsg: return CRITIQUE
    if "하나로 합치는" in sysmsg or "통합" in sysmsg: return SYNTH
    if "정리하는 진행자" in sysmsg or "단톡방 대화를" in sysmsg: return SUMMARY
    if "단톡방에서 사용자와" in sysmsg or "받아치" in sysmsg: return CHAT
    return PROPOSAL

CORS = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST, GET, OPTIONS"}
def pre(route):
    route.fulfill(status=204, headers=CORS, body="")

def settings(extra=None, keys=None, active=None):
    s = {"auto": True, "mode": "free", "paidAI": "claude", "theme": "light", "font": "normal", "kakao": False,
         "speak": False, "speechRate": 1.0, "demo": False, "trial": False, "trialNoticeSeen": False,
         "models": {"gemini": {"fast": "gemini-2.5-flash", "strong": "gemini-2.5-pro"},
                    "openrouter": {"fast": "google/gemma-4-31b-it:free", "strong": "nvidia/nemotron-3-ultra-550b-a55b:free"},
                    "openai": {"fast": "gpt-5-mini", "strong": "gpt-5.2"},
                    "anthropic": {"fast": "claude-haiku-4.5", "strong": "claude-sonnet-5"},
                    "local": {"fast": "hermes3", "strong": "hermes3"}},
         "keys": keys or {"gemini": [], "openrouter": [], "openai": [], "anthropic": []},
         "activeKey": active or {},
         "local": {"base": "", "key": "magpie", "model": "hermes3"}, "lastMode": "auto", "seenIntro": True}
    if extra: s.update(extra)
    return s

GKEY = "AIzaSyE2Egemini0000000000000000000000"
OKEY = "sk-or-v1-e2eopenrouter000000000000000000"
KEYED_G = settings(keys={"gemini": [{"id": "k1", "key": GKEY, "at": NOW, "label": "열쇠 1"}],
                         "openrouter": [], "openai": [], "anthropic": []}, active={"gemini": "k1"})
KEYED_BOTH = settings(keys={"gemini": [{"id": "k1", "key": GKEY, "at": NOW, "label": "열쇠 1"}],
                            "openrouter": [{"id": "k2", "key": OKEY, "at": NOW, "label": "열쇠 1"}],
                            "openai": [], "anthropic": []}, active={"gemini": "k1", "openrouter": "k2"})

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                       cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.0)

errors = []
def new_page(ctx):
    page = ctx.new_page()
    page.route("https://api.github.com/**", lambda r, q: r.fulfill(status=200, content_type="application/json",
                                                                  headers={"access-control-allow-origin": "*"},
                                                                  body=json.dumps({"total_count": 0, "items": []})))
    page.on("pageerror", lambda e: errors.append("PAGEERROR " + str(e)))
    page.on("console", lambda m: errors.append("CONSOLE " + m.text) if m.type == "error" and "429" not in m.text and "Failed to load" not in m.text else None)
    return page

def seeded(page, cfg, legacy=None):
    script = "try{localStorage.setItem('jarvisOne.settings.v1', %s);" % json.dumps(json.dumps(cfg, ensure_ascii=False))
    if legacy:
        script += "localStorage.setItem('aiDebate.settings.v1', %s);" % json.dumps(json.dumps(legacy, ensure_ascii=False))
    script += "}catch(e){}"
    page.add_init_script(script)

def badge(page): return page.locator("#brand-state").inner_text()

def go_talk(page):
    page.click('#tabbar [data-tab="talk"]')
    time.sleep(0.4)

def new_room(page, topic=Q, build=False):
    page.click("#talk-new")
    page.fill("#nr-topic", topic)
    page.click("#nr-build" if build else "#nr-go")

def wait_idle(page, ms=120000):
    page.wait_for_function("() => J.talk && J.talk.running === false", timeout=ms)
    time.sleep(0.3)

try:
    with sync_playwright() as p:
        b = p.chromium.launch()

        # =================================================================== A. 배지 동기화
        print("\n[A] 상단 배지 · 연결 상태 (키 저장/삭제가 새로고침 없이 즉시 반영)")
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page = new_page(ctx)
        seeded(page, settings())
        page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); time.sleep(0.7)
        ok("열쇠 없음" in badge(page), "A1 키 없음 → '열쇠 없음 · 실제 AI 대기'", badge(page))
        ok(page.evaluate("() => J.ai.ready()") is False, "A1 전송 게이트: ai.ready()=false")

        # A2: 설정에서 키 저장 → 즉시 반영 (새로고침 없음)
        page.evaluate("() => J.app.go('settings')"); time.sleep(0.4)
        page.fill('[data-keyin="gemini"]', GKEY)
        page.click('[data-keysave="gemini"]'); time.sleep(0.5)
        ok("무료 조합" in badge(page) and "Gemini" in badge(page), "A2 설정에서 키 저장 → 배지 즉시 갱신", badge(page))
        sheet_txt = page.evaluate("() => { J.settings.connectionSheet(); return document.querySelector('.sheet-body').innerText; }")
        ok("AI 연결됨" in sheet_txt, "A2 연결 시트도 즉시 'AI 연결됨'", sheet_txt[:40])
        page.evaluate("() => J.closeSheet(true)")
        ok(page.evaluate("() => J.ai.ready()") is True, "A2 전송 게이트: ai.ready()=true")
        page.screenshot(path=f"{OUT}/jarvis-one-v142-badge-saved-390.png")

        # A3: 키 삭제 → 즉시 반영
        page.click('#set-root [data-keydel]')
        time.sleep(0.5)
        ok("열쇠 없음" in badge(page), "A3 키 삭제 → 배지 즉시 '열쇠 없음'", badge(page))
        ok(page.locator(".keypill").count() == 0, "A3 열쇠 목록에서도 사라짐")

        # A4: 이전 AI TALK(debate) 키 가져오기 → 즉시 반영
        ctx2 = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page2 = new_page(ctx2)
        seeded(page2, settings(), legacy={"connection": {"apiKey": OKEY, "keyVault": [{"key": GKEY}]}})
        page2.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); time.sleep(0.7)
        ok("열쇠 없음" in badge(page2), "A4 가져오기 전에는 '열쇠 없음'", badge(page2))
        page2.evaluate("() => J.app.go('settings')"); time.sleep(0.4)
        page2.click("#btn-legacy"); time.sleep(0.6)
        ok("무료 조합" in badge(page2), "A4 이전 키 가져오기 → 배지 즉시 갱신", badge(page2))
        ok(len(page2.evaluate("() => J.readyServices()")) >= 2, "A4 두 서비스(Gemini·OpenRouter) 인식",
           page2.evaluate("() => J.readyServices()"))
        page2.screenshot(path=f"{OUT}/jarvis-one-v142-badge-legacy-390.png")

        # =================================================================== B. 429 복구
        print("\n[B] 429 복구 — 모델 순환 · 서비스 전환 · 복구 카드")

        # B1: 첫 모델만 429 (retryDelay 2s) → 같은 열쇠의 다른 무료 모델로 성공
        calls = []
        def b1(route, request):
            if request.method == "OPTIONS": return pre(route)
            body = json.loads(request.post_data or "{}")
            calls.append(body.get("model"))
            if len(calls) <= 2:
                return route.fulfill(status=429, headers={"content-type": "application/json", "access-control-allow-origin": "*"},
                                     body=json.dumps({"error": {"code": 429, "message": "You exceeded your current quota", "status": "RESOURCE_EXHAUSTED",
                                                                "details": [{"@type": "type.googleapis.com/google.rpc.RetryInfo", "retryDelay": "2s"}]}}))
            route.fulfill(status=200, headers={"content-type": "text/event-stream; charset=utf-8", "access-control-allow-origin": "*"},
                          body=sse(pick(sys_of(body))))
        ctx3 = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page3 = new_page(ctx3)
        page3.route("**/chat/completions", b1)
        seeded(page3, KEYED_G)
        page3.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); time.sleep(0.6)
        go_talk(page3); new_room(page3)
        wait_idle(page3)
        stream3 = page3.locator("#talk-stream").inner_text()
        ok("이름 후보" in stream3 or "추천" in stream3, "B1 429 뒤 다른 무료 모델로 답변 성공", stream3[:60])
        ok(len(calls) >= 3 and len(set(calls)) >= 2, "B1 시도한 모델이 2가지 이상(순환)", calls)
        ok(page3.locator(".recover-card").count() == 0, "B1 복구 카드 없음(정상 복구)")
        ok("무료 한도(429)" not in stream3, "B1 말풍선에 429 문구 없음")
        page3.screenshot(path=f"{OUT}/jarvis-one-v142-429-model-rotate-390.png", full_page=True)

        # B2: Gemini 전부 429 + OpenRouter 키 → 다른 서비스로 자동 전환
        calls2 = []
        def b2(route, request):
            if request.method == "OPTIONS": return pre(route)
            host = request.url
            body = json.loads(request.post_data or "{}")
            calls2.append("or" if "openrouter" in host else "gm")
            if "openrouter" in host:
                return route.fulfill(status=200, headers={"content-type": "text/event-stream; charset=utf-8", "access-control-allow-origin": "*"},
                                     body=sse(pick(sys_of(body))))
            route.fulfill(status=429, headers={"content-type": "application/json", "access-control-allow-origin": "*"},
                          body=json.dumps({"error": {"code": 429, "message": "quota", "status": "RESOURCE_EXHAUSTED",
                                                     "details": [{"retryDelay": "20s"}]}}))
        ctx4 = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page4 = new_page(ctx4)
        page4.route("**/chat/completions", b2)
        seeded(page4, KEYED_BOTH)
        page4.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); time.sleep(0.6)
        go_talk(page4); new_room(page4)
        wait_idle(page4)
        stream4 = page4.locator("#talk-stream").inner_text()
        ok("or" in calls2, "B2 Gemini 429 → OpenRouter로 자동 전환", calls2)
        ok("이름 후보" in stream4 or "추천" in stream4, "B2 다른 서비스 열쇠로 답변 성공", stream4[:60])
        ok(page4.locator(".recover-card").count() == 0, "B2 복구 카드 없음(자동 우회 성공)")
        page4.screenshot(path=f"{OUT}/jarvis-one-v142-429-service-switch-390.png", full_page=True)

        # B3: 대안 없이 전원 429 → 복구 카드 1장, 도배 없음
        hits3 = []
        def b3(route, request):
            if request.method == "OPTIONS": return pre(route)
            hits3.append(time.time())
            route.fulfill(status=429, headers={"content-type": "application/json", "access-control-allow-origin": "*"},
                          body=json.dumps({"error": {"code": 429, "message": "Resource has been exhausted (e.g. check quota).", "status": "RESOURCE_EXHAUSTED"}}))
        ctx5 = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page5 = new_page(ctx5)
        page5.route("**/chat/completions", b3)
        seeded(page5, KEYED_G)
        page5.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); time.sleep(0.6)
        t0 = time.time()
        go_talk(page5); new_room(page5)
        wait_idle(page5)
        el = time.time() - t0
        stream5 = page5.locator("#talk-stream").inner_text()
        cards = page5.locator(".recover-card").count()
        ok(cards == 1, "B3 복구 카드가 정확히 1장", cards)
        ok(stream5.count("무료 한도(429)") <= 1, "B3 같은 429 문구가 말풍선에 도배되지 않음", stream5.count("무료 한도(429)"))
        bubbles = page5.locator("#talk-stream .tmsg .tbub")
        bt = [bubbles.nth(i).inner_text()[:30].replace("\n", " ") for i in range(bubbles.count())]
        ok(all(t.strip() for t in bt) and not any("⚠️" in t for t in bt), "B3 실패한 AI 말풍선(빈 타이핑·경고)이 남지 않음", bt)
        ok(len(hits3) <= 6, "B3 429 뒤 남은 인원을 줄줄이 호출하지 않음(호출 %d회)" % len(hits3), len(hits3))
        ok(el < 25, "B3 오래 매달리지 않음(%.1fs)" % el, el)
        card_txt = page5.locator(".recover-card").first.inner_text()
        ok("Gemini" in card_txt and "gemini-2.5-flash" in card_txt, "B3 어느 서비스·모델이 왜 막혔는지 표시", card_txt[:80])
        ok("잠시 후 자동 재시도" in card_txt and "다른 서비스 키 추가" in card_txt, "B3 두 버튼 제공", card_txt[-60:])
        ok("⏳" in badge(page5) and "한도" in badge(page5), "B3 배지: 열쇠 없음이 아니라 '한도' 상태", badge(page5))
        page5.screenshot(path=f"{OUT}/jarvis-one-v142-429-recover-card-390.png", full_page=True)

        # B4: 복구 카드 재시도 → 429 해제 후 성공
        relaxed = {"on": True}
        def b4(route, request):
            if request.method == "OPTIONS": return pre(route)
            if relaxed["on"]:
                body = json.loads(request.post_data or "{}")
                return route.fulfill(status=200, headers={"content-type": "text/event-stream; charset=utf-8", "access-control-allow-origin": "*"},
                                     body=sse(pick(sys_of(body))))
            route.fulfill(status=429, headers={"content-type": "application/json", "access-control-allow-origin": "*"},
                          body=json.dumps({"error": {"code": 429, "message": "quota"}}))
        page5.unroute("**/chat/completions")
        page5.route("**/chat/completions", b4)
        relaxed["on"] = True
        page5.evaluate("() => { J.aiClearPressure(); }")
        page5.click(".recover-card [data-rc='retry']")
        wait_idle(page5)
        stream5b = page5.locator("#talk-stream").inner_text()
        ok("이름 후보" in stream5b or "추천" in stream5b or "정리" in stream5b, "B4 재시도 → 실제 답변 도착", stream5b[-80:])
        ok(page5.locator(".recover-card").count() == 0, "B4 카드가 사라짐")
        ok("무료 조합" in badge(page5), "B4 배지도 정상으로 복귀", badge(page5))
        page5.screenshot(path=f"{OUT}/jarvis-one-v142-429-retried-390.png", full_page=True)

        # B5: 단톡방(연속 대화) 전원 429 — 스크린샷의 그 상황
        hits5 = []
        def b5(route, request):
            if request.method == "OPTIONS": return pre(route)
            hits5.append(time.time())
            route.fulfill(status=429, headers={"content-type": "application/json", "access-control-allow-origin": "*"},
                          body=json.dumps({"error": {"code": 429, "message": "Resource has been exhausted", "status": "RESOURCE_EXHAUSTED"}}))
        ctx7 = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page7 = new_page(ctx7)
        page7.route("**/chat/completions", b5)
        room = {"id": "roomE2E", "title": Q, "at": NOW, "participants": ["chatgpt", "claude", "gemini", "grok"],
                "messages": [{"id": "u1", "type": "user", "text": Q, "at": NOW}], "unread": 0,
                "reverse": False, "kind": "talk", "topic": Q, "atts": [], "images": []}
        seeded(page7, KEYED_G)
        page7.add_init_script("try{localStorage.setItem('jarvisOne.rooms.v1', %s);}catch(e){}" % json.dumps(json.dumps([room], ensure_ascii=False)))
        page7.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); time.sleep(0.6)
        go_talk(page7)
        page7.click('[data-room="roomE2E"]'); time.sleep(0.4)
        page7.fill("#talk-input", "그럼 상표는 어떻게 확인해?")
        page7.click("#talk-send")
        wait_idle(page7)
        s7 = page7.locator("#talk-stream").inner_text()
        bubbles7 = [page7.locator("#talk-stream .tmsg .tbub").nth(i).inner_text() for i in range(page7.locator("#talk-stream .tmsg .tbub").count())]
        warn7 = [b for b in bubbles7 if "무료 한도(429)" in b]
        ok(page7.locator(".recover-card").count() == 1, "B5 단톡방 전원 429 → 복구 카드 1장", page7.locator(".recover-card").count())
        ok(len(warn7) == 0, "B5 429 문구가 말풍선 4개에 도배되지 않음", len(warn7))
        ok(len(hits5) <= 6, "B5 호출을 줄줄이 쏘지 않음(호출 %d회)" % len(hits5), len(hits5))
        ok("무료 열쇠가 1개" in s7, "B5 무료 열쇠 1개 → 안전 모드 안내", s7[:80])
        page7.screenshot(path=f"{OUT}/jarvis-one-v142-chat-429-card-390.png", full_page=True)

        # B6: 스튜디오 429 → 복구 카드 + 그 자리 재시도
        hits6 = []
        state6 = {"block": True}
        def b6(route, request):
            if request.method == "OPTIONS": return pre(route)
            hits6.append(1)
            body = json.loads(request.post_data or "{}")
            if state6["block"]:
                return route.fulfill(status=429, headers={"content-type": "application/json", "access-control-allow-origin": "*"},
                                     body=json.dumps({"error": {"code": 429, "message": "quota"}}))
            route.fulfill(status=200, headers={"content-type": "text/event-stream; charset=utf-8", "access-control-allow-origin": "*"},
                          body=sse("**한 줄로**\n세비를 추천합니다."))
        ctx8 = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page8 = new_page(ctx8)
        page8.route("**/chat/completions", b6)
        seeded(page8, KEYED_G)
        page8.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); time.sleep(0.6)
        page8.fill("#st-input", Q)
        page8.click("#st-send")
        page8.wait_for_selector("#st-chat .recover-card", timeout=60000)
        ok(page8.locator("#st-chat .recover-card").count() == 1, "B6 스튜디오 429 → 복구 카드 1장")
        btxt = page8.locator("#st-chat .msg.ai .bubble").inner_text()
        ok(not btxt.strip().startswith("⚠️") and "에 걸렸습니다. 잠시 뒤" not in btxt, "B6 말풍선에 옛 429 문구가 남지 않음(카드로 대체)", btxt[:40])
        page8.screenshot(path=f"{OUT}/jarvis-one-v142-studio-429-card-390.png")
        state6["block"] = False
        page8.evaluate("() => J.aiClearPressure()")
        page8.click("#st-chat .recover-card [data-rc='retry']")
        page8.wait_for_function("() => !document.querySelector('#st-chat .recover-card') && (document.querySelector('#st-chat .msg.ai .bubble')||{}).innerText.length > 4", timeout=60000)
        time.sleep(0.4)
        ok("세비" in page8.locator("#st-chat .msg.ai .bubble").last.inner_text(), "B6 카드에서 재시도 → 답변 도착")
        page8.screenshot(path=f"{OUT}/jarvis-one-v142-studio-429-retried-390.png")

        # =================================================================== C. 전체 시뮬레이션
        print("\n[C] 전체 시뮬레이션 — 정상 응답으로 모든 화면")
        callsC = []
        def good(route, request):
            if request.method == "OPTIONS": return pre(route)
            body = json.loads(request.post_data or "{}")
            callsC.append(time.time())
            s = sys_of(body)
            if "설계" in s:
                return route.fulfill(status=200, headers={"content-type": "text/event-stream; charset=utf-8", "access-control-allow-origin": "*"},
                                     body=sse("**[설계]**\n1. 한 화면 입력→목록\n2. localStorage 저장\n3. 빈 입력 거부"))
            route.fulfill(status=200, headers={"content-type": "text/event-stream; charset=utf-8", "access-control-allow-origin": "*"},
                          body=sse(pick(s)))
        ctx6 = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page6 = new_page(ctx6)
        page6.route("**/chat/completions", good)
        seeded(page6, KEYED_BOTH)
        page6.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); time.sleep(0.6)
        err0 = len(errors)

        print("  C1) AI TALK 3라운드")
        go_talk(page6); new_room(page6)
        wait_idle(page6)
        s6 = page6.locator("#talk-stream").inner_text()
        ok("1단계" in s6 and "2단계" in s6 and "3단계" in s6, "C1 3단계 모두 진행")
        ok("완료" in s6, "C1 완료 안내")
        ok(page6.locator(".recover-card").count() == 0, "C1 복구 카드 없음")
        ok(page6.locator("#talk-stream .tmsg .ai-av svg").count() >= 4, "C1 AI 프로필 로고 표시")
        page6.screenshot(path=f"{OUT}/jarvis-one-v142-talk3-390.png", full_page=True)

        print("  C2) 단톡방 연속 대화 (받아치기 + 정리)")
        page6.fill("#talk-input", "그럼 상표는 어떻게 확인해?")
        page6.click("#talk-send")
        wait_idle(page6)
        s6b = page6.locator("#talk-stream").inner_text()
        ok("받아치기" in s6b, "C2 받아치기 응답")
        ok("정리" in s6b, "C2 마지막 정리 응답")
        ok("무료 열쇠가 1개" not in s6b, "C2 두 서비스 키가 있으면 인원을 줄이지 않음")
        page6.screenshot(path=f"{OUT}/jarvis-one-v142-chat-turn-390.png", full_page=True)

        print("  C3) 스튜디오 즉답")
        page6.click('#tabbar [data-tab="studio"]'); time.sleep(0.4)
        page6.fill("#st-input", Q)
        page6.click("#st-send")
        page6.wait_for_function("() => document.querySelectorAll('#st-chat .msg.ai .bubble').length >= 1 && !document.querySelector('#st-chat .typing')", timeout=30000)
        time.sleep(0.4)
        ok("이름" in page6.locator("#st-chat .msg.ai .bubble").last.inner_text(), "C3 스튜디오 답변 도착")
        ok(page6.locator("#st-chat .recover-card").count() == 0, "C3 스튜디오 복구 카드 없음")

        print("  C4) 드림팀 4단계")
        page6.click('#tabbar [data-tab="dreamteam"]'); time.sleep(0.4)
        page6.fill("#dt-topic", "초보자를 위한 전기차 구매 가이드")
        page6.click("#dt-run")
        page6.wait_for_function("() => !document.querySelector('#dt-run').disabled", timeout=90000)
        time.sleep(0.6)
        done = page6.evaluate("() => [...document.querySelectorAll('#dt-pipe .stage')].map(s=>s.className)")
        ok(sum(1 for c in done if 'done' in c) == 4, "C4 드림팀 4단계 완주", done)
        ok(not page6.locator("#dt-final-wrap").is_hidden(), "C4 최종 완성본 카드")
        page6.screenshot(path=f"{OUT}/jarvis-one-v142-dreamteam-390.png", full_page=True)

        print("  C5) 두뇌 · 앱 분해 · 더보기")
        page6.click('#tabbar [data-tab="brain"]'); time.sleep(0.7)
        ok(page6.locator("#screen-brain").is_visible(), "C5 두뇌 화면 열림")
        page6.screenshot(path=f"{OUT}/jarvis-one-v142-brain-390.png")
        page6.click('#tabbar [data-nav="more"]'); time.sleep(0.4)
        page6.click('[data-mtab="inspector"]'); time.sleep(0.7)
        ok(page6.locator("#screen-inspector").is_visible(), "C5 앱 분해 화면 열림")
        page6.screenshot(path=f"{OUT}/jarvis-one-v142-inspector-390.png")

        print("  C6) 설정 · 체험 모드 ON/OFF")
        page6.click('#tabbar [data-nav="more"]'); time.sleep(0.4)
        page6.click('[data-mtab="settings"]'); time.sleep(0.6)
        page6.click("#sw-trial"); time.sleep(0.4)
        ok("체험 모드" in badge(page6), "C6 체험 모드 ON → 배지 표시", badge(page6))
        page6.click("#sw-trial"); time.sleep(0.4)
        ok("무료 조합" in badge(page6), "C6 체험 모드 OFF → 배지 복귀", badge(page6))
        ov = page6.evaluate("() => ({sw: document.documentElement.scrollWidth, vw: innerWidth})")
        ok(ov["sw"] <= ov["vw"], "C6 가로 넘침 없음", ov)
        page6.screenshot(path=f"{OUT}/jarvis-one-v142-settings-390.png", full_page=True)

        print("  C7) 3라운드 한 번 더(안정성) · 콘솔 에러")
        go_talk(page6)
        page6.click("#talk-back"); time.sleep(0.3)
        new_room(page6, "전기차 vs 하이브리드 지금 뭐 살까")
        wait_idle(page6)
        ok(page6.locator("#talk-stream .recover-card").count() == 0, "C7 두 번째 방도 정상")
        new_err = [e for e in errors[err0:] if "PAGEERROR" in e or "CONSOLE" in e]
        ok(len(new_err) == 0, "C7 콘솔·페이지 에러 0", new_err[:3])

        # 서비스워커 캐시 확인용 스크린샷 하나 더
        page6.screenshot(path=f"{OUT}/jarvis-one-v142-final-390.png")
        b.close()
finally:
    srv.terminate()

print("\n" + ("전체 통과" if not fails else "실패 %d건: %s" % (len(fails), fails)))
sys.exit(1 if fails else 0)
