/* =========================================================
   JARVIS ONE — 🧬 이란성 쌍둥이 기획 (v1.4.0)
   · 분석한 APK의 목적·화면·권한·SDK를 다시 해석해
     "기능은 닮았지만 코드·디자인은 완전히 새로" 만드는 기획을 만듭니다.
   · 순수 함수만 두어 UI·테스트에서 함께 씁니다.
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J = root.J || {};

  var T = {};

  function perms(r) {
    return ((r && r.manifest && r.manifest.permissions) || []).map(function (p) {
      return { short: p.short || p.name || '', label: p.label || p.short || '', level: p.level || 'normal' };
    });
  }
  function fw(r) {
    return (((r || {}).dex || {}).frameworks || []).map(function (f) { return f.name; });
  }
  function acts(r) {
    var list = (((r || {}).manifest || {}).components || {}).activity || [];
    return list.map(function (a) { return String(a.name || a).split('.').pop(); }).filter(Boolean);
  }
  function hosts(r) {
    return ((((r || {}).dex || {}).hosts) || []).map(function (h) { return h.host; }).filter(Boolean);
  }
  function appsLabel(r) {
    var m = (r && r.manifest) || {};
    var label = ((m.application || {}).label) || '';
    if (/^@|^0x|^\d/.test(label)) label = '';
    return label || String(((r || {}).file || {}).name || '앱').replace(/\.apk$/i, '');
  }

  T.info = function (r) {
    r = r || {};
    var m = r.manifest || {};
    var p = perms(r);
    var dseen = {};
    var danger = p.filter(function (x) {
      if (!(x.level === 'danger' || x.level === 'special')) return false;
      var k = x.label;
      if (dseen[k]) return false;
      dseen[k] = 1; return true;
    });
    return {
      appName: appsLabel(r),
      pkg: m.package || '',
      version: m.versionName || '',
      versionCode: m.versionCode || '',
      size: ((r.file || {}).size) || 0,
      minSdk: m.minSdk || '',
      targetSdk: m.targetSdk || '',
      activities: acts(r),
      services: (((m.components || {}).service) || []).length,
      perms: p,
      danger: danger,
      frameworks: fw(r),
      hosts: hosts(r),
      assets: (((r.assets || {}).texts) || []).map(function (a) { return a.name; }),
      findings: (r.findings || []).map(function (f) { return f.title; }),
      dexClasses: ((r.dex || {}).classes) || 0,
      methodCount: ((r.dex || {}).methods) || 0
    };
  };

  /* 원본에서 읽어 낸 '닮게 살릴 기능' 후보 */
  T.features = function (r) {
    var i = T.info(r);
    var out = [], seen = {};
    function add(name, why) {
      if (seen[name]) return;
      seen[name] = 1; out.push({ name: name, why: why || '' });
    }
    var has = function (k) { return i.perms.some(function (p) { return (p.short || '').toUpperCase().indexOf(k) !== -1; }); };
    if (has('CAMERA')) add('사진·영상 촬영', '카메라 권한을 실제로 쓰는 앱');
    if (has('RECORD_AUDIO')) add('음성 녹음·받아쓰기', '마이크 권한');
    if (has('ACCESS_FINE_LOCATION') || has('ACCESS_COARSE_LOCATION')) add('위치 기반 안내', '위치 권한');
    if (has('READ_CONTACTS')) add('연락처 연결', '연락처 권한');
    if (has('READ_MEDIA') || has('READ_EXTERNAL_STORAGE')) add('사진·파일 불러오기', '저장소 접근');
    if (has('POST_NOTIFICATIONS') || has('VIBRATE')) add('알림·리마인더', '알림 권한');
    if (has('BLUETOOTH')) add('주변 기기 연결', '블루투스 권한');
    if (has('BIOMETRIC')) add('잠금·인증', '생체 인증');
    if (has('ACCESSIBILITY')) add('화면 자동화·편의 기능', '접근성 서비스');
    if (has('INTERNET') || i.hosts.length) add('서버와 데이터 주고받기', i.hosts.length ? ('연결 도메인: ' + i.hosts.slice(0, 2).join(', ')) : '인터넷 권한');
    if (i.activities.length >= 3) add('여러 화면 이동', '화면 ' + i.activities.length + '개');
    if (i.frameworks.length) add('하이브리드/크로스플랫폼 화면', i.frameworks.join(', '));
    if (!out.length) add('단일 화면 도구', '권한이 거의 없는 단순 앱');
    return out.slice(0, 8);
  };

  /* 원본에서 빼야 할 것 */
  T.drop = function (r) {
    var i = T.info(r);
    var out = [];
    var has = function (k) { return i.perms.some(function (p) { return (p.short || '').toUpperCase().indexOf(k) !== -1; }); };
    if (has('ACCESS_FINE_LOCATION') || has('ACCESS_COARSE_LOCATION')) out.push('정밀 위치 수집 — 동네 단위 수동 선택으로 대체');
    if (has('READ_CONTACTS') || has('READ_CALL_LOG') || has('READ_SMS')) out.push('연락처·통화·문자 접근 — 공유 시트로 필요한 항목만 받기');
    if (has('READ_EXTERNAL_STORAGE') || has('MANAGE_EXTERNAL_STORAGE') || has('READ_MEDIA')) out.push('저장소 전체 접근 — 사진 선택기(SAF)로 필요한 파일만');
    if (has('ACCESSIBILITY')) out.push('접근성으로 화면 전체 제어 — 꼭 필요한 한 동작만');
    if (i.frameworks.some(function (f) { return /AdMob|광고|Analytics|Firebase/i.test(f); })) out.push('광고·추적 SDK — 앱 안에 넣지 않음');
    else out.push('광고·추적 라이브러리 — 넣지 않음');
    out.push('원본 코드·리소스·상표 복사 — 이름과 디자인은 새로');
    out.push('계정 강제 가입 — 첫 화면에서 바로 쓰게(나중에 선택)');
    return out;
  };

  T.brief = function (r) {
    var i = T.info(r);
    var feats = T.features(r);
    var drops = T.drop(r);
    var screens = i.activities.slice(0, 6);
    var lines = [];
    lines.push('# 🧬 ' + i.appName + ' 이란성 쌍둥이 기획');
    lines.push('');
    lines.push('> 기능은 닮았지만 **코드와 디자인은 완전히 새로** 만듭니다. 원본의 코드·이미지·이름은 쓰지 않습니다.');
    lines.push('');
    lines.push('## 1. 원본에서 확인한 것');
    lines.push('- 패키지: `' + (i.pkg || '미상') + '`' + (i.version ? ' · v' + i.version : '') + ' · ' + fmt(i.size));
    lines.push('- 기술: ' + (i.frameworks.length ? i.frameworks.join(', ') : '표준 안드로이드(Java/Kotlin)'));
    lines.push('- 화면 ' + i.activities.length + '개' + (screens.length ? ': ' + screens.join(' → ') : '') + ' · 서비스 ' + i.services + '개');
    lines.push('- 권한 ' + i.perms.length + '개' + (i.danger.length ? ' (민감 ' + i.danger.length + ': ' + i.danger.slice(0, 5).map(function (p) { return p.label; }).join(', ') + ')' : ''));
    if (i.hosts.length) lines.push('- 연결 도메인: ' + i.hosts.slice(0, 4).join(', '));
    if (i.assets.length) lines.push('- assets 코드: ' + i.assets.slice(0, 5).map(function (a) { return a.replace('assets/', ''); }).join(', '));
    lines.push('- 클래스 ' + i.dexClasses + ' · 메서드 ' + i.methodCount);
    lines.push('');
    lines.push('## 2. 살릴 것 — 기능은 닮게');
    feats.forEach(function (f, n) {
      lines.push((n + 1) + '. **' + f.name + '**' + (f.why ? ' — ' + f.why : ''));
    });
    lines.push('');
    lines.push('## 3. 뺄 것 — 권한·광고·군더더기');
    drops.forEach(function (d) { lines.push('- ' + d); });
    lines.push('');
    lines.push('## 4. 새로 만들 것 — 코드·디자인');
    lines.push('- 화면 흐름: **홈**(핵심 1개 버튼) → **목록**(내 기록) → **상세**(고치기) — 3화면으로 줄입니다.');
    lines.push('- 데이터: 기기 안 저장(localStorage). 서버가 꼭 필요할 때만 열쇠를 넣어 연결합니다.');
    lines.push('- 디자인: 원본과 다른 색·글꼴·모양. 큰 버튼(44px↑), 큰 글씨, 한 화면에 한 가지 일.');
    lines.push('- 권한: ' + (i.hosts.length ? '인터넷(서버 연결)만' : '가능하면 0개') + ' — 나머지는 사용자가 고를 때만 요청합니다.');
    lines.push('');
    lines.push('## 5. 화면 설계');
    lines.push('| 화면 | 하는 일 | 보이는 것 |');
    lines.push('| --- | --- | --- |');
    lines.push('| 홈 | ' + (feats[0] ? feats[0].name : '핵심 기능') + ' 시작 | 큰 버튼 1개 · 최근 기록 3개 |');
    lines.push('| 목록 | 기록 모아 보기 | 카드 목록 · 검색 · 태그 |');
    lines.push('| 상세 | 고치고 저장 | 입력 칸 · 저장 · 삭제 |');
    lines.push('');
    lines.push('## 6. 데이터 모델');
    lines.push('```json');
    lines.push('{ "items": [ { "id": "문자열", "title": "제목", "memo": "내용", "tags": ["태그"], "at": 0 } ] }');
    lines.push('```');
    lines.push('');
    lines.push('## 7. 지킬 선');
    lines.push('- 원본 앱의 코드·APK·이미지·로고·이름을 복사하지 않습니다.');
    lines.push('- 같은 목적을 더 적은 권한과 더 단순한 화면으로 다시 만듭니다.');
    lines.push('- 스토어에 올릴 때는 원본과 다른 이름·아이콘·설명을 씁니다.');
    return lines.join('\n');
  };

  T.prompt = function (r) {
    var i = T.info(r);
    return '너는 앱 기획자다. 아래는 어떤 안드로이드 앱을 정적으로 분석한 결과다. ' +
      '이 앱과 기능은 닮았지만 코드·디자인·이름이 완전히 다른 "이란성 쌍둥이" 앱 기획을 한국어 마크다운으로 써라. ' +
      '형식: # 제목 / ## 1. 원본에서 확인한 것 / ## 2. 살릴 것 / ## 3. 뺄 것(권한·광고) / ## 4. 새로 만들 것(화면·데이터·디자인) / ## 5. 화면 설계 표 / ## 6. 데이터 모델(JSON) / ## 7. 지킬 선. ' +
      '원본 코드·상표를 복사하지 말고, 권한은 최소화하고, 비개발자도 이해하는 쉬운 말로 900자 안팎.\n\n' +
      '[분석 결과]\n' + briefData(r, i);
  };

  function briefData(r, i) {
    var lines = [];
    lines.push('앱 이름: ' + i.appName);
    lines.push('패키지: ' + i.pkg + ' / 버전 ' + i.version);
    lines.push('기술: ' + (i.frameworks.join(', ') || '표준 안드로이드'));
    lines.push('화면: ' + (i.activities.join(', ') || '1개'));
    lines.push('권한: ' + i.perms.map(function (p) { return p.short; }).join(', '));
    lines.push('연결 도메인: ' + (i.hosts.join(', ') || '없음'));
    lines.push('assets: ' + (i.assets.slice(0, 6).join(', ') || '없음'));
    lines.push('클래스 ' + i.dexClasses + ' · 메서드 ' + i.methodCount);
    lines.push('주의: ' + (i.findings.join(' / ') || '없음'));
    return lines.join('\n');
  }

  /* AI TALK 앱 빌더로 넘길 요청문 */
  T.buildTopic = function (r, plan) {
    var i = T.info(r);
    return '🧬 ' + i.appName + ' 이란성 쌍둥이 앱을 만들어줘.\n\n' +
      '[기획]\n' + J.clip(String(plan || T.brief(r)), 2600) + '\n\n' +
      '[조건] 원본 코드·이미지·이름을 쓰지 말고, 단일 HTML로 새로 만들 것. ' +
      '권한은 최소, 첫 화면에서 바로 쓸 수 있게, 390px 모바일에서 넘침 없이.';
  };

  /* 드림팀으로 넘길 주제 */
  T.dreamTopic = function (r, plan) {
    var i = T.info(r);
    return i.appName + ' 이란성 쌍둥이 앱 기획서를 다듬어줘. 원본과 기능은 닮되 코드·디자인은 새로, 권한은 최소화.\n\n' +
      J.clip(String(plan || T.brief(r)), 2000);
  };

  function fmt(n) {
    n = Number(n || 0);
    if (n > 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + 'MB';
    if (n > 1024) return Math.round(n / 1024) + 'KB';
    return n + 'B';
  }

  J.twin = T;
  if (typeof module !== 'undefined' && module.exports) module.exports = T;
})(typeof window !== 'undefined' ? window : globalThis);
