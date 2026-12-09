#!/usr/bin/env node
/* AI TALK v1.2.7 단위 테스트
   실행: PATH=/workspace/build-tools/node/bin:$PATH node tools/test-v127.js
   - 🔄 내 의견 즉시 반영: 결론·설계·코드까지 다시 수정하는 판단/버튼/프롬프트
   - 🔄 새로고침 버튼(의견 카드·결과 카드 상하단·4단계) 및 입력창 미제출 글 자동 포함
   - 4-2/4-3 복구: 검증 동시 요청 2개 제한·프롬프트 경량화·단발(비스트리밍) 폴백·검증 실패해도 완성
   - 4-3 실패 화면의 다시 시도·4-1 초안 실행/복사
   - 버전 1.2.7 / versionCode 9 일치, 기존 기능 회귀 없음 */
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

function note(text, ts) {
  return { id: 'n' + text.length, ts: ts || Date.now(), text: text, stage: 3, status: 'done', applied: false };
}

function baseDebate(extra) {
  return Object.assign({
    id: 'dtest',
    createdAt: Date.now(),
    topic: '주말 가족 캠핑 앱',
    mode: 'normal',
    target: null,
    rounds: 2,
    demo: true,
    notes: [],
    proposals: [
      { label: 'A', aiId: 'claude', presetId: 'claude', name: 'Claude', title: '한 화면 캠핑', text: '가족 캠핑 준비를 한 화면에서 끝내는 앱입니다.', role: '설계', emoji: '🅰️', color: '#6a5bff' },
      { label: 'B', aiId: 'openclaw', presetId: 'openclaw', name: 'OpenClaw', title: '체크리스트', text: '준비물 체크리스트 중심 앱입니다.', role: '구현', emoji: '🅱️', color: '#0ea5e9' }
    ],
    critiques: [],
    votes: { A: 2, B: 1 },
    result: { raw: '## 🌱 아주 쉬운 설명\n가족 캠핑 준비를 쉽게 합니다.\n\n## 🏆 최종 선정\n**선정: A안**\n\n## 🛠️ 장점 보강 · 단점 제거 설계안\n### 캠핑 앱\n**한 줄 요약**: 한 화면 캠핑 준비\n\n## 🚀 바로 실행 (HTML)\n```html\n<html><body>ok</body></html>\n```' },
    ais: [
      { id: 'claude', presetId: 'claude', name: 'Claude', emoji: '🅰️', color: '#6a5bff', role: '설계', prompt: 'p', model: 'nvidia/nemotron-3.5-lightning:free', baseUrl: '' },
      { id: 'openclaw', presetId: 'openclaw', name: 'OpenClaw', emoji: '🅱️', color: '#0ea5e9', role: '구현', prompt: 'p', model: 'meta/muse-ember-1.1:free', baseUrl: '' }
    ],
    judge: { presetId: 'claude', via: 'Claude' },
    stage: 3,
    status: 'done',
    stopped: false,
    codeAuto: false,
    code: null,
    conn: { baseUrl: 'https://openrouter.ai/api/v1' }
  }, extra || {});
}

