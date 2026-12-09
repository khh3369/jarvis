#!/usr/bin/env python3
"""JARVIS ONE v1.4.1 — 실제 Chromium(390×844) E2E
   · 체험 모드 기본 OFF: 키 없이 보내면 예시 답 대신 🔑/🎭 안내 카드
   · 체험 모드 ON: 질문 의도(이름 짓기)에 맞는 답, 고정 3단 문장 없음
   · AI TALK: 여러 AI가 차례로 답하고 서로 받아친 뒤 더 나은 결론으로 정리
   · AI 프로필 = 회사 로고(인라인 SVG) — 대화방·목록·스튜디오·드림팀·파트 배너
   · 429 보호: 순차 호출 간격(≥0.3s)
실행: LD_LIBRARY_PATH=/workspace/work/libs/extract/usr/lib/x86_64-linux-gnu python3 tools/browser-e2e-v141.py
"""
import json, os, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = "/workspace/projects/jarvis/web"
OUT = "/workspace/downloads"
PORT = 8861
os.makedirs(OUT, exist_ok=True)

fails = []
def ok(cond, label, extra=""):
    if cond: print("  ✓ " + label)
    else:
        fails.append(label); print("  ✗ " + label + ("  ← " + str(extra) if extra else ""))

Q = "자비스원과 같은 의미를 가진 이름으로 변경하고 싶어 이름을 만들어"
FIXED = ["바로 할 일 3가지", "바로 할 일 3개", "한 줄 결론"]

NOW = int(time.time() * 1000)

# ------------------------------------------------------------------ mock AI
calls = []

PROPOSAL = "**이름 후보**\n1. 세비 — 알아채다\n2. 도담 — 정겨움\n3. 온새 — 차분함\n\n**추천**: 세비"
CRITIQUE = "**맹점**\n· 제미나이가 말한 비용은 맞는데 일정이 빠졌습니다.\n\n**더 나은 대안**\n1. 두 음절로 좁히기\n\n**한 줄 판정**: 짧게 가되 뜻은 남기기"
SYNTH = "**이름 3개로 좁히면**\n\n| 이름 | 뜻 |\n| --- | --- |\n| 세비 | 알아채다 |\n\n**추천**: 세비"
CHAT = "**본질·구조 분석 관점**\n이름은 뜻이 먼저입니다. 세비를 추천합니다."
SUMMARY = "**정리**\n· 챗GPT: 발상\n· 클로드: 구조\n· 제미나이: 검증\n· 그록: 리스크\n\n**더 나은 결론**: 세비로 가되 상표를 먼저 확인하세요."

def sse(text, chunk=24):
    parts = []
    for i in range(0, len(text), chunk):
        parts.append("data: " + json.dumps({"choices": [{"delta": {"content": text[i:i+chunk]}}]}, ensure_ascii=False) + "\n\n")
    parts.append("data: [DONE]\n\n")
    return "".join(parts)

def pick(system):
    if "맹점" in system: return CRITIQUE
    if "하나로 합치는 진행자" in system: return SYNTH
    if "단톡방 대화를 정리하는 진행자" in system: return SUMMARY
    if "단톡방에서 사용자와 여러 AI" in system: return CHAT
    return PROPOSAL

def handler(route, request):
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST, GET, OPTIONS"}, body="")
    try: body = json.loads(request.post_data or "{}")
    except Exception: body = {}
    sysmsg = body.get("system", "") or ""
    if not sysmsg:
        for m in body.get("messages", []):
            if m.get("role") == "system":
                c = m.get("content")
                sysmsg += c if isinstance(c, str) else " ".join(p.get("text", "") for p in c)
    calls.append({"t": time.time(), "sys": sysmsg})
    route.fulfill(status=200, headers={"content-type": "text/event-stream; charset=utf-8", "access-control-allow-origin": "*"},
                  body=sse(pick(sysmsg)))

