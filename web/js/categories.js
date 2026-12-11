/* =========================================================
   알파 에이전트 — 카테고리 서랍 (v1.6.4)
   홈에는 알파 마크 · 대화창 · 연결 도구 · 카테고리만 둡니다.
   지식 도서관·AI TALK·드림팀 같은 화면과 그 안의 데이터는
   카테고리를 누르거나 대화로 부를 때만 전면 서랍으로 열립니다.
   닫기(✕)·뒤로가기·Esc 어느 쪽이든 즉시 깨끗한 홈으로 돌아옵니다.
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J = root.J || {};
  var doc = root.document;
  function $(id) { return doc && doc.getElementById(id); }

  var CATS = {
    knowledge: { name: '지식 도서관', emoji: '📚' },
    talk: { name: 'AI TALK', emoji: '💬' },
    dreamteam: { name: '드림팀', emoji: '🚀' },
    studio: { name: '스튜디오', emoji: '✨' },
    tasks: { name: '예약 태스크', emoji: '⏰' },
    brain: { name: '두뇌', emoji: '🧠' },
    hub: { name: '자동화', emoji: '🤖' },
    hermes: { name: '자율 엔진', emoji: '⚡' },
    inspector: { name: '앱 분해', emoji: '🔍' },
    library: { name: '기록', emoji: '🗂️' },
    settings: { name: '설정', emoji: '⚙️' }
  };

  var cur = null;          /* 지금 열린 카테고리 id */
  var holder = null;       /* 화면이 있던 자리를 기억하는 표식 */
  var moving = false;      /* 서랍이 스스로 이동하는 중 (app.go 재진입 방지) */
  var savedScroll = 0;

  var C = J.cat = {};

  C.info = function (id) { return CATS[id] || null; };
  C.current = function () { return cur; };
  C.isOpen = function () { return !!cur; };
  C.moving = function () { return moving; };
  C.list = function () {
    return Object.keys(CATS).filter(function (id) {
      try { return !J.modules || !J.ST || J.modules.isOn(id); } catch (e) { return true; }
    });
  };

  /* 화면 하나를 서랍으로 옮겨 열기 */
  C.open = function (id, opts) {
    opts = opts || {};
    if (!doc || !CATS[id]) return false;
    var lay = $('catlay'), body = $('catlay-body');
    var sec = doc.getElementById('screen-' + id);
    if (!lay || !body || !sec) return false;
    if (cur === id) { applyOptions(id, opts); return true; }
    if (cur) C.close(true, true);

    savedScroll = root.scrollY || doc.documentElement.scrollTop || 0;

    /* 모듈이 자기 화면을 그리도록 한 번 정상 이동시킵니다 */
    moving = true;
    try { if (J.app && J.app.go) J.app.go(id, { keepScroll: true }); } catch (e) {}
    moving = false;

    holder = doc.createElement('span');
    holder.className = 'cat-anchor';
    holder.hidden = true;
    sec.parentNode.insertBefore(holder, sec);
    body.innerHTML = '';
    body.appendChild(sec);
    sec.hidden = false;
    sec.classList.add('in-drawer');

    var meta = CATS[id];
    var title = $('catlay-title');
    if (title) title.innerHTML = '<span aria-hidden="true">' + meta.emoji + '</span> ' + J.esc(meta.name);

    cur = id;
    applyOptions(id, opts);

    lay.hidden = false;
    lay.setAttribute('aria-hidden', 'false');
    doc.body.classList.add('cat-open');
    requestAnimationFrame(function () {
      lay.classList.add('show');
      body.scrollTop = 0;
      /* 닫기 버튼에 테두리가 남지 않도록 자동 초점은 두지 않습니다 (Esc·뒤로가기·✕ 모두 동작) */
    });
    try { root.history.pushState({ cat: id }, '', '#' + id); } catch (e) {}
    try { if (J.haptic) J.haptic(6); } catch (e) {}
    return true;
  };

  /* 대화로 부를 때 — 검색어·서가를 그대로 넘깁니다 */
  /* 대화에 담긴 말을 서가로 옮깁니다 — 학년·분야가 보이면 그 서가를, 아니면 검색어로 */
  var FIELD_HINTS = [
    [/(중[123]|중등|중학교)/, 'middle'],
    [/(고[123]|고등|고등학교)/, 'high'],
    [/(초[1-6]|초등|초등학교)/, 'elem'],
    [/(논문|arxiv|ai\s*페이퍼)/, 'ai-papers'],
    [/(시사|뉴스|상식)/, 'current-affairs'],
    [/(전공|대학|원서)/, 'university'],
    [/(강사|1타)/, 'instructors'],
    [/(오늘의\s*복습|복습)/, '']
  ];

  function applyOptions(id, opts) {
    if (id === 'knowledge' && J.knowledge) {
      /* 칩으로 열면 전체 서가, 대화로 부르면 그 말이 가리키는 서가나 검색어로 */
      var q = opts.q ? String(opts.q) : '';
      var field = opts.field || '';
      if (q && !field) {
        for (var i = 0; i < FIELD_HINTS.length; i++) {
          if (FIELD_HINTS[i][0].test(q)) { field = FIELD_HINTS[i][1]; q = ''; break; }
        }
      }
      J.knowledge.q = q;
      J.knowledge.field = field;
      J.knowledge.date = '';
      J.knowledge.open = '';
      var qi = $('kn-q');
      if (qi) qi.value = q;
      try { J.knowledge.render(); } catch (e) {}
    }
    if (opts.tab && J.talk && id === 'talk' && J.talk.openTab) {
      try { J.talk.openTab(opts.tab); } catch (e) {}
    }
  }

  /* 닫기 — 화면을 원래 자리로 돌려놓고 홈으로 */
  C.close = function (instant, noNav) {
    if (!doc || !cur) return false;
    var id = cur, lay = $('catlay'), body = $('catlay-body');
    var sec = doc.getElementById('screen-' + id);
    cur = null;
    if (sec && holder && holder.parentNode) {
      holder.parentNode.insertBefore(sec, holder);
      sec.classList.remove('in-drawer');
    }
    if (holder && holder.parentNode) holder.parentNode.removeChild(holder);
    holder = null;
    doc.body.classList.remove('cat-open');

    if (!noNav && J.app && J.app.go) {
      moving = true;
      try { J.app.go('home', { keepScroll: true }); } catch (e) {}
      moving = false;
    }
    if (J.home && J.home.render) { try { J.home.render(); } catch (e) {} }

    var finish = function () {
      if (cur) return;
      if (lay) { lay.hidden = true; lay.classList.remove('show'); lay.setAttribute('aria-hidden', 'true'); }
      if (body) body.innerHTML = '';
      try { root.scrollTo({ top: savedScroll || 0, behavior: 'auto' }); } catch (e) {}
    };
    if (lay) { lay.classList.remove('show'); lay.setAttribute('aria-hidden', 'true'); }
    if (instant) finish();
    else root.setTimeout(finish, 240);
    return true;
  };

  C.toggle = function (id, opts) {
    if (cur === id) return C.close();
    return C.open(id, opts);
  };

  /* ---------------------------------------------- 초기화 */
  C.init = function () {
    if (!doc) return;
    var lay = $('catlay');
    if (!lay) return;
    var x = $('catlay-close');
    if (x) x.addEventListener('click', function () { C.close(); });
    lay.addEventListener('click', function (e) {
      /* 서랍 바깥(위쪽 빈 곳)을 눌러도 닫힙니다 */
      if (e.target === lay) C.close();
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && cur) { e.preventDefault(); C.close(); }
    });
    root.addEventListener('popstate', function () { if (cur) C.close(true); });
  };
})(typeof window !== 'undefined' ? window : globalThis);