(async function main() {
  console.log('AI TALK v1.2.7 테스트\n');

  console.log('[1] 버전 · 배포 파일');
  /* v1.2.8부터는 version.json을 기준으로 현재 버전과 일치하는지만 봅니다(옛 버전 문구 검사 제거). */
  eq(app.APP_VERSION, vjson.version, 'APP_VERSION = version.json');
  eq(app.APP_VERSION_CODE, Number(vjson.versionCode), 'APP_VERSION_CODE = version.json');
  ok(Number(vjson.versionCode) >= 9, 'version.json versionCode >= 9', 'actual=' + vjson.versionCode);
  has(vjson.notes, '유지', 'notes: 기존 기능 유지');
  has(sw, 'ai-debate-v' + vjson.version, 'sw.js 캐시 이름 일치');
  has(indexHtml, 'app.js?v=' + vjson.version, 'index.html app.js 버전 쿼리');
  has(indexHtml, 'app.css?v=' + vjson.version, 'index.html app.css 버전 쿼리');
  has(indexHtml, 'v' + vjson.version, '상단 버전 표시 일치');

  console.log('\n[2] 🔄 새로고침 판단 (opinionRefreshPlan)');
  eq(app.opinionRefreshPlan(null, false), 'start', '토론 없음 → start');
  eq(app.opinionRefreshPlan(baseDebate({ status: 'done' }), false), 'need-note', '의견 없음 → need-note');
  eq(app.opinionRefreshPlan(baseDebate({ status: 'done', notes: [note('예산 50만원')] }), false), 'refine', '의견 있고 결론 있음 → refine');
  eq(app.opinionRefreshPlan(baseDebate({ status: 'done' }), true), 'refine', '미제출 입력창 글만 있어도 → refine');
  eq(app.opinionRefreshPlan(baseDebate({ status: 'running', notes: [note('주말만')] }), false), 'queue', '진행 중 → queue');
  eq(app.opinionRefreshPlan(baseDebate({ status: 'synthesizing', notes: [note('주말만')] }), false), 'queue', '결론 작성 중 → queue');
  eq(app.opinionRefreshPlan(baseDebate({ status: 'stopped', result: null, proposals: [] }), false), 'need-note', '중지+의견 없음 → need-note');
  eq(app.opinionRefreshPlan(baseDebate({ status: 'stopped', result: null, notes: [note('간단히')] }), false), 'synthesize', '중지+의견 있음 → 결론부터 재생성');
  const oneProp = baseDebate({ status: 'stopped', result: null, notes: [note('간단히')] });
  oneProp.proposals[1].text = '';
  eq(app.opinionRefreshPlan(oneProp, false), 'need-proposals', '제안 1개 → need-proposals');

  console.log('\n[3] 🔄 버튼 배치 · 새로고침 UI');
  has(indexHtml, 'id="btn-refresh-opinion"', '의견 카드 새로고침 버튼');
  has(indexHtml, 'id="btn-code-refresh"', '4단계 새로고침 버튼');
  has(indexHtml, 'id="opinion-applied"', '의견 반영 완료 배지');
  has(appJs, 'function refreshWithNotes', 'refreshWithNotes 구현');
  has(appJs, 'function refreshCodeOnly', 'refreshCodeOnly 구현');
  has(appJs, 'function pullPendingOpinion', '미제출 입력창 글 자동 포함');
  has(appJs, "if (act === 'refresh') refreshWithNotes()", '액션바 새로고침 연결');
  has(appJs, "b.dataset.res === 'refresh'", '결과 카드 새로고침 연결');
  has(appJs, "b.dataset.res === 'coderefresh'", '4단계 새로고침 연결');
  has(appJs, "D.pendingRefine = true", '진행 중 의견은 끝나면 자동 반영');
  has(appJs, 'scheduleCodeRefresh()', '의견 반영 후 코드 자동 재생성');
  has(appJs, 'runCodeStage({ reason: \'notes\' })', '코드 재생성에 notes 이유 전달');
  has(css, '.btn.refresh-btn', '새로고침 버튼 스타일');
  has(css, '.refresh-cta', '결과 카드 새로고침 스타일');
  has(css, '.note-tool', '의견 고치기/지우기 버튼 스타일');

  console.log('\n[4] 결과 카드 · 의견 카드');
  const cta = app.refreshCtaHTML('top');
  has(cta, 'data-res="refresh"', '새로고침 CTA data-res');
  has(cta, '새로고침 · 의견 반영해 다시 고치기', 'CTA 문구');
  const card = app.buildResultCard(baseDebate().result.raw, { A: 2, B: 1 }, { count: 2, rounds: 2, demo: true, judge: { via: 'Claude' }, appliedAt: Date.now() });
  has(card, '새로고침 · 의견 반영', '결과 카드에 새로고침 버튼');
  has(card, '✅ 최신 의견 반영 완료', '결과 카드에 반영 완료 배지');
  const nHtml = app.noteCardHTML(note('예산 50만원'), { interactive: true });
  has(nHtml, 'data-note-edit', '의견 카드 고치기');
  has(nHtml, 'data-note-del', '의견 카드 지우기');
  lacks(app.noteCardHTML(note('예산'), {}), 'data-note-del', '기록 카드에는 수정 버튼 없음');

  console.log('\n[5] 내 의견이 결론·설계·코드 프롬프트에 모두 들어감');
  const withNotes = baseDebate({ notes: [note('예산은 50만 원 이하, 주말에만')] });
  app.__setDebate(withNotes);
  has(app.refineMessages()[1].content, '예산은 50만 원 이하', '결론 다시 다듬기 프롬프트에 의견');
  has(app.refineMessages()[1].content, '[사용자 의견 - 최우선 반영]', '결론 프롬프트 최우선 반영');
  has(app.codeDesignMessages(withNotes.ais[0], 0)[1].content, '예산은 50만 원 이하', '4-1 설계 프롬프트에 의견');
  withNotes.code = { designs: [{ name: 'Claude', text: 'a', html: '<html>A</html>' }, { name: 'OpenClaw', text: 'b', html: '<html>B</html>' }], reviews: [], final: null };
  has(app.codeReviewMessages(withNotes.ais[0])[1].content, '예산은 50만 원 이하', '4-2 검증 프롬프트에 의견');
  has(app.codeFinalMessages('(검증 없음)')[1].content, '예산은 50만 원 이하', '4-3 완성 프롬프트에 의견');
  has(app.codeFinalMessages('(검증 없음)')[1].content, '검증이 비어 있으면 초안과 내 의견', '검증 없이 완성 지시');
  has(app.codeFinalMessages('x')[1].content, '초안 A', '4-3에 4-1 초안 포함');

  console.log('\n[6] 4-2 프롬프트 경량화 · 동시 요청 제한');
  const big = baseDebate({ notes: [note('주말만')] });
  big.code = {
    designs: [
      { name: 'A', text: 'text'.repeat(500), html: '<html>' + 'X'.repeat(30000) },
      { name: 'B', text: 'text'.repeat(500), html: '<html>' + 'Y'.repeat(30000) }
    ],
    reviews: [], final: null
  };
  app.__setDebate(big);
  const rv = app.codeReviewMessages(big.ais[0])[1].content;
  ok(rv.length < 9000, '4-2 프롬프트가 9,000자 미만 (' + rv.length + '자)');
  ok(rv.length > 3000, '4-2 프롬프트에 초안·설계가 남아 있음 (' + rv.length + '자)');
  lacks(rv, 'X'.repeat(1500), '4-2에 초안 전체(30,000자)를 넣지 않음');
  eq(app.codeReviewConcurrency('https://openrouter.ai/api/v1', 5), 2, 'OpenRouter 무료 검증은 동시 2개');
  eq(app.codeReviewConcurrency('https://generativelanguage.googleapis.com/v1beta', 5), 2, 'Gemini 무료 검증은 동시 2개');
  eq(app.codeReviewConcurrency('https://api.openai.com/v1', 5), 3, '유료 주소는 기존 3개');
  eq(app.codeReviewConcurrency('https://openrouter.ai/api/v1', 1), 1, '검증 대상이 1명이면 1개');
  has(appJs, 'const cooldown = freeGuardFor(base) ? 700 : 0', '무료 검증 사이 쿨다운');
  has(appJs, 'keepPartial: false', '설계·완성은 잘린 스트림을 결과로 쓰지 않음');

  console.log('\n[7] 4-2 실패 → 4-3 진행 방어');
  has(appJs, "const okReviews = c.reviews.filter", '검증 성공 수 집계');
  has(appJs, 'if (!okReviews.length)', '검증 전원 실패 분기');
  has(appJs, '검증 없이 초안 코드와 내 의견으로 완성', '검증 실패 안내');
  has(appJs, "return '\u00b7 ' + r.name + ': ' + clip(String(r.text).replace(/\\s+/g, ' '), 300);", '검증 실패분은 4-3 입력에서 제외');
  ok(app.codeHasContent({ code: { designs: [{ html: '<html>d</html>' }], final: null } }), '초안만 있어도 코드 있음');
  ok(app.codeHasContent({ code: { designs: [], final: { text: 'x', html: '' } } }), '완성 텍스트만 있어도 코드 있음');
  ok(!app.codeHasContent({ code: { designs: [], final: null } }), '빈 4단계는 코드 없음');

  console.log('\n[8] 4-3 단발(비스트리밍) 폴백');
  app.__resetGate();
  app.__setFallbackSwitchDelay(0);
  const calls = [];
  global.fetch = async function (url, init) {
    const body = JSON.parse(init.body);
    calls.push({ model: body.model, stream: body.stream });
    if (body.stream) throw new TypeError('fetch failed');
    return new Response(JSON.stringify({ choices: [{ message: { content: '완성:단발 응답' } }] }), {
      status: 200, headers: { 'content-type': 'application/json' }
    });
  };
  let notices = [], text = '';
  const out = await app.streamChat({
    base: 'https://openrouter.ai/api/v1', key: 'k', model: 'nvidia/nemotron-3.5-lightning:free',
    messages: [{ role: 'user', content: '완성 코드' }], signal: new AbortController().signal,
    onDelta: function (c) { text += c; }, onNotice: function (m) { notices.push(m); }
  });
  eq(calls.length, 2, '스트림 실패 → 단발 1회 재시도 (총 2회)');
  eq(calls[0].stream, true, '첫 요청은 스트림');
  eq(calls[1].stream, false, '두 번째는 비스트리밍');
  eq(calls[1].model, calls[0].model, '같은 모델로 단발 재시도');
  eq(out, '완성:단발 응답', '단발 응답 반환');
  eq(text, '완성:단발 응답', '화면 글자도 채워짐');
  ok(notices.some(function (m) { return m.indexOf('단발') !== -1; }), '단발 재시도 안내 표시');

  /* 스트림 끊김 → 단발 503 → 다른 무료 모델 단발 성공 (3단계·4단계 공통 경로) */
  app.__resetGate();
  const calls2 = [];
  global.fetch = async function (url, init) {
    const body = JSON.parse(init.body);
    calls2.push({ model: body.model, stream: body.stream });
    if (body.stream) throw new TypeError('Failed to fetch');
    if (body.model === 'nvidia/nemotron-3.5-lightning:free') {
      return new Response(JSON.stringify({ error: { message: 'overloaded' } }), { status: 503, headers: { 'content-type': 'application/json' } });
    }
    return new Response(JSON.stringify({ choices: [{ message: { content: '우회 단발 성공' } }] }), {
      status: 200, headers: { 'content-type': 'application/json' }
    });
  };
  const out2 = await app.streamChat({
    base: 'https://openrouter.ai/api/v1', key: 'k', model: 'nvidia/nemotron-3.5-lightning:free',
    messages: [{ role: 'user', content: '3단계 최종 결론' }], signal: new AbortController().signal,
    onDelta: function () { }
  });
  eq(out2, '우회 단발 성공', '단발 503 후 다른 무료 모델로 복구');
  eq(calls2.length, 3, '스트림 → 단발 → 다른 모델 단발 (3회)');
  eq(calls2[1].stream, false, '두 번째는 단발');
  ok(calls2[2].model !== calls2[0].model, '세 번째는 다른 모델');
  ok(!app.isChineseModel(calls2[2].model), '대체 모델 비중국계');
  global.fetch = undefined;

  console.log('\n[9] 4-3 실패 화면 — 다시 시도 · 초안 실행/복사');
  const errHtml = app.codeFinalErrorHTML(new Error('서버와 연결이 자주 끊깁니다'), { draft: true, prevFinal: true });
  has(errHtml, 'data-res="codefinalretry"', '4-3 다시 시도 버튼');
  has(errHtml, '🔄 4-3 다시 시도', '다시 시도 문구');
  has(errHtml, 'data-res="codedraftrun"', '4-1 초안 바로 실행');
  has(errHtml, '▶ 4-1 초안 코드 바로 실행', '초안 실행 문구');
  has(errHtml, 'data-res="codedraftcopy"', '4-1 초안 복사');
  has(errHtml, 'data-res="codeprevrun"', '이전 완성 코드 실행');
  has(errHtml, '서버와 연결이 자주 끊깁니다', '오류 이유 표시');
  has(appJs, 'function retryCodeFinal', 'retryCodeFinal 구현');
  has(appJs, "b.dataset.res === 'codefinalretry'", '다시 시도 이벤트 연결');
  has(appJs, 'function copyCodeDraft', '초안 복사 구현');
  has(appJs, 'c.prevFinal', '의견 반영 때 이전 완성 코드 보존');

  console.log('\n[10] 데모 모드 동작');
  app.__setDebate(baseDebate({ notes: [note('주말에만 쓸 수 있게')] }));
  const syn = DEMO.synthesis({ topic: '주말 가족 캠핑 앱', panel: baseDebate().ais, proposals: baseDebate().proposals, votes: { A: 2, B: 1 }, moderator: {}, userNotes: ['주말에만 쓸 수 있게'], refine: true });
  has(syn, '주말에만 쓸 수 있게', '데모 결론에 내 의견');
  has(syn, '다시 다듬은 이번 판', '데모 refine 표현');
  const draft = DEMO.codeDesign({ topic: '캠핑', target: '캠핑 앱', design: syn, which: 'claude', speaker: 'Claude' });
  ok(!!draft.html && draft.html.indexOf('<html') !== -1, '데모 4-1 HTML 생성');
  const fin = DEMO.codeFinal({ topic: '캠핑', target: '캠핑 앱', design: syn, reviews: '(검증 없음)', notes: ['주말에만 쓸 수 있게'] });
  has(fin.text, '주말에만 쓸 수 있게', '데모 4-3에 내 의견');
  ok(!!fin.html && fin.html.indexOf('<html') !== -1, '데모 4-3 HTML 생성');

  console.log('\n[11] 기존 기능 회귀 없음');
  ok(app.canAutoFallback('https://openrouter.ai/api/v1', 'nvidia/nemotron-3.5-lightning:free'), '429 자동 우회 유지');
  ok(!app.canAutoFallback('https://openrouter.ai/api/v1', 'deepseek/deepseek-chat:free'), '중국산 제외 유지');
  eq(app.PARTIAL_KEEP, 150, '끊김 복구 임계값 유지');
  has(indexHtml, 'id="opinion-input"', '의견 입력창 유지');
  has(indexHtml, 'id="modal-opinion-submit"', '의견 모달 유지');
  has(appJs, 'function submitOpinion', 'submitOpinion 유지');
  has(appJs, 'function runCodeStage', '4단계 진행 유지');
  has(appJs, 'function codeDesignMessages', '4-1 프롬프트 유지');
  has(appJs, 'function codeCopyTextOf', '4단계 복사 유지');
  has(app.buildResultCard('## 🌱 아주 쉬운 설명\n좋아요', {}, { count: 1, rounds: 1 }), '아주 쉬운 설명', '결과 카드 기본 렌더 유지');

  console.log('\n[12] 자연스러운 대화체 (v1.2.7 추가)');
  has(appJs, '옆에서 같이 이야기해 주는 사람처럼', '말투 규칙: 옆에서 이야기하듯');
  has(appJs, '이건 이렇게 하면 훨씬 편할 것 같아요!', '말투 예시 1');
  has(appJs, '오, 그 부분 좋네요', '말투 예시 2');
  has(appJs, '상대 이름을 자연스럽게 부릅니다', '비평에서 상대 이름 부르기');
  has(appJs, 'Claude 말대로 여기서 막히기 쉬워요', '이름 부르는 예시');
  has(appJs, '첫째로 …은', '보고서 말투 금지 목록');
  lacks(appJs, "' 장점: ' + plus", '비평 형식에서 장점: 표제어 제거');
  const crit = DEMO.critique({ topic: '캠핑 앱', speaker: { presetId: 'claude', name: 'Claude' }, proposals: baseDebate().proposals, round: 1 });
  has(crit, 'Claude', '데모 비평 생성');
  has(crit, '저는 좋게 봤어요', '데모 비평이 대화체');
  has(crit, '이렇게 보완하면 어떨까요', '데모 비평이 부드러운 대안 제안');
  lacks(crit, '장점:', '데모 비평에 딱딱한 표제어 없음');
  has(crit, '[내 추천]', '데모 비평 추천 표시 유지');
  const demoSyn = DEMO.synthesis({ topic: '캠핑 앱', panel: baseDebate().ais, proposals: baseDebate().proposals, votes: { A: 2, B: 1 }, moderator: {} });
  has(demoSyn, '같은 친구들이', '데모 쉬운 설명이 AI 이름을 부르며 대화');
  has(demoSyn, '제일 마음에 들었어요', '데모 선정 이유가 다정한 말투');
  has(demoSyn, '이건 좋네요, 저는 여기만 보태 볼게요', '데모 쉬운 설명에 맞장구 표현');

  console.log('\n[13] 3단계 Failed to fetch 방어 · 입력 압축');
  const heavy = baseDebate();
  heavy.proposals = [];
  for (let i = 0; i < 20; i++) {
    heavy.proposals.push({ label: app.partyLabel(i), presetId: 'claude', name: 'AI' + i, title: '제안' + i, role: '역할', text: ('제안 내용 ' + i + ' ').repeat(80) });
  }
  heavy.critiques = [];
  for (let i = 0; i < 40; i++) {
    heavy.critiques.push({ round: 1 + (i % 2), aiId: 'a' + i, name: 'AI' + (i % 20), text: ('비평 내용 ' + i + ' ').repeat(40) });
  }
  heavy.votes = {};
  heavy.proposals.forEach(function (p, i) { heavy.votes[p.label] = i; });
  app.__setDebate(heavy);
  const synMsg = app.synthesisMessages()[1].content;
  ok(synMsg.length < 12000, '3단계 프롬프트가 12,000자 미만 (' + synMsg.length + '자)');
  has(synMsg, '그 외 12개 안은 표에만', '제안 8개만 본문에 넣고 나머지는 표에만');
  has(synMsg, '최신 순으로 생략', '비평 12개만 넘김');
  ok(synMsg.indexOf('제안 내용 0 ') === -1, '추천 낮은 제안 본문 제외');
  has(appJs, 'clip(p.text, 420)', '제안 발췌 420자');
  has(appJs, 'clip(c.text, 220)', '비평 발췌 220자');

  const fe = app.friendlyNetError(new TypeError('Failed to fetch'));
  eq(fe.kind, 'network', 'Failed to fetch → network 오류');
  has(fe.message, '서버에 연결하지 못했습니다', 'Failed to fetch가 읽히는 말로 바뀜');

  app.__resetGate();
  app.__setFallbackSwitchDelay(0);
  const chainCalls = [];
  global.fetch = async function (url, init) {
    const body = JSON.parse(init.body);
    chainCalls.push({ model: body.model, stream: body.stream });
    if (chainCalls.length <= 2) throw new TypeError('Failed to fetch');
    return new Response(JSON.stringify({ choices: [{ message: { content: '3단계 복구 응답' } }] }), {
      status: 200, headers: { 'content-type': 'application/json' }
    });
  };
  let chainNotice = [];
  const recovered = await app.chatOnceChain({
    base: 'https://openrouter.ai/api/v1', key: 'k', model: 'nvidia/nemotron-3.5-lightning:free',
    messages: [{ role: 'user', content: '최종 결론' }], signal: new AbortController().signal,
    onNotice: function (m) { chainNotice.push(m); }
  });
  eq(recovered, '3단계 복구 응답', '두 모델 실패 후 세 번째 모델에서 복구');
  eq(chainCalls.length, 3, '세 번 시도');
  ok(chainCalls.every(function (c) { return c.stream === false; }), '모두 단발(비스트리밍) 호출');
  ok(chainCalls.every(function (c) { return !app.isChineseModel(c.model); }), '시도 모델 모두 비중국계');
  eq(new Set(chainCalls.map(function (c) { return c.model; })).size, 3, '매번 다른 모델');
  ok(chainNotice.some(function (m) { return m.indexOf('단발') !== -1; }), '첫 단발 재시도 안내');
  global.fetch = undefined;

  const synthSrc = appJs.slice(appJs.indexOf('async function runSynthesis'), appJs.indexOf('function finalizeResult'));
  has(synthSrc, 'chatOnceChain', '3단계가 단발·모델 우회로 재시도');
  has(synthSrc, 'friendlyNetError', '3단계 실패 메시지 정리');
  const refineSrc = appJs.slice(appJs.indexOf('async function refineWithNotes'), appJs.indexOf('function scheduleCodeRefresh'));
  has(refineSrc, 'chatOnceChain', '의견 반영 결론도 단발·모델 우회로 재시도');
  has(appJs, 'keepPartial: false', '4-1·4-3은 잘린 스트림을 결과로 쓰지 않음');
  has(appJs, 'codeReviewConcurrency', '4-2 동시 요청 제한');

  console.log(failures ? '\n실패 ' + failures + '건' : '\n모든 테스트 통과');
  process.exit(failures ? 1 : 0);
})().catch(function (e) {
  console.error('테스트 실행 오류:', e);
  process.exit(2);
});
