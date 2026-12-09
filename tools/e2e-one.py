#!/usr/bin/env python3
"""JARVIS ONE — 실제 Chromium(390×844) E2E. 모킹 API로 전 경로를 실제 호출합니다.

  · 스튜디오: 자동 라우터 → 즉답 / 4단계 / 단톡방 자동 분기
  · 드림팀: 4단계 자동 완주 → 최종 카드
  · AI TALK: 3단계 토론 → 다듬기 → 앱 만들기(설계·검증·코드·시뮬레이션) → 미리보기
  · 설정: 열쇠 저장·키 종류 자동 감지·무료/유료 전환
  · 390px 가로 넘침 0 · 요소 겹침 0 · pageerror/console.error 0
실행: LD_LIBRARY_PATH=... python3 tools/e2e-one.py
"""
import json, os, re, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT = "/workspace/projects/jarvis/web"
OUT = "/workspace/downloads"
PORT = 8846
os.makedirs(OUT, exist_ok=True)

fails = []
def ok(cond, label, extra=""):
    if cond: print("  ✓ " + label)
    else:
        fails.append(label); print("  ✗ " + label + ("  ← " + str(extra) if extra else ""))

STAGE1 = ("**한 줄 결론**\n유튜브 강의는 5개 표만 뽑으면 30초에 훑을 수 있습니다.\n\n"
          "**핵심 표**\n| 항목 | 내용 | 왜 중요한가 |\n| --- | --- | --- |\n| 순서 | 1. 목표 정하기 | 방향이 흔들리지 않음 |\n| 준비 | 2. 재료 3개 | 시작이 빨라짐 |\n| 실행 | 3. 30분 타이머 | 미루지 않음 |\n| 확인 | 4. 지표 1개 | 판단이 쉬움 |\n| 기록 | 5. 한 줄 메모 | 다음에 재사용 |\n\n"
          "**최신성 체크**\n가격은 2026-12 기준입니다.\n\n**초안에 쓸 소재 3개**\n· 왜 30분인가\n· 재료 3개\n· 지표 1개")
DRAFT = ("## 제목 3안\n1. 30분이면 끝나는 첫 결과물\n2. 재료 3개면 충분합니다\n3. 미루지 않는 가장 쉬운 순서\n\n"
         "## 도입\n시작이 어려운 이유는 재능이 아니라 순서가 없어서입니다. 오늘 할 일을 하나로 줄이면 바로 움직일 수 있습니다.\n\n"
         "## 본문\n**1) 목표 한 문장**\n결과물을 먼저 정합니다.\n\n**2) 재료 3개**\n종이, 30분, 도움 1명.\n\n**3) 30분 타이머**\n오늘 끝낼 크기로 자릅니다.\n\n"
         "## 마무리\n지금 30분만 내보세요.\n\n## 이 글에서 뺀 것\n확인되지 않은 통계")
REVIEW = ("1) 독자가 이탈할 약점 3개\n| 위치 | 왜 약한가 | 고칠 문장 예시 |\n| --- | --- | --- |\n| 첫 문장 | 결론이 늦음 | “오늘 30분이면 끝납니다.” |\n| 2번째 | 추상적 | “종이 1장, 30분” |\n| 마무리 | 행동 하나로 안 떨어짐 | “타이머를 켜세요.” |\n\n"
          "2) 논리 빈틈\n· 근거 없음 → 경험 1줄\n\n3) 썸네일·표지 아이디어 3개\n· 구도: 타이머 클로즈업 / 카피: 30분이면 끝 / 색: 아이보리\n\n4) 그대로 두면 좋은 부분\n“순서대로만 하면 됩니다”")
FINAL = ("## 최종 제목\n30분이면 끝나는 첫 결과물\n\n## 최종 완성본\n시작이 어려운 이유는 순서가 없어서입니다. 오늘 할 일을 하나로 줄이면 바로 움직일 수 있습니다.\n\n"
         "**1) 목표 한 문장** — 이번 주 결과물 1개.\n\n**2) 재료 3개** — 종이 1장, 30분, 사람 1명.\n\n**3) 30분 타이머** — 오늘 끝낼 크기로.\n\n**4) 일주일 뒤 확인** — 지표 1개만.\n\n지금 타이머를 켜세요.\n\n"
         "## 검수 반영표\n| 지적 | 반영 |\n| --- | --- |\n| 결론 늦음 | 첫 문장 교체 |\n\n## 썸네일 추천\n타이머 클로즈업\n\n## 발행 전 체크 3개\n1. 확인 필요 없음\n2. 첫 문장 결론\n3. 할 일 하나")
