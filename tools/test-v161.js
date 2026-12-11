#!/usr/bin/env node
/* 알파 에이전트 v1.6.1 — 단위 검증 (Node)
   1) 버전·브랜드·배포 경로
   2) 어벤져스 로고 아이콘 세트 (크기·maskable·foreground)
   3) 호환성 계층 (저장소 폴백·uuid·clone·timeoutSignal·헬퍼)
   4) 음성 — 한국어 명령 보정 · 문장 나누기 · TTS 설정 저장
   5) 전화 수신 안내 · 워치 리모컨 (설정·브리지·APK 권한)
   6) CSS 폴백 (100vh/dvh · inset · color-mix · safe-area · backdrop)
   실행: PATH=/workspace/build-tools/node/bin:$PATH node tools/test-v161.js
*/
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

let pass = 0, fail = [];
function ok(c, label, extra) { if (c) { pass++; console.log('  ✓ ' + label); } else { fail.push(label); console.log('  ✗ ' + label + (extra !== undefined ? '  ← ' + JSON.stringify(extra) : '')); } }
function eq(a, b, label) { ok(a === b, label, { actual: a, expected: b }); }
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const exists = p => fs.existsSync(path.join(ROOT, p));

function pngSize(p) {
  const b = fs.readFileSync(path.join(ROOT, p));
  if (b.slice(1, 4).toString() !== 'PNG') return { w: 0, h: 0 };
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

function freshEnv(lsImpl) {
  delete global.J;
  ['compat', 'core', 'voice'].forEach(function (m) {
    try { delete require.cache[require.resolve(path.join(ROOT, 'web/js/' + m + '.js'))]; } catch (e) {}
  });
  const store = {};
  global.localStorage = lsImpl || {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: k => { delete store[k]; }
  };
  global.document = undefined;
  global.window = undefined;
  require(path.join(ROOT, 'web/js/compat.js'));
  const J = require(path.join(ROOT, 'web/js/core.js'));
  require(path.join(ROOT, 'web/js/voice.js'));
  J.load();
  return J;
}

(async function () {
  console.log('\n[1] 버전 · 브랜드 · 배포 경로');
  {
    const J = freshEnv();
    eq(J.VERSION, '1.6.3', 'core.js 버전 1.6.3');
    eq(J.BRAND, '알파 에이전트', '브랜드 이름 유지');
    eq(J.LS.settings, 'jarvisOne.settings.v1', '기존 저장 키 그대로 (데이터 보존)');
    ok(J.APK_URL.indexOf('khh3369.github.io/jarvis/') >= 0, 'GitHub Pages 경로 유지');
    ok(J.WATCH_URL === 'https://khh3369.github.io/jarvis/watch/', '워치 리모컨 주소', J.WATCH_URL);

    const idx = read('web/index.html');
    ok(idx.includes('js/compat.js?v=1.6.3'), 'index.html 에 compat.js (가장 먼저)');
    ok(idx.indexOf('js/compat.js') < idx.indexOf('js/core.js'), 'compat.js 가 core.js 보다 먼저');
    ok(idx.includes('js/voice.js?v=1.6.3'), 'index.html 에 voice.js');
    ok(idx.includes('<span id="set-ver">1.6.3</span>'), '설정 표시 버전 1.6.3');
    ok(!idx.includes('M30 76 50 26l20 50'), '옛 A 선 아이콘 제거');
    ok(idx.includes('icons/brand-mark-96.png'), '상단 로고 = 어벤져스 마크 이미지');
    ok(idx.includes('icons/brand-orb-192.png'), '마중 홈 코어 = 어벤져스 오브');
    ok(idx.includes('id="kore-voice"'), '마중 홈에 목소리 설정 버튼');
    ok(idx.includes('data-voice="1"'), '마중 홈에 목소리 칩');
    ok(idx.includes('kc-ring-svg'), '코어에 에메랄드 에너지 링');

    const sw = read('web/sw.js');
    ok(sw.includes('alpha-agent-v1.6.3'), '서비스워커 캐시 v1.6.3');
    ok(sw.includes('./js/compat.js') && sw.includes('./js/voice.js'), '서비스워커가 compat·voice 캐시');
    ok(sw.includes('./watch/index.html'), '서비스워커가 워치 페이지 캐시');

    const man = JSON.parse(read('web/manifest.json'));
    eq(man.background_color, '#06120D', '매니페스트 배경 #06120D');
    ok(man.icons.some(i => i.purpose === 'maskable'), '매니페스트 maskable 아이콘 유지');

    const gr = read('android/app/build.gradle.kts');
    ok(/versionCode\s*=\s*13/.test(gr), 'APK versionCode 13');
    ok(/versionName\s*=\s*"1\.6\.3"/.test(gr), 'APK versionName 1.6.3');
    ok(read('android/app/src/main/res/values/strings.xml').includes('알파 에이전트'), 'APK 표시 이름 유지');
  }

  console.log('\n[2] 어벤져스 로고 아이콘 세트');
  {
    const want = {
      'web/icons/icon-512.png': 512, 'web/icons/icon-192.png': 192,
      'web/icons/icon-maskable-512.png': 512, 'web/icons/favicon-64.png': 64,
      'web/icons/apple-touch-icon.png': 180, 'web/icons/brand-mark-96.png': 96,
      'web/icons/brand-orb-192.png': 192
    };
    Object.keys(want).forEach(function (p) {
      const s = pngSize(p);
      ok(exists(p) && s.w === want[p] && s.h === want[p], p.replace('web/icons/', '') + ' ' + want[p] + 'px', s);
      ok(fs.statSync(path.join(ROOT, p)).size > 2000, p.replace('web/icons/', '') + ' 용량 정상');
    });
    const svg = read('web/icons/icon.svg');
    ok(svg.includes('data:image/png;base64,'), 'icon.svg 가 같은 그림을 담음');
    ok(svg.includes('aria-label="알파 에이전트"'), 'icon.svg 접근성 이름');
    [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]].forEach(function (d) {
      const base = 'android/app/src/main/res/mipmap-' + d[0] + '/';
      const a = pngSize(base + 'ic_launcher.png'), r = pngSize(base + 'ic_launcher_round.png'), f = pngSize(base + 'ic_launcher_foreground.png');
      const wantFg = Math.round(d[1] * 2.25);   /* adaptive foreground = 108dp */
      ok(a.w === d[1] && r.w === d[1] && f.w === wantFg, d[0] + ' 런처·라운드 ' + d[1] + 'px · foreground ' + wantFg + 'px', { a, r, f });
    });
    ok(read('android/app/src/main/res/values/ic_launcher_background.xml').includes('#06120D'), 'adaptive 배경 #06120D');
    ok(exists('tools/make_icons_avengers.py'), '아이콘 생성 스크립트 보관');
  }

  console.log('\n[3] 호환성 계층');
  {
    const J = freshEnv();
    const C = J.compat;
    ok(!!C, 'compat 존재');
    ok(typeof C.uuid === 'function' && /^t-/.test(C.uuid('t')), 'uuid 헬퍼', C.uuid('t'));
    ok(C.uuid('x') !== C.uuid('x'), 'uuid 중복 없음');
    const obj = { a: { b: 1 } };
    const c = C.clone(obj);
    ok(c.a.b === 1 && c.a !== obj.a, '깊은 복사 (structuredClone 폴백)');
    ok(C.has({ a: 1 }, 'a') && !C.has({ a: 1 }, 'b'), 'hasOwn 헬퍼');
    eq(C.at([1, 2, 3], -1), 3, 'at 헬퍼 (음수)');
    eq(C.at([1], 5), undefined, 'at 범위 밖');
    const ts = C.timeoutSignal(30);
    ok(ts && ts.signal && typeof ts.clear === 'function', 'timeoutSignal 폴백');
    ts.clear();
    ok(typeof Object.hasOwn === 'function', 'Object.hasOwn 폴리필');
    ok(typeof Array.prototype.at === 'function', 'Array.prototype.at 폴리필');
    ok(typeof String.prototype.padStart === 'function', 'padStart 폴리필');
    ok(typeof Promise.prototype.finally === 'function', 'Promise.finally 폴리필');
    ok(typeof global.structuredClone === 'function', 'structuredClone 폴리필');
    ok(typeof global.AbortController === 'function', 'AbortController 폴리필');
    const f = C.features();
    ok(f.storage === 'local' || f.storage === 'memory', '저장소 상태 보고', f.storage);
    ok('dvh' in f && 'safeArea' in f && 'flexGap' in f, '기능 진단 항목');

    /* 저장이 막힌 브라우저(시크릿 모드) — 앱이 죽지 않고 메모리로 이어감 */
    const J2 = freshEnv({
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
      removeItem: () => { throw new Error('blocked'); }
    });
    eq(J2.compat.storageMode(), 'memory', '저장 차단 감지');
    J2.ST.settings.theme = 'dark';
    const wrote = J2.saveSettings();
    ok(wrote === false, '저장 실패를 숨기지 않음');
    eq(J2.compat.storageMode(), 'memory', '메모리 모드 유지');
    ok(J2.ST && J2.ST.settings.theme === 'dark', '메모리에서 설정 유지');
  }

  console.log('\n[4] 음성 — 한국어 보정 · 문장 나누기 · 말하기 설정');
  {
    const J = freshEnv();
    const V = J.voice;
    eq(V.fix('알바 오늘 할일 정리해줘'), '알파 오늘 할 일 정리해줘', '알파·오늘 할 일 보정');
    eq(V.fix('에이 아이 토크 열어줘'), 'AI TALK 열어줘', 'AI TALK 보정');
    eq(V.fix('드림 팀으로 여서 여행 일정'), '드림팀으로 여수 여행 일정', '드림팀·여수 보정');
    eq(V.fix('삼성 화재 보험료 알려줘'), '삼성화재 보험료 알려줘', '삼성화재 보정');
    eq(V.fix('  어  두늬에서   찾아줘  '), '두뇌에서 찾아줘', '군더더기·공백 정리');
    eq(V.fix('오늘 할 일'), '오늘 할 일', '이미 바른 말은 그대로');
    const s = J.ST.settings; s.voice.correct = false;
    eq(V.fix('알바'), '알바', '보정 끄면 그대로');
    s.voice.correct = true;

    const parts = V.chunk('가나다라마바사. '.repeat(30));
    ok(parts.length >= 2 && parts.every(p => p.length <= 165), '긴 답변을 문장 단위로 나눔', parts.map(p => p.length));
    eq(V.chunk('짧은 문장').length, 1, '짧은 답변은 한 번에');

    const v = V.settings();
    ok(v.stt === 'auto' && v.autoSend === true && v.correct === true, '음성 기본값');
    V.setOn(true);
    ok(J.ST.settings.speak === true, '읽어주기 스위치가 옛 설정과 동기화');
    v.rate = 1.3; v.pitch = 1.1; v.voiceURI = 'ko-x';
    V.save();
    J.load();  /* 앱을 다시 열어도 */
    eq(J.voice.settings().rate, 1.3, '속도 저장·복원');
    eq(J.voice.settings().voiceURI, 'ko-x', '목소리 선택 저장·복원');
    ok(J.ST.settings.voice.on === true, '읽어주기 켜짐 유지');

    const vox = J.ST.settings.voice;
    ok('stt' in vox && 'autoSend' in vox, '음성 설정 구조 유지');
    eq(J.voice.capabilities().webSpeech, false, 'Node 에서 웹 음성 인식 없음 보고');
  }

  console.log('\n[5] 전화 수신 안내 · 워치 리모컨');
  {
    const J = freshEnv();
    ok(J.ST.settings.callAnnounce === false, '전화 안내 기본 꺼짐');
    ok(J.ST.settings.watchRemote === false, '워치 리모컨 기본 꺼짐');

    const man = read('android/app/src/main/AndroidManifest.xml');
    ['READ_PHONE_STATE', 'READ_CALL_LOG', 'READ_CONTACTS', 'POST_NOTIFICATIONS', 'RECORD_AUDIO'].forEach(function (p) {
      ok(man.includes('android.permission.' + p), '권한 ' + p);
    });
    ok(man.includes('com.pickle.jarvis.CallAnnouncerReceiver') || man.includes('.CallAnnouncerReceiver'), '전화 리시버 등록');
    ok(man.includes('android.intent.action.PHONE_STATE'), 'PHONE_STATE 수신');
    ok(man.includes('.WatchRemoteReceiver'), '워치 리시버 등록');

    const call = read('android/app/src/main/java/com/pickle/jarvis/CallAnnouncerReceiver.kt');
    ok(call.includes('ContactsContract.PhoneLookup.CONTENT_FILTER_URI'), '연락처 이름 조회 (PhoneLookup)');
    ok(call.includes('님에게 전화가 왔습니다'), '발신자 음성 안내 문장');
    ok(call.includes('TextToSpeech'), 'Android TTS 로 안내');
    const watch = read('android/app/src/main/java/com/pickle/jarvis/WatchRemoteReceiver.kt');
    ok(watch.includes('RemoteInput.Builder'), 'RemoteInput 음성 지시');
    ok(watch.includes('WearableExtender'), 'Wear OS 확장');
    ok(watch.includes('ACTION_COMMAND'), '워치 명령 액션');

    const act = read('android/app/src/main/java/com/pickle/jarvis/MainActivity.kt');
    ['startVoice', 'setCallAnnounce', 'getCallState', 'testCallAnnounce', 'setWatchRemote', 'showWatchRemote', 'replyWatch'].forEach(function (m) {
      ok(act.includes('fun ' + m + '('), '브리지 ' + m + '()');
    });
    ok(act.includes('deliverPendingWatch') && act.includes('registerCallReceiver'), '워치 전달·런타임 리시버');
    ok(act.includes('"1.6.3"'), 'APK 브리지 버전 1.6.3');

    const settings = read('web/js/settings.js');
    ok(settings.includes('sw-call') && settings.includes('sw-watch'), '설정에 전화·워치 토글');
    ok(settings.includes('watchGuide'), '설정에 워치 연결 안내');
    const home = read('web/js/home.js');
    ok(home.includes('__alphaRemote') && home.includes('replyWatch'), '홈이 워치 지시를 받아 결과 회신');
    ok(home.includes('__alphaCallEvent'), '홈이 전화 기록을 표시');

    const watchPage = read('web/watch/index.html');
    ok(watchPage.includes('border-radius:50%'), '워치 페이지 원형 화면');
    ok(watchPage.includes('id="mic"'), '워치 페이지 큰 마이크 버튼');
    ok(watchPage.includes('vmin'), '워치 화면 크기에 맞춘 단위');
    ok(watchPage.includes('alphaWatch.key'), '워치에 열쇠 저장');
    ok(watchPage.includes('speechSynthesis'), '워치에서 답을 읽어 줌');
  }

  console.log('\n[6] CSS 폴백 · 화면 다듬기');
  {
    const css = read('web/css/app.css');
    ok(/min-height:100vh;\s*min-height:100dvh/.test(css), '100vh → 100dvh 폴백');
    ok(/max-height:88vh;\s*max-height:88dvh/.test(css), '시트 높이 폴백');
    ok(css.includes('--webkit-backdrop-filter') === false, '잘못된 접두사 없음');
    ok((css.match(/-webkit-backdrop-filter/g) || []).length >= 5, '-webkit-backdrop-filter 병기');
    ok(css.includes('-webkit-overflow-scrolling:touch'), '관성 스크롤');
    ok(css.includes('env(safe-area-inset-bottom') || css.includes('var(--safe-b)'), '안전영역 사용');
    ok(css.includes('--glass-top') && css.includes('@supports (background: color-mix'), 'color-mix 폴백');
    ok(css.includes('no-flex-gap'), 'flex gap 미지원 대비');
    ok(css.includes('@media (max-width:359px)'), '320px 대응');
    ok(css.includes('@media (min-width:1024px)'), '넓은 화면 대응');
    ok(css.includes('prefers-reduced-motion'), '움직임 줄이기 존중');
    ok(css.includes('.brand-mark img'), '상단 로고 이미지 스타일');
    ok(css.includes('.kc-ring-svg') && css.includes('.kc-arc'), '코어 에너지 링 스타일');
    ok(css.includes('.vx-ov') && css.includes('.vx-btn'), '음성 패널 스타일');
    ok(css.includes('.vx-voice') && css.includes('input[type="range"]'), '목소리 선택·슬라이더 스타일');
    ok(css.includes('Noto Sans') && css.includes('Apple SD Gothic Neo'), '한글 폰트 폴백');
  }

  console.log('\n────────────────────────────');
  console.log('통과 ' + pass + ' · 실패 ' + fail.length);
  if (fail.length) { console.log('실패: ' + fail.join(' | ')); process.exit(1); }
})().catch(function (e) { console.error('테스트 오류', e); process.exit(2); });
