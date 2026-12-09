#!/usr/bin/env node
/* AI TALK v1.2.9 단위 테스트
   실행: PATH=/workspace/build-tools/node/bin:$PATH node tools/test-v129.js
   - 💬 카톡 스타일 단톡방: 프로필·말풍선 · 답장 인용 박스 · 오른쪽 노란 내 말풍선 · 대화형/카드형 전환
   - ⚡ 원스톱 자동 실행: 명령 → 제안 → 비평 → 결론 → 코드 → 실행까지 중단 없이 완주
   - 🔴🟢 자동 이어가기/원스톱 스위치: 켜짐=초록 ON, 꺼짐=빨강 OFF
   - 📦 .apk 자체 역설계: ZIP·AndroidManifest(AXML)·dex 단서·PCAP 요약
   - 버전 1.2.9 / versionCode 11, v1.2.8 기능 회귀 없음 */
'use strict';

const path = require('path');
const fs = require('fs');
const zlib = require('zlib');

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
const css = fs.readFileSync(path.join(root, 'app.css'), 'utf8');
const vjson = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8'));
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const androidRoot = path.join(__dirname, '..', '..', 'ai-debate-android');
const manifest = fs.readFileSync(path.join(androidRoot, 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');
const mainKt = fs.readFileSync(path.join(androidRoot, 'app', 'src', 'main', 'java', 'com', 'khh3369', 'aidebate', 'MainActivity.kt'), 'utf8');
const gradle = fs.readFileSync(path.join(androidRoot, 'app', 'build.gradle.kts'), 'utf8');

/* ---------------------------------------------------------------- ZIP 도우미 */
function u16(n) { const b = Buffer.alloc(2); b.writeUInt16LE(n & 0xffff); return b; }
function u32(n) { const b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0); return b; }

function buildZip(files) {
  /* files: [{name, data:Buffer, store?:boolean}] — CRC는 파서가 쓰지 않으므로 0으로 둡니다. */
  const locals = [];
  const centrals = [];
  let offset = 0;
  files.forEach(function (f) {
    const nameBuf = Buffer.from(f.name, 'utf8');
    const raw = f.data;
    const method = f.store ? 0 : 8;
    const body = f.store ? raw : zlib.deflateRawSync(raw);
    const local = Buffer.concat([
      u32(0x04034b50), u16(20), u16(0), u16(method), u16(0), u16(0),
      u32(0), u32(body.length), u32(raw.length), u16(nameBuf.length), u16(0),
      nameBuf, body
    ]);
    const central = Buffer.concat([
      u32(0x02014b50), u16(20), u16(20), u16(0), u16(method), u16(0), u16(0),
      u32(0), u32(body.length), u32(raw.length), u16(nameBuf.length), u16(0), u16(0),
      u16(0), u16(0), u32(0), u32(offset), nameBuf
    ]);
    locals.push(local);
    centrals.push(central);
    offset += local.length;
  });
  const cd = Buffer.concat(centrals);
  const eocd = Buffer.concat([
    u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length),
    u32(cd.length), u32(offset), u16(0)
  ]);
  return Buffer.concat(locals.concat([cd, eocd]));
}

/* AXML 문자열 풀 (UTF-8) — AndroidManifest.xml 바이너리의 핵심 부분 */
function buildAxmlUtf8(strings) {
  const encoded = strings.map(function (s) {
    const utf8 = Buffer.from(s, 'utf8');
    // UTF-8 AXML 문자열: [문자 수 varint][바이트 수 varint][바이트][0]
    const chars = s.length;
    const parts = [];
    if (chars > 0x7f) parts.push(Buffer.from([0x80 | (chars >> 8), chars & 0xff]));
    else parts.push(Buffer.from([chars]));
    if (utf8.length > 0x7f) parts.push(Buffer.from([0x80 | (utf8.length >> 8), utf8.length & 0xff]));
    else parts.push(Buffer.from([utf8.length]));
    parts.push(utf8);
    parts.push(Buffer.from([0]));
    return Buffer.concat(parts);
  });
  const headerSize = 28;
  const offsets = [];
  let acc = 0;
  encoded.forEach(function (b) { offsets.push(acc); acc += b.length; });
  const data = Buffer.concat(encoded);
  const stringsStart = headerSize + offsets.length * 4;
  const size = stringsStart + data.length;
  const head = Buffer.concat([
    u16(0x0001), u16(headerSize), u32(size), u32(strings.length), u32(0),
    u32(0x100), u32(stringsStart), u32(0)
  ]);
  const offsetBuf = Buffer.concat(offsets.map(u32));
  const fileHeader = Buffer.concat([u16(0x0003), u16(8), u32(8 + size)]);
  return Buffer.concat([fileHeader, head, offsetBuf, data]);
}

