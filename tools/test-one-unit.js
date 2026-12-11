#!/usr/bin/env node
/* JARVIS ONE — 단위 테스트 (DOM 없이 로직만)
   실행: PATH=/workspace/build-tools/node/bin:$PATH node tools/test-one-unit.js */
'use strict';
const path = require('path');
const root = path.join(__dirname, '..', 'web', 'js');
require(path.join(root, 'core.js'));
require(path.join(root, 'engine.js'));
require(path.join(root, 'data-dt.js'));
require(path.join(root, 'data.js'));
require(path.join(root, 'intent.js'));
require(path.join(root, 'dreamteam.js'));
require(path.join(root, 'modules.js'));
require(path.join(root, 'hub.js'));

const J = global.J;
let fails = 0;
function ok(c, label, extra) {
  if (c) console.log('  ✓ ' + label);
  else { fails++; console.log('  ✗ ' + label + (extra ? '  ← ' + JSON.stringify(extra) : '')); }
}
function eq(a, b, label) { ok(a === b, label, { actual: a, expected: b }); }

console.log('\n[1] 의도 라우터');
eq(J.route('유튜브 링크 요약해서 블로그 글로 만들어줘', {}).mode, 'dreamteam', '글 요청 → 4단계');
eq(J.route('할 일 앱 만들어줘', {}).mode, 'talk', '앱 제작 → AI TALK');
ok(J.route('할 일 앱 만들어줘', {}).build === true, '앱 요청에 build 플래그');
eq(J.route('오늘 뭐 하지', {}).mode, 'jarvis', '짧은 질문 → 자비스');
eq(J.route('전기차 vs 하이브리드, 지금 뭐 살까?', {}).mode, 'talk', '비교 토론 → AI TALK');
eq(J.route('이 파일 분석해줘', { files: [{ name: 'app.apk' }] }).reverse, true, 'APK 첨부 → 역설계');
eq(J.route('아무거나', { mode: 'dreamteam' }).mode, 'dreamteam', '수동 모드 존중');

console.log('\n[2] 열쇠 · 서비스 판별');
eq(J.serviceOfKey('AIzaSyABC'), 'gemini', 'AIza… → Gemini');
eq(J.serviceOfKey('sk-or-v1-abc'), 'openrouter', 'sk-or-v1- → OpenRouter');
eq(J.serviceOfKey('sk-ant-api03-abc'), 'anthropic', 'sk-ant- → Anthropic');
eq(J.serviceOfKey('sk-proj-abc'), 'openai', 'sk- → OpenAI');
eq(J.serviceOfBase('https://openrouter.ai/api/v1'), 'openrouter', '주소로 OpenRouter 판별');
eq(J.serviceOfBase('http://192.168.0.10:8000/v1'), 'local', '사설 IP → 내 서버');
ok(J.isChineseModel('deepseek/deepseek-r1:free'), '중국계 모델 감지');
ok(!J.isChineseModel('google/gemma-4-31b-it:free'), '비중국계 모델 통과');
ok(J.isFreeModel('x/y:free'), ':free 모델 감지');

console.log('\n[3] 상태 · 보관함');
J.load();
ok(J.demoActive() === false, 'v1.4.1 — 열쇠 없어도 체험 모드는 기본 OFF');
J.setTrial(true);
ok(J.demoActive() === true, '체험 모드를 켜면 예시 답변');
J.setTrial(false);
J.addKey('gemini', 'AIzaSyTEST00000000000000000000000000');
J.addKey('gemini', 'AIzaSySECOND000000000000000000000000');
eq(J.keyList('gemini').length, 2, '열쇠 2개 저장');
ok(J.activeEntry('gemini').key.indexOf('SECOND') > 0, '마지막에 넣은 열쇠가 활성');
J.setActiveKey('gemini', J.keyList('gemini')[0].id);
ok(J.activeEntry('gemini').key.indexOf('TEST') > 0, '활성 열쇠 전환');
ok(J.maskKey('AIzaSyTEST00000000000000000000000000').indexOf('…') > 0, '열쇠 가림 처리');
J.removeKey('gemini', J.keyList('gemini')[1].id);
eq(J.keyList('gemini').length, 1, '열쇠 삭제');
ok(J.demoActive() === false, '열쇠가 있으면 실제 호출');
eq(J.defaultTarget('fast').service, 'gemini', '기본 대상은 Gemini');

console.log('\n[4] 모델 사슬 (429 우회 순서)');
J.addKey('openrouter', 'sk-or-v1-test00000000000000000000000');
const chain = J.aiCandidates({ service: 'gemini', model: 'gemini-2.5-flash' });
ok(chain[0].service === 'gemini' && chain[0].tag === 'main', '첫 후보는 주 서비스');
ok(chain.some(c => c.service === 'openrouter'), '열쇠가 있는 다른 서비스가 대안에 포함');
ok(chain.some(c => c.service === 'gemini' && c.tag === 'model'), '같은 서비스의 대체 모델 포함');
ok(chain.length >= 3, '후보 3개 이상', chain.length);

console.log('\n[5] 의도 파악');
const i1 = J.intent.parse('유튜브 자막 번역하는 앱을 만들어줘');
eq(i1.form, '앱', '앱 형태 인식');
ok(i1.keywords.indexOf('subtitle') >= 0 || i1.keywords.indexOf('translation') >= 0, '도구 키워드 추출', i1.keywords);
ok(i1.needsTools === true, '도구 필요 판단');
const i2 = J.intent.parse('비개발자도 읽는 블로그 글 써줘');
eq(i2.form, '글', '글 형태 인식');
eq(i2.audience, '비개발자', '대상 추출');
ok(i2.needsTools === false, '도구 불필요 판단');
const i3 = J.intent.parse('가계부 앱 만들어줘');
ok(i3.keywords.indexOf('budget tracker') >= 0, '가계부 → budget tracker', i3.keywords);

