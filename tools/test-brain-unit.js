#!/usr/bin/env node
/* JARVIS ONE — 🧠 두뇌 단위 테스트 (DOM 없이 로직만)
   실행: PATH=/workspace/build-tools/node/bin:$PATH node tools/test-brain-unit.js */
'use strict';
const path = require('path');
const jsRoot = path.join(__dirname, '..', 'web', 'js');

/* localStorage 스텁 (기기 저장 흉내) */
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

const J = global.J;
const B = J.brain;
const T = B._t;

let fails = 0;
function ok(c, label, extra) {
  if (c) console.log('  ✓ ' + label);
  else { fails++; console.log('  ✗ ' + label + (extra !== undefined ? '  ← ' + JSON.stringify(extra) : '')); }
}
function eq(a, b, label) { ok(a === b, label, { actual: a, expected: b }); }

J.load();          // J.ST 준비 (기록·방·세션)
T.load();

console.log('\n[1] [[위키링크]] · #태그 파싱');
const links = T.parseLinks('자세한 건 [[삼성화재 자동차보험]] 과 [[ 삼성화재 자동차보험 ]] 그리고 [[보험 정리]] 참고');
eq(links.length, 2, '중복·공백 제거한 링크 2개', links);
eq(links[0], '삼성화재 자동차보험', '링크 제목 유지');
const tags = T.parseTags('#보험 #자동차, 주소 https://a.com/x/#anchor 그리고 #1 #AITALK');
ok(tags.indexOf('보험') >= 0 && tags.indexOf('자동차') >= 0, '한글 태그 추출', tags);
ok(tags.indexOf('anchor') === -1, '주소의 #anchor 는 태그 아님', tags);
ok(tags.indexOf('1') === -1, '숫자만 있는 #1 은 태그 아님', tags);
ok(tags.indexOf('AITALK') >= 0, '영문 태그 추출', tags);
eq(T.cleanTitle('  [노트  이름]  '), '노트 이름', '제목 대괄호·공백 정리');

console.log('\n[2] 노트 저장 · sourceKey 중복 방지');
const n1 = T.upsertNote({ title: '자동차 보험', body: '매달 12,481원 자동이체. 조건은 [[삼성화재 자동차보험]] 참고. #보험 #자동차', type: 'note' });
ok(n1.created === true, '새 노트 생성');
eq(B.notes().length, 1, '노트 1개');
ok(n1.note.tags.indexOf('보험') >= 0 && n1.note.tags.indexOf('자동차') >= 0, '본문 태그가 노트 태그로', n1.note.tags);
const n1b = T.upsertNote({ title: '자동차 보험', body: '내용이 바뀌었습니다. #보험', type: 'note' });
ok(n1b.created === true, 'sourceKey 없는 수동 노트는 새로 만들어짐(중복 허용)');
B.data.notes = B.data.notes.filter(n => n.id === n1.note.id);   // 정리
const syn1 = T.upsertNote({ title: '드림팀 결과 A', body: '본문 A', type: 'dreamteam', sourceKey: 'dt:1' });
const syn2 = T.upsertNote({ title: '드림팀 결과 A', body: '본문 A', type: 'dreamteam', sourceKey: 'dt:1' });
ok(syn2.created === false && syn2.changed === false, '같은 sourceKey·같은 내용 → 갱신 없음');
const syn3 = T.upsertNote({ title: '드림팀 결과 A', body: '본문 B', type: 'dreamteam', sourceKey: 'dt:1' });
ok(syn3.created === false && syn3.changed === true, '내용이 바뀌면 갱신');
syn3.note.locked = true;
syn3.note.title = '내가 고친 제목';
const syn4 = T.upsertNote({ title: '드림팀 결과 A', body: '본문 C', type: 'dreamteam', sourceKey: 'dt:1' });
eq(syn4.note.title, '내가 고친 제목', '사용자가 고친 제목은 덮어쓰지 않음');
eq(syn4.note.body, '본문 C', '본문은 최신으로 갱신');
ok(syn4.note.tags.indexOf('드림팀') >= 0, '유형 자동 태그', syn4.note.tags);

console.log('\n[3] 한국어 낱말 · 검색 (조사 떼기)');
eq(T.stem('보험은'), '보험', '은 제거');
eq(T.stem('자동차를'), '자동차', '를 제거');
const hits = T.search('보험은 뭘 보장하지?');
ok(hits.length >= 1 && hits[0].note.title === '자동차 보험', '조사 붙은 질문도 노트를 찾음', hits.map(h => h.note.title));
const noHit = T.search('우주선 연료');
eq(noHit.length, 0, '관련 없는 질문은 결과 없음');

