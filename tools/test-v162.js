#!/usr/bin/env node
/* 알파 에이전트 v1.6.2 — 단위 검증 (Node)
   1) 버전 · 빌드 산출물 (1.6.2 / versionCode 13)
   2) 공식 무료 AI 4대 엔진 (Gemini · Groq · SambaNova · OpenRouter) — GitHub Models 종료 반영
   3) 키 접두어 자동 판별 (AIza / gsk_ / sk-or- / UUID / sk-ant- / sk-)
   4) 열쇠 저장 · 사용 가능 서비스 순서 · 기본 대상
   5) 무중단 릴레이 — Gemini 429 → Groq 즉시 우회 · 한도 카운트다운은 뒤에서 계속
   6) Gemini 무료 모델 갱신(2026-12-01 라우팅) + 기기 설정 자동 이전
   7) 1분 세팅 마법사 · 홈 다국어 인사(마중 문구 제거) · prefers-reduced-motion
   실행: PATH=/workspace/build-tools/node/bin:$PATH node tools/test-v162.js
*/
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

let pass = 0, fail = [];
function ok(c, label, extra) { if (c) { pass++; console.log('  ✓ ' + label); } else { fail.push(label); console.log('  ✗ ' + label + (extra !== undefined ? '  ← ' + JSON.stringify(extra) : '')); } }
function eq(a, b, label) { ok(a === b, label, { actual: a, expected: b }); }
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');

function freshEnv(seed) {
  delete global.J;
  ['compat', 'core', 'engine', 'data-dt'].forEach(function (m) {
    try { delete require.cache[require.resolve(path.join(ROOT, 'web/js/' + m + '.js'))]; } catch (e) {}
  });
  const store = {};
  if (seed) store['jarvisOne.settings.v1'] = JSON.stringify(seed);
  global.localStorage = {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: k => { delete store[k]; }
  };
  global.document = undefined;
  global.window = undefined;
  require(path.join(ROOT, 'web/js/compat.js'));
  const J = require(path.join(ROOT, 'web/js/core.js'));
  require(path.join(ROOT, 'web/js/data-dt.js'));
  require(path.join(ROOT, 'web/js/engine.js'));
  J.load();
  J.__store = store;
  return J;
}

/* 실제 응답 모양(헤더·본문)을 흉내 냅니다 */
function res(status, body, headers) {
  return {
    ok: status >= 200 && status < 300,
    status: status,
    headers: { get: k => (headers || {})[String(k).toLowerCase()] || null },
    text: () => Promise.resolve(typeof body === 'string' ? body : JSON.stringify(body)),
    json: () => Promise.resolve(typeof body === 'string' ? JSON.parse(body) : body),
    body: null
  };
}
function answer(text) { return { choices: [{ message: { content: text } }] }; }
function limit429() { return { error: { message: 'You exceeded your current quota. retryDelay: "12s"' } }; }

