#!/usr/bin/env node
/* JARVIS ONE v1.4.1 — 단위 테스트
   실행: PATH=/workspace/build-tools/node/bin:$PATH node tools/test-v141.js

   ① 버전·배포 자산 (1.4.1 / versionCode 6)
   ② 질문 의도 분류 (이름 짓기·비교·제작·원인 분석·설명·글쓰기·계획·일상)
   ③ 프롬프트 탈정형화 — 고정 3단 틀 제거 + 사고 프레임·맹점·자기 점검
   ④ 체험 모드 기본 OFF — 키 없으면 nokey 오류(예시 답변 금지)
   ⑤ 체험 모드 ON — 의도에 맞는 예시 답변 (이름/비교/설명/일반)
   ⑥ 열쇠 없음 카드 — 두 버튼(무료 키 · 체험 모드)
   ⑦ 기존 AI TALK(debate) 키 가져오기
   ⑧ AI 브랜드 로고 아바타 (SVG) — 전 AI 공통
*/
'use strict';

const path = require('path');
const fs = require('fs');

/* localStorage 스텁 (core.js 는 호출 시점에 읽습니다) */
const store = {};
global.localStorage = {
  getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
  setItem: function (k, v) { store[k] = String(v); },
  removeItem: function (k) { delete store[k]; }
};

const JS = path.join(__dirname, '..', 'web', 'js');
require(path.join(JS, 'core.js'));
require(path.join(JS, 'avatars.js'));
require(path.join(JS, 'engine.js'));
require(path.join(JS, 'data-dt.js'));
require(path.join(JS, 'data.js'));
require(path.join(JS, 'intent.js'));

const J = global.J;
let fails = 0;
function ok(c, label, extra) {
  if (c) console.log('  ✓ ' + label);
  else { fails++; console.log('  ✗ ' + label + (extra !== undefined ? '  ← ' + JSON.stringify(extra) : '')); }
}
function eq(a, b, label) { ok(a === b, label, { actual: a, expected: b }); }
function has(hay, needle, label) { ok(String(hay).indexOf(needle) !== -1, label, 'not found: ' + needle); }
function lacks(hay, needle, label) { ok(String(hay).indexOf(needle) === -1, label, 'unexpected: ' + needle); }

const WEB = path.join(__dirname, '..', 'web');
const indexHtml = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8');
const swJs = fs.readFileSync(path.join(WEB, 'sw.js'), 'utf8');
const gradle = fs.readFileSync(path.join(__dirname, '..', 'android', 'app', 'build.gradle.kts'), 'utf8');

const Q_NAME = '자비스원과 같은 의미를 가진 이름으로 변경하고 싶어 이름을 만들어';

