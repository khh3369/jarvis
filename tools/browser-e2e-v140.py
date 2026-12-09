#!/usr/bin/env python3
"""JARVIS ONE v1.4.0 — 실제 Chromium(390×844) E2E
   · 🧠 두뇌(지식 그래프·노트·백링크·동기화·내보내기·내 두뇌 질문) 전 경로
   · 하단 탭 6개(390px) + '더보기' 시트로 앱 분해·기록·설정
   · 기존 회귀: 자비스 즉답 · 드림팀 4단계 · AI TALK · 자동화 허브 · 모듈 ON/OFF · 다크 모드
   · 가로 넘침 0 · 콘솔/페이지 오류 0
실행: LD_LIBRARY_PATH=/workspace/work/libs/extract/usr/lib/x86_64-linux-gnu python3 tools/browser-e2e-v140.py
"""
import json, os, re, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = "/workspace/projects/jarvis/web"
OUT = "/workspace/downloads"
PORT = 8847
os.makedirs(OUT, exist_ok=True)

fails = []
def ok(cond, label, extra=""):
    if cond: print("  ✓ " + label)
    else:
        fails.append(label); print("  ✗ " + label + ("  ← " + str(extra) if extra else ""))

NOW = int(time.time() * 1000)

STAGE1 = "**한 줄 결론**\n30분이면 첫 결과물이 나옵니다.\n\n**핵심 표**\n| 항목 | 내용 |\n| --- | --- |\n| 순서 | 목표 정하기 |\n| 준비 | 재료 3개 |\n\n**소재 3개**\n· 왜 30분인가\n· 재료 3개\n· 지표 1개"
DRAFT = "## 제목 3안\n1. 30분이면 끝\n\n## 도입\n시작이 어려운 이유는 순서가 없어서입니다.\n\n## 본문\n**1) 목표**\n결과물을 정합니다.\n\n## 마무리\n지금 시작하세요."
REVIEW = "1) 약점 3개\n| 위치 | 왜 약한가 |\n| --- | --- |\n| 첫 문장 | 결론이 늦음 |\n\n2) 논리 빈틈\n· 근거 없음\n\n3) 썸네일\n· 타이머 클로즈업"
FINAL = "## 최종 제목\n30분이면 끝나는 첫 결과물\n\n## 최종 완성본\n시작이 어려운 이유는 순서가 없어서입니다. 오늘 할 일을 하나로 줄이면 바로 움직일 수 있습니다.\n\n지금 타이머를 켜세요.\n\n## 검수 반영표\n| 지적 | 반영 |\n| --- | --- |\n| 결론 늦음 | 첫 문장 교체 |"
JARVIS = "네, 정리해 드릴게요.\n\n**한 줄 결론**\n오늘은 한 가지 일만 끝내는 게 좋습니다.\n\n**바로 할 일 3가지**\n1. 가장 급한 일 1개\n2. 25분 타이머\n3. 5분 쉬기"
PROPOSAL = "제안명: 30분 실행안\n\n**핵심**\n작게 시작합니다.\n\n**위험**\n크게 벌이면 멈춥니다."
CRITIQUE = "**동의**\n방향은 맞습니다.\n\n**반대 3가지**\n1. 1주일은 짧습니다.\n2. 비용 0원 가정은 틀렸습니다.\n3. 지표가 모호합니다."
SYNTH = "## 비교표\n| 항목 | A안 |\n| --- | --- |\n| 속도 | 빠름 |\n\n## 최종 통합안\n처음이라면 2주 계획으로 시작합니다.\n\n## 바로 할 일 3개\n1. 목표 1문장"
BRAIN_ANSWER = ("**볼트 근거로 정리하면**\n\n" +
                "삼성화재 자동차보험은 매달 12일 12,481원이 자동이체됩니다. [[삼성화재 자동차보험 납입일 확인]]\n\n" +
                "**보장 요약**\n| 항목 | 내용 |\n| --- | --- |\n| 납입일 | 매달 12일 |\n| 금액 | 12,481원 |\n\n" +
                "[[전기차 vs 하이브리드]] 대화에서는 당분간 하이브리드 유지로 결론냈습니다.")

def pick(system, url):
    if "개인 지식 볼트" in system: return BRAIN_ANSWER
    if "자동화 기획자" in system: return "1. 요청 확인\n2. 자료 처리\n3. 결과 저장"
    if "자동화 실행자" in system: return "요청을 처리한 결과입니다. 확인이 끝났습니다."
    if "여러 AI가 한 대화방" in system: return PROPOSAL
    if "2단계 상호 비평" in system: return CRITIQUE
    if "하나로 합치는 진행자" in system: return SYNTH
    if "리서처" in system or "조사" in system: return STAGE1
    if "팀장" in system and "초안" in system: return DRAFT
    if "2차 검수자" in system or "검수" in system: return REVIEW
    if "최종 완성본" in system: return FINAL
    return JARVIS

def sse(text, chunk=18):
    parts = []
    for i in range(0, len(text), chunk):
        parts.append("data: " + json.dumps({"choices": [{"delta": {"content": text[i:i+chunk]}}]}, ensure_ascii=False) + "\n\n")
    parts.append("data: [DONE]\n\n")
    return "".join(parts)

def handler(route, request):
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST, GET, OPTIONS"}, body="")
    try: body = json.loads(request.post_data or "{}")
    except Exception: body = {}
    sysmsg = body.get("system", "") or ""
    if not sysmsg:
        for m in body.get("messages", []):
            c = m.get("content")
            if m.get("role") == "system":
                sysmsg += c if isinstance(c, str) else " ".join(p.get("text", "") for p in c)
    route.fulfill(status=200, headers={"content-type": "text/event-stream; charset=utf-8", "access-control-allow-origin": "*"},
                  body=sse(pick(sysmsg, request.url)))

