#!/usr/bin/env node
/* JARVIS ONE v1.4.3 — 단위 검증 (Node)
   1) 버전·자산  2) 키 문자열 정리(공백·줄바꿈·따옴표·제로폭·Bearer)
   3) 키 접두어 자동 감지·저장 검증  4) 연결 확인이 저장된 키를 쓰는가 (v1.4.2 결함 회귀)
   5) 거절 사유 해석·안내 문구  6) 실시간 호출 상태(생각 중)  7) 429 서비스 쿨다운
   8) 접속 상태 바 상태 매핑  9) 키 거절 카드
*/
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

let pass = 0, fail = [];
function ok(c, label, extra) { if (c) { pass++; console.log('  ✓ ' + label); } else { fail.push(label); console.log('  ✗ ' + label + (extra !== undefined ? '  ← ' + JSON.stringify(extra) : '')); } }
function eq(a, b, label) { ok(a === b, label, { actual: a, expected: b }); }

function fresh(opts) {
  opts = opts || {};
  delete global.J;
  ['core', 'engine', 'aibar'].forEach(m => { try { delete require.cache[require.resolve(path.join(ROOT, 'web/js/' + m + '.js'))]; } catch (e) {} });
  const J = require(path.join(ROOT, 'web/js/core.js'));
  require(path.join(ROOT, 'web/js/engine.js'));
  require(path.join(ROOT, 'web/js/aibar.js'));
  const ls = {};
  global.localStorage = {
    getItem: k => (k in ls ? ls[k] : null),
    setItem: (k, v) => { if (opts.quota) { const e = new Error('quota exceeded'); e.name = 'QuotaExceededError'; throw e; } ls[k] = String(v); },
    removeItem: k => { delete ls[k]; }
  };
  global.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] };
  J.load();
  J.ST.settings.seenIntro = true;
  return J;
}

console.log('\n[1] 버전 · 자산');
{
  const J = fresh();
  eq(J.VERSION, '1.4.3', 'core.js 버전 1.4.3');
  const idx = fs.readFileSync(path.join(ROOT, 'web/index.html'), 'utf8');
  ok(idx.includes('js/aibar.js?v=1.4.3'), 'index.html 에 접속 상태 바 스크립트');
  ok(idx.includes('id="aibar"'), 'index.html 에 #aibar 자리');
  ok(!idx.includes('?v=1.4.2'), '옛 v=1.4.2 쿼리 없음');
  ok(idx.includes('js/engine.js?v=1.4.3'), 'index.html 자산 쿼리 v=1.4.3');
  const sw = fs.readFileSync(path.join(ROOT, 'web/sw.js'), 'utf8');
  ok(sw.includes('jarvis-one-v1.4.3'), '서비스워커 캐시 v1.4.3');
  ok(sw.includes('./js/aibar.js'), '서비스워커가 aibar.js 를 캐시');
  const css = fs.readFileSync(path.join(ROOT, 'web/css/app.css'), 'utf8');
  ok(css.includes('.ai-chip') && css.includes('.aibar-inner'), 'CSS 에 접속 상태 바 스타일');
  ok(css.includes('.keypill.saved') && css.includes('.kcheck'), 'CSS 에 키 칩 저장 피드백');
  const gr = fs.readFileSync(path.join(ROOT, 'android/app/build.gradle.kts'), 'utf8');
  ok(/versionCode\s*=\s*8/.test(gr), 'APK versionCode 8');
  ok(/versionName\s*=\s*"1\.4\.3"/.test(gr), 'APK versionName 1.4.3');
  const ent = fs.readFileSync(path.join(ROOT, 'web/js/engine.js'), 'utf8');
  ok(!/var k = key \|\| \(svc === 'local' \? J\.ST\.settings\.local\.key : ''\)/.test(ent), '빈 키로 연결 확인하던 옛 코드 없음');
}

