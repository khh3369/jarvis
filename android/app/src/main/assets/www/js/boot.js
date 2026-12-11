/* =========================================================
   알파 에이전트 — 부팅 · 화면 전환 · 테마
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J;
  var doc = root.document;
  function $(id) { return doc.getElementById(id); }

  var TABS = ['home', 'studio', 'brain', 'knowledge', 'tasks', 'dreamteam', 'talk', 'hub', 'hermes', 'inspector', 'library', 'settings'];
  /* 하단 탭 6개(390px) · 나머지는 '더보기' 시트 + 스튜디오 바로 가기 */
  var BAR = ['talk', 'studio', 'brain', 'dreamteam', 'hub'];
  var EXTRA = ['knowledge', 'tasks', 'hermes', 'inspector', 'library', 'settings'];
  var app = J.app = { tab: 'home' };

  app.refreshState = function () {
    try { if (J.aiBar && J.aiBar.update) J.aiBar.update(); } catch (e) {}
    try { if (J.home && J.home.refreshStatus) J.home.refreshStatus(); } catch (e) {}
    var stt = $('brand-state');
    if (!stt) return;
    var left = (J.aiCooldownLeft ? J.aiCooldownLeft() : 0);
    /* 체험 모드가 켜져 있으면 실제 호출은 예시 답변으로 가므로 배지도 체험 모드가 먼저입니다 */
    if (J.demoActive()) {
      stt.classList.remove('state-limit', 'state-off');
      stt.textContent = '🎭 체험 모드 ON · 예시 답변' + (J.hasAnyKey() ? ' (열쇠 ' + J.readyServices().length + '개 연결됨)' : '');
      stt.classList.add('state-trial');
      return;
    }
    if (J.hasAnyKey()) {
      if (left > 0) {
        /* 429로 쉬는 중 — 열쇠가 사라진 게 아닙니다 */
        stt.textContent = '⏳ ' + J.fmtCountdown(left) + ' 후 풀림 · ' +
          J.readyServices().map(function (s) { return J.SERVICES[s].label; }).join(' · ');
        stt.classList.remove('state-off', 'state-trial');
        stt.classList.add('state-limit');
        app.tickState();
        return;
      }
      stt.classList.remove('state-limit');
      stt.textContent = (J.ST.settings.mode === 'paid' ? '유료 1개 · ' : '무료 조합 · ') + J.readyServices().map(function (s) { return J.SERVICES[s].label; }).join(' · ');
      stt.classList.remove('state-off', 'state-trial');
    } else {
      stt.classList.remove('state-limit');
      stt.textContent = '🔑 열쇠 없음 · 실제 AI 대기';
      stt.classList.add('state-off');
      stt.classList.remove('state-trial');
    }
  };
  /* 한도 카운트다운 — 1초마다 배지 숫자만 줄입니다. */
  app.tickState = function () {
    if (app._stateT) clearTimeout(app._stateT);
    app._stateT = setTimeout(function () {
      if (!J.aiCooldownLeft || J.aiCooldownLeft() <= 0) { app.refreshState(); return; }
      app.refreshState();
    }, 1000);
  };

  app.applyTheme = function () {
    var t = J.ST.settings.theme || 'auto';
    var dark = t === 'dark' || (t === 'auto' && root.matchMedia && root.matchMedia('(prefers-color-scheme: dark)').matches);
    doc.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    var meta = doc.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0E1012' : '#F7F7F5');
    try { if (root.AndroidBridge && root.AndroidBridge.setTheme) root.AndroidBridge.setTheme(dark); } catch (e) {}
  };

  app.applyFont = function () {
    doc.documentElement.setAttribute('data-font', J.ST.settings.font || 'normal');
  };

  app.go = function (tab, opts) {
    if (TABS.indexOf(tab) === -1) tab = 'studio';
    if (J.modules && !J.modules.isOn(tab)) tab = 'home';
    /* v1.6.4 — 카테고리 서랍이 열려 있는데 다른 화면으로 가면 서랍을 먼저 닫습니다 */
    if (J.cat && J.cat.isOpen() && !J.cat.moving() && J.cat.current() !== tab) J.cat.close(true, true);
    app.tab = tab;
    doc.body.dataset.tab = tab;
    TABS.forEach(function (t) {
      var el = $('screen-' + t);
      if (el) el.hidden = t !== tab;
    });
    app.paintTab(tab);
    if (tab === 'library' && J.library) J.library.render();
    if (tab === 'settings' && J.settings) J.settings.render();
    if (tab === 'brain' && J.brain) J.brain.render();
    if (tab === 'hermes' && J.hermes) J.hermes.render();
    if (tab === 'talk' && J.talk && J.talk.view === 'list') J.talk.renderList();
    if (tab === 'knowledge' && J.knowledge) J.knowledge.render();
    if (tab === 'tasks' && J.tasks) J.tasks.render();
    if (tab === 'home' && J.home) J.home.render();
    if (tab === 'studio' && J.studio) { J.studio.render(); app.renderCustomModules(); }
    if (!opts || !opts.keepScroll) root.scrollTo({ top: 0, behavior: 'instant' in root ? 'instant' : 'auto' });
    try { history.replaceState(null, '', '#' + tab); } catch (e) {}
  };

  app.paintTab = function (tab) {
    doc.querySelectorAll('#tabbar .tabbtn').forEach(function (b) {
      var on = b.dataset.tab === tab;
      b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    var more = $('tab-more');
    if (more) {
      var onMore = EXTRA.indexOf(tab) !== -1;
      more.classList.toggle('on', onMore);
      if (onMore) more.setAttribute('aria-current', 'page'); else more.removeAttribute('aria-current');
    }
  };

  /* ------------------------------------------------ 더보기 시트 */
  app.moreSheet = function () {
    var rows = [
      { id: 'home', emoji: '🏠', name: '알파 홈', desc: '인사와 함께 바로 지시하는 첫 화면' },
      { id: 'knowledge', emoji: '📚', name: '지식 도서관', desc: 'AI 논문 · 시사 · 초1~고3 · 대학 전공서적' },
      { id: 'tasks', emoji: '⏰', name: '예약 태스크', desc: '매일 아침 지식 자동 업데이트 · 백그라운드' },
      { id: 'brain', emoji: '🧠', name: '두뇌', desc: '지식 그래프 · 노트 · 백링크' },
      { id: 'hermes', emoji: '🧠', name: '자율 엔진', desc: '계획→실행→자기 검증→수정→스킬 학습' },
      { id: 'inspector', emoji: '🔍', name: '앱 분해', desc: 'APK 구조·권한·코드 뜯어보기' },
      { id: 'library', emoji: '🗂️', name: '기록', desc: '알파·드림팀·AI TALK 기록' },
      { id: 'settings', emoji: '⚙️', name: '설정', desc: '열쇠 · 화면 · 모듈 관리' }
    ].filter(function (it) { return !J.modules || J.modules.isOn(it.id); });
    var barRows = [
      { id: 'talk', emoji: '💬', name: 'AI TALK', desc: '멀티 AI 단톡방 · 앱 제작' },
      { id: 'studio', emoji: '✨', name: '스튜디오', desc: '한 줄 입력 → 자동 실행' },
      { id: 'brain', emoji: '🧠', name: '두뇌', desc: '지식 그래프 · 노트 · 백링크' },
      { id: 'dreamteam', emoji: '🚀', name: '드림팀', desc: '조사 → 초안 → 검수 → 완성' },
      { id: 'hub', emoji: '🤖', name: '자동화 허브', desc: '레시피 · 도구 검증' }
    ].filter(function (it) { return !J.modules || J.modules.isOn(it.id); });
    function row(it) {
      var count = '';
      if (it.id === 'library' && J.ST && J.ST.history) count = '<span class="br-dim">' + J.ST.history.length + '건</span>';
      return '<button class="set-row" style="width:100%;text-align:left" data-mtab="' + it.id + '">' +
        '<div class="si">' + it.emoji + '</div>' +
        '<div class="stx"><b>' + it.name + '</b><span>' + it.desc + '</span></div>' +
        count + '<span class="go">›</span></button>';
    }
    J.sheet({
      title: '⋯ 더보기',
      body:
        '<p class="xs muted" style="margin-bottom:8px">하단 탭에 없는 화면은 여기서 엽니다.</p>' +
        '<div class="set-group" style="margin:0">' + rows.map(row).join('') + '</div>' +
        '<div class="sec-head" style="padding:0;margin:18px 0 6px"><h3 style="font-size:var(--fs)">하단 탭</h3><span>빠른 이동</span></div>' +
        '<div class="set-group" style="margin:0">' + barRows.map(row).join('') + '</div>' +
        '<div class="row wrap mt12" style="gap:8px">' +
        '<button class="btn soft sm grow" id="more-mods">🧩 모듈 관리</button>' +
        '<button class="btn ghost sm grow" id="more-theme">🌓 화면 모드</button>' +
        '</div>' +
        '<p class="xs muted center mt12">알파 에이전트 v' + (J.VERSION || '1.4.0') + ' · 이 기기에만 저장</p>',
      onMount: function (sheet) {
        sheet.querySelectorAll('[data-mtab]').forEach(function (b) {
          b.addEventListener('click', function () {
            var id = b.dataset.mtab;
            J.closeSheet();
            app.go(id);
          });
        });
        sheet.querySelector('#more-mods').addEventListener('click', function () {
          J.closeSheet();
          J.modules.sheet();
        });
        sheet.querySelector('#more-theme').addEventListener('click', function () {
          var cur = doc.documentElement.getAttribute('data-theme');
          J.ST.settings.theme = cur === 'dark' ? 'light' : 'dark';
          J.saveSettings();
          app.applyTheme();
          if (J.settings) J.settings.render();
          J.toast(cur === 'dark' ? '라이트 모드' : '다크 모드');
        });
      }
    });
  };

  app.applyModules = function () {
    TABS.forEach(function (id) {
      var on = !J.modules || J.modules.isOn(id);
      var b = doc.querySelector('#tabbar [data-tab="' + id + '"]');
      if (b) b.hidden = !on;
      var sc = $('screen-' + id);
      if (sc) sc.hidden = !on || app.tab !== id;
    });
    if (J.modules && !J.modules.isOn(app.tab)) app.go('home');
    app.renderCustomModules();
    app.paintBadge();
  };

  app.renderCustomModules = function () {
    var host = $('my-modules');
    if (!host) return;
    var list = (J.modules && J.modules.activeCustom()) || [];
    if (!list.length) { host.innerHTML = ''; return; }
    host.innerHTML = '<div class="sec-head" style="padding:0;margin:18px 0 8px"><h3>내 모듈</h3><span>' + list.length + '개</span></div>' +
      '<div class="chips" style="padding:0">' + list.map(function (m) {
        return '<button class="chip" data-custom="' + m.id + '"><span class="em">' + (m.emoji || '🧩') + '</span>' + J.esc(m.name) + '</button>';
      }).join('') + '</div>';
    host.querySelectorAll('[data-custom]').forEach(function (b) {
      b.addEventListener('click', function () {
        var m = list.filter(function (x) { return x.id === b.dataset.custom; })[0];
        if (m) J.modules.runCustom(m);
      });
    });
  };

  app.paintBadge = function () {
    var n = J.talk ? J.talk.totalUnread() : 0;
    var tb = doc.querySelector('#tabbar [data-tab="talk"]');
    if (!tb) return;
    var b = tb.querySelector('.badge');
    if (n > 0) {
      if (!b) { b = doc.createElement('span'); b.className = 'badge'; tb.appendChild(b); }
      b.textContent = n > 99 ? '99+' : String(n);
    } else if (b) b.remove();
  };

  app.toast = J.toast;

  /* 첫 화면 안내 */
  /* 접속 상태 바를 상단바 바로 아래에 붙입니다 (상단바 높이는 기기·안전영역마다 다릅니다) */
  function placeBar() {
    var tb = $('topbar'), bar = $('aibar');
    if (!tb || !bar) return;
    var h = Math.round(tb.getBoundingClientRect().height);
    if (h > 0) bar.style.top = h + 'px';
  }
  app.placeBar = placeBar;

  function firstRun() {
    if (J.ST.settings.seenIntro) return;
    J.ST.settings.seenIntro = true;
    J.saveSettings();
    J.sheet({
      title: '안녕하세요. 알파입니다',
      body: '<div style="padding:4px 0 8px">' +
        '<div class="row" style="align-items:flex-start;gap:12px;padding:10px 0"><span style="font-size:22px">🙋</span><div><b>한마디만 하세요</b><p class="small muted" style="margin-top:2px">“여수 여행 2박 3일 일정 짜줘”처럼 편하게. 알파가 의도를 읽고 알맞은 방식으로 처리합니다.</p></div></div>' +
        '<div class="row" style="align-items:flex-start;gap:12px;padding:10px 0"><span style="font-size:22px">⚡</span><div><b>결과는 이 화면에서</b><p class="small muted" style="margin-top:2px">뒤에서 자율 엔진 · AI TALK · 드림팀 · 두뇌가 일하고, 알파가 같은 화면에 대령합니다.</p></div></div>' +
        '<div class="row" style="align-items:flex-start;gap:12px;padding:10px 0"><span style="font-size:22px">🧭</span><div><b>직접 쓰던 길도 그대로</b><p class="small muted" style="margin-top:2px">하단 탭(AI TALK·스튜디오·두뇌·드림팀·자동화)과 세부 기능은 그대로 있습니다.</p></div></div>' +
        '<div class="row" style="align-items:flex-start;gap:12px;padding:10px 0"><span style="font-size:22px">🔑</span><div><b>열쇠는 한 번만</b><p class="small muted" style="margin-top:2px">무료 키를 넣으면 실제 AI가 답합니다. 체험 모드는 필요할 때만 설정에서 켜세요.</p></div></div>' +
        '</div>' +
        '<button class="btn primary block mt8" id="intro-go">시작하기</button>' +
        '<p class="xs muted center" style="margin-top:8px">설정에서 언제든 바꿀 수 있습니다</p>',
      onMount: function (sheet) {
        sheet.querySelector('#intro-go').addEventListener('click', function () { J.closeSheet(); });
      }
    });
  }

  /* 체험 모드 · 연결 안내 카드 (스튜디오 첫 화면) */
  function demoCard() {
    var host = $('st-empty');
    if (!host) return;
    var old = host.querySelector('#demo-card');
    if (old) old.remove();
    if (J.hasAnyKey()) return;
    var card = doc.createElement('div');
    card.id = 'demo-card';
    card.className = 'card';
    card.style.marginTop = '18px';
    if (J.demoActive()) {
      card.innerHTML = '<div class="row" style="gap:10px;align-items:flex-start">' +
        '<span style="font-size:20px">🎭</span><div class="grow"><div class="card-title">체험 모드가 켜져 있습니다</div>' +
        '<div class="card-sub">예시 답변으로 화면과 흐름을 보는 중입니다. 실제 AI가 답하게 하려면 무료 키를 넣으세요.</div></div></div>' +
        '<div class="row mt12"><button class="btn primary sm grow" id="dc-keys">🔑 무료 키 넣기</button>' +
        '<button class="btn ghost sm" id="dc-off">체험 모드 끄기</button></div>';
      host.insertBefore(card, host.firstChild);
      card.querySelector('#dc-keys').addEventListener('click', function () { app.go('settings'); J.openKeySetup(); });
      card.querySelector('#dc-off').addEventListener('click', function () {
        J.setTrial(false);
        card.remove();
        J.toast('체험 모드를 껐습니다');
      });
      return;
    }
    card.innerHTML = '<div class="row" style="gap:10px;align-items:flex-start">' +
      '<span style="font-size:20px">🔌</span><div class="grow"><div class="card-title">아직 AI가 연결되지 않았습니다</div>' +
      '<div class="card-sub">예시 답변을 대신 보여 드리지 않습니다. 무료 키를 넣거나, 필요할 때만 체험 모드를 켜세요.</div></div></div>' +
      '<div class="row mt12"><button class="btn primary sm grow" id="dc-keys">🔑 무료 키 넣기</button>' +
      '<button class="btn ghost sm" id="dc-trial">🎭 체험 모드</button></div>';
    host.insertBefore(card, host.firstChild);
    card.querySelector('#dc-keys').addEventListener('click', function () { app.go('settings'); J.openKeySetup(); });
    card.querySelector('#dc-trial').addEventListener('click', function () {
      J.setTrial(true);
      demoCard();
      J.toast('🎭 체험 모드를 켰습니다 — 예시 답변이 나옵니다');
    });
  }
  app.demoCard = demoCard;

  app.init = function () {
    app.applyTheme();
    app.applyFont();
    if (root.matchMedia) {
      var mq = root.matchMedia('(prefers-color-scheme: dark)');
      var onChange = function () { if (J.ST.settings.theme === 'auto') app.applyTheme(); };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }

    doc.querySelectorAll('#tabbar .tabbtn').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.dataset.nav === 'more') { app.moreSheet(); return; }
        if (b.dataset.tab === 'talk' && J.talk && J.talk.view === 'room' && app.tab === 'talk') {
          J.talk.closeRoom();
        }
        app.go(b.dataset.tab);
      });
    });
    doc.querySelectorAll('[data-goto]').forEach(function (b) {
      b.addEventListener('click', function () { app.go(b.dataset.goto); });
    });
    $('btn-theme').addEventListener('click', function () {
      var cur = doc.documentElement.getAttribute('data-theme');
      J.ST.settings.theme = cur === 'dark' ? 'light' : 'dark';
      J.saveSettings();
      app.applyTheme();
      if (J.settings) J.settings.render();
      J.toast(cur === 'dark' ? '라이트 모드' : '다크 모드');
    });
    $('btn-memory').addEventListener('click', function () { J.library.memorySheet(); });
    var badge = $('brand-state');
    if (badge) {
      badge.addEventListener('click', function () { J.settings.connectionSheet(); });
      badge.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); J.settings.connectionSheet(); }
      });
    }

    // 스크롤 그림자
    var onScroll = function () {
      $('topbar').classList.toggle('scrolled', root.scrollY > 6);
      var bar = $('aibar');
      if (bar) bar.classList.toggle('stuck', root.scrollY > 6);
    };
    root.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    root.addEventListener('resize', placeBar);

    // 429 한도 카운트다운 복원 (앱을 다시 열어도 이어서 셉니다)
    try { if (J.aiLoadLimits) J.aiLoadLimits(); } catch (e) {}

    // 모듈 초기화
    if (J.cat) J.cat.init();
    if (J.home) J.home.init();
    J.studio.init();
    J.dreamteam.init();
    J.talk.init();
    if (J.hub) J.hub.init();
    if (J.hermes) J.hermes.init();
    if (J.inspector) J.inspector.init();
    if (J.brain) J.brain.init();
    if (J.knowledge) J.knowledge.init();
    if (J.tasks) J.tasks.init();
    if (J.parts) J.parts.init();
    J.library.init();
    J.settings.init();
    if (J.aiBar) {
      J.aiBar.init();
      placeBar();
      requestAnimationFrame(placeBar);
      setTimeout(placeBar, 320);
      if (doc.fonts && doc.fonts.ready && doc.fonts.ready.then) doc.fonts.ready.then(placeBar).catch(function () {});
    }

    // 상태 표시
    app.refreshState();
    app.paintBadge();
    app.applyModules();
    demoCard();

    // 첫 진입 탭
    var h = (location.hash || '').replace('#', '');
    app.go(TABS.indexOf(h) !== -1 ? h : 'home');
    firstRun();

    // 서비스 워커 (앱 안에서는 캐시가 업데이트를 가리지 않게 건너뜀)
    var isApp = /JarvisOneApp\/|JarvisApp\//.test(navigator.userAgent || '');
    if (!isApp && 'serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }

    // 안드로이드 뒤로 가기
    root.__jvBack = function () {
      if (J.cat && J.cat.isOpen()) { J.cat.close(); return 1; }
      if (J._sheet) { J.closeSheet(); return 1; }
      if (J.talk && J.talk.view === 'room') { J.talk.closeRoom(); return 1; }
      if (app.tab === 'brain' && J.brain && J.brain.view === 'note') { J.brain.showView('notes'); return 1; }
      if (app.tab !== 'home') { app.go('home'); return 1; }
      return 0;
    };

    // 앱에서 온 공유 내용
    if (root.AndroidBridge && root.AndroidBridge.getPendingShare) {
      try {
        var raw = root.AndroidBridge.getPendingShare();
        if (raw && raw !== 'null' && raw !== '') root.__jvShare(raw);
      } catch (e) {}
    }

    // 외부 링크는 앱에서 브라우저로
    doc.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="http"]');
      if (!a) return;
      if (root.AndroidBridge && root.AndroidBridge.openExternal) {
        e.preventDefault();
        root.AndroidBridge.openExternal(a.href);
      }
    });
  };

  doc.addEventListener('DOMContentLoaded', function () {
    J.load();
    app.init();
  });

  if (typeof module !== 'undefined' && module.exports) module.exports = app;
})(typeof window !== 'undefined' ? window : globalThis);
