/* =========================================================
   알파 에이전트 — 설정 (열쇠 한 번 · 완전 자동 · 화면)
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J;
  var doc = root.document;
  function $(id) { return doc.getElementById(id); }

  var S = {};
  J.settings = S;
  S.checking = {};        // 서비스 → 연결 확인 중
  S.flash = {};           // 서비스 → 방금 저장한 키 id (칩 하이라이트)
  S.notice = {};          // 서비스 → 저장 안내(정리한 문자 등) — 다시 그려도 남깁니다

  function on(sw) { return sw ? ' on' : ''; }
  function checked(sw) { return sw ? 'true' : 'false'; }

  /* 마지막 확인 결과 — 저장된 키 id와 일치할 때만 이 키의 결과로 표시 */
  function statusOf(svc, keyId) {
    var ks = J.keyStatus(svc);
    if (!ks) return null;
    if (ks.keyId && keyId && ks.keyId !== keyId) return null;
    return ks;
  }
  function statusTone(ks) {
    if (!ks) return '';
    if (ks.ok) return 'ok';
    if (ks.kind === 'limit') return 'limit';
    if (ks.kind === 'key' || ks.kind === 'credit' || ks.kind === 'model') return 'bad';
    return 'unknown';
  }
  function statusShort(ks) {
    if (!ks) return '';
    if (ks.ok) return '✓ 유효';
    if (ks.kind === 'limit') return '⏳ 한도';
    if (ks.status) return '✕ ' + ks.status;
    if (ks.kind === 'network') return '· 확인 못 함';
    return '? 확인 필요';
  }
  function checkLine(svc, keyId) {
    if (S.checking[svc]) {
      return '<div class="kcheck checking" data-kcheck="' + svc + '"><span class="spin" aria-hidden="true"></span>저장된 열쇠로 연결을 확인하는 중…</div>';
    }
    var ks = statusOf(svc, keyId);
    if (!ks) return '<div class="kcheck idle" data-kcheck="' + svc + '">저장하면 바로 한 번 연결을 확인해 드립니다</div>';
    if (ks.ok) {
      return '<div class="kcheck ok" data-kcheck="' + svc + '">✓ 연결 정상 · ' + (ks.ms ? ks.ms + 'ms' : '응답 받음') +
        (ks.model ? ' · ' + J.esc(ks.model) : '') + ' · ' + J.esc(J.fmtWhen(ks.at)) + '</div>';
    }
    if (ks.kind === 'limit') {
      return '<div class="kcheck warn" data-kcheck="' + svc + '">⏳ 무료 한도(429) — 이 키는 잠시 쉬는 중입니다. 몇 분 뒤 다시 확인해 주세요.</div>';
    }
    if (ks.kind === 'network') {
      return '<div class="kcheck idle" data-kcheck="' + svc + '">· 연결 확인을 못 했습니다(네트워크). 인터넷을 확인하고 [연결 확인]을 눌러 주세요.</div>';
    }
    var why = J.aiWhyRejected(ks);
    var mism = '';
    var k = J.activeKey(svc);
    var guess = J.serviceOfKey(k);
    if (guess && guess !== svc) {
      mism = '<button class="mini-btn" style="border:1px solid var(--line);margin-left:6px" data-keymove="' + svc + '|' + guess + '">' +
        J.SERVICES[guess].label + ' 칸으로 옮기기</button>';
    }
    var mask = ks.keyMask || (k ? J.maskKey(k) : '');
    return '<div class="kcheck bad" data-kcheck="' + svc + '">✕ ' + (mask ? J.esc(mask) + ' · ' : '') + (ks.status ? 'HTTP ' + ks.status + ' · ' : '') + J.esc(why) +
      (ks.detail ? '<span class="kdet">' + J.esc(J.clip(ks.detail, 120)) + '</span>' : '') + mism + '</div>';
  }

  function keyPill(svc, k, active, ksAll) {
    var isActive = active && active.id === k.id;
    var ks = ksAll && (!ksAll.keyId || ksAll.keyId === k.id) ? ksAll : null;
    var tone = statusTone(ks);
    var justSaved = S.flash[svc] === k.id || (k.at && Date.now() - k.at < 120000);
    var meta = (justSaved && !(ks && ks.ok === false)) ? '방금 저장됨' : (ks ? statusShort(ks) : J.fmtWhen(k.at));
    return '<span class="keypill' + (isActive ? ' on' : '') + (S.flash[svc] === k.id ? ' saved' : '') + '" data-keyid="' + k.id + '">' +
      '<i class="kdot ' + tone + '" aria-hidden="true"></i>' +
      (isActive ? '<span class="use">사용</span>' : '') +
      '<span class="kval">' + J.esc(J.maskKey(k.key)) + '</span>' +
      '<span class="kmeta">' + J.esc(meta) + '</span>' +
      '<button class="x" data-keyuse="' + svc + '|' + k.id + '" aria-label="이 키 사용" title="이 키 사용">✓</button>' +
      '<button class="x" data-keydel="' + svc + '|' + k.id + '" aria-label="삭제" title="삭제">✕</button></span>';
  }

  function keyCard(svc) {
    var info = J.SERVICES[svc];
    var list = J.keyList(svc);
    var active = J.activeEntry(svc);
    var ks = J.keyStatus(svc);
    var ksA = statusOf(svc, active && active.id);
    var head = !list.length ? { cls: 'off', txt: '없음' }
      : (ksA && ksA.ok === false && (ksA.kind === 'key' || ksA.kind === 'credit')) ? { cls: 'bad', txt: '거절' }
      : (ksA && ksA.ok === true) ? { cls: '', txt: '정상 ' + list.length }
      : (ksA && ksA.kind === 'limit') ? { cls: 'warn', txt: '한도 ' + list.length }
      : { cls: '', txt: '저장 ' + list.length };
    return '<div class="keycard' + (S.flash[svc] ? ' flash' : '') + '" data-svc="' + svc + '" id="keycard-' + svc + '">' +
      '<div class="kh"><span class="em">' + info.emoji + '</span>' +
      '<div class="grow"><b>' + info.label + '</b><span>' + J.esc(info.hint) + '</span></div>' +
      '<span class="ok' + (head.cls ? ' ' + head.cls : '') + '">' + J.esc(head.txt) + '</span></div>' +
      (list.length ? '<div class="keys">' + list.map(function (k) { return keyPill(svc, k, active, ks); }).join('') + '</div>' : '') +
      (list.length ? checkLine(svc, active && active.id) : '') +
      '<div class="kl"><input type="text" data-keyin="' + svc + '" placeholder="' + J.esc(info.hint) + '" autocomplete="off" spellcheck="false" autocapitalize="off" autocorrect="off" aria-label="' + info.label + ' 열쇠">' +
      '<button class="btn soft sm" data-keysave="' + svc + '">저장</button></div>' +
      '<div class="kn' + (S.notice[svc] ? ' ' + (S.notice[svc].tone || '') : '') + '" data-keynote="' + svc + '"' +
        (S.notice[svc] ? '' : ' hidden') + '>' + (S.notice[svc] ? J.esc(S.notice[svc].text) : '') + '</div>' +
      '<div class="row" style="margin-top:8px;gap:8px">' +
      (list.length ? '<button class="mini-btn" style="border:1px solid var(--line)" data-keytest="' + svc + '">연결 확인</button>' : '') +
      (info.keyPage ? '<a class="mini-btn" style="border:1px solid var(--line)" href="' + info.keyPage + '" target="_blank" rel="noopener">키 발급 페이지 ↗</a>' : '') +
      '</div>' +
      '</div>';
  }

  function render() {
    var host = $('set-root');
    if (!host) return;
    var st = J.ST.settings;
    var anyKey = J.hasAnyKey();
    var legacyCount = (J.legacyKeyCandidates() || []).length;
    var hSkills = 0, hMiss = 0;
    try {
      if (J.hermes) {
        hSkills = J.hermes.skills().length;
        var hd = (J.hermes.data && J.hermes.data.diag && J.hermes.data.diag.items) || [];
        hMiss = hd.filter(function (x) { return x.status === 'miss' || x.status === 'todo'; }).length;
      }
    } catch (eH) {}
    /* v1.6.1 — 음성·전화·워치 요약 */
    var vsum = '이 기기에서 지원 여부를 확인 중';
    if (J.voice) {
      var vcap = J.voice.capabilities();
      var vset = J.voice.settings();
      vsum = (vcap.native ? 'Android 음성 인식' : vcap.webSpeech ? '웹 음성 인식' : '음성 인식 없음') +
        ' · ' + (J.voice.current() || '한국어 목소리 없음') +
        ' · ' + ({ auto: '자동', fast: '빠른 인식', ai: '고정밀 AI' }[vset.stt] || '자동');
    }
    var native2 = !!(root.AndroidBridge && root.AndroidBridge.setCallAnnounce);

    host.innerHTML =
      /* 시작 */
      '<div class="set-group">' +
        '<h4>시작</h4>' +
        '<div class="set-row"><div class="si">⚡</div><div class="stx"><b>완전 자동</b><span>버튼 한 번이면 4단계·토론·앱 제작까지 알아서 완주합니다</span></div>' +
        '<div class="sx"><button class="switch' + on(st.auto) + '" id="sw-auto" role="switch" aria-checked="' + checked(st.auto) + '"></button></div></div>' +
        '<div class="set-row"><div class="si">💎</div><div class="stx"><b>유료 1개만 쓰기</b><span>' + (st.mode === 'paid' ? '지금: ' + ({ claude: '클로드', chatgpt: '챗GPT', gemini: '제미나이' }[st.paidAI]) + '만 유료' : '지금: 완전 무료 조합') + '</span></div>' +
        '<div class="sx"><button class="btn ghost sm" id="btn-paid">바꾸기</button></div></div>' +
        '<div class="set-row"><div class="si">' + (anyKey ? '🔗' : '🔑') + '</div><div class="stx"><b>' + (anyKey ? 'AI 연결됨' : 'AI 연결 없음') + '</b><span>' + (anyKey ? J.readyServices().map(function (s) { return J.SERVICES[s].label; }).join(' · ') : '무료 키 하나만 넣으면 실제 AI가 답합니다') + '</span></div>' +
        (anyKey ? '<div class="sx"><span class="pill ok">정상</span></div>' : '<div class="sx"><button class="btn soft sm" id="btn-gokeys">키 넣기</button></div>') + '</div>' +
        '<div class="set-row"><div class="si">🎭</div><div class="stx"><b>체험 모드</b><span>' + (st.trial ? '켜짐 · 키가 없어도 예시 답변으로 화면과 흐름을 볼 수 있습니다' : '꺼짐 · 필요할 때만 켜서 예시 답변을 미리 봅니다') + '</span></div>' +
        '<div class="sx"><button class="switch' + on(st.trial) + '" id="sw-trial" role="switch" aria-checked="' + checked(st.trial) + '"></button></div></div>' +
        (legacyCount ? '<div class="set-row"><div class="si">📥</div><div class="stx"><b>이전 AI TALK 키 가져오기</b><span>debate에 넣어 둔 키 ' + legacyCount + '개를 이 앱으로</span></div><div class="sx"><button class="btn ghost sm" id="btn-legacy">가져오기</button></div></div>' : '') +
        '<div class="set-row"><div class="si">🚀</div><div class="stx"><b>무료 열쇠 1분 세팅 마법사</b><span>공식 무료 AI 4곳 — 키 발급 페이지 → 복사 → 돌아오면 1탭 저장</span></div>' +
        '<div class="sx"><button class="btn soft sm" id="btn-wizard">시작</button></div></div>' +
        '<div class="set-row"><div class="si">✨</div><div class="stx"><b>무료 모델 자동 세팅</b><span>무료 모델·기본 모델을 한 번에 맞춥니다</span></div>' +
        '<div class="sx"><button class="btn soft sm" id="btn-free">⚡ 자동</button></div></div>' +
      '</div>' +

      /* 열쇠 */
      '<div class="set-group" id="keys-group">' +
        '<div class="keys-head"><h4>열쇠 보관함 · 한 번만</h4><button class="btn ghost sm" id="btn-wizard2">🚀 1분 세팅</button></div>' +
        J.KEY_SERVICES.map(keyCard).join('') +
        '<div class="keycard" data-svc="local">' +
          '<div class="kh"><span class="em">🖥️</span><div class="grow"><b>내 서버 · Hermes/Ollama</b><span>' + J.esc(J.SERVICES.local.hint) + '</span></div>' +
          '<span class="ok' + (st.local.base ? '' : ' off') + '">' + (st.local.base ? '연결됨' : '없음') + '</span></div>' +
          '<div class="kl"><input type="url" id="local-base" value="' + J.esc(st.local.base || '') + '" placeholder="http://192.168.0.10:8000/v1" autocomplete="off" spellcheck="false" aria-label="내 서버 주소">' +
          '<button class="btn soft sm" id="local-save">저장</button></div>' +
          '<div class="kl" style="margin-top:8px"><input type="text" id="local-model" value="' + J.esc(st.local.model || '') + '" placeholder="모델 이름 (예: hermes3)" autocomplete="off" spellcheck="false" aria-label="모델 이름">' +
          '<button class="btn ghost sm" id="local-test">확인</button></div>' +
        '</div>' +
      '</div>' +

      /* 자율 엔진 (v1.5.0) */
      '<div class="set-group">' +
        '<h4>자율 엔진 · Hermes Lite</h4>' +
        '<div class="set-row"><div class="si">🛰️</div><div class="stx">' +
          '<b>4층 구조 · 텔레그램</b><span>게이트웨이 · 채널 · 노드 · 스킬 상태와 봇 토큰·대화 ID</span></div>' +
          '<div class="sx"><button class="btn soft sm" id="set-hermes-stack">열기</button></div></div>' +
        '<div class="set-row"><div class="si">🩺</div><div class="stx">' +
          '<b>자가 진단 · 다음 업데이트</b><span>' + (hMiss ? '부족한 부분 ' + hMiss + '건을 찾았습니다 — 컨펌하고 진행' : '앱이 스스로 부족한 부분을 점검합니다') + '</span></div>' +
          '<div class="sx"><button class="btn ghost sm" id="set-hermes-diag">보기</button></div></div>' +
        '<div class="set-row"><div class="si">📚</div><div class="stx">' +
          '<b>학습된 스킬</b><span>' + (hSkills ? ('검증을 통과한 해결 패턴 ' + hSkills + '개를 재사용합니다') : '자율 실행이 검증을 통과하면 자동으로 쌓입니다') + '</span></div>' +
          '<div class="sx"><button class="btn ghost sm" id="set-hermes-skills">보기</button></div></div>' +
      '</div>' +

      /* 음성 (v1.6.1) */
      '<div class="set-group">' +
        '<h4>음성 · 목소리</h4>' +
        '<div class="set-row"><div class="si">🎙️</div><div class="stx">' +
          '<b>음성 지시 · 목소리 선택</b><span>' + vsum + '</span></div>' +
          '<div class="sx"><button class="btn soft sm" id="set-voice">설정</button></div></div>' +
        '<div class="set-row"><div class="si">🔊</div><div class="stx"><b>답변을 말로 읽기</b><span>고른 목소리 · 속도 · 음높이로 읽습니다</span></div>' +
        '<div class="sx"><button class="switch' + on((J.voice ? J.voice.settings().on : st.speak)) + '" id="sw-voice" role="switch" aria-checked="' + checked(J.voice ? J.voice.settings().on : st.speak) + '"></button></div></div>' +
        '<div class="set-row"><div class="si">🎧</div><div class="stx"><b>미리 듣기</b><span>지금 고른 목소리로 한 문장 읽어 봅니다</span></div>' +
        '<div class="sx"><button class="btn ghost sm" id="set-voice-preview">듣기</button></div></div>' +
      '</div>' +

      /* 전화 · 워치 (v1.6.1) */
      '<div class="set-group">' +
        '<h4>전화 수신 안내 · 워치 리모컨</h4>' +
        '<div class="set-row"><div class="si">☎️</div><div class="stx">' +
          '<b>발신자 음성 안내</b><span>' + (native2 ? '벨이 울리면 “○○님에게 전화가 왔습니다”라고 읽어 줍니다' : 'APK(안드로이드 앱)에서 동작합니다 — 지금은 준비만 됩니다') + '</span></div>' +
          '<div class="sx"><button class="switch' + on(st.callAnnounce) + '" id="sw-call" role="switch" aria-checked="' + checked(st.callAnnounce) + '"></button></div></div>' +
        '<div class="set-row"><div class="si">🧪</div><div class="stx"><b>안내 미리 듣기</b><span>연락처 이름으로 한 번 읽어 봅니다</span></div>' +
          '<div class="sx"><button class="btn ghost sm" id="set-call-test">테스트</button></div></div>' +
        '<div class="set-row"><div class="si">⌚</div><div class="stx">' +
          '<b>워치 리모컨 알림</b><span>' + (native2 ? '갤럭시 워치에서 말로 지시하고 결과를 시계로 받습니다' : 'APK + 워치 앱 알림으로 동작합니다') + '</span></div>' +
          '<div class="sx"><button class="switch' + on(st.watchRemote) + '" id="sw-watch" role="switch" aria-checked="' + checked(st.watchRemote) + '"></button></div></div>' +
        '<div class="set-row"><div class="si">🌐</div><div class="stx"><b>워치 웹 리모컨</b><span>' + J.WATCH_URL + '</span></div>' +
          '<div class="sx"><button class="btn ghost sm" id="set-watch-copy">복사</button></div></div>' +
        '<div class="set-row"><div class="si">❔</div><div class="stx"><b>연결 방법</b><span>워치 알림 켜기 · 시계에서 알파에게 말하기 · 결과를 시계로</span></div>' +
          '<div class="sx"><button class="btn ghost sm" id="set-watch-guide">보기</button></div></div>' +
      '</div>' +

      /* 화면 */
      '<div class="set-group">' +
        '<h4>화면</h4>' +
        '<div class="set-row"><div class="si">🌗</div><div class="stx"><b>화면 모드</b><span>눈이 편한 웜 화이트 / 다크</span></div>' +
        '<div class="sx"><select id="sel-theme" style="min-height:40px;border-radius:10px;border:1px solid var(--line-2);background:var(--surface-2);padding:0 8px;font-size:var(--fs-sm)">' +
        ['auto', 'light', 'dark'].map(function (t) {
          return '<option value="' + t + '"' + (st.theme === t ? ' selected' : '') + '>' + ({ auto: '자동', light: '라이트', dark: '다크' }[t]) + '</option>';
        }).join('') + '</select></div></div>' +
        '<div class="set-row"><div class="si">🔠</div><div class="stx"><b>글자 크기</b><span>기본 16px · 크게 18px</span></div>' +
        '<div class="sx"><select id="sel-font" style="min-height:40px;border-radius:10px;border:1px solid var(--line-2);background:var(--surface-2);padding:0 8px;font-size:var(--fs-sm)">' +
        [['small', '조금 작게'], ['normal', '보통 16px'], ['large', '크게 18px']].map(function (t) {
          return '<option value="' + t[0] + '"' + (st.font === t[0] ? ' selected' : '') + '>' + t[1] + '</option>';
        }).join('') + '</select></div></div>' +
        '<div class="set-row"><div class="si">💬</div><div class="stx"><b>카톡 하늘색 배경</b><span>AI TALK 대화방을 익숙한 색으로</span></div>' +
        '<div class="sx"><button class="switch' + on(st.kakao) + '" id="sw-kakao" role="switch" aria-checked="' + checked(st.kakao) + '"></button></div></div>' +
        '<div class="set-row"><div class="si">🔊</div><div class="stx"><b>답변 읽어주기</b><span>답이 나오면 소리로도</span></div>' +
        '<div class="sx"><button class="switch' + on(st.speak) + '" id="sw-speak" role="switch" aria-checked="' + checked(st.speak) + '"></button></div></div>' +
      '</div>' +

      /* 도구 */
      '<div class="set-group">' +
        '<h4>도구</h4>' +
        '<div class="set-row"><div class="si">🧩</div><div class="stx"><b>모듈 관리</b><span>필요한 기능만 붙이고 떼기</span></div>' +
        '<div class="sx"><button class="btn soft sm" id="btn-modules">열기</button></div></div>' +
        '<div class="set-row"><div class="si">📋</div><div class="stx"><b>복붙 프롬프트 10종</b><span>조사·초안·검수·최종에 바로 쓰는 문장</span></div>' +
        '<div class="sx"><button class="btn ghost sm" id="btn-prompts">열기</button></div></div>' +
        '<div class="set-row"><div class="si">🧠</div><div class="stx"><b>기억 알람</b><span>챙길 일을 모아 둡니다</span></div>' +
        '<div class="sx"><button class="btn ghost sm" id="btn-mem">보기</button></div></div>' +
        '<div class="set-row"><div class="si">🧹</div><div class="stx"><b>기록 비우기</b><span>대화·결과·대화방을 모두 지웁니다</span></div>' +
        '<div class="sx"><button class="btn ghost sm" id="btn-clear" style="color:var(--danger)">비우기</button></div></div>' +
      '</div>' +

      /* 정보 */
      '<div class="set-group">' +
        '<h4>앱</h4>' +
        '<div class="set-row"><div class="si">📱</div><div class="stx"><b>안드로이드 앱</b><span>APK로 설치하면 카메라·음성·공유가 바로 됩니다</span></div>' +
        '<div class="sx"><a class="btn soft sm" href="' + J.APK_URL + '" target="_blank" rel="noopener">APK</a></div></div>' +
        '<div class="set-row"><div class="si">🌐</div><div class="stx"><b>웹 주소</b><span>' + J.LIVE_URL + '</span></div>' +
        '<div class="sx"><button class="btn ghost sm" id="btn-copyurl">복사</button></div></div>' +
        '<div class="set-row"><div class="si">ℹ️</div><div class="stx"><b>알파 에이전트</b><span>v' + J.VERSION + ' · 알파 + 드림팀 + AI TALK</span></div></div>' +
      '</div>';

    bind();
    var sv = $('set-ver');
    if (sv) sv.textContent = J.VERSION;
  }
  S.render = function () { render(); if (J.app && J.app.refreshState) J.app.refreshState(); };

  /* 갤럭시 워치 연결 안내 (v1.6.1) */
  S.watchGuide = function () {
    var steps = [
      ['1', '폰에서 알파 에이전트 APK를 엽니다', '설정 › 전화 수신 안내 · 워치 리모컨 › ⌚ 워치 리모컨 알림을 켭니다.'],
      ['2', '알림 권한을 허용합니다', 'Android 13 이상은 알림 권한이 필요합니다. 처음 켤 때 한 번만 묻습니다.'],
      ['3', '시계에서 알림을 엽니다', '갤럭시 워치 울트라에 같은 알림이 미러링됩니다. 알림의 🎙️ “알파에게 말하기”를 누르고 말합니다.'],
      ['4', '결과를 시계로 받습니다', '알파가 처리한 결과가 다시 워치 알림으로 옵니다. 열어서 읽거나, 폰의 알파 홈에서 이어서 봅니다.'],
      ['5', '웹 리모컨도 있습니다', J.WATCH_URL + ' — 시계 브라우저에서 열면 원형 화면에 큰 마이크 버튼이 나옵니다.']
    ];
    J.sheet({
      title: '⌚ 워치 리모컨 연결',
      body: '<p class="small muted">갤럭시 워치 울트라(Wear OS)에서 알파에게 말로 지시하고 결과를 시계로 받는 방법입니다. 별도 워치 앱 설치 없이 알림으로 동작합니다.</p>' +
        '<div class="wt-steps">' + steps.map(function (s) {
          return '<div class="wt-step"><span class="n">' + s[0] + '</span><div><b>' + J.esc(s[1]) + '</b><p>' + J.esc(s[2]) + '</p></div></div>';
        }).join('') + '</div>' +
        '<div class="row mt12" style="gap:8px"><button class="btn soft sm grow" id="wg-copy">주소 복사</button>' +
        '<button class="btn ghost sm grow" id="wg-test">알림 미리 보기</button></div>' +
        '<p class="xs muted mt12" style="line-height:1.6">준비물: 폰의 알파 에이전트 APK(v1.6.1 이상), 워치와 폰의 블루투스/Wi-Fi 연결, 워치 알림 표시 켜기. ' +
        '웹 리모컨은 시계 브라우저에서 열고, Gemini 열쇠를 한 번 넣으면 폰 없이도 답합니다.</p>',
      onMount: function (sheet) {
        sheet.querySelector('#wg-copy').addEventListener('click', function () { J.copy(J.WATCH_URL); });
        sheet.querySelector('#wg-test').addEventListener('click', function () {
          var br = root.AndroidBridge;
          if (br && br.showWatchRemote) { try { br.showWatchRemote(); J.toast('알림을 띄웠습니다'); } catch (e) {} return; }
          J.toast('APK에서 알림으로 미리 보여 드립니다');
        });
      }
    });
  };

  /* ---------------------------------------------- 열쇠 저장 · 확인 (v1.4.3) */
  function note(svc, msg, tone) {
    if (msg) S.notice[svc] = { text: msg, tone: tone || '' };
    else delete S.notice[svc];
    var host = $('set-root');
    if (!host) return;
    var el = host.querySelector('[data-keynote="' + svc + '"]');
    if (!el) return;
    if (!msg) { el.hidden = true; el.textContent = ''; return; }
    el.hidden = false;
    el.className = 'kn' + (tone ? ' ' + tone : '');
    el.textContent = msg;
  }

  function commitKey(svc, san) {
    var entry = J.addKey(svc, san.value);
    if (entry) S.flash[svc] = entry.id;
    var clean = J.keyCleanNote(san);
    render();
    if (!entry) { J.toast('열쇠를 저장하지 못했습니다'); return null; }
    if (!entry.stored) {
      var why = J.storageProblemText(entry.storageProblem);
      note(svc, '⚠️ 이 기기에 저장하지 못했습니다 — ' + (why || '알 수 없는 이유'), 'bad');
      J.toast('저장 실패 — ' + (why || '기기 저장 오류'));
      return null;
    }
    J.toast(J.SERVICES[svc].label + ' 열쇠 저장됨 · 기기 저장 확인 ✓');
    if (clean) note(svc, '✓ ' + clean, 'ok');
    setTimeout(function () { S.flash[svc] = null; }, 8000);
    verifyKey(svc);
    return entry;
  }

  /* 저장된 키로 딱 한 번 가벼은 연결 확인 — 진짜 저장됐고 유효한지 보여 줍니다. */
  async function verifyKey(svc) {
    if (S.checking[svc]) return null;
    S.checking[svc] = true;
    render();
    try {
      var r = await J.ai.test(svc);
      S.checking[svc] = false;
      render();
      return r;
    } catch (e) {
      S.checking[svc] = false;
      render();
      return e;
    }
  }
  S.verifyKey = verifyKey;

  function mismatchSheet(svc, detected, san) {
    J.sheet({
      title: '열쇠 종류가 다릅니다',
      body: '<p class="small" style="line-height:1.7">붙여넣은 열쇠는 <b>' + J.SERVICES[detected].label + '</b> 열쇠로 보입니다.<br>' +
        '지금은 <b>' + J.SERVICES[svc].label + '</b> 칸에 넣으려고 하셨습니다.<br>' +
        '<span class="xs muted">' + J.SERVICES[detected].label + ' 칸으로 옮기면 바로 쓸 수 있습니다.</span></p>' +
        (J.keyCleanNote(san) ? '<p class="xs muted">붙여넣은 값: ' + J.esc(J.keyCleanNote(san)) + '</p>' : '') +
        '<div class="row mt16" style="flex-wrap:wrap;gap:8px">' +
        '<button class="btn primary grow" id="km-right">' + J.SERVICES[detected].label + ' 칸으로 옮겨 저장</button>' +
        '<button class="btn ghost" id="km-anyway">그대로 저장</button>' +
        '</div>' +
        '<p class="xs muted mt8">그대로 저장하면 ' + J.SERVICES[svc].label + ' 호출에서 401(거절)이 납니다.</p>',
      onMount: function (sheet) {
        sheet.querySelector('#km-right').addEventListener('click', function () {
          J.closeSheet();
          commitKey(detected, san);
        });
        sheet.querySelector('#km-anyway').addEventListener('click', function () {
          J.closeSheet();
          commitKey(svc, san);
        });
      }
    });
  }

  function saveKeyFlow(svc) {
    var host = $('set-root');
    if (!host) return;
    var inp = host.querySelector('[data-keyin="' + svc + '"]');
    if (!inp) return;
    var san = J.sanitizeKey(inp.value);
    if (!san.value) { J.toast('열쇠를 붙여넣어 주세요'); inp.focus(); return; }
    if (san.value.length < 8) {
      note(svc, '열쇠가 너무 짧습니다 — 전체를 다시 복사해 붙여넣어 주세요', 'bad');
      inp.focus();
      return;
    }
    var detected = J.serviceOfKey(san.value);
    if (detected && detected !== svc) { mismatchSheet(svc, detected, san); return; }
    if (!detected) {
      note(svc, '키 앞자리를 알아보지 못했습니다 — ' + (san.value.slice(0, 4) || '') + '… · 저장은 하되 연결 확인으로 유효한지 보겠습니다', 'warn');
    }
    commitKey(svc, san);
  }

  function bind() {
    /* v1.6.1 — 음성 · 전화 · 워치 */
    var host = $('set-root');
    var voiceBtn = host.querySelector('#set-voice');
    if (voiceBtn) voiceBtn.addEventListener('click', function () { if (J.voice) J.voice.sheet(); });
    var voiceSw = host.querySelector('#sw-voice');
    if (voiceSw) voiceSw.addEventListener('click', function () {
      var on2 = J.voice ? !J.voice.settings().on : !st.speak;
      if (J.voice) J.voice.setOn(on2); else { st.speak = on2; J.saveSettings(); }
      this.classList.toggle('on', on2); this.setAttribute('aria-checked', checked(on2));
      var sp = host.querySelector('#sw-speak');
      if (sp) { sp.classList.toggle('on', on2); sp.setAttribute('aria-checked', checked(on2)); }
      J.toast(on2 ? '답변을 읽어 드립니다' : '읽어주기를 껐습니다');
    });
    var vPrev = host.querySelector('#set-voice-preview');
    if (vPrev) vPrev.addEventListener('click', function () { if (J.voice) J.voice.preview(); });
    var callSw = host.querySelector('#sw-call');
    if (callSw) callSw.addEventListener('click', function () {
      var br = root.AndroidBridge;
      if (!br || !br.setCallAnnounce) { J.toast('전화 안내는 APK(안드로이드 앱)에서 동작합니다'); return; }
      st.callAnnounce = !st.callAnnounce;
      J.saveSettings();
      try { br.setCallAnnounce(st.callAnnounce); } catch (e) {}
      this.classList.toggle('on', st.callAnnounce); this.setAttribute('aria-checked', checked(st.callAnnounce));
      J.toast(st.callAnnounce ? '전화가 오면 누구인지 알려 드립니다' : '전화 안내를 껐습니다');
    });
    var callTest = host.querySelector('#set-call-test');
    if (callTest) callTest.addEventListener('click', function () {
      var br = root.AndroidBridge;
      if (br && br.testCallAnnounce) { try { br.testCallAnnounce('홍길동'); } catch (e) {} return; }
      if (J.voice) J.voice.speak('홍길동님에게 전화가 왔습니다.', { force: true });
    });
    var watchSw = host.querySelector('#sw-watch');
    if (watchSw) watchSw.addEventListener('click', function () {
      var br = root.AndroidBridge;
      if (!br || !br.setWatchRemote) { J.toast('워치 리모컨은 APK(안드로이드 앱)에서 동작합니다'); return; }
      st.watchRemote = !st.watchRemote;
      J.saveSettings();
      try { br.setWatchRemote(st.watchRemote); } catch (e) {}
      this.classList.toggle('on', st.watchRemote); this.setAttribute('aria-checked', checked(st.watchRemote));
      J.toast(st.watchRemote ? '워치 알림을 켰습니다 — 시계에서 알파에게 말하세요' : '워치 알림을 껐습니다');
    });
    var wCopy = host.querySelector('#set-watch-copy');
    if (wCopy) wCopy.addEventListener('click', function () { J.copy(J.WATCH_URL); });
    var wGuide = host.querySelector('#set-watch-guide');
    if (wGuide) wGuide.addEventListener('click', function () { S.watchGuide(); });
    var st = J.ST.settings;

    host.querySelector('#sw-auto').addEventListener('click', function () {
      st.auto = !st.auto; J.saveSettings();
      this.classList.toggle('on', st.auto); this.setAttribute('aria-checked', checked(st.auto));
      $('dt-auto-pill') && ($('dt-auto-pill').textContent = st.auto ? '⚡ 자동 완주' : '👆 단계마다 확인');
      J.toast(st.auto ? '완전 자동 — 알아서 완주합니다' : '단계마다 확인합니다');
    });
    host.querySelector('#btn-paid').addEventListener('click', paidSheet);
    host.querySelector('#sw-trial').addEventListener('click', function () {
      var v = J.setTrial(!st.trial);
      this.classList.toggle('on', v);
      this.setAttribute('aria-checked', v ? 'true' : 'false');
      render();
      J.toast(v ? '🎭 체험 모드를 켰습니다 — 예시 답변이 나옵니다' : '체험 모드를 껐습니다 — 실제 AI만 답합니다');
    });
    var lg = host.querySelector('#btn-legacy');
    if (lg) lg.addEventListener('click', function () {
      var r = J.importLegacyKeys();
      if (J.app) J.app.refreshState();
      render();
      J.toast(r.added ? '이전 키 ' + r.added + '개를 가져왔습니다' : '가져올 키를 찾지 못했습니다');
    });
    var gokeys = host.querySelector('#btn-gokeys');
    if (gokeys) gokeys.addEventListener('click', function () {
      var g = host.querySelector('#keys-group');
      if (g) g.scrollIntoView({ behavior: 'smooth', block: 'start' });
      var inp = host.querySelector('[data-keyin="gemini"]');
      if (inp) setTimeout(function () { inp.focus(); }, 350);
    });
    host.querySelector('#btn-free').addEventListener('click', freeSetup);
    var wz1 = host.querySelector('#btn-wizard'), wz2 = host.querySelector('#btn-wizard2');
    if (wz1) wz1.addEventListener('click', function () { S.wizard(); });
    if (wz2) wz2.addEventListener('click', function () { S.wizard(); });

    // 열쇠 저장
    host.querySelectorAll('[data-keysave]').forEach(function (b) {
      b.addEventListener('click', function () { saveKeyFlow(b.dataset.keysave); });
    });
    host.querySelectorAll('[data-keyin]').forEach(function (inp) {
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          var b = host.querySelector('[data-keysave="' + inp.dataset.keyin + '"]');
          if (b) b.click();
        }
      });
    });
    host.querySelectorAll('[data-keydel]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.dataset.keydel.split('|');
        J.removeKey(p[0], p[1]);
        render();
        J.toast('지웠습니다');
      });
    });
    host.querySelectorAll('[data-keyuse]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.dataset.keyuse.split('|');
        J.setActiveKey(p[0], p[1]);
        render();
        J.toast('이 열쇠를 씁니다');
      });
    });
    host.querySelectorAll('[data-keytest]').forEach(function (b) {
      b.addEventListener('click', async function () {
        var svc = b.dataset.keytest;
        var old = b.textContent;
        b.textContent = '확인 중…';
        try {
          var r = await J.ai.test(svc);
          J.toast('연결 정상 · ' + r.ms + 'ms · ' + r.model + ' · ' + r.keyMask);
        } catch (e) {
          J.toast(J.aiShort ? J.aiShort(e) : J.aiFriendly(e));
        } finally { b.textContent = old; render(); }
      });
    });
    host.querySelectorAll('[data-keymove]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.dataset.keymove.split('|');
        var from = p[0], to = p[1];
        var k = J.activeKey(from);
        if (!k) return;
        var e = J.relocateKey(from, to, k);
        render();
        if (e) {
          J.toast(J.SERVICES[from].label + ' → ' + J.SERVICES[to].label + ' 칸으로 옮겼습니다');
          verifyKey(to, false);
        }
      });
    });

    host.querySelector('#local-save').addEventListener('click', function () {
      st.local.base = host.querySelector('#local-base').value.trim();
      st.local.model = host.querySelector('#local-model').value.trim() || 'hermes3';
      J.saveSettings();
      J.toast('내 서버 주소를 저장했습니다');
      render();
    });
    host.querySelector('#local-test').addEventListener('click', async function () {
      var b = this; var old = b.textContent; b.textContent = '확인 중…';
      try {
        st.local.base = host.querySelector('#local-base').value.trim();
        var r = await J.ai.test('local');
        J.toast('연결 정상 · ' + r.ms + 'ms');
      } catch (e) { J.toast(J.aiShort ? J.aiShort(e) : J.aiFriendly(e)); }
      finally { b.textContent = old; }
    });

    host.querySelector('#sel-theme').addEventListener('change', function () {
      st.theme = this.value;
      J.saveSettings();
      if (J.app) J.app.applyTheme();
    });
    host.querySelector('#sel-font').addEventListener('change', function () {
      st.font = this.value;
      J.saveSettings();
      if (J.app) J.app.applyFont();
    });
    host.querySelector('#sw-kakao').addEventListener('click', function () {
      st.kakao = !st.kakao; J.saveSettings();
      this.classList.toggle('on', st.kakao); this.setAttribute('aria-checked', checked(st.kakao));
      var rv = $('talk-roomview');
      if (rv) rv.classList.toggle('kakao', st.kakao);
    });
    host.querySelector('#sw-speak').addEventListener('click', function () {
      st.speak = !st.speak;
      /* v1.6.1 — 음성 모듈과 같은 스위치 (한쪽을 끄면 둘 다 꺼짐) */
      if (J.voice) { var vv = J.voice.settings(); vv.on = st.speak; J.voice.save(); } else J.saveSettings();
      this.classList.toggle('on', st.speak); this.setAttribute('aria-checked', checked(st.speak));
      var vs = host.querySelector('#sw-voice');
      if (vs) { vs.classList.toggle('on', st.speak); vs.setAttribute('aria-checked', checked(st.speak)); }
      J.toast(st.speak ? '답변을 읽어 드립니다' : '읽어주기를 껐습니다');
    });
    var hs = host.querySelector('#set-hermes-stack');
    if (hs) hs.addEventListener('click', function () {
      if (J.app) J.app.go('hermes');
      if (J.hermes) J.hermes.showView('stack');
    });
    var hdBtn = host.querySelector('#set-hermes-diag');
    if (hdBtn) hdBtn.addEventListener('click', function () {
      if (J.app) J.app.go('hermes');
      if (J.hermes) J.hermes.showView('diag');
    });
    var hkBtn = host.querySelector('#set-hermes-skills');
    if (hkBtn) hkBtn.addEventListener('click', function () {
      if (J.app) J.app.go('hermes');
      if (J.hermes) J.hermes.showView('skills');
    });
    host.querySelector('#btn-modules').addEventListener('click', function () { J.modules.sheet(); });
    host.querySelector('#btn-prompts').addEventListener('click', function () { S.showPrompts(); });
    host.querySelector('#btn-mem').addEventListener('click', function () { J.library.memorySheet(); });
    host.querySelector('#btn-clear').addEventListener('click', function () {
      J.sheet({
        title: '기록을 비울까요?',
        body: '<p class="small">대화 · 드림팀 결과 · AI TALK 대화방이 모두 지워집니다. 열쇠는 그대로 남습니다.</p>' +
          '<div class="row mt16"><button class="btn primary grow" id="cl-yes" style="background:var(--danger)">비우기</button><button class="btn ghost" id="cl-no">취소</button></div>',
        onMount: function (sheet) {
          sheet.querySelector('#cl-no').addEventListener('click', J.closeSheet);
          sheet.querySelector('#cl-yes').addEventListener('click', function () {
            J.ST.chat = { currentId: '', sessions: [] };
            J.ST.history = [];
            J.ST.rooms = [];
            J.ST.reminders = [];
            J.saveAll();
            J.closeSheet();
            if (J.app) { J.app.go('studio'); }
            J.studio.render();
            J.talk.renderList();
            J.library.render();
            try {
              if (J.hermes) J.hermes.receipt({ action: 'records:clear', what: '대화·기록 비우기', where: '이 기기', impact: '대화·드림팀·AI TALK·기억 삭제 (열쇠는 유지)', status: 'done', detail: '사용자가 확인 후 실행' });
            } catch (eR) {}
            J.toast('모두 지웠습니다');
          });
        }
      });
    });
    host.querySelector('#btn-copyurl').addEventListener('click', function () { J.copy(J.LIVE_URL); });
  }

  function paidSheet() {
    var st = J.ST.settings;
    var options = [
      { id: 'free', emoji: '🆓', title: '완전 무료 조합', sub: '제미나이 무료 + OpenRouter 무료 모델' },
      { id: 'claude', emoji: '✳️', title: '클로드만 유료', sub: '글쓰기·기획 비중이 크면' },
      { id: 'chatgpt', emoji: '🎨', title: '챗GPT만 유료', sub: '이미지·검수 비중이 크면' },
      { id: 'gemini', emoji: '✨', title: '제미나이만 유료', sub: '영상·검색 비중이 크면' }
    ];
    J.sheet({
      title: '결제는 한 개만',
      body: options.map(function (o) {
        var sel = (o.id === 'free' && st.mode === 'free') || (st.mode === 'paid' && st.paidAI === o.id);
        return '<button class="set-row" style="width:100%;text-align:left;border-top:1px solid var(--line)" data-paidopt="' + o.id + '">' +
          '<div class="si">' + o.emoji + '</div><div class="stx"><b>' + o.title + '</b><span>' + o.sub + '</span></div>' +
          '<div class="sx">' + (sel ? '<span class="pill ok">선택됨</span>' : '') + '</div></button>';
      }).join('') + '<p class="xs muted mt12">한 개만 결제해도 나머지는 무료 구간으로 이어서 씁니다.</p>',
      onMount: function (sheet) {
        sheet.querySelectorAll('[data-paidopt]').forEach(function (b) {
          b.addEventListener('click', function () {
            var id = b.dataset.paidopt;
            if (id === 'free') { st.mode = 'free'; }
            else { st.mode = 'paid'; st.paidAI = id; }
            J.saveSettings();
            J.closeSheet();
            render();
            if (J.dreamteam) {
              J.dreamteam.mode = st.mode;
              J.dreamteam.paid = st.paidAI;
            }
            J.toast(id === 'free' ? '완전 무료 조합으로 바꿨습니다' : '유료 1개로 바꿨습니다 — 나머지는 무료로 이어집니다');
          });
        });
      }
    });
  }

  function freeSetup() {
    var st = J.ST.settings;
    st.mode = 'free';
    st.auto = true;
    st.models.gemini = { fast: 'gemini-3.5-flash-lite', strong: 'gemini-3.8-flash' };
    st.models.groq = { fast: 'openai/gpt-oss-20b', strong: 'openai/gpt-oss-120b' };
    st.models.sambanova = { fast: 'gpt-oss-120b', strong: 'gpt-oss-120b' };
    st.models.openrouter = { fast: (J.DT.FREE_MODELS[2] || 'google/gemma-4-31b-it:free'), strong: (J.DT.FREE_MODELS[1] || 'nvidia/nemotron-3-ultra-550b-a55b:free') };
    st.models.openai = { fast: 'gpt-5-mini', strong: 'gpt-5.2' };
    st.models.anthropic = { fast: 'claude-haiku-4.5', strong: 'claude-sonnet-5' };
    J.saveSettings();
    render();
    if (!J.hasKey('gemini') && !J.hasKey('groq') && !J.hasKey('sambanova') && !J.hasKey('openrouter')) {
      J.sheet({
        title: '무료로 시작하려면',
        body: '<p class="small" style="line-height:1.7">무료 모델은 <b>제미나이 · Groq · SambaNova · OpenRouter</b> 중 하나만 있으면 됩니다. 네 곳 다 카드 등록 없이 무료로 발급됩니다.</p>' +
          '<div class="mt16"><button class="btn primary block" id="fs-wizard">🚀 무료 열쇠 1분 세팅 마법사</button></div>' +
          '<div class="mt8"><a class="btn ghost block" href="' + J.SERVICES.gemini.keyPage + '" target="_blank" rel="noopener">✨ 제미나이 무료 키 받기</a></div>' +
          '<p class="xs muted mt12">받은 키를 복사해 돌아오면 마법사가 종류를 알아서 판별해 저장합니다.</p>',
        onMount: function (sheet) {
          sheet.querySelector('#fs-wizard').addEventListener('click', function () { J.closeSheet(true); S.wizard(); });
          sheet.querySelectorAll('a.btn').forEach(function (a) {
            a.addEventListener('click', function (e) {
              if (root.AndroidBridge && root.AndroidBridge.openExternal) {
                e.preventDefault();
                root.AndroidBridge.openExternal(a.href);
              }
            });
          });
        }
      });
    } else {
      J.toast('무료 모델로 세팅했습니다 — 이제 자동으로 완주합니다');
    }
  }

  /* ---------------------------------------------- 🚀 무료 열쇠 1분 세팅 마법사 (v1.6.2)
     공식 무료 AI 4곳을 1분 안에: 키 발급 페이지 → 복사 → 돌아오면 자동 인식 → 1탭 저장.
     클립보드 권한이 없으면 붙여넣기로 그대로 쓸 수 있습니다. */
  var WIZ_STEPS = [
    { svc: 'gemini', no: '1', title: 'Google Gemini', how: '구글 로그인 → Create API key', shape: 'AIza… 로 시작', badge: '가장 쉬움' },
    { svc: 'groq', no: '2', title: 'Groq', how: '구글 로그인 → API Keys → Create', shape: 'gsk_… 로 시작 · 아주 빠름', badge: '초고속' },
    { svc: 'sambanova', no: '3', title: 'SambaNova', how: '이메일 가입 → API Keys', shape: 'UUID 형식 · GPT-OSS 120B', badge: '카드 없음' },
    { svc: 'openrouter', no: '4', title: 'OpenRouter', how: '구글 로그인 → Keys → Create', shape: 'sk-or-… 로 시작 · 무료 모델', badge: '무료 모델' }
  ];

  S.wizard = function () {
    var seen = '';       /* 마지막으로 알린 클립보드 값 (같은 키로 두 번 안내하지 않음) */
    var busy = false;
    var explicit = false; /* 사용자가 직접 붙여넣어 저장한 결과는 자동 감지가 덮어쓰지 않음 */
    var checkSvc = '';

    function stateHTML(svc) {
      var n = J.keyList(svc).length;
      var ks = J.keyStatus(svc);
      if (!n) return '<span class="wz-st off" data-wz-st="' + svc + '">미연결</span>';
      if (ks && ks.ok === false && (ks.kind === 'key' || ks.kind === 'credit')) return '<span class="wz-st bad" data-wz-st="' + svc + '">거절</span>';
      if (ks && ks.ok === true) return '<span class="wz-st ok" data-wz-st="' + svc + '">✓ 연결됨</span>';
      if (checkSvc === svc) return '<span class="wz-st idle" data-wz-st="' + svc + '">확인 중…</span>';
      return '<span class="wz-st idle" data-wz-st="' + svc + '">열쇠 ' + n + '개</span>';
    }

    function rowsHTML() {
      return WIZ_STEPS.map(function (s) {
        var info = J.SERVICES[s.svc];
        return '<div class="wz-step" data-wz-row="' + s.svc + '">' +
          '<div class="wz-top"><span class="n">' + s.no + '</span>' +
          '<b>' + info.emoji + ' ' + J.esc(s.title) + '</b>' +
          '<i class="wz-badge">' + J.esc(s.badge) + '</i>' +
          stateHTML(s.svc) + '</div>' +
          '<div class="wz-bot"><span>' + J.esc(s.how) + ' · ' + J.esc(s.shape) + '</span>' +
          '<button class="btn ghost sm wz-open" data-wz-open="' + s.svc + '" type="button">키 받기 ↗</button></div>' +
          '</div>';
      }).join('');
    }

    function paintRows() {
      var host = $('wz-rows');
      if (!host) return;
      WIZ_STEPS.forEach(function (s) {
        var row = host.querySelector('[data-wz-row="' + s.svc + '"]');
        var cur = row && row.querySelector('[data-wz-st="' + s.svc + '"]');
        if (!cur || !cur.parentNode) return;
        var tmp = doc.createElement('span');
        tmp.innerHTML = stateHTML(s.svc);
        cur.parentNode.replaceChild(tmp.firstChild, cur);
      });
      var n = J.FREE_SERVICES.filter(function (s) { return J.keyList(s).length > 0; }).length;
      var c = $('wz-count');
      if (c) c.textContent = n ? (n + '곳 연결됨 · 하나가 한도에 걸리면 나머지로 자동으로 이어서 답합니다') : '아직 연결된 곳이 없습니다 — 1곳만 해도 바로 쓸 수 있습니다';
    }

    function note(msg, tone) {
      var el = $('wz-msg');
      if (!el) return;
      el.textContent = msg || '';
      el.className = 'wz-msg' + (tone ? ' ' + tone : '');
    }

    function showFound(raw, svc) {
      var box = $('wz-found');
      if (!box) return;
      if (svc === 'github') {
        var R = J.RETIRED_ENGINES.github;
        box.hidden = false;
        box.className = 'wz-found bad';
        box.innerHTML = '<b>GitHub Models 열쇠입니다 — 지금은 쓸 수 없습니다</b>' +
          '<span>' + J.esc(R.why) + ' ' + J.esc(R.instead) + '</span>' +
          '<button class="btn ghost sm" data-wz-ignore="1" type="button">알겠습니다</button>';
        return;
      }
      var info = J.SERVICES[svc] || {};
      box.hidden = false;
      box.className = 'wz-found';
      box.innerHTML = '<b>' + info.emoji + ' ' + J.esc(info.label) + ' 열쇠를 찾았습니다</b>' +
        '<span>' + J.esc(J.maskKey(raw)) + ' · ' + J.esc(J.clip(String(raw), 4)) + '… 로 시작 · 종류 자동 판별</span>' +
        '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px">' +
        '<button class="btn primary sm" data-wz-save="' + svc + '" type="button">저장하고 연결 확인</button>' +
        '<button class="btn ghost sm" data-wz-ignore="1" type="button">무시</button></div>';
      box.__raw = raw;
    }

    function readClip() {
      try {
        var nav = root.navigator;
        if (nav && nav.clipboard && nav.clipboard.readText) {
          return nav.clipboard.readText().then(function (t) { return String(t || ''); }, function () { return ''; });
        }
      } catch (e) {}
      return Promise.resolve('');
    }

    function scan(auto) {
      if (busy || explicit) return;
      busy = true;
      readClip().then(function (text) {
        busy = false;
        var t = String(text || '').trim();
        if (!t) {
          if (!auto) note('브라우저가 클립보드 읽기를 막았습니다 — 아래 붙여넣기 칸에 키를 넣어 주세요.', 'warn');
          return;
        }
        var retired = J.retiredKeyService(t);
        var svc = retired ? 'github' : J.serviceOfKey(t);
        if (!svc) {
          if (!auto) note('클립보드에서 열쇠 형식을 찾지 못했습니다 — 붙여넣기 칸에 정확히 넣어 주세요.', 'warn');
          return;
        }
        if (t === seen) return;
        seen = t;
        note('', '');
        showFound(t, svc);
      }, function () { busy = false; });
    }

    function openPage(svc) {
      var url = (J.SERVICES[svc] || {}).keyPage;
      if (!url) return;
      var br = root.AndroidBridge;
      if (br && br.openExternal) { try { br.openExternal(url); return; } catch (e) {} }
      try {
        var w = root.open(url, '_blank', 'noopener');
        if (!w) { J.copy(url); J.toast('주소를 복사했습니다 — 브라우저에 붙여넣으세요'); }
      } catch (e2) { J.copy(url); J.toast('주소를 복사했습니다'); }
    }

    function saveKey(raw, want) {
      var san = J.sanitizeKey(raw);
      if (!san.value) { note('열쇠를 먼저 붙여넣어 주세요.', 'warn'); return; }
      if (san.value.length < 8) { note('열쇠가 너무 짧습니다 — 전체를 다시 복사해 주세요.', 'warn'); return; }
      var retired = J.retiredKeyService(san.value);
      if (retired) { explicit = true; showFound(san.value, retired); return; }
      var svc = J.serviceOfKey(san.value) || want || 'gemini';
      var entry = J.addKey(svc, san.value);
      if (!entry) { note('열쇠를 저장하지 못했습니다.', 'bad'); return; }
      if (!entry.stored) {
        note('⚠️ 이 기기에 저장하지 못했습니다 — ' + (J.storageProblemText(entry.storageProblem) || '저장 공간을 확인해 주세요'), 'bad');
        return;
      }
      explicit = false;
      var box = $('wz-found'); if (box) { box.hidden = true; box.innerHTML = ''; }
      var ta = $('wz-ta'); if (ta) ta.value = '';
      checkSvc = svc;
      paintRows();
      note(J.SERVICES[svc].label + ' 열쇠를 저장했습니다 · 연결을 확인하는 중…', 'ok');
      J.ai.test(svc).then(function (r) {
        checkSvc = '';
        paintRows();
        note('✓ ' + J.SERVICES[svc].label + ' 연결 정상 · ' + r.ms + 'ms · ' + r.model, 'ok');
        J.toast('✓ ' + J.SERVICES[svc].label + ' 연결 정상');
        if (J.app && J.app.refreshState) J.app.refreshState();
        try { if (J.aiBar && J.aiBar.update) J.aiBar.update(); } catch (e) {}
      }, function (e) {
        checkSvc = '';
        paintRows();
        note(J.aiShort ? J.aiShort(e) : '연결을 확인하지 못했습니다 — 열쇠를 다시 확인해 주세요', 'bad');
      });
    }

    var sheet = J.sheet({
      title: '🚀 무료 열쇠 1분 세팅',
      body: '<p class="small muted" style="line-height:1.65">공식 무료 AI 4곳입니다. <b>한 곳만 해도 바로 답합니다.</b> 여러 곳을 넣으면 한 곳이 한도(429)에 걸려도 나머지로 끊김 없이 이어서 답합니다.</p>' +
        '<p class="wz-retired">🔔 GitHub Models는 2026-07-30에 종료되어 이 앱에서 뺐습니다 — 그 자리는 Groq·SambaNova가 맡습니다.</p>' +
        '<div class="wz-list" id="wz-rows">' + rowsHTML() + '</div>' +
        '<p class="wz-count" id="wz-count"></p>' +
        '<div class="wz-clip">' +
        '<button class="btn primary block" id="wz-read" type="button">📋 클립보드에서 키 가져오기</button>' +
        '<span class="wz-hint">키를 복사한 뒤 앱으로 돌아오면 자동으로 알아챕니다. 안 되면 이 버튼을 누르세요.</span>' +
        '<p class="wz-msg" id="wz-msg"></p>' +
        '<div class="wz-found" id="wz-found" hidden></div>' +
        '</div>' +
        '<details class="wz-paste"><summary>붙여넣기로 넣기</summary>' +
        '<textarea id="wz-ta" rows="3" placeholder="여기에 열쇠를 붙여넣으세요 (AIza… / gsk_… / sk-or-… / UUID)" spellcheck="false" autocapitalize="off" autocorrect="off"></textarea>' +
        '<button class="btn soft sm block" id="wz-save" type="button">저장하고 연결 확인</button></details>',
      onMount: function (mount) {
        paintRows();
        mount.querySelectorAll('[data-wz-open]').forEach(function (b) {
          b.addEventListener('click', function () { openPage(b.dataset.wzOpen); });
        });
        mount.querySelector('#wz-read').addEventListener('click', function () { scan(false); });
        mount.querySelector('#wz-save').addEventListener('click', function () {
          var ta = mount.querySelector('#wz-ta');
          saveKey(ta.value, '');
        });
        mount.addEventListener('click', function (ev) {
          var b = ev.target.closest('[data-wz-save],[data-wz-ignore]');
          if (!b) return;
          if (b.dataset.wzIgnore) {
            var box = mount.querySelector('#wz-found');
            if (box) { box.hidden = true; box.innerHTML = ''; }
            seen = '';
            return;
          }
          var raw = (mount.querySelector('#wz-found') || {}).__raw || '';
          saveKey(raw, b.dataset.wzSave);
        });
        /* 키 발급 페이지에 다녀오면 자동으로 클립보드를 봅니다 */
        var onVis = function () {
          if (doc.visibilityState === 'visible' && doc.getElementById('wz-read')) scan(true);
          else doc.removeEventListener('visibilitychange', onVis);
        };
        doc.addEventListener('visibilitychange', onVis);
        root.addEventListener('focus', function () { if (doc.getElementById('wz-read')) scan(true); });        setTimeout(function () { scan(true); }, 320);
      }
    });
    return sheet;
  };

  S.showPrompts = function () {
    var list = J.DT.PROMPTS || [];
    J.sheet({
      title: '복붙 프롬프트 10종',
      body: list.map(function (p, i) {
        return '<div class="prompt-item">' +
          '<div class="ph"><span class="badge">' + J.esc(p.badge) + '</span><b>' + J.esc(p.title) + '</b></div>' +
          '<p>' + J.esc(p.when) + '</p>' +
          '<pre>' + J.esc(p.body) + '</pre>' +
          '<div class="pr"><button class="mini-btn" style="border:1px solid var(--line)" data-pcopy="' + i + '">복사</button>' +
          '<button class="mini-btn" style="border:1px solid var(--line)" data-psend="' + i + '">스튜디오에서 쓰기</button></div>' +
          '</div>';
      }).join(''),
      onMount: function (sheet) {
        sheet.querySelectorAll('[data-pcopy]').forEach(function (b) {
          b.addEventListener('click', function () { J.copy(list[+b.dataset.pcopy].body); });
        });
        sheet.querySelectorAll('[data-psend]').forEach(function (b) {
          b.addEventListener('click', function () {
            var p = list[+b.dataset.psend];
            J.closeSheet();
            J.app.go('studio');
            var ta = $('st-input');
            ta.value = p.body;
            ta.dispatchEvent(new Event('input'));
          });
        });
      }
    });
  };

  /* 상단 배지 클릭 → 연결 상태 · 체험 모드 · 키 넣기 */
  S.connectionSheet = function () {
    var st = J.ST.settings;
    var anyKey = J.hasAnyKey();
    var legacy = (J.legacyKeyCandidates() || []).length;
    var state = anyKey ? 'ok' : st.trial ? 'trial' : 'off';
    J.sheet({
      title: '연결 상태',
      body:
        '<div class="conn-card ' + state + '">' +
        '<div class="cc-ico">' + (anyKey ? '🔗' : st.trial ? '🎭' : '🔌') + '</div>' +
        '<div class="cc-tx"><b>' + (anyKey ? 'AI 연결됨' : st.trial ? '체험 모드 켜짐' : 'AI 연결 안 됨') + '</b>' +
        '<span>' + (anyKey
          ? J.readyServices().map(function (s) { return J.SERVICES[s].label; }).join(' · ') + '로 답합니다'
          : st.trial ? '키 없이 예시 답변으로 화면과 흐름을 봅니다.' : '아직 API 키가 연결되지 않아 실제 AI가 답할 수 없습니다.') +
        '</span></div></div>' +
        '<div class="nk-actions" style="margin-top:12px">' +
        '<button class="btn primary sm" id="cs-keys" type="button">🔑 무료 API 키 넣기</button>' +
        '<button class="btn ghost sm" id="cs-trial" type="button">' + (st.trial ? '🎭 체험 모드 끄기' : '🎭 필요할 때만 체험 모드 켜기') + '</button>' +
        '</div>' +
        (legacy ? '<button class="nk-legacy" id="cs-legacy" type="button">기존 AI TALK(debate) 키 ' + legacy + '개 가져오기</button>' : '') +
        '<p class="nk-note">무료 키: Google AI Studio(제미나이) · Groq · SambaNova · OpenRouter — 카드 등록 없이 발급됩니다.</p>',
      onMount: function (sheet) {
        sheet.querySelector('#cs-keys').addEventListener('click', function () { J.closeSheet(); S.wizard(); });
        sheet.querySelector('#cs-trial').addEventListener('click', function () {
          var v = J.setTrial(!st.trial);
          J.closeSheet();
          render();
          J.toast(v ? '🎭 체험 모드를 켰습니다' : '체험 모드를 껐습니다');
        });
        var l = sheet.querySelector('#cs-legacy');
        if (l) l.addEventListener('click', function () {
          var r = J.importLegacyKeys();
          J.closeSheet(); render();
          if (J.app) J.app.refreshState();
          J.toast(r.added ? '이전 키 ' + r.added + '개를 가져왔습니다' : '가져올 키를 찾지 못했습니다');
        });
      }
    });
  };

  S.init = function () { S.render(); };

  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