console.log('\n[2] 키 문자열 정리 — 공백·줄바꿈·따옴표·제로폭·Bearer');
{
  const J = fresh();
  const G = 'AIzaSyAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
  eq(J.cleanKey('  ' + G + '\n'), G, '앞뒤 공백·줄바꿈 제거');
  eq(J.cleanKey('"' + G + '"'), G, '따옴표 제거');
  eq(J.cleanKey('\u200b' + G), G, '제로폭 문자 제거');
  eq(J.cleanKey('Bearer ' + G), G, 'Bearer 머리말 제거');
  eq(J.cleanKey('AIzaSyAA AA AAA'), 'AIzaSyAAAAAAA', '중간 공백 제거');
  const san = J.sanitizeKey('\u200b ' + G + ' ');
  ok(san.changed === true && san.notes.length >= 1, '바뀐 점을 기록', san);
  ok(/제거 후 저장/.test(J.keyCleanNote(san)), '정리 안내 문구', J.keyCleanNote(san));
  eq(J.keyCleanNote(J.sanitizeKey(G)), '', '깨끗한 키는 안내 없음');
}

console.log('\n[3] 접두어 자동 감지 · 저장 검증');
{
  const J = fresh();
  eq(J.serviceOfKey('\u200bAIzaSyBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB'), 'gemini', '제로폭이 붙어도 Gemini 감지');
  eq(J.serviceOfKey('sk-or-v1-aaaaaaaaaaaaaaaa'), 'openrouter', 'OpenRouter 감지');
  eq(J.serviceOfKey('sk-ant-api03-aaaaaaaaaaaa'), 'anthropic', 'Claude 감지');
  eq(J.serviceOfKey('sk-proj-aaaaaaaaaaaaaaaa'), 'openai', 'OpenAI 프로젝트 키 감지');
  eq(J.serviceOfKey('hello-world'), '', '모르는 형식은 빈 값');
  const e = J.addKey('gemini', '  AIzaSyCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC\n');
  ok(e && e.key === 'AIzaSyCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC', '저장할 때도 정리', e && e.key);
  ok(e.stored === true, '기기 저장 확인(stored=true)', e.stored);
  ok(J.keyIsStored('gemini', e.id), 'localStorage 다시 읽어 확인');
  const again = J.addKey('gemini', e.key);
  eq(J.keyList('gemini').length, 1, '같은 키는 중복 저장 안 함');
  eq(again.id, e.id, '같은 키는 같은 항목');
  /* 저장 실패(용량) — 저장됐다고 거짓말하지 않는다 */
  const J2 = fresh({ quota: true });
  const bad = J2.addKey('gemini', 'AIzaSyDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD');
  ok(bad && bad.stored === false, '저장 실패를 감지(stored=false)', bad && bad.stored);
  eq(bad.storageProblem, 'quota', '실패 이유 = quota');
  ok(/저장 공간/.test(J2.storageProblemText(bad.storageProblem)), '이유를 사람 말로');
  /* 잘못된 칸 → 옮기기 */
  const J3 = fresh();
  J3.addKey('openrouter', 'AIzaSyEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE');
  const moved = J3.relocateKey('openrouter', 'gemini', J3.activeKey('openrouter'));
  ok(moved && J3.keyList('gemini').length === 1 && J3.keyList('openrouter').length === 0, '잘못 넣은 키를 제 칸으로 옮김');
}

console.log('\n[3b] 앱 저장소가 지워져도 열쇠 복원 (SharedPreferences 미러)');
{
  const J = fresh();
  const store = { json: '' };
  global.AndroidBridge = { saveVault: (j) => { store.json = j; }, loadVault: () => store.json };
  J.addKey('gemini', 'AIzaSyJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJJ');
  ok(store.json.indexOf('AIzaSyJJ') !== -1, '열쇠를 네이티브 저장소에 한 벌 더 남긴다', store.json.slice(0, 40));
  /* WebView 저장소가 비워진 상황 */
  global.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  J.load();
  eq(J.keyList('gemini').length, 1, '저장소가 비면 백업에서 복원');
  ok(J.vaultMirrorRestored === 1, '복원한 열쇠 수 기록', J.vaultMirrorRestored);
  delete global.AndroidBridge;
  const J2b = fresh();
  J2b.addKey('gemini', 'AIzaSyKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK');
  ok(J2b.keyList('gemini').length === 1, '브라우저(브리지 없음)에서도 그대로 동작');
}

