#!/usr/bin/env node
/* AI TALK v1.3.0 단위 테스트
   실행: PATH=/workspace/build-tools/node/bin:$PATH node tools/test-v130.js
   - 4단계 완성 뒤 실제 샌드박스 시뮬레이션 → 문제 확인 → 재분석·수정 → 재시뮬레이션 통과
   - 정적 검사: 문법 오류 · 빈 화면 · 없는 id(null 참조) · 없는 함수(onclick)
   - 시뮬레이션 리포트 형식(pass/errors/warnings/testedButtons/testedInputs/renderChars/summary)
   - 대화가 끝나면 프로그램 제작이 기본 ON, ⚡원스톱은 통과한 앱만 자동 실행
   - 버전 1.3.0 / versionCode 12, v1.2.9 기능 회귀 없음 */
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
const demoJs = fs.readFileSync(path.join(root, 'demo.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'app.css'), 'utf8');
const vjson = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8'));
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const androidRoot = path.join(__dirname, '..', '..', 'ai-debate-android');
const gradle = fs.readFileSync(path.join(androidRoot, 'app', 'build.gradle.kts'), 'utf8');

const FIXTURE_OK = '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1"><title>정상</title></head><body>' +
  '<h1>가계부</h1><div class="row"><input id="amount" type="number"><button id="add" onclick="addRow()">추가</button></div>' +
  '<ul id="list"></ul><p id="sum">0원</p>' +
  '<script>var total=0;function addRow(){var v=document.getElementById("amount").value;if(!v)return;' +
  'var li=document.createElement("li");li.textContent=v+"원";document.getElementById("list").appendChild(li);' +
  'total+=Number(v);document.getElementById("sum").textContent=total+"원";}</script>' +
  '</body></html>';

const FIXTURE_SYNTAX = '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width"></head><body>' +
  '<h1>계산기</h1><script>function calc(){ var x = 1; return x + }</script></body></html>';

const FIXTURE_BLANK = '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width">' +
  '<title>빈 앱</title></head><body><div class="wrap"><ul id="list"></ul></div></body></html>';

const FIXTURE_NULLREF = '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width"></head><body>' +
  '<h1>메모</h1><input id="text"><button id="save">저장</button>' +
  '<script>var btn=document.getElementById("save-btn");btn.addEventListener("click",function(){});</script>' +
  '</body></html>';

const FIXTURE_HANDLER = '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width"></head><body>' +
  '<h1>합계</h1><button onclick="calcTotal()">계산</button>' +
  '<script>function calcSum(){return 1}</script></body></html>';

(async () => {
  console.log('[1] 버전 · 배포 자산 (v1.3.0 / versionCode 12)');
  eq(vjson.version, '1.3.0', 'version.json 1.3.0');
  eq(vjson.versionCode, 12, 'version.json versionCode 12');
  has(vjson.notes, '시뮬레이션', '업데이트 안내에 시뮬레이션');
  has(appJs, "const APP_VERSION = '1.3.0';", 'app.js 버전 1.3.0');
  has(appJs, 'const APP_VERSION_CODE = 12;', 'app.js versionCode 12');
  has(sw, "ai-debate-v1.3.0-2", '서비스 워커 캐시 v1.3.0');
  has(indexHtml, 'app.js?v=1.3.0.2', 'index.html 스크립트 캐시 v1.3.0.1');
  has(indexHtml, 'app.css?v=1.3.0.2', 'index.html 스타일 캐시 v1.3.0.1');
  has(gradle, 'versionCode = 12', '안드로이드 versionCode 12');
  has(gradle, 'versionName = "1.3.0"', '안드로이드 versionName 1.3.0');

  console.log('\n[2] 대화 종료 → 프로그램 제작 자동 진입 (기본 ON)');
  has(appJs, '      codeAuto: true,', 'codeAuto 기본값 true');
  has(appJs, 'if (raw.codeAutoDefaultV130) s.codeAuto = raw.codeAuto !== false;', '한 번 옮긴 뒤에는 사용자 선택 존중');
  has(appJs, 'else s.codeAuto = true;', '이전 설정에는 새 기본값(ON)을 적용');
  has(appJs, 'codeAutoDefaultV130: true', '기본값 표시 저장');
  eq(app.__getSettings().codeAuto, true, '저장된 설정이 없으면 codeAuto ON');
  has(appJs, "if ((D.codeAuto || D.oneStop) && !opts.noAutoCode && !opts.refine", '결론 뒤 4단계 자동 이어가기 유지');
  has(appJs, 'await runCodeSim(myRun);', '4-3 완성 뒤 시뮬레이션 자동 실행');
  has(appJs, "if (c.sim && c.sim.status !== 'pass') {", '시뮬레이션 미통과면 자동 실행 중단');
  has(indexHtml, '대화 끝나면 프로그램 제작 · 시뮬레이션', '설정 스위치 문구');
  has(indexHtml, 'aria-label="대화 끝나면 프로그램 제작·시뮬레이션 자동 이어가기"', '스위치 접근성 이름');

  console.log('\n[3] 정적 검사 — 문법 · 빈 화면 · 없는 id · 없는 함수');
  const okScan = app.simStaticScan(FIXTURE_OK);
  eq(okScan.errors.length, 0, '정상 HTML은 오류 0건');
  ok(okScan.renderChars > 0, '정상 HTML 화면 글자 수 > 0');

  const synScan = app.simStaticScan(FIXTURE_SYNTAX);
  ok(synScan.errors.some(function (e) { return e.kind === 'syntax'; }), '문법 오류를 잡음', JSON.stringify(synScan.errors));
  has(JSON.stringify(synScan.errors), '문법 오류', '문법 오류 문구');

  const blankScan = app.simStaticScan(FIXTURE_BLANK);
  ok(blankScan.errors.some(function (e) { return e.kind === 'blank'; }), '빈 화면을 잡음', JSON.stringify(blankScan.errors));

  const nullScan = app.simStaticScan(FIXTURE_NULLREF);
  ok(nullScan.errors.some(function (e) { return e.kind === 'null-ref'; }), '없는 id(null 참조)를 잡음', JSON.stringify(nullScan.errors));
  has(JSON.stringify(nullScan.errors), 'save-btn', '어느 id인지 알려 줌');

  const handScan = app.simStaticScan(FIXTURE_HANDLER);
  ok(handScan.errors.some(function (e) { return e.kind === 'handler'; }), '없는 onclick 함수를 잡음', JSON.stringify(handScan.errors));
  has(JSON.stringify(handScan.errors), 'calcTotal', '어느 함수인지 알려 줌');
  ok(!JSON.stringify(app.simStaticScan(FIXTURE_OK).errors).indexOf('addRow') !== -1, '정의된 onclick 함수는 오해하지 않음');

  console.log('\n[4] 시뮬레이션 리포트 형식');
  const rep = await app.simulateGeneratedApp(FIXTURE_OK);
  eq(typeof rep.pass, 'boolean', 'pass 불리언');
  ok(Array.isArray(rep.errors) && Array.isArray(rep.warnings), 'errors·warnings 배열');
  eq(typeof rep.testedButtons, 'number', 'testedButtons 숫자');
  eq(typeof rep.testedInputs, 'number', 'testedInputs 숫자');
  eq(typeof rep.renderChars, 'number', 'renderChars 숫자');
  has(rep.summary, '통과', 'summary 통과 문구');
  eq(rep.pass, true, '정상 HTML 1차 통과');
  const repBad = await app.simulateGeneratedApp(FIXTURE_SYNTAX);
  eq(repBad.pass, false, '문제 있는 HTML은 통과하지 않음');
  has(repBad.summary, '문제 있음', 'summary 문제 문구');

  console.log('\n[5] 데모: 4-3 완성본 → 1차 시뮬레이션 문제 → 재분석·수정 → 2차 통과');
  const fin = DEMO.codeFinal({ topic: '주말 캠핑 준비', target: '캠핑 체크리스트 앱', design: '한 화면 체크리스트', reviews: '(검증 없음)' });
  ok(!!fin.html && fin.html.indexOf('<html') !== -1, '데모 4-3 HTML 생성');
  const first = await app.simulateGeneratedApp(fin.html);
  eq(first.pass, false, '데모 1차 시뮬레이션은 문제를 잡음');
  ok(first.errors.length >= 1, '1차 문제 1건 이상', JSON.stringify(first.errors));

  const fix = DEMO.codeFix({ html: fin.html, errors: first.errors, warnings: first.warnings });
  ok(!!fix.html && fix.html !== fin.html, '재분석·수정 코드가 원본과 다름');
  lacks(fix.html, 'add-btn', '수정본에서 없는 id 제거');
  has(fix.html, 'if(addBtn)', '수정본에 null 가드');
  has(fix.text, '원인', '수정 설명에 원인');
  const second = await app.simulateGeneratedApp(fix.html);
  eq(second.pass, true, '2차 재시뮬레이션 통과(오류 0건)');
  eq(second.errors.length, 0, '2차 오류 0건');

  console.log('\n[6] 시뮬레이션 루프 (1차 → 수정 → 2차 통과)');
  const seen = [];
  const out = await app.simLoop({
    html: fin.html,
    simulate: app.simulateGeneratedApp,
    fix: async function (r, h) { return DEMO.codeFix({ html: h, errors: r.errors, warnings: r.warnings }); },
    onRun: function (r, n) { seen.push('run' + n + ':' + (r.pass ? 'pass' : 'fail')); },
    onFix: function (f, n) { seen.push('fix' + n); }
  });
  eq(out.pass, true, '루프 최종 통과');
  eq(out.attempts, 2, '시뮬레이션 2회');
  eq(out.fixes.length, 1, '수정 1회');
  eq(seen.join(' → '), 'run1:fail → fix1 → run2:pass', '진행 순서');
  eq(out.runs[0].report.pass, false, '1차 기록은 실패');
  eq(out.runs[1].report.pass, true, '2차 기록은 통과');

  console.log('\n[7] 루프 상한 · 실패 처리');
  let calls = 0;
  const stuck = await app.simLoop({
    html: FIXTURE_SYNTAX,
    maxFix: 2,
    simulate: async function () { calls++; return { pass: false, errors: [{ kind: 'syntax', message: '문법 오류' }], warnings: [] }; },
    fix: async function () { return { html: FIXTURE_SYNTAX, text: '고침' }; }
  });
  eq(calls, 3, '수정 2회까지 = 시뮬레이션 3회에서 멈춤');
  eq(stuck.pass, false, '계속 실패하면 통과 아님');
  eq(stuck.attempts, 3, 'attempts 3');
  let calls2 = 0;
  const noFix = await app.simLoop({
    html: FIXTURE_SYNTAX,
    simulate: async function () { calls2++; return { pass: false, errors: [{ kind: 'syntax', message: '문법 오류' }], warnings: [] }; },
    fix: null
  });
  eq(calls2, 1, '수정 함수가 없으면 1회만');
  eq(noFix.pass, false, '수정 없으면 실패로 끝');

  console.log('\n[8] 재분석 프롬프트 · 카드 · 카톡 안내');
  const msgs = app.simFixMessages({ pass: false, errors: [{ kind: 'null-ref', message: 'id "add-btn" 요소를 찾지 못해 null에서 멈춥니다', where: 'getElementById("add-btn")' }], warnings: [], renderChars: 120, testedButtons: 3, testedInputs: 1, summary: '⚠️ 문제 있음 · 오류 1건' }, fin.html);
  has(msgs[0].content, '4-4', '시스템 프롬프트에 4-4');
  has(msgs[0].content, '원인', '원인 분석 지시');
  has(msgs[0].content, '전체 HTML', '전체 코드 재생성 지시');
  has(msgs[1].content, 'add-btn', '문제 목록 전달');
  has(msgs[1].content, '```html', '현재 HTML 전달');
  has(msgs[1].content, '<html', '현재 HTML 본문 포함');
  has(app.simProblemsText({ errors: [{ kind: 'syntax', message: '문법 오류: Unexpected token' }], warnings: [{ kind: 'overflow', message: '가로로 넘침' }] }), '문법 오류', '문제 목록 텍스트');
  has(app.simCardHTML({ n: 1, report: { pass: false, errors: [{ kind: 'null-ref', message: 'null 참조', where: 'x' }], warnings: [], renderChars: 120, testedButtons: 2, testedInputs: 1 } }), '1차 시뮬레이션 결과', '1차 결과 카드');
  has(app.simCardHTML({ n: 2, report: { pass: true, errors: [], warnings: [], renderChars: 300, testedButtons: 4, testedInputs: 2 } }), '✅ 통과 · 오류 0건', '2차 통과 카드');
  has(app.simVerdictHTML({ pass: true, attempts: 2, summary: '✅ 통과 · 오류 0건' }), '시뮬레이션 통과', '완성 카드 통과 배지');
  has(app.simVerdictHTML({ pass: false, attempts: 3, summary: '⚠️ 문제 있음' }), '문제 남음', '완성 카드 문제 배지');
  has(appJs, "pushSimChat(", '카톡 단톡방 안내 구현');
  has(appJs, "if (m.role === 'sys')", '시스템 말풍선 렌더');
  has(css, '.chat-msg.sys', '시스템 말풍선 스타일');
  has(app.simKindLabel('null-ref'), '없는 id', '문제 종류 한국어');

  console.log('\n[9] 샌드박스 주입 · 4-4 UI · 기록');
  const inst = app.simInstrument(FIXTURE_OK);
  has(inst, 'ai-talk-sim', '감시 스크립트 주입');
  ok(inst.indexOf('parent.postMessage') !== -1 || inst.indexOf('postMessage') !== -1, '부모로 결과 전송');
  has(appJs, "frame.setAttribute('sandbox', 'allow-scripts')", 'iframe sandbox=allow-scripts');
  has(appJs, 'frame.srcdoc = simInstrument(html)', 'srcdoc로 실제 실행');
  has(appJs, 'window.onerror = function', 'window.onerror 수집');
  has(appJs, 'unhandledrejection', 'unhandledrejection 수집');
  has(appJs, "console.error = function", 'console.error 수집');
  has(appJs, 'MutationObserver', 'DOM 반응 확인');
  has(appJs, 'id="code-step-sim"', '4-4 단계 영역');
  has(appJs, 'id="sim-body"', '4-4 본문');
  has(appJs, '🧪 샌드박스 시뮬레이션', '4-4 제목');
  has(appJs, "data-res=\"simrerun\"", '다시 시뮬레이션 버튼');
  has(appJs, 'function rerunSimulation', '다시 시뮬레이션 구현');
  has(indexHtml, 'id="code-slot"', '4단계 영역 유지');
  const rec = app.codeRecordHTML({
    final: { html: FIXTURE_OK, via: '판정 AI · 시뮬 통과' },
    sim: {
      pass: true, attempts: 2, summary: '✅ 통과 · 오류 0건 · 2차',
      events: [
        { kind: 'run', n: 1, pass: false, errors: [{ kind: 'null-ref', message: 'id "add-btn" 요소를 찾지 못해 멈춤', where: 'getElementById("add-btn")' }], warnings: [], renderChars: 120, testedButtons: 2, testedInputs: 1 },
        { kind: 'fix', after: 1, text: '원인: 없는 id를 찾았어요.', via: '데모 재분석' },
        { kind: 'run', n: 2, pass: true, errors: [], warnings: [], renderChars: 300, testedButtons: 4, testedInputs: 2 }
      ]
    }
  });
  has(rec, '4-4', '기록에 4-4 단계');
  has(rec, '1차 시뮬레이션 결과', '기록에 1차 결과');
  has(rec, '원인 재분석 · 수정', '기록에 수정 카드');
  has(rec, '2차 시뮬레이션 결과', '기록에 2차 결과');
  has(rec, '시뮬레이션 통과', '기록에 통과 배지');

  console.log('\n[10] 저장 · 상태');
  has(appJs, 'sim: (D.code.sim && D.code.sim.attempts) ? {', '기록에 시뮬레이션 저장');
  has(appJs, "c.sim.status = 'pass';", '통과 상태 저장');
  has(appJs, "c.sim.status = 'fail';", '실패 상태 저장');
  has(appJs, 'c.final.html = out.html;', '수정본을 최종 코드로 반영');
  has(appJs, "· 시뮬 수정 반영", '수정 반영 표시');
  has(appJs, 'SIM_MAX_FIX = 2', '최대 수정 2회(시뮬 3회)');

  console.log('\n[11] v1.2.9 기능 회귀 없음');
  has(appJs, 'function runCodeStage', '4단계 실행 유지');
  has(appJs, 'function codeDesignMessages', '4-1 프롬프트 유지');
  has(appJs, 'function codeFinalMessages', '4-3 프롬프트 유지');
  has(appJs, 'function openCodeRun', '완성 앱 실행 유지');
  has(appJs, 'function refineWithNotes', '의견 반영 재생성 유지');
  has(appJs, 'function startOneShot', '⚡원스톱 유지');
  has(appJs, 'function talkSend', '카톡 단톡방 대화 유지');
  has(appJs, 'function analyzeApk', 'APK 역설계 유지');
  has(indexHtml, 'id="onestop"', '원스톱 스위치 유지');
  has(indexHtml, 'id="result-slot"', '결과 카드 유지');
  has(indexHtml, 'id="btn-oneshot"', '원스톱 버튼 유지');
  const demoProposal = DEMO.proposal({ topic: 'x', speaker: { presetId: 'claude' }, panel: [] });
  ok(demoProposal && demoProposal.text.length > 20, '데모 제안 유지');
  const draft = DEMO.codeDesign({ topic: '캠핑', target: '캠핑 앱', design: '한 화면', which: 'claude', speaker: 'Claude' });
  ok(!!draft.html && draft.html.indexOf('<html') !== -1, '데모 4-1 HTML 유지');
  const flowPath = app.oneStopPlan({ oneStop: true }, {});
  ok(!!flowPath, '원스톱 단계 계획 유지');


  console.log('\n[12] UI 겹침 수정 — 이름·라운드·우회 배지 / 의견 입력창');
  has(css, 'flex-wrap: wrap', '헤더 줄바꿈(flex-wrap)');
  has(css, '.fallback-badge {', '우회 배지 규칙');
  has(css, 'text-overflow: ellipsis', '우회 배지 말줄임');
  has(css, 'max-width: min(100%, 210px)', '우회 배지 최대 폭');
  has(css, '#opinion-input,\n#chat-input {', '의견·대화 입력창 공통 규칙');
  has(css, 'min-height: 78px', '입력창 최소 높이 78px');
  has(appJs, 'function autoGrowTA', '입력창 자동 높이 확장');
  has(appJs, 'function wireAutoGrow', '자동 높이 배선');
  has(indexHtml, 'id="opinion-input" rows="3"', '의견 입력창 rows=3');
  const ph = (indexHtml.match(/id="opinion-input"[\s\S]*?placeholder="([^"]*)"/) || [])[1] || '';
  ok(ph.length > 0 && ph.length <= 30, '의견 placeholder 2줄 이내', 'len=' + ph.length);
  has(appJs, "['#opinion-input', 190]", '의견 입력창 자동 높이 상한');

  console.log('\n[13] 명칭 — 토론 → 대화방/대화');
  has(indexHtml, '💬</span>대화방</button>', '탭 이름 대화방');
  has(indexHtml, '대화 시작', '시작 버튼 대화 시작');
  has(indexHtml, '대화 주제', '대화 주제');
  has(indexHtml, '지난 대화', '지난 대화');
  lacks(indexHtml, '토론', 'index.html에 토론 없음');
  has(appJs, "debate: '대화방'", '탭 라벨 대화방');
  has(appJs, '새 대화방', '새 대화방 버튼');

  console.log('\n[14] 대화방 — 목록·전환·새 방으로 옮기기');
  has(appJs, 'function roomList', 'roomList 구현');
  has(appJs, 'function roomBarHTML', '대화방 전환 바');
  has(appJs, 'function activateRoom', '방 전환 구현');
  has(appJs, 'function restoreRoom', '지난 방 복원 구현');
  has(appJs, 'function beginNewRoom', '새 대화방 개설 구현');
  has(appJs, 'function carrySummary', '이전 방 맥락 요약');
  has(appJs, 'function detectNewTopic', '새 주제 감지');
  has(appJs, 'function maybeSuggestNewRoom', '새 주제면 방 옮기기 제안');
  has(indexHtml, 'id="modal-room"', '새 대화방 모달');
  has(indexHtml, 'id="room-topic"', '새 주제 입력');
  has(indexHtml, 'id="room-carry"', '이전 방 맥락 가져오기 체크');
  has(indexHtml, 'id="room-bar-slot"', '대화방 전환 바 자리');
  has(appJs, 'data-newroom', '새 대화방 버튼');
  has(appJs, 'data-room=', '방 전환 버튼');
  has(css, '.room-chip', '방 칩 스타일');
  const probeRec = {
    id: 'r1', createdAt: Date.now() - 1000, topic: '캠핑 준비', rounds: 1, demo: true,
    ais: [{ name: 'ChatGPT', emoji: '🤖', color: '#10a37f', role: '균형 기획', presetId: 'chatgpt' }],
    proposals: [], critiques: [], votes: {}, result: '선정: A안', notes: [], chat: []
  };
  has(appJs, "role: 'sys'", '시스템 안내 말풍선');
  has(appJs, 'roomSuggest', '방 옮기기 제안 표시');
  ok(app.detectNewTopic('다른 주제인데 여수 숙소 고르는 걸 도와줘').indexOf('여수') !== -1, '새 주제 문장에서 주제 추출');
  eq(app.detectNewTopic('예산을 30만원으로 줄이면?'), '', '일반 질문은 새 주제 아님');

  console.log('\n[15] 끊김 자동 재연결');
  ok(app.isDropError({ kind: 'network', message: 'Failed to fetch' }), '네트워크 끊김 판정');
  ok(app.isDropError({ status: 429, message: '한도' }), '429 판정');
  ok(!app.isDropError({ status: 400, message: '잘못된 요청' }), '일반 오류는 재연결 아님');
  eq(app.RECONNECT_DELAY_MS, 1500, '재연결 대기 1.5초');
  eq(app.RECONNECT_TRIES, 2, '자동 재연결 2회');
  has(appJs, '연결이 끊겨 자동으로 다시 연결합니다', '카드 상태 문구');
  has(appJs, 'data-retry>', '재연결 버튼');
  has(appJs, "'🔄 재연결'", '재연결 라벨');
  has(appJs, 'function droppedUnits', '끊긴 카드 탐색');
  has(appJs, 'function resumeDropped', '돌아왔을 때 이어서 재시도');
  has(appJs, "document.addEventListener('visibilitychange'", '화면 복귀 감지');
  has(appJs, "window.addEventListener('online'", '네트워크 복구 감지');
  has(appJs, 'data-recon', '4단계 카드 재연결 버튼');
  has(appJs, "b.textContent = '🔄 재연결'", '카드 재연결 버튼 생성');

  console.log('\n[16] 실시간 진행 현황 팝업');
  has(indexHtml, 'id="live-status-popup"', '팝업 요소');
  has(indexHtml, 'id="lsp-toggle"', '접기/펼치기 버튼');
  has(indexHtml, 'id="lsp-body"', '팝업 본문');
  has(appJs, 'function liveSteps', '단계별 현황 계산');
  has(appJs, 'function liveHeadline', '현재 단계 제목');
  has(appJs, 'function paintLiveStatus', '실시간 갱신');
  has(appJs, 'function toggleLiveStatus', '접기/펼치기');
  has(appJs, 'function liveShow', '실행 시 팝업 표시');
  has(appJs, 'function liveHideSoon', '완료 뒤 자동 닫힘');
  has(appJs, "liveReconnect(", '재연결 시 팝업 알림');
  has(css, '.lsp {', '팝업 스타일');
  has(css, '.lsp-step.done', '단계 상태 스타일');
  app.liveEvent('테스트 이벤트', 'info');
  eq(app.LIVE.events[0].text, '테스트 이벤트', '이벤트 기록');
  ok(Array.isArray(app.liveSteps()), '단계 목록 계산(대화 없음)');

  console.log('\n[17] v1.2.9 기능 회귀 없음(재확인)');
  has(appJs, 'function runCodeSim', '시뮬레이션 유지');
  has(appJs, 'function runCodeStage', '4단계 유지');
  has(appJs, 'function startOneShot', '원스톱 유지');

  console.log('\n' + (failures ? '실패 ' + failures + '건' : '모든 테스트 통과'));

  process.exit(failures ? 1 : 0);
})().catch(function (e) {
  console.error(e);
  process.exit(1);
});
