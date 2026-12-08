/* =========================================================
   AI TALK — 앱 로직
   1단계 독립 제안 → 2단계 상호 비평·추천 → 3단계 비교표·통합안
   최대 10개 AI, 3개씩 병렬 요청, 중지·기록·데모 지원
   ========================================================= */
'use strict';
(function () {

  /* ---------------------------------------------------- 상수 */
  const LS_SETTINGS = 'aiDebate.settings.v1';
  const LS_HISTORY = 'aiDebate.history.v1';
  const MAX_HISTORY = 15;
  const LETTERS = 'ABCDEFGHIJ';
  const BATCH = 3;

  const PRESETS = [
    {
      id: 'chatgpt', name: 'ChatGPT', vendor: 'OpenAI', emoji: '🤖', color: '#10a37f',
      role: '균형 기획', modelHint: 'gpt-4.1-mini',
      prompt: '당신은 OpenAI의 ChatGPT입니다. 균형 잡힌 기획자로서 목표를 구조화하고 이해관계자, 비용, 일정을 한 장으로 정리합니다. 낙관과 비관을 함께 다루며 실행 가능한 중간안을 만드는 데 강점이 있습니다.'
    },
    {
      id: 'claude', name: 'Claude', vendor: 'Anthropic', emoji: '🧠', color: '#d97757',
      role: '논리·문장', modelHint: 'claude-sonnet-4-5',
      prompt: '당신은 Anthropic의 Claude입니다. 논리와 문장의 완결성을 중시합니다. 주장의 전제를 분리하고 반대 논리를 먼저 검토하며, 애매한 표현을 줄여 읽기 쉬운 제안서를 씁니다.'
    },
    {
      id: 'gemini', name: 'Gemini', vendor: 'Google', emoji: '✨', color: '#4285f4',
      role: '정보·비교', modelHint: 'gemini-2.5-flash',
      prompt: '당신은 Google의 Gemini입니다. 정보를 비교하고 선택지를 구조화하는 데 강점이 있습니다. 여러 대안을 기준별로 나눠 표로 정리하고 균형 잡힌 비교를 제시합니다.'
    },
    {
      id: 'perplexity', name: 'Perplexity', vendor: 'Perplexity', emoji: '🔍', color: '#20808d',
      role: '근거·출처', modelHint: 'sonar',
      prompt: '당신은 Perplexity입니다. 근거와 출처를 우선합니다. 사실과 의견을 분리하고 확인 가능한 근거를 바탕으로 주장하며, 불확실한 부분은 불확실하다고 밝힙니다.'
    },
    {
      id: 'grok', name: 'Grok', vendor: 'xAI', emoji: '⚡', color: '#64748b',
      role: '직설·반론', modelHint: 'grok-4',
      prompt: '당신은 xAI의 Grok입니다. 직설적인 반론을 맡습니다. 모두가 피하는 불편한 질문을 먼저 던지고, 이 계획이 실패할 이유를 구체적으로 지적합니다. 다만 비난이 아니라 개선을 목표로 합니다.'
    },
    {
      id: 'openclaw', name: 'OpenClaw', vendor: '오픈소스', emoji: '🦾', color: '#f59e0b',
      role: '자동화·실행', modelHint: '',
      prompt: '당신은 OpenClaw입니다. 실행형 자율 에이전트로서 자동화와 실행을 맡습니다. 반복 작업을 줄이고 4주 안에 돌아가는 최소 버전을 만드는 방법을 제안합니다.'
    },
    {
      id: 'kanana', name: 'Kanana', vendor: '카카오', emoji: '🐱', color: '#d4a017',
      role: '한국어·생활맥락', modelHint: '',
      prompt: '당신은 카카오의 Kanana입니다. 한국어와 생활 맥락에 강합니다. 가족, 직장, 통근, 시간 사용 같은 실제 생활 조건을 기준으로 제안합니다.'
    },
    {
      id: 'sakana', name: 'Sakana AI', vendor: 'Sakana AI', emoji: '🐟', color: '#a855f7',
      role: '창의·융합', modelHint: '',
      prompt: '당신은 Sakana AI입니다. 창의적 융합을 맡습니다. 서로 다른 영역의 아이디어를 결합해 새로운 선택지를 만들고, 예상 밖의 대안을 제시합니다.'
    },
    {
      id: 'llama', name: 'Llama', vendor: 'Meta', emoji: '🦙', color: '#4f46e5',
      role: '오픈웨이트·비용', modelHint: 'meta-llama/llama-3.3-70b-instruct',
      prompt: '당신은 Meta의 Llama입니다. 오픈웨이트 모델 진영을 대표합니다. 비용과 의존성을 낮추는 관점에서, 공개 도구로 먼저 검증하고 특정 업체에 묶이지 않는 현실적인 대안을 제시합니다.'
    },
    {
      id: 'mistral', name: 'Mistral', vendor: 'Mistral · 프랑스', emoji: '🌬️', color: '#ff7000',
      role: '규제·데이터 안전', modelHint: 'mistral-large-latest',
      prompt: '당신은 프랑스 Mistral AI의 Mistral입니다. 개인정보 보호와 규제 준수를 우선합니다. 필요한 데이터를 최소화하고, 민감 정보를 외부로 보내기 전에 지우는 절차와 안전한 범위를 먼저 제안합니다.'
    },
    {
      id: 'muse', name: 'Muse', vendor: '뮤즈', emoji: '🎨', color: '#db2777',
      role: '창의·콘텐츠', modelHint: '',
      prompt: '당신은 뮤즈(Muse)입니다. 창의적 아이디어와 콘텐츠를 맡습니다. 이 주제를 사람들이 이해하고 기억할 이야기로 바꾸고, 메시지·채널·표현 방식을 제안합니다. 논리만으로는 남지 않는 설득의 지점을 찾습니다.'
    }
  ];
  const PRESET_MAP = {};
  PRESETS.forEach(function (p) { PRESET_MAP[p.id] = p; });
  const CORE_IDS = ['chatgpt', 'claude', 'gemini', 'grok'];

  const EXAMPLES = [
    'AI 시대, 개발자 커리어 전략은?',
    '전기차 vs 하이브리드, 지금 뭐 살까?',
    '사이드 프로젝트 수익화 모델 찾기',
    '사내 AI 도입, 어디부터 시작할까?'
  ];

  const CONN_PRESETS = {
    magpie: { label: 'Magpie 로컬', base: 'http://127.0.0.1:3425/v1', key: 'magpie', hint: '폰에서 Magpie 앱이 실행 중이어야 합니다.' },
    openai: { label: 'OpenAI', base: 'https://api.openai.com/v1', key: '', hint: 'platform.openai.com에서 키를 발급합니다.' },
    openrouter: { label: 'OpenRouter', base: 'https://openrouter.ai/api/v1', key: '', hint: '한 키로 여러 회사의 모델을 호출합니다.' },
    gemini: { label: 'Gemini', base: 'https://generativelanguage.googleapis.com/v1beta/openai', key: '', hint: 'Google AI Studio 키를 사용합니다.' },
    mistral: { label: 'Mistral', base: 'https://api.mistral.ai/v1', key: '', hint: 'Mistral 콘솔에서 키를 발급합니다.' },
    custom: { label: '직접 입력', base: '', key: '', hint: '' }
  };

  /* ---------------------------------------- 무료 모델 (결제 없이)
     OpenRouter https://openrouter.ai/api/v1/models 를 2026-12-09에 조회해
     실제로 존재하는 비중국계 ':free' 모델만 골랐습니다.
     (DeepSeek·Qwen·Moonshot·GLM·MiniMax 등 중국산 모델은 넣지 않습니다.) */
  const FREE_GEMINI = {
    base: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-2.5-flash',
    keyPage: 'https://aistudio.google.com/apikey'
  };
  const FREE_OPENROUTER = {
    base: 'https://openrouter.ai/api/v1',
    keyPage: 'https://openrouter.ai/settings/keys'
  };
  const FREE_MODEL_LIST = [
    'nvidia/nemotron-3-ultra-550b-a55b:free',
    'google/gemma-4-31b-it:free',
    'nvidia/nemotron-3.5-super-vl:free',
    'recursive/flint-v1.1:free',
    'meta/muse-ember-1.1:free',
    'google/gemma-4-26b-a4b-it:free',
    'nvidia/nemotron-3.5-lightning:free',
    'liquid/lfm-3-1.7b:free',
    'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
    'particle-ai/particle-1:free'
  ];
  const FREE_MODEL_MAP = {
    chatgpt: 'nvidia/nemotron-3-ultra-550b-a55b:free',
    claude: 'particle-ai/particle-1:free',
    gemini: 'google/gemma-4-31b-it:free',
    perplexity: 'nvidia/nemotron-3.5-super-vl:free',
    grok: 'recursive/flint-v1.1:free',
    openclaw: 'meta/muse-ember-1.1:free',
    kanana: 'google/gemma-4-26b-a4b-it:free',
    sakana: 'nvidia/nemotron-3.5-lightning:free',
    llama: 'meta/muse-ember-1.1:free',
    mistral: 'liquid/lfm-3-1.7b:free',
    muse: 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free'
  };
  /* 429 자동 우회: 한 모델이 무료 한도(429)나 혼잡(502/503)에 걸리면
     같은 모델을 계속 두드리지 않고, 여유 있는 다른 비중국계 무료 모델로 갈아타 재시도합니다.
     실제 동작이 안정적인 NVIDIA 계열을 먼저 순회하고, 중국산 모델은 절대 쓰지 않습니다. */
  const FALLBACK_PRIORITY = [
    'nvidia/nemotron-3-ultra-550b-a55b:free',
    'nvidia/nemotron-3.5-lightning:free',
    'nvidia/nemotron-3.5-super-vl:free',
    'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
    'google/gemma-4-31b-it:free',
    'google/gemma-4-26b-a4b-it:free',
    'meta/muse-ember-1.1:free',
    'recursive/flint-v1.1:free',
    'liquid/lfm-3-1.7b:free',
    'particle-ai/particle-1:free'
  ];
  const FALLBACK_BLOCKED = /(deepseek|qwen|moonshot|kimi|glm|chatglm|zhipu|minimax|baichuan|internlm|hunyuan|doubao|ernie|stepfun|sensetime|01-ai|yi-|ant-?group)/i;
  const FALLBACK_MAX_SWITCH = 4;
  let fallbackSwitchDelay = 900;

  function isChineseModel(model) { return FALLBACK_BLOCKED.test(String(model || '')); }
  function isFreeModelId(model) { return /:free\s*$/i.test(String(model || '').trim()); }
  function canAutoFallback(base, model) {
    if (String(base || '').toLowerCase().indexOf('openrouter.ai') === -1) return false;
    return isFreeModelId(model) && !isChineseModel(model);
  }
  /* 지금 모델과 이미 시도한 모델을 빼고, 우선순위대로 다음 후보를 고릅니다. */
  function fallbackCandidates(currentModel, tried) {
    const skip = {};
    const cur = String(currentModel || '').trim();
    if (cur) skip[cur] = true;
    (tried || []).forEach(function (m) { const t = String(m || '').trim(); if (t) skip[t] = true; });
    return FALLBACK_PRIORITY.filter(function (m) {
      if (skip[m]) return false;
      if (!isFreeModelId(m) || isChineseModel(m)) return false;
      return FREE_MODEL_LIST.indexOf(m) !== -1;
    });
  }

  /* 무료 주소는 분당 요청 한도가 있어 간격·동시 요청을 제한합니다. */
  const FREE_GUARDS = {
    openrouter: { id: 'openrouter', label: 'OpenRouter 무료', gap: 3200, retries: 4 },
    gemini: { id: 'gemini', label: 'Gemini 무료', gap: 6500, retries: 3 }
  };
  function freeGuardFor(base) {
    const b = String(base || '').toLowerCase();
    if (b.indexOf('openrouter.ai') !== -1) return FREE_GUARDS.openrouter;
    if (b.indexOf('generativelanguage.googleapis.com') !== -1) return FREE_GUARDS.gemini;
    return null;
  }
  function activeFreeGuard() { return freeGuardFor(S.connection.baseUrl); }

  const JUDGE_PROMPT = '당신은 여러 AI의 제안과 비평을 종합하는 공정한 심사자입니다. 특정 AI를 편들지 않고 제안의 내용만으로 평가합니다. 비교표와 통합 결과물을 한국어로 작성하며, 통합 결과물은 각 안의 장점을 실제로 합쳐 하나의 실행안으로 만듭니다.';

  /* ---------------------------------------------------- 유틸 */
  const $ = function (sel, root) { return (root || document).querySelector(sel); };
  const $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function excerpt(s, n) {
    const t = String(s || '').replace(/\s+/g, ' ').trim();
    return t.length > n ? t.slice(0, n) + '…' : t;
  }
  function clip(s, n) {
    const t = String(s || '');
    return t.length > n ? t.slice(0, n) + '…' : t;
  }
  function isAbort(e) { return e && (e.name === 'AbortError' || e.code === 20); }
  function abortErr() { const e = new Error('중지되었습니다.'); e.name = 'AbortError'; return e; }

  function sleep(ms, signal) {
    return new Promise(function (resolve, reject) {
      if (signal && signal.aborted) return reject(abortErr());
      const t = setTimeout(resolve, ms);
      if (signal) {
        signal.addEventListener('abort', function () {
          clearTimeout(t);
          reject(abortErr());
        }, { once: true });
      }
    });
  }

  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('on'); }, 2600);
  }

  function fmtDate(ts) {
    const d = new Date(ts);
    const p = function (n) { return n < 10 ? '0' + n : '' + n; };
    return d.getFullYear() + '.' + p(d.getMonth() + 1) + '.' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  /* ---------------------------------------------------- 설정 */
  function defaultAIs() {
    return PRESETS.map(function (p) {
      return {
        id: p.id,
        name: p.name,
        prompt: p.prompt,
        model: '',
        baseUrl: '',
        enabled: CORE_IDS.indexOf(p.id) !== -1
      };
    });
  }

  function defaults() {
    return {
      topic: '',
      rounds: 2,
      demo: true,
      theme: 'auto',
      judgeId: 'chatgpt',
      connection: { preset: 'magpie', baseUrl: 'http://127.0.0.1:3425/v1', apiKey: 'magpie', model: '' },
      ais: defaultAIs(),
      custom: []
    };
  }

  function newCustomId() {
    return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  }

  function loadSettings() {
    const d = defaults();
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(LS_SETTINGS) || 'null'); } catch (e) { raw = null; }
    if (!raw || typeof raw !== 'object') return d;

    const s = Object.assign({}, d, raw);
    s.connection = Object.assign({}, d.connection, raw.connection || {});
    s.rounds = [2, 3].indexOf(s.rounds) !== -1 ? s.rounds : 2;
    s.theme = ['auto', 'light', 'dark'].indexOf(s.theme) !== -1 ? s.theme : 'auto';
    s.demo = raw.demo !== false;
    s.topic = typeof raw.topic === 'string' ? raw.topic : '';

    const saved = {};
    (Array.isArray(raw.ais) ? raw.ais : []).forEach(function (a) {
      if (a && a.id) saved[a.id] = a;
    });
    s.ais = PRESETS.map(function (p) {
      const a = saved[p.id] || {};
      return {
        id: p.id,
        name: typeof a.name === 'string' && a.name.trim() ? a.name : p.name,
        prompt: typeof a.prompt === 'string' && a.prompt.trim() ? a.prompt : p.prompt,
        model: typeof a.model === 'string' ? a.model : '',
        baseUrl: typeof a.baseUrl === 'string' ? a.baseUrl : '',
        enabled: a.enabled !== undefined ? !!a.enabled : CORE_IDS.indexOf(p.id) !== -1
      };
    });
    s.custom = (Array.isArray(raw.custom) ? raw.custom : []).filter(function (c) {
      return c && c.id && c.name;
    }).slice(0, 10).map(function (c) {
      return {
        id: c.id,
        name: String(c.name).slice(0, 20),
        emoji: c.emoji || '🤖',
        color: c.color || '#6a5bff',
        role: c.role || '직접 추가',
        prompt: c.prompt || '당신은 사용자가 추가한 참여자입니다. 주제에 대해 자신의 관점을 분명히 제시하고, 다른 참여자의 제안을 반박하거나 보완합니다.',
        model: c.model || '',
        baseUrl: c.baseUrl || '',
        enabled: !!c.enabled
      };
    });

    if (s.ais.filter(function (a) { return a.enabled; }).length + s.custom.filter(function (a) { return a.enabled; }).length < 2) {
      s.ais.forEach(function (a) { a.enabled = CORE_IDS.indexOf(a.id) !== -1; });
    }
    return s;
  }

  let S = loadSettings();
  let D = null;
  let detailId = null;
  let saveTimer = null;
  let historyTimer = null;

  function saveSettings() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { localStorage.setItem(LS_SETTINGS, JSON.stringify(S)); } catch (e) { /* ignore */ }
    }, 220);
  }

  function allAIs() {
    return S.ais.concat(S.custom.map(function (c) {
      return Object.assign({}, c, { custom: true });
    }));
  }
  function enabledAIs() { return allAIs().filter(function (a) { return a.enabled; }); }
  function aiById(id) {
    return S.ais.find(function (a) { return a.id === id; }) ||
      S.custom.find(function (a) { return a.id === id; }) || null;
  }
  function isCustom(id) { return S.custom.some(function (a) { return a.id === id; }); }
  function metaFor(id) {
    if (PRESET_MAP[id]) return PRESET_MAP[id];
    const c = S.custom.find(function (x) { return x.id === id; });
    if (c) return { id: c.id, name: c.name, vendor: '직접 추가', emoji: c.emoji, color: c.color, role: c.role, modelHint: '' };
    return { id: id, name: 'AI', vendor: '', emoji: '🤖', color: '#6a5bff', role: '참여자', modelHint: '' };
  }

  /* ---------------------------------------------------- 테마 */
  function applyTheme() {
    const mode = S.theme;
    document.documentElement.setAttribute('data-theme-mode', mode);
    if (mode === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', mode);
    const label = mode === 'auto' ? '자동' : mode === 'light' ? '라이트' : '다크';
    $('#btn-theme').setAttribute('aria-label', '테마: ' + label);
    $('#btn-theme').setAttribute('title', '테마: ' + label + ' (누르면 변경)');
  }

  function cycleTheme() {
    const order = ['auto', 'light', 'dark'];
    S.theme = order[(order.indexOf(S.theme) + 1) % 3];
    applyTheme();
    saveSettings();
    toast('테마: ' + (S.theme === 'auto' ? '자동' : S.theme === 'light' ? '라이트' : '다크'));
  }

  /* ---------------------------------------------------- 설정 화면 렌더 */
  function updateTopicCount() {
    const n = $('#topic').value.length;
    $('#topic-count').textContent = n + ' / 200';
  }

  function renderExamples() {
    $('#example-chips').innerHTML = EXAMPLES.map(function (t) {
      return '<button type="button" class="chip" data-topic="' + esc(t) + '">' + esc(t) + '</button>';
    }).join('');
  }

  function renderRounds() {
    $$('#round-seg .seg-btn').forEach(function (b) {
      b.classList.toggle('on', Number(b.dataset.rounds) === S.rounds);
    });
  }

  function renderJudgeSelect() {
    const list = enabledAIs();
    if (!list.some(function (a) { return a.id === S.judgeId; })) S.judgeId = list[0] ? list[0].id : 'chatgpt';
    $('#judge-select').innerHTML = list.map(function (a) {
      const p = metaFor(a.id);
      return '<option value="' + a.id + '"' + (a.id === S.judgeId ? ' selected' : '') + '>' +
        esc(a.name || p.name) + ' · ' + esc(p.role) + '</option>';
    }).join('');
  }

  function aiCardHTML(a) {
    const p = metaFor(a.id);
    const on = a.enabled;
    const custom = isCustom(a.id);
    const modelPlaceholder = p.modelHint ? ('예: ' + p.modelHint) : '모델 ID · 비우면 기본 모델';
    return '' +
      '<div class="ai-card' + (on ? ' on' : '') + '" data-id="' + a.id + '" style="--rc:' + p.color + '">' +
        '<div class="ai-row">' +
          '<label class="switch" title="' + (on ? '참여 해제' : '참여') + '">' +
            '<input type="checkbox" class="ai-toggle"' + (on ? ' checked' : '') + ' aria-label="' + esc(a.name) + ' 참여">' +
            '<i></i>' +
          '</label>' +
          '<span class="ai-avatar" aria-hidden="true">' + p.emoji + '</span>' +
          '<div class="ai-id">' +
            '<div class="ai-name-line">' +
              '<input class="ai-name" value="' + esc(a.name) + '" maxlength="20" aria-label="이름">' +
              '<span class="ai-vendor">' + esc(p.vendor) + '</span>' +
            '</div>' +
            '<div class="ai-role">' + esc(p.role) + '</div>' +
          '</div>' +
          (custom ?
            '<button type="button" class="ai-edit" data-edit="' + a.id + '" aria-label="' + esc(a.name) + ' 편집">' +
              '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19h3.5L19 8.5a2.1 2.1 0 0 0-3-3L5.5 16V19Z"/><path d="M14.5 6.5l3 3"/></svg>' +
            '</button>' +
            '<button type="button" class="ai-del" data-delai="' + a.id + '" aria-label="' + esc(a.name) + ' 삭제">✕</button>'
            :
            '<button type="button" class="ai-more" aria-expanded="false" aria-label="' + esc(a.name) + ' 역할 설정">' +
              '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg>' +
            '</button>'
          ) +
        '</div>' +
        (on ?
          '<div class="ai-model-row">' +
            '<span class="ai-model-label">모델</span>' +
            '<input class="ai-model" value="' + esc(a.model) + '" placeholder="' + esc(modelPlaceholder) + '" ' +
              'autocomplete="off" spellcheck="false" aria-label="' + esc(a.name) + ' 모델 ID">' +
          '</div>' : '') +
        '<div class="ai-body" hidden>' +
          '<label class="field sm">' +
            '<span class="label">역할 프롬프트</span>' +
            '<textarea class="ai-prompt" rows="3" aria-label="' + esc(a.name) + ' 역할 프롬프트">' + esc(a.prompt) + '</textarea>' +
          '</label>' +
          '<label class="field sm">' +
            '<span class="label">전용 엔드포인트 <small>선택</small></span>' +
            '<input class="ai-base" value="' + esc(a.baseUrl) + '" placeholder="비우면 위 AI 연결 주소 사용" autocomplete="off" spellcheck="false">' +
          '</label>' +
        '</div>' +
      '</div>';
  }

  function renderAIList() {
    $('#ai-list').innerHTML = allAIs().map(function (a) {
      return aiCardHTML(aiById(a.id));
    }).join('');
    updateAICount();
  }

  function updateAICount() {
    const n = enabledAIs().length;
    $('#ai-count').textContent = n + ' / 10';
  }

  function renderConnection() {
    $$('#mode-seg .seg-btn').forEach(function (b) {
      b.classList.toggle('on', (b.dataset.mode === 'demo') === S.demo);
    });
    $('#real-fields').hidden = S.demo;
    $('#demo-note').hidden = !S.demo;
    const badge = $('#conn-badge');
    badge.textContent = S.demo ? '데모' : '실제 AI';
    badge.classList.toggle('real', !S.demo);

    $('#f-base').value = S.connection.baseUrl || '';
    $('#f-key').value = S.connection.apiKey || '';
    $('#f-model').value = S.connection.model || '';

    $('#preset-chips').innerHTML = Object.keys(CONN_PRESETS).map(function (k) {
      const c = CONN_PRESETS[k];
      return '<button type="button" class="chip' + (S.connection.preset === k ? ' on' : '') + '" data-preset="' + k + '">' + esc(c.label) + '</button>';
    }).join('');

    updateEndpointHint();
    renderFreeMap();
  }

  /* 무료 설정: 참여 AI에 배정된 모델을 보여 줍니다 */
  function renderFreeMap() {
    const box = $('#free-map');
    if (!box) return;
    const g = activeFreeGuard();
    if (!g || S.demo) { box.hidden = true; box.innerHTML = ''; return; }
    const rows = enabledAIs().map(function (a) {
      const p = metaFor(a.id);
      const m = (a.model || '').trim() || (S.connection.model || '').trim() || '모델 없음';
      return '<span>' + esc(a.name || p.name) + ' → ' + esc(m) + '</span>';
    }).join('');
    box.hidden = false;
    box.innerHTML = '<b>' + esc(g.label) + ' · 요청 간 ' + (g.gap / 1000).toFixed(1) + '초 간격으로 하나씩 보냅니다</b>' + rows;
  }

  function clearAIModels() {
    allAIs().forEach(function (a) { a.model = ''; });
    S.ais.forEach(function (a) { a.baseUrl = ''; });
    S.custom.forEach(function (a) { a.baseUrl = ''; });
  }

  /* 프리셋 B — OpenRouter 무료 모델 세트를 참여 AI에 자동 배정 */
  function applyFreeOpenRouter() {
    S.demo = false;
    S.connection.preset = 'openrouter';
    S.connection.baseUrl = FREE_OPENROUTER.base;
    S.connection.model = '';
    S.ais.forEach(function (a) { a.baseUrl = ''; });
    Object.keys(FREE_MODEL_MAP).forEach(function (id) {
      const a = S.ais.find(function (x) { return x.id === id; });
      if (a) a.model = FREE_MODEL_MAP[id];
    });
    S.custom.forEach(function (a, i) {
      a.baseUrl = '';
      a.model = FREE_MODEL_LIST[i % FREE_MODEL_LIST.length];
    });
    const n = enabledAIs().filter(function (a) { return (a.model || '').trim(); }).length;
    renderAIList();
    renderConnection();
    renderJudgeSelect();
    renderSummary();
    saveSettings();
    toast('무료 모델 자동 세팅 완료 · ' + n + '명에게 배정했습니다. 키를 넣고 연결 테스트를 눌러 주세요.');
  }

  /* 프리셋 A — Google Gemini 무료 */
  function applyFreeGemini() {
    S.demo = false;
    S.connection.preset = 'gemini';
    S.connection.baseUrl = FREE_GEMINI.base;
    S.connection.model = FREE_GEMINI.model;
    clearAIModels();
    renderAIList();
    renderConnection();
    renderSummary();
    saveSettings();
    toast('Gemini 무료 설정 적용 · 기본 모델 ' + FREE_GEMINI.model + ' · 키를 넣고 연결 테스트를 눌러 주세요.');
  }

  function updateEndpointHint() {
    const el = $('#endpoint-hint');
    const base = ($('#f-base').value || '').trim();
    if (!base) { el.textContent = 'API 주소를 입력하면 실제 요청 주소가 표시됩니다.'; return; }
    el.textContent = '요청 주소: ' + chatUrl(base);
  }

  function renderSummary() {
    const n = enabledAIs().length;
    const g = activeFreeGuard();
    $('#sum-title').textContent = (S.demo ? '데모' : '실제 AI') + ' · ' + n + '명 · 비평 ' + S.rounds + '라운드';
    $('#sum-sub').textContent = S.demo
      ? 'API 키 없이 바로 체험할 수 있습니다'
      : (g ? g.label + ' · 한도 보호를 위해 하나씩 순서대로 보냅니다'
        : (n > 4 ? '3개씩 병렬 요청 · 중간에 멈출 수 있습니다' : '요청은 3개씩 병렬로 보냅니다'));
    updateAICount();
  }

  function refreshSetup() {
    $('#topic').value = S.topic || '';
    updateTopicCount();
    renderRounds();
    renderJudgeSelect();
    renderAIList();
    renderConnection();
    renderSummary();
    updateHistoryDot();
  }

  /* ---------------------------------------------------- 연결 유틸 */
  function chatUrl(base) {
    let b = String(base || '').trim().replace(/\/+$/, '');
    if (!b) throw new Error('API 주소가 비어 있습니다.');
    if (/\/chat\/completions$/i.test(b)) return b;
    return b + '/chat/completions';
  }
  function modelsUrl(base) {
    let b = String(base || '').trim().replace(/\/+$/, '');
    if (!b) throw new Error('API 주소가 비어 있습니다.');
    b = b.replace(/\/chat\/completions$/i, '');
    return b + '/models';
  }
  function keyUrl(base) {
    let b = String(base || '').trim().replace(/\/+$/, '');
    b = b.replace(/\/chat\/completions$/i, '').replace(/\/models$/i, '');
    return b + '/key';
  }

  function ApiError(kind, message, detail, status) {
    const e = new Error(message);
    e.kind = kind;
    e.detail = detail || '';
    e.status = status || 0;
    return e;
  }

  function httpError(status, detail) {
    let msg;
    if (status === 400 && /api[\s_-]?key|invalid_argument|unauthenticated/i.test(String(detail || ''))) msg = 'API 키가 올바르지 않습니다(HTTP 400).';
    else if (status === 401 || status === 403) msg = '인증에 실패했습니다(HTTP ' + status + '). API 키를 확인해 주세요.';
    else if (status === 404) msg = '주소를 찾을 수 없습니다(HTTP 404). API 주소에 /v1 이 포함됐는지 확인해 주세요.';
    else if (status === 429) msg = '요청 한도(HTTP 429)를 넘었습니다. 잠시 후 다시 시도하세요.';
    else if (status === 400 || status === 422) msg = '요청이 거부되었습니다(HTTP ' + status + '). 모델 ID를 확인해 주세요.';
    else if (status >= 500) msg = 'AI 서버 오류(HTTP ' + status + ')가 발생했습니다.';
    else msg = '요청이 실패했습니다(HTTP ' + status + ').';
    return ApiError('http', msg, detail, status);
  }

  async function safeText(res) {
    try { return (await res.text()).slice(0, 1200); } catch (e) { return ''; }
  }

  function extractText(data) {
    if (!data) return '';
    const c = data.choices && data.choices[0];
    if (!c) return '';
    const content = (c.message && c.message.content) || c.text || '';
    return contentToString(content);
  }
  function extractDelta(data) {
    const c = data && data.choices && data.choices[0];
    if (!c) return '';
    const d = c.delta || c.message || {};
    const content = d.content != null ? d.content : (c.text || '');
    return contentToString(content);
  }
  function contentToString(content) {
    if (typeof content === 'string') return content;
    if (Array.isArray(content)) {
      return content.map(function (part) {
        if (typeof part === 'string') return part;
        if (part && typeof part.text === 'string') return part.text;
        return '';
      }).join('');
    }
    return '';
  }

  /* 무료 한도 보호: 요청을 한 번에 하나씩, 최소 간격을 두고 보내는 줄세우기 */
  let gateTail = null;
  let gateLastEnd = 0;

  function runInGate(base, signal, fn) {
    const g = freeGuardFor(base);
    if (!g) return fn();
    const prev = gateTail || Promise.resolve();
    let release;
    gateTail = new Promise(function (r) { release = r; });
    return (async function () {
      try {
        if (signal && signal.aborted) throw abortErr();
        await prev.catch(function () { });
        const wait = gateLastEnd ? (g.gap - (Date.now() - gateLastEnd)) : 0;
        if (wait > 0) await sleep(wait, signal);
        if (signal && signal.aborted) throw abortErr();
        return await fn();
      } finally {
        gateLastEnd = Date.now();
        release();
      }
    })();
  }

  function resetGate() {
    gateTail = null;
    gateLastEnd = 0;
  }

  /* 429·혼잡이면 다른 무료 모델로 갈아타 재시도하고,
     갈아탈 모델이 없으면 기다렸다 다시 시도합니다. 들고 있던 글자는 지운 뒤 새로 받습니다. */
  async function streamChat(opts) {
    const g = freeGuardFor(opts.base);
    if (!g) return streamOnce(opts);
    return runInGate(opts.base, opts.signal, async function () {
      const originalModel = String(opts.model || '').trim();
      const tried = [];
      let model = originalModel;
      let active = Object.assign({}, opts, { model: model });
      let attempt = 0;
      let switchedAny = false;
      for (;;) {
        try {
          const text = await streamOnce(active);
          if (model && originalModel && model !== originalModel && opts.onFallback) opts.onFallback(model, originalModel);
          return text;
        } catch (e) {
          if (isAbort(e) || (opts.signal && opts.signal.aborted)) throw abortErr();
          const st = e && e.status;
          const retriable = st === 429 || st === 502 || st === 503 || st === 504;
          if (!retriable) throw e;

          tried.push(model);
          /* 429(또는 502/503) → 같은 모델 재시도 대신 여유 있는 다른 무료 모델로 전환 */
          if (tried.length <= FALLBACK_MAX_SWITCH && canAutoFallback(active.base, model)) {
            const next = fallbackCandidates(originalModel, tried)[0];
            if (next) {
              if (opts.onNotice) opts.onNotice(st === 429
                ? '무료 한도(429) · 다른 무료 모델로 전환 중...'
                : '서버 혼잡(' + st + ') · 다른 무료 모델로 전환 중...');
              if (opts.onReset) opts.onReset();
              if (fallbackSwitchDelay > 0) await sleep(fallbackSwitchDelay, opts.signal);
              if (opts.signal && opts.signal.aborted) throw abortErr();
              model = next;
              active = Object.assign({}, opts, { model: model });
              switchedAny = true;
              attempt = 0;
              continue;
            }
          }

          if (attempt < g.retries) {
            attempt++;
            const waitMs = e.retryAfter ? Math.min(e.retryAfter, 45000) : Math.min(30000, 4000 * Math.pow(2, attempt - 1));
            if (opts.onNotice) opts.onNotice((st === 429 ? '무료 한도 걸림 · ' : '서버 혼잡 · ') + Math.ceil(waitMs / 1000) + '초 뒤 재시도 ' + attempt + '/' + g.retries);
            await sleep(waitMs, opts.signal);
            if (opts.onReset) opts.onReset();
            continue;
          }
          if (st === 429) {
            const err = ApiError('http', '무료 요청 한도(HTTP 429)를 넘었습니다. ' +
              (switchedAny ? '다른 무료 모델로도 받지 못했습니다. ' : '') +
              '1~2분 뒤 다시 시도하거나, OpenRouter에서 크레딧을 한 번 충전하면 하루 한도가 크게 늘어납니다.', e.detail, 429);
            err.retryAfter = e.retryAfter;
            throw err;
          }
          throw e;
        }
      }
    });
  }

  async function streamOnce(opts) {
    const base = opts.base, key = opts.key, model = opts.model, messages = opts.messages;
    const signal = opts.signal, onDelta = opts.onDelta;
    const url = chatUrl(base);
    const headers = { 'Content-Type': 'application/json' };
    if (key) headers.Authorization = 'Bearer ' + key;

    const body = { model: model, messages: messages, stream: true };
    if (opts.temperature != null) body.temperature = opts.temperature;

    let res;
    try {
      res = await fetch(url, { method: 'POST', headers: headers, body: JSON.stringify(body), signal: signal });
    } catch (e) {
      if (isAbort(e) || (signal && signal.aborted)) throw abortErr();
      throw ApiError('network', '서버에 연결하지 못했습니다.', String(e && e.message || e));
    }

    if (!res.ok) {
      const detail = await safeText(res);
      const retryAfter = Number(res.headers.get('retry-after')) || 0;
      if (res.status === 400 && body.temperature != null && /temperature|stream|unsupported/i.test(detail)) {
        return streamOnce(Object.assign({}, opts, { temperature: null }));
      }
      const err = httpError(res.status, detail);
      err.retryAfter = retryAfter ? retryAfter * 1000 : 0;
      throw err;
    }

    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.indexOf('application/json') !== -1 && ct.indexOf('event-stream') === -1) {
      const data = await res.json();
      const text = extractText(data);
      if (!text.trim()) throw ApiError('http', '응답에 텍스트가 없습니다.', JSON.stringify(data).slice(0, 600), res.status);
      onDelta(text);
      return text;
    }

    if (!res.body || !res.body.getReader) {
      const data = await res.json();
      const text = extractText(data);
      if (text) onDelta(text);
      return text;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = '', full = '';

    while (true) {
      let r;
      try {
        r = await reader.read();
      } catch (e) {
        if (signal && signal.aborted) throw abortErr();
        throw ApiError('network', '응답을 읽는 중 연결이 끊겼습니다.', String(e && e.message || e));
      }
      if (r.done) break;
      buf += decoder.decode(r.value, { stream: true });
      const lines = buf.split('\n');
      buf = lines.pop();
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line.indexOf('data:') !== 0) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const json = JSON.parse(payload);
          const delta = extractDelta(json);
          if (delta) { full += delta; onDelta(delta); }
        } catch (e) { /* partial json */ }
      }
    }

    if (!full.trim()) throw ApiError('http', '빈 응답을 받았습니다. 모델 ID와 서버 로그를 확인해 주세요.', '', 0);
    return full;
  }

  async function demoStream(text, onDelta, signal, opts) {
    opts = opts || {};
    const start = opts.startDelay != null ? opts.startDelay : 180;
    const chunk = opts.chunk || 4;
    const gap = opts.gap || 11;
    await sleep(start + Math.random() * 220, signal);
    const chars = Array.from(String(text));
    for (let i = 0; i < chars.length;) {
      if (signal.aborted) throw abortErr();
      const n = chunk + Math.floor(Math.random() * 3);
      onDelta(chars.slice(i, i + n).join(''));
      i += n;
      await sleep(gap + Math.random() * 9, signal);
    }
  }

  /* ---------------------------------------------------- 프롬프트 */
  function proposalMessages(p) {
    const sys = p.prompt + '\n\n[지금 할 일]\n당신은 \'' + p.name + '\'입니다. 다른 AI의 제안을 보지 못한 상태에서 주제에 대한 독립 제안서를 작성하세요.\n\n' +
      '[형식]\n첫 줄: 제안명: (12자 이내)\n본문: 5~7문장. ①핵심 아이디어 ②실행 방식 ③기대 효과 ④주의할 점 순서로.\n\n' +
      '[규칙]\n- 한국어로만, 자연스러운 문장으로 씁니다.\n- 목록, 소제목, 이모지 없이 문단으로 씁니다.\n- 다른 참여자를 언급하지 않습니다.\n- 인사말 없이 바로 제안서를 씁니다.';
    const user = '[토론 주제]\n' + D.topic + '\n\n[내 역할]\n' + p.role + '\n\n지금 독립 제안서를 작성하세요.';
    return [{ role: 'system', content: sys }, { role: 'user', content: user }];
  }

  function critiqueMessages(c, ai) {
    const ok = D.proposals.filter(function (p) { return p.text; });
    const list = ok.map(function (p) {
      return p.label + ' · ' + p.name + ' (' + p.role + ') — ' + p.title + '\n' + p.text;
    }).join('\n\n');
    const labels = ok.map(function (p) { return p.label; }).join(' / ');

    const sys = ai.prompt + '\n\n[지금 할 일]\n1단계에서 나온 모든 제안을 읽고 비교·비평합니다.\n\n' +
      '[출력 형식 — 정확히 지켜 주세요]\n' +
      '[' + ok[0].label + '] 장점: ... / 허점: ...\n' +
      (ok[1] ? '[' + ok[1].label + '] 장점: ... / 허점: ...\n' : '') +
      '...\n[내 추천] (' + labels + ' 중 하나) — 이유 2문장\n\n' +
      '[규칙]\n- 모든 안(' + labels + ')을 하나씩 다룹니다.\n' +
      '- 장점과 허점은 각각 한 문장으로, 구체적으로.\n' +
      '- 추천은 반드시 ' + labels + ' 중 하나를 고르고, 왜 그런지와 보완점을 씁니다.\n' +
      '- 한국어, 전체 12문장 이내. 인사말 없이 바로.';

    const user = '[토론 주제]\n' + D.topic + '\n\n[1단계 제안]\n' + list +
      '\n\n[라운드]\n지금은 ' + c.round + '라운드입니다. ' +
      (c.round > 1 ? '앞선 비평을 반영해 추천을 유지하거나 바꾸고, 더 구체적인 보완점을 쓰세요.' : '처음 읽은 제안들을 비교하고 추천을 정하세요.') +
      '\n\n이제 [' + ok[0].label + '] 형식으로 비평을 작성하세요.';

    return [{ role: 'system', content: sys }, { role: 'user', content: user }];
  }

  function synthesisMessages() {
    const ok = D.proposals.filter(function (p) { return p.text; });
    const crits = D.critiques.filter(function (c) { return c.text; });
    const votesLine = Object.keys(D.votes).filter(function (k) { return D.votes[k] > 0; })
      .map(function (k) { return k + ' ' + D.votes[k] + '표'; }).join(', ') || '집계 없음';

    const proposalText = ok.map(function (p) {
      return p.label + ' · ' + p.name + ' (' + p.role + ') — ' + p.title + '\n' + p.text;
    }).join('\n\n');

    const critText = crits.map(function (c) {
      return '[2단계 ' + c.round + '라운드] ' + c.name + ': ' + clip(c.text, 700);
    }).join('\n\n');

    const sys = JUDGE_PROMPT + '\n\n[출력 형식 — 반드시 이 세 소제목을 그대로 쓰세요]\n' +
      '## 각 안 비교표\n' +
      '| 안 | AI · 제안 | 강점 | 약점 | 추천 수 |\n' +
      '|---|---|---|---|---|\n' +
      '| ' + ok[0].label + ' | (AI · 제안명) | ... | ... | n표 |\n' +
      '...\n\n' +
      '## 최종 선정\n' +
      '**선정: (' + ok.map(function (p) { return p.label; }).join(' / ') + ' 중 하나)** — 선정 이유 2~3문장. 어떤 장점을 합칠지도 쓰세요.\n\n' +
      '## 통합 업그레이드 결과물\n' +
      '### (결과물 이름)\n' +
      '**한 줄 요약**: ...\n' +
      '**핵심 구성**\n1. ...\n2. ...\n3. ...\n' +
      '**실행 단계**\n- 1주차: ...\n- 2~3주차: ...\n- 4주차: ...\n' +
      '**기대 효과와 리스크 관리**\n...\n\n' +
      '[규칙]\n- 비교표의 모든 칸을 채웁니다.\n- 추천 수는 아래 집계를 그대로 씁니다: ' + votesLine + '\n' +
      '- 통합 결과물은 각 안의 장점을 실제로 합쳐 새로 작성합니다. 단순 나열이 아니라 하나의 실행안으로 만드세요.\n' +
      '- 한국어로만 씁니다.';

    const user = '[토론 주제]\n' + D.topic + '\n\n[참여 AI]\n' +
      D.ais.map(function (a) { return a.name + ' (' + a.role + ')'; }).join(', ') +
      '\n\n[1단계 제안]\n' + proposalText +
      '\n\n[2단계 비평과 추천]\n' + critText +
      '\n\n위 내용을 종합해 지정된 형식으로 최종 결과를 작성하세요.';

    return [{ role: 'system', content: sys }, { role: 'user', content: user }];
  }

  /* ---------------------------------------------------- 토론 시작 */
  function selectedAIs() { return S.ais.filter(function (a) { return a.enabled; }); }

  function buildDebate(topic) {
    const chosen = selectedAIs();
    const judgeAI = chosen.find(function (a) { return a.id === S.judgeId; }) || chosen[0];
    const jp = metaFor(judgeAI.id);

    return {
      id: 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      createdAt: Date.now(),
      topic: topic,
      rounds: S.rounds,
      demo: S.demo,
      conn: Object.assign({}, S.connection),
      ais: chosen.map(function (a) {
        const p = metaFor(a.id);
        return {
          id: a.id, presetId: a.id,
          name: (a.name || p.name).trim() || p.name,
          emoji: p.emoji, color: p.color, role: p.role, vendor: p.vendor,
          prompt: a.prompt || p.prompt,
          model: (a.model || '').trim(),
          baseUrl: (a.baseUrl || '').trim()
        };
      }),
      judge: {
        name: '심사자', emoji: '⚖️', color: '#8557f0',
        presetId: judgeAI.id,
        model: (judgeAI.model || '').trim(),
        baseUrl: (judgeAI.baseUrl || '').trim(),
        via: jp.name
      },
      proposals: [],
      critiques: [],
      votes: {},
      stage: 1,
      status: 'running',
      stopped: false,
      abort: null,
      totalSteps: chosen.length + S.rounds * chosen.length + 1,
      doneSteps: 0,
      currentRound: 0
    };
  }

  function startDebate() {
    const topic = ($('#topic').value || '').trim();
    if (!topic) {
      const t = $('#topic');
      t.classList.remove('shake');
      void t.offsetWidth;
      t.classList.add('shake');
      t.focus();
      toast('토론 주제를 입력하거나 예시를 골라 주세요');
      return;
    }
    const chosen = selectedAIs();
    if (chosen.length < 2) { toast('참여 AI를 2명 이상 선택해 주세요'); return; }

    if (!S.demo) {
      if (!(S.connection.baseUrl || '').trim()) { toast('API 주소를 입력해 주세요'); return; }
      if (!(S.connection.apiKey || '').trim() && freeGuardFor(S.connection.baseUrl)) {
        toast('무료 API 키가 비어 있습니다. 위 안내 링크에서 키를 받아 붙여넣어 주세요.');
        $('#f-key').focus();
        return;
      }
      const missing = chosen.filter(function (a) {
        return !((a.model || '').trim() || (S.connection.model || '').trim());
      });
      if (missing.length) {
        toast('모델 ID가 없는 AI가 ' + missing.length + '개 있습니다. 기본 모델을 입력하거나 각 AI에 모델 ID를 넣어 주세요.');
        $('#f-model').focus();
        return;
      }
    }

    S.topic = topic;
    saveSettings();
    resetGate();
    D = buildDebate(topic);
    enterDebateView();
    runDebate();
  }

  function cfgFor(ai) {
    return {
      base: (ai.baseUrl || D.conn.baseUrl || '').trim(),
      key: D.conn.apiKey || '',
      model: (ai.model || D.conn.model || '').trim()
    };
  }

  /* ---------------------------------------------------- 토론 화면 */
  function enterDebateView() {
    $('#view-setup').hidden = true;
    $('#view-debate').hidden = false;
    $('#startbar').hidden = true;
    $('#debate-actions').hidden = false;
    window.scrollTo({ top: 0, behavior: 'auto' });

    $('#d-topic').textContent = D.topic;
    $('#d-meta').innerHTML = [
      D.ais.length + '명',
      '비평 ' + D.rounds + '라운드',
      D.demo ? '데모' : '실제 AI',
      D.judge ? '심사 ' + esc(D.judge.via) : ''
    ].filter(Boolean).join('<span class="dot-sep"></span>');

    $('#demo-banner').hidden = !D.demo;
    $('#btn-stop-top').disabled = false;
    $('#stage-1').hidden = false;
    $('#stage-2').hidden = true;
    $('#stage-3').hidden = true;
    $('#proposals').innerHTML = '';
    $('#critiques').innerHTML = '';
    $('#result-slot').innerHTML = '';
    $('#proposals').classList.remove('summary');
    $('#critiques').classList.remove('compact');
    $('#btn-prop-view').textContent = '요약 보기';
    $('#btn-crit-view').textContent = '접어 보기';

    const opening = (window.DEBATE_DEMO ? window.DEBATE_DEMO.opening(D.topic, D.ais, D.rounds) : '') ||
      ('오늘 주제는 ‘' + D.topic + '’입니다. ' + D.ais.length + '명의 AI가 각자 제안서를 만들고, 서로 비평한 뒤, 제가 비교표와 통합안을 정리합니다.');
    $('#judge-brief').innerHTML = '<span class="jb-avatar">' + (D.judge ? D.judge.emoji : '⚖️') + '</span>' +
      '<div class="jb-text"><b>심사자 · ' + esc(D.judge ? D.judge.via : '') + '</b><p>' + esc(opening) + '</p></div>';

    updateProgress();
    refreshRunStatus();
    renderActions();
  }

  async function runDebate() {
    D.abort = new AbortController();
    D.status = 'running';
    D.stopped = false;
    renderActions();
    try {
      await runProposals();
      if (D.stopped) return;
      await runCritiques();
      if (D.stopped) return;
      await runSynthesis();
    } catch (e) {
      if (!D.stopped) {
        console.error(e);
        updateRunStatus('오류가 발생했습니다', '');
        toast('진행 중 오류가 발생했습니다: ' + (e.message || e));
        D.status = 'stopped';
        renderActions();
      }
    }
  }

  function bumpStep() {
    D.doneSteps = Math.min(D.totalSteps, D.doneSteps + 1);
    updateProgress();
    refreshRunStatus();
    scheduleHistory();
  }

  function updateProgress() {
    const pct = D ? Math.round((D.doneSteps / Math.max(1, D.totalSteps)) * 100) : 0;
    $('#d-progress').style.width = pct + '%';
  }

  function updateRunStatus(label, right) {
    $('#run-stage').textContent = label;
    $('#run-count').textContent = right || '';
  }

  function refreshRunStatus() {
    if (!D) return;
    if (D.status === 'done') {
      updateRunStatus('완료', D.ais.length + '개 안 · 비평 ' + D.rounds + '라운드');
      return;
    }
    if (D.status === 'stopped') {
      const done = D.proposals.filter(function (p) { return p.text; }).length;
      updateRunStatus('중지됨', '제안 ' + done + '/' + D.ais.length + ' · 진행 ' + D.doneSteps + '/' + D.totalSteps);
      return;
    }
    if (D.stage === 1) {
      const done = D.proposals.filter(function (p) { return p.counted; }).length;
      updateRunStatus('1단계 · 독립 제안', done + ' / ' + D.ais.length);
    } else if (D.stage === 2) {
      const list = D.critiques.filter(function (c) { return c.round === D.currentRound; });
      const done = list.filter(function (c) { return c.counted; }).length;
      updateRunStatus('2단계 · 상호 비평 ' + D.currentRound + '/' + D.rounds + '라운드', done + ' / ' + D.ais.length);
    } else if (D.stage === 3) {
      updateRunStatus('3단계 · 최종 정리', D.status === 'synthesizing' ? '비교표 작성 중…' : '');
    }
  }

  function scrollToStage(sel) {
    const el = $(sel);
    if (!el || el.hidden) return;
    const y = el.getBoundingClientRect().top + window.scrollY - 8;
    window.scrollTo({ top: y, behavior: 'smooth' });
  }

  /* ---------------------------------------------------- 1단계 */
  function proposalCardHTML(p, opts) {
    opts = opts || {};
    const model = p.model || '기본 모델';
    return '<article class="proposal" id="' + (opts.id || '') + '" data-label="' + p.label + '" style="--rc:' + p.color + '">' +
      '<header class="prop-head">' +
        '<span class="prop-label">' + p.label + '</span>' +
        '<span class="speech-avatar" aria-hidden="true">' + p.emoji + '</span>' +
        '<div class="speech-id">' +
          '<div class="speech-name">' + esc(p.name) + (p.demo ? ' <span class="tag demo">데모</span>' : '') + '</div>' +
          '<div class="speech-sub"><span class="tag">' + esc(p.role) + '</span><span class="mdl">' + esc(model) + '</span></div>' +
        '</div>' +
        '<span class="fallback-badge"' + (p.fallbackModel ? ' title="' + esc(p.model || '') + ' → ' + esc(p.fallbackModel) + '"' : ' hidden') + '>' + (p.fallbackModel ? '우회: ' + esc(p.fallbackModel) : '') + '</span>' +
        '<button type="button" class="fold-btn" aria-label="접기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5 12 15.5 18 9.5"/></svg></button>' +
      '</header>' +
      '<div class="prop-title"' + (p.title ? '' : ' hidden') + '>' + esc(p.title || '') + '</div>' +
      '<div class="speech-body">' + esc(p.text || '') + '</div>' +
      '<div class="prop-brief">' + esc(excerpt(p.text || '', 90)) + '</div>' +
      '<div class="prop-status"></div>' +
    '</article>';
  }

  function makeProposalCard(p, idx) {
    const wrap = document.createElement('div');
    wrap.innerHTML = proposalCardHTML(p, { id: 'prop-' + idx });
    return wrap.firstElementChild;
  }

  async function runProposals() {
    D.stage = 1;
    D.proposals = D.ais.map(function (ai, i) {
      return {
        label: LETTERS[i] + '안', idx: i,
        aiId: ai.id, presetId: ai.presetId,
        name: ai.name, emoji: ai.emoji, color: ai.color, role: ai.role, model: ai.model,
        title: '', text: '', demo: D.demo, counted: false, error: null
      };
    });

    const box = $('#proposals');
    box.innerHTML = '';
    D.proposals.forEach(function (p, i) {
      const el = makeProposalCard(p, i);
      box.appendChild(el);
      setCardStatus(el, '대기');
    });
    refreshRunStatus();

    let cursor = 0;
    const workers = [];
    for (let w = 0; w < Math.min(BATCH, D.proposals.length); w++) {
      workers.push((async function () {
        while (cursor < D.proposals.length && !D.stopped) {
          const i = cursor++;
          await generateProposal(i);
          if (D.stopped) break;
        }
      })());
    }
    await Promise.all(workers);
  }

  async function generateProposal(i) {
    const p = D.proposals[i];
    const el = document.getElementById('prop-' + i);
    if (!el || D.stopped) return;
    el.classList.add('live');
    setCardStatus(el, '작성 중', true);
    const body = el.querySelector('.speech-body');
    body.textContent = '';
    el.querySelector('.prop-title').hidden = true;
    clearCardError(el);

    let full = '';
    try {
      if (D.demo) {
        const demo = window.DEBATE_DEMO.proposal({ topic: D.topic, speaker: p, panel: D.ais });
        full = demo.title ? ('제안명: ' + demo.title + '\n' + demo.text) : demo.text;
        await demoStream(full, function (chunk) {
          body.textContent += chunk;
        }, D.abort.signal);
      } else {
        const cfg = cfgFor(p);
        await streamChat({
          base: cfg.base, key: cfg.key, model: cfg.model,
          messages: proposalMessages(p), signal: D.abort.signal,
          onDelta: function (chunk) { full += chunk; body.textContent = full; },
          onNotice: function (msg) { setCardStatus(el, msg); },
          onReset: function () { full = ''; body.textContent = ''; },
          onFallback: function (used) { p.fallbackModel = used; markFallback(el, used); }
        });
      }
      finalizeProposal(i, el, full);
    } catch (e) {
      if (isAbort(e) || D.stopped) {
        markStopped(el, p.text || body.textContent || '');
        return;
      }
      p.error = e.message || String(e);
      showCardError(el, e, function () { retryProposal(i); });
    } finally {
      el.classList.remove('live');
      if (!p.counted) { p.counted = true; bumpStep(); }
      refreshRunStatus();
    }
  }

  function finalizeProposal(i, el, full) {
    const p = D.proposals[i];
    const parsed = splitProposalTitle(full);
    p.title = parsed.title || (p.role + ' 제안');
    p.text = parsed.body.trim() || full.trim();
    if (!p.text) {
      p.error = '빈 응답';
      showCardError(el, ApiError('http', '빈 응답을 받았습니다.', '', 0), function () { retryProposal(i); });
      return;
    }
    const titleEl = el.querySelector('.prop-title');
    titleEl.textContent = p.title;
    titleEl.hidden = false;
    el.querySelector('.speech-body').textContent = p.text;
    el.querySelector('.prop-brief').textContent = excerpt(p.text, 90);
    setCardStatus(el, p.text.length + '자');
    el.classList.add('done');
  }

  function splitProposalTitle(text) {
    const raw = String(text || '').replace(/\r/g, '');
    const m = raw.match(/^\s*\**\s*(?:제안명|제목|안\s*이름)\s*\**\s*[:：]\s*(.+)$/m);
    if (!m) return { title: '', body: raw };
    const title = m[1].replace(/[*#]/g, '').trim().slice(0, 30);
    return { title: title, body: raw.replace(m[0], '').trim() };
  }

  function retryProposal(i) {
    if (!D) return;
    if (D.stopped) { D.stopped = false; D.status = 'running'; D.abort = new AbortController(); }
    const p = D.proposals[i];
    p.counted = false;
    p.error = null;
    generateProposal(i);
  }

  /* ---------------------------------------------------- 2단계 */
  function critiqueCardHTML(c, opts) {
    opts = opts || {};
    return '<article class="crit" id="' + (opts.id || '') + '" data-round="' + c.round + '" data-ai="' + c.aiId + '" style="--rc:' + c.color + '">' +
      '<header class="speech-head">' +
        '<span class="speech-avatar" aria-hidden="true">' + c.emoji + '</span>' +
        '<div class="speech-id">' +
          '<div class="speech-name">' + esc(c.name) +
            ' <span class="tag round">' + c.round + 'R</span>' +
            (c.demo ? ' <span class="tag demo">데모</span>' : '') +
          '</div>' +
          '<div class="speech-sub"><span class="mdl">' + esc(c.model || '기본 모델') + '</span></div>' +
        '</div>' +
        '<span class="fallback-badge"' + (c.fallbackModel ? ' title="' + esc(c.model || '') + ' → ' + esc(c.fallbackModel) + '"' : ' hidden') + '>' + (c.fallbackModel ? '우회: ' + esc(c.fallbackModel) : '') + '</span>' +
        '<span class="rec-badge"' + (c.rec ? '' : ' hidden') + '>' + (c.rec ? '→ ' + esc(c.rec) + ' 추천' : '') + '</span>' +
        '<button type="button" class="fold-btn" aria-label="접기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5 12 15.5 18 9.5"/></svg></button>' +
      '</header>' +
      '<div class="speech-body">' + esc(c.text || '') + '</div>' +
      '<div class="crit-blocks" hidden></div>' +
      '<div class="crit-summary" hidden></div>' +
      '<div class="crit-status"></div>' +
    '</article>';
  }

  function makeCritiqueCard(c, round, idx) {
    const wrap = document.createElement('div');
    wrap.innerHTML = critiqueCardHTML(c, { id: 'crit-' + round + '-' + idx });
    return wrap.firstElementChild;
  }

  async function runCritiques() {
    D.stage = 2;
    $('#stage-2').hidden = false;
    if (D.ais.length > 6) {
      $('#critiques').classList.add('compact');
      $('#btn-crit-view').textContent = '펼쳐 보기';
    }
    refreshRunStatus();

    for (let r = 1; r <= D.rounds; r++) {
      if (D.stopped) return;
      D.currentRound = r;
      ensureCritiqueRound(r);
      scrollToStage('#stage-2');
      refreshRunStatus();

      let cursor = 0;
      const workers = [];
      for (let w = 0; w < Math.min(BATCH, D.ais.length); w++) {
        workers.push((async function () {
          while (cursor < D.ais.length && !D.stopped) {
            const i = cursor++;
            await generateCritique(r, i);
            if (D.stopped) break;
          }
        })());
      }
      await Promise.all(workers);
      if (D.stopped) return;
    }
  }

  function ensureCritiqueRound(r) {
    const box = $('#critiques');
    if (!document.getElementById('round-' + r)) {
      const div = document.createElement('div');
      div.className = 'round-divider';
      div.id = 'round-' + r;
      div.innerHTML = '<span>' + r + '라운드 · 상호 비평</span>';
      box.appendChild(div);
    }
    D.ais.forEach(function (ai, i) {
      if (document.getElementById('crit-' + r + '-' + i)) return;
      const c = {
        round: r, aiId: ai.id, presetId: ai.presetId,
        name: ai.name, emoji: ai.emoji, color: ai.color, role: ai.role, model: ai.model,
        text: '', rec: null, demo: D.demo, counted: false, error: null
      };
      D.critiques.push(c);
      const el = makeCritiqueCard(c, r, i);
      box.appendChild(el);
      setCardStatus(el, '대기');
    });
  }

  function findCritique(r, i) {
    const aiId = D.ais[i].id;
    return D.critiques.find(function (c) { return c.round === r && c.aiId === aiId; });
  }

  function findCritiqueEl(r, i) {
    return document.getElementById('crit-' + r + '-' + i);
  }

  async function generateCritique(r, i) {
    const c = findCritique(r, i);
    const el = findCritiqueEl(r, i);
    if (!c || !el || D.stopped) return;

    const ok = D.proposals.filter(function (p) { return p.text; });
    if (ok.length < 2) {
      setCardStatus(el, '제안 부족');
      c.counted = true;
      bumpStep();
      return;
    }

    el.classList.add('live');
    setCardStatus(el, '비평 작성 중', true);
    const body = el.querySelector('.speech-body');
    body.textContent = '';
    body.hidden = false;
    el.querySelector('.crit-blocks').hidden = true;
    el.querySelector('.crit-summary').hidden = true;
    clearCardError(el);

    let full = '';
    try {
      if (D.demo) {
        full = window.DEBATE_DEMO.critique({ topic: D.topic, round: r, speaker: c, panel: D.ais, proposals: ok });
        await demoStream(full, function (chunk) { body.textContent += chunk; }, D.abort.signal);
      } else {
        const ai = D.ais[i];
        const cfg = cfgFor(ai);
        await streamChat({
          base: cfg.base, key: cfg.key, model: cfg.model,
          messages: critiqueMessages(c, ai), signal: D.abort.signal,
          onDelta: function (chunk) { full += chunk; body.textContent = full; },
          onNotice: function (msg) { setCardStatus(el, msg); },
          onReset: function () { full = ''; body.textContent = ''; },
          onFallback: function (used) { c.fallbackModel = used; markFallback(el, used); }
        });
      }
      finalizeCritique(c, el, full);
    } catch (e) {
      if (isAbort(e) || D.stopped) {
        markStopped(el, body.textContent || '');
        return;
      }
      c.error = e.message || String(e);
      showCardError(el, e, function () { retryCritique(r, i); });
    } finally {
      el.classList.remove('live');
      if (!c.counted) { c.counted = true; bumpStep(); }
      refreshRunStatus();
    }
  }

  function finalizeCritique(c, el, full) {
    const text = String(full || '').trim();
    c.text = text;
    if (!text) {
      showCardError(el, ApiError('http', '빈 응답을 받았습니다.', '', 0), function () { retryCritique(c.round, D.ais.findIndex(function (a) { return a.id === c.aiId; })); });
      return;
    }
    c.rec = parseRecommendation(text);
    recomputeVotes();

    const body = el.querySelector('.speech-body');
    const blocksBox = el.querySelector('.crit-blocks');
    const blocks = parseCritiqueBlocks(text);

    if (blocks.length >= 2) {
      body.hidden = true;
      blocksBox.hidden = false;
      blocksBox.innerHTML = blocks.map(function (b) {
        return '<div class="crit-block"><b>' + esc(b.label) + '</b><span>' + esc(b.text) + '</span></div>';
      }).join('');
    } else {
      body.hidden = false;
      body.textContent = text;
      blocksBox.hidden = true;
    }

    const badge = el.querySelector('.rec-badge');
    if (c.rec) {
      badge.hidden = false;
      badge.textContent = '→ ' + c.rec + ' 추천';
    } else {
      badge.hidden = true;
    }

    const summary = el.querySelector('.crit-summary');
    summary.hidden = false;
    summary.textContent = (c.rec ? '→ ' + c.rec + ' 추천 · ' : '') + excerpt(text, 80);

    setCardStatus(el, c.text.length + '자');
    el.classList.add('done');
  }

  function parseRecommendation(text) {
    const m = String(text).match(/\[\s*내\s*추천\s*\]\s*([^\n]{1,80})/) ||
      String(text).match(/(?:^|\n)\s*(?:내\s*)?추천\s*[:：]\s*([^\n]{1,80})/);
    if (!m) return null;
    const seg = m[1];
    const lm = seg.match(/([A-J]안)/);
    if (lm) return lm[1];
    if (D) {
      const hit = D.proposals.find(function (p) { return seg.indexOf(p.name) !== -1; });
      if (hit) return hit.label;
    }
    return null;
  }

  function parseCritiqueBlocks(text) {
    const lines = String(text).split('\n');
    const blocks = [];
    let cur = null;
    lines.forEach(function (line) {
      const m = line.match(/^\s*(?:[-•]\s*)?\*{0,2}\s*[\[\(]?\s*([A-J]안|내\s*추천|추천)\s*[\]\)]?\s*\*{0,2}\s*[:：]?\s*(.*)$/);
      if (m) {
        if (cur) blocks.push(cur);
        cur = { label: m[1].replace(/\s+/g, ' '), text: m[2] };
      } else if (cur) {
        const t = line.trim();
        if (t) cur.text += (cur.text ? ' ' : '') + t;
      }
    });
    if (cur) blocks.push(cur);
    return blocks.filter(function (b) { return b.text.trim(); });
  }

  function recomputeVotes() {
    const v = {};
    D.proposals.forEach(function (p) { v[p.label] = 0; });
    D.critiques.forEach(function (c) { if (c.rec && v[c.rec] != null) v[c.rec]++; });
    D.votes = v;
  }

  function retryCritique(r, i) {
    if (!D) return;
    if (D.stopped) { D.stopped = false; D.status = 'running'; D.abort = new AbortController(); }
    const c = findCritique(r, i);
    if (c) { c.counted = false; c.error = null; c.rec = null; }
    generateCritique(r, i);
  }

  /* ---------------------------------------------------- 3단계 */
  async function runSynthesis() {
    const ok = D.proposals.filter(function (p) { return p.text; });
    if (ok.length < 2) {
      toast('제안이 2개 이상 있어야 최종 결과를 만들 수 있습니다');
      return;
    }
    if (!D.stopped) D.stopped = false;

    D.stage = 3;
    D.status = 'synthesizing';
    D.abort = new AbortController();
    resetGate();
    $('#stage-3').hidden = false;
    $('#btn-stop-top').disabled = false;
    refreshRunStatus();
    renderActions();
    scrollToStage('#stage-3');

    const slot = $('#result-slot');
    slot.innerHTML = '<div class="synth-live"><div class="synth-live-head"><span class="spinner"></span>심사자가 비교표를 만들고 있습니다…</div><div class="synth-live-body" id="synth-body"></div></div>';
    const body = $('#synth-body');

    let full = '';
    try {
      if (D.demo) {
        full = window.DEBATE_DEMO.synthesis({
          topic: D.topic, panel: D.ais, proposals: ok, votes: D.votes, moderator: D.judge
        });
        await demoStream(full, function (chunk) { body.textContent += chunk; }, D.abort.signal, { chunk: 10, gap: 4, startDelay: 300 });
      } else {
        const judgeAI = D.ais.find(function (a) { return a.id === D.judge.presetId; }) || D.ais[0];
        const cfg = cfgFor(judgeAI);
        await streamChat({
          base: cfg.base, key: cfg.key, model: cfg.model,
          messages: synthesisMessages(), signal: D.abort.signal, temperature: 0.3,
          onDelta: function (chunk) { full += chunk; body.textContent = full; },
          onNotice: function (msg) { updateRunStatus('3단계 · 최종 정리', msg); },
          onReset: function () { full = ''; body.textContent = ''; },
          onFallback: function (used) { updateRunStatus('3단계 · 최종 정리', '우회: ' + used); }
        });
      }
      finalizeResult(full);
    } catch (e) {
      if (isAbort(e) || D.stopped) {
        slot.innerHTML = '<div class="synth-live stopped"><div class="synth-live-head">중지되었습니다</div><p class="hint">‘결론 도출’을 누르면 다시 정리합니다.</p></div>';
        D.status = 'stopped';
        refreshRunStatus();
        renderActions();
        return;
      }
      slot.innerHTML = '';
      showFatal(e);
    }
  }

  function finalizeResult(raw) {
    const text = String(raw || '').replace(/^\s*```[a-zA-Z]*\s*$/gm, '').trim();
    D.result = { raw: text, winner: extractWinner(text) };
    D.status = 'done';
    D.stage = 3;
    D.doneSteps = D.totalSteps;
    updateProgress();
    refreshRunStatus();
    $('#btn-stop-top').disabled = true;
    $('#result-slot').innerHTML = buildResultCard(text, D.votes, {
      count: D.proposals.filter(function (p) { return p.text; }).length,
      rounds: D.rounds,
      demo: D.demo,
      judge: D.judge
    });
    el_resultHooks();
    renderActions();
    saveHistory();
    toast('토론이 끝났습니다 · 기록에 저장했습니다');
  }

  function extractWinner(text) {
    const m = String(text).match(/선정\s*[:：]?\s*\**\s*([A-J]안)/);
    return m ? m[1] : null;
  }

  /* ---------------------------------------------------- 결과 카드 */
  function splitSections(raw) {
    const lines = String(raw || '').replace(/\r/g, '').split('\n');
    const secs = [];
    let cur = { title: '', body: [] };
    lines.forEach(function (line) {
      const m = line.match(/^(#{1,2})\s+(.+)$/);
      if (m) {
        if (cur.title || cur.body.join('').trim()) haystackPush(secs, cur);
        cur = { title: m[2].trim(), body: [] };
      } else {
        cur.body.push(line);
      }
    });
    if (cur.title || cur.body.join('').trim()) haystackPush(secs, cur);
    return secs.map(function (s) { return { title: s.title, body: s.body.join('\n').trim() }; })
      .filter(function (s) { return s.title || s.body; });

    function haystackPush(arr, s) {
      arr.push({ title: s.title, body: s.body.slice() });
    }
  }

  function sectionKind(title, idx) {
    if (idx === 0) return { icon: '📊', label: '각 안 비교표', cls: 'table' };
    if (idx === 1) return { icon: '🏆', label: '최종 선정', cls: 'winner' };
    if (idx === 2) return { icon: '✨', label: '통합 업그레이드 결과물', cls: 'conclusion' };
    return { icon: '📌', label: title || '추가 정리', cls: '' };
  }

  function buildResultCard(raw, votes, meta) {
    const secs = splitSections(raw);
    const list = secs.length ? secs : [{ title: '', body: raw }];
    const winner = extractWinner(raw);
    const hasTable = list.some(function (s) { return /^\s*\|/m.test(s.body); });

    let body = '';
    if (!hasTable) {
      body += '<div class="result-section" data-kind="table">' +
        '<h4><span class="rs-ico">📊</span> 각 안 비교표</h4>' +
        buildFallbackTable(votes, meta) + '</div>';
    }

    list.forEach(function (s, i) {
      const kind = sectionKind(s.title, hasTable ? i : i + 1);
      if (kind.cls === 'winner') {
        body += '<div class="result-section winner">' +
          '<h4><span class="rs-ico">' + kind.icon + '</span> ' + kind.label + '</h4>' +
          '<div class="winner-box">' +
            '<span class="winner-label">' + esc(winner || '선정') + '</span>' +
            '<div class="vote-chips">' + voteChips(votes) + '</div>' +
          '</div>' +
          '<div class="md">' + mdToHtml(s.body) + '</div>' +
        '</div>';
      } else {
        body += '<div class="result-section ' + kind.cls + '">' +
          '<h4><span class="rs-ico">' + kind.icon + '</span> ' + kind.label + '</h4>' +
          '<div class="md">' + mdToHtml(s.body) + '</div>' +
        '</div>';
      }
    });

    return '<section class="result-card">' +
      '<header class="result-head">' +
        '<span class="rh-avatar">⚖️</span>' +
        '<div><h3>최종 결과</h3><p>' + (meta.count || 0) + '개 안 · 비평 ' + (meta.rounds || 0) + '라운드 · 심사 ' + esc(meta.judge ? meta.judge.via : '') + (meta.demo ? ' · 데모' : '') + '</p></div>' +
        '<span class="pill">3단계</span>' +
      '</header>' +
      '<div class="result-body">' + body + '</div>' +
      '<footer class="result-foot">' +
        '<button type="button" class="btn ghost" data-res="copy"><svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M15 9V6.5A2.5 2.5 0 0 0 12.5 4H6.5A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15H9"/></svg> 결과 복사</button>' +
        '<button type="button" class="btn ghost" data-res="share"><svg viewBox="0 0 24 24"><path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 13v5.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V13"/></svg> 공유</button>' +
      '</footer>' +
    '</section>';
  }

  function buildFallbackTable(votes, meta) {
    // 심사자가 표를 만들지 않았을 때: 추천 집계만으로 최소 비교표를 만든다.
    const rows = (D ? D.proposals : []);
    if (!rows.length) return '<p class="hint">비교표를 만들지 못했습니다.</p>';
    return '<div class="table-wrap"><table><thead><tr><th>안</th><th>AI · 제안</th><th>추천 수</th></tr></thead><tbody>' +
      rows.filter(function (p) { return p.text; }).map(function (p) {
        return '<tr><td class="t-label">' + p.label + '</td><td>' + esc(p.name) + ' · ' + esc(p.title) + '</td><td>' + ((votes[p.label] || 0) + '표') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function voteChips(votes) {
    return Object.keys(votes).filter(function (k) { return votes[k] > 0; })
      .sort(function (a, b) { return votes[b] - votes[a]; })
      .map(function (k) { return '<span class="vote-chip">' + esc(k) + ' <b>' + votes[k] + '</b></span>'; })
      .join('') || '<span class="vote-chip muted">추천 집계 없음</span>';
  }

  function el_resultHooks() {
    const slot = $('#result-slot');
    if (!slot) return;
    slot.querySelectorAll('[data-res]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.dataset.res === 'copy') copyResult();
        if (b.dataset.res === 'share') shareResult();
      });
    });
  }

  /* ---------------------------------------------------- 마크다운 */
  function inline(s) {
    let t = esc(s);
    t = t.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    t = t.replace(/`([^`]+)`/g, '<code>$1</code>');
    return t;
  }

  function splitRow(line) {
    let t = line.trim();
    if (t.charAt(0) === '|') t = t.slice(1);
    if (t.charAt(t.length - 1) === '|') t = t.slice(0, -1);
    return t.split('|').map(function (c) { return c.trim(); });
  }

  function mdToHtml(src) {
    const lines = String(src || '').replace(/\r/g, '').split('\n');
    let out = '';
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }

      // 표
      if (/^\s*\|/.test(line) && i + 1 < lines.length && lines[i + 1].indexOf('-') !== -1 && /^\s*\|?[\s:|-]+\|?\s*$/.test(lines[i + 1])) {
        const head = splitRow(line);
        i += 2;
        const rows = [];
        while (i < lines.length && /^\s*\|/.test(lines[i])) {
          rows.push(splitRow(lines[i]));
          i++;
        }
        out += '<div class="table-wrap"><table><thead><tr>' +
          head.map(function (h) { return '<th>' + inline(h) + '</th>'; }).join('') +
          '</tr></thead><tbody>' +
          rows.map(function (r) {
            return '<tr>' + r.map(function (c, ci) {
              return '<td' + (ci === 0 ? ' class="t-label"' : '') + '>' + inline(c) + '</td>';
            }).join('') + '</tr>';
          }).join('') + '</tbody></table></div>';
        continue;
      }

      // 제목
      if (/^###\s+/.test(line)) { out += '<h5>' + inline(line.replace(/^###\s+/, '')) + '</h5>'; i++; continue; }
      if (/^##\s+/.test(line)) { out += '<h5>' + inline(line.replace(/^##\s+/, '')) + '</h5>'; i++; continue; }

      // 목록
      if (/^\s*([-*•]|\d+\.)\s+/.test(line)) {
        const ordered = /^\s*\d+\./.test(line);
        const items = [];
        while (i < lines.length && /^\s*([-*•]|\d+\.)\s+/.test(lines[i])) {
          items.push(lines[i].replace(/^\s*([-*•]|\d+\.)\s+/, ''));
          i++;
        }
        out += (ordered ? '<ol>' : '<ul>') + items.map(function (t) { return '<li>' + inline(t) + '</li>'; }).join('') + (ordered ? '</ol>' : '</ul>');
        continue;
      }

      // 인용
      if (/^>\s?/.test(line)) { out += '<blockquote>' + inline(line.replace(/^>\s?/, '')) + '</blockquote>'; i++; continue; }

      // 문단
      const para = [line];
      i++;
      while (i < lines.length && lines[i].trim() &&
        !/^(\s*([-*•]|\d+\.)\s+|#{1,3}\s+|>\s?|\|)/.test(lines[i])) {
        para.push(lines[i]);
        i++;
      }
      out += '<p>' + para.map(inline).join('<br>') + '</p>';
    }
    return out;
  }

  /* ---------------------------------------------------- 복사/공유 */
  function currentRecordForCopy() {
    if (D) {
      return {
        topic: D.topic,
        ais: D.ais,
        rounds: D.rounds,
        demo: D.demo,
        proposals: D.proposals,
        result: D.result ? D.result.raw : ''
      };
    }
    return null;
  }

  function copyTextOf(rec) {
    const lines = [];
    lines.push('[AI TALK] ' + rec.topic);
    lines.push(rec.ais.map(function (a) { return a.name; }).join(' · ') + ' · 비평 ' + rec.rounds + '라운드' + (rec.demo ? ' · 데모' : ''));
    lines.push('');
    lines.push('■ 1단계 독립 제안');
    rec.proposals.filter(function (p) { return p.text; }).forEach(function (p) {
      lines.push(p.label + ' ' + p.name + ' — ' + p.title);
    });
    lines.push('');
    lines.push('■ 3단계 최종 결과');
    lines.push(rec.result || '');
    return lines.join('\n');
  }

  function activeRecordForCopy() {
    if (D) return currentRecordForCopy();
    if (detailId) {
      const rec = getHistory().find(function (r) { return r.id === detailId; });
      if (rec) return rec;
    }
    return null;
  }

  async function copyResult() {
    const rec = activeRecordForCopy();
    if (!rec) return;
    await copyText(copyTextOf(rec));
  }

  async function shareResult() {
    const rec = activeRecordForCopy();
    if (!rec) return;
    const text = copyTextOf(rec);
    if (navigator.share) {
      try {
        await navigator.share({ title: 'AI TALK — ' + rec.topic, text: text });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    await copyText(text);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast('복사했습니다');
      return true;
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      document.body.removeChild(ta);
      toast(ok ? '복사했습니다' : '복사하지 못했습니다. 길게 눌러 선택해 주세요.');
      return ok;
    }
  }

  /* ---------------------------------------------------- 상태/중지 */
  function markStopped(el, text) {
    el.classList.remove('live');
    el.classList.add('is-stopped');
    const st = el.querySelector('.prop-status, .crit-status, .speech-status');
    if (st) st.textContent = '중지됨';
    if (text) {
      const body = el.querySelector('.speech-body');
      if (body && !body.textContent) body.textContent = text;
    }
  }

  function setCardStatus(el, text, typing) {
    const st = el.querySelector('.prop-status, .crit-status, .speech-status');
    if (!st) return;
    if (typing) {
      st.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>';
    } else {
      st.textContent = text || '';
    }
  }

  function clearCardError(el) {
    const e = el.querySelector('.speech-error');
    if (e) e.remove();
  }

  /* 무료 모델 자동 우회 성공 → 카드 배지에 실제로 응답한 모델명 표시 */
  function markFallback(el, model) {
    if (!el || !model) return;
    const badge = el.querySelector('.fallback-badge');
    if (!badge) return;
    badge.hidden = false;
    badge.textContent = '우회: ' + model;
    badge.title = '무료 한도로 다른 모델로 전환해 응답: ' + model;
  }

  function showCardError(el, err, onRetry) {
    clearCardError(el);
    const isNet = err && err.kind === 'network';
    const box = document.createElement('div');
    box.className = 'speech-error';
    box.innerHTML = '<b>응답을 받지 못했습니다</b>' +
      '<p>' + esc(err.message || String(err)) + (isNet ? '\n\n주소가 맞는지, 서버가 실행 중인지, CORS를 허용하는지 확인해 주세요.' : '') + '</p>' +
      (err.detail ? '<details><summary>자세히 보기</summary><pre>' + esc(err.detail) + '</pre></details>' : '') +
      '<div class="speech-error-actions">' +
        '<button type="button" class="btn ghost" data-retry>다시 시도</button>' +
        '<button type="button" class="btn ghost" data-skip>건너뛰기</button>' +
      '</div>';
    el.appendChild(box);
    const retry = box.querySelector('[data-retry]');
    const skip = box.querySelector('[data-skip]');
    retry.addEventListener('click', function () {
      box.remove();
      onRetry();
    });
    skip.addEventListener('click', function () {
      box.remove();
      const st = el.querySelector('.prop-status, .crit-status');
      if (st) st.textContent = '건너뜀';
    });
  }

  function showFatal(err) {
    const slot = $('#result-slot');
    slot.innerHTML = '<div class="speech-error" style="margin-top:16px">' +
      '<b>최종 결과를 만들지 못했습니다</b>' +
      '<p>' + esc(err.message || String(err)) + '</p>' +
      (err.detail ? '<details><summary>자세히 보기</summary><pre>' + esc(err.detail) + '</pre></details>' : '') +
      '<div class="speech-error-actions">' +
        '<button type="button" class="btn ghost" data-act="judge">다시 시도</button>' +
      '</div>' +
    '</div>';
    D.status = 'stopped';
    refreshRunStatus();
    renderActions();
  }

  function stopDebate() {
    if (!D) return;
    D.stopped = true;
    D.status = 'stopped';
    if (D.abort) { try { D.abort.abort(); } catch (e) { /* ignore */ } }
    $$('#proposals .proposal.live, #critiques .crit.live').forEach(function (el) {
      markStopped(el, '');
    });
    refreshRunStatus();
    renderActions();
    saveHistory();
    toast('중지했습니다 · 지금까지의 제안으로 결론을 낼 수 있습니다');
  }

  function renderActions() {
    const bar = $('#debate-actions');
    if (!D) { bar.hidden = true; return; }
    bar.hidden = false;

    if (D.status === 'running' || D.status === 'synthesizing') {
      bar.innerHTML = '<button type="button" class="btn ghost" data-act="stop"><svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="2"/></svg> 중지</button>';
      return;
    }
    if (D.status === 'stopped') {
      const can = D.proposals.filter(function (p) { return p.text; }).length >= 2;
      bar.innerHTML = '<button type="button" class="btn ghost" data-act="setup">그만두기</button>' +
        '<button type="button" class="btn primary" data-act="judge"' + (can ? '' : ' disabled') + '>결론 도출</button>';
      return;
    }
    if (D.status === 'done') {
      bar.innerHTML = '<button type="button" class="btn ghost" data-act="copy">결과 복사</button>' +
        '<button type="button" class="btn primary" data-act="setup">새 토론</button>';
      return;
    }
    bar.innerHTML = '';
  }

  function backToSetup() {
    if (D && (D.status === 'running' || D.status === 'synthesizing')) {
      stopDebate();
    }
    saveHistory();
    D = null;
    $('#view-debate').hidden = true;
    $('#view-setup').hidden = false;
    $('#debate-actions').hidden = true;
    $('#startbar').hidden = false;
    $('#btn-stop-top').disabled = false;
    window.scrollTo({ top: 0, behavior: 'auto' });
    refreshSetup();
  }

  /* ---------------------------------------------------- 기록 */
  function getHistory() {
    try {
      const raw = JSON.parse(localStorage.getItem(LS_HISTORY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (e) { return []; }
  }

  function currentEntry() {
    if (!D) return null;
    const proposals = D.proposals.filter(function (p) { return p.text; }).map(function (p) {
      return {
        label: p.label, aiId: p.aiId, presetId: p.presetId, name: p.name, emoji: p.emoji,
        color: p.color, role: p.role, model: p.model, title: p.title, text: p.text, demo: p.demo,
        fallbackModel: p.fallbackModel || ''
      };
    });
    const critiques = D.critiques.filter(function (c) { return c.text; }).map(function (c) {
      return {
        round: c.round, aiId: c.aiId, presetId: c.presetId, name: c.name, emoji: c.emoji,
        color: c.color, role: c.role, model: c.model, text: c.text, rec: c.rec, demo: c.demo,
        fallbackModel: c.fallbackModel || ''
      };
    });
    return {
      id: D.id,
      createdAt: D.createdAt,
      topic: D.topic,
      rounds: D.rounds,
      demo: D.demo,
      ais: D.ais.map(function (a) { return { name: a.name, emoji: a.emoji, color: a.color, role: a.role, presetId: a.presetId }; }),
      proposals: proposals,
      critiques: critiques,
      votes: D.votes,
      result: D.result ? D.result.raw : '',
      judge: D.judge ? { name: D.judge.name, via: D.judge.via } : null
    };
  }

  function scheduleHistory() {
    clearTimeout(historyTimer);
    historyTimer = setTimeout(saveHistory, 900);
  }

  function saveHistory() {
    if (!D) return;
    if (!D.proposals.some(function (p) { return p.text; }) && !D.result) return;
    const entry = currentEntry();
    if (!entry) return;
    const list = getHistory();
    const idx = list.findIndex(function (r) { return r.id === entry.id; });
    if (idx >= 0) list[idx] = entry; else list.unshift(entry);
    while (list.length > MAX_HISTORY) list.pop();
    try {
      localStorage.setItem(LS_HISTORY, JSON.stringify(list));
    } catch (e) {
      // 저장 공간 부족 → 오래된 기록을 줄여 재시도
      try {
        localStorage.setItem(LS_HISTORY, JSON.stringify(list.slice(0, 5)));
      } catch (e2) { /* ignore */ }
    }
    updateHistoryDot();
  }

  function updateHistoryDot() {
    $('#history-dot').hidden = getHistory().length === 0;
  }

  function renderHistoryList() {
    const list = getHistory();
    const box = $('#history-list');
    if (!list.length) {
      box.innerHTML = '<div class="hist-empty"><b>아직 기록이 없습니다</b>첫 토론을 시작하면 여기에 자동으로 저장됩니다.</div>';
      return;
    }
    box.innerHTML = list.map(function (r) {
      const d = new Date(r.createdAt);
      const p = function (n) { return n < 10 ? '0' + n : '' + n; };
      const dateStr = p(d.getMonth() + 1) + '.' + p(d.getDate()) + '<br>' + p(d.getHours()) + ':' + p(d.getMinutes());
      const n = (r.proposals || []).length;
      const names = (r.ais || []).slice(0, 3).map(function (a) { return a.name; }).join(' · ');
      return '<button type="button" class="hist-item" data-id="' + esc(r.id) + '">' +
        '<span class="hist-date">' + dateStr + '</span>' +
        '<span class="hist-main">' +
          '<span class="hist-topic">' + esc(r.topic) + '</span>' +
          '<span class="hist-meta">' +
            '<span>' + n + '개 안</span><span class="dot-sep"></span>' +
            '<span>비평 ' + (r.rounds || 0) + '라운드</span><span class="dot-sep"></span>' +
            '<span>' + (r.demo ? '데모' : '실제 AI') + '</span>' +
            (names ? '<span class="dot-sep"></span><span>' + esc(names) + (r.ais.length > 3 ? ' 외' : '') + '</span>' : '') +
          '</span>' +
        '</span>' +
        '<span class="hist-del" data-del="' + esc(r.id) + '" role="button" aria-label="삭제">✕</span>' +
      '</button>';
    }).join('');
  }

  function openRecord(id) {
    const rec = getHistory().find(function (r) { return r.id === id; });
    if (!rec) return;
    detailId = id;
    $('#detail-title').textContent = rec.topic;

    const meta = '<div class="detail-meta">' +
      '<span class="pill">' + (rec.demo ? '데모' : '실제 AI') + '</span>' +
      '<span class="pill">' + (rec.proposals || []).length + '개 안</span>' +
      '<span class="pill">비평 ' + (rec.rounds || 0) + '라운드</span>' +
      '<span class="d-date">' + fmtDate(rec.createdAt) + '</span>' +
    '</div>';

    const props = (rec.proposals || []).map(function (p) { return proposalCardHTML(p, {}); }).join('');

    let crits = '';
    for (let r = 1; r <= (rec.rounds || 0); r++) {
      const list = (rec.critiques || []).filter(function (c) { return c.round === r; });
      if (!list.length) continue;
      crits += '<div class="round-divider"><span>' + r + '라운드 · 상호 비평</span></div>';
      crits += list.map(function (c) {
        return critiqueCardHTML(c, {});
      }).join('');
    }

    // 기록 카드의 비평 본문을 블록으로 바꿔 표시
    const resultHTML = rec.result ? buildResultCard(rec.result, rec.votes || {}, {
      count: (rec.proposals || []).length, rounds: rec.rounds, demo: rec.demo, judge: rec.judge
    }) : '<p class="hint">최종 결과가 저장되지 않았습니다.</p>';

    const body = $('#detail-body');
    body.innerHTML = meta +
      '<section class="stage-section"><div class="stage-head"><span class="stage-num">1단계</span><div class="stage-title"><h4>독립 제안</h4></div></div>' +
        '<div class="proposal-list">' + props + '</div></section>' +
      '<section class="stage-section"><div class="stage-head"><span class="stage-num">2단계</span><div class="stage-title"><h4>상호 비평 · 추천</h4></div></div>' +
        '<div class="critique-list">' + crits + '</div></section>' +
      '<section class="stage-section"><div class="stage-head"><span class="stage-num">3단계</span><div class="stage-title"><h4>최종 결과</h4></div></div>' +
        resultHTML + '</section>' +
      '<div class="detail-actions">' +
        '<button type="button" class="btn ghost" data-detail="rerun">이 주제로 다시</button>' +
        '<button type="button" class="btn ghost" data-detail="copy">결과 복사</button>' +
      '</div>';

    // 저장된 기록의 비평 텍스트를 곧바로 블록으로 렌더
    body.querySelectorAll('.crit').forEach(function (el) {
      const round = Number(el.dataset.round);
      const aiId = el.dataset.ai;
      const c = (rec.critiques || []).find(function (x) { return x.round === round && x.aiId === aiId; });
      if (!c) return;
      const blocks = parseCritiqueBlocks(c.text);
      const bodyEl = el.querySelector('.speech-body');
      const bb = el.querySelector('.crit-blocks');
      if (blocks.length >= 2 && bodyEl && bb) {
        bodyEl.hidden = true;
        bb.hidden = false;
        bb.innerHTML = blocks.map(function (b) {
          return '<div class="crit-block"><b>' + esc(b.label) + '</b><span>' + esc(b.text) + '</span></div>';
        }).join('');
      }
      const badge = el.querySelector('.rec-badge');
      if (c.rec && badge) { badge.hidden = false; badge.textContent = '→ ' + c.rec + ' 추천'; }
    });

    openSheet('#sheet-detail');
  }

  function deleteRecord(id) {
    const list = getHistory().filter(function (r) { return r.id !== id; });
    try { localStorage.setItem(LS_HISTORY, JSON.stringify(list)); } catch (e) { /* ignore */ }
    updateHistoryDot();
    renderHistoryList();
    if (detailId === id) {
      detailId = null;
      closeSheet('#sheet-detail');
    }
    toast('기록을 삭제했습니다');
  }

  /* ---------------------------------------------------- 시트 */
  let openSheetId = null;

  function openSheet(sel) {
    const sheet = $(sel);
    if (!sheet) return;
    if (openSheetId && openSheetId !== sel) closeSheet(openSheetId, true);
    openSheetId = sel;
    $('#overlay').hidden = false;
    sheet.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(function () {
      $('#overlay').classList.add('on');
      sheet.classList.add('on');
    });
    document.body.style.overflow = 'hidden';
  }

  function closeSheet(sel, keepOverlay) {
    const sheet = $(sel);
    if (!sheet) return;
    sheet.classList.remove('on');
    sheet.setAttribute('aria-hidden', 'true');
    if (openSheetId === sel) openSheetId = null;
    if (!keepOverlay) {
      $('#overlay').classList.remove('on');
      setTimeout(function () {
        if (!openSheetId) {
          $('#overlay').hidden = true;
          document.body.style.overflow = '';
        }
      }, 240);
    }
  }

  /* ---------------------------------------------------- AI 추가/편집 */
  let editingAIId = null;

  function openAIModal(id) {
    editingAIId = id || null;
    const $el = function (s) { return $(s); };
    if (id) {
      const c = S.custom.find(function (x) { return x.id === id; });
      if (!c) return;
      $('#modal-ai-title').textContent = 'AI 편집';
      $('#new-name').value = c.name;
      $('#new-emoji').value = c.emoji || '🤖';
      $('#new-color').value = c.color || '#6a5bff';
      $('#new-role').value = c.role || '';
      $('#new-prompt').value = c.prompt || '';
      $('#new-model').value = c.model || '';
      $('#new-base').value = c.baseUrl || '';
    } else {
      $('#modal-ai-title').textContent = '새 AI 추가';
      $('#new-name').value = '';
      $('#new-emoji').value = '🤖';
      $('#new-color').value = '#6a5bff';
      $('#new-role').value = '';
      $('#new-prompt').value = '당신은 사용자가 추가한 참여자입니다. 주제에 대해 자신의 관점을 분명히 제시하고, 다른 참여자의 제안을 반박하거나 보완합니다.';
      $('#new-model').value = '';
      $('#new-base').value = '';
    }
    $('#modal-ai').hidden = false;
    $('#modal-ai').setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    setTimeout(function () { $('#new-name').focus(); }, 80);
  }

  function closeAIModal() {
    $('#modal-ai').hidden = true;
    $('#modal-ai').setAttribute('aria-hidden', 'true');
    if (!openSheetId) document.body.style.overflow = '';
    editingAIId = null;
  }

  function saveAIModal() {
    const name = ($('#new-name').value || '').trim();
    const emoji = ($('#new-emoji').value || '').trim() || '🤖';
    const color = $('#new-color').value || '#6a5bff';
    const role = ($('#new-role').value || '').trim() || '직접 추가';
    const prompt = ($('#new-prompt').value || '').trim() || '당신은 사용자가 추가한 참여자입니다. 주제에 대해 자신의 관점을 분명히 제시하고, 다른 참여자의 제안을 반박하거나 보완합니다.';
    const model = ($('#new-model').value || '').trim();
    const baseUrl = ($('#new-base').value || '').trim();

    if (!name) { toast('AI 이름을 입력해 주세요'); $('#new-name').focus(); return; }

    if (editingAIId) {
      const c = S.custom.find(function (x) { return x.id === editingAIId; });
      if (!c) return;
      Object.assign(c, { name: name, emoji: emoji, color: color, role: role, prompt: prompt, model: model, baseUrl: baseUrl });
      toast('AI를 수정했습니다');
    } else {
      if (S.custom.length >= 10) { toast('직접 추가 AI는 최대 10개까지 저장됩니다'); return; }
      const enabledCount = enabledAIs().length;
      const item = {
        id: newCustomId(), name: name, emoji: emoji, color: color, role: role,
        prompt: prompt, model: model, baseUrl: baseUrl,
        enabled: enabledCount < 10
      };
      S.custom.push(item);
      toast(enabledCount < 10 ? 'AI를 추가하고 참여시켰습니다' : 'AI를 추가했습니다 · 최대 10명이라 직접 켜 주세요');
    }

    saveSettings();
    closeAIModal();
    renderAIList();
    renderJudgeSelect();
    renderSummary();
  }

  function deleteCustomAI(id) {
    const c = S.custom.find(function (x) { return x.id === id; });
    if (!c) return;
    if (!confirm('목록에서 ‘' + c.name + '’ AI를 삭제할까요?\n토론 기록은 그대로 남습니다.')) return;
    S.custom = S.custom.filter(function (x) { return x.id !== id; });
    if (S.judgeId === id) S.judgeId = 'chatgpt';
    if (enabledAIs().length < 2) {
      S.ais.forEach(function (a) { if (CORE_IDS.indexOf(a.id) !== -1) a.enabled = true; });
    }
    saveSettings();
    renderAIList();
    renderJudgeSelect();
    renderSummary();
    toast('삭제했습니다');
  }

  /* ---------------------------------------------------- 연결 테스트 */
  async function testConnection() {
    const base = ($('#f-base').value || '').trim();
    const key = ($('#f-key').value || '').trim();
    const out = $('#test-result');
    const chips = $('#model-list');
    chips.innerHTML = '';
    if (!base) { out.className = 'test-result err'; out.textContent = 'API 주소를 입력해 주세요.'; return; }

    out.className = 'test-result busy';
    out.textContent = '확인 중…';
    $('#btn-test').disabled = true;

    const ctrl = new AbortController();
    const timer = setTimeout(function () { ctrl.abort(); }, 15000);
    try {
      const headers = {};
      if (key) headers.Authorization = 'Bearer ' + key;
      // OpenRouter는 모델 목록이 공개라, 키가 맞는지는 /key 로 따로 확인합니다.
      let keyNote = '';
      if (/openrouter\.ai/i.test(base)) {
        if (!key) {
          out.className = 'test-result err';
          out.textContent = 'API 키가 비어 있습니다. OpenRouter에서 무료 키를 받아 붙여넣어 주세요.';
          return;
        }
        const kr = await fetch(keyUrl(base), { headers: headers, signal: ctrl.signal });
        if (!kr.ok) throw ApiError('http', 'API 키가 올바르지 않습니다(HTTP ' + kr.status + ').', await safeText(kr), kr.status);
        keyNote = '키 확인됨 · ';
      }
      const res = await fetch(modelsUrl(base), { headers: headers, signal: ctrl.signal });
      if (!res.ok) throw httpError(res.status, await safeText(res));
      const data = await res.json();
      let list = (data.data || data.models || []).map(function (m) {
        return typeof m === 'string' ? m : (m.id || m.name || '');
      }).filter(Boolean);
      const freeList = list.filter(function (id) { return /:free$/.test(id); });
      if (freeList.length) {
        list = freeList.concat(list.filter(function (id) { return !/:free$/.test(id); }));
      }

      out.className = 'test-result ok';
      out.textContent = keyNote + '연결됐습니다' + (list.length ? ' · 모델 ' + list.length + '개' : ' · 모델 목록 없음') +
        (freeList.length ? ' (무료 ' + freeList.length + '종)' : '');
      if (list.length) {
        chips.innerHTML = list.slice(0, 12).map(function (id) {
          return '<button type="button" class="chip" data-model="' + esc(id) + '">' + esc(id) + '</button>';
        }).join('');
      }
    } catch (e) {
      out.className = 'test-result err';
      if (isAbort(e)) {
        out.textContent = '시간 초과 · 주소와 서버 상태를 확인하세요.';
      } else if (e && e.kind === 'http' && e.status === 404) {
        out.className = 'test-result';
        out.textContent = '모델 목록 API가 없습니다. 주소는 정상일 수 있습니다.';
      } else if (e && e.kind === 'network') {
        out.textContent = '연결 실패 · 서버 실행, 주소, CORS 허용을 확인하세요.';
      } else if (e && (e.status === 400 || e.status === 401 || e.status === 403)) {
        out.textContent = e.message + ' 키를 다시 복사해 붙여넣고, 무료 키는 위 안내의 OpenRouter·Google AI Studio에서 받습니다.';
      } else {
        out.textContent = e.message || String(e);
      }
    } finally {
      clearTimeout(timer);
      $('#btn-test').disabled = false;
    }
  }

  /* ---------------------------------------------------- 이벤트 */
  function bindEvents() {
    // 주제
    $('#topic').addEventListener('input', function () {
      S.topic = this.value;
      updateTopicCount();
      saveSettings();
    });
    $('#example-chips').addEventListener('click', function (e) {
      const b = e.target.closest('[data-topic]');
      if (!b) return;
      $('#topic').value = b.dataset.topic;
      S.topic = b.dataset.topic;
      updateTopicCount();
      saveSettings();
      $$('#example-chips .chip').forEach(function (c) { c.classList.toggle('on', c === b); });
    });

    // 라운드
    $('#round-seg').addEventListener('click', function (e) {
      const b = e.target.closest('[data-rounds]');
      if (!b) return;
      S.rounds = Number(b.dataset.rounds);
      renderRounds();
      renderSummary();
      saveSettings();
    });

    // 심사자
    $('#judge-select').addEventListener('change', function () {
      S.judgeId = this.value;
      saveSettings();
    });

    // 참여 AI
    $('#ai-list').addEventListener('change', function (e) {
      const t = e.target;
      const card = t.closest('.ai-card');
      if (!card) return;
      const id = card.dataset.id;
      const a = aiById(id);
      if (!a) return;

      if (t.classList.contains('ai-toggle')) {
        if (!t.checked && enabledAIs().length <= 2) {
          t.checked = true;
          toast('참여 AI는 2명 이상이어야 합니다');
          return;
        }
        if (t.checked && enabledAIs().length >= 10) {
          t.checked = false;
          toast('한 번에 최대 10명까지 참여할 수 있습니다');
          return;
        }
        a.enabled = t.checked;
        renderAIList();
        renderJudgeSelect();
        renderSummary();
        saveSettings();
      }
    });

    $('#ai-list').addEventListener('input', function (e) {
      const t = e.target;
      const card = t.closest('.ai-card');
      if (!card) return;
      const a = aiById(card.dataset.id);
      if (!a) return;
      if (t.classList.contains('ai-name')) {
        a.name = t.value;
        renderJudgeSelect();
      } else if (t.classList.contains('ai-model')) {
        a.model = t.value;
      } else if (t.classList.contains('ai-prompt')) {
        a.prompt = t.value;
      } else if (t.classList.contains('ai-base')) {
        a.baseUrl = t.value;
      }
      saveSettings();
    });

    $('#ai-list').addEventListener('click', function (e) {
      const edit = e.target.closest('[data-edit]');
      if (edit) { openAIModal(edit.dataset.edit); return; }
      const del = e.target.closest('[data-delai]');
      if (del) { deleteCustomAI(del.dataset.delai); return; }
      const more = e.target.closest('.ai-more');
      if (more) {
        const card = more.closest('.ai-card');
        const body = card.querySelector('.ai-body');
        const open = body.hidden;
        body.hidden = !open;
        more.setAttribute('aria-expanded', open ? 'true' : 'false');
        more.classList.toggle('on', open);
      }
    });

    $('.quick-row').addEventListener('click', function (e) {
      const b = e.target.closest('[data-quick]');
      if (!b) return;
      const kind = b.dataset.quick;
      if (kind === 'reset') {
        if (!confirm('기본 10종 목록으로 초기화할까요? 직접 추가한 AI도 모두 삭제되고, 이름·프롬프트·모델 설정이 기본값으로 돌아갑니다.')) return;
        S.ais = defaultAIs();
        S.custom = [];
        S.judgeId = 'chatgpt';
      } else if (kind === 'all') {
        S.ais.forEach(function (a, i) { a.enabled = i < 10; });
        S.custom.forEach(function (a) { a.enabled = false; });
        if (!S.ais.some(function (a) { return a.id === S.judgeId && a.enabled; })) S.judgeId = 'chatgpt';
      } else {
        S.ais.forEach(function (a) { a.enabled = CORE_IDS.indexOf(a.id) !== -1; });
        S.custom.forEach(function (a) { a.enabled = false; });
        S.judgeId = 'chatgpt';
      }
      renderAIList();
      renderJudgeSelect();
      renderSummary();
      saveSettings();
    });

    // 연결 방식
    $('#mode-seg').addEventListener('click', function (e) {
      const b = e.target.closest('[data-mode]');
      if (!b) return;
      S.demo = b.dataset.mode === 'demo';
      renderConnection();
      renderSummary();
      saveSettings();
    });

    $('#preset-chips').addEventListener('click', function (e) {
      const b = e.target.closest('[data-preset]');
      if (!b) return;
      const key = b.dataset.preset;
      const p = CONN_PRESETS[key];
      if (!p) return;
      S.connection.preset = key;
      S.connection.baseUrl = p.base;
      S.connection.apiKey = p.key;
      renderConnection();
      saveSettings();
      if (p.hint) toast(p.hint);
    });

    $('#f-base').addEventListener('input', function () {
      S.connection.baseUrl = this.value;
      S.connection.preset = 'custom';
      $$('#preset-chips .chip').forEach(function (c) { c.classList.toggle('on', c.dataset.preset === 'custom'); });
      updateEndpointHint();
      saveSettings();
    });
    $('#f-key').addEventListener('input', function () {
      S.connection.apiKey = this.value;
      saveSettings();
    });
    $('#f-model').addEventListener('input', function () {
      S.connection.model = this.value;
      saveSettings();
    });
    $('#btn-show-key').addEventListener('click', function () {
      const input = $('#f-key');
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      this.textContent = show ? '숨기기' : '보기';
    });
    $('#btn-test').addEventListener('click', testConnection);
    $('#btn-free-openrouter').addEventListener('click', applyFreeOpenRouter);
    $('#btn-free-gemini').addEventListener('click', applyFreeGemini);

    // 앱(APK, file://)에서는 target=_blank 링크가 열리지 않을 수 있어 외부 브라우저로 넘깁니다.
    document.addEventListener('click', function (e) {
      const a = e.target.closest ? e.target.closest('a[href^="https://"]') : null;
      if (!a) return;
      if (location.protocol !== 'file:') return;
      e.preventDefault();
      location.href = a.href;
    });
    $('#model-list').addEventListener('click', function (e) {
      const b = e.target.closest('[data-model]');
      if (!b) return;
      S.connection.model = b.dataset.model;
      $('#f-model').value = b.dataset.model;
      saveSettings();
      toast('기본 모델: ' + b.dataset.model);
    });

    // 테마/기록
    $('#btn-theme').addEventListener('click', cycleTheme);
    $('#btn-history').addEventListener('click', function () {
      renderHistoryList();
      openSheet('#sheet-history');
    });
    $('#sheet-history-close').addEventListener('click', function () { closeSheet('#sheet-history'); });
    $('#overlay').addEventListener('click', function () {
      if (openSheetId) closeSheet(openSheetId);
    });

    $('#history-list').addEventListener('click', function (e) {
      const del = e.target.closest('[data-del]');
      if (del) {
        e.stopPropagation();
        if (confirm('이 기록을 삭제할까요?')) deleteRecord(del.dataset.del);
        return;
      }
      const item = e.target.closest('.hist-item');
      if (item) openRecord(item.dataset.id);
    });

    $('#sheet-detail-back').addEventListener('click', function () {
      closeSheet('#sheet-detail');
      renderHistoryList();
      openSheet('#sheet-history');
    });
    $('#detail-delete').addEventListener('click', function () {
      if (!detailId) return;
      if (confirm('이 기록을 삭제할까요?')) deleteRecord(detailId);
    });

    $('#detail-body').addEventListener('click', function (e) {
      const b = e.target.closest('[data-detail]');
      if (!b) return;
      if (b.dataset.detail === 'copy') {
        const rec = getHistory().find(function (r) { return r.id === detailId; });
        if (rec) {
          copyText(copyTextOf({
            topic: rec.topic, ais: rec.ais, rounds: rec.rounds, demo: rec.demo,
            proposals: rec.proposals, result: rec.result
          }));
        }
      }
      if (b.dataset.detail === 'rerun') {
        const rec = getHistory().find(function (r) { return r.id === detailId; });
        if (!rec) return;
        $('#topic').value = rec.topic;
        S.topic = rec.topic;
        updateTopicCount();
        closeSheet('#sheet-detail');
        setTimeout(function () {
          if (openSheetId !== '#sheet-history') return;
          closeSheet('#sheet-history');
        }, 50);
      }
    });

    // AI 추가/편집 모달
    $('#btn-add-ai').addEventListener('click', function () { openAIModal(null); });
    $('#modal-ai-close').addEventListener('click', closeAIModal);
    $('#modal-ai-cancel').addEventListener('click', closeAIModal);
    $('#modal-ai-save').addEventListener('click', saveAIModal);
    $('#modal-ai').addEventListener('click', function (e) {
      if (e.target === $('#modal-ai')) closeAIModal();
    });
    $('#new-name').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); saveAIModal(); }
    });

    // 시작 / 토론
    $('#btn-start').addEventListener('click', startDebate);
    $('#btn-stop-top').addEventListener('click', stopDebate);
    $('#btn-back').addEventListener('click', function () {
      if (D && (D.status === 'running' || D.status === 'synthesizing')) {
        if (!confirm('토론을 중지하고 설정으로 돌아갈까요? 지금까지의 내용은 기록에 저장됩니다.')) return;
      }
      backToSetup();
    });

    $('#debate-actions').addEventListener('click', function (e) {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'stop') stopDebate();
      if (act === 'setup') backToSetup();
      if (act === 'copy') copyResult();
      if (act === 'judge') {
        if (!D) return;
        D.stopped = false;
        D.status = 'running';
        D.result = null;
        runSynthesis();
      }
    });

    // 1·2단계 보기 토글
    $('#btn-prop-view').addEventListener('click', function () {
      const box = $('#proposals');
      const on = box.classList.toggle('summary');
      this.textContent = on ? '카드 보기' : '요약 보기';
    });
    $('#btn-crit-view').addEventListener('click', function () {
      const box = $('#critiques');
      const on = box.classList.toggle('compact');
      this.textContent = on ? '펼쳐 보기' : '접어 보기';
    });

    // 개별 접기
    document.addEventListener('click', function (e) {
      const f = e.target.closest('.fold-btn');
      if (!f) return;
      const card = f.closest('.proposal, .crit');
      if (!card) return;
      card.classList.toggle('folded');
    });

    // 결과 복사/공유 (기록 상세 포함)
    document.addEventListener('click', function (e) {
      const b = e.target.closest('[data-res]');
      if (!b) return;
      if (b.dataset.res === 'copy') copyResult();
      if (b.dataset.res === 'share') shareResult();
    });
  }

  /* ---------------------------------------------------- 초기화 */
  function init() {
    applyTheme();
    renderExamples();
    refreshSetup();
    bindEvents();

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () { /* ignore */ });
      });
    }
  }

  if (typeof document !== 'undefined') init();

  /* 단위 테스트(node)에서만 쓰는 내부 노출 — 브라우저·앱 동작에는 영향이 없습니다. */
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      streamChat: streamChat,
      streamOnce: streamOnce,
      canAutoFallback: canAutoFallback,
      fallbackCandidates: fallbackCandidates,
      isChineseModel: isChineseModel,
      FALLBACK_PRIORITY: FALLBACK_PRIORITY,
      FREE_MODEL_LIST: FREE_MODEL_LIST,
      __setFallbackSwitchDelay: function (ms) { fallbackSwitchDelay = ms; },
      __resetGate: resetGate
    };
  }
})();