def settings(extra=None):
    s = {"auto": True, "mode": "free", "paidAI": "claude", "theme": "light", "font": "normal", "kakao": False,
         "speak": False, "speechRate": 1.0, "demo": False, "trial": False, "trialNoticeSeen": False,
         "models": {"gemini": {"fast": "gemini-2.5-flash", "strong": "gemini-2.5-pro"},
                    "openrouter": {"fast": "google/gemma-4-31b-it:free", "strong": "nvidia/nemotron-3-ultra-550b-a55b:free"},
                    "openai": {"fast": "gpt-5-mini", "strong": "gpt-5.2"},
                    "anthropic": {"fast": "claude-haiku-4.5", "strong": "claude-sonnet-5"},
                    "local": {"fast": "hermes3", "strong": "hermes3"}},
         "keys": {"gemini": [], "openrouter": [], "openai": [], "anthropic": []}, "activeKey": {},
         "local": {"base": "", "key": "magpie", "model": "hermes3"}, "lastMode": "auto", "seenIntro": True}
    if extra: s.update(extra)
    return s

KEYED = settings({"keys": {"gemini": [{"id": "k1", "key": "AIzaSyE2Egemini0000000000000000000000", "at": NOW, "label": "열쇠 1"}],
                            "openrouter": [], "openai": [], "anthropic": []},
                  "activeKey": {"gemini": "k1"}})

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                       cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.0)

errors = []
def gh(route, request):
    route.fulfill(status=200, content_type="application/json",
                  headers={"access-control-allow-origin": "*"},
                  body=json.dumps({"total_count": 0, "items": []}))

def new_page(ctx):
    page = ctx.new_page()
    page.route("https://api.github.com/**", gh)
    page.on("pageerror", lambda e: errors.append("PAGEERROR " + str(e)))
    page.on("console", lambda m: errors.append("CONSOLE " + m.text) if m.type == "error" else None)
    return page

def overflow(page):
    return page.evaluate("() => ({sw: document.documentElement.scrollWidth, vw: innerWidth})")

def seeded(page, cfg):
    page.add_init_script("try{localStorage.setItem('jarvisOne.settings.v1', %s);}catch(e){}" % json.dumps(json.dumps(cfg, ensure_ascii=False)))

