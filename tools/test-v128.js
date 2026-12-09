#!/usr/bin/env node
/* AI TALK v1.2.8 단위 테스트
   실행: PATH=/workspace/build-tools/node/bin:$PATH node tools/test-v128.js
   - 💬 결론 후 연속 대화: 이전 주제·결론·설계·내 의견·앞선 대화를 기억한 프롬프트, 기록 저장, 데모 답변
   - 🔔 챙길 안건 리마인더: 자동 추출 · 저장(ai_talk_reminders_v1) · 새 대화/재방문 알람 배너 · 이어서/나중에/완료
   - 🔠 글자 크기: 기본 16px·줄간격 1.68, 크게 17px 설정과 CSS 반영
   - 버전 1.2.8 / versionCode 10, v1.2.7 기능 회귀 없음 */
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
    result: { raw: '## 🌱 아주 쉬운 설명\n가족 캠핑 준비를 쉽게 합니다.\n\n## 🏆 최종 선정\n**선정: A안 — 한 화면 캠핑**\n\n## 🛠️ 장점 보강 · 단점 제거 설계안\n### 캠핑 앱\n**한 줄 요약**: 한 화면 캠핑 준비\n\n## 🚀 바로 실행 (HTML)\n```html\n<html><body>ok</body></html>\n```' },
    ais: [
      { id: 'claude', presetId: 'claude', name: 'Claude', emoji: '🅰️', color: '#6a5bff', role: '설계', prompt: 'p', model: 'nvidia/nemotron-3.5-lightning:free', baseUrl: '' },
      { id: 'openclaw', presetId: 'openclaw', name: 'OpenClaw', emoji: '🅱️', color: '#0ea5e9', role: '구현', prompt: 'p', model: 'meta/muse-ember-1.1:free', baseUrl: '' }
    ],
    judge: { presetId: 'claude', via: 'Claude', emoji: '⚖️', color: '#8557f0' },
    stage: 3,
    status: 'done',
    stopped: false,
    codeAuto: false,
    code: null,
    chat: [],
    conn: { baseUrl: 'https://openrouter.ai/api/v1' }
  }, extra || {});
}

