#!/usr/bin/env node
/* 알파 에이전트 v1.6.0 — 단위 검증 (Node)
   1) 버전 · 브랜드(알파) · 기존 데이터 호환
   2) 429 카운트다운 표기 · 한도 계획(Retry-After/일일/분당)
   3) 429 저장 · 기기에 남기기 · 0초 자동 해제
   4) 접속 상태 바 배지 · 복구 카드의 카운트다운
   5) AI 마중 홈 의도 파악 · 대화 저장
   6) 아이콘(알파 A) · 매니페스트 · swarm
   실행: PATH=/workspace/build-tools/node/bin:$PATH node tools/test-v160.js
*/
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

let pass = 0, fail = [];
function ok(c, label, extra) { if (c) { pass++; console.log('  ✓ ' + label); } else { fail.push(label); console.log('  ✗ ' + label + (extra !== undefined ? '  ← ' + JSON.stringify(extra) : '')); } }
function eq(a, b, label) { ok(a === b, label, { actual: a, expected: b }); }
const sleep = ms => new Promise(r => setTimeout(r, ms));

function fresh(opts) {
  opts = opts || {};
  delete global.J;
  ['core', 'engine', 'home'].forEach(function (m) {
    try { delete require.cache[require.resolve(path.join(ROOT, 'web/js/' + m + '.js'))]; } catch (e) {}
  });
  const ls = opts.ls || {};
  global.localStorage = {
    getItem: k => (k in ls ? ls[k] : null),
    setItem: (k, v) => { ls[k] = String(v); },
    removeItem: k => { delete ls[k]; }
  };
  const J = require(path.join(ROOT, 'web/js/core.js'));
  require(path.join(ROOT, 'web/js/engine.js'));
  global.document = undefined;
  J.load();
  J.ST.settings.seenIntro = true;
  J.brain = { notes: function () { return opts.notes || []; } };
  J.hermes = { skills: function () { return opts.skills || []; } };
  require(path.join(ROOT, 'web/js/home.js'));
  return J;
}