console.log('\n[4] 기기 안 규칙 요약 (열쇠 없을 때)');
const ans = T.localAnswer('보험', hits);
ok(ans.indexOf('[[자동차 보험]]') >= 0, '답변에 근거 노트 링크', ans.slice(0, 120));
ok(ans.indexOf('볼트에서 찾은 근거') >= 0, '근거 개수 표시');
const ansEmpty = T.localAnswer('우주선', []);
ok(ansEmpty.indexOf('찾지 못했습니다') >= 0, '근거 없으면 못 찾았다고 밝힘');

console.log('\n[5] 본문 렌더 (링크·태그 버튼, 이스케이프)');
const html = T.renderBody('**중요** [[자동차 보험]] 그리고 #보험\n\n<script>alert(1)</script>');
ok(html.indexOf('data-wl="자동차 보험"') > 0, '위키링크 → 버튼');
ok(html.indexOf('data-tg="보험"') > 0, '태그 → 버튼');
ok(html.indexOf('&lt;script&gt;') > 0 && html.indexOf('<script>') === -1, '스크립트 이스케이프');
ok(html.indexOf('<strong>중요</strong>') > 0, '마크다운 굵게 유지');

console.log('\n[6] 백링크 · 관련 자료');
T.upsertNote({ title: '삼성화재 자동차보험', body: '특약은 [[자동차 보험]] 참고', type: 'note' });
const nCar = B.notes().filter(n => n.title === '자동차 보험')[0];
const backs = T.backlinksOf(nCar);
ok(backs.length === 1 && backs[0].title === '삼성화재 자동차보험', '이 노트를 링크한 자료(백링크)', backs.map(b => b.title));
const rel = T.relatedOf(nCar);
ok(rel.length >= 1 && rel[0].note.title === '삼성화재 자동차보험', '관련 자료 추천', rel.map(r => r.note.title));

console.log('\n[7] 지식 그래프 (노드·엣지)');
const G = T.buildGraph();
const nodeIds = G.nodes.map(n => n.id);
ok(nodeIds.indexOf('n:' + nCar.id) >= 0, '노트 노드');
ok(nodeIds.some(id => id.indexOf('t:') === 0), '태그 노드');
ok(G.edges.some(e => e.kind === 'link'), '위키링크 엣지');
ok(G.edges.some(e => e.kind === 'tag'), '태그 엣지');
ok(G.nodes.every(n => isFinite(n.x) && isFinite(n.y)), '모든 노드 좌표 유효');
ok(G.nodes.filter(n => n.kind === 'note').every(n => n.r >= 6), '노트 반지름 계산');

console.log('\n[8] 내보내기 · 다시 가져오기 (옵시디언 호환)');
const bundle = T.buildBundle();
ok(bundle.indexOf('<!-- jarvis-note -->') > 0, '노트 구분자 포함');
ok(bundle.indexOf('title: "자동차 보험"') > 0, '프런트매터 title');
ok(bundle.indexOf('tags: [') > 0, '프런트매터 tags');
const block = bundle.split('<!-- jarvis-note -->').slice(1).filter(b => b.indexOf('title: "자동차 보험"') >= 0)[0];
const parsed = T.parseBlock(block);
eq(parsed.meta.title, '자동차 보험', '프런트매터 제목 되읽기');
ok(Array.isArray(parsed.meta.tags) && parsed.meta.tags.indexOf('보험') >= 0, '프런트매터 태그 되읽기', parsed.meta.tags);
const json = JSON.parse(T.buildJson());
eq(json.kind, 'brain-vault', 'JSON 볼트 종류');
ok(json.notes.length === B.notes().length, 'JSON에 전체 노트');
ok(json.notes[0].links !== undefined && json.notes[0].tags !== undefined, 'JSON에 링크·태그');