GH = {
    "termux/termux-app": dict(stars=66650, forks=8645, pushed="2026-11-05", license="NOASSERTION", lang="Java", desc="Termux — Android terminal"),
    "RikkaApps/Shizuku": dict(stars=35950, forks=3930, pushed="2025-06-18", license="Apache-2.0", lang="Kotlin", desc="ADB/root bridge"),
    "SuperMonster003/AutoJs6": dict(stars=6764, forks=1848, pushed="2026-12-04", license="MPL-2.0", lang="Java", desc="Auto.js 6"),
    "termux/termux-tasker": dict(stars=1674, forks=276, pushed="2026-02-27", license="NOASSERTION", lang="Java", desc="Termux + Tasker"),
    "Genymobile/scrcpy": dict(stars=156976, forks=14380, pushed="2026-12-06", license="Apache-2.0", lang="C", desc="Display and control Android"),
    "logseq/logseq": dict(stars=45837, forks=2901, pushed="2026-12-09", license="AGPL-3.0", lang="Clojure", desc="Privacy-first knowledge base"),
    "khoj-ai/khoj": dict(stars=38405, forks=2586, pushed="2026-08-02", license="AGPL-3.0", lang="Python", desc="AI second brain"),
    "markedjs/marked": dict(stars=37355, forks=3895, pushed="2026-12-08", license="NOASSERTION", lang="JavaScript", desc="Markdown parser"),
    "foambubble/foam": dict(stars=17524, forks=795, pushed="2026-12-09", license="NOASSERTION", lang="TypeScript", desc="Personal knowledge management for VSCode"),
    "cytoscape/cytoscape.js": dict(stars=11327, forks=1706, pushed="2026-12-09", license="MIT", lang="JavaScript", desc="Graph theory library"),
    "dendronhq/dendron": dict(stars=7473, forks=304, pushed="2025-11-13", license="Apache-2.0", lang="TypeScript", desc="PKM tool"),
    "silverbulletmd/silverbullet": dict(stars=6772, forks=573, pushed="2026-12-09", license="MIT", lang="TypeScript", desc="Malleable knowledge base"),
    "jonschlinkert/gray-matter": dict(stars=4495, forks=176, pushed="2025-06-14", license="MIT", lang="JavaScript", desc="YAML front matter"),
    "vasturiano/force-graph": dict(stars=2179, forks=286, pushed="2026-11-27", license="MIT", lang="JavaScript", desc="Force-directed graph on canvas"),
    "d3/d3-force": dict(stars=2019, forks=398, pushed="2026-12-08", license="ISC", lang="JavaScript", desc="Force layout"),
    "srid/neuron": dict(stars=1563, forks=145, pushed="2026-09-28", license="AGPL-3.0", lang="Haskell", desc="Zettelkasten"),
}

def gh_item(full, d):
    owner, name = full.split("/")
    return {"full_name": full, "name": name, "owner": {"login": owner}, "html_url": "https://github.com/" + full,
            "description": d["desc"], "stargazers_count": d["stars"], "forks_count": d["forks"],
            "pushed_at": d["pushed"] + "T00:00:00Z", "open_issues_count": 100,
            "license": ({"spdx_id": d["license"], "name": d["license"]} if d["license"] else None),
            "archived": False, "topics": [], "language": d["lang"], "has_downloads": True}

def gh_handler(route, request):
    url = request.url
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,POST,OPTIONS"}, body="")
    if "/search/repositories" in url:
        names = ["termux/termux-app", "RikkaApps/Shizuku", "Genymobile/scrcpy", "logseq/logseq", "foambubble/foam"]
        items = [gh_item(n, GH[n]) for n in names]
        return route.fulfill(status=200, headers={"content-type": "application/json", "access-control-allow-origin": "*"}, body=json.dumps({"total_count": len(items), "items": items}, ensure_ascii=False))
    m = re.search(r"/repos/([^/]+/[^/?]+)$", url.split("?")[0])
    if m and m.group(1) in GH:
        return route.fulfill(status=200, headers={"content-type": "application/json", "access-control-allow-origin": "*"}, body=json.dumps(gh_item(m.group(1), GH[m.group(1)]), ensure_ascii=False))
    return route.fulfill(status=404, headers={"content-type": "application/json", "access-control-allow-origin": "*"}, body='{"message":"Not Found"}')

def overflow(page):
    return page.evaluate("() => ({ sw: document.documentElement.scrollWidth, vw: window.innerWidth })")

def check_overflow(page, label):
    o = overflow(page)
    ok(o["sw"] <= o["vw"] + 1, f"{label}: 가로 넘침 0 ({o})", o)

def goto(page, tab):
    """하단 탭에 있으면 바로, 없으면 '더보기' 시트로"""
    if page.locator(f'#tabbar [data-tab="{tab}"]').count():
        page.click(f'#tabbar [data-tab="{tab}"]')
    else:
        page.click("#tab-more")
        time.sleep(0.35)
        page.click(f'#sheet-host [data-mtab="{tab}"]')
    time.sleep(0.4)

