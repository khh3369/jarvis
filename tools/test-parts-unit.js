#!/usr/bin/env node
/* JARVIS ONE — 🧩 파트 배치 단위 테스트 (DOM 없이 로직만)
   실행: PATH=/workspace/build-tools/node/bin:$PATH node tools/test-parts-unit.js */
'use strict';
const path = require('path');
const jsRoot = path.join(__dirname, '..', 'web', 'js');

const store = {};
global.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; }
};

require(path.join(jsRoot, 'core.js'));
require(path.join(jsRoot, 'engine.js'));
require(path.join(jsRoot, 'data-dt.js'));
require(path.join(jsRoot, 'data.js'));
require(path.join(jsRoot, 'modules.js'));
require(path.join(jsRoot, 'brain.js'));
require(path.join(jsRoot, 'parts.js'));

const J = global.J;
const B = J.brain, T = B._t, P = J.parts;
let fails = 0;
function ok(c, label, extra) {
  if (c) console.log('  ✓ ' + label);
  else { fails++; console.log('  ✗ ' + label + (extra !== undefined ? '  ← ' + JSON.stringify(extra) : '')); }
}
function eq(a, b, label) { ok(a === b, label, { actual: a, expected: b }); }

J.load();
T.load();

console.log('\n[1] 6개 파트 정의 (성격 · 할 수 있는 일 · 결과물 · AI)');
eq(P.all().length, 6, '파트 6개');
['talk', 'studio', 'brain', 'dreamteam', 'hub', 'inspector'].forEach(id => {
  const p = P.get(id);
  ok(!!p, id + ' 파트 존재');
  ok(p.role.length > 6 && p.roleShort && p.can.length >= 3 && p.out.length > 5, id + ': 역할·능력·결과물 설명');
  ok(p.ais.length >= 1 && p.ais.every(a => a.who && a.what && a.vendor), id + ': 배치 AI 설명');
  ok(Array.isArray(p.services) && p.services.length >= 2, id + ': 폴백 순서');
});
const talk = P.get('talk');
eq(talk.name, 'AI TALK', 'AI TALK 이름');
eq(talk.roleShort, '진행자형', 'AI TALK 성격(진행자형)');
eq(P.get('brain').roleShort, '사서형', '두뇌 성격(사서형)');
const dream = P.get('dreamteam');
eq(dream.ais.length, 4, '드림팀 4역할 분업', dream.ais.length);

console.log('\n[2] 지금 열쇠로 누가 답하나 (실제 모델 배치 · 폴백)');
// 열쇠 없음 → 체험
let a = P.assignment('brain');
ok(a.ready === false && /열쇠가 없어/.test(a.note), '열쇠 없으면 실제 AI 대기 안내(v1.4.1부터 예시 답변 자동 없음)', a.note);
// Gemini 무료 키만
J.addKey('gemini', 'AIzaSyPARTS0000000000000000000000000');
J.addKey('openrouter', 'sk-or-v1-parts0000000000000000000000');
a = P.assignment('brain');
eq(a.primary.service, 'gemini', 'Claude 열쇠가 없으면 Gemini로 대체(두뇌)');
eq(P.assignment('studio').primary.service, 'gemini', '스튜디오 기본 Gemini');
eq(P.assignment('hub').primary.service, 'gemini', '자동화 기본 Gemini');
ok(P.assignment('brain').chain.length >= 2, '대체 순서 표시', P.assignment('brain').chain);
// Claude 키 추가 → 두뇌·앱 분해는 Claude(strong)
J.addKey('anthropic', 'sk-ant-parts000000000000000000000000');
a = P.assignment('brain');
eq(a.primary.service, 'anthropic', 'Claude 열쇠가 있으면 두뇌는 Claude');
ok(/sonnet|claude/i.test(a.primary.model), '두뇌는 strong(Claude) 모델', a.primary.model);
eq(P.assignment('inspector').primary.service, 'anthropic', '앱 분해도 Claude 우선');
eq(P.assignment('studio').primary.service, 'gemini', '스튜디오는 여전히 Gemini(fast)');
const t = P.target('dreamteam');
ok(t.service && t.model, '드림팀 대상 해석', t);

console.log('\n[3] 두뇌 지식 연결 문맥 만들기');
B.saveNote({ title: '여수 가족여행 일정', body: '1일차 돌산대교 · 2일차 오동도 #여수', type: 'dreamteam' });
B.saveNote({ title: '앱 분해 보고서', body: '권한 3개 · 위험 권한 없음 #APK분석', type: 'apk' });
const picked = B.notes();
const ctx = P.contextText(picked);
ok(ctx.indexOf('[내 두뇌 참고') === 0, '문맥 머리말');
ok(ctx.indexOf('여수 가족여행 일정') > 0 && ctx.indexOf('앱 분해 보고서') > 0, '고른 노트가 문맥에');
ok(ctx.length < 3000, '문맥 길이 제한', ctx.length);

console.log('\n[4] 파트 결과 → 두뇌 자동 저장 + [[링크]] 자동 연결');
const before = B.notes().length;
B.push({ key: 'dt:auto1', type: 'dreamteam', title: '여수 여행 블로그 초안', body: '여수 2박3일 일정 초안입니다. #여수 #가족여행', at: Date.now() });
ok(B.notes().length === before + 1, '훅 결과가 즉시 노트로 저장(자동 연결)');
const auto = B.notes().filter(n => n.sourceKey === 'dt:auto1')[0];
ok(auto && auto.type === 'dreamteam', '유형 dreamteam');
ok(auto.tags.indexOf('드림팀') >= 0 && auto.tags.indexOf('여수') >= 0, '자동 태그', auto.tags);
ok(auto.body.indexOf('**연결된 노트**') > 0 && auto.body.indexOf('[[') > 0, '관련 노트와 [[링크]] 자동 연결', auto.body.slice(-120));
ok(T.parseLinks(auto.body).length >= 1, '자동 링크가 실제 링크로 파싱');
ok(T.backlinksOf(B.notes().filter(n => n.title === '여수 가족여행 일정')[0]).length >= 1, '상대 노트에 백링크 생성');
const st = B.stats();
ok(st.links >= 1, '그래프 링크 수 증가', st);

console.log('\n[5] 파트 결과를 수동으로 두뇌에 저장 (1클릭)');
const n0 = B.notes().length;
P.saveToBrain('studio', '자비스 답변 저장', '한 줄 결론: 하나만 끝내기 #정리');
eq(B.notes().length, n0 + 1, '1클릭 저장');
const saved = B.notes()[0];
eq(saved.type, 'studio', '스튜디오 유형');
ok(saved.tags.indexOf('스튜디오') >= 0, '파트 태그 자동', saved.tags);
ok(B.notes().some(n => n.type === 'apk'), '앱 분해 결과도 두뇌에 있음');

console.log('\n[6] 결과물이 파트 색으로 그래프에 나타남');
const G = T.buildGraph();
const types = {};
G.nodes.filter(n => n.kind === 'note').forEach(n => { types[n.note.type] = (types[n.note.type] || 0) + 1; });
ok(types.dreamteam >= 2 && types.apk >= 1 && types.studio >= 1, '파트별 노드가 그래프에', types);
ok(G.edges.some(e => e.kind === 'link'), '[[링크]] 엣지 존재');
ok(G.edges.some(e => e.kind === 'tag'), '태그 엣지 존재');

console.log('\n결과: ' + (fails ? fails + '건 실패' : '모두 통과'));
process.exit(fails ? 1 : 0);
