#!/usr/bin/env python3
"""1인 AI 드림팀 — 실제 API 경로 검증 (키는 가짜, 응답은 모킹)
   - 4단계가 '데모'가 아니라 실제 호출로 완주하는지
   - 바통 터치: 2단계 요청에 1단계 결과, 4단계 요청에 2·3단계 결과가 들어가는지
   - 제공사별 헤더/x-api-key·authorization 형식
   - Anthropic 응답 형식(content[0].text) 파싱
"""
import functools, http.server, json, os, socketserver, sys, threading

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'dreamteam'))
PORT = 8767
fails, notes = [], []


def ok(cond, label, detail=''):
    (notes if cond else fails).append(('PASS ' if cond else 'FAIL ') + label + ('' if cond else f' — {detail}'))
    if cond:
        notes.append('PASS ' + label)
        notes.pop(-2)
    else:
        print('FAIL', label, detail)


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    httpd = socketserver.ThreadingTCPServer(('127.0.0.1', PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def main():
    httpd = serve()
    from playwright.sync_api import sync_playwright
    reqs = []
    closers = []

    def mock(route):
        req = route.request
        cors = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*',
                'Access-Control-Allow-Methods': 'POST,GET,OPTIONS'}
        if req.method == 'OPTIONS':
            route.fulfill(status=204, headers=cors)
            return
        payload = json.loads(req.post_data or '{}')
        idx = len([r for r in reqs if r['kind'] == 'chat']) + 1
        reqs.append({'kind': 'chat', 'url': req.url, 'headers': req.headers, 'body': payload, 'idx': idx})
        text = f'### STAGE{idx} 결과\n\n- 모델: {payload.get("model")}\n- 이 단계 응답입니다.'
        if 'anthropic' in req.url:
            route.fulfill(status=200, content_type='application/json', headers=cors,
                          body=json.dumps({'content': [{'type': 'text', 'text': text}], 'stop_reason': 'end_turn'}))
        else:
            route.fulfill(status=200, content_type='application/json', headers=cors,
                          body=json.dumps({'choices': [{'message': {'role': 'assistant', 'content': text}}]}))

    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, locale='ko-KR')
        page = ctx.new_page()
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        for pattern in ['**/generativelanguage.googleapis.com/**', '**/openrouter.ai/**', '**/api.anthropic.com/**']:
            page.route(pattern, mock)
        base = f'http://127.0.0.1:{PORT}/'
        page.goto(base + 'index.html', wait_until='networkidle')

        page.click('#tabbar button[data-tab="mode"]')
        page.wait_for_timeout(250)
        for prov, key in [('gemini', 'AIzaSyTESTKEY0000000000000000000000'),
                          ('openrouter', 'sk-or-v1-TESTKEY000000000000000000000'),
                          ('anthropic', 'sk-ant-api03-TESTKEY000000000000000000')]:
            page.fill(f'[data-key-input="{prov}"]', key)
            page.click(f'[data-act="add-key"][data-provider="{prov}"]')
            page.wait_for_timeout(200)

        page.click('.mode-card[data-mode="paid"]')
        page.wait_for_timeout(200)
        page.click('#paid-list .paid-item[data-role="claude"]')
        page.wait_for_timeout(250)

        page.click('#tabbar button[data-tab="run"]')
        page.wait_for_timeout(200)
        page.fill('#in-topic', '실제 경로 테스트 주제')
        page.click('#btn-run')
        page.wait_for_selector('#pipeline .stage[data-stage="final"] .pill.done', timeout=30000)
        page.wait_for_timeout(400)

        pills = [x.strip() for x in page.locator('#pipeline .stage .pill').all_inner_texts()]
        ok(pills == ['완료'] * 4, '4단계 모두 실제 호출로 완료(데모 아님)', pills)
        ok(len(reqs) == 4, '요청 4건 발생', [r['url'] for r in reqs])
        if len(reqs) == 4:
            urls = [r['url'] for r in reqs]
            ok('generativelanguage.googleapis.com' in urls[0], '1단계는 Gemini', urls[0])
            ok('api.anthropic.com' in urls[1], '2단계는 Claude(유료)', urls[1])
            ok('openrouter.ai' in urls[2], '3단계는 OpenRouter 무료', urls[2])
            ok('api.anthropic.com' in urls[3], '4단계는 Claude(유료)', urls[3])

            def sys_text(r):
                body = r['body']
                if body.get('system'):
                    return body['system']
                return '\n'.join(m.get('content', '') for m in body.get('messages', []) if m.get('role') == 'system')

            def user_text(r):
                body = r['body']
                if 'messages' in body:
                    return '\n'.join(m.get('content', '') for m in body['messages'] if m.get('role') == 'user')
                return ''

            ok('STAGE1' in user_text(reqs[1]), '바통: 2단계 요청에 1단계 결과 포함')
            ok('STAGE2' in user_text(reqs[2]), '바통: 3단계 요청에 2단계 초안 포함')
            ok('STAGE2' in user_text(reqs[3]) and 'STAGE3' in user_text(reqs[3]), '바통: 4단계에 초안+검수 모두 포함')
            ok('클로드' in sys_text(reqs[1]), '2단계 시스템 프롬프트 = 클로드 팀장')
            ok('검수' in sys_text(reqs[2]), '3단계 시스템 프롬프트 = 검수 담당')
            ok('리서처' in sys_text(reqs[0]), '1단계 시스템 프롬프트 = 리서처')
            ath = {k.lower(): v for k, v in reqs[1]['headers'].items()}
            ok('x-api-key' in ath and ath.get('anthropic-version') == '2023-06-01', 'Anthropic 헤더(x-api-key·version)', ath)
            ok(ath.get('anthropic-dangerous-direct-browser-access') == 'true', 'Anthropic 브라우저 호출 헤더')
            gm = {k.lower(): v for k, v in reqs[0]['headers'].items()}
            ok(gm.get('authorization', '').startswith('Bearer AIza'), 'Gemini 호환 엔드포인트 Bearer 키', gm.get('authorization'))
            ok(reqs[0]['body'].get('model') == 'gemini-2.5-flash', '1단계 모델 gemini-2.5-flash', reqs[0]['body'].get('model'))

        page.locator('#final-wrap').scroll_into_view_if_needed()
        page.wait_for_timeout(250)
        page.screenshot(path='/workspace/downloads/dreamteam-14-realpath.png')
        body_text = page.inner_text('#pipeline')
        ok('sk-ant' not in body_text and 'AIzaSy' not in body_text and 'sk-or-v1-TEST' not in body_text, '화면에 키 노출 없음')
        ok(not errs, '페이지 오류 0건', errs[:2])
        b.close()
    httpd.shutdown()
    print('\n'.join(notes))
    print('\n--- 결과:', 'ALL PASS' if not fails else f'{len(fails)} FAIL')
    for f in fails:
        print(' ✗', f)
    return 1 if fails else 0


if __name__ == '__main__':
    sys.exit(main())
