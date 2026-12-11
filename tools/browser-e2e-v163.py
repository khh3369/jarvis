#!/usr/bin/env python3
"""알파 에이전트 v1.6.3 — 실제 Chromium E2E (390×844 기준)

검증
  A. 본체 v1.6.3 로드 · 콘솔/페이지 오류 0
  B. 📚 지식 도서관 — 매니페스트 병합 · 분야/날짜 서가 · 권 열기 · 중2 시험 카드
  C. 학년별 단원 · 대학 전공서적 · AI 연동(강의/변형 문제/챕터 해설)
  D. 지식 도서관만 업데이트 — 정적 팩 + 실시간 피드(모의) · 같은 날짜 중복 방지
  E. ⏰ 예약 태스크 — 목록 · 지금 실행 · 새 태스크 · 로그
  F. 320/390/1280 레이아웃 넘침 0 · 터치 영역
  G. 다크 모드 · 저장소 차단에서 오류 0
  H. 스크린샷 downloads/alpha-v163-*.png
실행: LD_LIBRARY_PATH=/workspace/work/libs/extract/usr/lib/x86_64-linux-gnu python3 tools/browser-e2e-v163.py
"""
import json, os, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = "/workspace/projects/jarvis/web"
OUT = "/workspace/downloads"
PORT = 8891
os.makedirs(OUT, exist_ok=True)

fails = []
def ok(cond, label, extra=""):
    if cond: print("  \u2713 " + label)
    else:
        fails.append(label); print("  \u2717 " + label + ("  \u2190 " + str(extra) if extra != "" else ""))