function buildPcap(packetCount) {
  /* 리틀엔디언 파일: 매직 바이트가 d4 c3 b2 a1 이고 이후 필드도 리틀엔디언입니다. */
  const header = Buffer.concat([
    Buffer.from([0xd4, 0xc3, 0xb2, 0xa1]), u16(2), u16(4), u32(0), u32(0), u32(65535), u32(1)
  ]);
  const packets = [];
  for (let i = 0; i < packetCount; i++) {
    packets.push(Buffer.concat([u32(1700000000 + i), u32(0), u32(20), u32(20), Buffer.alloc(20, 0x41)]));
  }
  return Buffer.concat([header].concat(packets));
}

function baseDebate(extra) {
  return Object.assign({
    id: 'd129',
    createdAt: Date.now(),
    topic: '가족 캠핑 체크리스트 앱',
    mode: 'normal',
    target: null,
    rounds: 1,
    demo: true,
    oneStop: true,
    codeAuto: false,
    notes: [],
    proposals: [
      { label: 'A', aiId: 'claude', presetId: 'claude', name: 'Claude', title: '한 화면 캠핑', text: '한 화면에서 끝내는 앱입니다.', role: '설계', emoji: '🧠', color: '#d97757' },
      { label: 'B', aiId: 'openclaw', presetId: 'openclaw', name: 'OpenClaw', title: '체크리스트', text: '체크리스트 중심 앱입니다.', role: '구현', emoji: '🦾', color: '#f59e0b' }
    ],
    critiques: [
      { round: 1, aiId: 'claude', name: 'Claude', emoji: '🧠', color: '#d97757', text: '[A] 좋아요\n[내 추천] A — 한 화면', rec: 'A' }
    ],
    votes: { A: 1, B: 0 },
    result: { raw: '## 🌱 아주 쉬운 설명\n캠핑 준비를 쉽게 합니다.\n\n## 🏆 최종 선정\n**선정: A안**' },
    ais: [
      { id: 'claude', presetId: 'claude', name: 'Claude', emoji: '🧠', color: '#d97757', role: '설계', prompt: 'p', model: 'nvidia/nemotron-3.5-lightning:free', baseUrl: '' },
      { id: 'openclaw', presetId: 'openclaw', name: 'OpenClaw', emoji: '🦾', color: '#f59e0b', role: '구현', prompt: 'p', model: 'meta/muse-ember-1.1:free', baseUrl: '' }
    ],
    judge: { presetId: 'claude', via: 'Claude', emoji: '⚖️', color: '#8557f0' },
    stage: 3,
    status: 'done',
    stopped: false,
    code: null,
    chat: [],
    conn: { baseUrl: 'https://openrouter.ai/api/v1' }
  }, extra || {});
}

