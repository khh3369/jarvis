/* 1인 AI 드림팀 — 앱 로직
   4단계 바통 터치 파이프라인 · 무료/유료 1개 선택 · 멀티 API 키 보관함 · 복붙 프롬프트 10종 · 작업 기록 */
(function () {
  'use strict';

  var D = window.DTData, DEMO = window.DTDemo;
  var VERSION = '1.0.0';
  var LS = { keys: 'dt.keys.v1', models: 'dt.models.v1', runs: 'dt.runs.v1', prefs: 'dt.prefs.v1' };
  var STAGE_IDS = ['research', 'draft', 'review', 'final'];
  var STAGE_BY_ID = {};
  D.STAGES.forEach(function (s) { STAGE_BY_ID[s.id] = s; });

  var state = {
    mode: 'free',
    paidRole: 'claude',
    keys: {},          // { provider: [ {id, key, at} ] }
    models: {},        // { planKey: { stageId: {provider, model} } }
    runs: [],
    prefs: { purpose: 'blog', auto: true },
    current: null,
    view: 'run',
    promptStep: 'all',
    busy: false,
    sheetOpen: false
  };

  /* ────────────────────────────────────────── 저장 */
  function load() {
    try {
      var k = JSON.parse(localStorage.getItem(LS.keys) || '{}');
      if (k && typeof k === 'object') state.keys = k;
    } catch (e) { state.keys = {}; }
    try {
      var m = JSON.parse(localStorage.getItem(LS.models) || '{}');
      if (m && typeof m === 'object') state.models = m;
    } catch (e) { state.models = {}; }
    try {
      var r = JSON.parse(localStorage.getItem(LS.runs) || '[]');
      if (Array.isArray(r)) state.runs = r;
    } catch (e) { state.runs = []; }
    try {
      var p = JSON.parse(localStorage.getItem(LS.prefs) || '{}');
      if (p && typeof p === 'object') {
        if (p.mode === 'free' || p.mode === 'paid') state.mode = p.mode;
        if (D.PAID_FOCUS[p.paidRole]) state.paidRole = p.paidRole;
        if (p.purpose) state.prefs.purpose = p.purpose;
        if (typeof p.auto === 'boolean') state.prefs.auto = p.auto;
      }
    } catch (e) { /* 기본값 유지 */ }
    if (!state.keys || typeof state.keys !== 'object') state.keys = {};
    ['openrouter', 'gemini', 'openai', 'anthropic'].forEach(function (id) {
      if (!Array.isArray(state.keys[id])) state.keys[id] = [];
    });
  }
  function saveKeys() { try { localStorage.setItem(LS.keys, JSON.stringify(state.keys)); } catch (e) {} }
  function saveModels() { try { localStorage.setItem(LS.models, JSON.stringify(state.models)); } catch (e) {} }
  function saveRuns() { try { localStorage.setItem(LS.runs, JSON.stringify(state.runs.slice(0, 40))); } catch (e) {} }
  function savePrefs() {
    try {
      localStorage.setItem(LS.prefs, JSON.stringify({
        mode: state.mode, paidRole: state.paidRole,
        purpose: state.prefs.purpose, auto: state.prefs.auto
      }));
    } catch (e) {}
  }

  /* ────────────────────────────────────────── 유틸 */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function uid() { return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function maskKey(k) {
    var s = String(k || '');
    if (s.length <= 8) return '••••';
    return s.slice(0, 4) + '••••' + s.slice(-4);
  }
  function planKey() { return state.mode === 'free' ? 'free' : state.paidRole; }

  function planFor(stageId) {
    var saved = (state.models[planKey()] || {})[stageId];
    if (saved && saved.provider && D.PROVIDERS[saved.provider]) return saved;
    var base = state.mode === 'free'
      ? D.DEFAULT_MODELS.free[stageId]
      : D.DEFAULT_MODELS.paid[state.paidRole][stageId];
    return { provider: base.provider, model: base.model };
  }
  function setPlan(stageId, patch) {
    var key = planKey();
    if (!state.models[key]) state.models[key] = {};
    var cur = planFor(stageId);
    state.models[key][stageId] = { provider: patch.provider || cur.provider, model: patch.model || cur.model };
    saveModels();
  }

  function keysOf(provider) { return (state.keys[provider] || []).filter(function (x) { return x && x.key; }); }
  function primaryKey(provider) { var a = keysOf(provider); return a.length ? a[0].key : ''; }
  function hasAnyKey() {
    return ['openrouter', 'gemini', 'openai', 'anthropic'].some(function (p) { return !!primaryKey(p); });
  }
  function freeFallback(stageId) {
    if (stageId === 'research') return 'google/gemma-4-31b-it:free';
    if (stageId === 'review') return 'nvidia/nemotron-3-ultra-550b-a55b:free';
    return 'particle-ai/particle-1:free';
  }

  /* 단계 실행 계획: 키가 없으면 무료 대체 → 그것도 없으면 체험 데모 */
  function resolveStage(stageId) {
    var plan = planFor(stageId);
    var key = primaryKey(plan.provider);
    if (key) return { provider: plan.provider, model: plan.model, key: key, demo: false, note: '' };

    // 키가 없는 단계는 무료 구간으로 대신 시도합니다.
    var fbProvider = plan.provider === 'gemini' ? 'openrouter' : 'gemini';
    var fbKey = primaryKey(fbProvider);
    if (fbKey && fbProvider === 'gemini') {
      return { provider: 'gemini', model: 'gemini-2.5-flash', key: fbKey, demo: false,
        note: D.PROVIDERS[plan.provider].label + ' 키가 없어 Gemini 무료로 대신합니다.' };
    }
    var orKey = primaryKey('openrouter');
    if (orKey) {
      return { provider: 'openrouter', model: freeFallback(stageId), key: orKey, demo: false,
        note: D.PROVIDERS[plan.provider].label + ' 키가 없어 OpenRouter 무료 모델로 대신합니다.' };
    }
    return { provider: plan.provider, model: plan.model, key: '', demo: true, note: '키가 없어 체험 데모로 진행합니다.' };
  }

  /* ────────────────────────────────────────── 토스트·시트 */
  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('show');
      setTimeout(function () { el.hidden = true; }, 220);
    }, 1900);
  }

  function openSheet(title, build) {
    var sheet = $('#sheet');
    $('#sheet-title').textContent = title;
    var body = $('#sheet-body');
    body.innerHTML = '';
    build(body);
    sheet.hidden = false;
    state.sheetOpen = true;
  }
  function closeSheet() {
    $('#sheet').hidden = true;
    state.sheetOpen = false;
  }

  function copyText(text) {
    var t = String(text || '');
    if (!t) { toast('복사할 내용이 없습니다'); return Promise.resolve(false); }
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = t;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        ta.style.top = '0';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, ta.value.length);
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return ok;
      } catch (e) { return false; }
    }
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      return navigator.clipboard.writeText(t).then(function () { return true; }).catch(fallback);
    }
    return Promise.resolve(fallback());
  }
  function copyWithToast(text, label) {
    return copyText(text).then(function (ok) {
      toast(ok ? (label || '복사했어요') : '복사가 막혔어요 — 길게 눌러 선택해 주세요');
      return ok;
    });
  }

  /* ────────────────────────────────────────── 마크다운 */
  var mdToHtml = (window.DTMd && window.DTMd.mdToHtml) || function (s) { return esc(s); };

  /* ────────────────────────────────────────── AI 호출 */
  function friendlyError(status, provider, detail) {
    var label = D.PROVIDERS[provider] ? D.PROVIDERS[provider].label : provider;
    var e = new Error(detail || '');
    e.status = status || 0;
    if (status === 0) {
      e.title = '📡 서버에 연결하지 못했어요';
      e.friendly = '인터넷 연결이나 주소를 확인한 뒤 다시 시도해 주세요.';
    } else if (status === 401 || status === 403) {
      e.title = '🔑 API 키가 맞지 않아요';
      e.friendly = label + ' 키를 다시 확인해 주세요. 키 앞자리가 서비스와 맞는지도 봐 주세요.';
    } else if (status === 402) {
      e.title = '💳 크레딧이 모자라요';
      e.friendly = label + ' 계정에 결제·충전이 필요합니다. 무료 모드로 바꾸면 계속 쓸 수 있어요.';
    } else if (status === 404) {
      e.title = '🧩 주소와 모델이 짝이 안 맞아요';
      e.friendly = '모델 이름을 확인하거나 "무료 조합"으로 바꿔 보세요.';
    } else if (status === 429) {
      e.title = '⏱️ 무료 한도를 다 썼어요';
      e.friendly = '1~2분 뒤에 다시 하거나 다른 무료 모델로 바꿔 주세요.';
    } else if (status >= 500) {
      e.title = '🛠️ AI 회사 서버가 잠시 불안정해요';
      e.friendly = '잠시 뒤 다시 시도해 주세요.';
    } else {
      e.title = '⚠️ 응답을 받지 못했어요';
      e.friendly = (detail || '잠시 뒤 다시 시도해 주세요.');
    }
    return e;
  }

  function timeoutSignal(ms) {
    if (typeof AbortController === 'undefined') return null;
    var ctl = new AbortController();
    setTimeout(function () { ctl.abort(); }, ms || 90000);
    return ctl.signal;
  }

  function callModel(o) {
    var p = D.PROVIDERS[o.provider];
    if (!p) return Promise.reject(friendlyError(0, o.provider, '알 수 없는 제공사'));
    var url, headers, body;

    if (o.provider === 'anthropic') {
      url = p.base + '/messages';
      headers = {
        'content-type': 'application/json',
        'x-api-key': o.key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      };
      body = {
        model: o.model,
        max_tokens: o.maxTokens || 2000,
        temperature: typeof o.temperature === 'number' ? o.temperature : 0.4,
        system: o.system,
        messages: [{ role: 'user', content: o.user }]
      };
    } else {
      url = p.base.replace(/\/+$/, '') + '/chat/completions';
      headers = { 'content-type': 'application/json', 'authorization': 'Bearer ' + o.key };
      if (o.provider === 'openrouter') {
        // HTTP 헤더 값은 ISO-8859-1만 허용됩니다(한글 제목은 fetch 자체가 실패).
        headers['HTTP-Referer'] = 'https://khh3369.github.io/jarvis/dreamteam/';
        headers['X-Title'] = 'AI Dream Team';
      }
      body = {
        model: o.model,
        temperature: typeof o.temperature === 'number' ? o.temperature : 0.4,
        max_tokens: o.maxTokens || 2000,
        messages: [
          { role: 'system', content: o.system },
          { role: 'user', content: o.user }
        ]
      };
    }

    var signal = timeoutSignal(95000);
    return fetch(url, {
      method: 'POST', headers: headers, body: JSON.stringify(body), signal: signal || undefined
    }).then(function (res) {
      return res.text().then(function (text) {
        var data = null;
        try { data = JSON.parse(text); } catch (e) {}
        if (!res.ok) {
          var detail = '';
          if (data && data.error) detail = (data.error.message || data.error.type || JSON.stringify(data.error)).slice(0, 300);
          else detail = String(text || '').slice(0, 200);
          throw friendlyError(res.status, o.provider, detail);
        }
        var content = '';
        if (o.provider === 'anthropic') {
          if (data && Array.isArray(data.content)) {
            content = data.content.map(function (c) { return c.text || ''; }).join('\n');
          }
        } else if (data && data.choices && data.choices[0]) {
          var c = data.choices[0];
          content = (c.message && c.message.content) || c.text || '';
          if (Array.isArray(content)) content = content.map(function (x) { return x.text || ''; }).join('\n');
        }
        content = String(content || '').trim();
        if (!content) {
          var err = friendlyError(0, o.provider, '빈 답');
          err.title = '🫥 AI가 빈 답을 보냈어요';
          err.friendly = '같은 단계를 한 번 더 실행하거나 다른 모델로 바꿔 보세요.';
          throw err;
        }
        return content;
      });
    }).catch(function (e) {
      if (e && (e.status !== undefined)) throw e;
      if (e && e.name === 'AbortError') {
        var t = friendlyError(0, o.provider, '시간 초과');
        t.title = '⏱️ 응답이 너무 늦어요';
        t.friendly = '네트워크가 느리거나 모델이 오래 걸렸습니다. 다시 시도해 주세요.';
        throw t;
      }
      throw friendlyError(0, o.provider, e && e.message);
    });
  }

  /* ────────────────────────────────────────── 실행 */
  function newRun(topic, url, draftInput, demoOnly) {
    return {
      id: uid(),
      createdAt: new Date().toISOString(),
      topic: topic,
      url: url,
      draftInput: draftInput,
      purpose: state.prefs.purpose,
      mode: state.mode,
      paidRole: state.mode === 'paid' ? state.paidRole : '',
      demoOnly: !!demoOnly,
      steps: (function () {
        var steps = {};
        var pending = state.pendingBaton || {};
        D.STAGES.forEach(function (st) {
          if (pending[st.id]) steps[st.id] = { status: 'idle', baton: pending[st.id] };
        });
        return steps;
      })(),
      saved: false
    };
  }

  function stageInput(id) {
    var c = state.current;
    if (!c) return '';
    var parts = [];
    parts.push('[주제]\n' + c.topic);
    if (c.url) parts.push('[참고 링크]\n' + c.url);
    if (c.draftInput) parts.push('[사용자가 준 자료]\n' + c.draftInput);
    if (id === 'research') {
      parts.push('[용도]\n' + (purposeLabel(c.purpose)));
      parts.push('[요청]\n위 주제를 조사해서 팀장이 초안을 쓸 수 있는 팩트와 소재를 정리해 주세요.');
    } else if (id === 'draft') {
      parts.push('[1단계 조사 결과]\n' + ((c.steps.research && c.steps.research.output) || '(없음)'));
      parts.push('[용도]\n' + purposeLabel(c.purpose));
      parts.push('[요청]\n위 팩트만 재료로 초안을 써 주세요. 확인되지 않은 내용은 만들지 마세요.');
    } else if (id === 'review') {
      parts.push('[2단계 초안]\n' + ((c.steps.draft && c.steps.draft.output) || '(없음)'));
      parts.push('[용도]\n' + purposeLabel(c.purpose));
      parts.push('[요청]\n위 초안을 냉정하게 검수하고 썸네일 아이디어를 내 주세요.');
    } else if (id === 'final') {
      parts.push('[2단계 초안]\n' + ((c.steps.draft && c.steps.draft.output) || '(없음)'));
      parts.push('[3단계 검수 의견]\n' + ((c.steps.review && c.steps.review.output) || '(없음)'));
      parts.push('[용도]\n' + purposeLabel(c.purpose));
      parts.push('[요청]\n검수 의견을 반영해 최종 완성본으로 합쳐 주세요.');
    }
    return parts.join('\n\n');
  }
  function purposeLabel(p) {
    return { blog: '블로그 글', card: '인스타 카드뉴스 8장', script: '유튜브 대본', doc: '제안서·기획서' }[p] || '블로그 글';
  }

  function buildPrompt(id) {
    var st = STAGE_BY_ID[id];
    var step = (state.current.steps[id] || {});
    var baton = step.baton || st.baton;
    return '[' + st.label + ' · ' + D.AIS[st.ai].name + ']\n' + baton + '\n\n' + stageInput(id);
  }

  function demoOutput(id) {
    var c = state.current;
    var ctx = { topic: c.topic, url: c.url, draftInput: c.draftInput, purpose: c.purpose };
    if (id === 'research') return DEMO.research(ctx).text;
    if (id === 'draft') {
      var r = DEMO.research(ctx).text;
      var d = DEMO.draft(ctx);
      c._demoDraft = d;
      return d.text;
    }
    if (id === 'review') return DEMO.review(ctx, c._demoDraft || DEMO.draft(ctx)).text;
    if (id === 'final') {
      var dd = c._demoDraft || DEMO.draft(ctx);
      var rv = (c.steps.review && c.steps.review.output) || DEMO.review(ctx, dd).text;
      return DEMO.final(ctx, dd, rv).text;
    }
    return '';
  }

  function runStage(id) {
    var c = state.current;
    if (!c) return Promise.resolve();
    var st = STAGE_BY_ID[id];
    var prev = c.steps[id] || {};
    var step = {
      status: 'running', output: prev.output || '', provider: '', model: '',
      demo: false, note: '', error: null, baton: prev.baton || st.baton, at: Date.now()
    };
    c.steps[id] = step;
    renderPipeline();

    var plan = resolveStage(id);
    step.provider = plan.provider;
    step.model = plan.model;

    if (plan.demo || c.demoOnly) {
      return new Promise(function (resolve) {
        setTimeout(function () {
          step.demo = true;
          step.note = plan.demo ? plan.note : '체험 데모';
          step.status = 'done';
          step.output = demoOutput(id);
          step.at = Date.now();
          renderPipeline();
          maybeSaveRun();
          resolve();
        }, 700 + Math.random() * 500);
      });
    }

    var prompt = buildPrompt(id);
    var req = {
      provider: plan.provider, model: plan.model, key: plan.key,
      system: st.sys, user: prompt, maxTokens: id === 'research' ? 1400 : 2200,
      temperature: id === 'review' ? 0.5 : 0.35
    };
    return callModel(req).then(function (text) {
      step.status = 'done';
      step.demo = false;
      step.note = plan.note || '';
      step.output = text;
      step.at = Date.now();
      renderPipeline();
      maybeSaveRun();
    }).catch(function (e) {
      step.status = 'error';
      step.error = {
        title: e.title || '⚠️ 응답을 받지 못했어요',
        message: e.friendly || e.message || '',
        code: e.status || 0
      };
      renderPipeline();
    });
  }

  function nextStageId(id) {
    var idx = STAGE_IDS.indexOf(id);
    return idx >= 0 && idx < STAGE_IDS.length - 1 ? STAGE_IDS[idx + 1] : null;
  }
  function stageDone(id) { return state.current && state.current.steps[id] && state.current.steps[id].status === 'done'; }

  function startRun(opts) {
    if (state.busy) return;
    var topic = String(($('#in-topic') || {}).value || '').trim();
    var url = String(($('#in-url') || {}).value || '').trim();
    var draftInput = String(($('#in-draft') || {}).value || '').trim();
    if (!topic) {
      toast('주제를 먼저 적어 주세요');
      var t = $('#in-topic');
      if (t) { t.focus(); }
      return;
    }
    if (url && !/^https?:\/\//i.test(url)) {
      toast('링크는 http:// 또는 https:// 로 시작해야 해요');
      return;
    }
    state.current = newRun(topic, url, draftInput, !!(opts && opts.demo));
    state.busy = true;
    $('#hero').hidden = true;
    $('#run-form').hidden = true;
    renderPipeline();
    renderRunHead();
    scrollToRunHead();
    // 1단계는 항상 바로 시작하고, 자동 진행이면 이어서 4단계까지 갑니다.
    runStage('research').then(function () {
      var err = state.current.steps.research && state.current.steps.research.status === 'error';
      if (state.prefs.auto && !err) {
        runChain(1);
      } else {
        state.busy = false;
        renderPipeline();
        renderRunHead();
      }
    });
  }

  function runChain(startIdx) {
    var ids = STAGE_IDS.slice(startIdx);
    var i = 0;
    function next() {
      if (i >= ids.length) { state.busy = false; renderPipeline(); renderRunHead(); return; }
      var id = ids[i++];
      runStage(id).then(function () {
        var step = state.current.steps[id];
        if (step && step.status === 'error') {
          state.busy = false;
          renderPipeline(); renderRunHead();
          return;
        }
        next();
      });
    }
    next();
  }

  function runOne(id) {
    if (state.busy) return;
    state.busy = true;
    renderPipeline();
    runStage(id).then(function () {
      state.busy = false;
      renderPipeline();
      renderRunHead();
    });
  }

  /* ────────────────────────────────────────── 기록 저장 */
  function runMarkdown(c) {
    var lines = [];
    lines.push('# ' + (c.topic || '드림팀 작업'));
    lines.push('');
    lines.push('- 만든 때: ' + new Date(c.createdAt).toLocaleString('ko-KR'));
    lines.push('- 모드: ' + (c.mode === 'free' ? '완전 무료 조합' : '유료 1개 · ' + (D.AIS[c.paidRole] ? D.AIS[c.paidRole].name : '')));
    lines.push('- 용도: ' + purposeLabel(c.purpose));
    if (c.url) lines.push('- 링크: ' + c.url);
    lines.push('');
    D.STAGES.forEach(function (st) {
      var step = c.steps[st.id];
      if (!step || !step.output) return;
      lines.push('---');
      lines.push('## ' + st.no + '단계 · ' + st.label + ' (' + D.AIS[st.ai].name + ')');
      if (step.provider) {
        lines.push('*실제 호출: ' + (D.PROVIDERS[step.provider] ? D.PROVIDERS[step.provider].label : step.provider) + ' · ' + step.model + (step.demo ? ' · 체험 데모' : '') + '*');
      }
      lines.push('');
      lines.push('> 바통: ' + (step.baton || st.baton));
      lines.push('');
      lines.push(step.output);
      lines.push('');
    });
    return lines.join('\n');
  }

  function completed(c) { return STAGE_IDS.every(function (id) { return c && c.steps[id] && c.steps[id].status === 'done'; }); }

  function maybeSaveRun() {
    var c = state.current;
    if (!c || !completed(c) || c.saved) return;
    saveCurrentRun();
  }
  function saveCurrentRun() {
    var c = state.current;
    if (!c) return;
    var copy = JSON.parse(JSON.stringify(c, function (k, v) { return k === '_demoDraft' ? undefined : v; }));
    copy.saved = true;
    var idx = state.runs.findIndex(function (r) { return r.id === copy.id; });
    if (idx >= 0) state.runs[idx] = copy; else state.runs.unshift(copy);
    state.runs = state.runs.slice(0, 40);
    c.saved = true;
    saveRuns();
    renderHistory();
    toast('작업 기록에 저장했어요');
  }

  function deleteRun(id) {
    state.runs = state.runs.filter(function (r) { return r.id !== id; });
    saveRuns();
    renderHistory();
    toast('기록을 지웠어요');
  }

  function downloadText(name, text) {
    if (window.AndroidBridge && typeof window.AndroidBridge.saveText === 'function') {
      try {
        var ok = window.AndroidBridge.saveText(name, text);
        if (ok !== false) return true;
      } catch (e) {}
    }
    try {
      var blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ────────────────────────────────────────── 렌더: 실행 */
  function renderRunHead() {
    var head = $('#run-head');
    var c = state.current;
    if (!c) { head.hidden = true; return; }
    head.hidden = false;
    $('#run-title').textContent = c.topic;
    var done = STAGE_IDS.filter(stageDone).length;
    var modeTxt = c.mode === 'free' ? '완전 무료 조합' : '유료 1개 · ' + D.AIS[c.paidRole].name;
    $('#run-meta').textContent = modeTxt + ' · ' + done + '/4 단계';
    var auto = $('#auto-run');
    if (auto && auto.checked !== state.prefs.auto) auto.checked = state.prefs.auto;
  }

  function statusInfo(step) {
    if (!step) return { cls: '', text: '대기' };
    if (step.status === 'running') return { cls: 'running', text: '진행 중' };
    if (step.status === 'error') return { cls: 'error', text: '오류' };
    if (step.status === 'done') return step.demo ? { cls: 'demo', text: '데모 완료' } : { cls: 'done', text: '완료' };
    return { cls: '', text: '대기' };
  }

  function stageCard(st, idx) {
    var c = state.current;
    var step = c ? c.steps[st.id] : null;
    var si = statusInfo(step);
    var ai = D.AIS[st.ai];
    var plan = planFor(st.id);
    var modelText = step && step.model ? step.model : plan.model;
    var stepProv = step && D.PROVIDERS[step.provider] ? D.PROVIDERS[step.provider] : null;
    var providerText = stepProv ? stepProv.label : (step && step.demo ? '체험 데모' : D.PROVIDERS[plan.provider].label);
    if (step && step.demo) {
      providerText = '체험 데모';
      modelText = '키를 넣으면 ' + plan.model;
    } else if (step && step.provider === 'webchat') {
      providerText = '웹 챗';
      modelText = '붙여넣은 답변';
    }

    var cls = 'stage';
    if (step) {
      if (step.status === 'done') cls += step.demo ? ' demo' : ' done';
      else if (step.status === 'running') cls += ' running';
      else if (step.status === 'error') cls += ' error';
    }

    var h = [];
    h.push('<div class="' + cls + '" data-stage="' + st.id + '">');
    h.push('<div class="stage-dot" aria-hidden="true">' + (step && step.status === 'done' ? '✓' : st.no) + '</div>');
    h.push('<div class="stage-card">');

    h.push('<div class="stage-top">');
    h.push('<div class="stage-ai ' + st.ai + '" aria-hidden="true">' + ai.emoji + '</div>');
    h.push('<div class="stage-heading">');
    h.push('<span class="st-label">' + st.no + '단계 · ' + ai.name + ' · ' + esc(ai.duty.split('·')[0].trim()) + '</span>');
    h.push('<span class="st-title">' + esc(st.heading) + '</span>');
    h.push('<span class="st-sub">' + esc(st.sub) + '</span>');
    h.push('</div>');
    h.push('<div class="stage-right">');
    h.push('<span class="pill ' + si.cls + '">' + si.text + '</span>');
    h.push('</div>');
    h.push('</div>');
    h.push('<div class="stage-model"><span class="model-chip" title="' + esc(providerText + ' · ' + modelText) + '">' + esc(providerText) + ' · ' + esc(modelText) + '</span></div>');

    // 바통 문장
    var baton = (step && step.baton) || st.baton;
    h.push('<div class="baton-box">');
    h.push('<div class="bb-label">🪄 바통 문장 <button type="button" class="pmore" data-act="edit-baton" data-stage="' + st.id + '">수정</button></div>');
    h.push('<div class="bb-text">' + esc(baton) + '</div>');
    h.push('</div>');

    if (step && step.note && !step.demo) {
      h.push('<div class="out-wrap"><p class="stage-note">' + esc(step.note) + '</p></div>');
    }

    if (step && step.output) {
      h.push('<div class="out-wrap"><div class="out' + (step.status === 'done' ? ' clamp' : '') + '" data-out="' + st.id + '">');
      if (step.demo) h.push('<span class="demo-flag">체험 데모 결과 · 실제 AI 응답 아님</span>');
      h.push(mdToHtml(step.output));
      h.push('</div>');
      if (step.status === 'done') {
        h.push('<button type="button" class="pmore" data-act="expand" data-stage="' + st.id + '">결과 전체 보기</button>');
      }
      h.push('</div>');
    }

    if (step && step.status === 'running') {
      h.push('<div class="stage-progress"><span class="spinner"></span>' + esc(providerText) + '에 요청 중… (' + esc(modelText) + ')</div>');
    }

    if (step && step.status === 'error') {
      h.push('<div class="stage-error"><b>' + esc(step.error.title) + '</b>' + esc(step.error.message));
      h.push('<div class="fixes">');
      h.push('<button type="button" class="btn tiny" data-act="goto-keys">키 넣기</button>');
      h.push('<button type="button" class="btn tiny" data-act="stage-demo" data-stage="' + st.id + '">이 단계만 데모로</button>');
      h.push('<button type="button" class="btn tiny" data-act="goto-mode">무료 조합으로</button>');
      h.push('</div></div>');
    }

    // 액션
    h.push('<div class="stage-actions">');
    if (!step || step.status === 'idle') {
      h.push('<button type="button" class="btn primary sm wide" data-act="run-stage" data-stage="' + st.id + '">▶ ' + st.no + '단계 실행</button>');
    } else if (step.status === 'running') {
      h.push('<button type="button" class="btn sm wide" disabled>진행 중…</button>');
    } else {
      if (step.status === 'error') {
        h.push('<button type="button" class="btn primary sm wide" data-act="run-stage" data-stage="' + st.id + '">🔁 다시</button>');
        h.push('<button type="button" class="btn sm" data-act="webchat" data-stage="' + st.id + '">↗ 웹 챗</button>');
      } else {
        h.push('<button type="button" class="btn sm" data-act="run-stage" data-stage="' + st.id + '">🔁 다시</button>');
        h.push('<button type="button" class="btn sm" data-act="copy-stage" data-stage="' + st.id + '">📋 복사</button>');
        h.push('<button type="button" class="btn sm" data-act="edit-output" data-stage="' + st.id + '">✏️ 수정</button>');
        h.push('<button type="button" class="btn sm" data-act="webchat" data-stage="' + st.id + '">↗ 웹 챗</button>');
        var nx = nextStageId(st.id);
        if (nx) {
          h.push('<button type="button" class="btn primary sm wide" data-act="run-next" data-stage="' + nx + '">➡️ ' + STAGE_BY_ID[nx].no + '단계 · ' + D.AIS[STAGE_BY_ID[nx].ai].name + '에게 바통 넘기기</button>');
        }
      }
    }
    h.push('</div>');

    h.push('</div></div>');
    return h.join('');
  }

  function renderPipeline() {
    var wrap = $('#pipeline');
    renderRunHead();
    if (!state.current) {
      wrap.innerHTML = '';
      $('#final-wrap').innerHTML = '';
      return;
    }
    wrap.innerHTML = D.STAGES.map(stageCard).join('');
    renderFinal();
  }

  function renderFinal() {
    var c = state.current, wrap = $('#final-wrap');
    if (!c) { wrap.innerHTML = ''; return; }
    var finalStep = c.steps.final;
    if (!finalStep || finalStep.status !== 'done') { wrap.innerHTML = ''; return; }
    var title = '';
    var m = finalStep.output.match(/^##\s*최종 제목\s*\n+([^\n]+)/m);
    if (m) title = m[1].replace(/[*#]/g, '').trim();
    if (!title) title = c.topic;
    wrap.innerHTML = [
      '<div class="final-card">',
      '<div class="fc-kicker">4단계 완료 · 최종 완성본</div>',
      '<h3>드림팀 합본이 나왔습니다</h3>',
      '<div class="fc-title">' + esc(title) + '</div>',
      finalStep.demo ? '<div class="fc-note">체험 데모 결과입니다. 🔑 키를 넣으면 같은 흐름이 실제 AI로 돌아갑니다.</div>' : '',
      '<div class="fc-actions">',
      '<button type="button" class="btn solid sm" data-act="copy-all">📋 전체 복사</button>',
      '<button type="button" class="btn sm" data-act="export-run">💾 .md로 저장</button>',
      '<button type="button" class="btn sm" data-act="open-final">🔍 크게 보기</button>',
      '<button type="button" class="btn sm" data-act="save-run">📜 기록에 저장</button>',
      '</div></div>'
    ].join('');
  }

  /* ────────────────────────────────────────── 렌더: 무료/유료 */
  function renderMode() {
    $$('#mode-grid .mode-card').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-mode') === state.mode);
    });
    var chip = $('#mode-chip');
    chip.textContent = state.mode === 'free' ? '무료 조합' : '유료·' + D.AIS[state.paidRole].name;

    var paidCard = $('#paid-card');
    paidCard.hidden = state.mode !== 'paid';
    if (state.mode === 'paid') {
      $('#paid-list').innerHTML = ['claude', 'chatgpt', 'gemini'].map(function (role) {
        var ai = D.AIS[role];
        var f = D.PAID_FOCUS[role];
        var on = state.paidRole === role;
        return [
          '<button type="button" class="paid-item' + (on ? ' on' : '') + '" data-role="' + role + '">',
          '<span class="pi-emoji" aria-hidden="true">' + ai.emoji + '</span>',
          '<span class="pi-text"><b>' + ai.name + ' 1개만</b><small>' + esc(f.why) + '</small></span>',
          '<span class="pi-price">' + (on ? '✓ 선택' : '고르기') + '</span>',
          '</button>'
        ].join('');
      }).join('');
      var focus = D.PAID_FOCUS[state.paidRole];
      $('#paid-note').innerHTML = '지금은 <b>' + D.AIS[focus.ai].name + '</b>만 유료, 나머지 단계는 무료 구간으로 돌아갑니다. ' +
        '결제가 부담되면 언제든 <b>완전 무료 조합</b>으로 바꿀 수 있어요.';
    }

    renderStageMap();
    renderKeyVault();
    renderPaidGuide();
  }

  function renderStageMap() {
    $('#stage-map').innerHTML = D.STAGES.map(function (st) {
      var plan = planFor(st.id);
      var prov = D.PROVIDERS[plan.provider];
      var focus = state.mode === 'paid' ? D.PAID_FOCUS[state.paidRole] : null;
      var isPaidStage = !!(focus && focus.stages.indexOf(st.id) !== -1 && ['anthropic', 'openai', 'gemini'].indexOf(plan.provider) !== -1);
      var opts = Object.keys(D.PROVIDERS).map(function (id) {
        return '<option value="' + id + '"' + (id === plan.provider ? ' selected' : '') + '>' + D.PROVIDERS[id].label + '</option>';
      }).join('');
      var listId = 'ml-' + st.id;
      var sug = (D.MODEL_SUGGEST[plan.provider] || []).map(function (m) {
        return '<option value="' + esc(m) + '"></option>';
      }).join('');
      return [
        '<div class="sm-row">',
        '<span class="sm-emoji" aria-hidden="true">' + D.AIS[st.ai].emoji + '</span>',
        '<div class="sm-body">',
        '<div class="sm-title">' + st.no + '단계 ' + st.label + ' · ' + D.AIS[st.ai].name +
          (isPaidStage ? '<span class="paid-tag">유료</span>' : '<span class="free-tag">무료</span>') + '</div>',
        '<div class="sm-controls">',
        '<select data-act="pick-provider" data-stage="' + st.id + '" aria-label="' + st.label + ' 제공사">' + opts + '</select>',
        '<input type="text" list="' + listId + '" data-act="pick-model" data-stage="' + st.id + '" value="' + esc(plan.model) + '" aria-label="' + st.label + ' 모델" placeholder="모델 이름">',
        '</div>',
        '<datalist id="' + listId + '">' + sug + '</datalist>',
        '<span class="sm-hint">실제 호출: ' + prov.label + ' · ' + esc(plan.model) + (keysOf(plan.provider).length ? ' · 키 있음' : ' · 키 없음') + '</span>',
        '</div></div>'
      ].join('');
    }).join('');
  }

  function renderKeyVault() {
    var provs = ['openrouter', 'gemini', 'openai', 'anthropic'];
    $('#key-vault').innerHTML = provs.map(function (id) {
      var p = D.PROVIDERS[id];
      var list = keysOf(id);
      var chips = list.map(function (k, i) {
        return '<span class="kv-chip' + (i === 0 ? ' primary' : '') + '" data-act="primary-key" data-provider="' + id + '" data-keyid="' + esc(k.id) + '" title="누르면 이 키를 주 키로 씁니다">' +
          '<b>' + (i === 0 ? '주 키' : '#' + (i + 1)) + '</b> ' + esc(maskKey(k.key)) +
          '<button type="button" data-act="del-key" data-provider="' + id + '" data-keyid="' + esc(k.id) + '" aria-label="키 삭제">✕</button></span>';
      }).join('');
      return [
        '<div class="kv-item" data-provider="' + id + '">',
        '<div class="kv-head">',
        '<span class="kv-emoji" aria-hidden="true">' + p.emoji + '</span>',
        '<div class="kv-name">' + p.label + '<small>' + esc(p.keyHint) + '</small></div>',
        '<span class="kv-state ' + (list.length ? 'ok' : 'none') + '">' + (list.length ? '연결됨' : '없음') + '</span>',
        '</div>',
        '<div class="kv-row">',
        '<input type="password" inputmode="text" autocomplete="off" spellcheck="false" data-key-input="' + id + '" placeholder="' + p.label + ' API 키 붙여넣기" aria-label="' + p.label + ' 키">',
        '<button type="button" class="btn tiny primary" data-act="add-key" data-provider="' + id + '">저장</button>',
        '</div>',
        '<div class="kv-saved">' + chips + '</div>',
        '<div class="kv-row" style="margin-top:7px;gap:10px;align-items:center">',
        '<a class="kv-link" href="' + p.keyPage + '" target="_blank" rel="noopener">키 발급 받기 ↗</a>',
        (list.length ? '<button type="button" class="btn tiny" data-act="test-key" data-provider="' + id + '">연결 확인</button>' : ''),
        '</div>',
        '</div>'
      ].join('');
    }).join('');
  }

  function renderPaidGuide() {
    var role = state.paidRole;
    var ai = D.AIS[role];
    var focus = D.PAID_FOCUS[role];
    var provMap = { claude: 'anthropic', chatgpt: 'openai', gemini: 'gemini' };
    var prov = D.PROVIDERS[provMap[role]];
    var stageNames = focus.stages.map(function (s) { return STAGE_BY_ID[s].no + '단계 ' + STAGE_BY_ID[s].label; }).join(', ');
    var steps = [
      ['키 발급', prov.label + ' 콘솔에서 API 키를 만들고 결제(또는 충전)를 켭니다.', prov.keyPage, '키 발급 페이지 열기'],
      ['키 저장', '위 키 보관함의 ' + prov.label + ' 칸에 붙여넣고 저장합니다. 이 기기에만 저장됩니다.', '', ''],
      ['모드 확인', '지금 화면에서 ' + ai.name + ' 1개를 고르면 ' + stageNames + '만 유료로 돌고, 나머지는 무료 구간으로 돌아갑니다.', '', '']
    ];
    var html = steps.map(function (s, i) {
      return [
        '<div class="guide-step">',
        '<span class="gs-no">' + (i + 1) + '</span>',
        '<div class="gs-body"><b>' + s[0] + '</b><span>' + esc(s[1]) + '</span>',
        s[2] ? '<div><a class="btn tiny" href="' + s[2] + '" target="_blank" rel="noopener">' + s[3] + '</a></div>' : '',
        '</div></div>'
      ].join('');
    }).join('');
    html += '<div class="guide-box"><b>구독 대신 API 종량제</b>를 쓰면 쓴 만큼만 냅니다. ' +
      '매달 정해진 구독료가 부담이면, 팀장 1개만 결제하고 나머지는 무료 모델로 돌리는 이 조합이 가장 오래 갑니다.' +
      (state.mode === 'free' ? '<br><br>지금은 <b>완전 무료 조합</b>입니다. 키를 넣어도 무료 모델만 호출합니다.' : '') +
      '</div>';
    $('#paid-guide').innerHTML = html;
  }

  /* ────────────────────────────────────────── 렌더: 프롬프트 */
  function renderPrompts() {
    // 치트시트
    $('#cheat').innerHTML = ['claude', 'chatgpt', 'gemini'].map(function (id) {
      var ai = D.AIS[id];
      return [
        '<div class="cheat-row">',
        '<span class="cr-emoji" aria-hidden="true">' + ai.emoji + '</span>',
        '<div><b>' + ai.name + ' · ' + ai.title + '</b><span>' + ai.strengths.join(' · ') + '</span></div>',
        '</div>'
      ].join('');
    }).join('');

    // 바통 3문장
    $('#baton-list').innerHTML = [
      ['제미나이 → 클로드', '방금 조사한 팩트야. 이걸로 비개발자용 글 초안 잡아줘.'],
      ['클로드 → 챗GPT', '팀장이 쓴 초안이야. 논리 빈틈 3개랑 썸네일 아이디어 뽑아줘.'],
      ['챗GPT → 클로드', '이 검수 의견 반영해서 최종 완성본으로 깔끔하게 합쳐줘.']
    ].map(function (b) {
      return [
        '<div class="baton-item">',
        '<div class="bi-text"><small>' + esc(b[0]) + '</small>' + esc(b[1]) + '</div>',
        '<button type="button" class="btn tiny" data-act="copy-baton" data-text="' + esc(b[1]) + '">복사</button>',
        '</div>'
      ].join('');
    }).join('');

    var list = D.PROMPTS.filter(function (p) {
      return state.promptStep === 'all' || String(p.step) === String(state.promptStep);
    });
    $('#prompt-list').innerHTML = list.map(function (p) {
      var ai = D.AIS[p.ai];
      return [
        '<article class="pcard" data-prompt="' + p.id + '">',
        '<div class="pcard-top"><span class="pbadge ' + p.ai + '">' + esc(p.badge) + '</span>',
        '<span class="pbadge ' + p.ai + '" style="background:#f4f6f1;color:#5d6f66">' + ai.name + '</span></div>',
        '<h4>' + esc(p.title) + '</h4>',
        '<p class="pwhen">' + esc(p.when) + '</p>',
        '<div class="pbody clip" data-body="' + p.id + '">' + esc(p.body) + '</div>',
        '<button type="button" class="pmore" data-act="toggle-body" data-prompt="' + p.id + '">전문 보기</button>',
        '<div class="pactions">',
        '<button type="button" class="btn primary sm" data-act="copy-prompt" data-prompt="' + p.id + '">📋 프롬프트 복사</button>',
        '<button type="button" class="btn sm" data-act="open-webchat" data-ai="' + p.ai + '" data-prompt="' + p.id + '">↗ 웹 챗 열기</button>',
        '</div>',
        '<p class="ptip"><b>팁</b> ' + esc(p.tip) + '</p>',
        '</article>'
      ].join('');
    }).join('');
  }

  /* ────────────────────────────────────────── 렌더: 기록 */
  function renderHistory() {
    var tools = $('#history-tools');
    if (!state.runs.length) {
      tools.innerHTML = '';
      $('#history-list').innerHTML = '<div class="empty"><b>아직 저장된 작업이 없습니다</b>드림팀을 끝까지 실행하면 자동으로 저장됩니다.</div>';
      return;
    }
    tools.innerHTML = [
      '<button type="button" class="btn sm" data-act="export-all">💾 전체 .md로 저장</button>',
      '<button type="button" class="btn sm danger" data-act="clear-runs">전체 지우기</button>'
    ].join('');
    $('#history-list').innerHTML = state.runs.map(function (r) {
      var when = new Date(r.createdAt);
      var modeTxt = r.mode === 'free' ? '무료 조합' : '유료 1개 · ' + (D.AIS[r.paidRole] ? D.AIS[r.paidRole].name : '');
      var done = STAGE_IDS.filter(function (id) { return r.steps[id] && r.steps[id].status === 'done'; }).length;
      var preview = (r.steps.final && r.steps.final.output) || (r.steps.draft && r.steps.draft.output) || '';
      preview = preview.replace(/[#*>|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
      return [
        '<article class="hitem" data-run="' + r.id + '">',
        '<div class="hitem-top"><div style="flex:1;min-width:0">',
        '<div class="hitem-title">' + esc(r.topic) + '</div>',
        '<div class="hitem-meta">' + when.toLocaleString('ko-KR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' · ' + done + '/4단계</div>',
        '</div><span class="hitem-mode">' + esc(modeTxt) + '</span></div>',
        '<div class="hitem-preview">' + esc(preview) + '…</div>',
        '<div class="hitem-actions">',
        '<button type="button" class="btn sm" data-act="open-run" data-run="' + r.id + '">열기</button>',
        '<button type="button" class="btn sm" data-act="export-one" data-run="' + r.id + '">.md 저장</button>',
        '<button type="button" class="btn sm danger" data-act="delete-run" data-run="' + r.id + '">삭제</button>',
        '</div></article>'
      ].join('');
    }).join('');
  }

  /* ────────────────────────────────────────── 탭 */
  function switchView(v) {
    state.view = v;
    ['run', 'mode', 'prompts', 'history'].forEach(function (name) {
      var el = $('#view-' + name);
      if (el) el.hidden = name !== v;
    });
    $$('#tabbar button').forEach(function (b) {
      var on = b.getAttribute('data-tab') === v;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    window.scrollTo(0, 0);
    if (v === 'mode') renderMode();
    if (v === 'prompts') renderPrompts();
    if (v === 'history') renderHistory();
  }

  /* ────────────────────────────────────────── 시트들 */
  function sheetEditBaton(stageId) {
    var st = STAGE_BY_ID[stageId];
    var c = state.current;
    var cur = (c && c.steps[stageId] && c.steps[stageId].baton) || st.baton;
    openSheet('바통 문장 수정 — ' + st.no + '단계', function (body) {
      var wrap = document.createElement('div');
      wrap.className = 'field';
      wrap.innerHTML = '<span class="field-label">다음 AI에게 건네는 한 줄</span>' +
        '<textarea id="baton-input" rows="4">' + esc(cur) + '</textarea>' +
        '<p class="note">이 문장이 실제 요청의 맨 앞에 붙습니다. 짧고 구체적일수록 결과가 좋아집니다.</p>';
      body.appendChild(wrap);
      var actions = document.createElement('div');
      actions.className = 'sheet-actions';
      actions.innerHTML = '<button type="button" class="btn" data-act="reset-baton">기본 문장</button>' +
        '<button type="button" class="btn primary" data-act="save-baton">저장</button>';
      body.appendChild(actions);
      actions.querySelector('[data-act="reset-baton"]').onclick = function () {
        $('#baton-input').value = st.baton;
      };
      actions.querySelector('[data-act="save-baton"]').onclick = function () {
        var v = $('#baton-input').value.trim() || st.baton;
        if (!c) {
          // 실행 전이면 이 세션의 기본값으로만 보관합니다.
          state.pendingBaton = state.pendingBaton || {};
          state.pendingBaton[stageId] = v;
        } else {
          c.steps[stageId] = c.steps[stageId] || { status: 'idle', output: '' };
          c.steps[stageId].baton = v;
        }
        closeSheet();
        renderPipeline();
        toast('바통 문장을 저장했어요');
      };
    });
  }

  function sheetWebchat(stageId) {
    var c = state.current;
    var prompt = c ? buildPrompt(stageId) : '';
    openSheet('웹 챗으로 넘기기', function (body) {
      var p = document.createElement('p');
      p.textContent = '프롬프트를 복사하고 웹 챗을 엽니다. 답변을 받아 아래에 붙여넣으면 이 단계 결과가 됩니다.';
      body.appendChild(p);
      var list = document.createElement('div');
      list.className = 'sheet-list';
      [['claude', 'Claude', 'https://claude.ai/new'], ['chatgpt', 'ChatGPT', 'https://chatgpt.com/'], ['gemini', 'Gemini', 'https://gemini.google.com/app']]
        .forEach(function (x) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn';
          b.textContent = '↗ ' + x[1] + ' 열고 프롬프트 복사';
          b.onclick = function () {
            copyText(prompt).then(function () {
              window.open(x[2], '_blank', 'noopener');
              toast(x[1] + ' 열었어요 · 프롬프트를 붙여넣으세요');
            });
          };
          list.appendChild(b);
        });
      body.appendChild(list);
      var field = document.createElement('label');
      field.className = 'field';
      field.innerHTML = '<span class="field-label">답변 붙여넣기</span><textarea id="paste-back" rows="5" placeholder="웹 챗에서 받은 답변을 여기에 붙여넣으세요"></textarea>';
      body.appendChild(field);
      var actions = document.createElement('div');
      actions.className = 'sheet-actions';
      actions.innerHTML = '<button type="button" class="btn" data-act="copy-only">프롬프트만 복사</button>' +
        '<button type="button" class="btn primary" data-act="apply-paste">이 결과로 저장</button>';
      body.appendChild(actions);
      actions.querySelector('[data-act="copy-only"]').onclick = function () { copyWithToast(prompt, '프롬프트를 복사했어요'); };
      actions.querySelector('[data-act="apply-paste"]').onclick = function () {
        var v = $('#paste-back').value.trim();
        if (!v) { toast('붙여넣은 답변이 없습니다'); return; }
        if (!c) { toast('먼저 주제를 넣고 실행을 시작해 주세요'); return; }
        c.steps[stageId] = c.steps[stageId] || { status: 'idle' };
        c.steps[stageId].status = 'done';
        c.steps[stageId].output = v;
        c.steps[stageId].demo = false;
        c.steps[stageId].provider = 'webchat';
        c.steps[stageId].model = '웹 챗 답변';
        c.steps[stageId].note = '웹 챗에서 받은 답변을 붙여넣었습니다.';
        c.steps[stageId].at = Date.now();
        closeSheet();
        renderPipeline();
        maybeSaveRun();
        toast('이 단계 결과로 저장했어요');
      };
    });
  }

  function sheetEditOutput(stageId) {
    var c = state.current;
    var step = c && c.steps[stageId];
    if (!step || !step.output) return;
    openSheet('결과 직접 수정', function (body) {
      var f = document.createElement('label');
      f.className = 'field';
      f.innerHTML = '<span class="field-label">이 글을 다음 AI에게 넘깁니다</span>' +
        '<textarea id="output-input" rows="12" style="font-size:13px">' + esc(step.output) + '</textarea>' +
        '<p class="note">고친 내용이 다음 단계의 입력이 됩니다.</p>';
      body.appendChild(f);
      var actions = document.createElement('div');
      actions.className = 'sheet-actions';
      actions.innerHTML = '<button type="button" class="btn" data-act="cancel">취소</button>' +
        '<button type="button" class="btn primary" data-act="save-output">저장</button>';
      body.appendChild(actions);
      actions.querySelector('[data-act="cancel"]').onclick = closeSheet;
      actions.querySelector('[data-act="save-output"]').onclick = function () {
        var v = $('#output-input').value.trim();
        if (!v) { toast('내용이 비어 있습니다'); return; }
        step.output = v;
        step.edited = true;
        closeSheet();
        renderPipeline();
        toast('수정한 내용을 저장했어요');
      };
    });
  }

  function sheetFinal() {
    var c = state.current;
    var step = c && c.steps.final;
    if (!step || !step.output) return;
    openSheet('최종 완성본', function (body) {
      var div = document.createElement('div');
      div.className = 'out';
      div.innerHTML = mdToHtml(step.output);
      body.appendChild(div);
      var actions = document.createElement('div');
      actions.className = 'sheet-actions';
      actions.innerHTML = '<button type="button" class="btn" data-act="copy">📋 복사</button>' +
        '<button type="button" class="btn primary" data-act="export">💾 .md 저장</button>';
      body.appendChild(actions);
      actions.querySelector('[data-act="copy"]').onclick = function () { copyWithToast(step.output, '최종 완성본을 복사했어요'); };
      actions.querySelector('[data-act="export"]').onclick = function () {
        downloadText(safeName(c.topic) + '.md', runMarkdown(c));
        toast('파일로 저장했어요');
      };
    });
  }

  function scrollToRunHead() {
    var head = $('#run-head');
    if (!head || head.hidden) return;
    var y = head.getBoundingClientRect().top + window.pageYOffset - 64;
    window.scrollTo(0, Math.max(0, y));
  }

  function safeName(s) {
    return String(s || 'dreamteam').replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '-').slice(0, 40) || 'dreamteam';
  }

  /* ────────────────────────────────────────── 키 처리 */
  function addKey(provider) {
    if (!D.PROVIDERS[provider]) { toast('알 수 없는 서비스입니다'); return; }
    if (!Array.isArray(state.keys[provider])) state.keys[provider] = [];
    var input = $('[data-key-input="' + provider + '"]');
    if (!input) return;
    var v = input.value.trim().replace(/\s+/g, '');
    if (!v) { toast('키를 붙여넣어 주세요'); return; }
    if (v.length < 12) { toast('키가 너무 짧습니다. 다시 확인해 주세요'); return; }
    if (keysOf(provider).some(function (k) { return k.key === v; })) { toast('이미 저장된 키입니다'); return; }
    state.keys[provider].push({ id: uid(), key: v, at: Date.now() });
    saveKeys();
    input.value = '';
    renderKeyVault();
    renderStageMap();
    toast(D.PROVIDERS[provider].label + ' 키를 저장했어요 (이 기기에만)');
  }
  function delKey(provider, keyId) {
    state.keys[provider] = (state.keys[provider] || []).filter(function (k) { return k.id !== keyId; });
    saveKeys();
    renderKeyVault();
    renderStageMap();
    toast('키를 지웠어요');
  }
  function setPrimaryKey(provider, keyId) {
    var list = state.keys[provider] || [];
    var idx = list.findIndex(function (k) { return k.id === keyId; });
    if (idx <= 0) return;
    var item = list.splice(idx, 1)[0];
    list.unshift(item);
    saveKeys();
    renderKeyVault();
    renderStageMap();
    toast('이 키를 주 키로 바꿨어요');
  }
  function testKey(provider) {
    var key = primaryKey(provider);
    if (!key) { toast('저장된 키가 없습니다'); return; }
    var p = D.PROVIDERS[provider];
    var url, headers;
    if (provider === 'anthropic') {
      url = p.base + '/models';
      headers = { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' };
    } else {
      url = p.base.replace(/\/+$/, '') + '/models';
      headers = { 'authorization': 'Bearer ' + key };
    }
    toast('연결 확인 중…');
    fetch(url, { method: 'GET', headers: headers }).then(function (r) {
      if (r.ok) { toast('✅ ' + p.label + ' 키가 작동합니다'); return; }
      if (r.status === 401 || r.status === 403) { toast('🔑 키가 맞지 않아요 (HTTP ' + r.status + ')'); return; }
      toast('응답 HTTP ' + r.status + ' — 키는 저장돼 있습니다');
    }).catch(function () {
      toast('📡 연결 확인 실패 — 인터넷을 확인해 주세요');
    });
  }

  /* ────────────────────────────────────────── 이벤트 */
  function bind() {
    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-act]');
      var tab = e.target.closest('#tabbar button');
      if (tab) { switchView(tab.getAttribute('data-tab')); return; }

      var modeBtn = e.target.closest('#mode-grid .mode-card');
      if (modeBtn) {
        setMode(modeBtn.getAttribute('data-mode'));
        return;
      }
      var roleBtn = e.target.closest('#paid-list .paid-item');
      if (roleBtn) {
        state.paidRole = roleBtn.getAttribute('data-role');
        savePrefs();
        renderMode();
        renderPipeline();
        toast(D.AIS[state.paidRole].name + ' 1개 유료로 설정했어요');
        return;
      }
      var chip = e.target.closest('#purpose-chips .chip');
      if (chip) {
        state.prefs.purpose = chip.getAttribute('data-purpose');
        $$('#purpose-chips .chip').forEach(function (b) { b.classList.toggle('on', b === chip); });
        savePrefs();
        return;
      }
      var pf = e.target.closest('#prompt-filter .chip');
      if (pf) {
        state.promptStep = pf.getAttribute('data-step');
        $$('#prompt-filter .chip').forEach(function (b) { b.classList.toggle('on', b === pf); });
        renderPrompts();
        return;
      }
      if (e.target.closest('#mode-chip')) { switchView('mode'); return; }
      if (e.target.closest('#sheet-close') || e.target.closest('[data-close]')) { closeSheet(); return; }
      if (!t) return;

      var act = t.getAttribute('data-act');
      var stageId = t.getAttribute('data-stage');
      var provider = t.getAttribute('data-provider');

      switch (act) {
        case 'run-stage': runOne(stageId); break;
        case 'run-next': runOne(stageId); break;
        case 'stage-demo':
          if (!state.current) return;
          state.current.steps[stageId] = state.current.steps[stageId] || {};
          state.current.steps[stageId].status = 'running';
          renderPipeline();
          setTimeout(function () {
            var s = state.current.steps[stageId];
            s.output = demoOutput(stageId);
            s.status = 'done'; s.demo = true; s.provider = 'demo'; s.model = '체험 데모';
            s.note = '이 단계만 데모로 채웠습니다.'; s.at = Date.now();
            renderPipeline(); maybeSaveRun();
          }, 500);
          break;
        case 'copy-stage': {
          var st = state.current && state.current.steps[stageId];
          if (st && st.output) copyWithToast(st.output, '결과를 복사했어요');
          break;
        }
        case 'edit-output': sheetEditOutput(stageId); break;
        case 'edit-baton': sheetEditBaton(stageId); break;
        case 'webchat': sheetWebchat(stageId); break;
        case 'expand': {
          var box = $('[data-out="' + stageId + '"]');
          if (box) {
            box.classList.toggle('clamp');
            t.textContent = box.classList.contains('clamp') ? '결과 전체 보기' : '접기';
          }
          break;
        }
        case 'goto-keys': switchView('mode'); setTimeout(function () {
          var el = $('[data-provider="' + (planFor(stageId).provider) + '"]');
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 120); break;
        case 'goto-mode': switchView('mode'); break;
        case 'copy-all': {
          var c = state.current;
          if (c && c.steps.final) copyWithToast(runMarkdown(c), '전체를 복사했어요');
          break;
        }
        case 'export-run': {
          var c2 = state.current;
          if (c2) { downloadText(safeName(c2.topic) + '.md', runMarkdown(c2)); toast('파일로 저장했어요'); }
          break;
        }
        case 'open-final': sheetFinal(); break;
        case 'save-run': saveCurrentRun(); break;
        case 'add-key': addKey(provider); break;
        case 'del-key': delKey(provider, t.getAttribute('data-keyid')); break;
        case 'primary-key': setPrimaryKey(provider, t.getAttribute('data-keyid')); break;
        case 'test-key': testKey(provider); break;
        case 'copy-prompt': {
          var pid = t.getAttribute('data-prompt');
          var pr = D.PROMPTS.filter(function (x) { return x.id === pid; })[0];
          if (pr) copyWithToast(pr.body, '프롬프트를 복사했어요');
          break;
        }
        case 'copy-baton': copyWithToast(t.getAttribute('data-text'), '문장을 복사했어요'); break;
        case 'toggle-body': {
          var body = $('[data-body="' + t.getAttribute('data-prompt') + '"]');
          if (body) {
            body.classList.toggle('clip');
            body.classList.toggle('open');
            t.textContent = body.classList.contains('clip') ? '전문 보기' : '접기';
          }
          break;
        }
        case 'open-webchat': {
          var aiId = t.getAttribute('data-ai');
          var prm = D.PROMPTS.filter(function (x) { return x.id === t.getAttribute('data-prompt'); })[0];
          var urls = { claude: 'https://claude.ai/new', chatgpt: 'https://chatgpt.com/', gemini: 'https://gemini.google.com/app' };
          copyText(prm ? prm.body : '').then(function () {
            window.open(urls[aiId] || urls.claude, '_blank', 'noopener');
            toast('프롬프트를 복사하고 웹 챗을 열었어요');
          });
          break;
        }
        case 'open-run': {
          var run = state.runs.filter(function (r) { return r.id === t.getAttribute('data-run'); })[0];
          if (run) {
            state.current = JSON.parse(JSON.stringify(run));
            switchView('run');
            $('#hero').hidden = true;
            $('#run-form').hidden = true;
            renderPipeline();
            scrollToRunHead();
            toast('기록을 열었어요');
          }
          break;
        }
        case 'export-one': {
          var r1 = state.runs.filter(function (r) { return r.id === t.getAttribute('data-run'); })[0];
          if (r1) { downloadText(safeName(r1.topic) + '.md', runMarkdown(r1)); toast('파일로 저장했어요'); }
          break;
        }
        case 'delete-run': deleteRun(t.getAttribute('data-run')); break;
        case 'clear-runs':
          openSheet('기록 전체 지우기', function (body) {
            var p = document.createElement('p');
            p.textContent = '저장된 ' + state.runs.length + '개 기록을 모두 지웁니다. 되돌릴 수 없습니다.';
            body.appendChild(p);
            var a = document.createElement('div');
            a.className = 'sheet-actions';
            a.innerHTML = '<button type="button" class="btn" id="cl-cancel">취소</button><button type="button" class="btn danger" id="cl-ok">전체 지우기</button>';
            body.appendChild(a);
            a.querySelector('#cl-cancel').onclick = closeSheet;
            a.querySelector('#cl-ok').onclick = function () {
              state.runs = [];
              saveRuns();
              closeSheet();
              renderHistory();
              toast('기록을 모두 지웠어요');
            };
          });
          break;
        case 'export-all': {
          var all = state.runs.map(runMarkdown).join('\n\n\n');
          downloadText('dreamteam-runs-' + new Date().toISOString().slice(0, 10) + '.md', all);
          toast('전체 기록을 저장했어요');
          break;
        }
      }
    });

    document.addEventListener('change', function (e) {
      var t = e.target;
      var act = t.getAttribute && t.getAttribute('data-act');
      if (act === 'pick-provider') {
        var sid = t.getAttribute('data-stage');
        var prov = t.value;
        var model = (D.MODEL_SUGGEST[prov] || [])[0] || planFor(sid).model;
        if (prov === 'anthropic') model = 'claude-sonnet-5';
        setPlan(sid, { provider: prov, model: model });
        renderStageMap();
        renderPipeline();
      } else if (act === 'pick-model') {
        var sid2 = t.getAttribute('data-stage');
        var v = t.value.trim();
        if (v) { setPlan(sid2, { model: v }); renderStageMap(); renderPipeline(); }
      } else if (t.id === 'auto-run') {
        state.prefs.auto = !!t.checked;
        savePrefs();
      }
    });

    var form = $('#run-form');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      startRun({});
    });
    $('#btn-demo').addEventListener('click', function () {
      if (!$('#in-topic').value.trim()) $('#in-topic').value = '1인 사업자가 AI 3대장으로 카드뉴스 만드는 법';
      startRun({ demo: true });
    });

    var newRunBtn = $('#btn-new-run');
    if (newRunBtn) newRunBtn.addEventListener('click', function () {
      state.current = null;
      state.busy = false;
      $('#hero').hidden = false;
      $('#run-form').hidden = false;
      $('#run-head').hidden = true;
      renderPipeline();
      window.scrollTo(0, 0);
      toast('새 주제를 넣어 주세요');
    });

    var topic = $('#in-topic');
    topic.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); startRun({}); }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.sheetOpen) closeSheet();
    });
  }

  function setMode(mode) {
    if (mode !== 'free' && mode !== 'paid') return;
    state.mode = mode;
    savePrefs();
    renderMode();
    renderPipeline();
    toast(mode === 'free' ? '완전 무료 조합으로 바꿨어요' : '유료 1개 모드 · ' + D.AIS[state.paidRole].name + '만 유료');
  }

  /* ────────────────────────────────────────── 시작 */
  function init() {
    load();
    // 저장된 바통 문장은 실행이 시작될 때 단계 기본값으로 들어갑니다.
    bind();
    $$('#purpose-chips .chip').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-purpose') === state.prefs.purpose);
    });
    var auto = $('#auto-run');
    if (auto) auto.checked = state.prefs.auto;
    renderMode();
    renderHistory();
    renderPrompts();
    switchView('run');
    $('#mode-chip').textContent = state.mode === 'free' ? '무료 조합' : '유료·' + D.AIS[state.paidRole].name;

    if (!hasAnyKey()) {
      var hint = $('#run-hint');
      if (hint) hint.innerHTML = '키가 없어도 됩니다. <b>체험 데모</b>로 4단계 흐름을 먼저 보고, 마음에 들면 키를 넣으세요.';
    }

    // APK(WebView) 안에서는 앱 자산을 그대로 쓰고, 업데이트가 캐시에 가리지 않도록 서비스워커를 쓰지 않습니다.
    var inApp = !!window.AndroidBridge;
    if (!inApp && 'serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  // 테스트용 노출
  window.__DT = {
    state: state, mdToHtml: mdToHtml, maskKey: maskKey, planFor: planFor, resolveStage: resolveStage,
    demoOutput: demoOutput, runStage: runStage, startRun: startRun, runMarkdown: runMarkdown,
    setMode: setMode, addKey: addKey, primaryKey: primaryKey, switchView: switchView,
    VERSION: VERSION, keysOf: keysOf
  };
})();