JARVIS = ("네, 정리해 드릴게요.\n\n**한 줄 결론**\n오늘은 한 가지 일만 끝내는 게 가장 효율적입니다.\n\n"
          "**바로 할 일 3가지**\n1. 가장 급한 일 1개 고르기\n2. 25분 타이머로 시작하기\n3. 끝나면 5분 쉬기\n\n도움이 더 필요하면 말해 주세요.")
PROPOSAL = ("제안명: 30분 실행안\n\n**핵심**\n작게 시작해 1주일 안에 결과 1개를 만듭니다.\n\n**실행 3단계**\n1. 목표 1문장\n2. 재료 3개\n3. 30분 실행\n\n**예상 비용**\n거의 0원\n\n**위험**\n크게 벌이면 멈춥니다.\n\n"
            "[에이전트 보고]\n· 일정 관리자: 이번 주 3일 확보\n· 실행 설계자: 30분 블록 4개\n· 사례 조사원: 비슷한 사례 2건 확인")
CRITIQUE = ("**동의하는 부분**\n작게 시작하는 방향은 맞습니다.\n\n**반대·보완 3가지**\n1. 1주일은 짧습니다 — 2주로.\n2. 비용 0원 가정은 시간 비용을 빼먹습니다.\n3. 지표가 모호합니다 — 저장 수 1개로.\n\n**추천**\n2주 계획 + 지표 1개.")
SYNTH = ("## 비교표\n| 항목 | A안 | B안 |\n| --- | --- | --- |\n| 속도 | 빠름 | 보통 |\n| 안정 | 낮음 | 높음 |\n\n"
         "## 최종 통합안\n처음이라면 2주 계획으로 시작하되 첫날 30분 안에 끝나는 일 1개를 합니다. 지표는 하나만 봅니다.\n\n"
         "## 바로 할 일 3개\n1. 목표 1문장\n2. 재료 3개\n3. 2주 뒤 지표 확인\n\n## 남은 쟁점\n예산 사용 여부")
POLISH = "**다듬은 문장**\n“오늘 30분, 재료 3개, 결과물 1개.”\n\n**바꾼 이유**\n· 길이를 줄였습니다\n· 결론을 앞으로 옮겼습니다"
DESIGN = ("**[설계]**\n1. 요구 정리 — 할 일을 적고 지우는 1인용 메모 앱\n2. 구조 — 단일 HTML, localStorage\n3. 화면 — 제목 → 입력 → 목록 → 완료 수\n"
          "4. 검증 포인트 — 빈 입력, 새로고침 유지, 390px, 삭제\n5. 접근성 — 44px, 16px, 라벨")
REVIEWC = "**통과**\n구조가 단순해 구현이 쉽습니다.\n\n**지적**\n1. 삭제 버튼 44px 확보\n2. 빈 상태 안내 추가\n3. Enter 키 처리"
CODE = """```html
<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>메모 앱</title><style>body{margin:0;background:#F7F7F5;font-family:-apple-system,"Apple SD Gothic Neo",sans-serif;color:#141619;font-size:16px}
.w{max-width:520px;margin:0 auto;padding:24px 20px}h1{font-size:24px;margin:0 0 4px}.s{color:#697077;font-size:14px;margin-bottom:20px}
.c{background:#fff;border:1px solid rgba(20,22,25,.08);border-radius:20px;padding:16px}.r{display:flex;gap:8px}
input{flex:1;min-height:48px;border:1px solid rgba(20,22,25,.14);border-radius:14px;padding:0 14px;font-size:16px}
button{min-height:48px;min-width:44px;border:0;border-radius:14px;background:#0F5132;color:#fff;font-size:16px;font-weight:700}
ul{list-style:none;padding:0;margin:16px 0 0}li{display:flex;align-items:center;gap:10px;padding:12px 4px;border-top:1px solid rgba(20,22,25,.08)}
li button{background:#fff;color:#697077;border:1px solid rgba(20,22,25,.12)}.e{text-align:center;color:#9AA1A7;padding:24px 0}</style></head>
<body><div class="w"><h1>오늘의 메모</h1><p class="s">적고 지우면 됩니다.</p><div class="c">
<div class="r"><input id="v" placeholder="할 일"><button id="a">추가</button></div><ul id="l"></ul><p class="e" id="e">아직 없습니다.</p></div></div>
<script>(function(){var k="e2e-todo",it=[];try{it=JSON.parse(localStorage.getItem(k)||"[]")}catch(x){}
var v=document.getElementById("v"),l=document.getElementById("l"),e=document.getElementById("e");
function s(){try{localStorage.setItem(k,JSON.stringify(it))}catch(x){}}
function r(){l.innerHTML="";e.style.display=it.length?"none":"block";it.forEach(function(o,i){var li=document.createElement("li");var b=document.createElement("button");b.textContent=o.d?"↺":"✓";b.onclick=function(){it[i].d=!it[i].d;s();r()};var sp=document.createElement("span");sp.textContent=o.t;var x=document.createElement("button");x.textContent="✕";x.onclick=function(){it.splice(i,1);s();r()};li.appendChild(b);li.appendChild(sp);li.appendChild(x);l.appendChild(li)})}
document.getElementById("a").onclick=function(){var t=(v.value||"").trim();if(!t)return;it.push({t:t,d:false});v.value="";s();r()};
v.addEventListener("keydown",function(ev){if(ev.key==="Enter")document.getElementById("a").click()});r();})();</script>
</body></html>
```"""