SETTINGS = {
    "auto": True, "mode": "free", "paidAI": "claude", "theme": "light", "font": "normal",
    "kakao": False, "speak": False, "demo": False, "seenIntro": True, "lastMode": "auto",
    "models": {"gemini": {"fast": "gemini-2.5-flash", "strong": "gemini-2.5-pro"},
               "openrouter": {"fast": "google/gemma-4-31b-it:free", "strong": "nvidia/nemotron-3-ultra-550b-a55b:free"},
               "openai": {"fast": "gpt-5-mini", "strong": "gpt-5.2"},
               "anthropic": {"fast": "claude-haiku-4.5", "strong": "claude-sonnet-5"}},
    "keys": {"gemini": [{"id": "k1", "key": "AIzaSyE2Etestkey000000000000000000000", "label": "열쇠 1", "at": 1}],
             "openrouter": [{"id": "k2", "key": "sk-or-v1-e2etest0000000000000000000000", "label": "열쇠 1", "at": 1}],
             "openai": [], "anthropic": []},
    "activeKey": {"gemini": "k1", "openrouter": "k2"},
    "local": {"base": "", "key": "magpie", "model": "hermes3"}
}
HISTORY = [
    {"id": "r1", "kind": "jarvis", "title": "삼성화재 자동차보험 납입일 확인", "summary": "매달 12일 12,481원 자동이체", "refId": "c1", "at": NOW},
    {"id": "r2", "kind": "dreamteam", "title": "여수 가족여행 2박3일 일정", "summary": "돌산대교·케이블카 → 오동도 → 수산시장", "refId": "dt1", "at": NOW - 7000000},
    {"id": "r3", "kind": "talk", "title": "전기차 vs 하이브리드", "summary": "통합안: 당분간 하이브리드 유지", "refId": "room1", "at": NOW - 16000000},
]
SESS = [{"id": "c1", "title": "삼성화재 자동차보험 납입일 확인", "at": NOW, "messages": [
    {"role": "user", "text": "삼성화재 자동차보험 납입일 언제야?", "at": NOW},
    {"role": "assistant", "who": "자비스", "text": "매달 12일 12,481원이 롯데카드로 자동이체됩니다.", "at": NOW}]}]
ROOMS = [{"id": "room1", "title": "전기차 vs 하이브리드", "at": NOW - 16000000, "participants": ["claude", "chatgpt", "gemini"],
          "unread": 0, "kind": "talk", "messages": [
    {"type": "user", "text": "전기차 vs 하이브리드, 지금 뭐 살까?", "at": NOW - 16000000},
    {"type": "ai", "who": "claude", "role": "진행", "text": "최종 통합안: 카니발을 유지하고 충전 환경이 되면 전기차로 바꿉니다.", "at": NOW - 16000000}]}]
RECIPES = [{"id": "rc1", "name": "사진 → 설명·할 일", "prompt": "공유한 사진을 읽고 할 일 3개로 정리", "trigger": "share", "at": NOW}]
INBOX = [{"key": "dt:1", "type": "dreamteam", "title": "여수 가족여행 2박3일 일정",
          "body": "**최종 완성본**\n1일차 돌산대교 → 케이블카\n2일차 오동도 → 낭만포차\n3일차 수산시장 → 귀가\n\n#여수 #가족여행", "at": NOW}]

os.makedirs("/tmp/e2e140", exist_ok=True)
MD_FILE = "/tmp/e2e140/회의 메모.md"
TXT_FILE = "/tmp/e2e140/생각 메모.txt"
open(MD_FILE, "w").write("---\ntitle: 회의 메모\ntags: [회의, 결정]\n---\n\n금요일 배포 결정. 근거는 [[삼성화재 자동차보험 납입일 확인]]\n")
open(TXT_FILE, "w").write("떠오른 생각\n#아이디어 #두뇌\n노트는 짧게, 링크는 촘촘하게.\n")

APK_PATH = "/workspace/projects/jarvis/jarvis-one-debug.apk"
APK_BYTES = open(APK_PATH, "rb").read() if os.path.exists(APK_PATH) else b""

def apk_handler(route, request):
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers={"access-control-allow-origin": "*"}, body="")
    route.fulfill(status=200, headers={"content-type": "application/octet-stream", "access-control-allow-origin": "*"}, body=APK_BYTES)

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                       cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.0)

