#!/usr/bin/env node
/* AI TALK v1.3.3 단위 테스트 + jsdom 실제 화면 E2E
   실행: PATH=/workspace/build-tools/node/bin:$PATH node tools/test-v132.js
   - ① ✨ 보내기 전 다듬기 — 사실·논리·문장 3색 카드 · 적용
   - ② ✅ 할 일로 나누기 — 결론 실행 단계 쪼개기 · 체크 · localStorage 저장
   - ③ ⚡ 퀵 템플릿 — 회의 정리 · 아이디어 · 생각 정리 삽입
   - ④ 🌐 외국어 말풍선 번역 · 🧹 이모티콘 빼기
   - ⑤ v1.3.1 기능 회귀 없음 (생각 정리 · 카톡 대화목록 · 전체 코드 · 앱 만들기 · 하늘색 대화방)
   - ① OpenRouter 무료 동시 1건·3.2초 간격·계정 단위 429 쿨다운
   - ② OpenRouter 429 → 보조 Gemini 무료 키 자동 우회(모킹) · 「우회: Gemini 무료」 배지
   - ③ v1.3.2 기능 회귀 없음 (다듬기·할 일·번역·이모티콘·탭 전환)
   - 버전 1.3.3 / versionCode 15 */
'use strict';

const path = require('path');
const fs = require('fs');

global.window = {};
require(path.join(__dirname, '..', 'debate', 'demo.js'));
const app = require(path.join(__dirname, '..', 'debate', 'app.js'));
const DEMO = global.window.DEBATE_DEMO;

let failures = 0;
function ok(cond, label, extra) {
  if (cond) console.log('  ✓ ' + label);
  else { failures++; console.log('  ✗ ' + label + (extra ? '  ← ' + extra : '')); }
}
function eq(actual, expected, label) {
  ok(actual === expected, label, 'actual=' + JSON.stringify(actual) + ' expected=' + JSON.stringify(expected));
}
function has(hay, needle, label) {
  ok(String(hay).indexOf(needle) !== -1, label, 'not found: ' + needle);
}
function lacks(hay, needle, label) {
  ok(String(hay).indexOf(needle) === -1, label, 'unexpected: ' + needle);
}

const root = path.join(__dirname, '..', 'debate');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const appJs = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'app.css'), 'utf8');
const vjson = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8'));
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const gradle = fs.readFileSync(path.join(__dirname, '..', '..', 'ai-debate-android', 'app', 'build.gradle.kts'), 'utf8');
const mainKt = fs.readFileSync(path.join(__dirname, '..', '..', 'ai-debate-android', 'app', 'src', 'main', 'java', 'com', 'khh3369', 'aidebate', 'MainActivity.kt'), 'utf8');

const TODAY_10_00 = new Date(2026, 11, 9, 10, 0, 0).getTime();
const TODAY_10_30 = new Date(2026, 11, 9, 10, 30, 0).getTime();
const TODAY_10_35 = new Date(2026, 11, 9, 10, 35, 0).getTime();
const NOW = new Date(2026, 11, 9, 11, 10, 0).getTime();
const AI5 = [
  { name: 'ChatGPT', emoji: '🤖', color: '#10a37f' },
  { name: 'Claude', emoji: '🧠', color: '#d97757' },
  { name: 'Gemini', emoji: '✨', color: '#4285f4' },
  { name: 'Grok', emoji: '⚡', color: '#1a1a1a' },
  { name: 'Kanana', emoji: '🌱', color: '#0d9d6f' }
];
function rec(over) {
  return Object.assign({
    id: 'r-cap', createdAt: TODAY_10_00, updatedAt: TODAY_10_35,
    topic: '주말 가족 캠핑 앱', rounds: 1, demo: true,
    ais: AI5, proposals: [{ label: 'A', text: 'A안 체크리스트' }],
    critiques: [], votes: {}, result: '🏆 최종 선정: A안 · 캠핑 체크리스트', notes: [],
    chat: [
      { role: 'user', text: '예산을 30만 원으로 줄이면?', ts: TODAY_10_30 },
      { role: 'ai', name: 'Claude', text: '예산을 줄이면 장비는 빌리는 쪽이 좋아요.', ts: TODAY_10_35 }
    ],
    code: { designs: [], reviews: [], final: { html: '<!DOCTYPE html><html><body>캠핑</body></html>', text: '완성', via: '데모' } }
  }, over || {});
}

