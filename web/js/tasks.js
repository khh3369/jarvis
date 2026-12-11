/* =========================================================
   알파 에이전트 — ⏰ 예약 태스크 (v1.6.3)
   · 제미나이 태스크 스타일: 정해진 시각에 '지식 도서관만' 업데이트합니다.
   · 웹/PWA: 앱이 열려 있을 때 20초마다 시각을 확인해 실행합니다.
   · APK   : WorkManager 로 앱을 닫아도 하루 1회 실제로 받아 옵니다.
             (결과는 기기 저장 → 앱을 열면 지식 도서관에 자동 반영)
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J;
  var doc = root.document;
  function $(id) { return doc.getElementById(id); }

  var LS = 'jarvisOne.tasks.v1';
  var WEEK = ['일', '월', '화', '수', '목', '금', '토'];

  var T = J.tasks = {
    st: null,
    timer: null,
    view: 'list',
    bridge: null
  };

  var ACTIONS = {
    'library-sync': { name: '📚 지식 도서관 업데이트', desc: 'AI 논문·시사·교과 1개념·강사 전략을 오늘 날짜로 받아 옵니다.' },
    'unit-review': { name: '🎒 교과 1일 1개념', desc: '오늘의 1개념을 골라 복습 카드로 남깁니다.' },
    'exam-check': { name: '🎯 시험 D-day 점검', desc: '중2 기말까지 남은 날과 오늘 볼 과목을 알려 줍니다.' },
    'custom': { name: '🤖 내가 정한 작업', desc: '연결된 AI에게 정해진 프롬프트를 보내 결과를 기록합니다.' }
  };

  function defaults() {
    return {
      ver: 1,
      tasks: [
        { id: 't-lib', title: '매일 아침 지식 도서관', time: '07:00', days: [], action: 'library-sync', enabled: true, prompt: '', lastRunAt: 0, lastKey: '', lastStatus: '', log: [] },
        { id: 't-unit', title: '교과 1일 1개념 복습', time: '07:10', days: [], action: 'unit-review', enabled: true, prompt: '', lastRunAt: 0, lastKey: '', lastStatus: '', log: [] },
        { id: 't-exam', title: '시험 D-day 점검', time: '18:00', days: [], action: 'exam-check', enabled: true, prompt: '', lastRunAt: 0, lastKey: '', lastStatus: '', log: [] }
      ],
      log: [],
      android: { scheduled: false, lastRunAt: 0, nextRunAt: 0, pending: 0 }
    };
  }
  function load() {
    var d = J.readJSON(LS, null);
    T.st = d && typeof d === 'object' ? d : defaults();
    if (!Array.isArray(T.st.tasks)) T.st.tasks = defaults().tasks;
    if (!Array.isArray(T.st.log)) T.st.log = [];
    if (!T.st.android) T.st.android = { scheduled: false };
    return T.st;
  }
  function save() { J.writeJSON(LS, T.st); }

  function todayKey() {
    var d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function nowHM() {
    var d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function dayIdx() { return new Date().getDay(); }

  function runsToday(t) {
    if (!t.days || !t.days.length) return true;
    return t.days.indexOf(dayIdx()) >= 0;
  }
  function due(t, hm) {
    if (!t.enabled) return false;
    if (!runsToday(t)) return false;
    var key = todayKey() + '@' + t.time;
    if (t.lastKey === key) return false;
    return hm >= t.time;
  }
  function daysText(t) {
    if (!t.days || !t.days.length) return '매일';
    return '매주 ' + t.days.map(function (d) { return WEEK[d]; }).join('·');
  }

  /* ---------------------------------------------- 실행 */
  function logAdd(entry) {
    T.st.log.unshift(entry);
    if (T.st.log.length > 60) T.st.log = T.st.log.slice(0, 60);
    save();
  }

  T.run = function (id, why) {
    load();
    var t = T.st.tasks.filter(function (x) { return x.id === id; })[0];
    if (!t) return Promise.resolve({ ok: false, note: '없는 작업' });
    var t0 = Date.now();
    function finish(ok, note) {
      t.lastRunAt = Date.now();
      t.lastKey = todayKey() + '@' + t.time;
      t.lastStatus = (ok ? 'ok: ' : 'fail: ') + J.clip(note || '', 60);
      t.log = t.log || [];
      t.log.unshift({ at: Date.now(), ok: ok, note: note || '', ms: Date.now() - t0, why: why || 'manual' });
      if (t.log.length > 12) t.log = t.log.slice(0, 12);
      logAdd({ at: Date.now(), task: t.title, ok: ok, note: note || '', why: why || 'manual', ms: Date.now() - t0 });
      save();
      if (J.app && J.app.tab === 'tasks') T.render();
      return { ok: ok, note: note };
    }
    if (t.action === 'library-sync') {
      if (!J.knowledge) return Promise.resolve(finish(false, '지식 도서관 모듈 없음'));
      return J.knowledge.sync({ silent: true }).then(function (r) {
        return finish(r && r.ok, '새 권 ' + ((r && r.added) || 0) + '개 · ' + (((r && r.route) || []).join(' · ') || '오프라인'));
      }, function (e) { return finish(false, (e && e.message) || '실패'); });
    }
    if (t.action === 'unit-review') {
      if (!J.knowledge) return Promise.resolve(finish(false, '지식 도서관 모듈 없음'));
      /* 지식 도서관이 오늘의 1개념을 갖고 있으면 그것을, 없으면 한 번 받아 옵니다. */
      var today = J.knowledge.today();
      J.knowledge.load();
      var todayEds = ['daily', 'middle', 'elem'].map(function (f) { return J.knowledge.get(f, today); }).filter(Boolean);
      if (!todayEds.length) {
        return J.knowledge.sync({ silent: true }).then(function () {
          J.knowledge.load();
          var e = J.knowledge.get('daily', today) || J.knowledge.get('middle', today);
          return finish(!!e, e ? ('오늘의 개념: ' + (e.subtitle || e.title)) : '개념을 만들지 못했습니다');
        }, function () { return finish(false, '오프라인'); });
      }
      var pick = todayEds[0];
      return Promise.resolve(finish(true, '오늘의 개념: ' + (pick.subtitle || pick.title)));
    }
    if (t.action === 'exam-check') {
      if (!J.knowledge) return Promise.resolve(finish(false, '지식 도서관 모듈 없음'));
      var e = null, keys = Object.keys(J.knowledge.st.editions);
      J.knowledge.st.editions && keys.forEach(function (k) {
        var x = J.knowledge.st.editions[k];
        if (x && x.exam && !e) e = x;
      });
      if (!e) return Promise.resolve(finish(true, '등록된 시험 일정이 없습니다'));
      var start = Date.parse(e.exam.period.split('~')[0].trim() + 'T00:00:00');
      var left = Math.ceil((start - Date.now()) / 864e5);
      var today = new Date();
      var subj = (e.exam.days || []).filter(function (d) { return d.date.slice(5) === (today.getMonth() + 1 + '-' + today.getDate()); })[0];
      return Promise.resolve(finish(true, (left > 0 ? 'D-' + left : left === 0 ? 'D-day' : '종료') + (subj ? ' · 오늘: ' + subj.subjects.join('·') : '')));
    }
    if (t.action === 'custom') {
      if (!J.ai || !J.ai.ready()) return Promise.resolve(finish(false, 'AI 열쇠가 없습니다'));
      return J.ai.ask({
        messages: [{ role: 'system', content: '한국어로 간결하게 답합니다.' }, { role: 'user', content: t.prompt || t.title }],
        maxTokens: 700, temperature: 0.4
      }).then(function (text) {
        t.lastResult = J.clip(text || '', 1200);
        return finish(true, '결과 ' + (t.lastResult || '').length + '자');
      }, function (e) { return finish(false, (e && e.message) || '실패'); });
    }
    return Promise.resolve(finish(false, '알 수 없는 작업'));
  };

  T.runAllDue = function () {
    load();
    var hm = nowHM();
    var list = T.st.tasks.filter(function (t) { return due(t, hm); });
    if (!list.length) return;
    list.reduce(function (p, t) {
      return p.then(function () { return T.run(t.id, 'auto'); });
    }, Promise.resolve()).then(function () {
      if (J.app && J.app.tab === 'tasks') T.render();
    });
  };

  T.startClock = function () {
    if (T.timer) clearInterval(T.timer);
    T.timer = setInterval(function () {
      if (doc.hidden) return;
      T.runAllDue();
    }, 20000);
    /* 앱을 열 때 한 번 — 이미 시각이 지난 작업을 따라잡습니다. */
    setTimeout(function () { T.runAllDue(); }, 1500);
  };

  /* ---------------------------------------------- 안드로이드 백그라운드 */
  function bridge() {
    try { return root.AndroidTasks || (root.AndroidBridge && root.AndroidBridge.scheduleTasks ? root.AndroidBridge : null); } catch (e) { return null; }
  }
  T.androidAvailable = function () { return !!(root.AndroidBridge && root.AndroidBridge.scheduleTasks); };

  T.applyAndroidSchedule = function () {
    load();
    if (!T.androidAvailable()) return false;
    var cfg = {
      tasks: T.st.tasks.filter(function (t) { return t.enabled && (t.action === 'library-sync' || t.action === 'custom'); })
        .map(function (t) { return { id: t.id, time: t.time, days: t.days || [], action: t.action, title: t.title }; }),
      autoDaily: J.knowledge ? !!J.knowledge.st.autoDaily : true
    };
    try {
      var r = root.AndroidBridge.scheduleTasks(JSON.stringify(cfg));
      T.st.android.scheduled = true;
      T.st.android.note = String(r || '');
      save();
      return true;
    } catch (e) { return false; }
  };

  T.pullAndroidResults = function () {
    if (!root.AndroidBridge || !root.AndroidBridge.consumeTaskResults) return 0;
    var n = 0;
    try {
      var raw = root.AndroidBridge.consumeTaskResults();
      if (!raw) return 0;
      var d = JSON.parse(raw);
      (d.editions || []).forEach(function (ed) {
        if (J.knowledge && ed && ed.field) {
          var r = J.knowledge.merge(ed);
          if (r === 'added' || r === 'replaced') n++;
        }
      });
      if (d.at) { T.st.android.lastRunAt = d.at; save(); }
      if (n) {
        J.knowledge.save();
        logAdd({ at: Date.now(), task: '백그라운드(WorkManager)', ok: true, note: '받아 온 권 ' + n + '개 반영', why: 'android' });
        if (J.app && J.app.tab === 'knowledge' && J.knowledge.render) J.knowledge.render();
      }
    } catch (e) {}
    return n;
  };

  T.setDailyLibrary = function (on) {
    load();
    var t = T.st.tasks.filter(function (x) { return x.id === 't-lib'; })[0];
    if (t) { t.enabled = !!on; save(); }
    T.applyAndroidSchedule();
  };

  /* ---------------------------------------------- 태스크 추가/편집 */
  T.editSheet = function (id) {
    load();
    var t = id ? T.st.tasks.filter(function (x) { return x.id === id; })[0] : null;
    var isNew = !t;
    t = t || { id: J.uid('task'), title: '', time: '07:00', days: [], action: 'library-sync', enabled: true, prompt: '' };
    var dayChips = WEEK.map(function (w, i) {
      return '<button class="chip sm' + ((t.days || []).indexOf(i) >= 0 ? ' on' : '') + '" data-td="' + i + '">' + w + '</button>';
    }).join('');
    J.sheet({
      title: isNew ? '⏰ 새 예약 태스크' : '⏰ 태스크 편집',
      body:
        '<label class="xs muted" for="tk-title">이름</label>'
        + '<input id="tk-title" value="' + J.esc(t.title) + '" placeholder="예: 아침 지식 업데이트" style="width:100%;padding:10px;border-radius:12px;border:1px solid var(--line-2);background:var(--surface-2)">'
        + '<label class="xs muted mt8" for="tk-time">시각</label>'
        + '<input id="tk-time" type="time" value="' + J.esc(t.time) + '" style="width:100%;padding:10px;border-radius:12px;border:1px solid var(--line-2);background:var(--surface-2)">'
        + '<p class="xs muted mt8">요일 (선택 없으면 매일)</p><div class="chips" id="tk-days">' + dayChips + '</div>'
        + '<label class="xs muted" for="tk-action">할 일</label>'
        + '<select id="tk-action" style="width:100%;padding:10px;border-radius:12px;border:1px solid var(--line-2);background:var(--surface-2)">'
        + Object.keys(ACTIONS).map(function (k) {
          return '<option value="' + k + '"' + (t.action === k ? ' selected' : '') + '>' + ACTIONS[k].name + '</option>';
        }).join('') + '</select>'
        + '<div id="tk-prompt-wrap"' + (t.action === 'custom' ? '' : ' hidden') + '><label class="xs muted mt8" for="tk-prompt">프롬프트</label>'
        + '<textarea id="tk-prompt" rows="3" style="width:100%;padding:10px;border-radius:12px;border:1px solid var(--line-2);background:var(--surface-2)">' + J.esc(t.prompt || '') + '</textarea></div>'
        + '<div class="row mt12" style="gap:8px"><button class="btn primary grow" id="tk-save">저장</button>'
        + (isNew ? '' : '<button class="btn ghost" id="tk-del">삭제</button>') + '</div>'
        + '<p class="xs muted mt8">' + (T.androidAvailable() ? 'APK에서는 앱을 닫아도 WorkManager가 하루 1회 실제로 받아 옵니다.' : '웹에서는 앱이 열려 있을 때 실행됩니다. APK에서는 앱을 닫아도 백그라운드로 실행됩니다.') + '</p>',
      onMount: function (s) {
        var days = (t.days || []).slice();
        s.querySelectorAll('[data-td]').forEach(function (b) {
          b.addEventListener('click', function () {
            var i = +b.dataset.td;
            var k = days.indexOf(i);
            if (k >= 0) days.splice(k, 1); else days.push(i);
            b.classList.toggle('on');
          });
        });
        var sel = s.querySelector('#tk-action');
        sel.addEventListener('change', function () {
          s.querySelector('#tk-prompt-wrap').hidden = sel.value !== 'custom';
        });
        s.querySelector('#tk-save').addEventListener('click', function () {
          var nt = {
            id: t.id,
            title: s.querySelector('#tk-title').value.trim() || ACTIONS[sel.value].name,
            time: s.querySelector('#tk-time').value || '07:00',
            days: days.sort(),
            action: sel.value,
            prompt: s.querySelector('#tk-prompt').value.trim(),
            enabled: true,
            lastRunAt: t.lastRunAt || 0,
            lastKey: t.lastKey || '',
            lastStatus: t.lastStatus || '',
            log: t.log || []
          };
          if (isNew) T.st.tasks.push(nt);
          else T.st.tasks = T.st.tasks.map(function (x) { return x.id === nt.id ? nt : x; });
          save();
          T.applyAndroidSchedule();
          J.closeSheet();
          J.toast('저장했습니다');
          T.render();
        });
        var del = s.querySelector('#tk-del');
        if (del) del.addEventListener('click', function () {
          T.st.tasks = T.st.tasks.filter(function (x) { return x.id !== t.id; });
          save();
          T.applyAndroidSchedule();
          J.closeSheet();
          J.toast('삭제했습니다');
          T.render();
        });
      }
    });
  };

  /* ---------------------------------------------- 화면 */
  T.render = function () {
    var host = $('tk-body');
    if (!host) return;
    load();
    var hm = nowHM();
    var next = null;
    T.st.tasks.forEach(function (t) {
      if (!t.enabled) return;
      var key = todayKey() + '@' + t.time;
      if (t.lastKey === key) return;
      if (!next || t.time < next.time) next = t;
    });
    var head = $('tk-status');
    if (head) {
      head.innerHTML = '<div class="kn-stat">'
        + '<span class="kn-badge body">본체 v' + J.esc(J.VERSION || '') + '</span>'
        + '<span class="kn-badge lib' + (T.androidAvailable() ? ' ok' : '') + '">' + (T.androidAvailable() ? '📱 백그라운드 WorkManager 연결' : '🌐 웹 스케줄러') + '</span>'
        + '</div>'
        + '<p class="kn-stat-sub">지금 ' + hm + ' · '
        + (next ? ('다음 실행 <b>' + next.time + '</b> (' + J.esc(next.title) + ')') : '오늘 예정된 작업이 모두 끝났습니다')
        + ' · 마지막 ' + (T.st.log[0] ? J.fmtWhen(T.st.log[0].at) : '없음') + '</p>';
    }
    var list = T.st.tasks.map(function (t) {
      var a = ACTIONS[t.action] || { name: t.action, desc: '' };
      return '<div class="tk-card' + (t.enabled ? '' : ' off') + '">'
        + '<div class="row" style="justify-content:space-between;align-items:flex-start;gap:8px">'
        + '<div><b>' + J.esc(t.title) + '</b><p class="xs muted" style="margin:2px 0 0">' + J.esc(a.name) + ' · ' + J.esc(t.time) + ' · ' + daysText(t) + '</p></div>'
        + '<button class="tk-sw' + (t.enabled ? ' on' : '') + '" data-tk-toggle="' + t.id + '" aria-label="켜기/끄기">' + (t.enabled ? 'ON' : 'OFF') + '</button>'
        + '</div>'
        + '<p class="tk-desc">' + J.esc(a.desc) + '</p>'
        + (t.lastStatus ? '<p class="xs ' + (t.lastStatus.indexOf('ok') === 0 ? 'ok' : 'warn') + '">' + J.esc(t.lastStatus) + ' · ' + J.fmtWhen(t.lastRunAt) + '</p>' : '')
        + '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">'
        + '<button class="btn soft sm" data-tk-run="' + t.id + '">▶ 지금 실행</button>'
        + '<button class="btn ghost sm" data-tk-edit="' + t.id + '">편집</button>'
        + '</div></div>';
    }).join('');
    var logs = (T.st.log || []).slice(0, 8).map(function (l) {
      return '<div class="tk-log"><span class="' + (l.ok ? 'ok' : 'warn') + '">' + (l.ok ? '✓' : '✕') + '</span>'
        + '<span class="tk-log-t">' + J.fmtWhen(l.at) + '</span>'
        + '<span class="tk-log-n">' + J.esc(l.note || '') + '</span></div>';
    }).join('') || '<p class="xs muted">아직 실행 기록이 없습니다.</p>';
    host.innerHTML =
      '<div class="tk-list">' + list + '</div>'
      + '<div class="row mt12" style="gap:8px"><button class="btn primary grow" id="tk-add">＋ 새 예약 태스크</button>'
      + '<button class="btn ghost" id="tk-sync-now">📚 지금 지식 업데이트</button></div>'
      + '<div class="kn-sec"><h4>실행 기록</h4>' + logs + '</div>'
      + '<p class="kn-limits">웹에서는 앱이 열려 있을 때 20초마다 시각을 확인합니다. APK에서는 WorkManager가 앱을 닫아도 하루 1회 arXiv·뉴스를 실제로 받아 와 알림으로 알려 주고, 앱을 열면 지식 도서관에 자동 반영합니다.</p>';
    $('tk-add').addEventListener('click', function () { T.editSheet(''); });
    $('tk-sync-now').addEventListener('click', function () { if (J.knowledge) J.knowledge.syncNow(); });
    host.querySelectorAll('[data-tk-run]').forEach(function (b) {
      b.addEventListener('click', function () {
        b.disabled = true; b.textContent = '실행 중…';
        T.run(b.dataset.tkRun, 'manual').then(function (r) {
          J.toast(r.ok ? '✓ ' + (r.note || '완료') : '✕ ' + (r.note || '실패'));
          T.render();
        });
      });
    });
    host.querySelectorAll('[data-tk-toggle]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.dataset.tkToggle;
        T.st.tasks = T.st.tasks.map(function (x) { if (x.id === id) x.enabled = !x.enabled; return x; });
        save(); T.applyAndroidSchedule(); T.render();
      });
    });
    host.querySelectorAll('[data-tk-edit]').forEach(function (b) {
      b.addEventListener('click', function () { T.editSheet(b.dataset.tkEdit); });
    });
  };

  T.init = function () {
    load();
    T.startClock();
    T.pullAndroidResults();
    T.applyAndroidSchedule();
    T.render();
  };
})(typeof window !== 'undefined' ? window : globalThis);
