#!/usr/bin/env python3
"""JARVIS ONE v1.4.3 — 실제 Chromium(390×844) E2E

검증
  A. 열쇠 저장 (v1.4.2 "키가 사라지고 열쇠가 거절" 회귀)
     A1 키 없음 상태   A2 공백·제로폭 포함 키 저장 → 칩 하이라이트·기기 저장 확인·자동 연결 확인
     A3 새로고침 후 유지   A4 잘못된 칸 → 제 칸으로 옮기기   A5 빈 입력 거부
  B. 거절 진단 — 어느 서비스의 어떤 키가 왜(HTTP·사유·제공사 문구)
  C. 실시간 AI 접속 상태 바 — 접속됨 / 생각 중 / 한도 대기(남은 초) / 미연결 → 탭하면 열쇠
  D. 회귀 — 실제 대화에 키가 실리고 답이 온다
  E. 390px 가로 넘침 0 · 콘솔 에러 0 · 스크린샷 downloads/
실행: LD_LIBRARY_PATH=/workspace/work/libs/extract/usr/lib/x86_64-linux-gnu python3 tools/browser-e2e-v143.py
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
        fails.append(label); print("  \u2717 " + label + ("  \u2190 " + str(extra) if extra else ""))

GKEY = "AIzaSyE2Ev143gemini00000000000000000000"
OKEY = "sk-or-v1-e2ev143openrouter000000000000000"
NOW = int(time.time() * 1000)

CORS = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST, GET, OPTIONS"}

def settings(keys=None, active=None, extra=None):
    s = {"auto": True, "mode": "free", "paidAI": "claude", "theme": "light", "font": "normal", "kakao": False,
         "speak": False, "speechRate": 1.0, "demo": False, "trial": False, "trialNoticeSeen": False,
         "models": {"gemini": {"fast": "gemini-2.5-flash", "strong": "gemini-2.5-pro"},
                    "openrouter": {"fast": "google/gemma-4-31b-it:free", "strong": "nvidia/nemotron-3-ultra-550b-a55b:free"},
                    "openai": {"fast": "gpt-5-mini", "strong": "gpt-5.2"},
                    "anthropic": {"fast": "claude-haiku-4.5", "strong": "claude-sonnet-5"},
                    "local": {"fast": "hermes3", "strong": "hermes3"}},
         "keys": keys or {"gemini": [], "openrouter": [], "openai": [], "anthropic": []},
         "activeKey": active or {}, "keyStatus": {},
         "local": {"base": "", "key": "magpie", "model": "hermes3"}, "lastMode": "auto", "seenIntro": True}
    if extra: s.update(extra)
    return s

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                       cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.0)

errors = []
current = {"mode": "ok", "delay": 0.0, "seen": []}

def api(route, request):
    """모의 API — Authorization 헤더에 키가 있으면 200, 없거나 틀리면 401."""
    h = {k.lower(): v for k, v in request.headers.items()}
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers=CORS, body="")
    current["seen"].append({"url": request.url, "auth": h.get("authorization", "")})
    if current["delay"]:
        time.sleep(current["delay"])
    if current["mode"] == "429":
        return route.fulfill(status=429, headers=dict(CORS, **{"retry-after": "8", "content-type": "application/json"}),
                             body=json.dumps({"error": {"code": 429, "message": "You exceeded your current quota"}}))
    auth = h.get("authorization", "")
    if GKEY in auth or OKEY in auth:
        return route.fulfill(status=200, headers=dict(CORS, **{"content-type": "application/json"}),
                             body=json.dumps({"choices": [{"message": {"content": "네, 연결되었습니다."}}]}, ensure_ascii=False))
    return route.fulfill(status=401, headers=dict(CORS, **{"content-type": "application/json"}),
                         body=json.dumps({"error": {"code": 401, "message": "API key not valid. Please pass a valid API key.", "status": "INVALID_ARGUMENT"}}))

def new_page(ctx):
    page = ctx.new_page()
    page.route("**/*googleapis.com/**", api)
    page.route("**/openrouter.ai/**", api)
    page.route("**/api.openai.com/**", api)
    page.route("**/api.anthropic.com/**", api)
    page.route("https://api.github.com/**", lambda r, q: r.fulfill(status=200, content_type="application/json",
               headers=CORS, body=json.dumps({"total_count": 0, "items": []})))
    page.on("pageerror", lambda e: errors.append("PAGEERROR " + str(e)))
    page.on("console", lambda m: errors.append("CONSOLE " + m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
    return page

def seeded(page, cfg):
    page.add_init_script(
        "try{if(!localStorage.getItem('e2e-seed')){localStorage.setItem('e2e-seed','1');"
        "localStorage.setItem('jarvisOne.settings.v1', %s)}}catch(e){}" % json.dumps(json.dumps(cfg, ensure_ascii=False)))

def badge(page): return page.locator("#brand-state").inner_text()
def bar(page): return page.locator("#aibar").inner_text().replace("\n", " / ")
def chipstate(page, svc):
    return page.evaluate("(s) => { var b=document.querySelector('[data-aisvc=\\\"'+s+'\\\"]'); return b ? b.className : 'none'; }", svc)

try:
    with sync_playwright() as p:
        b = p.chromium.launch()

        # ============================================================== A. 열쇠 저장
        print("\n[A] 열쇠 저장 — v1.4.2 '키가 사라지고 열쇠가 거절' 회귀")
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page = new_page(ctx)
        seeded(page, settings())
        page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); time.sleep(0.9)
        ok("열쇠 없음" in badge(page), "A1 키 없음 배지", badge(page))
        ok(bar(page).count("/ 미연결") == 4, "A1 상태 바 4개 모두 미연결", bar(page))
        page.screenshot(path=f"{OUT}/jarvis-v143-01-nokey-390.png")

        # A2: 공백·줄바꿈·제로폭이 섞인 키 저장 → 자동 연결 확인
        page.evaluate("() => J.app.go('settings')"); time.sleep(0.4)
        raw = "  \u200b " + GKEY + " \n"
        page.evaluate("(v) => { document.querySelector('[data-keyin=\\\"gemini\\\"]').value = v; }", raw)
        page.click('[data-keysave="gemini"]'); time.sleep(1.8)
        toast = page.locator("#toast").inner_text()
        ok("기기 저장 확인" in toast, "A2 저장 토스트가 기기 저장까지 확인", toast)
        note_txt = page.locator('[data-keynote="gemini"]').inner_text()
        ok("제거 후 저장" in note_txt, "A2 공백·제로폭을 지웠다고 카드에 알려 줌", note_txt)
        pills = page.locator(".keypill").all_inner_texts()
        ok(any("AIzaSy" in x for x in pills), "A2 저장된 키 칩이 바로 보인다", pills)
        ok(page.locator(".keypill.saved").count() == 1, "A2 방금 저장한 칩 하이라이트(저장됨 애니메이션)")
        check = page.locator('[data-svc="gemini"] [data-kcheck]').inner_text()
        ok("연결 정상" in check, "A2 저장 직후 자동 연결 확인 = 정상 (v1.4.2에서는 401)", check)
        ok(page.evaluate("() => J.keyList('gemini').map(k=>k.key)[0]") == GKEY, "A2 정리된 키가 정확히 저장됨")
        ok("무료 조합" in badge(page) and "Gemini" in badge(page), "A2 상단 배지 즉시 갱신", badge(page))
        ok(chipstate(page, "gemini").find("st-on") >= 0, "A2 상태 바 = 접속됨", chipstate(page, "gemini"))
        ok(any((GKEY in s["auth"]) for s in current["seen"]), "A2 연결 확인 요청에 실제 키가 실렸다")
        page.screenshot(path=f"{OUT}/jarvis-v143-02-saved-check-390.png")

        # A3: 새로고침 후 유지
        page.reload(wait_until="networkidle"); time.sleep(0.9)
        ok(page.evaluate("() => J.keyList('gemini').length") == 1, "A3 새로고침 후에도 열쇠 유지")
        ok("Gemini" in badge(page), "A3 새로고침 후 배지 유지", badge(page))
        ok("접속됨" in bar(page), "A3 새로고침 후 상태 바도 접속됨", bar(page))
        ok(page.locator(".keypill").count() == 1, "A3 열쇠 칩도 남아 있음")

        # A4: 잘못된 칸 → 제 칸으로 옮기기
        page.evaluate("() => J.app.go('settings')"); time.sleep(0.4)
        page.fill('[data-keyin="openrouter"]', "AIzaSyMISPLACED00000000000000000000000")
        page.click('[data-keysave="openrouter"]'); time.sleep(0.6)
        sheet = page.locator(".sheet-body").inner_text()
        ok("Gemini" in sheet and "칸으로 옮겨 저장" in sheet, "A4 잘못된 칸이면 바로 안내", sheet[:60])
        page.click("#km-right"); time.sleep(1.6)
        ok(page.evaluate("() => J.keyList('openrouter').length") == 0, "A4 OpenRouter 칸에는 남지 않음")
        ok(page.evaluate("() => J.keyList('gemini').length") == 2, "A4 Gemini 칸으로 옮겨 저장")
        page.screenshot(path=f"{OUT}/jarvis-v143-03-move-slot-390.png")

        # A5: 빈 입력
        before = page.evaluate("() => J.keyList('openai').length")
        page.evaluate("() => { document.querySelector('[data-keyin=\\\"openai\\\"]').value = '   '; }")
        page.click('[data-keysave="openai"]'); time.sleep(0.4)
        ok(page.evaluate("() => J.keyList('openai').length") == before, "A5 빈 입력은 저장되지 않음")
        ok("붙여넣어" in page.locator("#toast").inner_text(), "A5 빈 입력 안내", page.locator("#toast").inner_text())

        # ============================================================== B. 거절 진단
        print("\n[B] 거절 진단 — 어느 서비스의 어떤 키가 왜")
        ctx2 = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page2 = new_page(ctx2)
        BAD = "sk-or-v1-e2ev143badtoken00000000000000"
        seeded(page2, settings(keys={"gemini": [], "openrouter": [{"id": "kb", "key": BAD, "at": NOW, "label": "열쇠 1"}],
                                     "openai": [], "anthropic": []}, active={"openrouter": "kb"}))
        page2.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); time.sleep(0.8)
        page2.evaluate("() => J.app.go('settings')"); time.sleep(0.4)
        page2.click('[data-keytest="openrouter"]'); time.sleep(1.6)
        toast2 = page2.locator("#toast").inner_text()
        check2 = page2.locator('[data-svc="openrouter"] [data-kcheck]').inner_text()
        ok("OpenRouter" in toast2 and "401" in toast2, "B1 거절 토스트에 서비스·HTTP 상태", toast2)
        ok("sk-or-" in toast2 or "sk-or-" in check2, "B1 어떤 키인지(마스크) 표시", toast2)
        ok("키 값이 올바르지 않습니다" in check2, "B1 왜 거절됐는지 카드에 표시", check2)
        ok("API key not valid" in check2, "B1 제공사 원문도 함께", check2)
        ok(chipstate(page2, "openrouter").find("st-error") >= 0, "B1 상태 바 = 거절(401)", chipstate(page2, "openrouter"))
        page2.screenshot(path=f"{OUT}/jarvis-v143-04-rejected-390.png")

        # 스튜디오에서 거절 → 복구 카드
        page2.evaluate("() => J.app.go('studio')"); time.sleep(0.5)
        page2.fill("#st-input", "안녕")
        page2.click("#st-send")
        try:
            page2.wait_for_function("() => J.studio && J.studio.busy === false", timeout=30000)
        except Exception:
            pass
        time.sleep(0.6)
        stream = page2.locator("#st-chat").inner_text()
        ok("열쇠가 거절" in stream, "B2 대화에서도 거절 이유를 보여 준다", stream[:120])
        ok(page2.locator(".keyfail-card").count() >= 1 or "다른 키로" in stream, "B2 그 자리에서 고칠 버튼", stream[:160])
        page2.screenshot(path=f"{OUT}/jarvis-v143-05-chat-keyfail-390.png")

        # ============================================================== C. 상태 바 전환
        print("\n[C] 실시간 AI 접속 상태 바")
        ctx3 = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page3 = new_page(ctx3)
        seeded(page3, settings(keys={"gemini": [{"id": "k1", "key": GKEY, "at": NOW, "label": "열쇠 1"}], "openrouter": [], "openai": [], "anthropic": []},
                               active={"gemini": "k1"}))
        page3.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); time.sleep(0.8)
        ok(chipstate(page3, "gemini").find("st-on") >= 0, "C1 접속됨 상태", chipstate(page3, "gemini"))
        ok("미연결" in bar(page3), "C1 미연결 AI도 흐리게 보인다", bar(page3))
        ov = page3.evaluate("() => { var e=document.querySelector('.aibar-inner'); return e.scrollWidth - e.clientWidth; }")
        clipped = page3.evaluate("() => Array.from(document.querySelectorAll('.ai-tx b')).filter(x=>x.scrollWidth>x.clientWidth).length")
        ok(ov <= 0, "C1 390px 가로 넘침 없음", ov)
        ok(clipped == 0, "C1 이름이 잘리지 않음", clipped)
        top = page3.evaluate("() => { var t=document.getElementById('topbar').getBoundingClientRect().height; var a=document.getElementById('aibar').getBoundingClientRect().top; return [Math.round(a), Math.round(t)]; }")
        ok(abs(top[0] - top[1]) <= 2, "C1 상단바 바로 아래에 붙어 있음", top)

        # C2: 호출 중 → 생각 중 (펄스)
        # 응답을 붙잡아 두고 '호출 중' 상태를 결정적으로 확인
        page3.evaluate("""() => {
          window.__origFetch = window.fetch;
          window.fetch = function (u, o) {
            if (String(u).indexOf('generativelanguage') !== -1) {
              return new Promise(function (res) {
                window.__release = function () {
                  res(new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }),
                    { status: 200, headers: { 'content-type': 'application/json' } }));
                };
              });
            }
            return window.__origFetch(u, o);
          };
        }""")
        page3.evaluate("() => { window.__q = J.ai.ask({messages:[{role:'user',content:'안녕'}], target:{service:'gemini', model:'gemini-2.5-flash'}}).catch(e=>'ERR'); }")
        time.sleep(0.5)
        cls_busy = chipstate(page3, "gemini")
        txt_busy = bar(page3)
        ok(cls_busy.find("st-busy") >= 0, "C2 호출 중 = 생각 중", cls_busy)
        ok("생각 중" in txt_busy, "C2 상태 바 문구도 생각 중", txt_busy)
        pulse = page3.evaluate("() => { var el=document.querySelector('.ai-chip.st-busy .ai-wrap'); if(!el) return 'none'; return getComputedStyle(el, '::after').animationName; }")
        ok(pulse and pulse != "none", "C2 펄스 애니메이션 동작", pulse)
        page3.screenshot(path=f"{OUT}/jarvis-v143-06-busy-390.png")
        page3.evaluate("() => { if (window.__release) window.__release(); }")
        page3.wait_for_function("() => J.aiIsBusy('gemini') === false", timeout=15000)
        page3.evaluate("() => { window.fetch = window.__origFetch; }")
        time.sleep(0.4)
        ok(chipstate(page3, "gemini").find("st-on") >= 0, "C2 끝나면 접속됨으로 복귀", chipstate(page3, "gemini"))

        # C3: 429 → 한도 대기 + 남은 초
        current["mode"] = "429"
        page3.evaluate("() => J.ai.test('gemini').catch(e=>0)")
        time.sleep(1.4)
        limit_txt = bar(page3)
        ok(chipstate(page3, "gemini").find("st-limit") >= 0, "C3 429 = 한도 대기", chipstate(page3, "gemini"))
        ok("한도" in limit_txt and "s" in limit_txt, "C3 남은 초 표시", limit_txt)
        s1 = page3.evaluate("() => (J.aiServiceCooldown('gemini')/1000).toFixed(0)")
        time.sleep(2.0)
        s2 = page3.evaluate("() => (J.aiServiceCooldown('gemini')/1000).toFixed(0)")
        ok(int(s2) < int(s1), "C3 남은 초가 줄어든다(실시간)", [s1, s2])
        page3.screenshot(path=f"{OUT}/jarvis-v143-07-limit-390.png")
        current["mode"] = "ok"

        # C4: 미연결 탭 → 열쇠 연결 시트
        page3.click('[data-aisvc="openai"]'); time.sleep(0.6)
        sh = page3.locator(".sheet-body").inner_text()
        ok("열쇠가 없어" in sh and "열쇠 넣기" in sh, "C4 미연결 탭 → 열쇠 넣기 안내", sh[:80])
        page3.click('[data-aikeys]'); time.sleep(0.9)
        ok(page3.evaluate("() => J.app.tab") == "settings", "C4 열쇠 넣기 → 설정 열쇠 보관함으로 이동")
        page3.screenshot(path=f"{OUT}/jarvis-v143-08-unlinked-sheet-390.png")
        page3.evaluate("() => J.closeSheet(true)")

        # ============================================================== D. 회귀
        print("\n[D] 회귀 — 실제 대화에 키가 실리고 답이 온다")
        current["seen"] = []
        page3.evaluate("() => { if (J.aiClearPressure) J.aiClearPressure(); }")
        time.sleep(0.3)
        page3.evaluate("() => J.app.go('studio')"); time.sleep(0.5)
        page3.fill("#st-input", "안녕")
        page3.click("#st-send"); time.sleep(3.0)
        chat = page3.locator("#st-chat").inner_text()
        ok("연결되었습니다" in chat, "D1 실제 답변이 온다", chat[:120])
        ok(any(GKEY in s["auth"] for s in current["seen"]), "D1 요청에 키가 실린다", current["seen"][:2])
        page3.screenshot(path=f"{OUT}/jarvis-v143-09-chat-ok-390.png")

        # E. 콘솔 에러
        print("\n[E] 콘솔 · 가로 넘침")
        ok(len(errors) == 0, "E1 콘솔 에러 0", errors[:4])
        for pg in (page, page2, page3):
            ovf = pg.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
            ok(ovf <= 0, "E2 390px 가로 넘침 0", ovf)

        b.close()
finally:
    srv.terminate()

print("\n" + ("✗ 실패 %d건:\n  - %s" % (len(fails), "\n  - ".join(fails)) if fails else "모두 통과"))
sys.exit(1 if fails else 0)