(async () => {

  console.log('\n[1] 버전 · 배포 자산');
  eq(J.VERSION, '1.4.1', 'core.js 버전 1.4.1');
  ok(indexHtml.indexOf('js/core.js?v=1.4.1') !== -1, 'index.html 자산 쿼리 v=1.4.1');
  ok(indexHtml.indexOf('js/avatars.js?v=1.4.1') !== -1, 'index.html 에 브랜드 아바타 모듈 포함');
  has(swJs, "jarvis-one-v1.4.1", '서비스워커 캐시 v1.4.1');
  has(swJs, './js/avatars.js', '서비스워커 자산에 avatars.js');
  has(gradle, 'versionCode = 6', 'APK versionCode 6');
  has(gradle, 'versionName = "1.4.1"', 'APK versionName 1.4.1');
  lacks(indexHtml, 'data-theme="light"><script', 'index.html 구조 유지');

  console.log('\n[2] 질문 의도 분류');
  eq(J.intentClass(Q_NAME).kind, 'naming', '사용자 실제 질문 → 이름 짓기');
  eq(J.intentClass('자비스원이라는 이름 대신 다른 이름 후보 추천해줘').kind, 'naming', '이름 후보 → 이름 짓기');
  eq(J.intentClass('전기차 vs 하이브리드, 지금 뭐 살까?').kind, 'compare', 'vs → 비교·선택');
  eq(J.intentClass('할 일을 적으면 남는 메모 앱을 만들어줘').kind, 'build', '앱 만들어줘 → 제작·구현');
  eq(J.intentClass('로그인이 자꾸 안 돼요. 왜 안 되는 거지?').kind, 'debug', '안 돼 → 원인 분석');
  eq(J.intentClass('이게 무슨 뜻이야?').kind, 'explain', '뜻 → 설명');
  eq(J.intentClass('유튜브 요약해서 블로그 글로 써줘').kind, 'write', '블로그 글 → 글쓰기');
  eq(J.intentClass('여수 여행 2박3일 일정 계획 짜줘').kind, 'plan', '일정 계획 → 계획');
  eq(J.intentClass('안녕 반가워').kind, 'everyday', '인사 → 일상');
  ok(J.intentClass('').kind === 'general', '빈 입력 → 일반');
  eq(J.intent.parse(Q_NAME).kind, 'naming', 'intent.parse 에도 의도가 담김');
  ok(J.intentClass('이름을 지어줘').guide.indexOf('할 일 3가지') !== -1, '이름 의도 안내가 고정 틀을 금지');

  console.log('\n[3] 프롬프트 탈정형화');
  const room = { topic: Q_NAME, reverse: false };
  const aiClaude = J.talkAI('claude');
  const aiChat = J.talkAI('chatgpt');
  const prop = J.P.proposalSystem(aiClaude, room, { agents: true });
  lacks(prop, '바로 할 일 3', '1라운드 프롬프트: "바로 할 일 3" 강제 없음');
  lacks(prop, '한 줄 결론', '1라운드 프롬프트: "한 줄 결론" 강제 없음');
  has(prop, '사고 프레임', '1라운드에 사고 프레임');
  has(prop, '질문의 의도', '1라운드에 의도 안내');
  has(prop, '스스로 한 번 점검', '1라운드에 자기 점검');
  const crit = J.P.critiqueSystem(aiClaude, ['제미나이', '챗GPT'], room);
  has(crit, '맹점', '2라운드: 맹점 짚기');
  has(crit, '더 나은 대안', '2라운드: 더 나은 대안');
  has(crit, '스스로 약했던 점', '2라운드: 자기 반성');
  lacks(crit, '동의하는 부분', '2라운드: 옛 고정 틀 제거');
  const syn = J.P.synthesisSystem(['챗GPT', '클로드'], room);
  lacks(syn, '바로 할 일 3개', '3라운드: "바로 할 일 3개" 강제 없음');
  has(syn, '질문의 의도', '3라운드: 의도 기반 형식');
  const chatSys = J.P.chatSystem(aiChat, room, { first: false });
  has(chatSys, '받아친다', '단톡방: 앞사람 받아치기');
  has(chatSys, '스스로 한 번 점검', '단톡방: 스스로 한 번 더 점검');
  has(J.P.chatSummarySystem(['챗GPT', '클로드'], room), '더 나은 결론', '단톡방 마무리: 더 나은 결론');
  const frames = J.TALK_AI.map(function (a) { return a.frame && a.frame.name; });
  ok(frames.filter(Boolean).length === J.TALK_AI.length, '모든 참여 AI에 사고 프레임');
  eq(new Set(frames).size, J.TALK_AI.length, '프레임이 서로 겹치지 않음', frames);
  eq(J.defaultParticipants().length, 4, '기본 참여 AI 4명');
  const st1 = fs.readFileSync(path.join(JS, 'data-dt.js'), 'utf8');
  has(st1, '의도를 읽는다', '드림팀 조사 단계: 의도 적응 지시');

  console.log('\n[4] 체험 모드 기본 OFF');
  J.load();
  eq(J.ST.settings.trial, false, '기본 설정 trial=false');
  eq(J.demoActive(), false, '열쇠 없어도 체험 모드는 OFF');
  eq(J.aiReady(), false, '키 없음 + 체험 OFF → ready=false');
  let nokeyKind = '';
  try {
    await J.ai.ask({ kind: 'jarvis', messages: [{ role: 'user', content: Q_NAME }] });
  } catch (e) { nokeyKind = e.kind; }
  eq(nokeyKind, 'nokey', '키 없이 ask → nokey 오류(예시 답변 안 냄)');
  ok(J.aiFriendly({ kind: 'nokey' }).indexOf('아직 API 키가 연결되지 않아') !== -1, '안내 문구 정확');

  console.log('\n[5] 체험 모드 ON — 의도에 맞는 예시 답변');
  J.ST.settings.trial = true;
  eq(J.demoActive(), true, 'trial=true → demoActive');
  eq(J.aiReady(), true, 'trial=true → ready');
  const nameAns = await J.ai.ask({ kind: 'jarvis', messages: [{ role: 'user', content: Q_NAME }] });
  has(nameAns, '이름 후보', '이름 질문 → 이름 후보');
  lacks(nameAns, '바로 할 일 3가지', '이름 질문에 고정 3가지 목록 없음');
  lacks(nameAns, '한 줄 결론', '이름 질문에 "한 줄 결론" 없음');
  has(nameAns, '체험 모드', '체험 모드 표시');
  const cmpAns = await J.ai.ask({ kind: 'jarvis', messages: [{ role: 'user', content: '전기차 vs 하이브리드, 지금 뭐 살까?' }] });
  has(cmpAns, '| 기준 |', '비교 질문 → 비교 표');
  has(cmpAns, '추천', '비교 질문 → 추천');
  const expAns = await J.ai.ask({ kind: 'jarvis', messages: [{ role: 'user', content: '이게 무슨 뜻이야?' }] });
  has(expAns, '한 줄로', '설명 질문 → 개념 설명');
  const genAns = await J.ai.ask({ kind: 'jarvis', messages: [{ role: 'user', content: '자비스원 좀 더 좋게 만들려면?' }] });
  lacks(genAns, '바로 할 일 3가지', '일반 질문에도 고정 3가지 없음');
  /* 프레임마다 답이 달라야 */
  const demoFrames = ['본질·구조 분석', '창의·발상 전환', '현실·사실 검증', '비판·리스크']
    .map(function (f) { return J.demoText({ kind: 'proposal', topic: Q_NAME, frame: f }); });
  eq(new Set(demoFrames).size, 4, '프레임 4개 예시 답변이 서로 다름');
  ok(demoFrames.every(function (t) { return t.indexOf('바로 할 일 3') === -1; }), '프레임 예시에도 고정 틀 없음');

  console.log('\n[6] 열쇠 없음 카드');
  const card = J.nokeyCard();
  has(card, '아직 API 키가 연결되지 않아 실제 AI가 답할 수 없습니다', '카드 제목');
  has(card, '🔑 무료 API 키 넣기', '키 넣기 버튼');
  has(card, '🎭 필요할 때만 체험 모드 켜기', '체험 모드 버튼');
  has(card, 'data-nk="keys"', '키 버튼 동작');
  has(card, 'data-nk="trial"', '체험 버튼 동작');
  ok(typeof J.bindNokeyCard === 'function', '카드 바인딩 함수');
  ok(typeof J.openKeySetup === 'function', '설정 키 입력으로 이동');

  console.log('\n[7] 기존 AI TALK(debate) 키 가져오기');
  global.localStorage.setItem('aiDebate.settings.v1', JSON.stringify({
    connection: { apiKey: 'AIzaSyLEGACYGEMINI0000000000000000000', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
      keyVault: [{ service: 'openrouter', key: 'sk-or-v1-legacyopenrouter000000000000' }] }
  }));
  J.ST.settings.keys = { gemini: [], openrouter: [], openai: [], anthropic: [] };
  J.ST.settings.activeKey = {};
  const cand = J.legacyKeyCandidates();
  eq(cand.length, 2, 'debate에 있던 키 2개 발견', cand);
  const imp = J.importLegacyKeys();
  eq(imp.added, 2, '2개 가져오기');
  ok(J.hasKey('gemini') && J.hasKey('openrouter'), '서비스별 보관함에 들어감');
  eq(J.aiReady(), true, '키가 생기면 ready');

  console.log('\n[8] AI 브랜드 로고 아바타 (SVG)');
  ['chatgpt', 'claude', 'gemini', 'grok', 'perplexity', 'deepseek', 'llama', 'mistral', 'openclaw', 'jarvis'].forEach(function (id) {
    const html = J.avatar(id);
    ok(html.indexOf('<svg') !== -1 && html.indexOf('viewBox="0 0 24 24"') !== -1, id + ' 로고 SVG');
    ok(/background:\s*(linear-gradient|#)/.test(html), id + ' 브랜드 배경색');
  });
  const allSvgs = ['chatgpt', 'claude', 'gemini', 'grok'].map(function (id) { return J.avatar(id); });
  eq(new Set(allSvgs).size, 4, '참여 AI 아바타가 서로 다름');
  ok(J.avatarOf(J.talkAI('grok')).indexOf('Grok') !== -1, 'AI 객체로 아바타 생성');
  ok(J.avatar('claude', { size: 'xs', cls: 'pp-ai-em' }).indexOf('ai-av xs pp-ai-em') !== -1, '크기·클래스 조합');

  console.log('\n결과: ' + (fails ? fails + '건 실패' : '전부 통과'));
  process.exit(fails ? 1 : 0);
})().catch(function (e) {
  console.error('테스트 실행 오류:', e);
  process.exit(2);
});
