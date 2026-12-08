#!/usr/bin/env node
/* AI TALK — OpenRouter 무료 모델 429 자동 우회 단위 테스트
   실행: node tools/test-fallback-429.js
   가상 fetch로 429를 돌려주고, 코드가 다른 비중국계 무료 모델로 갈아타 응답을 받는지 확인합니다. */
'use strict';

const path = require('path');
const app = require(path.join(__dirname, '..', 'debate', 'app.js'));

const ORIGIN = 'nvidia/nemotron-3-ultra-550b-a55b:free';
const OPENROUTER = 'https://openrouter.ai/api/v1';

let failures = 0;
function ok(cond, label, extra) {
  if (cond) { console.log('  ✓ ' + label); }
  else { failures++; console.log('  ✗ ' + label + (extra ? '  ← ' + extra : '')); }
}
function eq(actual, expected, label) {
  ok(actual === expected, label, 'actual=' + JSON.stringify(actual) + ' expected=' + JSON.stringify(expected));
}

function sseResponse(text) {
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

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), { status: status, headers: { 'content-type': 'application/json' } });
}

/* mode: 429 응답을 돌려줄 모델 ID의 집합. 그 외 모델은 정상 SSE 응답 */
function installFakeFetch(rateLimited) {
  const calls = [];
  global.fetch = async function (url, init) {
    const body = JSON.parse(init.body);
    calls.push({ url: url, model: body.model });
    if (rateLimited[body.model]) return jsonResponse(429, { error: { message: 'rate limit exceeded', code: 429 } });
    return sseResponse('응답:' + body.model);
  };
  return calls;
}

