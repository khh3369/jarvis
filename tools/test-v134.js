#!/usr/bin/env node
/* AI TALK v1.3.4 — 🩺 실패 원인 진단 · 원클릭 해결 버튼 · 전원 실패 일괄 카드 · 탭 표시 동기화
   실행: PATH=/workspace/build-tools/node/bin:$PATH node tools/test-v134.js
   - ① 버전·배포 자산 (1.3.4 / versionCode 16)
   - ② 키 앞자리·주소 판별 (AIza=Gemini, sk-or-=OpenRouter…)
   - ③ 실패 원인 진단 (401·403·402·404·429·네트워크·빈 응답·5xx·키-주소 불일치)
   - ④ 원클릭 해결 동작 (주소 자동 맞춤·보관함 다른 키·Gemini 무료·다른 무료 모델·안정 모드)
   - ⑤ 1단계 전원 실패 → 2단계 차단 + 일괄 해결 카드
   - ⑥ jsdom 실제 화면: 카드 UI·연결 탭에서 시작해도 '대화방' 탭 표시·대화 중 탭 전환
   - ⑦ v1.3.3 회귀 (429 완화·보조 Gemini·키 보관함) */
'use strict';

const path = require('path');
const fs = require('fs');

global.window = {};
require(path.join(__dirname, '..', 'debate', 'demo.js'));
const app = require(path.join(__dirname, '..', 'debate', 'app.js'));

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

const OR = 'https://openrouter.ai/api/v1';
const GEM = 'https://generativelanguage.googleapis.com/v1beta/openai';
const OR_MODEL = 'nvidia/nemotron-3-ultra-550b-a55b:free';
const GEM_KEY = 'AIzaSyTESTgeminiKey000000000000000';
const OR_KEY = 'sk-or-v1-TESTopenrouter000000000000';

function httpErr(status, message, detail) {
  const e = new Error(message || ('HTTP ' + status));
  e.kind = 'http';
  e.status = status;
  e.detail = detail || '';
  return e;
}

