#!/usr/bin/env node
/* AI TALK v1.2.3 단위 테스트
   실행: node tools/test-v123.js
   - 버전 비교·자동 업데이트 판단
   - 결과 글에서 HTML 실행 코드 추출
   - 설계안 복사(앱 제작용) 형식
   - 데모 실행 시안(HTML) 생성
   - 무료 주소 병렬 게이트(OpenRouter 3, Gemini 2·0.5초)
   - 배포용 version.json 일치 */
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
function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), { status: status, headers: { 'content-type': 'application/json' } });
}
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

(async function main() {
  const OPENROUTER = 'https://openrouter.ai/api/v1';
  const GEMINI = 'https://generativelanguage.googleapis.com/v1beta/openai';
  console.log('AI TALK v1.2.3 테스트\n');

  console.log('[1] 버전 비교 · 자동 업데이트');
  eq(app.APP_VERSION, '1.2.3', 'APP_VERSION = 1.2.3');
  eq(app.APP_VERSION_CODE, 5, 'APP_VERSION_CODE = 5');
  eq(app.cmpVersion('1.2.3', '1.2.3'), 0, '같은 버전은 0');
  eq(app.cmpVersion('1.2.4', '1.2.3'), 1, '1.2.4 > 1.2.3');
  eq(app.cmpVersion('1.2.10', '1.2.9'), 1, '1.2.10 > 1.2.9 (숫자 비교)');
  eq(app.cmpVersion('1.10', '1.9.9'), 1, '1.10 > 1.9.9');
  eq(app.cmpVersion('1.2.2', '1.2.3'), -1, '1.2.2 < 1.2.3');
  ok(!app.isNewerVersion({ version: '1.2.3', versionCode: 5 }), '같은 버전이면 배너 없음');
  ok(app.isNewerVersion({ version: '1.2.4', versionCode: 6 }), '더 높은 버전이면 배너 표시');
  ok(app.isNewerVersion({ version: '1.2.3', versionCode: 6 }), 'versionCode만 높아도 업데이트');
  ok(!app.isNewerVersion({ version: '1.2.2', versionCode: 4 }), '낮은 버전은 배너 없음');
  ok(!app.isNewerVersion(null), '응답이 없으면 배너 없음');

  const vjson = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'debate', 'version.json'), 'utf8'));
  eq(vjson.version, app.APP_VERSION, 'version.json 버전 = APP_VERSION');
  eq(Number(vjson.versionCode), app.APP_VERSION_CODE, 'version.json versionCode = APP_VERSION_CODE');
  ok(/^https:\/\//.test(vjson.apkUrl), 'apkUrl이 https 주소');

  console.log('\n[2] HTML 실행 코드 추출');
  const fenced = '## 통합안\n설명입니다.\n\n```html\n<!DOCTYPE html>\n<html><body><h1>안녕</h1><script>document.title="ok"</script></body></html>\n```\n끝.';
  let html = app.extractHtml(fenced);
  ok(html.indexOf('<!DOCTYPE html>') === 0, '```html 블록 추출');
  ok(html.indexOf('<h1>안녕</h1>') !== -1, '내용 보존');
  html = app.extractHtml('앞말\n<!DOCTYPE html>\n<html><body><p>독타입</p></body></html>\n뒷말');
  ok(html.indexOf('<!DOCTYPE html>') === 0 && html.indexOf('독타입') !== -1, 'DOCTYPE~</html> 추출');
  html = app.extractHtml('<html lang="ko"><body><p>태그만</p></body></html>');
  ok(html.indexOf('<p>태그만</p>') !== -1, '<html> 태그만 있어도 추출');
  eq(app.extractHtml('설계안만 있고 코드는 없습니다.'), '', 'HTML이 없으면 빈 문자열');
  eq(app.extractHtml('```js\nconsole.log(1)\n```'), '', 'JS 코드 블록은 실행 대상이 아님');
  html = app.extractHtml('```HTML\n<!doctype html><html><body>대문자</body></html>\n```');
  ok(html.indexOf('대문자') !== -1, '대문자 ```HTML 펜스도 인식');
  const wrapped = app.normalizeHtml('<h1>조각</h1>');
  ok(wrapped.indexOf('<!DOCTYPE html>') === 0 && wrapped.indexOf('<h1>조각</h1>') !== -1, '조각 HTML은 문서로 감쌈');

  console.log('\n[3] 설계안 복사(앱 제작용)');
  const result = '## 각 안 비교표\n| 안 | 요약 |\n|---|---|\n| A안 | 좋음 |\n\n' +
    '## 최종 선정\n**선정: A안 — ChatGPT의 「목표 정리안」**\nA안을 기본으로 합니다.\n\n' +
    '## 통합 업그레이드 결과물\n### 통합 실행안\n**핵심 구성**\n1. 기본 구조\n\n' +
    '## 실행 시안 (HTML)\n```html\n<!DOCTYPE html><html><body>시안</body></html>\n```';
  const copy = app.designCopyTextOf({ topic: '사내 AI 도입', result: result });
  ok(copy.indexOf('AI TALK에서 나온 아래 설계안으로 테스트하고 웹앱/APK로 만들어 줘:') === 0, '첫 줄이 요청한 형식');
  ok(copy.indexOf('[토론 주제]\n사내 AI 도입') !== -1, '주제 포함');
  ok(copy.indexOf('[최종 선정]\n**선정: A안') !== -1, '최종 선정 포함');
  ok(copy.indexOf('[통합 설계안]\n### 통합 실행안') !== -1, '통합 설계안 포함');
  ok(copy.indexOf('<!DOCTYPE html>') === -1, '참고 본문에서 실행 HTML은 생략');
  const copyNoSections = app.designCopyTextOf({ topic: '주제만', result: '섹션 없는 결과 텍스트' });
  ok(copyNoSections.indexOf('섹션 없는 결과 텍스트') !== -1, '섹션이 없으면 전체 결과를 사용');

  console.log('\n[4] 데모 실행 시안(HTML)');
  const proposals = [
    { label: 'A안', presetId: 'chatgpt', name: 'ChatGPT', title: '목표 정리안' },
    { label: 'B안', presetId: 'claude', name: 'Claude', title: '전제 분리안' },
    { label: 'C안', presetId: 'gemini', name: 'Gemini', title: '비교표안' }
  ];
  const synth = window.DEBATE_DEMO.synthesis({ topic: '사내 AI 도입', proposals: proposals, votes: { 'A안': 2, 'B안': 1 } });
  ok(synth.indexOf('## 실행 시안 (HTML)') !== -1, '데모 결과에 실행 시안 섹션');
  const demoHtml = app.extractHtml(synth);
  ok(demoHtml.length > 2000, '데모 결과에서 HTML 추출');
  ok(demoHtml.indexOf('사내 AI 도입') !== -1, '시안에 주제 반영');
  ok(demoHtml.indexOf('<script>') !== -1 && demoHtml.indexOf('sandbox allow-scripts') !== -1, '시안에 동작 스크립트 포함');
  const proto = window.DEBATE_DEMO.prototypeHtml({ topic: '테스트 주제', result: result });
  ok(proto.indexOf('<!DOCTYPE html>') === 0, '생성 시안은 완전한 HTML 문서');
  ok(proto.indexOf('테스트 주제') !== -1, '생성 시안에 주제 반영');
  const xss = window.DEBATE_DEMO.prototypeHtml({ topic: '<script>alert(1)</script>', result: '' });
  ok(xss.indexOf('<script>alert(1)</script>') === -1, '주제의 스크립트는 이스케이프됨');

  console.log('\n[5] 무료 주소 병렬 게이트');
  eq(app.FREE_GUARDS.openrouter.concurrency, 3, 'OpenRouter 동시 3건');
  eq(app.FREE_GUARDS.openrouter.gap, 0, 'OpenRouter 간격 없음');
  eq(app.FREE_GUARDS.gemini.concurrency, 2, 'Gemini 동시 2건');
  ok(app.FREE_GUARDS.gemini.gap <= 600, 'Gemini 간격 0.5초 수준');

  let inFlight = 0, maxInFlight = 0, started = 0;
  global.fetch = async function () {
    inFlight++; started++; maxInFlight = Math.max(maxInFlight, inFlight);
    await sleep(150);
    inFlight--;
    return jsonResponse(200, { choices: [{ message: { content: '응답' } }] });
  };
  app.__resetGate();
  const t0 = Date.now();
  await Promise.all([1, 2, 3].map(function (i) {
    return app.streamChat({
      base: OPENROUTER, key: 'k', model: 'nvidia/nemotron-3-ultra-550b-a55b:free', messages: [],
      signal: new AbortController().signal, onDelta: function () { }
    });
  }));
  const dt = Date.now() - t0;
  eq(maxInFlight, 3, 'OpenRouter 3건이 실제로 동시에 나감');
  ok(dt < 800, 'OpenRouter 3건이 기다림 없이 끝남 (' + dt + 'ms)');

  inFlight = 0; maxInFlight = 0; started = 0;
  app.__resetGate();
  const t1 = Date.now();
  await Promise.all([1, 2].map(function () {
    return app.streamChat({
      base: GEMINI, key: 'k', model: 'gemini-2.5-flash', messages: [],
      signal: new AbortController().signal, onDelta: function () { }
    });
  }));
  const gt = Date.now() - t1;
  ok(gt >= 400 && gt < 2500, 'Gemini 2건은 0.5초 간격으로 빠르게 끝남 (' + gt + 'ms)');

  console.log('\n' + (failures ? '실패 ' + failures + '건' : '모든 테스트 통과'));
  process.exit(failures ? 1 : 0);
})().catch(function (e) {
  console.error('테스트 실행 오류:', e);
  process.exit(2);
});