(async function main() {
  console.log('AI TALK v1.2.9 테스트\n');

  console.log('[1] 버전 · 배포 파일');
  eq(app.APP_VERSION, '1.2.9', 'APP_VERSION = 1.2.9');
  eq(app.APP_VERSION_CODE, 11, 'APP_VERSION_CODE = 11');
  eq(vjson.version, '1.2.9', 'version.json version');
  eq(Number(vjson.versionCode), 11, 'version.json versionCode = 11');
  has(vjson.notes, '카톡', 'notes: 카톡 스타일');
  has(vjson.notes, '원스톱', 'notes: 원스톱');
  has(vjson.notes, 'APK', 'notes: APK 역설계');
  has(vjson.notes, '16px', 'notes: 글자 크기 유지');
  has(sw, 'ai-debate-v1.2.9', 'sw.js 캐시 v1.2.9');
  has(indexHtml, 'app.js?v=1.2.9', 'index.html app.js ?v=1.2.9');
  has(indexHtml, 'app.css?v=1.2.9', 'index.html app.css ?v=1.2.9');
  has(indexHtml, 'demo.js?v=1.2.9', 'index.html demo.js ?v=1.2.9');
  has(indexHtml, 'v1.2.9', '상단 버전 표시 v1.2.9');

  console.log('\n[2] 💬 카톡 스타일 단톡방 UI');
  has(indexHtml, 'id="talk-seg"', '대화형/카드형 전환 토글');
  has(indexHtml, 'data-talk="bubble"', '💬 대화형 버튼');
  has(indexHtml, 'data-talk="card"', '📋 카드형 버튼');
  has(indexHtml, 'id="talk-thread"', '단톡방 스레드');
  has(indexHtml, 'id="talk-intro"', '참여 AI 입장 안내');
  has(appJs, 'function applyChatStyle', 'applyChatStyle 구현');
  has(appJs, 'function talkIntroHTML', 'talkIntroHTML 구현');
  has(appJs, 'function replyQuoteText', '답장 인용 문구 구현');
  has(appJs, 'function talkSend', '단톡방 입력 → 의견/대화 라우팅');
  has(appJs, 'function talkPlaceNotes', '내 말풍선을 대화 순서에 끼움');
  has(appJs, 'class="reply-quote"', '비평 카드에 답장 인용 박스');
  has(appJs, "'↪ ' + (target || '모두의 안') + '에게 답장'", '↪ …에게 답장 문구');
  has(css, '--talk-mine: #fee500', '내 말풍선 노란색(--talk-mine)');
  has(css, '#view-debate.talk-on .note-card', '내 의견이 오른쪽 노란 말풍선');
  has(css, '#view-debate.talk-on .proposal', '제안이 왼쪽 말풍선');
  has(css, '#view-debate.talk-on .crit {', '비평이 왼쪽 말풍선');
  has(css, '#view-debate.talk-on .stage-head', '단계 머리 → 가운데 구분선');
  has(css, 'border-radius: 4px 16px 16px 16px', '말풍선 꼬리 모양');
  eq(app.talkMode(), true, '기본 보기 = 대화형(단톡방)');
  app.__setChatStyle('card');
  eq(app.talkMode(), false, '카드형으로 전환');
  app.__setChatStyle('bubble');
  eq(app.talkMode(), true, '다시 대화형');

  const d = baseDebate();
  app.__setDebate(d);
  const intro = app.talkIntroHTML();
  has(intro, 'Claude', '입장 안내에 참여 AI 이름');
  has(intro, 'Claude, OpenClaw', '입장 안내에 AI 목록');
  has(intro, '들어왔어요', '입장 안내 문구');
  const quote = app.replyQuoteText(d.critiques[0]);
  has(quote, '↪', '답장 인용 화살표');
  has(quote, 'Claude', '추천안 작성자 이름으로 답장');
  has(quote, '에게 답장', '답장 문구');
  eq(app.replyQuoteText({ rec: null }), '↪ 모두의 안에게 답장', '추천 없으면 모두의 안에게 답장');

  /* 말풍선 흐름: 내 말풍선 → AI 답장이 같은 스레드(chat-thread)로 이어짐 */
  has(appJs, 'renderChatThread', '연속 대화 렌더러 유지');
  has(appJs, "if (talkMode() && !inModal && !editingNoteId) { talkSend(raw); return; }", '보내기 한 번으로 의견/대화');
  has(appJs, "if (D.result && (D.status === 'done' || D.status === 'stopped')) {\n      sendChat(t);", '결론 뒤 같은 단톡방에서 대화');

  console.log('\n[3] 📦 .apk 자체 역설계');
  /* ZIP 읽기 — stored + deflate */
  const sampleZip = buildZip([
    { name: 'AndroidManifest.xml', data: buildAxmlUtf8([
      'package', 'com.foo.bar', 'android.permission.INTERNET', 'android.permission.CAMERA',
      'com.foo.bar.MainActivity', 'com.foo.bar.SyncService', 'https://api.foo.bar/v1/items'
    ]) },
    { name: 'classes.dex', data: Buffer.from('Lcom/foo/bar/Api; GET https://api.foo.bar/v1/items /v2/ping', 'latin1') },
    { name: 'classes2.dex', data: Buffer.from('Lcom/foo/bar/Db; https://cdn.foo.bar/app.js', 'latin1') },
    { name: 'lib/arm64-v8a/libcore.so', data: Buffer.from('ELF', 'latin1'), store: true },
    { name: 'res/layout/main.xml', data: Buffer.from('<layout/>', 'latin1') },
    { name: 'assets/seed.json', data: Buffer.from('{}', 'latin1') }
  ]);
  const entries = app.zipEntries(sampleZip);
  ok(Array.isArray(entries), 'zipEntries: 중앙 디렉터리 배열');
  eq(entries.length, 6, 'zipEntries: 6개 항목');
  eq(entries[0].name, 'AndroidManifest.xml', 'zipEntries: 첫 항목 이름');
  ok(entries[3].method === 0, 'zipEntries: stored 항목은 method 0');

  const astore = await app.zipRead(sampleZip, entries[3]);
  eq(Buffer.from(astore).toString('latin1'), 'ELF', 'zipRead: stored 항목 그대로');
  const adex = await app.zipRead(sampleZip, entries[1]);
  has(Buffer.from(adex).toString('latin1'), 'api.foo.bar', 'zipRead: deflate 항목 해제');

  const axml = app.axmlStrings(await app.zipRead(sampleZip, entries[0]));
  has(axml.join('|'), 'com.foo.bar', 'axmlStrings: 패키지 문자열');
  has(axml.join('|'), 'android.permission.CAMERA', 'axmlStrings: 권한 문자열');

  const rep = await app.analyzeApk(sampleZip, 'sample.apk');
  eq(rep.kind, 'apk', 'analyzeApk: kind apk');
  eq(rep.packageName, 'com.foo.bar', 'analyzeApk: 패키지 이름');
  ok(rep.permissions.indexOf('android.permission.INTERNET') !== -1, 'analyzeApk: INTERNET 권한');
  ok(rep.permissions.indexOf('android.permission.CAMERA') !== -1, 'analyzeApk: CAMERA 권한');
  eq(rep.permissions.length, 2, 'analyzeApk: 권한 2개(중복 제거)');
  eq(rep.dexCount, 2, 'analyzeApk: dex 2개');
  eq(rep.entryCount, 6, 'analyzeApk: 항목 6개');
  ok(rep.activities.indexOf('com.foo.bar.MainActivity') !== -1, 'analyzeApk: 액티비티 추출');
  ok(rep.services.indexOf('com.foo.bar.SyncService') !== -1, 'analyzeApk: 서비스 추출');
  ok(rep.libs.indexOf('arm64-v8a') !== -1, 'analyzeApk: 라이브러리 ABI');
  ok(rep.urls.indexOf('https://api.foo.bar/v1/items') !== -1, 'analyzeApk: 통신 주소');
  ok(rep.classes.some(function (c) { return c === 'com.foo.bar.Api'; }), 'analyzeApk: 클래스 단서');
  has(rep.report, 'APK 자체 역설계', '리포트: 제목');
  has(rep.report, 'com.foo.bar', '리포트: 패키지');
  has(rep.report, 'INTERNET', '리포트: 권한');
  has(rep.report, '기기 안에서만', '리포트: 기기 안 분석 안내');
  has(app.apkSummaryLine(rep), '패키지 com.foo.bar', '한 줄 요약');

  /* APK가 아닌 파일 */
  let threw = false;
  try { await app.analyzeApk(Buffer.from('not a zip at all'), 'broken.apk'); } catch (e) { threw = true; }
  ok(threw, 'analyzeApk: ZIP이 아니면 오류');

  /* PCAP */
  const pcap = app.parsePcapSummary(buildPcap(3), 'capture.pcap');
  ok(!!pcap, 'parsePcapSummary: pcap 인식');
  eq(pcap.packets, 3, 'parsePcapSummary: 패킷 3개');
  eq(pcap.linktype, 1, 'parsePcapSummary: 링크타입');
  has(app.pcapReportText(pcap), '패킷 3개', 'pcap 리포트');
  eq(app.parsePcapSummary(Buffer.from('nope'), 'x.pcap'), null, 'parsePcapSummary: 아니면 null');

  /* 공유 브리지 */
  has(appJs, 'window.AITalkShared', '공유 파일 수신 훅');
  has(appJs, 'function receiveSharedFile', '공유 파일 처리');
  has(appJs, "if (ext === 'apk')", '공유 .apk → 역설계 모드');
  has(appJs, 'function pullSharedFiles', 'AndroidBridge.takeShared 사용');
  has(appJs, "openToolApp('appmanager')", 'APK 분석 뒤 AppManager 자동 열기');
  eq(app.pullSharedFiles(), 0, '브리지 없으면(웹) 공유 0건');
  ok(app.base64ToBytes(Buffer.from('AI TALK').toString('base64')).length === 7, 'base64ToBytes 동작');

  console.log('\n[4] 📲 안드로이드 공유(ACTION_SEND/VIEW) · 도구 열기');
  has(manifest, 'android.intent.action.SEND', 'manifest: ACTION_SEND 필터');
  has(manifest, 'android.intent.action.VIEW', 'manifest: ACTION_VIEW 필터');
  has(manifest, 'application/vnd.android.package-archive', 'manifest: APK mime');
  has(manifest, 'io.github.muntashirakon.AppManager', 'manifest: AppManager 패키지 가시성');
  has(manifest, 'com.emanuelef.remote_capture', 'manifest: PCAPdroid 패키지 가시성');
  has(mainKt, 'addJavascriptInterface(Bridge(), "AndroidBridge")', 'MainActivity: AndroidBridge 주입');
  has(mainKt, 'fun openApp(pkg: String): Boolean', 'MainActivity: openApp');
  has(mainKt, 'fun takeShared(): String', 'MainActivity: takeShared');
  has(mainKt, 'pushSharedIntent(intent)', 'MainActivity: 시작 시 공유 처리');
  has(mainKt, 'override fun onNewIntent', 'MainActivity: 실행 중 공유 처리');
  has(mainKt, 'AIDebateApp/1.2.9', 'MainActivity: UA 1.2.9');
  has(gradle, 'versionCode = 11', 'build.gradle versionCode 11');
  has(gradle, 'versionName = "1.2.9"', 'build.gradle versionName 1.2.9');
  has(indexHtml, 'id="btn-open-appmanager"', '도구 탭: AppManager 열기 버튼');
  has(indexHtml, 'id="btn-open-pcapdroid"', '도구 탭: PCAPdroid 열기 버튼');
  has(indexHtml, 'id="btn-apk-analyze"', '도구 탭: APK 자동 역설계 버튼');
  has(indexHtml, 'id="rev-apk-file"', '역설계 화면: APK 파일 선택');
  has(indexHtml, 'id="apk-report"', '역설계 화면: APK 분석 카드');
  has(indexHtml, 'accept=".apk,application/vnd.android.package-archive,.pcap,.pcapng"', 'APK·PCAP 허용');
  has(appJs, 'TOOL_APPS', '도구 패키지 상수');
  eq(app.TOOL_APPS.appmanager.pkg, 'io.github.muntashirakon.AppManager', 'AppManager 패키지');
  eq(app.TOOL_APPS.pcapdroid.pkg, 'com.emanuelef.remote_capture', 'PCAPdroid 패키지');

  console.log('\n[5] ⚡ 원스톱 자동 실행');
  has(indexHtml, 'id="btn-oneshot"', '한 번에 끝까지 버튼');
  has(indexHtml, 'id="cmd-input"', '명령 한 줄 입력창');
  has(indexHtml, 'data-cmd=', '명령 예시 칩');
  has(appJs, 'function startOneShot', 'startOneShot 구현');
  has(appJs, 'async function runDebate', '토론 자동 실행 유지');
  has(appJs, "if ((D.codeAuto || D.oneStop) && !opts.noAutoCode", '결론 뒤 코드 단계 자동 이어가기(원스톱 포함)');
  has(appJs, "openCodeRun(D.code.final.html, '⚡ 원스톱 · 완성 앱 자동 실행", '완성 뒤 실행 미리보기 자동 오픈');
  has(appJs, 'p.autoTries', '제안 실패 자동 재시도');
  has(appJs, 'c.autoTries', '비평 실패 자동 재시도');
  has(appJs, 'chatOnceChain', '끊김 단발 재시도 유지');
  has(appJs, 'fallbackCandidates', '429 무료 모델 우회 유지');
  eq(app.oneStopPlan(null), 'start', '원스톱 계획: 시작 전');
  eq(app.oneStopPlan({ status: 'running' }), 'running', '원스톱 계획: 진행 중');
  eq(app.oneStopPlan({ status: 'done', result: null }), 'synthesize', '원스톱 계획: 결론 필요');
  eq(app.oneStopPlan({ status: 'done', result: { raw: 'x' }, oneStop: false, codeAuto: false }), 'done', '원스톱 계획: 꺼져 있으면 완료');
  eq(app.oneStopPlan({ status: 'done', result: { raw: 'x' }, oneStop: true }), 'code', '원스톱 계획: 코드 단계');
  eq(app.oneStopPlan({ status: 'done', result: { raw: 'x' }, oneStop: true, code: { status: 'done', final: { html: '<html></html>' } } }), 'preview', '원스톱 계획: 실행 미리보기');
  eq(app.oneStopPlan({ status: 'done', result: { raw: 'x' }, oneStop: true, code: { status: 'running' } }), 'code-running', '원스톱 계획: 코드 진행 중');
  eq(app.oneStopPlan({ status: 'stopped', result: { raw: 'x' }, oneStop: true }), 'stopped', '원스톱 계획: 중지');

  console.log('\n[6] 🔴🟢 자동 이어가기 · 원스톱 스위치 색');
  has(indexHtml, 'class="switch big status"', '자동 이어가기/원스톱 스위치에 status 클래스');
  has(indexHtml, 'class="sw-state"', 'ON/OFF 상태 배지');
  has(indexHtml, 'id="auto-code"', '자동 이어가기 스위치');
  has(indexHtml, 'id="onestop"', '원스톱 스위치');
  eq(app.switchStateText(true), 'ON', '켜짐 = ON');
  eq(app.switchStateText(false), 'OFF', '꺼짐 = OFF');
  has(css, '.switch.status input:checked + i { background: #16a34a; }', '켜짐 = 초록(#16a34a)');
  has(css, '.switch.status i { background: #dc2626;', '꺼짐 = 빨강(#dc2626)');
  has(css, '.switch.status.on .sw-state { background: #16a34a; }', 'ON 배지 초록');
  has(css, '.switch.status.off .sw-state { background: #dc2626; }', 'OFF 배지 빨강');
  has(appJs, "sw.classList.toggle('on', on)", '스위치 상태 클래스 토글');
  has(appJs, "badge.textContent = switchStateText(on)", '배지 글자 ON/OFF 갱신');

  console.log('\n[7] 설정 기본값 · 저장');
  const st = app.__getSettings();
  eq(st.oneStop, true, '원스톱 기본 ON');
  eq(st.chatStyle, 'bubble', '대화형 기본');
  eq(st.autoTool, true, '역설계 도구 자동 열기 기본 ON');
  eq(st.codeAuto, false, '자동 이어가기 기본 OFF');
  has(appJs, "s.oneStop = raw.oneStop !== false", '원스톱 설정 복원');
  has(appJs, "s.chatStyle = raw.chatStyle === 'card' ? 'card' : 'bubble'", '보기 방식 복원');
  has(appJs, "s.autoTool = raw.autoTool !== false", '도구 자동 열기 복원');

  console.log('\n[8] v1.2.8 기능 회귀 없음');
  has(indexHtml, 'id="stage-chat"', '연속 대화 섹션 유지');
  has(indexHtml, 'id="chat-thread"', '대화 스레드 유지');
  has(indexHtml, 'id="btn-chat-memory"', '기억해 두기 유지');
  has(indexHtml, 'id="reminder-banner"', '챙길 안건 배너 유지');
  has(indexHtml, 'id="memory-card"', '기억함 유지');
  has(indexHtml, 'id="font-seg"', '글자 크기 유지');
  has(indexHtml, 'id="debate-mode-seg"', '일반/역설계 모드 유지');
  has(indexHtml, 'id="btn-invite-new"', '신규 AI 초대 유지');
  has(indexHtml, 'id="btn-rev-gh"', 'GitHub 코드 불러오기 유지');
  has(indexHtml, 'id="result-slot"', '결과 카드 유지');
  has(indexHtml, 'id="code-slot"', '4단계 코드 유지');
  has(indexHtml, 'id="btn-refresh-opinion"', '새로고침 유지');
  has(appJs, 'function refineWithNotes', '의견 반영 재생성 유지');
  has(appJs, 'function renderNoteTimeline', '내 의견 타임라인 유지');
  has(appJs, 'function captureRemindersFrom', '안건 자동 추출 유지');
  has(appJs, 'function buildResultCard', '결과 카드 생성 유지');
  has(appJs, 'function runCodeStage', '4단계 실행 유지');
  has(appJs, 'function generatePrototype', '실행 시안 생성 유지');
  has(css, '--read-fs', '본문 글자 크기 변수 유지');
  const demoProposal = DEMO.proposal({ topic: 'x', speaker: { presetId: 'claude' }, panel: [] });
  ok(demoProposal && demoProposal.text.length > 20, '데모 제안 유지');
  const demoFollow = DEMO.followup({ topic: '캠핑', question: '예산을 줄이면?', result: '선정: A안' });
  ok(demoFollow && demoFollow.length > 30, '데모 이어서 대화 유지');

  console.log('\n' + (failures ? '실패 ' + failures + '건' : '모든 테스트 통과'));
  process.exit(failures ? 1 : 0);
})().catch(function (e) {
  console.error(e);
  process.exit(1);
});
