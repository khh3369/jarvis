#!/usr/bin/env node
/* JARVIS ONE — 🧬 이란성 쌍둥이 기획 단위 테스트
   실행: PATH=/workspace/build-tools/node/bin:$PATH node tools/test-twin-unit.js */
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
require(path.join(jsRoot, 'brain.js'));
require(path.join(jsRoot, 'twin.js'));

const J = global.J;
const B = J.brain, T = B._t, TW = J.twin;
let fails = 0;
function ok(c, label, extra) {
  if (c) console.log('  ✓ ' + label);
  else { fails++; console.log('  ✗ ' + label + (extra !== undefined ? '  ← ' + JSON.stringify(extra) : '')); }
}
function eq(a, b, label) { ok(a === b, label, { actual: a, expected: b }); }

J.load(); T.load();

const RESULT = {
  file: { name: 'com.example.memo.apk', size: 12 * 1024 * 1024 },
  manifest: {
    package: 'com.example.memo', versionName: '2.1.0', versionCode: 210, minSdk: 24, targetSdk: 34,
    application: { label: '메모장' },
    components: {
      activity: [{ name: 'com.example.memo.MainActivity' }, { name: 'com.example.memo.EditActivity' }, { name: 'com.example.memo.SettingsActivity' }],
      service: [{ name: 'com.example.memo.SyncService' }], receiver: [], provider: []
    },
    permissions: [
      { short: 'android.permission.CAMERA', label: '카메라', level: 'danger' },
      { short: 'android.permission.ACCESS_FINE_LOCATION', label: '정밀 위치', level: 'danger' },
      { short: 'android.permission.INTERNET', label: '인터넷', level: 'normal' },
      { short: 'android.permission.POST_NOTIFICATIONS', label: '알림', level: 'normal' }
    ]
  },
  dex: {
    frameworks: [{ name: 'WebView' }, { name: 'AdMob' }],
    hosts: [{ host: 'api.example.com' }, { host: 'ads.example.net' }],
    classes: 320, methods: 2100, packages: [{ name: 'com.example', count: 40 }]
  },
  assets: { texts: [{ name: 'assets/index.html' }, { name: 'assets/app.js' }] },
  findings: [{ title: '평문 http 주소 1건' }]
};

console.log('\n[1] 분석 결과 → 기획용 정보');
const info = TW.info(RESULT);
eq(info.appName, '메모장', '앱 이름');
eq(info.pkg, 'com.example.memo', '패키지');
eq(info.activities.length, 3, '화면 3개');
ok(info.danger.length === 2, '민감 권한 2개', info.danger.map(d => d.label));
ok(info.frameworks.indexOf('WebView') >= 0, '프레임워크', info.frameworks);
ok(info.hosts.indexOf('api.example.com') >= 0, '연결 도메인', info.hosts);

console.log('\n[2] 살릴 기능 · 뺄 것 재해석');
const feats = TW.features(RESULT).map(f => f.name);
ok(feats.some(f => f.indexOf('사진') >= 0), '카메라 → 사진 기능', feats);
ok(feats.some(f => f.indexOf('위치') >= 0), '위치 → 위치 안내', feats);
ok(feats.some(f => f.indexOf('여러 화면') >= 0), '화면 3개 → 다중 화면', feats);
const drops = TW.drop(RESULT);
ok(drops.some(d => d.indexOf('위치') >= 0), '정밀 위치 수집은 뺀다', drops);
ok(drops.some(d => d.indexOf('광고') >= 0), '광고 SDK는 뺀다', drops);
ok(drops.some(d => d.indexOf('복사') >= 0), '원본 복사 금지', drops);

console.log('\n[3] 기획서(코드·디자인은 새로)');
const brief = TW.brief(RESULT);
ok(brief.indexOf('# 🧬 메모장 이란성 쌍둥이 기획') === 0, '제목', brief.slice(0, 40));
ok(brief.indexOf('## 2. 살릴 것') > 0 && brief.indexOf('## 3. 뺄 것') > 0, '살릴 것·뺄 것 구역');
ok(brief.indexOf('## 4. 새로 만들 것') > 0 && brief.indexOf('완전히 새로') > 0, '새로 만들 것 구역');
ok(brief.indexOf('| 화면 | 하는 일 |') > 0, '화면 설계 표');
ok(brief.indexOf('"items"') > 0, '데이터 모델(JSON)');
ok(brief.indexOf('원본 앱의 코드·APK·이미지·로고·이름을 복사하지 않습니다') > 0, '지킬 선(복사 금지)');
ok(brief.length > 600, '기획 분량 ' + brief.length + '자');

console.log('\n[4] AI 프롬프트 · 앱 빌더 연결문');
const prompt = TW.prompt(RESULT);
ok(prompt.indexOf('이란성 쌍둥이') > 0 && prompt.indexOf('원본 코드·상표를 복사하지 말고') > 0, 'AI 프롬프트 규칙');
ok(prompt.indexOf('com.example.memo') > 0, '분석값 포함');
const topic = TW.buildTopic(RESULT, brief);
ok(topic.indexOf('이란성 쌍둥이 앱을 만들어줘') > 0, '앱 빌더 요청문');
ok(topic.indexOf('[기획]') > 0 && topic.indexOf('[조건]') > 0, '기획·조건 포함');
ok(TW.dreamTopic(RESULT, brief).indexOf('기획서를 다듬어줘') > 0, '드림팀 요청문');

console.log('\n[5] 두뇌 연결 (기획 노트)');
const before = B.notes().length;
const saved = B.saveNote({ title: '🧬 메모장 이란성 쌍둥이 기획', body: brief, type: 'apk', tags: ['이란성쌍둥이', 'APK분석'] });
eq(B.notes().length, before + 1, '두뇌에 기획 노트 저장');
eq(saved.note.type, 'apk', '유형 apk(파트 색)');
ok(saved.note.tags.indexOf('이란성쌍둥이') >= 0, '태그 자동', saved.note.tags);

console.log('\n결과: ' + (fails ? fails + '건 실패' : '모두 통과'));
process.exit(fails ? 1 : 0);