console.log('\n[9] 앱 자료 자동 연결 (동기화)');
J.ST.history = [
  { id: 'r1', kind: 'jarvis', title: '오늘 할 일 정리', summary: '한 줄 결론: 하나만 끝내기', refId: 'c1', at: Date.now() },
  { id: 'r2', kind: 'dreamteam', title: '블로그 글 완성', summary: '최종 완성본 요약', refId: 'dt9', at: Date.now() }
];
J.ST.chat.sessions = [{ id: 'c1', title: '오늘 할 일 정리', at: Date.now(), messages: [
  { role: 'user', text: '오늘 뭐 하지', at: Date.now() }, { role: 'assistant', who: '자비스', text: '하나만 끝내기', at: Date.now() }
] }];
J.ST.rooms = [{ id: 'room1', title: '전기차 vs 하이브리드', at: Date.now(), messages: [
  { type: 'user', text: '전기차 vs 하이브리드', at: Date.now() },
  { type: 'ai', who: 'claude', role: '진행', text: '최종 통합안: 2주 계획', at: Date.now() }
] }];
global.localStorage.setItem('jarvisOne.recipes.v1', JSON.stringify([{ id: 'rc1', name: '사진 → 할 일', prompt: '사진을 읽고 할 일 3개', trigger: 'share', at: Date.now() }]));
global.localStorage.setItem('jarvisOne.brainInbox.v1', JSON.stringify([{ key: 'dt:9', type: 'dreamteam', title: '블로그 글 완성', body: '최종 완성본 전체', at: Date.now() }]));

const src = T.collectSources();
const srcKeys = src.map(s => s.key);
ok(srcKeys.indexOf('chat:c1') >= 0, '스튜디오 대화 수집');
ok(srcKeys.indexOf('talk:room1') >= 0, 'AI TALK 방 수집');
ok(srcKeys.indexOf('recipe:rc1') >= 0, '자동화 레시피 수집');
ok(srcKeys.indexOf('dt:9') >= 0, '드림팀 훅 결과 수집');
ok(srcKeys.indexOf('hist:jarvis:c1') === -1, '세션으로 이미 잡힌 기록은 중복 제외');
const before = B.notes().length;
const r1 = T.syncAll(src);
const after = B.notes().length;
ok(r1.created >= 4, '새로 연결된 노트 ' + r1.created + '개', r1);
ok(after - before === r1.created, '노트 수가 만든 수만큼 증가');
const again = T.syncAll(T.collectSources());
ok(again.created === 0, '두 번째 동기화는 중복 생성 없음', again);
const talkNote = B.notes().filter(n => n.sourceKey === 'talk:room1')[0];
ok(talkNote && talkNote.type === 'talk' && talkNote.body.indexOf('최종 통합안') >= 0, 'AI TALK 결론 본문 저장');
ok(talkNote.tags.indexOf('AITALK') >= 0, 'AI TALK 자동 태그', talkNote.tags);

console.log('\n[10] 파일 가져오기 (여러 개)');
const mdFile = { name: '메모.md', text: '---\ntitle: 회의 메모\ntags: [회의, 결정]\n---\n\n결정: 금요일 배포. [[자동차 보험]]' };
const txtFile = { name: '생각.txt', text: '그냥 떠오른 생각 정리\n#아이디어' };
global.FileReader = undefined;
J.fileToText = async (f) => f.text;
(async () => {
  const added = await T.importFiles([mdFile, txtFile]);
  eq(added, 2, '파일 2개에서 노트 2개');
  const meeting = B.notes().filter(n => n.title === '회의 메모')[0];
  ok(!!meeting, '프런트매터 제목 사용');
  ok(meeting.tags.indexOf('회의') >= 0, '프런트매터 태그', meeting.tags);
  const idea = B.notes().filter(n => n.title === '생각')[0];
  ok(!!idea && idea.body.indexOf('#아이디어') >= 0, '파일 이름을 제목으로');
  ok(T.parseLinks(meeting.body).indexOf('자동차 보험') >= 0, '가져온 노트의 [[링크]] 인식');

  console.log('\n[11] GitHub 검증 목록 (실측값)');
  ok(T.REPOS.length >= 10, '검증 목록 ' + T.REPOS.length + '개');
  const logseq = T.REPOS.filter(r => r.full === 'logseq/logseq')[0];
  ok(logseq && logseq.stars > 40000 && logseq.license === 'AGPL-3.0', 'logseq 실측값', logseq);
  const foam = T.REPOS.filter(r => r.full === 'vasturiano/force-graph')[0];
  ok(foam && foam.license === 'MIT', 'force-graph MIT 라이선스');

  console.log('\n[12] 모듈 등록');
  ok(J.MODULES.some(m => m.id === 'brain'), 'brain 모듈 등록');
  ok(J.modules.isOn('brain') === true, '두뇌 모듈 기본 ON');
  ok(J.modules.get('brain').tab === true, '하단 탭 대상');

  console.log('\n결과: ' + (fails ? fails + '건 실패' : '모두 통과'));
  process.exit(fails ? 1 : 0);
})();
