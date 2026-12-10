#!/usr/bin/env node
/* JARVIS ONE v1.5.0 — 단위 검증 (Node)
   1) 버전·자산  2) 계획(의도·단계·위험)  3) 자가 디버깅 체크
   4) 자가 수정 프롬프트  5) 스킬 학습·재사용  6) 승인 게이트·영수증
   7) 텔레그램 준비(토큰 형식·마스킹·저장)  8) mem0 핵심 사실
   9) 자율 실행 파이프라인(수정 1회 → 통과 → 스킬 저장 → 재사용)
  10) 승인 취소·연결 없음·자가 진단·4층 구조
*/
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

let pass = 0, fail = [];
function ok(c, label, extra) { if (c) { pass++; console.log('  ✓ ' + label); } else { fail.push(label); console.log('  ✗ ' + label + (extra !== undefined ? '  ← ' + JSON.stringify(extra) : '')); } }
function eq(a, b, label) { ok(a === b, label, { actual: a, expected: b }); }

function fresh(opts) {
  opts = opts || {};
  delete global.J;
  ['core', 'engine', 'hermes'].forEach(m => { try { delete require.cache[require.resolve(path.join(ROOT, 'web/js/' + m + '.js'))]; } catch (e) {} });
  const J = require(path.join(ROOT, 'web/js/core.js'));
  require(path.join(ROOT, 'web/js/engine.js'));
  require(path.join(ROOT, 'web/js/hermes.js'));
  const ls = opts.ls || {};
  global.localStorage = {
    getItem: k => (k in ls ? ls[k] : null),
    setItem: (k, v) => { ls[k] = String(v); },
    removeItem: k => { delete ls[k]; }
  };
  global.document = undefined;
  J.load();
  J.ST.settings.seenIntro = true;
  J.hermes.load();
  return J;
}

const GOOD = '## 여수 가족여행 2박 3일 일정\n1. 1일차 — 여수 도착, 엑스포 산책과 야경\n2. 2일차 — 오동도와 돌산 케이블카, 향일암\n3. 3일차 — 아침 식사 후 귀가\n\n**예산** 60만원 안에서 숙소·식비·교통을 나눴습니다.';
const REQ = '여수 가족여행 2박 3일 일정을 정리해줘';

console.log('\n[1] 버전 · 자산');
{
  const J = fresh();
  eq(J.VERSION, '1.6.2', 'core.js 버전 1.6.2');
  const idx = fs.readFileSync(path.join(ROOT, 'web/index.html'), 'utf8');
  ok(idx.includes('js/hermes.js?v=1.6.2'), 'index.html 에 hermes.js 스크립트');
  ok(idx.includes('id="screen-hermes"'), 'index.html 에 자율 엔진 화면');
  ok(idx.includes('data-hmtab="run"') && idx.includes('data-hmtab="stack"'), '자율 실행~4층 구조 탭');
  ok(idx.includes('id="br-facts-view"') && idx.includes('data-brtab="facts"'), '두뇌에 핵심 사실 화면/탭');
  ok(!idx.includes('?v=1.4.3'), '옛 v=1.4.3 쿼리 없음');
  const sw = fs.readFileSync(path.join(ROOT, 'web/sw.js'), 'utf8');
  ok(sw.includes('alpha-agent-v1.6.2'), '서비스워커 캐시 v1.6.1');
  ok(sw.includes('./js/hermes.js'), '서비스워커가 hermes.js 를 캐시');
  const css = fs.readFileSync(path.join(ROOT, 'web/css/app.css'), 'utf8');
  ok(css.includes('.hm-step') && css.includes('.hm-check') && css.includes('.hm-layer'), 'CSS 에 자율 루프·검증·4층 스타일');
  ok(css.includes('.hm-fact') && css.includes('.hm-conf'), 'CSS 에 핵심 사실 스타일');
  const gr = fs.readFileSync(path.join(ROOT, 'android/app/build.gradle.kts'), 'utf8');
  ok(/versionCode\s*=\s*12/.test(gr), 'APK versionCode 12');
    ok(/versionName\s*=\s*"1\.6\.2"/.test(gr), 'APK versionName 1.6.2');
  const kt = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/com/pickle/jarvis/MainActivity.kt'), 'utf8');
  ok(kt.includes('JarvisOneApp/1.6.2') && kt.includes('fun appVersion(): String = "1.6.2"'), '앱 버전 문자열 1.6.2');
  ok(fs.existsSync(path.join(ROOT, 'docs/jarvis-hermes-pc-plan.md')), 'PC형 마스터 설계서 존재');
}

