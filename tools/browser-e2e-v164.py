#!/usr/bin/env python3
"""알파 에이전트 v1.6.4 — 실제 Chromium E2E (390×844 기준)

검증
  A. 본체 v1.6.4 로드 · Zero-Clutter 홈 (마크 · 대화 · 연결 · 카테고리만)
  B. 카테고리 서랍 — 지식 도서관 데이터는 눌러야 열림 · X/뒤로가기로 홈 복귀
  C. 대화로 부르기 — “중2 시험” → 지식 도서관 서랍 + 검색어 반영 (AI 호출 없음)
  D. 다른 카테고리(AI TALK · 드림팀 · 스튜디오 · 예약) 열고 닫기
  E. v1.6.3 지식 기능 유지 — 9분야 · 권 카드 · 중2 시험 · 전공서적 챕터 · AI 해설
  F. 320/390/1280 레이아웃 넘침 0 · 터치 높이
  G. 다크 모드 · 저장소 차단에서 오류 0
  H. 스크린샷 downloads/alpha-v164-*.png
실행: LD_LIBRARY_PATH=/workspace/work/libs/extract/usr/lib/x86_64-linux-gnu python3 tools/browser-e2e-v164.py
"""
import json, os, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = "/workspace/projects/jarvis/web"
OUT = "/workspace/downloads"
PORT = 8896
os.makedirs(OUT, exist_ok=True)

fails = []
def ok(cond, label, extra=""):
    if cond: print("  \u2713 " + label)
    else:
        fails.append(label); print("  \u2717 " + label + ("  \u2190 " + str(extra) if extra != "" else ""))

NOW = int(time.time() * 1000)
GKEY = "AIzaSyE2Ev164alpha0000000000000000000"
ANSWER = ("**닮음과 피타고라스**\n\n① 정의: 두 도형이 닮음이면 대응변의 비가 일정하다.\n② 왜 중요: 넓이비·부피비로 이어진다.\n③ 예: 닮음비 2:3 → 넓이비 4:9\n④ 함정: 피타고라스는 직각삼각형에서만 성립한다.")

def settings():
    k = {"gemini": [{"id": "k_gemini", "key": GKEY, "at": NOW, "label": "E2E"}],
         "groq": [], "sambanova": [], "openrouter": [], "openai": [], "anthropic": []}
    return {"auto": True, "mode": "free", "paidAI": "claude", "theme": "light", "font": "normal", "kakao": False,
            "speak": False, "speechRate": 1.0, "trial": False, "trialNoticeSeen": False, "seenIntro": True,
            "models": {"gemini": {"fast": "gemini-3.5-flash-lite", "strong": "gemini-3.8-flash"},
                       "groq": {"fast": "openai/gpt-oss-20b", "strong": "openai/gpt-oss-120b"},
                       "sambanova": {"fast": "gpt-oss-120b", "strong": "gpt-oss-120b"},
                       "openrouter": {"fast": "google/gemma-4-31b-it:free", "strong": "meta/muse-ember-1.1:free"},
                       "openai": {"fast": "gpt-5-mini", "strong": "gpt-5.2"},
                       "anthropic": {"fast": "claude-haiku-4.5", "strong": "claude-sonnet-5"},
                       "local": {"fast": "hermes3", "strong": "hermes3"}},
            "keys": k, "activeKey": {"gemini": "k_gemini"}, "keyStatus": {}, "limits": {},
            "local": {"base": "", "key": "magpie", "model": "hermes3"}, "lastMode": "auto",
            "voice": {"on": False, "rate": 1.0, "pitch": 1.0, "voiceURI": "", "stt": "auto",
                      "autoSend": True, "correct": True, "lang": "ko-KR"},
            "callAnnounce": False, "watchRemote": False}

CORS = {"access-control-allow-origin": "*", "access-control-allow-headers": "*",
        "access-control-allow-methods": "POST, GET, OPTIONS"}

def feed_json(kind):
    if kind == "arxiv":
        items = [{"title": "E2E: Agentic Memory for Personal Assistants %d" % i,
                  "link": "https://arxiv.org/abs/2612.1000%d" % i,
                  "pubDate": "2026-12-09 10:0%d:00" % i, "author": "E2E Author"} for i in range(3)]
    else:
        items = [{"title": "E2E 오늘의 헤드라인 %d" % i,
                  "link": "https://news.example/e2e-%d" % i,
                  "pubDate": "2026-12-10 09:0%d:00" % i, "author": "E2E뉴스"} for i in range(3)]
    return {"status": "ok", "feed": {"title": "E2E"}, "items": items}

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                       cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.0)

errors = []
ai_calls = {"n": 0}

