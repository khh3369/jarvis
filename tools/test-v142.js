#!/usr/bin/env node
/* JARVIS ONE v1.4.2 — 단위 검증 (Node)
   1) 버전·자산  2) 무료 모델 풀 순환  3) 열쇠/서비스 전환 사슬
   4) 안전 모드(무료 열쇠 1개)  5) Retry-After·retryDelay 해석
   6) 429 복구 카드 문구  7) 배지 상태(한도·체험·열쇠 없음)  8) 서킷 브레이커
*/
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

let pass = 0, fail = [];
function ok(c, label, extra) { if (c) { pass++; console.log('  ✓ ' + label); } else { fail.push(label); console.log('  ✗ ' + label + (extra !== undefined ? '  ← ' + JSON.stringify(extra) : '')); } }
function eq(a, b, label) { ok(a === b, label, { actual: a, expected: b }); }

function fresh() {
  delete global.J;
  delete require.cache[require.resolve(path.join(ROOT, 'web/js/core.js'))];
  delete require.cache[require.resolve(path.join(ROOT, 'web/js/engine.js'))];
  const J = require(path.join(ROOT, 'web/js/core.js'));
  require(path.join(ROOT, 'web/js/engine.js'));
  const ls = {};
  global.localStorage = { getItem: k => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); }, removeItem: k => { delete ls[k]; } };
  J.load();
  J.ST.settings.seenIntro = true;
  return J;
}

console.log('\n[1] 버전 · 자산');
{
  const J = fresh();
  eq(J.VERSION, '1.4.2', 'core.js 버전 1.4.2');
  const idx = fs.readFileSync(path.join(ROOT, 'web/index.html'), 'utf8');
  ok(idx.includes('js/engine.js?v=1.4.2'), 'index.html 자산 쿼리 v=1.4.2');
  ok(!idx.includes('?v=1.4.1'), '옛 v=1.4.1 쿼리 없음');
  const sw = fs.readFileSync(path.join(ROOT, 'web/sw.js'), 'utf8');
  ok(sw.includes("jarvis-one-v1.4.2"), '서비스워커 캐시 v1.4.2');
  const gr = fs.readFileSync(path.join(ROOT, 'android/app/build.gradle.kts'), 'utf8');
  ok(/versionCode\s*=\s*7/.test(gr), 'APK versionCode 7');
  ok(/versionName\s*=\s*"1\.4\.2"/.test(gr), 'APK versionName 1.4.2');
}

console.log('\n[2] 무료 모델 풀 순환 (같은 열쇠로 다른 무료 모델)');
{
  const J = fresh();
  J.addKey('gemini', 'AIzaSyUNIT0000000000000000000000000');
  const c0 = J.aiCandidates({ service: 'gemini', model: 'gemini-2.5-flash' }, 0);
  const models0 = c0.filter(c => c.service === 'gemini').map(c => c.model);
  ok(models0.includes('gemini-2.5-flash-lite') || models0.includes('gemini-2.0-flash'), 'Gemini 다른 무료 모델이 후보에', models0);
  ok(c0.filter(c => c.tag === 'model').length >= 1, "대체 모델 tag='model'", c0.map(c => c.tag));
  const c1 = J.aiCandidates({ service: 'gemini', model: 'gemini-2.5-flash' }, 1);
  const rotated = c1.filter(c => c.tag === 'model')[0].model;
  ok(rotated !== c0.filter(c => c.tag === 'model')[0].model, '라운드가 바뀌면 첫 대체 모델이 달라짐(순환)', [c0.filter(c => c.tag === 'model')[0].model, rotated]);
  J.addKey('openrouter', 'sk-or-v1-unit0000000000000000000000');
  const orc = J.aiCandidates({ service: 'openrouter', model: 'google/gemma-4-31b-it:free' }, 0).filter(c => c.service === 'openrouter');
  ok(new Set(orc.map(c => c.model)).size >= 2, 'OpenRouter 무료 모델도 2가지 이상 순환', orc.map(c => c.model));
}

console.log('\n[3] 다른 키·다른 서비스로 전환');
{
  const J = fresh();
  J.addKey('gemini', 'AIzaSyUNIT0000000000000000000000000');
  J.addKey('gemini', 'AIzaSyUNIT1111111111111111111111111');
  J.addKey('openrouter', 'sk-or-v1-unit0000000000000000000000');
  const chain = J.aiCandidates({ service: 'gemini', model: 'gemini-2.5-flash' }, 0);
  ok(chain.filter(c => c.service === 'gemini').length >= 2, '같은 서비스의 열쇠 2개가 모두 후보', chain.filter(c => c.service === 'gemini').map(c => c.tag));
  ok(chain.some(c => c.service === 'openrouter'), '다른 서비스(OpenRouter)도 후보');
  ok(chain[0].tag === 'main', '첫 후보는 주 모델');
}

console.log('\n[4] 안전 모드 — 무료 열쇠 1개');
{
  const J = fresh();
  ok(J.aiSafeMode() === false, '열쇠가 없으면 안전 모드 아님(체험/안내)');
  eq(J.aiGap(), 700, '열쇠가 없을 때 기본 간격 700ms');
  J.addKey('gemini', 'AIzaSyUNIT0000000000000000000000000');
  ok(J.aiSafeMode() === true, '무료 열쇠 1개 → 안전 모드');
  eq(J.aiGap(), 2400, '안전 모드 간격 2400ms');
  eq(J.aiFreeKeyCount(), 1, '무료 열쇠 수 1');
  J.addKey('openrouter', 'sk-or-v1-unit0000000000000000000000');
  ok(J.aiSafeMode() === false, '무료 열쇠 2개 → 안전 모드 해제');
  const J2 = fresh();
  J2.addKey('anthropic', 'sk-ant-unit0000000000000000000000');
  ok(J2.aiSafeMode() === false, '유료 열쇠 1개는 한도가 넉넉해 안전 모드 아님');
  J2.addKey('local', 'x');
  J2.ST.settings.local.base = 'http://192.168.0.10:8000/v1';
  ok(J2.aiSafeMode() === false, '내 서버가 있으면 안전 모드 아님');
}