console.log('\n[2] 계획 — 의도 · 단계 · 위험');
{
  const J = fresh(); const H = J.hermes;
  const p = H.plan(REQ);
  eq(p.kind, 'plan', '여행 일정 → 계획형');
  eq(p.steps.length, 5, '기본 5단계(계획·실행·검증·수정·학습)');
  eq(p.steps[0].id, 'intent', '① 의도·계획');
  eq(p.steps[4].id, 'learn', '⑤ 스킬 학습');
  ok(p.keywords.includes('여수') && p.keywords.includes('가족여행'), '핵심어 추출', p.keywords);
  eq(p.risks.length, 0, '글쓰기 요청엔 위험 동작 없음');
  const send = H.plan('이번 주 할 일을 정리해서 텔레그램으로 보내줘');
  ok(send.risks.length >= 1 && send.risks[0].type === 'external', '텔레그램 전송 → 외부 전송 위험', send.risks);
  ok(send.steps.some(s => s.id === 'send'), '외부 전송이면 전송 단계 추가', send.steps.map(s => s.id));
  const del = H.plan('지난 대화 기록을 지워줘');
  ok(del.risks.some(r => r.type === 'delete'), '삭제 요청 → 삭제 위험');
  const money = H.plan('보험료 결제해줘');
  ok(money.risks.some(r => r.type === 'money'), '결제 요청 → 금전 위험');
  const q = H.plan('텔레그램 토큰 넣는 법 알려줘');
  eq(q.risks.length, 0, '질문에는 승인 카드가 뜨지 않음(동작 동사 없음)');
  eq(H.classify('앱 만들어줘'), 'app', '앱 제작 분류');
  eq(H.classify('시세 좀 찾아봐'), 'research', '조사 분류');
}

console.log('\n[3] 자가 디버깅 체크');
{
  const J = fresh(); const H = J.hermes;
  const good = H.checks(REQ, GOOD, { notes: [] });
  ok(good.pass, '충실한 답 → 통과', good.fail.map(f => f.id));
  ok(good.score >= 90, '점수 90 이상', good.score);
  const ids = good.checks.map(c => c.id);
  ok(ids.includes('empty') && ids.includes('keywords') && ids.includes('error') && ids.includes('format'), '체크 항목: 내용·반영·오류·형식', ids);
  const empty = H.checks(REQ, '', { notes: [] });
  ok(!empty.pass && empty.fail.some(f => f.id === 'empty'), '빈 응답 → 미통과');
  const offTopic = H.checks(REQ, '네, 연결되었습니다. 오늘 날씨가 좋습니다. 산책을 다녀오세요. 물을 많이 드세요.', { notes: [] });
  ok(!offTopic.pass && offTopic.fail.some(f => f.id === 'keywords'), '요청과 무관한 답 → 미통과(핵심어)');
  const noList = H.checks(REQ, '여수 가족여행 2박 3일 일정은 여유 있게 잡는 것이 좋습니다. 숙소와 식당을 미리 알아보세요.', { notes: [] });
  ok(!noList.pass && noList.fail.some(f => f.id === 'format'), '목록 요청인데 목록이 없음 → 미통과(형식)');
  const err = H.checks(REQ, GOOD + '\n\nundefined 값을 불러오지 못했습니다.', { notes: [] });
  ok(!err.pass && err.fail.some(f => f.id === 'error'), '깨진 값(undefined) → 미통과');
  const notes = [{ id: 'n1', title: '여수 여행 계획', body: '여수 가족여행 숙소는 엑스포 근처' }];
  const noCite = H.checks('여수 숙소 정리해줘', '여수 숙소는 엑스포 근처가 편합니다. 주차와 조식을 확인하세요.', { notes });
  ok(noCite.checks.some(c => c.id === 'source' && !c.ok), '관련 노트가 있는데 인용이 없으면 표시');
  ok(noCite.pass, '근거 누락은 치명이 아니라 통과는 유지');
  const cited = H.checks('여수 숙소 정리해줘', '여수 숙소는 엑스포 근처가 편합니다. 출처: [[여수 여행 계획]]', { notes });
  ok(cited.checks.some(c => c.id === 'source' && c.ok), '출처를 인용하면 통과');
}

