#!/usr/bin/env python3
"""알파 에이전트 v1.6.0 — 실제 Chromium(390×844) E2E

검증
  A. 브랜드 리네이밍 — 타이틀·상단 알파 에이전트·새 아이콘(PWA/파비콘/매니페스트)
  B. AI 마중 홈 — 숨 쉬는 코어가 먼저 마중, 인사말에 연결 AI/두뇌/스킬 현황, 한 줄 지시 → 같은 화면 답
  C. 모듈 위임 — 글 요청은 4단계 드림팀을 뒤에서 돌려 결과를 홈 대화로 대령
  D. 429 한도 카운트다운 — 배지·복구 카드에 ⏱️ mm:ss 가 1초 단위로 감소, 0초에 자동 해제·재시도
  E. 하단 탭 6개 390px 겹침 0 · 가로 넘침 0 · 콘솔 오류 0
  F. 스크린샷 downloads/alpha-v160-*.png
실행: LD_LIBRARY_PATH=/workspace/work/libs/extract/usr/lib/x86_64-linux-gnu python3 tools/browser-e2e-v160.py
"""
import json, os, re, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = "/workspace/projects/jarvis/web"
OUT = "/workspace/downloads"
PORT = 8897
os.makedirs(OUT, exist_ok=True)

fails = []
def ok(cond, label, extra=""):
    if cond: print("  \u2713 " + label)
    else:
        fails.append(label); print("  \u2717 " + label + ("  \u2190 " + str(extra) if extra != "" else ""))

GKEY = "AIzaSyE2Ev160alpha0000000000000000000"
NOW = int(time.time() * 1000)
CORS = {"access-control-allow-origin": "*", "access-control-allow-headers": "*",
        "access-control-allow-methods": "POST, GET, OPTIONS",
        "access-control-expose-headers": "retry-after, x-ratelimit-reset"}

ANSWER = ("**오늘 할 일 3개**\n"
          "1. 보험료 납입일(25일) 확인 — 5분\n"
          "2. 여수 숙소 후보 두 곳 비교 — 15분\n"
          "3. 카드값 정리하고 앱에 기록 — 20분\n\n"
          "가장 급한 1번부터 25분 타이머로 시작하세요.")
FINAL = ("## 여수 가족여행 2박 3일\n"
         "1. 1일차 — 여수 도착, 엑스포 산책과 야경\n"
         "2. 2일차 — 오동도와 돌산 케이블카, 향일암\n"
         "3. 3일차 — 아침 식사 후 귀가\n\n"
         "**예산** 60만원 안에서 숙소·식비·교통을 나눴습니다.")

def settings():
    return {"auto": True, "mode": "free", "paidAI": "claude", "theme": "light", "font": "normal", "kakao": False,
            "speak": False, "speechRate": 1.0, "demo": False, "trial": False, "trialNoticeSeen": False,
            "models": {"gemini": {"fast": "gemini-2.5-flash", "strong": "gemini-2.5-pro"},
                       "openrouter": {"fast": "google/gemma-4-31b-it:free", "strong": "nvidia/nemotron-3-ultra-550b-a55b:free"},
                       "openai": {"fast": "gpt-5-mini", "strong": "gpt-5.2"},
                       "anthropic": {"fast": "claude-haiku-4.5", "strong": "claude-sonnet-5"},
                       "local": {"fast": "hermes3", "strong": "hermes3"}},
            "keys": {"gemini": [{"id": "k1", "key": GKEY, "at": NOW, "label": "E2E"}],
                     "openrouter": [], "openai": [], "anthropic": []},
            "activeKey": {"gemini": "k1"}, "keyStatus": {}, "limits": {},
            "local": {"base": "", "key": "magpie", "model": "hermes3"}, "lastMode": "auto", "seenIntro": True}

BRAIN = {"ver": 1, "notes": [
    {"id": "n1", "title": "여수 가족여행 계획", "type": "note", "tags": ["여행", "가족"],
     "body": "여수 가족여행은 2027년 1월 12일부터 14일까지 2박 3일입니다. 예산은 60만원입니다.",
     "createdAt": NOW - 86400000, "updatedAt": NOW - 3600000},
    {"id": "n2", "title": "보험료 납입", "type": "note", "tags": ["보험"],
     "body": "삼성화재 보험료는 매달 12,481원이고 납입일은 25일입니다.",
     "createdAt": NOW - 86400000, "updatedAt": NOW - 7200000}
]}
HERMES = {"ver": 1, "skills": [{"id": "s1", "name": "여행 일정 정리", "kind": "plan", "triggers": ["여수", "일정"],
                               "uses": 2, "ok": 2, "at": NOW}],
          "runs": [], "receipts": [], "gateway": {"telegram": {"token": "", "chatId": "", "enabled": False}},
          "diag": {"at": 0, "items": [], "done": {}}, "settings": {"maxFixes": 2, "autoSkill": True}}

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                       cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.0)

