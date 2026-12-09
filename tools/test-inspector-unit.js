#!/usr/bin/env node
/* JARVIS ONE — 🔍 앱 분해 엔진 단위 테스트
   · 자체 DEFLATE 해제(zlib과 바이트 대조)
   · ZIP 중앙 디렉터리 · AXML · DEX 파싱
   · 실제 APK(jarvis-one-debug.apk)를 넣어 aapt2 공식 값과 대조
   실행: /workspace/build-tools/node/bin/node tools/test-inspector-unit.js
*/
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { execFileSync } = require('child_process');

globalThis.window = globalThis;
require('../web/js/core.js');
require('../web/js/inspector.js');

const J = globalThis.J;
const T = J.inspector.internals;
const fails = [];
function ok(cond, label, extra) {
  if (cond) console.log('  ✓ ' + label);
  else { fails.push(label); console.log('  ✗ ' + label + (extra !== undefined ? '  ← ' + extra : '')); }
}
function eq(a, b, label) { ok(a === b, label, `got ${JSON.stringify(a)} · want ${JSON.stringify(b)}`); }

function cmpInflation(name, data, level) {
  const comp = zlib.deflateRawSync(data, { level });
  const out = T.inflateRaw(new Uint8Array(comp), data.length);
  const same = out.length === data.length && Buffer.from(out).equals(data);
  ok(same, `inflateRaw ${name} (level ${level}) · ${data.length}B`, same ? '' : `out ${out.length}B`);
}