(async () => {
  /* ================================================================
     ① 버전 · 배포 자산
     ================================================================ */
  console.log('[1] 버전 · 배포 자산 (v1.3.4 / versionCode 16)');
  eq(vjson.version, '1.3.4', 'version.json 1.3.4');
  eq(vjson.versionCode, 16, 'version.json versionCode 16');
  has(vjson.notes, 'Gemini', '업데이트 안내에 Gemini 무료');
  has(vjson.notes, '키', '업데이트 안내에 키 안내');
  has(vjson.notes, '2단계', '업데이트 안내에 2단계 차단 안내');
  eq(app.APP_VERSION, '1.3.4', 'app.js APP_VERSION 1.3.4');
  eq(app.APP_VERSION_CODE, 16, 'app.js APP_VERSION_CODE 16');
  has(sw, 'ai-debate-v1.3.4', '서비스 워커 캐시 v1.3.4');
  has(indexHtml, 'app.js?v=1.3.4', 'index.html app.js 캐시 쿼리');
  has(indexHtml, 'app.css?v=1.3.4', 'index.html app.css 캐시 쿼리');
  has(indexHtml, 'demo.js?v=1.3.4', 'index.html demo.js 캐시 쿼리');
  has(indexHtml, '>v1.3.4</button>', '상단 버전 표시');
  has(indexHtml, 'id="fix-panel"', '전원 실패 일괄 해결 카드 자리');
  has(gradle, 'versionCode = 16', '안드로이드 versionCode 16');
  has(gradle, 'versionName = "1.3.4"', '안드로이드 versionName 1.3.4');
  has(mainKt, 'AIDebateApp/1.3.4', '안드로이드 UA 1.3.4');
  has(mainKt, 'fun appVersion(): String = "1.3.4"', '안드로이드 appVersion 1.3.4');
  has(css, '.fix-panel', 'CSS: 전원 실패 카드');
  has(css, '.se-primary', 'CSS: 카드 주 버튼');
  has(css, '.se-secondary', 'CSS: 카드 보조 버튼');

  /* ================================================================
     ② 키 앞자리 · 주소 판별
     ================================================================ */
  console.log('\n[2] 키 앞자리·주소 판별');
  eq(app.keyServiceOf(GEM_KEY).service, 'gemini', 'AIza… → Google Gemini 키');
  eq(app.keyServiceOf(OR_KEY).service, 'openrouter', 'sk-or-… → OpenRouter 키');
  eq(app.keyServiceOf('sk-proj-abcdefghijklmnopqrstuvwxyz').service, 'openai', 'sk-proj-… → OpenAI 키');
  eq(app.keyServiceOf('sk-ant-api03-abcdefghijklmnop').service, 'anthropic', 'sk-ant-… → Anthropic 키');
  eq(app.keyServiceOf('gsk_abcdefghijklmnop').service, 'groq', 'gsk_… → Groq 키');
  eq(app.keyServiceOf('xai-abcdefghijklmnop').service, 'xai', 'xai-… → xAI 키');
  eq(app.keyServiceOf(''), null, '빈 키는 판별 없음');
  eq(app.keyServiceOf('magpie'), null, '임의 문자열은 판별 없음');
  eq(app.baseInfoOf(OR).service, 'openrouter', 'OpenRouter 주소');
  eq(app.baseInfoOf(GEM).service, 'gemini', 'Gemini 주소');
  eq(app.baseInfoOf('https://api.openai.com/v1').service, 'openai', 'OpenAI 주소');
  eq(app.baseInfoOf('http://127.0.0.1:3425/v1').service, 'magpie', 'Magpie 주소');
  eq(app.baseInfoOf('http://192.168.0.10:8000/v1').service, 'local', '집 PC 로컬 주소');
  eq(app.baseInfoOf('https://my-proxy.example.com/v1').service, 'custom', '직접 입력한 주소');
  ok(app.modelFitsBase('openrouter', OR_MODEL), 'OpenRouter 주소 + vendor/model:free → 짝이 맞음');
  ok(!app.modelFitsBase('openrouter', 'gpt-4o-mini'), 'OpenRouter 주소 + gpt-4o-mini(슬래시 없음) → 안 맞음');
  ok(app.modelFitsBase('gemini', 'gemini-2.5-flash'), 'Gemini 주소 + gemini-2.5-flash → 맞음');
  ok(!app.modelFitsBase('gemini', 'openai/gpt-4o'), 'Gemini 주소 + openai/gpt-4o → 안 맞음');
  eq(app.modelForService('gemini', OR_MODEL), 'gemini-2.5-flash', 'Gemini로 바꾸면 모델도 gemini-2.5-flash');
  eq(app.modelForService('gemini', 'gemini-2.5-flash'), 'gemini-2.5-flash', '이미 맞는 모델은 그대로');
  eq(app.modelForService('openrouter', OR_MODEL), OR_MODEL, 'OpenRouter 모델은 그대로');

  /* ================================================================
     ③ 실패 원인 진단
     ================================================================ */
  console.log('\n[3] 실패 원인 진단');
  app.__resetVault();
  app.__setConnection({ baseUrl: OR, apiKey: OR_KEY, geminiFallbackKey: '' });

  let d = app.classifyFailureReason(httpErr(401, '인증에 실패했습니다(HTTP 401). API 키를 확인해 주세요.', 'No auth credentials found'), { base: OR, key: OR_KEY, model: OR_MODEL });
  eq(d.code, 'auth', '401 + 같은 서비스 키 → 인증 실패');
  eq(d.icon, '🔑', '인증 실패 아이콘');
  has(d.title, 'API 키', '한 줄 제목: API 키');
  has(d.why, '키', '쉬운 설명에 키 안내');
  eq(d.codeLabel, 'HTTP 401', '코드 번호는 작은 표시로만');
  lacks(d.title, '401', '제목에는 코드 번호 없음');
  lacks(d.why, '401', '설명에는 코드 번호 없음');
  ok(d.actions.length >= 2 && d.actions.length <= 3, '해결 버튼 2~3개', 'n=' + d.actions.length);
  eq(d.actions[0].key, 'gemini', '키가 없을 때 첫 버튼은 Gemini');
  ok(d.actions.some(function (a) { return a.key === 'conn'; }), '연결 탭에서 키 고치기 버튼');

  d = app.classifyFailureReason(httpErr(401, 'HTTP 401', 'invalid api key'), { base: OR, key: GEM_KEY, model: OR_MODEL });
  eq(d.code, 'mismatch', '401 + Gemini 키를 OpenRouter 주소에 → 키-주소 불일치');
  has(d.title, '주소', '불일치 제목에 주소');
  has(d.why, 'Google Gemini', '설명에 어떤 키인지');
  has(d.why, 'OpenRouter', '설명에 어느 주소인지');
  eq(d.actions[0].key, 'fix-base', '불일치 첫 버튼 = 주소 자동 맞춤');
  has(d.actions[0].label, 'Gemini', '버튼에 Gemini 주소로 바꾼다고 표시');

  d = app.classifyFailureReason(httpErr(403, 'HTTP 403'), { base: OR, key: OR_KEY });
  eq(d.code, 'auth', '403 → 인증 실패');

  d = app.classifyFailureReason(httpErr(403, 'HTTP 403', 'rate limit exceeded'), { base: OR, key: OR_KEY });
  eq(d.code, 'limit', '403 + rate limit → 한도');

  d = app.classifyFailureReason(httpErr(429, '무료 요청 한도(HTTP 429)를 넘었습니다.'), { base: OR, key: OR_KEY, model: OR_MODEL });
  eq(d.code, 'limit', '429 → 무료 한도');
  eq(d.icon, '⏱️', '한도 아이콘');
  lacks(d.title, '429', '한도 제목에 코드 번호 없음');
  eq(d.actions[0].key, 'gemini', '한도 첫 버튼 = Gemini 무료');

  d = app.classifyFailureReason(httpErr(402, 'HTTP 402 payment required'), { base: OR, key: OR_KEY });
  eq(d.code, 'credit', '402 → 크레딧 부족');
  has(d.title, '크레딧', '크레딧 제목');

  d = app.classifyFailureReason(httpErr(404, '주소를 찾을 수 없습니다(HTTP 404).'), { base: OR, key: OR_KEY, model: 'gpt-4o-mini' });
  eq(d.code, 'notfound', '404 → 주소·모델 불일치');
  eq(d.actions[0].key, 'fix-model', '404 첫 버튼 = 모델 맞추기');
  has(d.why, 'gpt-4o-mini', '설명에 지금 모델 이름');

  d = app.classifyFailureReason(httpErr(404, 'HTTP 404'), { base: GEM, key: OR_KEY, model: 'openai/gpt-4o' });
  eq(d.code, 'mismatch', '404 + 키-주소 불일치도 잡아냄');

  d = app.classifyFailureReason({ kind: 'network', message: '서버와 연결이 자주 끊깁니다.', status: 0 }, { base: OR, key: OR_KEY });
  eq(d.code, 'network', '네트워크 끊김');
  eq(d.actions.indexOf(d.actions.find(function (a) { return a.key === 'nonstream'; })), 0, '끊김 첫 버튼 = 안정 모드');

  d = app.classifyFailureReason(httpErr(0, '빈 응답을 받았습니다.', ''), { base: OR, key: OR_KEY });
  eq(d.code, 'empty', '빈 응답');

  d = app.classifyFailureReason(httpErr(503, 'AI 서버 오류(HTTP 503)'), { base: OR, key: OR_KEY });
  eq(d.code, 'server', '5xx → 서버 불안정');
  eq(d.actions[0].key, 'retry', '서버 오류 첫 버튼 = 다시 시도');

  d = app.classifyFailureReason(new Error('알 수 없는 오류'), { base: OR, key: OR_KEY });
  eq(d.code, 'other', '그 밖의 오류도 카드로');

  /* 보관함에 다른 키가 있으면 '보관함 다른 키' 버튼이 생깁니다 */
  app.__resetVault();
  app.upsertVaultKey('openrouter', OR_KEY, 'OR #1', true);
  app.upsertVaultKey('openrouter', 'sk-or-v1-SECONDkey000000000000000', 'OR #2', false);
  app.__setConnection({ baseUrl: OR, apiKey: OR_KEY, geminiFallbackKey: '' });
  d = app.classifyFailureReason(httpErr(401, 'HTTP 401'), { base: OR, key: OR_KEY });
  ok(d.actions.some(function (a) { return a.key === 'vault-key'; }), '보관함에 다른 키가 있으면 「보관함 다른 키」 버튼');
  has(d.actions.find(function (a) { return a.key === 'vault-key'; }).label, '보관함', '버튼 문구에 보관함');

  /* ================================================================
     ④ 원클릭 해결 동작
     ================================================================ */
  console.log('\n[4] 원클릭 해결 동작');
  function mockDebate(conn) {
    const dd = {
      id: 'test-room', topic: '테스트', mode: 'normal', demo: false, status: 'stopped', stopped: false,
      ais: [
        { id: 'chatgpt', name: 'ChatGPT', emoji: '🤖', color: '#10a37f', model: OR_MODEL },
        { id: 'claude', name: 'Claude', emoji: '🧠', color: '#d97757', model: OR_MODEL }
      ],
      proposals: [
        { label: 'A', aiId: 'chatgpt', name: 'ChatGPT', model: OR_MODEL, text: '', error: 'HTTP 401', counted: true },
        { label: 'B', aiId: 'claude', name: 'Claude', model: OR_MODEL, text: '', error: 'HTTP 401', counted: true }
      ],
      critiques: [], votes: {}, notes: [], chat: [], code: null,
      conn: Object.assign({ baseUrl: OR, apiKey: OR_KEY, model: '' }, conn || {}),
      abort: null
    };
    app.__setDebate(dd);
    return dd;
  }

  /* fix-base: Gemini 키가 OpenRouter 주소에 → Gemini 주소로 바꾸고 재시도 */
  app.__resetVault();
  const dd1 = mockDebate({ baseUrl: OR, apiKey: GEM_KEY });
  let retried = null;
  const diag1 = app.classifyFailureReason(httpErr(401, 'HTTP 401'), { base: OR, key: GEM_KEY, model: OR_MODEL });
  app.runFailureAction('fix-base', diag1, { base: OR, key: GEM_KEY, model: OR_MODEL }, { retry: function (o) { retried = o || {}; } });
  eq(dd1.conn.baseUrl, GEM, '주소 자동 맞춤 → Gemini 주소');
  eq(dd1.conn.apiKey, GEM_KEY, '키는 그대로');
  eq(dd1.conn.model, 'gemini-2.5-flash', '모델도 Gemini에 맞게');
  eq(retried && retried.model, 'gemini-2.5-flash', '재시도에 맞는 모델 전달');
  eq(dd1.proposals[0].model, 'gemini-2.5-flash', '카드 모델도 함께 맞춤');
  eq(app.__settings().connection.baseUrl, GEM, '저장 설정에도 반영');

  /* vault-key: 같은 서비스의 다음 키로 */
  app.__resetVault();
  app.upsertVaultKey('openrouter', OR_KEY, 'OR #1', true);
  app.upsertVaultKey('openrouter', 'sk-or-v1-SECONDkey000000000000000', 'OR #2', false);
  app.__setConnection({ baseUrl: OR, apiKey: OR_KEY, geminiFallbackKey: '' });
  const dd2 = mockDebate({ baseUrl: OR, apiKey: OR_KEY });
  retried = null;
  app.runFailureAction('vault-key', app.classifyFailureReason(httpErr(401, 'HTTP 401'), { base: OR, key: OR_KEY }), { base: OR, key: OR_KEY, model: OR_MODEL }, { retry: function (o) { retried = o || {}; } });
  eq(dd2.conn.apiKey, 'sk-or-v1-SECONDkey000000000000000', '보관함 다른 키로 교체');
  eq(dd2.conn.baseUrl, OR, '주소는 그대로');
  ok(retried !== null, '교체 후 바로 재시도');

  /* gemini: 보조 Gemini 무료 키로 전환 */
  app.__resetVault();
  app.__setConnection({ baseUrl: OR, apiKey: OR_KEY, geminiFallbackKey: GEM_KEY });
  const dd3 = mockDebate({ baseUrl: OR, apiKey: OR_KEY });
  retried = null;
  app.runFailureAction('gemini', app.classifyFailureReason(httpErr(429, 'HTTP 429'), { base: OR, key: OR_KEY }), { base: OR, key: OR_KEY, model: OR_MODEL }, { retry: function (o) { retried = o || {}; } });
  eq(dd3.conn.baseUrl, GEM, 'Gemini 무료 → Gemini 주소');
  eq(dd3.conn.apiKey, GEM_KEY, 'Gemini 무료 키로');
  eq(retried && retried.model, 'gemini-2.5-flash', 'Gemini 모델로 재시도');
  eq(retried && retried.nonStream, true, 'Gemini는 안정 모드(단발)로');
  app.__setConnection({ geminiFallbackKey: '' });

  /* free-model: 다른 무료 모델로 */
  const dd4 = mockDebate({ baseUrl: OR, apiKey: OR_KEY });
  retried = null;
  app.runFailureAction('free-model', app.classifyFailureReason(httpErr(429, 'HTTP 429'), { base: OR, key: OR_KEY, model: OR_MODEL }), { base: OR, key: OR_KEY, model: OR_MODEL }, { retry: function (o) { retried = o || {}; } });
  ok(retried && retried.model && retried.model !== OR_MODEL, '다른 무료 모델로 재시도', retried && retried.model);
  has(retried.model, ':free', '무료 모델만 고름');
  eq(dd4.conn.baseUrl, OR, '주소는 그대로');

  /* nonstream: 안정 모드 */
  mockDebate({ baseUrl: OR, apiKey: OR_KEY });
  retried = null;
  app.runFailureAction('nonstream', app.classifyFailureReason({ kind: 'network', status: 0, message: '끊김' }, { base: OR, key: OR_KEY }), { base: OR, key: OR_KEY, model: OR_MODEL }, { retry: function (o) { retried = o || {}; } });
  eq(retried && retried.nonStream, true, '안정 모드(단발) 재시도');

  /* ================================================================
     ⑤ 1단계 전원 실패 → 2단계 차단 + 일괄 해결 카드
     ================================================================ */
  console.log('\n[5] 1단계 전원 실패 → 2단계 차단');
  const dd5 = mockDebate({ baseUrl: OR, apiKey: GEM_KEY });
  eq(app.stage1Usable(), false, '제안이 하나도 없으면 1단계 실패');
  dd5.proposals[0].text = 'A안입니다';
  eq(app.stage1Usable(), true, '한 명이라도 답하면 진행 가능');

  dd5.proposals[0].text = '';
  dd5.proposals.forEach(function (p) {
    p.errorInfo = { status: 401, kind: 'http', message: 'HTTP 401', detail: 'No auth credentials found', base: OR, key: GEM_KEY, model: OR_MODEL };
  });
  const sdiag = app.stage1FailureDiag();
  eq(sdiag.code, 'mismatch', '전원 실패 대표 이유 = 키-주소 불일치');
  eq(sdiag.failed, 2, '실패 인원 집계');
  const bacts = app.batchActionsFor(sdiag);
  eq(bacts[0].key, 'fix-base', '일괄 첫 버튼 = 키-주소 자동 맞추고 전체 다시');
  has(bacts[0].label, '전체', '버튼 문구에 전체 다시');
  ok(bacts.some(function (a) { return a.key === 'gemini'; }), '일괄 버튼에 Gemini 무료 전환');
  ok(bacts.some(function (a) { return a.key === 'conn'; }), '일괄 버튼에 연결 탭에서 키 확인');
  const bhtml = app.batchRecoveryHTML(sdiag);
  has(bhtml, '모두 답을 못 받았어요', '일괄 카드 제목');
  has(bhtml, '키-주소', '일괄 카드에 대표 이유');
  has(bhtml, 'data-fpact="fix-base"', '일괄 카드 주 버튼');
  has(bhtml, 'data-fpact="close"', '일괄 카드 닫기');
  lacks(bhtml, 'HTTP 401', '일괄 카드 겉면에 코드 번호 없음');

  app.__resetVault();
  app.upsertVaultKey('openrouter', OR_KEY, 'OR #1', true);
  app.upsertVaultKey('openrouter', 'sk-or-v1-SECONDkey000000000000000', 'OR #2', false);
  app.__setConnection({ baseUrl: OR, apiKey: OR_KEY, geminiFallbackKey: '' });
  const dd6 = mockDebate({ baseUrl: OR, apiKey: OR_KEY });
  dd6.proposals.forEach(function (p) {
    p.errorInfo = { status: 401, kind: 'http', message: 'HTTP 401', detail: '', base: OR, key: OR_KEY, model: OR_MODEL };
  });
  const sdiag2 = app.stage1FailureDiag();
  eq(sdiag2.code, 'auth', '키가 맞는 인증 실패');
  const bacts2 = app.batchActionsFor(sdiag2);
  eq(bacts2[0].key, 'vault-key', '보관함에 다른 키가 있으면 그 키로 전체 다시가 첫 버튼');
  ok(appJs.indexOf('if (!stage1Usable()) { stage1AllFailed(); return; }') !== -1, 'runDebate: 1단계 실패 시 2단계 차단');
  ok(appJs.indexOf('retryStage1All') !== -1, '전체 다시 시도 함수 연결');
  has(appJs, 'data-lspact="batch-retry"', '진행 팡업에도 「끊긴 N곳 한거번에 다시」');

  /* ================================================================
     ⑥ jsdom 실제 화면
     ================================================================ */
  console.log('\n[6] jsdom 실제 화면 (390px)');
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
    const cssSrc = fs.readFileSync(path.join(root, 'app.css'), 'utf8');
    const demoSrc = fs.readFileSync(path.join(root, 'demo.js'), 'utf8').replace(/<\/script/gi, '<\\/script');
    const appSrc = fs.readFileSync(path.join(root, 'app.js'), 'utf8').replace(/<\/script/gi, '<\\/script');
    html = html.replace(/<link rel="stylesheet" href="app\.css[^"]*">/, function () { return '<style>\n' + cssSrc + '\n</style>'; });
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
    const tabState = function () {
      return {
        debate: !$('#view-debate').hidden,
        setup: !$('#view-setup').hidden,
        on: $$('#tabbar .tabbtn.on').map(function (b) { return b.dataset.tab; }),
        panes: ['debate', 'ais', 'conn', 'tools', 'history'].filter(function (t) { return !$('#pane-' + t).hidden; })
      };
    };

    ok(await waitFor(function () { return window.DEBATE_DEMO && $('#btn-start'); }, 8000), '앱이 뜸');
    await sleep(400);

    console.log('\n[6-1] 카드 오류 UI — 큰 제목·쉬운 설명·큰 주 버튼');
    const card = doc.createElement('article');
    card.className = 'proposal';
    card.innerHTML = '<div class="speech-body"></div><div class="prop-status"></div>';
    $('#proposals').appendChild(card);
    const err401 = new Error('인증에 실패했습니다(HTTP 401). API 키를 확인해 주세요.');
    err401.kind = 'http'; err401.status = 401; err401.detail = 'No auth credentials found';
    app.showCardError(card, err401, function () { }, { name: 'ChatGPT', base: OR, key: GEM_KEY, model: OR_MODEL });
    const box = card.querySelector('.speech-error');
    ok(!!box, '카드 안에 오류 카드가 붙음');
    has(box.querySelector('.se-title').textContent, '주소', '큰 제목: 키와 주소가 달라요');
    eq(box.querySelector('.se-ico').textContent, '🔑', '큰 아이콘');
    has(box.querySelector('.se-why').textContent, 'Gemini', '설명에 어떤 키인지 쉬운 말로');
    lacks(box.querySelector('.se-why').textContent, '401', '설명에는 코드 번호 없음');
    eq(box.querySelector('.se-code').textContent, 'HTTP 401', '코드 번호는 작은 배지로만');
    const primary = box.querySelector('.se-primary');
    eq(primary.dataset.seact, 'fix-base', '주 버튼 = 키에 맞는 주소로 바꾸고 다시');
    has(primary.textContent, '다시', '주 버튼 문구');
    ok($$('.se-secondary', box).length >= 1, '보조 버튼이 따로 있음');
    has(box.textContent, '자세히 보기', '자세히 보기 유지');
    const bb = box.getBoundingClientRect();
    ok(box.querySelector('.se-title').textContent.length > 4, '제목이 한 줄로 읽힘');

    /* 버튼을 누르면 실제로 주소가 바뀌고 그 카드만 다시 시도 */
    app.__setDebate({
      id: 'ui-room', topic: 'UI', mode: 'normal', demo: false, status: 'stopped', stopped: false,
      ais: [{ id: 'chatgpt', name: 'ChatGPT', emoji: '🤖', color: '#10a37f', model: OR_MODEL },
        { id: 'claude', name: 'Claude', emoji: '🧠', color: '#d97757', model: OR_MODEL }],
      proposals: [{ label: 'A', aiId: 'chatgpt', name: 'ChatGPT', model: OR_MODEL, text: '', error: '', counted: false },
        { label: 'B', aiId: 'claude', name: 'Claude', model: OR_MODEL, text: '', error: '', counted: false }],
      critiques: [], votes: {}, notes: [], chat: [], code: null,
      conn: { baseUrl: OR, apiKey: GEM_KEY, model: '' }, abort: new window.AbortController()
    });
    click(primary);
    await sleep(200);
    eq(app.__settings().connection.baseUrl, GEM, '주 버튼을 누르면 Gemini 주소로 바뀜');
    ok(!card.querySelector('.speech-error'), '누른 뒤 오류 카드는 사라짐');

    console.log('\n[6-2] 연결 탭에서 시작해도 상단 탭은 「대화방」 (실사용 버그)');
    click($('#tabbar [data-tab="conn"]'));
    await sleep(200);
    eq(tabState().on.join(','), 'conn', '연결 탭 선택');
    type($('#topic'), '연결 탭에서 시작한 대화');
    click($('#btn-start'));
    ok(await waitFor(function () { return !$('#view-debate').hidden; }, 5000), '대화방 화면으로 들어감');
    await sleep(200);
    let st = tabState();
    eq(st.on.join(','), 'debate', '탭 표시도 「대화방」으로 바뀜');
    ok(st.debate && !st.setup, '대화방 화면만 보임');
    eq(st.panes.join(','), 'debate', '설정 화면은 대화방 패널만 남기고 닫힘', JSON.stringify(st.panes));

    console.log('\n[6-3] 대화 중 다른 탭을 누르면 대화방이 확실히 닫힘');
    for (const t of ['conn', 'ais', 'tools', 'history', 'debate']) {
      click($('#tabbar [data-tab="' + t + '"]'));
      await sleep(220);
      const s = tabState();
      ok(!s.debate && s.setup && s.on.length === 1 && s.on[0] === t && s.panes.length === 1 && s.panes[0] === t,
        '대화 중 ' + t + ' 탭 → 그 화면만 표시', JSON.stringify(s));
      if (t !== 'debate' && t !== 'history') {
        /* 다시 대화방으로 들어가 다음 탭 점검 */
        type($('#topic'), '탭 점검 ' + t);
        click($('#btn-start'));
        await waitFor(function () { return !$('#view-debate').hidden; }, 4000);
        await sleep(150);
      }
    }

    console.log('\n[6-4] 전원 실패 — 화면 가운데 일괄 해결 카드');
    app.__setDebate({
      id: 'fail-room', topic: '전원 실패', mode: 'normal', demo: false, status: 'stopped', stopped: false,
      ais: [{ id: 'chatgpt', name: 'ChatGPT', emoji: '🤖', color: '#10a37f', model: OR_MODEL },
        { id: 'claude', name: 'Claude', emoji: '🧠', color: '#d97757', model: OR_MODEL },
        { id: 'gemini', name: 'Gemini', emoji: '✨', color: '#4285f4', model: OR_MODEL }],
      proposals: [
        { label: 'A', aiId: 'chatgpt', name: 'ChatGPT', model: OR_MODEL, text: '', error: 'HTTP 401', counted: true, errorInfo: { status: 401, kind: 'http', message: 'HTTP 401', detail: 'bad key', base: OR, key: GEM_KEY, model: OR_MODEL } },
        { label: 'B', aiId: 'claude', name: 'Claude', model: OR_MODEL, text: '', error: 'HTTP 401', counted: true, errorInfo: { status: 401, kind: 'http', message: 'HTTP 401', detail: 'bad key', base: OR, key: GEM_KEY, model: OR_MODEL } },
        { label: 'C', aiId: 'gemini', name: 'Gemini', model: OR_MODEL, text: '', error: 'HTTP 401', counted: true, errorInfo: { status: 401, kind: 'http', message: 'HTTP 401', detail: 'bad key', base: OR, key: GEM_KEY, model: OR_MODEL } }
      ],
      critiques: [], votes: {}, notes: [], chat: [], code: null,
      conn: { baseUrl: OR, apiKey: GEM_KEY, model: '' }, abort: new window.AbortController()
    });
    const sdiag3 = app.stage1FailureDiag();
    eq(sdiag3.total, 3, '전원 실패 인원 3명');
    eq(sdiag3.failed, 3, '실패 3명');
    const panel = $('#fix-panel');
    panel.innerHTML = app.batchRecoveryHTML(sdiag3);
    panel.hidden = false;
    await sleep(150);
    const pcs = window.getComputedStyle(panel);
    eq(pcs.position, 'fixed', '카드는 화면에 고정(가운데)');
    eq(pcs.display, 'flex', '가운데 정렬 레이아웃');
    has(panel.textContent, '참여 AI 3명 모두 답을 못 받았어요', '카드 제목에 인원');
    has(panel.textContent, '키-주소', '대표 이유 표시');
    lacks(panel.textContent, 'HTTP', '겉면에 코드 번호 없음');
    const fpPrimary = panel.querySelector('.fp-primary');
    eq(fpPrimary.dataset.fpact, 'fix-base', '주 버튼 = 키-주소 자동 맞추고 전체 다시');
    ok(panel.querySelectorAll('.fp-secondary').length >= 1, '보조 버튼들');
    const ps = window.getComputedStyle(fpPrimary);
    eq(ps.display, 'block', '주 버튼은 폭을 꽉 채우는 블록 버튼');
    eq(ps.minHeight, '50px', '주 버튼 최소 높이 50px');
    eq(window.getComputedStyle(panel.querySelector('.fp-card')).maxWidth, '360px', '카드 최대 폭 360px');
    const vw = window.innerWidth || 390;
    const docW = doc.documentElement.scrollWidth;
    ok(docW <= vw + 1, '카드가 가로로 넘치지 않음 (docW=' + docW + ', vw=' + vw + ')');
    ok(appJs.indexOf('act === \'retry-all\'') !== -1, '닫아도 하단 「전체 다시 시도」 버튼 유지');
  }

  /* ================================================================
     ⑦ v1.3.3 회귀
     ================================================================ */
  console.log('\n[7] v1.3.3 회귀 — 429 완화 · 보조 Gemini · 키 보관함');
  eq(app.FREE_GUARDS.openrouter.concurrency, 1, 'OpenRouter 무료 동시 1건 유지');
  ok(app.FREE_GUARDS.openrouter.gap >= 3200, 'OpenRouter 3.2초 간격 유지');
  eq(app.FREE_GUARDS.gemini.concurrency, 2, 'Gemini 동시 2건 유지');
  ok(app.isLimitStatus(429), '429 한도 판정 유지');
  has(appJs, 'function startAccountCooldown', '계정 429 쿨다운 유지');
  has(appJs, 'keyVault', '키 보관함 유지');
  has(appJs, 'geminiFallbackInfo', '보조 Gemini 무료 키 유지');
  has(appJs, 'function translateTarget', 'v1.3.2 번역 유지');
  has(appJs, 'function splitTodos', 'v1.3.2 할 일 유지');
  has(appJs, 'function thinkBoardHTML', 'v1.3.1 생각 정리 유지');
  has(appJs, 'function roomItemHTML', 'v1.3.1 카톡 대화목록 유지');

  console.log('\n' + (failures ? '실패 ' + failures + '건' : '모든 테스트 통과'));
  process.exit(failures ? 1 : 0);
})().catch(function (e) {
  console.error(e);
  process.exit(1);
});