console.log('\n[6] GitHub 안전 검증');
const now = new Date();
const fresh = new Date(now.getTime() - 10 * 864e5).toISOString();
const old = new Date(now.getTime() - 900 * 864e5).toISOString();
const good = J.tools.verify({ full_name: 'vercel/next.js', owner: { login: 'vercel' }, html_url: 'https://github.com/vercel/next.js', description: 'The React Framework', stargazers_count: 130000, forks_count: 28000, pushed_at: fresh, license: { spdx_id: 'MIT' }, archived: false, open_issues_count: 2000, topics: ['react'], language: 'JavaScript', has_downloads: true });
ok(good.score >= 80, '활발한 공식 저장소 안전도 80 이상', good.score);
ok(good.checks.every(c => c.ok), '모든 체크 통과');
const bad = J.tools.verify({ full_name: 'x/old', owner: { login: 'x' }, html_url: '', description: '', stargazers_count: 12, forks_count: 1, pushed_at: old, license: null, archived: true, open_issues_count: 30, topics: [], language: 'Go', has_downloads: false });
ok(bad.score < 40, '아카이브·라이선스 없음 저장소 안전도 낮음', bad.score);
ok(bad.checks.some(c => c.warn), '주의 항목 표시');
eq(J.tools.kind(good), 'web', 'JS 저장소 → 웹 실행');
eq(J.tools.kind(bad), 'install', 'Go 저장소 → 설치 필요');

console.log('\n[7] 데모 콘텐츠');
['jarvis', 'stage1', 'stage2', 'stage3', 'stage4', 'proposal', 'critique', 'synthesis', 'polish', 'todo', 'translate', 'code-design', 'code-review'].forEach(k => {
  const t = J.demoText({ kind: k, messages: [{ role: 'user', content: '테스트 주제' }] });
  ok(typeof t === 'string' && t.length > 40, '데모 ' + k + ' 생성 (' + t.length + '자)');
});
const html = J.demoHtml('메모 앱');
ok(/^<!DOCTYPE html>/.test(html), '데모 HTML 시작');
ok(html.indexOf('<script>') > 0 && html.indexOf('localStorage') > 0, '데모 HTML에 스크립트·저장 포함');

console.log('\n[8] 마크다운');
const md = J.md('| 항목 | 값 |\n| --- | --- |\n| 스타 | 100 |\n\n**굵게**');
ok(md.indexOf('<table') > 0 && md.indexOf('<th>항목</th>') > 0, '표 렌더링');
ok(md.indexOf('<strong>굵게</strong>') > 0, '굵게 렌더링');
ok(J.md('<script>alert(1)</script>').indexOf('&lt;script&gt;') > 0, 'HTML 이스케이프');

console.log('\n[9] 드림팀 데이터');
ok(J.DT.STAGES.length === 4, '4단계 정의');
ok(J.DT.PROMPTS.length === 10, '프롬프트 10종');
ok(J.DT.FREE_MODELS.every(m => /:free$/.test(m)), '무료 모델 목록 형식');
ok(J.DT.STAGES.every(s => J.DT.AIS[s.ai]), '단계별 AI 매핑');

console.log('\n[10] 모듈 레지스트리');
ok(J.MODULES.length === 11, '기본 모듈 11개(두뇌·지식 도서관·예약 태스크·자율 엔진·앱 분해 포함)', J.MODULES.map(m=>m.id).join(','));
ok(J.modules.isOn('hermes') === true, '자율 엔진 모듈 기본 ON');
ok(J.modules.isOn('brain') === true, '두뇌 모듈 기본 ON');
ok(J.modules.get('brain').tab === true, '두뇌는 하단 탭 대상');
ok(J.modules.isOn('inspector') === true, '앱 분해 모듈 기본 ON');
ok(J.modules.isOn('studio') === true && J.modules.isOn('settings') === true, '스튜디오·설정은 고정');
J.modules.setOn('hub', false);
ok(J.modules.isOn('hub') === false, '허브 모듈 OFF');
ok(J.modules.tabs().indexOf('hub') === -1, 'OFF 모듈은 탭 목록에서 제외', J.modules.tabs());
J.modules.setOn('hub', true);
ok(J.modules.tabs().indexOf('hub') >= 0, 'ON 하면 탭 복귀');
const cm = J.modules.addCustom({ type: 'prompt', name: '뉴스 요약', prompt: '오늘 뉴스 3개 요약' });
ok(J.modules.activeCustom().length === 1, '커스텀 모듈 추가');
J.modules.toggleCustom(cm.id);
ok(J.modules.activeCustom().length === 0, '커스텀 모듈 끄기');
J.modules.removeCustom(cm.id);
ok(J.modules.custom().length === 0, '커스텀 모듈 삭제');

console.log('\n[11] 자동화 허브');
ok(Array.isArray(J.hub.tools.mobile) && Array.isArray(J.hub.tools.pc), '도구 상태 구조');
ok(typeof J.hub.verifyAll === 'function' && typeof J.hub.run === 'function', '검증·실행 함수');

console.log('\n결과: ' + (fails ? fails + '건 실패' : '모두 통과'));
process.exit(fails ? 1 : 0);