def handle_rss(route, request):
    u = request.url or ""
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers=CORS, body="")
    kind = "arxiv" if "arxiv" in u else "news"
    route.fulfill(status=200, headers=dict(CORS, **{"content-type": "application/json"}),
                  body=json.dumps(feed_json(kind), ensure_ascii=False))

def handle_ai(route, request):
    ai_calls["n"] += 1
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers=CORS, body="")
    u = request.url or ""
    if "generateContent" in u:
        body = {"candidates": [{"content": {"parts": [{"text": ANSWER}]}}]}
    else:
        body = {"choices": [{"message": {"content": ANSWER}}]}
    route.fulfill(status=200, headers=dict(CORS, **{"content-type": "application/json"}),
                  body=json.dumps(body, ensure_ascii=False))

def new_page(ctx, seed=True):
    page = ctx.new_page()
    page.route("**api.rss2json.com/**", handle_rss)
    page.route("**generativelanguage.googleapis.com/**", handle_ai)
    page.route("**api.groq.com/**", handle_ai)
    page.route("**api.sambanova.ai/**", handle_ai)
    page.route("**openrouter.ai/**", handle_ai)
    page.on("pageerror", lambda e: errors.append("PAGEERROR " + str(e)))
    # 외부 리소스(GitHub API·rss2json) 로드 실패는 앱 오류가 아니므로 따로 셉니다.
    page.on("console", lambda m: errors.append("CONSOLE " + m.text)
            if m.type == "error" and "Failed to load resource" not in (m.text or "") else None)
    if seed:
        page.add_init_script("try{localStorage.setItem('jarvisOne.settings.v1', %s)}catch(e){}"
                             % json.dumps(json.dumps(settings(), ensure_ascii=False)))
    return page

def go(page, tab):
    page.evaluate("window.J.app.go('%s')" % tab)
    page.wait_for_timeout(320)