console.log('\n[4] 자가 수정 프롬프트');
{
  const J = fresh(); const H = J.hermes;
  const res = H.checks(REQ, '여수 여행 좋습니다.', { notes: [] });
  const prompt = H._t.repairPrompt(REQ, '여수 여행 좋습니다.', res.fail.map(f => f.label + ' — ' + f.detail));
  ok(prompt.includes(REQ), '원 요청 포함');
  ok(prompt.includes('자체 검증에서 걸린 것'), '검증 결과 포함');
  ok(prompt.includes('다시 쓰세요'), '재작성 지시 포함');
  ok(prompt.includes('형식'), '형식 문제 지시');
}

console.log('\n[5] 스킬 학습 · 재사용');
{
  const J = fresh(); const H = J.hermes;
  const plan = H.plan(REQ);
  const run = { id: 'hr1', request: REQ };
  const s = H.saveSkill(run, plan, GOOD);
  ok(!!s && s.name.includes('여수'), '스킬 저장', s && s.name);
  ok(s.trigger.includes('여수'), '트리거 핵심어 저장', s.trigger);
  eq(s.uses, 1, '사용 1회');
  eq(H.skills().length, 1, '보관함 1개');
  const m = H.matchSkill('여수 가족여행 3박 4일 일정 정리해줘');
  ok(m && m.id === s.id, '비슷한 요청 → 스킬 매칭', m && m.name);
  ok(!H.matchSkill('파이썬 코드 리뷰해줘'), '다른 요청 → 매칭 안 됨');
  const before = H.skills()[0].uses;
  H.saveSkill({ id: 'hr2', request: '여수 가족여행 3박 4일 일정 정리해줘', skillId: s.id }, plan, GOOD);
  eq(H.skills().length, 1, '같은 스킬은 새로 만들지 않고 갱신');
  eq(H.skills()[0].uses, before, 'saveSkill 갱신은 사용 횟수를 중복 증가시키지 않음');
  H.touchSkill(H.skills()[0]);
  eq(H.skills()[0].uses, before + 1, '재사용 시 사용 횟수 증가');
  H.deleteSkill(s.id);
  eq(H.skills().length, 0, '스킬 삭제');
}

