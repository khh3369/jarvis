#!/usr/bin/env python3
"""알파 에이전트 v1.6.2 — 실제 Chromium E2E (390×844 기준)

검증
  A. 홈 인사 — '마중' 문구 제거 · 다국어 인사 전환 · 부제 · 동작 줄이기(고정)
  B. 실시간 상태 바 — 공식 무료 AI 4종(Gemini·Groq·SambaNova·Router) · 연결 표시
  C. 설정 — 열쇠 보관함 6칸 · GitHub Models 종료 안내
  D. 🚀 1분 세팅 마법사 — 클립보드 자동 감지 → 1탭 저장 → 연결 확인
  E. 무중단 릴레이 — Gemini 429 → Groq 즉시 우회 · 카드에 경로 표시 · 한도 카운트다운 유지
  F. 320/390/1280 레이아웃 — 가로 넘침 0 · 탭 겹침 0 · 터치 영역
  G. 구형 브라우저 · 저장소 차단에서도 오류 0
  H. 콘솔/페이지 오류 0 · 스크린샷 downloads/alpha-v162-*.png
실행: LD_LIBRARY_PATH=/workspace/work/libs/extract/usr/lib/x86_64-linux-gnu python3 tools/browser-e2e-v162.py
"""
import json, os, subprocess, sys, time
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

NOW = int(time.time() * 1000)
GKEY = "AIzaSyE2Ev162alpha0000000000000000000"
QKEY = "gsk_e2ev162groq000000000000000000000001"
CORS = {"access-control-allow-origin": "*", "access-control-allow-headers": "*",
        "access-control-allow-methods": "POST, GET, OPTIONS",
        "access-control-expose-headers": "retry-after, x-ratelimit-reset, content-type"}
ANSWER = "**오늘 할 일 3개**\n1. 보험료 납입일 확인 — 5분\n2. 여수 숙소 비교 — 15분\n3. 카드값 정리 — 20분"
GREETINGS = ["안녕하세요", "Hello", "Bonjour", "こんにちは", "Hola", "Ciao", "Hallo", "Olá"]

def settings(extra=None, keys=None):
    k = {"gemini": [], "groq": [], "sambanova": [], "openrouter": [], "openai": [], "anthropic": []}
    if keys:
        for svc, val in keys.items():
            k[svc] = [{"id": "k_" + svc, "key": val, "at": NOW, "label": "E2E"}]
    s = {"auto": True, "mode": "free", "paidAI": "claude", "theme": "light", "font": "normal", "kakao": False,
         "speak": False, "speechRate": 1.0, "trial": False, "trialNoticeSeen": False, "seenIntro": True,
         "models": {"gemini": {"fast": "gemini-3.5-flash-lite", "strong": "gemini-3.8-flash"},
                    "groq": {"fast": "openai/gpt-oss-20b", "strong": "openai/gpt-oss-120b"},
                    "sambanova": {"fast": "gpt-oss-120b", "strong": "gpt-oss-120b"},
                    "openrouter": {"fast": "google/gemma-4-31b-it:free", "strong": "meta/muse-ember-1.1:free"},
                    "openai": {"fast": "gpt-5-mini", "strong": "gpt-5.2"},
                    "anthropic": {"fast": "claude-haiku-4.5", "strong": "claude-sonnet-5"},
                    "local": {"fast": "hermes3", "strong": "hermes3"}},
         "keys": k,
         "activeKey": {svc: ("k_" + svc) for svc in k if k[svc]},
         "keyStatus": {}, "limits": {},
         "local": {"base": "", "key": "magpie", "model": "hermes3"}, "lastMode": "auto",
         "voice": {"on": False, "rate": 1.0, "pitch": 1.0, "voiceURI": "", "stt": "auto",
                   "autoSend": True, "correct": True, "lang": "ko-KR"},
         "callAnnounce": False, "watchRemote": False}
    if extra: s.update(extra)
    return s

OLD_BROWSER = r"""
(function(){
  try { delete window.structuredClone; } catch(e) { window.structuredClone = undefined; }
  try { delete Object.hasOwn; } catch(e) { try { Object.hasOwn = undefined; } catch(e2){} }
  try { Array.prototype.at = undefined; } catch(e){}
  try { String.prototype.at = undefined; } catch(e){}
  try { delete window.AbortController; } catch(e) { window.AbortController = undefined; }
  try { delete window.crypto.randomUUID; } catch(e) { try { crypto.randomUUID = undefined; } catch(e2){} }
})();
"""

