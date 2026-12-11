#!/usr/bin/env node
/* 알파 에이전트 v1.6.3 — 단위 검증 (Node)
   1) 버전 · 빌드 (1.6.3 / versionCode 13)
   2) 📚 지식 도서관 데이터 — 매니페스트·권·분야·날짜·중복·출처·크기
   3) 중2 기말 대비(시험 일정·교과서·범위) 데이터
   4) 대학 전공 표준서적(실제 교재만) · 선수과목
   5) 1타 강사 분석(과목 커버리지·출처)
   6) 지식 전용 저장소 분리 · 같은 날짜 덮어쓰기(중복 방지)
   7) 화면·모듈·스크립트 배선 · APK 내보내기 · WorkManager
   8) 개인정보(학교명) 공개 데이터 미포함
   실행: PATH=/workspace/build-tools/node/bin:$PATH node tools/test-v163.js
*/
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const KB = path.join(ROOT, 'web/knowledge');

let pass = 0, fail = [];
function ok(c, label, extra) {
  if (c) { pass++; console.log('  ✓ ' + label); }
  else { fail.push(label); console.log('  ✗ ' + label + (extra !== undefined ? '  ← ' + JSON.stringify(extra) : '')); }
}
function eq(a, b, label) { ok(a === b, label, { actual: a, expected: b }); }
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const exists = p => fs.existsSync(path.join(ROOT, p));

console.log('\n1) 버전 · 빌드');
{
  const core = read('web/js/core.js');
  ok(/J\.VERSION = '1\.6\.3'/.test(core), 'core.js VERSION 1.6.3');
  ok(/C\.build = '1\.6\.3'/.test(read('web/js/compat.js')), 'compat.js build 1.6.3');
  const gradle = read('android/app/build.gradle.kts');
  ok(/versionCode = 13/.test(gradle), 'Android versionCode 13');
  ok(/versionName = "1\.6\.3"/.test(gradle), 'Android versionName 1.6.3');
  const act = read('android/app/src/main/java/com/pickle/jarvis/MainActivity.kt');
  ok(/fun appVersion\(\): String = "1\.6\.3"/.test(act), 'Bridge appVersion 1.6.3');
  ok(/JarvisOneApp\/1\.6\.3/.test(act), 'WebView UA 1.6.3');
  ok(/alpha-agent-v1\.6\.3/.test(read('web/sw.js')), '서비스 워커 캐시 v1.6.3');
  const html = read('web/index.html');
  ok(!/\?v=1\.6\.2/.test(html), 'index.html 에 v=1.6.2 잔재 없음');
  ok((html.match(/\?v=1\.6\.3/g) || []).length >= 20, 'index.html 자산 버전 1.6.3');
}