with sync_playwright() as p:
    browser = p.chromium.launch()
    print("\nA. 본체 로드 · Zero-Clutter 홈")
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                              service_workers="block")
    page = new_page(ctx)
    page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
    page.wait_for_timeout(900)
    ok(page.evaluate("window.J && J.VERSION === '1.6.4'"), "본체 v1.6.4", page.evaluate("J.VERSION"))
    ok(page.evaluate("document.body.dataset.tab") == "home", "첫 화면 = 홈")
    ok(page.is_visible("#screen-home"), "홈 화면 표시")
    ok(page.is_visible("#kore-core"), "① 알파 마크")
    ok(page.is_visible("#kore-input") and page.is_visible("#kore-mic"), "② 대화 입력창 · 마이크")
    ok(page.is_visible("#kore-connect"), "③ 연결 도구 상태 바")
    ok(page.locator("#kore-connect .kconn").count() == 4, "연결 칩 4개(제미나이·Groq·Samba·라우터)",
       page.locator("#kore-connect .kconn").count())
    ok("연결" in page.inner_text("#kore-connect"), "연결된 AI는 '연결' 표시")
    ok(page.locator("#kore-cats .kcat").count() == 6, "④ 카테고리 6개", page.locator("#kore-cats .kcat").count())
    for cid in ["knowledge", "talk", "dreamteam", "studio", "tasks"]:
        ok(page.locator('.kcat[data-cat="%s"]' % cid).count() == 1, "카테고리 칩: " + cid)
    # 데이터가 미리 보이지 않아야 합니다
    ok(page.locator("#screen-home .kn-card").count() == 0, "홈에 지식 카드 0")
    ok(page.evaluate("!!document.getElementById('kn-body')") and
       not page.is_visible("#kn-body"), "지식 목록은 화면에 없음(백데이터)")
    ok(page.locator("#screen-home .chip").count() == 0, "홈에 옛 추천 칩 없음")
    ok(not page.is_visible("#kore-stats"), "홈에 현황 카운터 숨김")
    ok(not page.is_visible("#tabbar"), "홈에서는 하단 탭바 숨김")
    ok(not page.is_visible("#aibar"), "홈에서는 상단 AI 바 숨김(연결 칩으로 대체)")
    over = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    ok(over <= 1, "390px 가로 넘침 %d" % over)
    page.screenshot(path=f"{OUT}/alpha-v164-01-clean-home-390.png")

    print("\nB. 카테고리 서랍 — 눌러야 열립니다")
    page.click('.kcat[data-cat="knowledge"]')
    page.wait_for_timeout(700)
    ok(page.is_visible("#catlay"), "서랍 열림")
    ok(page.evaluate("document.getElementById('catlay-body').contains(document.getElementById('screen-knowledge'))"),
       "지식 도서관이 서랍 안으로")
    ok("지식 도서관" in page.inner_text("#catlay-title"), "서랍 제목 = 지식 도서관")
    ok(page.locator("#catlay-body .kn-card").count() >= 7, "서랍 안에 권 카드 ≥7",
       page.locator("#catlay-body .kn-card").count())
    ok("본체 v1.6.4" in page.inner_text("#kn-status"), "상태줄 v1.6.4")
    ok(page.locator(".kn-exam").count() == 1, "중2 시험 카드")
    ok(page.evaluate("getComputedStyle(document.body).overflow") == "hidden", "서랍 열림 중 배경 스크롤 잠금")
    page.screenshot(path=f"{OUT}/alpha-v164-02-category-sheet-390.png")
    page.click("#catlay-close")
    page.wait_for_timeout(600)
    ok(not page.is_visible("#catlay"), "X로 닫힘")
    ok(page.evaluate("!document.getElementById('catlay-body').contains(document.getElementById('screen-knowledge'))"),
       "화면이 제자리로 복귀")
    ok(page.is_visible("#screen-home") and page.locator("#screen-home .kn-card").count() == 0, "깨끗한 홈 복귀")
    page.screenshot(path=f"{OUT}/alpha-v164-03-home-again-390.png")

    print("\nC. 대화로 부르기 — “중2 시험”")
    before_calls = ai_calls["n"]
    page.fill("#kore-input", "중2 시험")
    page.press("#kore-input", "Enter")
    page.wait_for_timeout(1100)
    ok(page.is_visible("#catlay"), "대화로 지식 도서관 열림")
    ok(page.evaluate("J.knowledge.field === 'middle' || J.knowledge.q === '중2 시험'"),
       "대화 내용이 서가에 반영", page.evaluate("[J.knowledge.field, J.knowledge.q]"))
    ok(page.locator("#catlay-body .kn-card").count() >= 1, "결과 권 카드 ≥1",
       page.locator("#catlay-body .kn-card").count())
    ok(page.locator("#catlay-body .kn-exam").count() == 1, "중2 시험 카드가 바로 보임")
    ok(ai_calls["n"] == before_calls, "지식 호출은 AI를 부르지 않음(무료 유지)", ai_calls["n"] - before_calls)
    page.screenshot(path=f"{OUT}/alpha-v164-04-chat-opens-library-390.png")
    # 뒤로가기로 닫기
    page.evaluate("window.__jvBack && window.__jvBack()")
    page.wait_for_timeout(600)
    ok(not page.is_visible("#catlay"), "뒤로가기로 닫힘")
    ok(page.locator("#kore-flow .kmsg").count() >= 2, "홈 대화에 지시·안내 2개",
       page.locator("#kore-flow .kmsg").count())
    page.screenshot(path=f"{OUT}/alpha-v164-05-home-with-message-390.png")

    print("\nD. 다른 카테고리 열고 닫기")
    for cid in ["talk", "dreamteam", "studio", "tasks"]:
        page.click('.kcat[data-cat="%s"]' % cid)
        page.wait_for_timeout(600)
        inside = page.evaluate("document.getElementById('catlay-body').contains(document.getElementById('screen-%s'))" % cid)
        ok(page.is_visible("#catlay") and inside, "%s 서랍 열림" % cid)
        page.keyboard.press("Escape")
        page.wait_for_timeout(450)
        ok(not page.is_visible("#catlay"), "%s Esc로 닫힘" % cid)
    page.click('#kore-cats [data-nav="more"]')
    page.wait_for_timeout(500)
    ok(page.is_visible("#sheet-host .sheet"), "더보기 시트 열림")
    page.evaluate("J.closeSheet(true)")
    page.wait_for_timeout(200)

    print("\nE. v1.6.3 지식 기능 유지")
    page.click('.kcat[data-cat="knowledge"]')
    page.wait_for_timeout(600)
    ok(page.locator("#kn-fields .chip").count() == 9, "분야 칩 8 + 전체", page.locator("#kn-fields .chip").count())
    page.click("#kn-fields [data-knf='']")
    page.wait_for_timeout(250)
    page.click("#kn-fields [data-knf='middle']")
    page.wait_for_timeout(250)
    ok(page.locator("#kn-body .kn-card").count() == 1, "중등 교과 필터 1권", page.locator("#kn-body .kn-card").count())
    page.click("#catlay-body .kn-card")
    page.wait_for_timeout(300)
    rt = page.inner_text("#kn-body")
    ok("교과서 출판사" in rt, "리더에 교과서 출판사 표")
    ok("도형의 닮음" in rt, "시험 범위")
    ok("AI 변형 출제" in rt, "AI 변형 출제 섹션")
    page.click("#kn-back")
    page.wait_for_timeout(250)
    page.click("#kn-fields [data-knf='university']")
    page.wait_for_timeout(250)
    page.click("#catlay-body .kn-card")
    page.wait_for_timeout(300)
    ut = page.inner_text("#kn-body")
    ok("Introduction to Algorithms (CLRS)" in ut, "전공서적 CLRS")
    ok(page.locator("[data-knchapter]").count() >= 30, "챕터 칩 ≥30", page.locator("[data-knchapter]").count())
    page.click("[data-knchapter]")
    page.wait_for_timeout(1600)
    ok(page.is_visible("#kn-ai-out"), "AI 해설 시트")
    ok("닮음" in page.inner_text("#kn-ai-out") or "정의" in page.inner_text("#kn-ai-out"), "AI 응답 표시")
    page.evaluate("J.closeSheet(true)")
    page.wait_for_timeout(200)
    page.screenshot(path=f"{OUT}/alpha-v164-06-library-inside-drawer-390.png")
    page.click("#catlay-close")
    page.wait_for_timeout(500)

    print("\nF. 레이아웃 320 / 390 / 1280")
    for w, h, name in [(320, 720, "320"), (390, 844, "390"), (1280, 900, "1280")]:
        page.set_viewport_size({"width": w, "height": h})
        page.wait_for_timeout(350)
        over = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        ok(over <= 1, "%spx 홈 가로 넘침 %d" % (name, over))
        page.click('.kcat[data-cat="knowledge"]')
        page.wait_for_timeout(600)
        over2 = page.evaluate("(function(){var s=document.getElementById('catlay-body');return s.scrollWidth - s.clientWidth;})()")
        ok(over2 <= 1, "%spx 서랍 가로 넘침 %d" % (name, over2))
        small = page.evaluate("""(function(){
            var out=[];
            document.querySelectorAll('#kore-cats .kcat, #kore-connect .kconn, #catlay-close').forEach(function(b){
              if(!b.offsetParent) return;
              var r=b.getBoundingClientRect(); if(r.height>0 && r.height<28) out.push((b.textContent||b.id||'').trim().slice(0,12)+':'+Math.round(r.height));
            });
            return out.slice(0,5);
        })()""")
        ok(len(small) == 0, "%spx 터치 높이 28px↑" % name, small)
        page.click("#catlay-close")
        page.wait_for_timeout(400)
    page.set_viewport_size({"width": 390, "height": 844})
    page.wait_for_timeout(300)

    print("\nG. 다크 모드 · 저장소 차단")
    page.click("#btn-theme")
    page.wait_for_timeout(350)
    ok(page.evaluate("document.documentElement.getAttribute('data-theme') === 'dark'"), "다크 모드 전환")
    page.screenshot(path=f"{OUT}/alpha-v164-07-home-dark-390.png")
    page.click("#btn-theme")
    page.wait_for_timeout(250)

    ctx2 = browser.new_context(viewport={"width": 360, "height": 780})
    p2 = ctx2.new_page()
    p2.add_init_script("""(function(){var boom=function(){throw new Error('blocked')};
      try{Object.defineProperty(window,'localStorage',{configurable:true,get:function(){return {getItem:boom,setItem:boom,removeItem:boom,clear:boom,key:boom,length:0}}});}catch(e){}})();""")
    errs2 = []
    p2.on("pageerror", lambda e: errs2.append(str(e)))
    p2.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
    p2.wait_for_timeout(900)
    ok(p2.is_visible("#screen-home"), "저장소 차단에서도 홈 표시")
    # 저장소가 막혀 첫 실행 안내(seenIntro)가 매번 뜨므로 한 번 닫고 진행합니다
    p2.evaluate("J.closeSheet(true)")
    p2.wait_for_timeout(200)
    p2.click('.kcat[data-cat="knowledge"]')
    p2.wait_for_timeout(700)
    ok(p2.is_visible("#catlay"), "저장소 차단에서도 서랍 열림")
    ok(len(errs2) == 0, "저장소 차단 페이지 오류 0", errs2[:2])
    p2.screenshot(path=f"{OUT}/alpha-v164-08-storage-blocked-360.png")
    ctx2.close()

    print("\nH. 오류 집계")
    ok(len(errors) == 0, "콘솔/페이지 오류 0 (앱 코드)", errors[:3])
    browser.close()

srv.terminate()
print("\n결과: %d 실패" % len(fails))
if fails:
    for f in fails: print(" - " + f)
    sys.exit(1)
print("모두 통과")