(async function main() {
  app.__setFallbackSwitchDelay(0);
  console.log('AI TALK 429 자동 우회 테스트\n');

  /* 1. 순수 함수: 후보에 중국산 모델이 없고, 우선순위 1번이 NVIDIA인지 */
  console.log('[1] 후보 목록');
  const cand = app.fallbackCandidates(ORIGIN, []);
  ok(cand.length > 0, '후보가 있음 (' + cand.length + '개)');
  ok(cand.every(function (m) { return app.FREE_MODEL_LIST.indexOf(m) !== -1; }), '모든 후보가 FREE_MODEL_LIST 안에 있음');
  ok(cand.every(function (m) { return /:free$/.test(m); }), '모든 후보가 :free 모델');
  ok(cand.every(function (m) { return !app.isChineseModel(m); }), '중국산 모델 없음');
  eq(cand[0], 'nvidia/nemotron-3.5-lightning:free', '원래 모델 다음 우선 후보는 nemotron-3.5-lightning');
  ok(app.isChineseModel('deepseek/deepseek-chat:free'), 'deepseek는 중국산으로 판정');
  ok(app.isChineseModel('qwen/qwen3-8b:free'), 'qwen은 중국산으로 판정');
  ok(!app.canAutoFallback('https://api.openai.com/v1', ORIGIN), 'OpenRouter가 아니면 자동 우회 안 함');
  ok(!app.canAutoFallback(OPENROUTER, 'openai/gpt-4.1-mini'), '유료 모델은 자동 우회 안 함');
  ok(app.canAutoFallback(OPENROUTER, ORIGIN), 'OpenRouter 무료 모델은 자동 우회 대상');

  /* 2. 429 → 다른 무료 모델로 전환해 성공 */
  console.log('\n[2] 429 → 다른 무료 모델 전환 성공');
  app.__resetGate();
  let calls = installFakeFetch({ [ORIGIN]: true });
  let notices = [], fallbacks = [], resets = 0, text = '';
  const out = await app.streamChat({
    base: OPENROUTER, key: 'test-key', model: ORIGIN,
    messages: [{ role: 'user', content: '안녕' }], signal: new AbortController().signal,
    onDelta: function (chunk) { text += chunk; },
    onNotice: function (m) { notices.push(m); },
    onReset: function () { resets++; text = ''; },
    onFallback: function (used, original) { fallbacks.push({ used: used, original: original }); }
  });
  eq(calls.length, 2, '요청이 정확히 2번 (원래 모델 429 → 대체 모델 1번)');
  eq(calls[0].model, ORIGIN, '첫 요청은 원래 모델');
  const used = calls[1].model;
  ok(used !== ORIGIN, '두 번째 요청은 다른 모델 (' + used + ')');
  ok(!app.isChineseModel(used), '대체 모델은 비중국계');
  ok(calls.every(function (c) { return c.url === OPENROUTER + '/chat/completions'; }), '주소는 OpenRouter chat/completions');
  ok(notices.indexOf('무료 한도(429) · 다른 무료 모델로 전환 중...') !== -1, '상태줄에 "무료 한도(429) · 다른 무료 모델로 전환 중..." 표시');
  eq(resets, 1, '전환 전에 들고 있던 글자를 비움(onReset 1회)');
  eq(fallbacks.length, 1, 'onFallback 1회 호출');
  eq(fallbacks[0].used, used, 'onFallback이 실제 응답한 모델을 알려줌');
  eq(fallbacks[0].original, ORIGIN, 'onFallback이 원래 모델도 알려줌');
  eq(out, '응답:' + used, '응답 텍스트 반환');
  eq(text, '응답:' + used, '스트리밍 글자도 대체 모델 응답으로 채워짐');

  /* 3. 연속 429 → 두 번째 대체 모델에서 성공 */
  console.log('\n[3] 연속 429 → 다음 무료 모델로 또 전환');
  app.__resetGate();
  const second = app.fallbackCandidates(ORIGIN, [])[0];
  calls = installFakeFetch({ [ORIGIN]: true, [second]: true });
  notices = []; fallbacks = []; resets = 0; text = '';
  const out3 = await app.streamChat({
    base: OPENROUTER, key: 'k', model: ORIGIN, messages: [], signal: new AbortController().signal,
    onDelta: function (c) { text += c; },
    onNotice: function (m) { notices.push(m); },
    onReset: function () { resets++; text = ''; },
    onFallback: function (u) { fallbacks.push(u); }
  });
  eq(calls.length, 3, '요청 3번 (원래 → 후보1 → 후보2)');
  const models = calls.map(function (c) { return c.model; });
  eq(new Set(models).size, 3, '세 요청이 모두 다른 모델');
  ok(models.every(function (m) { return !app.isChineseModel(m); }), '모든 요청이 비중국계');
  eq(notices.filter(function (m) { return m.indexOf('전환 중') !== -1; }).length, 2, '전환 안내 2회');
  eq(resets, 2, 'onReset 2회');
  eq(fallbacks.length, 1, '성공 시 onFallback 1회');
  eq(out3, '응답:' + models[2], '세 번째 모델 응답 반환');

  /* 4. 502/503도 같은 방식으로 우회 */
  console.log('\n[4] 503 혼잡 → 다른 무료 모델로 전환');
  app.__resetGate();
  const calls4 = [];
  global.fetch = async function (url, init) {
    const body = JSON.parse(init.body);
    calls4.push(body.model);
    if (body.model === ORIGIN) return jsonResponse(503, { error: { message: 'overloaded' } });
    return sseResponse('정상:' + body.model);
  };
  notices = [];
  const out4 = await app.streamChat({
    base: OPENROUTER, key: 'k', model: ORIGIN, messages: [], signal: new AbortController().signal,
    onDelta: function () { }, onNotice: function (m) { notices.push(m); }
  });
  eq(calls4.length, 2, '503에서도 2번째 요청으로 우회');
  ok(notices.some(function (m) { return m.indexOf('다른 무료 모델로 전환 중') !== -1; }), '혼잡 시에도 전환 안내 표시');
  ok(out4.indexOf('정상:') === 0, '대체 모델 응답 반환');

  /* 5. 우회는 그 요청에만 — 다음 요청은 다시 원래 모델부터 */
  console.log('\n[5] 우회 상태가 다음 요청으로 새지 않음');
  app.__resetGate();
  const calls5 = installFakeFetch({});
  await app.streamChat({
    base: OPENROUTER, key: 'k', model: ORIGIN, messages: [], signal: new AbortController().signal,
    onDelta: function () { }
  });
  eq(calls5[0].model, ORIGIN, '429 없는 다음 요청은 원래 모델로 시작');

  console.log('\n' + (failures ? '실패 ' + failures + '건' : '모든 테스트 통과'));
  process.exit(failures ? 1 : 0);
})().catch(function (e) {
  console.error('테스트 실행 오류:', e);
  process.exit(2);
});