(async function main() {
  console.log('\n[1] DEFLATE 해제 (자체 구현 ↔ zlib.deflateRawSync)');
  cmpInflation('빈 데이터', Buffer.alloc(0), 6);
  cmpInflation('짧은 글', Buffer.from('안녕하세요 JARVIS ONE'), 6);
  for (const level of [0, 1, 6, 9]) {
    cmpInflation('반복 텍스트', Buffer.from('abcdef0123456789'.repeat(4000)), level);
    cmpInflation('랜덤 바이트', require('crypto').randomBytes(70000), level);
  }
  const mixed = Buffer.concat([Buffer.from('A'.repeat(300000)), require('crypto').randomBytes(50000), Buffer.from('가나다라마'.repeat(20000))]);
  cmpInflation('혼합 50만B', mixed, 6);
  cmpInflation('긴 0', Buffer.alloc(200000), 9);

  console.log('\n[2] ZIP · AXML · DEX (실제 APK)');
  const apkPath = path.join(__dirname, '..', 'jarvis-one-debug.apk');
  ok(fs.existsSync(apkPath), '테스트 APK 존재', apkPath);
  const buf = fs.readFileSync(apkPath);
  const t0 = Date.now();
  const r = await T.readApk(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), 'jarvis-one-debug.apk');
  console.log('    분석 시간: ' + (Date.now() - t0) + 'ms');

  ok(r.zip.fileCount > 20, 'ZIP 파일 항목 ' + r.zip.fileCount + '개');
  ok(!!r.zip.dirs.assets, 'assets/ 폴더 인식', JSON.stringify(r.zip.dirs.assets));
  ok(r.zip.texts.length >= 5, 'assets 텍스트 코드 ' + r.zip.texts.length + '개');
  ok(r.zip.texts.some(x => x.name === 'assets/www/index.html'), 'assets/www/index.html 포함');
  ok(r.zip.dexFiles.length >= 1, 'classes*.dex ' + r.zip.dexFiles.length + '개');
  ok(/^[0-9a-f]{64}$/.test(r.file.sha256), 'SHA-256 64자리', r.file.sha256.slice(0, 12));

  eq(r.manifest.package, 'com.pickle.jarvis', '패키지명');
  ok(!!r.manifest.versionName, 'versionName ' + r.manifest.versionName);
  ok(!!r.manifest.versionCode, 'versionCode ' + r.manifest.versionCode);
  ok(!!r.manifest.minSdk && !!r.manifest.targetSdk, `minSdk ${r.manifest.minSdk} · targetSdk ${r.manifest.targetSdk}`);
  ok(r.manifest.permissions.some(p => /CAMERA/.test(p.name)), '카메라 권한 인식');
  ok(r.manifest.permissions.some(p => p.level === 'danger'), '위험 권한 분류됨');
  ok(r.manifest.components.activity.length >= 1, 'activity ' + r.manifest.components.activity.length + '개');
  ok(/MainActivity/.test(r.manifest.mainActivity), '첫 화면 ' + r.manifest.mainActivity);
  ok(r.manifest.xml.indexOf('<manifest') === 0, 'AXML → XML 직렬화');
  ok(r.manifest.xml.indexOf('android:name="android.permission.CAMERA"') !== -1, '직렬화 XML에 CAMERA 권한');

  ok(r.dex.classes > 100, 'DEX 클래스 ' + r.dex.classes + '개');
  ok(r.dex.methods > 100, 'DEX 메서드 ' + r.dex.methods + '개');
  ok(r.dex.strings > 1000, 'DEX 문자열 ' + r.dex.strings + '개');
  ok(r.dex.frameworks.some(f => f.name === 'AndroidX'), 'AndroidX 감지', r.dex.frameworks.map(f => f.name).join(','));
  ok(r.dex.frameworks.some(f => f.name === 'WebView'), 'WebView 감지');
  ok(r.dex.packages.some(p => p.name.indexOf('com.pickle.jarvis') === 0), '패키지 com.pickle.jarvis');
  ok(r.dex.classes > 0 && r.dex.classList.some(c => c.indexOf('Lcom/pickle/jarvis/') === 0), '클래스 서명 추출');
  ok(r.signature.block || r.signature.v1 > 0, '서명 흔적(v1 ' + r.signature.v1 + ' · 블록 ' + (r.signature.block ? 'O' : 'X') + ')');
  ok(Array.isArray(r.findings), '주의 항목 ' + r.findings.length + '개');

  console.log('\n[3] aapt2 공식 값과 대조');
  const aapt2 = '/workspace/build-tools/sdk/build-tools/34.0.0/aapt2';
  if (fs.existsSync(aapt2)) {
    const out = execFileSync(aapt2, ['dump', 'badging', apkPath], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
    const pkg = (out.match(/^package: name='([^']+)' versionCode='([^']+)' versionName='([^']+)'/m) || []);
    const sdk = (out.match(/sdkVersion:'([^']+)'/) || []);
    const target = (out.match(/targetSdkVersion:'([^']+)'/) || []);
    eq(pkg[1], r.manifest.package, 'aapt2 패키지명 일치');
    eq(pkg[2], String(r.manifest.versionCode), 'aapt2 versionCode 일치');
    eq(pkg[3], String(r.manifest.versionName), 'aapt2 versionName 일치');
    eq(sdk[1], String(r.manifest.minSdk), 'aapt2 minSdk 일치');
    eq(target[1], String(r.manifest.targetSdk), 'aapt2 targetSdk 일치');
    const aaptPerms = (out.match(/uses-permission: name='([^']+)'/g) || []).map(s => s.replace(/^uses-permission: name='/, '').replace(/'$/, '')).sort();
    const mine = r.manifest.permissions.map(p => p.name).filter(n => aaptPerms.indexOf(n) !== -1).sort();
    ok(aaptPerms.length > 0 && aaptPerms.every(p => mine.indexOf(p) !== -1), 'aapt2 권한 ' + aaptPerms.length + '개 모두 추출');
    console.log('    aapt2 권한: ' + aaptPerms.join(', '));
  } else {
    console.log('  - aapt2 없음, 대조 생략');
  }

  console.log('\n[3b] 다른 실제 APK 교차 확인 (AppManager v4.1.1)');
  const other = '/workspace/tmp/appmanager.apk';
  if (fs.existsSync(other)) {
    const ob = fs.readFileSync(other);
    const t1 = Date.now();
    const r2 = await T.readApk(ob.buffer.slice(ob.byteOffset, ob.byteOffset + ob.byteLength), 'AppManager_v4.1.1.apk');
    console.log('    분석 시간: ' + (Date.now() - t1) + 'ms');
    eq(r2.manifest.package, 'io.github.muntashirakon.AppManager', 'AppManager 패키지명');
    eq(r2.manifest.versionName, '4.1.1', 'AppManager 버전');
    ok(r2.manifest.permissions.length >= 40, '권한 ' + r2.manifest.permissions.length + '개');
    ok(r2.manifest.permissions.some(p => p.level === 'special'), '특수 권한 분류');
    ok(r2.manifest.components.activity.length >= 20, 'activity ' + r2.manifest.components.activity.length + '개');
    ok(r2.dex.files.length >= 2, '멀티덱스 ' + r2.dex.files.length + '개');
    ok(r2.dex.urls.length >= 5, '네트워크 주소 ' + r2.dex.urls.length + '개');
    ok(r2.dex.frameworks.length >= 2, '프레임워크 ' + r2.dex.frameworks.map(f => f.name).join(','));
    ok(r2.dex.strings === 150000, '문자열 상한 처리 150,000');
  } else {
    console.log('  - AppManager APK 없음, 생략');
  }

  console.log('\n[4] 오류 처리');
  let threw = false;
  try { T.parseZip(new Uint8Array(200)); } catch (e) { threw = true; }
  ok(threw, 'ZIP 아닌 파일은 오류');
  threw = false;
  try { T.parseAxml(new Uint8Array([0, 0, 0, 0, 8, 0, 0, 0])); } catch (e) { threw = true; }
  ok(threw, 'AXML 아닌 파일은 오류');

  console.log('\n결과: ' + (fails.length ? '실패 ' + fails.length + '건' : '전부 통과'));
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
