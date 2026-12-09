#!/usr/bin/env python3
"""1인 AI 드림팀 — Playwright Chromium 390×844 E2E
   ① 콘솔/페이지 오류 0  ② 탭 4개 전환·가로 넘침 0  ③ 요소 겹침 0  ④ 하단 탭 가림 0
   ⑤ 데모 파이프라인 4단계 완주  ⑥ 한 단계씩 수동 바통 터치  ⑦ 무료/유료 전환
   ⑧ 키 보관함 저장·마스킹·유지·삭제  ⑨ 프롬프트 10종·복사  ⑩ 기록 저장·열기
   ⑪ API 오류 카드(401)와 해결 버튼
"""
import functools, http.server, json, os, socketserver, sys, threading

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'dreamteam'))
SHOTS = '/workspace/downloads'
PORT = 8766
fails = []
notes = []


def ok(cond, label, detail=''):
    if cond:
        notes.append('PASS ' + label)
    else:
        fails.append(label + ((' — ' + str(detail)) if detail else ''))
        notes.append('FAIL ' + label + ((' — ' + str(detail)) if detail else ''))


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)


    socketserver.ThreadingTCPServer.allow_reuse_address = True
    httpd = socketserver.ThreadingTCPServer(('127.0.0.1', PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def overlap_scan(page, selectors):
    return page.evaluate("""(sels) => {
      const out = [];
      const els = [];
      for (const s of sels) document.querySelectorAll(s).forEach(e => {
        const r = e.getBoundingClientRect();
        const st = getComputedStyle(e);
        if (st.display === 'none' || st.visibility === 'hidden' || r.width < 1 || r.height < 1) return;
        if (r.bottom < 0 || r.top > innerHeight) return;
        els.push({el: e, r});
      });
      for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
        const a = els[i], b = els[j];
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (w > 2 && h > 2) out.push({a: a.el.className || a.el.tagName, b: b.el.className || b.el.tagName, w: Math.round(w), h: Math.round(h)});
      }
      return out;
    }""", selectors)


def main():
    httpd = serve()
    from playwright.sync_api import sync_playwright
    console_errors = []
    page_errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2,
                                  is_mobile=True, has_touch=True, locale='ko-KR')
        ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=f'http://127.0.0.1:{PORT}')
        page = ctx.new_page()
        page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: page_errors.append(str(e)))
        base = f'http://127.0.0.1:{PORT}/'
        page.goto(base + 'index.html', wait_until='networkidle')
        page.wait_for_timeout(300)

        # ① 기본
        ok('1인 AI 드림팀' in page.title(), 'title 표시')
        ok(page.locator('#view-run').is_visible(), '실행 탭 기본 표시')
        ok(page.locator('#run-head').is_hidden(), '실행 전 파이프라인 헤더 숨김')
        page.screenshot(path=f'{SHOTS}/dreamteam-01-hero.png')

        # ② 탭 전환 + 넘침
        for tab, view in [('mode', '#view-mode'), ('prompts', '#view-prompts'), ('history', '#view-history'), ('run', '#view-run')]:
            page.click(f'#tabbar button[data-tab="{tab}"]')
            page.wait_for_timeout(180)
            ok(page.locator(view).is_visible(), f'{tab} 탭 표시')
            sw = page.evaluate('document.documentElement.scrollWidth')
            ok(sw <= 391, f'{tab} 탭 가로 넘침 없음 (scrollWidth={sw})')
            others = [v for k, v in [('run', '#view-run'), ('mode', '#view-mode'), ('prompts', '#view-prompts'), ('history', '#view-history')] if k != tab]
            ok(all(page.locator(o).is_hidden() for o in others), f'{tab} 탭에서 다른 화면 숨김')

        # ③ 무료/유료 전환
        page.click('#tabbar button[data-tab="mode"]')
        page.wait_for_timeout(200)
        ok(page.locator('#paid-card').is_hidden(), '무료 모드에서 유료 선택 숨김')
        page.click('.mode-card[data-mode="paid"]')
        page.wait_for_timeout(250)
        ok(page.locator('#paid-card').is_visible(), '유료 모드에서 유료 선택 표시')
        page.click('#paid-list .paid-item[data-role="chatgpt"]')
        page.wait_for_timeout(250)
        review_row = page.locator('#stage-map .sm-row').nth(2)
        ok(review_row.locator('select').input_value() == 'openai', '챗GPT 유료 → 3단계 OpenAI')
        ok('gpt' in review_row.locator('input').input_value(), '챗GPT 유료 → 3단계 GPT 모델')
        ok('챗GPT' in page.inner_text('#mode-chip'), '헤더 배지에 유료 대상 표시')
        page.screenshot(path=f'{SHOTS}/dreamteam-06-mode-paid.png')

        page.click('#paid-list .paid-item[data-role="gemini"]')
        page.wait_for_timeout(200)
        ok(page.locator('#stage-map .sm-row').nth(0).locator('select').input_value() == 'gemini', '제미나이 유료 → 1단계 Gemini')
        page.click('.mode-card[data-mode="free"]')
        page.wait_for_timeout(200)
        ok(page.inner_text('#mode-chip').strip() == '무료 조합', '무료로 되돌리기')

        # ④ 키 보관함 저장·마스킹
        page.fill('[data-key-input="openrouter"]', 'sk-or-v1-testkey1234567890abcd')
        page.click('[data-act="add-key"][data-provider="openrouter"]')
        page.wait_for_timeout(300)
        vault_text = page.inner_text('#key-vault')
        ok('sk-o••••abcd' in vault_text, '키 마스킹 표시 (앞뒤 4자)', vault_text[:60])
        saved = page.evaluate("JSON.parse(localStorage.getItem('dt.keys.v1')||'{}')")
        ok(bool(saved.get('openrouter')), '키 localStorage 저장')
        ok('testkey' not in page.inner_text('#key-vault'), '전체 키가 화면에 노출되지 않음')
        # 두 번째 키를 넣고 눌러서 주 키 바꾸기
        page.fill('[data-key-input="openrouter"]', 'sk-or-v1-secondkey0000000000000wxyz')
        page.click('[data-act="add-key"][data-provider="openrouter"]')
        page.wait_for_timeout(250)
        ok(page.locator('.kv-chip[data-provider="openrouter"]').count() == 2, '키 2개 보관')
        page.locator('.kv-chip[data-provider="openrouter"]').nth(1).click(position={'x': 18, 'y': 10})
        page.wait_for_timeout(250)
        first = page.evaluate("JSON.parse(localStorage.getItem('dt.keys.v1')).openrouter[0].key")
        ok(first.endswith('wxyz'), '누른 키가 주 키로 이동', first[-6:])
        ok('wxyz' in page.locator('.kv-chip[data-provider="openrouter"]').first.inner_text(), '주 키 표시가 바뀜')
        page.screenshot(path=f'{SHOTS}/dreamteam-07-keys.png')

        # ⑤ 프롬프트 10종 + 복사
        page.click('#tabbar button[data-tab="prompts"]')
        page.wait_for_timeout(220)
        ok(page.locator('#prompt-list .pcard').count() == 10, '프롬프트 10종 표시', page.locator('#prompt-list .pcard').count())
        page.click('#prompt-filter .chip[data-step="3"]')
        page.wait_for_timeout(180)
        ok(page.locator('#prompt-list .pcard').count() == 3, '3단계 필터 → 3개', page.locator('#prompt-list .pcard').count())
        page.click('#prompt-filter .chip[data-step="all"]')
        page.wait_for_timeout(150)
        page.locator('#prompt-list .pcard').first.locator('[data-act="copy-prompt"]').click()
        page.wait_for_timeout(400)
        clip = page.evaluate('navigator.clipboard.readText()')
        ok(clip.startswith('너는') and len(clip) > 60, '프롬프트 클립보드 복사', clip[:30])
        ok(page.locator('#toast').is_visible() and '복사' in page.inner_text('#toast'), '복사 토스트 표시')
        page.locator('#prompt-list .pcard').first.locator('[data-act="toggle-body"]').click()
        page.wait_for_timeout(150)
        ok('open' in (page.locator('#prompt-list .pcard .pbody').first.get_attribute('class') or ''), '프롬프트 전문 보기')
        page.screenshot(path=f'{SHOTS}/dreamteam-08-prompts.png')

        # ⑥ 데모 파이프라인 완주
        page.click('#tabbar button[data-tab="run"]')
        page.wait_for_timeout(150)
        page.click('#btn-demo')
        page.wait_for_selector('#final-wrap .final-card', timeout=25000)
        page.wait_for_timeout(300)
        pills = page.locator('#pipeline .stage .pill').all_inner_texts()
        ok(len([x for x in pills if x.strip() == '데모 완료']) == 4, '4단계 모두 데모 완료', pills)
        joined = '\n'.join(page.locator('#pipeline .out').all_inner_texts())
        for kw, label in [('핵심 표', '1단계 조사 표'), ('제목 3안', '2단계 초안'), ('이탈할 약점 3개', '3단계 검수'), ('검수 반영표', '4단계 최종')]:
            ok(kw in joined, label + ' 결과 포함')
        ok(page.locator('#pipeline .tablewrap table').count() >= 3, '표 렌더링', page.locator('#pipeline .tablewrap table').count())
        ok(page.locator('#final-wrap .final-card').is_visible(), '최종 합본 카드')
        page.screenshot(path=f'{SHOTS}/dreamteam-03-pipeline.png')
        page.locator('#pipeline .stage[data-stage="review"]').scroll_into_view_if_needed()
        page.wait_for_timeout(200)
        page.screenshot(path=f'{SHOTS}/dreamteam-04-stage.png')
        page.locator('#final-wrap').scroll_into_view_if_needed()
        page.wait_for_timeout(200)
        page.screenshot(path=f'{SHOTS}/dreamteam-05-final.png')

        # 웹 챗 시트
        page.locator('#pipeline .stage[data-stage="draft"] [data-act="webchat"]').click()
        page.wait_for_timeout(300)
        ok(page.locator('#sheet').is_visible(), '웹 챗 시트 열림')
        ok(page.locator('#sheet .sheet-list .btn').count() == 3, '웹 챗 3곳 선택지')
        page.keyboard.press('Escape')
        page.wait_for_timeout(250)
        ok(page.locator('#sheet').is_hidden(), 'Escape로 시트 닫힘')

        ov = overlap_scan(page, ['.btn', '.chip', '.stage-card', '.baton-box', '.final-card', '.model-chip', '.pill'])
        ok(len(ov) == 0, '겹침 0건 (실행 화면)', ov[:3])

        page.evaluate('window.scrollTo(0, document.body.scrollHeight)')
        page.wait_for_timeout(250)
        cover = page.evaluate("""() => {
          const bar = document.querySelector('.tabbar').getBoundingClientRect();
          const r = document.querySelector('#view-run').getBoundingClientRect();
          return Math.round(r.bottom - bar.top);
        }""")
        ok(cover <= 2, '하단 탭이 내용을 가리지 않음', cover)

        # ⑦ 기록 자동 저장·열기
        page.click('#tabbar button[data-tab="history"]')
        page.wait_for_timeout(250)
        ok(page.locator('#history-list .hitem').count() >= 1, '기록 자동 저장', page.locator('#history-list .hitem').count())
        page.screenshot(path=f'{SHOTS}/dreamteam-09-history.png')
        page.locator('#history-list .hitem').first.locator('[data-act="open-run"]').click()
        page.wait_for_timeout(300)
        ok(page.locator('#view-run').is_visible() and page.locator('#pipeline .stage[data-stage="final"] .pill').inner_text().strip() == '데모 완료', '기록 열기 → 4단계 복원')

        # ⑧ 수동 바통 터치 + API 오류 카드
        def mock_or(route):
            if route.request.method == 'OPTIONS':
                route.fulfill(status=204, headers={
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Headers': '*',
                    'Access-Control-Allow-Methods': 'POST,GET,OPTIONS',
                    'Access-Control-Max-Age': '600'})
            else:
                route.fulfill(status=401, content_type='application/json',
                              headers={'Access-Control-Allow-Origin': '*'},
                              body=json.dumps({'error': {'message': 'No auth credentials found', 'code': 401}}))
        page.route('**://openrouter.ai/**', mock_or)
        page.click('#btn-new-run')
        page.wait_for_timeout(200)
        page.fill('#in-topic', '하남시 신장동 전세 대출 비교')
        page.uncheck('#auto-run')
        page.click('#btn-run')
        page.wait_for_selector('#pipeline .stage[data-stage="research"] .pill.error', timeout=20000)
        page.wait_for_timeout(200)
        s2 = page.locator('#pipeline .stage[data-stage="draft"] .pill').inner_text().strip()
        ok(s2 == '대기', '수동: 2단계는 대기', s2)
        err_text = page.inner_text('#pipeline .stage[data-stage="research"] .stage-error')
        ok('API 키가 맞지 않아요' in err_text, '401 → 쉬운 말 오류 카드', err_text[:80])
        ok(page.locator('#pipeline .stage[data-stage="research"] [data-act="goto-keys"]').count() == 1, '오류 카드에 키 넣기 버튼')
        page.screenshot(path=f'{SHOTS}/dreamteam-11-error.png')
        page.locator('#pipeline .stage[data-stage="research"] [data-act="stage-demo"]').click()
        page.wait_for_timeout(900)
        ok(page.locator('#pipeline .stage[data-stage="research"] .pill').inner_text().strip() == '데모 완료', '이 단계만 데모로 → 완료')
        page.click('#pipeline .stage[data-stage="research"] [data-act="run-next"]')
        page.wait_for_selector('#pipeline .stage[data-stage="draft"] .pill.error', timeout=20000)
        page.wait_for_timeout(200)
        ok(page.locator('#pipeline .stage[data-stage="draft"] .pill').inner_text().strip() == '오류', '바통 넘기기 → 2단계도 오류 카드')

        # ⑨ 새로고침 후 키·설정 유지 → 키 삭제
        page.reload(wait_until='networkidle')
        page.wait_for_timeout(300)
        page.click('#tabbar button[data-tab="mode"]')
        page.wait_for_timeout(250)
        ok('sk-o••••abcd' in page.inner_text('#key-vault'), '새로고침 후 키 유지')
        page.locator('[data-act="del-key"][data-provider="openrouter"]').first.click()
        page.wait_for_timeout(250)
        ok(page.locator('.kv-chip[data-provider="openrouter"]').count() == 1, '키 하나 삭제')
        page.locator('[data-act="del-key"][data-provider="openrouter"]').first.click()
        page.wait_for_timeout(250)
        ok(page.locator('.kv-chip[data-provider="openrouter"]').count() == 0, '키 모두 삭제')
        left = page.evaluate("JSON.parse(localStorage.getItem('dt.keys.v1')||'{}').openrouter || []")
        ok(len(left) == 0, '삭제가 저장소에도 반영')

        # ⑩ 겹침 재검사
        for tab in ['mode', 'prompts', 'history']:
            page.click(f'#tabbar button[data-tab="{tab}"]')
            page.wait_for_timeout(220)
            ov2 = overlap_scan(page, ['.btn', '.chip', '.mode-card', '.paid-item', '.stage-map .sm-row', '.kv-item', '.pcard', '.hitem'])
            ok(len(ov2) == 0, f'겹침 0건 ({tab})', ov2[:3])

        # 전체 페이지 스크린샷 (탭바를 정적으로 바꿔 캡처)
        page.click('#tabbar button[data-tab="run"]')
        page.wait_for_timeout(200)
        page.add_style_tag(content='.tabbar{position:static !important;margin-top:8px}')
        page.screenshot(path=f'{SHOTS}/dreamteam-02-run-full.png', full_page=True)
        page.click('#tabbar button[data-tab="mode"]')
        page.wait_for_timeout(250)
        page.screenshot(path=f'{SHOTS}/dreamteam-10-mode-full.png', full_page=True)
        page.click('#tabbar button[data-tab="prompts"]')
        page.wait_for_timeout(250)
        page.screenshot(path=f'{SHOTS}/dreamteam-12-prompts-full.png', full_page=True)
        page.click('#tabbar button[data-tab="history"]')
        page.wait_for_timeout(250)
        page.screenshot(path=f'{SHOTS}/dreamteam-13-history-full.png', full_page=True)

        browser.close()
    httpd.shutdown()

    unexpected = [e for e in console_errors if '401 (Unauthorized)' not in e]
    ok(len(unexpected) == 0, '콘솔 오류 0건 (의도한 401 응답 기록 2건 제외)', unexpected[:3])
    ok(len(page_errors) == 0, '페이지 오류 0건', page_errors[:3])

    print('\n'.join(notes))
    print('\n--- 결과:', 'ALL PASS' if not fails else f'{len(fails)} FAIL')
    for f in fails:
        print(' ✗', f)
    return 1 if fails else 0


if __name__ == '__main__':
    sys.exit(main())