console.log('\n[5] Retry-After · retryDelay 해석');
{
  const J = fresh();
  const res = { headers: { get: k => (k === 'retry-after' ? '12' : null) } };
  eq(J.aiRetryAfter(res, ''), 12, 'Retry-After: 12 → 12초');
  const res2 = { headers: { get: () => null } };
  eq(J.aiRetryAfter(res2, '{"error":{"details":[{"retryDelay":"7s"}]}}'), 7, '본문 retryDelay "7s" → 7초');
  eq(J.aiRetryAfter(res2, 'no info'), 0, '정보가 없으면 0');
  const res3 = { headers: { get: () => '999' } };
  eq(J.aiRetryAfter(res3, ''), 90, '과한 값은 90초로 제한');
  eq(J.aiWaitFor({ retryAfter: 2 }, 0), 2000, '2초 Retry-After는 그대로 대기');
  eq(J.aiWaitFor({}, 0), 2500, '정보 없으면 2.5초 백오프');
  eq(J.aiWaitFor({}, 1), 5000, '두 번째는 5초 백오프');
}

console.log('\n[6] 429 복구 카드');
{
  const J = fresh();
  J.addKey('gemini', 'AIzaSyUNIT0000000000000000000000000');
  const html = J.aiRecoverCard({ kind: 'limit', status: 429, service: 'gemini', model: 'gemini-2.5-flash', detail: 'quota exceeded for free tier' });
  ok(html.includes('무료 한도(429)에 걸려 잠시 멈췄습니다'), '카드 제목');
  ok(html.includes('Gemini') && html.includes('gemini-2.5-flash'), '어느 서비스·모델인지 표시');
  ok(html.includes('quota exceeded'), '이유(원문) 표시');
  ok(html.includes('data-rc="retry"') && html.includes('잠시 후 자동 재시도'), '[⏱️ 잠시 후 자동 재시도]');
  ok(html.includes('data-rc="keys"') && html.includes('다른 서비스 키 추가'), '[🔑 다른 서비스 키 추가(분산)]');
  ok(!/<script/i.test(html), '스크립트 주입 없음');
  const esc = J.aiRecoverCard({ kind: 'limit', service: 'gemini', model: '<img onerror=x>', detail: '<b>x</b>' });
  ok(esc.includes('&lt;img') && !esc.includes('<img'), '모델·이유는 이스케이프');
}

console.log('\n[7] 배지 상태 계산 재료');
{
  const J = fresh();
  eq(J.aiCooldownLeft(), 0, '처음엔 쉬는 중 아님');
  J.addKey('gemini', 'AIzaSyUNIT0000000000000000000000000');
  ok(J.hasAnyKey() === true && J.readyServices().includes('gemini'), '키를 넣으면 즉시 연결 상태');
  J.removeKey('gemini', J.activeEntry('gemini').id);
  ok(J.hasAnyKey() === false, '키를 지우면 즉시 열쇠 없음');
  eq(J.aiCooldownLeft(), 0, '키를 지우면 한도 표시도 없음');
  J.setTrial(true);
  ok(J.demoActive() === true, '체험 모드 ON');
  J.setTrial(false);
  ok(J.demoActive() === false, '체험 모드 OFF');
}

console.log('\n[8] 서킷 브레이커');
{
  const J = fresh();
  J.addKey('gemini', 'AIzaSyUNIT0000000000000000000000000');
  ok(J.aiCircuitOpen({ kind: 'limit' }) === true, '열쇠 1개 + 한도 → 즉시 중단');
  ok(J.aiCircuitOpen({ kind: 'limit', service: 'gemini' }) === true, '서비스 하나뿐이면 중단');
  J.addKey('openrouter', 'sk-or-v1-unit0000000000000000000000');
  ok(J.aiCircuitOpen({ kind: 'limit' }) === false, '대안 서비스가 있으면 계속 시도');
  ok(J.aiCircuitOpen({ kind: 'network' }) === false, '한도 외 오류는 중단 판단 대상 아님');
  ok(J.aiCircuitOpen(null) === false, '실패 정보가 없으면 중단 아님');
}

console.log('\n[9] 실패 정보 표준화');
{
  const J = fresh();
  const e = new Error('요청 한도를 넘었습니다(429).');
  e.kind = 'limit'; e.status = 429; e.service = 'gemini'; e.model = 'gemini-2.5-flash'; e.detail = 'quota';
  const f = J.aiFailOf(e);
  eq(f.kind, 'limit', 'kind 보존');
  eq(f.service, 'gemini', 'service 보존');
  eq(f.model, 'gemini-2.5-flash', 'model 보존');
  ok(typeof f.at === 'number', '시각 기록');
  const all = new Error('x'); all.kind = 'allfail'; all.last = e; all.fail = f;
  ok(J.aiFriendly(all).includes('Gemini'), 'allfail 안내에 서비스 이름', J.aiFriendly(all));
}

console.log('\n결과: ' + (fail.length ? fail.length + '건 실패' : '모두 통과') + ' (' + pass + '개 통과)');
process.exit(fail.length ? 1 : 0);
