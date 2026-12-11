#!/usr/bin/env python3
"""알파 에이전트 v1.6.3 — 배포된 라이브 사이트 스모크 테스트

- https://khh3369.github.io/jarvis/web/ 에서 본체 1.6.3 · 지식 도서관 8분야 · 권 카드 ·
  중2 시험 카드 · 예약 태스크 · 넘침 0 · 콘솔 오류 0 을 확인합니다.
실행: LD_LIBRARY_PATH=/workspace/work/libs/extract/usr/lib/x86_64-linux-gnu python3 tools/check-live-v163.py
"""
import json, sys, urllib.request
from playwright.sync_api import sync_playwright

LIVE = "https://khh3369.github.io/jarvis/web/"
fails = []
def ok(c, label, extra=""):
    if c: print("  \u2713 " + label)
    else:
        fails.append(label); print("  \u2717 " + label + ("  \u2190 " + str(extra) if extra != "" else ""))

print("\n[A] 지식 매니페스트 (본체와 분리된 데이터)")
idx = None
try:
    with urllib.request.urlopen(LIVE + "knowledge/index.json", timeout=25) as r:
        idx = json.loads(r.read().decode("utf-8"))
    ok(True, "knowledge/index.json 200")
except Exception as e:
    ok(False, "knowledge/index.json", e)
if idx:
    ok(idx.get("appVersionHint") == "1.6.3", "appVersionHint 1.6.3", idx.get("appVersionHint"))
    ids = [f["id"] for f in idx.get("fields", [])]
    ok(len(ids) == 8, "분야 8개", ids)
    ok("daily" in ids and "university" in ids, "오늘의 복습 · 대학 전공 포함")
    ok(len(idx.get("editions", [])) >= 7, "권 ≥7", len(idx.get("editions", [])))
    try:
        with urllib.request.urlopen(LIVE + "knowledge/editions/middle/2026-12-11.json", timeout=25) as r:
            mid = json.loads(r.read().decode("utf-8"))
        ok(bool(mid.get("exam")), "중2 시험 데이터 라이브")
        ok("닮음" in json.dumps(mid, ensure_ascii=False), "수학 범위(닮음) 라이브")
    except Exception as e:
        ok(False, "중등 권 라이브", e)

print("\n[B] 라이브 앱")
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844}, service_workers="block")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    # 외부 피드·GitHub API 의 리소스 로드 실패(403/503)는 앱 오류가 아니므로 제외합니다.
    page.on("console", lambda m: errors.append(m.text)
            if m.type == "error" and "Failed to load resource" not in (m.text or "") else None)
    page.goto(LIVE + "index.html", wait_until="networkidle", timeout=60000)
    page.wait_for_timeout(3500)
    ok(page.evaluate("window.J && J.VERSION === '1.6.3'"), "라이브 본체 v1.6.3", page.evaluate("window.J && J.VERSION"))
    n_ed = page.evaluate("J.knowledge && J.knowledge.st ? Object.keys(J.knowledge.st.editions).length : -1")
    ok(n_ed >= 7, "정적 지식 팩 병합(≥7)", n_ed)
    page.evaluate("J.app.go('knowledge')")
    page.wait_for_timeout(700)
    ok(page.is_visible("#screen-knowledge"), "지식 도서관 화면")
    ok(page.locator("#kn-fields .chip").count() == 9, "분야 칩 9(8+전체)", page.locator("#kn-fields .chip").count())
    ok(page.locator("#kn-body .kn-card").count() >= 7, "권 카드 ≥7", page.locator("#kn-body .kn-card").count())
    ok(page.locator(".kn-exam").count() == 1, "중2 시험 카드")
    over = page.evaluate("(function(){var s=document.querySelector('#screen-knowledge');return s.scrollWidth-s.clientWidth;})()")
    ok(over <= 1, "390px 넘침 0", over)
    page.screenshot(path="/workspace/downloads/alpha-v163-09-live-390.png")
    page.evaluate("J.app.go('tasks')")
    page.wait_for_timeout(500)
    ok(page.locator(".tk-card").count() == 3, "예약 태스크 3개", page.locator(".tk-card").count())
    ok(len(errors) == 0, "콘솔/페이지 오류 0", errors[:3])
    b.close()

print("\n결과: %d 실패" % len(fails))
if fails:
    for f in fails: print(" - " + f)
    sys.exit(1)
print("라이브 스모크 통과")