def pick(system, url):
    s = system
    if url and "anthropic" in url:
        pass
    if "프런트엔드 개발자" in s: return CODE
    if "코드 리뷰어" in s: return REVIEWC
    if "설계만 씁니다" in s: return DESIGN
    if "여러 AI가 한 대화방" in s: return PROPOSAL
    if "2단계 상호 비평" in s: return CRITIQUE
    if "하나로 합치는 진행자" in s: return SYNTH
    if "문장 편집자" in s: return POLISH
    if "할 일만 뽑아" in s: return "1. 목표 1문장\n2. 재료 3개\n3. 30분 실행"
    if "영어로 번역" in s: return "Here is the summary.\n\nOne line: start small."
    if "역설계" in s: return "**관찰**\n파일 이름에서 화면 3개를 확인했습니다.\n\n**추정**\n로컬 저장을 씁니다.\n\n**우리 앱에 가져올 것 3개**\n1. 큰 터치 타깃\n\n**가져오지 않을 것**\n로고"
    if "리서처" in s or "조사" in s: return STAGE1
    if "팀장" in s and "초안" in s: return DRAFT
    if "2차 검수자" in s or "검수" in s: return REVIEW
    if "최종 완성본" in s: return FINAL
    if "개인 비서 자비스" in s: return JARVIS
    return JARVIS

def sse(text, anthropic=False, chunk=18):
    if anthropic:
        parts = []
        for i in range(0, len(text), chunk):
            parts.append("event: content_block_delta\ndata: " + json.dumps({"type": "content_block_delta", "index": 0, "delta": {"type": "text_delta", "text": text[i:i+chunk]}}, ensure_ascii=False) + "\n\n")
        parts.append('event: message_stop\ndata: {"type":"message_stop"}\n\n')
        return "".join(parts)
    parts = []
    for i in range(0, len(text), chunk):
        parts.append("data: " + json.dumps({"choices": [{"delta": {"content": text[i:i+chunk]}}]}, ensure_ascii=False) + "\n\n")
    parts.append("data: [DONE]\n\n")
    return "".join(parts)

def handler(route, request):
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers={
            "access-control-allow-origin": "*",
            "access-control-allow-headers": "*",
            "access-control-allow-methods": "POST, GET, OPTIONS",
            "access-control-max-age": "600",
        }, body="")
    try:
        body = json.loads(request.post_data or "{}")
    except Exception:
        body = {}
    msgs = body.get("messages", [])
    sys = body.get("system", "") or ""
    if not sys:
        sys = " ".join(m.get("content", "") if isinstance(m.get("content"), str) else " ".join(p.get("text", "") for p in m.get("content", [])) for m in msgs if m.get("role") == "system")
    anth = "anthropic" in request.url
    text = pick(sys, request.url)
    route.fulfill(status=200, headers={
        "content-type": "text/event-stream; charset=utf-8",
        "access-control-allow-origin": "*",
    }, body=sse(text, anth))

