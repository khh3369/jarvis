/* =========================================================
   알파 에이전트 — core (상태 · 저장 · 열쇠 · 라우터 · UI 유틸)
   브라우저와 Node(테스트) 양쪽에서 쓸 수 있게 내보냅니다.
   ========================================================= */
(function (root) {
  'use strict';

  var J = root.J = root.J || {};
  J.VERSION = '1.6.2';
  J.BRAND = '알파 에이전트';
  J.CORE_NAME = '알파';
  J.APK_FILE = 'jarvis-one-debug.apk';
  J.APK_URL = 'https://khh3369.github.io/jarvis/jarvis-one-debug.apk';
  J.LIVE_URL = 'https://khh3369.github.io/jarvis/';
  J.WATCH_URL = 'https://khh3369.github.io/jarvis/watch/';
  J.WATCH_ACTION = 'com.pickle.jarvis.WATCH_COMMAND';

  var LS = {
    settings: 'jarvisOne.settings.v1',
    chat: 'jarvisOne.chat.v1',
    history: 'jarvisOne.history.v1',
    rooms: 'jarvisOne.rooms.v1',
    reminders: 'jarvisOne.reminders.v1'
  };
  J.LS = LS;

  /* ---------------------------------------------- 서비스 · 모델 */
  J.SERVICES = {
    gemini: {
      id: 'gemini', label: 'Gemini', emoji: '✨', base: 'https://generativelanguage.googleapis.com/v1beta/openai',
      keyPage: 'https://aistudio.google.com/apikey', prefix: 'AIza', hint: 'AIza… · Google AI Studio 무료 키',
      free: true, models: { fast: 'gemini-3.5-flash-lite', strong: 'gemini-3.8-flash' }
    },
    /* v1.6.2 — 공식 무료 엔진 2종 추가 (GitHub Models 는 2026-07-30 종료되어 제외) */
    groq: {
      id: 'groq', label: 'Groq', emoji: '⚡', base: 'https://api.groq.com/openai/v1',
      keyPage: 'https://console.groq.com/keys', prefix: 'gsk_', hint: 'gsk_… · 카드 없이 무료 · 초고속',
      free: true, models: { fast: 'openai/gpt-oss-20b', strong: 'openai/gpt-oss-120b' }
    },
    sambanova: {
      id: 'sambanova', label: 'SambaNova', emoji: '🌊', base: 'https://api.sambanova.ai/v1',
      keyPage: 'https://cloud.sambanova.ai/apis', prefix: '', hint: 'UUID 형식 · 카드 없이 무료(GPT-OSS 120B)',
      free: true, models: { fast: 'gpt-oss-120b', strong: 'gpt-oss-120b' }
    },
    openrouter: {
      id: 'openrouter', label: 'OpenRouter', emoji: '🌐', base: 'https://openrouter.ai/api/v1',
      keyPage: 'https://openrouter.ai/settings/keys', prefix: 'sk-or-', hint: 'sk-or-v1-… · 무료 모델 다수',
      free: true, models: { fast: 'google/gemma-4-31b-it:free', strong: 'nvidia/nemotron-3-ultra-550b-a55b:free' }
    },
    openai: {
      id: 'openai', label: 'ChatGPT (OpenAI)', emoji: '🤖', base: 'https://api.openai.com/v1',
      keyPage: 'https://platform.openai.com/api-keys', prefix: 'sk-', hint: 'sk-… · 결제 등록 필요',
      free: false, models: { fast: 'gpt-5-mini', strong: 'gpt-5.2' }
    },
    anthropic: {
      id: 'anthropic', label: 'Claude (Anthropic)', emoji: '✳️', base: 'https://api.anthropic.com/v1',
      keyPage: 'https://console.anthropic.com/settings/keys', prefix: 'sk-ant-', hint: 'sk-ant-… · 크레딧 필요',
      free: false, models: { fast: 'claude-haiku-4.5', strong: 'claude-sonnet-5' }
    },
    local: {
      id: 'local', label: '내 서버 · Hermes/Ollama', emoji: '🖥️', base: 'http://127.0.0.1:8000/v1',
      keyPage: '', prefix: '', hint: 'OpenAI 호환 주소 (예: http://192.168.0.10:8000/v1)',
      free: true, models: { fast: 'hermes3', strong: 'hermes3' }
    }
  };
  /* 무료 공식 엔진을 앞에 — 릴레이 순서이기도 합니다 (Gemini → Groq → SambaNova → OpenRouter) */
  J.FREE_SERVICES = ['gemini', 'groq', 'sambanova', 'openrouter'];
  J.KEY_SERVICES = ['gemini', 'groq', 'sambanova', 'openrouter', 'openai', 'anthropic'];
  J.SERVICE_ORDER = ['gemini', 'groq', 'sambanova', 'openrouter', 'openai', 'anthropic', 'local'];

  /* ---------------------------------------------- 키 문자열 정리 (v1.4.3)
     복사·붙여넣기에서 섞이는 보이지 않는 문자·따옴표·공백·'Bearer ' 때문에
     401이 나던 문제를 막습니다. 화면에 보이는 값과 저장되는 값을 같게 만듭니다. */
  var INVISIBLE = /[\u200B-\u200F\u2028\u2029\u2060\uFEFF\u00A0\u180E\u0000-\u001F\u007F]/g;
  J.sanitizeKey = function (raw) {
    var s = String(raw == null ? '' : raw);
    var notes = [];
    var n = 0;
    var a = s.replace(INVISIBLE, function () { n++; return ''; });
    if (n) notes.push('보이지 않는 문자 ' + n + '개');
    var b = a.trim();
    var q = b.replace(/^[\s"'`“”‘’「」]+/, '').replace(/[\s"'`“”‘’「」]+$/, '');
    if (q !== b) notes.push('따옴표·앞뒤 공백');
    var c = q.replace(/^(?:authorization\s*:\s*)?bearer\s+/i, '');
    if (c !== q) notes.push('Bearer 머리말');
    var v = c.replace(/\s+/g, '');
    if (v !== c) notes.push('중간 공백·줄바꿈');
    return { value: v, notes: notes, changed: v !== s };
  };
  J.cleanKey = function (raw) { return J.sanitizeKey(raw).value; };
  /* 사람이 읽는 정리 안내 — 바뀐 게 없으면 '' */
  J.keyCleanNote = function (san) {
    if (!san || !san.notes || !san.notes.length) return '';
    return san.notes.join(' · ') + ' 제거 후 저장했습니다';
  };

  /* 키 앞자리로 서비스를 알아냅니다 (키-주소 불일치 자동 감지). */
  J.serviceOfKey = function (key) {
    var k = J.cleanKey ? J.cleanKey(key) : String(key || '').trim();
    if (!k) return '';
    if (/^AIza[0-9A-Za-z_\-]{6,}/.test(k) || /^AIza/.test(k)) return 'gemini';
    if (/^sk-or-/.test(k)) return 'openrouter';
    if (/^gsk_/.test(k)) return 'groq';
    if (/^sk-ant-/.test(k)) return 'anthropic';
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(k)) return 'sambanova';
    if (/^sk-/.test(k)) return 'openai';
    if (/^magpie$/i.test(k)) return 'local';
    return '';
  };
  /* 이미 끝난 서비스의 키 — 붙여넣으면 이유를 알려 줍니다 (v1.6.2)
     GitHub Models 는 2026-07-30 에 완전히 종료되었습니다(공식 변경로그). */
  J.RETIRED_ENGINES = {
    github: {
      label: 'GitHub Models', ended: '2026-07-30',
      why: 'GitHub Models는 2026년 7월 30일부로 완전히 종료되었습니다(플레이그라운드·추론 API·BYOK 포함).',
      instead: '대신 Groq·SambaNova·Gemini·OpenRouter 열쇠를 쓰면 똑같이 무료로 쓸 수 있습니다.'
    }
  };
  J.retiredKeyService = function (key) {
    var k = J.cleanKey ? J.cleanKey(key) : String(key || '').trim();
    if (/^(github_pat_|ghp_|githubmodels_)/.test(k)) return 'github';
    return '';
  };
  /* 키 생김새 — 화면 안내용 */
  J.keyShape = function (key) {
    var k = J.cleanKey ? J.cleanKey(key) : String(key || '').trim();
    var svc = J.serviceOfKey(k);
    var head = k.slice(0, 6);
    return {
      service: svc,
      known: !!svc,
      head: head,
      short: k.length < 20,
      label: svc ? J.SERVICES[svc].label : '알 수 없는 형식'
    };
  };
  J.serviceOfBase = function (base) {
    var b = String(base || '').toLowerCase();
    if (!b) return '';
    if (b.indexOf('openrouter.ai') !== -1) return 'openrouter';
    if (b.indexOf('api.groq.com') !== -1) return 'groq';
    if (b.indexOf('api.sambanova.ai') !== -1) return 'sambanova';
    if (b.indexOf('generativelanguage.googleapis.com') !== -1) return 'gemini';
    if (b.indexOf('api.openai.com') !== -1) return 'openai';
    if (b.indexOf('api.anthropic.com') !== -1) return 'anthropic';
    if (/127\.0\.0\.1|localhost|192\.168\.|10\.\d+\.|:11434|:8000|:3425/.test(b)) return 'local';
    return '';
  };
  J.isChineseModel = function (id) {
    return /(^|\/)(qwen|deepseek|glm|zhipu|moonshot|kimi|minimax|baidu|ernie|yi-|01-ai|internlm|stepfun|hunyuan|doubao|baichuan|lingyiwanwu|sensetime|tencent|bytedance)/i.test(String(id || ''));
  };
  J.isFreeModel = function (id) { return /:free\s*$/i.test(String(id || '')); };

  /* ---------------------------------------------- 상태 */
  function clone(o) {
    if (J.compat && J.compat.clone) { try { return J.compat.clone(o); } catch (e) {} }
    return JSON.parse(JSON.stringify(o));
  }
  J.clone = clone;

  J.defaults = function () {
    return {
      settings: {
        auto: true,                 // 완전 자동 (기본)
        mode: 'free',               // free | paid
        paidAI: 'claude',           // claude | chatgpt | gemini
        theme: 'auto',              // auto | light | dark
        font: 'normal',             // small | normal | large
        kakao: false,               // 카톡 하늘색 배경
        speak: false,               // 답변 자동 읽기
        speechRate: 1.0,
        demo: false,                // (v1.4.0 이전 호환용 · 이제 쓰지 않음)
        trial: false,               // 🎭 체험 모드 — 사용자가 직접 켤 때만 예시 답변
        trialNoticeSeen: false,     // 체험 모드 안내를 한 번 봤는지
        models: {
          gemini: { fast: 'gemini-3.5-flash-lite', strong: 'gemini-3.8-flash' },
          groq: { fast: 'openai/gpt-oss-20b', strong: 'openai/gpt-oss-120b' },
          sambanova: { fast: 'gpt-oss-120b', strong: 'gpt-oss-120b' },
          openrouter: { fast: 'google/gemma-4-31b-it:free', strong: 'nvidia/nemotron-3-ultra-550b-a55b:free' },
          openai: { fast: 'gpt-5-mini', strong: 'gpt-5.2' },
          anthropic: { fast: 'claude-haiku-4.5', strong: 'claude-sonnet-5' },
          local: { fast: 'hermes3', strong: 'hermes3' }
        },
        keys: { gemini: [], groq: [], sambanova: [], openrouter: [], openai: [], anthropic: [] },
        activeKey: {},
        /* 서비스별 마지막 연결 확인 결과 — {keyId, keyMask, ok, kind, status, detail, ms, model, at} */
        keyStatus: {},
        /* v1.6.0 — 429 한도 대기(서비스별). {svc:{until, at, ms, basis, detail}} */
        limits: {},
        local: { base: '', key: 'magpie', model: 'hermes3' },
        lastMode: 'auto',
        seenIntro: false,
        /* v1.6.1 — 음성(듣기·말하기). settings.speak 는 voice.on 의 옛 이름입니다 */
        voice: { on: false, rate: 1.0, pitch: 1.0, voiceURI: '', stt: 'auto', autoSend: true, correct: true, lang: 'ko-KR' },
        /* v1.6.1 — 수신 전화 발신자 안내 · 갤럭시 워치 리모컨 (APK 전용) */
        callAnnounce: false,
        watchRemote: false
      },
      chat: { currentId: '', sessions: [] },
      history: [],
      rooms: [],
      reminders: []
    };
  };

  /* 저장은 compat 의 안전 저장소를 거칩니다 (시크릿 모드·용량 초과에서도 앱이 살아 있게) */
  function readJSON(key, fallback) {
    try {
      var raw = J.compat && J.compat.storageGet ? J.compat.storageGet(key)
        : (root.localStorage && root.localStorage.getItem(key));
      if (!raw) return fallback;
      var v = JSON.parse(raw);
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function writeJSON(key, value) {
    if (J.compat && J.compat.storageSet) {
      var ok = J.compat.storageSet(key, JSON.stringify(value));
      J.storageMode = J.compat.storageMode ? J.compat.storageMode() : (ok ? 'local' : 'memory');
      return ok;
    }
    try {
      if (root.localStorage) root.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }
  J.readJSON = readJSON;
  J.writeJSON = writeJSON;

  J.ST = null;

  J.load = function () {
    var d = J.defaults();
    var s = readJSON(LS.settings, {});
    var st = J.ST = {
      settings: Object.assign(d.settings, s || {}),
      chat: Object.assign(d.chat, readJSON(LS.chat, {}) || {}),
      history: readJSON(LS.history, []) || [],
      rooms: readJSON(LS.rooms, []) || [],
      reminders: readJSON(LS.reminders, []) || []
    };
    // 중첩 기본값 보정
    if (!st.settings.keys || typeof st.settings.keys !== 'object') st.settings.keys = {};
    J.KEY_SERVICES.forEach(function (sv) {
      if (!Array.isArray(st.settings.keys[sv])) st.settings.keys[sv] = [];
    });
    if (!st.settings.activeKey || typeof st.settings.activeKey !== 'object') st.settings.activeKey = {};
    if (!st.settings.keyStatus || typeof st.settings.keyStatus !== 'object') st.settings.keyStatus = {};
    if (!st.settings.limits || typeof st.settings.limits !== 'object') st.settings.limits = {};
    if (!st.settings.models || typeof st.settings.models !== 'object') st.settings.models = d.settings.models;
    Object.keys(d.settings.models).forEach(function (sv) {
      st.settings.models[sv] = Object.assign(d.settings.models[sv], st.settings.models[sv] || {});
    });
    st.settings.local = Object.assign(d.settings.local, st.settings.local || {});
    /* v1.6.1 — 음성 설정 정규화 (옛 speak 스위치와 같은 값) */
    if (!st.settings.voice || typeof st.settings.voice !== 'object') st.settings.voice = d.settings.voice;
    st.settings.voice = Object.assign(d.settings.voice, st.settings.voice || {});
    if (st.settings.voice.voiceURI == null) st.settings.voice.voiceURI = '';
    st.settings.voice.on = !!(st.settings.voice.on || st.settings.speak);
    if (typeof st.settings.callAnnounce !== 'boolean') st.settings.callAnnounce = false;
    if (typeof st.settings.watchRemote !== 'boolean') st.settings.watchRemote = false;
    /* v1.6.2 — Gemini 2.5/2.0 계열은 2026-12-01 부로 새 모델로 자동 라우팅·종료되었습니다.
       예전 '기본값'을 쓰던 기기만 현재 무료 모델로 옮깁니다(직접 고른 모델은 그대로). */
    try {
      var gm = st.settings.models.gemini || {};
      var NEW_FAST = 'gemini-3.5-flash-lite', NEW_STRONG = 'gemini-3.8-flash';
      var oldFast = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.0-flash-001', 'gemini-2.0-flash-lite'];
      var oldStrong = ['gemini-2.5-pro', 'gemini-2.0-pro', 'gemini-2.0-pro-exp'];
      if (oldFast.indexOf(gm.fast) !== -1) gm.fast = NEW_FAST;
      if (oldStrong.indexOf(gm.strong) !== -1) gm.strong = NEW_STRONG;
      if (!gm.fast) gm.fast = NEW_FAST;
      if (!gm.strong) gm.strong = NEW_STRONG;
      st.settings.models.gemini = gm;
    } catch (eM) {}
    /* 이 기기 저장소가 비었는데 앱에 백업이 있으면 되살립니다 (앱 재실행·저장소 정리 대비) */
    try {
      var hasAny = J.KEY_SERVICES.some(function (sv) { return (st.settings.keys[sv] || []).length > 0; });
      if (!hasAny) {
        var mirror = J.vaultMirror.pull();
        if (mirror && mirror.keys) {
          var restored = 0;
          J.KEY_SERVICES.forEach(function (sv) {
            var list = Array.isArray(mirror.keys[sv]) ? mirror.keys[sv] : [];
            if (list.length) restored += list.length;
            st.settings.keys[sv] = list.filter(function (k) { return k && typeof k.key === 'string' && k.key.length > 7; })
              .map(function (k) { return { id: k.id || ('k' + Math.random().toString(36).slice(2, 8)), key: k.key, at: k.at || Date.now(), label: k.label || '열쇠' }; });
          });
          if (restored) {
            if (mirror.activeKey && typeof mirror.activeKey === 'object') st.settings.activeKey = mirror.activeKey;
            J.vaultMirrorRestored = restored;
          }
        }
      }
    } catch (e) {}
    return st;
  };

  J.saveSettings = function () { return writeJSON(LS.settings, J.ST.settings); };
  J.saveChat = function () {
    var c = J.ST.chat;
    // 최근 40 세션 · 세션당 120 메시지로 제한 (기기 저장 한도 보호)
    if (c.sessions.length > 40) c.sessions = c.sessions.slice(0, 40);
    c.sessions.forEach(function (s) { if (s.messages.length > 120) s.messages = s.messages.slice(-120); });
    return writeJSON(LS.chat, c);
  };
  J.saveHistory = function () {
    if (J.ST.history.length > 60) J.ST.history = J.ST.history.slice(0, 60);
    return writeJSON(LS.history, J.ST.history);
  };
  J.saveRooms = function () {
    J.ST.rooms.forEach(function (r) { if (r.messages.length > 200) r.messages = r.messages.slice(-200); });
    return writeJSON(LS.rooms, J.ST.rooms);
  };
  J.saveReminders = function () { return writeJSON(LS.reminders, J.ST.reminders); };
  J.saveAll = function () { J.saveSettings(); J.saveChat(); J.saveHistory(); J.saveRooms(); J.saveReminders(); };

  /* ---------------------------------------------- 열쇠 보관함 */
  /* 앱(APK)에서 WebView 저장소가 지워져도 열쇠가 살아남도록 SharedPreferences 에 한 벌 더 둡니다. (v1.4.3)
     브라우저에서는 조용히 아무 일도 하지 않습니다. */
  J.vaultMirror = {
    available: function () {
      try { return !!(root.AndroidBridge && root.AndroidBridge.saveVault && root.AndroidBridge.loadVault); } catch (e) { return false; }
    },
    pull: function () {
      try {
        if (!J.vaultMirror.available()) return null;
        var raw = root.AndroidBridge.loadVault();
        if (!raw) return null;
        var v = JSON.parse(raw);
        if (!v || typeof v !== 'object' || !v.keys || typeof v.keys !== 'object') return null;
        return v;
      } catch (e) { return null; }
    },
    push: function () {
      try {
        if (!J.vaultMirror.available() || !J.ST) return false;
        root.AndroidBridge.saveVault(JSON.stringify({
          keys: J.ST.settings.keys, activeKey: J.ST.settings.activeKey, at: Date.now()
        }));
        return true;
      } catch (e) { return false; }
    }
  };
  /* 열쇠가 바뀌면 상단 배지·연결 시트가 바로 따라오도록 (v1.4.2) */
  J.afterKeyChange = function (opts) {
    opts = opts || {};
    try { if (J.aiForgetKey && opts.key) J.aiForgetKey(opts.key); } catch (e) {}
    try {
      if (J.aiRefreshState) J.aiRefreshState();
      else if (J.app && J.app.refreshState) J.app.refreshState();
    } catch (e) {}
    try { if (J.aiBar && J.aiBar.update) J.aiBar.update(); } catch (e) {}
    try { J.vaultMirror.push(); } catch (e) {}
  };
  J.keyList = function (service) {
    var l = (J.ST.settings.keys || {})[service];
    return Array.isArray(l) ? l : [];
  };
  /* 기기에 실제로 저장됐는지 확인 — 저장 실패(용량·보안 모드)를 '저장됨'으로
     거짓 표시하지 않기 위해 localStorage를 다시 읽어 봅니다. (v1.4.3) */
  J.keyIsStored = function (service, id) {
    try {
      var raw = root.localStorage && root.localStorage.getItem(LS.settings);
      if (!raw) return false;
      var s = JSON.parse(raw) || {};
      var l = (s.keys || {})[service] || [];
      return l.some(function (k) { return k && k.id === id; });
    } catch (e) { return false; }
  };
  /* 저장이 안 되는 이유 — 'quota' | 'blocked' | '' */
  J.storageProblem = function () {
    try {
      if (!root.localStorage) return 'blocked';
      var k = 'jarvisOne.probe.v1';
      root.localStorage.setItem(k, '1');
      root.localStorage.removeItem(k);
      return '';
    } catch (e) {
      var n = (e && e.name) || '';
      if (/Quota|quota/.test(n) || /quota/i.test(String(e && e.message))) return 'quota';
      return 'blocked';
    }
  };
  J.storageProblemText = function (p) {
    if (p === 'quota') return '기기 저장 공간이 가득 찼습니다 — 기록을 조금 지우고 다시 저장해 주세요';
    if (p === 'blocked') return '이 브라우저/앱에서 기기 저장이 막혀 있습니다(시크릿 모드·개인정보 보호 설정)';
    return '';
  };
  J.addKey = function (service, key) {
    key = J.cleanKey ? J.cleanKey(key) : String(key || '').trim();
    if (!key) return null;
    var list = J.keyList(service);
    var found = list.filter(function (k) { return J.cleanKey(k.key) === key; })[0];
    if (found) {
      J.setActiveKey(service, found.id);
      found.stored = J.keyIsStored(service, found.id);
      J.afterKeyChange({ key: key });
      return found;
    }
    var entry = { id: 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), key: key, at: Date.now(), label: '열쇠 ' + (list.length + 1) };
    list.push(entry);
    J.ST.settings.keys[service] = list;
    J.ST.settings.activeKey[service] = entry.id;
    J.saveSettings();
    /* 저장된 뒤에만 '저장됨'이라고 말합니다 */
    entry.stored = J.keyIsStored(service, entry.id);
    if (!entry.stored) entry.storageProblem = J.storageProblem() || 'unknown';
    J.clearKeyStatus(service);
    J.afterKeyChange({ key: key });
    return entry;
  };
  J.removeKey = function (service, id) {
    var gone = J.keyList(service).filter(function (k) { return k.id === id; })[0];
    var list = J.keyList(service).filter(function (k) { return k.id !== id; });
    J.ST.settings.keys[service] = list;
    if (J.ST.settings.activeKey[service] === id) J.ST.settings.activeKey[service] = list[0] ? list[0].id : '';
    J.saveSettings();
    J.afterKeyChange({ key: gone && gone.key });
  };
  J.setActiveKey = function (service, id) {
    J.ST.settings.activeKey[service] = id;
    J.saveSettings();
    J.afterKeyChange();
  };
  /* ---------------------------------------------- 열쇠별 마지막 확인 상태 (v1.4.3)
     "어느 서비스의 어떤 키가 왜 거절됐는지"를 기억해 칩·카드에 그대로 보여 줍니다. */
  J.setKeyStatus = function (service, patch) {
    var st = J.ST.settings;
    if (!st.keyStatus || typeof st.keyStatus !== 'object') st.keyStatus = {};
    var cur = st.keyStatus[service] || {};
    Object.keys(patch || {}).forEach(function (k) { cur[k] = patch[k]; });
    cur.at = Date.now();
    st.keyStatus[service] = cur;
    J.saveSettings();
    return cur;
  };
  J.keyStatus = function (service) {
    return (J.ST.settings.keyStatus || {})[service] || null;
  };
  J.clearKeyStatus = function (service) {
    var st = J.ST.settings;
    if (!st.keyStatus) st.keyStatus = {};
    delete st.keyStatus[service];
    J.saveSettings();
  };
  /* 키를 다른 서비스 칸으로 옮깁니다 (잘못 붙여넣었을 때) */
  J.relocateKey = function (from, to, key) {
    var k = J.cleanKey ? J.cleanKey(key) : String(key || '').trim();
    if (!from || !to || from === to || !k) return null;
    var old = J.keyList(from).filter(function (x) { return J.cleanKey(x.key) === k; })[0];
    if (old) J.removeKey(from, old.id);
    return J.addKey(to, k);
  };
  /* 이 서비스가 429로 쉬는 중이면 남은 밀리초 (열쇠별 + 서비스 한도 중 큰 값) */
  J.aiServiceCooldown = function (service) {
    var left = 0;
    if (J.keyList(service).length) {
      J.keyList(service).forEach(function (k) {
        if (J.aiKeyCooldown) left = Math.max(left, J.aiKeyCooldown(k.key));
      });
    }
    if (J.aiLimitLeft) left = Math.max(left, J.aiLimitLeft(service));
    return left;
  };

  /* ---------------------------------------------- 한도 카운트다운 표기 (v1.6.0)
     429로 쉬는 시간을 사람이 읽는 시계로: 00:45 · 1:02:05 */
  J.fmtCountdown = function (ms) {
    var s = Math.max(0, Math.ceil((Number(ms) || 0) / 1000));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    function p(n) { return n < 10 ? '0' + n : String(n); }
    if (h > 0) return h + ':' + p(m) + ':' + p(sec);
    return p(m) + ':' + p(sec);
  };
  J.cdText = function (kind, ms) {
    var t = J.fmtCountdown(ms);
    if (kind === 'short') return '⏱️ ' + t;
    if (kind === 'sec') return t + '초';
    return '⏱️ ' + t + ' 후 풀림';
  };
  J.activeEntry = function (service) {
    var list = J.keyList(service);
    if (!list.length) return null;
    var id = J.ST.settings.activeKey[service];
    return list.filter(function (k) { return k.id === id; })[0] || list[0];
  };
  J.activeKey = function (service) {
    if (service === 'local') return J.ST.settings.local.key || '';
    var e = J.activeEntry(service);
    return e ? (J.cleanKey ? J.cleanKey(e.key) : e.key) : '';
  };
  J.hasKey = function (service) {
    if (service === 'local') return !!J.ST.settings.local.base;
    return J.keyList(service).length > 0;
  };
  J.hasAnyKey = function () {
    return J.KEY_SERVICES.some(J.hasKey) || !!J.ST.settings.local.base;
  };
  /* 🎭 체험 모드 — 기본 OFF. 사용자가 설정 스위치로 켰을 때만 예시 답변이 나옵니다.
     (v1.4.1) 열쇠가 없다고 자동으로 체험 답변을 내보내지 않습니다. */
  J.demoActive = function () {
    return !!J.ST.settings.trial;
  };
  J.setTrial = function (on) {
    J.ST.settings.trial = !!on;
    J.saveSettings();
    if (J.app && J.app.refreshState) J.app.refreshState();
    return J.ST.settings.trial;
  };
  /* 실제 AI가 답할 수 있는 상태인가 (열쇠가 있거나, 사용자가 체험 모드를 켰거나) */
  J.aiReady = function () {
    return J.demoActive() || J.hasAnyKey();
  };

  /* ---------------------------------------------- 예전 AI TALK(debate/) 열쇠 가져오기 */
  J.legacyKeyCandidates = function () {
    var out = [];
    function push(k) {
      k = String(k || '').trim();
      if (!k || k.length < 8) return;
      if (out.indexOf(k) === -1) out.push(k);
    }
    try {
      var ls = root.localStorage;
      if (!ls) return out;
      var raw = ls.getItem('aiDebate.settings.v1');
      if (raw) {
        var s = JSON.parse(raw) || {};
        var c = s.connection || {};
        push(c.apiKey);
        push(c.geminiFallbackKey);
        (Array.isArray(c.keyVault) ? c.keyVault : []).forEach(function (e) { push(e && e.key); });
      }
      /* 다른 화면에서만 쓰던 단일 키 흔적 */
      ['aiDebate.apiKey.v1', 'jarvis.apiKey.v1'].forEach(function (k) { push(ls.getItem(k)); });
    } catch (e) {}
    return out;
  };
  /* 가져오면 서비스별 보관함에 넣고, 몇 개를 넣었는지 돌려줍니다. */
  J.importLegacyKeys = function () {
    var list = J.legacyKeyCandidates();
    var added = 0;
    list.forEach(function (k) {
      var svc = J.serviceOfKey(k) || 'openrouter';
      var before = J.keyList(svc).length;
      J.addKey(svc, k);
      if (J.keyList(svc).length > before) added++;
    });
    return { found: list.length, added: added };
  };
  J.maskKey = function (key) {
    var k = String(key || '');
    if (k.length <= 10) return k.slice(0, 3) + '•••';
    return k.slice(0, 6) + '…' + k.slice(-4);
  };

  /* 모델 선택: 역할(fast/strong) 또는 서비스/모델을 돌려줍니다. */
  J.modelFor = function (service, role) {
    var m = (J.ST.settings.models || {})[service] || {};
    return m[role || 'fast'] || (J.SERVICES[service] && J.SERVICES[service].models[role || 'fast']) || '';
  };
  /* 지금 설정에서 실제로 쓸 수 있는 서비스 목록 (무료 공식 엔진이 앞) */
  J.readyServices = function () {
    var list = J.KEY_SERVICES.slice();
    if (J.ST.settings.local.base) list.push('local');
    return list.filter(function (s) { return J.hasKey(s); });
  };
  /* 역할별 기본 목표 */
  J.defaultTarget = function (role) {
    role = role || 'fast';
    var ready = J.readyServices();
    if (J.ST.settings.mode === 'paid') {
      var p = J.ST.settings.paidAI;
      var svc = p === 'claude' ? 'anthropic' : (p === 'chatgpt' ? 'openai' : 'gemini');
      if (J.hasKey(svc)) return { service: svc, model: J.modelFor(svc, role === 'fast' ? 'strong' : 'strong') };
    }
    for (var i = 0; i < J.SERVICE_ORDER.length; i++) {
      var sv = J.SERVICE_ORDER[i];
      if (ready.indexOf(sv) === -1) continue;
      return { service: sv, model: sv === 'local' ? J.ST.settings.local.model : J.modelFor(sv, role) };
    }
    return { service: 'gemini', model: J.modelFor('gemini', role) };
  };
  /* 3대장 역할 → 서비스 */
  J.vendorService = function (vendor) {
    if (vendor === 'claude') return 'anthropic';
    if (vendor === 'chatgpt') return 'openai';
    if (vendor === 'gemini') return 'gemini';
    return 'openrouter';
  };
  /* 특정 제공사를 쓰되, 열쇠가 없으면 쓸 수 있는 다른 곳으로 */
  J.targetForVendor = function (vendor, role) {
    var svc = J.vendorService(vendor);
    if (J.hasKey(svc)) return { service: svc, model: J.modelFor(svc, role || 'strong'), vendor: vendor };
    var d = J.defaultTarget(role || 'strong');
    return { service: d.service, model: d.model, vendor: vendor, fallbackVendor: true };
  };

  /* ---------------------------------------------- 유틸 */
  J.uid = function (p) {
    if (J.compat && J.compat.uuid) return J.compat.uuid(p || 'x');
    return (p || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  };
  J.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  J.clip = function (s, n) {
    s = String(s || '');
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  };
  J.fmtTime = function (ts) {
    var d = new Date(ts || Date.now());
    var h = d.getHours(), m = d.getMinutes();
    var ap = h < 12 ? '오전' : '오후';
    h = h % 12; if (!h) h = 12;
    return ap + ' ' + h + ':' + (m < 10 ? '0' : '') + m;
  };
  J.fmtDay = function (ts) {
    var d = new Date(ts || Date.now()), n = new Date();
    var same = d.toDateString() === n.toDateString();
    if (same) return '오늘';
    var y = new Date(n.getTime() - 864e5);
    if (d.toDateString() === y.toDateString()) return '어제';
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
  };
  J.fmtWhen = function (ts) {
    var diff = Date.now() - (ts || 0);
    if (diff < 60e3) return '방금';
    if (diff < 3600e3) return Math.floor(diff / 60e3) + '분 전';
    if (diff < 864e5) return Math.floor(diff / 3600e3) + '시간 전';
    if (diff < 7 * 864e5) return Math.floor(diff / 864e5) + '일 전';
    return J.fmtDay(ts) + ' ' + J.fmtTime(ts);
  };
  J.sleep = function (ms, signal) {
    return new Promise(function (res, rej) {
      var t = setTimeout(res, ms);
      if (signal && signal.addEventListener) {
        signal.addEventListener('abort', function () { clearTimeout(t); rej(J.abortErr()); }, { once: true });
      }
    });
  };
  J.abortErr = function () { var e = new Error('중지되었습니다.'); e.name = 'AbortError'; return e; };
  J.isAbort = function (e) { return e && (e.name === 'AbortError' || e.code === 20); };

  J.toast = function (msg, ms) {
    var el = root.document && root.document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(J._toastT);
    J._toastT = setTimeout(function () { el.classList.remove('show'); }, ms || 2200);
  };
  J.haptic = function (n) {
    try { if (root.navigator && root.navigator.vibrate) root.navigator.vibrate(n || 8); } catch (e) {}
  };

  /* 아주 가벼운 마크다운 → HTML (먼저 이스케이프) */
  J.md = function (text) {
    var s = J.esc(text);
    var blocks = [];
    s = s.replace(/```([\s\S]*?)```/g, function (_, code) {
      blocks.push('<pre><code>' + code.replace(/^\n/, '') + '</code></pre>');
      return '\u0000B' + (blocks.length - 1) + '\u0000';
    });
    s = s.replace(/`([^`\n]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/^###\s+(.+)$/gm, '<h3>$1</h3>');
    s = s.replace(/^##\s+(.+)$/gm, '<h3>$1</h3>');
    s = s.replace(/^#\s+(.+)$/gm, '<h3>$1</h3>');
    // 표 (| a | b | / | --- | --- |)
    s = s.replace(/(?:^|\n)((?:\|[^\n]*\|[ \t]*(?:\n|$))+)/g, function (m, body) {
      var rows = body.trim().split('\n').map(function (r) { return r.trim(); }).filter(Boolean);
      if (rows.length < 2) return m;
      var sep = rows[1];
      if (!/^\|?[\s:|-]+\|?$/.test(sep) || sep.indexOf('-') === -1) return m;
      var cells = function (r) { return r.replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (c) { return c.trim(); }); };
      var head = cells(rows[0]);
      var html = '<div class="md-table-wrap"><table class="md-table"><thead><tr>' +
        head.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr></thead><tbody>';
      rows.slice(2).forEach(function (r) {
        html += '<tr>' + cells(r).map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>';
      });
      html += '</tbody></table></div>';
      return '\n' + html + '\n';
    });
    // 목록
    s = s.replace(/(?:^|\n)((?:[-*•]\s+.+(?:\n|$))+)/g, function (m, body) {
      var items = body.trim().split('\n').map(function (l) { return '<li>' + l.replace(/^[-*•]\s+/, '') + '</li>'; }).join('');
      return '\n<ul>' + items + '</ul>';
    });
    s = s.replace(/(?:^|\n)((?:\d+[.)]\s+.+(?:\n|$))+)/g, function (m, body) {
      var items = body.trim().split('\n').map(function (l) { return '<li>' + l.replace(/^\d+[.)]\s+/, '') + '</li>'; }).join('');
      return '\n<ol>' + items + '</ol>';
    });
    // 문단
    s = s.split(/\n{2,}/).map(function (p) {
      var t = p.trim();
      if (!t) return '';
      if (/^<(ul|ol|h3|pre|div class="md-table-wrap")/.test(t)) return t;
      return '<p>' + t.replace(/\n/g, '<br>') + '</p>';
    }).join('');
    s = s.replace(/\u0000B(\d+)\u0000/g, function (_, i) { return blocks[+i]; });
    return s;
  };
  J.plain = function (text) {
    return String(text || '').replace(/```[\s\S]*?```/g, ' ').replace(/[#*`>]/g, '').replace(/\s+/g, ' ').trim();
  };

  /* ---------------------------------------------- 시트 · 스크림 */
  J.sheet = function (opts) {
    var doc = root.document;
    if (!doc) return;
    J.closeSheet(true);
    var host = doc.getElementById('sheet-host');
    var scrim = doc.createElement('div');
    scrim.className = 'scrim';
    var sheet = doc.createElement('div');
    sheet.className = 'sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.innerHTML =
      '<div class="sheet-grab"></div>' +
      '<div class="sheet-head"><h3>' + J.esc(opts.title || '') + '</h3>' +
      '<button class="x" aria-label="닫기">✕</button></div>' +
      '<div class="sheet-body">' + (opts.body || '') + '</div>';
    host.appendChild(scrim);
    host.appendChild(sheet);
    requestAnimationFrame(function () { scrim.classList.add('show'); sheet.classList.add('show'); });
    function close() { J.closeSheet(); }
    scrim.addEventListener('click', close);
    sheet.querySelector('.x').addEventListener('click', close);
    J._sheet = { scrim: scrim, sheet: sheet };
    if (typeof opts.onMount === 'function') opts.onMount(sheet);
    return sheet;
  };
  J.closeSheet = function (instant) {
    var doc = root.document;
    if (!doc) return;
    if (!J._sheet) {
      var host0 = doc.getElementById('sheet-host');
      if (host0) host0.innerHTML = '';
      return;
    }
    var s = J._sheet; J._sheet = null;
    if (instant) { s.scrim.remove(); s.sheet.remove(); return; }
    s.scrim.classList.remove('show');
    s.sheet.classList.remove('show');
    setTimeout(function () { s.scrim.remove(); s.sheet.remove(); }, 260);
  };

  /* ---------------------------------------------- 의도 라우터 */
  var RE = {
    app: /(앱|어플|애플리케이션|프로그램|게임|웹사이트|웹페이지|웹앱|홈페이지|툴|도구|빌드|코딩|코드\s*짜|구현해)/i,
    talk: /(토론|논쟁|찬반|여러\s*관점|관점들|의견들|회의|단톡|누가\s*맞|비교\s*토론|전문가\s*들|\bvs\b|뭐\s*살까|어떤\s*게\s*나|장단점)/i,
    dt: /(조사|리서치|보고서|기획|카드뉴스|블로그|유튜브|대본|원고|초안|콘텐츠|요약|정리해|분석|글\s*써|글을\s*써|작성|발표|ppt|제안서|사업계획|스크립트)/i,
    reverse: /(역설계|리버싱|뜯어|분석해줘|벤치마킹|오마주|이\s*앱\s*구조|apk)/i,
    link: /(https?:\/\/[^\s]+)/i
  };
  J.route = function (text, opts) {
    opts = opts || {};
    var t = String(text || '').trim();
    var files = opts.files || [];
    var hasApk = files.some(function (f) { return /\.apk$/i.test(f.name || ''); });
    var hasImage = files.some(function (f) { return /^image\//.test(f.type || '') || /\.(png|jpe?g|webp|gif|heic)$/i.test(f.name || ''); });
    var hasFile = files.length > 0;
    var mode = opts.mode || 'auto';

    if (mode !== 'auto') {
      return { mode: mode, title: { jarvis: '바로 답합니다', dreamteam: '4단계 드림팀', talk: 'AI 단톡방' }[mode], why: '직접 고른 방식으로 진행합니다', icon: { jarvis: '⚡', dreamteam: '🚀', talk: '💬' }[mode] };
    }
    if (hasApk || (hasFile && RE.reverse.test(t))) {
      return { mode: 'talk', reverse: true, title: '역설계 단톡방', why: '파일 구조를 AI들이 나눠 뜯고, 벤치마킹·오마주까지 정리합니다', icon: '🔍' };
    }
    var wantApp = RE.app.test(t) || (/만들어|제작해/.test(t) && /(기능|화면|버튼|설치|실행|앱|게임)/.test(t) && !/(글|블로그|카드뉴스|보고서|대본|원고)/.test(t));
    var wantTalk = RE.talk.test(t);
    var wantDt = RE.dt.test(t) || (RE.link.test(t) && t.length > 12);

    if (wantApp && t.length > 4) {
      return { mode: 'talk', build: true, title: '앱 만들기 단톡방', why: '설계 → 교차 검증 → 코드 → 시뮬레이션까지 자동으로 완주합니다', icon: '🛠️' };
    }
    if (wantTalk && !wantDt) {
      return { mode: 'talk', title: 'AI 단톡방', why: '여러 AI가 각자 답하고 서로 비평한 뒤 하나로 합칩니다', icon: '💬' };
    }
    if (wantDt || (wantApp && wantDt)) {
      return { mode: 'dreamteam', title: '4단계 드림팀', why: '조사 → 초안 → 검수 → 완성으로 자동 완주합니다', icon: '🚀' };
    }
    if (t.length > 90 && !hasImage) {
      return { mode: 'dreamteam', title: '4단계 드림팀', why: '긴 요청이라 조사·초안·검수를 거쳐 완성도 높게 만듭니다', icon: '🚀' };
    }
    return { mode: 'jarvis', title: '바로 답합니다', why: hasImage ? '사진을 읽고 바로 답합니다' : '짧은 질문은 즉시 답하는 게 빠릅니다', icon: '⚡' };
  };

  /* ---------------------------------------------- 기록 · 알람 */
  J.addRecord = function (kind, data) {
    var rec = {
      id: data.id || J.uid('r'),
      kind: kind,
      title: J.clip(data.title || '제목 없음', 80),
      summary: J.clip(J.plain(data.summary || ''), 160),
      at: data.at || Date.now(),
      refId: data.refId || data.id || ''
    };
    var list = J.ST.history.filter(function (r) { return !(r.kind === kind && r.refId === rec.refId); });
    list.unshift(rec);
    J.ST.history = list.slice(0, 60);
    J.saveHistory();
    return rec;
  };
  J.touchRecord = function (kind, refId) {
    var r = J.ST.history.filter(function (x) { return x.kind === kind && x.refId === refId; })[0];
    if (!r) return;
    r.at = Date.now();
    J.ST.history = [r].concat(J.ST.history.filter(function (x) { return x !== r; }));
    J.saveHistory();
  };
  J.addReminder = function (text, dueAt) {
    var r = { id: J.uid('m'), text: String(text || '').trim(), dueAt: dueAt || 0, done: false, at: Date.now() };
    if (!r.text) return null;
    J.ST.reminders.unshift(r);
    J.saveReminders();
    return r;
  };
  J.dueReminders = function () {
    var now = Date.now();
    return J.ST.reminders.filter(function (r) { return !r.done && (!r.dueAt || r.dueAt <= now); });
  };
  J.openReminders = function () { return J.ST.reminders.filter(function (r) { return !r.done; }); };
  J.completeReminder = function (id) {
    J.ST.reminders.forEach(function (r) { if (r.id === id) r.done = true; });
    J.saveReminders();
  };

  /* ---------------------------------------------- 파일 · 다운로드 */
  J.download = function (name, content, mime) {
    try {
      if (root.AndroidBridge && root.AndroidBridge.saveText) {
        root.AndroidBridge.saveText(name, String(content));
        J.toast('저장 위치를 고르세요');
        return true;
      }
      var blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = root.document.createElement('a');
      a.href = url; a.download = name;
      root.document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
      return true;
    } catch (e) { J.toast('저장하지 못했습니다'); return false; }
  };
  J.copy = function (text) {
    var t = String(text || '');
    try {
      if (root.navigator && root.navigator.clipboard && root.navigator.clipboard.writeText) {
        root.navigator.clipboard.writeText(t).then(function () { J.toast('복사했습니다'); }, function () { J.toast('복사하지 못했습니다'); });
        return;
      }
    } catch (e) {}
    try {
      var ta = root.document.createElement('textarea');
      ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
      root.document.body.appendChild(ta); ta.select();
      root.document.execCommand('copy'); ta.remove();
      J.toast('복사했습니다');
    } catch (e) { J.toast('복사하지 못했습니다'); }
  };

  /* 이미지 축소(저장 용량 보호) */
  J.shrinkImage = function (dataUrl, maxSide) {
    return new Promise(function (resolve) {
      if (!root.document || !root.Image) return resolve(dataUrl);
      var img = new root.Image();
      img.onload = function () {
        var m = maxSide || 900;
        var w = img.width, h = img.height;
        var scale = Math.min(1, m / Math.max(w, h));
        if (scale >= 1 && dataUrl.length < 220000) return resolve(dataUrl);
        var c = root.document.createElement('canvas');
        c.width = Math.round(w * scale); c.height = Math.round(h * scale);
        var ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, c.width, c.height);
        try { resolve(c.toDataURL('image/jpeg', 0.82)); } catch (e) { resolve(dataUrl); }
      };
      img.onerror = function () { resolve(dataUrl); };
      img.src = dataUrl;
    });
  };

  J.fileToDataUrl = function (file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = function () { reject(new Error('파일을 읽지 못했습니다')); };
      fr.readAsDataURL(file);
    });
  };
  J.fileToText = function (file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(String(fr.result || '')); };
      fr.onerror = function () { reject(new Error('파일을 읽지 못했습니다')); };
      fr.readAsText(file);
    });
  };

  /* ---------------------------------------------- 데모(키 없이 체험) */
  J.demo = {
    on: function () { return J.demoActive(); }
  };

  /* Node 테스트용 */
  if (typeof module !== 'undefined' && module.exports) module.exports = J;
})(typeof window !== 'undefined' ? window : globalThis);
