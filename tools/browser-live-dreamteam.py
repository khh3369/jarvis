#!/usr/bin/env python3
"""배포된 실서비스(https://khh3369.github.io/jarvis/dreamteam/) 390×844 점검
   - 라이브 로드·PWA 서비스워커·데모 4단계 완주·무료/유료 전환·프롬프트 복사·가로 넘침/콘솔 오류
"""
import sys
from playwright.sync_api import sync_playwright

URL = 'https://khh3369.github.io/jarvis/dreamteam/'
SHOTS = '/workspace/downloads'
fails, notes = [], []


def ok(cond, label, detail=''):
    notes.append(('PASS ' if cond else 'FAIL ') + label + ('' if cond else f' — {detail}'))
    if not cond:
        fails.append(label)


def main():
    console_errors, page_errors = [], []
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                            is_mobile=True, has_touch=True, locale='ko-KR')
        ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin='https://khh3369.github.io')
        page = ctx.new_page()
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))
        page.goto(URL, wait_until='networkidle')
        page.wait_for_timeout(600)

        ok('1인 AI 드림팀' in page.title(), '라이브 title')
        ok(page.locator('#view-run').is_visible(), '라이브 실행 화면')
        ok(page.evaluate('document.documentElement.scrollWidth') <= 391, '가로 넘침 없음')

        # PWA service worker
        sw = page.evaluate("""async () => {
          if (!('serviceWorker' in navigator)) return 'none';
          const reg = await navigator.serviceWorker.ready;
          return reg && reg.active ? 'active' : 'waiting';
        }""")
        ok(sw == 'active', '서비스워커 활성', sw)
        page.screenshot(path=f'{SHOTS}/dreamteam-live-01-hero.png')

        # 데모 완주
        page.click('#btn-demo')
        page.wait_for_selector('#final-wrap .final-card', timeout=30000)
        page.wait_for_timeout(400)
        pills = [x.strip() for x in page.locator('#pipeline .stage .pill').all_inner_texts()]
        ok(pills == ['데모 완료'] * 4, '라이브 데모 4단계 완주', pills)
        ok(page.locator('#pipeline .tablewrap table').count() >= 3, '라이브 표 렌더링')
        page.screenshot(path=f'{SHOTS}/dreamteam-live-02-pipeline.png')

        # 무료/유료
        page.click('#tabbar button[data-tab="mode"]')
        page.wait_for_timeout(250)
        page.click('.mode-card[data-mode="paid"]')
        page.wait_for_timeout(250)
        page.click('#paid-list .paid-item[data-role="gemini"]')
        page.wait_for_timeout(250)
        ok(page.locator('#stage-map .sm-row').nth(0).locator('select').input_value() == 'gemini', '라이브 유료 1개 전환')
        page.screenshot(path=f'{SHOTS}/dreamteam-live-03-mode.png')
        page.click('.mode-card[data-mode="free"]')
        page.wait_for_timeout(200)

        # 프롬프트 복사
        page.click('#tabbar button[data-tab="prompts"]')
        page.wait_for_timeout(300)
        page.locator('#prompt-list .pcard').first.locator('[data-act="copy-prompt"]').click()
        page.wait_for_timeout(500)
        clip = page.evaluate('navigator.clipboard.readText()')
        ok(clip.startswith('너는') and len(clip) > 60, '라이브 프롬프트 복사', clip[:20])
        page.screenshot(path=f'{SHOTS}/dreamteam-live-04-prompts.png')

        # 기록
        page.click('#tabbar button[data-tab="history"]')
        page.wait_for_timeout(250)
        ok(page.locator('#history-list .hitem').count() >= 1, '라이브 기록 저장')
        page.screenshot(path=f'{SHOTS}/dreamteam-live-05-history.png')

        browser_close(b)
    ok(not [e for e in console_errors if '401' not in e], '콘솔 오류 0건', console_errors[:2])
    ok(not page_errors, '페이지 오류 0건', page_errors[:2])
    print('\n'.join(notes))
    print('\n--- 결과:', 'ALL PASS' if not fails else f'{len(fails)} FAIL')
    return 1 if fails else 0


def browser_close(b):
    b.close()


if __name__ == '__main__':
    sys.exit(main())