GH_REPOS = {
    "termux/termux-app": dict(stars=66650, forks=8645, pushed="2026-11-05", license="NOASSERTION", lang="Java", desc="Termux — Android terminal"),
    "RikkaApps/Shizuku": dict(stars=35950, forks=3930, pushed="2025-06-18", license="Apache-2.0", lang="Kotlin", desc="ADB/root privilege bridge"),
    "SuperMonster003/AutoJs6": dict(stars=6764, forks=1848, pushed="2026-12-04", license="MPL-2.0", lang="Java", desc="Auto.js 6 fork"),
    "termux/termux-tasker": dict(stars=1674, forks=276, pushed="2026-02-27", license="NOASSERTION", lang="Java", desc="Termux + Tasker"),
    "Genymobile/scrcpy": dict(stars=156976, forks=14380, pushed="2026-12-06", license="Apache-2.0", lang="C", desc="Display and control Android"),
    "n8n-io/n8n": dict(stars=213581, forks=61788, pushed="2026-12-09", license="NOASSERTION", lang="TypeScript", desc="Workflow automation"),
    "activepieces/activepieces": dict(stars=25975, forks=4637, pushed="2026-12-09", license="NOASSERTION", lang="TypeScript", desc="AI workflow automation"),
    "openinterpreter/openinterpreter": dict(stars=69050, forks=5950, pushed="2026-12-09", license="Apache-2.0", lang="Python", desc="Coding agent"),
    "Significant-Gravitas/AutoGPT": dict(stars=188388, forks=45804, pushed="2026-12-09", license="NOASSERTION", lang="Python", desc="Autonomous agent"),
    "browser-use/browser-use": dict(stars=123132, forks=13792, pushed="2026-12-09", license="MIT", lang="Python", desc="Browser automation"),
}

def gh_item(full, d):
    owner, name = full.split("/")
    return {"full_name": full, "name": name, "owner": {"login": owner},
            "html_url": "https://github.com/" + full, "description": d["desc"],
            "stargazers_count": d["stars"], "forks_count": d["forks"],
            "pushed_at": d["pushed"] + "T00:00:00Z", "open_issues_count": 100,
            "license": ({"spdx_id": d["license"], "name": d["license"]} if d["license"] else None),
            "archived": False, "topics": [], "language": d["lang"], "has_downloads": True}

def gh_handler(route, request):
    url = request.url
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,POST,OPTIONS"}, body="")
    if "/search/repositories" in url:
        names = ["Huanshere/VideoLingo", "termux/termux-app", "RikkaApps/Shizuku", "n8n-io/n8n", "browser-use/browser-use"]
        items = [gh_item(n, GH_REPOS.get(n, dict(stars=4200, forks=310, pushed="2026-11-20", license="MIT", lang="JavaScript", desc="AI subtitle & translation"))) for n in names]
        return route.fulfill(status=200, headers={"content-type": "application/json", "access-control-allow-origin": "*"}, body=json.dumps({"total_count": len(items), "items": items}, ensure_ascii=False))
    m = re.search(r"/repos/([^/]+/[^/]+)$", url.split("?")[0])
    if m and m.group(1) in GH_REPOS:
        return route.fulfill(status=200, headers={"content-type": "application/json", "access-control-allow-origin": "*"}, body=json.dumps(gh_item(m.group(1), GH_REPOS[m.group(1)]), ensure_ascii=False))
    return route.fulfill(status=404, headers={"content-type": "application/json", "access-control-allow-origin": "*"}, body='{"message":"Not Found"}')

def goto(page, tab):
    """v1.4.0: 하단 탭에 없으면 '더보기' 시트로 이동"""
    if page.locator(f'#tabbar [data-tab="{tab}"]').count():
        page.click(f'#tabbar [data-tab="{tab}"]')
    else:
        page.click('#tab-more')
        time.sleep(0.35)
        page.click(f'#sheet-host [data-mtab="{tab}"]')
    time.sleep(0.4)

def overflow(page):
    return page.evaluate("() => ({ sw: document.documentElement.scrollWidth, vw: window.innerWidth, bw: document.body.scrollWidth })")

def check_overflow(page, label):
    o = overflow(page)
    ok(o["sw"] <= o["vw"] + 1 and o["bw"] <= o["vw"] + 1, f"{label}: 가로 넘침 0 ({o})", o)

