#!/usr/bin/env python3
"""알파 에이전트 v1.6.1 — 실제 Chromium E2E

검증
  A. 어벤져스 로고 — 상단 마크·코어 오브·PWA 아이콘 200 · 테마 라이트/다크
  B. 다중 해상도 — 320 / 390 / 1280 가로 넘침 0 · 하단 탭 겹침 0 · 터치 영역
  C. 음성 — 마이크 패널 · 실시간 파형 · 한국어 보정 · 자동 전송
  D. 목소리 — 한국어 보이스 목록 · 선택 저장 · 속도/음높이 · 미리 듣기
  E. 전화 수신 안내 · 워치 리모컨 — 설정 토글 · 네이티브 브리지 · 전화 기록 · 워치 지시
  F. 구형 브라우저 시뮬레이션 — 최신 API 제거·저장소 차단에서도 오류 0
  G. /watch/ 원형 리모컨 — 320·390 원형 UI · 콘솔 오류 0
  H. 스크린샷 downloads/alpha-v161-*.png
실행: LD_LIBRARY_PATH=/workspace/work/libs/extract/usr/lib/x86_64-linux-gnu python3 tools/browser-e2e-v161.py
"""
import json, os, re, subprocess, sys, time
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

GKEY = "AIzaSyE2Ev161alpha0000000000000000000"
NOW = int(time.time() * 1000)
CORS = {"access-control-allow-origin": "*", "access-control-allow-headers": "*",
        "access-control-allow-methods": "POST, GET, OPTIONS",
        "access-control-expose-headers": "retry-after, x-ratelimit-reset"}
ANSWER = "**오늘 할 일 3개**\n1. 보험료 납입일 확인 — 5분\n2. 여수 숙소 비교 — 15분\n3. 카드값 정리 — 20분"
FINAL = "## 여수 가족여행 2박 3일\n1. 1일차 — 여수 도착, 야경\n2. 2일차 — 오동도\n3. 3일차 — 귀가"

def settings(extra=None):
    s = {"auto": True, "mode": "free", "paidAI": "claude", "theme": "light", "font": "normal", "kakao": False,
         "speak": False, "speechRate": 1.0, "trial": False, "trialNoticeSeen": False, "seenIntro": True,
         "models": {"gemini": {"fast": "gemini-2.5-flash", "strong": "gemini-2.5-pro"},
                    "openrouter": {"fast": "google/gemma-4-31b-it:free", "strong": "x"},
                    "openai": {"fast": "gpt-5-mini", "strong": "gpt-5.2"},
                    "anthropic": {"fast": "claude-haiku-4.5", "strong": "claude-sonnet-5"},
                    "local": {"fast": "hermes3", "strong": "hermes3"}},
         "keys": {"gemini": [{"id": "k1", "key": GKEY, "at": NOW, "label": "E2E"}],
                  "openrouter": [], "openai": [], "anthropic": []},
         "activeKey": {"gemini": "k1"}, "keyStatus": {}, "limits": {},
         "local": {"base": "", "key": "magpie", "model": "hermes3"}, "lastMode": "auto",
         "voice": {"on": False, "rate": 1.0, "pitch": 1.0, "voiceURI": "", "stt": "auto",
                   "autoSend": True, "correct": True, "lang": "ko-KR"},
         "callAnnounce": False, "watchRemote": False}
    if extra: s.update(extra)
    return s

