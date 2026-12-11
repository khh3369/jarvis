#!/usr/bin/env node
/* 알파 에이전트 v1.6.4 — 단위 테스트 (DOM 없이 로직만)
   · 카테고리 서랍 목록/가드
   · 대화로 지식 도서관을 부르는 문장 감지
   · 홈 연결 도구 · 버전 상수
   실행: PATH=/workspace/build-tools/node/bin:$PATH node tools/test-v164-unit.js */
'use strict';
const path = require('path');
const root = path.join(__dirname, '..', 'web', 'js');
require(path.join(root, 'core.js'));
require(path.join(root, 'modules.js'));
require(path.join(root, 'categories.js'));
require(path.join(root, 'home.js'));

const J = global.J;
let fails = 0;
function ok(c, label, extra) {
  if (c) console.log('  ✓ ' + label);
  else { fails++; console.log('  ✗ ' + label + (extra !== undefined ? '  ← ' + JSON.stringify(extra) : '')); }
}

console.log('\n[1] 버전 · 카테고리 목록');
ok(J.VERSION === '1.6.4', 'J.VERSION = 1.6.4', J.VERSION);
const list = J.cat.list();
['knowledge', 'talk', 'dreamteam', 'studio', 'tasks', 'brain', 'hub', 'settings'].forEach(function (id) {
  ok(list.indexOf(id) !== -1, '카테고리 존재: ' + id);
});
ok(J.cat.info('knowledge').name === '지식 도서관', '지식 도서관 이름');
ok(J.cat.info('tasks').emoji === '⏰', '예약 태스크 아이콘');
ok(J.cat.info('nope') === null, '없는 카테고리는 null');

console.log('\n[2] 서랍 가드 (DOM 없이)');
ok(J.cat.isOpen() === false, '처음에는 닫힘');
ok(J.cat.open('nope') === false, '모르는 id는 열리지 않음');
ok(J.cat.open('knowledge') === false, 'DOM 없으면 안전하게 false');
ok(J.cat.close() === false, '닫을 것이 없으면 false');

console.log('\n[3] 대화로 지식 도서관 부르기');
const RE = J.home.KNOW_RE;
[['지식 도서관', true], ['지식 도서관 열어줘', true], ['중2 시험', true], ['중2 시험 대비 정리해줘', true],
 ['AI 논문 보여줘', true], ['오늘의 복습', true], ['대학 전공서적 목록', true], ['학년별 서가', true],
 ['오늘 날씨 어때', false], ['여수 여행 2박 3일 일정 짜줘', false], ['중2 수학 문제 하나만 풀어줘', false],
 ['알고리즘 논문 요약해줘', false], ['내 보험과 이번 달 납입일 정리해줘', false]
].forEach(function (c) {
  ok(RE.test(c[0]) === c[1], '“' + c[0] + '” → ' + (c[1] ? '연다' : '열지 않음'), RE.test(c[0]));
});

console.log('\n[4] 홈 헬퍼');
ok(typeof J.home.paintConnect === 'function', '연결 도구 그리기 함수');
ok(typeof J.home.render === 'function', '홈 렌더 함수');
ok(typeof J.cat.init === 'function', '서랍 초기화 함수');
ok(J.home.KNOW_RE === RE, '정규식 노출');

console.log('\n결과: ' + (fails ? fails + ' 실패' : '모두 통과'));
process.exit(fails ? 1 : 0);