(async () => {
  /* ================================================================
     ① 버전 · 배포 자산 (v1.3.3 기능 회귀 — 버전 값은 현재 빌드와 일치하는지만 봅니다)
     ================================================================ */
  const VER = app.APP_VERSION;
  const VCODE = app.APP_VERSION_CODE;
  console.log('[1] 버전 · 배포 자산 (현재 v' + VER + ' / versionCode ' + VCODE + ')');
  eq(vjson.version, VER, 'version.json 과 app.js 버전이 같음 (' + VER + ')');
  eq(vjson.versionCode, VCODE, 'version.json 과 app.js versionCode 가 같음 (' + VCODE + ')');
  ok(String(vjson.notes || '').length > 60, '업데이트 안내 문구가 있음');
  has(vjson.notes, 'Gemini', '업데이트 안내에 Gemini 무료 안내');
  has(sw, 'ai-debate-v' + VER, '서비스 워커 캐시 v' + VER);
  has(indexHtml, 'app.js?v=' + VER, 'index.html app.js 캐시 쿼리');
  has(indexHtml, 'app.css?v=' + VER, 'index.html app.css 캐시 쿼리');
  has(indexHtml, 'demo.js?v=' + VER, 'index.html demo.js 캐시 쿼리');
  has(indexHtml, '>v' + VER + '</button>', '상단 버전 표시');
  eq((indexHtml.match(/app\.css\?v=/g) || []).length, 1, 'app.css 링크는 한 번만');
  eq((indexHtml.match(/app\.js\?v=/g) || []).length, 1, 'app.js 링크는 한 번만');
  eq((indexHtml.match(/demo\.js\?v=/g) || []).length, 1, 'demo.js 링크는 한 번만');
  has(gradle, 'versionCode = ' + VCODE, '안드로이드 versionCode ' + VCODE);
  has(gradle, 'versionName = "' + VER + '"', '안드로이드 versionName ' + VER);
  has(mainKt, 'AIDebateApp/' + VER, '안드로이드 UA ' + VER);
  has(mainKt, 'fun appVersion(): String = "' + VER + '"', '안드로이드 appVersion ' + VER);

  /* ================================================================
     v1.3.3 ① OpenRouter 무료 속도·동시성·429 쿨다운
     ================================================================ */
  console.log('\n[1-1] v1.3.3 ① OpenRouter 무료 속도 제한·429 쿨다운');
  const OR = 'https://openrouter.ai/api/v1';
  const GEM = 'https://generativelanguage.googleapis.com/v1beta/openai';
  const OR_MODEL = 'nvidia/nemotron-3-ultra-550b-a55b:free';
  eq(app.FREE_GUARDS.openrouter.concurrency, 1, 'OpenRouter 무료 동시 요청 1건');
  ok(app.FREE_GUARDS.openrouter.gap >= 3200, 'OpenRouter 무료 요청 간격 3.2초 이상', 'gap=' + app.FREE_GUARDS.openrouter.gap);
  ok(app.FREE_GUARDS.openrouter.retries <= 2, 'OpenRouter 무료 같은 모델 재시도 2회 이하', 'retries=' + app.FREE_GUARDS.openrouter.retries);
  ok(app.FALLBACK_MAX_SWITCH >= 1 && app.FALLBACK_MAX_SWITCH <= 2, '모델 전환 1~2회 (예전 4회)', 'max=' + app.FALLBACK_MAX_SWITCH);
  eq(app.FREE_GUARDS.gemini.concurrency, 2, 'Gemini 무료는 동시 2건 그대로');
  has(appJs, 'accountCooldownUntil', '계정 단위 429 쿨다운 구현');
  has(appJs, 'function startAccountCooldown', '429 시 쿨다운 시작 함수');
  ok(app.isLimitStatus(429), '429는 한도로 판정');
  ok(app.isLimitStatus(403, 'rate limit exceeded'), '403 + rate limit 문구도 한도로 판정');
  ok(!app.isLimitStatus(500, 'server error'), '500은 한도가 아님');

  app.__resetAccountCooldown();
  app.__setAccountCooldownMs(6000);
  app.__startAccountCooldown(OR, { retryAfter: 0 });
  ok(app.accountCooldownLeft(OR) > 4000, 'OpenRouter 429 → 계정 쿨다운 6초 생성', 'left=' + app.accountCooldownLeft(OR));
  eq(app.accountCooldownLeft(GEM), 0, '쿨다운은 계정별 — Gemini는 영향 없음');
  app.__resetAccountCooldown();
  app.__startAccountCooldown(OR, { retryAfter: 30000 });
  ok(app.accountCooldownLeft(OR) > 25000, 'Retry-After 30초를 존중', 'left=' + app.accountCooldownLeft(OR));
  app.__resetAccountCooldown();

  /* ================================================================
     v1.3.3 ② 보조 Gemini 무료 키 자동 우회 (fetch 모킹)
     ================================================================ */
  console.log('\n[1-2] v1.3.3 ② OpenRouter 429 → 보조 Gemini 무료 키 자동 우회');

  function sseOk(text) {
    const chunks = String(text).match(/[\s\S]{1,12}/g) || [];
    const enc = new TextEncoder();
    const body = new ReadableStream({
      start(c) {
        chunks.forEach(function (x) {
          c.enqueue(enc.encode('data: ' + JSON.stringify({ choices: [{ delta: { content: x } }] }) + '\n\n'));
        });
        c.enqueue(enc.encode('data: [DONE]\n\n'));
        c.close();
      }
    });
    return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } });
  }
  function jsonOk(text) {
    return new Response(JSON.stringify({ choices: [{ message: { content: text } }] }), {
      status: 200, headers: { 'content-type': 'application/json' }
    });
  }
  function jsonErr(status) {
    return new Response(JSON.stringify({ error: { message: 'rate limit exceeded' } }), {
      status: status, headers: { 'content-type': 'application/json' }
    });
  }

  has(indexHtml, 'id="f-gemini-fallback"', '연결 탭에 보조 Gemini 무료 키 입력란');
  has(indexHtml, '보조 Gemini 무료 키', '입력란 이름');
  has(indexHtml, 'OpenRouter 한도 시 자동 사용할 보조 Gemini 무료 API 키(선택)', '입력란 안내 문구');
  has(indexHtml, 'id="btn-show-fallback-key"', '보조 키 보기 버튼');
  has(appJs, 'geminiFallbackKey', '설정에 보조 Gemini 키 저장');
  has(appJs, 'f-gemini-fallback', '입력란과 설정 연결');
  has(appJs, 'function geminiFlashNoteHTML', '무료 설정 안내에 우회 안내');
  eq(app.GEMINI_FALLBACK_MODEL, 'gemini-2.5-flash', '우회 모델 gemini-2.5-flash');
  eq(app.GEMINI_FALLBACK_LABEL, 'Gemini 무료', '우회 배지 이름 "Gemini 무료"');
  has(appJs, "'우회: ' + model", '카드 배지 "우회: …" 렌더');

  app.__setFallbackSwitchDelay(0);
  app.__setAccountCooldownMs(3000);
  app.__setGeminiFallbackKey('gemini-free-test-key');
  app.__resetAccountCooldown();
  app.__resetGate();

  let seen = [];
  global.fetch = async function (url, init) {
    const body = JSON.parse(init.body);
    seen.push({ url: String(url), model: body.model, stream: !!body.stream, auth: (init.headers || {}).Authorization || '' });
    if (String(url).indexOf('generativelanguage.googleapis.com') !== -1) return jsonOk('Gemini 우회 응답');
    return jsonErr(429);
  };

  let notices = [], fallbacks = [], resets = 0;
  const fbText = await app.streamChat({
    base: OR, key: 'or-key', model: OR_MODEL,
    messages: [{ role: 'user', content: '안녕' }], signal: new AbortController().signal,
    onNotice: function (m) { notices.push(m); },
    onReset: function () { resets++; },
    onFallback: function (used, original) { fallbacks.push({ used: used, original: original }); }
  });
  eq(seen.length, 2, '요청 2번 (OpenRouter 429 → Gemini 1번)');
  eq(seen[0].url, OR + '/chat/completions', '첫 요청은 OpenRouter');
  eq(seen[0].model, OR_MODEL, '첫 요청은 원래 무료 모델');
  eq(seen[1].url, GEM + '/chat/completions', '429 뒤에는 Google Gemini OpenAI 호환 주소');
  eq(seen[1].model, 'gemini-2.5-flash', '우회 모델 gemini-2.5-flash');
  eq(seen[1].auth, 'Bearer gemini-free-test-key', '보조 Gemini 키를 Bearer로 전송');
  ok(notices.indexOf('OpenRouter 무료 한도(429) · Gemini 무료로 우회 중...') !== -1, '상태줄에 "Gemini 무료로 우회 중..." 안내');
  eq(resets, 1, '우회 전에 받던 글자 비움(onReset 1회)');
  eq(fallbacks.length, 1, 'onFallback 1회');
  eq(fallbacks[0].used, 'Gemini 무료', '카드 배지용 이름은 "Gemini 무료"');
  eq(fallbacks[0].original, OR_MODEL, '원래 모델도 함께 알려 줌');
  eq(fbText, 'Gemini 우회 응답', '우회 응답 텍스트 반환');
  ok(app.accountCooldownLeft(OR, 'or-key') > 0, '429가 난 OpenRouter 키는 잠시 쉼');
  eq(app.accountCooldownLeft(GEM, 'gemini-free-test-key'), 0, 'Gemini 키는 쿨다운 없이 바로 요청');

  /* 보조 키가 없으면 예전처럼 429 오류 */
  app.__setGeminiFallbackKey('');
  app.__resetAccountCooldown();
  app.__setAccountCooldownMs(0);
  app.__resetGate();
  seen = [];
  global.fetch = async function (url, init) {
    const body = JSON.parse(init.body);
    seen.push({ url: String(url), model: body.model });
    return jsonErr(429);
  };
  let err429 = null;
  try {
    await app.streamChat({
      base: OR, key: 'or-key', model: OR_MODEL,
      messages: [{ role: 'user', content: '안녕' }], signal: new AbortController().signal
    });
  } catch (e) { err429 = e; }
  ok(!!err429, '보조 키가 없으면 429로 실패');
  eq(err429 && err429.status, 429, '오류 상태 429');
  ok(seen.every(function (c) { return c.url.indexOf('generativelanguage') === -1; }), '보조 키가 없으면 Gemini를 부르지 않음');
  ok(seen.length <= 1 + app.FALLBACK_MAX_SWITCH + app.FREE_GUARDS.openrouter.retries,
    '같은 계정을 4번씩 두드리지 않음 (요청 ' + seen.length + '번)', 'limit=' + (1 + app.FALLBACK_MAX_SWITCH + app.FREE_GUARDS.openrouter.retries));

  /* 설정 호환: 보조 키가 없던 v1.3.2 저장값도 그대로 열리고 새 칸만 빈 값 */
  has(appJs, "geminiFallbackKey: ''", '기본 설정에 보조 Gemini 키 자리');
  has(appJs, 'Object.assign({}, d.connection, raw.connection || {})', '기존 저장 설정과 병합(호환성)');

  /* ================================================================
     v1.3.3 ③ 🔑 API 키 보관함 — 여러 키 저장·전환·삭제·이전 키 이전
     ================================================================ */
  console.log('\n[1-3] v1.3.3 ③ 🔑 API 키 보관함 — 여러 키 저장·전환·삭제');
  eq(app.serviceOfBase('https://openrouter.ai/api/v1'), 'openrouter', 'OpenRouter 주소 → openrouter');
  eq(app.serviceOfBase('https://generativelanguage.googleapis.com/v1beta/openai'), 'gemini', 'Gemini 주소 → gemini');
  eq(app.serviceOfBase('https://api.openai.com/v1'), 'openai', 'OpenAI 주소 → openai');
  eq(app.serviceOfBase(''), '', '빈 주소는 서비스 없음');
  has(indexHtml, 'id="kv-list"', '키 보관함 목록 자리');
  has(indexHtml, 'id="kv-add-btn"', '키 추가 버튼');
  has(indexHtml, 'id="kv-service"', '서비스 선택');
  has(indexHtml, 'id="kv-label"', '라벨 입력');
  has(indexHtml, 'id="kv-key"', '키 입력');
  has(indexHtml, '🔑 API 키 보관함', '보관함 이름');
  has(appJs, 'function renderKeyVault', '보관함 렌더 함수');
  has(appJs, 'data-kv-use=', '한 번 누르면 그 키 사용');
  has(appJs, 'data-kv-del=', '보관함 키 삭제');

  app.__resetVault();
  app.__setConnection({ geminiFallbackKey: '' });
  const k1 = app.upsertVaultKey('openrouter', 'sk-or-first-1111', '', true);
  const k2 = app.upsertVaultKey('openrouter', 'sk-or-second-2222', '', true);
  const kg = app.upsertVaultKey('gemini', 'AIza-gemini-3333', '', true);
  eq(app.vaultList().length, 3, '서로 다른 서비스 키 3개 저장');
  eq(k1.label, 'OpenRouter #1', '자동 라벨 OpenRouter #1');
  eq(k2.label, 'OpenRouter #2', '자동 라벨 OpenRouter #2');
  eq(kg.label, 'Gemini #1', '자동 라벨 Gemini #1');
  eq(app.vaultKeysFor('openrouter').length, 2, 'OpenRouter 키 2개');
  eq(app.keyForService('openrouter'), 'sk-or-second-2222', '마지막에 넣은 키가 사용 중');
  eq(app.keyForService('openai'), '', '키 없는 서비스는 빈 값');
  eq(app.keyBadgeLabel(k2), 'OpenRouter 키 #2', '배지용 이름 "OpenRouter 키 #2"');
  const custom = app.upsertVaultKey('openrouter', 'sk-or-third-4444', '업무용 키', true);
  eq(custom.label, '업무용 키', '직접 붙인 라벨 유지');
  eq(app.keyBadgeLabel(custom), '업무용 키', '직접 라벨은 그대로 배지에');

  /* 한 번 누르면 그 키로 전환(주소까지 맞춤) */
  eq(app.vaultList().filter(function (e) { return e.key === 'sk-or-third-4444'; })[0].active, true, '키를 넣으면 그 서비스에서 사용 중으로 표시');
  app.setActiveVaultKey(k1.id);
  const afterUse = app.__settings().connection;
  eq(afterUse.apiKey, 'sk-or-first-1111', '누른 키가 주 키로');
  eq(afterUse.baseUrl, 'https://openrouter.ai/api/v1', '주소도 OpenRouter로 맞춤');
  eq(afterUse.preset, 'openrouter', '프리셋도 맞춤');
  eq(app.keyForService('openrouter'), 'sk-or-first-1111', '전환된 키가 다음에도 사용 중');
  eq(app.vaultList().filter(function (e) { return e.service === 'openrouter' && e.active; }).length, 1, '한 서비스에 사용 중 키는 하나');

  /* 삭제 */
  ok(app.removeVaultKey(k2.id), '보관함에서 키 삭제');
  eq(app.vaultList().length, 3, '하나 줄어 3개');
  eq(app.vaultKeysFor('openrouter').length, 2, 'OpenRouter 키 2개 남음');
  eq(app.removeVaultKey('nope'), false, '없는 키 삭제는 false');

  /* 예전 단일 키 → 보관함 자동 이전 */
  app.__resetVault();
  app.__setConnection({
    baseUrl: 'https://openrouter.ai/api/v1', apiKey: 'legacy-or-key-9999',
    geminiFallbackKey: 'legacy-gem-key-8888', vaultMigratedV133: false
  });
  ok(app.migrateVaultToV133(), '예전 키를 보관함으로 이전');
  eq(app.vaultList().length, 2, 'OpenRouter 키 + Gemini 키 2개로 이전');
  eq(app.vaultKeysFor('openrouter')[0].key, 'legacy-or-key-9999', '예전 주 키가 그대로 보존');
  eq(app.vaultKeysFor('gemini')[0].key, 'legacy-gem-key-8888', '예전 보조 Gemini 키도 보존');
  ok(app.__settings().connection.vaultMigratedV133, '이전 완료 표시');
  ok(!app.migrateVaultToV133(), '두 번째부터는 다시 옮기지 않음(중복 없음)');
  eq(app.vaultList().length, 2, '중복 생성 없음');

  /* ================================================================
     v1.3.3 ④ 429 → 같은 서비스 다음 키 → Gemini 무료 키 자동 전환
     ================================================================ */
  console.log('\n[1-4] v1.3.3 ④ 429 키 로테이션 → Gemini 자동 넘기기');
  app.__resetVault();
  app.__setGeminiFallbackKey('');
  const keyA = app.upsertVaultKey('openrouter', 'sk-or-key-A', '', true);
  const keyB = app.upsertVaultKey('openrouter', 'sk-or-key-B', '', true);
  app.__setConnection({ baseUrl: OR, apiKey: 'sk-or-key-A', model: '', demo: false });
  app.__resetAccountCooldown();
  app.__setAccountCooldownMs(0);
  app.__setFallbackSwitchDelay(0);
  app.__resetGate();

  seen = [];
  global.fetch = async function (url, init) {
    const body = JSON.parse(init.body);
    const auth = (init.headers || {}).Authorization || '';
    seen.push({ url: String(url), model: body.model, auth: auth });
    if (auth === 'Bearer sk-or-key-A') return jsonErr(429);
    return sseOk('두 번째 키 응답');
  };
  notices = []; fallbacks = []; resets = 0;
  const rotText = await app.streamChat({
    base: OR, key: 'sk-or-key-A', model: OR_MODEL,
    messages: [{ role: 'user', content: '안녕' }], signal: new AbortController().signal,
    onNotice: function (m) { notices.push(m); },
    onReset: function () { resets++; },
    onFallback: function (u, o) { fallbacks.push({ used: u, original: o }); }
  });
  eq(seen.length, 2, '요청 2번 (키 A 429 → 키 B)');
  eq(seen[0].auth, 'Bearer sk-or-key-A', '첫 요청은 키 A');
  eq(seen[1].auth, 'Bearer sk-or-key-B', '429 뒤에는 보관함의 다음 키 B');
  eq(seen[1].model, OR_MODEL, '키만 바꾸고 모델은 그대로');
  ok(notices.some(function (m) { return m.indexOf('OpenRouter 한도(429)') !== -1 && m.indexOf('OpenRouter 키 #2') !== -1; }), '상태줄에 "OpenRouter 한도(429) · OpenRouter 키 #2로 전환 중"');
  eq(fallbacks.length, 1, 'onFallback 1회');
  eq(fallbacks[0].used, 'OpenRouter 키 #2', '배지 "우회: OpenRouter 키 #2"');
  eq(rotText, '두 번째 키 응답', '키 B 응답 반환');

  /* 두 키 모두 429 → Gemini 무료 키로 */
  app.__resetAccountCooldown();
  app.__setAccountCooldownMs(0);
  app.__resetGate();
  app.upsertVaultKey('gemini', 'AIza-vault-gemini', '', true);
  seen = [];
  global.fetch = async function (url, init) {
    const body = JSON.parse(init.body);
    const auth = (init.headers || {}).Authorization || '';
    seen.push({ url: String(url), model: body.model, auth: auth });
    if (String(url).indexOf('generativelanguage.googleapis.com') !== -1) return jsonOk('보관함 Gemini 응답');
    return jsonErr(429);
  };
  notices = []; fallbacks = [];
  const gemText = await app.streamChat({
    base: OR, key: 'sk-or-key-A', model: OR_MODEL,
    messages: [{ role: 'user', content: '안녕' }], signal: new AbortController().signal,
    onNotice: function (m) { notices.push(m); },
    onFallback: function (u) { fallbacks.push(u); }
  });
  eq(seen.filter(function (c) { return c.url.indexOf('openrouter') !== -1; }).length, 2, 'OpenRouter는 키 A·B 두 번만');
  eq(seen[seen.length - 1].url, GEM + '/chat/completions', '그다음은 Gemini OpenAI 호환 주소');
  eq(seen[seen.length - 1].auth, 'Bearer AIza-vault-gemini', '보관함의 Gemini 키를 씀');
  eq(gemText, '보관함 Gemini 응답', 'Gemini 응답 반환');
  eq(fallbacks[0], 'Gemini 무료', '배지 "우회: Gemini 무료"');

  /* 정리: 테스트용 보관함 비우기 */
  app.__resetVault();
  app.__setGeminiFallbackKey('');
  app.__resetAccountCooldown();
  app.__resetGate();

  /* ================================================================
     ② 화면 구조 — 다듬기 · 퀵 · 할 일 · 번역 · 이모티콘
     ================================================================ */
  console.log('\n[2] 화면 구조 — ✨ 다듬기 · ⚡ 퀵 · ✅ 할 일 · 🌐 번역 · 🧹 이모티콘');
  ['topic', 'opinion', 'chat'].forEach(function (key) {
    has(indexHtml, 'data-refine-toggle="' + key + '"', key + ' 입력창에 ✨ 다듬기 버튼');
    has(indexHtml, 'data-quick-toggle="' + key + '"', key + ' 입력창에 ⚡ 퀵 버튼');
    has(indexHtml, 'id="refine-cards-' + key + '"', key + ' 다듬기 카드 자리');
    has(indexHtml, 'id="quick-row-' + key + '"', key + ' 퀵 메뉴 자리');
  });
  has(indexHtml, '✨ 다듬기', '다듬기 문구');
  has(indexHtml, '⚡ 퀵', '퀵 문구');
  ['meeting', 'idea', 'think'].forEach(function (t) {
    has(indexHtml, 'data-tpl="' + t + '"', '템플릿 ' + t + ' 버튼');
  });
  has(indexHtml, '📋 회의 정리', '회의 정리 템플릿');
  has(indexHtml, '💡 아이디어', '아이디어 템플릿');
  has(indexHtml, '🧠 생각 정리', '생각 정리 템플릿');
  lacks(indexHtml, 'id="refineArea"', '옛 예시 화면 구조를 그대로 복사하지 않음');
  has(indexHtml, 'id="strip-emoji"', '🧹 이모티콘 빼기 토글');
  has(indexHtml, '🧹 이모티콘 빼기', '이모티콘 빼기 문구');
  has(indexHtml, 'id="pane-conn"', '연결 설정 안에 배치');
  has(appJs, 'function initV132', 'v1.3.2 초기화 함수');
  has(appJs, 'try { initV132(); }', '앱 시작 때 v1.3.2 연결');

  console.log('\n[3] 스타일 — 3색 카드는 초록·주황·보라, 할 일 체크, 번역 말풍선');
  has(css, '.refine-card.fact', '사실 카드 스타일');
  has(css, '.refine-card.logic', '논리 카드 스타일');
  has(css, '.refine-card.style', '문장 카드 스타일');
  has(css, '--role-green', '사실 = 초록');
  has(css, '--role-amber', '논리 = 주황');
  has(css, '--role-purple', '문장 = 보라');
  has(css, '.todo-item input', '할 일 체크박스 스타일');
  has(css, '.tr-btn', '번역 버튼 스타일');
  has(css, '.tr-text', '번역문 펼침 스타일');
  has(css, '@media (max-width: 400px)', '390px 좁은 화면 대응');

  /* ================================================================
     ③ ✨ 다듬기 — 온디바이스 3색 카드 · 적용
     ================================================================ */
  console.log('\n[4] ✨ 보내기 전 다듬기 — 사실 · 논리 · 문장 3색 카드');
  const sample = '음 그냥 내일 회의는 10시에 할 거야 그리고 자료도 준비해야 하는데 시간이 없어서 걱정이에요. 항상 늦어요';
  const cards = app.analyzeRefine(sample);
  eq(cards.length, 3, '카드 3장');
  eq(cards[0].kind, 'fact', '1번은 사실');
  eq(cards[0].label, '사실', '사실 라벨');
  eq(cards[1].kind, 'logic', '2번은 논리');
  eq(cards[1].label, '논리', '논리 라벨');
  eq(cards[2].kind, 'style', '3번은 문장');
  eq(cards[2].label, '문장', '문장 라벨');
  has(cards[0].text, '날짜', '사실 카드가 날짜·숫자를 짚음');
  has(cards[0].text, '단정', '사실 카드가 단정하는 말을 짚음');
  has(cards[0].apply, '대부분', '사실 적용은 단정하는 말을 부드럽게');
  has(cards[2].apply, '내일 회의는', '문장 적용은 군더더기를 뺌');
  lacks(cards[2].apply, '그냥', '문장 적용에서 군더더기 제거');
  ok(!cards[1].apply, '논리 카드는 이유를 붙이라고만 안내');
  const empty = app.analyzeRefine('   ');
  eq(empty.length, 3, '빈 입력에서도 3색 카드 안내');
  const html = app.refineCardsInnerHTML('opinion', cards);
  has(html, 'refine-card fact', '사실 카드 HTML');
  has(html, 'refine-card logic', '논리 카드 HTML');
  has(html, 'refine-card style', '문장 카드 HTML');
  has(html, 'data-refine-apply="style"', '적용 버튼');
  has(html, 'data-refine-key="opinion"', '적용 대상 입력창');
  has(html, '적용', '적용 문구');
  const longOne = app.analyzeRefine('오늘 회의에서 예산을 먼저 정하고 그리고 다음 주 일정을 확인하고 그런데 담당자를 아직 못 정했어요. 이 부분은 내일 다시 이야기해요');
  has(longOne[1].apply, '. 그리고', '긴 문장은 연결하는 말 앞에서 끊는 적용안');

  /* ================================================================
     ④ ⚡ 퀵 템플릿
     ================================================================ */
  console.log('\n[5] ⚡ 퀵 템플릿 — 회의 정리 · 아이디어 · 생각 정리');
  eq(app.QUICK_TEMPLATES.meeting.label, '📋 회의 정리', '회의 정리 라벨');
  has(app.QUICK_TEMPLATES.meeting.body, '오늘 회의에서 정한 것:', '회의 정리 틀');
  has(app.QUICK_TEMPLATES.meeting.body, '다음에 할 일:', '회의 정리 다음 할 일');
  eq(app.QUICK_TEMPLATES.idea.label, '💡 아이디어', '아이디어 라벨');
  has(app.QUICK_TEMPLATES.idea.body, '왜 좋은지:', '아이디어 틀');
  eq(app.QUICK_TEMPLATES.think.label, '🧠 생각 정리', '생각 정리 라벨');
  has(app.QUICK_TEMPLATES.think.body, '아직 모르는 것:', '생각 정리 틀');
  eq(Object.keys(app.QUICK_TEMPLATES).length, 3, '템플릿은 3종');

  /* ================================================================
     ⑤ ✅ 할 일 — 결론 실행 단계 · 체크 · localStorage
     ================================================================ */
  console.log('\n[6] ✅ 할 일로 나누기 — 결론·내 말 → 체크리스트 → localStorage');
  eq(app.cleanTodoText('- 1) 목표를 한 문장으로 정리합니다.'), '목표를 한 문장으로 정리', '번호·기호·서술어 정리');
  eq(app.cleanTodoText('예산안을 정리하기로 했어요'), '예산안을 정리하기', '하기로 했어요 → 하기');
  const items = app.splitTodoItems('1주차: 목표를 한 문장으로 정하고 성공 기준을 숫자로 맞춰요.\n2주차: 가장 싼 실험을 해 보고 비용을 기록합니다');
  eq(items.length, 2, '문장 → 할 일 2개');
  has(items[0], '1주차', '1주차 항목');
  has(items[1], '가장 싼 실험', '2주차 항목');

  const demoRaw = DEMO.synthesis({
    topic: '주말 가족 캠핑 앱',
    proposals: [{ label: 'A안', name: 'ChatGPT', title: '목표·비용·일정 한 장 정리', presetId: 'chatgpt', text: '가족 캠핑 체크리스트' }],
    votes: {}, rounds: 1, userNotes: []
  });
  app.__setDebate({
    id: 'todo-room', createdAt: TODAY_10_00, topic: '주말 가족 캠핑 앱', demo: true,
    proposals: [{ label: 'A안', name: 'ChatGPT', text: '가족 캠핑 체크리스트', title: '목표 정리' }],
    critiques: [], votes: {}, result: { raw: demoRaw }, notes: [], chat: [], ais: [{ name: 'ChatGPT', emoji: '🤖' }]
  });
  app.__resetTodos();
  const fromResult = app.resultTodoItems();
  ok(fromResult.length >= 4, '결론의 실행 단계를 할 일 후보로 (' + fromResult.length + '개)');
  has(fromResult.join('\n'), '1주차', '실행 단계 1주차');
  const made = app.splitTodos();
  ok(made.length >= 4, '할 일로 나눠짐 (' + made.length + '개)');
  has(made.map(function (x) { return x.text; }).join('\n'), '1주차', '1주차가 할 일로');
  const left = made.map(function (x) { return x.text; }).join('\n');
  lacks(left, '「', '제안 제목 조각은 할 일에서 빠짐');
  const rawStore = app.__getTodoRaw();
  has(rawStore, 'todo-room', '할 일은 방별로 localStorage에 저장');
  has(rawStore, 'done', '완료 표시가 저장 형식에 있음');
  app.toggleTodo(made[0].id, true);
  eq(app.currentTodos()[0].done, true, '체크하면 완료로 저장');
  app.toggleTodo(made[0].id, false);
  eq(app.currentTodos()[0].done, false, '다시 체크 해제도 저장');
  app.toggleTodo(made[0].id, true);
  const tb = app.thinkBoardHTML();
  has(tb, '✅ 할 일', '생각 정리 패널에 ✅ 할 일 섹션');
  has(tb, 'data-think="split-todo"', '할 일로 나누기 버튼');
  has(tb, 'data-todo-id="' + made[0].id + '"', '할 일 체크박스');
  has(tb, 'checked', '저장된 완료 상태가 체크로 보임');
  has(tb, 'class="todo-item done"', '완료 줄에 done 표시');
  has(app.thinkSummaryText(), '할 일', '한 줄 요약에 할 일 수');
  has(app.todoListHTML([]), '아직 할 일이 없어요', '빈 할 일 안내');
  app.__resetTodos();
  eq(app.currentTodos().length, 0, '초기화하면 할 일이 비워짐');

  /* ================================================================
     ⑥ 🌐 번역 · 🧹 이모티콘
     ================================================================ */
  console.log('\n[7] 🌐 외국어 말풍선 번역 — 감지 · 버튼 · 데모 예시');
  eq(app.foreignLangOf("Tomorrow's meeting starts at 10. Please check the materials."), 'en', '영어 문장 감지');
  eq(app.foreignLangOf('明日の会議は10時からです。資料を確認してください。'), 'ja', '일본어 문장 감지');
  eq(app.foreignLangOf('这个方案需要再讨论一下，预算还没定。'), 'zh', '중국어 문장 감지');
  eq(app.foreignLangOf('오늘 회의는 10시였고 자료를 확인했어요 ChatGPT도 썼어요'), '', '한글 문장은 번역 버튼 없음');
  eq(app.foreignLangOf('OK'), '', '짧은 영문 약어는 번역 버튼 없음');
  eq(app.foreignLangOf('```\nconst a = 1;\n```'), '', '코드 블록은 외국어로 보지 않음');
  ok(!!app.foreignLangOf('오, 좋아요. The plan is simple: start with one screen, keep the budget under 300,000 won, and test it with your family this weekend.'), '한글 속 긴 영어 문장도 감지');
  const btn = app.trSlotHTML('chat', 0, { text: 'The meeting starts at 10 tomorrow morning, please check the materials.', trOpen: false });
  has(btn, '🌐 번역 보기', '번역 보기 버튼');
  has(btn, 'data-tr-kind="chat"', '번역 버튼 종류');
  has(btn, 'data-tr-key="0"', '번역 버튼 위치');
  const opened = app.trSlotHTML('chat', 0, { text: 'The meeting starts at 10 tomorrow morning, please check the materials.', trOpen: true, trText: '내일 아침 10시에 회의가 있어요.' });
  has(opened, '🌐 원문 보기', '번역 후 원문 보기 버튼');
  has(opened, 'class="tr-text"', '말풍선 안 번역문');
  has(opened, '내일 아침 10시', '번역문 내용');
  eq(app.trSlotHTML('prop', 'A안', { text: 'The meeting starts at 10 tomorrow morning, please check the materials.' }, { static: true }), '', '기록 상세(정적)에는 번역 버튼 없음');
  const demoTr = app.demoTranslate('明日の会議は10時からです。資料を確認してください。');
  has(demoTr, '내일 회의는 10시부터', '데모 일본어 예시 번역');
  has(app.demoTranslate('这个方案需要再讨论一下，预算还没定。'), '다시 논의', '데모 중국어 예시 번역');
  has(app.demoTranslate("Let's decide the budget tomorrow morning."), '예산은 내일 아침', '데모 영어 예시 번역');
  has(app.demoTranslate('Zzz qqq unknown sentence.'), '데모 모드', '모르는 문장은 데모 안내');

  console.log('\n[8] 🧹 이모티콘 빼기');
  eq(app.stripEmojiText('안녕 🎉 좋아요 👍'), '안녕 좋아요', '이모티콘 제거');
  eq(app.stripEmojiText('✅ 완료 · 💬 이어서'), '완료 · 이어서', '기호형 이모티콘도 제거');
  app.__setSettings({ stripEmoji: false });
  eq(app.dispText('안녕 🎉'), '안녕 🎉', '옵션 꺼짐이면 그대로');
  app.__setSettings({ stripEmoji: true });
  eq(app.dispText('안녕 🎉'), '안녕', '옵션 켜면 말풍선에서 제거');
  app.__setSettings({ stripEmoji: false });
  has(appJs, 'dispText(m.text)', 'AI 말풍선에 이모티콘 옵션 적용');
  has(appJs, 'esc(dispText(n.text))', '내 말풍선에 이모티콘 옵션 적용');

  /* ================================================================
     ⑦ v1.3.1 회귀 없음
     ================================================================ */
  console.log('\n[9] v1.3.1 기능 회귀 없음');
  const room = app.chatRoomOf(rec(), { now: NOW });
  eq(room.aiCount, 5, '카톡 목록 참여 AI 수');
  eq(room.time, '10:35', '카톡 목록 시각');
  eq(room.badge.text, '✅ 완성', '카톡 목록 상태 배지');
  has(app.roomItemHTML(room), 'room-item', '카톡 목록 한 줄');
  eq(room.preview, 'Claude: 예산을 줄이면 장비는 빌리는 쪽이 좋아요.', '마지막 대화 미리보기');
  has(indexHtml, '💬</span>대화목록', '💬 대화목록 탭');
  has(indexHtml, 'id="btn-new-room"', '➕ 새 대화방');
  has(appJs, 'function restoreRoom', '방 복원');
  has(appJs, 'function applyChatStyle', '💙 대화형/카드형 전환');

  app.__setDebate({
    id: 'think1', topic: '캠핑 앱', proposals: [
      { label: 'A안', name: 'ChatGPT', text: 'A안은 가족 캠핑 체크리스트와 준비물 목록입니다' },
      { label: 'B안', name: 'Claude', text: 'B안은 날씨 연동과 장비 대여까지 넣습니다' }
    ],
    result: { raw: '🏆 최종 선정: A안 · 체크리스트\n\n## 쉬운 설명\n좋아요' }, critiques: [], chat: [], notes: [],
    ais: [{ name: 'ChatGPT', emoji: '🤖' }]
  });
  const tm = app.thinkBoardModel();
  eq(tm.issues.length, 2, '생각 정리 쟁점 2개');
  eq(tm.conclusion, 'A안 · 체크리스트', '생각 정리 결론');
  const tbh = app.thinkBoardHTML();
  has(tbh, '⚖️ 쟁점', '쟁점 섹션');
  has(tbh, '✅ 결론', '결론 섹션');
  has(tbh, '⏳ 미정', '미정 섹션');
  has(tbh, '✅ 할 일', '할 일 섹션');
  app.__resetReminders();
  app.addReminder('다음 주에 텐트 렌트 견적 다시 보기', { topic: '캠핑 앱' });
  has(app.thinkBoardHTML(), '텐트 렌트', '미정은 기억함과 연동');
  app.__resetReminders();
  app.__setDebate(null);

  has(app.FULL_CODE_RULE, '<!DOCTYPE html>', '전체 코드 무생략 규칙');
  eq(app.CODE_MAX_TOKENS, 16000, '출력 토큰 16000');
  has(app.codeActionHTML('live'), '💾 .html 파일로 저장', '전체 코드 저장 버튼');
  has(app.codeActionHTML('live'), '👁️ 전체 코드 보기', '전체 코드 보기 버튼');
  has(app.apkBuildRequestText('<html>x</html>', '내 앱'), '```html', 'APK 제작용 전체 코드');
  has(indexHtml, 'id="modal-code"', '전체 코드 보기 모달');
  has(indexHtml, 'id="sheet-appmake"', '📱 앱 만들기 시트');
  has(indexHtml, '아이디어 모으기', '쉬운 1단계 이름');
  has(indexHtml, '앱 만들기 · 자동 점검', '쉬운 4단계 이름');
  has(css, '#aec6d8', '카톡 하늘색 배경 유지');
  has(css, 'var(--talk-mine)', '노란 내 말풍선 유지');
  has(appJs, 'function simulateGeneratedApp', '시뮬레이션 자가수정 유지');
  has(appJs, 'function checkForUpdates', '업데이트 확인 유지');
  ok(!!DEMO.proposal && !!DEMO.critique && !!DEMO.synthesis, '데모 대본 유지');

  /* ================================================================
     ⑧ jsdom 실제 화면 E2E
     ================================================================ */
  console.log('\n[10] jsdom 실제 화면 E2E');
  let JSDOM = null, VirtualConsole = null;
  try {
    const jsdomPath = fs.existsSync(path.join(__dirname, 'node_modules', 'jsdom'))
      ? 'jsdom'
      : '/workspace/work/jsdom-test/node_modules/jsdom';
    ({ JSDOM, VirtualConsole } = require(jsdomPath));
  } catch (e) {
    ok(false, 'jsdom을 불러오지 못했습니다', String(e && e.message));
  }
  if (JSDOM) {
    const sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    async function waitFor(fn, ms) {
      const t0 = Date.now();
      for (;;) {
        let v = false;
        try { v = await fn(); } catch (e) { v = false; }
        if (v) return true;
        if (Date.now() - t0 > ms) return false;
        await sleep(120);
      }
    }

    let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const demoSrc = fs.readFileSync(path.join(root, 'demo.js'), 'utf8').replace(/<\/script/gi, '<\\/script');
    const appSrc = fs.readFileSync(path.join(root, 'app.js'), 'utf8').replace(/<\/script/gi, '<\\/script');
    html = html.replace(/<script src="demo\.js[^"]*"><\/script>/, function () { return '<script>\n' + demoSrc + '\n</script>'; });
    html = html.replace(/<script src="app\.js[^"]*"><\/script>/, function () { return '<script>\n' + appSrc + '\n</script>'; });
    const vc = new VirtualConsole();
    vc.on('jsdomError', function (e) { if (!/Not implemented/.test(e.message)) console.log('  [jsdom] ' + e.message); });
    const dom = new JSDOM(html, {
      url: 'https://ai-talk.test/app/', runScripts: 'dangerously',
      resources: 'usable', pretendToBeVisual: true, virtualConsole: vc
    });
    const window = dom.window;
    const doc = window.document;
    const $ = function (s) { return doc.querySelector(s); };
    const $$ = function (s) { return Array.from(doc.querySelectorAll(s)); };
    const click = function (el) { if (!el) throw new Error('click target missing'); el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); };
    const type = function (el, v) { el.value = v; el.dispatchEvent(new window.Event('input', { bubbles: true })); };

    ok(await waitFor(function () { return window.DEBATE_DEMO && $('#btn-start'); }, 8000), '앱이 뜸');
    await sleep(300);

    console.log('\n[10-1] 주제 입력창 ✨ 다듬기 · 적용 · ⚡ 퀵');
    click($('[data-refine-toggle="topic"]'));
    type($('#topic'), '음 그냥 내일 회의는 10시에 할 거야 그리고 자료도 준비해야 해요 항상 늦어요');
    await sleep(150);
    const liveCards = $$('#refine-cards-topic .refine-card');
    eq(liveCards.length, 3, '다듬기 카드 3장이 화면에 뜸');
    eq(liveCards.map(function (c) { return c.querySelector('.rc-badge').textContent; }).join(','), '사실,논리,문장', '사실·논리·문장 순서');
    has(liveCards[0].className, 'fact', '사실 카드 색');
    has(liveCards[1].className, 'logic', '논리 카드 색');
    has(liveCards[2].className, 'style', '문장 카드 색');
    click(liveCards[2].querySelector('.apply-btn'));
    await sleep(120);
    ok($('#topic').value.indexOf('그냥') === -1 && $('#topic').value.indexOf('내일 회의는') === 0, '문장 적용 → 입력창에 바로 반영: ' + $('#topic').value.slice(0, 30));
    click($('[data-quick-toggle="topic"]'));
    ok(!$('#quick-row-topic').hidden, '⚡ 퀵 메뉴가 열림');
    click($('#quick-row-topic [data-tpl="idea"]'));
    await sleep(100);
    has($('#topic').value, '아이디어:', '아이디어 템플릿이 입력창에 들어감');
    ok($('#quick-row-topic').hidden, '템플릿을 넣으면 퀵 메뉴가 접힘');
    click($('[data-refine-toggle="topic"]'));

    console.log('\n[10-2] 대화방 ✨ 다듬기 · 🌐 번역 버튼');
    $('#topic').value = '주말 가족 캠핑 앱';
    type($('#topic'), '주말 가족 캠핑 앱');
    click($('#btn-start'));
    ok(await waitFor(function () { return !$('#view-debate').hidden; }, 5000), '대화방 진입');
    click($('[data-refine-toggle="opinion"]'));
    type($('#opinion-input'), '음 그냥 예산은 50만 원 이하로 하는 게 좋겠어요');
    await sleep(150);
    eq($$('#refine-cards-opinion .refine-card').length, 3, '의견 입력창에도 3색 카드');
    click($('#refine-cards-opinion .refine-card.style .apply-btn'));
    await sleep(100);
    lacks($('#opinion-input').value, '그냥', '의견 다듬기 적용');

    console.log('\n[10-3] 🧹 이모티콘 빼기 — 내 말풍선');
    type($('#opinion-input'), '🎉 예산은 50만 원 이하로 해 주세요');
    click($('#btn-opinion'));
    await sleep(300);
    const noteP = $('#note-timeline .note-card p');
    ok(!!noteP, '내 의견 말풍선이 보임');
    has(noteP.textContent, '🎉', '처음엔 이모티콘이 그대로');
    $('#strip-emoji').checked = true;
    $('#strip-emoji').dispatchEvent(new window.Event('change', { bubbles: true }));
    await sleep(250);
    lacks($('#note-timeline .note-card p').textContent, '🎉', '옵션을 켜면 내 말풍선에서 이모티콘 제거');
    has($('#note-timeline .note-card p').textContent, '예산은 50만 원', '글자는 그대로');
    $('#strip-emoji').checked = false;
    $('#strip-emoji').dispatchEvent(new window.Event('change', { bubbles: true }));
    await sleep(200);
    has($('#note-timeline .note-card p').textContent, '🎉', '옵션을 끄면 다시 보임');

    const done = await waitFor(function () { return $('#result-slot .result-card') && !$('#stage-chat').hidden; }, 150000);
    ok(done, '데모 대화 완주 · 결과 카드');

    console.log('\n[10-4] ✅ 할 일로 나누기 · 체크 · 저장');
    ok(!$('#think-board').hidden, '생각 정리 패널이 보임');
    has($('#think-body').textContent, '✅ 할 일', '할 일 섹션');
    click($('#think-body [data-think="split-todo"]'));
    await sleep(300);
    const todoItems = $$('#think-body .todo-item');
    ok(todoItems.length >= 3, '결론 실행 단계가 할 일로 나뉨 (' + todoItems.length + '개)');
    has($('#think-body').textContent, '1주차', '실행 단계 1주차가 할 일로');
    const firstCb = $('#think-body .todo-item input');
    firstCb.checked = true;
    firstCb.dispatchEvent(new window.Event('change', { bubbles: true }));
    await sleep(250);
    const saved = JSON.parse(window.localStorage.getItem('ai_talk_todos_v1') || '{}');
    const savedList = Object.keys(saved).map(function (k) { return saved[k]; })[0] || [];
    ok(savedList.length >= 3, '할 일이 localStorage에 저장됨');
    ok(savedList.some(function (x) { return x.done; }), '체크한 완료 상태가 저장됨');
    has($('#think-body .todo-item.done').textContent, '1주차', '완료 줄이 화면에 done으로 표시');
    has($('#think-sub').textContent, '할 일', '요약에 할 일 수');

    console.log('\n[10-5] 🌐 외국어 말풍선 번역 보기');
    const before = $$('#chat-thread .chat-msg.ai .cm-bubble').length;
    type($('#opinion-input'), '영어로도 짧게 정리해 줘');
    click($('#btn-opinion'));
    ok(await waitFor(function () {
      return $$('#chat-thread .chat-msg.ai .cm-bubble').length > before && !$('#btn-opinion').disabled;
    }, 60000), '이어서 대화 답변 도착');
    const lastAi = $$('#chat-thread .chat-msg.ai').slice(-1)[0];
    const trBtn = lastAi.querySelector('.tr-btn');
    ok(!!trBtn, '외국어가 섞인 AI 말풍선에 🌐 번역 보기');
    has(trBtn.textContent, '🌐 번역 보기', '번역 보기 문구');
    click(trBtn);
    ok(await waitFor(function () {
      const slot = $$('#chat-thread .chat-msg.ai').slice(-1)[0].querySelector('.tr-text');
      return slot && slot.textContent.length > 8;
    }, 8000), '번역문이 말풍선 안에 펼쳐짐');
    const lastAi2 = $$('#chat-thread .chat-msg.ai').slice(-1)[0];
    has(lastAi2.querySelector('.tr-text').textContent, '계획은 간단해요', '한국어 번역 내용');
    has(lastAi2.querySelector('.tr-btn').textContent, '🌐 원문 보기', '원문 보기로 바뀜');
    click(lastAi2.querySelector('.tr-btn'));
    await sleep(150);
    ok(!$$('#chat-thread .chat-msg.ai').slice(-1)[0].querySelector('.tr-text'), '원문 보기를 누르면 번역문이 접힘');

    console.log('\n[10-6] v1.3.1 회귀 — 결과·대화목록·전체 코드');
    ok(!!$('#result-slot .result-card'), '결론 카드 그대로');
    ok(!!$('#chat-thread .chat-msg'), '이어서 대화 말풍선 그대로');
    has($('#result-slot').textContent, '최종 정리', '결론 카드 제목');
    ok(!!$('#result-slot [data-res="codeview"]') || !!$('#stage-4'), '4단계·전체 코드 자리 유지');
    click($('#btn-back'));
    ok(await waitFor(function () { return !$('#view-setup').hidden; }, 4000), '설정으로 돌아옴');
    click($('#tabbar [data-tab="history"]'));
    await sleep(300);
    ok($$('#history-list .room-item').length >= 1, '카톡 대화목록에 방이 남음');
    has($('#history-list').textContent, '주말 가족 캠핑 앱', '방 제목 유지');
    ok(!!$('#memory-card'), '슬림 기억함 바 유지');

    console.log('\n[10-7] 상단 5개 탭 — 대화방·상세 어디서든 100% 전환 (v1.3.2 긴급 수정)');
    const TABS = ['debate', 'ais', 'conn', 'tools', 'history'];
    const tabState = function () {
      return {
        debate: !$('#view-debate').hidden,
        setup: !$('#view-setup').hidden,
        panes: TABS.filter(function (t) { return !$('#pane-' + t).hidden; }),
        on: $$('#tabbar .tabbtn.on').map(function (b) { return b.dataset.tab; }),
        sheet: $('#sheet-detail').getAttribute('aria-hidden'),
        overlay: $('#overlay').hidden
      };
    };
    ok($$('#history-list .room-item').length >= 1, '탭 점검용 방이 있음');
    click($$('#history-list .room-item')[0]);
    ok(await waitFor(function () { return !$('#view-debate').hidden; }, 4000), '방을 눌러 대화방 진입');
    for (const t of TABS) {
      click($('#tabbar [data-tab="' + t + '"]'));
      await sleep(160);
      const st = tabState();
      ok(!st.debate && st.setup && st.panes.length === 1 && st.panes[0] === t && st.on.length === 1 && st.on[0] === t,
        '대화방에서 ' + t + ' 탭 → 그 화면만 표시', JSON.stringify(st));
    }
    click($('#tabbar [data-tab="history"]'));
    await sleep(200);
    if ($('#history-list .room-act[data-more]')) {
      click($('#history-list .room-act[data-more]'));
      await sleep(250);
      const opened = tabState();
      ok(opened.sheet === 'false' && opened.overlay === false, '읽기 전용 상세 시트가 열림', JSON.stringify(opened));
      for (const t of ['ais', 'tools', 'history']) {
        click($('#tabbar [data-tab="' + t + '"]'));
        await sleep(180);
        const st = tabState();
        ok(st.sheet === 'true' && st.overlay === true, '상세에서 ' + t + ' 탭 → 상세 닫힘');
        ok(!st.debate && st.setup && st.panes[0] === t, '상세 뒤 ' + t + ' 화면 정상');
      }
    }
    click($('#tabbar [data-tab="history"]'));
    await sleep(150);
    click($$('#history-list .room-item')[0]);
    await sleep(250);
    let allOk = true;
    for (let round = 0; round < 2; round++) {
      for (const t of TABS) {
        click($('#tabbar [data-tab="' + t + '"]'));
        await sleep(90);
        const st = tabState();
        if (st.debate || !st.setup || st.panes[0] !== t) allOk = false;
      }
    }
    ok(allOk, '방을 열고 5개 탭 ×2바퀴 반복해도 모두 정상');
    has(appJs, 'function closeAllOverlays', '탭 이동 때 시트·모달 닫기 구현');
    has(appJs, 'backToSetup();', '탭을 누르면 대화방 화면을 닫고 설정으로');

    console.log('\n[10-8] v1.3.3 🔌 연결 탭 — 보조 Gemini 무료 키 입력·저장·우회 배지');
    click($('#tabbar [data-tab="conn"]'));
    await sleep(200);
    ok(!!$('#f-gemini-fallback'), '연결 탭에 보조 Gemini 무료 키 칸이 있음');
    click($('#mode-seg [data-mode="real"]'));
    await sleep(200);
    ok(!$('#real-fields').hidden, '실제 AI 모드에서 입력 칸이 보임');
    const fbField = $('#f-gemini-fallback').closest('.field');
    ok(!!(fbField && fbField.textContent.indexOf('OpenRouter') !== -1 && fbField.textContent.indexOf('한도') !== -1), '입력란 아래에 우회 안내 문구');
    type($('#f-gemini-fallback'), 'AIza-test-fallback-key');
    await sleep(400);
    let savedSettings = {};
    try { savedSettings = JSON.parse(window.localStorage.getItem('aiDebate.settings.v1') || '{}'); } catch (e) { savedSettings = {}; }
    eq(((savedSettings.connection || {}).geminiFallbackKey), 'AIza-test-fallback-key', '입력한 보조 키가 localStorage에 저장');
    click($('#btn-show-fallback-key'));
    eq($('#f-gemini-fallback').type, 'text', '보기 버튼 → 키가 보임');
    click($('#btn-show-fallback-key'));
    eq($('#f-gemini-fallback').type, 'password', '다시 누르면 가려짐');
    const badgeWrap = doc.createElement('div');
    badgeWrap.innerHTML = '<span class="fallback-badge" hidden></span>';
    app.__markFallback(badgeWrap, 'Gemini 무료');
    const badge = badgeWrap.querySelector('.fallback-badge');
    eq(badge.textContent, '우회: Gemini 무료', '카드 배지 "우회: Gemini 무료"');
    eq(badge.hidden, false, '배지가 보임');
    has(badge.title, '보조 Gemini', '배지 설명에 보조 Gemini 키');
    ok(!!$('#real-fields').contains($('#f-gemini-fallback')), '입력 칸이 실제 AI 설정 영역 안에 있음');

    console.log('\n[10-9] v1.3.3 🔑 키 보관함 — 추가·선택·삭제 (390px)')
    const kvAdd = async function (svc, label, key) {
      $('#kv-service').value = svc;
      $('#kv-service').dispatchEvent(new window.Event('change', { bubbles: true }));
      $('#kv-label').value = label;
      type($('#kv-label'), label);
      $('#kv-key').value = key;
      type($('#kv-key'), key);
      click($('#kv-add-btn'));
      await sleep(200);
    };
    await kvAdd('openrouter', '', 'sk-or-ui-first');
    ok(!!$('#kv-list'), '보관함 목록이 보임');
    has($('#kv-list').textContent, 'OpenRouter #1', '첫 OpenRouter 키가 라벨과 함께 목록에');
    has($('#kv-list').textContent, 'sk-o', '키는 앞·뒤만 보이고 가운데는 가림');
    lacks($('#kv-list').textContent, 'sk-or-ui-first', '키 전체가 화면에 드러나지 않음');
    await kvAdd('openrouter', '', 'sk-or-ui-second');
    eq($$('#kv-list .kv-item').length, 2, 'OpenRouter 키 두 개가 목록에');
    has($('#kv-list').textContent, 'OpenRouter #2', '두 번째 키 라벨');
    eq($$('#kv-list .kv-item.on').length, 1, '사용 중 표시는 하나');
    has($$('#kv-list .kv-item.on')[0].textContent, 'OpenRouter #2', '마지막에 넣은 키가 사용 중');
    await kvAdd('gemini', '가족용 Gemini', 'AIza-ui-gemini');
    eq($$('#kv-list .kv-item').length, 3, 'Gemini 키도 서비스별로 따로 저장');
    has($('#kv-list').textContent, '가족용 Gemini', '직접 붙인 라벨');
    /* 한 번 누르면 그 키로 전환 */
    click($$('#kv-list .kv-item')[0].querySelector('.kv-main'));
    await sleep(250);
    eq($('#f-key').value, 'sk-or-ui-first', '목록에서 누른 키가 주 키 입력란에');
    eq($('#f-base').value, 'https://openrouter.ai/api/v1', '주소도 그 서비스로 맞춤');
    has($$('#kv-list .kv-item.on')[0].textContent, 'OpenRouter #1', '누른 키가 사용 중으로 바뀜');
    /* 삭제 */
    click($$('#kv-list .kv-item')[1].querySelector('.kv-del'));
    await sleep(250);
    eq($$('#kv-list .kv-item').length, 2, '삭제하면 목록에서 빠짐');
    lacks($('#kv-list').textContent, 'OpenRouter #2', '삭제한 키 라벨 사라짐');
    let savedVault = [];
    try { savedVault = (JSON.parse(window.localStorage.getItem('aiDebate.settings.v1') || '{}').connection || {}).keyVault || []; } catch (e) { savedVault = []; }
    eq(savedVault.length, 2, '보관함이 localStorage에 저장됨');
    ok(savedVault.some(function (e) { return e.key === 'sk-or-ui-first'; }), '남은 키가 저장돼 있음');
  }

  console.log('\n' + (failures ? '실패 ' + failures + '건' : '모든 테스트 통과'));
  process.exit(failures ? 1 : 0);
})().catch(function (e) {
  console.error(e);
  process.exit(1);
});