BLOCK_STORAGE = r"""
(function(){
  var boom = function(){ throw new Error('storage blocked'); };
  try {
    Object.defineProperty(window, 'localStorage', { configurable: true, get: function(){ return {getItem: boom, setItem: boom, removeItem: boom, clear: boom, key: boom, length: 0}; } });
  } catch(e) {}
})();
"""

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                       cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.0)

errors = []
calls = {"gemini": 0, "groq": 0, "sambanova": 0, "openrouter": 0}

def json_route(route, status, body, extra_headers=None):
    h = dict(CORS); h["content-type"] = "application/json"
    if extra_headers: h.update(extra_headers)
    route.fulfill(status=status, headers=h, body=json.dumps(body, ensure_ascii=False))

def api(route, request):
    """기본: 모든 무료 엔진 정상 응답 (연결 확인·답변)"""
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers=CORS, body="")
    u = request.url or ""
    for name, key in [("api.groq.com", "groq"), ("api.sambanova.ai", "sambanova"),
                      ("openrouter.ai", "openrouter"), ("generativelanguage", "gemini")]:
        if name in u: calls[key] += 1
    if "generateContent" in u:
        return json_route(route, 200, {"candidates": [{"content": {"parts": [{"text": "ok"}]}}]})
    return json_route(route, 200, {"choices": [{"message": {"content": ANSWER}}]})

def limit_route(route, request):
    """Gemini 만 429 — Groq 등은 정상 (무중단 릴레이 검증)"""
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers=CORS, body="")
    u = request.url or ""
    if "generativelanguage" in u:
        calls["gemini"] += 1
        return json_route(route, 429, {"error": {"message": "You exceeded your current quota. retryDelay: '20s'"}},
                          {"retry-after": "20"})
    for name, key in [("api.groq.com", "groq"), ("api.sambanova.ai", "sambanova"),
                      ("openrouter.ai", "openrouter")]:
        if name in u: calls[key] += 1
    return json_route(route, 200, {"choices": [{"message": {"content": ANSWER}}]})

def allow_clipboard(ctx):
    for perm in ("clipboard-read", "clipboard-write"):
        try:
            ctx.grant_permissions([perm], origin=f"http://127.0.0.1:{PORT}")
        except Exception as e:
            print("    (clipboard permission:", perm, e, ")")

def new_page(ctx, old=False, block=False, relay=False):
    page = ctx.new_page()
    page.route("**/*googleapis.com/**", limit_route if relay else api)
    page.route("**/api.groq.com/**", limit_route if relay else api)
    page.route("**/api.sambanova.ai/**", limit_route if relay else api)
    page.route("**/openrouter.ai/**", limit_route if relay else api)
    page.route("**/api.openai.com/**", api)
    page.route("**/api.anthropic.com/**", api)
    page.route("https://api.github.com/**", lambda r: r.fulfill(
        status=200, content_type="application/json", headers=CORS,
        body=json.dumps({"total_count": 0, "items": []})))
    if old: page.add_init_script(OLD_BROWSER)
    if block: page.add_init_script(BLOCK_STORAGE)
    page.on("pageerror", lambda e: errors.append("PAGEERROR " + str(e)))
    page.on("console", lambda m: errors.append("CONSOLE " + m.text)
            if m.type == "error" and "Failed to load resource" not in m.text else None)
    return page

def seed(page, cfg):
    page.add_init_script(
        "try{if(!localStorage.getItem('e2e-seed')){localStorage.setItem('e2e-seed','1');"
        "localStorage.setItem('jarvisOne.settings.v1', %s);}}catch(e){}" %
        json.dumps(json.dumps(cfg, ensure_ascii=False)))

def overflow(page):
    return page.evaluate("() => document.documentElement.scrollWidth <= document.documentElement.clientWidth")

def shot(page, name):
    page.screenshot(path=f"{OUT}/{name}")
    print("    · " + OUT + "/" + name)

def tab_boxes(page):
    tabs = page.locator("#tabbar .tabbtn")
    out = []
    for i in range(tabs.count()):
        bb = tabs.nth(i).bounding_box()
        if bb: out.append(bb)
    return out

