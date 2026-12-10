/* =========================================================
   알파 에이전트 — engine
   한 번 넣은 열쇠로 알파·드림팀·AI TALK가 함께 씁니다.
   429·키 거절·모델 없음·네트워크 끊김을 스스로 넘깁니다.
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J = root.J || {};

  var cooldown = {};            // key fp -> until  (429 무료 한도)
  var badKeys = {};             // key fp -> until  (401/403 열쇠 거절 — 한도와 구분)
  var globalLimit = 0;          // 무료 한도(429)로 쉬는 중인 시각
  var serviceLimit = {};        // service -> {until, at, ms, basis, detail} (v1.6.0 · 기기에 저장)
  var limitT = null;            // 한도 카운트다운 틱
  var limitListeners = [];      // 한도가 풀릴 때 알림
  var lastFail = null;          // 마지막 실패 {service, model, kind, status, detail}
  var lastRoute = null;         // 마지막 성공 경로 {service, model, relay:[...]} (v1.6.2)
  var activity = {};            // service -> 지금 호출 중인 수 (실시간 접속 상태 바)
  var activityListeners = [];
  function fp(key) { return String(key || '').slice(0, 8) + '|' + String(key || '').length; }
  J.aiKeysSpent = function () { cooldown = {}; badKeys = {}; globalLimit = 0; };

  /* ---------------------------------------------- 실시간 호출 상태 (v1.4.3)
     어떤 AI가 지금 실제로 불리고 있는지 화면(접속 상태 바)이 바로 알 수 있게 합니다. */
  function emitActivity() {
    activityListeners.forEach(function (fn) {
      try { fn(J.aiBusyServices()); } catch (e) {}
    });
  }
  J.aiBusyServices = function () {
    return Object.keys(activity).filter(function (s) { return activity[s] > 0; });
  };
  J.aiIsBusy = function (service) { return (activity[service] || 0) > 0; };
  J.aiOnActivity = function (fn) {
    if (typeof fn !== 'function') return function () {};
    activityListeners.push(fn);
    return function () {
      activityListeners = activityListeners.filter(function (x) { return x !== fn; });
    };
  };
  function actStart(service) {
    if (!service) return;
    activity[service] = (activity[service] || 0) + 1;
    emitActivity();
  }
  function actEnd(service) {
    if (!service) return;
    activity[service] = Math.max(0, (activity[service] || 1) - 1);
    emitActivity();
  }

  /* ---------------------------------------------- 무료 한도(429) 복구 도구 */
  /* 무료 모델 풀 — 429가 나면 같은 열쇠로 다른 무료 모델을 차례로 시도합니다.
     v1.6.2 — 2026-12-01 부로 Gemini 2.5/2.0 계열이 라우팅·종료되어 현재 무료 모델로 교체 */
  var FREE_POOL = {
    gemini: ['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.8-flash', 'gemma-4-31b-it'],
    groq: ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'],
    sambanova: ['gpt-oss-120b', 'gemma-4-31B-it'],
    openrouter: []
  };
  function poolFor(svc) {
    if (FREE_POOL[svc] && FREE_POOL[svc].length) return FREE_POOL[svc].slice();
    if (svc === 'openrouter') {
      var base = (J.DT && J.DT.FREE_MODELS && J.DT.FREE_MODELS.length)
        ? J.DT.FREE_MODELS.slice()
        : ['google/gemma-4-31b-it:free', 'nvidia/nemotron-3-ultra-550b-a55b:free', 'particle-ai/particle-1:free'];
      return base;
    }
    return [];
  }
  J.aiPool = poolFor;

  /* Retry-After(초) · 본문의 retryDelay("12s") · X-RateLimit-Reset 을 읽습니다. */
  function retryAfterOf(res, detail) {
    var sec = 0;
    try {
      var h = res && res.headers ? res.headers.get('retry-after') : '';
      if (h) {
        var n = parseInt(h, 10);
        if (!isNaN(n)) sec = n;
        else { var d = Date.parse(h); if (!isNaN(d)) sec = Math.max(0, (d - Date.now()) / 1000); }
      }
      if (!sec && res && res.headers) {
        var rz = res.headers.get('x-ratelimit-reset');
        var rzn = rz ? parseInt(rz, 10) : NaN;
        if (!isNaN(rzn)) sec = rzn > 1e12 ? Math.max(0, (rzn - Date.now()) / 1000) : Math.max(0, rzn - Date.now() / 1000);
      }
    } catch (e) {}
    if (!sec && detail) {
      var m = String(detail).match(/retry(?:-|\s)?(?:after|delay)?"?\s*[:=]?\s*"?(\d+(?:\.\d+)?)\s*s/i);
      if (m) sec = parseFloat(m[1]);
    }
    if (!isFinite(sec) || sec < 0) sec = 0;
    return Math.min(24 * 3600, sec);
  }
  J.aiRetryAfter = retryAfterOf;

  /* 지금 무료로 쓸 수 있는 열쇠 수 — 1개 이하면 '안전 모드' */
  J.aiFreeKeyCount = function () {
    var n = 0;
    J.FREE_SERVICES.forEach(function (s) { n += J.keyList(s).length; });
    return n;
  };
  J.aiSafeMode = function () {
    var free = J.aiFreeKeyCount();
    var paid = J.keyList('openai').length + J.keyList('anthropic').length;
    if (J.ST && J.ST.settings && J.ST.settings.local && J.ST.settings.local.base) free += 1;
    /* 무료 열쇠가 딱 하나뿐일 때만 안전 모드 (유료 열쇠·여러 열쇠는 한도가 넉넉) */
    return free === 1 && paid === 0;
  };
  /* 호출 사이 최소 간격 — 무료 열쇠 1개면 넉넉히 띄웁니다. */
  J.aiGap = function () { return J.aiSafeMode() ? 2400 : 700; };
  /* ---------------------------------------------- 한도 카운트다운 (v1.6.0)
     · Retry-After(초/날짜) 를 우선
     · 헤더가 없으면 일일 한도는 자정(UTC)까지, 아니면 분당 한도 60초
     · 남은 시간은 기기에 저장해 앱을 다시 열어도 이어서 셉니다 */
  var BASIS = {
    'retry-after': '서버가 알려준 대기 시간(Retry-After)',
    'daily': '일일 한도 — 자정(UTC)에 초기화',
    'minute': '분당 한도 — 기본 60초 대기'
  };
  J.aiLimitBasis = function (basis) { return BASIS[basis] || '잠시 대기'; };

  function untilUtcMidnight() {
    var d = new Date();
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
  }

  J.aiLimitPlan = function (service, detail, retryAfterSec) {
    var now = Date.now();
    var d = String(detail || '');
    var ms = 0, basis = 'minute';
    if (retryAfterSec > 0) { ms = Math.round(retryAfterSec * 1000); basis = 'retry-after'; }
    else if (/per.?day|daily|\uc77c\uc77c|\ud558\ub8e8|free-models-per-day|requests? per day|quota.*(day|\uc77c)/i.test(d)) {
      ms = Math.max(10e3, untilUtcMidnight() - now); basis = 'daily';
    } else ms = 60e3;
    if (ms < 1000) ms = 1000;
    if (ms > 24 * 3600e3) ms = 24 * 3600e3;
    return { ms: ms, basis: basis, at: now, until: now + ms, detail: J.clip ? J.clip(d, 160) : d, service: service || '' };
  };

  function persistLimits() {
    try {
      if (!J.ST || !J.ST.settings) return;
      var out = {};
      Object.keys(serviceLimit).forEach(function (s) { out[s] = serviceLimit[s]; });
      J.ST.settings.limits = out;
      if (J.saveSettings) J.saveSettings();
    } catch (e) {}
  }

  /* 앱을 다시 열었을 때 저장된 한도 카운트다운 복원 */
  J.aiLoadLimits = function () {
    if (!J.ST || !J.ST.settings) return 0;
    var lim = J.ST.settings.limits || {};
    var now = Date.now(), n = 0;
    Object.keys(lim).forEach(function (svc) {
      var e = lim[svc];
      if (e && Number(e.until) > now) { serviceLimit[svc] = e; n++; }
    });
    if (n) startLimitTick();
    return n;
  };

  J.aiLimitLeft = function (service) {
    var e = serviceLimit[service];
    if (!e) return 0;
    var left = e.until - Date.now();
    return left > 0 ? left : 0;
  };
  J.aiLimitInfo = function (service) { return serviceLimit[service] || null; };
  J.aiLimits = function () { return serviceLimit; };
  J.aiClearLimit = function (service) {
    if (service && serviceLimit[service]) { delete serviceLimit[service]; persistLimits(); }
    if (typeof scheduleState === 'function') scheduleState();
  };
  J.aiOnLimitEnd = function (fn) {
    if (typeof fn !== 'function') return function () {};
    limitListeners.push(fn);
    return function () { limitListeners = limitListeners.filter(function (x) { return x !== fn; }); };
  };

  function anyLimit() {
    var now = Date.now();
    if (globalLimit > now) return true;
    if (Object.keys(cooldown).some(function (k) { return cooldown[k] > now; })) return true;
    return Object.keys(serviceLimit).some(function (s) { return serviceLimit[s].until > now; });
  }
  function startLimitTick() {
    if (limitT || !anyLimit()) return;
    limitT = setInterval(function () {
      var now = Date.now(), ended = [];
      Object.keys(serviceLimit).forEach(function (s) {
        if (serviceLimit[s].until <= now) { delete serviceLimit[s]; ended.push(s); }
      });
      Object.keys(cooldown).forEach(function (k) { if (cooldown[k] <= now) delete cooldown[k]; });
      if (globalLimit <= now) globalLimit = 0;
      if (ended.length) {
        persistLimits();
        ended.forEach(function (s) {
          limitListeners.slice().forEach(function (fn) { try { fn(s); } catch (e) {} });
        });
        try { if (J.app && J.app.refreshState) J.app.refreshState(); } catch (e) {}
        try { if (J.aiBar && J.aiBar.update) J.aiBar.update(); } catch (e) {}
      }
      if (!anyLimit()) { clearInterval(limitT); limitT = null; }
    }, 1000);
    if (limitT && limitT.unref) limitT.unref();
  }
  J.aiLimitTick = startLimitTick;

  /* 카드·시트 안의 카운트다운을 1초마다 다시 칠합니다 (0이 되면 onDone) */
  J.bindCountdowns = function (scope, onDone) {
    if (!scope || !scope.querySelectorAll) return;
    var els = Array.prototype.slice.call(scope.querySelectorAll('[data-cd-until]'));
    if (!els.length) return;
    function paint() {
      var alive = 0;
      els.forEach(function (el) {
        var until = Number(el.getAttribute('data-cd-until')) || 0;
        var rem = until - Date.now();
        if (rem < 0) rem = 0;
        if (rem === 0 && !el.__cdDone) {
          el.__cdDone = true;
          el.classList.add('cd-done');
          if (typeof onDone === 'function') { try { onDone(el); } catch (e) {} }
        }
        alive = Math.max(alive, rem);
        var txt = J.cdText(el.getAttribute('data-cd') || 'left', rem);
        if (el.textContent !== txt) el.textContent = txt;
      });
      if (alive === 0 && scope.__cdT) { clearInterval(scope.__cdT); scope.__cdT = null; }
    }
    paint();
    if (scope.__cdT) clearInterval(scope.__cdT);
    scope.__cdT = setInterval(paint, 500);
    if (scope.__cdT && scope.__cdT.unref) scope.__cdT.unref();
  };

  /* 429로 쉬는 중인 시간(ms). 0이면 바로 쓸 수 있습니다. */
  J.aiCooldownLeft = function () {
    var now = Date.now(), max = 0;
    Object.keys(cooldown).forEach(function (k) { if (cooldown[k] > now) max = Math.max(max, cooldown[k] - now); });
    Object.keys(serviceLimit).forEach(function (s) { if (serviceLimit[s].until > now) max = Math.max(max, serviceLimit[s].until - now); });
    if (globalLimit > now) max = Math.max(max, globalLimit - now);
    return max;
  };
  J.aiForgetKey = function (key) { try { delete cooldown[fp(key)]; delete badKeys[fp(key)]; } catch (e) {} };  /* 이 열쇠 하나가 429로 쉬는 중이면 남은 ms */
  J.aiKeyCooldown = function (key) {
    var until = cooldown[fp(key)] || 0;
    return until > Date.now() ? until - Date.now() : 0;
  };
  J.aiClearPressure = function () { cooldown = {}; badKeys = {}; globalLimit = 0; serviceLimit = {}; persistLimits(); };
  J.aiLastFail = function () { return lastFail; };
  J.aiLastRoute = function () { return lastRoute; };

  /* 모델 이름을 사람이 읽기 좋게 — openai/gpt-oss-120b → GPT-OSS 120B */
  function prettyModel(m) {
    var s = String(m || '').replace(/:free$/i, '');
    var tail = s.split('/').pop();
    var map = {
      'gpt-oss-120b': 'GPT-OSS 120B', 'gpt-oss-20b': 'GPT-OSS 20B', 'gemma-4-31B-it': 'Gemma 4 31B',
      'gemma-4-31b-it': 'Gemma 4 31B', 'qwen/qwen3.8-27b': 'Qwen 3.8 27B', 'qwen3.8-27b': 'Qwen 3.8 27B'
    };
    if (map[tail]) return map[tail];
    if (/^gemini-/.test(tail)) {
      return tail.replace(/^gemini-/, 'Gemini ').replace(/-/g, ' ').replace(/\b(\w)/g, function (c) { return c.toUpperCase(); }).replace(/\bLite\b/, 'Lite');
    }
    return tail.replace(/[-_]/g, ' ').replace(/\b(\w)/g, function (c) { return c.toUpperCase(); });
  }
  J.prettyModel = prettyModel;

  var KIND_WORD = { limit: '한도', key: '열쇠 거절', server: '서버 혼잡', model: '모델 없음', credit: '크레딧 없음', network: '연결 끊김', empty: '반응 없음', http: '오류' };

  /* 응답 카드 하단 한 줄 — "⚡ Gemini 한도(429) → Groq(GPT-OSS 120B)로 자동 우회 완료" */
  J.aiRelayText = function (route) {
    if (!route) return '';
    var first = (route.relay && route.relay[0]) || null;
    if (!first) return '';
    var from = (J.SERVICES[first.service] || {}).label || first.service;
    var to = (J.SERVICES[route.service] || {}).label || route.service;
    var word = KIND_WORD[first.kind] || '오류';
    var head = '⚡ ' + from + ' ' + word + (first.status ? '(' + first.status + ')' : '') + ' → ' + to +
      (route.model ? '(' + prettyModel(route.model) + ')' : '') + '로 자동 우회 완료';
    var n = (route.relay || []).length;
    return head + (n > 1 ? ' · ' + n + '번 갈아탐' : '');
  };

  function noteLimit(key, ms, service, plan) {
    var until = Date.now() + (ms || 30e3);
    if (key) cooldown[fp(key)] = until;
    globalLimit = Math.max(globalLimit, until);
    if (service && service !== 'local') {
      serviceLimit[service] = plan || { ms: ms, basis: 'minute', at: Date.now(), until: until, detail: '', service: service };
    }
    persistLimits();
    startLimitTick();
    /* 배지는 429가 난 즉시 바뀌어야 합니다 (호출이 끝날 때까지 기다리지 않음) */
    if (typeof scheduleState === 'function') scheduleState();
    try { if (J.aiBar && J.aiBar.update) J.aiBar.update(); } catch (e) {}
  }
  function clearLimit(key, service) {
    if (key) delete cooldown[fp(key)];
    if (service && serviceLimit[service]) { delete serviceLimit[service]; persistLimits(); }
    /* 한 번이라도 성공했으면 '쉬는 중' 표시는 풉니다 (배지가 한도에 묶여 있지 않게) */
    globalLimit = 0;
  }

  function chatUrl(service, base) {
    var b = (base || (J.SERVICES[service] && J.SERVICES[service].base) || '').replace(/\/+$/, '');
    if (service === 'anthropic') {
      if (/\/v1$/.test(b)) return b + '/messages';
      return b + '/messages';
    }
    if (/\/chat\/completions$/.test(b)) return b;
    return b + '/chat/completions';
  }

  function headersFor(service, key) {
    if (service === 'anthropic') {
      return {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      };
    }
    var h = { 'content-type': 'application/json' };
    if (key) h.authorization = 'Bearer ' + key;
    if (service === 'openrouter') {
      h['HTTP-Referer'] = 'https://khh3369.github.io/jarvis/';
      h['X-Title'] = '알파 에이전트';
    }
    return h;
  }

  /* 내부 메시지 → 제공사 형식 */
  function bodyFor(service, model, messages, opts) {
    if (service === 'anthropic') {
      var sys = messages.filter(function (m) { return m.role === 'system'; }).map(function (m) { return String(m.content); }).join('\n\n');
      var conv = messages.filter(function (m) { return m.role !== 'system'; }).map(function (m) {
        var parts = [];
        var content = m.content;
        if (typeof content === 'string') return { role: m.role === 'assistant' ? 'assistant' : 'user', content: content };
        (content || []).forEach(function (p) {
          if (p.type === 'text') parts.push({ type: 'text', text: p.text });
          if (p.type === 'image_url' && p.image_url && p.image_url.url) {
            var d = String(p.image_url.url);
            var mm = d.match(/^data:([^;]+);base64,(.*)$/);
            if (mm) parts.push({ type: 'image', source: { type: 'base64', media_type: mm[1], data: mm[2] } });
          }
        });
        return { role: m.role === 'assistant' ? 'assistant' : 'user', content: parts };
      });
      var body = { model: model, max_tokens: opts.maxTokens || 3000, messages: conv, stream: !!opts.stream };
      if (sys) body.system = sys;
      if (opts.temperature != null) body.temperature = opts.temperature;
      return body;
    }
    var b = { model: model, messages: messages, stream: !!opts.stream };
    if (opts.temperature != null) b.temperature = opts.temperature;
    if (opts.maxTokens) b.max_tokens = opts.maxTokens;
    return b;
  }

  function extractText(data) {
    if (!data) return '';
    if (typeof data === 'string') return data;
    if (data.choices && data.choices[0]) {
      var c = data.choices[0];
      var m = c.message || c.delta || {};
      if (typeof m.content === 'string') return m.content;
      if (Array.isArray(m.content)) return m.content.map(function (p) { return p.text || ''; }).join('');
      if (typeof c.text === 'string') return c.text;
    }
    if (Array.isArray(data.content)) return data.content.map(function (p) { return p.text || ''; }).join('');
    if (typeof data.text === 'string') return data.text;
    if (data.output && Array.isArray(data.output)) {
      return data.output.map(function (o) { return (o.content || []).map(function (c) { return c.text || ''; }).join(''); }).join('');
    }
    return '';
  }
  J.aiExtractText = extractText;

  function deltaText(data) {
    if (!data) return '';
    if (data.choices && data.choices[0]) {
      var d = data.choices[0].delta || data.choices[0].message || {};
      if (typeof d.content === 'string') return d.content;
      if (Array.isArray(d.content)) return d.content.map(function (p) { return p.text || ''; }).join('');
    }
    if (data.type === 'content_block_delta' && data.delta) return data.delta.text || '';
    if (data.type === 'message_delta' && data.delta && data.delta.text) return data.delta.text;
    if (typeof data.delta === 'string') return data.delta;
    if (data.text) return data.text;
    return '';
  }

  function err(kind, message, extra) {
    var e = new Error(message);
    e.kind = kind;
    if (extra) Object.keys(extra).forEach(function (k) { e[k] = extra[k]; });
    return e;
  }
  J.aiErr = err;

  function classify(e) {
    if (!e) return 'unknown';
    if (e.kind) return e.kind;
    var m = String(e.message || e);
    if (/Failed to fetch|NetworkError|load failed|network/i.test(m)) return 'network';
    return 'unknown';
  }

  async function safeDetail(res) {
    try {
      var t = await res.text();
      try {
        var j = JSON.parse(t);
        var msg = (j.error && (j.error.message || j.error.type)) || j.message || '';
        /* 제공사가 retryDelay·한도 정보를 details 에만 담아 보내는 경우가 있어 함께 읽습니다 (v1.6.0) */
        var extra = '';
        try {
          var det = (j.error && j.error.details) || j.details || null;
          if (det) extra = typeof det === 'string' ? det : JSON.stringify(det);
        } catch (eD) { extra = ''; }
        var out = (msg + (extra ? ' ' + extra : '')).trim();
        return out || t.slice(0, 400);
      } catch (x) { return t.slice(0, 400); }
    } catch (e) { return ''; }
  }

  /* ------------------------------- 단발/스트림 1회 호출 */
  async function onceRaw(o) {
    var service = o.service, key = o.key, model = o.model;
    var url = chatUrl(service, o.base);
    var body = bodyFor(service, model, o.messages, { stream: !!o.onDelta, maxTokens: o.maxTokens, temperature: o.temperature });
    var signal = o.signal;
    var res;
    try {
      res = await fetch(url, { method: 'POST', headers: headersFor(service, key), body: JSON.stringify(body), signal: signal });
    } catch (e) {
      if (J.isAbort(e) || (signal && signal.aborted)) throw J.abortErr();
      throw err('network', '서버에 연결하지 못했습니다.', { detail: String(e && e.message || e) });
    }
    if (!res.ok) {
      var detail = await safeDetail(res);
      var st = res.status;
      var kind = st === 401 || st === 403 ? 'key' : st === 402 ? 'credit' : st === 404 ? 'model' : st === 429 ? 'limit' : st >= 500 ? 'server' : 'http';
      var retryAfter = st === 429 ? retryAfterOf(res, detail) : 0;
      var plan = null;
      /* 이미지 미지원이면 그림을 빼고 한 번 더 */
      if (st === 400 && /image|vision|multimodal/i.test(detail) && o.messages.some(function (m) { return Array.isArray(m.content); })) {
        var stripped = o.messages.map(function (m) {
          if (!Array.isArray(m.content)) return m;
          return { role: m.role, content: m.content.filter(function (p) { return p.type === 'text'; }).map(function (p) { return p.text; }).join('\n') };
        });
        return once(Object.assign({}, o, { messages: stripped, note: '이 모델은 사진을 읽지 못해 글만 보냈습니다.' }));
      }
      if (st === 429) {
        plan = J.aiLimitPlan(service, detail, retryAfter);
        noteLimit(key, plan.ms, service, plan);
      }
      throw err(kind, (kind === 'limit' ? '요청 한도를 넘었습니다(429).' : kind === 'key' ? '열쇠가 거절되었습니다(' + st + ').' : kind === 'model' ? '모델을 찾지 못했습니다(404).' : '요청이 실패했습니다(' + st + ').'),
        { status: st, detail: detail, service: service, model: model, retryAfter: retryAfter, plan: plan,
          keyMask: key ? J.maskKey(key) : '', keyService: J.serviceOfKey ? J.serviceOfKey(key) : '' });
    }

    var ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!o.onDelta || (ct.indexOf('application/json') !== -1 && ct.indexOf('event-stream') === -1) || !res.body || !res.body.getReader) {
      var data;
      try { data = await res.json(); } catch (e2) { throw err('network', '응답을 읽지 못했습니다.'); }
      var text = extractText(data);
      if (!text.trim()) throw err('empty', '빈 응답을 받았습니다.');
      if (o.onDelta) o.onDelta(text);
      return text;
    }

    var reader = res.body.getReader();
    var dec = new TextDecoder();
    var buf = '', full = '';
    while (true) {
      var r;
      try { r = await reader.read(); } catch (e3) {
        if (signal && signal.aborted) throw J.abortErr();
        var ne = err('network', '응답 도중 연결이 끊겼습니다.');
        ne.partial = full;
        throw ne;
      }
      if (r.done) break;
      buf += dec.decode(r.value, { stream: true });
      var lines = buf.split('\n');
      buf = lines.pop();
      for (var i = 0; i < lines.length; i++) {
        var line = lines[i].trim();
        if (!line || line.charAt(0) === ':') continue;
        var payload = line.indexOf('data:') === 0 ? line.slice(5).trim() : line;
        if (!payload || payload === '[DONE]') continue;
        var json;
        try { json = JSON.parse(payload); } catch (e4) { continue; }
        var d = deltaText(json);
        if (d) { full += d; o.onDelta(d); }
      }
    }
    if (!full.trim()) throw err('empty', '빈 응답을 받았습니다.');
    return full;
  }

  /* 호출 중 표시(접속 상태 바)를 감싸는 껍데기 — 실패해도 반드시 내려 놓습니다. */
  async function once(o) {
    actStart(o && o.service);
    var t0 = Date.now();
    try {
      var r = await onceRaw(o);
      noteKeyResult(o && o.service, o && o.key, { ok: true, ms: Date.now() - t0, model: o && o.model });
      return r;
    } catch (e) {
      if (e && e.kind && e.kind !== 'aborted') {
        noteKeyResult(o && o.service, o && o.key, {
          ok: false, kind: e.kind, status: e.status || 0, detail: e.detail || '',
          model: (e.model || (o && o.model) || ''), ms: Date.now() - t0
        });
      }
      throw e;
    } finally {
      actEnd(o && o.service);
    }
  }

  /* 마지막 확인 결과를 열쇠별로 기록 — 칩/카드가 "어느 키가 왜"를 그대로 보여 줍니다. */
  function keyIdOf(service, key) {
    var k = J.cleanKey ? J.cleanKey(key) : String(key || '');
    var e = J.keyList(service).filter(function (x) { return (J.cleanKey ? J.cleanKey(x.key) : x.key) === k; })[0];
    return e ? e.id : '';
  }
  function noteKeyResult(service, key, res) {
    if (!service || service === 'local' || !J.setKeyStatus) return;
    try {
      var prev = J.keyStatus(service);
      var id = keyIdOf(service, key);
      if (prev && prev.keyId === id && !!prev.ok === !!res.ok && (prev.kind || '') === (res.kind || '') &&
        (prev.status || 0) === (res.status || 0) && Date.now() - (prev.at || 0) < 120000) return;
      J.setKeyStatus(service, {
        keyId: id,
        keyMask: J.maskKey ? J.maskKey(J.cleanKey ? J.cleanKey(key) : key) : '',
        ok: !!res.ok,
        kind: res.kind || '',
        status: res.status || 0,
        detail: J.clip ? J.clip(String(res.detail || ''), 180) : String(res.detail || ''),
        ms: res.ms || 0,
        model: res.model || ''
      });
    } catch (e) {}
    try { if (J.aiBar && J.aiBar.update) J.aiBar.update(); } catch (e) {}
  }

  /* 열쇠 거절(401/403)은 '한도'가 아니므로 따로 표시합니다 (v1.4.3) */
  function startBad(key, ms) { if (key) badKeys[fp(key)] = Date.now() + (ms || 5 * 60e3); }
  function cooling(key) { return (cooldown[fp(key)] || 0) > Date.now() || (badKeys[fp(key)] || 0) > Date.now(); }
  J.aiKeyRejected = function (key) { return (badKeys[fp(key)] || 0) > Date.now(); };

  /* ------------------------------- 후보 사슬 만들기
     round 0: 목표 모델 → 무료 모델 풀 → 다른 서비스
     round 1·2: 풀을 한 칸씩 돌려 다른 무료 모델부터 다시 시작합니다. */
  function candidates(target, round) {
    round = round || 0;
    var list = [];
    var svc = target.service;
    var seen = {};
    function push(service, key, model, tag) {
      if (!service || !key && service !== 'local') return;
      var id = service + '|' + (key || '') + '|' + (model || '');
      if (seen[id]) return;
      seen[id] = 1;
      list.push({ service: service, key: key, model: model, tag: tag });
    }
    /* 1) 같은 서비스의 열쇠들 (식은 열쇠는 뒤로, 사용 중인 열쇠가 먼저) */
    var keys = svc === 'local' ? [{ key: J.ST.settings.local.key || '', id: 'local' }] : J.keyList(svc);
    var active = J.activeEntry(svc);
    keys = keys.slice().sort(function (a, b) {
      var ac = cooling(a.key) ? 1 : 0, bc = cooling(b.key) ? 1 : 0;
      if (ac !== bc) return ac - bc;
      if (active && a.id === active.id) return -1;
      if (active && b.id === active.id) return 1;
      return 0;
    });
    keys.forEach(function (k, i) { push(svc, k.key, target.model, i === 0 ? 'main' : 'key' + (i + 1)); });
    /* 2) 같은 서비스의 무료 모델 풀 순환 (열쇠마다) */
    var pool = poolFor(svc).filter(function (m) { return m !== target.model; });
    if (pool.length) {
      var off = round % pool.length;
      var rot = pool.slice(off).concat(pool.slice(0, off));
      rot.slice(0, 2).forEach(function (m, i) {
        /* tag 'model' = 같은 열쇠로 다른 무료 모델 (429 순환) */
        keys.forEach(function (k) { push(svc, k.key, m, i === 0 ? 'model' : 'model' + (i + 1)); });
      });
    }
    /* 3) 다른 서비스의 모든 열쇠 (공식 무료 엔진 순서, 유료는 뒤에)
       v1.6.2 — 한 엔진이 429로 막히면 바로 다음 공식 무료 엔진으로 넘어갑니다. */
    J.SERVICE_ORDER.forEach(function (s2) {
      if (s2 === svc) return;
      if (s2 === 'local') {
        if (!J.ST.settings.local.base) return;
        push('local', J.ST.settings.local.key || '', J.ST.settings.local.model, 'other');
        return;
      }
      var ks = J.keyList(s2);
      if (!ks.length) return;
      ks = ks.slice().sort(function (a, b) { return (cooling(a.key) ? 1 : 0) - (cooling(b.key) ? 1 : 0); });
      var model = J.modelFor(s2, 'fast');
      ks.forEach(function (k, i) { push(s2, k.key, i === 0 ? model : model, 'other'); });
      var p2 = poolFor(s2).filter(function (m) { return m !== model; })[0];
      if (p2) push(s2, ks[0].key, p2, 'other');
    });
    return list;
  }
  J.aiCandidates = candidates;

  /* 대기 시간 — Retry-After를 지키고, 없으면 2.5s → 5s 백오프 */
  function waitFor(e, round) {
    var ra = e && e.retryAfter ? e.retryAfter * 1000 : 0;
    var base = round === 0 ? 2500 : 5000;
    return Math.max(1500, Math.min(6000, ra || base));
  }
  J.aiWaitFor = waitFor;

  var NOTICE = {
    limit: '한도에 걸려 다른 열쇠로 넘어갑니다',
    key: '열쇠가 거절되어 다른 연결로 넘어갑니다',
    model: '모델이 없어 다른 모델로 넘어갑니다',
    server: '서버가 혼잡해 다시 시도합니다',
    network: '연결이 끊겨 다시 시도합니다',
    credit: '크레딧이 없어 무료 연결로 넘어갑니다'
  };

  /* ------------------------------- 공개 API */
  J.ai = {
    available: function () { return J.hasAnyKey(); },
    ready: function () { return J.aiReady ? J.aiReady() : (J.hasAnyKey() || J.demoActive()); },

    /* opts: messages, target{service,model}, onDelta, onNotice, onFallback, signal, maxTokens, temperature, label,
       onWait(ms, err) — 429로 쉬는 동안 알려 줍니다. limitBudget — 대기 총 허용(기본 12초) */
    async ask(opts) {
      opts = opts || {};
      /* 🎭 체험 모드는 사용자가 직접 켰을 때만. 열쇠가 없다고 자동으로 예시 답을 내보내지 않습니다. */
      if (J.demoActive()) {
        return J.ai.demo(opts);
      }
      if (!J.hasAnyKey()) {
        throw J.aiErr('nokey', '아직 API 키가 연결되지 않아 실제 AI가 답할 수 없습니다.');
      }
      var target = opts.target || J.defaultTarget('fast');
      var budget = opts.limitBudget != null ? opts.limitBudget : 8000;
      /* 대안이 하나뿐인 열쇠가 이미 429로 쉬는 중이면, 요청을 또 보내지 않고 바로 알립니다.
         (한 단톡방에서 4명이 같은 열쇠로 줄줄이 429를 맞는 일을 막습니다) */
      var cap0 = candidates(target, 0);
      var capKeys = {};
      cap0.forEach(function (c) { capKeys[c.service + '|' + c.key] = 1; });
      var coolingNow = J.aiCooldownLeft();
      if (coolingNow > 0 && Object.keys(capKeys).length <= 1) {
        var f0 = lastFail || { kind: 'limit', status: 429, service: target.service, model: target.model, detail: '무료 한도(429) — 잠시 쉬는 중', at: Date.now() };
        throw err('allfail', '무료 한도(429)로 잠시 쉬는 중입니다. ' + J.fmtCountdown(coolingNow) + ' 후에 다시 시도할 수 있습니다.', { fail: f0, coolLeft: coolingNow, eager: true });
      }
      var singleConn = Object.keys(capKeys).length <= 1;
      var maxRounds = singleConn ? 2 : 3;   /* 대안이 없으면 한 번만 더 시도 */
      var lastErr = null, firstErr = null, waited = 0, round = 0;
      /* v1.6.2 — 무중단 릴레이 기록: 어느 엔진이 막혀서 어느 엔진이 답했는지 */
      var relay = [], perSvc = {}, t0 = Date.now();
      var multiSvc = J.readyServices().length > 1;
      while (round < maxRounds) {
        var chain = candidates(target, round);
        if (!chain.length) break;
        for (var i = 0; i < chain.length; i++) {
          var c = chain[i];
          if (opts.signal && opts.signal.aborted) throw J.abortErr();
          /* 한 엔진이 한도·장애로 두 번 막히면 그 엔진은 뒤에서 카운트다운만 돌리고,
             지금 요청은 다음 공식 무료 엔진으로 즉시 넘깁니다(0.1초 스마트 우회). */
          if (multiSvc && (perSvc[c.service] || 0) >= 2) continue;
          perSvc[c.service] = (perSvc[c.service] || 0) + 1;
          try {
            var moved = i > 0 || round > 0;
            if (moved && opts.onNotice) opts.onNotice((NOTICE[lastErr && lastErr.kind] || '다른 연결로 시도합니다') + ' · ' + (J.SERVICES[c.service] || {}).label);
            if (moved && opts.onFallback) opts.onFallback(c, target);
            var text = await once({
              service: c.service, key: c.key, model: c.model, base: c.base,
              messages: opts.messages, onDelta: opts.onDelta, signal: opts.signal,
              maxTokens: opts.maxTokens, temperature: opts.temperature
            });
            if (c.key && c.service !== 'local') {
              var used = J.keyList(c.service).filter(function (k) { return k.key === c.key; })[0];
              if (used) J.setActiveKey(c.service, used.id);
            }
            clearLimit(c.key, c.service);
            lastFail = null;
            scheduleState();
            var route = {
              service: c.service, model: c.model, keyMask: c.key ? J.maskKey(c.key) : '',
              target: target, relay: relay.slice(), tries: relay.length + 1, ms: Date.now() - t0, at: Date.now()
            };
            lastRoute = route;
            if (typeof opts.onRoute === 'function') { try { opts.onRoute(route); } catch (eR) {} }
            return text;
          } catch (e) {
            if (J.isAbort(e)) throw e;
            lastErr = e;
            if (!firstErr) firstErr = e;
            var k = classify(e);
            if (k === 'key' && c.key) startBad(c.key, 5 * 60e3);
            relay.push({ service: c.service, model: c.model, kind: k, status: e.status || 0, detail: J.clip(String(e.detail || ''), 100) });
          }
        }
        /* 모든 후보 소진 — 429/서버 혼잡이면 잠시 기다렸다가 다른 무료 모델로 다시.
           단 Retry-After가 길면(>3.5s) 기다리지 않고 복구 카드로 넘깁니다. */
        var lk = lastErr ? classify(lastErr) : '';
        if ((lk === 'limit' || lk === 'server') && round < maxRounds - 1) {
          var raLong = lastErr && lastErr.retryAfter ? lastErr.retryAfter * 1000 : 0;
          if (lk === 'limit' && raLong > 3500) break;
          var w = waitFor(lastErr, round);
          if (waited + w > budget) break;
          if (opts.onWait) opts.onWait(w, lastErr);
          if (opts.signal && opts.signal.aborted) throw J.abortErr();
          await J.sleep(w, opts.signal);
          waited += w;
          round++;
          continue;
        }
        break;
      }
      /* 카드에는 '왜 처음 막혔는지'(대표 모델)를 보여 주고, 시도한 대안은 따로 안내합니다 */
      var fail = failOf(firstErr || lastErr);
      if (fail) fail.tried = candidates(target, 0).length;
      if (fail) fail.relay = relay.slice();
      lastFail = fail;
      lastRoute = null;
      scheduleState();
      var e2 = err('allfail', friendly(lastErr), { last: lastErr, fail: fail, coolLeft: J.aiCooldownLeft() });
      throw e2;
    },

    /* 지정 서비스로만 (설정의 연결 테스트)
       v1.4.3 — 저장된 열쇠를 반드시 사용합니다.
       (v1.4.2까지는 키를 안 넘기면 빈 키로 나가서, 정상 키도 항상 401이었습니다) */
    async test(service, key, model) {
      var svc = service;
      var info = J.SERVICES[svc];
      if (!info) throw err('unknown', '알 수 없는 서비스입니다.', { service: svc });
      var stored = svc === 'local' ? (J.ST.settings.local.key || '') : J.activeKey(svc);
      var k = J.cleanKey ? J.cleanKey(key || stored) : String(key || stored || '');
      var m = model || (J.ST.settings.models[svc] || {}).fast || (info.models && info.models.fast);
      var base = svc === 'local' ? J.ST.settings.local.base : info.base;
      if (svc === 'local' && !base) throw err('nolocal', '내 서버 주소가 없습니다. 주소를 먼저 넣어 주세요.', { service: svc });
      if (svc !== 'local' && !k) throw err('nokey', '저장된 열쇠가 없습니다. 열쇠를 먼저 저장해 주세요.', { service: svc });
      var t0 = Date.now();
      try {
        var text = await once({
          service: svc, key: k, model: m, base: base,
          messages: [{ role: 'user', content: '연결 확인. "ok"라고만 답해.' }],
          maxTokens: 12, temperature: 0
        });
        return { ok: true, ms: Date.now() - t0, text: String(text).slice(0, 60), model: m, service: svc, keyMask: J.maskKey(k) };
      } catch (e) {
        e.service = e.service || svc;
        e.model = e.model || m;
        e.keyMask = J.maskKey(k);
        e.status = e.status || 0;
        throw e;
      }
    },

    /* 데모 응답 */
    async demo(opts) {
      var text = J.demoText(opts || {});
      var onDelta = opts.onDelta;
      if (!onDelta) return text;
      await J.sleep(160, opts.signal);
      var chars = Array.from(text);
      for (var i = 0; i < chars.length;) {
        if (opts.signal && opts.signal.aborted) throw J.abortErr();
        var n = 10 + Math.floor(Math.random() * 12);
        onDelta(chars.slice(i, i + n).join(''));
        i += n;
        await J.sleep(3 + Math.random() * 4, opts.signal);
      }
      return text;
    }
  };

  /* 마지막 실패를 UI(복구 카드·배지)가 쓸 수 있는 모양으로 */
  function failOf(e) {
    if (!e) return null;
    var s = e.last || e;
    var info = (s.service && J.aiLimitInfo) ? J.aiLimitInfo(s.service) : null;
    var basis = (s.plan && s.plan.basis) || (info && info.basis) || '';
    var until = (info && info.until) || (s.plan && s.plan.until) || 0;
    return {
      kind: s.kind || 'unknown',
      status: s.status || 0,
      service: s.service || '',
      model: s.model || '',
      keyMask: s.keyMask || '',
      keyService: s.keyService || '',
      basis: basis,
      until: until,
      detail: J.clip ? J.clip(String(s.detail || s.message || ''), 160) : String(s.detail || ''),
      at: Date.now()
    };
  }
  J.aiFailOf = failOf;

  /* 거절 사유를 제공사 응답에서 사람 말로 (v1.4.3) */
  J.aiWhyRejected = function (e) {
    var st = (e && e.status) || 0;
    var d = String((e && e.detail) || '');
    if (/expired|만료/i.test(d)) return '키가 만료되었습니다 — 새 키를 발급해 주세요';
    if (/API[_ ]?KEY[_ ]?INVALID|api key not valid|invalid api key|incorrect api key/i.test(d)) return '키 값이 올바르지 않습니다(오타·일부만 복사)';
    if (/referer|referrer|origin not allowed|site .*not authorized/i.test(d)) return '이 주소(Referer)에서는 쓸 수 없는 키입니다';
    if (/PERMISSION_DENIED|permission|not authorized|forbidden/i.test(d)) return '이 키에 해당 API 권한이 없습니다(프로젝트에서 API 사용 설정 확인)';
    if (/suspended|disabled|deactivated/i.test(d)) return '이 키·프로젝트가 정지되었습니다';
    if (/billing|insufficient|credit|결제/i.test(d) && st !== 429) return '결제·크레딧 문제입니다(무료 키로 바꾸면 계속 쓸 수 있습니다)';
    if (st === 401) return '키가 거절되었습니다(401) — 값이 정확한지 다시 확인해 주세요';
    if (st === 403) return '권한이 없습니다(403) — 키 권한·API 사용 설정을 확인해 주세요';
    return '제공사가 거절 사유를 알려주지 않았습니다';
  };
  /* 짧은 한 줄 — 토스트용 (긴 설명은 카드가 담당) */
  J.aiShort = function (e) {
    var kind = (e && e.kind) || '';
    if (kind === 'nokey') return '저장된 열쇠가 없습니다 — 먼저 열쇠를 넣어 주세요';
    if (kind === 'nolocal') return '내 서버 주소가 없습니다';
    if (kind === 'network') return '인터넷 연결을 확인해 주세요';
    if (kind === 'limit') return '무료 한도(429) — 잠시 뒤 다시';
    if (kind === 'model') return '모델 ID를 찾지 못했습니다(404)';
    var st = (e && e.status) || 0;
    var svc = e && e.service ? svcLabel(e.service) + ' ' : '';
    return svc + '거절 (HTTP ' + (st || 401) + ') · ' + J.aiWhyRejected(e);
  };
  /* 키 앞자리와 칸이 어긋났을 때 안내 */
  J.aiKeyMismatch = function (fail) {
    if (!fail || !fail.keyMask || !fail.service) return '';
    var svc = J.serviceOfKey ? J.serviceOfKey(fail.keyMask) : '';
    /* 마스크된 키는 앞자리 판별이 안 되므로 원래 fail에 기록된 serviceOfKey를 우선 */
    if (fail.keyService && fail.keyService !== fail.service) {
      return ' ' + svcLabel(fail.keyService) + ' 키를 ' + svcLabel(fail.service) + ' 칸에 넣은 것으로 보입니다 — 칸을 바꿔 주세요.';
    }
    return '';
  };

  var stateT = null;
  function scheduleState() {
    if (stateT) return;
    stateT = setTimeout(function () {
      stateT = null;
      try { if (J.app && J.app.refreshState) J.app.refreshState(); } catch (e) {}
    }, 30);
  }
  J.aiRefreshState = scheduleState;

  function svcLabel(svc) { return (J.SERVICES[svc] || {}).label || svc || 'AI'; }

  function friendly(e) {
    if (!e) return 'AI에 연결하지 못했습니다. 설정에서 열쇠를 확인해 주세요.';
    var k = classify(e), st = e.status || 0;
    if (k === 'nokey') return '아직 API 키가 연결되지 않아 실제 AI가 답할 수 없습니다.';
    if (k === 'allfail') {
      var f = failOf(e);
      if (f && f.kind === 'limit') {
        var left = J.aiCooldownLeft();
        return '무료 한도(429) — ' + svcLabel(f.service) + (f.model ? ' · ' + f.model : '') +
          ' 한도가 찼습니다.' + (left > 0 ? ' ⏱️ ' + J.fmtCountdown(left) + ' 후 풀립니다.' : ' 지금 다시 시도할 수 있습니다.');
      }
      if (f && f.kind === 'key') {
        return svcLabel(f.service) + ' 열쇠' + (f.keyMask ? ' ' + f.keyMask : '') + '이(가) 거절되었습니다(HTTP ' +
          (f.status || 401) + ' · ' + J.aiWhyRejected({ status: f.status, detail: f.detail }) + ').' +
          (f.detail ? ' 제공사: ' + J.clip(f.detail, 80) + ' ' : '') + '설정 › 열쇠 보관함에서 이 키를 고치거나 다른 키로 바꿔 주세요.';
      }
      return '연결된 열쇠로는 답하지 못했습니다. 설정 › 연결 상태를 확인해 주세요.';
    }
    if (k === 'key') return (e.service ? svcLabel(e.service) + ' ' : '') + '열쇠' + (e.keyMask ? ' ' + e.keyMask : '') +
      '이(가) 거절되었습니다(HTTP ' + st + ' · ' + J.aiWhyRejected(e) + '). 설정 › 열쇠 보관함에서 이 키를 확인하거나 다른 키로 바꿔 주세요.';
    if (k === 'limit') {
      var svc = e.service ? svcLabel(e.service) + ' · ' + (e.model || '') + ' — ' : '';
      var lft = J.aiCooldownLeft();
      return svc + '무료 한도(429)에 걸렸습니다.' + (lft > 0 ? ' ⏱️ ' + J.fmtCountdown(lft) + ' 후 풀립니다.' : ' 지금 다시 시도할 수 있습니다.');
    }
    if (k === 'credit') return '크레딧이 부족합니다. 무료 조합으로 바꾸면 계속 쓸 수 있습니다.';
    if (k === 'model') return '모델 ID를 찾지 못했습니다(' + (e.model || '') + '). 설정에서 모델을 바꿔 주세요.';
    if (k === 'network') return '인터넷 연결이 끊겼거나 서버가 응답하지 않습니다.';
    if (k === 'server') return 'AI 서버가 혼잡합니다. 잠시 뒤 다시 시도해 주세요.';
    return e.message || '알 수 없는 오류가 났습니다.';
  }
  J.aiFriendly = friendly;

  /* ------------------------------- 한도 복구 카드 (v1.6.0)
     같은 429 문구를 말풍선마다 복사하지 않고, 정확한 서비스·모델과
     1초마다 줄어드는 카운트다운 · 두 버튼을 한 장으로. */
  J.aiRecoverCard = function (fail, opts) {
    opts = opts || {};
    fail = fail || {};
    var info = fail.service ? J.aiLimitInfo(fail.service) : null;
    var until = (info && info.until) || fail.until || 0;
    var left = Math.max(0, until - Date.now());
    if (left <= 0) { left = J.aiCooldownLeft(); until = left > 0 ? Date.now() + left : 0; }
    var basis = J.aiLimitBasis((info && info.basis) || fail.basis);
    var why = fail.detail || '';
    if (fail.kind === 'limit') why = why || '분당·일일 무료 호출 한도 초과';
    var svcLine = fail.service
      ? svcLabel(fail.service) + (fail.model ? ' · ' + fail.model : '') + (fail.status ? ' (HTTP ' + fail.status + ')' : '')
      : '연결된 열쇠 전체';
    var alt = [];
    try { alt = J.readyServices().filter(function (s) { return s !== fail.service; }).map(function (s) { return svcLabel(s); }); } catch (e) { alt = []; }
    var cd = '<b class="rc-cd' + (left > 0 ? '' : ' cd-done') + '" data-cd-until="' + until + '" data-cd="left" aria-live="polite">' + J.cdText('left', left) + '</b>';
    var btnLabel = left > 0 ? '⏱️ 한도가 풀리면 자동 재시도' : '🔄 지금 다시 시도';
    return '<div class="recover-card" role="group" aria-label="무료 한도 복구 안내">' +
      '<div class="rc-head"><span class="rc-ico" aria-hidden="true">⏳</span>' +
      '<div class="rc-tx"><b>무료 한도(429)에 걸려 잠시 멈췄습니다</b>' +
      '<span>' + J.esc(svcLine) + ' — ' + J.esc(J.clip(why, 120)) + '</span></div></div>' +
      '<div class="rc-timer">' + cd + '<span>' + J.esc(basis) + '</span></div>' +
      '<div class="rc-meta">' +
      '<span>한 번에 몰아 보내던 호출을 멈췄습니다 · 같은 문구를 여러 개 쌓지 않습니다</span>' +
      (alt.length ? '<span>대신 쓸 수 있는 연결: ' + J.esc(alt.join(' · ')) + ' (한도가 찬 경우 자동으로 넘김)</span>' : '<span>다른 서비스 열쇠를 넣으면 한도가 분산됩니다</span>') +
      '</div>' +
      '<div class="rc-actions">' +
      '<button class="btn primary sm" data-rc="retry" data-armed="0" type="button">' + btnLabel + '</button>' +
      '<button class="btn ghost sm" data-rc="keys" type="button">🔑 다른 서비스 키 추가(분산)</button>' +
      '</div></div>';
  };

  J.bindRecoverCard = function (scope, opts) {
    opts = opts || {};
    if (!scope || !scope.querySelectorAll) return;
    scope.querySelectorAll('[data-rc]').forEach(function (b) {
      if (b.__rcBound) return;
      b.__rcBound = true;
      b.addEventListener('click', function () {
        if (b.getAttribute('data-rc') === 'keys') { J.openKeySetup(); return; }
        var waiting = J.aiCooldownLeft() > 1200;
        if (waiting && b.getAttribute('data-armed') !== '2') {
          /* 아직 한도 중 — 누르면 '풀리면 자동 재시도' 예약 (한 번 더 누르면 취소) */
          b.setAttribute('data-armed', '2');
          b.textContent = '✓ 자동 재시도 예약됨 · 취소하려면 다시';
          J.toast('⏱️ ' + J.fmtCountdown(J.aiCooldownLeft()) + ' 후 자동으로 다시 시도합니다');
          return;
        }
        if (waiting && b.getAttribute('data-armed') === '2') {
          b.setAttribute('data-armed', '0');
          b.textContent = '⏱️ 한도가 풀리면 자동 재시도';
          J.toast('자동 재시도를 취소했습니다');
          return;
        }
        if (typeof opts.onRetry === 'function') opts.onRetry();
      });
    });
    /* 카운트다운 — 0이 되면 버튼을 '지금 다시 시도'로 바꾸고, 예약했으면 바로 실행 */
    J.bindCountdowns(scope, function () {
      var armed = false;
      scope.querySelectorAll('[data-rc="retry"]').forEach(function (b) {
        if (b.getAttribute('data-armed') === '2') armed = true;
        else { b.textContent = '🔄 지금 다시 시도'; b.setAttribute('data-armed', '0'); }
      });
      if (armed) {
        J.toast('⏱️ 한도가 풀려 자동으로 다시 시도합니다');
        if (typeof opts.onRetry === 'function') opts.onRetry();
      }
    });
  };

  /* ------------------------------- 열쇠 거절 카드 (v1.4.3)
     "어느 서비스의 어떤 키가 왜 거절됐는지"를 한 장에 보여 주고 바로 고치게 합니다. */
  J.aiKeyCard = function (fail, opts) {
    opts = opts || {};
    fail = fail || {};
    var svc = fail.service ? svcLabel(fail.service) : '연결된 열쇠';
    var why = J.aiWhyRejected(fail);
    var st = fail.status ? 'HTTP ' + fail.status : '';
    var detail = fail.detail ? J.clip(String(fail.detail), 140) : '';
    var mismatch = J.aiKeyMismatch(fail);
    var last = J.keyStatus && fail.service ? J.keyStatus(fail.service) : null;
    var when = last && last.at ? J.fmtWhen(last.at) : '';
    return '<div class="keyfail-card" role="group" aria-label="열쇠 거절 안내">' +
      '<div class="kf-head"><span class="kf-ico" aria-hidden="true">🔑</span>' +
      '<div class="kf-tx"><b>' + J.esc(svc) + ' 열쇠가 거절되었습니다</b>' +
      '<span>' + J.esc(fail.keyMask || '') + (st ? ' · ' + J.esc(st) : '') + ' — ' + J.esc(why) + '</span>' +
      (detail ? '<span class="kf-detail">제공사: ' + J.esc(detail) + '</span>' : '') +
      (mismatch ? '<span class="kf-detail">' + J.esc(mismatch.trim()) + '</span>' : '') +
      (when ? '<span class="kf-when">마지막 확인 ' + J.esc(when) + '</span>' : '') +
      '</div></div>' +
      '<div class="kf-actions">' +
      '<button class="btn primary sm" data-kf="keys" type="button">🔑 다른 키로 바꾸기</button>' +
      '<button class="btn ghost sm" data-kf="del" type="button">이 키 지우기</button>' +
      (opts.retry ? '<button class="btn ghost sm" data-kf="retry" type="button">↻ 다시 시도</button>' : '') +
      '</div></div>';
  };
  J.bindKeyCard = function (scope, opts) {
    opts = opts || {};
    var fail = opts.fail || {};
    if (!scope || !scope.querySelectorAll) return;
    scope.querySelectorAll('[data-kf]').forEach(function (b) {
      if (b.__kfBound) return;
      b.__kfBound = true;
      b.addEventListener('click', function () {
        var act = b.getAttribute('data-kf');
        if (act === 'keys') { J.openKeySetup(); return; }
        if (act === 'del') {
          var svc = fail.service;
          var e = svc ? J.activeEntry(svc) : null;
          if (e) { J.removeKey(svc, e.id); J.toast((J.SERVICES[svc] || {}).label + ' 열쇠를 지웠습니다'); }
          if (typeof opts.onChanged === 'function') opts.onChanged();
          return;
        }
        if (act === 'retry' && typeof opts.onRetry === 'function') opts.onRetry();
      });
    });
  };

  /* 429로 전체가 막혔을 때 배치를 더 돌리지 말지 판단하는 서킷 브레이커 */
  J.aiCircuitOpen = function (fail) {
    if (!fail) return false;
    if (fail.kind !== 'limit') return false;
    /* 무료 열쇠가 하나뿐이고 대안 서비스도 없으면 바로 열립니다. */
    var services = J.readyServices();
    if (services.length > 1) return false;
    return true;
  };
  J.aiCoolLeft = function () { return J.aiCooldownLeft(); };

  /* ------------------------------- 데모 문장 생성 */
  var DEMO_TAG = '\n\n_🎭 체험 모드 예시 답변입니다. [🔑 무료 키]를 넣으면 실제 AI가 이 질문에 직접 답합니다._';

  function shortTopic(t) {
    var s = J.clip(J.plain(t).replace(/^\[[^\]]*\]\s*/g, ''), 60);
    return s;
  }

  /* 의도별 예시 답변 — 하나의 고정 틀을 모든 질문에 붙이지 않습니다. */
  function answerDemo(kind, topic, ic, frame) {
    var what = shortTopic(topic) || '요청';

    if (kind === 'critique') {
      var gaps = {
        '본질·구조 분석': '후보가 뜻 설명에만 머물고, 실제로 부를 때의 어감 비교가 빠졌습니다.',
        '창의·발상 전환': '이름이 안전한 쪽으로만 모였습니다. 한 번 웃거나 한 번에 기억나는 이름이 없습니다.',
        '현실·사실 검증': '상표·도메인·핸들 확인 절차가 없습니다. 정한 뒤에 못 쓰면 처음부터 다시입니다.',
        '비판·리스크': '이름을 바꾸면 기존 사용자가 혼란스럽습니다. 변경 공지와 유예 기간이 빠졌습니다.'
      };
      var gap = gaps[frame] || '“' + J.clip(what, 28) + '”에서 무엇을 성공으로 볼지가 아직 없습니다.';
      return '**맹점**\n· ' + gap + '\n· 첫 답이 좋아 보여도 같은 형식만 반복하면 두 번째 질문에서 무너집니다.\n\n' +
        '**더 나은 대안**\n1. 답의 형식을 질문이 정하게 하기(이름·비교·구현·분석에 각각 다른 형식)\n2. 답마다 “확인 필요” 표시를 남겨 틀린 확신을 줄이기\n\n' +
        '**한 줄 판정**: 틀을 없애는 것보다, 틀을 고르는 단계를 넣는 쪽이 낫습니다.' + DEMO_TAG;
    }

    if (kind === 'synthesis') {
      if (ic.kind === 'naming') {
        return '**이름 3개로 좁히면**\n\n' +
          '| 이름 | 뜻 | 강점 |\n| --- | --- | --- |\n' +
          '| 세비 | 알아채다 | 뜻이 분명하고 두 음절 |\n' +
          '| 도담 | 도담도담 자라다 | 한국어 정서, 부르기 쉬움 |\n' +
          '| 온새 | 온전히 새롭다 | 차분한 톤, 확장에 강함 |\n\n' +
          '**추천**: 세비 — 뜻·길이·검색 가능성의 균형이 가장 좋습니다. 정하기 전에 앱 이름·도메인·핸들 중복만 확인하세요.\n\n' +
          '**의견이 갈린 지점**: “짧고 글로벌하게”(발상) vs “뜻이 분명하게”(구조). 둘 다 만족하는 쪽이 세비입니다.' + DEMO_TAG;
      }
      return '**정리**\n세 관점을 합치면 “정답 하나를 고르는 게 아니라, 질문의 종류에 맞는 답의 모양을 고르는 것”이 핵심입니다.\n\n' +
        '**왜 이 결론인가**\n· 구조 관점: 문제를 먼저 정의해야 답이 흔들리지 않습니다.\n· 발상 관점: 같은 틀은 기억에 남지 않습니다.\n· 검증 관점: 확인되지 않은 것을 단정하면 신뢰를 잃습니다.\n\n' +
        '**다음에 확인할 것**\n이 답이 실제로 도움이 됐는지 — 같은 질문을 다른 형태로 한 번 더 던져 보세요.' + DEMO_TAG;
    }

    if (ic.kind === 'naming') {
      var sets = {
        '본질·구조 분석': ['세비 (Sebi) — 라틴어 sapere(알아채다)에서. 짧고 뜻이 분명합니다.',
          '도담 — “도담도담” 자라는 모습. 한국어라 정겹고 부르기 쉽습니다.',
          '온새 — “온전히 새롭다”와 “온새미로(있는 그대로)”. 차분한 톤에 맞습니다.',
          '하루 — 매일 곁에 있는 하루. 일상 비서 느낌이 강합니다.',
          '바로 — “바로 처리한다”는 약속. 실행형이라는 인상이 즉시 남습니다.',
          '아이 (Ai) — AI의 소리와 “아이(동반자)”를 겹쳤습니다. 글로벌·짧은 이름.'] ,
        '창의·발상 전환': ['곁 — 한 글자. “곁에 있다”만으로 뜻이 전달됩니다.',
          '먼저 — 말하기 전에 먼저 챙긴다는 뜻. 동사가 이름이 되는 재미가 있습니다.',
          '온기 — 차가운 도구가 아니라 온기를 주는 존재.',
          '새벽 — 남들이 자는 시간에 먼저 움직인다는 이미지.',
          '물결 — 일이 물결처럼 이어지게 정리한다는 뜻.',
          '별지기 — 별을 지키는 사람. 다정하고 기억에 남습니다.'],
        '현실·사실 검증': ['세비 — 2음절, 검색·핸들 중복이 적을 가능성이 큽니다.',
          '하루 — 앱 이름으로 흔하지만 그만큼 바로 이해됩니다(상표 확인 필요).',
          '바로 — 뜻이 즉시 전달되나 사전어라 상표 등록이 어려울 수 있습니다.',
          '데일리 — 영어권에서도 통하고 도메인 확보가 쉽습니다.',
          '온새 — 발음이 부드럽고 한국어 앱과 잘 어울립니다.',
          '아이 — 짧지만 철자가 한 글자라 검색이 어렵습니다(보완 필요).'],
        '비판·리스크': ['세비 — 뜻을 모르면 “세비?”가 되지만 두 번 들으면 익숙해집니다.',
          '도담 — 좋지만 아기 이름·브랜드와 겹칠 수 있습니다.',
          '먼저 — 동사라서 “먼저야, 먼저가” 문장이 어색합니다.',
          '하루 — 너무 흔해 기억에 남지 않을 위험이 큽니다.',
          '온새 — 뜻을 설명해야 이해되는 점이 약점입니다.',
          '바로 — 뜻은 좋지만 상표·도메인 확보가 가장 어려운 축입니다.']
      };
      var list = sets[frame] || sets['본질·구조 분석'];
      var head = frame ? '**' + frame + ' 관점** — 이름 후보\n\n' : '**이름 후보**\n\n';
      var tail = frame === '비판·리스크'
        ? '\n\n**그래도 고른다면** 뜻이 분명한 2음절(세비·온새)이 오래 갑니다. 상표·도메인은 정하기 전에 꼭 확인하세요.'
        : '\n\n**고르는 기준**\n· 부르기: 두 음절이 가장 기억에 남습니다.\n· 검색: 앱 이름·도메인·핸들이 겹치지 않는지 먼저 확인하세요.\n· 확장: 기능이 늘어도 어색하지 않은 이름이 좋습니다.\n\n**추천**: ' + (frame === '창의·발상 전환' ? '곁 또는 새벽 — 뜻이 한 번에 그려집니다.' : '세비(뜻이 분명) 또는 도담(한국어 정서).');
      return head + list.map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n') + tail + DEMO_TAG;
    }

    if (ic.kind === 'compare') {
      return '**비교 기준**: 비용 · 지금 상황 적합도 · 유지 편의\n\n' +
        '| 기준 | A안 | B안 |\n| --- | --- | --- |\n' +
        '| 비용 | 낮음 | 중간 |\n| 적합도 | 빠르게 시작 | 오래 쓰기 |\n| 유지 | 손이 적게 감 | 관리 필요 |\n\n' +
        '**상황별로**\n· 지금 바로 시작해야 한다면 A안이 낫습니다.\n· 6개월 이상 쓸 거라면 B안의 초기 비용이 결국 남습니다.\n\n' +
        '**추천**: “' + what + '”라면 A안으로 시작해 2주 뒤 지표 하나(시간·비용)를 보고 B안으로 옮기세요.' + DEMO_TAG;
    }

    if (ic.kind === 'build') {
      return '**만들 것**\n' + what + ' — 한 화면에서 입력하고 결과를 바로 보는 작은 앱.\n\n' +
        '**구조**\n· 화면 1개, 상태는 기기 저장(localStorage)\n· 입력 → 목록 → 수정·삭제 3동작\n\n' +
        '**화면 흐름**\n1. 제목과 한 줄 설명\n2. 입력창 + 추가 버튼\n3. 결과 목록(비었을 때 안내)\n\n' +
        '**확인할 점**\n· 빈 입력 거부 · 새로고침 후 유지 · 390px에서 가로 넘침 없음 · 버튼 44px' + DEMO_TAG;
    }

    if (ic.kind === 'debug') {
      return '**증상**\n“' + what + '”\n\n' +
        '**가능한 원인**\n1. 입력값이 비었거나 형식이 다름 — 확인: 같은 동작을 빈 값으로 한 번 더\n2. 연결(키·주소)이 끊김 — 확인: 설정 › 연결 확인\n3. 이전 상태가 남아 있음 — 확인: 새 대화/새로고침 후 재현\n\n' +
        '**먼저 할 확인 순서**\n재현 → 화면의 오류 문구 그대로 읽기 → 2번(연결) 확인 → 그래도 같으면 3번(상태 초기화)' + DEMO_TAG;
    }

    if (ic.kind === 'plan') {
      if (/(할\s*일|투두|todo|체크리스트)/i.test(what)) {
        return '**오늘 할 일**\n1. 가장 급한 일 1개 (25분)\n2. 그다음 1개 (25분)\n3. 5분 정리·내일 준비\n\n' +
          '**먼저 할 한 가지**: 1번에 25분 타이머를 켜고 시작하세요.\n\n' +
          '**왜 이 순서인가**: 급한 일을 먼저 끝내야 남은 시간에 마음이 편합니다.' + DEMO_TAG;
      }
      return '**목표**\n' + what + '\n\n' +
        '**순서**\n1. 오늘: 끝낼 수 있는 크기로 한 가지를 자르기\n2. 2~3일: 필요한 준비물(사람·돈·시간) 확인\n3. 일주일: 첫 결과물 1개 만들기\n\n' +
        '**먼저 할 한 가지**: 지금 30분 안에 끝나는 첫 단계 하나.' + DEMO_TAG;
    }

    if (ic.kind === 'write') {
      return '**제목안**\n· ' + J.clip(what, 24) + ', 지금 정리하면 이렇게 됩니다\n\n' +
        '**도입**\n' + J.clip(what, 40) + ' — 결론부터 말하면, 작게 시작해 빨리 확인하는 쪽이 안전합니다.\n\n' +
        '**본문**\n· 왜 지금인가: 미루면 비용이 커집니다.\n· 무엇부터인지: 한 가지를 골라 끝까지.\n· 어떻게 확인하는지: 일주일 뒤 지표 하나.\n\n' +
        '**마무리**\n오늘 30분, 한 가지만 끝내 보세요.' + DEMO_TAG;
    }

    if (ic.kind === 'creative') {
      return '**아이디어**\n· 반대로 뒤집기: 모두가 “더”를 말할 때 “덜”로 승부하기\n· 다른 분야에서 빌려오기: ' + J.clip(what, 20) + '를 요리·여행의 문법으로 바꿔 보기\n· 제약 걸기: 하루 30분·0원이라는 조건을 먼저 정하고 그 안에서 풀기\n\n' +
        '**가장 해볼 만한 것**: 제약을 먼저 거는 쪽 — 아이디어가 아니라 실행이 남습니다.' + DEMO_TAG;
    }

    if (ic.kind === 'explain') {
      return '**한 줄로**\n' + J.clip(what, 50) + ' — 핵심은 “무엇을 하는지”보다 “무엇을 대신해 주는지”입니다.\n\n' +
        '**왜 그런가**\n도구가 늘어날수록 사람이 고르는 일이 늘어납니다. 그래서 고르는 일을 대신해 주는 쪽이 쓸모가 큽니다.\n\n' +
        '**예시**\n같은 질문에도 “정리해 줘”와 “이름을 지어 줘”는 필요한 답의 모양이 다릅니다.\n\n' +
        '**흔한 오해**\n똑똑한 모델 하나면 다 된다고 생각하기 쉽지만, 실제로는 의도를 읽고 형식을 고르는 단계가 따로 필요합니다.' + DEMO_TAG;
    }

    /* general · everyday · proposal */
    if (ic.kind === 'everyday') {
      return '네, 말씀하신 “' + J.clip(what, 30) + '” 듣고 있어요. 짧게 정리하면 지금은 한 가지만 골라 시작하는 게 좋겠습니다. 더 자세히 알려주시면 그에 맞게 도와드릴게요.' + DEMO_TAG;
    }

    var frameHead = frame ? '**' + frame + ' 관점**\n' : '';
    return frameHead + '“' + J.clip(what, 40) + '”에 대해 이렇게 이해했습니다.\n\n' +
      '· 요청의 핵심: ' + J.clip(what, 50) + '\n' +
      '· 제가 먼저 확인할 것: 무엇을 결과물로 원하는지(이름·비교·구현·설명)\n' +
      '· 바로 쓸 수 있는 답: 질문의 형태에 맞춰 필요한 만큼만 정리합니다.\n\n' +
      '더 구체적인 조건(대상·상황·원하는 형식)을 알려주시면 그에 맞게 다시 정리하겠습니다.' + DEMO_TAG;
  }

  J.demoAnswer = answerDemo;

  function topicOf(opts) {
    var msgs = opts.messages || [];
    for (var i = msgs.length - 1; i >= 0; i--) {
      var c = msgs[i].content;
      var t = typeof c === 'string' ? c : (c || []).map(function (p) { return p.text || ''; }).join(' ');
      if (msgs[i].role === 'user' && t.trim()) return t.trim();
    }
    return '';
  }

  J.demoText = function (opts) {
    var kind = opts.kind || 'jarvis';
    var topic = opts.topic ? J.clip(J.plain(opts.topic).replace(/^\[[^\]]*\]\s*/g, ''), 80)
      : J.clip(J.plain(topicOf(opts)).replace(/^\[[^\]]*\]\s*/g, ''), 80);
    var who = opts.who || '알파';
    var ic = J.intentClass ? J.intentClass(opts.topic || topic) : { kind: 'general' };
    var frame = opts.frame || '';
    if (kind === 'jarvis') {
      var hasImg = (opts.messages || []).some(function (m) { return Array.isArray(m.content) && m.content.some(function (p) { return p.type === 'image_url'; }); });
      if (hasImg) {
        return '사진을 받았습니다.\n\n' +
          '**이렇게 읽어 드릴게요**\n' +
          '1. 사진에 보이는 글자와 숫자를 그대로 옮겨 적기\n' +
          '2. 고지서·약봉투·영수증이면 금액, 납기일, 복용법만 뽑기\n' +
          '3. 모르는 단어는 쉬운 말로 바꾸기\n\n' +
          '지금은 체험 모드라 사진 내용을 실제로 읽지는 않습니다. 열쇠를 넣으면 방금 찍은 이 사진을 바로 읽습니다.' + DEMO_TAG;
      }
      return answerDemo('answer', topic, ic, frame);
    }
    if (kind === 'proposal' || kind === 'critique' || kind === 'synthesis') {
      return answerDemo(kind, topic, ic, frame);
    }
    if (kind === 'stage1' && ic.kind !== 'write' && ic.kind !== 'general') {
      return answerDemo('answer', topic, ic, frame);
    }
    if (kind === 'stage1') {
      return '**한 줄 결론**\n' + (topic ? '“' + J.clip(topic, 46) + '”은 ' : '이 주제는 ') + '작게 시작해 빠르게 검증하는 쪽이 유리합니다.\n\n' +
        '**핵심 표**\n' +
        '| 항목 | 내용 | 왜 중요한가 |\n| --- | --- | --- |\n' +
        '| 목표 | 이번 달 안에 첫 결과물 1개 | 미루지 않고 끝내는 기준 |\n' +
        '| 대상 | 실제로 쓸 사람 1명을 구체적으로 | 말이 아니라 사람 기준 |\n' +
        '| 비용 | 0원 시작, 필요하면 월 1만원 이내 | 부담 없이 반복 |\n' +
        '| 시간 | 하루 30~60분 | 꾸준함이 결과를 바꿈 |\n' +
        '| 확인 방법 | 일주일 뒤 반응 3개 보기 | 계속할지 판단 |\n\n' +
        '**최신성 체크**\n' +
        '가격·정책은 바뀌기 쉬우니 공식 발표일을 함께 확인해야 합니다. (체험 모드에서는 실제 검색을 하지 않습니다)\n\n' +
        '**초안에 쓸 소재 3개**\n' +
        '· 왜 지금 시작해야 하는가\n· 처음 하는 사람이 가장 많이 하는 실수\n· 30분 안에 끝내는 첫 단계';
    }
    if (kind === 'stage2') {
      return '## 제목 3안\n1. ' + (topic ? J.clip(topic, 30) + ', 오늘 30분이면 시작합니다' : '오늘 30분이면 시작합니다') + '\n2. 처음이라면 이 순서대로만 하세요\n3. 돈 안 쓰고 해보는 가장 빠른 방법\n\n' +
        '## 도입\n' +
        '시작이 어려운 이유는 재능이 아니라 순서가 정해져 있지 않아서입니다. 오늘 할 일을 하나로 줄이면 바로 움직일 수 있습니다. 아래 순서대로만 하면 됩니다.\n\n' +
        '## 본문\n' +
        '**1) 목표를 한 문장으로**\n결과물을 무엇으로 남길지 먼저 정합니다. “열심히 한다” 대신 “이번 주에 1개 올린다”처럼 셉니다.\n\n' +
        '**2) 준비물은 3개까지만**\n돈, 시간, 도움을 받을 사람. 이 셋만 적어도 절반은 끝납니다.\n\n' +
        '**3) 30분 첫 단계**\n오늘 끝낼 수 있는 크기로 자릅니다. 크면 시작하지 않습니다.\n\n' +
        '**4) 일주일 뒤 확인**\n반응 3개만 봅니다. 좋으면 늘리고 아니면 바꿉니다.\n\n' +
        '## 마무리\n완벽한 준비보다 오늘 한 번 해보는 편이 낫습니다. 지금 30분만 내보세요.\n\n' +
        '## 이 글에서 뺀 것\n확인되지 않은 통계와 가격은 넣지 않았습니다.';
    }
    if (kind === 'stage3') {
      return '1) 독자가 이탈할 약점 3개\n' +
        '| 위치 | 왜 약한가 | 고칠 문장 예시 |\n| --- | --- | --- |\n' +
        '| 첫 문장 | 결론이 늦게 나옴 | “오늘 30분이면 첫 결과물이 나옵니다.” |\n' +
        '| 2번째 소제목 | 준비물 설명이 추상적 | “필요한 건 종이 1장, 30분, 연락할 사람 1명뿐입니다.” |\n' +
        '| 마무리 | 행동이 하나로 안 떨어짐 | “지금 30분 타이머를 켜세요.” |\n\n' +
        '2) 논리 빈틈·빠진 근거\n· “효과가 크다”는 주장에 근거가 없습니다 → 본인 경험 1줄로 대체\n· 비용이 0원이라고 단정하기 어렵습니다 → “거의 0원”으로\n\n' +
        '3) 썸네일·표지 아이디어 3개\n' +
        '· 구도: 손이 타이머를 누르는 클로즈업 / 카피: “30분이면 끝” / 색: 아이보리+딥그린\n' +
        '· 구도: 체크리스트 3줄 / 카피: “이 3개만” / 색: 오프화이트+차콜\n' +
        '· 구도: 전후 비교 / 카피: “하기 전 vs 후” / 색: 소프트 베이지+에메랄드\n\n' +
        '4) 그대로 두면 좋은 부분\n“순서대로만 하면 됩니다”라는 문장은 남기세요.';
    }
    if (kind === 'stage4') {
      return '## 최종 제목\n' + (topic ? J.clip(topic, 34) + ' — 오늘 30분이면 시작' : '오늘 30분이면 시작하는 법') + '\n\n' +
        '## 최종 완성본\n' +
        '시작이 어려운 이유는 재능이 아니라 순서가 없어서입니다. 오늘 할 일을 하나로 줄이면 바로 움직일 수 있습니다.\n\n' +
        '**1) 목표를 한 문장으로** — 이번 주에 남길 결과물 1개를 정합니다.\n\n' +
        '**2) 준비물은 3개까지만** — 종이 1장, 30분, 연락할 사람 1명.\n\n' +
        '**3) 30분 타이머** — 오늘 끝낼 수 있는 크기로 자릅니다.\n\n' +
        '**4) 일주일 뒤 확인** — 반응 3개만 보고 늘릴지 바꿀지 정합니다.\n\n' +
        '지금 30분 타이머를 켜세요. 그게 전부입니다.\n\n' +
        '## 검수 반영표\n| 지적 | 반영한 방법 |\n| --- | --- |\n| 결론이 늦음 | 첫 문장을 결론으로 바꿈 |\n| 준비물이 추상적 | 숫자로 구체화 |\n| 마무리 행동 없음 | 타이머 켜기로 마무리 |\n\n' +
        '## 썸네일 추천\n손이 타이머를 누르는 클로즈업 + “30분이면 끝” — 행동이 바로 보입니다.\n\n' +
        '## 발행 전 체크 3개\n1. 가격·통계에 “확인 필요”가 남아 있지 않은가\n2. 첫 문장이 결론인가\n3. 마지막에 할 일이 하나인가';
    }
    if (kind === 'proposal') {
      return '제안명: ' + (topic ? J.clip(topic, 28) + ' 실행안' : '실행안') + '\n\n' +
        '**핵심**\n작게 시작해 1주일 안에 눈에 보이는 결과 1개를 만드는 방식이 가장 안전합니다.\n\n' +
        '**실행 3단계**\n1. 오늘: 목표 1문장 + 준비물 3개 정리\n2. 3일: 첫 결과물 초안 만들기\n3. 7일: 반응 3개 보고 유지/수정\n\n' +
        '**예상 비용**\n거의 0원. 필요하면 월 1만원 이내 도구 1개.\n\n' +
        '**위험**\n한 번에 크게 벌이면 대부분 중간에 멈춥니다. 범위를 줄이는 게 핵심입니다.';
    }
    if (kind === 'critique') {
      return '**동의하는 부분**\n작게 시작한다는 방향은 맞습니다.\n\n' +
        '**반대·보완 3가지**\n1. “1주일”은 너무 짧을 수 있습니다 — 첫 주는 준비에 쓰고 2주째 결과를 봅니다.\n2. 비용 0원 가정은 도구·시간 비용을 빼먹습니다 — 시간을 돈으로 환산해 적으세요.\n3. 확인 지표가 “반응 3개”로 모호합니다 — 클릭·저장·문의 중 하나로 정하세요.\n\n' +
        '**추천**\n가장 현실적인 안은 2주 계획 + 지표 1개입니다.';
    }
    if (kind === 'synthesis') {
      return '## 비교표\n| 항목 | A안(작게 시작) | B안(2주 계획) |\n| --- | --- | --- |\n| 속도 | 빠름 | 보통 |\n| 안정성 | 낮음 | 높음 |\n| 비용 | 거의 0원 | 거의 0원 |\n| 추천 상황 | 이미 경험 있음 | 처음 시작 |\n\n' +
        '## 최종 통합안\n처음이라면 **2주 계획**으로 시작하되, 첫날 30분 안에 끝나는 일 1개를 반드시 합니다. 지표는 하나만 정합니다(예: 저장 수).\n\n' +
        '## 바로 할 일 3개\n1. 오늘: 목표 1문장\n2. 내일: 준비물 3개\n3. 2주 뒤: 지표 1개 확인\n\n' +
        '## 남은 쟁점\n예산을 쓸지 여부 — 0원으로 먼저 해보고 필요할 때만 씁니다.';
    }
    if (kind === 'polish') {
      return '**다듬은 문장**\n' + (topic ? '“' + J.clip(topic, 60) + '”' : '요청하신 문장') + ' → “핵심만 남기면 이렇게 됩니다: 오늘 30분, 준비물 3개, 결과물 1개.”\n\n' +
        '**바꾼 이유**\n· 길이를 줄였습니다\n· 결론을 앞으로 옮겼습니다\n· 번역투를 걷어냈습니다';
    }
    if (kind === 'todo') {
      return '✅ **할 일 정리**\n1. 목표 한 문장으로 적기 (5분)\n2. 필요한 준비물 3개 확인 (10분)\n3. 첫 단계 30분 타이머 (30분)\n4. 일주일 뒤 확인할 지표 1개 정하기 (5분)';
    }
    if (kind === 'translate') {
      return '번역 결과입니다.\n\n**English**\nHere is a short summary: start small, keep three materials ready, and check one signal after two weeks.\n\n(체험 모드에서는 실제 번역 대신 형식을 보여 드립니다.)';
    }
    if (kind === 'agent') {
      return '보고: ' + (topic ? '“' + J.clip(topic, 30) + '”' : '요청') + ' 관련해 확인한 내용을 정리했습니다. 확정된 것 2개, 확인이 필요한 것 1개입니다.';
    }
    if (kind === 'code-design') {
      return '**[설계]**\n' +
        '1. 요구 정리: 한 화면에서 입력 → 목록 → 삭제가 되는 작은 앱\n' +
        '2. 구조: 단일 HTML, 상태는 localStorage, 렌더 함수 하나\n' +
        '3. 화면: 상단 제목, 입력창+추가 버튼, 목록(체크박스), 합계\n' +
        '4. 검증 포인트: 빈 입력 거부, 새로고침 후 유지, 모바일 390px 가로 넘침 없음\n' +
        '5. 접근성: 버튼 44px, 라벨 연결, 키보드 Enter 동작';
    }
    if (kind === 'code-review') {
      return '**검증 결과**\n· 통과: 빈 입력 처리, localStorage 저장, 390px 레이아웃\n· 지적: 삭제 버튼이 44px보다 작음 → 패딩 확대\n· 지적: 목록이 비었을 때 안내 문구 없음 → 빈 상태 추가\n· 결론: 두 가지만 고치면 바로 쓸 수 있습니다.';
    }
    return '확인했습니다.' + DEMO_TAG;
  };

  /* 데모용 완성 HTML (앱 만들기 시뮬레이션 통과) */
  J.demoHtml = function (topic) {
    var title = J.esc(J.clip(J.plain(topic) || '나의 작은 앱', 34));
    return '<!DOCTYPE html>\n<html lang="ko"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>' + title + '</title><style>' +
      ':root{--bg:#F7F7F5;--ink:#141619;--brand:#0F5132;--brand2:#10A37F}' +
      '*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;font-size:16px;line-height:1.6}' +
      '.wrap{max-width:520px;margin:0 auto;padding:24px 20px 60px}' +
      'h1{font-size:24px;letter-spacing:-.03em;margin:0 0 6px}.sub{color:#697077;font-size:14px;margin-bottom:20px}' +
      '.card{background:#fff;border:1px solid rgba(20,22,25,.08);border-radius:20px;padding:16px;box-shadow:0 10px 28px -20px rgba(16,24,20,.5)}' +
      '.row{display:flex;gap:8px}.row input{flex:1;min-height:48px;border:1px solid rgba(20,22,25,.14);border-radius:14px;padding:0 14px;font-size:16px;outline:0}' +
      '.row input:focus{border-color:var(--brand2);box-shadow:0 0 0 4px rgba(16,163,127,.12)}' +
      '.row button{min-height:48px;padding:0 18px;border:0;border-radius:14px;background:var(--brand);color:#fff;font-size:16px;font-weight:700}' +
      'ul{list-style:none;margin:16px 0 0;padding:0}li{display:flex;align-items:center;gap:12px;padding:12px 4px;border-top:1px solid rgba(20,22,25,.08);font-size:16px}' +
      'li button{margin-left:auto;min-width:44px;min-height:44px;border-radius:12px;border:1px solid rgba(20,22,25,.12);background:#fff;color:#697077;font-size:15px}' +
      'li.done span{text-decoration:line-through;color:#9AA1A7}' +
      '.empty{text-align:center;color:#9AA1A7;font-size:15px;padding:28px 0}' +
      '.foot{margin-top:14px;font-size:13px;color:#9AA1A7}' +
      '</style></head><body><div class="wrap">' +
      '<h1>' + title + '</h1><p class="sub">오늘 할 일을 적고 하나씩 지워 보세요.</p>' +
      '<div class="card"><div class="row"><input id="v" placeholder="할 일을 입력하세요" aria-label="할 일"><button id="add">추가</button></div>' +
      '<ul id="list"></ul><p class="empty" id="empty">아직 할 일이 없습니다. 위에 적어 보세요.</p>' +
      '<p class="foot" id="foot">0개 완료</p></div>' +
      '<script>(function(){var k="one-demo-todo";var items=[];try{items=JSON.parse(localStorage.getItem(k)||"[]")}catch(e){}' +
      'var v=document.getElementById("v"),list=document.getElementById("list"),empty=document.getElementById("empty"),foot=document.getElementById("foot");' +
      'function save(){try{localStorage.setItem(k,JSON.stringify(items))}catch(e){}}' +
      'function render(){list.innerHTML="";empty.style.display=items.length?"none":"block";' +
      'items.forEach(function(it,i){var li=document.createElement("li");if(it.done)li.className="done";' +
      'var b=document.createElement("button");b.textContent=it.done?"↺":"✓";b.setAttribute("aria-label","완료 표시");' +
      'b.onclick=function(){items[i].done=!items[i].done;save();render()};' +
      'var s=document.createElement("span");s.textContent=it.text;li.appendChild(b);li.appendChild(s);' +
      'var d=document.createElement("button");d.textContent="✕";d.setAttribute("aria-label","삭제");' +
      'd.onclick=function(){items.splice(i,1);save();render()};li.appendChild(d);list.appendChild(li)});' +
      'var done=items.filter(function(x){return x.done}).length;foot.textContent=done+"개 완료 / "+items.length+"개";}' +
      'function add(){var t=(v.value||"").trim();if(!t)return;items.push({text:t,done:false});v.value="";save();render();}' +
      'document.getElementById("add").onclick=add;v.addEventListener("keydown",function(e){if(e.key==="Enter")add()});' +
      'render();})();<\/script></div></body></html>';
  };

  /* ------------------------------- 열쇠 없음 · 체험 모드 안내 카드 (v1.4.1)
     키도 없고 체험 모드도 꺼져 있으면 예시 답을 대신 내보내지 않고 이 카드를 보여 줍니다. */
  J.openKeySetup = function () {
    /* v1.6.2 — 1분 세팅 마법사가 있으면 바로 그걸 엽니다 */
    if (J.settings && J.settings.wizard && root.document) {
      try { J.settings.wizard(); return; } catch (e) {}
    }
    if (J.app) J.app.go('settings');
    setTimeout(function () {
      var doc = root.document;
      if (!doc) return;
      var g = doc.getElementById('keys-group');
      if (g && g.scrollIntoView) g.scrollIntoView({ behavior: 'smooth', block: 'start' });
      var inp = doc.querySelector('[data-keyin="gemini"]');
      if (inp) setTimeout(function () { try { inp.focus(); } catch (e) {} }, 320);
    }, 120);
    J.toast('무료 키는 1분이면 발급됩니다 — 제미나이 · Groq · SambaNova · OpenRouter');
  };

  J.nokeyCard = function (opts) {
    opts = opts || {};
    var legacy = 0;
    try { legacy = (J.legacyKeyCandidates && J.legacyKeyCandidates().length) || 0; } catch (e) { legacy = 0; }
    return '<div class="nokey-card" role="group" aria-label="API 키 연결 안내">' +
      '<div class="nk-head"><span class="nk-ico" aria-hidden="true">🔌</span>' +
      '<div class="nk-tx"><b>아직 API 키가 연결되지 않아 실제 AI가 답할 수 없습니다.</b>' +
      '<span>예시 답변을 대신 보여 드리지 않습니다. 무료 키 하나면 바로 진짜 답이 나옵니다.</span></div></div>' +
      '<div class="nk-actions">' +
      '<button class="btn primary sm" data-nk="keys" type="button">🚀 무료 열쇠 1분 세팅</button>' +
      '<button class="btn ghost sm" data-nk="trial" type="button">🎭 필요할 때만 체험 모드 켜기</button>' +
      '</div>' +
      (legacy ? '<button class="nk-legacy" data-nk="legacy" type="button">기존 AI TALK(debate)에 넣은 키 ' + legacy + '개 가져오기</button>' : '') +
      '<p class="nk-note">체험 모드는 설정 › 🎭 체험 모드에서 언제든 끌 수 있습니다 · 무료 열쇠: Gemini · Groq · SambaNova · OpenRouter</p>' +
      '</div>';
  };

  J.bindNokeyCard = function (scope, opts) {
    opts = opts || {};
    if (!scope || !scope.querySelectorAll) return;
    scope.querySelectorAll('[data-nk]').forEach(function (b) {
      if (b.__nkBound) return;
      b.__nkBound = true;
      b.addEventListener('click', function () {
        var act = b.getAttribute('data-nk');
        if (act === 'keys') { J.openKeySetup(); return; }
        if (act === 'trial') {
          J.setTrial(true);
          if (J.settings && J.settings.render) J.settings.render();
          J.toast('🎭 체험 모드를 켰습니다 — 예시 답변이 나옵니다');
          if (typeof opts.onTrial === 'function') opts.onTrial();
          return;
        }
        if (act === 'legacy') {
          var r = J.importLegacyKeys();
          if (J.settings && J.settings.render) J.settings.render();
          if (r.added) {
            J.toast('이전 AI TALK 키 ' + r.added + '개를 가져왔습니다');
            if (typeof opts.onKeys === 'function') opts.onKeys();
            else J.openKeySetup();
          } else {
            J.toast('가져올 키를 찾지 못했습니다');
          }
        }
      });
    });
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = J;
})(typeof window !== 'undefined' ? window : globalThis);