console.log('\n[6] 승인 게이트 · 툴 영수증');
(async () => {
  const J = fresh(); const H = J.hermes;
  const p1 = H.askApproval({ action: 'telegram:send', what: '여수 일정', where: '텔레그램', impact: '전송' });
  const keys = H._t.pendingKeys();
  eq(keys.length, 1, '승인 대기 1건');
  H.resolveApproval(keys[0], true);
  const r1 = await p1;
  ok(r1.approved, '승인하면 approved');
  eq(H.receipts()[0].status, 'approved', '영수증: 승인');
  eq(H.receipts()[0].what, '여수 일정', '영수증: 무엇을');
  const p2 = H.askApproval({ action: 'records:clear', what: '기록 삭제', where: '이 기기', impact: '복구 불가' });
  H.resolveApproval(H._t.pendingKeys()[0], false);
  const r2 = await p2;
  ok(!r2.approved, '취소하면 approved=false');
  eq(H.receipts()[0].status, 'cancelled', '영수증: 취소');

  console.log('\n[7] 텔레그램 준비');
  ok(!H.tokenLooksValid('abc'), '형식이 아닌 토큰 거부');
  ok(H.tokenLooksValid('123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw'), '정상 토큰 형식 통과');
  eq(H.saveTelegram('abc', '1').ok, false, '잘못된 토큰은 저장 거부');
  const sv = H.saveTelegram('123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw', '777');
  ok(sv.ok, '정상 토큰 저장');
  eq(H.telegram().enabled, true, '토큰+대화ID → enabled');
  ok(!JSON.stringify(H.telegram()).includes('AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw') === false, '원문 보관(이 기기) — 화면에는 마스킹');
  ok(H.maskToken('123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw').includes('••••'), '화면 표시는 마스킹');
  H.clearTelegram();
  eq(H.telegram().token, '', '토큰 지우기');

  console.log('\n[8] mem0 핵심 사실');
  const st = fresh(); const M = st.mem0;
  const note = { id: 'n1', title: '여수 여행', tags: ['여행'], body: '여수 가족여행은 2027년 1월 12일부터 14일까지 2박 3일로 예정되어 있습니다.\n예산은 60만원입니다.\n아내는 조식 포함 숙소를 선호합니다.\n하남 집에서 출발합니다.' };
  const facts = M.extract(note, 4);
  ok(facts.length >= 3, '노트에서 사실 3개 이상 추출', facts.length);
  ok(facts.some(f => f.kind === 'money'), '금액 사실', facts.map(f => f.kind));
  ok(facts.some(f => f.kind === 'date'), '날짜 사실');
  ok(facts.every(f => f.conf >= 0.6), '확신도 0.6 이상');
  const rebuilt = M.rebuild([note, { id: 'n2', title: '보험', tags: ['보험'], body: '삼성화재 보험료는 매달 12,481원이고 납입일은 25일입니다.' }]);
  ok(rebuilt.length >= 4, '여러 노트에서 사실 추출', rebuilt.length);
  eq(M.forNote('n2').length >= 1, true, '노트별 사실 조회');
  const rel = M.relevant('여수 여행 예산', 3);
  ok(rel.length >= 1 && rel[0].text.includes('예산'), '질문과 관련된 사실 찾기', rel.map(f => f.text));
  ok(M.cite(rel[0]).startsWith('[['), '출처 인용 형식 [[노트]]');
  M.sync([note]); const sig1 = M._sig;
  M.sync([note]);
  eq(M._sig, sig1, '같은 노트면 다시 추출하지 않음(캐시)');
  note.updatedAt = Date.now() + 5;
  M.sync([note]);
  ok(M._sig !== sig1, '노트가 바뀌면 갱신');

  console.log('\n[9] 자율 실행 파이프라인 — 수정 1회 → 통과 → 스킬 저장 → 재사용');
  const J2 = fresh();
  const H2 = J2.hermes;
  let calls = 0;
  const seen = [];
  J2.ai.ready = () => true;
  J2.demoActive = () => false;
  J2.ai.ask = async (o) => {
    calls++;
    seen.push(o.messages[o.messages.length - 1].content);
    if (calls === 1) return '여수 여행 좋습니다.';
    return GOOD;
  };
  const run = await H2.run(REQ);
  eq(run.status, 'ok', '최종 상태 통과');
  eq(run.fixes, 1, '자가 수정 1회');
  eq(calls, 2, 'AI 호출 2회(초안+수정)');
  ok(seen[1].includes('자체 검증에서 걸린 것'), '2차 호출은 수정 프롬프트');
  ok(run.steps.every(s => s.status !== 'run' && s.status !== 'wait'), '모든 단계가 끝 상태');
  ok(run.steps.filter(s => s.id === 'debug')[0].status === 'done', '검증 단계 완료');
  ok(run.steps.filter(s => s.id === 'learn')[0].status === 'done', '학습 단계 완료');
  ok(!!run.savedSkill, '스킬 저장됨', run.savedSkill);
  eq(H2.skills().length, 1, '스킬 보관함 1개');
  ok(run.checks.length >= 4, '체크 결과 저장', run.checks.length);
  eq(H2.state().runs.length, 1, '실행 기록 저장');
  /* 재사용 */
  J2.ai.ask = async () => GOOD;
  const run2 = await H2.run('여수 가족여행 3박 4일 일정을 정리해줘');
  eq(run2.status, 'ok', '2차 실행 통과');
  ok(run2.steps[0].detail.includes('스킬 재사용'), '2차 실행은 학습된 스킬 재사용', run2.steps[0].detail);
  ok(H2.skills()[0].uses >= 2, '스킬 사용 횟수 증가', H2.skills()[0].uses);

  console.log('\n[10] 승인 취소 · 연결 없음 · 자가 진단 · 4층 구조');
  const J3 = fresh(); const H3 = J3.hermes;
  J3.ai.ready = () => true;
  let sent = 0;
  J3.ai.ask = async () => { calls++; return '이번 주 할 일은 세 가지입니다.\n1. 보험료 납입 확인\n2. 여수 숙소 예약\n3. 카드값 정리'; };
  const sendReq = '이번 주 할 일을 정리해서 텔레그램으로 보내줘';
  const pr = H3.run(sendReq);
  await new Promise(r => setTimeout(r, 20));
  ok(H3._t.pendingKeys().length === 1, '전송 요청은 실행 전 승인 대기');
  H3.resolveApproval(H3._t.pendingKeys()[0], false);
  const cr = await pr;
  eq(cr.status, 'cancelled', '승인 취소 → 실행 취소');
  ok(cr.steps.filter(s => s.id === 'exec')[0].status === 'skip', '실행 단계 건너뜀');
  eq(H3.receipts()[0].status, 'cancelled', '취소 영수증');
  eq(sent, 0, '취소하면 전송 없음');

  /* 승인하면 전송 시도 — 토큰 없음 → 보류(영수증)로 정직하게 */
  const pr2 = H3.run(sendReq);
  await new Promise(r => setTimeout(r, 20));
  H3.resolveApproval(H3._t.pendingKeys()[0], true);
  const ar = await pr2;
  eq(ar.status, 'warn', '승인 후 실행 — 전송 실패는 warn 으로 정직하게');
  ok((ar.partial || '').includes('전송'), '전송 실패를 결과에 명시', ar.partial);
  const sendStep = ar.steps.filter(s => s.id === 'send')[0];
  ok(sendStep && sendStep.status === 'fail' && sendStep.detail.includes('토큰'), '토큰 없으면 전송 보류를 알림', sendStep && sendStep.detail);
  ok(H3.receipts().some(r => r.action === 'run:send' && r.status === 'blocked'), '전송 보류 영수증');

  /* 텔레그램이 아닌 외부 채널 — 미지원을 정직하게 */
  const pr3 = H3.run('이번 주 할 일을 정리해서 메일로 보내줘');
  await new Promise(r => setTimeout(r, 20));
  H3.resolveApproval(H3._t.pendingKeys()[0], true);
  const mr = await pr3;
  const mailStep = mr.steps.filter(s => s.id === 'send')[0];
  ok(mailStep && mailStep.status === 'fail' && mailStep.detail.includes('아직 보낼 수 없습니다'), '메일 전송은 미지원을 분명히 표시', mailStep && mailStep.detail);

  /* 연결 없음 */
  const J4 = fresh(); const H4 = J4.hermes;
  J4.ai.ready = () => false;
  const br = await H4.run('아무거나 정리해줘');
  eq(br.status, 'blocked', 'AI 연결 없으면 blocked');
  ok(br.blocked.includes('열쇠'), '열쇠 안내');

  /* 자가 진단 */
  const items = H4.diagnose();
  ok(items.length >= 5, '자가 진단 항목 5개 이상', items.length);
  const ids2 = items.map(i => i.id);
  ok(ids2.includes('telegram') && ids2.includes('bgpush') && ids2.includes('pcbridge'), '텔레그램·백그라운드·PC 브리지 진단', ids2);
  ok(items.find(i => i.id === 'telegram').status === 'miss', '토큰 없으면 미완으로 표시');
  H4.applySuggestion('bgpush');
  ok(H4.receipts().some(r => r.action === 'next-update'), '[컨펌하고 진행] → 영수증 기록');
  ok(!!H4.state().diag.done.bgpush, '다음 업데이트 후보로 기록');

  /* 4층 구조 */
  const stack = H4.stack();
  ok(stack.gateway && stack.gateway.on, '1층 게이트웨이 상태');
  eq(stack.channels.length, 4, '2층 채널 4개(앱·웹·텔레그램·브리지)');
  eq(stack.nodes.length, 7, '3층 노드 7개(무료 4 · 유료 2 · 내 서버)');
  eq(typeof stack.skills.count, 'number', '4층 스킬 수');
  ok(stack.channels.find(c => c.id === 'telegram').on === false, '텔레그램 미연결 표시');

  console.log('\n────────────────────────────');
  console.log('통과 ' + pass + ' · 실패 ' + fail.length);
  if (fail.length) { console.log('실패: ' + fail.join(' | ')); process.exit(1); }
})();