console.log('\n2) 📚 지식 도서관 데이터');
let idx, editions = {};
{
  const p = path.join(KB, 'index.json');
  ok(fs.existsSync(p), 'knowledge/index.json 존재');
  idx = readJson(p);
  eq(idx.schema, 1, '매니페스트 schema 1');
  eq(idx.appVersionHint, '1.6.3', 'appVersionHint 1.6.3');
  ok(/^\d{4}\.\d{2}\.\d{2}\.\d+$/.test(idx.libraryVersion || ''), 'libraryVersion 형식 ' + idx.libraryVersion);
  const ids = (idx.fields || []).map(f => f.id);
  ['ai-papers', 'current-affairs', 'daily', 'elem', 'middle', 'high', 'university', 'instructors'].forEach(id => {
    ok(ids.indexOf(id) >= 0, '분야 있음: ' + id);
  });
  eq(ids.length, 8, '분야 8개');
  eq((idx.fields.find(f => f.id === 'daily') || {}).editions, 0, '오늘의 복습은 앱이 매일 만듦(정적 0권)');
  ok((idx.editions || []).length >= 7, '매니페스트 권 ≥ 7');
  const seen = {}; let badPath = [], badDate = [], dup = [];
  (idx.editions || []).forEach(e => {
    const k = e.field + '|' + e.date;
    if (seen[k]) dup.push(k); seen[k] = 1;
    if (!fs.existsSync(path.join(KB, e.path))) badPath.push(e.path);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) badDate.push(e.date);
  });
  eq(badPath.length, 0, '모든 권 파일 존재', badPath);
  eq(badDate.length, 0, '모든 날짜 형식 YYYY-MM-DD', badDate);
  eq(dup.length, 0, '매니페스트에 같은 분야·날짜 중복 없음', dup);
}
{
  let totalBytes = 0, maxBytes = 0, bad = [];
  (idx.editions || []).forEach(meta => {
    const ed = readJson(path.join(KB, meta.path));
    const size = fs.statSync(path.join(KB, meta.path)).size;
    totalBytes += size; maxBytes = Math.max(maxBytes, size);
    editions[ed.field + '|' + ed.date] = ed;
    if (ed.field !== meta.field) bad.push('field ' + meta.path);
    if (ed.date !== meta.date) bad.push('date ' + meta.path);
    if (!ed.fieldName || !ed.emoji) bad.push('name ' + meta.path);
    if (!ed.summary || ed.summary.length < 10) bad.push('summary ' + meta.path);
    if (!Array.isArray(ed.sections)) bad.push('sections ' + meta.path);
    (ed.sections || []).forEach(s => {
      if (!s.heading) bad.push('sec.heading ' + meta.path);
      if (s.table && (!s.table.head || !Array.isArray(s.table.rows))) bad.push('table ' + meta.path);
    });
    (ed.items || []).forEach(it => { if (!it.title) bad.push('item ' + meta.path); });
    (ed.sources || []).forEach(s => { if (!s.name || !/^https?:\/\//.test(s.url || '')) bad.push('src ' + meta.path); });
    if (!ed.limits) bad.push('limits ' + meta.path);
  });
  eq(bad.length, 0, '모든 권의 구조 유효', bad.slice(0, 6));
  ok(maxBytes < 60000, '권 하나 < 60KB (' + Math.round(maxBytes / 1024) + 'KB)');
  ok(totalBytes < 400 * 1024, '지식 데이터 전체 < 400KB (' + Math.round(totalBytes / 1024) + 'KB)');
}

console.log('\n3) 🏫 중2 기말 대비');
{
  const mid = Object.keys(editions).map(k => editions[k]).filter(e => e.field === 'middle')[0];
  ok(!!mid, '중등 교과 권 존재');
  ok(!!mid.exam, 'exam 객체 있음');
  eq((mid.exam.days || []).length, 3, '시험일 3일');
  const days = (mid.exam.days || []).map(d => d.date + ':' + d.subjects.join('·'));
  ok(days.indexOf('2026-12-14:영어·과학') >= 0, '12/14 영어·과학');
  ok(days.indexOf('2026-12-15:도덕·수학') >= 0, '12/15 도덕·수학');
  ok(days.indexOf('2026-12-16:역사·국어') >= 0, '12/16 역사·국어');
  const books = mid.exam.books || [];
  eq(books.length, 6, '교과서 6과목');
  const bySubj = {}; books.forEach(b => bySubj[b.subject] = b);
  eq((bySubj['국어'] || {}).publisher, '비상교육', '국어 비상교육');
  eq((bySubj['영어'] || {}).publisher, 'NE능률', '영어 NE능률');
  eq((bySubj['수학'] || {}).publisher, '동아출판', '수학 동아출판');
  eq((bySubj['과학'] || {}).publisher, '천재교과서', '과학 천재교과서');
  eq((bySubj['역사'] || {}).publisher, '해냄에듀', '역사 해냄에듀');
  eq((bySubj['도덕'] || {}).publisher, '해냄에듀', '도덕 해냄에듀');
  ok(/닮음/.test((bySubj['수학'] || {}).scope || ''), '수학 범위에 닮음 포함');
  ok((mid.grades || []).length === 3, '중1~중3 학년');
  const allText = JSON.stringify(mid);
  ok(/AI 변형 출제/.test(allText), 'AI 변형 출제 프레임 포함');
  ok(/조건 바꾸기/.test(allText) && /지문 재구성/.test(allText) && /서술형/.test(allText), '4대 변형 유형 포함');
}

console.log('\n4) 🏛️ 대학 전공 표준서적');
{
  const uni = Object.keys(editions).map(k => editions[k]).filter(e => e.field === 'university')[0];
  ok(!!uni, '대학 전공 권 존재');
  eq((uni.majors || []).length, 6, '계열 6개');
  let books = [];
  (uni.majors || []).forEach(m => {
    ok((m.roadmap || []).length >= 4, m.name + ' 로드맵 ≥4');
    ok((m.books || []).length >= 5, m.name + ' 책 ≥5');
    (m.books || []).forEach(b => {
      books.push(b);
      if (!b.title || !b.authors || !b.why || !Array.isArray(b.topics) || !Array.isArray(b.prereq)) {
        ok(false, '책 필드 누락: ' + (b.title || '?'));
      }
    });
  });
  ok(books.length >= 30, '전공서적 ≥30권 (' + books.length + ')');
  const titles = books.map(b => b.title);
  const dupT = titles.filter((t, i) => titles.indexOf(t) !== i);
  eq(dupT.length, 0, '책 제목 중복 없음', dupT);
  ['Introduction to Algorithms (CLRS)', 'Structure and Interpretation of Computer Programs (SICP)',
   'Principles of Economics', 'Fundamentals of Physics', 'Artificial Intelligence: A Modern Approach',
   'Campbell Biology'].forEach(t => ok(titles.indexOf(t) >= 0, '대표 교재 포함: ' + t));
  ok(books.some(b => /Mankiw/.test(b.authors)), '맨큐의 경제학 저자 확인');
  ok(books.some(b => /Halliday/.test(b.authors)), '할리데이 일반물리학 저자 확인');
  ok(books.some(b => /Cormen/.test(b.authors)), 'CLRS 저자 확인');
}

console.log('\n5) 🎤 1타 강사 분석');
{
  const ins = Object.keys(editions).map(k => editions[k]).filter(e => e.field === 'instructors')[0];
  ok(!!ins, '강사 분석 권 존재');
  const list = ins.instructors || [];
  ok(list.length >= 15, '강사 ≥15명 (' + list.length + ')');
  const subs = {};
  list.forEach(x => subs[x.subject] = (subs[x.subject] || 0) + 1);
  ['국어', '수학', '영어', '한국사', '사회탐구', '과학탐구'].forEach(s => ok(subs[s] > 0, s + ' 라인 있음'));
  ok(list.every(x => x.courses && x.courses.length && x.method && x.mistakes && x.mistakes.length), '강사별 강좌·교수법·실수 포인트');
  ok(list.every(x => /^https?:\/\//.test(x.source || '')), '강사별 출처 URL');
  ok(list.some(x => x.free === true && /EBSi/.test(x.org)), 'EBSi(무료) 라인 포함');
  ok(/1타.*마케팅|마케팅 지표/.test(JSON.stringify(ins.sections || [])), '1타 기준에 대한 유보 문구');
}

console.log('\n6) 지식 전용 저장소 · 중복 방지');
{
  const store = {};
  global.localStorage = {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: k => { delete store[k]; }
  };
  global.document = {
    getElementById: () => null,
    querySelectorAll: () => [],
    createElement: () => ({ addEventListener() {}, appendChild() {}, classList: { add() {}, remove() {} }, setAttribute() {} }),
    addEventListener() {}
  };
  global.navigator = { clipboard: null };
  delete global.J;
  require(path.join(ROOT, 'web/js/compat.js'));
  global.J = require(path.join(ROOT, 'web/js/core.js'));
  require(path.join(ROOT, 'web/js/engine.js'));
  require(path.join(ROOT, 'web/js/knowledge.js'));
  const K = global.J.knowledge;
  ok(!!K, 'knowledge 모듈 로드');
  K.load();
  const ed1 = { field: 'ai-papers', date: '2026-12-11', title: 'A', summary: 'x', checkedAt: '2026-12-11T09:00:00+09:00', items: [{ title: 'p1', url: 'https://a/1' }, { title: 'p1', url: 'https://a/1' }] };
  eq(K.merge(ed1), 'added', '첫 병합 = added');
  eq(K.st.editions['ai-papers|2026-12-11'].items.length, 1, '같은 URL 항목 중복 제거');
  const ed2 = Object.assign({}, ed1, { title: 'B', checkedAt: '2026-12-11T10:00:00+09:00' });
  eq(K.merge(ed2), 'replaced', '같은 분야·날짜 = replaced (새 행 추가 아님)');
  eq(Object.keys(K.st.editions).length, 1, '권은 1개 유지');
  eq(K.st.editions['ai-papers|2026-12-11'].title, 'B', '최신판으로 교체');
  eq(K.merge(Object.assign({}, ed1, { checkedAt: '2026-12-11T08:00:00+09:00' })), 'kept', '더 오래된 판은 무시');
  K.merge({ field: 'middle', date: '2026-12-11', title: 'M', summary: 'y', checkedAt: '2026-12-11T09:00:00+09:00', items: [] });
  K.merge({ field: 'middle', date: '2026-12-10', title: 'M0', summary: 'y', checkedAt: '2026-12-10T09:00:00+09:00', items: [] });
  const st = K.statusOf();
  eq(st.latest, '2026-12-11', '최신 날짜');
  eq(K.dates().length, 2, '날짜 서가 2개(2026-12-10·11)');
  eq(K.dates()[0], '2026-12-11', '날짜는 최신순');
  K.save();
  ok(Object.keys(store).indexOf('jarvisOne.knowledgeLibrary.v1') >= 0, '전용 키 jarvisOne.knowledgeLibrary.v1 사용');
  ok(!Object.keys(store).some(k => /brain/i.test(k)), '두뇌 저장소에 쓰지 않음');
  ok(JSON.stringify(st).indexOf('bodyVersion') >= 0, '상태에 본체 버전 분리 표시');
}

console.log('\n7) 화면 · 배선 · APK 내보내기');
{
  const html = read('web/index.html');
  ok(/id="screen-knowledge"/.test(html), '#screen-knowledge 존재');
  ok(/id="screen-tasks"/.test(html), '#screen-tasks 존재');
  ok(/js\/knowledge\.js\?v=1\.6\.3/.test(html), 'knowledge.js 로드');
  ok(/js\/tasks\.js\?v=1\.6\.3/.test(html), 'tasks.js 로드');
  const mods = read('web/js/modules.js');
  ok(/id: 'knowledge'/.test(mods), '모듈 knowledge 등록');
  ok(/id: 'tasks'/.test(mods), '모듈 tasks 등록');
  const boot = read('web/js/boot.js');
  ok(/'knowledge'/.test(boot.split('var EXTRA')[1].split(';')[0]), 'EXTRA 에 knowledge');
  ok(/J\.knowledge\.render\(\)/.test(boot) && /J\.tasks\.render\(\)/.test(boot), 'go() 연결');
  ok(/J\.knowledge\.init\(\)/.test(boot) && /J\.tasks\.init\(\)/.test(boot), 'init() 연결');
  const insp = read('web/js/inspector.js');
  ok(/exportApk/.test(insp), 'inspector exportApk 호출');
  ok(/listInstalled\('export'\)/.test(insp), '내보내기 모드 목록');
  const act = read('android/app/src/main/java/com/pickle/jarvis/MainActivity.kt');
  ['fun exportApk', 'fun scheduleTasks', 'fun cancelTasks', 'fun runTasksNow', 'fun getTaskState', 'fun consumeTaskResults']
    .forEach(s => ok(act.indexOf(s) >= 0, 'Bridge ' + s.replace('fun ', '')));
  ok(/APK_REQUEST/.test(act), 'APK 저장 요청 코드');
  ok(fs.existsSync(path.join(ROOT, 'android/app/src/main/java/com/pickle/jarvis/KnowledgeWorker.kt')), 'KnowledgeWalker.kt 존재');
  const wk = read('android/app/src/main/java/com/pickle/jarvis/KnowledgeWorker.kt');
  ok(/PeriodicWorkRequestBuilder/.test(wk) && /enqueueUniquePeriodicWork/.test(wk), 'WorkManager 주기 작업');
  ok(/api\.rss2json\.com/.test(wk), '백그라운드 수집 경로');
  ok(/NotificationChannel/.test(wk), '완료 알림');
  ok(/work-runtime-ktx/.test(read('android/app/build.gradle.kts')), 'WorkManager 의존성');
  const kn = read('web/js/knowledge.js');
  ok(/api\.rss2json\.com/.test(kn), '실시간 피드 경로(rss2json)');
  ok(/knowledge\/index\.json/.test(kn) || /KB_BASE/.test(kn), '정적 매니페스트 경로');
  ok(/PROMPTS\.lecture/.test(kn) || /lecture:/.test(kn), 'AI 핵심 개념 강의 프롬프트');
  ok(/quiz:/.test(kn) && /chapter:/.test(kn), 'AI 변형 문제·챕터 해설 프롬프트');
}

console.log('\n8) 개인정보(학교명) 공개 데이터 미포함');
{
  let hit = [];
  const walk = d => fs.readdirSync(d).forEach(f => {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) return walk(p);
    if (!/\.json$/.test(f)) return;
    if (/[가-힣]{2,4}(중|고등|초등)학교|kanghunhui/.test(fs.readFileSync(p, 'utf8'))) hit.push(p);
  });
  walk(KB);
  eq(hit.length, 0, '공개 지식 팩에 학교·이름 없음', hit);
  const kn = read('web/js/knowledge.js');
  ok(/기기에만/.test(kn) && /knowledgePersonal/.test(kn), '개인 설정은 기기 전용으로 분리');
}

console.log('\n결과: ' + pass + ' 통과 · ' + fail.length + ' 실패');
if (fail.length) { console.log('실패 목록:'); fail.forEach(f => console.log(' - ' + f)); process.exit(1); }