console.log('\n[4] 연결 확인(ai.test)이 저장된 키를 쓰는가 — v1.4.2 결함 회귀');
(async () => {
  const J = fresh();
  const GKEY = 'AIzaSyFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF';
  J.addKey('gemini', GKEY);
  const seen = [];
  global.fetch = async (url, init) => {
    seen.push({ url, auth: (init.headers || {}).authorization || '' });
    const good = ((init.headers || {}).authorization || '').includes(GKEY);
    return {
      ok: good, status: good ? 200 : 401,
      headers: { get: () => 'application/json' },
      json: async () => ({ choices: [{ message: { content: 'ok' } }] }),
      text: async () => JSON.stringify({ error: { message: 'API key not valid. Please pass a valid API key.' } })
    };
  };
  const r = await J.ai.test('gemini');
  ok(seen.length === 1 && seen[0].auth === 'Bearer ' + GKEY, '연결 확인 요청에 저장된 키가 실린다', seen);
  ok(r.ok === true && r.ms >= 0, '정상 키는 연결 정상으로 돌아온다', r);
  eq(r.keyMask, 'AIzaSy…AAAA'.replace('AAAA', GKEY.slice(-4)), '마스크 표시');
  const ks = J.keyStatus('gemini');
  ok(ks && ks.ok === true, '확인 결과를 열쇠별로 기록');
  ok(J.aiBar.stateOf('gemini').key === 'on', '상태 바도 접속됨으로 바뀐다');

  /* 401 — 어느 서비스의 어떤 키가 왜 */
  const J2 = fresh();
  J2.addKey('openrouter', 'sk-or-v1-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb');
  global.fetch = async () => ({
    ok: false, status: 401,
    headers: { get: () => 'application/json' },
    text: async () => JSON.stringify({ error: { message: 'No auth credentials found' } })
  });
  let err = null;
  try { await J2.ai.test('openrouter'); } catch (e) { err = e; }
  ok(err && err.status === 401, '401 이면 오류로 돌아온다');
  const f = J2.aiFailOf(err);
  ok(f.service === 'openrouter' && /sk-or-/.test(f.keyMask) && f.status === 401, '실패에 서비스·키·상태가 담긴다', f);
  const msg = J2.aiFriendly(J2.aiErr('allfail', 'x', { fail: f, last: err }));
  ok(/OpenRouter/.test(msg) && /401/.test(msg) && /sk-or-/.test(msg), '안내에 서비스·상태·키가 나온다', msg);
  ok(/다른 키로/.test(msg) || /열쇠 보관함/.test(msg), '안내에 고치는 곳이 나온다', msg);
  ok(J2.aiBar.stateOf('openrouter').key === 'error', '상태 바는 거절(401) 표시');

  console.log('\n[5] 거절 사유 해석');
  eq(J.aiWhyRejected({ status: 401, detail: 'API key not valid. Please pass a valid API key.' }), '키 값이 올바르지 않습니다(오타·일부만 복사)', '잘못된 키 값');
  ok(/만료/.test(J.aiWhyRejected({ status: 401, detail: 'key expired' })), '만료된 키');
  ok(/권한/.test(J.aiWhyRejected({ status: 403, detail: 'PERMISSION_DENIED: API not enabled' })), '권한 없음');
  ok(/Referer/.test(J.aiWhyRejected({ status: 403, detail: 'Invalid referer' })), 'Referer 제한');
  ok(/결제|크레딧/.test(J.aiWhyRejected({ status: 402, detail: 'insufficient credit' })), '크레딧 부족');
  const card = J.aiKeyCard({ kind: 'key', status: 401, service: 'gemini', keyMask: 'AIzaSy…0000', detail: 'API key not valid' }, { retry: true });
  ok(/AIzaSy…0000/.test(card) && /401/.test(card) && /다른 키로 바꾸기/.test(card) && /이 키 지우기/.test(card), '거절 카드에 키·상태·버튼', card.slice(0, 80));

  console.log('\n[6] 실시간 호출 상태(생각 중)');
  {
    const J3 = fresh();
    J3.addKey('gemini', 'AIzaSyGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG');
    let release;
    global.fetch = () => new Promise(res => { release = () => res({ ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => ({ choices: [{ message: { content: 'ok' } }] }) }); });
    const p = J3.ai.test('gemini');
    await new Promise(r => setTimeout(r, 20));
    ok(J3.aiIsBusy('gemini') === true, '호출 중에는 busy');
    ok(J3.aiBar.stateOf('gemini').key === 'busy', '상태 바 = 생각 중');
    release();
    await p;
    ok(J3.aiIsBusy('gemini') === false, '호출이 끝나면 busy 해제');
    ok(J3.aiBar.stateOf('gemini').key === 'on', '상태 바 = 접속됨');
  }

  console.log('\n[7] 429 — 서비스 쿨다운 남은 초');
  {
    const J4 = fresh();
    J4.addKey('gemini', 'AIzaSyHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHH');
    global.fetch = async () => ({ ok: false, status: 429, headers: { get: (k) => (k === 'retry-after' ? '6' : 'application/json') }, text: async () => JSON.stringify({ error: { message: 'quota' } }) });
    try { await J4.ai.test('gemini'); } catch (e) {}
    const left = J4.aiServiceCooldown('gemini');
    ok(left > 0, '쿨다운이 걸린다', left);
    const st = J4.aiBar.stateOf('gemini');
    ok(st.key === 'limit' && /한도/.test(st.label), '상태 바 = 한도 대기 + 남은 초', st);
  }

  console.log('\n[7b] 열쇠 거절은 한도(429)로 표시하지 않는다');
  {
    const J6 = fresh();
    J6.addKey('gemini', 'AIzaSyIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII');
    global.fetch = async () => ({ ok: false, status: 401, headers: { get: () => 'application/json' },
      text: async () => JSON.stringify({ error: { message: 'API key not valid' } }) });
    try { await J6.ai.ask({ messages: [{ role: 'user', content: 'hi' }], target: { service: 'gemini', model: 'gemini-2.5-flash' } }); } catch (e) {}
    eq(J6.aiServiceCooldown('gemini'), 0, '거절된 키는 429 쿨다운으로 잡히지 않는다');
    eq(J6.aiCooldownLeft(), 0, '상단 배지도 무료 한도로 바뀌지 않는다');
    ok(J6.aiKeyRejected(J6.activeKey('gemini')) === true, '거절된 키는 따로 기억한다');
    eq(J6.aiBar.stateOf('gemini').key, 'error', '상태 바 = 거절');
  }

  console.log('\n[8] 접속 상태 바 기본 상태');
  {
    const J5 = fresh();
    eq(J5.aiBar.stateOf('openai').key, 'off', '열쇠 없으면 미연결');
    J5.addKey('anthropic', 'sk-ant-api03-cccccccccccccccccccccccc');
    eq(J5.aiBar.stateOf('anthropic').key, 'on', '열쇠가 있으면 접속됨(확인 전)');
    J5.ST.settings.local.base = 'http://192.168.0.10:8000/v1';
    eq(J5.aiBar.stateOf('local').key, 'on', '내 서버 주소가 있으면 접속됨');
  }

  console.log('\n' + (fail.length ? '✗ 실패 ' + fail.length + '건: ' + fail.join(' / ') : '모두 통과') + ' — ' + pass + '개 통과');
  process.exit(fail.length ? 1 : 0);
})();