STUB_VOICE = r"""
(function(){
  var voices = [
    {voiceURI:'ko-f1', name:'Yuna (여성)', lang:'ko-KR', localService:true},
    {voiceURI:'ko-m1', name:'Minsu (남성)', lang:'ko-KR', localService:true},
    {voiceURI:'ko-o1', name:'Google 한국의 (온라인)', lang:'ko-KR', localService:false},
    {voiceURI:'en-1', name:'Samantha', lang:'en-US', localService:true}
  ];
  window.__spoken = [];
  var synth = {
    getVoices: function(){ return voices; },
    speak: function(u){
      window.__spoken.push({text:u.text, rate:u.rate, pitch:u.pitch, voice:(u.voice&&u.voice.voiceURI)||''});
      setTimeout(function(){ if (u.onend) u.onend(); }, 5);
    },
    cancel: function(){},
    pause: function(){}, resume: function(){},
    onvoiceschanged: null
  };
  try { Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true }); } catch(e) { window.speechSynthesis = synth; }
  /* 실제 SpeechSynthesisUtterance 는 voice 에 엄격한 타입을 요구하므로 스텁으로 바꿉니다 */
  window.SpeechSynthesisUtterance = function(t){ this.text = t; this.rate = 1; this.pitch = 1; this.voice = null; this.onend = null; };
  /* 음성 인식 스텁 — 실제 마이크 없이 같은 흐름을 검증 */
  function FakeSR(){ window.__sr = this; }
  FakeSR.prototype.start = function(){
    var self = this;
    setTimeout(function(){ if (self.onstart) self.onstart(); }, 20);
    setTimeout(function(){
      var r = [{transcript:'알바 오늘'}]; r.isFinal = false;
      if (self.onresult) self.onresult({ resultIndex: 0, results: [r] });
    }, 60);
    setTimeout(function(){
      var f = [{transcript:'알바 오늘 할일 정리해줘'}]; f.isFinal = true;
      if (self.onresult) self.onresult({ resultIndex: 0, results: [f] });
      if (self.onend) self.onend();
    }, 160);
  };
  FakeSR.prototype.stop = function(){ if (this.onend) this.onend(); };
  FakeSR.prototype.abort = function(){ if (this.onend) this.onend(); };
  window.SpeechRecognition = FakeSR;
  window.webkitSpeechRecognition = FakeSR;
})();
"""

BRIDGE_STUB = r"""
(function(){
  window.__bridge = {calls: [], watch: [], speechRate: 1.0, speak: []};
  function rec(name){ return function(){ var a = Array.prototype.slice.call(arguments); window.__bridge.calls.push([name, a]); }; }
  window.AndroidBridge = {
    isApp: true, appVersion: function(){ return '1.6.1'; },
    saveVault: function(){}, loadVault: function(){ return ''; },
    speak: function(t){ window.__bridge.speak.push(t); },
    stopSpeaking: function(){},
    setSpeechRate: function(r){ window.__bridge.speechRate = r; },
    startVoice: function(){ window.__bridge.calls.push(['startVoice', []]); },
    startListening: function(){ window.__bridge.calls.push(['startListening', []]); },
    setCallAnnounce: rec('setCallAnnounce'),
    getCallState: function(){ return JSON.stringify({enabled:true, phone:true, callLog:true, contacts:true, notify:true, watch:true}); },
    testCallAnnounce: rec('testCallAnnounce'),
    setWatchRemote: rec('setWatchRemote'),
    showWatchRemote: rec('showWatchRemote'),
    replyWatch: function(t){ window.__bridge.watch.push(t); },
    setTheme: function(){}, openExternal: function(){}, getPendingShare: function(){ return ''; }
  };
})();
"""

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

AUDIO = []

def api(route, request):
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers=CORS, body="")
    try:
        j = json.loads(request.post_data or "{}")
        parts = [p for c in j.get("contents", []) for p in c.get("parts", [])]
        audio = [p for p in parts if "inline_data" in p]
        if audio:
            AUDIO.append({"mime": audio[0]["inline_data"].get("mime_type"),
                          "len": len(audio[0]["inline_data"].get("data") or "")})
    except Exception:
        pass
    if "generateContent" in (request.url or ""):
        return route.fulfill(status=200, headers=dict(CORS, **{"content-type": "application/json"}),
                             body=json.dumps({"candidates": [{"content": {"parts": [{"text": "알바 오늘 할일 정리해줘"}]}}]}, ensure_ascii=False))
    return route.fulfill(status=200, headers=dict(CORS, **{"content-type": "application/json"}),
                         body=json.dumps({"choices": [{"message": {"content": ANSWER}}]}, ensure_ascii=False))

