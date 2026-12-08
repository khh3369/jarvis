#!/usr/bin/env node
/* AI TALK v1.2.4 단위 테스트 (파일 이름은 v1.2.3 때 것을 그대로 씁니다)
   실행: PATH=/workspace/build-tools/node/bin:$PATH node tools/test-v123.js
   - 버전 비교·자동 업데이트 판단
   - 결과 글에서 HTML 실행 코드 추출
   - 설계안 복사(앱 제작용) 형식
   - 데모 결과: 🌱 아주 쉬운 설명 + 장점 보강·단점 제거 설계 + 실행 HTML + 내 의견 반영
   - 결과 카드: 상·하단 🚀 지금 실행 버튼
   - 무료 주소 병렬 게이트(OpenRouter 3, Gemini 2·0.5초)
   - 스트리밍 끊김 복구(부분 보존·무료 모델 우회)
   - 3단계 심사 입력 길이 제한(제안 560자·비평 280자)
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

/* 텍스트 조각을 SSE로 흘려보내다가(또는 마지막에) 끊기는 응답 */
function sseResponse(chunks, opts) {
  opts = opts || {};
  const enc = new TextEncoder();
  let i = 0;
  const stream = new ReadableStream({
    pull: function (controller) {
      if (i < chunks.length) {
        controller.enqueue(enc.encode('data: ' + JSON.stringify({ choices: [{ delta: { content: chunks[i] } }] }) + '\n\n'));
        i++;
        return;
      }
      if (opts.failAtEnd) {
        controller.error(new Error('network reset'));
        return;
      }
      controller.enqueue(enc.encode('data: [DONE]\n\n'));
      controller.close();
    }
  });
  return new Response(stream, { status: 200, headers: { 'content-type': 'text/event-stream' } });
}

const signal = function () { return new AbortController().signal; };