errors = []
state = {"mode": "ok", "calls": 0}

def api(route, request):
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers=CORS, body="")
    state["calls"] += 1
    if state["mode"] == "429":
        return route.fulfill(status=429, headers=dict(CORS, **{"content-type": "application/json", "Retry-After": "4"}),
                             body=json.dumps({"error": {"message": "Resource has been exhausted (e.g. check quota)."}}))
    req = ""
    try:
        j = json.loads(request.post_data or "{}")
        for m in (j.get("messages") or []):
            if m.get("role") == "user":
                c = m.get("content")
                if isinstance(c, str): req = c
                elif isinstance(c, list): req = " ".join(p.get("text", "") for p in c if isinstance(p, dict))
    except Exception:
        req = ""
    text = ANSWER if ("할 일" in req or "뭐부터" in req) and "검수" not in req and "비평" not in req else FINAL
    return route.fulfill(status=200, headers=dict(CORS, **{"content-type": "application/json"}),
                         body=json.dumps({"choices": [{"message": {"content": text}}]}, ensure_ascii=False))

def new_page(ctx):
    page = ctx.new_page()
    page.route("**/*googleapis.com/**", api)
    page.route("**/openrouter.ai/**", api)
    page.route("**/api.openai.com/**", api)
    page.route("**/api.anthropic.com/**", api)
    page.route("https://api.github.com/**", lambda r, q: r.fulfill(status=200, content_type="application/json",
               headers=CORS, body=json.dumps({"total_count": 0, "items": []})))
    page.on("pageerror", lambda e: errors.append("PAGEERROR " + str(e)))
    page.on("console", lambda m: errors.append("CONSOLE " + m.text)
            if m.type == "error" and "Failed to load resource" not in m.text else None)
    return page

def seed(page, cfg):
    page.add_init_script(
        "try{if(!localStorage.getItem('e2e-seed')){localStorage.setItem('e2e-seed','1');"
        "localStorage.setItem('jarvisOne.settings.v1', %s);"
        "localStorage.setItem('jarvisOne.brain.v1', %s);"
        "localStorage.setItem('jarvisOne.hermes.v1', %s);}}catch(e){}" % (
            json.dumps(json.dumps(cfg, ensure_ascii=False)),
            json.dumps(json.dumps(BRAIN, ensure_ascii=False)),
            json.dumps(json.dumps(HERMES, ensure_ascii=False))))

def no_overflow(page):
    return page.evaluate("() => document.documentElement.scrollWidth <= 391")

def shot(page, name):
    page.screenshot(path=f"{OUT}/{name}")
    print("    · " + OUT + "/" + name)

def cd_seconds(text):
    m = re.search(r"(\d{2}):(\d{2})", text or "")
    if not m: return None
    return int(m.group(1)) * 60 + int(m.group(2))

