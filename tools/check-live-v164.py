#!/usr/bin/env python3
"""알파 에이전트 v1.6.4 — 배포된 라이브 사이트 스모크 테스트

- https://khh3369.github.io/jarvis/web/ 에서 본체 1.6.4 · Zero-Clutter 홈 ·
  카테고리 서랍(지식 도서관) · 390px 넘침 0 · 콘솔 오류 0 을 확인합니다.
- https://khh3369.github.io/jarvis/jarvis-one-debug.apk 의 크기·SHA-256 도 확인합니다.
실행: LD_LIBRARY_PATH=/workspace/work/libs/extract/usr/lib/x86_64-linux-gnu python3 tools/check-live-v164.py
"""
import hashlib, json, sys, urllib.request
from playwright.sync_api import sync_playwright

LIVE = "https://khh3369.github.io/jarvis/web/"
APK = "https://khh3369.github.io/jarvis/jarvis-one-debug.apk"
SIZE = 4303612
SHA = "32b831e120774e9a4e5a102451351baa812f3a9ef9b49ffe6d34b5ffe0fd1fd8"

fails = []
def ok(c, label, extra=""):
    if c: print("  \u2713 " + label)
    else:
        fails.append(label); print("  \u2717 " + label + ("  \u2190 " + str(extra) if extra != "" else ""))

print("\n[A] 배포된 APK")
try:
    req = urllib.request.Request(APK, method="GET")
    with urllib.request.urlopen(req, timeout=60) as r:
        data = r.read()
    ok(r.status == 200, "APK 200")
    ok(len(data) == SIZE, "APK 크기 %d" % SIZE, len(data))
    ok(hashlib.sha256(data).hexdigest() == SHA, "APK SHA-256 일치", hashlib.sha256(data).hexdigest()[:16])
    ok(data[:2] == b"PK", "APK(ZIP) 헤더")
except Exception as e:
    ok(False, "APK 내려받기", e)

print("\n[B] 지식 매니페스트 (본체와 분리된 데이터)")
try:
    with urllib.request.urlopen(LIVE + "knowledge/index.json", timeout=25) as r:
        idx = json.loads(r.read().decode("utf-8"))
    ok(idx.get("appVersionHint") == "1.6.4", "appVersionHint 1.6.4", idx.get("appVersionHint"))
    ok(len(idx.get("fields", [])) == 8, "분야 8개", len(idx.get("fields", [])))
    ok(len(idx.get("editions", [])) >= 7, "권 ≥7", len(idx.get("editions", [])))
except Exception as e:
    ok(False, "knowledge/index.json", e)

print("\n[C] 라이브 앱 (390×844)")
errs = []
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, service_workers="block")
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" and "Failed to load resource" not in (m.text or "") else None)
    pg.add_init_script("try{localStorage.setItem('jarvisOne.settings.v1', JSON.stringify({seenIntro:true,theme:'light',font:'normal',keys:{},activeKey:{},keyStatus:{},limits:{},local:{base:'',key:'magpie',model:'hermes3'},voice:{on:false,rate:1.0,pitch:1.0,voiceURI:'',stt:'auto',autoSend:true,correct:true,lang:'ko-KR'}}))}catch(e){}")
    pg.goto(LIVE, wait_until="networkidle")
    pg.wait_for_timeout(1200)
    ok(pg.evaluate("window.J && J.VERSION === '1.6.4'"), "본체 1.6.4", pg.evaluate("window.J && J.VERSION"))
    ok(pg.is_visible("#kore-core") and pg.is_visible("#kore-input"), "홈에 마크 · 대화창")
    ok(pg.locator("#kore-connect .kconn").count() == 4, "연결 칩 4개", pg.locator("#kore-connect .kconn").count())
    ok(pg.locator("#kore-cats .kcat").count() == 6, "카테고리 6개", pg.locator("#kore-cats .kcat").count())
    ok(pg.locator("#screen-home .kn-card").count() == 0, "홈에 지식 카드 0(백데이터)")
    pg.screenshot(path="/workspace/downloads/alpha-v164-09-live-home-390.png")
    pg.click('.kcat[data-cat="knowledge"]')
    pg.wait_for_timeout(1100)
    ok(pg.is_visible("#catlay"), "카테고리 서랍 열림")
    ok(pg.locator("#catlay-body .kn-card").count() >= 7, "서랍 안 권 카드 ≥7", pg.locator("#catlay-body .kn-card").count())
    ok(pg.locator(".kn-exam").count() == 1, "중2 시험 카드")
    pg.screenshot(path="/workspace/downloads/alpha-v164-10-live-drawer-390.png")
    pg.click("#catlay-close")
    pg.wait_for_timeout(600)
    ok(not pg.is_visible("#catlay"), "닫으면 홈 복귀")
    over = pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    ok(over <= 1, "390px 가로 넘침 %d" % over)
    ok(len(errs) == 0, "콘솔/페이지 오류 0", errs[:3])
    b.close()

print("\n결과: %d 실패" % len(fails))
if fails:
    for f in fails: print(" - " + f)
    sys.exit(1)
print("모두 통과")