(async function () {
  console.log('\n[1] 버전 · 브랜드 · 기존 데이터 호환');
  {
    const J = fresh();
    eq(J.VERSION, '1.6.2', 'core.js 버전 1.6.2');
    eq(J.BRAND, '알파 에이전트', '브랜드 이름 알파 에이전트');
    eq(J.CORE_NAME, '알파', '마중 AI 애칭 알파');
    eq(J.LS.settings, 'jarvisOne.settings.v1', '기존 localStorage 키 그대로 (데이터 보존)');
    ok(J.APK_URL.indexOf('khh3369.github.io/jarvis/') >= 0, 'GitHub Pages /jarvis/ 경로 유지');

    const idx = fs.readFileSync(path.join(ROOT, 'web/index.html'), 'utf8');
    ok(idx.includes('<title>알파 에이전트'), 'index.html 타이틀 알파 에이전트');
    ok(idx.includes('<h1>알파 에이전트</h1>'), '상단 브랜드명 알파 에이전트');
    ok(idx.includes('id="screen-home"'), 'AI 마중 홈 화면 존재');
    ok(idx.includes('id="kore-core"') && idx.includes('id="kore-input"'), '숨 쉬는 코어 아바타 · 지시 입력창');
    ok(idx.includes('js/home.js?v=1.6.2'), 'index.html 에 home.js');
    ok(idx.includes('data-goto="home"'), '상단 로고 → 홈 진입');
    ok(idx.includes('data-tab="talk"') && idx.includes('data-tab="studio"') && idx.includes('data-tab="brain"') &&
      idx.includes('data-tab="dreamteam"') && idx.includes('data-tab="hub"') && idx.includes('data-nav="more"'),
      '하단 탭 6개(AI TALK·스튜디오·두뇌·드림팀·자동화·더보기) 유지');
    ok(!/KORE|JARVIS ONE/.test(idx), '옛 브랜드 문구 없음');

    const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/manifest.json'), 'utf8'));
    eq(man.name.indexOf('알파 에이전트'), 0, 'manifest 이름 알파 에이전트');
    eq(man.short_name, '알파 에이전트', 'manifest 짧은 이름');
    ok(man.icons.some(i => i.src === 'icons/icon-512.png' && i.sizes === '512x512'), 'manifest 512 아이콘');
    ok(man.icons.some(i => i.purpose === 'maskable'), 'manifest maskable 아이콘');

    const sw = fs.readFileSync(path.join(ROOT, 'web/sw.js'), 'utf8');
    ok(sw.includes('alpha-agent-v1.6.2'), '서비스워커 캐시 v1.6.1');
    ok(sw.includes('./js/home.js'), '서비스워커가 home.js 캐시');

    const strings = fs.readFileSync(path.join(ROOT, 'android/app/src/main/res/values/strings.xml'), 'utf8');
    ok(strings.includes('알파 에이전트'), '안드로이드 앱 표시 이름 알파 에이전트');
    const gr = fs.readFileSync(path.join(ROOT, 'android/app/build.gradle.kts'), 'utf8');
    ok(/versionCode\s*=\s*12/.test(gr), 'APK versionCode 12');
    ok(/versionName\s*=\s*"1\.6\.2"/.test(gr), 'APK versionName 1.6.2');
  }

  console.log('\n[2] 카운트다운 표기 · 한도 계획');
  {
    const J = fresh();
    eq(J.fmtCountdown(45000), '00:45', '45초 → 00:45');
    eq(J.fmtCountdown(65000), '01:05', '65초 → 01:05');
    eq(J.fmtCountdown(1000), '00:01', '1초 → 00:01');
    eq(J.fmtCountdown(0), '00:00', '0초 → 00:00');
    eq(J.fmtCountdown(3661000), '1:01:01', '1시간 → 1:01:01');
    eq(J.cdText('left', 45000), '⏱️ 00:45 후 풀림', '카드 문구 ⏱️ 00:45 후 풀림');
    eq(J.cdText('short', 45000), '⏱️ 00:45', '배지 문구 ⏱️ 00:45');

    let p = J.aiLimitPlan('gemini', 'rate limit', 12);
    eq(p.basis, 'retry-after', 'Retry-After 우선');
    eq(p.ms, 12000, 'Retry-After 12초 → 12초');
    p = J.aiLimitPlan('openrouter', 'free-models-per-day limit reached', 0);
    ok(p.ms > 60e3 && p.basis === 'daily', '헤더 없음 + 일일 한도 → 자정(UTC)까지', p);
    p = J.aiLimitPlan('gemini', 'Too many requests', 0);
    eq(p.ms, 60000, '헤더 없음 + 분당 한도 → 60초');
    eq(J.aiRetryAfter(null, '{"error":{"details":[{"retryDelay":"7s"}]}}'), 7, '본문 retryDelay 도 읽음');
    p = J.aiLimitPlan('gemini', 'x', 999999);
    eq(p.ms, 24 * 3600e3, '최대 24시간으로 제한');
  }

  console.log('\n[3] 429 → 저장 → 0초 자동 해제');
  {
    const J = fresh();
    J.addKey('openrouter', 'sk-or-v1-TEST000000000000000000000000');
    global.fetch = async function () {
      return {
        ok: false, status: 429,
        headers: { get: function (h) { return String(h).toLowerCase() === 'retry-after' ? '2' : null; } },
        text: async function () { return JSON.stringify({ error: { message: 'free-models-per-day exhausted' } }); }
      };
    };
    let err = null;
    try {
      await J.ai.ask({ messages: [{ role: 'user', content: '안녕' }], target: { service: 'openrouter', model: 'x:free' }, limitBudget: 0 });
    } catch (e) { err = e; }
    ok(err && err.kind === 'allfail', '429 는 allfail 로 정리', err && err.kind);
    ok(J.aiLimitLeft('openrouter') > 1000, '한도 남은 시간 기록(약 2초)');
    const info = J.aiLimitInfo('openrouter');
    eq(info.basis, 'retry-after', '한도 근거 = Retry-After');
    ok(J.ST.settings.limits && J.ST.settings.limits.openrouter, '기기에 한도 저장(settings.limits)');
    ok(J.aiCooldownLeft() > 0, '전체 쿨다운에 반영');

    const bar = require(path.join(ROOT, 'web/js/aibar.js'));
    const st = bar.stateOf('openrouter');
    eq(st.key, 'limit', '상태 바 배지 = 한도 대기');
    ok(/^⏱️ 00:0\d$/.test(st.label), '배지에 1초 단위 카운트다운', st.label);
    ok(st.full.indexOf('후 풀림') > 0, '배지 설명에 "후 풀림"');

    const card = J.aiRecoverCard({ kind: 'limit', service: 'openrouter', model: 'x:free', status: 429 });
    ok(card.includes('data-cd-until='), '복구 카드에 카운트다운 요소');
    ok(card.includes('⏱️'), '복구 카드에 ⏱️ 남은 시간');
    ok(card.includes('후 풀림'), '복구 카드 문구 "후 풀림"');

    /* 0초가 되면 자동으로 풀린다 */
    J.ST.settings.limits.openrouter.until = Date.now() + 120;
    J.aiLimitTick();
    await sleep(2400);
    eq(J.aiLimitLeft('openrouter'), 0, '0초가 지나면 한도 해제');
    ok(!J.ST.settings.limits.openrouter, '저장된 한도도 정리');
    const st2 = bar.stateOf('openrouter');
    eq(st2.key, 'on', '배지가 접속됨으로 복구');
  }

  console.log('\n[4] 저장된 한도 복원');
  {
    const now = Date.now();
    const J = fresh({ ls: { 'jarvisOne.settings.v1': JSON.stringify({ limits: { gemini: { until: now + 30000, at: now, ms: 30000, basis: 'minute', detail: '' } } }) } });
    const n = J.aiLoadLimits();
    eq(n, 1, '앱을 다시 열어도 한도 복원');
    ok(J.aiLimitLeft('gemini') > 20000, '남은 시간 이어서 셈');
    J.aiClearLimit('gemini');
    eq(J.aiLimitLeft('gemini'), 0, '해제');
  }

  console.log('\n[5] AI 마중 홈 — 의도 파악');
  {
    const J = fresh({ notes: [{ id: 'n1', title: '보험' }, { id: 'n2', title: '일정' }] });
    eq(J.home.route('안녕').mode, 'studio', '짧은 인사 → 알파가 바로 답');
    eq(J.home.route('유튜브 링크 요약해서 블로그 글로 만들어줘').mode, 'dreamteam', '글 요청 → 드림팀');
    eq(J.home.route('할 일 메모 앱 만들어줘').mode, 'talk', '앱 제작 → AI TALK');
    eq(J.home.route('전기차 vs 하이브리드, 지금 뭐 살까?').mode, 'talk', '비교 토론 → AI TALK');
    eq(J.home.route('내 보험과 이번 달 납입일을 정리해줘').mode, 'brain', '내 기억 질문 → 두뇌');
    eq(J.home.route('알아서 끝까지 정리해줘').mode, 'hermes', '자율 지시 → 자율 엔진');
    ok(J.home.route('블로그 글 써줘').label.indexOf('드림팀') >= 0, '의도 라벨 표시');

    J.home.msgs = [{ id: 'a', role: 'user', text: '테스트', at: Date.now() }];
    J.home.save();
    const raw = global.localStorage.getItem('alphaAgent.home.v1');
    ok(raw && JSON.parse(raw).msgs.length === 1, '마중 홈 대화를 기기에 저장');
  }

  console.log('\n[6] 아이콘(알파 A) · 화면 자산');
  {
    const icons = ['icon-512.png', 'icon-192.png', 'icon-maskable-512.png', 'favicon-64.png', 'apple-touch-icon.png', 'icon.svg'];
    icons.forEach(function (n) {
      ok(fs.existsSync(path.join(ROOT, 'web/icons', n)) && fs.statSync(path.join(ROOT, 'web/icons', n)).size > 500, 'web/icons/' + n);
    });
    const svg = fs.readFileSync(path.join(ROOT, 'web/icons/icon.svg'), 'utf8');
    ok(svg.includes('aria-label="알파 에이전트"') && svg.indexOf('data:image/png;base64,') > 0, 'icon.svg = 알파 심볼(어벤져스 마크)');
    const css = fs.readFileSync(path.join(ROOT, 'web/css/app.css'), 'utf8');
    ok(css.includes('.kore-core') && css.includes('@keyframes koreBreath'), 'CSS 에 숨 쉬는 코어');
    ok(css.includes('.rc-cd') && css.includes('.rc-timer'), 'CSS 에 한도 카운트다운');
  }

  console.log('\n────────────────────────────');
  console.log('통과 ' + pass + ' · 실패 ' + fail.length);
  if (fail.length) { console.log('실패: ' + fail.join(' | ')); process.exit(1); }
})().catch(function (e) { console.error('테스트 오류', e); process.exit(2); });
