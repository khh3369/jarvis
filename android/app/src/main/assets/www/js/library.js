/* =========================================================
   알파 에이전트 — 기록 · 기억함
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J;
  var doc = root.document;
  function $(id) { return doc.getElementById(id); }

  var L = { filter: 'all', query: '' };
  J.library = L;

  var KIND = {
    jarvis: { emoji: '⚡', label: '알파' },
    dreamteam: { emoji: '🚀', label: '드림팀' },
    talk: { emoji: '💬', label: 'AI TALK' },
    call: { emoji: '☎️', label: '전화' },
    watch: { emoji: '⌚', label: '워치' }
  };

  function records() {
    var q = L.query.trim().toLowerCase();
    return J.ST.history.filter(function (r) {
      if (L.filter !== 'all' && r.kind !== L.filter) return false;
      if (!q) return true;
      return (r.title + ' ' + (r.summary || '')).toLowerCase().indexOf(q) !== -1;
    });
  }

  function render() {
    renderBadge();
    renderReminders();
    var host = $('lib-list');
    if (!host) return;
    var list = records();
    if (!list.length) {
      host.innerHTML = '<div class="room-empty"><div class="big">🗂️</div><b>아직 기록이 없습니다</b><br><span class="xs">스튜디오에서 한 번만 물어보세요.</span></div>';
      return;
    }
    host.innerHTML = list.map(function (r) {
      var k = KIND[r.kind] || KIND.jarvis;
      return '<button class="rec" data-rec="' + r.id + '">' +
        '<div class="rico">' + k.emoji + '</div>' +
        '<div class="rt"><b>' + J.esc(r.title) + '</b>' +
        '<p>' + J.esc(J.plain(r.summary || '')) + '</p>' +
        '<div class="rmeta"><span class="tag">' + k.label + '</span><span>' + J.fmtDay(r.at) + ' ' + J.fmtTime(r.at) + '</span></div></div>' +
        '<span class="go">›</span></button>';
    }).join('');
    host.querySelectorAll('[data-rec]').forEach(function (b) {
      b.addEventListener('click', function () { open(b.dataset.rec); });
    });
  }
  L.render = render;

  function open(id) {
    var r = J.ST.history.filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    if (r.kind === 'jarvis') {
      var s = J.ST.chat.sessions.filter(function (x) { return x.id === r.refId; })[0];
      if (s) {
        J.ST.chat.currentId = s.id;
        J.saveChat();
        J.app.go('studio');
        J.studio.render();
        J.toast('대화를 이어갑니다');
        return;
      }
      showSummary(r);
      return;
    }
    if (r.kind === 'talk') {
      var room = J.talk.roomById(r.refId);
      if (room) { J.app.go('talk'); J.talk.openRoom(room.id); return; }
      showSummary(r);
      return;
    }
    // 드림팀
    showSummary(r, true);
  }

  function showSummary(r, isDt) {
    J.sheet({
      title: r.title,
      body: '<div class="bubble" style="display:block">' + J.md(r.summary || '내용이 없습니다') + '</div>' +
        '<div class="row mt12"><button class="btn primary grow" id="sm-copy">복사</button>' +
        '<button class="btn ghost" id="sm-save">저장</button>' +
        (isDt ? '<button class="btn ghost" id="sm-again">이 주제로 다시</button>' : '') + '</div>',
      onMount: function (sheet) {
        sheet.querySelector('#sm-copy').addEventListener('click', function () { J.copy(r.summary); });
        sheet.querySelector('#sm-save').addEventListener('click', function () { J.download('record-' + Date.now() + '.md', r.summary, 'text/markdown'); });
        var again = sheet.querySelector('#sm-again');
        if (again) again.addEventListener('click', function () {
          J.closeSheet();
          J.app.go('dreamteam');
          $('dt-topic').value = r.title;
          J.dreamteam.topic = r.title;
          J.dreamteam.start(r.title, {});
        });
      }
    });
  }

  /* ------------------------------------------------ 기억 알람 */
  function renderReminders() {
    var host = $('lib-reminders');
    if (!host) return;
    var due = J.dueReminders();
    var all = J.openReminders();
    if (!all.length) { host.innerHTML = ''; return; }
    var head = '<div class="sec-head" style="margin-top:12px"><h3>기억할 것</h3><span>' + all.length + '개</span></div>';
    var items = all.slice(0, 6).map(function (r) {
      var late = r.dueAt && r.dueAt < Date.now();
      return '<div class="reminder" data-rem="' + r.id + '">' +
        '<span class="em">' + (late ? '⏰' : '🧠') + '</span>' +
        '<div class="rt"><b>' + J.esc(r.text) + '</b><span>' + (late ? '알림 시간이 지났습니다' : '챙길 일') + '</span></div>' +
        '<button class="btn soft sm" data-done="' + r.id + '">완료</button></div>';
    }).join('');
    host.innerHTML = head + items +
      '<div class="wrap" style="margin-top:4px"><div class="search" style="margin:0"><input id="rem-add" placeholder="기억할 일 추가 (예: 12월 20일 보험료)" enterkeyhint="done"><button class="btn soft sm" id="rem-add-btn">추가</button></div></div>';
    host.querySelectorAll('[data-done]').forEach(function (b) {
      b.addEventListener('click', function () {
        J.completeReminder(b.dataset.done);
        render();
        J.toast('완료했습니다');
      });
    });
    var inp = host.querySelector('#rem-add');
    var add = function () {
      if (!inp.value.trim()) return;
      J.addReminder(inp.value.trim(), 0);
      inp.value = '';
      render();
      J.toast('기억함에 추가했습니다');
    };
    host.querySelector('#rem-add-btn').addEventListener('click', add);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') add(); });
    void due;
  }

  function renderBadge() {
    var n = J.openReminders().length;
    var dot = $('memory-dot');
    if (dot) {
      dot.textContent = n > 9 ? '9+' : String(n);
      dot.classList.toggle('hidden', n === 0);
    }
    if (J.app) J.app.paintBadge();
  }
  L.renderBadge = renderBadge;

  function memorySheet() {
    var all = J.openReminders();
    J.sheet({
      title: '기억 알람',
      body: (all.length ? all.map(function (r) {
        return '<div class="reminder" style="margin:8px 0"><span class="em">🧠</span><div class="rt"><b>' + J.esc(r.text) + '</b>' +
          '<span>' + J.fmtWhen(r.at) + '</span></div><button class="btn soft sm" data-mdone="' + r.id + '">완료</button></div>';
      }).join('') : '<p class="muted small center" style="padding:24px 0">기억할 것이 없습니다.<br>대화에서 “기억해”라고 하거나 기록 화면에서 추가하세요.</p>') +
        '<div class="search" style="margin-top:12px"><input id="mem-add" placeholder="기억할 일 추가" enterkeyhint="done"><button class="btn soft sm" id="mem-add-btn">추가</button></div>',
      onMount: function (sheet) {
        sheet.querySelectorAll('[data-mdone]').forEach(function (b) {
          b.addEventListener('click', function () {
            J.completeReminder(b.dataset.mdone);
            renderBadge();
            J.closeSheet();
            render();
            J.toast('완료했습니다');
          });
        });
        var inp = sheet.querySelector('#mem-add');
        sheet.querySelector('#mem-add-btn').addEventListener('click', function () {
          if (!inp.value.trim()) return;
          J.addReminder(inp.value.trim(), 0);
          J.closeSheet();
          renderBadge();
          render();
          J.toast('추가했습니다');
        });
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { sheet.querySelector('#mem-add-btn').click(); } });
      }
    });
  }
  L.memorySheet = memorySheet;

  L.init = function () {
    var s = $('lib-search');
    if (s) s.addEventListener('input', function () { L.query = s.value; render(); });
    doc.querySelectorAll('#lib-filters [data-filter]').forEach(function (b) {
      b.addEventListener('click', function () {
        L.filter = b.dataset.filter;
        doc.querySelectorAll('#lib-filters [data-filter]').forEach(function (x) { x.classList.toggle('on', x === b); });
        render();
      });
    });
    render();
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = L;
})(typeof window !== 'undefined' ? window : globalThis);
