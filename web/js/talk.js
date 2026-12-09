/* =========================================================
   JARVIS ONE — AI TALK (단톡방 · 교차 검증 · 앱 제작)
   카톡 스타일 대화 → 3단계 토론 → 4단계 코드 → 시뮬레이션
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J;
  var doc = root.document;
  function $(id) { return doc.getElementById(id); }

  var T = {
    activeId: '',
    running: false,
    view: 'list',      // list | room
    abort: null
  };
  J.talk = T;

  function rooms() { return J.ST.rooms; }
  function roomById(id) { return rooms().filter(function (r) { return r.id === id; })[0]; }
  T.roomById = roomById;

  function activeRoom() { return roomById(T.activeId); }

  /* ------------------------------------------------ 목록 */
  function renderList() {
    var host = $('talk-rooms');
    if (!host) return;
    var list = rooms().filter(function (r) {
      if (!T.filter || T.filter === 'all') return true;
      if (T.filter === 'build') return r.kind === 'build';
      if (T.filter === 'reverse') return !!r.reverse;
      return r.kind !== 'build' && !r.reverse;
    });
    if (!list.length) {
      host.innerHTML = '<div class="room-empty"><div class="big">💬</div>' +
        '<b>아직 대화방이 없습니다</b><br><span class="xs">아래 버튼을 눌러 바로 시작하세요.</span></div>';
      return;
    }
    host.innerHTML = list.map(function (r) {
      var last = r.messages[r.messages.length - 1] || {};
      var faces = r.participants.slice(0, 4).map(function (id) {
        var a = J.talkAI(id);
        return J.avatarOf(a, { size: 'xs', title: a.name });
      }).join('');
      var preview = last.text ? J.clip(J.plain(last.text), 60) : (last.type === 'build' ? '앱 제작 결과' : '새 대화방');
      return '<button class="room" data-room="' + r.id + '">' +
        '<div class="face" style="background:linear-gradient(145deg,#0E4630,#10A37F);color:#fff">' + (r.kind === 'build' ? '🛠️' : r.reverse ? '🔍' : '💬') + '</div>' +
        '<div class="rm"><b>' + J.esc(r.title) + '</b><p>' + J.esc(preview) + '</p>' +
        '<div class="faces-line">' + faces + '</div></div>' +
        '<div class="rmeta"><time>' + J.fmtWhen(r.at) + '</time>' +
        (r.unread ? '<span class="unread">' + (r.unread > 99 ? '99+' : r.unread) + '</span>' : '') + '</div>' +
        '</button>';
    }).join('');
    host.querySelectorAll('[data-room]').forEach(function (b) {
      b.addEventListener('click', function () { openRoom(b.dataset.room); });
    });
  }
  T.renderList = renderList;

  function totalUnread() {
    return rooms().reduce(function (n, r) { return n + (r.unread || 0); }, 0);
  }
  T.totalUnread = totalUnread;

  /* ------------------------------------------------ 방 열기 */
  function openRoom(id) {
    var r = roomById(id);
    if (!r) return;
    T.activeId = id;
    T.view = 'room';
    r.unread = 0;
    J.saveRooms();
    $('talk-listview').classList.add('hidden');
    $('talk-roomview').classList.remove('hidden');
    $('talk-title').textContent = r.title;
    $('talk-sub').textContent = r.participants.map(function (p) { return J.talkAI(p).name; }).join(' · ');
    $('talk-faces').innerHTML = r.participants.map(function (p) {
      var a = J.talkAI(p);
      return J.avatarOf(a, { size: 'xs', title: a.name });
    }).join('');
    $('talk-roomview').classList.toggle('kakao', !!J.ST.settings.kakao);
    renderStream();
    if (J.app) J.app.paintTab('talk');
    renderList();
    setTimeout(function () { scrollBottom(); }, 30);
  }
  T.openRoom = openRoom;

  function closeRoom() {
    T.view = 'list';
    T.activeId = '';
    $('talk-roomview').classList.add('hidden');
    $('talk-listview').classList.remove('hidden');
    renderList();
  }
  T.closeRoom = closeRoom;

  function scrollBottom() {
    if (T.activeId && T.view !== 'room') return;
    requestAnimationFrame(function () {
      var h = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
      window.scrollTo({ top: h, behavior: 'smooth' });
    });
  }

  /* ------------------------------------------------ 메시지 렌더 */
  function msgNode(m, r) {
    var el = doc.createElement('div');
    m.id = m.id || J.uid('t');
    el.dataset.mid = m.id;
    if (m.type === 'nokey') {
      el.className = 'tmsg sys';
      el.style.width = '100%';
      el.innerHTML = '<div style="width:100%">' + J.nokeyCard() + '</div>';
      J.bindNokeyCard(el, {
        onTrial: function () { if (T.retry) T.retry(); },
        onKeys: function () { J.openKeySetup(); }
      });
      return el;
    }
    if (m.type === 'sys') {
      el.className = 'tmsg sys';
      el.innerHTML = '<div class="tb"><div class="tbub">' + J.esc(m.text) + '</div></div>';
      return el;
    }
    if (m.type === 'intent') {
      el.className = 'tmsg sys';
      el.style.width = '100%';
      el.innerHTML = '<div style="width:100%">' + J.intent.card(m.intent, { inline: true }) + '</div>';
      var eb = el.querySelector('[data-intent-edit]');
      if (eb) eb.addEventListener('click', function () {
        J.intent.editSheet(m.intent, function (n) {
          m.intent = n;
          r.intent = n;
          r.topic = n.goal;
          J.saveRooms();
          renderStream();
          J.toast('의도를 반영했습니다');
        });
      });
      return el;
    }
    if (m.type === 'tools') {
      el.className = 'tmsg sys';
      el.style.width = '100%';
      el.innerHTML = '<div style="width:100%">' + (m.html || '<div class="tools-status">🔎 GitHub에서 도구를 찾는 중…</div>') + '</div>';
      J.tools.bindCards(el);
      el.querySelectorAll('[data-actate]').forEach(function (b) {
        b.addEventListener('click', function () {
          var repo = (m.list || [])[+b.dataset.tool];
          if (!repo) return;
          r.pickedTool = repo;
          J.saveRooms();
          J.toast(repo.name + ' 구조를 반영합니다');
        });
      });
      return el;
    }
    if (m.type === 'build') {
      el.className = 'tmsg sys';
      el.innerHTML = '<div class="cbuild" style="width:100%"></div>';
      el.firstChild.appendChild(buildCard(m, r));
      return el;
    }
    if (m.type === 'user') {
      el.className = 'tmsg me';
      el.innerHTML = '<div class="tb"><div class="tn"><span class="role">나</span></div>' +
        (m.images && m.images.length ? '<div class="attachments" style="justify-content:flex-end">' + m.images.map(function (s) {
          return '<div class="att" style="padding:4px"><img src="' + s + '" style="width:90px;height:90px;border-radius:10px;object-fit:cover" alt="첨부"></div>';
        }).join('') + '</div>' : '') +
        '<div class="tbub">' + J.esc(m.text).replace(/\n/g, '<br>') + '</div>' +
        '<div class="tools"><span class="mini-btn" style="font-size:11px">' + J.fmtTime(m.at) + '</span></div></div>';
      return el;
    }
    // AI
    if (m.nokeyCard) {
      el.className = 'tmsg sys';
      el.style.width = '100%';
      el.innerHTML = '<div style="width:100%">' + J.nokeyCard() + '</div>';
      J.bindNokeyCard(el, { onTrial: function () { if (T.retry) T.retry(); } });
      return el;
    }
    var ai = J.talkAI(m.who);
    el.className = 'tmsg' + (m.stage === 'chat' ? ' chat-turn' : '');
    el.innerHTML = J.avatarOf(ai, { cls: 'av', title: ai.name }) +
      '<div class="tb"><div class="tn"><b>' + J.esc(ai.name) + '</b>' +
      (ai.frame ? '<span class="frame-tag">' + J.esc(ai.frame.name) + '</span>' : '') +
      '<span class="role">' + J.esc(m.role || ai.role) + '</span></div>' +
      '<div class="tbub">' + (m.text ? J.md(m.text) : '<span class="typing"><i></i><i></i><i></i></span>') + '</div>' +
      (m.agents && m.agents.length ? '<div class="agent-report"><b>산하 에이전트 보고</b>' + m.agents.map(function (a) {
        return '<div class="ar"><span class="em">·</span><span>' + J.esc(a) + '</span></div>';
      }).join('') + '</div>' : '') +
      (m.streaming ? '' : '<div class="tools">' +
        '<button class="mini-btn" data-tm="copy">복사</button>' +
        '<button class="mini-btn" data-tm="speak">읽기</button>' +
        '<button class="mini-btn" data-tm="remind">기억</button></div>') +
      '</div>';
    return el;
  }

  function renderStream() {
    var r = activeRoom();
    var host = $('talk-stream');
    if (!r || !host) return;
    host.innerHTML = '';
    r.messages.forEach(function (m) { host.appendChild(msgNode(m, r)); });
    host.querySelectorAll('[data-tm]').forEach(function (b) {
      var mid = b.closest('[data-mid]').dataset.mid;
      b.addEventListener('click', function () {
        var m = r.messages.filter(function (x) { return x.id === mid; })[0];
        if (!m) return;
        if (b.dataset.tm === 'copy') J.copy(m.text);
        if (b.dataset.tm === 'speak') J.studio && J.studio.speak(m.text);
        if (b.dataset.tm === 'remind') { J.addReminder(J.clip(J.plain(m.text), 60), 0); J.toast('기억함에 넣었습니다'); J.library && J.library.renderBadge(); }
      });
    });
  }
  T.renderStream = renderStream;

  function appendMsg(r, m) {
    m.id = m.id || J.uid('t');
    m.at = m.at || Date.now();
    r.messages.push(m);
    r.at = m.at;
    if (m.type !== 'user' && m.type !== 'sys' && T.activeId !== r.id) r.unread = (r.unread || 0) + 1;
    J.saveRooms();
    if (T.activeId === r.id) {
      var host = $('talk-stream');
      host.appendChild(msgNode(m, r));
      if (T.activeId === r.id) r.unread = 0;
      scrollBottom();
    }
    renderList();
    if (J.app) J.app.paintBadge();
    return m;
  }

  function updateMsg(r, m) {
    var el = $('talk-stream').querySelector('[data-mid="' + m.id + '"]');
    if (!el) return;
    var b = el.querySelector('.tbub');
    if (b) b.innerHTML = m.text ? J.md(m.text) : '<span class="typing"><i></i><i></i><i></i></span>';
  }

  function replaceMsgNode(r, m) {
    var old = $('talk-stream').querySelector('[data-mid="' + m.id + '"]');
    if (!old) return;
    old.replaceWith(msgNode(m, r));
    renderStream();  // 도구 버튼 재연결
  }

  function parseAgents(text) {
    var m = text.match(/\[에이전트\s*보고\]([\s\S]*)$/);
    if (!m) return { text: text, agents: [] };
    var body = m[1].trim();
    var agents = body.split('\n').map(function (l) { return l.replace(/^[-·•*]\s*/, '').trim(); }).filter(Boolean).slice(0, 5);
    return { text: text.slice(0, m.index).trim(), agents: agents };
  }

  /* ------------------------------------------------ 새 대화방 */
  function newRoomSheet() {
    J.sheet({
      title: '새 대화방',
      body:
        '<p class="small muted" style="margin-bottom:10px">무엇을 물어볼까요? AI 3명이 각자 답하고 서로 비평합니다.</p>' +
        '<textarea id="nr-topic" rows="3" style="width:100%;border-radius:14px;border:1px solid var(--line-2);background:var(--surface);padding:12px;font-size:var(--fs);line-height:1.6;outline:0" placeholder="예: 전기차 vs 하이브리드, 지금 뭐 살까?"></textarea>' +
        '<div class="chips" style="padding:10px 0 4px">' +
        (J.EXAMPLES.talk.map(function (e) { return '<button class="chip sm" data-ex="' + J.esc(e) + '">' + J.esc(e) + '</button>'; }).join('')) +
        '</div>' +
        '<div class="row mt8" style="gap:8px">' +
        '<button class="btn primary grow" id="nr-go">💬 토론 시작</button>' +
        '<button class="btn ghost" id="nr-build">🛠️ 앱 만들기</button>' +
        '</div>' +
        '<p class="xs muted center" style="margin-top:10px">자동으로 3단계(제안 → 비평 → 통합)를 완주합니다.</p>',
      onMount: function (sheet) {
        sheet.querySelectorAll('[data-ex]').forEach(function (b) {
          b.addEventListener('click', function () { sheet.querySelector('#nr-topic').value = b.dataset.ex; });
        });
        sheet.querySelector('#nr-go').addEventListener('click', function () {
          var t = sheet.querySelector('#nr-topic').value.trim();
          if (!t) { J.toast('주제를 적어 주세요'); return; }
          J.closeSheet();
          T.start(t, {});
        });
        sheet.querySelector('#nr-build').addEventListener('click', function () {
          var t = sheet.querySelector('#nr-topic').value.trim() || '할 일을 적으면 남는 메모 앱을 만들어줘';
          J.closeSheet();
          T.start(t, { build: true });
        });
      }
    });
  }
  T.newRoomSheet = newRoomSheet;

  /* ------------------------------------------------ 시작 */
  async function start(text, opts) {
    opts = opts || {};
    if (T.running) { J.toast('AI들이 아직 답하는 중입니다'); return; }
    var r = {
      id: J.uid('room'),
      title: J.clip(text, 40) || '새 대화방',
      at: Date.now(),
      participants: (opts.participants || J.defaultParticipants()).slice(),
      messages: [],
      unread: 0,
      reverse: !!opts.reverse,
      kind: opts.build ? 'build' : 'talk',
      built: null,
      topic: text,
      atts: opts.atts || [],
      images: opts.images || []
    };
    r.intent = opts.intent || (J.intent ? J.intent.parse(text) : null);
    rooms().unshift(r);
    J.saveRooms();
    if (r.intent) appendMsg(r, { type: 'intent', intent: r.intent, at: Date.now() });
    appendMsg(r, { type: 'user', text: text, images: opts.images || [], at: Date.now() });
    openRoom(r.id);
    if (!text.trim() && !(opts.images || []).length && !(opts.atts || []).length) return;
    /* 키도 없고 체험 모드도 꺼져 있으면 — 예시 답 대신 안내 카드 */
    if (!J.ai.ready()) {
      nokeyThen(r, function () { if (opts.build) runBuild(r); else runTalk(r); });
      return;
    }
    if (opts.build) await runBuild(r);
    else await runTalk(r);
  }
  T.start = start;

  /* 열쇠 없음 카드 + 체험 모드를 켰을 때 다시 실행 */
  function nokeyThen(r, action) {
    T.retry = function () {
      r.messages = r.messages.filter(function (x) { return x.type !== 'nokey'; });
      J.saveRooms();
      if (T.activeId === r.id) renderStream();
      action();
    };
    appendMsg(r, { type: 'nokey', at: Date.now() });
  }

  /* ------------------------------------------------ 3단계 토론 */
  function attText(r) {
    return (r.atts || []).map(function (a) {
      if (a.type === 'text' && a.text) return '[첨부 ' + a.name + ']\n' + J.clip(a.text, 2500);
      if (a.type === 'file') return '[첨부 파일] ' + a.name;
      return '';
    }).filter(Boolean).join('\n\n');
  }

  function demoKind(m) {
    if (m.role === '설계') return 'code-design';
    if (m.role === '검증') return 'code-review';
    if (m.role === '다듬기') return 'polish';
    if (m.role === '할 일 정리') return 'todo';
    if (m.role === '번역') return 'translate';
    if (m.role === '정리') return 'synthesis';
    if (m.stage === 'chat') return 'proposal';
    if (m.stage === 1) return 'proposal';
    if (m.stage === 2) return 'critique';
    if (m.stage === 3) return 'synthesis';
    return 'jarvis';
  }

  async function askInto(r, m, system, userText, target, tokens) {
    var ctrl = new AbortController();
    T.abort = ctrl;
    var last = 0;
    var sa = J.talkAI(m.who);
    try {
      var text = await J.ai.ask({
        kind: demoKind(m),
        topic: r.topic,
        who: sa.name,
        frame: sa.frame ? sa.frame.name : '',
        messages: [{ role: 'system', content: system }, { role: 'user', content: userText }],
        target: target,
        signal: ctrl.signal,
        maxTokens: tokens || 1200,
        onDelta: function (d) {
          m.text += d;
          var now = Date.now();
          if (now - last > 80) { last = now; updateMsg(r, m); }
        }
      });
      m.text = text;
      m.streaming = false;
      J.saveRooms();
      replaceMsgNode(r, m);
      return text;
    } catch (e) {
      m.streaming = false;
      if (e && e.kind === 'nokey') {
        m.nokeyCard = true;
        m.text = '';
        J.saveRooms();
        replaceMsgNode(r, m);
        return '';
      }
      m.text = (m.text ? m.text + '\n\n' : '') + '⚠️ ' + J.aiFriendly(e);
      J.saveRooms();
      replaceMsgNode(r, m);
      return '';
    } finally {
      T.abort = null;
    }
  }

  function targetForAI(ai, role) {
    if (J.ST.settings.mode === 'paid' && J.ST.settings.paidAI === ai.vendor) {
      return J.targetForVendor(ai.vendor, 'strong');
    }
    if (J.hasKey(J.vendorService(ai.vendor))) return J.targetForVendor(ai.vendor, role || 'fast');
    return J.defaultTarget(role || 'fast');
  }

  async function runTalk(r) {
    T.running = true;
    setRunning(true);
    try {
      var topic = r.topic;
      var atts = attText(r);
      var base = topic + (atts ? '\n\n[첨부 자료]\n' + atts : '');

      appendMsg(r, { type: 'sys', text: '1단계 · 각자 독립 제안 — AI마다 사고 프레임이 다릅니다' });
      var pMsgs = r.participants.map(function (id) {
        var ai = J.talkAI(id);
        var m = { type: 'ai', who: id, role: ai.role, text: '', at: Date.now(), streaming: true, stage: 1 };
        r.messages.push(m);
        m.id = J.uid('t');
        return m;
      });
      if (T.activeId === r.id) renderStream();
      /* 429 한도 보호 — 한 명씩 차례로 호출합니다. */
      for (var pi = 0; pi < pMsgs.length; pi++) {
        var pm = pMsgs[pi];
        var pai = J.talkAI(pm.who);
        var psys = J.P.reverse ? J.P.reverseSystem(pai) : J.P.proposalSystem(pai, r, { agents: true, attachments: !!atts });
        await askInto(r, pm, psys, '요청: ' + base, targetForAI(pai, 'fast'), 900);
        var pp = parseAgents(pm.text || '');
        pm.text = pp.text;
        pm.agents = pp.agents;
        replaceMsgNode(r, pm);
        if (pi < pMsgs.length - 1) await J.sleep(420);
      }

      var proposals = pMsgs.map(function (m) {
        return '[' + J.talkAI(m.who).name + '의 제안]\n' + J.clip(m.text || '', 1600);
      }).join('\n\n');

      appendMsg(r, { type: 'sys', text: '2단계 · 서로 비평 — 맹점을 짚고 더 나은 대안을 냅니다' });
      var cMsgs = r.participants.map(function (id) {
        var ai = J.talkAI(id);
        var m = { type: 'ai', who: id, role: '비평', text: '', at: Date.now(), streaming: true, stage: 2 };
        m.id = J.uid('t');
        r.messages.push(m);
        return m;
      });
      if (T.activeId === r.id) renderStream();
      for (var ci = 0; ci < cMsgs.length; ci++) {
        var cm = cMsgs[ci];
        var cai = J.talkAI(cm.who);
        var others = r.participants.filter(function (x) { return x !== cm.who; }).map(function (x) { return J.talkAI(x).name; });
        await askInto(r, cm, J.P.critiqueSystem(cai, others, r), '주제: ' + base + '\n\n' + proposals, targetForAI(cai, 'fast'), 700);
        if (ci < cMsgs.length - 1) await J.sleep(420);
      }

      var critiques = cMsgs.map(function (m) {
        return '[' + J.talkAI(m.who).name + '의 비평]\n' + J.clip(m.text || '', 1200);
      }).join('\n\n');

      appendMsg(r, { type: 'sys', text: '3단계 · 하나로 통합' });
      var judge = r.participants.indexOf('claude') !== -1 ? 'claude' : r.participants[0];
      var jai = J.talkAI(judge);
      var jm = { type: 'ai', who: judge, role: '진행', text: '', at: Date.now(), streaming: true, stage: 3 };
      jm.id = J.uid('t');
      r.messages.push(jm);
      if (T.activeId === r.id) renderStream();
      var names = r.participants.map(function (id) { return J.talkAI(id).name; });
      await askInto(r, jm, J.P.synthesisSystem(names, r),
        '주제: ' + base + '\n\n' + proposals + '\n\n' + critiques, targetForAI(jai, 'strong'), 1600);

      appendMsg(r, { type: 'sys', text: '완료 · 아래 버튼으로 다듬기·할 일·번역·앱 만들기를 이어갈 수 있습니다' });
      J.addRecord('talk', { id: r.id, refId: r.id, title: r.title, summary: jm.text, at: Date.now() });
      /* 🧠 두뇌에 자동 연결 (v1.4.0) — 방 전체 대화를 결론으로 남깁니다 */
      try {
        if (J.brain && J.brain.push) {
          var brBody = r.messages.map(function (m) {
            if (m.type === 'sys') return '— ' + (m.text || '');
            if (m.type === 'user') return '**나**: ' + (m.text || '');
            if (m.type !== 'ai') return '';
            var nm = (J.talkAI && m.who) ? J.talkAI(m.who).name : (m.who || 'AI');
            return '**' + nm + '**' + (m.role ? ' (' + m.role + ')' : '') + ': ' + (m.text || '');
          }).filter(Boolean).join('\n\n');
          J.brain.push({ key: 'talk:' + r.id, type: 'talk', title: r.title, body: brBody, at: Date.now() });
        }
      } catch (eHook) {}
      // 이 대화에서 할 일이 보이면 기억 알람 후보
      T.lastSummary = jm.text;
    } catch (e) {
      appendMsg(r, { type: 'sys', text: '⚠️ ' + J.aiFriendly(e) });
    } finally {
      T.running = false;
      setRunning(false);
    }
  }
  T.runTalk = runTalk;

  function setRunning(on) {
    var b = $('talk-send');
    if (!b) return;
    b.classList.toggle('stop', on);
    b.innerHTML = on
      ? '<svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>'
      : '<svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
  }

  /* ------------------------------------------------ 앱 제작 4단계 */
  function buildCard(m, r) {
    var box = doc.createElement('div');
    box.className = 'build-card';
    var b = m.build || {};
    var steps = J.BUILD_STEPS.map(function (s, i) {
      var st = b.stepStatus ? b.stepStatus[i] : 'idle';
      return '<div class="bstep ' + st + '"><span class="dot">' + (st === 'done' ? '✓' : '') + '</span><span>' + s.label + '</span><span class="bt">' + J.esc(s.sub) + '</span></div>';
    }).join('');
    box.innerHTML =
      '<div class="build-head"><div class="bico">🛠️</div><div class="grow"><b>앱 만들기</b><span id="bstate">' + J.esc(b.state || '준비') + '</span></div>' +
      (b.html ? '<span class="pill ok">미리보기</span>' : '') + '</div>' +
      '<div class="build-steps">' + steps + '</div>' +
      (b.html ? '<div class="build-preview"><iframe title="앱 미리보기" sandbox="allow-scripts allow-forms allow-modals" srcdoc="' + J.esc(sandboxDoc(b.html)) + '"></iframe></div>' : '') +
      (b.html ? '<div class="build-foot">' +
        '<button class="btn primary sm" data-bd="run">🚀 지금 실행</button>' +
        '<button class="btn ghost sm" data-bd="save">.html 저장</button>' +
        '<button class="btn ghost sm" data-bd="copy">코드 복사</button>' +
        (b.errors && b.errors.length ? '<span class="pill warn">자가수정 ' + b.fixes + '회</span>' : '<span class="pill ok">오류 0</span>') +
        '</div>' : '') +
      (b.install ? '<div class="build-foot" style="display:block">' + J.tools.usageHTML(b.install) + '</div>' : '');
    box.querySelectorAll('[data-bd]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var act = btn.dataset.bd;
        if (act === 'save') J.download('made-' + Date.now() + '.html', b.html, 'text/html');
        if (act === 'copy') J.copy(b.html);
        if (act === 'open' || act === 'run') {
          var w = root.open('', '_blank');
          if (w) { w.document.write(b.html); w.document.close(); }
          else J.toast('새 창이 막혔습니다 — 미리보기를 사용해 주세요');
        }
      });
    });
    return box;
  }

  /* 샌드박스 문서: localStorage 를 메모리 저장소로 바꿔 넣어 오류 없이 실행 */
  var LS_SHIM = '<scr' + 'ipt>window.__jvLS=(function(){var m={};return {getItem:function(k){return m[k]===undefined?null:m[k];},setItem:function(k,v){m[k]=String(v);},removeItem:function(k){delete m[k];},clear:function(){m={};},key:function(i){return Object.keys(m)[i]||null;},get length(){return Object.keys(m).length;}};})();</scr' + 'ipt>';
  function sandboxDoc(html) {
    var h = String(html || '');
    h = h.replace(/\b(localStorage|sessionStorage)\b/g, '__jvLS');
    var out = h.replace(/<head([^>]*)>/i, '<head$1>' + LS_SHIM);
    if (out === h) out = LS_SHIM + h;
    return out;
  }
  T.sandboxDoc = sandboxDoc;

  function updateBuildMsg(r, m) {
    var el = $('talk-stream').querySelector('[data-mid="' + m.id + '"]');
    if (!el) return;
    el.innerHTML = '';
    el.appendChild(buildCard(m, r));
  }

  function extractHtml(text) {
    var m = text.match(/```(?:html)?\s*([\s\S]*?)```/i);
    var h = m ? m[1] : text;
    if (!/<html|<!doctype/i.test(h)) return '';
    return h.trim();
  }

  /* 샌드박스 시뮬레이션: 실제로 실행해 오류를 모읍니다. */
  function simulateHtml(html) {
    return new Promise(function (resolve) {
      var errors = [];
      var done = false;
      function finish() {
        if (done) return;
        done = true;
        root.removeEventListener('message', onMsg);
        if (frame.parentNode) frame.parentNode.removeChild(frame);
        resolve(errors);
      }
      var probe = '<scr' + 'ipt>window.addEventListener("error",function(e){parent.postMessage({__jvSim:1,msg:(e.message||"스크립트 오류")},"*")});' +
        'window.addEventListener("unhandledrejection",function(e){parent.postMessage({__jvSim:1,msg:"Promise 오류: "+((e.reason&&e.reason.message)||e.reason)},"*")});' +
        'try{console.error=function(){parent.postMessage({__jvSim:1,msg:Array.prototype.join.call(arguments," ")},"*")}}catch(e){}</scr' + 'ipt>';
      var doc2 = sandboxDoc(html).replace(/<head([^>]*)>/i, '<head$1>' + probe);
      if (doc2.indexOf(probe) === -1) doc2 = LS_SHIM + probe + sandboxDoc(html);
      var frame = doc.createElement('iframe');
      frame.setAttribute('sandbox', 'allow-scripts');
      frame.style.cssText = 'position:fixed;left:-9999px;top:0;width:390px;height:700px;border:0;';
      frame.srcdoc = doc2;
      function onMsg(ev) {
        if (ev.data && ev.data.__jvSim) errors.push(String(ev.data.msg).slice(0, 200));
      }
      root.addEventListener('message', onMsg);
      doc.body.appendChild(frame);
      setTimeout(finish, 2400);
    });
  }
  T.simulateHtml = simulateHtml;

  async function runBuild(r) {
    if (!J.ai.ready()) { nokeyThen(r, function () { runBuild(r); }); return; }
    T.running = true;
    setRunning(true);
    var m = { id: J.uid('t'), type: 'build', at: Date.now(), build: { stepStatus: ['idle', 'idle', 'idle', 'idle'], state: '설계 중', fixes: 0, html: '', errors: [] } };
    r.messages.push(m);
    r.kind = 'build';
    if (T.activeId === r.id) { renderStream(); scrollBottom(); }
    function step(i, status, state) {
      m.build.stepStatus[i] = status;
      if (state) { m.build.state = state; var s = $('talk-stream').querySelector('[data-mid="' + m.id + '"] #bstate'); if (s) s.textContent = state; }
      updateBuildMsg(r, m);
      J.saveRooms();
    }
    try {
      var topic = r.topic + (attText(r) ? '\n\n[참고]\n' + attText(r) : '');
      var designs = [];
      step(0, 'run', '설계 중 — AI 3명이 각자 설계합니다');
      var designMsgs = r.participants.map(function (id) {
        var ai = J.talkAI(id);
        var am = { id: J.uid('t'), type: 'ai', who: id, role: '설계', text: '', at: Date.now(), streaming: true };
        r.messages.splice(r.messages.indexOf(m), 0, am);
        return am;
      });
      if (T.activeId === r.id) renderStream();
      for (var i = 0; i < designMsgs.length; i++) {
        var ai = J.talkAI(designMsgs[i].who);
        var txt = await askInto(r, designMsgs[i], J.P.buildDesignSystem(ai), '만들 앱: ' + topic, targetForAI(ai, 'fast'), 900);
        designs.push('--- ' + ai.name + ' 설계 ---\n' + txt);
      }
      step(0, 'done', '설계 완료');

      if (r.intent && r.intent.needsTools) {
        var tm = { id: J.uid('t'), type: 'tools', at: Date.now(), html: '', list: [] };
        r.messages.splice(r.messages.indexOf(m), 0, tm);
        if (T.activeId === r.id) renderStream();
        var tmp = doc.createElement('div');
        var got = await J.tools.discover(r.intent, tmp, {
          onPick: function (repo) { r.pickedTool = repo; J.toast(repo.name + ' 구조를 반영합니다'); }
        });
        tm.list = got;
        tm.html = tmp.innerHTML;
        if (got.length) r.pickedTool = r.pickedTool || got[0];
        J.saveRooms();
        if (T.activeId === r.id) renderStream();
      }

      step(1, 'run', '전원 교차 검증 중');
      var reviews = [];
      for (var k = 0; k < Math.min(2, r.participants.length); k++) {
        var ai2 = J.talkAI(r.participants[k]);
        var rm = { id: J.uid('t'), type: 'ai', who: ai2.id, role: '검증', text: '', at: Date.now(), streaming: true };
        r.messages.splice(r.messages.indexOf(m), 0, rm);
        if (T.activeId === r.id) renderStream();
        var rv = await askInto(r, rm, J.P.buildReviewSystem, '앱 요구: ' + topic + '\n\n' + designs.join('\n\n'), targetForAI(ai2, 'fast'), 500);
        reviews.push(rv);
      }
      step(1, 'done', '검증 완료');

      step(2, 'run', '코드 작성 중 — 단일 HTML');
      var coder = J.talkAI(r.participants.indexOf('claude') !== -1 ? 'claude' : r.participants[0]);
      var cm = { id: J.uid('t'), type: 'ai', who: coder.id, role: '개발', text: '', at: Date.now(), streaming: true };
      r.messages.splice(r.messages.indexOf(m), 0, cm);
      if (T.activeId === r.id) renderStream();
      var toolCtx = '';
      if (r.pickedTool) {
        toolCtx = '\n\n[검증된 참고 도구] ' + r.pickedTool.name + ' (스타 ' + r.pickedTool.stars + ', 라이선스 ' + (r.pickedTool.license || '없음') + ', 안전도 ' + r.pickedTool.score + '/100)' +
          '\n· 이 도구의 화면 구성과 기능 목록만 참고합니다. 코드를 그대로 복사하지 않습니다.';
      }
      var codeText = await askInto(r, cm, J.P.buildCodeSystem(topic),
        '앱 요구: ' + topic + '\n\n[설계]\n' + designs.join('\n\n') + '\n\n[검증 의견]\n' + reviews.join('\n\n') + toolCtx,
        targetForAI(coder, 'strong'), 7000);
      var html = extractHtml(codeText || '');
      if (!html && J.demoActive()) html = J.demoHtml(r.topic);
      if (!html) throw new Error('코드를 받지 못했습니다');
      step(2, 'done', '코드 완료');

      step(3, 'run', '시뮬레이션 실행');
      var errors = await simulateHtml(html);
      var fixes = 0;
      while (errors.length && fixes < 2) {
        fixes++;
        step(3, 'run', '오류 ' + errors.length + '개 — 자동 수정 ' + fixes + '/2');
        var fm = { id: J.uid('t'), type: 'ai', who: coder.id, role: '수정', text: '', at: Date.now(), streaming: true };
        r.messages.splice(r.messages.indexOf(m), 0, fm);
        if (T.activeId === r.id) renderStream();
        var fixed = await askInto(r, fm, J.P.buildFixSystem(errors),
          '오류: ' + errors.join(' / ') + '\n\n[현재 코드]\n' + html, targetForAI(coder, 'strong'), 7000);
        var h2 = extractHtml(fixed || '');
        if (!h2) break;
        html = h2;
        errors = await simulateHtml(html);
      }
      m.build.html = html;
      m.build.install = (r.pickedTool && J.tools.kind(r.pickedTool) === 'install') ? r.pickedTool : null;
      m.build.errors = errors;
      m.build.fixes = fixes;
      step(3, errors.length ? 'error' : 'done', errors.length ? '오류 ' + errors.length + '개 남음' : '시뮬레이션 통과 · 오류 0');
      m.build.state = errors.length ? '미리보기 (오류 ' + errors.length + ')' : '완성 · 오류 0';
      updateBuildMsg(r, m);
      J.addRecord('talk', { id: r.id, refId: r.id, title: '🛠️ ' + r.title, summary: '앱 제작 완료 · ' + J.clip(J.plain(topic), 60), at: Date.now() });
      appendMsg(r, { type: 'sys', text: '완성 — 미리보기에서 바로 확인하고 .html로 저장할 수 있습니다' });
    } catch (e) {
      m.build.state = '⚠️ ' + J.aiFriendly(e);
      updateBuildMsg(r, m);
      appendMsg(r, { type: 'sys', text: '⚠️ ' + J.aiFriendly(e) });
    } finally {
      T.running = false;
      setRunning(false);
      J.saveRooms();
    }
  }
  T.runBuild = runBuild;

  /* ------------------------------------------------ 대화방 도구 */
  async function action(kind) {
    var r = activeRoom();
    if (!r) return;
    var last = '';
    for (var i = r.messages.length - 1; i >= 0; i--) {
      if (r.messages[i].type === 'ai' && r.messages[i].text) { last = r.messages[i].text; break; }
    }
    if (kind === 'code') { if (T.running) return; await runBuild(r); return; }
    if (!last) { J.toast('먼저 대화를 시작하세요'); return; }
    if (T.running) { J.toast('잠시만 기다려 주세요'); return; }
    T.running = true; setRunning(true);
    try {
      var sysMap = { polish: J.P.polishSystem, todo: J.P.todoSystem, translate: J.P.translateSystem };
      var label = { polish: '다듬기', todo: '할 일 정리', translate: '번역' }[kind];
      var ai = J.talkAI(r.participants.indexOf('claude') !== -1 ? 'claude' : r.participants[0]);
      var m = { id: J.uid('t'), type: 'ai', who: ai.id, role: label, text: '', at: Date.now(), streaming: true };
      r.messages.push(m);
      if (T.activeId === r.id) renderStream();
      var txt = await askInto(r, m, sysMap[kind], J.clip(last, 5000), targetForAI(ai, 'fast'), 900);
      if (kind === 'todo' && txt) {
        var lines = txt.split('\n').filter(function (l) { return /\d|·|-/.test(l); }).slice(0, 5);
        if (lines.length) {
          J.addReminder(J.clip(lines.map(function (l) { return l.replace(/^[\d.)·\-*\s]+/, ''); }).join(' / '), 80), 0);
          J.toast('할 일을 기억함에 넣었습니다');
          J.library && J.library.renderBadge();
        }
      }
    } catch (e) {
      J.toast(J.aiFriendly(e));
    } finally {
      T.running = false; setRunning(false);
    }
  }
  T.action = action;

  function roomMore() {
    var r = activeRoom();
    if (!r) return;
    J.sheet({
      title: '대화방 설정',
      body:
        '<div class="set-group" style="margin:0">' +
        '<div class="set-row"><div class="si">🎨</div><div class="stx"><b>카톡 하늘색 배경</b><span>익숙한 대화방 색으로</span></div>' +
        '<div class="sx"><button class="switch ' + (J.ST.settings.kakao ? 'on' : '') + '" id="rm-kakao" role="switch" aria-checked="' + (J.ST.settings.kakao ? 'true' : 'false') + '"></button></div></div>' +
        '<div class="set-row"><div class="si">🎤</div><div class="stx"><b>답변 읽어주기</b><span>말로도 들어보기</span></div>' +
        '<div class="sx"><button class="switch ' + (J.ST.settings.speak ? 'on' : '') + '" id="rm-speak" role="switch" aria-checked="' + (J.ST.settings.speak ? 'true' : 'false') + '"></button></div></div>' +
        '<div class="set-row"><div class="si">🧠</div><div class="stx"><b>결론을 기억함에 저장</b><span>나중에 알려주도록</span></div>' +
        '<div class="sx"><button class="btn soft sm" id="rm-remind">저장</button></div></div>' +
        '<div class="set-row"><div class="si">🗑️</div><div class="stx"><b>대화방 삭제</b><span>기록에서도 사라집니다</span></div>' +
        '<div class="sx"><button class="btn ghost sm" id="rm-del" style="color:var(--danger)">삭제</button></div></div>' +
        '</div>',
      onMount: function (sheet) {
        sheet.querySelector('#rm-kakao').addEventListener('click', function () {
          J.ST.settings.kakao = !J.ST.settings.kakao;
          J.saveSettings();
          this.classList.toggle('on', J.ST.settings.kakao);
          this.setAttribute('aria-checked', J.ST.settings.kakao ? 'true' : 'false');
          $('talk-roomview').classList.toggle('kakao', J.ST.settings.kakao);
        });
        sheet.querySelector('#rm-speak').addEventListener('click', function () {
          J.ST.settings.speak = !J.ST.settings.speak;
          J.saveSettings();
          this.classList.toggle('on', J.ST.settings.speak);
          this.setAttribute('aria-checked', J.ST.settings.speak ? 'true' : 'false');
        });
        sheet.querySelector('#rm-remind').addEventListener('click', function () {
          var last = '';
          for (var i = r.messages.length - 1; i >= 0; i--) { if (r.messages[i].text && r.messages[i].type === 'ai') { last = r.messages[i].text; break; } }
          if (!last) { J.toast('저장할 결론이 없습니다'); return; }
          J.addReminder(J.clip(J.plain(last), 70), 0);
          J.toast('기억함에 저장했습니다');
          J.closeSheet();
          J.library && J.library.renderBadge();
        });
        sheet.querySelector('#rm-del').addEventListener('click', function () {
          J.ST.rooms = J.ST.rooms.filter(function (x) { return x.id !== r.id; });
          J.ST.history = J.ST.history.filter(function (x) { return !(x.kind === 'talk' && x.refId === r.id); });
          J.saveRooms(); J.saveHistory();
          J.closeSheet();
          closeRoom();
          J.toast('삭제했습니다');
        });
      }
    });
  }

  /* ------------------------------------------------ 보내기 (다자 참여) */
  function historyText(r, limit, excludeText) {
    var list = r.messages.filter(function (x) {
      if (x.type === 'build' || x.type === 'tools' || x.type === 'nokey' || x.type === 'intent') return false;
      if (!x.text) return false;
      if (excludeText && x.type === 'user' && x.text === excludeText) return false;
      return true;
    });
    return list.slice(-(limit || 14)).map(function (x) {
      if (x.type === 'user') return '나: ' + J.clip(x.text, 600);
      if (x.type === 'sys') return '— ' + J.clip(x.text, 120);
      var nm = x.who ? J.talkAI(x.who).name : 'AI';
      return nm + (x.role ? ' (' + x.role + ')' : '') + ': ' + J.clip(x.text, 600);
    }).join('\n');
  }

  /* 한 메시지에 여러 AI가 차례로 답하고, 앞사람을 받아친 뒤, 마지막에 더 나은 결론으로 정리합니다. */
  async function runChatTurn(r, text) {
    T.running = true; setRunning(true);
    var spoke = '';
    try {
      var members = r.participants.slice(0, 4);
      if (!members.length) members = ['claude'];
      for (var i = 0; i < members.length; i++) {
        var ai = J.talkAI(members[i]);
        var m = { id: J.uid('t'), type: 'ai', who: ai.id, role: i === 0 ? '답변' : '받아치기', text: '', at: Date.now(), streaming: true, stage: 'chat' };
        r.messages.push(m);
        if (T.activeId === r.id) { renderStream(); scrollBottom(); }
        var hist = historyText(r, 14, text);
        await askInto(r, m, J.P.chatSystem(ai, r, { first: i === 0 }),
          '대화 맥락:\n' + hist + '\n\n내 메시지: ' + text, targetForAI(ai, 'fast'), 800);
        if (m.text) spoke = m.text;
        /* 429 한도 보호 — 순서대로, 사이를 조금 띄웁니다. */
        if (i < members.length - 1) await J.sleep(900);
      }
      if (members.length > 1) {
        appendMsg(r, { type: 'sys', text: '🔁 모두의 말을 합쳐 더 나은 결론으로 정리합니다' });
        var judge = r.participants.indexOf('claude') !== -1 ? 'claude' : members[0];
        var jai = J.talkAI(judge);
        var jm = { id: J.uid('t'), type: 'ai', who: jai.id, role: '정리', text: '', at: Date.now(), streaming: true, stage: 'chat' };
        r.messages.push(jm);
        if (T.activeId === r.id) { renderStream(); scrollBottom(); }
        var names = members.map(function (id) { return J.talkAI(id).name; });
        await askInto(r, jm, J.P.chatSummarySystem(names, r),
          '대화 맥락:\n' + historyText(r, 22, text) + '\n\n내 메시지: ' + text, targetForAI(jai, 'strong'), 900);
        if (jm.text) spoke = jm.text;
        T.lastSummary = jm.text;
        J.addRecord('talk', { id: r.id, refId: r.id, title: r.title, summary: jm.text, at: Date.now() });
        try {
          if (J.brain && J.brain.push) {
            J.brain.push({ key: 'talk:' + r.id, type: 'talk', title: r.title, body: historyText(r, 30, ''), at: Date.now() });
          }
        } catch (eHook) {}
      }
      if (J.ST.settings.speak && spoke) J.studio.speak(spoke);
    } catch (e) {
      J.toast(J.aiFriendly(e));
    } finally {
      T.running = false; setRunning(false);
    }
  }
  T.runChatTurn = runChatTurn;

  async function send() {
    var r = activeRoom();
    var ta = $('talk-input');
    var text = (ta.value || '').trim();
    if (!text) return;
    if (T.running && T.abort) { T.abort.abort(); return; }
    ta.value = '';
    ta.style.height = 'auto';
    appendMsg(r, { type: 'user', text: text });
    if (!J.ai.ready()) { nokeyThen(r, function () { runChatTurn(r, text); }); return; }
    await runChatTurn(r, text);
  }
  T.send = send;

  /* ------------------------------------------------ 초기화 */
  T.init = function () {
    $('talk-new').addEventListener('click', newRoomSheet);
    $('talk-back').addEventListener('click', closeRoom);
    $('talk-more').addEventListener('click', roomMore);
    $('talk-send').addEventListener('click', function () {
      if (T.running && T.abort) { T.abort.abort(); return; }
      send();
    });
    var ta = $('talk-input');
    ta.addEventListener('input', function () {
      ta.style.height = 'auto';
      ta.style.height = Math.min(ta.scrollHeight, 140) + 'px';
    });
    ta.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); }
    });
    $('talk-mic').addEventListener('click', function () {
      if (root.AndroidBridge && root.AndroidBridge.startListening) { root.AndroidBridge.startListening(); return; }
      var SR = root.SpeechRecognition || root.webkitSpeechRecognition;
      if (!SR) { J.toast('이 기기에서는 음성 입력을 지원하지 않습니다'); return; }
      var rec = new SR(); rec.lang = 'ko-KR';
      rec.onresult = function (e) {
        var t = '';
        for (var i = e.resultIndex; i < e.results.length; i++) t += e.results[i][0].transcript;
        ta.value = t; ta.dispatchEvent(new Event('input'));
      };
      rec.start();
    });
    $('talk-file').addEventListener('click', function () { $('talk-fileinput').click(); });
    $('talk-fileinput').addEventListener('change', function (e) {
      Array.prototype.slice.call(e.target.files || []).forEach(function (f) {
        if (/\.(txt|md|json|html|js|css|csv)$/i.test(f.name)) {
          J.fileToText(f).then(function (t) { J.toast(f.name + ' 첨부'); ta.value = (ta.value + '\n[첨부 ' + f.name + ']\n' + J.clip(t, 2000)).trim(); });
        } else {
          J.toast(f.name + ' 첨부 — 역설계에 참고합니다');
          ta.value = (ta.value + '\n[첨부 파일] ' + f.name).trim();
        }
      });
      e.target.value = '';
    });
    doc.querySelectorAll('#talk-actions [data-act]').forEach(function (b) {
      b.addEventListener('click', function () { action(b.dataset.act); });
    });
    doc.querySelectorAll('[data-talfilter]').forEach(function (b) {
      b.addEventListener('click', function () {
        doc.querySelectorAll('[data-talfilter]').forEach(function (x) { x.classList.toggle('on', x === b); });
        // 필터는 새 대화방 시작 방식만 바꿉니다
        T.filter = b.dataset.talfilter;
        renderList();
      });
    });
    renderList();
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = T;
})(typeof window !== 'undefined' ? window : globalThis);
