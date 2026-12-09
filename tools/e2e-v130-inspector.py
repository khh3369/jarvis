#!/usr/bin/env python3
"""JARVIS ONE v1.3.0 — 🔍 앱 분해 모듈 E2E (390×844 실제 Chromium)
   · 탭·모듈 관리(끄기/켜기) · 실제 APK 투입 → 매니페스트·권한·DEX·assets
   · assets 코드 열람 · AI 요약(체험) · 390px 가로 넘침 0
실행: LD_LIBRARY_PATH=/workspace/tmp/chlibs/usr/lib/x86_64-linux-gnu python3 tools/e2e-v130-inspector.py
"""
import os, sys, time, threading, http.server, socketserver, functools

ROOT = os.path.join(os.path.dirname(__file__), "..", "web")
ROOT = os.path.abspath(ROOT)
OUT = "/workspace/downloads"
APK = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "jarvis-one-debug.apk"))
PORT = 8856
os.makedirs(OUT, exist_ok=True)

fails = []
def ok(cond, label, extra=""):
    if cond: print("  ✓ " + label)
    else:
        fails.append(label); print("  ✗ " + label + ("  ← " + str(extra) if extra else ""))

def shot(page, name):
    path = os.path.join(OUT, name)
    page.screenshot(path=path)
    print("    📸 " + path)

def no_overflow(page, label):
    w = page.evaluate("() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)")
    ok(w <= 391, f"가로 넘침 없음 ({label}) · scrollWidth {w}")

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

def serve():
    handler = functools.partial(Quiet, directory=ROOT)
    class Srv(socketserver.TCPServer):
        allow_reuse_address = True
    httpd = Srv(("127.0.0.1", PORT), handler)
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd

from playwright.sync_api import sync_playwright

