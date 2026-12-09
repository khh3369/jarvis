#!/usr/bin/env node
/* AI TALK v1.3.1 단위 테스트
   실행: PATH=/workspace/build-tools/node/bin:$PATH node tools/test-v131.js
   - ① 카톡 채팅방 목록 렌더(그룹 아바타 · 방 제목 · 참여 AI 수 · 마지막 대화 한 줄 · 시각 · 상태 배지)
   - ② 방을 누르면 읽기 전용이 아니라 실제 대화방(restoreRoom)으로 들어가 이어서 대화
   - ③ 챙길 안건 한 줄 슬림 바 + ➕ 새 대화방
   - ④ v1.3.0 핵심 기능 회귀 없음
   - 버전 1.3.1 / versionCode 13 */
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
  console.log('[1] 버전 · 배포 자산 (v1.3.1 / versionCode 13)');
  eq(vjson.version, '1.3.1', 'version.json 1.3.1');
  eq(vjson.versionCode, 13, 'version.json versionCode 13');
  has(vjson.notes, '대화목록', '업데이트 안내에 대화목록');
  has(vjson.notes, '이어서', '업데이트 안내에 이어서 대화');
  eq(app.APP_VERSION, '1.3.1', 'app.js APP_VERSION 1.3.1');
  eq(app.APP_VERSION_CODE, 13, 'app.js APP_VERSION_CODE 13');
  has(sw, 'ai-debate-v1.3.1', '서비스 워커 캐시 v1.3.1');
  has(indexHtml, 'app.js?v=1.3.1', '../../index.html app.js 캐시 쿼리');
  has(indexHtml, 'app.css?v=1.3.1', 'index.html app.css 캐시 쿼리');
  has(indexHtml, 'demo.js?v=1.3.1', 'index.html demo.js 캐시 쿼리');
  has(indexHtml, 'v1.3.1', '상단 버전 표시');
  eq((indexHtml.match(/app\.css\?v=/g) || []).length, 1, 'app.css 링크는 한 번만');
  has(gradle, 'versionCode = 13', '안드로이드 versionCode 13');
  has(gradle, 'versionName = "1.3.1"', '안드로이드 versionName 1.3.1');

  console.log('\n[2] 탭 이름 · 슬림 기억함 바 · ➕ 새 대화방');
  has(indexHtml, '💬</span>대화목록', '탭 이름 💬 대화목록');
  lacks(indexHtml, '📜</span>기록</button>', '옛 📜 기록 탭 제거');
  has(indexHtml, 'aria-label="대화목록"', '대화목록 패널 접근성 이름');
  has(appJs, "history: '대화목록'", 'TAB_LABEL 대화목록');
  has(indexHtml, 'id="memory-card"', '기억함 카드 자리 유지(슬림 바)');
  has(indexHtml, 'class="mem-slim"', '한 줄 슬림 바');
  has(indexHtml, 'id="memory-inline"', '슬림 바 한 줄 내용');
  has(indexHtml, 'id="memory-count"', '안건 개수');
  has(indexHtml, 'id="btn-open-memory"', '기억함 열기 버튼');
  has(indexHtml, '보기 ›', '보기 › 표시');
  has(indexHtml, 'id="btn-new-room"', '➕ 새 대화방 버튼');
  has(indexHtml, '➕ 새 대화방', '새 대화방 문구');
  lacks(indexHtml, '📌 기억함 열기 · 직접 추가하기', '거대한 기억함 카드 버튼 제거');
  has(appJs, "if ($('#btn-new-room')) $('#btn-new-room').addEventListener('click'", '새 대화방 버튼 배선');
  has(appJs, "box.textContent = '🔔 '", '슬림 바는 한 줄 텍스트');
  lacks(appJs, "class=\\\"mem-chip\\\"", '옛 기억함 칩 목록 제거');
  has(css, '.mem-slim {', '슬림 바 스타일');
  has(css, '.room-new', '새 대화방 버튼 스타일');

  console.log('\n[3] 카톡 채팅방 한 줄 렌더 — 아바타 · 제목 · 참여 수 · 마지막 대화 · 시각 · 배지');
  has(appJs, 'function roomItemHTML', 'roomItemHTML 구현');
  has(appJs, 'function chatRoomOf', 'chatRoomOf 구현');
  has(appJs, 'function chatRooms', 'chatRooms 구현');
  has(appJs, 'function roomAvatarHTML', '그룹 아바타 구현');
  has(appJs, 'function roomTimeLabel', '카톡식 시각 구현');
  has(appJs, 'function roomBadge', '상태 배지 구현');
  has(appJs, 'function roomPreviewText', '마지막 대화 미리보기 구현');

  const room = app.chatRoomOf(rec(), { now: NOW });
  eq(room.aiCount, 5, '참여 AI 수 5');
  eq(room.time, '10:35', '오늘은 시:분');
  eq(room.badge.text, '✅ 완성', '완성 코드가 있으면 ✅ 완성');
  eq(room.preview, 'Claude: 예산을 줄이면 장비는 빌리는 쪽이 좋아요.', '마지막에 나눈 대화가 미리보기');
  const html = app.roomItemHTML(room);
  has(html, 'class="room-item', '방 한 줄');
  has(html, 'class="rav group"', '그룹 아바타(겹침)');
  has(html, 'aria-label="참여 AI 5명"', '아바타 접근성 이름에 참여 수');
  has(html, '<b class="room-title">주말 가족 캠핑 앱</b>', '방 제목 굵게');
  has(html, 'class="room-n" aria-label="참여 AI 5명">5</span>', '참여 AI 수 숫자 5');
  has(html, 'Claude: 예산을 줄이면', '미리보기 한 줄');
  has(html, '<span class="room-time">10:35</span>', '마지막 대화 시각');
  has(html, 'room-badge done">✅ 완성', '상태 배지');
  has(html, 'data-del="r-cap"', '방 나가기 ✕');
  has(html, '>✕</button>', '✕ 표시');
  has(html, 'data-more="r-cap"', '읽기 전용 ⋯');
  has(html, 'role="button"', '방은 버튼 역할');
  has(html, 'tabindex="0"', '키보드로도 열 수 있음');

  /* 아바타: 3개 겹침 + 나머지 +2 */
  const av = app.roomAvatarHTML(AI5, 5);
  has(av, '🤖', '첫 AI 아이콘');
  has(av, '🧠', '둘째 AI 아이콘');
  has(av, '✨', '셋째 AI 아이콘');
  eq((av.match(/class="rav-c"/g) || []).length, 3, '겹치는 아이콘 3개');
  has(av, '<i class="rav-more">+2</i>', '나머지는 +2');

  /* 시각 표기 */
  eq(app.roomTimeLabel(new Date(2026, 11, 9, 10, 35).getTime(), NOW), '10:35', '오늘 10:35');
  eq(app.roomTimeLabel(new Date(2026, 11, 8, 23, 10).getTime(), NOW), '어제', '어제');
  eq(app.roomTimeLabel(new Date(2026, 11, 6, 9, 0).getTime(), NOW), '12월 6일', '그 전은 날짜');
  eq(app.roomTimeLabel(new Date(2025, 11, 9, 9, 0).getTime(), NOW), '2025. 12. 9.', '해가 바뀌면 연도');
  eq(app.roomTimeLabel(0, NOW), '', '시각이 없으면 빈 문자열');

  /* 배지 */
  eq(app.roomBadge({ result: '선정: A', chat: [] }, {}).text, '💬 이어서 가능', '결론만 있으면 💬 이어서 가능');
  eq(app.roomBadge({ status: 'running', proposals: [] }, { current: true }).text, '⏳ 대화 중', '지금 돌고 있으면 ⏳ 대화 중');
  eq(app.roomBadge({ proposals: [{ text: 'x' }] }, {}).text, '📝 기록', '제안만 있으면 📝 기록');

  /* 미리보기 우선순위 */
  eq(app.roomPreviewText({ chat: [{ role: 'user', text: '내 질문이야', ts: 1 }] }), '나: 내 질문이야', '내 말은 나: 로');
  has(app.roomPreviewText({ result: '🏆 최종 선정: B안 · 간단한 표' }), '🏆', '결론은 🏆 로');
  eq(app.roomPreviewText({ proposals: [{ text: '첫 제안' }], chat: [] }), '첫 제안', '대화·결론이 없으면 제안');
  eq(app.roomPreviewText(null), '아직 대화가 없습니다', '빈 기록');

  /* 목록 정렬 · 지금 방 포함 */
  app.__setHistory([rec({ id: 'old', updatedAt: NOW - 86400000 * 2, chat: [] })]);
  app.__setDebate(null);
  const list = app.chatRooms(NOW);
  eq(list.length, 1, '기록 1개 = 방 1개');
  eq(list[0].id, 'old', '기록에서 온 방');
  app.__setDebate({
    id: 'live', createdAt: TODAY_10_00, topic: '여수 숙소 고르기', rounds: 1, demo: true,
    ais: AI5, proposals: [{ text: '제안' }], critiques: [], votes: {}, result: null, notes: [],
    chat: [{ role: 'ai', name: 'Gemini', text: '숙소는 해안가가 좋아요.', ts: NOW - 60000 }],
    code: null, status: 'done'
  });
  const list2 = app.chatRooms(NOW);
  eq(list2.length, 2, '지금 방 + 기록 = 2개');
  eq(list2[0].id, 'live', '최근 대화 순으로 지금 방이 맨 위');
  ok(list2[0].current === true, '지금 방 표시');
  has(app.roomItemHTML(list2[0]), 'room-badge now">지금', '지금 배지');
  app.__setDebate(null);

  console.log('\n[4] 방을 누르면 실제 대화방으로 들어가 이어서 대화 (읽기 전용 아님)');
  const listenerBlock = appJs.slice(appJs.indexOf("$('#history-list').addEventListener('click'"), appJs.indexOf("$('#history-list').addEventListener('keydown'"));
  has(listenerBlock, 'openRoomFromList(item.dataset.id)', '방 클릭 → openRoomFromList');
  lacks(listenerBlock, 'openRecord(item.dataset.id)', '방 클릭으로 읽기 전용을 열지 않음');
  has(listenerBlock, 'data-more', '⋯ 는 읽기 전용 기록');
  has(listenerBlock, 'leaveRoom(del.dataset.del)', '✕ 는 방 나가기(확인)');
  has(appJs, 'function openRoomFromList', 'openRoomFromList 구현');
  has(appJs, 'restoreRoom(rec);', 'openRoomFromList 가 restoreRoom 호출');
  has(appJs, 'function focusContinue', '이어서 칠 입력창 포커스 구현');
  has(appJs, "if (!opts || opts.focus !== false) focusContinue();", '방 복원 뒤 자동 포커스');
  has(appJs, 'function continueTarget', '이어서 칠 입력창 선택');
  has(appJs, 'function leaveRoom', '방 나가기 구현');
  has(appJs, '대화 내용은 기기에만 저장되어 있어 되돌릴 수 없습니다', '나가기 전 확인 문구');

  /* 실제 복원: 기록 → 대화방(D) */
  app.__setHistory([rec()]);
  app.__setDebate(null);
  const opened = app.openRoomFromList('r-cap');
  eq(opened, true, '방 열기 성공');
  /* restoreRoom 이 만든 D는 chatRooms()/continueTarget() 로 검증 */
  const restored = app.chatRooms(NOW).find(function (r) { return r.id === 'r-cap'; });
  ok(!!restored, '복원된 방이 목록에 있음');
  eq(restored.current, true, '지금 열린 방이 됨');
  eq(restored.aiCount, 5, '참여 AI 5명 그대로');
  eq(restored.preview, 'Claude: 예산을 줄이면 장비는 빌리는 쪽이 좋아요.', '이어서 나눈 대화도 그대로');
  eq(restored.badge.text, '✅ 완성', '완성 코드도 그대로');

  /* 이어서 칠 입력창: 결론이 있으면 대화 입력창(카드형) / 단톡방이면 메시지 입력창 */
  app.__setChatStyle('card');
  eq(app.continueTarget(), '#chat-input', '카드형 = 이어서 대화 입력창');
  app.__setChatStyle('bubble');
  eq(app.continueTarget(), '#opinion-input', '단톡방 = 메시지 입력창');
  app.__setDebate(null);
  eq(app.continueTarget(), '#opinion-input', '방이 없으면 의견 입력창');

  /* 결론 뒤 입력은 새 의견이 아니라 이어서 대화로 */
  has(appJs, "if (D.result && (D.status === 'done' || D.status === 'stopped')) {", '결론 뒤 입력 분기 유지');
  has(appJs, 'sendChat(t, atts);', '결론 뒤에는 이어서 대화(sendChat)');
  has(appJs, 'function renderChatThread', '이어서 대화 스레드 유지');

  /* 기존 기능 유지 — 3단계 카드의 바로 실행·설계안 복사·결과 복사 */
  const resCard = app.buildResultCard('🏆 최종 선정: A안 · 캠핑\n\n## 🛠️ 설계안\n- 체크리스트', { A: 2 }, { count: 5, rounds: 1, demo: true, judge: { via: 'Claude' }, code: true });
  has(resCard, '바로 실행', '방 안에서 🚀 바로 실행 유지');
  has(appJs, '🛠️ 설계안 복사', '설계안 복사 유지');
  has(appJs, '결과 복사', '결과 복사 유지');
  has(appJs, 'function copyDesignFor', '설계안 복사 구현 유지');

  console.log('\n[5] v1.3.0 핵심 기능 회귀 없음');
  ['runCodeSim', 'codeDesignMessages', 'codeFinalMessages', 'simulateGeneratedApp', 'simLoop',
    'startOneShot', 'talkSend', 'sendChat', 'analyzeApk',
    'restoreRoom', 'beginNewRoom', 'carrySummary', 'detectNewTopic', 'renderRoomBar', 'roomList', 'activateRoom'].forEach(function (fn) {
    ok(typeof app[fn] === 'function', fn + ' 유지', typeof app[fn]);
  });
  ['runCodeStage', 'openCodeRun', 'refineWithNotes', 'rerunSimulation'].forEach(function (fn) {
    has(appJs, 'function ' + fn, fn + ' 구현 유지');
  });
  has(indexHtml, 'id="onestop"', '⚡원스톱 스위치 유지');
  has(indexHtml, 'id="btn-oneshot"', '원스톱 버튼 유지');
  has(indexHtml, 'id="result-slot"', '결과 카드 유지');
  has(indexHtml, 'id="code-slot"', '4단계 코드 유지');
  has(indexHtml, 'id="stage-chat"', '연속 대화 섹션 유지');
  has(indexHtml, 'id="chat-thread"', '대화 스레드 유지');
  has(indexHtml, 'id="sheet-detail"', '읽기 전용 상세 시트 유지');
  has(indexHtml, 'id="modal-room"', '새 대화방 모달 유지');
  has(indexHtml, 'id="room-bar-slot"', '대화방 전환 바 유지');
  has(appJs, 'function simLoop', '시뮬레이션 루프 유지');
  const loopSeen = [];
  const loopOut = await app.simLoop({
    html: '<html><body><h1>ok</h1></body></html>',
    simulate: async function () { return { pass: false, errors: [{ kind: 'syntax', message: '문법 오류' }], warnings: [] }; },
    fix: async function () { return { html: '<html><body><h1>고침</h1></body></html>', text: '고침' }; },
    onRun: function (r, n) { loopSeen.push('run' + n + ':' + (r.pass ? 'pass' : 'fail')); },
    onFix: function (f, n) { loopSeen.push('fix' + n); }
  });
  eq(loopSeen.join(' → '), 'run1:fail → fix1 → run2:fail → fix2 → run3:fail', '시뮬레이션 루프 순서 유지');
  eq(loopOut.attempts, 3, '루프 상한 유지');
  const demoProposal = DEMO.proposal({ topic: 'x', speaker: { presetId: 'claude' }, panel: [] });
  ok(demoProposal && demoProposal.text.length > 20, '데모 제안 유지');
  const demoFinal = DEMO.codeFinal({ topic: '캠핑', target: '캠핑 앱', design: '한 화면', reviews: '(없음)' });
  ok(!!demoFinal.html && demoFinal.html.indexOf('<html') !== -1, '데모 4-3 HTML 유지');

  console.log('\n[6] 문구 · 스타일 정리');
  has(css, '.room-title', '제목 스타일');
  has(css, '.room-preview', '미리보기 한 줄 말줄임');
  has(css, 'text-overflow: ellipsis', '말줄임');
  has(css, '.room-badge.done', '✅ 완성 배지 스타일');
  has(css, '.rav.group .rav-c', '아바타 겹침 스타일');
  has(css, '.roomlist {', '목록 컨테이너');
  has(css, '@media (max-width: 360px)', '작은 화면 대응');

  console.log('\n[11] 빈 초안 실패 처리 · 📱 앱 만들기 · 쉬운 말 UI');
  has(appJs, '빈 응답 · 다시 받는 중', '빈 응답은 다시 받기');
  has(appJs, '작성 실패 · 🔄 다시 받기', '실패 상태 표시');
  has(appJs, 'const hasText = !!String(c.designs[i].text || \'\').trim();', 'text가 비면 성공 아님');
  has(appJs, "b.textContent = '🔄 다시 받기'", '카드 다시 받기 버튼');
  has(appJs, 'chatOnceChain({', '빈 응답 자동 재시도');
  has(app.codeRecordHTML({ designs: [{ name: 'Claude', text: '  ', html: '' }], reviews: [], final: null }), '작성 실패', '기록에서도 빈 초안은 실패');
  has(app.codeCardHTML(0, { name: 'Claude', emoji: '🧠', color: '#d97757' }, '구조'), 'Claude 첫 코드', '첫 코드라는 쉬운 이름');
  has(app.draftActionsHTML(0), '👁️ 전체 코드 보기', '첫 코드 카드에 전체 보기');
  has(app.draftActionsHTML(0), '💾 .html 저장', '첫 코드 카드에 저장');
  has(app.codeRecordHTML({ designs: [{ name: 'Claude', text: '설명', html: '<html></html>' }], reviews: [], final: null }), 'data-recdraft="view"', '기록 첫 코드에도 전체 보기');

  has(indexHtml, 'id="sheet-appmake"', '앱 만들기 시트');
  has(indexHtml, '📱 이 코드로 앱 만들기', '앱 만들기 제목');
  has(indexHtml, 'data-appmake="run"', '① 바로 실행');
  has(indexHtml, 'data-appmake="save"', '② .html 저장');
  has(indexHtml, 'data-appmake="apk"', '③ APK 제작용 복사');
  has(appJs, 'function openAppMake', '앱 만들기 열기');
  has(appJs, 'function activeCodeRecord', '기록 상세·복원된 방 공통 코드 카드');
  has(appJs, "document.addEventListener('click', function (e) {", '문서 수준 코드 카드 처리');
  ok(typeof app.activeCodeRecord === 'function', 'activeCodeRecord 내보냄');
  app.__setDebate({ id: 'x', topic: '캠핑', code: { designs: [{ html: '<html></html>', name: 'Claude', text: 'x' }], reviews: [], final: { html: '<html></html>' } } });
  const acr = app.activeCodeRecord();
  ok(acr && acr.code && acr.topic === '캠핑', '복원된 방에서는 지금 방 코드를 쓴다');
  app.__setDebate(null);
  has(appJs, 'function appMakeAction', '앱 만들기 동작');
  has(appJs, 'function openCodeRunFull', '전체화면 실행');
  has(appJs, 'class="btn primary makeapp-btn" data-res="makeapp"', '결과·완성 카드에 큰 앱 만들기 버튼');
  has(appJs, 'data-reccode="makeapp"', '기록에도 앱 만들기 버튼');
  has(appJs, 'app-full', '전체화면 앱 모드');
  const apkReq = app.apkBuildRequestText('<html>x</html>', '내 앱');
  has(apkReq, 'APK', 'APK 요청 문구');
  has(apkReq, '```html', '전체 코드 포함');
  has(apkReq, '<html>x</html>', '코드 그대로');
  has(css, '.makeapp-btn', '큰 앱 만들기 버튼 스타일');
  has(css, '.appmake-opt', '앱 만들기 선택지 스타일');
  has(css, '.modal-preview.app-full', '전체화면 미리보기 스타일');

  has(indexHtml, '아이디어 모으기', '1️⃣ 쉬운 이름');
  has(indexHtml, '서로 다듬기', '2️⃣ 쉬운 이름');
  has(indexHtml, '최종 정리', '3️⃣ 쉬운 이름');
  has(indexHtml, '앱 만들기 · 자동 점검', '4️⃣ 쉬운 이름');
  lacks(indexHtml, '독립 제안', '어려운 표현 제거');
  has(appJs, '첫 코드 만들기', '4-1 쉬운 이름');
  has(appJs, '함께 점검하기', '4-2 쉬운 이름');
  has(appJs, '<span class="cs-num">①</span>', '단계 숫자 ①');
  has(indexHtml, 'roomlist-hint', '목록 안내 문구');
  has(indexHtml, '➕ 새 대화방', '새 대화방 문구');

  console.log('\n[7] 🧠 생각 정리 (쟁점 · 결론 · 미정)');
  has(indexHtml, 'id="think-board"', '생각 정리 패널');
  has(indexHtml, '🧠', '생각 정리 아이콘');
  has(indexHtml, '쟁점', '쟁점 항목');
  has(indexHtml, 'id="think-body"', '생각 정리 본문');
  has(appJs, 'function thinkBoardModel', '쟁점·결론·미정 모델');
  has(appJs, 'function thinkBoardHTML', '생각 정리 렌더');
  has(appJs, 'function renderThinkBoard', '생각 정리 갱신');
  has(appJs, 'openReminders()', '미정은 기억함과 연동');
  has(appJs, 'renderThinkBoard();', '방 바·기억함 갱신 때 생각 정리도 갱신');
  has(css, '.think-board', '생각 정리 스타일');
  has(css, '.tb-concl', '결론 강조 스타일');
  has(css, '.think-board[open]', '접이식(펼침) 표시');

  app.__setDebate({
    id: 'think1', topic: '캠핑 앱', proposals: [
      { name: 'ChatGPT', text: 'A안은 가족 캠핑 체크리스트와 준비물 목록입니다' },
      { name: 'Claude', text: 'B안은 날씨 연동과 장비 대여까지 넣습니다' }
    ],
    result: { raw: '🏆 최종 선정: A안 · 체크리스트\n\n## 쉬운 설명\n좋아요' }, critiques: [], chat: [], notes: [],
    ais: [{ name: 'ChatGPT', emoji: '🤖' }]
  });
  const tm = app.thinkBoardModel();
  eq(tm.issues.length, 2, '쟁점 2개(참여 AI 제안)');
  eq(tm.conclusion, 'A안 · 체크리스트', '결론은 최종 선정 줄');
  has(app.thinkSummaryText(), '쟁점 2', '한 줄 요약에 쟁점 수');
  has(app.thinkSummaryText(), '결론 ✓', '결론 있음 표시');
  ok(tm.pending.length >= 0, '미정 목록(기억함 연동)');
  const tb = app.thinkBoardHTML();
  has(tb, '⚖️ 쟁점', '쟁점 섹션');
  has(tb, 'A안은 가족 캠핑', '쟁점 내용');
  has(tb, '✅ 결론', '결론 섹션');
  has(tb, 'A안 · 체크리스트', '결론 내용');
  has(tb, '⏳ 미정', '미정 섹션');
  app.__resetReminders();
  app.addReminder('다음 주에 텐트 렌트 견적 다시 보기', { topic: '캠핑 앱' });
  const tm2 = app.thinkBoardModel();
  ok(tm2.pending.length >= 1, '기억함에 담은 안건이 미정에 뜸');
  has(app.thinkBoardHTML(), '텐트 렌트', '미정 내용 표시');
  has(app.thinkBoardHTML(), 'data-think="memory"', '미정 → 기억함 이동');
  app.__resetReminders();
  app.__setDebate(null);

  console.log('\n[8] 전체 코드 무생략 출력 · 📋 복사 · 💾 .html 저장 · 👁️ 전체 보기');
  has(appJs, 'FULL_CODE_RULE', '전체 코드 규칙 상수');
  has(app.FULL_CODE_RULE, '생략', '생략 금지 문구');
  has(app.FULL_CODE_RULE, '<!DOCTYPE html>', 'DOCTYPE부터');
  has(app.FULL_CODE_RULE, '</html>', '까지');
  has(app.FULL_CODE_RULE, '100%', '100% 완전 출력');
  eq(app.CODE_MAX_TOKENS, 16000, '출력 토큰 16000');
  has(appJs, 'body.max_tokens = Number(opts.maxTokens)', '요청에 max_tokens');
  ok((appJs.match(/maxTokens: CODE_MAX_TOKENS/g) || []).length >= 3, '4-1·4-3(스트림/단발/재시도)에 토큰 지정');
  has(appJs, "max_tokens|unsupported", 'max_tokens 미지원 모델은 빼고 재시도');

  app.__setDebate({
    id: 'code1', topic: '주말 가족 캠핑 앱', mode: 'normal', proposals: [{ text: 'A', name: 'ChatGPT' }],
    critiques: [], votes: {}, notes: [], chat: [], ais: [{ name: 'ChatGPT', emoji: '🤖', prompt: '' }],
    result: { raw: '선정: A' }, rounds: 1, demo: true,
    code: { designs: [], reviews: [], final: { html: '<!DOCTYPE html><html><body>ok</body></html>', text: '', via: '데모' } }
  });
  const dev = app.codeDesignMessages({ name: 'ChatGPT', prompt: '', presetId: 'chatgpt' }, 0);
  has(dev[0].content, '생략', '4-1 프롬프트에 생략 금지');
  has(dev[0].content, '<!DOCTYPE html>', '4-1 프롬프트에 전체 코드 지시');
  const finMsg = app.codeFinalMessages('(검증 없음)');
  has(finMsg[0].content, '생략', '4-3 프롬프트에 생략 금지');
  has(finMsg[0].content, '100%', '4-3 프롬프트에 100% 완전');

  const act = app.codeActionHTML('live');
  has(act, '📋 전체 코드 복사', '전체 코드 복사');
  has(act, '💾 .html 파일로 저장', '파일로 저장');
  has(act, '👁️ 전체 코드 보기', '전체 코드 보기');
  has(act, 'data-res="codecopyall"', '지금 화면 복사 버튼');
  has(act, 'data-res="codesave"', '지금 화면 저장 버튼');
  has(act, 'data-res="codeview"', '지금 화면 보기 버튼');
  const actRec = app.codeActionHTML('record');
  has(actRec, 'data-reccode="copyall"', '기록 복사 버튼');
  has(app.codeRecordHTML({ final: { html: '<html></html>', via: 'x' }, designs: [], reviews: [] }), '전체 코드 보기', '기록 4-3 카드에 전체 보기');
  has(app.buildResultCard('선정: A안', { A: 1 }, { count: 1, rounds: 1, demo: true, judge: { via: 'Claude' }, code: true }), '💾 .html 파일로 저장', '결과 화면에도 저장 버튼');
  eq(app.codeFileName('주말 가족 캠핑 앱'), '주말-가족-캠핑-앱.html', '파일 이름은 방 주제');
  eq(app.codeFileName(''), 'ai-talk.html', '주제가 없으면 기본 이름');
  eq(app.codeFileName('a/b:c*d'), 'a-b-c-d.html', '파일 이름에 못 쓰는 문자 제거');
  ok(app.currentCodeHtml().indexOf('<!DOCTYPE html>') === 0, '현재 완성 코드 HTML');

  has(indexHtml, 'id="modal-code"', '전체 코드 보기 모달');
  has(indexHtml, 'id="code-view-code"', '코드 전체 본문');
  has(indexHtml, 'data-codewatch="copy"', '보기 화면 복사');
  has(indexHtml, 'data-codewatch="save"', '보기 화면 저장');
  has(appJs, 'function openCodeViewer', '전체 코드 보기 구현');
  has(appJs, 'function closeCodeViewer', '코드 보기 닫기');
  has(appJs, 'function saveCodeFile', '파일 저장 구현');
  has(appJs, 'function copyAllCode', '전체 코드 복사 구현');
  has(appJs, 'new Blob([code]', '웹은 Blob 다운로드');
  has(appJs, 'AndroidBridge.saveFile', 'APK는 AndroidBridge 저장');
  has(css, '.code-view-pre', '코드 뷰어 스타일(스크롤)');
  has(css, 'white-space: pre', '줄바꿈 그대로');
  has(fs.readFileSync(path.join(__dirname, '..', '..', 'ai-debate-android', 'app', 'src', 'main', 'java', 'com', 'khh3369', 'aidebate', 'MainActivity.kt'), 'utf8'), 'fun saveFile(name: String, content: String)', '안드로이드 저장 브리지');

  console.log('\n[9] 💙 카톡 하늘색 채팅 배경');
  has(css, '#aec6d8', '하늘색 배경 #aec6d8');
  has(css, '#view-debate.talk-on .talk-wrap', '대화방 채팅 영역에 적용');
  has(css, '[data-theme="dark"] #view-debate.talk-on .talk-wrap', '다크 모드는 어두운 톤 유지');
  has(css, 'var(--talk-mine)', '노란 내 말풍선 유지');
  has(css, '.chat-msg.ai .cm-bubble', '흰 AI 말풍선 유지');

  console.log('\n[10] 문구 · 스타일 정리');
  has(css, '.room-item {', '채팅방 한 줄 스타일');

  console.log('\n' + (failures ? '실패 ' + failures + '건' : '모든 테스트 통과'));
  process.exit(failures ? 1 : 0);
})().catch(function (e) {
  console.error(e);
  process.exit(1);
});
