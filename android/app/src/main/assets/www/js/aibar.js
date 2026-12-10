/* =========================================================
   알파 에이전트 — 실시간 AI 접속 상태 바 (v1.6.0)
   메인 상단에서 지금 어떤 AI가 실제로 연결돼 있고,
   어느 AI가 답하는 중인지 한눈에 보여 줍니다.
   · 접속됨  초록 점 · 선명한 로고
   · 생각 중 부드러운 펄스 + '접속·생각 중'
   · 한도 대기 429 — '⏱️ 00:45 후 풀림' 이 1초마다 줄어듭니다
   · 미연결 흐릿한 표시 · 탭하면 열쇠 연결
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J = root.J || {};
  var doc = root.document;
  function $(id) { return doc && doc.getElementById(id); }

  /* 앱이 실제로 부를 수 있는 연결 — 이름은 앱에서 쓰는 AI 이름 그대로
     v1.6.2 — 공식 무료 엔진 4종을 항상 보여 주고, 유료·내 서버는 연결했을 때만 표시합니다. */
  var FREE_ITEMS = [
    { id: 'gemini', service: 'gemini', brand: 'gemini', name: '제미나이' },
    { id: 'groq', service: 'groq', brand: 'groq', name: 'Groq' },
    { id: 'sambanova', service: 'sambanova', brand: 'sambanova', name: 'Samba' },
    { id: 'openrouter', service: 'openrouter', brand: 'openrouter', name: '라우터' }
  ];
  var PAID_ITEMS = [
    { id: 'chatgpt', service: 'openai', brand: 'chatgpt', name: '챗GPT' },
    { id: 'claude', service: 'anthropic', brand: 'claude', name: '클로드' }
  ];
  var ITEMS = FREE_ITEMS;   /* 기본 목록(테스트·호환) */

  var S = {};
  J.aiBar = S;
  S.timer = null;
  S._sig = '';

  function svcLabel(s) { return (J.SERVICES[s] || {}).label || s; }

  function configured(service) {
    if (service === 'local') return !!(J.ST && J.ST.settings.local && J.ST.settings.local.base);
    return J.hasKey(service);
  }

  /* 이 AI의 지금 상태 */
  S.stateOf = function (service) {
    var busy = J.aiIsBusy && J.aiIsBusy(service);
    var conf = configured(service);
    var left = (J.aiServiceCooldown && J.aiServiceCooldown(service)) || 0;
    var ks = J.keyStatus ? J.keyStatus(service) : null;
    var info = J.aiLimitInfo ? J.aiLimitInfo(service) : null;
    if (busy) return { key: 'busy', label: '생각 중', full: '지금 답변을 만드는 중', left: 0, configured: conf };
    if (!conf) return { key: 'off', label: '미연결', full: '열쇠가 없어 미연결', left: 0, configured: false };
    if (left > 0) {
      var t = J.fmtCountdown(left);
      return {
        key: 'limit', label: '⏱️ ' + t, full: '⏱️ ' + t + ' 후 풀림', left: left, configured: true,
        basis: info ? J.aiLimitBasis(info.basis) : '', until: info ? info.until : Date.now() + left
      };
    }
    if (ks && ks.ok === false && (ks.kind === 'key' || ks.kind === 'credit')) {
      return { key: 'error', label: '거절' + (ks.status ? ' ' + ks.status : ''), full: '열쇠가 거절되었습니다', left: 0, configured: true, ks: ks };
    }
    if (ks && ks.ok === true) return { key: 'on', label: '접속됨', full: '지금 연결돼 실제로 답할 수 있습니다', left: 0, configured: true, ks: ks };
    return { key: 'on', label: '접속됨', full: '지금 연결돼 실제로 답할 수 있습니다', left: 0, configured: true };
  };

  function items() {
    var st = J.ST && J.ST.settings;
    var list = FREE_ITEMS.slice();
    PAID_ITEMS.forEach(function (it) { if (!st || J.hasKey(it.service)) list.push(it); });
    /* 내 서버는 주소가 있을 때만 보여 줍니다 (없으면 줄만 차지) */
    if (st && st.local && st.local.base) list.push({ id: 'local', service: 'local', brand: 'alpha', name: '내 서버' });
    return list;
  }
  S.items = items;

  function chip(it) {
    var st = S.stateOf(it.service);
    var title = it.name + ' ' + st.full;
    return '<button type="button" class="ai-chip st-' + st.key + '" data-aisvc="' + it.service + '" ' +
      'aria-label="' + J.esc(title) + '" title="' + J.esc(title) + '">' +
      '<span class="ai-wrap">' + J.avatar(it.brand, { size: 'ai-av-bar' }) +
      '<i class="ai-dot ' + st.key + '" aria-hidden="true"></i></span>' +
      '<span class="ai-tx"><b>' + J.esc(it.name) + '</b><i>' + J.esc(st.label) + '</i></span>' +
      '</button>';
  }

  function summary(list) {
    var onN = 0, busyN = 0, offN = 0, lim = [];
    list.forEach(function (it) {
      var st = S.stateOf(it.service);
      if (st.key === 'busy' || st.key === 'on' || st.key === 'limit') onN++;
      if (st.key === 'busy') busyN++;
      if (st.key === 'off') offN++;
      if (st.key === 'limit') lim.push(it.name + ' ' + J.fmtCountdown(st.left) + ' 후 풀림');
    });
    return 'AI 접속 상태: ' + onN + '개 연결' + (busyN ? ', ' + busyN + '개 응답 중' : '') +
      (offN ? ', ' + offN + '개 미연결' : '') + (lim.length ? ' · ' + lim.join(' · ') : '');
  }

  /* 배지의 글자만 그 자리에서 바꿉니다 (1초마다 다시 그리지 않음) */
  function syncLabels(host, list) {
    list.forEach(function (it) {
      var b = host.querySelector('[data-aisvc="' + it.service + '"]');
      if (!b) return;
      var st = S.stateOf(it.service);
      b.className = 'ai-chip st-' + st.key;
      var i = b.querySelector('.ai-tx i');
      if (i && i.textContent !== st.label) i.textContent = st.label;
      var title = it.name + ' ' + st.full;
      if (b.getAttribute('title') !== title) { b.setAttribute('title', title); b.setAttribute('aria-label', title); }
      var dot = b.querySelector('.ai-dot');
      if (dot) dot.className = 'ai-dot ' + st.key;
    });
  }

  S.update = function () {
    var host = $('aibar');
    if (!host || !J.ST) return;
    var list = items();
    var sig = list.map(function (it) {
      var s = S.stateOf(it.service);
      return it.service + ':' + s.key + ':' + (s.key === 'limit' ? 'L' : s.label);
    }).join('|') + '#' + (J.ST.settings.trial ? 'T' : '');
    if (sig === S._sig && host.childElementCount) { syncLabels(host, list); scheduleTick(); return; }
    S._sig = sig;
    host.innerHTML = '<div class="aibar-inner" role="group" aria-label="실시간 AI 접속 상태">' +
      '<span class="aibar-lead" aria-hidden="true"><i class="lp' + (list.some(function (it) { return S.stateOf(it.service).key === 'busy'; }) ? ' on' : '') + '"></i>AI</span>' +
      list.map(chip).join('') +
      '</div>' +
      '<span class="sr-only" id="aibar-live" aria-live="polite">' + J.esc(summary(list)) + '</span>';
    scheduleTick();
  };

  function scheduleTick() {
    var need = items().some(function (it) { return S.stateOf(it.service).left > 0; });
    if (S.timer) { clearTimeout(S.timer); S.timer = null; }
    if (!need) return;
    S.timer = setTimeout(function () { S.timer = null; S.update(); }, 1000);
    if (S.timer && S.timer.unref) S.timer.unref();
  }

  /* ---------------------------------------------- 탭 → 상세 시트 */
  S.sheet = function (service) {
    var it = items().filter(function (x) { return x.service === service; })[0] || items()[0];
    var st = S.stateOf(service);
    var ks = J.keyStatus ? J.keyStatus(service) : null;
    var keyText;
    if (service === 'local') {
      keyText = configured('local') ? J.esc(J.ST.settings.local.base) + ' · ' + J.esc(J.ST.settings.local.model || '') : '주소 없음';
    } else {
      var e = J.activeEntry(service);
      keyText = e ? J.maskKey(e.key) + ' · 열쇠 ' + J.keyList(service).length + '개' : '연결된 열쇠 없음';
    }
    var checkText = '아직 확인한 적 없음';
    var checkTone = '';
    if (st.key === 'limit') { checkText = st.full + ' — ' + (st.basis || ''); checkTone = 'warn'; }
    else if (ks && ks.ok) { checkText = '✓ ' + (ks.ms ? ks.ms + 'ms · ' : '') + (ks.model || '') + ' · ' + J.fmtWhen(ks.at); checkTone = 'ok'; }
    else if (ks && ks.ok === false) {
      checkText = '✕ ' + (ks.status ? 'HTTP ' + ks.status + ' · ' : '') + J.aiWhyRejected(ks) + (ks.detail ? ' · ' + J.clip(ks.detail, 80) : '');
      checkTone = 'bad';
    }
    var stateLine = { on: '지금 연결돼 실제로 답할 수 있습니다', busy: '지금 답변을 만들고 있습니다', limit: '한도에 걸려 잠시 쉬는 중입니다', error: '열쇠가 거절되었습니다 — 고쳐야 답합니다', off: '열쇠가 없어 실제 AI가 답하지 않습니다' }[st.key];
    J.sheet({
      title: it.name + ' 접속 상태',
      body: '<div class="aish ' + st.key + '">' +
        '<div class="aish-top">' + J.avatar(it.brand, { size: 'sm' }) +
        '<div class="aish-tx"><b>' + J.esc(it.name) + '</b><span>' + J.esc(stateLine) + '</span></div>' +
        '<span class="aish-badge ' + st.key + '">' + J.esc(st.key === 'limit' ? J.fmtCountdown(st.left) : st.label) + '</span></div>' +
        (st.key === 'limit' ? '<div class="aish-timer" role="status">' +
          '<b data-cd-until="' + (st.until || 0) + '" data-cd="left">' + J.cdText('left', st.left) + '</b>' +
          '<span>' + J.esc(st.basis || '잠시 대기') + '</span></div>' : '') +
        '<div class="aish-rows">' +
        '<div><b>연결</b><span>' + J.esc(svcLabel(service)) + ' · ' + keyText + '</span></div>' +
        '<div><b>마지막 확인</b><span class="' + checkTone + '">' + J.esc(checkText) + '</span></div>' +
        '</div>' +
        '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px">' +
        '<button class="btn primary sm grow" data-aicheck="' + service + '" type="button">연결 확인</button>' +
        '<button class="btn ghost sm grow" data-aikeys="' + service + '" type="button">' + (st.configured ? '열쇠 바꾸기' : '열쇠 넣기') + '</button>' +
        '</div>' +
        (st.key === 'off' ? '<p class="xs muted center" style="margin-top:10px">무료 키는 Google AI Studio(제미나이) 또는 OpenRouter에서 카드 없이 발급됩니다.</p>' : '') +
        '</div>',
      onMount: function (sheet) {
        if (st.key === 'limit') J.bindCountdowns(sheet, function () { S.update(); });
        var b = sheet.querySelector('[data-aicheck]');
        if (b) b.addEventListener('click', async function () {
          var old = b.textContent;
          b.textContent = '확인 중…';
          try {
            var r = await J.ai.test(service);
            J.toast('연결 정상 · ' + r.ms + 'ms · ' + r.model + ' · ' + r.keyMask);
          } catch (e) {
            J.toast(J.aiShort ? J.aiShort(e) : J.aiFriendly(e));
          } finally {
            b.textContent = old;
            J.closeSheet(true);
            S.update();
            if (J.settings && J.app && J.app.tab === 'settings') J.settings.render();
          }
        });
        sheet.querySelector('[data-aikeys]').addEventListener('click', function () {
          J.closeSheet(true);
          J.openKeySetup();
        });
      }
    });
  };

  /* ---------------------------------------------- 초기화 */
  S.init = function () {
    var host = $('aibar');
    if (!host) return;
    host.addEventListener('click', function (e) {
      var b = e.target.closest('[data-aisvc]');
      if (!b) return;
      J.haptic(6);
      S.sheet(b.dataset.aisvc);
    });
    if (J.aiOnActivity) J.aiOnActivity(function () { S.update(); });
    if (J.aiOnLimitEnd) J.aiOnLimitEnd(function () { S.update(); });
    S.update();
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