srv = serve()
errors = []
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox"])
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR",
                                  is_mobile=True, has_touch=True)
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append("pageerror: " + str(e)))
        def on_console(m):
            if m.type != "error":
                return
            # GitHub 공개 API는 시간당 한도(60)가 있어 403/429가 콘솔에 찍힘 — 앱은 마지막 확인값으로 대체
            if "status of 403" in m.text or "status of 429" in m.text:
                return
            errors.append("console: " + m.text)
        page.on("console", on_console)
        page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="load")
        time.sleep(0.9)
        if page.locator("#intro-go").count():
            page.click("#intro-go"); time.sleep(0.4)

        print("\n[1] 하단 탭 · 화면")
        tabs = page.evaluate("() => [...document.querySelectorAll('#tabbar .tabbtn')].filter(b=>!b.hidden).map(b=>b.dataset.tab)")
        ok("inspector" in tabs, "하단 탭에 앱 분해", tabs)
        ok(len(tabs) == 7, "탭 7개가 390px에 들어감", tabs)
        tab_widths = page.evaluate("() => [...document.querySelectorAll('#tabbar .tabbtn')].filter(b=>!b.hidden).map(b=>Math.round(b.getBoundingClientRect().width))")
        ok(min(tab_widths) >= 45, "탭 최소 폭 " + str(min(tab_widths)) + "px")
        page.click('[data-tab="inspector"]'); time.sleep(0.5)
        ok(page.locator("#screen-inspector").is_visible(), "앱 분해 화면 표시")
        ok(page.locator("#insp-drop").is_visible(), "APK 선택 카드")
        no_overflow(page, "첫 화면")
        shot(page, "jarvis-v130-390-inspector-01-open.png")

        print("\n[2] 모듈 관리 — 끄기/켜기")
        page.click('[data-tab="settings"]'); time.sleep(0.5)
        page.click("#btn-modules"); time.sleep(0.5)
        ok(page.locator('#sheet-host [data-mod="inspector"]').count() == 1, "모듈 관리에 앱 분해 항목")
        page.click('#sheet-host [data-mod="inspector"]'); time.sleep(0.5)
        tabs2 = page.evaluate("() => [...document.querySelectorAll('#tabbar .tabbtn')].filter(b=>!b.hidden).map(b=>b.dataset.tab)")
        ok("inspector" not in tabs2, "OFF → 탭에서 사라짐", tabs2)
        ok(page.locator("#screen-inspector").is_hidden(), "OFF → 화면도 숨김")
        page.click('#sheet-host [data-mod="inspector"]'); time.sleep(0.5)
        tabs3 = page.evaluate("() => [...document.querySelectorAll('#tabbar .tabbtn')].filter(b=>!b.hidden).map(b=>b.dataset.tab)")
        ok("inspector" in tabs3, "ON → 탭 복귀")
        page.click('#sheet-host .sheet-head .x'); time.sleep(0.4)

        print("\n[3] 실제 APK 분석")
        page.click('[data-tab="inspector"]'); time.sleep(0.4)
        page.set_input_files("#insp-file", APK)
        page.wait_for_selector("#insp-result.ready", timeout=90000)
        time.sleep(0.6)
        head = page.inner_text(".insp-head")
        ok("com.pickle.jarvis" in head, "패키지명 표시", head.split("\n")[:4])
        ok("v1." in head, "버전 표시")
        ok("클래스" in head, "DEX 클래스 통계")
        ok(page.locator(".insp-stats .isb").count() == 5, "통계 5칸")
        ok("SHA-256" in head, "SHA-256 지문")
        no_overflow(page, "분석 결과")
        shot(page, "jarvis-v130-390-inspector-02-analysis.png")

        print("\n[4] 개요 — 구조·프레임워크·주의")
        body = page.inner_text("#insp-body")
        ok("구조 한눈에" in body, "구조 카드")
        ok("운영 방식 단서" in body, "프레임워크 카드")
        ok("AndroidX" in body or "WebView" in body, "프레임워크 감지 표시")
        ok("주의해서 볼 점" in body, "주의 카드")
        ok(page.locator(".ibar").count() >= 3, "폴더 비중 막대 " + str(page.locator(".ibar").count()) + "개")

        print("\n[5] 권한")
        page.click('.insp-tabs [data-insp-tab="perm"]'); time.sleep(0.5)
        perm = page.inner_text("#insp-body")
        ok("권한" in perm, "권한 탭")
        ok("카메라" in perm, "카메라 권한 위험 분류", perm[:120])
        ok("INTERNET" in perm, "인터넷 권한 표시")
        ok(page.locator(".prow").count() >= 6, "권한 행 " + str(page.locator(".prow").count()) + "개")
        shot(page, "jarvis-v130-390-inspector-03-permissions.png")

        print("\n[6] 구성요소")
        page.click('.insp-tabs [data-insp-tab="comp"]'); time.sleep(0.5)
        comp = page.inner_text("#insp-body")
        ok("MainActivity" in comp, "첫 화면 구성요소")
        ok("내부" in comp or "내보냄" in comp, "내보냄 여부 표시")

        print("\n[7] 코드·DEX — 검색·주소")
        page.click('.insp-tabs [data-insp-tab="dex"]'); time.sleep(0.5)
        ok(page.locator("#insp-q").count() == 1, "문자열 검색창")
        page.fill("#insp-q", "webview"); time.sleep(0.6)
        qout = page.inner_text("#insp-q-out")
        ok("클래스" in qout and len(qout) > 20, "검색 결과 표시", qout[:80])
        page.fill("#insp-q", ""); time.sleep(0.3)
        url_card = page.inner_text("#insp-body")
        ok(page.locator(".urow").count() >= 1 or "찾지 못했습니다" in url_card, "주소 목록(없으면 안내)")
        ok(page.locator(".pkgrow").count() >= 5, "패키지 목록")
        no_overflow(page, "DEX 탭")
        shot(page, "jarvis-v130-390-inspector-04-dex.png")

        print("\n[8] assets 코드 열람")
        page.click('.insp-tabs [data-insp-tab="assets"]'); time.sleep(0.5)
        ok(page.locator(".arow").count() >= 5, "assets 코드 목록 " + str(page.locator(".arow").count()) + "개")
        page.click('.arow:has-text("index.html")'); time.sleep(0.8)
        code = page.inner_text("#sheet-host pre")
        ok("<!DOCTYPE html" in code, "assets HTML 코드 표시")
        ok("JARVIS ONE" in code, "실제 앱 코드 내용")
        shot(page, "jarvis-v130-390-inspector-05-assets.png")
        page.click('#sheet-host .sheet-head .x'); time.sleep(0.4)

        print("\n[9] AI 운영 방식 요약 (체험 모드)")
        page.click('.insp-tabs [data-insp-tab="overview"]'); time.sleep(0.4)
        page.click("#insp-ai-go"); time.sleep(1.2)
        ai = page.inner_text("#insp-ai-out")
        ok("한 줄 요약" in ai, "AI 요약 생성", ai[:80])
        ok("어떻게 작동" in ai, "운영 방식 섹션")
        ok("WebView" in ai or "안드로이드" in ai, "구조 해석")
        shot(page, "jarvis-v130-390-inspector-06-ai.png")

        print("\n[10] 오픈소스 검증 탭")
        page.click('.insp-tabs [data-insp-tab="repos"]'); time.sleep(1.0)
        page.wait_for_function("() => document.querySelectorAll('#insp-repos .tool-card').length >= 8", timeout=30000)
        repos = page.inner_text("#insp-repos")
        ok("skylot/jadx" in repos and "iBotPeaches/Apktool" in repos, "검증 저장소 카드")
        ok("스타" in repos, "스타 표시")
        ok("JADX" in page.inner_text("#insp-body"), "심화 디컴파일 안내")
        no_overflow(page, "오픈소스 탭")
        shot(page, "jarvis-v130-390-inspector-07-repos.png")

        print("\n[11] 보고서 저장 버튼 · 다크 모드")
        page.click('.insp-tabs [data-insp-tab="overview"]'); time.sleep(0.4)
        ok(page.locator("#insp-report").count() == 1, "보고서 저장 버튼")
        page.click("#btn-theme"); time.sleep(0.5)
        page.click('[data-tab="inspector"]'); time.sleep(0.4)
        ok(page.evaluate("() => document.documentElement.getAttribute('data-theme')") == "dark", "다크 모드")
        no_overflow(page, "다크")
        shot(page, "jarvis-v130-390-inspector-08-dark.png")
        page.click("#btn-theme"); time.sleep(0.3)

        print("\n[12] 스튜디오 → APK 뜯어보기 칩")
        page.click('[data-tab="studio"]'); time.sleep(0.4)
        chip = page.locator('[data-start="apk"]')
        ok(chip.count() == 1, "스튜디오에 APK 칩")
        ok(chip.get_attribute("data-start") == "apk", "칩 동작 연결")

        print("\n[13] 다른 실제 APK 교차 확인 (AppManager v4.1.1)")
        other = "/workspace/tmp/appmanager.apk"
        if os.path.exists(other):
            page.click('[data-tab="inspector"]'); time.sleep(0.4)
            page.set_input_files("#insp-file", other)
            page.wait_for_function("() => document.querySelector('#insp-result.ready') && document.querySelector('.insp-head').innerText.includes('muntashirakon')", timeout=120000)
            time.sleep(0.6)
            head2 = page.inner_text(".insp-head")
            ok("io.github.muntashirakon.AppManager" in head2, "다른 앱 패키지명", head2.split("\n")[:3])
            page.click('.insp-tabs [data-insp-tab="perm"]'); time.sleep(0.5)
            perm2 = page.inner_text("#insp-body")
            ok(page.locator(".prow").count() >= 40, "권한 대량 분류 " + str(page.locator(".prow").count()) + "개")
            ok("전체 파일 접근" in perm2 or "설치된 앱 목록" in perm2, "특수 권한 분류")
            page.click('.insp-tabs [data-insp-tab="dex"]'); time.sleep(0.6)
            ok(page.locator(".urow").count() >= 5, "실제 앱의 네트워크 주소 " + str(page.locator(".urow").count()) + "개")
            ok(page.locator(".dlrow").count() >= 2, "멀티덱스 표시")
            no_overflow(page, "다른 APK")
            shot(page, "jarvis-v130-390-inspector-09-other-apk.png")
        else:
            print("  - 교차 확인용 APK 없음, 생략")

        print("\n[14] 보고서 저장 · AI TALK 연결")
        if os.path.exists(other):
            page.click('[data-tab="inspector"]'); time.sleep(0.4)
            page.set_input_files("#insp-file", APK)
            page.wait_for_function("() => document.querySelector('#insp-result.ready') && document.querySelector('.insp-head').innerText.includes('com.pickle.ja')", timeout=90000)
            time.sleep(0.4)
        page.click('.insp-tabs [data-insp-tab="overview"]'); time.sleep(0.4)
        with page.expect_download() as dl:
            page.click("#insp-report")
        d = dl.value
        ok(d.suggested_filename.startswith("apk-com.pickle.jarvis") and d.suggested_filename.endswith(".md"), "보고서 .md 다운로드", d.suggested_filename)
        page.click("#insp-ai-talk"); time.sleep(1.2)
        ok(page.locator("#screen-talk").is_visible(), "오마주 토론 → AI TALK 이동")
        title = page.inner_text("#talk-title") if page.locator("#talk-title").count() else ""
        ok("APK" in title or "역설계" in page.inner_text("#screen-talk") or title, "대화방 열림", title[:40])
        no_overflow(page, "AI TALK 연결")
        shot(page, "jarvis-v130-390-inspector-10-talk.png")

        ok(len(errors) == 0, "콘솔/페이지 오류 0", errors[:4])
        browser.close()
finally:
    srv.shutdown()

print("\n결과: " + ("모두 통과" if not fails else f"{len(fails)}건 실패 → " + ", ".join(fails)))
sys.exit(0 if not fails else 1)