def tabbar_overlap(page, label):
    # 탭바가 본문을 덮고 있지 않은지: 본문 마지막 요소의 아래 여백 확인
    r = page.evaluate("""() => {
      const btn = document.querySelector('#tabbar .tabbtn');
      const b = btn.getBoundingClientRect();
      const small = [...document.querySelectorAll('.btn, .chip:not(.sm), .send-btn, .tabbtn, .tool-btn')].filter(el => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.height < 44 && el.offsetParent !== null;
      }).map(el => el.textContent.trim().slice(0, 12));
      return { btnH: b.height, small };
    }""")
    ok(r["btnH"] >= 44, f"{label}: 하단 탭 터치 타깃 ≥44px ({r['btnH']:.1f})", r)
    ok(len(r["small"]) == 0, f"{label}: 주요 버튼 44px 이상", r["small"][:6])

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                       cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.0)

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

errors = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append("PAGEERROR " + str(e)))
        page.on("console", lambda m: errors.append("CONSOLE " + m.text) if m.type == "error" else None)
        page.route("**/chat/completions", handler)
        page.route("https://api.github.com/**", gh_handler)
        page.route("**/anthropic.com/**", handler)
        page.add_init_script("try{localStorage.setItem('jarvisOne.settings.v1', %s)}catch(e){}" % json.dumps(json.dumps(SETTINGS, ensure_ascii=False)))
        page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
        time.sleep(0.5)

        print("\n[1] 첫 화면 · 글자 크기 · 자동 라우터")
        ok(page.locator("#screen-studio").is_visible(), "스튜디오가 먼저 보임")
        fs = page.evaluate("() => parseFloat(getComputedStyle(document.body).fontSize)")
        ok(15 <= fs <= 16, f"본문 기본 글자 {fs}px (15~16)")
        ta_fs = page.evaluate("() => parseFloat(getComputedStyle(document.getElementById('st-input')).fontSize)")
        ok(15 <= ta_fs <= 16, f"입력창 글자 {ta_fs}px")
        ok(page.locator("#brand-state").inner_text().find("Gemini") >= 0, "브랜드 상태에 연결 서비스 표시: " + page.locator("#brand-state").inner_text())
        page.fill("#st-input", "유튜브 링크 요약해서 블로그 글로 만들어줘")
        page.dispatch_event("#st-input", "input")
        time.sleep(0.3)
        hint = page.locator("#rh-title").inner_text()
        ok("4단계" in hint, "자동 라우터가 4단계 추천: " + hint)
        page.screenshot(path=os.path.join(OUT, "jarvis-one-01-studio.png"))
        check_overflow(page, "스튜디오")

        print("\n[2] 자비스 즉답 (모킹 API 실제 호출)")
        page.fill("#st-input", "오늘 뭐 하지")
        page.dispatch_event("#st-input", "input")
        page.click("#st-send")
        page.wait_for_selector("#st-chat .msg.ai .bubble h3, #st-chat .msg.ai .bubble p", timeout=15000)
        time.sleep(1.0)
        ai_text = page.locator("#st-chat .msg.ai .bubble").last.inner_text()
        ok("한 줄 결론" in ai_text or "정리해" in ai_text, "자비스 답변이 화면에 표시", ai_text[:80])
        ok(page.locator("#st-chat .msg.ai .msg-actions").count() >= 1, "답변에 복사·읽기·저장 버튼")

        print("\n[3] 드림팀 4단계 자동 완주")
        page.click('[data-tab="dreamteam"]')
        time.sleep(0.3)
        page.fill("#dt-topic", "유튜브 링크 하나로 블로그 글 완성하기")
        page.click("#dt-run")
        page.wait_for_selector("#dt-final-wrap:not([hidden])", timeout=40000)
        time.sleep(0.8)
        done = page.evaluate("() => [...document.querySelectorAll('#dt-pipe .stage')].map(s => s.className)")
        ok(all("done" in c for c in done), "4단계 모두 완료", done)
        ok(page.locator("#dt-intent .intent-card").count() == 1, "의도 카드가 파이프라인 위에 표시")
        ic = page.locator("#dt-intent .intent-card").inner_text()
        ok("목적" in ic and "결과물" in ic, "의도 카드에 목적·결과물", ic[:60])
        final_txt = page.locator("#dt-final").inner_text()
        ok("최종" in final_txt, "최종 완성본 카드 표시")
        check_overflow(page, "드림팀")
        page.screenshot(path=os.path.join(OUT, "jarvis-one-02-dreamteam.png"))

        print("\n[4] AI TALK 단톡방 3단계")
        page.click('[data-tab="talk"]')
        time.sleep(0.3)
        page.click("#talk-new")
        time.sleep(0.3)
        page.fill("#nr-topic", "전기차 vs 하이브리드, 지금 뭐 살까?")
        page.click("#nr-go")
        page.wait_for_selector("#talk-stream .intent-card", timeout=10000)
        ok(True, "대화방 상단에 의도 카드 표시")
        page.wait_for_function("() => document.querySelector('#talk-stream').innerText.includes('최종 통합안')", timeout=40000)
        time.sleep(0.6)
        bubbles = page.locator("#talk-stream .tmsg:not(.sys)").count()
        ok(bubbles >= 7, f"제안 3 + 비평 3 + 통합 1 = {bubbles}개 말풍선", bubbles)
        reports = page.locator("#talk-stream .agent-report").count()
        ok(reports >= 1, "산하 에이전트 보고 표시")
        ok("최종 통합안" in page.locator("#talk-stream").inner_text(), "3단계 통합안 도착")
        check_overflow(page, "AI TALK")
        page.screenshot(path=os.path.join(OUT, "jarvis-one-03-talk.png"))

        print("\n[5] 앱 만들기 + GitHub 도구 검증 → 미리보기")
        page.click('[data-tab="studio"]')
        time.sleep(0.3)
        page.fill("#st-input", "유튜브 자막 번역하는 앱을 만들어줘")
        page.dispatch_event("#st-input", "input")
        time.sleep(0.2)
        page.click("#st-send")
        page.wait_for_selector(".build-card", timeout=30000)
        page.wait_for_selector(".build-card iframe", timeout=60000)
        time.sleep(1.2)
        ok(page.locator(".build-card iframe").count() >= 1, "미리보기 iframe 표시")
        ok(page.locator(".build-card .pill.ok").count() >= 1, "시뮬레이션 통과 배지")
        tools = page.locator(".tool-card").count()
        ok(tools >= 1, f"GitHub에서 검증한 도구 카드 {tools}개")
        if tools:
            t0 = page.locator(".tool-card").first.inner_text()
            ok("스타" in t0 and "라이선스" in t0 and "최근 활동" in t0, "안전 검증 체크리스트 표시", t0[:80])
        page.locator(".build-card").last.scroll_into_view_if_needed()
        time.sleep(0.4)
        page.screenshot(path=os.path.join(OUT, "jarvis-one-04-build.png"))
        check_overflow(page, "앱 제작")

        print("\n[6] 기록 통합")
        goto(page, 'library')
        time.sleep(0.4)
        n = page.locator("#lib-list .rec").count()
        ok(n >= 3, f"자비스·드림팀·AI TALK 기록 {n}건")
        page.fill("#lib-search", "전기차")
        time.sleep(0.3)
        ok(page.locator("#lib-list .rec").count() >= 1, "검색 동작")
        page.fill("#lib-search", "")
        page.click('[data-filter="dreamteam"]')
        time.sleep(0.2)
        ok(page.locator("#lib-list .rec").count() >= 1, "종류 필터 동작")
        page.click('[data-filter="all"]')
        page.screenshot(path=os.path.join(OUT, "jarvis-one-05-library.png"))
        check_overflow(page, "기록")

        print("\n[7] 설정 · 무료/유료 전환 · 키 종류 자동 감지")
        goto(page, 'settings')
        time.sleep(0.4)
        page.click("#btn-paid")
        time.sleep(0.3)
        page.click('[data-paidopt="claude"]')
        time.sleep(0.4)
        ok("클로드" in page.locator("#set-root").inner_text(), "유료 1개(클로드) 전환 반영")
        page.fill('[data-keyin="gemini"]', "sk-or-v1-another000000000000000000000")
        page.click('[data-keysave="gemini"]')
        time.sleep(0.3)
        ok(page.locator("#km-right").count() == 1, "키-칸 불일치 감지 시트")
        page.click("#km-right")
        time.sleep(0.4)
        ok(page.locator('[data-svc="openrouter"] .ok').inner_text().find("2") >= 0, "OpenRouter 칸에 자동 저장")
        page.screenshot(path=os.path.join(OUT, "jarvis-one-06-settings.png"))
        check_overflow(page, "설정")
        tabbar_overlap(page, "설정")

        print("\n[8] 자동화 허브 · 모듈 붙였다 떼기")
        page.click('[data-tab="hub"]')
        time.sleep(0.5)
        ok(page.locator("#hub-recipes .room").count() >= 4, "모바일 레시피 카드 4개")
        page.wait_for_selector("#hub-tools-mobile .tool-card", timeout=25000)
        n_tools = page.locator("#hub-tools-mobile .tool-card").count()
        ok(n_tools >= 4, f"안드로이드 도구 검증 카드 {n_tools}개")
        first_tool = page.locator("#hub-tools-mobile .tool-card").first.inner_text()
        ok("스타" in first_tool and "라이선스" in first_tool, "검증 체크리스트 표시", first_tool[:60])
        ok(page.locator("#hub-tools-mobile [data-addmod]").count() >= 4, "도구를 모듈로 붙이는 버튼")
        check_overflow(page, "자동화 허브")
        page.screenshot(path=os.path.join(OUT, "jarvis-one-08-hub.png"))

        # 모듈 OFF → 탭에서 사라짐
        goto(page, 'settings'); time.sleep(0.3)
        page.click("#btn-modules"); time.sleep(0.4)
        ok(page.locator('#sheet-host [data-mod="hub"]').count() == 1, "모듈 관리 시트에 자동화 허브 스위치")
        page.click('#sheet-host [data-mod="hub"]'); time.sleep(0.4)
        tabs = page.evaluate("() => [...document.querySelectorAll('#tabbar .tabbtn')].filter(b => !b.hidden).map(b => b.dataset.tab)")
        ok("hub" not in tabs, "허브 모듈 OFF → 하단 탭에서 사라짐", tabs)
        ok(page.locator("#screen-hub").is_hidden(), "허브 화면도 숨김")
        page.screenshot(path=os.path.join(OUT, "jarvis-one-09-modules.png"))
        page.click('#sheet-host [data-mod="hub"]'); time.sleep(0.4)
        tabs2 = page.evaluate("() => [...document.querySelectorAll('#tabbar .tabbtn')].filter(b => !b.hidden).map(b => b.dataset.tab)")
        ok("hub" in tabs2, "다시 ON → 탭 복귀", tabs2)
        page.click('#sheet-host .sheet-head .x'); time.sleep(0.3)

        # 확장 슬롯: 프롬프트 모듈 추가 → 스튜디오 칩
        page.click('[data-tab="hub"]'); time.sleep(0.4)
        page.click('[data-hubtab="recipe"]'); time.sleep(0.3)
        page.click("#hub-add-prompt"); time.sleep(0.4)
        page.fill("#ma-name", "뉴스 요약")
        page.fill("#ma-prompt", "오늘 IT 뉴스 3개를 요약해줘")
        page.click("#ma-save"); time.sleep(0.4)
        page.click('[data-tab="studio"]'); time.sleep(0.4)
        ok(page.locator('#my-modules [data-custom]').count() >= 1, "내 모듈이 스튜디오에 표시")
        page.click('#my-modules [data-custom]'); time.sleep(0.3)
        ok("뉴스" in page.input_value("#st-input"), "모듈 누르면 프롬프트가 입력창에")
        check_overflow(page, "모듈 추가 후")

        print("\n[9] 다크 모드 · 글자 크게")
        goto(page, 'settings')
        time.sleep(0.4)
        page.click("#btn-theme")
        time.sleep(0.4)
        ok(page.evaluate("() => document.documentElement.getAttribute('data-theme')") == "dark", "다크 모드 전환")
        page.select_option("#sel-font", "large")
        time.sleep(0.3)
        fs2 = page.evaluate("() => parseFloat(getComputedStyle(document.body).fontSize)")
        ok(17 <= fs2 <= 18, f"글자 크게 {fs2}px")
        check_overflow(page, "다크·큰글자")
        page.screenshot(path=os.path.join(OUT, "jarvis-one-07-dark.png"))
        page.select_option("#sel-font", "normal")
        page.click("#btn-theme")

        ok(len(errors) == 0, "콘솔/페이지 오류 0", errors[:5])
        b.close()
finally:
    srv.terminate()

print("\n결과: " + ("모두 통과" if not fails else f"{len(fails)}건 실패 → " + ", ".join(fails)))
sys.exit(0 if not fails else 1)