def new_page(ctx, bridge=False, voice=True, old=False, block=False):
    page = ctx.new_page()
    page.route("**/*googleapis.com/**", api)
    page.route("**/openrouter.ai/**", api)
    page.route("**/api.openai.com/**", api)
    page.route("**/api.anthropic.com/**", api)
    page.route("https://api.github.com/**", lambda r: r.fulfill(status=200, content_type="application/json",
               headers=CORS, body=json.dumps({"total_count": 0, "items": []})))
    if bridge: page.add_init_script(BRIDGE_STUB)
    if voice: page.add_init_script(STUB_VOICE)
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
        b = p.chromium.launch(args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])

        # ================================================== A. 로고 · 홈
        print("\n[A] 어벤져스 로고 · 마중 홈")
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page = new_page(ctx)
        seed(page, settings())
        page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
        time.sleep(0.9)
        ok(page.title().startswith("알파 에이전트"), "브라우저 타이틀", page.title())
        mark = page.evaluate("() => { const i = document.querySelector('.brand-mark img'); return i ? i.naturalWidth : 0; }")
        ok(mark > 0, "상단 로고 = 어벤져스 마크 이미지", mark)
        orb = page.evaluate("() => { const i = document.querySelector('.kc-sphere img'); return i ? i.naturalWidth : 0; }")
        ok(orb >= 192, "마중 홈 코어 = 로고 오브(192px)", orb)
        ok(page.locator(".kc-ring-svg .kc-arc").count() == 1, "코어에 에메랄드 에너지 링")
        anim = page.evaluate("() => getComputedStyle(document.querySelector('.kc-arc')).animationName")
        ok("koreSpin" in anim, "링이 천천히 회전", anim)
        breathe = page.evaluate("() => getComputedStyle(document.querySelector('.kc-sphere')).animationName")
        ok("koreBreath" in breathe, "오브가 숨 쉬듯 움직임", breathe)
        for src in ["icons/icon-512.png", "icons/icon-192.png", "icons/icon-maskable-512.png",
                    "icons/favicon-64.png", "icons/brand-mark-96.png", "icons/brand-orb-192.png", "icons/icon.svg"]:
            r = page.request.get(f"http://127.0.0.1:{PORT}/{src}")
            ok(r.status == 200 and len(r.body()) > 500, f"{src} 로드(200, {len(r.body())}B)", r.status)
        ok(page.locator("#screen-home").is_visible(), "첫 화면 마중 홈 유지")
        ok(overflow(page), "390px 가로 넘침 없음")
        shot(page, "alpha-v161-01-home-390.png")

        # 다크 모드
        page.evaluate("() => { J.ST.settings.theme='dark'; J.saveSettings(); J.app.applyTheme(); }")
        time.sleep(0.4)
        ok(page.evaluate("() => document.documentElement.getAttribute('data-theme')") == "dark", "다크 모드 전환")
        ok(overflow(page), "다크 390px 가로 넘침 없음")
        shot(page, "alpha-v161-02-home-dark-390.png")
        page.evaluate("() => { J.ST.settings.theme='light'; J.saveSettings(); J.app.applyTheme(); }")

        # ================================================== D. 목소리 설정
        print("\n[D] 목소리 선택 · 속도 · 미리 듣기")
        page.click("#kore-voice")
        page.wait_for_selector("#vx-ov, .sheet", timeout=4000)
        time.sleep(0.4)
        voices = page.locator("[data-vuri]")
        ok(voices.count() == 3, "한국어 목소리만 3개 (en 제외)", voices.count())
        labels = page.locator("[data-vuri] .vn").all_inner_texts()
        ok(any("여성" in x for x in labels) and any("남성" in x for x in labels), "여성/남성 구분 표시", labels)
        page.locator("[data-vuri]").nth(1).click()
        time.sleep(0.3)
        vuri = page.evaluate("() => J.ST.settings.voice.voiceURI")
        ok(vuri == "ko-m1", "목소리 선택 저장", vuri)
        page.click("#vx-preview")
        time.sleep(0.5)
        spoken = page.evaluate("() => window.__spoken.slice(-1)[0]")
        ok(spoken and spoken["voice"] == "ko-m1", "미리 듣기가 고른 목소리로", spoken)
        ok(spoken and "알파" in spoken["text"], "미리 듣기 문장", spoken["text"] if spoken else "")
        page.evaluate("() => { const r = document.getElementById('vx-rate'); r.value='1.3'; r.dispatchEvent(new Event('input')); }")
        time.sleep(0.2)
        ok(abs(page.evaluate("() => J.ST.settings.voice.rate") - 1.3) < 0.001, "속도 1.3x 저장")
        page.evaluate("() => { const r = document.getElementById('vx-pitch'); r.value='1.1'; r.dispatchEvent(new Event('input')); }")
        ok(abs(page.evaluate("() => J.ST.settings.voice.pitch") - 1.1) < 0.001, "음높이 1.1 저장")
        page.click("#vx-stt [data-stt='ai']")
        time.sleep(0.2)
        ok(page.evaluate("() => J.ST.settings.voice.stt") == "ai", "듣기 방식 '고정밀' 저장")
        page.click("#vx-stt [data-stt='fast']")
        page.click("#vx-on")
        time.sleep(0.2)
        ok(page.evaluate("() => J.ST.settings.voice.on") is True, "읽어주기 켜기")
        shot(page, "alpha-v161-03-voice-sheet-390.png")
        page.evaluate("() => J.closeSheet(true)")
        time.sleep(0.4)

        # ================================================== C. 음성 지시
        print("\n[C] 음성 지시 — 파형 · 한국어 보정 · 확인 후 전송")
        page.evaluate("() => { J.ST.settings.voice.autoSend = false; J.saveSettings(); }")
        page.click("#kore-mic")
        page.wait_for_selector("#vx-ov:not([hidden])", timeout=4000)
        ok(page.locator("#vx-wave span").count() == 7, "실시간 파형 7개 막대")
        page.wait_for_function("() => document.querySelector('#vx-ta').value.length > 4", timeout=5000)
        time.sleep(0.5)
        val = page.evaluate("() => document.querySelector('#vx-ta').value")
        ok(val == "알파 오늘 할 일 정리해줘", "한국어 명령 보정 적용", val)
        shot(page, "alpha-v161-04-voice-listening-390.png")
        page.click("#vx-send")
        page.wait_for_function("() => document.querySelectorAll('#kore-flow .kmsg.user').length === 1", timeout=8000)
        time.sleep(0.3)
        user_txt = page.locator("#kore-flow .kmsg.user .kbubble").inner_text()
        ok("알파 오늘 할 일 정리해줘" in user_txt, "보정된 문장으로 전송", user_txt)
        page.wait_for_function("() => document.querySelectorAll('#kore-flow .kmsg.kore .ktext').length > 0", timeout=15000)
        ok("오늘 할 일 3개" in page.locator("#kore-flow .kmsg.kore .ktext").last.inner_text(), "답변이 홈에 도착")
        shot(page, "alpha-v161-05-voice-answer-390.png")

        # ================================================== C2. 고정밀 AI 인식
        print("\n[C2] 고정밀 AI 인식 — 녹음 → Gemini 오디오 받아쓰기")
        ctx_ai = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                               locale="ko-KR", permissions=["microphone"])
        pgai = new_page(ctx_ai)
        seed(pgai, settings({"voice": {"on": False, "rate": 1.0, "pitch": 1.0, "voiceURI": "",
                                       "stt": "ai", "autoSend": False, "correct": True, "lang": "ko-KR"}}))
        pgai.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
        time.sleep(0.9)
        pgai.click("#kore-mic")
        pgai.wait_for_selector("#vx-ov:not([hidden])", timeout=5000)
        time.sleep(0.5)
        ok("고정밀" in pgai.locator("#vx-mode").inner_text(), "고정밀 AI 인식 모드 표시", pgai.locator("#vx-mode").inner_text())
        time.sleep(1.2)
        ok("녹음" in pgai.locator("#vx-status").inner_text(), "마이크 녹음 중 안내", pgai.locator("#vx-status").inner_text())
        AUDIO.clear()
        pgai.click("#vx-send")
        pgai.wait_for_function("() => document.querySelector('#vx-ta') && document.querySelector('#vx-ta').value.length > 2", timeout=20000)
        time.sleep(0.4)
        ok(len(AUDIO) == 1 and AUDIO[0]["mime"] == "audio/wav" and AUDIO[0]["len"] > 8000,
           "녹음을 WAV 로 Gemini 오디오에 전송", AUDIO)
        ai_text = pgai.evaluate("() => document.querySelector('#vx-ta').value")
        ok(ai_text == "알파 오늘 할 일 정리해줘", "AI 받아쓰기 + 한국어 보정", ai_text)
        ok(pgai.locator("#vx-ov").is_hidden(), "받아쓰기 후 패널 닫힘")
        shot(pgai, "alpha-v161-13-voice-ai-mode-390.png")
        ctx_ai.close()

        # ================================================== B. 다중 해상도
        print("\n[B] 320 · 390 · 1280 레이아웃")
        for w, h in [(320, 640), (390, 844), (1280, 900)]:
            ctx2 = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, locale="ko-KR")
            pg = new_page(ctx2)
            seed(pg, settings())
            pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
            time.sleep(0.7)
            ok(overflow(pg), f"{w}px 가로 넘침 0", pg.evaluate("() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]"))
            boxes = tab_boxes(pg)
            overlap = any(boxes[i]["x"] + boxes[i]["width"] > boxes[i + 1]["x"] + 0.8 for i in range(len(boxes) - 1))
            ok(len(boxes) == 6 and not overlap, f"{w}px 하단 탭 6개 겹침 0", boxes)
            ok(all(bx["x"] >= -0.5 and bx["x"] + bx["width"] <= w + 0.5 for bx in boxes), f"{w}px 탭이 화면 안", [round(bx['x']) for bx in boxes])
            sizes = pg.evaluate("""() => {
              const sel = ['#kore-mic', '#kore-voice', '#kore-send', '#kore-cam', '#btn-theme'];
              return sel.map(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [s, Math.round(r.width), Math.round(r.height)]; });
            }""")
            ok(all(s and s[1] >= 38 and s[2] >= 38 for s in sizes), f"{w}px 터치 영역 충분", sizes)
            shot(pg, f"alpha-v161-06-layout-{w}.png")
            if w == 320:
                pg.click("#tabbar .tabbtn[data-tab='talk']")
                time.sleep(0.4)
                ok(overflow(pg), "320px AI TALK 넘침 0")
            if w == 1280:
                ok(pg.evaluate("() => document.querySelector('.app').getBoundingClientRect().width") <= 800, "PC에서 본문 폭 제한")
            ctx2.close()

        # ================================================== E. 전화 · 워치 (브라우저)
        print("\n[E] 전화 수신 안내 · 워치 리모컨")
        page.evaluate("() => { J.app.go('settings'); }")
        time.sleep(0.6)
        ok(page.locator("#sw-call").count() == 1, "설정에 발신자 음성 안내 토글")
        ok(page.locator("#sw-watch").count() == 1, "설정에 워치 리모컨 토글")
        ok(page.locator("#set-voice").count() == 1, "설정에 음성 설정 진입점")
        page.click("#sw-call")
        time.sleep(0.3)
        ok(page.evaluate("() => J.ST.settings.callAnnounce") is False, "브라우저에서는 켜지 않고 안내", page.locator("#toast").inner_text())
        page.click("#set-watch-guide")
        time.sleep(0.4)
        ok(page.locator(".wt-step").count() == 5, "워치 연결 안내 5단계")
        shot(page, "alpha-v161-07-settings-voice-390.png")
        page.evaluate("() => J.closeSheet(true)")
        time.sleep(0.3)

        # ================================================== E2. 네이티브 브리지
        print("\n[E2] APK 브리지 — 전화 안내 · 워치 지시 · 결과 회신")
        ctx3 = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        pg2 = new_page(ctx3, bridge=True)
        seed(pg2, settings())
        pg2.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
        time.sleep(0.8)
        pg2.evaluate("() => J.app.go('settings')")
        time.sleep(0.5)
        pg2.click("#sw-call")
        time.sleep(0.3)
        calls = pg2.evaluate("() => window.__bridge.calls")
        ok(["setCallAnnounce", [True]] in calls, "APK: 전화 안내 켜기 브리지 호출", calls)
        ok(pg2.evaluate("() => J.ST.settings.callAnnounce") is True, "설정 저장")
        pg2.click("#sw-watch")
        time.sleep(0.3)
        calls = pg2.evaluate("() => window.__bridge.calls")
        ok(["setWatchRemote", [True]] in calls, "APK: 워치 리모컨 켜기 브리지 호출", calls)
        pg2.click("#set-call-test")
        time.sleep(0.3)
        ok(any(c[0] == "testCallAnnounce" for c in pg2.evaluate("() => window.__bridge.calls")), "테스트 안내 브리지")

        # 워치에서 온 지시 → 알파 처리 → 결과 회신
        pg2.evaluate("() => window.__alphaRemote({text:'알바 오늘 할일 정리해줘'})")
        pg2.wait_for_function("() => window.__bridge.watch.length > 0", timeout=20000)
        time.sleep(0.4)
        replied = pg2.evaluate("() => window.__bridge.watch")
        ok(len(replied) >= 1 and "오늘 할 일 3개" in replied[-1], "워치 결과 회신(답변 본문)", replied)
        ok(pg2.locator("#kore-flow .kmsg.user .kbubble").last.inner_text().find("알파") >= 0, "워치 지시도 한국어 보정")

        # 전화 기록
        pg2.evaluate("""() => window.__alphaCallEvent(JSON.stringify([
            {type:'call', name:'김철수', number:'010-****-1234', text:'김철수님에게 전화가 왔습니다.', at: Date.now()}
        ]))""")
        time.sleep(0.3)
        recs = pg2.evaluate("() => (J.ST.history||[]).filter(r => r.kind === 'call')")
        ok(len(recs) == 1 and "김철수" in recs[0]["title"], "전화 기록이 앱에 남음", recs)
        shot(pg2, "alpha-v161-08-native-call-watch-390.png")
        ctx3.close()

        # ================================================== F. 구형 브라우저
        print("\n[F] 구형 브라우저 · 저장소 차단에서도 살아남기")
        ctx4 = b.new_context(viewport={"width": 360, "height": 720}, locale="ko-KR")
        pg3 = new_page(ctx4, old=True)
        seed(pg3, settings())
        pg3.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
        time.sleep(0.9)
        ok(pg3.evaluate("() => !!J.compat"), "compat 로드")
        ok(pg3.evaluate("() => J.compat.features().abort") is True, "AbortController 폴리필 동작")
        ok(pg3.evaluate("() => typeof Object.hasOwn === 'function'") is True, "Object.hasOwn 폴리필")
        ok(pg3.evaluate("() => typeof [].at === 'function'") is True, "Array.at 폴리필")
        ok(pg3.evaluate("() => typeof J.compat.uuid() === 'string'"), "uuid 폴백")
        ok(pg3.evaluate("() => document.querySelectorAll('#screen-home').length === 1"), "홈이 그려짐")
        ok(overflow(pg3), "구형 브라우저 360px 넘침 0")
        shot(pg3, "alpha-v161-09-old-browser-360.png")
        ctx4.close()

        ctx5 = b.new_context(viewport={"width": 390, "height": 844}, locale="ko-KR")
        pg4 = new_page(ctx5, block=True)
        pg4.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
        time.sleep(0.8)
        ok(pg4.evaluate("() => J.compat.storageMode()") == "memory", "저장 차단 시 메모리 모드")
        ok(pg4.locator("#screen-home").is_visible(), "저장이 막혀도 앱이 열림")
        ctx5.close()

        # ================================================== G. 워치 웹
        print("\n[G] /watch/ 원형 리모컨")
        for w in (320, 390):
            ctx6 = b.new_context(viewport={"width": w, "height": w}, device_scale_factor=2, locale="ko-KR")
            pw = new_page(ctx6, voice=False)
            pw.goto(f"http://127.0.0.1:{PORT}/watch/index.html", wait_until="networkidle")
            time.sleep(0.6)
            ok(pw.locator("#mic").is_visible(), f"워치 {w}px — 큰 마이크 버튼")
            ok(pw.locator("[data-q]").count() == 4, f"워치 {w}px — 빠른 지시 4개")
            shape = pw.evaluate("() => { const r = document.getElementById('watch').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }")
            ok(abs(shape[0] - shape[1]) <= 1, f"워치 {w}px — 원형(정사각) 화면", shape)
            ok(overflow(pw), f"워치 {w}px — 가로 넘침 0")
            pw.locator("#gear").dispatch_event("click")
            time.sleep(0.3)
            ok(pw.locator("#sheet").is_visible(), f"워치 {w}px — 설정 시트")
            pw.fill("#key", "AIzaTESTKEY123456")
            pw.fill("#bridge", "http://192.168.0.10:8787/ask")
            pw.click("#save")
            time.sleep(0.3)
            ok(pw.evaluate("() => localStorage.getItem('alphaWatch.key')") == "AIzaTESTKEY123456", f"워치 {w}px — 열쇠 저장")
            pw.evaluate("() => { localStorage.removeItem('alphaWatch.key'); localStorage.removeItem('alphaWatch.bridge'); }")
            pw.locator("[data-q]").nth(1).dispatch_event("click")
            time.sleep(1.0)
            try:
                pw.wait_for_function("() => document.getElementById('title').textContent.indexOf('연결') >= 0", timeout=5000)
            except Exception:
                pass
            ok("연결" in pw.locator("#title").inner_text(), f"워치 {w}px — 연결 없으면 안내", pw.locator("#title").inner_text())
            shot(pw, f"alpha-v161-10-watch-{w}.png")
            ctx6.close()

        # ================================================== H. 콘솔
        print("\n[H] 콘솔 오류")
        ok(len(errors) == 0, "콘솔/페이지 오류 0", errors[:4])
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
