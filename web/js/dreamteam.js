/* =========================================================
   알파 에이전트 — 드림팀 (4단계 바통 터치 · 자동 완주)
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J;
  var doc = root.document;
  function $(id) { return doc.getElementById(id); }
  var DT = J.DT;

  var D = {
    mode: 'free',
    paid: 'claude',
    topic: '',
    atts: [],
    outputs: ['', '', '', ''],
    status: ['idle', 'idle', 'idle', 'idle'],
    routes: ['', '', '', ''],   /* 단계별 자동 우회 안내 (v1.6.2) */
    running: false,
    auto: true,
    stopAt: -1,
    abort: null,
    final: '',
    intent: null
  };
  J.dreamteam = D;

  function stageAt(i) { return DT.STAGES[i]; }
  function aiOf(stage) { return DT.AIS[stage.ai] || DT.AIS.claude; }

  function targetFor(stage, role) {
    var vendor = stage.ai; // claude | chatgpt | gemini
    var svc = J.vendorService(vendor);
    var wantPaid = D.mode === 'paid' && D.paid === vendor;
    if (wantPaid && J.hasKey(svc)) return J.targetForVendor(vendor, 'strong');
    if (D.mode === 'free') {
      /* v1.6.2 — 공식 무료 엔진 순서(Gemini → Groq → SambaNova → OpenRouter)로 배치 */
      if (J.hasKey(svc)) return { service: svc, model: J.modelFor(svc, role || 'fast') };
      var free = J.FREE_SERVICES || ['gemini', 'openrouter'];
      for (var i = 0; i < free.length; i++) {
        if (J.hasKey(free[i])) return { service: free[i], model: J.modelFor(free[i], role || 'fast') };
      }
      return J.defaultTarget(role || 'fast');
    }
    if (J.hasKey(svc)) return J.targetForVendor(vendor, role || 'fast');
    return J.defaultTarget(role || 'fast');
  }

  /* ------------------------------------------------ 렌더 */
  function render() {
    var host = $('dt-pipe');
    if (!host) return;
    host.innerHTML = DT.STAGES.map(function (st, i) {
      var ai = aiOf(st);
      var status = D.status[i];
      var out = D.outputs[i];
      var cls = status === 'run' ? 'run' : status === 'done' ? 'done' : status === 'error' ? 'error' : '';
      var stateTxt = status === 'run' ? '진행 중' : status === 'done' ? '완료' : status === 'error' ? '다시' : '대기';
      return '<article class="stage ' + cls + ((out || status === 'run') ? ' open' : '') + '" data-stage="' + i + '">' +
        '<div class="st-head">' +
          '<div class="st-ai">' + J.avatar(ai.id, { title: ai.name }) + '</div>' +
          '<div class="st-meta"><b>' + st.no + '. ' + st.label + ' · ' + ai.name + '</b><span>' + J.esc(st.sub) + '</span></div>' +
          '<span class="st-state">' + stateTxt + '</span>' +
        '</div>' +
        '<div class="st-bar ' + (status === 'run' ? '' : 'hide') + '"><i style="width:' + (status === 'run' ? '70%' : '0') + '"></i></div>' +
        (out || status === 'run' ? '<div class="st-out">' + (out ? J.md(out) : '<span class="typing"><i></i><i></i><i></i></span>') + '</div>' : '') +
        (status === 'done' || status === 'error' ? '<div class="st-actions">' +
          '<button class="mini-btn" data-st="copy">복사</button>' +
          '<button class="mini-btn" data-st="edit">고치기</button>' +
          '<button class="mini-btn" data-st="retry">다시 받기</button>' +
          (DT.STAGES[i].ai !== 'gemini' ? '<button class="mini-btn" data-st="web">웹 챗으로</button>' : '') +
          '</div>' : '') +
        (out && i < 3 && D.auto === false && D.status[i] === 'done' && D.status[i + 1] !== 'done'
          ? '<button class="btn soft sm mt8" data-st="next">이어서 ' + (i + 2) + '단계 →</button>' : '') +
        '</article>';
    }).join('');
    // 결과 카드
    var last = D.outputs[3] || '';
    var wrap = $('dt-final-wrap');
    if (last) {
      wrap.hidden = false;
      $('dt-final').innerHTML = '<div class="row" style="gap:10px"><span style="font-size:22px">🏁</span><div class="grow"><div class="card-title">최종 완성본</div><div class="card-sub">바로 복사해서 올릴 수 있습니다</div></div></div>' +
        '<div class="bubble" style="display:block;margin-top:12px;border-color:rgba(16,163,127,.25)">' + J.md(last) + '</div>' +
        '<div class="row wrap mt12">' +
        '<button class="btn primary sm" data-final="copy">복사</button>' +
        '<button class="btn ghost sm" data-final="save">.md 저장</button>' +
        '<button class="btn ghost sm" data-final="speak">읽기</button>' +
        '<button class="btn ghost sm" data-final="again">다시 완주</button>' +
        '</div>';
    } else {
      wrap.hidden = true;
    }
    bind();
  }

  function bind() {
    doc.querySelectorAll('#dt-pipe [data-st]').forEach(function (b) {
      b.addEventListener('click', function () {
        var card = b.closest('[data-stage]');
        var i = +card.dataset.stage;
        var act = b.dataset.st;
        if (act === 'copy') J.copy(D.outputs[i]);
        if (act === 'retry') runFrom(i);
        if (act === 'next') runFrom(i + 1);
        if (act === 'web') openWebChat(i);
        if (act === 'edit') editStage(i);
      });
    });
    var f = $('dt-final');
    if (f) {
      f.querySelectorAll('[data-final]').forEach(function (b) {
        b.addEventListener('click', function () {
          var a = b.dataset.final;
          if (a === 'copy') J.copy(D.outputs[3]);
          if (a === 'save') J.download('dreamteam-' + Date.now() + '.md', '# ' + (D.topic || '드림팀 결과') + '\n\n' + D.outputs[3], 'text/markdown');
          if (a === 'speak') J.studio && J.studio.speak(D.outputs[3]);
          if (a === 'again') start(D.topic, { atts: D.atts });
        });
      });
    }
  }

  function openWebChat(i) {
    var st = stageAt(i);
    var urls = { claude: 'https://claude.ai/new', chatgpt: 'https://chatgpt.com/', gemini: 'https://gemini.google.com/app' };
    var url = urls[st.ai] || 'https://chatgpt.com/';
    J.copy(promptFor(i));
    J.toast('프롬프트를 복사했습니다 — 웹 챗에 붙여넣으세요');
    if (root.AndroidBridge && root.AndroidBridge.openExternal) root.AndroidBridge.openExternal(url);
    else root.open(url, '_blank', 'noopener');
  }

  function editStage(i) {
    J.sheet({
      title: (i + 1) + '단계 결과 고치기',
      body: '<p class="xs muted" style="margin-bottom:8px">고친 내용은 다음 단계의 재료로 쓰입니다.</p>' +
        '<textarea id="edit-ta" style="width:100%;min-height:220px;border-radius:14px;border:1px solid var(--line-2);background:var(--surface);padding:12px;font-size:var(--fs);line-height:1.6;outline:0">' + J.esc(D.outputs[i]) + '</textarea>' +
        '<div class="row mt12"><button class="btn primary grow" id="edit-save">저장</button><button class="btn ghost" id="edit-cancel">취소</button></div>',
      onMount: function (sheet) {
        sheet.querySelector('#edit-cancel').addEventListener('click', J.closeSheet);
        sheet.querySelector('#edit-save').addEventListener('click', function () {
          D.outputs[i] = sheet.querySelector('#edit-ta').value;
          D.status[i] = 'done';
          J.closeSheet();
          render();
          J.toast('고쳤습니다' + (i < 3 ? ' — 이어서 다음 단계를 누르세요' : ''));
        });
      }
    });
  }

  /* ------------------------------------------------ 실행 */
  function promptFor(i) {
    var st = stageAt(i);
    var lines = [];
    if (D.intent) {
      lines.push('[사용자의 진짜 의도]\n· 목적: ' + D.intent.goal + '\n· 대상: ' + D.intent.audience + '\n· 의도: ' + (D.intent.kindLabel || '일반 질문') + '\n· 결과물: ' + D.intent.output);
    }
    lines.push('[주제]\n' + (D.topic || ''));
    var attTxt = D.atts.map(function (a) {
      return a.type === 'text' && a.text ? '[참고 자료 ' + a.name + ']\n' + J.clip(a.text, 3000) : '[참고 파일 ' + a.name + ']';
    }).join('\n\n');
    if (attTxt) lines.push('[참고 자료]\n' + attTxt);
    for (var k = 0; k < i; k++) {
      if (D.outputs[k]) lines.push('[' + (k + 1) + '단계 · ' + stageAt(k).label + ' 결과]\n' + J.clip(D.outputs[k], 4000));
    }
    lines.push('[이번 단계에서 할 일]\n' + st.baton);
    return lines.join('\n\n');
  }

  async function runStage(i) {
    var st = stageAt(i);
    D.status[i] = 'run';
    D.outputs[i] = '';
    D.routes[i] = '';
    render();
    scrollTo(i);
    var card = doc.querySelector('#dt-pipe [data-stage="' + i + '"]');
    var out = card ? card.querySelector('.st-out') : null;
    var ctrl = new AbortController();
    D.abort = ctrl;
    var last = 0;
    try {
      var text = await J.ai.ask({
        kind: 'stage' + (i + 1),
        topic: D.topic,
        messages: [
          { role: 'system', content: st.sys },
          { role: 'user', content: promptFor(i) }
        ],
        target: targetFor(st, i >= 2 ? 'strong' : 'fast'),
        signal: ctrl.signal,
        maxTokens: 2200,
        onDelta: function (d) {
          D.outputs[i] += d;
          var now = Date.now();
          if (now - last > 80) {
            last = now;
            if (out) out.innerHTML = J.md(D.outputs[i]);
          }
        },
        onNotice: function () {},
        onFallback: function () {},
        onRoute: function (route) {
          var t = J.aiRelayText ? J.aiRelayText(route) : '';
          if (t) D.routes[i] = t;
        }
      });
      D.outputs[i] = text;
      D.status[i] = 'done';
      render();
      scrollTo(i);
      return true;
    } catch (e) {
      if (J.isAbort(e)) { D.status[i] = 'idle'; render(); throw e; }
      D.status[i] = 'error';
      D.outputs[i] = '⚠️ ' + J.aiFriendly(e);
      render();
      return false;
    } finally {
      D.abort = null;
    }
  }

  function scrollTo(i) {
    var card = doc.querySelector('#dt-pipe [data-stage="' + i + '"]');
    if (card) card.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  async function runFrom(i) {
    if (D.running) { J.toast('이미 진행 중입니다'); return; }
    D.running = true;
    setRunUI(true);
    try {
      for (var k = i; k < 4; k++) {
        var ok = await runStage(k);
        if (!ok) break;
        if (!D.auto && k < 3) { J.toast((k + 1) + '단계 완료 — 이어서 누르면 다음 단계로 갑니다'); break; }
      }
      finish();
    } catch (e) {
      if (!J.isAbort(e)) J.toast(J.aiFriendly(e));
    } finally {
      D.running = false;
      setRunUI(false);
    }
  }
  D.runFrom = runFrom;

  function finish() {
    if (D.status[3] !== 'done') return;
    var title = J.clip(D.topic || '드림팀 결과', 50);
    var recId = 'dt' + Date.now().toString(36);
    J.addRecord('dreamteam', { id: recId, refId: recId, title: title, summary: D.outputs[3], at: Date.now() });
    /* 🧠 두뇌에 자동 연결 (v1.4.0) — 최종본 전체를 남겨 둡니다 */
    try {
      if (J.brain && J.brain.push) {
        J.brain.push({
          key: 'dt:' + recId, type: 'dreamteam', title: title,
          body: '**주제** ' + (D.topic || '-') +
            (D.outputs[1] ? '\n\n**초안**\n' + D.outputs[1] : '') +
            (D.outputs[2] ? '\n\n**검수**\n' + D.outputs[2] : '') +
            '\n\n**최종 완성본**\n' + D.outputs[3]
        });
      }
    } catch (eHook) {}
    J.toast('4단계 완주 — 최종 완성본이 나왔습니다');
    J.haptic(16);
  }

  function setRunUI(running) {
    var b = $('dt-run');
    if (!b) return;
    b.disabled = running;
    b.textContent = running ? '⏳ 진행 중…' : '🚀 시작';
  }

  function renderIntent() {
    var host = $('dt-intent');
    if (!host) return;
    if (!D.intent) { host.innerHTML = ''; return; }
    host.innerHTML = J.intent.card(D.intent);
    var btn = host.querySelector('[data-intent-edit]');
    if (btn) btn.addEventListener('click', function () {
      J.intent.editSheet(D.intent, function (n) {
        D.intent = n;
        D.topic = n.goal;
        $('dt-topic').value = n.goal;
        renderIntent();
        discoverTools();
        J.toast('의도를 반영했습니다 — 다시 시작하면 적용됩니다');
      });
    });
  }

  async function discoverTools() {
    var host = $('dt-tools');
    if (!host) return;
    if (!D.intent || !D.intent.needsTools) { host.innerHTML = ''; return; }
    host.innerHTML = '<div class="tools-wrap" style="padding:0 var(--pad)"></div>';
    var wrap = host.firstChild;
    await J.tools.discover(D.intent, wrap, {
      onPick: function (repo) {
        D.tools = D.tools || [];
        D.tools.unshift(repo);
        J.toast(repo.name + ' 구조를 참고합니다');
      }
    });
  }

  async function start(topic, opts) {
    opts = opts || {};
    if (D.running) { J.toast('이미 진행 중입니다'); return; }
    if (topic) D.topic = topic;
    if (opts.intent) D.intent = opts.intent;
    else if (!D.intent || D.intent.raw !== topic) D.intent = J.intent ? J.intent.parse(D.topic || topic || '') : null;
    renderIntent();
    discoverTools();
    if (opts.atts) D.atts = opts.atts;
    if (!$('dt-topic').value.trim() && D.topic) $('dt-topic').value = D.topic;
    D.outputs = ['', '', '', ''];
    D.status = ['idle', 'idle', 'idle', 'idle'];
    D.final = '';
    render();
    if (!D.topic.trim()) { J.toast('주제를 먼저 적어 주세요'); $('dt-topic').focus(); return; }
    if (!J.ai.ready()) {
      var host = $('dt-intent');
      if (host) {
        host.innerHTML = J.nokeyCard();
        J.bindNokeyCard(host, { onTrial: function () { start(D.topic, {}); } });
        host.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }
    D.auto = !!J.ST.settings.auto;
    await runFrom(0);
  }
  D.start = start;

  /* ------------------------------------------------ 초기화 */
  D.init = function () {
    var ta = $('dt-topic');
    ta.addEventListener('input', function () {
      D.topic = ta.value;
      ta.style.height = 'auto';
      ta.style.height = Math.min(ta.scrollHeight, 200) + 'px';
    });
    $('dt-run').addEventListener('click', function () {
      if (D.running && D.abort) { D.abort.abort(); return; }
      start(ta.value.trim(), {});
    });
    doc.querySelectorAll('#dt-mode [data-dtmode]').forEach(function (b) {
      b.addEventListener('click', function () {
        D.mode = b.dataset.dtmode;
        J.ST.settings.mode = D.mode;
        J.saveSettings();
        doc.querySelectorAll('#dt-mode [data-dtmode]').forEach(function (x) { x.classList.toggle('on', x === b); });
        $('dt-paid').hidden = D.mode !== 'paid';
        if (D.outputs.some(Boolean)) J.toast('방식이 바뀌었습니다 — 다시 완주하면 적용됩니다');
      });
    });
    doc.querySelectorAll('#dt-paid [data-paid]').forEach(function (b) {
      b.addEventListener('click', function () {
        D.paid = b.dataset.paid;
        J.ST.settings.paidAI = D.paid;
        J.saveSettings();
        doc.querySelectorAll('#dt-paid [data-paid]').forEach(function (x) { x.classList.toggle('on', x === b); });
      });
    });
    $('dt-file').addEventListener('click', function () { $('dt-fileinput').click(); });
    $('dt-fileinput').addEventListener('change', function (e) {
      if (J.studio) J.studio.addFiles(e.target.files);
      // 드림팀 자체 첨부로도 보관
      Array.prototype.slice.call(e.target.files || []).forEach(function (f) {
        if (/\.(txt|md|json|html|js|csv)$/i.test(f.name)) {
          J.fileToText(f).then(function (t) { D.atts.push({ name: f.name, type: 'text', text: t }); J.toast(f.name + ' 첨부'); });
        } else { D.atts.push({ name: f.name, type: 'file' }); J.toast(f.name + ' 첨부'); }
      });
      e.target.value = '';
    });
    $('dt-prompts').addEventListener('click', function () { J.settings && J.settings.showPrompts(); });
    // 저장된 모드 반영
    D.mode = J.ST.settings.mode || 'free';
    D.paid = J.ST.settings.paidAI || 'claude';
    doc.querySelectorAll('#dt-mode [data-dtmode]').forEach(function (x) { x.classList.toggle('on', x.dataset.dtmode === D.mode); });
    $('dt-paid').hidden = D.mode !== 'paid';
    doc.querySelectorAll('#dt-paid [data-paid]').forEach(function (x) { x.classList.toggle('on', x.dataset.paid === D.paid); });
    $('dt-auto-pill').textContent = J.ST.settings.auto ? '⚡ 자동 완주' : '👆 단계마다 확인';
    render();
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = D;
})(typeof window !== 'undefined' ? window : globalThis);
