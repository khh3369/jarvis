/* =========================================================
   JARVIS ONE — engine
   한 번 넣은 열쇠로 자비스·드림팀·AI TALK가 함께 씁니다.
   429·키 거절·모델 없음·네트워크 끊김을 스스로 넘깁니다.
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J = root.J || {};

  var cooldown = {};            // key fp -> until
  function fp(key) { return String(key || '').slice(0, 8) + '|' + String(key || '').length; }
  J.aiKeysSpent = function () { cooldown = {}; };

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
      h['X-Title'] = 'JARVIS ONE';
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
        return (j.error && (j.error.message || j.error.type)) || j.message || t.slice(0, 400);
      } catch (x) { return t.slice(0, 400); }
    } catch (e) { return ''; }
  }

  /* ------------------------------- 단발/스트림 1회 호출 */
  async function once(o) {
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
      /* 이미지 미지원이면 그림을 빼고 한 번 더 */
      if (st === 400 && /image|vision|multimodal/i.test(detail) && o.messages.some(function (m) { return Array.isArray(m.content); })) {
        var stripped = o.messages.map(function (m) {
          if (!Array.isArray(m.content)) return m;
          return { role: m.role, content: m.content.filter(function (p) { return p.type === 'text'; }).map(function (p) { return p.text; }).join('\n') };
        });
        return once(Object.assign({}, o, { messages: stripped, note: '이 모델은 사진을 읽지 못해 글만 보냈습니다.' }));
      }
      if (st === 429) startCooldown(key, 45e3);
      throw err(kind, (kind === 'limit' ? '요청 한도를 넘었습니다(429).' : kind === 'key' ? '열쇠가 거절되었습니다(' + st + ').' : kind === 'model' ? '모델을 찾지 못했습니다(404).' : '요청이 실패했습니다(' + st + ').'), { status: st, detail: detail });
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

  function startCooldown(key, ms) { if (key) cooldown[fp(key)] = Date.now() + (ms || 60e3); }
  function cooling(key) { return (cooldown[fp(key)] || 0) > Date.now(); }

  /* ------------------------------- 후보 사슬 만들기 */
  function candidates(target) {
    var list = [];
    var svc = target.service;
    var seen = {};
    function push(service, key, model, tag) {
      if (!service) return;
      var id = service + '|' + (key || '') + '|' + (model || '');
      if (seen[id]) return;
      seen[id] = 1;
      list.push({ service: service, key: key, model: model, tag: tag });
    }
    // 1) 같은 서비스의 열쇠들 (식은 열쇠는 뒤로)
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
    // 2) 같은 서비스의 대체 모델 (모델 문제일 때)
    var mm = (J.ST.settings.models || {})[svc] || {};
    Object.keys(mm).forEach(function (role) { if (mm[role] && mm[role] !== target.model) push(svc, J.activeKey(svc), mm[role], 'model'); });
    // 3) 다른 무료 서비스
    ['gemini', 'openrouter', 'openai', 'anthropic', 'local'].forEach(function (s2) {
      if (s2 === svc) return;
      if (!J.hasKey(s2)) return;
      if (s2 === 'local' && !J.ST.settings.local.base) return;
      var key = s2 === 'local' ? (J.ST.settings.local.key || '') : J.activeKey(s2);
      if (!key && s2 !== 'local') return;
      var model = s2 === 'local' ? J.ST.settings.local.model : J.modelFor(s2, 'fast');
      push(s2, key, model, 'other');
    });
    return list;
  }
  J.aiCandidates = candidates;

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

    /* opts: messages, target{service,model}, onDelta, onNotice, onFallback, signal, maxTokens, temperature, label */
    async ask(opts) {
      opts = opts || {};
      if (J.demoActive() || !J.hasAnyKey()) {
        return J.ai.demo(opts);
      }
      var target = opts.target || J.defaultTarget('fast');
      var chain = candidates(target);
      if (!chain.length) return J.ai.demo(opts);
      var lastErr = null;
      for (var i = 0; i < chain.length; i++) {
        var c = chain[i];
        if (opts.signal && opts.signal.aborted) throw J.abortErr();
        try {
          if (i > 0 && opts.onNotice) opts.onNotice((NOTICE[lastErr && lastErr.kind] || '다른 연결로 시도합니다') + ' · ' + (J.SERVICES[c.service] || {}).label);
          if (i > 0 && opts.onFallback) opts.onFallback(c, target);
          var text = await once({
            service: c.service, key: c.key, model: c.model, base: c.base,
            messages: opts.messages, onDelta: opts.onDelta, signal: opts.signal,
            maxTokens: opts.maxTokens, temperature: opts.temperature
          });
          if (c.key && c.service !== 'local') {
            var used = J.keyList(c.service).filter(function (k) { return k.key === c.key; })[0];
            if (used) J.setActiveKey(c.service, used.id);
          }
          return text;
        } catch (e) {
          if (J.isAbort(e)) throw e;
          lastErr = e;
          var k = classify(e);
          if (k === 'key' && c.key) startCooldown(c.key, 5 * 60e3);
          if (k === 'empty' && c.tag === 'main' && opts.onDelta) { /* 빈 응답은 다음 후보로 */ }
          if (k === 'credit') { /* 다음 후보 */ }
          if (k === 'http' && e.status === 400) {
            // 요청 자체가 잘못된 경우는 다른 곳에서도 실패할 가능성이 큼 → 한 번 더
          }
        }
      }
      var msg = friendly(lastErr);
      var e2 = err('allfail', msg, { last: lastErr });
      throw e2;
    },

    /* 지정 서비스로만 (설정의 연결 테스트) */
    async test(service, key, model) {
      var svc = service;
      var info = J.SERVICES[svc];
      var m = model || (J.ST.settings.models[svc] || {}).fast || (info && info.models.fast);
      var base = svc === 'local' ? J.ST.settings.local.base : info.base;
      var k = key || (svc === 'local' ? J.ST.settings.local.key : '');
      var t0 = Date.now();
      var text = await once({
        service: svc, key: k, model: m, base: base,
        messages: [{ role: 'user', content: '연결 확인. "ok"라고만 답해.' }],
        maxTokens: 12, temperature: 0
      });
      return { ok: true, ms: Date.now() - t0, text: String(text).slice(0, 60), model: m };
    },

    /* 데모 응답 */
    async demo(opts) {
      var text = J.demoText(opts || {});
      var onDelta = opts.onDelta;
      if (!onDelta) return text;
      await J.sleep(260, opts.signal);
      var chars = Array.from(text);
      for (var i = 0; i < chars.length;) {
        if (opts.signal && opts.signal.aborted) throw J.abortErr();
        var n = 3 + Math.floor(Math.random() * 4);
        onDelta(chars.slice(i, i + n).join(''));
        i += n;
        await J.sleep(9 + Math.random() * 8, opts.signal);
      }
      return text;
    }
  };

  function friendly(e) {
    if (!e) return 'AI에 연결하지 못했습니다. 설정에서 열쇠를 확인해 주세요.';
    var k = classify(e), st = e.status || 0;
    if (k === 'key') return '열쇠가 거절되었습니다(HTTP ' + st + '). 설정에서 키를 다시 확인해 주세요.';
    if (k === 'limit') return '무료 한도(429)에 걸렸습니다. 잠시 뒤 다시 시도하거나 다른 서비스 키를 넣어 주세요.';
    if (k === 'credit') return '크레딧이 부족합니다. 무료 조합으로 바꾸면 계속 쓸 수 있습니다.';
    if (k === 'model') return '모델 ID를 찾지 못했습니다. 설정에서 모델을 바꿔 주세요.';
    if (k === 'network') return '인터넷 연결이 끊겼거나 서버가 응답하지 않습니다.';
    if (k === 'server') return 'AI 서버가 혼잡합니다. 잠시 뒤 다시 시도해 주세요.';
    return e.message || '알 수 없는 오류가 났습니다.';
  }
  J.aiFriendly = friendly;

  /* ------------------------------- 데모 문장 생성 */
  var DEMO_TAG = '\n\n_체험 모드입니다. 설정에서 열쇠를 넣으면 실제 AI가 같은 형식으로 답합니다._';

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
    var who = opts.who || '자비스';
    if (kind === 'jarvis') {
      var hasImg = (opts.messages || []).some(function (m) { return Array.isArray(m.content) && m.content.some(function (p) { return p.type === 'image_url'; }); });
      if (hasImg) {
        return '사진을 받았습니다.\n\n' +
          '**이렇게 읽어 드릴게요**\n' +
          '1. 사진에 보이는 글자와 숫자를 그대로 옮겨 적기\n' +
          '2. 고지서·약봉투·영수증이면 금액, 납기일, 복용법만 뽑기\n' +
          '3. 모르는 단어는 쉬운 말로 바꾸기\n\n' +
          '지금은 체험 모드라 사진 내용을 실제로 읽지는 않습니다. 열쇠를 넣으면 방금 찍은 이 사진을 바로 읽고 위 형식으로 답합니다.' + DEMO_TAG;
      }
      return '네, ' + (topic ? '“' + J.clip(topic, 40) + '”에 대해 ' : '') + '정리해 드릴게요.\n\n' +
        '**한 줄 결론**\n' +
        '지금 상황에서 가장 빨리 효과를 보는 순서는 ① 지금 할 수 있는 일 1개를 정하고 ② 비용·시간을 숫자로 적고 ③ 일주일 뒤 다시 보는 것입니다.\n\n' +
        '**바로 할 일 3가지**\n' +
        '1. 목표를 한 문장으로 적기 — 결과물이 무엇인지 분명히\n' +
        '2. 필요한 준비물(돈·시간·사람)을 표로 3줄만 적기\n' +
        '3. 오늘 30분 안에 끝낼 수 있는 첫 단계 정하기\n\n' +
        '**주의할 점**\n' +
        '확인되지 않은 숫자는 넣지 마세요. 모르면 “확인 필요”로 남기는 편이 안전합니다.' + DEMO_TAG;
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

  if (typeof module !== 'undefined' && module.exports) module.exports = J;
})(typeof window !== 'undefined' ? window : globalThis);