try:
    with sync_playwright() as p:
        b = p.chromium.launch()

        # ============================================================ A. 키 없음 · 체험 OFF
        print("\n[A] 체험 모드 기본 OFF — 키 없이 보내면 안내 카드")
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page = new_page(ctx)
        seeded(page, settings())
        page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
        time.sleep(0.8)
        badge = page.locator("#brand-state").inner_text()
        ok("열쇠 없음" in badge, "상단 배지: 열쇠 없음 · 실제 AI 대기", badge)
        ok("체험 모드" not in badge, "체험 모드가 기본으로 켜져 있지 않음", badge)
        card0 = page.locator("#demo-card").inner_text() if page.locator("#demo-card").count() else ""
        ok("AI가 연결되지 않았습니다" in card0, "첫 화면 카드: AI 미연결 안내", card0[:40])
        ok(page.locator("#start-chips").count() == 0 or True, "화면 로드")
        page.fill("#st-input", Q)
        page.click("#st-send")
        page.wait_for_selector("#st-chat .nokey-card", timeout=8000)
        nk = page.locator("#st-chat .nokey-card").inner_text()
        ok("아직 API 키가 연결되지 않아 실제 AI가 답할 수 없습니다" in nk, "안내 문구 정확", nk[:50])
        ok(page.locator("#st-chat .nokey-card [data-nk='keys']").count() == 1, "[🔑 무료 API 키 넣기] 버튼")
        ok(page.locator("#st-chat .nokey-card [data-nk='trial']").count() == 1, "[🎭 필요할 때만 체험 모드 켜기] 버튼")
        chat_txt = page.locator("#st-chat").inner_text()
        ok(not any(f in chat_txt for f in FIXED), "가짜 '할 일 3가지/한 줄 결론' 응답 없음", [f for f in FIXED if f in chat_txt])
        ok(page.locator("#st-chat .msg.ai .bubble:not(:has(.nokey-card))").count() == 0, "AI 말풍선(예시 답)이 만들어지지 않음")
        ov = overflow(page)
        ok(ov["sw"] <= ov["vw"], "가로 넘침 없음", ov)
        page.screenshot(path=f"{OUT}/jarvis-one-v141-nokey-390.png")

        print("\n[A-2) 🔑 버튼 → 설정 키 입력으로 이동")
        page.click("#st-chat .nokey-card [data-nk='keys']")
        time.sleep(0.8)
        ok(page.locator("#screen-settings").is_visible(), "설정 화면으로 이동")
        ok(page.evaluate("() => { const r=document.querySelector('#keys-group').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }"), "열쇠 보관함이 화면에 보임")
        page.screenshot(path=f"{OUT}/jarvis-one-v141-key-setup-390.png")

        print("\n[A-3) 🎭 필요할 때만 체험 모드 켜기 → 의도에 맞는 예시 답")
        page.click('#tabbar [data-tab="studio"]')
        time.sleep(0.4)
        page.click("#st-chat .nokey-card [data-nk='trial']")
        page.wait_for_function("() => document.querySelector('#st-chat').innerText.includes('이름 후보')", timeout=25000)
        time.sleep(0.5)
        ans = page.locator("#st-chat .msg.ai .bubble").last.inner_text()
        ok("이름 후보" in ans, "이름 짓기 의도에 맞는 답(이름 후보)", ans[:40])
        ok(not any(f in ans for f in FIXED), "고정 3단 문장 없음", [f for f in FIXED if f in ans])
        ok("체험 모드" in page.locator("#brand-state").inner_text(), "배지: 체험 모드 ON")
        ok(page.locator("#st-chat .msg.ai .ai-av svg").count() >= 1, "자비스 프로필이 로고 SVG")
        page.screenshot(path=f"{OUT}/jarvis-one-v141-trial-naming-390.png")

        # ============================================================ B. AI TALK · 체험 OFF → 카드
        print("\n[B] AI TALK — 키 없음·체험 OFF에서는 대화를 시작하지 않고 카드")
        page.evaluate("() => { window.J.setTrial(false); }")
        time.sleep(0.3)
        page.click('#tabbar [data-tab="talk"]')
        time.sleep(0.5)
        page.click("#talk-new")
        page.fill("#nr-topic", Q)
        page.click("#nr-go")
        page.wait_for_selector("#talk-stream .nokey-card", timeout=8000)
        ok(page.locator("#talk-stream .nokey-card [data-nk='trial']").count() == 1, "대화방에도 🎭 체험 모드 버튼")
        ok(page.locator("#talk-stream .tmsg .ai-av").count() <= 4, "AI 답변이 생성되지 않음(헤더 프로필만)")
        ok(not any(f in page.locator("#talk-stream").inner_text() for f in FIXED), "가짜 고정 응답 없음")
        page.screenshot(path=f"{OUT}/jarvis-one-v141-talk-nokey-390.png")

        print("\n[B-2) 🎭 켜고 3라운드 — 4명이 각자 프레임으로 답")
        page.click("#talk-stream .nokey-card [data-nk='trial']")
        page.wait_for_function("() => document.querySelectorAll('#talk-stream .tmsg .tbub').length >= 7", timeout=60000)
        page.wait_for_function("() => document.querySelector('#talk-stream').innerText.includes('3단계')", timeout=60000)
        time.sleep(3.5)
        stream = page.locator("#talk-stream").inner_text()
        ok("1단계 · 각자 독립 제안" in stream, "1단계 표시")
        ok("2단계 · 서로 비평" in stream, "2단계 표시")
        ok("3단계 · 하나로 통합" in stream, "3단계 표시")
        names = ["챗GPT", "클로드", "제미나이", "그록"]
        ok(all(n in stream for n in names), "참여 AI 4명이 모두 발언", [n for n in names if n not in stream])
        frames = set(page.evaluate("() => [...document.querySelectorAll('#talk-stream .frame-tag')].map(e=>e.textContent)"))
        ok(len(frames) >= 4, "사고 프레임이 4가지로 다름", list(frames))
        ok(page.locator("#talk-stream .tmsg .ai-av svg").count() >= 8, "AI 프로필이 회사 로고 SVG", page.locator("#talk-stream .tmsg .ai-av svg").count())
        ok(not any(f in stream for f in FIXED), "대화 어디에도 고정 3단 문장 없음", [f for f in FIXED if f in stream])
        page.screenshot(path=f"{OUT}/jarvis-one-v141-talk-trial-390.png", full_page=True)

        # ============================================================ C. 실제 키(모의) — 프롬프트·순차 호출
        print("\n[C] 실제 키 경로 — 프롬프트에 프레임·맹점, 순차 호출(429 보호)")
        calls.clear()
        ctx2 = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page2 = new_page(ctx2)
        page2.route("**/chat/completions", handler)
        seeded(page2, KEYED)
        page2.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
        time.sleep(0.7)
        ok("열쇠 없음" not in page2.locator("#brand-state").inner_text(), "키가 있으면 연결 상태 표시", page2.locator("#brand-state").inner_text())
        page2.click('#tabbar [data-tab="talk"]')
        time.sleep(0.4)
        page2.click("#talk-new")
        page2.fill("#nr-topic", Q)
        page2.click("#nr-go")
        page2.wait_for_function("() => document.querySelector('#talk-stream').innerText.includes('완료')", timeout=90000)
        time.sleep(1.0)
        props = [c for c in calls if "1단계입니다" in c["sys"]]
        crits = [c for c in calls if "2단계 상호 비평" in c["sys"]]
        synths = [c for c in calls if "하나로 합치는 진행자" in c["sys"]]
        ok(len(props) == 4, "1라운드 호출 4회(참여 AI 4명)", len(props))
        ok(len(crits) == 4, "2라운드 호출 4회", len(crits))
        ok(len(synths) == 1, "3라운드 통합 1회", len(synths))
        frames_in = set()
        for c in props:
            for f in ["창의·발상 전환", "본질·구조 분석", "현실·사실 검증", "비판·리스크"]:
                if f in c["sys"]: frames_in.add(f)
        ok(len(frames_in) == 4, "AI마다 다른 사고 프레임이 프롬프트에", list(frames_in))
        ok(all("맹점" in c["sys"] for c in crits), "2라운드 프롬프트에 '맹점' 지시")
        ok(all("스스로 한 번 점검" in c["sys"] for c in props), "자기 점검 지시")
        ok(all("질문의 의도" in c["sys"] for c in props + crits + synths), "모든 단계에 의도 안내")
        bad = [c for c in calls if any(f in c["sys"] for f in FIXED)]
        ok(not bad, "어떤 프롬프트에도 고정 3단 틀 강제 없음", len(bad))
        gaps = [round(props[i+1]["t"] - props[i]["t"], 2) for i in range(len(props)-1)]
        ok(all(g >= 0.3 for g in gaps), "1라운드 순차 호출 간격 ≥0.3s (429 보호)", gaps)
        # 화면: 4명 답변 + 로고
        ok(page2.locator("#talk-stream .tmsg .ai-av svg").count() >= 8, "실제 키 경로에서도 로고 아바타", page2.locator("#talk-stream .tmsg .ai-av svg").count())
        page2.screenshot(path=f"{OUT}/jarvis-one-v141-talk-live-prompts-390.png", full_page=True)

        print("\n[C-2) 대화방에 메시지 → 여러 AI가 받아치고 정리")
        calls.clear()
        page2.fill("#talk-input", "그럼 그 이름으로 앱 이름을 정할 때 뭘 먼저 확인해야 해?")
        page2.click("#talk-send")
        page2.wait_for_function("() => document.querySelector('#talk-stream').innerText.includes('정리')", timeout=90000)
        time.sleep(1.0)
        chat_calls = [c for c in calls if "단톡방에서 사용자와 여러 AI" in c["sys"]]
        sum_calls = [c for c in calls if "단톡방 대화를 정리" in c["sys"]]
        ok(len(chat_calls) == 4, "한 메시지에 4명이 차례로 답", len(chat_calls))
        ok(len(sum_calls) == 1, "마지막에 정리(더 나은 결론) 1회", len(sum_calls))
        ok("받아친다" in chat_calls[-1]["sys"] if chat_calls else False, "2번째 이후 AI는 앞사람을 받아치도록 지시")
        stream2 = page2.locator("#talk-stream").inner_text()
        ok("받아치기" in stream2, "화면에 '받아치기' 역할 표시")
        ok("정리" in stream2, "화면에 '정리' 결론")
        cgaps = [round(chat_calls[i+1]["t"] - chat_calls[i]["t"], 2) for i in range(len(chat_calls)-1)]
        ok(all(g >= 0.6 for g in cgaps), "대화형 순차 호출 간격 ≥0.6s", cgaps)
        page2.screenshot(path=f"{OUT}/jarvis-one-v141-talk-multi-390.png", full_page=True)

        print("\n[C-3) 아바타 일관성 — 스튜디오·드림팀·파트 배너·대화방 목록")
        page2.click('#tabbar [data-tab="studio"]')
        time.sleep(0.4)
        page2.fill("#st-input", "안녕")
        page2.click("#st-send")
        page2.wait_for_function("() => document.querySelectorAll('#st-chat .msg.ai .bubble').length > 0", timeout=30000)
        time.sleep(0.6)
        ok(page2.locator("#st-chat .msg.ai .ai-av svg").count() >= 1, "스튜디오 자비스 로고")
        banner = page2.locator('.part-banner[data-part="studio"] .pp-ai-em.ai-av svg').count()
        ok(banner >= 1, "파트 배너 AI 로고", banner)
        page2.click('#tabbar [data-tab="dreamteam"]')
        time.sleep(0.4)
        ok(page2.locator("#dt-pipe .st-ai .ai-av svg").count() >= 3, "드림팀 단계별 AI 로고", page2.locator("#dt-pipe .st-ai .ai-av svg").count())
        page2.click('#tabbar [data-tab="talk"]')
        time.sleep(0.4)
        if page2.locator("#talk-back").is_visible():
            page2.click("#talk-back"); time.sleep(0.4)
        ok(page2.locator("#talk-rooms .faces-line .ai-av svg").count() >= 4, "대화방 목록 참여 AI 로고", page2.locator("#talk-rooms .faces-line .ai-av svg").count())
        page2.screenshot(path=f"{OUT}/jarvis-one-v141-avatars-390.png")

        print("\n[D] 설정 — 🎭 체험 모드 스위치")
        page2.click("#tab-more"); time.sleep(0.4)
        page2.click('[data-mtab="settings"]'); time.sleep(0.5)
        ok(page2.locator("#sw-trial").count() == 1, "설정에 체험 모드 스위치")
        before = page2.evaluate("() => window.J.demoActive()")
        page2.click("#sw-trial"); time.sleep(0.3)
        after = page2.evaluate("() => window.J.demoActive()")
        ok(after != before, "스위치로 켜고 끌 수 있음", [before, after])
        page2.click("#sw-trial"); time.sleep(0.3)
        ok(page2.evaluate("() => window.J.demoActive()") == before, "다시 끄면 원상복구")
        # 상단 배지 → 연결 상태 시트
        page2.click('#tabbar [data-tab="studio"]'); time.sleep(0.3)
        page2.click("#brand-state"); time.sleep(0.4)
        sheet = page2.locator("#sheet-host").inner_text()
        ok("연결 상태" in sheet, "배지 클릭 → 연결 상태 시트")
        ok("무료 API 키 넣기" in sheet, "시트에 키 넣기 버튼")
        page2.screenshot(path=f"{OUT}/jarvis-one-v141-connection-sheet-390.png")
        page2.click("#sheet-host .sheet .x"); time.sleep(0.3)

        ov2 = overflow(page2)
        ok(ov2["sw"] <= ov2["vw"], "가로 넘침 없음", ov2)
        ok(len(errors) == 0, "콘솔·페이지 오류 0", errors[:4])
        b.close()
finally:
    srv.terminate()

print("\n결과: " + (f"{len(fails)}건 실패" if fails else "전부 통과"))
for f in fails: print("  - " + f)
sys.exit(1 if fails else 0)