(async function main() {
  const OPENROUTER = 'https://openrouter.ai/api/v1';
  const GEMINI = 'https://generativelanguage.googleapis.com/v1beta/openai';
  const OPENAI = 'https://api.openai.com/v1';
  const FREE_MODEL = 'nvidia/nemotron-3-ultra-550b-a55b:free';
  console.log('AI TALK v1.2.4 테스트\n');

  console.log('[1] 버전 비교 · 자동 업데이트');
  eq(app.APP_VERSION, '1.2.4', 'APP_VERSION = 1.2.4');
  eq(app.APP_VERSION_CODE, 6, 'APP_VERSION_CODE = 6');
  eq(app.cmpVersion('1.2.4', '1.2.4'), 0, '같은 버전은 0');
  eq(app.cmpVersion('1.2.5', '1.2.4'), 1, '1.2.5 > 1.2.4');
  eq(app.cmpVersion('1.2.10', '1.2.9'), 1, '1.2.10 > 1.2.9 (숫자 비교)');
  eq(app.cmpVersion('1.10', '1.9.9'), 1, '1.10 > 1.9.9');
  eq(app.cmpVersion('1.2.3', '1.2.4'), -1, '1.2.3 < 1.2.4');
  ok(!app.isNewerVersion({ version: '1.2.4', versionCode: 6 }), '같은 버전이면 배너 없음');
  ok(app.isNewerVersion({ version: '1.2.5', versionCode: 7 }), '더 높은 버전이면 배너 표시');
  ok(app.isNewerVersion({ version: '1.2.4', versionCode: 7 }), 'versionCode만 높아도 업데이트');
  ok(!app.isNewerVersion({ version: '1.2.3', versionCode: 5 }), '낮은 버전은 배너 없음');
  ok(!app.isNewerVersion(null), '응답이 없으면 배너 없음');

  const vjson = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'debate', 'version.json'), 'utf8'));
  eq(vjson.version, app.APP_VERSION, 'version.json 버전 = APP_VERSION');
  eq(Number(vjson.versionCode), app.APP_VERSION_CODE, 'version.json versionCode = APP_VERSION_CODE');
  ok(/^https:\/\//.test(vjson.apkUrl), 'apkUrl이 https 주소');
  ok(/쉬운 설명/.test(vjson.notes) && /내 의견/.test(vjson.notes), 'version.json notes에 새 기능이 적힘');

  const idx = fs.readFileSync(path.join(__dirname, '..', 'debate', 'index.html'), 'utf8');
  ok(idx.indexOf('app.js?v=1.2.4') !== -1 && idx.indexOf('v1.2.4') !== -1, 'index.html이 ?v=1.2.4');
  const sw = fs.readFileSync(path.join(__dirname, '..', 'debate', 'sw.js'), 'utf8');
  ok(sw.indexOf('ai-debate-v1.2.4') !== -1, 'sw.js 캐시 이름이 v1.2.4');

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
  const result = '## 🌱 아주 쉬운 설명\n쉬운 설명입니다.\n\n' +
    '## 📊 각 안 비교표\n| 안 | 요약 |\n|---|---|\n| A안 | 좋음 |\n\n' +
    '## 🏆 최종 선정\n**선정: A안 — ChatGPT의 「목표 정리안」**\nA안을 기본으로 합니다.\n\n' +
    '## 🛠️ 장점 보강 · 단점 제거 설계안\n### 통합 실행안\n**핵심 구성**\n1. 기본 구조\n\n' +
    '## 🚀 바로 실행 (HTML)\n```html\n<!DOCTYPE html><html><body>시안</body></html>\n```';
  const copy = app.designCopyTextOf({ topic: '사내 AI 도입', result: result });
  ok(copy.indexOf('AI TALK에서 나온 아래 설계안으로 테스트하고 웹앱/APK로 만들어 줘:') === 0, '첫 줄이 요청한 형식');
  ok(copy.indexOf('[토론 주제]\n사내 AI 도입') !== -1, '주제 포함');
  ok(copy.indexOf('[최종 선정]\n**선정: A안') !== -1, '최종 선정 포함');
  ok(copy.indexOf('[통합 설계안]\n### 통합 실행안') !== -1, '새 설계안 제목도 통합 설계안으로 인식');
  ok(copy.indexOf('<!DOCTYPE html>') === -1, '참고 본문에서 실행 HTML은 생략');
  const copyNoSections = app.designCopyTextOf({ topic: '주제만', result: '섹션 없는 결과 텍스트' });
  ok(copyNoSections.indexOf('섹션 없는 결과 텍스트') !== -1, '섹션이 없으면 전체 결과를 사용');

  console.log('\n[4] 데모 결과 — 쉬운 설명 · 보강 설계 · 실행 HTML');
  const proposals = [
    { label: 'A안', presetId: 'chatgpt', name: 'ChatGPT', title: '목표 정리안', text: '가'.repeat(40) },
    { label: 'B안', presetId: 'claude', name: 'Claude', title: '전제 분리안', text: '나'.repeat(40) },
    { label: 'C안', presetId: 'gemini', name: 'Gemini', title: '비교표안', text: '다'.repeat(40) }
  ];
  const synth = window.DEBATE_DEMO.synthesis({ topic: '사내 AI 도입', proposals: proposals, votes: { 'A안': 2, 'B안': 1 } });
  ok(synth.indexOf('## 🌱 아주 쉬운 설명') === 0, '맨 첫 섹션이 🌱 아주 쉬운 설명');
  const easyBody = synth.split('## 🌱 아주 쉬운 설명')[1].split('## ')[0].trim();
  const sentences = easyBody.split(/[.!?]\s*/).filter(function (s) { return s.trim(); });
  ok(sentences.length >= 3 && sentences.length <= 6, '쉬운 설명은 3~5문장 (' + sentences.length + '문장)');
  ok(synth.indexOf('보강 아이디어') !== -1, '비교표에 보강 아이디어 열');
  ok(synth.indexOf('## 🏆 최종 선정') !== -1, '최종 선정 섹션');
  ok(synth.indexOf('## 🛠️ 장점 보강 · 단점 제거 설계안') !== -1, '장점 보강·단점 제거 설계안 섹션');
  ok(synth.indexOf('**장점은 이렇게 합칩니다**') !== -1, '장점 합치기 설명');
  ok(synth.indexOf('**단점은 이렇게 없앱니다**') !== -1, '단점 제거 설명');
  ok(synth.indexOf('## 🚀 바로 실행 (HTML)') !== -1, '바로 실행(HTML) 섹션');
  const demoHtml = app.extractHtml(synth);
  ok(demoHtml.length > 2000, '데모 결과에서 HTML 추출');
  ok(demoHtml.indexOf('사내 AI 도입') !== -1, '시안에 주제 반영');
  ok(demoHtml.indexOf('<script>') !== -1, '시안에 동작 스크립트 포함');

  const withNote = window.DEBATE_DEMO.synthesis({
    topic: '주말 브런치 카페', proposals: proposals, votes: { 'A안': 1 },
    userNotes: ['예산은 10만 원 이하로'], refine: true
  });
  ok(withNote.indexOf('예산은 10만 원 이하로') !== -1, '내 의견이 결과 글에 반영됨');
  ok(withNote.indexOf('**내 의견 반영**') !== -1, '설계 섹션에 내 의견 반영 항목');
  ok(withNote.indexOf('다시 다듬은 이번 판') !== -1, '다시 다듬은 판 표시');
  ok(app.extractHtml(withNote).indexOf('예산은 10만 원 이하로') !== -1, '실행 시안에도 내 의견 반영');

  const proto = window.DEBATE_DEMO.prototypeHtml({ topic: '테스트 주제', result: result });
  ok(proto.indexOf('<!DOCTYPE html>') === 0, '생성 시안은 완전한 HTML 문서');
  ok(proto.indexOf('테스트 주제') !== -1, '생성 시안에 주제 반영');
  const xss = window.DEBATE_DEMO.prototypeHtml({ topic: '<script>alert(1)</script>', result: '' });
  ok(xss.indexOf('<script>alert(1)</script>') === -1, '주제의 스크립트는 이스케이프됨');

  const crit = window.DEBATE_DEMO.critique({ topic: 't', round: 1, speaker: proposals[0], proposals: proposals });
  ok(crit.indexOf('/ 보강: ') !== -1, '데모 비평에 보강안이 들어감');

  console.log('\n[5] 결과 카드 — 🌱 쉬운 설명 먼저, 🚀 실행 버튼 상·하단');
  const card = app.buildResultCard(synth, { 'A안': 2, 'B안': 1 }, { count: 3, rounds: 2, demo: true, judge: { via: 'ChatGPT' } });
  ok(card.indexOf('result-section easy') !== -1, '결과 카드에 쉬운 설명 섹션');
  ok(card.indexOf('result-section easy') < card.indexOf('result-section table'), '쉬운 설명이 비교표보다 위');
  const runButtons = (card.match(/data-res="run"/g) || []).length;
  eq(runButtons, 2, '🚀 지금 실행해 보기 버튼이 상·하단 2개');
  ok(card.indexOf('run-cta top') !== -1 && card.indexOf('run-cta bottom') !== -1, '상단·하단 위치');
  ok(card.indexOf('run-cta top') < card.indexOf('result-body'), '상단 버튼은 본문보다 위');
  ok(card.indexOf('run-cta bottom') > card.indexOf('result-body'), '하단 버튼은 본문보다 아래');
  ok(card.indexOf('지금 실행해 보기') !== -1, '버튼 글자');
  eq(app.sectionKind('🌱 아주 쉬운 설명', 3).cls, 'easy', '쉬운 설명 제목 인식');
  eq(app.sectionKind('🛠️ 장점 보강 · 단점 제거 설계안', 0).cls, 'conclusion', '보강 설계 제목 인식');
  eq(app.sectionKind('🚀 바로 실행 (HTML)', 0).cls, 'run', '실행 섹션 제목 인식');
  eq(app.sectionKind('각 안 비교표', 0).cls, 'table', '비교표 제목 인식');
  eq(app.sectionKind('최종 선정', 1).cls, 'winner', '선정 제목 인식');

  const legacy = '## 각 안 비교표\n| 안 | 강점 |\n|---|---|\n| A안 | 좋음 |\n\n## 최종 선정\n**선정: A안**\n좋습니다.\n\n## 통합 업그레이드 결과물\n### 실행안\n**한 줄 요약**: 요약입니다.';
  const legacyCard = app.buildResultCard(legacy, { 'A안': 1 }, { count: 1, rounds: 1 });
  ok(legacyCard.indexOf('result-section easy') !== -1, '옛 기록(쉬운 설명 없음)에도 쉬운 설명 자리');
  ok(legacyCard.indexOf('요약입니다') !== -1, '옛 기록은 한 줄 요약으로 쉬운 설명 대체');
  ok(legacyCard.indexOf('result-section winner') !== -1, '옛 기록의 선정 섹션 유지');

  console.log('\n[6] 🙋 내 의견 카드');
  const noteHtml = app.noteCardHTML({ id: 'n1', ts: Date.now(), text: '주말에만 <b>쓸 수 있게</b>', stage: 2, status: 'live', applied: false });
  ok(noteHtml.indexOf('🙋') !== -1 && noteHtml.indexOf('내 의견') !== -1, '내 의견 카드 표시');
  ok(noteHtml.indexOf('2단계 중') !== -1, '단계 표시');
  ok(noteHtml.indexOf('<b>쓸 수 있게</b>') === -1, '의견 글자는 이스케이프됨');
  const doneNote = app.noteCardHTML({ id: 'n2', ts: Date.now(), text: '결론 후 의견', stage: 3, status: 'done', applied: true });
  ok(doneNote.indexOf('결론 후') !== -1 && doneNote.indexOf('반영됨') !== -1, '결론 후 의견 + 반영됨 배지');

  console.log('\n[7] 무료 주소 병렬 게이트');
  eq(app.FREE_GUARDS.openrouter.concurrency, 3, 'OpenRouter 동시 3건');
  eq(app.FREE_GUARDS.openrouter.gap, 0, 'OpenRouter 간격 없음');
  eq(app.FREE_GUARDS.gemini.concurrency, 2, 'Gemini 동시 2건');
  ok(app.FREE_GUARDS.gemini.gap <= 600, 'Gemini 간격 0.5초 수준');

  let inFlight = 0, maxInFlight = 0;
  global.fetch = async function () {
    inFlight++; maxInFlight = Math.max(maxInFlight, inFlight);
    await sleep(150);
    inFlight--;
    return jsonResponse(200, { choices: [{ message: { content: '응답' } }] });
  };
  app.__resetGate();
  const t0 = Date.now();
  await Promise.all([1, 2, 3].map(function () {
    return app.streamChat({
      base: OPENROUTER, key: 'k', model: FREE_MODEL, messages: [],
      signal: signal(), onDelta: function () { }
    });
  }));
  const dt = Date.now() - t0;
  eq(maxInFlight, 3, 'OpenRouter 3건이 실제로 동시에 나감');
  ok(dt < 800, 'OpenRouter 3건이 기다림 없이 끝남 (' + dt + 'ms)');

  maxInFlight = 0;
  app.__resetGate();
  const t1 = Date.now();
  await Promise.all([1, 2].map(function () {
    return app.streamChat({
      base: GEMINI, key: 'k', model: 'gemini-2.5-flash', messages: [],
      signal: signal(), onDelta: function () { }
    });
  }));
  const gt = Date.now() - t1;
  ok(gt >= 400 && gt < 2500, 'Gemini 2건은 0.5초 간격으로 빠르게 끝남 (' + gt + 'ms)');

  console.log('\n[8] 스트리밍 끊김 복구 (v1.2.4)');
  app.__setFallbackSwitchDelay(0);

  /* ① 150자 넘게 받은 뒤 끊김 → 재시도 1회, 또 끊기면 받은 글 보존 */
  let calls = 0;
  const longText = '가'.repeat(200);
  const seen = [];
  global.fetch = async function (url, init) {
    calls++;
    return sseResponse([longText.slice(0, 100), longText.slice(100)], { failAtEnd: true });
  };
  app.__resetGate();
  let partialResult = '';
  let partialErr = null;
  try {
    partialResult = await app.streamChat({
      base: OPENROUTER, key: 'k', model: FREE_MODEL, messages: [], signal: signal(),
      onDelta: function (c) { seen.push(c); }, onReset: function () { seen.length = 0; }
    });
  } catch (e) { partialErr = e; }
  ok(!partialErr, '부분 응답이 있으면 에러로 덮지 않음');
  ok(partialResult.length >= 150, '받은 글자(200자)가 결과로 보존됨 (' + partialResult.length + '자)');
  eq(calls, 2, '끊긴 뒤 한 번 더 이어 받음 (요청 2회)');
  ok(seen.length && seen[seen.length - 1].length >= 150, '화면에도 받은 글이 남음');

  /* ② 처음부터 끊김(받은 글 없음) + OpenRouter 무료 → 다른 무료 모델로 우회 */
  const models = [];
  global.fetch = async function (url, init) {
    const body = JSON.parse(init.body);
    models.push(body.model);
    if (models.length === 1) throw new TypeError('fetch failed');
    return sseResponse(['우회 성공']);
  };
  app.__resetGate();
  let fallbackText = '';
  try {
    fallbackText = await app.streamChat({
      base: OPENROUTER, key: 'k', model: FREE_MODEL, messages: [], signal: signal(),
      onDelta: function () { }
    });
  } catch (e) { fallbackText = 'ERR:' + e.message; }
  eq(fallbackText, '우회 성공', '끊김 → 다른 무료 모델로 자동 우회해 성공');
  eq(models.length, 2, '우회 요청 1회 추가');
  ok(models[1] && models[1] !== models[0] && /nemotron/.test(models[1]), '다른 비중국계 무료 모델로 바뀜 (' + models[1] + ')');

  /* ③ 일반 주소에서 끊김 → 1초 뒤 같은 모델 재시도, 두 번째에 성공 */
  const tries = [];
  global.fetch = async function (url, init) {
    tries.push(1);
    if (tries.length === 1) throw new TypeError('fetch failed');
    return sseResponse(['재시도 성공']);
  };
  const t2 = Date.now();
  let retryText = '';
  try {
    retryText = await app.streamChat({
      base: OPENAI, key: 'k', model: 'gpt-4.1-mini', messages: [], signal: signal(),
      onDelta: function () { }
    });
  } catch (e) { retryText = 'ERR:' + e.message; }
  eq(retryText, '재시도 성공', '일반 주소도 끊기면 자동 재시도');
  eq(tries.length, 2, '재시도 1회');
  ok(Date.now() - t2 >= 900, '1초 기다렸다 재시도');

  console.log('\n[9] 3단계 심사 입력 길이 제한');
  const longProposal = '제안앞부분' + '가'.repeat(2000) + '제안꼬리표';
  const longCrit = '비평앞부분' + '나'.repeat(1000) + '비평꼬리표';
  app.__setDebate({
    topic: '테스트 주제',
    proposals: [
      { label: 'A안', name: 'ChatGPT', role: '균형 기획', title: 'A', text: longProposal },
      { label: 'B안', name: 'Claude', role: '논리', title: 'B', text: '짧은 제안' }
    ],
    critiques: [{ round: 1, name: 'ChatGPT', text: longCrit }],
    votes: { 'A안': 1 },
    ais: [{ name: 'ChatGPT', role: '균형 기획' }, { name: 'Claude', role: '논리' }],
    notes: [{ text: '예산은 50만 원 이하' }],
    result: { raw: '기존 결론 본문' }
  });
  const judgeUser = app.synthesisMessages()[1].content;
  ok(judgeUser.indexOf('제안꼬리표') === -1, '제안은 560자까지만 전달 (뒷부분 제외)');
  ok(judgeUser.indexOf('제안앞부분') !== -1, '제안 앞부분은 그대로 전달');
  ok(judgeUser.indexOf('비평꼬리표') === -1, '비평은 280자까지만 전달');
  ok(judgeUser.indexOf('[사용자 의견 - 최우선 반영]') !== -1, '심사 프롬프트에 사용자 의견 포함');
  ok(judgeUser.indexOf('예산은 50만 원 이하') !== -1, '의견 내용 포함');
  ok(judgeUser.length < 3000, '심사 입력이 짧게 유지됨 (' + judgeUser.length + '자)');

  const refineUser = app.refineMessages()[1].content;
  ok(refineUser.indexOf('기존 결론 본문') !== -1, '다시 다듬기: 기존 결론 포함');
  ok(refineUser.indexOf('[사용자 의견 - 최우선 반영]') !== -1, '다시 다듬기: 사용자 의견 포함');
  ok(app.refineMessages()[0].content.indexOf('다시 작성하세요') !== -1, '다시 다듬기 지시 포함');

  console.log('\n' + (failures ? '실패 ' + failures + '건' : '모든 테스트 통과'));
  process.exit(failures ? 1 : 0);
})().catch(function (e) {
  console.error('테스트 실행 오류:', e);
  process.exit(2);
});