(async function main() {
  console.log('AI TALK v1.2.8 테스트\n');

  console.log('[1] 버전 · 배포 파일');
  eq(app.APP_VERSION, '1.2.8', 'APP_VERSION = 1.2.8');
  eq(app.APP_VERSION_CODE, 10, 'APP_VERSION_CODE = 10');
  eq(vjson.version, '1.2.8', 'version.json version');
  eq(Number(vjson.versionCode), 10, 'version.json versionCode = 10');
  has(vjson.notes, '연속 대화', 'notes: 연속 대화');
  has(vjson.notes, '기억', 'notes: 챙길 안건 기억');
  has(vjson.notes, '16px', 'notes: 글자 크기');
  has(sw, 'ai-debate-v1.2.8', 'sw.js 캐시 v1.2.8');
  has(indexHtml, 'app.js?v=1.2.8', 'index.html app.js ?v=1.2.8');
  has(indexHtml, 'app.css?v=1.2.8', 'index.html app.css ?v=1.2.8');
  has(indexHtml, 'demo.js?v=1.2.8', 'index.html demo.js ?v=1.2.8');
  has(indexHtml, 'v1.2.8', '상단 버전 표시 v1.2.8');

  console.log('\n[2] 💬 연속 대화 UI · 상태');
  has(indexHtml, 'id="stage-chat"', '결론 뒤 이어서 대화 섹션');
  has(indexHtml, 'id="chat-thread"', '대화 스레드');
  has(indexHtml, 'id="chat-input"', '후속 질문 입력창');
  has(indexHtml, 'id="btn-chat-send"', '보내기 버튼');
  has(indexHtml, 'id="btn-chat-memory"', '📌 기억해 두기 버튼');
  has(indexHtml, 'data-chat-q=', '빠른 질문 칩');
  has(appJs, 'async function sendChat', 'sendChat 구현');
  has(appJs, 'function renderChatThread', 'renderChatThread 구현');
  has(appJs, 'function chatMessages', 'chatMessages 구현');
  has(appJs, 'function updateChatStage', '결론 후 대화창 표시');
  has(appJs, 'captureRemindersFrom(msg.text', '대화 답변에서 안건 자동 추출');
  has(appJs, 'chatOnceChain({', '대화 스트림 끊김 시 단발 재시도');

  const d = baseDebate({ notes: [note('예산은 50만 원 이하로')] });
  d.chat = [
    { role: 'user', text: '아까 그 화면 대신 다른 방식은 없어?', ts: Date.now() - 60000 },
    { role: 'ai', text: '지금 결론은 빠르게 써 보는 쪽에 가까워요.', ts: Date.now() - 50000, name: 'Claude', emoji: '⚖️' }
  ];
  app.__setDebate(d);
  const msgs = app.chatMessages('예산을 30만 원으로 줄이면 어떻게 달라져?', d.chat);
  eq(msgs[0].role, 'system', '첫 메시지는 system');
  has(msgs[0].content, '지난 토론', 'system에 지난 토론 맥락');
  has(msgs[0].content, '주말 가족 캠핑 앱', '맥락에 주제 유지');
  has(msgs[0].content, '선정: A안', '맥락에 결론 유지');
  has(msgs[0].content, '예산은 50만 원 이하로', '맥락에 내 의견 유지');
  has(msgs[0].content, '옆에서 이야기해 주는 다정한 해요체', '대화체 지시');
  eq(msgs[1].role, 'user', '앞선 사용자 발화가 이어짐');
  has(msgs[1].content, '다른 방식은 없어', '앞선 대화 내용 유지');
  eq(msgs[2].role, 'assistant', '앞선 AI 발화가 이어짐');
  eq(msgs[msgs.length - 1].role, 'user', '마지막은 새 질문');
  eq(msgs[msgs.length - 1].content, '예산을 30만 원으로 줄이면 어떻게 달라져?', '새 질문 그대로');

  console.log('\n[3] 💬 대화 말풍선 · 기록 저장');
  const uHtml = app.chatMsgHTML({ role: 'user', text: '예산 줄이면?', ts: Date.now() }, 0);
  has(uHtml, 'chat-msg user', '사용자 말풍선');
  has(uHtml, '예산 줄이면?', '사용자 글');
  const aHtml = app.chatMsgHTML({ role: 'ai', text: '오, 좋은 질문이에요.', ts: Date.now(), name: 'Claude', emoji: '⚖️' }, 1);
  has(aHtml, 'chat-msg ai', 'AI 말풍선');
  has(aHtml, 'Claude', 'AI 이름 표시');
  const streaming = app.chatMsgHTML({ role: 'ai', text: '', streaming: true, name: 'Claude' }, 2);
  has(streaming, 'typing', '쓰는 중 표시');
  const errHtml = app.chatMsgHTML({ role: 'ai', text: '일부', error: '연결이 끊겼어요', name: 'Claude' }, 3);
  has(errHtml, 'data-chat-retry="3"', '실패 시 다시 시도 버튼');
  has(errHtml, '연결이 끊겼어요', '실패 이유 표시');

  const entry = (function () {
    app.__setDebate(baseDebate({
      chat: [
        { role: 'user', text: '질문입니다', ts: 1 },
        { role: 'ai', text: '답변입니다', ts: 2, name: 'Claude' }
      ]
    }));
    return app.currentEntry();
  })();
  eq(entry.chat.length, 2, '기록에 대화 2개 저장');
  eq(entry.chat[0].role, 'user', '기록 대화 role 유지');
  eq(entry.chat[1].text, '답변입니다', '기록 대화 본문 유지');
  has(appJs, "((r.chat || []).length ?", '기록 목록에 대화 배지');
  has(appJs, '이어서 나눈 대화', '기록 상세에 대화 표시');

  console.log('\n[4] 💬 데모 연속 대화');
  const followBudget = DEMO.followup({
    topic: '주말 가족 캠핑 앱', question: '예산을 30만 원으로 줄이면 어떻게 달라져?',
    result: d.result.raw, notes: ['주말에만 쓸 수 있게'], partner: 'Claude', history: []
  });
  has(followBudget, '주말 가족 캠핑 앱', '데모 답변이 주제를 기억');
  has(followBudget, 'A안', '데모 답변이 결론(선정)을 기억');
  has(followBudget, '예산', '예산 질문에 맞춘 답변');
  has(followBudget, '주말에만 쓸 수 있게', '내 의견을 기억');
  has(followBudget, '나중에', '다음에 챙길 한 줄 포함');
  has(followBudget, '화면을 3개에서 2개로', '질문 결에 맞는 구체적 답변');
  const followNext = DEMO.followup({ topic: '주말 가족 캠핑 앱', question: '다음에 뭘 하면 좋을까?', result: d.result.raw, history: [] });
  has(followNext, '오늘은 세 개만', '다음 할 일 질문에 맞춘 답변');
  const followCompare = DEMO.followup({ topic: '주말 가족 캠핑 앱', question: '다른 방식은 없어? 비교해 줘', result: d.result.raw, history: [] });
  has(followCompare, '다른 방식', '비교 질문에 맞춘 답변');
  const followRisk = DEMO.followup({ topic: '캠핑 앱', question: '실패할 위험은 뭐야?', result: d.result.raw, history: [] });
  has(followRisk, '가장 큰 위험', '위험 질문에 맞춘 답변');
  ok(followBudget.length > 150, '데모 답변이 충분히 길다 (' + followBudget.length + '자)');
  has(demoJs, 'followup: function', 'demo.js에 followup 구현');

  console.log('\n[5] 🔔 챙길 안건 자동 추출');
  const sample = [
    '## 🛠️ 설계안',
    '**다음에 챙길 것**: 2주 뒤에 실제로 써 보고 불편한 점을 적어 두고, 예산이 넘으면 무엇을 먼저 줄일지 정해 보면 좋아요.',
    '- 오늘은 목표를 한 문장으로 정해요.',
    '```js',
    '// 나중에 코드에서 확인',
    '```',
    '추후 결제 화면은 확인이 필요해요.'
  ].join('\n');
  const cands = app.extractReminderCandidates(sample, { limit: 3 });
  eq(cands.length, 2, '나중에 챙길 줄만 2개 추출');
  has(cands[0], '2주 뒤에 실제로', '첫 안건 내용');
  lacks(cands[0], '**', '마크다운 표제어 제거');
  lacks(cands[0], '다음에 챙길 것', '“다음에 챙길 것” 라벨 제거');
  has(cands[1], '추후 결제 화면은 확인이 필요해요', '두 번째 안건 내용');
  ok(cands.every(function (c) { return c.indexOf('// 나중에') === -1; }), '코드 블록 안 문장은 제외');
  ok(cands.every(function (c) { return c.length <= 130; }), '안건 길이 제한');
  const dup = app.extractReminderCandidates('나중에 예산을 다시 확인해 보세요.\n나중에 예산을 다시 확인해 보세요.', { limit: 3 });
  eq(dup.length, 1, '같은 안건은 한 번만');
  const limited = app.extractReminderCandidates(['나중에 A를 확인해 보세요.', '다음에 B를 정해야 해요.', '추후 C를 검토가 필요해요.'].join('\n'), { limit: 2 });
  eq(limited.length, 2, '한 답변에서 최대 2개만 담기');
  eq(app.extractReminderCandidates('그냥 평범한 문장입니다.', {}).length, 0, '신호 없는 문장은 담지 않음');

  console.log('\n[6] 🔔 저장 · 중복 · 나중에 다시 알림');
  app.__resetReminders();
  eq(app.getReminders().length, 0, '처음에는 기억함이 비어 있음');
  eq(app.LS_REMINDERS, 'ai_talk_reminders_v1', '저장 키 ai_talk_reminders_v1');
  const r1 = app.addReminder('나중에 견적을 다시 비교해 보기', { topic: '캠핑 앱', source: 'manual' });
  ok(!!r1 && !!r1.id, '안건 저장');
  eq(r1.status, 'open', '저장 상태 open');
  eq(r1.source, 'manual', '직접 저장 표시');
  eq(app.getReminders().length, 1, '저장 후 1개');
  const r2 = app.addReminder('나중에 견적을 다시 비교해 보기', { topic: '캠핑 앱', source: 'manual' });
  eq(app.getReminders().length, 1, '같은 안건은 중복 저장 안 함');
  eq(r2.id, r1.id, '중복이면 기존 안건을 돌려줌');
  app.addReminder('다음에 예산을 다시 확인', { topic: '캠핑 앱' });
  eq(app.getReminders().length, 2, '다른 안건은 추가');
  eq(app.addReminder('짧', {}), null, '4자 미만은 저장 안 함');
  eq(app.openReminders().length, 2, '미결 안건 2개');

  app.snoozeReminder(r1.id);
  const sn = app.getReminders().find(function (x) { return x.id === r1.id; });
  ok(Math.abs(sn.snoozeUntil - (Date.now() + app.REMINDER_SNOOZE_MS)) < 5000, '⏰ 3시간 뒤 다시 알림 예약');
  eq(app.openReminders().length, 1, '나중에 알림 안건은 지금 배너에서 빠짐');
  eq(app.openReminders(Date.now() + app.REMINDER_SNOOZE_MS + 1000).length, 2, '시간이 지나면 다시 올라옴');
  app.completeReminder(r1.id, { quiet: true });
  eq(app.getReminders().find(function (x) { return x.id === r1.id; }).status, 'done', '✅ 완료로 이동');
  eq(app.openReminders().length, 1, '완료한 안건은 배너에서 빠짐');
  eq(app.openReminders(Date.now() + app.REMINDER_SNOOZE_MS + 1000).length, 1, '완료한 안건은 시간이 지나도 안 올라옴');

  console.log('\n[7] 🔔 알람 배너 HTML · 화면 배치');
  const rem = { id: 'r1', text: '나중에 견적을 다시 비교해 보기', topic: '캠핑 앱', ts: Date.now(), status: 'open', snoozeUntil: 0, source: 'auto' };
  const banner = app.reminderBannerHTML(rem, 2);
  has(banner, '🔔', '배너 종 아이콘');
  has(banner, '이어서 볼까요?', '배너 문구');
  has(banner, '나중에 견적을 다시 비교해 보기', '안건 내용 표시');
  has(banner, '캠핑 앱', '주제 표시');
  has(banner, '미결 안건 2개', '남은 안건 수 표시');
  has(banner, 'data-rem="start"', '💬 바로 이어서 토론하기');
  has(banner, '바로 이어서 토론하기', '이어서 버튼 문구');
  has(banner, 'data-rem="snooze"', '⏰ 나중에 다시 알림');
  has(banner, 'data-rem="done"', '✅ 완료');
  has(banner, 'data-rem="list"', '📌 기억함 열기');
  has(indexHtml, 'id="reminder-banner"', '토론 탭 맨 위 배너 자리');
  has(indexHtml, 'id="sheet-memory"', '기억함 시트');
  has(indexHtml, 'id="memory-inline"', '기록 탭 기억함 목록');
  has(indexHtml, 'id="btn-open-memory"', '기억함 열기 버튼');
  has(appJs, 'function renderReminderBanner', '배너 렌더 구현');
  has(appJs, 'function openReminders', '미결 안건 조회');
  has(appJs, 'function resumeReminder', '이어서 시작 구현');
  has(appJs, 'function snoozeReminder', '나중에 다시 알림 구현');
  has(appJs, 'function completeReminder', '완료 처리 구현');
  has(appJs, 'D.notes.push({', '기억한 안건을 내 의견으로 넣고 이어서 시작');
  has(appJs, 'renderReminderBanner();', '새 대화·앱 열기 때 배너 표시');
  const setupBlock = appJs.slice(appJs.indexOf('function refreshSetup'), appJs.indexOf('v1.2.5 — ① 카테고리 가로 탭'));
  has(setupBlock, 'renderReminderBanner', 'refreshSetup(앱 열기)에서 배너 갱신');
  const backBlock = appJs.slice(appJs.indexOf('function backToSetup'), appJs.indexOf('function getHistory'));
  has(backBlock, 'renderReminderBanner', '설정으로 돌아올 때 배너 갱신');

  console.log('\n[8] 🔔 결론·대화에서 자동으로 담기');
  app.__resetReminders();
  app.__setDebate(baseDebate());
  const added = app.captureRemindersFrom('**다음에 챙길 것**: 2주 뒤에 실제로 써 보고 불편한 점을 적어 두고 정해야 해요.', { topic: '캠핑 앱' });
  eq(added.length, 1, '결론에서 안건 1개 자동 저장');
  eq(app.getReminders()[0].topic, '캠핑 앱', '자동 저장에 주제 함께 저장');
  eq(app.getReminders()[0].source, 'auto', '자동 저장 표시');
  const demoSyn = DEMO.synthesis({ topic: '캠핑 앱', panel: baseDebate().ais, proposals: baseDebate().proposals, votes: { A: 2, B: 1 }, moderator: {} });
  has(demoSyn, '다음에 챙길 것', '데모 결론에도 다음에 챙길 줄');
  const demoAdded = app.captureRemindersFrom(demoSyn, { topic: '캠핑 앱' });
  ok(demoAdded.length >= 1, '데모 결론에서도 자동 저장 (' + demoAdded.length + '개)');

  console.log('\n[9] 🔠 글자 크기');
  eq(app.__getSettings().fontScale, 'normal', '기본 글자 크기 = 보통');
  has(css, '--read-fs: 16px', '기본 본문 16px');
  has(css, '--read-lh: 1.68', '기본 줄간격 1.68');
  has(css, 'html[data-fs="large"]', '크게 모드 선택자');
  has(css, '--read-fs: 17px', '크게 모드 17px');
  has(css, '.speech-body {\n  font-size: var(--read-fs);', '제안·비평 본문 확대');
  has(css, '.md {\n  font-size: var(--read-fs);', '결론·쉬운 설명 확대');
  has(css, '#chat-input {\n  flex: 1', '후속 대화 입력창 스타일');
  has(css, 'font-size: 15.5px; line-height: 1.62', '입력창 본문 크기');
  has(css, '.chat-msg .cm-bubble {', '대화 말풍선 본문');
  has(css, 'font-size: var(--read-fs);', '말풍선도 같은 크기 변수');
  has(indexHtml, 'id="btn-font"', '헤더 가 버튼');
  has(indexHtml, 'id="font-seg"', '도구 탭 글자 크기 토글');
  has(indexHtml, 'data-fs="normal"', '보통 16px 선택');
  has(indexHtml, 'data-fs="large"', '크게 17px 선택');
  has(appJs, 'function applyFontScale', 'applyFontScale 구현');
  has(appJs, 'function setFontScale', 'setFontScale 구현');
  has(appJs, 'function cycleFontScale', '헤더 가 버튼 토글');
  has(appJs, 'data-fs', 'html data-fs 적용');
  has(appJs, 'fontScale: \'normal\'', '설정 기본값');
  has(appJs, "s.fontScale = raw.fontScale === 'large'", '설정 저장·복원');

  console.log('\n[10] v1.2.7 기능 회귀 없음');
  app.__setDebate(baseDebate());
  const card = app.buildResultCard(baseDebate().result.raw, { A: 2, B: 1 }, { count: 2, rounds: 2, demo: true, judge: { via: 'Claude' }, appliedAt: Date.now() });
  has(card, '새로고침 · 의견 반영', '결과 카드 새로고침 유지');
  has(card, '✅ 최신 의견 반영 완료', '반영 완료 배지 유지');
  eq(app.opinionRefreshPlan(baseDebate({ status: 'done', notes: [note('주말만')] }), false), 'refine', '내 의견 새로고침 판단 유지');
  ok(app.canAutoFallback('https://openrouter.ai/api/v1', 'nvidia/nemotron-3.5-lightning:free'), '429 자동 우회 유지');
  ok(!app.canAutoFallback('https://openrouter.ai/api/v1', 'deepseek/deepseek-chat:free'), '중국산 제외 유지');
  has(indexHtml, 'id="opinion-input"', '내 의견 입력창 유지');
  has(indexHtml, 'id="code-slot"', '4단계 코드 유지');
  has(indexHtml, 'id="tabbar"', '가로 탭 유지');
  has(appJs, 'function runCodeStage', '4단계 진행 유지');
  has(appJs, 'function refreshWithNotes', '의견 즉시 반영 유지');
  has(appJs, 'function chatOnceChain', '단발·모델 우회 유지');
  const crit = DEMO.critique({ topic: '캠핑 앱', speaker: { presetId: 'claude', name: 'Claude' }, proposals: baseDebate().proposals, round: 1 });
  has(crit, '저는 좋게 봤어요', '데모 비평 대화체 유지');
  const syn = DEMO.synthesis({ topic: '캠핑 앱', panel: baseDebate().ais, proposals: baseDebate().proposals, votes: { A: 2, B: 1 }, moderator: {} });
  has(syn, '제일 마음에 들었어요', '데모 결론 말투 유지');
  ok(syn.indexOf('## 🚀 바로 실행 (HTML)') !== -1, '데모 실행 시안 유지');

  console.log(failures ? '\n실패 ' + failures + '건' : '\n모든 테스트 통과');
  process.exit(failures ? 1 : 0);
})().catch(function (e) {
  console.error('테스트 실행 오류:', e);
  process.exit(2);
});