try:
    with sync_playwright() as p:
        b = p.chromium.launch()

        # ================================================== A. 홈 인사
        print("\n[A] 홈 인사 — 마중 제거 · 다국어 인사")
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        allow_clipboard(ctx)
        page = new_page(ctx)
        seed(page, settings())
        page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
        time.sleep(0.9)
        body = page.inner_text("body")
        ok("마중" not in body, "화면 어디에도 '마중' 문구 없음")
        ok("마중" not in page.title(), "타이틀에 마중 없음", page.title())
        ok(page.title().startswith("알파 에이전트"), "브라우저 타이틀 유지", page.title())
        hi = page.locator("#kore-hi").inner_text()
        ok(hi in GREETINGS, "첫 인사는 안녕하세요 계열", hi)
        eq_kicker = page.locator("#kore-kicker").inner_text()
        ok("ALPHA" in eq_kicker and "마중" not in eq_kicker, "킥커 ALPHA", eq_kicker)
        sub = page.locator("#kore-greet-sub").inner_text()
        ok(sub.startswith("알파입니다"), "부제는 '알파입니다 · 시간대'", sub)
        ok(page.locator("#kore-hi").is_visible() and page.locator("#kore-greet").is_visible(), "인사가 크게 보임")
        styles = page.evaluate("() => { const e = document.querySelector('#kore-hi'); const s = getComputedStyle(e); return [s.transitionProperty, s.transitionDuration]; }")
        ok("opacity" in styles[0], "인사 전환에 페이드 트랜지션", styles)
        shot(page, "alpha-v162-01-home-390.png")
        # 3.2초 뒤 다른 언어로 바뀌는지
        page.wait_for_function(
            "prev => { const e = document.querySelector('#kore-hi'); return e && e.textContent.trim() !== prev && e.textContent.trim().length > 0; }",
            arg=hi, timeout=6000)
        hi2 = page.locator("#kore-hi").inner_text()
        ok(hi2 in GREETINGS and hi2 != hi, "3초 뒤 다른 언어 인사로 전환", hi2)
        shot(page, "alpha-v162-02-home-greeting-390.png")
        ok(overflow(page), "390px 가로 넘침 없음")

        # 동작 줄이기 — 고정 '안녕하세요'
        ctx_rm = b.new_context(viewport={"width": 390, "height": 844}, locale="ko-KR", reduced_motion="reduce")
        pg_rm = new_page(ctx_rm)
        seed(pg_rm, settings())
        pg_rm.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
        time.sleep(3.6)
        rm_hi = pg_rm.locator("#kore-hi").inner_text()
        ok(rm_hi == "안녕하세요", "동작 줄이기에서는 '안녕하세요' 고정", rm_hi)
        ctx_rm.close()

        # ================================================== B. 상태 바
        print("\n[B] 실시간 상태 바 — 공식 무료 AI 4종")
        names = page.locator(".ai-chip .ai-tx b").all_inner_texts()
        ok(len(names) == 4, "무료 엔진 4개 칩", names)
        ok(all(n in names for n in ["제미나이", "Groq", "Samba", "라우터"]), "제미나이·Groq·SambaNova·라우터", names)
        ok(page.locator(".ai-chip.st-off").count() == 4, "열쇠 없으면 4개 모두 미연결 표시")
        shot(page, "alpha-v162-03-aibar-390.png")

        # ================================================== C. 설정
        print("\n[C] 설정 — 열쇠 보관함 · GitHub Models 종료 안내")
        page.evaluate("() => J.app.go('settings')")
        time.sleep(0.6)
        for svc in ["gemini", "groq", "sambanova", "openrouter", "openai", "anthropic"]:
            ok(page.locator(f'#keycard-{svc}').count() == 1, f"{svc} 열쇠 칸")
        ok(page.locator("#btn-wizard").count() == 1 and page.locator("#btn-wizard2").count() == 1,
           "설정 상단·열쇠 보관함에 마법사 진입점")
        ok(page.locator("#keys-group .keys-head").count() == 1, "열쇠 보관함 머리에 1분 세팅 버튼")
        shot(page, "alpha-v162-04-settings-keys-390.png")
        page.locator("#keycard-groq").scroll_into_view_if_needed()
        time.sleep(0.3)
        shot(page, "alpha-v162-04b-keys-vault-390.png")
        page.evaluate("() => window.scrollTo(0, 0)")

        # ================================================== D. 1분 세팅 마법사
        print("\n[D] 🚀 1분 세팅 마법사 — 클립보드 자동 감지 → 1탭 저장")
        ok(page.evaluate("() => typeof J.retiredKeyService('ghp_abcdefghij')") == "string", "종료 키 판별 함수")
        page.evaluate("() => navigator.clipboard.writeText(%s)" % json.dumps(QKEY))
        page.click("#btn-wizard2")
        page.wait_for_selector(".wz-step", timeout=4000)
        time.sleep(0.6)
        ok(page.locator(".wz-step").count() == 4, "4개 엔진 단계", page.locator(".wz-step").count())
        ok(page.locator(".wz-retired").count() == 1 and "2026-07-30" in page.locator(".wz-retired").inner_text(),
           "GitHub Models 종료 안내", page.locator(".wz-retired").inner_text())
        ok(page.locator("[data-wz-open='gemini']").count() == 1 and page.locator("[data-wz-open='groq']").count() == 1,
           "엔진별 '키 받기' 버튼")
        page.wait_for_selector("#wz-found:not([hidden])", timeout=5000)
        found = page.locator("#wz-found").inner_text()
        ok("Groq 열쇠를 찾았습니다" in found, "클립보드를 자동으로 알아챔", found)
        shot(page, "alpha-v162-05-wizard-detect-390.png")
        page.click("[data-wz-save='groq']")
        page.wait_for_function("() => (J.keyList('groq')||[]).length === 1", timeout=5000)
        ok(page.evaluate("() => J.keyList('groq').length") == 1, "1탭에 저장됨")
        ok(page.evaluate("() => J.keyList('groq')[0].key") == QKEY, "복사한 키 값 그대로")
        page.wait_for_function("() => { const k = J.keyStatus('groq'); return k && k.ok === true; }", timeout=8000)
        ok(page.evaluate("() => J.keyStatus('groq').ok") is True, "저장 직후 연결 확인까지 완료")
        ok("연결 정상" in page.locator("#wz-msg").inner_text(), "마법사에 연결 정상 표시", page.locator("#wz-msg").inner_text())
        shot(page, "alpha-v162-06-wizard-saved-390.png")
        ok(overflow(page), "마법사 열어도 가로 넘침 0")
        page.evaluate("() => J.closeSheet(true)")
        time.sleep(0.4)

        # 붙여넣기 폴백 + GitHub 종료 키 안내
        page.evaluate("() => J.settings.wizard()")
        time.sleep(0.8)   # 자동 감지가 먼저 끝난 뒤 붙여넣기 경로를 시험합니다
        page.wait_for_selector(".wz-paste summary", timeout=4000)
        page.click(".wz-paste summary")
        page.wait_for_selector("#wz-ta", state="visible", timeout=4000)
        page.fill("#wz-ta", "ghp_e2etestretired0000000000000000000000")
        page.click("#wz-save")
        time.sleep(0.4)
        retired_txt = page.locator("#wz-found").inner_text()
        ok("GitHub Models" in retired_txt and "종료" in retired_txt, "GitHub 키는 종료 안내로 막음", retired_txt)
        page.evaluate("() => J.closeSheet(true)")
        time.sleep(0.3)

        # ================================================== E. 무중단 릴레이
        print("\n[E] 무중단 릴레이 — Gemini 429 → Groq 즉시 우회")
        ctx2 = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        pg = new_page(ctx2, relay=True)
        seed(pg, settings(keys={"gemini": GKEY, "groq": QKEY}))
        pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
        time.sleep(0.8)
        calls["gemini"] = 0; calls["groq"] = 0
        pg.fill("#kore-input", "알파, 지금 상태를 한 줄로 알려줘")
        pg.click("#kore-send")
        pg.wait_for_function("() => document.querySelectorAll('#kore-flow .kmsg.kore .ktext').length > 0", timeout=20000)
        time.sleep(0.5)
        ans = pg.locator("#kore-flow .kmsg.kore .ktext").last.inner_text()
        ok("오늘 할 일 3개" in ans, "429에도 답이 도착(끊기지 않음)", ans[:60])
        ok(calls["gemini"] >= 1 and calls["groq"] >= 1, "Gemini 시도 후 Groq로 이어받음", calls)
        route_txt = pg.locator("#kore-flow .kroute").last.inner_text() if pg.locator("#kore-flow .kroute").count() else ""
        ok("Gemini" in route_txt and "Groq" in route_txt, "카드 하단에 우회 경로 표시", route_txt)
        ok("자동 우회 완료" in route_txt, "카드 하단에 '자동 우회 완료'", route_txt)
        left = pg.evaluate("() => J.aiLimitLeft('gemini')")
        ok(left > 5000, "Gemini 한도 카운트다운은 뒤에서 계속", left)
        chip = pg.locator(".ai-chip[data-aisvc='gemini']").inner_text()
        ok("⏱" in chip, "상태 바 Gemini 칩에 남은 시간", chip)
        ok(pg.evaluate("() => J.aiLastRoute().service") == "groq", "최종 처리 엔진 = Groq")
        shot(pg, "alpha-v162-07-relay-answer-390.png")
        pg.evaluate("() => window.scrollTo(0, 0)")
        time.sleep(0.4)
        shot(pg, "alpha-v162-08-relay-aibar-390.png")
        ok(overflow(pg), "릴레이 후에도 가로 넘침 0")
        ctx2.close()

        # ================================================== F. 레이아웃
        print("\n[F] 320 · 390 · 1280 레이아웃")
        for w, h in [(320, 680), (390, 844), (1280, 900)]:
            ctx3 = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, locale="ko-KR")
            pg3 = new_page(ctx3)
            seed(pg3, settings())
            pg3.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
            time.sleep(0.7)
            ok(overflow(pg3), f"{w}px 가로 넘침 0",
               pg3.evaluate("() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]"))
            boxes = tab_boxes(pg3)
            overlap = any(boxes[i]["x"] + boxes[i]["width"] > boxes[i + 1]["x"] + 0.8 for i in range(len(boxes) - 1))
            ok(len(boxes) == 6 and not overlap, f"{w}px 하단 탭 6개 겹침 0", boxes)
            sizes = pg3.evaluate("""() => {
              const sel = ['#kore-mic', '#kore-voice', '#kore-send', '#kore-cam', '#btn-theme'];
              return sel.map(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [s, Math.round(r.width), Math.round(r.height)]; });
            }""")
            ok(all(s and s[1] >= 38 and s[2] >= 38 for s in sizes), f"{w}px 터치 영역 충분", sizes)
            shot(pg3, f"alpha-v162-09-layout-{w}.png")
            if w == 320:
                pg3.evaluate("() => J.settings.wizard()")
                time.sleep(0.6)
                ok(overflow(pg3), "320px 마법사 넘침 0")
                shot(pg3, "alpha-v162-10-wizard-320.png")
            ctx3.close()

        # 다크 모드
        page.evaluate("() => { J.app.go('home'); J.ST.settings.theme='dark'; J.saveSettings(); J.app.applyTheme(); }")
        time.sleep(0.6)
        ok(page.evaluate("() => document.documentElement.getAttribute('data-theme')") == "dark", "다크 모드 전환")
        ok(overflow(page), "다크 390px 가로 넘침 0")
        shot(page, "alpha-v162-11-home-dark-390.png")
        page.evaluate("() => { J.ST.settings.theme='light'; J.saveSettings(); J.app.applyTheme(); }")

        # ================================================== G. 구형 브라우저 · 저장소 차단
        print("\n[G] 구형 브라우저 · 저장소 차단")
        ctx4 = b.new_context(viewport={"width": 360, "height": 720}, locale="ko-KR")
        pg4 = new_page(ctx4, old=True)
        seed(pg4, settings())
        pg4.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
        time.sleep(0.9)
        ok(pg4.evaluate("() => !!J.compat"), "compat 로드")
        ok(pg4.evaluate("() => J.compat.features().abort") is True, "AbortController 폴리필")
        ok(pg4.locator("#kore-hi").inner_text() in GREETINGS, "구형 브라우저에서도 인사 표시")
        ok(overflow(pg4), "구형 브라우저 360px 넘침 0")
        shot(pg4, "alpha-v162-12-old-browser-360.png")
        ctx4.close()

        ctx5 = b.new_context(viewport={"width": 390, "height": 844}, locale="ko-KR")
        pg5 = new_page(ctx5, block=True)
        pg5.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
        time.sleep(0.8)
        ok(pg5.evaluate("() => J.compat.storageMode()") == "memory", "저장 차단 시 메모리 모드")
        ok(pg5.locator("#screen-home").is_visible(), "저장이 막혀도 앱이 열림")
        ctx5.close()

        # ================================================== H. 콘솔
        print("\n[H] 콘솔 오류")
        ok(len(errors) == 0, "콘솔/페이지 오류 0", errors[:5])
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
