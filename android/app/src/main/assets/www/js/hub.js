/* =========================================================
   JARVIS ONE — 자동화 허브 (모바일 우선)
   · GitHub에서 실제로 검증한 안드로이드/PC 자동화 도구
   · 원스톱 레시피: 트리거 → AI 기획 → 도구 탐색 → 실행 → 저장/웹훅
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J = root.J || {};
  var doc = root.document;
  function $(id) { return doc.getElementById(id); }

  var LS_CACHE = 'jarvisOne.automation.v1';
  var LS_RECIPES = 'jarvisOne.recipes.v1';

  /* 검증할 도구 목록 — 모바일 먼저, PC는 보조 */
  var CATALOG = [
    {
      full: 'termux/termux-app', cat: 'mobile', tags: ['터미널', '스크립트', '자동화 기반'],
      risk: 'GitHub 릴리스는 디버그 서명입니다. F-Droid 판을 권장합니다.',
      install: { label: 'F-Droid에서 설치', url: 'https://f-droid.org/packages/com.termux/' },
      cmd: 'pkg update && pkg install python nodejs git', cmdLabel: 'Termux 첫 설정 명령'
    },
    {
      full: 'RikkaApps/Shizuku', cat: 'mobile', tags: ['권한 브리지', 'ADB'],
      risk: 'ADB/루트 권한을 앱에 위임합니다. 신뢰하는 앱에만 연결하세요.',
      install: { label: 'GitHub 릴리스', url: 'https://github.com/RikkaApps/Shizuku/releases' },
      cmd: 'adb shell sh /storage/emulated/0/Android/data/moe.shizuku.privileged.api/start.sh', cmdLabel: 'ADB로 시작'
    },
    {
      full: 'SuperMonster003/AutoJs6', cat: 'mobile', tags: ['화면 자동화', '접근성'],
      risk: '접근성 권한으로 화면을 조작합니다. 출처를 아는 스크립트만 실행하세요.',
      install: { label: 'GitHub 릴리스', url: 'https://github.com/SuperMonster003/AutoJs6/releases' },
      cmd: '', cmdLabel: ''
    },
    {
      full: 'termux/termux-tasker', cat: 'mobile', tags: ['Tasker 연동', '예약 실행'],
      risk: 'Tasker 유료 앱이 필요합니다. Termux 와 함께 설치하세요.',
      install: { label: 'GitHub 릴리스', url: 'https://github.com/termux/termux-tasker/releases' },
      cmd: '', cmdLabel: ''
    },
    {
      full: 'Genymobile/scrcpy', cat: 'mobile', tags: ['폰 화면 제어', 'PC에서'],
      risk: 'PC에서 폰을 제어합니다. USB 디버깅을 켜야 합니다.',
      install: { label: '릴리스 (PC용)', url: 'https://github.com/Genymobile/scrcpy/releases' },
      cmd: 'scrcpy --max-size 1024 --stay-awake', cmdLabel: '실행 명령 (PC)'
    },
    {
      full: 'n8n-io/n8n', cat: 'pc', tags: ['워크플로우', '웹훅', '셀프호스트'],
      risk: '직접 호스팅하면 인증·HTTPS를 꼭 켜세요. 공개 주소에 그대로 두면 위험합니다.',
      install: { label: '문서', url: 'https://docs.n8n.io/hosting/' },
      cmd: 'docker run -it --rm --name n8n -p 5678:5678 -v n8n_data:/home/node/.n8n n8nio/n8n', cmdLabel: 'Docker 실행'
    },
    {
      full: 'activepieces/activepieces', cat: 'pc', tags: ['노코드', 'MCP', 'AI 에이전트'],
      risk: '셀프호스트 시 관리자 계정과 시크릿을 먼저 설정하세요.',
      install: { label: '문서', url: 'https://www.activepieces.com/docs' },
      cmd: 'docker run -d -p 8080:80 -v ~/.activepieces:/root/.activepieces activepieces/activepieces:latest', cmdLabel: 'Docker 실행'
    },
    {
      full: 'openinterpreter/openinterpreter', cat: 'pc', tags: ['코드 실행', 'PC 자동화'],
      risk: '코드를 실제로 실행합니다. 샌드박스·승인 모드로 먼저 쓰세요.',
      install: { label: '릴리스', url: 'https://github.com/openinterpreter/openinterpreter/releases' },
      cmd: 'pip install open-interpreter && interpreter', cmdLabel: '설치·실행'
    },
    {
      full: 'Significant-Gravitas/AutoGPT', cat: 'pc', tags: ['에이전트', '자율 실행'],
      risk: '에이전트가 외부 서비스에 접근합니다. 키 권한을 최소로 두세요.',
      install: { label: '릴리스', url: 'https://github.com/Significant-Gravitas/AutoGPT/releases' },
      cmd: 'git clone https://github.com/Significant-Gravitas/AutoGPT && cd AutoGPT', cmdLabel: '내려받기'
    },
    {
      full: 'browser-use/browser-use', cat: 'pc', tags: ['브라우저 자동화', 'AI'],
      risk: '로그인된 브라우저를 조작하면 계정 작업이 실행될 수 있습니다. 전용 프로필을 쓰세요.',
      install: { label: '문서', url: 'https://docs.browser-use.com/' },
      cmd: 'pip install browser-use && playwright install chromium', cmdLabel: '설치'
    }
  ];

  /* GitHub 확인이 막혔을 때 보여 줄 마지막 확인값 (2026-12-10) */
  var SNAPSHOT = {
    'termux/termux-app': { stars: 66650, forks: 8645, pushed: '2026-11-05', license: 'NOASSERTION', archived: false, lang: 'Java', desc: 'Termux — 안드로이드 터미널 에뮬레이터' },
    'RikkaApps/Shizuku': { stars: 35950, forks: 3930, pushed: '2025-06-18', license: 'Apache-2.0', archived: false, lang: 'Kotlin', desc: 'ADB/루트 권한으로 시스템 API 사용' },
    'SuperMonster003/AutoJs6': { stars: 6764, forks: 1848, pushed: '2026-12-04', license: 'MPL-2.0', archived: false, lang: 'Java', desc: 'Auto.js 6 포크 — 안드로이드 화면 자동화' },
    'termux/termux-tasker': { stars: 1674, forks: 276, pushed: '2026-02-27', license: 'NOASSERTION', archived: false, lang: 'Java', desc: 'Termux + Tasker 연동' },
    'Genymobile/scrcpy': { stars: 156976, forks: 14380, pushed: '2026-12-06', license: 'Apache-2.0', archived: false, lang: 'C', desc: '폰 화면 표시·제어' },
    'n8n-io/n8n': { stars: 213581, forks: 61788, pushed: '2026-12-09', license: 'NOASSERTION', archived: false, lang: 'TypeScript', desc: '워크플로우 자동화 (fair-code)' },
    'activepieces/activepieces': { stars: 25975, forks: 4637, pushed: '2026-12-09', license: 'NOASSERTION', archived: false, lang: 'TypeScript', desc: 'AI 에이전트·MCP·워크플로우' },
    'openinterpreter/openinterpreter': { stars: 69050, forks: 5950, pushed: '2026-12-09', license: 'Apache-2.0', archived: false, lang: 'Python', desc: '코딩 에이전트' },
    'Significant-Gravitas/AutoGPT': { stars: 188388, forks: 45804, pushed: '2026-12-09', license: 'NOASSERTION', archived: false, lang: 'Python', desc: '자율 AI 에이전트' },
    'browser-use/browser-use': { stars: 123132, forks: 13792, pushed: '2026-12-09', license: 'MIT', archived: false, lang: 'Python', desc: 'AI 브라우저 자동화' }
  };

  /* 바로 쓰는 레시피 */
  var RECIPES = [
    { id: 'r-photo', emoji: '📷', name: '사진 → 설명·할 일', trigger: 'share', prompt: '공유한 사진을 읽고, 무엇인지 3줄로 설명한 뒤 해야 할 일 3개로 정리해줘', mode: 'jarvis' },
    { id: 'r-youtube', emoji: '📚', name: '유튜브 링크 → 블로그 글', trigger: 'manual', prompt: '링크나 자료를 조사해서 블로그 글 한 편으로 완성해줘', mode: 'dreamteam' },
    { id: 'r-meeting', emoji: '🗒️', name: '회의 메모 → 할 일', trigger: 'share', prompt: '공유한 메모에서 결정된 것과 할 일만 뽑아 체크리스트로 만들어줘', mode: 'jarvis' },
    { id: 'r-app', emoji: '🛠️', name: '아이디어 → 앱 만들기', trigger: 'manual', prompt: '아이디어를 앱으로 만들어줘', mode: 'talk' }
  ];

  var H = {
    tab: 'mobile',
    trigger: 'manual',
    recipes: [],
    bridge: { type: 'n8n', base: '' },
    running: false,
    tools: { mobile: [], pc: [] },
    verifiedAt: 0
  };
  J.hub = H;

  /* ------------------------------------------------ 저장 */
  function load() {
    try { H.recipes = JSON.parse(root.localStorage.getItem(LS_RECIPES) || '[]') || []; } catch (e) { H.recipes = []; }
    var c = J.readJSON(LS_CACHE, null);
    if (c && c.items) {
      H.tools = { mobile: c.items.filter(function (t) { return t.cat === 'mobile'; }), pc: c.items.filter(function (t) { return t.cat === 'pc'; }) };
      H.verifiedAt = c.at || 0;
    }
    H.bridge = Object.assign(H.bridge, J.ST.settings.bridge || {});
  }
  function saveRecipes() { J.writeJSON(LS_RECIPES, H.recipes); }
  function saveBridge() { J.ST.settings.bridge = H.bridge; J.saveSettings(); }

  /* ------------------------------------------------ GitHub 검증 */
  function fromSnapshot(entry, reason) {
    var s = SNAPSHOT[entry.full] || {};
    var days = s.pushed ? Math.round((Date.now() - new Date(s.pushed).getTime()) / 864e5) : 999;
    var repo = {
      full_name: entry.full, owner: { login: entry.full.split('/')[0] },
      html_url: 'https://github.com/' + entry.full,
      description: s.desc || '', stargazers_count: s.stars || 0, forks_count: s.forks || 0,
      pushed_at: s.pushed || '', license: s.license ? { spdx_id: s.license } : null,
      archived: !!s.archived, open_issues_count: 0, topics: entry.tags || [],
      language: s.lang || '', has_downloads: true
    };
    var v = J.tools.verify(repo);
    return decorate(v, entry, reason, days, s);
  }

  function decorate(v, entry, reason, days, raw) {
    return {
      cat: entry.cat, tags: entry.tags, risk: entry.risk, install: entry.install,
      cmd: entry.cmd, cmdLabel: entry.cmdLabel,
      full: entry.full, name: entry.full, owner: entry.full.split('/')[0],
      url: 'https://github.com/' + entry.full, desc: v.desc || (raw && raw.desc) || '',
      stars: v.stars, forks: v.forks, days: v.days, license: v.license, archived: v.archived,
      official: v.official, score: v.score, checks: v.checks, lang: v.lang || (raw && raw.lang),
      note: reason || '', pushed: raw && raw.pushed ? raw.pushed : ''
    };
  }

  async function verifyAll(force, only) {
    var cached = J.readJSON(LS_CACHE, null);
    if (!force && cached && cached.items && Date.now() - cached.at < 12 * 3600e3) {
      H.tools = { mobile: cached.items.filter(function (t) { return t.cat === 'mobile'; }), pc: cached.items.filter(function (t) { return t.cat === 'pc'; }) };
      H.verifiedAt = cached.at;
      renderTools();
      if (!only || H.tools[only].length) return;
    }
    var list = only ? CATALOG.filter(function (c) { return c.cat === only; }) : CATALOG;
    var out = (only && H.tools[only] ? H.tools[only] : []);
    var limitHit = false;
    for (var i = 0; i < list.length; i++) {
      var entry = list[i];
      if (limitHit) { out.push(fromSnapshot(entry, 'GitHub 한도로 저장된 값 표시')); continue; }
      try {
        var res = await fetch('https://api.github.com/repos/' + entry.full, { headers: { Accept: 'application/vnd.github+json' } });
        if (res.status === 403 || res.status === 429) { limitHit = true; out.push(fromSnapshot(entry, 'GitHub 한도 — 마지막 확인값')); continue; }
        if (!res.ok) { out.push(fromSnapshot(entry, 'GitHub 응답 ' + res.status + ' — 마지막 확인값')); continue; }
        var d = await res.json();
        var v = J.tools.verify(d);
        out.push(decorate(v, entry, '', null, { desc: d.description, lang: d.language, pushed: (d.pushed_at || '').slice(0, 10) }));
      } catch (e) {
        out.push(fromSnapshot(entry, '연결 실패 — 마지막 확인값'));
      }
      await J.sleep(120);
    }
    var merged = (only ? H.tools.mobile.concat(H.tools.pc) : []);
    out.forEach(function (t) {
      merged = merged.filter(function (x) { return x.full !== t.full; });
      merged.push(t);
    });
    H.tools = { mobile: merged.filter(function (t) { return t.cat === 'mobile'; }), pc: merged.filter(function (t) { return t.cat === 'pc'; }) };
    H.verifiedAt = Date.now();
    J.writeJSON(LS_CACHE, { at: H.verifiedAt, items: merged });
    renderTools();
  }
  H.verifyAll = verifyAll;

  /* ------------------------------------------------ 화면 */
  function toolCard(t) {
    var cls = t.score >= 70 ? '' : ' warn';
    var install = t.install ? '<a class="btn primary sm" href="' + t.install.url + '" target="_blank" rel="noopener">' + J.esc(t.install.label) + ' ↗</a>' : '';
    return '<div class="tool-card">' +
      '<div class="tc-head"><div class="grow"><div class="repo">' + J.esc(t.name) + '</div>' +
      '<div class="own">' + (t.official ? '공식 조직 · ' : '') + J.esc(t.lang || '언어 미상') + ' · ' + J.esc(t.license || '라이선스 없음') + (t.pushed ? ' · ' + t.pushed : '') + '</div></div>' +
      '<span class="score' + cls + '">' + t.score + '</span></div>' +
      '<div class="tc-desc">' + J.esc(J.clip(t.desc, 110)) + '</div>' +
      '<div class="tc-checks">' + t.checks.map(function (c) {
        return '<span class="tc-check ' + (c.warn ? 'warn' : c.ok ? 'ok' : '') + '">' + c.k + ' ' + J.esc(String(c.v)) + '</span>';
      }).join('') + '</div>' +
      '<div class="tc-note">⚠️ ' + J.esc(t.risk) + '</div>' +
      (t.note ? '<div class="tc-note">' + J.esc(t.note) + '</div>' : '') +
      '<div class="tc-actions">' + install +
      '<a class="btn ghost sm" href="' + t.url + '" target="_blank" rel="noopener">저장소 ↗</a>' +
      (t.cmd ? '<button class="btn ghost sm" data-cmd="' + J.esc(t.cmd) + '">' + J.esc(t.cmdLabel || '명령 복사') + '</button>' : '') +
      '<button class="btn ghost sm" data-addmod="' + J.esc(t.url) + '" data-addname="' + J.esc(t.name) + '">＋ 모듈</button>' +
      '</div></div>';
  }

  function renderTools() {
    var m = $('hub-tools-mobile');
    var p = $('hub-tools-pc');
    var when = H.verifiedAt ? J.fmtWhen(H.verifiedAt) : '';
    if (m) {
      m.innerHTML = (H.tools.mobile.length ? H.tools.mobile.map(toolCard).join('')
        : '<div class="tools-status">🔎 GitHub에서 확인하는 중…</div>') +
        (when ? '<div class="tc-note center" style="margin-top:10px">마지막 확인 ' + when + ' · 스타·활동·라이선스는 GitHub 공개 정보</div>' : '');
      bindCmds(m);
    }
    if (p) {
      p.innerHTML = (H.tools.pc.length ? H.tools.pc.map(toolCard).join('')
        : '<div class="tools-status">🔎 GitHub에서 확인하는 중…</div>');
      bindCmds(p);
    }
  }

  function bindCmds(scope) {
    scope.querySelectorAll('[data-cmd]').forEach(function (b) {
      b.addEventListener('click', function () { J.copy(b.dataset.cmd); });
    });
    scope.querySelectorAll('[data-addmod]').forEach(function (b) {
      b.addEventListener('click', function () {
        J.modules.addCustom({ type: 'link', name: b.dataset.addname, url: b.dataset.addmod, emoji: '🔗', source: 'github' });
        J.toast('내 모듈에 붙였습니다 — 스튜디오에서 열 수 있어요');
      });
    });
  }

  function renderRecipes() {
    var host = $('hub-recipes');
    if (!host) return;
    host.innerHTML = RECIPES.map(function (r) {
      return '<button class="room" data-recipe="' + r.id + '" style="width:100%;text-align:left">' +
        '<div class="face" style="background:var(--brand-soft);color:var(--brand)">' + r.emoji + '</div>' +
        '<div class="rm"><b>' + J.esc(r.name) + '</b><p>' + (r.trigger === 'share' ? '공유 시트에서 바로' : '한 번 누르면 실행') + '</p></div>' +
        '<span class="go">›</span></button>';
    }).join('');
    host.querySelectorAll('[data-recipe]').forEach(function (b) {
      b.addEventListener('click', function () { startRecipe(b.dataset.recipe); });
    });
  }

  function renderSaved() {
    var host = $('hub-saved');
    if (!host) return;
    if (!H.recipes.length) { host.innerHTML = '<p class="xs muted center" style="padding:14px 0">저장한 레시피가 없습니다. 위에서 하나 만들어 보세요.</p>'; return; }
    host.innerHTML = H.recipes.map(function (r, i) {
      return '<div class="rec"><div class="rico">🧩</div><div class="rt"><b>' + J.esc(r.name) + '</b>' +
        '<p>' + J.esc(J.clip(r.prompt, 70)) + '</p>' +
        '<div class="rmeta"><span class="tag">' + ({ manual: '지금 실행', share: '공유할 때', time: '매일 아침' }[r.trigger] || '수동') + '</span>' +
        (r.webhook ? '<span>웹훅</span>' : '') + '</div></div>' +
        '<button class="btn soft sm" data-run-saved="' + i + '">실행</button>' +
        '<button class="mini-btn" data-del-saved="' + i + '" aria-label="삭제">✕</button></div>';
    }).join('');
    host.querySelectorAll('[data-run-saved]').forEach(function (b) {
      b.addEventListener('click', function () { run(H.recipes[+b.dataset.runSaved]); });
    });
    host.querySelectorAll('[data-del-saved]').forEach(function (b) {
      b.addEventListener('click', function () {
        H.recipes.splice(+b.dataset.delSaved, 1); saveRecipes(); renderSaved();
      });
    });
  }

  function setTab(tab) {
    H.tab = tab;
    doc.querySelectorAll('#hub-tabs [data-hubtab]').forEach(function (b) { b.classList.toggle('on', b.dataset.hubtab === tab); });
    $('hub-mobile').hidden = tab !== 'mobile';
    $('hub-recipe').hidden = tab !== 'recipe';
    $('hub-pc').hidden = tab !== 'pc';
  }
  H.setTab = setTab;

  /* ------------------------------------------------ 레시피 실행 */
  function startRecipe(id) {
    var r = RECIPES.filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    setTab('recipe');
    $('hub-prompt').value = r.prompt;
    H.trigger = r.trigger;
    doc.querySelectorAll('#hub-trigger [data-trigger]').forEach(function (b) { b.classList.toggle('on', b.dataset.trigger === r.trigger); });
    if (r.mode === 'dreamteam' || r.mode === 'talk') {
      // 글·앱은 전용 화면이 더 잘한다
      if (r.mode === 'dreamteam') { J.app.go('dreamteam'); $('dt-topic').value = r.prompt; J.dreamteam.start(r.prompt, {}); }
      else { J.app.go('talk'); J.talk.start(r.prompt, { build: true }); }
      return;
    }
    J.toast('할 일을 확인하고 ▶ 자동 실행을 누르세요');
  }

  function logStep(html) {
    var host = $('hub-log');
    if (!host) return null;
    var el = doc.createElement('div');
    el.className = 'card';
    el.style.marginTop = '10px';
    el.innerHTML = html;
    host.appendChild(el);
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return el;
  }

  async function run(recipe) {
    recipe = recipe || {
      name: '레시피',
      trigger: H.trigger,
      prompt: ($('hub-prompt').value || '').trim(),
      tools: $('hub-use-tools').checked,
      save: $('hub-save').checked,
      webhook: $('hub-webhook-on').checked ? ($('hub-webhook').value || '').trim() : ''
    };
    if (H.running) { J.toast('이미 실행 중입니다'); return; }
    if (!recipe.prompt) { J.toast('할 일을 적어 주세요'); return; }
    if (!J.ai.ready()) {
      var host0 = $('hub-log');
      host0.innerHTML = '<div class="wrap" style="padding:0">' + J.nokeyCard() + '</div>';
      J.bindNokeyCard(host0, { onTrial: function () { run(recipe); } });
      H.running = false;
      return;
    }
    H.running = true;
    $('hub-log').innerHTML = '';
    var log = logStep('<div class="tools-status">① AI가 계획을 세우는 중…</div>');
    var intent = J.intent.parse(recipe.prompt);
    try {
      var plan = await J.ai.ask({
        kind: 'jarvis',
        messages: [
          { role: 'system', content: '당신은 자동화 기획자입니다. 사용자의 요청을 3단계 실행 계획으로 바꿉니다. 도구가 필요하면 무엇인지 한 줄로 적습니다. 200자 안.' },
          { role: 'user', content: recipe.prompt }
        ],
        target: (J.parts ? J.parts.target('hub') : J.defaultTarget('fast')), maxTokens: 400
      });
      log.innerHTML = '<div class="tools-head"><span class="em">🧭</span><span>1. 계획</span></div><div class="bubble" style="display:block;margin-top:8px">' + J.md(plan) + '</div>';

      var picked = null;
      if (recipe.tools) {
        var tl = logStep('<div class="tools-status">② GitHub에서 필요한 도구를 찾는 중…</div>');
        var tmp = doc.createElement('div');
        var list = await J.tools.discover(intent, tmp, {});
        picked = list && list[0];
        tl.innerHTML = '<div class="tools-head"><span class="em">🔎</span><span>2. GitHub 도구 검증</span></div>' + tmp.innerHTML;
        bindCmds(tl);
      }

      var exec = logStep('<div class="tools-status">③ 실행 중…</div>');
      var result = await J.ai.ask({
        kind: 'jarvis',
        messages: [
          { role: 'system', content: '당신은 자동화 실행자입니다. 요청을 실제로 처리해 결과만 한국어로 정리합니다. 할 수 없는 일은 할 수 없다고 밝힙니다.' + (picked ? '\n참고 도구: ' + picked.name + ' (스타 ' + picked.stars + ', ' + (picked.license || '라이선스 없음') + ')' : '') },
          { role: 'user', content: recipe.prompt + '\n\n[계획]\n' + plan }
        ],
        target: (J.parts ? J.parts.target('hub') : J.defaultTarget('fast')), maxTokens: 1600
      });
      exec.innerHTML = '<div class="tools-head"><span class="em">⚡</span><span>3. 실행 결과</span></div><div class="bubble" style="display:block;margin-top:8px">' + J.md(result) + '</div>' +
        '<div class="row wrap mt12"><button class="btn primary sm" id="hr-copy">복사</button><button class="btn ghost sm" id="hr-save">.md 저장</button><button class="btn ghost sm" id="hr-again">다시 실행</button></div>';
      exec.querySelector('#hr-copy').addEventListener('click', function () { J.copy(result); });
      exec.querySelector('#hr-save').addEventListener('click', function () { J.download('recipe-' + Date.now() + '.md', result, 'text/markdown'); });
      exec.querySelector('#hr-again').addEventListener('click', function () { run(recipe); });

      if (recipe.save !== false) {
        var hubId = J.uid('hub');
        J.addRecord('talk', { id: hubId, refId: hubId, title: '🧩 ' + J.clip(recipe.prompt, 40), summary: result, at: Date.now() });
        /* 🧠 두뇌에도 자동 연결 (v1.4.0) */
        try {
          if (J.brain && J.brain.push) {
            J.brain.push({ key: 'hub:' + hubId, type: 'recipe', title: '🧩 ' + J.clip(recipe.prompt, 40), body: '**할 일** ' + recipe.prompt + '\n\n**계획**\n' + plan + '\n\n**결과**\n' + result });
          }
        } catch (eHook) {}
      }

      if (recipe.webhook) {
        /* ZeroClaw 승인 게이트 (v1.5.0) — 밖으로 나가는 전송은 먼저 확인합니다 */
        if (J.hermes && J.hermes.askApproval) {
          var ap = await J.hermes.askApproval({
            action: 'webhook',
            what: '자동화 결과 전송 — ' + J.clip(recipe.prompt, 60),
            where: recipe.webhook,
            impact: '요청·계획·결과가 이 주소로 전송됩니다 (결과 ' + J.plain(result).length + '자)'
          });
          if (!ap.approved) {
            logStep('<div class="tools-head"><span class="em">🛡️</span><span>4. 웹훅 전송</span></div>' +
              '<div class="tools-status">승인하지 않아 전송을 건너뛰었습니다. 영수증에 기록했습니다.</div>');
            J.toast('웹훅 전송을 건너뛰었습니다');
            return;
          }
        }
        var wl = logStep('<div class="tools-status">④ 웹훅으로 보내는 중…</div>');
        try {
          var res = await fetch(recipe.webhook, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ source: 'jarvis-one', recipe: recipe.prompt, plan: plan, result: result, at: new Date().toISOString() })
          });
          wl.innerHTML = '<div class="tools-head"><span class="em">📮</span><span>4. 웹훅 전송</span></div>' +
            '<div class="tools-status">' + (res.ok ? '✅ 전송 완료 (HTTP ' + res.status + ')' : '⚠️ 서버가 ' + res.status + ' 로 응답했습니다') + '</div>';
        } catch (e) {
          wl.innerHTML = '<div class="tools-head"><span class="em">📮</span><span>4. 웹훅 전송</span></div>' +
            '<div class="tools-status">⚠️ 전송하지 못했습니다. 서버가 CORS를 허용하는지, 주소가 맞는지 확인해 주세요.</div>' +
            '<div class="tc-note">' + J.esc(String(e && e.message || e)) + '</div>';
        }
      }
      J.toast('레시피 완료');
    } catch (e) {
      logStep('<div class="tools-status">⚠️ ' + J.esc(J.aiFriendly(e)) + '</div>');
    } finally {
      H.running = false;
    }
  }
  H.run = run;

  function saveRecipe() {
    var p = ($('hub-prompt').value || '').trim();
    if (!p) { J.toast('할 일을 적어 주세요'); return; }
    H.recipes.unshift({
      id: J.uid('rc'),
      name: J.clip(p, 30),
      trigger: H.trigger,
      prompt: p,
      tools: $('hub-use-tools').checked,
      webhook: $('hub-webhook-on').checked ? ($('hub-webhook').value || '').trim() : '',
      at: Date.now()
    });
    saveRecipes();
    renderSaved();
    J.toast('레시피를 저장했습니다');
  }
  H.saveRecipe = saveRecipe;

  /* 공유로 들어온 내용 → 레시피로 실행할지 물어보기 */
  H.offerShare = function (obj) {
    var shareRecipes = H.recipes.filter(function (r) { return r.trigger === 'share'; });
    if (!shareRecipes.length) return false;
    J.sheet({
      title: '공유한 내용으로 실행',
      body: '<p class="small muted" style="margin-bottom:10px">저장해 둔 자동화가 있습니다. 바로 실행할까요?</p>' +
        shareRecipes.map(function (r, i) {
          return '<button class="set-row" style="width:100%;text-align:left;border-top:1px solid var(--line)" data-share-run="' + i + '">' +
            '<div class="si">🧩</div><div class="stx"><b>' + J.esc(r.name) + '</b><span>' + J.esc(J.clip(r.prompt, 50)) + '</span></div><span class="go">›</span></button>';
        }).join('') +
        '<button class="btn ghost block mt12" id="share-just">그냥 스튜디오에 넣기</button>',
      onMount: function (sheet) {
        sheet.querySelectorAll('[data-share-run]').forEach(function (b) {
          b.addEventListener('click', function () {
            var r = shareRecipes[+b.dataset.shareRun];
            J.closeSheet();
            J.app.go('hub');
            setTab('recipe');
            run(Object.assign({}, r, { prompt: r.prompt + (obj && obj.text ? '\n\n[공유한 내용]\n' + obj.text : '') }));
          });
        });
        sheet.querySelector('#share-just').addEventListener('click', J.closeSheet);
      }
    });
    return true;
  };

  /* ------------------------------------------------ 초기화 */
  H.init = function () {
    load();
    renderRecipes();
    renderSaved();
    setTab('mobile');
    doc.querySelectorAll('#hub-tabs [data-hubtab]').forEach(function (b) {
      b.addEventListener('click', function () { setTab(b.dataset.hubtab); if (b.dataset.hubtab === 'pc' && !H.tools.pc.length) verifyAll(false, 'pc'); });
    });
    doc.querySelectorAll('#hub-trigger [data-trigger]').forEach(function (b) {
      b.addEventListener('click', function () {
        H.trigger = b.dataset.trigger;
        doc.querySelectorAll('#hub-trigger [data-trigger]').forEach(function (x) { x.classList.toggle('on', x === b); });
      });
    });
    $('hub-run').addEventListener('click', function () { run(null); });
    $('hub-add-prompt').addEventListener('click', function () { J.modules.addSheet('prompt'); });
    $('hub-add-link').addEventListener('click', function () { J.modules.addSheet('link'); });
    $('hub-manage').addEventListener('click', function () { J.modules.sheet(); });
    $('hub-save') && $('hub-save').addEventListener('change', function () {});
    $('hub-bridge-save').addEventListener('click', function () {
      H.bridge.type = $('hub-bridge-type').value;
      H.bridge.base = ($('hub-bridge-base').value || '').trim();
      saveBridge();
      J.toast(H.bridge.base ? '브리지 주소를 저장했습니다' : '주소를 비웠습니다');
    });
    $('hub-bridge-test').addEventListener('click', async function () {
      var base = ($('hub-bridge-base').value || '').trim();
      if (!base) { J.toast('주소를 먼저 넣어 주세요'); return; }
      var b = this; var old = b.textContent; b.textContent = '확인 중…';
      try {
        var res = await fetch(base, { method: 'GET' });
        J.toast('응답 ' + res.status + ' — 연결되었습니다');
      } catch (e) {
        J.toast('연결하지 못했습니다 — 주소·CORS·같은 Wi-Fi 여부를 확인하세요');
      } finally { b.textContent = old; }
    });
    $('hub-bridge-type').value = H.bridge.type || 'n8n';
    $('hub-bridge-base').value = H.bridge.base || '';

    renderTools();
    verifyAll(false, 'mobile');
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = H;
})(typeof window !== 'undefined' ? window : globalThis);
