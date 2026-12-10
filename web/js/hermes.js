/* =========================================================
   알파 에이전트 — 🧠 알파 자율 엔진 (Hermes Lite · 모바일)  v1.6.0
   · 자율 실행 파이프라인: 의도·계획 → 실행 → 자가 디버깅 체크 → 자가 수정 → 스킬 학습
   · ZeroClaw 승인 게이트(무엇을·어디에·영향) + 툴 영수증
   · gbrain + mem0: 노트에서 핵심 사실 자동 추출·갱신, [[위키링크]]·출처 인용
   · 🩺 자가 진단 · 다음 업데이트 제안 (사용자 컨펌 후 진행)
   · OpenClaw 4층(게이트웨이·채널·노드·스킬) 상태 + 텔레그램 봇 토큰 연결 준비

   참고한 설계(코드 복사 없음, 구조·개념만):
   NousResearch/hermes-agent(자가 학습 루프) · mem0ai/mem0(핵심 팩트 레이어) ·
   garrytan/gbrain(마크다운 두뇌) · zeroclaw-labs/zeroclaw(승인 게이트) ·
   openclaw/openclaw(게이트웨이·채널·노드·스킬 4층)
   모든 데이터는 이 기기(localStorage)에만 저장됩니다.
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J = root.J || {};
  var doc = root.document;
  function $(id) { return doc && doc.getElementById(id); }

  var LS_H = 'jarvisOne.hermes.v1';
  var LS_F = 'jarvisOne.facts.v1';
  var MAX_RUNS = 20;
  var MAX_RECEIPTS = 60;
  var MAX_SKILLS = 40;

  /* 오케스트레이터와 노드(봇 팀) — 모바일 라이트판은 한 번의 호출을 역할로 나눠 씁니다 */
  var BOTS = {
    orca:    { name: 'Orca', emoji: '🐋', role: '계획·분배·총괄' },
    gemini:  { name: '제미나이', emoji: '✨', role: '조사·자료' },
    groq:    { name: 'Groq', emoji: '⚡', role: '초고속 초안' },
    sambanova: { name: 'SambaNova', emoji: '🌊', role: '대체 추론' },
    claude:  { name: '클로드', emoji: '✳️', role: '작성·정리' },
    chatgpt: { name: '챗GPT', emoji: '🤖', role: '검수·반박' },
    local:   { name: '내 서버', emoji: '🖥️', role: '실행·자동화' }
  };
  J.HERMES_BOTS = BOTS;

  var H = {
    data: null,
    view: 'run',
    active: null,
    busy: false,
    abort: null,
    notice: ''
  };
  J.hermes = H;

  /* =====================================================
     1) 저장
     ===================================================== */
  function defaults() {
    return {
      ver: 1,
      skills: [],
      runs: [],
      receipts: [],
      gateway: { telegram: { token: '', chatId: '', enabled: false, checkedAt: 0, me: '', lastError: '' } },
      diag: { at: 0, items: [], done: {} },
      settings: { maxFixes: 2, autoSkill: true }
    };
  }
  function load() {
    var d = J.readJSON(LS_H, null);
    var base = defaults();
    if (d && typeof d === 'object') {
      base.skills = Array.isArray(d.skills) ? d.skills : [];
      base.runs = Array.isArray(d.runs) ? d.runs : [];
      base.receipts = Array.isArray(d.receipts) ? d.receipts : [];
      if (d.gateway && d.gateway.telegram) base.gateway.telegram = Object.assign(base.gateway.telegram, d.gateway.telegram);
      if (d.diag && typeof d.diag === 'object') base.diag = Object.assign(base.diag, d.diag);
      if (d.settings && typeof d.settings === 'object') base.settings = Object.assign(base.settings, d.settings);
    }
    H.data = base;
    return H.data;
  }
  function save() {
    if (!H.data) load();
    if (H.data.runs.length > MAX_RUNS) H.data.runs = H.data.runs.slice(0, MAX_RUNS);
    if (H.data.receipts.length > MAX_RECEIPTS) H.data.receipts = H.data.receipts.slice(0, MAX_RECEIPTS);
    if (H.data.skills.length > MAX_SKILLS) {
      H.data.skills = H.data.skills.slice().sort(function (a, b) { return (b.lastUsedAt || b.updatedAt || 0) - (a.lastUsedAt || a.updatedAt || 0); }).slice(0, MAX_SKILLS);
    }
    var ok = J.writeJSON(LS_H, H.data);
    return ok;
  }
  H.load = load;
  H.save = save;
  H.state = function () { return state(); };
  function state() { if (!H.data) load(); return H.data; }

  /* =====================================================
     2) 글자 도구
     ===================================================== */
  var STOP = { '그리고': 1, '하지만': 1, '그래서': 1, '합니다': 1, '했습니다': 1, '해줘': 1, '해주세요': 1, '주세요': 1, '좀': 1, '제발': 1, 'the': 1, 'and': 1, 'for': 1, 'with': 1, 'this': 1, 'that': 1, 'you': 1, '내': 1, '나': 1, '너': 1, '좀': 1, '것': 1, '수': 1, '때': 1, '등': 1, '및': 1, '더': 1, '또': 1, '다': 1, '요': 1, '을': 1, '를': 1, '이': 1, '가': 1, '은': 1, '는': 1, '에': 1, '의': 1, '로': 1, '와': 1, '과': 1 };
  var PARTICLES = ['에서는', '에게서', '으로는', '이라는', '으로', '에서', '에게', '부터', '까지', '보다', '처럼', '라고', '하고', '하며', '하는', '되면', '지만', '이나', '라도', '만큼', '은', '는', '이', '가', '을', '를', '의', '에', '도', '만', '와', '과', '로', '요', '다', '지'];
  function stem(t) {
    for (var i = 0; i < PARTICLES.length; i++) {
      var p = PARTICLES[i];
      if (t.length > p.length + 1 && t.slice(-p.length) === p) return t.slice(0, -p.length);
    }
    return t;
  }
  function terms(text, limit) {
    var raw = String(text || '').toLowerCase().split(/[^0-9a-z가-힣ㄱ-ㅎㅏ-ㅣ]+/);
    var out = [], seen = {};
    raw.forEach(function (t) {
      if (!t || t.length < 2 || STOP[t]) return;
      [t, stem(t)].forEach(function (x) {
        if (!x || x.length < 2 || STOP[x] || seen[x]) return;
        seen[x] = 1; out.push(x);
      });
    });
    return out.slice(0, limit || 16);
  }
  function plain(s) {
    return String(s || '').replace(/```[\s\S]*?```/g, ' ').replace(/[#*`>_~|]/g, ' ').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim();
  }
  function clip(s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '…' : s; }
  function lines(s) { return String(s || '').split(/\r?\n/); }

  /* =====================================================
     3) 계획 — 의도 분류 · 단계 · 위험 감지
     ===================================================== */
  var KIND = {
    research: { label: '조사·정리', exec: '자료를 찾아 근거와 함께 정리', lead: 'gemini' },
    write:    { label: '작성',      exec: '요청한 글을 처음부터 끝까지 작성', lead: 'claude' },
    plan:     { label: '계획·일정', exec: '일정·순서·할 일로 나눠 실행 계획 만들기', lead: 'claude' },
    app:      { label: '만들기',    exec: '동작하는 결과물(화면·코드·문서)로 만들기', lead: 'claude' },
    action:   { label: '실행·전송', exec: '요청한 동작을 실제로 수행', lead: 'local' },
    general:  { label: '답·처리',   exec: '요청에 바로 쓸 수 있는 답 만들기', lead: 'gemini' }
  };
  var RE_KIND = [
    ['action', /(보내|전송|발송|삭제|지워|설치|결제|예약|취소|변경|게시|업로드|텔레그램|메일|문자|sns|공유해)/i],
    ['app', /(앱|어플|게임|웹사이트|웹페이지|코드|프로그램|만들|제작|구현)/i],
    ['plan', /(일정|계획|스케줄|루틴|여행|2박|1박|동선|순서|타임라인)/i],
    ['write', /(글|원고|초안|보고서|블로그|대본|카드뉴스|이메일|문장|작성|써줘|정리해)/i],
    ['research', /(조사|리서치|찾아|알아봐|비교|분석|요약|근거|시세|가격|뉴스)/i]
  ];
  function classify(request) {
    var t = String(request || '');
    for (var i = 0; i < RE_KIND.length; i++) {
      if (RE_KIND[i][1].test(t)) return RE_KIND[i][0];
    }
    return 'general';
  }
  H.classify = classify;

  var RISK = [
    { type: 'external', re: /(텔레그램|메일|이메일|문자|sns|공유|전송|보내|발송|게시|업로드)/i, target: '외부 채널', impact: '이 기기 밖으로 내용이 전송됩니다' },
    { type: 'delete', re: /(삭제|지워|비우|초기화)/i, target: '기록·파일', impact: '되돌릴 수 없게 지워질 수 있습니다' },
    { type: 'settings', re: /(설정|권한|토큰|열쇠|비밀번호|계정)/i, target: '앱 설정', impact: '앱 설정·연결이 바뀝니다' },
    { type: 'money', re: /(결제|구매|주문|입금|송금|예약|결제해)/i, target: '결제·예약', impact: '돈이 나가거나 예약이 확정됩니다' },
    { type: 'install', re: /(설치|apk)/i, target: '기기', impact: '기기에 프로그램이 설치됩니다' }
  ];
  /* 되돌리기 어려운 '동작'이 실제로 요청된 경우에만 승인 카드를 띄웁니다.
     "텔레그램 토큰 넣는 법 알려줘" 같은 질문에는 카드가 뜨지 않습니다. */
  var ACTION_VERB = /(보내|전송|발송|삭제|지워|설치|결제|구매|주문|예약|취소|변경|바꿔|게시|업로드|공유해|초기화|비우|송금|입금|전송해|보내줘|삭제해)/;
  function risksOf(request) {
    var t = String(request || '');
    var out = [];
    if (!ACTION_VERB.test(t)) return out;
    RISK.forEach(function (r) { if (r.re.test(t)) out.push({ type: r.type, target: r.target, impact: r.impact }); });
    return out;
  }
  H.risksOf = risksOf;

  H.plan = function (request) {
    var t = String(request || '').trim();
    var kind = classify(t);
    var info = KIND[kind] || KIND.general;
    var kws = terms(t, 8);
    var risks = risksOf(t);
    var steps = [
      { id: 'intent', label: '의도 · 계획', bot: 'orca', detail: info.label + ' · ' + (risks.length ? '위험 동작 ' + risks.length + '건은 승인 후 진행' : '외부 동작 없음') },
      { id: 'exec', label: '실행 · ' + info.exec, bot: info.lead, detail: '노드(' + BOTS[info.lead].name + ')가 맡습니다' },
      { id: 'debug', label: '자기 검증 (오류 · 누락 · 모순)', bot: 'chatgpt', detail: '요청 반영 · 형식 · 오류 · 근거를 스스로 확인' },
      { id: 'fix', label: '자가 수정 후 재검증', bot: 'orca', detail: '미흡하면 최대 ' + (state().settings.maxFixes || 2) + '회 고쳐 씁니다' }
    ];
    if (risks.some(function (r) { return r.type === 'external'; })) {
      steps.push({ id: 'send', label: '외부 전송 (승인 후)', bot: 'local', detail: '연결된 채널로 결과를 보냅니다 · 채널이 없으면 보내지 않고 알려 줍니다' });
    }
    steps.push({ id: 'learn', label: '스킬 학습 저장', bot: 'orca', detail: '통과한 해결 패턴을 📚 학습된 스킬에 저장' });
    return {
      goal: '「' + clip(t, 60) + '」 — ' + info.label,
      kind: kind,
      kindLabel: info.label,
      keywords: kws,
      risks: risks,
      steps: steps
    };
  };

  /* =====================================================
     4) 스킬 보관함
     ===================================================== */
  function skillScore(skill, request) {
    var kws = terms(request, 16);
    if (!kws.length) return 0;
    var trig = (skill.trigger || []).map(function (t) { return String(t).toLowerCase(); });
    var hits = 0;
    trig.forEach(function (t) { if (kws.indexOf(t) !== -1) hits++; });
    var kindBonus = skill.kind && skill.kind === classify(request) ? 1 : 0;
    return hits * 2 + kindBonus;
  }
  H.matchSkill = function (request) {
    var st = state();
    var best = null, bestScore = 0;
    st.skills.forEach(function (s) {
      var sc = skillScore(s, request);
      if (sc > bestScore) { best = s; bestScore = sc; }
    });
    if (!best || bestScore < 3) return null;
    best.score = bestScore;
    return best;
  };

  function saveSkill(run, plan, answer) {
    var st = state();
    if (!st.settings.autoSkill) return null;
    var existing = run.skillId ? st.skills.filter(function (s) { return s.id === run.skillId; })[0] : null;
    if (existing) {
      /* 사용 횟수는 재사용 시작(H.touchSkill)에서 셉니다 — 여기서 또 올리면 두 번 세집니다 */
      existing.success = (existing.success || 0) + 1;
      existing.lastUsedAt = Date.now();
      existing.updatedAt = Date.now();
      existing.answerBrief = clip(plain(answer), 700);
      existing.steps = plan.steps.map(function (s) { return s.label; });
      save();
      return existing;
    }
    var name = clip(plain(run.request).replace(/^\[[^\]]*\]\s*/, ''), 34);
    var s = {
      id: J.uid('sk'),
      name: name || '새 스킬',
      kind: plan.kind,
      kindLabel: plan.kindLabel,
      trigger: (plan.keywords || []).slice(0, 8),
      steps: plan.steps.map(function (x) { return x.label; }),
      answerBrief: clip(plain(answer), 700),
      uses: 1,
      success: 1,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      lastUsedAt: Date.now(),
      origin: run.id
    };
    st.skills.unshift(s);
    save();
    return s;
  }
  H.saveSkill = saveSkill;
  H.skillScore = skillScore;
  H.skills = function () { return state().skills.slice(); };
  H.touchSkill = function (skill) {
    if (!skill) return;
    skill.uses = (skill.uses || 0) + 1;
    skill.lastUsedAt = Date.now();
    save();
  };
  H.deleteSkill = function (id) {
    var st = state();
    var s = st.skills.filter(function (x) { return x.id === id; })[0];
    if (!s) return false;
    st.skills = st.skills.filter(function (x) { return x.id !== id; });
    save();
    return true;
  };
  H.clearSkills = function () {
    state().skills = [];
    save();
  };

  /* =====================================================
     5) 자가 디버깅 체크
     ===================================================== */
  var BAD = /(undefined|NaN|\[object Object\]|stack trace|SyntaxError|TypeError|오류가 발생|불러오지 못했|처리하지 못했|as an AI|I cannot|죄송하지만)/i;
  function dupLines(text) {
    var seen = {}, dups = 0;
    plain(text).split(/[.!?。]\s*/).forEach(function (s) {
      var k = s.trim().toLowerCase();
      if (k.length < 20) return;
      if (seen[k]) dups++;
      seen[k] = 1;
    });
    return dups;
  }
  function wantsList(request) {
    return /(목록|리스트|단계|순서|일정|체크리스트|할 일|항목|비교|나눠|표로|3가지|세 가지|여러)/.test(String(request || ''));
  }
  function countListLines(answer) {
    var n = 0;
    lines(answer).forEach(function (l) {
      if (/^\s*([-*•]|\d+[.)]|[①-⑩]|[가-힣][.)])\s*\S/.test(l)) n++;
    });
    return n;
  }

  /* 채널·동작 낱말은 '내용 반영'에서 빼고 본문 핵심어만 봅니다 */
  var DELIVERY = { '텔레그램': 1, '전송': 1, '보내': 1, '보내줘': 1, '메일': 1, '이메일': 1, '문자': 1, '발송': 1, '게시': 1, '업로드': 1, '공유': 1, '삭제': 1, '지워': 1, '설치': 1, '결제': 1, '예약': 1, '취소': 1, '변경': 1 };
  H.checks = function (request, answer, ctx) {
    ctx = ctx || {};
    var text = String(answer || '');
    var pl = plain(text);
    var kws = terms(request, 12).filter(function (k) { return !DELIVERY[k]; });
    var out = [];
    function add(id, label, ok, detail, critical) {
      out.push({ id: id, label: label, ok: !!ok, detail: detail || '', critical: critical !== false });
    }
    /* ① 비어 있음 */
    add('empty', '응답 내용', pl.length >= 30, pl.length ? pl.length + '자' : '빈 응답', true);
    /* ② 요청 반영 */
    var hits = kws.filter(function (k) { return pl.toLowerCase().indexOf(k) !== -1; });
    var need = kws.length <= 3 ? 1 : Math.min(2, Math.ceil(kws.length * 0.25));
    add('keywords', '요청 반영', kws.length === 0 || hits.length >= need,
      kws.length ? (hits.length + '/' + kws.length + ' 핵심어: ' + hits.slice(0, 4).join(' · ')) : '핵심어 없음', true);
    /* ③ 오류·깨진 값 */
    var bad = (text.match(BAD) || [])[0] || '';
    add('error', '오류·깨진 값', !bad, bad ? '「' + bad + '」 발견' : '이상 없음', true);
    /* ④ 형식 — 목록을 요청했으면 목록이어야 */
    if (wantsList(request)) {
      var n = countListLines(text);
      add('format', '요청한 형식(목록)', n >= 2, n + '개 항목', true);
    } else {
      add('format', '요청한 형식', pl.length >= 20, '문단 응답', false);
    }
    /* ⑤ 모순·반복 */
    var dups = dupLines(text);
    add('dup', '모순·중복', dups === 0, dups ? '같은 문장 ' + dups + '회 반복' : '중복 없음', false);
    /* ⑥ 근거 — 두뇌에 관련 노트가 있을 때만 */
    var notes = ctx.notes || [];
    var rel = notes.filter(function (n) {
      var hay = (n.title + ' ' + (n.body || '')).toLowerCase();
      return kws.some(function (k) { return hay.indexOf(k) !== -1; });
    }).slice(0, 3);
    if (notes.length) {
      var cited = rel.filter(function (n) { return pl.indexOf(n.title) !== -1 || text.indexOf('[[' + n.title + ']]') !== -1; });
      add('source', '출처·근거', rel.length === 0 || cited.length > 0,
        rel.length === 0 ? '관련 노트 없음' : (cited.length ? '근거 ' + cited.length + '개 인용' : '관련 노트 ' + rel.length + '개를 인용하지 않음'), false);
    }
    /* ⑦ 분량 — 긴 요청이면 충실하게 */
    if (String(request || '').length > 40) {
      add('depth', '분량·충실도', pl.length >= 120, pl.length + '자', false);
    }
    var fail = out.filter(function (c) { return c.critical && !c.ok; });
    var okN = out.filter(function (c) { return c.ok; }).length;
    return { checks: out, pass: fail.length === 0, fail: fail, score: Math.round(okN / out.length * 100) };
  };

  function repairIssues(res) {
    return (res.fail || []).map(function (c) { return c.label + ' — ' + c.detail; });
  }

  /* =====================================================
     6) 승인 게이트 · 툴 영수증
     ===================================================== */
  var pending = {};

  function receipt(entry) {
    var st = state();
    var r = Object.assign({
      id: J.uid('rc'), at: Date.now(), action: 'unknown', what: '', where: '', impact: '',
      status: 'done', detail: ''
    }, entry || {});
    st.receipts = [r].concat(st.receipts || []).slice(0, MAX_RECEIPTS);
    save();
    return r;
  }
  H.receipt = receipt;
  H.receipts = function () { return (state().receipts || []).slice(); };

  function gateRow(k, v) {
    return '<div class="hm-gate-row"><span class="k">' + J.esc(k) + '</span><span class="v">' + J.esc(v || '—') + '</span></div>';
  }

  /* 실행 전 승인 카드 — J.hermes.gate({action, what, where, impact, detail}) → Promise<{approved, receipt}> */
  H.askApproval = function (spec) {
    spec = Object.assign({ action: 'action', what: '', where: '', impact: '', detail: '' }, spec || {});
    return new Promise(function (resolve) {
      var id = J.uid('ap');
      var rec = {
        action: spec.action, what: clip(spec.what, 140), where: clip(spec.where, 120), impact: clip(spec.impact, 160), status: 'pending'
      };
      pending[id] = { spec: spec, resolve: resolve, rec: rec, at: Date.now() };
      if (!doc) return;   /* Node 단위 테스트에서는 H.resolveApproval 로 답합니다 */
      var sheet = J.sheet({
        title: '🛡️ 실행 전 승인',
        body:
          '<p class="small" style="line-height:1.7;margin-bottom:10px">이 동작은 <b>되돌리기 어렵거나 기기 밖으로 나갑니다.</b> 무엇을 · 어디에 · 어떤 영향인지 확인해 주세요.</p>' +
          '<div class="hm-gate">' +
            gateRow('무엇을', spec.what) +
            gateRow('어디에', spec.where) +
            gateRow('영향', spec.impact) +
          '</div>' +
          (spec.detail ? '<p class="xs muted" style="margin-top:8px">' + J.esc(spec.detail) + '</p>' : '') +
          '<div class="row mt16" style="gap:8px">' +
            '<button class="btn primary grow" id="hm-ap-yes">승인하고 실행</button>' +
            '<button class="btn ghost grow" id="hm-ap-no">취소</button>' +
          '</div>' +
          '<p class="xs muted center" style="margin-top:8px">승인·취소 모두 영수증에 남습니다</p>',
        onMount: function (el) {
          el.querySelector('#hm-ap-yes').addEventListener('click', function () { H.resolveApproval(id, true); });
          el.querySelector('#hm-ap-no').addEventListener('click', function () { H.resolveApproval(id, false, '사용자가 취소'); });
        }
      });
      /* 창을 닫거나 뒤로 가기로 사라지면 취소로 처리합니다 */
      var timer = setInterval(function () {
        if (!pending[id]) { clearInterval(timer); return; }
        if (!sheet || !sheet.isConnected) { clearInterval(timer); H.resolveApproval(id, false, '창을 닫아 취소'); }
      }, 400);
    });
  };

  H.resolveApproval = function (id, ok, note) {
    var p = pending[id];
    if (!p) return false;
    delete pending[id];
    var rec = receipt({
      action: p.spec.action, what: p.spec.what, where: p.spec.where, impact: p.spec.impact,
      status: ok ? 'approved' : 'cancelled', detail: note || (ok ? '사용자가 승인' : '사용자가 취소')
    });
    try { J.closeSheet(); } catch (e) {}
    p.resolve({ approved: !!ok, receipt: rec });
    if (doc) { try { H.renderReceipts(); } catch (e) {} }
    return true;
  };
  /* 이전 이름 호환 */
  H.gate = H.askApproval;
  H.pendingCount = function () { return Object.keys(pending).length; };

  /* =====================================================
     7) 텔레그램 (준비 · 연결 확인 · 전송)
     ===================================================== */
  function tg() { return state().gateway.telegram; }
  H.telegram = function () { return Object.assign({}, tg()); };
  H.maskToken = function (t) {
    var k = String(t || '');
    if (!k) return '';
    if (k.length <= 12) return '••••';
    return k.slice(0, 6) + '••••' + k.slice(-4);
  };
  H.tokenLooksValid = function (t) { return /^\d{6,12}:[A-Za-z0-9_-]{30,}$/.test(String(t || '').trim()); };

  H.saveTelegram = function (token, chatId) {
    var g = tg();
    var tok = String(token == null ? g.token : token).trim();
    if (tok && !H.tokenLooksValid(tok)) return { ok: false, why: '봇 토큰 형식이 아닙니다 (123456:ABC… 모양)' };
    if (tok) g.token = tok;
    if (chatId != null) g.chatId = String(chatId).trim();
    g.enabled = !!(g.token && g.chatId);
    g.lastError = '';
    save();
    return { ok: true };
  };
  H.clearTelegram = function () {
    var g = tg();
    g.token = ''; g.chatId = ''; g.enabled = false; g.me = ''; g.checkedAt = 0; g.lastError = '';
    save();
  };
  /* bot getMe — 연결 확인. 토큰은 이 기기 밖(텔레그램 공식 API)으로만 나갑니다. */
  H.checkTelegram = async function () {
    var g = tg();
    if (!g.token) throw new Error('봇 토큰이 없습니다');
    var res = await fetch('https://api.telegram.org/bot' + g.token + '/getMe', { method: 'GET' });
    var data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (!res.ok || !data || !data.ok) {
      g.lastError = (data && data.description) || ('HTTP ' + res.status);
      save();
      throw new Error(g.lastError);
    }
    g.me = (data.result && data.result.username) || '';
    g.checkedAt = Date.now();
    g.lastError = '';
    save();
    return { username: g.me, name: (data.result && data.result.first_name) || '' };
  };
  H.sendTelegram = async function (text) {
    var g = tg();
    if (!g.token || !g.chatId) throw new Error('텔레그램 봇 토큰과 대화 ID가 필요합니다');
    var res = await fetch('https://api.telegram.org/bot' + g.token + '/sendMessage', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: g.chatId, text: clip(text, 3800), disable_web_page_preview: true })
    });
    var data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (!res.ok || !data || !data.ok) throw new Error((data && data.description) || ('HTTP ' + res.status));
    return { ok: true, messageId: data.result && data.result.message_id };
  };

  /* =====================================================
     8) 자율 실행 파이프라인
     ===================================================== */
  var SYS = '당신은 알파 자율 엔진(Hermes Lite)의 실행 노드입니다. 사용자의 한 줄 요청을 계획대로 끝까지 처리해 한국어 결과만 냅니다.\n' +
    '- 서론·사과·설명 없이 바로 쓸 수 있는 결과를 씁니다.\n' +
    '- 요청에 목록·단계·일정이 있으면 번호나 - 로 항목을 나눕니다.\n' +
    '- 확인하지 않은 사실은 지어내지 말고 "확인 필요"라고 적습니다.\n' +
    '- 요청에 없는 외부 전송·설치·결제·삭제는 하지 않습니다.';

  function brainNotes() {
    try { return (J.brain && J.brain.notes) ? J.brain.notes() : []; } catch (e) { return []; }
  }
  H.brainNotes = brainNotes;

  function factsFor(request, n) {
    try { return (J.mem0 && J.mem0.relevant) ? J.mem0.relevant(request, n || 4) : []; } catch (e) { return []; }
  }

  function buildPrompt(run, skill) {
    var p = run.plan;
    var out = ['[요청]', run.request, '', '[계획]'];
    p.steps.forEach(function (s, i) { out.push((i + 1) + '. ' + s.label + (s.detail ? ' — ' + s.detail : '')); });
    if (skill) {
      out.push('', '[📚 학습된 스킬 재사용]', skill.name + ' · 지난 성공 ' + (skill.success || 1) + '회',
        '지난 결과 요지: ' + (skill.answerBrief || '없음'));
    }
    var facts = factsFor(run.request, 4);
    if (facts.length) {
      out.push('', '[내 두뇌 근거 — 출처를 함께 적으면 좋습니다]');
      facts.forEach(function (f) { out.push('- ' + f.text + ' (출처: [[' + f.noteTitle + ']])'); });
    }
    out.push('', '[요구] 계획의 ①~⑤를 스스로 끝낸 최종 결과만 쓰세요. 목록이면 번호를 붙이세요.');
    return out.join('\n');
  }

  function repairPrompt(request, draft, issues) {
    return [
      '[요청]', request, '',
      '[초안]', clip(draft, 3000), '',
      '[자체 검증에서 걸린 것]',
      issues.map(function (x) { return '- ' + x; }).join('\n'), '',
      '[수정 지시]',
      '위 문제를 모두 고쳐 전체를 다시 쓰세요. 빠진 항목을 채우고, 오류·모순을 없애고, 요청한 형식(번호 목록 등)을 지키세요.',
      '사과나 변명 없이 최종 결과만 쓰세요.'
    ].join('\n');
  }

  function paintSoon() {
    if (!doc) return;
    if (Date.now() - (H._paintAt || 0) > 110) { H._paintAt = Date.now(); H.paintRun(); }
  }

  async function callAI(prompt, run) {
    var ctrl = null;
    try { ctrl = new root.AbortController(); } catch (e) { ctrl = null; }
    H.abort = ctrl;
    var draft = '';
    run.answer = '';
    var text = await J.ai.ask({
      kind: 'hermes',
      messages: [{ role: 'system', content: SYS }, { role: 'user', content: prompt }],
      target: (J.parts ? J.parts.target('studio') : J.defaultTarget('fast')),
      signal: ctrl ? ctrl.signal : undefined,
      maxTokens: 1800,
      onDelta: function (d) { draft += d; run.answer = draft; paintSoon(); },
      onNotice: function (m) { run.notice = m; paintSoon(); },
      onFallback: function (c) { run.via = (J.SERVICES[c.service] || {}).label; paintSoon(); }
    });
    run.attempts = (run.attempts || 0) + 1;
    H.abort = null;
    return text;
  }

  function stepOf(run, id) {
    for (var i = 0; i < run.steps.length; i++) if (run.steps[i].id === id) return run.steps[i];
    return null;
  }
  function setStep(run, id, status, detail) {
    var s = stepOf(run, id);
    if (!s) return;
    s.status = status;
    if (detail != null) s.detail = detail;
    s.at = Date.now();
    if (doc) H.paintRun();
  }

  function pushBrain(run) {
    if (!J.brain || !J.brain.push) return '';
    try {
      var body = '**요청** ' + run.request + '\n\n**계획**\n' +
        run.plan.steps.map(function (s, i) { return (i + 1) + '. ' + s.label; }).join('\n') +
        '\n\n**자가 검증**\n' +
        (run.checks || []).map(function (c) { return (c.ok ? '✓' : '!') + ' ' + c.label + ' — ' + c.detail; }).join('\n') +
        '\n\n**결과**\n' + run.answer +
        (run.fixes ? '\n\n**자가 수정** ' + run.fixes + '회' : '') +
        (run.savedSkill ? '\n\n**학습한 스킬** ' + run.savedSkill : '');
      return J.brain.push({ key: 'hermes:' + run.id, type: 'hermes', title: '🧠 ' + clip(plain(run.request), 40), body: body, at: run.at });
    } catch (e) { return ''; }
  }

  function finish(run, t0) {
    run.ms = Date.now() - t0;
    run.steps.forEach(function (s) { if (s.status === 'wait' || s.status === 'run') s.status = 'skip'; });
    H.busy = false;
    H.abort = null;
    var st = state();
    var stored = Object.assign({}, run, { answer: clip(run.answer, 8000) });
    st.runs = [stored].concat((st.runs || []).filter(function (r) { return r.id !== run.id; })).slice(0, MAX_RUNS);
    save();
    H.active = run;
    if (doc) { H.paintRun(); H.renderSkills(); }
    return run;
  }

  H.run = async function (request, opts) {
    opts = opts || {};
    request = String(request == null ? '' : request).trim();
    if (!request) { if (doc) J.toast('할 일을 한 줄 적어 주세요'); return null; }
    if (H.busy) { if (doc) J.toast('이미 실행 중입니다 — 끝나면 다시 눌러 주세요'); return H.active; }
    var plan = H.plan(request);
    var skill = H.matchSkill(request);
    var run = {
      id: J.uid('hr'), at: Date.now(), request: request, plan: plan,
      skillId: skill ? skill.id : '', skillName: skill ? skill.name : '',
      steps: [], checks: [], fixes: 0, attempts: 0, fixLog: [], answer: '', status: 'running',
      demo: false, blocked: '', error: '', savedSkill: '', ms: 0, notice: ''
    };
    plan.steps.forEach(function (s) {
      run.steps.push({ id: s.id, label: s.label, bot: s.bot || '', status: 'wait', detail: s.detail || '' });
    });
    H.active = run;
    H.busy = true;
    H.view = 'run';
    if (doc) {
      H.showView('run'); H.paintRun();
      setTimeout(function () {
        var card = $('hm-run-card');
        if (card && card.scrollIntoView) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 90);
    }
    var t0 = Date.now();

    try {
      setStep(run, 'intent', 'run');
      await J.sleep(doc ? 150 : 0);
      setStep(run, 'intent', 'done', plan.goal + (skill ? ' · 📚 스킬 재사용: ' + skill.name : ''));
      if (skill) H.touchSkill(skill);

      if (!J.ai.ready()) {
        run.status = 'blocked';
        run.blocked = 'AI 연결이 필요합니다. 무료 열쇠를 넣거나 체험 모드를 켜면 흐름을 볼 수 있습니다.';
        setStep(run, 'exec', 'fail', 'AI 연결 없음 — 열쇠를 넣어 주세요');
        setStep(run, 'debug', 'skip', '');
        setStep(run, 'fix', 'skip', '');
        setStep(run, 'learn', 'skip', '');
        return finish(run, t0);
      }

      /* ZeroClaw 승인 게이트 — 외부 전송·삭제·결제·설치가 걸린 요청은 실행 전에 확인 */
      if (plan.risks.length) {
        run.gateWaiting = true;
        if (doc) H.paintRun();
        var g0 = tg();
        var whereDetail = plan.risks.map(function (r) { return r.target; }).join(' · ');
        if (plan.risks.some(function (r) { return r.type === 'external'; })) {
          if (/텔레그램|telegram|봇/i.test(request)) {
            whereDetail = g0.token && g0.chatId
              ? ('텔레그램' + (g0.me ? ' @' + g0.me : '') + ' · 대화 ' + g0.chatId)
              : '텔레그램 (아직 연결 안 됨)';
          } else {
            whereDetail = '외부 채널 — 메일·문자·SNS는 모바일 Lite에서 미지원';
          }
        }
        var ap = await H.askApproval({
          action: 'run:' + plan.risks.map(function (r) { return r.type; }).join(','),
          what: request,
          where: whereDetail,
          impact: plan.risks.map(function (r) { return r.impact; }).join(' / '),
          detail: '승인하면 계획을 끝까지 실행합니다. 전송이 포함된 경우 결과를 확인한 뒤 실제로 보냅니다.'
        });
        run.gateWaiting = false;
        run.approved = !!ap.approved;
        if (!ap.approved) {
          run.status = 'cancelled';
          run.answer = '승인하지 않아 실행하지 않았습니다. 필요하면 내용을 고쳐 다시 보내 주세요.';
          setStep(run, 'exec', 'skip', '승인 취소 — 실행하지 않았습니다');
          setStep(run, 'debug', 'skip', '');
          setStep(run, 'fix', 'skip', '');
          setStep(run, 'learn', 'skip', '');
          return finish(run, t0);
        }
      }

      run.demo = !!J.demoActive();

      setStep(run, 'exec', 'run', '노드가 처리 중…');
      var answer = await callAI(buildPrompt(run, skill), run);
      run.answer = answer;
      setStep(run, 'exec', 'done', plain(answer).length + '자 · ' + (run.demo ? '체험 모드 예시' : (run.via || 'AI 응답')));

      setStep(run, 'debug', 'run');
      var ctx = { notes: brainNotes() };
      var res = H.checks(request, answer, ctx);
      run.checks = res.checks;
      run.score = res.score;
      setStep(run, 'debug', res.pass ? 'done' : 'fail', res.pass ? ('검증 통과 ' + res.score + '점') : ('미흡 ' + res.fail.length + '건 · ' + res.score + '점'));

      var maxFixes = (state().settings.maxFixes == null ? 2 : state().settings.maxFixes);
      while (!res.pass && run.fixes < maxFixes && !run.demo) {
        run.fixes++;
        var issues = repairIssues(res);
        setStep(run, 'fix', 'run', '원인: ' + clip(issues.join(' / '), 70));
        var fixed = await callAI(repairPrompt(request, run.answer, issues), run);
        run.answer = fixed;
        res = H.checks(request, fixed, ctx);
        run.checks = res.checks;
        run.score = res.score;
        run.fixLog.push({ n: run.fixes, issues: issues, pass: res.pass, score: res.score });
        setStep(run, 'fix', res.pass ? 'done' : 'run', res.pass ? (run.fixes + '회 고쳐 통과') : (run.fixes + '회 고침 · 아직 미흡 ' + res.fail.length + '건'));
      }
      if (res.pass && run.fixes) setStep(run, 'debug', 'done', '고친 뒤 재검증 통과 · ' + res.score + '점');
      if (!run.fixes) setStep(run, 'fix', 'skip', res.pass ? '고칠 것이 없었습니다' : '자가 수정 불가');
      else if (res.pass) setStep(run, 'fix', 'done', run.fixes + '회 고쳐 검증 통과');
      else setStep(run, 'fix', 'fail', run.fixes + '회 고쳤지만 아직 미흡 ' + res.fail.length + '건');

      /* 외부 전송 — 승인 게이트를 이미 통과한 경우에만, 연결된 채널로 실제 전송 */
      if (stepOf(run, 'send')) {
        if (!res.pass) {
          setStep(run, 'send', 'skip', '검증을 통과하지 못해 보내지 않았습니다');
          receipt({ action: 'run:send', what: clip(request, 100), where: '외부 채널', impact: '미전송', status: 'blocked', detail: '자가 검증 미통과' });
        } else if (!/텔레그램|telegram|봇/i.test(request)) {
          setStep(run, 'send', 'fail', '이 채널(메일·문자·SNS)은 모바일 Lite에서 아직 보낼 수 없습니다 — 텔레그램만 연결됩니다');
          receipt({ action: 'run:send', what: clip(request, 100), where: '외부 채널', impact: '전송 보류', status: 'blocked', detail: '모바일 Lite는 텔레그램만 전송 지원' });
        } else if (!tg().token || !tg().chatId) {
          setStep(run, 'send', 'fail', '텔레그램 봇 토큰·대화 ID 없음 — 4층 구조에서 연결하세요');
          receipt({ action: 'run:send', what: clip(request, 100), where: '텔레그램', impact: '전송 보류', status: 'blocked', detail: '봇 토큰·대화 ID 없음' });
        } else {
          setStep(run, 'send', 'run', '텔레그램으로 보내는 중…');
          try {
            var sent = await H.sendTelegram(run.answer);
            setStep(run, 'send', 'done', '텔레그램 전송 완료 · message_id ' + sent.messageId);
            receipt({ action: 'run:send', what: clip(request, 100), where: 'telegram chat ' + tg().chatId, impact: plain(run.answer).length + '자 전송', status: 'done', detail: 'message_id ' + sent.messageId });
          } catch (eS) {
            setStep(run, 'send', 'fail', '전송 실패 — ' + clip(String(eS && eS.message || eS), 60));
            receipt({ action: 'run:send', what: clip(request, 100), where: 'telegram chat ' + tg().chatId, impact: '전송 실패', status: 'failed', detail: String(eS && eS.message || eS) });
          }
        }
      }

      /* 스킬 학습 — 실제 AI가 검증을 통과한 경우에만 저장합니다 (체험 모드 제외) */
      if (res.pass && !run.demo) {
        var saved = saveSkill(run, plan, run.answer);
        if (saved) {
          run.savedSkill = saved.name;
          run.skillId = saved.id;
          setStep(run, 'learn', 'done', '📚 학습된 스킬에 저장 · ' + clip(saved.name, 28) + ' (사용 ' + (saved.uses || 1) + '회)');
        } else {
          setStep(run, 'learn', 'skip', '스킬 자동 저장이 꺼져 있습니다');
        }
      } else if (run.demo) {
        setStep(run, 'learn', 'skip', '체험 모드 예시는 실제 해결이 아니라 저장하지 않습니다');
      } else {
        setStep(run, 'learn', 'skip', '검증을 통과하지 못해 저장하지 않았습니다');
      }

      var sendSt = stepOf(run, 'send');
      run.status = res.pass ? (sendSt && sendSt.status === 'fail' ? 'warn' : 'ok') : 'warn';
      if (sendSt && sendSt.status === 'fail') run.partial = '결과는 완성됐지만 외부 전송은 되지 않았습니다 — ' + sendSt.detail;
      /* 두뇌로 결과 연결 → mem0 핵심 사실 자동 갱신 */
      run.brainKey = pushBrain(run);
      try { if (J.mem0) J.mem0.sync(brainNotes()); } catch (eM) {}
      return finish(run, t0);
    } catch (e) {
      H.abort = null;
      if (J.isAbort && J.isAbort(e)) {
        run.status = 'cancelled';
        run.error = '중지했습니다';
      } else {
        run.status = 'error';
        run.error = (J.aiFriendly ? J.aiFriendly(e) : String(e && e.message || e));
        if (e && e.fail) run.fail = e.fail;
      }
      var cur = run.steps.filter(function (s) { return s.status === 'run'; })[0];
      if (cur) cur.status = run.status === 'cancelled' ? 'skip' : 'fail';
      return finish(run, t0);
    }
  };
  H.stop = function () { try { if (H.abort) H.abort.abort(); } catch (e) {} };

  /* =====================================================
     9) 🩺 자가 진단 · 다음 업데이트 제안
     ===================================================== */
  H.stack = function () {
    var st = state();
    var g = tg();
    var last = st.runs[0];
    var services = (J.SERVICE_ORDER || ['gemini', 'openrouter', 'openai', 'anthropic', 'local']).filter(function (s) { return s !== 'local'; });
    var nodes = services.map(function (s) {
      var on = J.hasKey ? J.hasKey(s) : false;
      return { id: s, label: (J.SERVICES[s] || {}).label || s, emoji: (J.SERVICES[s] || {}).emoji || '•', on: on, role: BOTS[s] ? BOTS[s].role : '노드' };
    });
    nodes.push({ id: 'local', label: '내 서버(Hermes·Ollama)', emoji: '🖥️', on: !!(J.ST && J.ST.settings.local && J.ST.settings.local.base), role: '실행·자동화' });
    var bridge = (J.ST && J.ST.settings.bridge && J.ST.settings.bridge.base) || '';
    return {
      gateway: {
        on: true,
        label: '이 기기 안 자율 루프',
        detail: last ? ('마지막 실행 ' + J.fmtDay(last.at) + ' ' + J.fmtTime(last.at) + ' · ' + (last.status === 'ok' ? '성공' : last.status === 'warn' ? '검토 필요' : last.status)) : '아직 실행 없음'
      },
      channels: [
        { id: 'app', label: '이 앱(APK·WebView)', emoji: '📱', on: true, detail: '카메라·음성·공유 연결' },
        { id: 'web', label: '웹(PWA)', emoji: '🌐', on: true, detail: '설치 없이 같은 화면' },
        { id: 'telegram', label: '텔레그램 봇', emoji: '📨', on: !!(g.token && g.chatId), detail: g.token ? ('토큰 ' + H.maskToken(g.token) + (g.me ? ' · @' + g.me : '') + (g.checkedAt ? ' · ' + J.fmtDay(g.checkedAt) + ' 확인' : ' · 확인 전')) : '봇 토큰을 넣으면 밖에서도 지시할 수 있습니다' },
        { id: 'bridge', label: 'PC 브리지', emoji: '🖥️', on: !!bridge, detail: bridge ? bridge : '자동화 › PC 연동에서 주소를 넣으세요' }
      ],
      nodes: nodes,
      skills: { count: st.skills.length, last: st.skills[0] ? st.skills[0].name : '', runs: st.runs.length }
    };
  };

  H.diagnose = function (force) {
    var st = state();
    var g = tg();
    var stack = H.stack();
    var factsN = 0, notesN = 0;
    try { factsN = J.mem0 ? J.mem0.all().length : 0; notesN = brainNotes().length; } catch (e) {}
    var missNotes = 0;
    try { missNotes = J.mem0 ? J.mem0.notesWithoutFacts().length : 0; } catch (e) {}
    var items = [
      {
        id: 'telegram', emoji: '📨', title: '텔레그램 게이트웨이',
        status: (g.token && g.chatId) ? (g.checkedAt ? 'done' : 'ready') : 'miss',
        state: (g.token && g.chatId) ? (g.checkedAt ? ('연결됨 @' + (g.me || '확인됨')) : '토큰 저장됨 · 연결 확인 전') : '미완 — 봇 토큰·대화 ID 없음',
        why: '밖에서도 알파에게 일을 보내고 결과를 받을 수 있습니다',
        next: 'BotFather에서 봇을 만들고 토큰·대화 ID를 넣은 뒤 연결 확인',
        action: { label: '토큰 연결', go: 'token' }
      },
      {
        id: 'bgpush', emoji: '🔔', title: 'APK 백그라운드 알림·예약 실행',
        status: 'todo', state: '미구현 — 앱을 닫으면 알림이 멈춥니다',
        why: '예약된 알림·자가 점검이 앱을 닫아도 돌아가야 합니다',
        next: 'Android WorkManager + 알림 권한 + 자가 점검 스케줄러 (다음 업데이트)',
        action: { label: '요청서 만들기', go: 'note' }
      },
      {
        id: 'pcbridge', emoji: '🖥️', title: 'PC 연동 브리지',
        status: stack.channels[3].on ? 'done' : 'miss',
        state: stack.channels[3].on ? ('연결 ' + stack.channels[3].detail) : '미연결 — 주소 없음',
        why: 'PC의 Hermes·n8n·Ollama로 무거운 작업을 넘길 수 있습니다',
        next: '자동화 › PC 연동에서 브리지 주소를 넣고 확인',
        action: { label: 'PC 연동 열기', go: 'hub' }
      },
      {
        id: 'skills', emoji: '📚', title: '학습된 스킬',
        status: st.skills.length ? 'done' : 'todo',
        state: st.skills.length + '개 · 실행 ' + st.runs.length + '회',
        why: '비슷한 요청을 다음에는 더 빠르고 정확하게 처리합니다',
        next: st.skills.length ? '스킬을 확인하고 오래된 것은 정리' : '자율 실행을 한 번 돌리면 자동으로 쌓입니다',
        action: { label: '스킬 보기', go: 'skills' }
      },
      {
        id: 'facts', emoji: '🔑', title: '두뇌 핵심 사실(mem0)',
        status: factsN ? (missNotes ? 'ready' : 'done') : 'todo',
        state: factsN + '개 사실 · 노트 ' + notesN + '개' + (missNotes ? (' · 사실 없는 노트 ' + missNotes + '개') : ''),
        why: '대화할 때 내 상황(일정·금액·취향)을 근거로 씁니다',
        next: missNotes ? '사실이 없는 노트를 열어 내용을 조금 더 적으면 자동 추출됩니다' : '두뇌에 자료를 더 모으면 자동으로 늘어납니다',
        action: { label: '핵심 사실 열기', go: 'facts' }
      },
      {
        id: 'voice', emoji: '🎙️', title: '상시 음성(핫워드)',
        status: 'todo', state: '미구현 — 마이크 버튼을 눌러야 듣습니다',
        why: '"알파"라고 부르면 바로 깨어나는 방식',
        next: '포그라운드 서비스 + 온디바이스 핫워드 (다음 업데이트 제안)',
        action: { label: '요청서 만들기', go: 'note' }
      }
    ];
    st.diag = { at: Date.now(), items: items, done: st.diag ? st.diag.done || {} : {} };
    save();
    return items;
  };

  H.applySuggestion = function (id) {
    var st = state();
    var items = (st.diag && st.diag.items) || H.diagnose();
    var it = items.filter(function (x) { return x.id === id; })[0];
    if (!it) return;
    var go = it.action && it.action.go;
    if (go === 'note') {
      receipt({ action: 'next-update', what: it.title, where: '다음 업데이트', impact: it.next, status: 'approved', detail: '사용자가 자가 진단에서 [컨펌하고 진행]' });
      st.diag.done = st.diag.done || {};
      st.diag.done[id] = Date.now();
      save();
    }
    if (go === 'token') { H.showView('stack'); setTimeout(function () { var i = $('hm-tg-token'); if (i) i.focus(); }, 260); if (doc) J.toast('아래에 봇 토큰을 넣어 주세요'); return; }
    if (go === 'hub') { if (J.app) J.app.go('hub'); return; }
    if (go === 'skills') { H.showView('skills'); return; }
    if (go === 'facts') { if (J.app) J.app.go('brain'); if (J.brain) J.brain.showView('facts'); return; }
    if (go === 'note') {
      try {
        if (J.brain && J.brain.push) {
          J.brain.push({
            key: 'next-update:' + id, type: 'hermes',
            title: '🛠️ 다음 업데이트 요청 — ' + it.title,
            body: '**왜** ' + it.why + '\n\n**지금 상태** ' + it.state + '\n\n**다음 단계** ' + it.next +
              '\n\n**승인** ' + J.fmtDay(Date.now()) + ' ' + J.fmtTime(Date.now()) + ' · 자가 진단 패널에서 [컨펌하고 진행]' +
              '\n\n이 요청은 사용자가 승인한 다음 업데이트 후보입니다. 앱이 임의로 설치·전송하지 않습니다.'
          });
          if (J.mem0) J.mem0.sync(brainNotes());
        }
      } catch (e) {}
      if (doc) J.toast('다음 업데이트 요청서를 두뇌에 저장했습니다');
    }
  };

  /* =====================================================
     10) mem0 — 핵심 사실 추출 · 갱신 · 인용
     ===================================================== */
  var M = {
    data: null,
    _sig: '',
    _at: 0
  };
  J.mem0 = M;

  var FACT_KIND = {
    money:     { emoji: '💰', label: '금액' },
    date:      { emoji: '🗓️', label: '날짜·주기' },
    schedule:  { emoji: '⏰', label: '일정·마감' },
    identity:  { emoji: '👤', label: '나·가족' },
    preference:{ emoji: '💚', label: '취향·선호' },
    place:     { emoji: '📍', label: '장소' },
    contact:   { emoji: '☎️', label: '연락처' },
    rule:      { emoji: '📐', label: '규칙·조건' },
    general:   { emoji: '📌', label: '기억' }
  };
  M.KIND = FACT_KIND;

  function mload() {
    var d = J.readJSON(LS_F, null);
    if (!d || !Array.isArray(d.facts)) d = { ver: 1, facts: [] };
    M.data = d;
    return d;
  }
  function msave() {
    if (!M.data) mload();
    J.writeJSON(LS_F, M.data);
  }
  M.load = mload;
  M.save = msave;

  function normKey(t) {
    return String(t || '').toLowerCase().replace(/[\s.,!?·…"'`()[\]{}:;~\-—_/]/g, '').slice(0, 90);
  }
  function hash(s) {
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  function factSentences(body) {
    var s = String(body || '').replace(/```[\s\S]*?```/g, '\n');
    s = s.replace(/\[\[([^\]]*)\]\]/g, '$1').replace(/[#>*_`]/g, ' ');
    var out = [];
    s = s.replace(/([.!?。])\s+/g, '$1\n');
    s.split(/\n+/).forEach(function (line) {
      line.split(/\s*[·•]\s*|\s*,\s*(?=[가-힣]{2,}\s*(은|는|이|가|예정|입니다))/).forEach(function (part) {
        var t = part.replace(/^\s*([-*•]|\d+[.)]|[①-⑩])\s*/, '').trim();
        if (t.length >= 8 && t.length <= 220) out.push(t);
      });
    });
    return out;
  }
  function classifyFact(s) {
    var kind = 'general', sig = 0;
    if (/(예산|비용|보험료|월세|카드값|납입|결제|수입|급여|대출|잔액|원금|이자)/.test(s) || /\d[\d,]*\s*(원|만원|억|달러|불)/.test(s)) { kind = 'money'; sig += 2; }
    else if (/(\d{4}년|\d{1,2}월\s?\d{1,2}일|매달|매주|매년|매일|오전|오후|\d{1,2}시|\d박\s?\d일|\d{1,2}\/\d{1,2})/.test(s)) { kind = 'date'; sig += 2; }
    else if (/(예정|마감|까지|납입일|출발|도착|예약|일정|리마인드|알림)/.test(s)) { kind = 'schedule'; sig += 2; }
    else if (/(생일|나이|주소|직업|회사|가족|아내|남편|자녀|딸|아들|엄마|아빠|배우자|본인)/.test(s)) { kind = 'identity'; sig += 2; }
    else if (/(좋아|싫어|선호|원해|원함|취향|즐겨|자주)/.test(s)) { kind = 'preference'; sig += 2; }
    else if (/(전화|번호|연락|메일|이메일|계좌)/.test(s)) { kind = 'contact'; sig += 2; }
    else if (/(하남|서울|부산|여수|근처|역|주차|층|동|로|길)/.test(s)) { kind = 'place'; sig += 2; }
    else if (/(반드시|절대|하지\s*마|해야|규칙|원칙|금지)/.test(s)) { kind = 'rule'; sig += 2; }
    else if (/\d/.test(s) && /(개|건|명|번|%|시간|분)/.test(s)) { kind = 'general'; sig += 1; }
    else if (/(입니다|합니다|했다|이다|된다|있습니다|없습니다|예정입니다)/.test(s) && s.length >= 14) { kind = 'general'; sig += 1; }
    return { kind: kind, sig: sig };
  }
  M.classifyFact = classifyFact;

  /* 한 노트에서 핵심 사실 최대 n개 */
  M.extract = function (note, n) {
    var body = String((note && note.body) || '');
    var out = [], seen = {};
    factSentences(body).forEach(function (sentence) {
      var c = classifyFact(sentence);
      if (c.sig < 1) return;
      var text = clip(sentence.replace(/\s+/g, ' ').trim(), 120);
      var key = normKey(text);
      if (!key || seen[key]) return;
      seen[key] = 1;
      out.push({
        text: text,
        kind: c.kind,
        conf: Math.min(0.95, 0.55 + 0.12 * c.sig),
        sig: c.sig,
        key: key
      });
    });
    out.sort(function (a, b) { return b.sig - a.sig || b.conf - a.conf; });
    /* 비슷한 문장(한 문장이 다른 문장을 포함)은 긴 쪽만 남깁니다 */
    var kept = [];
    out.forEach(function (f) {
      if (kept.some(function (k) { return k.key.indexOf(f.key) !== -1 || f.key.indexOf(k.key) !== -1; })) return;
      kept.push(f);
    });
    return kept.slice(0, n || 4);
  };

  M.rebuild = function (notes) {
    var facts = [];
    (notes || []).forEach(function (note) {
      if (!note || !note.id) return;
      M.extract(note, 4).forEach(function (f) {
        facts.push({
          id: 'f' + hash(f.key),
          key: f.key,
          text: f.text,
          kind: f.kind,
          conf: f.conf,
          noteId: note.id,
          noteTitle: note.title,
          tags: (note.tags || []).slice(0, 6),
          at: Date.now()
        });
      });
    });
    /* 같은 사실이 여러 노트에 있으면 최근 노트를 출처로 (mem0 update) */
    var byKey = {}, order = [];
    facts.forEach(function (f) {
      if (byKey[f.key]) { byKey[f.key] = f; return; }
      byKey[f.key] = f; order.push(f.key);
    });
    M.data = { ver: 1, facts: order.map(function (k) { return byKey[k]; }) };
    msave();
    return M.data.facts;
  };

  /* 두뇌 노트가 바뀌었을 때만 다시 계산합니다 */
  M.sync = function (notes) {
    notes = notes || [];
    var sig = notes.map(function (n) { return n.id + ':' + (n.updatedAt || n.createdAt || 0) + ':' + n.title; }).join('|');
    if (sig === M._sig) return M.all();
    M._sig = sig;
    M._at = Date.now();
    return M.rebuild(notes);
  };

  M.all = function () {
    if (!M.data) mload();
    return (M.data.facts || []).slice();
  };
  M.forNote = function (noteId) { return M.all().filter(function (f) { return f.noteId === noteId; }); };
  M.notesWithoutFacts = function () {
    var withF = {};
    M.all().forEach(function (f) { withF[f.noteId] = 1; });
    var notes = [];
    try { notes = (J.brain && J.brain.notes) ? J.brain.notes() : []; } catch (e) {}
    return notes.filter(function (n) { return !withF[n.id] && String(n.body || '').length > 30; });
  };
  M.relevant = function (query, n) {
    var kws = terms(query, 12);
    return M.all().map(function (f) {
      var hay = (f.text + ' ' + f.noteTitle + ' ' + (f.tags || []).join(' ')).toLowerCase();
      var sc = 0;
      kws.forEach(function (k) { if (hay.indexOf(k) !== -1) sc += 2; });
      if (f.noteTitle && String(query).indexOf(f.noteTitle) !== -1) sc += 3;
      return { f: f, sc: sc };
    }).filter(function (x) { return x.sc > 0; })
      .sort(function (a, b) { return b.sc - a.sc || b.f.conf - a.f.conf; })
      .slice(0, n || 4).map(function (x) { return x.f; });
  };
  M.cite = function (f) { return f && f.noteTitle ? '[[' + f.noteTitle + ']]' : ''; };

  function kindOf(k) { return FACT_KIND[k] || FACT_KIND.general; }
  function factRow(f) {
    var k = kindOf(f.kind);
    return '<div class="hm-fact">' +
      '<span class="hm-fact-em" title="' + J.esc(k.label) + '">' + k.emoji + '</span>' +
      '<div class="grow"><div class="hm-fact-tx">' + J.esc(f.text) + '</div>' +
      '<div class="hm-fact-meta"><span>' + J.esc(k.label) + '</span>' +
      '<span class="hm-conf" title="확신도 ' + Math.round((f.conf || 0) * 100) + '%"><i style="width:' + Math.round((f.conf || 0) * 100) + '%"></i></span>' +
      '<span class="hm-fact-cite">출처 ' + J.esc(M.cite(f)) + '</span></div></div></div>';
  }
  function relatedLinks(note) {
    try {
      var rel = (J.brain && J.brain.relatedOf) ? J.brain.relatedOf(note) : [];
      return rel.slice(0, 3).map(function (r) { return r.note.title; });
    } catch (e) { return []; }
  }

  /* 두뇌 › 🔑 핵심 사실 화면 */
  M.render = function (host) {
    if (!host) return;
    var facts = M.all();
    var groups = {}, order = [];
    facts.forEach(function (f) {
      if (!groups[f.noteId]) { groups[f.noteId] = { noteId: f.noteId, title: f.noteTitle, facts: [] }; order.push(f.noteId); }
      groups[f.noteId].facts.push(f);
    });
    var head = '<div class="hm-facts-top"><div class="card-title">🔑 핵심 사실 <span class="pill">mem0</span></div>' +
      '<div class="card-sub">노트에서 자동으로 뽑아 늘 최신으로 갱신합니다. 각 사실에는 출처 노트가 붙습니다. 사실이 바뀌면 노트를 고치면 됩니다.</div>' +
      '<div class="hm-facts-stats"><span><b>' + facts.length + '</b> 사실</span><span><b>' + order.length + '</b> 노트</span><span><b>' + M.notesWithoutFacts().length + '</b> 사실 없는 노트</span></div>' +
      '<div class="row wrap mt12" style="gap:8px"><button class="btn soft sm" id="hm-facts-refresh">↻ 다시 추출</button>' +
      '<button class="btn ghost sm" id="hm-facts-sync">🔄 앱 자료 가져오기</button></div></div>';
    if (!facts.length) {
      host.innerHTML = head + '<div class="room-empty"><div class="big">🔑</div><b>아직 뽑은 사실이 없습니다</b><br>' +
        '<span class="xs">두뇌에 노트를 만들거나 앱 자료를 가져오면 일정·금액·취향·가족 같은 핵심 사실을 자동으로 뽑습니다.</span></div>';
    } else {
      host.innerHTML = head + order.map(function (id) {
        var g = groups[id];
        var note = null;
        try { note = (J.brain && J.brain.notes) ? J.brain.notes().filter(function (n) { return n.id === id; })[0] : null; } catch (e) {}
        var rel = note ? relatedLinks(note) : [];
        return '<div class="card hm-factgroup">' +
          '<button class="hm-factgroup-head" data-fnote="' + J.esc(id) + '"><span class="em">📄</span>' +
          '<span class="grow"><b>' + J.esc(g.title) + '</b><span class="xs muted">' + g.facts.length + '개 사실</span></span><span class="go">›</span></button>' +
          g.facts.map(factRow).join('') +
          (rel.length ? '<div class="hm-fact-rel">연관 ' + rel.map(function (t) { return '<button class="hm-wl" data-fwl="' + J.esc(t) + '">[[' + J.esc(t) + ']]</button>'; }).join(' ') + '</div>' : '') +
          '</div>';
      }).join('');
    }
    var rf = host.querySelector('#hm-facts-refresh');
    if (rf) rf.addEventListener('click', function () {
      M._sig = '';
      M.sync(brainNotes());
      M.render(host);
      if (doc) J.toast('핵심 사실을 다시 뽑았습니다');
    });
    var sy = host.querySelector('#hm-facts-sync');
    if (sy) sy.addEventListener('click', function () { if (J.brain) J.brain.showView('sync'); });
    host.querySelectorAll('[data-fnote]').forEach(function (b) {
      b.addEventListener('click', function () { if (J.brain) J.brain.openNote(b.dataset.fnote); });
    });
    host.querySelectorAll('[data-fwl]').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = b.dataset.fwl;
        var note = null;
        try { note = (J.brain && J.brain.notes) ? J.brain.notes().filter(function (n) { return n.title === t; })[0] : null; } catch (e) {}
        if (note && J.brain) J.brain.openNote(note.id);
      });
    });
  };

  /* 노트 상세 안의 핵심 사실 */
  M.renderNote = function (host, note) {
    if (!host || !note) return;
    var facts = M.forNote(note.id);
    if (!facts.length) { host.innerHTML = ''; return; }
    var rel = relatedLinks(note);
    host.innerHTML = '<div class="sec-head" style="padding:0;margin:18px 0 8px"><h3>🔑 핵심 사실</h3><span>mem0 자동 추출</span></div>' +
      '<div class="card hm-factcard">' + facts.map(factRow).join('') +
      (rel.length ? '<div class="hm-fact-rel">연관 ' + rel.map(function (t) { return '<button class="hm-wl" data-nwl="' + J.esc(t) + '">[[' + J.esc(t) + ']]</button>'; }).join(' ') + '</div>' : '') +
      '</div>';
    host.querySelectorAll('[data-nwl]').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = b.dataset.nwl;
        var target = null;
        try { target = (J.brain && J.brain.notes) ? J.brain.notes().filter(function (n) { return n.title === t; })[0] : null; } catch (e) {}
        if (target && J.brain) J.brain.openNote(target.id);
      });
    });
  };

  /* =====================================================
     11) 화면 — 자율 실행
     ===================================================== */
  var STATUS = {
    wait: { cls: 'wait', ico: '○', txt: '대기' },
    run:  { cls: 'run',  ico: '◐', txt: '진행' },
    done: { cls: 'done', ico: '✓', txt: '완료' },
    fix:  { cls: 'fix',  ico: '↻', txt: '수정' },
    fail: { cls: 'fail', ico: '!', txt: '미흡' },
    skip: { cls: 'skip', ico: '–', txt: '건너뜀' }
  };

  function stepHTML(s) {
    var st = STATUS[s.status] || STATUS.wait;
    var bot = BOTS[s.bot];
    return '<div class="hm-step ' + st.cls + '" data-hmstep="' + s.id + '">' +
      '<span class="hm-step-ico" aria-hidden="true">' + st.ico + '</span>' +
      '<div class="hm-step-tx"><b>' + J.esc(s.label) + '</b>' +
      (s.detail ? '<span>' + J.esc(s.detail) + '</span>' : '') + '</div>' +
      (bot ? '<span class="hm-bot" title="' + J.esc(bot.role) + '">' + bot.emoji + ' ' + J.esc(bot.name) + '</span>' : '') +
      '</div>';
  }

  function checksHTML(run) {
    if (!run.checks || !run.checks.length) return '';
    return '<div class="hm-checks">' +
      '<div class="hm-checks-head">🩺 자가 디버깅 체크 <b>' + (run.score || 0) + '점</b>' +
      (run.fixes ? '<span class="pill warn">자가 수정 ' + run.fixes + '회</span>' : '') + '</div>' +
      run.checks.map(function (c) {
        return '<div class="hm-check ' + (c.ok ? 'ok' : (c.critical ? 'bad' : 'warn')) + '">' +
          '<span class="hm-ck">' + (c.ok ? '✓' : '!') + '</span>' +
          '<span class="hm-cktx"><b>' + J.esc(c.label) + '</b><span>' + J.esc(c.detail) + '</span></span></div>';
      }).join('') +
      '</div>';
  }

  H.paintRun = function () {
    var host = $('hm-live');
    if (!host) return;
    var run = H.active;
    if (!run) {
      host.innerHTML =
        '<div class="card hm-empty">' +
          '<div class="hm-empty-ico">🧠</div>' +
          '<div class="card-title">한 줄이면, 끝까지 갑니다</div>' +
          '<div class="card-sub">계획을 세우고 → 실행하고 → 스스로 검증하고 → 고쳐서 다시 하고 → 스킬로 저장합니다. 위험한 동작은 실행 전에 물어봅니다.</div>' +
          '<div class="hm-flow" aria-hidden="true"><span>① 계획</span><i>→</i><span>② 실행</span><i>→</i><span>③ 검증</span><i>→</i><span>④ 수정</span><i>→</i><span>⑤ 학습</span></div>' +
        '</div>';
      return;
    }
    var pill = run.status === 'ok' ? '<span class="pill ok">검증 통과</span>'
      : run.status === 'warn' ? '<span class="pill warn">검토 필요</span>'
      : run.status === 'blocked' ? '<span class="pill warn">연결 필요</span>'
      : run.status === 'cancelled' ? '<span class="pill">취소</span>'
      : run.status === 'error' ? '<span class="pill bad">오류</span>'
      : '<span class="pill">진행 중</span>';
    var html =
      '<div class="card hm-run" id="hm-run-card">' +
        '<div class="hm-run-head"><div class="grow"><div class="hm-run-q">' + J.esc(clip(run.request, 90)) + '</div>' +
        '<span class="xs muted">' + J.fmtTime(run.at) + (run.ms ? ' · ' + (run.ms / 1000).toFixed(1) + '초' : '') + (run.attempts > 1 ? ' · 호출 ' + run.attempts + '회' : '') + '</span></div>' + pill + '</div>' +
        '<div class="hm-steps">' + run.steps.map(stepHTML).join('') + '</div>' +
        (run.gateWaiting ? '<div class="hm-gate-wait">🛡️ 승인을 기다리는 중입니다 — 위 카드에서 <b>승인</b> 또는 <b>취소</b>를 눌러 주세요.</div>' : '') +
        checksHTML(run) +
        (run.fixLog && run.fixLog.length ? '<div class="hm-fixlog">' + run.fixLog.map(function (f) {
          return '<div class="hm-fixline">↻ ' + f.n + '차 수정 — ' + J.esc(clip(f.issues.join(' / '), 90)) + ' → ' + (f.pass ? '통과' : '재검토') + '</div>';
        }).join('') + '</div>' : '') +
        (run.savedSkill ? '<div class="hm-learned">📚 학습된 스킬에 저장했습니다 — <b>' + J.esc(run.savedSkill) + '</b><span>다음에 비슷한 요청이 오면 바로 재사용합니다</span></div>' : '') +
        (run.blocked ? '<div class="hm-blocked">🔑 ' + J.esc(run.blocked) + '<div class="row mt12" style="gap:8px"><button class="btn primary sm grow" id="hm-need-key">열쇠 넣기</button><button class="btn ghost sm" id="hm-need-trial">체험 모드</button></div></div>' : '') +
        (run.error ? '<div class="hm-blocked">⚠️ ' + J.esc(run.error) + '</div>' : '') +
        (run.notice ? '<p class="xs muted" style="margin-top:6px">' + J.esc(run.notice) + '</p>' : '') +
        (run.answer ? '<div class="hm-answer">' + (run.status === 'running' ? '<pre class="hm-stream">' + J.esc(run.answer) + '</pre>' : J.md(run.answer)) + '</div>' : '') +
        (run.status === 'running' ? '<div class="row wrap hm-actions"><button class="mini-btn" data-hmact="stop">■ 중지</button></div>' : '') +
        (run.answer && run.status !== 'running' ? '<div class="row wrap hm-actions">' +
          '<button class="mini-btn" data-hmact="copy">복사</button>' +
          '<button class="mini-btn" data-hmact="save">.md 저장</button>' +
          '<button class="mini-btn" data-hmact="brain">🧠 두뇌</button>' +
          '<button class="mini-btn" data-hmact="telegram">📨 텔레그램</button>' +
          '<button class="mini-btn" data-hmact="again">↻ 다시</button>' +
        '</div>' : '') +
      '</div>';
    host.innerHTML = html;
    bindRun();
  };

  function bindRun() {
    var host = $('hm-live');
    if (!host) return;
    var k = host.querySelector('#hm-need-key');
    if (k) k.addEventListener('click', function () { if (J.app) J.app.go('settings'); if (J.openKeySetup) J.openKeySetup(); });
    var tr = host.querySelector('#hm-need-trial');
    if (tr) tr.addEventListener('click', function () { J.setTrial(true); J.toast('체험 모드 — 다시 실행해 보세요'); });
    host.querySelectorAll('[data-hmact]').forEach(function (b) {
      b.addEventListener('click', function () {
        var run = H.active;
        if (!run) return;
        var act = b.dataset.hmact;
        if (act === 'copy') J.copy(run.answer);
        if (act === 'save') J.download('hermes-' + run.id + '.md', run.answer, 'text/markdown');
        if (act === 'brain') {
          if (J.brain && J.brain.push) {
            J.brain.push({ key: 'hermes:' + run.id, type: 'hermes', title: '🧠 ' + clip(plain(run.request), 40), body: '**요청** ' + run.request + '\n\n**결과**\n' + run.answer });
            J.toast('두뇌에 저장했습니다');
          }
        }
        if (act === 'telegram') H.sendRunTelegram(run);
        if (act === 'again') H.run(run.request);
        if (act === 'stop') H.stop();
      });
    });
  }

  /* 결과를 텔레그램으로 — 승인 게이트를 거칩니다 */
  H.sendRunTelegram = async function (run) {
    run = run || H.active;
    if (!run || !run.answer) return;
    var g = tg();
    if (!g.token || !g.chatId) {
      J.toast('텔레그램 봇 토큰·대화 ID를 먼저 넣어 주세요');
      H.showView('stack');
      return;
    }
    var ap = await H.askApproval({
      action: 'telegram:send',
      what: clip(plain(run.request), 60) + ' 결과',
      where: '텔레그램 @' + (g.me || '내 봇') + ' · 대화 ' + g.chatId,
      impact: '결과 전문이 텔레그램 서버로 전송됩니다 (' + plain(run.answer).length + '자)'
    });
    if (!ap.approved) return;
    try {
      var r = await H.sendTelegram(run.answer);
      receipt({ action: 'telegram:send', what: clip(run.request, 80), where: 'telegram chat ' + g.chatId, impact: plain(run.answer).length + '자 전송', status: 'done', detail: 'message_id ' + r.messageId });
      J.toast('텔레그램으로 보냈습니다');
    } catch (e) {
      receipt({ action: 'telegram:send', what: clip(run.request, 80), where: 'telegram chat ' + g.chatId, impact: '전송 실패', status: 'failed', detail: String(e && e.message || e) });
      J.toast('보내지 못했습니다 — ' + String(e && e.message || e));
    }
    H.renderReceipts();
  };

  /* =====================================================
     12) 화면 — 스킬 · 영수증 · 진단 · 4층
     ===================================================== */
  H.renderSkills = function () {
    var host = $('hm-skills');
    if (!host) return;
    var list = H.skills();
    if (!list.length) {
      host.innerHTML = '<div class="room-empty"><div class="big">📚</div><b>아직 학습된 스킬이 없습니다</b><br>' +
        '<span class="xs">자율 실행이 검증을 통과하면 해결 패턴이 여기에 자동으로 쌓입니다.</span></div>';
      return;
    }
    host.innerHTML = '<div class="hm-skill-sum">📚 ' + list.length + '개 스킬 · 다음에 비슷한 요청이 오면 먼저 꺼내 씁니다</div>' +
      list.map(function (s) {
        return '<div class="card hm-skill" data-skill="' + s.id + '">' +
          '<div class="hm-skill-top"><span class="hm-skill-em">📚</span><div class="grow"><b>' + J.esc(s.name) + '</b>' +
          '<span class="xs muted">' + J.esc(s.kindLabel || '') + ' · 사용 ' + (s.uses || 1) + '회 · 성공 ' + (s.success || 1) + '회 · ' + J.fmtDay(s.lastUsedAt || s.updatedAt || s.createdAt) + '</span></div>' +
          '<button class="mini-btn" data-skilldel="' + s.id + '" aria-label="스킬 삭제">✕</button></div>' +
          '<div class="chips hm-skill-trig">' + (s.trigger || []).slice(0, 5).map(function (t) { return '<span class="chip sm">' + J.esc(t) + '</span>'; }).join('') + '</div>' +
          '<p class="hm-skill-brief">' + J.esc(clip(s.answerBrief || '', 140)) + '</p>' +
          '</div>';
      }).join('');
    host.querySelectorAll('[data-skilldel]').forEach(function (b) {
      b.addEventListener('click', async function () {
        var s = H.skills().filter(function (x) { return x.id === b.dataset.skilldel; })[0];
        var ap = await H.askApproval({ action: 'skill:delete', what: '스킬 「' + (s ? s.name : '') + '」', where: '이 기기의 스킬 보관함', impact: '삭제하면 다음 요청에서 이 패턴을 재사용하지 못합니다' });
        if (!ap.approved) return;
        H.deleteSkill(b.dataset.skilldel);
        H.renderSkills();
        J.toast('스킬을 지웠습니다');
      });
    });
  };

  H.renderReceipts = function () {
    var host = $('hm-receipts');
    if (!host) return;
    var list = H.receipts();
    if (!list.length) {
      host.innerHTML = '<div class="room-empty"><div class="big">🧾</div><b>아직 영수증이 없습니다</b><br>' +
        '<span class="xs">외부 전송·삭제처럼 되돌리기 어려운 동작은 승인과 함께 여기에 기록됩니다.</span></div>';
      return;
    }
    var tone = { approved: 'warn', done: 'ok', cancelled: '', failed: 'bad', blocked: 'warn', pending: '' };
    var label = { approved: '승인됨(실행 전)', done: '완료', cancelled: '취소', failed: '실패', blocked: '보류', pending: '대기' };
    host.innerHTML = list.map(function (r) {
      return '<div class="card hm-receipt">' +
        '<div class="hm-rc-top"><span class="pill ' + (tone[r.status] || '') + '">' + (label[r.status] || r.status) + '</span>' +
        '<span class="xs muted">' + J.fmtDay(r.at) + ' ' + J.fmtTime(r.at) + '</span></div>' +
        '<div class="hm-rc-what">' + J.esc(clip(r.what || r.action, 100)) + '</div>' +
        '<div class="hm-gate-rows">' +
          '<div class="hm-gate-row"><span class="k">어디에</span><span class="v">' + J.esc(clip(r.where || '—', 90)) + '</span></div>' +
          '<div class="hm-gate-row"><span class="k">영향</span><span class="v">' + J.esc(clip(r.impact || '—', 110)) + '</span></div>' +
          (r.detail ? '<div class="hm-gate-row"><span class="k">결과</span><span class="v">' + J.esc(clip(r.detail, 110)) + '</span></div>' : '') +
        '</div></div>';
    }).join('');
  };

  H.renderDiag = function (force) {
    var host = $('hm-diag-body');
    if (!host) return;
    var items = H.diagnose();   /* 열 때마다 지금 상태로 다시 진단 (승인 기록은 유지) */
    var miss = items.filter(function (i) { return i.status === 'miss' || i.status === 'todo'; }).length;
    var done = state().diag.done || {};
    host.innerHTML =
      '<div class="card hm-diag-top"><div class="card-title">🩺 자가 진단</div>' +
      '<div class="card-sub">앱이 스스로 부족한 부분을 찾았습니다. <b>' + miss + '가지</b>가 다음 단계 후보입니다. 원하는 것만 <b>컨펌하고 진행</b>하세요.</div>' +
      '<div class="row mt12" style="gap:8px"><button class="btn soft sm grow" id="hm-diag-refresh">↻ 다시 진단</button>' +
      '<button class="btn ghost sm" id="hm-diag-all">전체 요청서</button></div></div>' +
      items.map(function (it) {
        var cls = it.status === 'done' ? 'ok' : it.status === 'ready' ? 'warn' : 'todo';
        var mark = it.status === 'done' ? '✓' : it.status === 'ready' ? '◐' : '○';
        return '<div class="card hm-diag ' + cls + '" data-diag="' + it.id + '">' +
          '<div class="hm-diag-head"><span class="hm-diag-em">' + it.emoji + '</span><div class="grow"><b>' + J.esc(it.title) + '</b>' +
          '<span class="hm-diag-state">' + mark + ' ' + J.esc(it.state) + '</span></div></div>' +
          '<p class="hm-diag-why">' + J.esc(it.why) + '</p>' +
          '<div class="hm-diag-next"><span>다음 단계</span> ' + J.esc(it.next) + '</div>' +
          '<div class="row mt8" style="gap:8px;align-items:center">' +
          (it.action ? '<button class="btn primary sm" data-diaggo="' + it.id + '">컨펌하고 진행</button>' : '') +
          (done[it.id] ? '<span class="xs muted">' + J.fmtDay(done[it.id]) + ' 승인 · 두뇌에 요청서 저장됨</span>' : '') +
          '</div></div>';
      }).join('');
    host.querySelector('#hm-diag-refresh').addEventListener('click', function () { H.renderDiag(true); J.toast('다시 진단했습니다'); });
    host.querySelector('#hm-diag-all').addEventListener('click', function () {
      items.filter(function (i) { return i.action && i.action.go === 'note' && !(state().diag.done || {})[i.id]; }).forEach(function (i) { H.applySuggestion(i.id); });
      H.renderDiag();
    });
    host.querySelectorAll('[data-diaggo]').forEach(function (b) {
      b.addEventListener('click', function () {
        var it = items.filter(function (x) { return x.id === b.dataset.diaggo; })[0];
        if (!it) return;
        var nextText = it.next;
        J.sheet({
          title: '🩺 다음 단계를 진행할까요?',
          body: '<div class="hm-gate">' +
            gateRow('무엇을', it.title) + gateRow('지금 상태', it.state) + gateRow('다음 단계', nextText) +
            '</div><p class="xs muted" style="margin-top:8px">' + J.esc(it.why) + '</p>' +
            '<div class="row mt16" style="gap:8px"><button class="btn primary grow" id="hm-dg-yes">진행</button><button class="btn ghost grow" id="hm-dg-no">나중에</button></div>',
          onMount: function (el) {
            el.querySelector('#hm-dg-no').addEventListener('click', J.closeSheet);
            el.querySelector('#hm-dg-yes').addEventListener('click', function () {
              J.closeSheet();
              H.applySuggestion(it.id);
              H.renderDiag();
              H.renderReceipts();
            });
          }
        });
      });
    });
  };

  H.renderStack = function () {
    var host = $('hm-stack');
    if (!host) return;
    var s = H.stack();
    var g = tg();
    var layer = function (n, title, sub, body) {
      return '<div class="card hm-layer"><div class="hm-layer-head"><span class="hm-layer-n">' + n + '</span><div class="grow"><b>' + title + '</b><span class="xs muted">' + sub + '</span></div></div>' + body + '</div>';
    };
    var chRows = s.channels.map(function (c) {
      return '<div class="hm-node"><span class="hm-node-em">' + c.emoji + '</span><div class="grow"><b>' + J.esc(c.label) + '</b><span>' + J.esc(c.detail) + '</span></div><span class="hm-dot ' + (c.on ? 'on' : 'off') + '"></span></div>';
    }).join('');
    var nodeRows = s.nodes.map(function (n) {
      return '<div class="hm-node"><span class="hm-node-em">' + n.emoji + '</span><div class="grow"><b>' + J.esc(n.label) + '</b><span>' + J.esc(n.role) + '</span></div><span class="hm-dot ' + (n.on ? 'on' : 'off') + '"></span></div>';
    }).join('');
    host.innerHTML =
      '<div class="card hm-stack-top"><div class="card-title">🛰️ OpenClaw 4층 구조</div>' +
      '<div class="card-sub">게이트웨이 → 채널 → 노드 → 스킬. 지금 이 기기에서 어디까지 살아 있는지 보여 줍니다.</div></div>' +
      layer('1', '게이트웨이', '요청을 받아 알맞은 노드로 넘김',
        '<div class="hm-node"><span class="hm-node-em">🧠</span><div class="grow"><b>' + J.esc(s.gateway.label) + '</b><span>' + J.esc(s.gateway.detail) + '</span></div><span class="hm-dot on"></span></div>') +
      layer('2', '채널', '사용자가 말을 거는 통로', chRows) +
      layer('3', '노드', '일을 나눠 맡는 봇 팀 (오르카가 조율)', nodeRows) +
      layer('4', '스킬', '검증을 통과한 해결 패턴', '<div class="hm-node"><span class="hm-node-em">📚</span><div class="grow"><b>' + s.skills.count + '개 스킬</b><span>' + (s.skills.last ? ('최근: ' + J.esc(s.skills.last)) : '자율 실행을 하면 쌓입니다') + ' · 실행 ' + s.skills.runs + '회</span></div><span class="hm-dot ' + (s.skills.count ? 'on' : 'off') + '"></span></div>') +
      '<div class="card hm-tg">' +
        '<div class="card-title">📨 텔레그램 봇 연결 <span class="pill">' + (g.token && g.chatId ? (g.checkedAt ? '연결됨' : '확인 전') : '준비') + '</span></div>' +
        '<div class="card-sub">BotFather에서 만든 봇 토큰과 내 대화 ID를 넣으면, 밖에서도 알파에게 일을 보낼 수 있습니다. 토큰은 <b>이 기기에만</b> 저장되고 화면에는 가려서 표시합니다.</div>' +
        '<label class="xs muted" style="display:block;margin-top:10px">봇 토큰</label>' +
        '<div class="kl"><input type="password" id="hm-tg-token" placeholder="123456789:AA…" autocomplete="off" spellcheck="false" value="' + (g.token ? J.esc(g.token) : '') + '" aria-label="텔레그램 봇 토큰">' +
        '<button class="btn soft sm" id="hm-tg-save">저장</button></div>' +
        (g.token ? '<p class="xs muted" style="margin-top:6px">저장된 토큰: ' + J.esc(H.maskToken(g.token)) + '</p>' : '') +
        '<label class="xs muted" style="display:block;margin-top:10px">대화 ID (chat_id)</label>' +
        '<div class="kl"><input type="text" id="hm-tg-chat" placeholder="예: 123456789" value="' + J.esc(g.chatId || '') + '" autocomplete="off" aria-label="텔레그램 대화 ID">' +
        '<button class="btn ghost sm" id="hm-tg-check">연결 확인</button></div>' +
        (g.checkedAt ? '<p class="xs muted" style="margin-top:6px">✓ ' + J.fmtDay(g.checkedAt) + ' ' + J.fmtTime(g.checkedAt) + ' 확인' + (g.me ? ' · @' + J.esc(g.me) : '') + '</p>' : '') +
        (g.lastError ? '<p class="xs" style="margin-top:6px;color:var(--danger)">✕ ' + J.esc(g.lastError) + '</p>' : '') +
        '<div class="row wrap mt12" style="gap:8px">' +
          '<button class="btn ghost sm" id="hm-tg-test">테스트 메시지</button>' +
          '<button class="btn ghost sm" id="hm-tg-clear" style="color:var(--danger)">토큰 지우기</button>' +
        '</div>' +
        '<p class="xs muted" style="margin-top:8px;line-height:1.6">지금 되는 것: 토큰 저장·연결 확인(getMe)·결과 보내기(승인 후). 안 되는 것: 텔레그램에서 먼저 말을 거는 수신(웹훅 서버 필요) — PC판에서 켭니다.</p>' +
      '</div>';
    host.querySelector('#hm-tg-save').addEventListener('click', function () {
      var tok = host.querySelector('#hm-tg-token').value;
      var chat = host.querySelector('#hm-tg-chat').value;
      var r = H.saveTelegram(tok, chat);
      if (!r.ok) { J.toast(r.why); return; }
      H.renderStack();
      J.toast('텔레그램 설정을 이 기기에 저장했습니다');
      if (tok.trim()) H.checkTelegram().then(function () { H.renderStack(); J.toast('연결 확인 완료'); }).catch(function (e) { H.renderStack(); J.toast('연결 실패 — ' + e.message); });
    });
    host.querySelector('#hm-tg-check').addEventListener('click', function () {
      var chat = host.querySelector('#hm-tg-chat').value;
      H.saveTelegram(null, chat);
      H.checkTelegram().then(function (r) { H.renderStack(); J.toast('연결 정상' + (r.username ? ' · @' + r.username : '')); })
        .catch(function (e) { H.renderStack(); J.toast('연결 실패 — ' + e.message); });
    });
    host.querySelector('#hm-tg-test').addEventListener('click', async function () {
      if (!tg().token || !tg().chatId) { J.toast('토큰과 대화 ID를 먼저 저장해 주세요'); return; }
      var ap = await H.askApproval({ action: 'telegram:test', what: '테스트 메시지', where: '텔레그램 대화 ' + tg().chatId, impact: '짧은 테스트 문장이 전송됩니다' });
      if (!ap.approved) return;
      try { await H.sendTelegram('알파 에이전트 v' + (J.VERSION || '') + ' 연결 확인 · ' + J.fmtDay(Date.now()) + ' ' + J.fmtTime(Date.now())); receipt({ action: 'telegram:test', what: '테스트 메시지', where: 'chat ' + tg().chatId, impact: '전송', status: 'done' }); J.toast('보냈습니다'); }
      catch (e) { receipt({ action: 'telegram:test', what: '테스트 메시지', where: 'chat ' + tg().chatId, impact: '실패', status: 'failed', detail: String(e.message || e) }); J.toast('실패 — ' + e.message); }
      H.renderReceipts();
    });
    host.querySelector('#hm-tg-clear').addEventListener('click', async function () {
      var ap = await H.askApproval({ action: 'telegram:clear', what: '텔레그램 봇 토큰 삭제', where: '이 기기', impact: '삭제하면 밖에서 지시·전송을 할 수 없습니다' });
      if (!ap.approved) return;
      H.clearTelegram(); H.renderStack(); J.toast('토큰을 지웠습니다');
    });
  };

  /* =====================================================
     13) 화면 전환 · 초기화
     ===================================================== */
  H.showView = function (v) {
    H.view = v || 'run';
    if (!doc) return;
    doc.querySelectorAll('#hm-tabs [data-hmtab]').forEach(function (b) {
      b.classList.toggle('on', b.dataset.hmtab === H.view);
    });
    var map = { run: 'hm-run-view', skills: 'hm-skills-view', receipts: 'hm-receipts-view', diag: 'hm-diag-view', stack: 'hm-stack-view' };
    Object.keys(map).forEach(function (k) { var el = $(map[k]); if (el) el.hidden = k !== H.view; });
    if (H.view === 'run') H.paintRun();
    if (H.view === 'skills') H.renderSkills();
    if (H.view === 'receipts') H.renderReceipts();
    if (H.view === 'diag') H.renderDiag();
    if (H.view === 'stack') H.renderStack();
  };

  H.render = function () {
    if (!doc) return;
    load();
    H.showView(H.view || 'run');
  };

  H.init = function () {
    if (!doc || H.__bound) return;
    H.__bound = 1;
    load();
    doc.querySelectorAll('#hm-tabs [data-hmtab]').forEach(function (b) {
      b.addEventListener('click', function () { H.showView(b.dataset.hmtab); });
    });
    var go = $('hm-go');
    if (go) go.addEventListener('click', function () { H.run($('hm-input').value); });
    var inp = $('hm-input');
    if (inp) {
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); H.run(inp.value); }
      });
    }
    doc.querySelectorAll('#hm-examples [data-hmex]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (inp) { inp.value = b.dataset.hmex; inp.dispatchEvent(new Event('input')); inp.focus(); }
      });
    });
    H.paintRun();
  };

  /* 테스트용 내부 노출 */
  H._t = {
    terms: terms, plain: plain, stem: stem, load: load, save: save, state: state,
    buildPrompt: buildPrompt, repairPrompt: repairPrompt, factsFor: factsFor,
    dupLines: dupLines, wantsList: wantsList, countListLines: countListLines,
    pendingKeys: function () { return Object.keys(pending); }
  };
  H.MEM = M;

  if (typeof module !== 'undefined' && module.exports) module.exports = H;
})(typeof window !== 'undefined' ? window : globalThis);