try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page = new_page(ctx)
        seed(page, settings())
        page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
        time.sleep(0.9)

        # ================================================== A. 브랜드 · 아이콘
        print("\n[A] 브랜드 리네이밍 · 새 아이콘")
        ok(page.title().startswith("알파 에이전트"), "브라우저 타이틀 알파 에이전트", page.title())
        brand = page.locator(".brand-text h1").inner_text()
        ok(brand.strip() == "알파 에이전트", "상단 브랜드명 알파 에이전트", brand)
        ok(page.evaluate("() => { const i = document.querySelector('.brand-mark img'); return !!i && i.naturalWidth > 0; }"), "상단 로고 = 알파 심볼(어벤져스 마크)")
        man = json.loads(page.evaluate("async () => await (await fetch('manifest.json')).text()"))
        ok(man["name"].startswith("알파 에이전트"), "manifest 이름 알파 에이전트", man["name"])
        ok(any(i["src"] == "icons/icon-512.png" for i in man["icons"]), "manifest 새 아이콘 연결")
        for src in ["icons/icon-512.png", "icons/icon-192.png", "icons/icon-maskable-512.png", "icons/favicon-64.png", "icons/icon.svg"]:
            r = page.request.get(f"http://127.0.0.1:{PORT}/{src}")
            ok(r.status == 200 and len(r.body()) > 500, f"{src} 로드(200, {len(r.body())}B)", r.status)
        ok(page.locator('link[rel="icon"]').count() >= 1, "파비콘 링크")

        # ================================================== B. AI 마중 홈
        print("\n[B] AI 마중 홈 — 먼저 마중 나오는 알파")
        ok(page.locator("#screen-home").is_visible(), "첫 화면이 AI 마중 홈(스튜디오 아님)")
        tb = page.locator("#topbar").bounding_box(); ab = page.locator("#aibar").bounding_box()
        ok(ab["y"] >= tb["y"] + tb["height"] - 2, "상단바·접속 상태 바가 겹치지 않음", {"topbar": tb, "aibar": ab})
        ok(not page.locator("#screen-studio").is_visible(), "복잡한 도구 화면은 뒤에 숨김")
        core = page.locator("#kore-core")
        ok(core.is_visible(), "숨 쉬는 코어 아바타 표시")
        anim = page.evaluate("() => getComputedStyle(document.querySelector('.kc-sphere')).animationName")
        ok("koreBreath" in anim, "코어가 숨 쉬듯 움직임(애니메이션)", anim)
        greet = page.locator("#kore-hi").inner_text()
        ok(greet in ["안녕하세요", "Hello", "Bonjour", "こんにちは", "Hola", "Ciao", "Hallo", "你好"], "다국어 인사말", greet)
        gsub = page.locator("#kore-greet-sub").inner_text()
        ok(gsub.startswith("알파입니다"), "시간대 부제", gsub)
        stats = page.locator("#kore-stats").inner_text()
        compact = re.sub(r"\s+", "", stats)
        ok("1개AI연결" in compact, "연결된 AI 수 반영", stats.replace("\n", " "))
        ok("2두뇌노트" in compact, "두뇌 노트 수 반영", stats.replace("\n", " "))
        ok("1학습스킬" in compact, "학습 스킬 수 반영", stats.replace("\n", " "))
        ok(page.locator("#kore-chips .chip").count() >= 6, "자주 쓰는 빠른 지시 칩")
        ok(page.locator("#kore-input").get_attribute("placeholder").find("여수") >= 0, "큰 지시 입력창")
        shot(page, "alpha-v160-reg-01-home-390.png")

        page.fill("#kore-input", "지금 뭐부터 하면 좋을까? 오늘 할 일 알려줘")
        time.sleep(0.2)
        ok(page.locator("#kore-route").inner_text().find("바로 답하기") >= 0, "입력하는 동안 의도 표시", page.locator("#kore-route").inner_text())
        page.keyboard.press("Enter")
        page.wait_for_function("() => document.querySelectorAll('#kore-flow .kmsg.kore .kbody .ktext').length > 0", timeout=15000)
        time.sleep(0.4)
        ok(page.locator("#kore-flow .kmsg.user").count() == 1, "내 지시가 대화에 남음")
        body = page.locator("#kore-flow .kmsg.kore .kbody").inner_text()
        ok("오늘 할 일 3개" in body, "알파가 같은 화면에서 결과를 대령", body[:60].replace("\n", " "))
        ok("25분" in body, "실제 답변 본문 반영")
        head = page.locator("#kore-flow .kmsg.kore .khead").last.inner_text()
        ok("알파" in head and "바로 답하기" in head, "누가·어떤 방식으로 처리했는지 표시", head.replace("\n", " "))
        homedata = json.loads(page.evaluate("() => localStorage.getItem('alphaAgent.home.v1')"))
        ok(len(homedata["msgs"]) >= 2, "홈 대화가 기기에 저장")
        ok(no_overflow(page), "390px 가로 넘침 없음")
        shot(page, "alpha-v160-reg-02-answer-390.png")

        # ================================================== C. 모듈 위임 (드림팀)
        print("\n[C] 한마디 지시 → 뒤에서 드림팀 → 같은 화면 결과")
        state["calls"] = 0
        page.fill("#kore-input", "여수 가족여행 2박 3일 블로그 글을 써줘")
        time.sleep(0.2)
        ok("드림팀" in page.locator("#kore-route").inner_text(), "의도: 4단계 드림팀", page.locator("#kore-route").inner_text())
        page.click("#kore-send")
        page.wait_for_selector("#kore-flow .krun", timeout=8000)
        ok(page.locator("#kore-flow .krun .kstep").count() == 4, "드림팀 4단계가 홈 카드에 보임")
        page.wait_for_function("() => !document.querySelector('#kore-flow .krun') || document.querySelector('#kore-flow .kstep.run') === null", timeout=30000)
        time.sleep(0.6)
        last = page.locator("#kore-flow .kmsg.kore").last
        ok("여수 가족여행 2박 3일" in last.inner_text(), "드림팀 최종본을 홈 대화로 대령")
        ok(page.locator("#kore-flow .kstep.done").count() >= 4, "4단계 모두 완료 표시")
        ok(last.locator("[data-kgo='dreamteam']").count() == 1, "드림팀 전체 보기 버튼")
        ok(no_overflow(page), "390px 가로 넘침 없음")
        shot(page, "alpha-v160-reg-03-dreamteam-390.png")

        # ================================================== C2. AI TALK 위임
        print("\n[C2] 한마디 지시 → AI TALK 토론 → 홈 대화")
        page.fill("#kore-input", "전기차 vs 하이브리드, 지금 뭐 살까?")
        time.sleep(0.2)
        ok("AI 단톡방" in page.locator("#kore-route").inner_text(), "의도: AI 단톡방", page.locator("#kore-route").inner_text())
        page.click("#kore-send")
        page.wait_for_selector("#kore-flow .krun", timeout=8000)
        page.wait_for_function("() => { const ms = document.querySelectorAll('#kore-flow .kmsg.kore'); const last = ms[ms.length-1]; return last && last.querySelector('.krun.done'); }", timeout=60000)
        time.sleep(0.5)
        ok(page.evaluate("() => J.app.tab") == "home", "위임해도 화면은 홈 그대로", page.evaluate("() => J.app.tab"))
        rooms = page.evaluate("() => (J.ST.rooms||[]).length")
        ok(rooms >= 1, "AI TALK 대화방이 실제로 만들어짐", rooms)
        ok(page.locator("#kore-flow .kmsg.kore").last.locator("[data-kgo='talk']").count() == 1, "AI TALK 열기 버튼")
        shot(page, "alpha-v160-reg-09-talk-delegated-390.png")

        # ================================================== C3. 두뇌 위임
        print("\n[C3] 내 기억 질문 → 두뇌 근거로 답")
        page.fill("#kore-input", "내 보험과 이번 달 납입일을 정리해줘")
        time.sleep(0.2)
        ok("두뇌" in page.locator("#kore-route").inner_text(), "의도: 내 두뇌에서 찾기", page.locator("#kore-route").inner_text())
        page.click("#kore-send")
        page.wait_for_function("() => { const ms = document.querySelectorAll('#kore-flow .kmsg.kore'); const last = ms[ms.length-1]; if (!last) return false; const tx = last.querySelector('.ktext'); const go = last.querySelector('[data-kgo=brain]'); return !!(tx && go); }", timeout=30000)
        time.sleep(0.3)
        ok(page.locator("#kore-flow .kmsg.kore").last.locator("[data-kgo='brain']").count() == 1, "두뇌 열기 버튼")
        ok(no_overflow(page), "390px 가로 넘침 없음")
        shot(page, "alpha-v160-reg-10-brain-delegated-390.png")

        # ================================================== E. 하단 탭 6개
        print("\n[E] 하단 탭 6개가 390px에서 겹치지 않음")
        boxes = []
        tabs = page.locator("#tabbar .tabbtn")
        ok(tabs.count() == 6, "하단 탭 6개", tabs.count())
        for i in range(tabs.count()):
            bb = tabs.nth(i).bounding_box()
            boxes.append(bb)
        overlap = any(boxes[i]["x"] + boxes[i]["width"] > boxes[i + 1]["x"] + 0.6 for i in range(len(boxes) - 1))
        ok(not overlap, "탭끼리 겹침 없음", boxes)
        ok(all(bx["x"] >= 0 and bx["x"] + bx["width"] <= 390.6 for bx in boxes), "탭이 화면 안에 들어옴")
        labels = " ".join(tabs.nth(i).inner_text().strip() for i in range(tabs.count()))
        for name in ["AI TALK", "스튜디오", "두뇌", "드림팀", "자동화", "더보기"]:
            ok(name in labels, f"탭 '{name}' 유지")
        page.click("#tabbar .tabbtn[data-tab='talk']")
        time.sleep(0.3)
        ok(page.locator("#screen-talk").is_visible(), "AI TALK 탭 열림")
        page.click("#brand-home")
        time.sleep(0.3)
        ok(page.locator("#screen-home").is_visible(), "상단 로고 누르면 홈으로 복귀")
        shot(page, "alpha-v160-reg-04-tabs-390.png")

        # ================================================== D. 429 카운트다운
        print("\n[D] 429 한도 — 1초 카운트다운 → 0초 자동 해제")
        ctx2 = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page2 = new_page(ctx2)
        seed(page2, settings())
        state["mode"] = "429"
        page2.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
        time.sleep(0.8)
        page2.fill("#kore-input", "안녕")
        page2.keyboard.press("Enter")
        page2.wait_for_selector("#kore-flow .recover-card", timeout=15000)
        time.sleep(0.3)
        card = page2.locator("#kore-flow .rc-cd").inner_text()
        s1 = cd_seconds(card)
        ok(card.startswith("⏱️") and "후 풀림" in card, "복구 카드에 ⏱️ mm:ss 후 풀림", card)
        badge = page2.locator("#aibar .ai-chip[data-aisvc='gemini'] .ai-tx i").inner_text()
        ok("⏱️" in badge, "상단 AI 배지에 카운트다운", badge)
        b1 = cd_seconds(page2.locator("#aibar .ai-chip[data-aisvc='gemini']").get_attribute("title") or badge)
        time.sleep(1.15)
        card2 = page2.locator("#kore-flow .rc-cd").inner_text()
        s2 = cd_seconds(card2)
        ok(s2 is not None and s1 is not None and s2 < s1, "1초마다 줄어드는 카운트다운", f"{s1} → {s2}")
        ok(no_overflow(page2), "390px 가로 넘침 없음")
        shot(page2, "alpha-v160-reg-05-limit-countdown-390.png")

        # 0초가 될 때까지 (Retry-After 4초)
        page2.wait_for_function("() => { const el = document.querySelector('#kore-flow .rc-cd'); return el && /00:00|지금/.test(el.textContent); }", timeout=20000)
        state["mode"] = "ok"
        try:
            page2.wait_for_function("() => { const i = document.querySelector(\"#aibar .ai-chip[data-aisvc='gemini'] .ai-tx i\"); return i && i.textContent.trim() === '접속됨'; }", timeout=6000)
        except Exception:
            pass
        badge2 = page2.locator("#aibar .ai-chip[data-aisvc='gemini'] .ai-tx i").inner_text()
        ok(badge2.strip() in ("접속됨",), "0초가 되면 배지가 접속됨으로 자동 복구", badge2)
        ok(page2.locator("#kore-flow .rc-cd").inner_text().find("00:00") >= 0, "복구 카드 00:00")
        shot(page2, "alpha-v160-reg-06-limit-cleared-390.png")
        page2.locator("#kore-flow [data-rc='retry']").click()
        page2.wait_for_function("() => document.querySelectorAll('#kore-flow .kmsg.kore .kbody .ktext').length > 0", timeout=15000)
        time.sleep(0.4)
        retried = page2.locator("#kore-flow .kmsg.kore").last
        ok(retried.locator(".ktext").count() == 1 and retried.locator(".recover-card").count() == 0,
           "풀린 뒤 방금 요청을 이어서 실행", retried.inner_text()[:60].replace("\n", " "))
        lim = page2.evaluate("() => Object.keys((J.ST.settings.limits)||{}).length")
        ok(lim == 0, "풀린 뒤 저장된 한도도 정리", lim)
        ok(page2.locator("#kore-flow .kmsg.user").count() == 1, "재시도해도 내 지시가 중복되지 않음", page2.locator("#kore-flow .kmsg.user").count())
        ok(no_overflow(page2), "390px 가로 넘침 없음")
        shot(page2, "alpha-v160-reg-07-limit-retry-390.png")

        # ================================================== F. 콘솔 오류
        print("\n[F] 콘솔 오류 · 넘침")
        ok(len(errors) == 0, "콘솔/페이지 오류 0", errors[:3])
        b.close()
finally:
    srv.terminate()
    try: srv.wait(timeout=3)
    except Exception: pass

print("\n────────────────────────────")
if fails:
    print(f"실패 {len(fails)}건: " + " | ".join(fails))
    sys.exit(1)
print("E2E 모두 통과")