(async function () {
  console.log('\n[1] 버전 · 빌드 산출물');
  {
    const J = freshEnv();
    eq(J.VERSION, '1.6.3', 'core.js 버전 1.6.3');
    eq(J.BRAND, '알파 에이전트', '브랜드 유지');
    eq(J.LS.settings, 'jarvisOne.settings.v1', '기존 저장 키 그대로 (데이터 보존)');
    const idx = read('web/index.html');
    ok(idx.includes('js/compat.js?v=1.6.3') && idx.includes('js/boot.js?v=1.6.3'), 'index.html 스크립트 v=1.6.2');
    ok(idx.includes('<span id="set-ver">1.6.3</span>'), '설정 표시 버전 1.6.3');
    ok(idx.includes('alpha-v162') === false, '테스트 스크린샷 이름이 index.html 에 섞이지 않음');
    const sw = read('web/sw.js');
    ok(sw.includes('alpha-agent-v1.6.3'), '서비스워커 캐시 v1.6.2');
    ok(sw.includes('./js/engine.js') && sw.includes('./js/settings.js'), '서비스워커가 엔진·설정 캐시');
    const gr = read('android/app/build.gradle.kts');
    ok(/versionCode\s*=\s*13/.test(gr), 'APK versionCode 13');
    ok(/versionName\s*=\s*"1\.6\.3"/.test(gr), 'APK versionName 1.6.3');
    const kt = read('android/app/src/main/java/com/pickle/jarvis/MainActivity.kt');
    ok(kt.includes('JarvisOneApp/1.6.3') && kt.includes('fun appVersion(): String = "1.6.3"'), 'APK 브리지 버전 1.6.3');
    eq(J.compat.build, '1.6.3', 'compat 빌드 번호');
  }

  console.log('\n[2] 공식 무료 AI 4대 엔진');
  {
    const J = freshEnv();
    eq(J.FREE_SERVICES.join(','), 'gemini,groq,sambanova,openrouter', '무료 엔진 4종 순서');
    eq(J.SERVICE_ORDER.slice(0, 4).join(','), 'gemini,groq,sambanova,openrouter', '서비스 순서 = 릴레이 순서');
    const want = {
      gemini: { base: 'generativelanguage.googleapis.com', page: 'aistudio.google.com/apikey' },
      groq: { base: 'api.groq.com/openai/v1', page: 'console.groq.com/keys' },
      sambanova: { base: 'api.sambanova.ai/v1', page: 'cloud.sambanova.ai/apis' },
      openrouter: { base: 'openrouter.ai/api/v1', page: 'openrouter.ai/settings/keys' }
    };
    Object.keys(want).forEach(function (svc) {
      const s = J.SERVICES[svc];
      ok(!!s, svc + ' 서비스 정의');
      ok(s.base.indexOf(want[svc].base) !== -1, svc + ' 엔드포인트', s.base);
      ok(s.keyPage.indexOf(want[svc].page) !== -1, svc + ' 키 발급 페이지', s.keyPage);
      ok(!!s.models.fast && !!s.models.strong, svc + ' 모델(fast/strong)');
      eq(s.free, true, svc + ' 무료 등급');
    });
    eq(J.SERVICES.groq.models.strong, 'openai/gpt-oss-120b', 'Groq 무료 상위 모델 = GPT-OSS 120B');
    ok(J.SERVICES.groq.models.fast.indexOf('/') !== -1, 'Groq 모델 ID 형식(제공사/모델)');
    eq(J.SERVICES.sambanova.models.strong, 'gpt-oss-120b', 'SambaNova 무료 모델 = GPT-OSS 120B');
    ok(!J.SERVICES.github, 'GitHub Models 서비스 없음(2026-07-30 종료)');
    ok(!!J.RETIRED_ENGINES.github && J.RETIRED_ENGINES.github.ended === '2026-07-30', '종료 사실·날짜 보관');
    const core = read('web/js/core.js');
    ok(core.indexOf('models.inference.ai.azure.com') === -1, '폐기된 Azure 추론 주소를 쓰지 않음');
    eq(J.KEY_SERVICES.length, 6, '열쇠 보관함 서비스 6종');
  }

  console.log('\n[3] 키 접두어 자동 판별');
  {
    const J = freshEnv();
    const cases = [
      ['AIzaSyB1234567890abcdefg', 'gemini'],
      ['gsk_abcDEF1234567890abcdef', 'groq'],
      ['sk-or-v1-abc123def456', 'openrouter'],
      ['sk-ant-api03-abcdef123456', 'anthropic'],
      ['sk-proj-abcdef123456', 'openai'],
      ['123e4567-e89b-12d3-a456-426614174000', 'sambanova']
    ];
    cases.forEach(function (c) { eq(J.serviceOfKey(c[0]), c[1], c[0].slice(0, 12) + '… → ' + c[1]); });
    eq(J.retiredKeyService('ghp_abcdefghijklmnop'), 'github', 'ghp_ → 종료된 GitHub Models');
    eq(J.retiredKeyService('github_pat_11ABCDEFG_abcdefg'), 'github', 'github_pat_ → 종료된 GitHub Models');
    eq(J.retiredKeyService('gsk_abcdef'), '', '정상 키는 종료 판정 없음');
    eq(J.serviceOfBase('https://api.groq.com/openai/v1'), 'groq', '주소로도 Groq 판별');
    eq(J.serviceOfBase('https://api.sambanova.ai/v1'), 'sambanova', '주소로도 SambaNova 판별');
    ok(J.RETIRED_ENGINES.github.why.indexOf('2026') !== -1, '종료 안내 문구에 날짜');
  }

  console.log('\n[4] 열쇠 저장 · 사용 가능 순서');
  {
    const J = freshEnv();
    eq(J.hasAnyKey(), false, '처음엔 열쇠 없음');
    const g1 = J.addKey('groq', 'gsk_test1234567890abcd');
    const g2 = J.addKey('sambanova', '123e4567-e89b-12d3-a456-426614174000');
    ok(!!g1 && !!g2, 'Groq·SambaNova 열쇠 저장');
    eq(J.keyList('groq').length, 1, 'Groq 열쇠 1개');
    eq(J.keyList('sambanova').length, 1, 'SambaNova 열쇠 1개');
    ok(J.keyIsStored('groq', g1.id) && J.keyIsStored('sambanova', g2.id), '기기에 실제 저장됨');
    eq(J.readyServices().join(','), 'groq,sambanova', '쓸 수 있는 서비스 (무료 순서)');
    eq(J.defaultTarget('fast').service, 'groq', '기본 대상 = Groq (순서상 앞)');
    eq(J.defaultTarget('fast').model, 'openai/gpt-oss-20b', 'Groq 기본 모델');
    J.addKey('gemini', 'AIzaSyB1234567890abcdefg');
    eq(J.readyServices().join(','), 'gemini,groq,sambanova', 'Gemini 추가 후 순서');
    eq(J.defaultTarget('strong').service, 'gemini', '상위 역할도 Gemini 우선');
    eq(J.aiFreeKeyCount(), 3, '무료 열쇠 3개');
    eq(J.aiSafeMode(), false, '열쇠 여러 개면 안전 모드 아님');
    const raw = JSON.parse(J.__store['jarvisOne.settings.v1']);
    ok(raw.keys.groq.length === 1 && raw.keys.sambanova.length === 1, '저장 파일에 새 엔진 열쇠 포함');
  }

  console.log('\n[5] 무중단 릴레이 — Gemini 429 → Groq 즉시 우회');
  {
    const J = freshEnv();
    J.addKey('gemini', 'AIzaSyBrelay1234567890abcd');
    J.addKey('groq', 'gsk_relay1234567890abcd');
    const calls = [];
    global.fetch = function (url, opts) {
      calls.push(String(url));
      if (String(url).indexOf('generativelanguage') !== -1) {
        return Promise.resolve(res(429, limit429(), { 'retry-after': '12' }));
      }
      return Promise.resolve(res(200, answer('Groq가 이어받았습니다.'), { 'content-type': 'application/json' }));
    };
    const routes = [];
    const text = await J.ai.ask({
      messages: [{ role: 'user', content: '오늘 할 일 정리해줘' }],
      target: { service: 'gemini', model: 'gemini-3.5-flash-lite' },
      maxTokens: 100,
      onRoute: r => routes.push(r)
    });
    eq(text, 'Groq가 이어받았습니다.', '한도에 걸려도 답이 끊기지 않음');
    ok(calls.length >= 2, 'Gemini 시도 후 다른 엔진 시도', calls.length);
    ok(calls.some(u => u.indexOf('api.groq.com') !== -1), 'Groq 엔드포인트로 자동 우회');
    ok(calls.some(u => u.indexOf('api.sambanova.ai') !== -1) === false, 'SambaNova까지 가지 않고 Groq에서 해결');
    eq(routes.length, 1, '성공 경로 1회 보고');
    eq(routes[0].service, 'groq', '최종 처리 엔진 = Groq');
    ok(routes[0].relay.length >= 1 && routes[0].relay[0].service === 'gemini' && routes[0].relay[0].kind === 'limit', '우회 이력에 Gemini 한도 기록', routes[0].relay);
    const note = J.aiRelayText(routes[0]);
    ok(note.indexOf('Gemini') === 0 || note.indexOf('⚡ Gemini') === 0, '카드 문구가 Gemini에서 시작', note);
    ok(note.indexOf('Groq') !== -1 && note.indexOf('자동 우회 완료') !== -1, '카드 문구에 최종 엔진·자동 우회', note);
    ok(note.indexOf('GPT-OSS') !== -1, '모델 이름을 사람이 읽게 표시', note);
    const left = J.aiLimitLeft('gemini');
    ok(left > 8000 && left <= 13000, 'Gemini 한도 카운트다운은 뒤에서 계속(≈12초)', left);
    ok(J.aiLastRoute() && J.aiLastRoute().service === 'groq', '마지막 경로 보관');
    eq(J.aiCooldownLeft() > 0, true, '전체 한도 표시 유지');
    J.aiClearPressure();
  }

  console.log('\n[6] 3곳 연속 실패 → SambaNova');
  {
    const J = freshEnv();
    J.addKey('gemini', 'AIzaSyBchain1234567890abcd');
    J.addKey('groq', 'gsk_chain1234567890abcd');
    J.addKey('sambanova', '123e4567-e89b-12d3-a456-426614174000');
    global.fetch = function (url) {
      const u = String(url);
      if (u.indexOf('generativelanguage') !== -1) return Promise.resolve(res(429, limit429(), { 'retry-after': '30' }));
      if (u.indexOf('api.groq.com') !== -1) return Promise.resolve(res(503, { error: { message: 'overloaded' } }));
      return Promise.resolve(res(200, answer('SambaNova가 답했습니다.'), { 'content-type': 'application/json' }));
    };
    const routes = [];
    const text = await J.ai.ask({
      messages: [{ role: 'user', content: '여수 여행 일정' }],
      target: { service: 'gemini', model: 'gemini-3.5-flash-lite' },
      maxTokens: 80,
      onRoute: r => routes.push(r)
    });
    eq(text, 'SambaNova가 답했습니다.', '세 번째 엔진이 이어받음');
    eq(routes[0].service, 'sambanova', '최종 엔진 = SambaNova');
    const kinds = routes[0].relay.map(r => r.service + ':' + r.kind);
    ok(kinds.indexOf('gemini:limit') !== -1, 'Gemini 한도 기록', kinds);
    ok(kinds.indexOf('groq:server') !== -1, 'Groq 서버 혼잡 기록', kinds);
    const note = J.aiRelayText(routes[0]);
    ok(note.indexOf('SambaNova') !== -1 && note.indexOf('갈아탐') !== -1, '여러 번 갈아탄 사실 표시', note);
    J.aiClearPressure();
  }

  console.log('\n[7] Gemini 무료 모델 갱신 · 설정 자동 이전');
  {
    const J = freshEnv();
    const pool = J.aiPool('gemini');
    ok(pool.indexOf('gemini-3.5-flash-lite') !== -1, '무료 풀에 Gemini 3.5 Flash-Lite');
    ok(pool.some(m => /gemini-3\.(6|8)-flash/.test(m)), '무료 풀에 Gemini 3.6/3.8 Flash');
    ok(!pool.some(m => /gemini-2\./.test(m)), '종료된 Gemini 2.x 는 풀에서 제외', pool);
    eq(J.aiPool('groq').length, 3, 'Groq 무료 모델 3종');
    ok(J.aiPool('groq').indexOf('openai/gpt-oss-120b') !== -1, 'Groq 풀에 GPT-OSS 120B');
    eq(J.aiPool('sambanova')[0], 'gpt-oss-120b', 'SambaNova 풀 첫 모델');

    const old = {
      models: { gemini: { fast: 'gemini-2.5-flash', strong: 'gemini-2.5-pro' } },
      keys: { gemini: [] }, theme: 'dark'
    };
    const J2 = freshEnv(old);
    eq(J2.ST.settings.models.gemini.fast, 'gemini-3.5-flash-lite', '예전 기본 모델 → 현재 무료 모델로 이전');
    eq(J2.ST.settings.models.gemini.strong, 'gemini-3.8-flash', '상위 모델도 이전');
    eq(J2.ST.settings.theme, 'dark', '나머지 설정은 그대로');
    const custom = { models: { gemini: { fast: 'gemini-3.6-flash', strong: 'gemini-3.8-flash' } } };
    const J3 = freshEnv(custom);
    eq(J3.ST.settings.models.gemini.fast, 'gemini-3.6-flash', '직접 고른 모델은 건드리지 않음');
  }

  console.log('\n[8] 1분 세팅 마법사 · 홈 다국어 인사');
  {
    const set = read('web/js/settings.js');
    ok(set.includes('S.wizard') && set.includes('🚀 무료 열쇠 1분 세팅'), '설정에 마법사');
    ok(set.includes('clipboard.readText'), '클립보드 자동 감지');
    ok(set.includes('wz-paste') && set.includes('붙여넣기로 넣기'), '붙여넣기 폴백');
    ok(set.includes('visibilitychange'), '발급 페이지에 다녀오면 자동 확인');
    ok(set.includes('RETIRED_ENGINES'), 'GitHub Models 종료 안내 연결');
    ['gemini', 'groq', 'sambanova', 'openrouter'].forEach(function (svc) {
      ok(set.indexOf("svc: '" + svc + "'") !== -1 || set.indexOf("'" + svc + "'") !== -1, '마법사에 ' + svc + ' 단계');
    });
    const idx = read('web/index.html');
    ok(idx.includes('id="kore-hi"'), '홈에 인사 스팬');
    ok(idx.includes('id="kore-greet-sub"'), '홈에 작은 부제(알파입니다)');
    ok(idx.indexOf('마중') === -1, 'index.html 에 마중 문구 없음');
    ok(idx.indexOf('data-wizard="1"') !== -1, '홈에서 마법사 열기');
    const home = read('web/js/home.js');
    ok(home.indexOf("'안녕하세요'") !== -1 && home.indexOf("'Hello'") !== -1 && home.indexOf("'Bonjour'") !== -1, '다국어 인사 목록');
    ok(home.indexOf("'こんにちは'") !== -1 && home.indexOf("'Hola'") !== -1 && home.indexOf("'Ciao'") !== -1, '일본어·스페인어·이탈리아어 인사');
    ok(home.indexOf("'안녕하세요'") !== -1 && home.indexOf("你好") === -1, '인사 목록에 중국어는 넣지 않음');
    ok(home.indexOf('prefers-reduced-motion') !== -1, '동작 줄이기 설정 존중');
    ok(home.indexOf('startGreetings') !== -1 && home.indexOf("classList.add('swap')") !== -1, '부드러운 전환 애니메이션');
    ok(home.indexOf("'✦ ALPHA'") !== -1, '킥커는 ALPHA');
    ok(home.indexOf('마중') === -1, 'home.js 사용자 문구에 마중 없음');
    const boot = read('web/js/boot.js');
    ok(boot.indexOf('마중') === -1, 'boot.js 문구에 마중 없음');
    const css = read('web/css/app.css');
    ok(css.includes('.khi.swap') && css.includes('.kore-greet-sub'), '인사 전환·부제 스타일');
    ok(css.includes('.wz-step') && css.includes('.kore'), '마법사 스타일');
    ok(css.includes('prefers-reduced-motion'), '동작 줄이기 CSS');
    const av = read('web/js/avatars.js');
    ok(av.indexOf('groq:') !== -1 && av.indexOf('sambanova:') !== -1 && av.indexOf('openrouter:') !== -1, '새 엔진 로고 아바타');
    const bar = read('web/js/aibar.js');
    ok(bar.indexOf("name: 'Groq'") !== -1 && bar.indexOf("name: 'Samba'") !== -1, '상태 바에 새 엔진');
    ok(bar.indexOf("name: '라우터'") !== -1 && bar.indexOf("service: 'openrouter'") !== -1, '상태 바 이름 정리');
  }

  console.log('\n────────────────────────────');
  if (fail.length) {
    console.log(`실패 ${fail.length}건: ` + fail.join(' | '));
    process.exit(1);
  }
  console.log(`단위 검증 ${pass}/${pass} 통과`);
  process.exit(0);
})().catch(function (e) {
  console.error('테스트 실행 오류:', e && e.stack || e);
  process.exit(2);
});
