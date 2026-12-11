/* =========================================================
   알파 에이전트 — 알파 홈 (v1.6.0 · v1.6.2 인사)
   앱을 열면 알파가 인사하며 바로 지시를 받습니다.
   한마디 지시 → 의도 파악 → 뒤에서 알맞은 모듈 실행 →
   같은 화면의 대화 흐름으로 결과를 대령합니다.
   · 자율 엔진(알파-Hermes Lite) · AI TALK · 드림팀 · 두뇌 · 스튜디오
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J = root.J || {};
  var doc = root.document;
  function $(id) { return doc && doc.getElementById(id); }

  var LS_HOME = 'alphaAgent.home.v1';
  var MAX_MSGS = 40;
  var ALPHA_SYS = '당신은 알파입니다 — 사용자의 모든 AI와 일상을 하나로 모은 한국어 개인 비서 코어입니다. ' +
    '짧고 분명하게, 바로 쓸 수 있게 답합니다. 모르면 모른다고 말합니다. 앞에 붙는 인사나 자기소개는 하지 않습니다.';

  var H = J.home = {
    msgs: [],
    busy: false,
    abort: null,
    img: null,
    atts: []
  };

  /* ------------------------------------------------ 저장 */
  function load() {
    try {
      var raw = root.localStorage && root.localStorage.getItem(LS_HOME);
      if (!raw) return;
      var v = JSON.parse(raw);
      if (v && Array.isArray(v.msgs)) H.msgs = v.msgs.filter(function (m) { return m && m.text != null || m.role === 'user'; });
    } catch (e) { H.msgs = []; }
  }
  function save() {
    try {
      var list = H.msgs.slice(-MAX_MSGS).map(function (m) {
        return {
          id: m.id, role: m.role, at: m.at, text: m.text, mode: m.mode, modeLabel: m.modeLabel,
          kind: m.kind, demo: m.demo, extra: m.extra ? { module: m.extra.module, refId: m.extra.refId } : null
        };
      });
      if (root.localStorage) root.localStorage.setItem(LS_HOME, JSON.stringify({ ver: 1, msgs: list }));
    } catch (e) {}
  }
  H.save = save;

  /* ------------------------------------------------ 인사말 · 현황 */
  function stats() {
    var ai = 0;
    try { ai = J.readyServices ? J.readyServices().length : 0; } catch (e) {}
    var notes = 0;
    try { notes = J.brain && J.brain.notes ? J.brain.notes().length : 0; } catch (e) {}
    var skills = 0;
    try { skills = J.hermes && J.hermes.skills ? J.hermes.skills().length : 0; } catch (e) {}
    var limits = [];
    try {
      var lim = J.aiLimits ? J.aiLimits() : {};
      Object.keys(lim).forEach(function (svc) {
        var left = J.aiLimitLeft ? J.aiLimitLeft(svc) : 0;
        if (left > 0) limits.push({ service: svc, left: left });
      });
    } catch (e) {}
    return { ai: ai, notes: notes, skills: skills, limits: limits };
  }
  H.stats = stats;

  function greet() {
    var h = new Date().getHours();
    return h < 5 ? '늦은 밤입니다' : h < 11 ? '좋은 아침입니다' : h < 14 ? '점심시간이네요' : h < 19 ? '좋은 오후입니다' : '좋은 저녁입니다';
  }

  /* 애플 초기 설정처럼 — 코어 아래에서 다국어 인사가 부드럽게 바뀝니다.
     prefers-reduced-motion 이면 '안녕하세요' 하나로 고정합니다. */
  var GREETINGS = ['안녕하세요', 'Hello', 'Bonjour', 'こんにちは', 'Hola', 'Ciao', 'Hallo', 'Olá'];
  var hiTimer = null, hiIdx = 0;
  function reducedMotion() {
    try { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }
  function startGreetings() {
    var el = $('kore-hi');
    if (!el || hiTimer) return;
    hiIdx = 0;
    el.textContent = GREETINGS[0];
    el.classList.remove('swap');
    if (reducedMotion()) return;
    hiTimer = setInterval(function () {
      var node = $('kore-hi');
      if (!node) { clearInterval(hiTimer); hiTimer = null; return; }
      hiIdx = (hiIdx + 1) % GREETINGS.length;
      node.classList.add('swap');
      root.setTimeout(function () {
        node.textContent = GREETINGS[hiIdx];
        node.classList.remove('swap');
      }, 260);
    }, 3200);
    if (hiTimer && hiTimer.unref) hiTimer.unref();
  }
  H.greetings = GREETINGS;
  H.startGreetings = startGreetings;

  function statsHTML(st) {
    var out = [];
    out.push('<span class="kstat' + (st.ai ? ' on' : ' off') + '"><b>' + st.ai + '</b><span>개 AI 연결</span></span>');
    out.push('<span class="kstat"><b>' + st.notes + '</b><span>두뇌 노트</span></span>');
    out.push('<span class="kstat"><b>' + st.skills + '</b><span>학습 스킬</span></span>');
    if (!st.ai) out.push('<button class="kstat key" type="button" data-korekeys="1">🚀 무료 열쇠 1분 세팅</button>');
    st.limits.forEach(function (l) {
      out.push('<span class="kstat limit" data-cd-svc="' + l.service + '"><b data-cd-until="' + (Date.now() + l.left) + '" data-cd="short">' + J.cdText('short', l.left) + '</b><span>&nbsp;' +
        J.esc((J.SERVICES[l.service] || {}).label || l.service) + ' 후 풀림</span></span>');
    });
    return out.join('');
  }

  function subLine(st) {
    if (st.limits.length) return '한도가 풀리면 바로 다시 시작할 수 있습니다 — 남은 시간을 위에 세고 있어요.';
    if (!J.hasAnyKey()) return '무료 열쇠를 넣으면 알파가 실제 AI로 답합니다. 지금은 안내만 드릴 수 있어요.';
    if (J.demoActive()) return '체험 모드가 켜져 있어 예시 답변이 나옵니다. 설정에서 끌 수 있습니다.';
    return '한마디만 하세요. 알아서 알맞은 방식으로 처리합니다.';
  }

  function paintHead() {
    var st = stats();
    var s = $('kore-sub'), box = $('kore-stats'), k = $('kore-kicker'), gs = $('kore-greet-sub');
    if (gs) gs.textContent = '알파입니다 · ' + greet();
    if (s) s.textContent = subLine(st);
    if (k) k.textContent = '✦ ALPHA' + (J.demoActive() ? ' · 체험 모드' : '');
    if (box) {
      box.innerHTML = statsHTML(st);
      J.bindCountdowns(box, function () { paintHead(); refreshStatus(); });
      var kb = box.querySelector('[data-korekeys]');
      if (kb) kb.addEventListener('click', function () { openWizard(); });
    }
    paintConnect();
    startGreetings();
  }

  /* v1.6.4 — 연결 도구 상태 바 (홈의 유일한 AI 현황 표시) */
  var connTimer = null;
  function connectHTML() {
    if (!J.aiBar || !J.aiBar.items) return '';
    return J.aiBar.items().map(function (it) {
      var st = J.aiBar.stateOf(it.service);
      var label = st.key === 'limit' ? J.fmtCountdown(st.left)
        : st.key === 'off' ? ''
        : st.key === 'busy' ? '생각 중'
        : st.key === 'error' ? '거절'
        : '연결';
      return '<button type="button" class="kconn st-' + st.key + '" data-aisvc="' + it.service + '" title="' + J.esc(it.name + ' · ' + st.full) + '" aria-label="' + J.esc(it.name + ' ' + st.full) + '">' +
        '<i class="kd ' + st.key + '" aria-hidden="true"></i>' +
        '<b>' + J.esc(it.name) + '</b>' + (label ? '<span>' + J.esc(label) + '</span>' : '') + '</button>';
    }).join('');
  }
  function paintConnect() {
    var host = $('kore-connect');
    if (!host) return;
    var html = connectHTML();
    if (host.innerHTML !== html) host.innerHTML = html;
    if (connTimer) { clearTimeout(connTimer); connTimer = null; }
    var left = false;
    try {
      left = J.aiBar.items().some(function (it) { return J.aiBar.stateOf(it.service).left > 0; });
    } catch (e) {}
    if (left) {
      connTimer = setTimeout(function () { connTimer = null; paintConnect(); }, 1000);
      if (connTimer && connTimer.unref) connTimer.unref();
    }
  }
  H.paintConnect = paintConnect;
  /* 무료 열쇠 마법사 — 설정 안에서 열리도록 (v1.6.2) */
  function openWizard() {
    if (J.settings && J.settings.wizard) { J.settings.wizard(); return; }
    J.openKeySetup();
  }
  J.openKeyWizard = openWizard;
  H.paintHead = paintHead;

  /* ------------------------------------------------ 의도 파악 */
  var MEMORY_RE = /(내\s*(노트|볼트|기억|두뇌|보험|계약|일정|가족|지출|카드|대출|집|차)|기억나|내가\s*(저장|적어|작성)한|예전에\s*(말|정리)한)/;
  var AUTONOMY_RE = /(자율|알아서\s*(끝까지|처리|해)|끝까지\s*(처리|해)|스스로\s*(검증|고쳐|판단)|여러\s*단계로)/;
  /* v1.6.4 — 지식 도서관은 데이터를 홈에 늘어놓지 않고, 이렇게 부를 때만 서랍으로 엽니다 */
  var KNOW_RE = /(지식\s*도서관|지식\s*서가|서가\s*(열|보|목록)|오늘의\s*복습|ai\s*논문|논문\s*(목록|보기|열어|찾아|모아)|전공서적|전공\s*책|교과서\s*(목록|서가)|학년별\s*(서가|교재|단원)|(중[123]|고[123]|초[1-6])\s*(시험|내신|모의고사))/i;

  H.KNOW_RE = KNOW_RE;   /* 단위 테스트용 */

  H.route = function (text) {
    var t = String(text || '').trim();
    var st = stats();
    if (MEMORY_RE.test(t) && st.notes > 0) {
      return { mode: 'brain', icon: '🧠', label: '내 두뇌에서 찾기', why: '내 노트 ' + st.notes + '개를 근거로 답합니다' };
    }
    if (AUTONOMY_RE.test(t)) {
      return { mode: 'hermes', icon: '⚡', label: '자율 엔진', why: '계획 → 실행 → 자기 검증 → 수정까지 스스로' };
    }
    var r = J.route ? J.route(t, { files: [] }) : { mode: 'jarvis' };
    if (r.mode === 'talk') {
      return {
        mode: 'talk', build: !!r.build, reverse: !!r.reverse,
        icon: r.build ? '🛠️' : '💬', label: r.build ? '앱 만들기 · AI TALK' : 'AI 단톡방 토론',
        why: r.build ? '설계 → 검증 → 코드 → 시뮬레이션' : '여러 AI가 각자 답하고 서로 비평한 뒤 하나로'
      };
    }
    if (r.mode === 'dreamteam') {
      return { mode: 'dreamteam', icon: '🚀', label: '4단계 드림팀', why: '조사 → 초안 → 검수 → 완성' };
    }
    return { mode: 'studio', icon: '⚡', label: '바로 답하기', why: '알파가 직접 답합니다' };
  };

  function updateRouteHint() {
    var el = $('kore-route'), ta = $('kore-input');
    if (!el || !ta) return;
    var t = (ta.value || '').trim();
    if (!t) { el.textContent = '✨ 자동 판단'; el.dataset.mode = ''; return; }
    var r = H.route(t);
    el.textContent = r.icon + ' ' + r.label;
    el.dataset.mode = r.mode;
  }

  /* ------------------------------------------------ 말풍선 */
  var ST_ICON = { wait: '⏳', run: '◌', done: '✓', fail: '!', skip: '·', error: '!' };

  function stepsHTML(p) {
    if (!p) return '';
    var rows = (p.steps || []).map(function (s) {
      return '<li class="kstep ' + s.status + '"><i aria-hidden="true">' + (ST_ICON[s.status] || '·') + '</i>' + J.esc(s.label) +
        (s.detail ? '<span>' + J.esc(s.detail) + '</span>' : '') + '</li>';
    }).join('');
    return '<div class="krun' + (p.done ? ' done' : '') + '" data-krun>' +
      '<div class="krun-head">' + (p.done ? '<span class="krun-ok" aria-hidden="true">✓</span>' : '<span class="krun-spin" aria-hidden="true"></span>') + '<b>' + J.esc(p.title || '실행 중') + '</b></div>' +
      (rows ? '<ul class="ksteps">' + rows + '</ul>' : '') +
      (p.note ? '<p class="krun-note">' + J.esc(p.note) + '</p>' : '') +
      '</div>';
  }

  function actionsHTML(m) {
    if (!m.text || m.streaming || m.nokey || m.recover || m.keyfail) return '';
    var b = ['<button class="mini-btn" data-ka="copy">복사</button>',
      '<button class="mini-btn" data-ka="save">저장</button>',
      '<button class="mini-btn" data-ka="brain">🧠 두뇌</button>'];
    if (m.extra && m.extra.module) {
      var mod = m.extra.module;
      var name = { dreamteam: '🚀 드림팀 전체 보기', talk: '💬 AI TALK 열기', hermes: '⚡ 자율 엔진 열기', brain: '🧠 두뇌 열기', studio: '✨ 스튜디오 열기' }[mod] || '자세히 보기';
      b.unshift('<button class="mini-btn go" data-kgo="' + mod + '">' + name + '</button>');
    }
    return '<div class="kacts">' + b.join('') + '</div>';
  }

  function msgNode(m) {
    var el = doc.createElement('div');
    el.className = 'kmsg ' + m.role + (m.error ? ' err' : '');
    el.dataset.id = m.id;
    if (m.role === 'user') {
      el.innerHTML = (m.images && m.images.length ? '<div class="kimg">' + m.images.map(function (src) {
        return '<img src="' + src + '" alt="첨부 사진">';
      }).join('') + '</div>' : '') +
        '<div class="kbubble">' + J.esc(m.text || '(사진)').replace(/\n/g, '<br>') + '</div>';
      return el;
    }
    el.innerHTML =
      '<div class="khead">' + J.avatar('alpha', { size: 'xs' }) + '<b>알파</b>' +
      '<span class="kmeta">' + (m.modeLabel ? J.esc(m.modeLabel) + ' · ' : '') + J.fmtTime(m.at) + '</span>' +
      (m.demo ? '<span class="pill" style="padding:1px 6px;font-size:10px">체험</span>' : '') + '</div>' +
      '<div class="kbody">' + bubbleInner(m) + '</div>';
    bindMsg(el, m);
    return el;
  }

  function bubbleInner(m) {
    if (m.nokey) return J.nokeyCard();
    if (m.recover) return J.aiRecoverCard(m.recover);
    if (m.keyfail) return J.aiKeyCard(m.keyfail, { retry: true });
    var out = '';
    if (m.progress) out += stepsHTML(m.progress);
    if (m.text) out += '<div class="ktext">' + J.md(m.text) + '</div>';
    if (m.routeText) out += '<div class="kroute">' + J.esc(m.routeText) + '</div>';
    if (m.streaming && !m.text) out += '<span class="typing"><i></i><i></i><i></i></span>';
    out += actionsHTML(m);
    return out;
  }

  function bindMsg(el, m) {
    if (m.nokey) J.bindNokeyCard(el, { onTrial: m.retry, onKeys: m.retry });
    if (m.recover) J.bindRecoverCard(el, { onRetry: m.retry });
    if (m.keyfail) J.bindKeyCard(el, { fail: m.keyfail, onRetry: m.retry, onChanged: function () { render(); } });
    el.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-ka],[data-kgo]');
      if (!b) return;
      if (b.dataset.kgo) { J.app.go(b.dataset.kgo); return; }
      var act = b.dataset.ka;
      if (act === 'copy') J.copy(m.text);
      if (act === 'save') J.download('kore-' + Date.now() + '.md', m.text, 'text/markdown');
      if (act === 'brain' && J.parts && J.parts.saveToBrain) {
        J.parts.saveToBrain('home', J.clip(J.plain(m.text), 40) || '알파 답변', m.text);
      }
    });
  }

  function updateBubble(m) {
    var host = $('kore-flow');
    if (!host) return;
    var el = host.querySelector('[data-id="' + m.id + '"]');
    if (!el) return;
    var body = el.querySelector('.kbody');
    if (!body) return;
    body.innerHTML = bubbleInner(m);
    bindMsg(el, m);
  }

  /* ------------------------------------------------ 렌더 */
  function render() {
    paintHead();
    var flow = $('kore-flow');
    if (!flow) return;
    /* v1.6.4 — 대화가 시작되면 마크를 작게 접어 대화 자리를 넓힙니다 */
    var home = $('screen-home');
    if (home) home.classList.toggle('has-msgs', H.msgs.length > 0);
    flow.innerHTML = '';
    H.msgs.forEach(function (m) { flow.appendChild(msgNode(m)); });
    var empty = $('kore-empty');
    if (empty) empty.classList.toggle('hidden', H.msgs.length > 0);
    if (H.msgs.length) scrollBottom();
    else window.scrollTo({ top: 0, behavior: 'auto' });
  }
  H.render = render;

  function scrollBottom() {
    if (J.app && J.app.tab && J.app.tab !== 'home') return;
    requestAnimationFrame(function () {
      var h = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
      window.scrollTo({ top: h, behavior: 'smooth' });
    });
  }

  function core(mode, thinking) {
    var el = $('kore-core');
    if (!el) return;
    el.classList.toggle('thinking', !!thinking);
    el.classList.toggle('mode-talk', !!mode && mode === 'talk');
    el.classList.toggle('mode-limit', !!mode && mode === 'limit');
  }

  function push(m) {
    H.msgs.push(m);
    if (H.msgs.length > MAX_MSGS) H.msgs = H.msgs.slice(-MAX_MSGS);
    save();
    render();
    return m;
  }

  /* ------------------------------------------------ 보내기 */
  async function send(fixed, opts) {
    opts = opts || {};
    if (H.busy) { J.toast('지금 처리 중입니다 — 끝나면 이어서 하세요'); return; }
    var ta = $('kore-input');
    var text = String(fixed != null ? fixed : (ta ? ta.value : '') || '').trim();
    if (!text && !H.img) { if (ta) ta.focus(); return; }
    /* v1.6.4 — “지식 도서관”, “중2 시험”, “AI 논문” → 카테고리 서랍으로 바로 열기 */
    if (!opts.forceAi && !H.img && text.length <= 48 && KNOW_RE.test(text) && J.cat) {
      if (ta) { ta.value = ''; autoGrow(ta); }
      updateRouteHint();
      push({ id: J.uid('ku'), role: 'user', text: text, at: Date.now() });
      push({
        id: J.uid('km'), role: 'kore', modeLabel: '지식 도서관', at: Date.now(),
        text: '**지식 도서관**에서 “‘' + text + '”를 찾아 열었습니다.\n닫으면 이 화면으로 바로 돌아옵니다.',
        extra: { module: 'knowledge' }
      });
      root.setTimeout(function () { try { J.cat.open('knowledge', { q: text }); } catch (e) {} }, 320);
      return;
    }
    var r = H.route(text || '사진을 봐 주세요');
    if (ta) { ta.value = ''; autoGrow(ta); }
    updateRouteHint();

    var imgs = opts.images || (H.img ? [H.img] : []);
    if (!opts.noUserEcho) {
      var um = { id: J.uid('ku'), role: 'user', text: text || '(사진으로 지시)', images: imgs, at: Date.now() };
      push(um);
    }
    H.img = null;
    renderImages();

    if (!J.ai.ready() && r.mode !== 'brain') {
      var nm = { id: J.uid('km'), role: 'kore', text: '', at: Date.now(), nokey: true, mode: r.mode, modeLabel: r.label };
      H._pending = { text: text, mode: r.mode };
      nm.retry = function () {
        H.msgs = H.msgs.filter(function (x) { return x.id !== nm.id; });
        save();
        send(text, { noUserEcho: true, images: imgs });
      };
      push(nm);
      return;
    }

    H.busy = true;
    setSend('stop');
    var m = { id: J.uid('km'), role: 'kore', text: '', at: Date.now(), mode: r.mode, modeLabel: r.label + ' · ' + r.icon, streaming: true, demo: J.demoActive() };
    push(m);
    core(r.mode, true);
    try {
      await run(r, m, text, imgs);
    } catch (e) {
      handleError(m, e);
    } finally {
      m.streaming = false;
      if (m.progress) m.progress.done = true;
      H.busy = false;
      H.abort = null;
      setSend('send');
      core('', false);
      save();
      render();
      if (r.mode === 'studio' || r.mode === 'brain') {
        J.addRecord('jarvis', { id: m.id, refId: m.id, title: J.clip(text || '알파 지시', 40), summary: m.text || '', at: Date.now() });
      }
      /* ⌚ 워치에서 온 지시면 결과를 시계 알림으로 돌려줍니다 (v1.6.1) */
      if (H.watchPending) {
        H.watchPending = false;
        try {
          if (root.AndroidBridge && root.AndroidBridge.replyWatch) {
            root.AndroidBridge.replyWatch(m.text || '처리했습니다');
          }
        } catch (e) {}
      }
    }
  }
  H.send = send;

  async function run(r, m, text, imgs) {
    if (r.mode === 'brain') return runBrain(m, text);
    if (r.mode === 'hermes') return runHermes(m, text);
    if (r.mode === 'dreamteam') return runDreamteam(m, text, imgs);
    if (r.mode === 'talk') return runTalk(m, text, r, imgs);
    return runStudio(m, text, imgs);
  }

  function handleError(m, e) {
    m.streaming = false;
    if (J.isAbort(e)) { m.text = m.text || '(중지했습니다)'; return; }
    if (e && e.kind === 'nokey') { m.nokey = true; m.retry = function () { resend(m); }; return; }
    if (e && e.fail && e.fail.kind === 'limit') {
      m.recover = e.fail;
      m.retry = function () { resend(m); };
      return;
    }
    if (e && e.fail && e.fail.kind === 'key') {
      m.keyfail = e.fail;
      m.retry = function () { resend(m); };
      return;
    }
    m.error = true;
    m.text = '⚠️ ' + (J.aiFriendly ? J.aiFriendly(e) : String(e && e.message || e));
  }

  function resend(m) {
    var idx = H.msgs.indexOf(m);
    var prev = idx > 0 ? H.msgs[idx - 1] : null;
    H.msgs = H.msgs.filter(function (x) { return x !== m; });
    save();
    render();
    if (prev && prev.role === 'user') send(prev.text, { noUserEcho: true, images: prev.images || [] });
  }

  /* ------------------------------------------------ ① 바로 답 (알파) */
  async function runStudio(m, text, imgs) {
    var ctrl = new AbortController();
    H.abort = ctrl;
    var messages = [{ role: 'system', content: ALPHA_SYS }];
    /* 최근 맥락 6개 — 같은 화면의 대화를 이어서 이해합니다 */
    H.msgs.slice(-8, -1).forEach(function (x) {
      if (x.role === 'user' && x.text) messages.push({ role: 'user', content: x.text });
      else if (x.role === 'kore' && x.text && !x.streaming) messages.push({ role: 'assistant', content: J.clip(x.text, 1200) });
    });
    var content = [];
    (imgs || []).forEach(function (src) { content.push({ type: 'image_url', image_url: { url: src } }); });
    content.push({ type: 'text', text: text || '사진을 보고 알려줘' });
    messages.push({ role: 'user', content: content.length === 1 ? content[0].text : content });

    var last = 0;
    var out = await J.ai.ask({
      kind: 'jarvis',
      messages: messages,
      target: J.parts ? J.parts.target('studio') : J.defaultTarget('fast'),
      signal: ctrl.signal,
      maxTokens: 1800,
      onDelta: function (d) {
        m.text = (m.text || '') + d;
        var now = Date.now();
        if (now - last > 70) { last = now; updateBubble(m); }
      },
      onNotice: function (msg) { m.notice = msg; },
      onFallback: function (c) { m.via = (J.SERVICES[c.service] || {}).label; },
      onRoute: function (route) {
        var t = J.aiRelayText ? J.aiRelayText(route) : '';
        if (t) { m.routeText = t; updateBubble(m); }
      }
    });
    m.text = out;
    m.streaming = false;
    updateBubble(m);
    if (J.ST.settings.speak) { if (J.voice) J.voice.speak(out); else if (J.studio && J.studio.speak) J.studio.speak(out); }
  }

  /* ------------------------------------------------ ② 드림팀 (조사 → 완성) */
  async function runDreamteam(m, text, imgs) {
    if (J.dreamteam.running) { m.text = '드림팀이 이미 진행 중입니다. 끝나면 다시 지시해 주세요.'; return; }
    var stages = (J.DT && J.DT.STAGES) || [];
    m.progress = {
      title: '4단계 드림팀 — 조사 → 초안 → 검수 → 완성',
      steps: stages.map(function (s) { return { label: (s.no ? s.no + '. ' : '') + s.label, status: 'wait' }; }),
      note: '뒤에서 자동으로 완주합니다 · 진행은 🚀 드림팀 탭에서도 볼 수 있어요'
    };
    render();
    var poll = setInterval(function () {
      var st = J.dreamteam.status || [];
      var changed = false;
      st.forEach(function (v, i) {
        if (!m.progress.steps[i]) return;
        var map = v === 'done' ? 'done' : v === 'run' ? 'run' : v === 'error' ? 'fail' : 'wait';
        if (m.progress.steps[i].status !== map) { m.progress.steps[i].status = map; changed = true; }
      });
      if (changed) updateBubble(m);
    }, 500);
    try {
      await J.dreamteam.start(text, { intent: J.intent ? J.intent.parse(text) : null, atts: [] });
    } finally {
      clearInterval(poll);
    }
    if (J.app) J.app.paintTab('home');
    var outs = J.dreamteam.outputs || [];
    var final = outs[3] || outs.filter(Boolean).pop() || '';
    if (!final) {
      var failed = (J.dreamteam.status || []).indexOf('error');
      m.text = failed >= 0 ? '⚠️ 드림팀 단계에서 막혔습니다. AI 연결 상태를 확인해 주세요.' : '드림팀이 결과를 만들지 못했습니다.';
      m.error = true;
      return;
    }
    m.progress.steps.forEach(function (s) { if (s.status !== 'fail') s.status = 'done'; });
    var rt = (J.dreamteam.routes || []).filter(Boolean).pop();
    if (rt) m.routeText = rt;
    m.text = final;
    m.extra = { module: 'dreamteam' };
    m.streaming = false;
    updateBubble(m);
  }

  /* ------------------------------------------------ ③ AI TALK (토론·앱 제작) */
  async function runTalk(m, text, r, imgs) {
    if (J.talk.running) { m.text = 'AI들이 아직 답하는 중입니다. 끝나면 다시 지시해 주세요.'; return; }
    m.progress = {
      title: r.build ? '앱 만들기 — 설계 → 검증 → 코드 → 시뮬레이션' : 'AI 단톡방 — 제안 → 비평 → 통합',
      steps: r.build
        ? [{ label: '설계', status: 'wait' }, { label: '교차 검증', status: 'wait' }, { label: '코드 작성', status: 'wait' }, { label: '시뮬레이션', status: 'wait' }]
        : [{ label: '각자 제안', status: 'wait' }, { label: '서로 비평', status: 'wait' }, { label: '하나로 통합', status: 'wait' }],
      note: 'AI 4명이 차례로 답합니다 · 대화 전체는 💬 AI TALK 탭에 남습니다'
    };
    render();
    var roomId = '';
    var poll = setInterval(function () {
      var cur = room();
      if (!cur) return;
      roomId = cur.id;
      var sys = (cur.messages || []).filter(function (x) { return x.type === 'sys'; }).map(function (x) { return String(x.text || ''); }).join(' ');
      var stage = /3단계|완성/.test(sys) ? 3 : /2단계/.test(sys) ? 2 : /1단계/.test(sys) ? 1 : 1;
      var changed = false;
      m.progress.steps.forEach(function (s, i) {
        var st = i + 1 < stage ? 'done' : i + 1 === stage ? 'run' : 'wait';
        if (s.status !== st) { s.status = st; changed = true; }
      });
      if (changed) updateBubble(m);
    }, 700);
    function room() {
      var rooms = (J.ST && J.ST.rooms) || [];
      return rooms.filter(function (x) { return x.id === J.talk.activeId; })[0] || rooms[0];
    }
    try {
      await J.talk.start(text, { build: !!r.build, reverse: !!r.reverse, images: imgs || [], intent: J.intent ? J.intent.parse(text) : null });
    } finally {
      clearInterval(poll);
    }
    if (J.app) J.app.paintTab('home');
    var rm = room();
    var msgs = (rm && rm.messages) || [];
    var ais = msgs.filter(function (x) { return x.type === 'ai' && x.text; });
    var last = ais[ais.length - 1];
    if (r.build && rm && rm.built) {
      var b = rm.built;
      m.text = '**앱이 완성됐습니다** — AI TALK 탭에서 미리보기와 `.html` 저장을 할 수 있습니다.\n\n' +
        '**만든 것**\n' + J.clip(text, 80) + '\n\n' +
        '**확인**\n' + ((b.errors && b.errors.length) ? b.errors.length + '건 자동 수정 이력이 있습니다.' : '오류 없이 완성 단계까지 갔습니다.');
    } else if (last) {
      m.text = last.text;
      if (last.routeText) m.routeText = last.routeText;
    } else {
      m.text = 'AI들이 답하지 못했습니다. AI TALK 탭에서 상태를 확인해 주세요.';
      m.error = true;
    }
    m.progress.steps.forEach(function (s) { s.status = 'done'; });
    m.extra = { module: 'talk', refId: rm ? rm.id : '' };
    m.streaming = false;
    updateBubble(m);
  }

  /* ------------------------------------------------ ④ 두뇌 (내 기억에서) */
  async function runBrain(m, text) {
    var p = J.brain && J.brain.askVault ? J.brain.askVault(text) : null;
    if (p && p.then) await p;
    var a = (J.brain && J.brain.ask) || {};
    m.text = a.answer || '볼트에서 찾지 못했습니다. 두뇌에 노트를 먼저 쌓아 주세요.';
    m.demo = !!a.demo;
    m.extra = { module: 'brain' };
    m.streaming = false;
    updateBubble(m);
  }

  /* ------------------------------------------------ ⑤ 자율 엔진 */
  async function runHermes(m, text) {
    if (J.hermes.busy) { m.text = '자율 엔진이 이미 실행 중입니다. 끝나면 다시 지시해 주세요.'; return; }
    var plan = J.hermes.plan ? J.hermes.plan(text) : null;
    var labels = plan && plan.steps ? plan.steps.map(function (s) { return s.label; }) : ['의도·계획', '실행', '자기 검증', '자가 수정', '스킬 학습'];
    m.progress = {
      title: '자율 엔진 — 계획 → 실행 → 검증 → 수정 → 학습',
      steps: labels.map(function (l) { return { label: l, status: 'wait' }; }),
      note: '위험한 동작(전송·삭제·결제·설치)은 실행 전에 물어봅니다'
    };
    render();
    var poll = setInterval(function () {
      var run = J.hermes.active;
      if (!run) return;
      var changed = false;
      (run.steps || []).forEach(function (s, i) {
        if (!m.progress.steps[i]) return;
        var map = s.status === 'done' ? 'done' : s.status === 'run' ? 'run' : s.status === 'fail' ? 'fail' : s.status === 'skip' ? 'skip' : 'wait';
        if (m.progress.steps[i].status !== map) { m.progress.steps[i].status = map; changed = true; }
        if (s.detail && m.progress.steps[i].detail !== s.detail) { m.progress.steps[i].detail = s.detail; changed = true; }
      });
      if (run.gateWaiting && m.progress.note.indexOf('승인') === -1) { m.progress.note = '승인 대기 — 실행 전 확인 카드를 보고 결정해 주세요'; changed = true; }
      if (changed) updateBubble(m);
    }, 600);
    var run = null;
    try {
      run = await J.hermes.run(text);
    } finally {
      clearInterval(poll);
    }
    if (!run) { m.text = '자율 엔진을 시작하지 못했습니다.'; return; }
    if (run.status === 'blocked') {
      m.text = 'AI 연결이 필요합니다 — 열쇠를 넣거나 체험 모드를 켜 주세요.';
      m.streaming = false;
      updateBubble(m);
      return;
    }
    if (run.status === 'cancelled') {
      m.text = run.answer || '승인하지 않아 실행하지 않았습니다.';
      m.streaming = false;
      updateBubble(m);
      return;
    }
    var pass = (run.checks || []).filter(function (c) { return c.ok; }).length;
    m.text = (run.answer || '') +
      '\n\n---\n**자가 검증** ' + pass + '/' + ((run.checks || []).length || 0) + ' 통과' +
      (run.score != null ? ' · ' + run.score + '점' : '') +
      (run.fixes ? ' · 자가 수정 ' + run.fixes + '회' : '') +
      (run.savedSkill ? '\n**학습한 스킬** ' + run.savedSkill : '') +
      (run.partial ? '\n⚠️ ' + run.partial : '');
    m.extra = { module: 'hermes' };
    m.streaming = false;
    updateBubble(m);
  }

  /* ------------------------------------------------ 입력 · 카메라 · 음성 */
  function autoGrow(ta) {
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 160) + 'px';
  }

  function setSend(state) {
    var b = $('kore-send');
    if (!b) return;
    b.classList.toggle('stop', state === 'stop');
    b.innerHTML = state === 'stop'
      ? '<svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>'
      : '<svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
    b.setAttribute('aria-label', state === 'stop' ? '중지' : '보내기');
  }

  function renderImages() {
    var host = $('kore-atts');
    if (!host) return;
    if (!H.img) { host.hidden = true; host.innerHTML = ''; return; }
    host.hidden = false;
    host.innerHTML = '<div class="att"><img src="' + H.img + '" alt="첨부 사진"><button class="x" aria-label="빼기">✕</button></div>';
    host.querySelector('.x').addEventListener('click', function () { H.img = null; renderImages(); });
  }

  H.receiveSpeech = function (o) {
    var ta = $('kore-input');
    if (!ta || !o) return;
    if (o.error) { J.toast(o.error); return; }
    if (o.text) { ta.value = o.text; autoGrow(ta); updateRouteHint(); J.toast('음성을 받았습니다 — 보내기를 누르세요'); }
  };

  /* v1.6.1 — 음성은 J.voice 한 곳에서: 빠른 인식 → 네이티브 → 고정밀 AI */
  function startVoice() {
    J.haptic(9);
    if (J.voice) { J.voice.listen({ input: 'kore-input', sendId: 'kore-send' }); return; }
    var SR = root.SpeechRecognition || root.webkitSpeechRecognition;
    if (!SR) { J.toast('이 기기에서는 음성 입력을 지원하지 않습니다'); return; }
    try {
      var r = new SR();
      r.lang = 'ko-KR'; r.interimResults = true; r.continuous = false;
      var btn = $('kore-mic');
      if (btn) btn.classList.add('rec');
      r.onresult = function (ev) {
        var t = '';
        for (var i = ev.resultIndex; i < ev.results.length; i++) t += ev.results[i][0].transcript;
        var ta = $('kore-input');
        ta.value = t; autoGrow(ta); updateRouteHint();
      };
      r.onerror = function () { J.toast('음성을 알아듣지 못했습니다'); };
      r.onend = function () { if (btn) btn.classList.remove('rec'); };
      r.start();
    } catch (e) { J.toast('음성 입력을 시작하지 못했습니다'); }
  }

  /* 마이크를 길게 누르면 목소리·인식 설정 (짧게 누르면 듣기) */
  function bindMicHold(btn) {
    if (!btn) return;
    var t = null, held = false;
    function down(e) {
      held = false;
      t = root.setTimeout(function () {
        held = true;
        if (J.voice) J.voice.sheet();
        else J.toast('이 기기에서는 목소리 설정을 열 수 없습니다');
      }, 520);
    }
    function up() { if (t) { root.clearTimeout(t); t = null; } }
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointerleave', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('contextmenu', function (e) { e.preventDefault(); if (J.voice) J.voice.sheet(); });
    btn.addEventListener('click', function (e) { if (held) { e.preventDefault(); e.stopPropagation(); held = false; } });
  }

  /* ------------------------------------------------ 초기화 */
  /* ⌚ 안드로이드 워치 알림 → 알파 (v1.6.1) */
  root.__alphaRemote = function (raw) {
    var text = '';
    try {
      var o = typeof raw === 'string' ? JSON.parse(raw) : raw;
      text = (o && (o.text || o.command)) || '';
    } catch (e) { text = String(raw || ''); }
    text = J.voice ? J.voice.fix(text) : String(text || '').trim();
    if (!text) return;
    if (J.app && J.app.tab !== 'home') J.app.go('home');
    var ta = $('kore-input');
    if (ta) { ta.value = text; autoGrow(ta); updateRouteHint(); }
    H.watchPending = true;
    if (J.toast) J.toast('⌚ 워치에서 온 지시를 처리합니다');
    send(text);
  };

  /* ☎️ 수신 전화 기록 — v1.6.4에서 통화·연락처 권한과 함께 걷어냈습니다 (Play 프로텍트 오탐 방지).
     아래 __alphaCallEvent는 예전 APK가 남긴 호출이 와도 오류 없이 무시하도록 남겨 둡니다. */
  root.__alphaCallEvent = function () { return 0; };

  H.init = function () {
    load();
    var ta = $('kore-input');
    if (!ta) return;
    ta.addEventListener('input', function () { autoGrow(ta); updateRouteHint(); });
    ta.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); }
    });
    $('kore-send').addEventListener('click', function () {
      if (H.busy && H.abort) { H.abort.abort(); return; }
      if (H.busy && J.dreamteam.running) { J.dreamteam.abort && J.dreamteam.abort.abort(); return; }
      send();
    });
    $('kore-mic').addEventListener('click', startVoice);
    bindMicHold($('kore-mic'));
    var vbtn = $('kore-voice');
    if (vbtn) vbtn.addEventListener('click', function () { if (J.voice) J.voice.sheet(); });
    var vchip = doc.querySelector('[data-voice]');
    if (vchip) vchip.addEventListener('click', function () { if (J.voice) J.voice.sheet(); });

    /* v1.6.4 — 카테고리 칩: 눌러야 서랍이 열립니다 */
    var cats = $('kore-cats');
    if (cats) cats.addEventListener('click', function (e) {
      var c = e.target.closest('[data-cat]');
      if (c) {
        J.haptic(6);
        if (J.cat) J.cat.open(c.dataset.cat);
        else if (J.app) J.app.go(c.dataset.cat);
        return;
      }
      var m = e.target.closest('[data-nav="more"]');
      if (m && J.app && J.app.moreSheet) { J.haptic(6); J.app.moreSheet(); }
    });

    /* v1.6.4 — 연결 도구 칩을 누르면 그 AI의 접속 상태 시트 */
    var conn = $('kore-connect');
    if (conn) conn.addEventListener('click', function (e) {
      var b = e.target.closest('[data-aisvc]');
      if (!b) return;
      J.haptic(6);
      if (J.aiBar && J.aiBar.sheet) J.aiBar.sheet(b.dataset.aisvc);
    });
    $('kore-cam').addEventListener('click', function () { $('kore-caminput').click(); });
    $('kore-caminput').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      J.fileToDataUrl(f).then(function (url) { return J.shrinkImage(url, 900); }).then(function (small) {
        H.img = small;
        renderImages();
        J.toast('사진을 붙였습니다 — 지시를 적고 보내세요');
      }).catch(function () { J.toast('사진을 불러오지 못했습니다'); });
    });
    Array.prototype.forEach.call(doc.querySelectorAll('#kore-chips [data-kore]'), function (b) {
      b.addEventListener('click', function () { send(b.dataset.kore); });
    });
    var links = $('kore-empty');
    if (links) links.addEventListener('click', function (e) {
      var w = e.target.closest('[data-wizard]');
      if (w) { openWizard(); return; }
      var n = e.target.closest('[data-nav="more"]');
      if (n) J.app.moreSheet();
    });
    render();
    renderImages();
    updateRouteHint();
  };

  /* 접속 상태가 바뀌면 홈의 현황·인사말도 따라옵니다 */
  H.refreshStatus = function () { paintHead(); };

  if (typeof module !== 'undefined' && module.exports) module.exports = H;
})(typeof window !== 'undefined' ? window : globalThis);