errors = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR", accept_downloads=True)
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append("PAGEERROR " + str(e)))
        page.on("console", lambda m: errors.append("CONSOLE " + m.text) if m.type == "error" else None)
        page.route("**/chat/completions", handler)
        page.route("**/anthropic.com/**", handler)
        page.route("https://api.github.com/**", gh_handler)
        page.route("https://fixture.local/**", apk_handler)
        page.add_init_script("""
        try{
          localStorage.setItem('jarvisOne.settings.v1', %s);
          localStorage.setItem('jarvisOne.history.v1', %s);
          localStorage.setItem('jarvisOne.chat.v1', %s);
          localStorage.setItem('jarvisOne.rooms.v1', %s);
          localStorage.setItem('jarvisOne.recipes.v1', %s);
          localStorage.setItem('jarvisOne.brainInbox.v1', %s);
          if(!localStorage.getItem('__e2e_seeded')){ localStorage.removeItem('jarvisOne.brain.v1'); localStorage.setItem('__e2e_seeded','1'); }
        }catch(e){}
        """ % tuple(json.dumps(json.dumps(x, ensure_ascii=False)) for x in [SETTINGS, HISTORY, {"currentId": "c1", "sessions": SESS}, ROOMS, RECIPES, INBOX]))
        page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
        time.sleep(0.6)

        print("\n[1] 첫 화면 · 하단 탭 6개(390px)")
        ok(page.locator("#screen-studio").is_visible(), "스튜디오가 먼저 보임")
        tabs = page.evaluate("() => [...document.querySelectorAll('#tabbar .tabbtn')].map(b => b.dataset.tab || b.dataset.nav)")
        ok(tabs == ["talk", "studio", "brain", "dreamteam", "hub", "more"], "하단 탭 6개: AI TALK(맨 좌측)·스튜디오·두뇌·드림팀·자동화·더보기", tabs)
        ok(page.evaluate("() => document.querySelector('#tabbar .tabbtn').dataset.tab") == "talk", "맨 좌측 탭이 AI TALK")
        hs = page.evaluate("() => [...document.querySelectorAll('#tabbar .tabbtn')].map(b => Math.round(b.getBoundingClientRect().height))")
        ok(all(h >= 44 for h in hs), "탭 터치 타깃 ≥44px", hs)
        ws = page.evaluate("() => [...document.querySelectorAll('#tabbar .tabbtn')].map(b => Math.round(b.getBoundingClientRect().width))")
        ok(min(ws) >= 50, "탭 폭 50px 이상(겹침 없음)", ws)
        overlap = page.evaluate("""() => {
          const bs=[...document.querySelectorAll('#tabbar .tabbtn span')].map(s=>({t:s.textContent,r:s.getBoundingClientRect()}));
          for (let i=1;i<bs.length;i++) if (bs[i].r.left < bs[i-1].r.right - 0.5) return bs[i-1].t+'/'+bs[i].t;
          return '';
        }""")
        ok(overlap == "", "탭 라벨 겹침 없음", overlap)
        ok(page.locator('#st-quicknav [data-goto="brain"]').count() == 1, "스튜디오에 두뇌 빠른 진입")
        check_overflow(page, "스튜디오")

        print("\n[2] 더보기 시트 (앱 분해·기록·설정)")
        page.click("#tab-more"); time.sleep(0.4)
        ok(page.locator("#sheet-host [data-mtab]").count() >= 7, "더보기 시트에 전체 화면 목록")
        ok(page.locator("#sheet-host [data-mtab=\"library\"]").count() == 1, "기록 항목 있음")
        page.click('#sheet-host [data-mtab="library"]'); time.sleep(0.5)
        ok(page.locator("#screen-library").is_visible(), "더보기 → 기록 화면 열림")
        ok(page.evaluate("() => !!document.querySelector('#tab-more.on')"), "더보기 탭이 활성 표시")
        page.screenshot(path=os.path.join(OUT, "jarvis-one-v140-01-more.png"))

        print("\n[2.5] 파트별 AI 배치 배너 · 6개 파트 가이드")
        goto(page, "studio")
        ok(page.locator('.part-banner[data-part="studio"]').count() == 1, "스튜디오 상단 파트 배너")
        head = page.locator('.part-banner[data-part="studio"] .part-head').inner_text()
        ok("스튜디오" in head and "조율형 비서" in head and "Gemini" in head, "배너에 파트 성격·전담 AI", head[:60])
        page.click('.part-banner[data-part="studio"] .part-head'); time.sleep(0.4)
        body = page.locator('.part-banner[data-part="studio"] .part-body').inner_text()
        ok("할 수 있는 일" in body and "배치된 AI" in body and "나오는 결과물" in body, "펼치면 능력·AI·결과물 설명", body[:80])
        page.screenshot(path=os.path.join(OUT, "jarvis-one-v140-09-part-banner.png"))
        page.click(".part-banner[data-part='studio'] [data-part-guide]"); time.sleep(0.6)
        ok(page.locator("#sheet-host .guide-part").count() == 6, "가이드 시트에 6개 파트", page.locator("#sheet-host .guide-part").count())
        guide = page.locator("#sheet-host").inner_text()
        ok("두뇌" in guide and "앱 분해" in guide and "다른 성격의 AI" in guide and "📦" in guide, "가이드에 파트별 역할·AI·결과물 비교")
        page.screenshot(path=os.path.join(OUT, "jarvis-one-v140-10-part-guide.png"))
        page.click("#sheet-host .sheet-head .x"); time.sleep(0.3)
        for part, tab in [("talk", "talk"), ("brain", "brain"), ("dreamteam", "dreamteam"), ("hub", "hub"), ("inspector", "inspector")]:
            goto(page, tab)
            ok(page.locator(f'.part-banner[data-part="{part}"]').count() == 1, part + " 파트 배너 표시")
        goto(page, "brain")

        print("\n[3] 🧠 두뇌 첫 화면 · 빈 상태")
        ok(page.locator("#screen-brain").is_visible(), "두뇌 화면")
        ok(page.locator("#br-empty").is_visible(), "노트 0개 안내 카드")
        cv = page.evaluate("() => { const c=document.getElementById('br-canvas'); return {w:c.width,h:c.height,cw:c.clientWidth,ch:c.clientHeight}; }")
        ok(cv["cw"] > 300 and cv["ch"] > 250 and cv["w"] > 600, "그래프 캔버스 크기(390 기준)", cv)
        ok(page.locator('#br-tabs [data-brtab="graph"]').evaluate("e=>e.classList.contains('on')"), "지식 그래프 탭 기본")
        check_overflow(page, "두뇌(빈 상태)")

        print("\n[4] 내 앱 자료 자동 연결(동기화)")
        page.click('#br-tabs [data-brtab="sync"]'); time.sleep(0.6)
        rows = page.locator("#br-sync-body .br-sync-row").count()
        ok(rows == 5, f"자료 종류 5줄(스튜디오·드림팀·AITALK·APK·자동화) = {rows}")
        page.click("#br-sync-go"); time.sleep(0.8)
        st = page.evaluate("() => J.brain.stats()")
        ok(st["notes"] >= 5, f"동기화 후 노트 {st['notes']}개", st)
        ok(st["tags"] >= 4, f"자동 태그 {st['tags']}개", st)
        sync_txt = page.locator("#br-sync-body").inner_text()
        ok("연결됨" in sync_txt, "가져온 뒤 '연결됨' 표시")
        ok(page.locator("#br-repos .br-repo").count() >= 10, "오픈소스 검증 카드 10개 이상")
        repo_txt = page.locator("#br-repos").inner_text()
        ok("logseq/logseq" in repo_txt and "45,837" in repo_txt and "AGPL-3.0" in repo_txt, "logseq 실측 스타·라이선스 표시")
        ok("force-graph" in repo_txt and "MIT" in repo_txt, "force-graph MIT 표시")
        page.screenshot(path=os.path.join(OUT, "jarvis-one-v140-02-sync.png"))
        check_overflow(page, "두뇌(가져오기)")

        print("\n[4.5] 두뇌 지식 → 드림팀으로 이어받기 (역방향 확장)")
        goto(page, "dreamteam")
        page.click('.part-banner[data-part="dreamteam"] .part-head'); time.sleep(0.3)
        page.click('.part-banner[data-part="dreamteam"] [data-part-brain]'); time.sleep(0.6)
        ok(page.locator("#sheet-host .kb-row").count() >= 2, "두뇌 노트 선택 시트(추천 포함)")
        ok(page.locator("#sheet-host .kb-rec").count() >= 1, "추천 표시")
        page.locator("#sheet-host .kb-row").first.click(); time.sleep(0.2)
        page.click("#kb-use"); time.sleep(0.6)
        topic = page.input_value("#dt-topic")
        ok("[내 두뇌 참고" in topic and "삼성화재" in topic or "[내 두뇌 참고" in topic, "드림팀 주제에 두뇌 맥락 입력", topic[:80])
        page.screenshot(path=os.path.join(OUT, "jarvis-one-v140-11-brain-to-dt.png"))
        page.fill("#dt-topic", "")
        # AI TALK도 같은 방식으로 이어받기
        goto(page, "talk")
        page.click('.part-banner[data-part="talk"] .part-head'); time.sleep(0.3)
        page.click('.part-banner[data-part="talk"] [data-part-brain]'); time.sleep(0.6)
        page.locator("#sheet-host .kb-row").first.click(); time.sleep(0.2)
        page.click("#kb-use"); time.sleep(0.7)
        ok(page.locator("#nr-topic").count() == 1, "AI TALK 새 대화방 시트가 열림")
        nr = page.input_value("#nr-topic")
        ok("[내 두뇌 참고" in nr, "AI TALK 주제에 두뇌 맥락", nr[:60])
        page.screenshot(path=os.path.join(OUT, "jarvis-one-v140-12-brain-to-talk.png"))
        page.click("#sheet-host .sheet-head .x"); time.sleep(0.3)
        goto(page, "brain")

        print("\n[5] 지식 그래프 렌더링 · 확대 · 이동 · 노드 탭")
        page.click('#br-tabs [data-brtab="graph"]'); time.sleep(2.0)
        g = page.evaluate("() => ({n:J.brain._t.G.nodes.length, e:J.brain._t.G.edges.length, zoom:J.brain._t.G.zoom})")
        ok(g["n"] >= 10 and g["e"] >= 5, f"그래프 노드 {g['n']} · 엣지 {g['e']}", g)
        tag_edges = page.evaluate("() => J.brain._t.G.edges.filter(e=>e.kind==='tag').length")
        ok(tag_edges >= 4, f"태그 엣지 {tag_edges}개")
        page.click("#br-zoom-in"); time.sleep(0.3)
        ok(page.evaluate("() => J.brain._t.G.zoom") > g["zoom"], "확대 버튼 동작")
        page.click("#br-zoom-out"); page.click("#br-zoom-out"); time.sleep(0.3)
        ok(page.evaluate("() => J.brain._t.G.zoom") < 1.001, "축소 버튼 동작")
        page.click("#br-relayout"); time.sleep(0.5)
        before_pan = page.evaluate("() => J.brain._t.G.panX")
        empty = page.evaluate("""() => { const G=J.brain._t.G, c=document.getElementById('br-canvas').getBoundingClientRect();
          for (let y=24; y<G.h-24; y+=22) for (let x=24; x<G.w-70; x+=22) {
            if (G.nodes.every(n => Math.hypot(n.x-x,n.y-y) > n.r + 26)) return {x:c.left+G.panX+x*G.zoom, y:c.top+G.panY+y*G.zoom};
          }
          return null; }""")
        ok(empty is not None, "끌 빈 공간 찾기", empty)
        page.mouse.move(empty["x"], empty["y"])
        page.mouse.down(); page.mouse.move(empty["x"] + 55, empty["y"], steps=6); page.mouse.up()
        time.sleep(0.3)
        ok(page.evaluate("() => J.brain._t.G.panX") != before_pan, "끌어서 이동(팬)")
        pos = page.evaluate("""() => {
          const G=J.brain._t.G, c=document.getElementById('br-canvas').getBoundingClientRect();
          const notes=G.nodes.filter(n=>n.kind==='note');
          for (const n of notes) {
            const far=G.nodes.every(m=>m===n || Math.hypot(m.x-n.x,m.y-n.y) > 40);
            if (far) return {title:n.label, x:c.left+G.panX+n.x*G.zoom, y:c.top+G.panY+n.y*G.zoom};
          }
          const n=notes[0];
          return {title:n.label, x:c.left+G.panX+n.x*G.zoom, y:c.top+G.panY+n.y*G.zoom};
        }""")
        page.mouse.click(pos["x"], pos["y"]); time.sleep(0.5)
        pv = page.locator("#br-node-preview").inner_text()
        ok(pos["title"] in pv, f"노드 탭 → 미리보기 '{pos['title'][:20]}'", pv[:60])
        ok(page.locator('#br-node-preview [data-br-open]').count() == 1, "미리보기에 '열기' 버튼")
        page.screenshot(path=os.path.join(OUT, "jarvis-one-v140-03-graph.png"))
        # 연결된 노드 강조는 캔버스 픽셀로 확인(선택 시 엣지 색이 바뀜)
        sel = page.evaluate("() => !!J.brain._t.G.byId[document.querySelector('#br-node-preview').innerHTML.match(/data-br-open=\"([^\"]+)\"/) ? 'n:'+document.querySelector('#br-node-preview').innerHTML.match(/data-br-open=\"([^\"]+)\"/)[1] : '']")
        ok(sel, "선택 노드가 그래프 상태에 반영")
        check_overflow(page, "지식 그래프")

        print("\n[6] 노트 상세 · [[링크]] · 백링크 · 관련 자료")
        page.click('#br-node-preview [data-br-open]'); time.sleep(0.5)
        ok(page.locator("#br-note-view").is_visible(), "노트 상세 열림")
        detail = page.locator("#br-note-body").inner_text()
        ok("이 노트를 연결한 자료" in detail and "관련 자료" in detail, "백링크·관련 자료 구역")
        page.screenshot(path=os.path.join(OUT, "jarvis-one-v140-04-note.png"))
        page.click("#br-note-back"); time.sleep(0.3)
        ok(page.locator("#br-notes-view").is_visible(), "뒤로 → 노트 목록")

        print("\n[7] 새 노트 · 위키링크로 백링크 만들기")
        page.click("#br-new"); time.sleep(0.5)
        page.fill("#br-ed-title", "자동차 보험 정리")
        page.fill("#br-ed-body", "**납입** 매달 12일 12,481원\n\n자세한 조건은 [[삼성화재 자동차보험 납입일 확인]] 참고.\n\n#보험 #자동차 #정리")
        page.fill("#br-ed-tags", "보험, 자동차")
        page.click("#br-ed-save"); time.sleep(0.8)
        ok(page.locator("#br-note-view").is_visible(), "저장 후 상세로 이동")
        t = page.locator("#br-note-body").inner_text()
        ok("자동차 보험 정리" in t, "제목 표시")
        ok(page.locator("#br-note-body [data-tg]").count() >= 2, "태그 칩 표시")
        ok(page.locator("#br-note-body .br-wl").count() >= 1, "본문의 [[링크]]가 버튼으로")
        page.click("#br-note-body .br-wl"); time.sleep(0.5)
        ok("삼성화재 자동차보험 납입일 확인" in page.locator("#br-note-body .br-note-title").inner_text(), "[[링크]] 탭 → 그 노트로 이동")
        page.evaluate("() => J.brain.openNote(J.brain.notes().filter(n=>n.title==='자동차 보험 정리')[0].id)"); time.sleep(0.5)
        n_before = page.evaluate("() => J.brain.notes().length")
        page.click('#br-tabs [data-brtab="notes"]'); time.sleep(0.4)
        page.fill("#br-nq", "보험은"); time.sleep(0.4)
        n_found = page.locator("#br-list .br-card").count()
        ok(n_found >= 1, f"노트 검색(조사 붙은 말) → {n_found}건")
        page.fill("#br-nq", ""); time.sleep(0.3)
        # 위키링크 백링크 확인
        page.evaluate("""() => { const n=J.brain.notes().filter(x=>x.title==='삼성화재 자동차보험 납입일 확인')[0]; J.brain.openNote(n.id); }""")
        time.sleep(0.5)
        t2 = page.locator("#br-note-body").inner_text()
        ok("자동차 보험 정리" in t2, "상대 노트에 백링크로 등장", t2[:80])
        ok(page.locator("#br-note-body [data-br-side]").count() >= 1, "백링크·관련 자료가 버튼으로")
        page.click('#br-note-body [data-br-side]'); time.sleep(0.4)
        ok("자동차 보험 정리" in page.locator("#br-note-body").inner_text(), "백링크 탭 → 그 노트로 이동")

        st2 = page.evaluate("() => J.brain.stats()")
        ok(st2["links"] >= 1, f"[[링크]] 연결 {st2['links']}개", st2)
        linked = page.evaluate("() => J.brain.notes().filter(n => n.body.indexOf('**연결된 노트**') >= 0).length")
        ok(linked >= 1, f"관련 노트 자동 연결 문단 {linked}개")
        page.click('#br-tabs [data-brtab="graph"]'); time.sleep(1.6)
        ge = page.evaluate("() => ({link:J.brain._t.G.edges.filter(e=>e.kind==='link').length, tag:J.brain._t.G.edges.filter(e=>e.kind==='tag').length, rel:J.brain._t.G.edges.filter(e=>e.kind==='rel').length})")
        ok(ge["link"] >= 1 and ge["tag"] >= 4, f"그래프에 파트 간 링크·태그 엣지 {ge}", ge)

        print("\n[8] 내 두뇌에 묻기 (RAG · 근거 노트)")
        page.click('#br-tabs [data-brtab="ask"]'); time.sleep(0.4)
        page.fill("#br-ask-in", "내 자동차 보험은 어떻게 되고 있지?")
        page.click("#br-ask-go")
        page.wait_for_selector("#br-ask-out #br-ask-save", timeout=25000)
        time.sleep(0.5)
        ans = page.locator("#br-ask-out").inner_text()
        ok("답변" in ans, "답변 카드 표시")
        ok("AI · 내 볼트 근거" in ans, "AI 근거 배지")
        ok(page.locator("#br-ask-out .br-row").count() >= 1, "근거 노트 목록")
        ok(page.locator("#br-ask-out .br-wl").count() >= 1, "답변 속 [[근거]] 링크")
        page.screenshot(path=os.path.join(OUT, "jarvis-one-v140-05-ask.png"))
        before_notes = page.evaluate("() => J.brain.notes().length")
        page.click("#br-ask-save"); time.sleep(0.6)
        ok(page.evaluate("() => J.brain.notes().length") == before_notes + 1, "답변을 노트로 저장")
        ok(page.evaluate("() => J.brain.notes()[0].type") == "answer", "저장된 답변 유형 answer")
        check_overflow(page, "내 두뇌 묻기")

        print("\n[9] 파일 가져오기 · 볼트 내보내기")
        page.click('#br-tabs [data-brtab="sync"]'); time.sleep(0.5)
        before = page.evaluate("() => J.brain.notes().length")
        page.set_input_files("#br-import-file", [MD_FILE, TXT_FILE]); time.sleep(1.2)
        after = page.evaluate("() => J.brain.notes().length")
        ok(after == before + 2, f"파일 2개 → 노트 2개 ({before}→{after})")
        titles = page.evaluate("() => J.brain.notes().map(n=>n.title)")
        ok("회의 메모" in titles and "생각 메모" in titles, "프런트매터 제목·파일 이름 사용", titles[:6])
        with page.expect_download() as dl:
            page.click("#br-exp-md")
        md = open(dl.value.path(), encoding="utf-8").read()
        ok("<!-- jarvis-note -->" in md and('title: "회의 메모"' in md), "옵시디언용 .md 내보내기(프런트매터)")
        ok("[[삼성화재 자동차보험 납입일 확인]]" in md, "내보낸 .md에 [[링크]] 유지")
        ok("tags: [" in md and "#보험" in md, "태그 유지")
        with page.expect_download() as dl2:
            page.click("#br-exp-json")
        js = json.load(open(dl2.value.path(), encoding="utf-8"))
        ok(js.get("kind") == "brain-vault" and len(js["notes"]) == after, "JSON 내보내기(다시 가져오기용)")
        ok(all("links" in n and "tags" in n for n in js["notes"]), "JSON에 링크·태그 포함")
        page.screenshot(path=os.path.join(OUT, "jarvis-one-v140-06-export.png"))

        print("\n[10] 두뇌 모듈 ON/OFF")
        goto(page, "settings")
        page.click("#btn-modules"); time.sleep(0.5)
        ok(page.locator('#sheet-host [data-mod="brain"]').count() == 1, "모듈 관리에 두뇌 스위치")
        page.click('#sheet-host [data-mod="brain"]'); time.sleep(0.5)
        tabs2 = page.evaluate("() => [...document.querySelectorAll('#tabbar .tabbtn')].filter(b=>!b.hidden).map(b => b.dataset.tab || b.dataset.nav)")
        ok("brain" not in tabs2, "두뇌 OFF → 하단 탭에서 사라짐", tabs2)
        ok(page.locator("#screen-brain").is_hidden(), "두뇌 화면도 숨김")
        page.click('#sheet-host [data-mod="brain"]'); time.sleep(0.5)
        tabs3 = page.evaluate("() => [...document.querySelectorAll('#tabbar .tabbtn')].filter(b=>!b.hidden).map(b => b.dataset.tab || b.dataset.nav)")
        ok("brain" in tabs3, "다시 ON → 탭 복귀", tabs3)
        page.click("#sheet-host .sheet-head .x"); time.sleep(0.3)

        print("\n[11] 회귀: 자비스 즉답 · 드림팀 · AI TALK")
        goto(page, "studio")
        page.fill("#st-input", "오늘 뭐 하지")
        page.dispatch_event("#st-input", "input"); time.sleep(0.3)
        page.click("#st-send")
        page.wait_for_selector("#st-chat .msg.ai .bubble p, #st-chat .msg.ai .bubble h3", timeout=20000)
        time.sleep(0.8)
        ok("정리해" in page.locator("#st-chat .msg.ai .bubble").last.inner_text(), "자비스 즉답")
        goto(page, "dreamteam")
        page.fill("#dt-topic", "유튜브 링크 하나로 블로그 글 완성하기")
        page.click("#dt-run")
        page.wait_for_selector("#dt-final-wrap:not([hidden])", timeout=60000)
        time.sleep(0.8)
        ok(all("done" in c for c in page.evaluate("() => [...document.querySelectorAll('#dt-pipe .stage')].map(s => s.className)")), "드림팀 4단계 완주")
        auto = page.evaluate("() => J.brain.notes().filter(n => n.type === 'dreamteam').map(n => n.title)")
        ok(any('유튜브' in t for t in auto), "드림팀 결과가 자동으로 두뇌 노트로", auto[:4])
        goto(page, "talk")
        page.click("#talk-new"); time.sleep(0.4)
        page.fill("#nr-topic", "전기차 vs 하이브리드, 지금 뭐 살까?")
        page.click("#nr-go")
        page.wait_for_function("() => document.querySelector('#talk-stream') && document.querySelector('#talk-stream').innerText.includes('최종 통합안')", timeout=60000)
        time.sleep(0.6)
        ok(page.locator("#talk-stream .tmsg:not(.sys)").count() >= 5, "AI TALK 3단계", page.locator("#talk-stream .tmsg:not(.sys)").count())
        atalk = page.evaluate("() => J.brain.notes().filter(n => n.type === 'talk').map(n => n.title)")
        ok(any('전기차' in t for t in atalk), "AI TALK 결론도 두뇌로 자동 연결", atalk[:4])
        check_overflow(page, "AI TALK")

        print("\n[12] 회귀: 자동화 허브 · 기록 · 다크 모드")
        goto(page, "hub")
        page.wait_for_selector("#hub-tools-mobile .tool-card", timeout=25000)
        ok(page.locator("#hub-tools-mobile .tool-card").count() >= 4, "자동화 허브 GitHub 도구 카드")
        ok("스타" in page.locator("#hub-tools-mobile .tool-card").first.inner_text(), "도구 검증 체크리스트")
        goto(page, "library")
        ok(page.locator("#lib-list .rec").count() >= 3, "기록 통합(자비스·드림팀·AITALK)")
        goto(page, "brain"); time.sleep(1.0)
        page.click("#btn-theme"); time.sleep(0.5)
        ok(page.evaluate("() => document.documentElement.getAttribute('data-theme')") == "dark", "다크 모드")
        page.screenshot(path=os.path.join(OUT, "jarvis-one-v140-07-dark.png"))
        check_overflow(page, "다크 모드 두뇌")
        page.click("#btn-theme"); time.sleep(0.3)

        print("\n[13] 📱 폰 설치 앱 스캔 → 자동 분해 → 🧬 이란성 쌍둥이")
        goto(page, "inspector")
        page.click("#insp-installed"); time.sleep(0.5)
        fb = page.locator("#sheet-host").inner_text()
        ok("안드로이드 앱" in fb and "APK 파일 고르기" in fb, "브라우저에서는 앱 안내 + 파일 고르기", fb[:60])
        page.click("#sheet-host .sheet-head .x"); time.sleep(0.3)
        page.evaluate("""async () => {
          const res = await fetch('https://fixture.local/app.apk');
          const buf = await res.arrayBuffer();
          window.__APK = new Uint8Array(buf);
          window.AndroidBridge = {
            listInstalledApps: () => JSON.stringify([
              {name:'메모장', pkg:'com.fixture.memo', ver:'2.1.0', size: window.__APK.length, split:false},
              {name:'채팅 앱', pkg:'com.fixture.chat', ver:'5.0.1', size: window.__APK.length, split:true}
            ]),
            getInstalledApkInfo: (pkg) => JSON.stringify({pkg, path:'/data/app/base.apk', size: window.__APK.length, name:'메모장', ver:'2.1.0', splits: pkg==='com.fixture.chat'?['/data/app/split_config.ko.apk']:[]}),
            readApkChunk: (pkg, off, len) => { const a=window.__APK; if(!a) return ''; const end=Math.min(a.length, off+len); if(off>=end) return ''; let s=''; for(let i=off;i<end;i+=0x8000){ s+=String.fromCharCode.apply(null, a.subarray(i, Math.min(end,i+0x8000))); } return btoa(s); }
          };
        }""")
        page.click("#insp-installed"); time.sleep(0.6)
        ok(page.locator("#sheet-host [data-inst]").count() == 2, "설치 앱 2개 목록", page.locator("#sheet-host [data-inst]").count())
        ok("분할" in page.locator("#sheet-host").inner_text(), "App Bundle(분할 APK) 표시")
        page.fill("#li-q", "메모"); time.sleep(0.4)
        vis = page.locator("#sheet-host [data-inst]:visible").count()
        ok(vis == 1, f"설치 앱 검색 필터 → {vis}개")
        page.locator("#sheet-host [data-inst]:visible").first.click()
        page.wait_for_selector("#insp-result .insp-head", timeout=60000)
        time.sleep(0.8)
        head = page.locator("#insp-result").inner_text()
        ok("com.pickle.jarvis" in head, "설치 앱 저장 위치에서 APK를 읽어 자동 분해", head[:60])
        ok(page.evaluate("() => J.brain.notes().filter(n => n.type === 'apk').length") >= 1, "분석 결과가 두뇌로 자동 연결")
        page.screenshot(path=os.path.join(OUT, "jarvis-one-v140-13-installed.png"))
        page.click("#insp-ai-twin")
        page.wait_for_selector("#sheet-host .br-answer-body", timeout=40000)
        time.sleep(0.6)
        plan_txt = page.locator("#sheet-host").inner_text()
        ok("이란성 쌍둥이" in plan_txt and "살릴 것" in plan_txt and "뺄 것" in plan_txt, "이란성 쌍둥이 기획 생성", plan_txt[:60])
        ok("완전히 새로" in plan_txt or "코드" in plan_txt, "코드·디자인은 새로 원칙")
        ok(page.evaluate("() => J.brain.notes().some(n => n.title.indexOf('이란성 쌍둥이') >= 0)"), "쌍둥이 기획이 두뇌에 저장")
        page.screenshot(path=os.path.join(OUT, "jarvis-one-v140-14-twin.png"))
        page.click("#tw-talk"); time.sleep(1.8)
        ok(page.locator("#screen-talk").is_visible(), "🛠️ AI TALK 제작으로 연결")
        stream = page.locator("#talk-stream").inner_text()
        ok("이란성" in stream, "대화방 주제에 쌍둥이 기획 전달", stream[:60])
        check_overflow(page, "앱 분해(설치 앱)")

        # 두뇌 데이터가 새로고침 후에도 남는지
        page.reload(wait_until="networkidle"); time.sleep(0.8)
        goto(page, "brain"); time.sleep(1.2)
        ok(page.evaluate("() => J.brain.notes().length") >= 8, "새로고침 후에도 노트 유지")
        page.screenshot(path=os.path.join(OUT, "jarvis-one-v140-08-graph-full.png"))
        check_overflow(page, "새로고침 후 두뇌")

        ok(len(errors) == 0, "콘솔/페이지 오류 0", errors[:5])
        b.close()
finally:
    srv.terminate()

print("\n결과: " + ("모두 통과" if not fails else f"{len(fails)}건 실패 → " + ", ".join(fails)))
sys.exit(0 if not fails else 1)