NOW = int(time.time() * 1000)
GKEY = "AIzaSyE2Ev163alpha0000000000000000000"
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
    print("\nA. 본체 로드")
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                              service_workers="block")
    page = new_page(ctx)
    page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
    page.wait_for_timeout(900)
    ok(page.evaluate("window.J && J.VERSION === '1.6.3'"), "본체 v1.6.3")
    ok(page.evaluate("!!window.J.knowledge && !!window.J.tasks"), "knowledge · tasks 모듈 로드")
    ok(page.evaluate("J.knowledge.st && Object.keys(J.knowledge.st.editions).length >= 7"), "정적 지식 팩 7권 병합",
       page.evaluate("J.knowledge.st ? Object.keys(J.knowledge.st.editions).length : -1"))

    print("\nB. 📚 지식 도서관 서가")
    go(page, "knowledge")
    ok(page.is_visible("#screen-knowledge"), "지식 도서관 화면 표시")
    txt = page.inner_text("#kn-status")
    ok("본체 v1.6.3" in txt, "상태줄에 본체 버전", txt)
    ok("2026-12-11" in txt, "상태줄에 지식 도서관 최신 날짜", txt)
    ok(page.locator("#kn-fields .chip").count() == 9, "분야 칩 8 + 전체", page.locator("#kn-fields .chip").count())
    ok(page.locator("#kn-body .kn-card").count() >= 7, "권 카드 ≥7", page.locator("#kn-body .kn-card").count())
    ok(page.locator(".kn-exam").count() == 1, "중2 시험 카드 1개")
    ok("2026-12-14" in page.inner_text(".kn-exam"), "시험 일정 표시")
    page.screenshot(path=f"{OUT}/alpha-v163-01-library-390.png", full_page=False)

    # 분야 필터
    page.click("#kn-fields [data-knf='middle']")
    page.wait_for_timeout(200)
    ok(page.locator("#kn-body .kn-card").count() == 1, "중등 교과 필터 1권")
    page.click(".kn-card")
    page.wait_for_timeout(250)
    rt = page.inner_text("#kn-body")
    ok("교과서 출판사" in rt, "리더에 교과서 출판사 표")
    ok("동아출판" in rt and "강옥기" in rt, "수학 출판사·저자")
    ok("도형의 닮음" in rt, "수학 시험 범위")
    ok("AI 변형 출제" in rt, "AI 변형 출제 섹션")
    ok("중1" in rt and "중2" in rt and "중3" in rt, "학년별 단원 트리")
    page.screenshot(path=f"{OUT}/alpha-v163-02-middle-exam-390.png")
    page.click("#kn-back")
    page.wait_for_timeout(200)

    print("\nC. 학년 단원 · 전공서적 · AI 연동")
    page.click("#kn-fields [data-knf='university']")
    page.wait_for_timeout(200)
    page.click(".kn-card")
    page.wait_for_timeout(250)
    ut = page.inner_text("#kn-body")
    ok("컴퓨터·AI" in ut and "의약·생명" in ut, "전공 계열 6개 렌더")
    ok("Introduction to Algorithms (CLRS)" in ut, "CLRS 표시")
    ok("선수:" in ut, "선수 과목 표시")
    ok(page.locator("[data-knchapter]").count() >= 30, "챕터(주제) 칩 ≥30", page.locator("[data-knchapter]").count())
    page.screenshot(path=f"{OUT}/alpha-v163-03-university-390.png")

    # AI 챕터 해설
    page.click("[data-knchapter]")
    page.wait_for_timeout(200)
    ok(page.is_visible("#kn-ai-out"), "AI 시트 열림")
    page.wait_for_timeout(1500)
    aio = page.inner_text("#kn-ai-out")
    ok("닮음" in aio or "정의" in aio, "AI 응답 스트리밍 표시", aio[:60])
    ok(ai_calls["n"] >= 1, "AI 호출 발생", ai_calls["n"])
    page.screenshot(path=f"{OUT}/alpha-v163-04-ai-study-390.png")
    page.evaluate("J.closeSheet()")
    page.wait_for_timeout(200)
    page.click("#kn-back")
    page.wait_for_timeout(200)

    # 학년 단원 → 시트 → 변형 문제
    page.click("#kn-fields [data-knf='middle']")
    page.wait_for_timeout(200)
    page.click(".kn-card")
    page.wait_for_timeout(250)
    ok(page.locator("[data-knunit]").count() >= 40, "중등 단원 칩 ≥40", page.locator("[data-knunit]").count())
    page.locator("[data-knunit]").first.click()
    page.wait_for_timeout(250)
    ok(page.locator("[data-u]").count() == 3, "단원 시트 3개 선택지")
    page.click("[data-u='quiz']")
    page.wait_for_timeout(1200)
    ok(page.is_visible("#kn-ai-out"), "변형 문제 요청 시트")
    page.evaluate("J.closeSheet()")
    page.wait_for_timeout(150)
    page.click("#kn-back")
    page.wait_for_timeout(150)

    print("\nD. 지식 도서관만 업데이트 · 중복 방지")
    before = page.evaluate("Object.keys(J.knowledge.st.editions).length")
    page.click("#kn-fields [data-knf='']")
    page.wait_for_timeout(150)
    page.click("#kn-sync")
    page.wait_for_timeout(2500)
    after1 = page.evaluate("Object.keys(J.knowledge.st.editions).length")
    ok(after1 >= before, "업데이트 후 권 수 유지/증가 (%d→%d)" % (before, after1))
    sync1 = page.evaluate("J.knowledge.st.lastSync")
    ok(sync1 and sync1.get("ok"), "동기화 성공", sync1)
    ok(any("arXiv" in r for r in (sync1 or {}).get("route", [])), "arXiv 경로 기록", (sync1 or {}).get("route"))
    ok(any("Google News" in r for r in (sync1 or {}).get("route", [])), "Google News 경로 기록")
    ai_ed = page.evaluate("J.knowledge.get('ai-papers', J.knowledge.today())")
    ok(ai_ed and any("E2E: Agentic Memory" in i["title"] for i in ai_ed["items"]), "실시간 논문 항목 병합")
    # 두 번째 실행 — 같은 날짜는 새 권을 만들지 않아야 합니다
    page.click("#kn-sync")
    page.wait_for_timeout(2200)
    after2 = page.evaluate("Object.keys(J.knowledge.st.editions).length")
    ok(after2 == after1, "같은 날 재실행해도 권 수 그대로 (%d)" % after2)
    ok(page.evaluate("J.knowledge.get('ai-papers', J.knowledge.today()).items.filter(function(i){return i.title.indexOf('E2E: Agentic Memory')===0}).length") == 3,
       "같은 항목이 중복으로 쌓이지 않음")
    page.screenshot(path=f"{OUT}/alpha-v163-05-after-sync-390.png")

    print("\nE. ⏰ 예약 태스크")
    go(page, "tasks")
    ok(page.is_visible("#screen-tasks"), "예약 태스크 화면")
    ok(page.locator(".tk-card").count() == 3, "기본 태스크 3개", page.locator(".tk-card").count())
    ok("본체 v1.6.3" in page.inner_text("#tk-status"), "상태줄 본체 버전")
    page.locator("[data-tk-run]").first.click()
    page.wait_for_timeout(2600)
    log = page.inner_text("#tk-body")
    ok("실행 기록" in log, "실행 기록 섹션")
    ok(page.evaluate("J.tasks.st.log.length") >= 1, "실행 로그 1건 이상", page.evaluate("J.tasks.st.log.length"))
    page.click("#tk-add")
    page.wait_for_timeout(250)
    page.fill("#tk-title", "E2E 저녁 복습")
    page.fill("#tk-time", "21:00")
    page.click("#tk-save")
    page.wait_for_timeout(300)
    ok(page.evaluate("J.tasks.st.tasks.length") == 4, "새 태스크 저장", page.evaluate("J.tasks.st.tasks.length"))
    ok(page.locator(".tk-card").count() == 4, "목록에 4개")
    page.screenshot(path=f"{OUT}/alpha-v163-06-tasks-390.png")

    print("\nF. 레이아웃 320 / 390 / 1280")
    for w, h, name in [(320, 720, "320"), (390, 844, "390"), (1280, 900, "1280")]:
        page.set_viewport_size({"width": w, "height": h})
        page.wait_for_timeout(300)
        for tab, screen in [("knowledge", "#screen-knowledge"), ("tasks", "#screen-tasks")]:
            go(page, tab)
            page.wait_for_timeout(250)
            over = page.evaluate("(function(){var s=document.querySelector('%s');return s.scrollWidth - s.clientWidth;})()" % screen)
            ok(over <= 1, "%spx %s 가로 넘침 %d" % (name, tab, over))
        small = page.evaluate("""(function(){
            var out=[];
            document.querySelectorAll('#screen-knowledge button, #screen-tasks button').forEach(function(b){
              if(!b.offsetParent) return;
              var r=b.getBoundingClientRect(); if(r.height>0 && r.height<34) out.push((b.textContent||'').trim().slice(0,12)+':'+Math.round(r.height));
            });
            return out.slice(0,5);
        })()""")
        ok(len(small) == 0, "%spx 터치 높이 34px↑" % name, small)
    page.set_viewport_size({"width": 390, "height": 844})

    print("\nG. 다크 모드 · 저장소 차단")
    go(page, "knowledge")
    page.click("#btn-theme")
    page.wait_for_timeout(350)
    ok(page.evaluate("document.documentElement.getAttribute('data-theme') === 'dark'"), "다크 모드 전환")
    page.screenshot(path=f"{OUT}/alpha-v163-07-library-dark-390.png")
    page.click("#btn-theme")
    page.wait_for_timeout(200)

    ctx2 = browser.new_context(viewport={"width": 360, "height": 780})
    p2 = ctx2.new_page()
    p2.add_init_script("""(function(){var boom=function(){throw new Error('blocked')};
      try{Object.defineProperty(window,'localStorage',{configurable:true,get:function(){return {getItem:boom,setItem:boom,removeItem:boom,clear:boom,key:boom,length:0}}});}catch(e){}})();""")
    errs2 = []
    p2.on("pageerror", lambda e: errs2.append(str(e)))
    p2.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
    p2.wait_for_timeout(900)
    p2.evaluate("J.app.go('knowledge')")
    p2.wait_for_timeout(500)
    ok(p2.is_visible("#screen-knowledge"), "저장소 차단에서도 지식 도서관 표시")
    ok(len(errs2) == 0, "저장소 차단 페이지 오류 0", errs2[:2])
    p2.screenshot(path=f"{OUT}/alpha-v163-08-storage-blocked-360.png")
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
