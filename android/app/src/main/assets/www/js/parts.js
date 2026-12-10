/* =========================================================
   알파 에이전트 — 🧩 파트 배치 (v1.4.0)
   · 파트마다 성격에 맞는 AI 역할·모델을 다르게 배치하고, 쉬운 말로 설명
   · 각 파트 결과물 → 🧠 두뇌 노트로 저장 + [[링크]]·#태그 자동 연결
   · 새 작업을 시작할 때 두뇌 지식을 불러와 다음 단계로 확장
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J = root.J || {};
  var doc = root.document;

  /* ---------------------------------------------- 파트 정의
     services: 지금 열쇠가 있으면 위에서부터 먼저 쓰는 순서
     role: 이 파트의 성격(한 줄) · can: 할 수 있는 일 · out: 나오는 결과물 */
  var PARTS = [
    {
      id: 'talk', tab: 'talk', name: 'AI TALK', emoji: '💬',
      role: '여러 관점을 모아 결론내는 진행자', roleShort: '진행자형',
      short: '관점이 갈리는 결정 · 앱 설계 토론',
      can: ['찬반·비교처럼 관점이 갈리는 결정', '앱 만들기: 설계 → 코드 → 검증', '다른 앱 뜯어보고 벤치마킹(역설계)'],
      out: '제안 3개 → 서로 비평 3개 → 최종 통합안 (+앱이면 미리보기)',
      ais: [
        { who: '챗GPT', emoji: '🎨', what: '아이디어 발산 · 이미지 감각', vendor: 'chatgpt' },
        { who: '클로드', emoji: '✳️', what: '논리 검증 · 최종 통합', vendor: 'claude' },
        { who: '제미나이', emoji: '✨', what: '최신 정보 · 사실 확인', vendor: 'gemini' }
      ],
      services: ['gemini', 'groq', 'sambanova', 'openrouter', 'openai', 'anthropic'],
      start: function (text) { J.app.go('talk'); J.talk.start(text, {}); },
      fill: function (text) {
        J.app.go('talk');
        J.talk.newRoomSheet();
        var ta = doc && doc.getElementById('nr-topic');
        if (ta) { ta.value = text; ta.focus(); }
      }
    },
    {
      id: 'studio', tab: 'studio', name: '스튜디오', emoji: '✨',
      role: '의도를 먼저 읽고 알맞은 일꾼에게 넘기는 조율형 비서', roleShort: '조율형 비서',
      short: '한 줄이면 즉답 · 4단계 · 단톡방으로 자동 배분',
      can: ['짧은 질문에 바로 답하기', '요청을 읽고 즉답·드림팀·단톡방 중 알맞은 길로 넘기기', '사진·파일·음성까지 한 번에 받기'],
      out: '바로 쓸 답변 · 또는 알맞은 파트로 넘긴 작업',
      ais: [{ who: '조율 AI', emoji: '⚡', what: '의도 파악 · 라우팅 · 즉답', vendor: 'gemini' }],
      services: ['gemini', 'groq', 'sambanova', 'openrouter', 'openai', 'anthropic'],
      fill: function (text) {
        J.app.go('studio');
        var ta = doc && doc.getElementById('st-input');
        if (ta) { ta.value = text; ta.dispatchEvent(new root.Event('input')); ta.focus(); }
      }
    },
    {
      id: 'brain', tab: 'brain', name: '두뇌', emoji: '🧠',
      role: '흩어진 지식을 연결해 통합 추론하는 사서', roleShort: '사서형',
      short: '지식 그래프 · 백링크 · 내 볼트에 묻기',
      can: ['내 앱의 기록·결과를 노트로 모으기', '[[링크]]·#태그로 자동 연결, 백링크·관련 자료', '내 볼트 근거로만 답하기(RAG)'],
      out: '연결된 지식 그래프 · 근거가 붙은 답변 노트',
      ais: [{ who: '통합 추론 AI', emoji: '🧠', what: '근거 찾기 · 요약 · 연결 추론', vendor: 'claude' }],
      services: ['anthropic', 'gemini', 'groq', 'sambanova', 'openai', 'openrouter'],
      fill: function (text) {
        J.app.go('brain');
        J.brain.showView('ask');
        var ta = doc && doc.getElementById('br-ask-in');
        if (ta) { ta.value = text; ta.focus(); }
      }
    },
    {
      id: 'dreamteam', tab: 'dreamteam', name: '드림팀', emoji: '🚀',
      role: '4명이 나눠 일하는 제작 팀장', roleShort: '팀장형',
      short: '조사 → 초안 → 검수 → 완성 자동 완주',
      can: ['긴 글·보고서·카드뉴스·대본 만들기', '유튜브 링크·자료를 조사해 글로 정리', '초안을 검수해 완성도 높이기'],
      out: '조사표 → 초안 → 검수 의견 → 최종 완성본',
      ais: [
        { who: '제미나이', emoji: '✨', what: '1단계 조사·요약', vendor: 'gemini' },
        { who: '클로드', emoji: '✳️', what: '2단계 초안(팀장)', vendor: 'claude' },
        { who: '챗GPT', emoji: '🎨', what: '3단계 검수·썸네일', vendor: 'chatgpt' },
        { who: '클로드', emoji: '✳️', what: '4단계 최종 완성', vendor: 'claude' }
      ],
      services: ['gemini', 'groq', 'sambanova', 'openrouter', 'openai', 'anthropic'],
      fill: function (text) {
        J.app.go('dreamteam');
        var ta = doc && doc.getElementById('dt-topic');
        if (ta) { ta.value = text; ta.focus(); }
      }
    },
    {
      id: 'hub', tab: 'hub', name: '자동화', emoji: '🤖',
      role: '반복 일을 트리거로 바꾸는 워크플로 설계자', roleShort: '설계자형',
      short: '한 번 누르면 되는 레시피 · 도구 검증',
      can: ['사진·공유·링크를 받아 할 일로 정리하는 레시피', '필요한 도구를 GitHub에서 검증', '결과를 .md 저장·웹훅 전송'],
      out: '레시피(트리거 → 계획 → 실행 → 저장) · 검증된 도구 카드',
      ais: [{ who: '워크플로 AI', emoji: '🧩', what: '계획·실행·도구 선택', vendor: 'gemini' }],
      services: ['gemini', 'groq', 'sambanova', 'openrouter', 'openai', 'anthropic'],
      fill: function (text) {
        J.app.go('hub');
        J.hub.setTab('recipe');
        var ta = doc && doc.getElementById('hub-prompt');
        if (ta) { ta.value = text; ta.focus(); }
      }
    },
    {
      id: 'inspector', tab: 'inspector', name: '앱 분해', emoji: '🔍',
      role: '남의 앱 구조를 뜯어보는 보안·구조 분석가', roleShort: '분석가형',
      short: 'APK 권한·구조·코드 정적 분석',
      can: ['APK를 폰 안에서 뜯어 구조·권한·SDK 확인', '위험 권한과 평문 http 의심 지점 표시', '우리 앱에 가져올 구조·오마주 포인트 정리'],
      out: '구조·권한 보고서 · AI 운영 방식 요약',
      ais: [{ who: '분석 AI', emoji: '🔍', what: '구조 해석 · 위험도 판단', vendor: 'claude' }],
      services: ['anthropic', 'gemini', 'groq', 'sambanova', 'openai', 'openrouter'],
      fill: null
    }
  ];

  var P = {
    __list: PARTS,
    mounted: false,
    pending: ''
  };
  J.parts = P;

  function byId(id) {
    return PARTS.filter(function (p) { return p.id === id; })[0] || null;
  }
  P.get = byId;
  P.all = function () { return PARTS.slice(); };

  /* ---------------------------------------------- 실제 배치(지금 열쇠로 누가 답하나) */
  function keyFor(service) {
    if (service === 'local') return J.ST && J.ST.settings.local.base ? 'local' : '';
    return J.hasKey(service) ? J.activeKey(service) : '';
  }
  P.target = function (id, role) {
    var p = byId(id);
    var want = role || (p && p.role2) || 'fast';
    var order = (p && p.services) || J.FREE_SERVICES || ['gemini', 'openrouter'];
    for (var i = 0; i < order.length; i++) {
      var s = order[i];
      if (keyFor(s)) return { service: s, model: J.modelFor(s, want), part: id };
    }
    if (J.ST && J.ST.settings.local.base) return { service: 'local', model: J.ST.settings.local.model, part: id };
    var d = J.defaultTarget(want);
    return { service: d.service, model: d.model, part: id, fallback: true };
  };

  function svcLabel(service) {
    var s = J.SERVICES[service];
    return s ? (s.emoji + ' ' + s.label) : service;
  }
  P.assignment = function (id) {
    var p = byId(id);
    if (!p) return null;
    var t = P.target(id, id === 'brain' || id === 'inspector' ? 'strong' : 'fast');
    var ready = !!keyFor(t.service);
    var others = (p.services || []).filter(function (s) { return s !== t.service && keyFor(s); });
    return {
      part: p,
      primary: { service: t.service, model: t.model, label: svcLabel(t.service), modelId: t.model },
      ready: ready,
      chain: [t.service].concat(others).map(svcLabel),
      note: ready ? ('지금은 ' + svcLabel(t.service) + '의 ' + t.model + '로 답합니다')
        : (J.demoActive && J.demoActive())
          ? '체험 모드(예시 답변)로 보는 중입니다. 열쇠를 넣으면 ' + svcLabel(p.services[0]) + '부터 씁니다'
          : '열쇠가 없어 실제 AI는 대기 중입니다. 무료 키를 넣으면 ' + svcLabel(p.services[0]) + '부터 씁니다'
    };
  };

  function esc(s) { return J.esc ? J.esc(s) : String(s); }

  /* ---------------------------------------------- 파트 배너 (접었다 펴는 카드) */
  function bannerHTML(id) {
    var p = byId(id);
    if (!p) return '';
    var a = P.assignment(id);
    var aiRows = p.ais.map(function (x) {
      var svc = J.vendorService ? J.vendorService(x.vendor) : '';
      var has = keyFor(svc);
      var model = has ? J.modelFor(svc, id === 'dreamteam' ? 'fast' : 'fast') : '';
      var brandId = svc === 'openai' ? 'chatgpt' : svc === 'anthropic' ? 'claude' : svc;
      return '<div class="pp-ai-row">' + J.avatar(brandId, { size: 'xs', cls: 'pp-ai-em', title: x.who }) +
        '<span class="grow"><b>' + esc(x.who) + '</b><span>' + esc(x.what) + '</span></span>' +
        (model ? '<span class="pp-model">' + esc(J.clip(model, 22)) + '</span>' : '<span class="pp-model dim">대기</span>') +
        '</div>';
    }).join('');
    return '<div class="part-banner" data-part="' + p.id + '">' +
      '<button class="part-head" type="button" aria-expanded="false" aria-controls="part-body-' + p.id + '">' +
      '<span class="part-emoji">' + p.emoji + '</span>' +
      '<span class="part-tt"><b>' + esc(p.name) + ' · ' + esc(p.roleShort || p.role) + '</b><span>' + esc(p.short) + '</span></span>' +
      '<span class="part-now">' + esc(a.primary.label) + '</span>' +
      '<span class="part-caret" aria-hidden="true">⌄</span>' +
      '</button>' +
      '<div class="part-body" id="part-body-' + p.id + '" hidden>' +
      '<div class="pp-sec"><div class="pp-out" style="margin-bottom:6px">🙋 ' + esc(p.role) + '</div>' +
      '<div class="pp-h">이 파트가 할 수 있는 일</div><ul>' +
      p.can.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul></div>' +
      '<div class="pp-sec"><div class="pp-h">배치된 AI <span class="pp-now">' + esc(a.note) + '</span></div>' + aiRows +
      (a.chain.length > 1 ? '<div class="pp-note">대체 순서: ' + esc(a.chain.join(' → ')) + '</div>' : '') + '</div>' +
      '<div class="pp-sec"><div class="pp-h">나오는 결과물</div><div class="pp-out">' + esc(p.out) + '</div></div>' +
      '<div class="row wrap" style="gap:8px;margin-top:4px">' +
      (p.fill ? '<button class="btn soft sm" data-part-brain="' + p.id + '">🧠 두뇌 지식 연결</button>' : '') +
      '<button class="btn ghost sm" data-part-guide="1">🧩 6개 파트 비교</button>' +
      '</div></div>' +
      '</div>';
  }

  var MOUNT = {
    studio: '#screen-studio .hero',
    dreamdream: '',
    dreamteam: '#screen-dreamteam .screen-head',
    talk: '#talk-listview .screen-head',
    hub: '#screen-hub .screen-head',
    inspector: '#screen-inspector .screen-head',
    brain: '#screen-brain .screen-head'
  };

  function bindBanner(box) {
    var head = box.querySelector('.part-head');
    var body = box.querySelector('.part-body');
    head.addEventListener('click', function () {
      var open = body.hidden;
      body.hidden = !open;
      head.setAttribute('aria-expanded', open ? 'true' : 'false');
      box.classList.toggle('open', open);
    });
    var g = box.querySelector('[data-part-guide]');
    if (g) g.addEventListener('click', function () { P.guideSheet(); });
    var b = box.querySelector('[data-part-brain]');
    if (b) b.addEventListener('click', function () { P.knowledgeSheet({ part: b.dataset.partBrain }); });
  }

  P.mount = function () {
    if (!doc || P.mounted) return;
    P.mounted = true;
    Object.keys(MOUNT).forEach(function (id) {
      var sel = MOUNT[id];
      if (!sel) return;
      var host = doc.querySelector(sel);
      if (!host) return;
      var wrap = doc.createElement('div');
      wrap.innerHTML = bannerHTML(id);
      var card = wrap.firstChild;
      if (!card) return;
      host.parentNode.insertBefore(card, host.nextSibling);
      bindBanner(card);
    });
  };

  /* ---------------------------------------------- 6개 파트 비교 가이드 */
  P.guideSheet = function () {
    var rows = PARTS.map(function (p) {
      var a = P.assignment(p.id);
      return '<div class="guide-part">' +
        '<div class="gp-head"><span class="part-emoji">' + p.emoji + '</span>' +
        '<div class="grow"><b>' + esc(p.name) + '</b><span>' + esc(p.role) + '</span></div>' +
        '<span class="part-now">' + esc(a.primary.label) + '</span></div>' +
        '<div class="gp-can">' + p.can.map(function (c) { return '<span class="gp-chip">' + esc(c) + '</span>'; }).join('') + '</div>' +
        '<div class="gp-out">📦 ' + esc(p.out) + '</div>' +
        '</div>';
    }).join('');
    J.sheet({
      title: '🧩 파트별 AI 배치',
      body: '<p class="small muted" style="margin-bottom:10px">여섯 파트가 각자 다른 성격의 AI로 일합니다. 결과물은 모두 🧠 두뇌로 이어져 서로 연결됩니다.</p>' +
        rows +
        '<div class="card" style="margin-top:12px"><div class="card-title">🔁 이렇게 이어집니다</div>' +
        '<div class="card-sub">① 각 파트가 따로 결과를 냅니다 → ② 결과가 두뇌 노트로 저장되고 [[링크]]·#태그로 자동 연결됩니다 → ③ 다른 파트를 시작할 때 🧠 두뇌 지식을 불러와 다음 단계로 확장합니다.</div></div>' +
        '<div class="row wrap mt12" style="gap:8px"><button class="btn soft sm" id="gp-brain">🧠 두뇌 열기</button>' +
        '<button class="btn ghost sm" id="gp-close">닫기</button></div>',
      onMount: function (sheet) {
        sheet.querySelector('#gp-close').addEventListener('click', J.closeSheet);
        sheet.querySelector('#gp-brain').addEventListener('click', function () { J.closeSheet(); J.app.go('brain'); });
      }
    });
  };

  /* ---------------------------------------------- 두뇌 지식 불러오기 */
  function notes() { return (J.brain && J.brain.notes()) || []; }
  function relatedTop(partId, n) {
    var tagOf = { studio: '스튜디오', dreamteam: '드림팀', talk: 'AITALK', hub: '자동화', inspector: 'APK분석', brain: '두뇌답변' }[partId];
    var list = notes().slice().sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
    if (tagOf) {
      list.sort(function (a, b) {
        var sa = (a.tags || []).indexOf(tagOf) !== -1 ? 1 : 0;
        var sb = (b.tags || []).indexOf(tagOf) !== -1 ? 1 : 0;
        return sb - sa;
      });
    }
    return list.slice(0, n || 6);
  }
  P.contextText = function (picked) {
    if (!picked || !picked.length) return '';
    var lines = ['[내 두뇌 참고 — ' + new Date().toISOString().slice(0, 10) + ']'];
    picked.forEach(function (n) {
      lines.push('- ' + n.title + ': ' + J.clip(J.plain(n.body), 220));
    });
    return lines.join('\n');
  };

  P.knowledgeSheet = function (opts) {
    opts = opts || {};
    var part = byId(opts.part) || null;
    if (!notes().length) {
      J.sheet({
        title: '🧠 두뇌 지식 연결',
        body: '<p class="small muted">아직 두뇌에 노트가 없습니다. 먼저 내 앱 자료를 가져오면 앞선 결과를 다음 작업에 이어 쓸 수 있습니다.</p>' +
          '<button class="btn primary block mt12" id="kb-go">🔄 두뇌에서 자료 가져오기</button>',
        onMount: function (sheet) {
          sheet.querySelector('#kb-go').addEventListener('click', function () { J.closeSheet(); J.app.go('brain'); J.brain.showView('sync'); });
        }
      });
      return;
    }
    var picked = {};
    var pickedList = [];
    function rowHTML(n, rec) {
      return '<button class="kb-row" data-kb="' + n.id + '" aria-pressed="false">' +
        '<span class="kb-check" aria-hidden="true"></span>' +
        '<span class="grow"><b>' + esc(n.title) + '</b><span>' + esc(J.clip(J.plain(n.body), 60)) + '</span></span>' +
        (rec ? '<span class="kb-rec">추천</span>' : '') + '</button>';
    }
    var rec = relatedTop(opts.part, 6);
    var recIds = {};
    rec.forEach(function (n) { recIds[n.id] = 1; });
    var rest = notes().filter(function (n) { return !recIds[n.id]; });
    J.sheet({
      title: '🧠 두뇌 지식 연결',
      body: '<p class="small muted" style="margin-bottom:8px">앞서 만든 결과를 골라 ' + (part ? esc(part.name) : '작업') + '의 맥락으로 넣습니다.</p>' +
        '<div class="search" style="margin:0 0 10px"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
        '<input type="search" id="kb-q" placeholder="노트 검색" enterkeyhint="search"></div>' +
        '<div class="kb-list" id="kb-rec"><div class="kb-h">추천(최근·관련)</div>' + rec.map(function (n) { return rowHTML(n, true); }).join('') + '</div>' +
        (rest.length ? '<div class="kb-list" id="kb-rest"><div class="kb-h">모든 노트</div>' + rest.slice(0, 40).map(function (n) { return rowHTML(n, false); }).join('') + '</div>' : '') +
        '<button class="btn primary block mt12" id="kb-use">선택한 노트 넣기</button>',
      onMount: function (sheet) {
        function toggle(btn) {
          var id = btn.dataset.kb;
          if (picked[id]) { delete picked[id]; pickedList = pickedList.filter(function (x) { return x.id !== id; }); }
          else {
            var n = notes().filter(function (x) { return x.id === id; })[0];
            if (n) { picked[id] = 1; pickedList.push(n); }
          }
          btn.classList.toggle('on', !!picked[id]);
          btn.setAttribute('aria-pressed', picked[id] ? 'true' : 'false');
          var b = sheet.querySelector('#kb-use');
          b.textContent = pickedList.length ? ('선택한 노트 ' + pickedList.length + '개 넣기') : '선택한 노트 넣기';
        }
        sheet.querySelectorAll('[data-kb]').forEach(function (b) {
          b.addEventListener('click', function () { toggle(b); });
        });
        var q = sheet.querySelector('#kb-q');
        q.addEventListener('input', function () {
          var v = this.value.trim().toLowerCase();
          sheet.querySelectorAll('[data-kb]').forEach(function (b) {
            var t = b.innerText.toLowerCase();
            b.hidden = !!v && t.indexOf(v) === -1;
          });
        });
        sheet.querySelector('#kb-use').addEventListener('click', function () {
          if (!pickedList.length) { J.toast('노트를 먼저 고르세요'); return; }
          J.closeSheet();
          var ctx = P.contextText(pickedList);
          if (typeof opts.onPick === 'function') { opts.onPick(pickedList, ctx); return; }
          if (part && part.fill) { part.fill(ctx); J.toast('두뇌 노트 ' + pickedList.length + '개를 맥락으로 넣었습니다'); }
          else { root.navigator && root.navigator.clipboard && J.copy(ctx); }
        });
      }
    });
  };

  /* ---------------------------------------------- 결과를 두뇌로 (수동 1-클릭) */
  P.saveToBrain = function (partId, title, body) {
    if (!J.brain) { J.toast('두뇌 모듈이 꺼져 있습니다'); return; }
    var p = byId(partId);
    var t = title || ((p ? p.name : '결과') + ' · ' + new Date().toISOString().slice(5, 16).replace('T', ' '));
    var res = J.brain.saveNote({
      title: t, body: String(body || ''), type: (partId === 'inspector' ? 'apk' : partId === 'hub' ? 'recipe' : partId),
      tags: p ? [p.name] : []
    });
    if (res && res.note) {
      J.toast('🧠 두뇌에 저장했습니다 — [[연결]]로 이어집니다');
      if (J.brain.view === 'graph') J.brain.render();
    }
  };

  /* ---------------------------------------------- 초기화 */
  P.init = function () {
    P.mount();
    if (!root || !root.document) return;
    var st = doc.getElementById('st-parts');
    if (st) st.addEventListener('click', function () { P.guideSheet(); });
    var hb = doc.getElementById('hub-parts');
    if (hb) hb.addEventListener('click', function () { P.guideSheet(); });
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = P;
})(typeof window !== 'undefined' ? window : globalThis);
