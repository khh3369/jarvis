/* =========================================================
   JARVIS ONE — 🧠 두뇌 (옵시디언식 지식 그래프 · 세컨드 브레인)  v1.4.0
   · 내 앱 자료(스튜디오·드림팀·AI TALK·APK 분석·자동화)를 노트로 연결
   · 마크다운 노트 + [[위키링크]] + #태그, 백링크 · 관련 자료
   · Canvas Force-Directed 지식 그래프 (드래그 · 확대 · 탭)
   · 내 볼트에서 근거를 찾아 답하는 RAG 질문
   · 전부 기기 안(localStorage)에서만. 파일을 서버로 보내지 않습니다.

   참고한 오픈소스(코드 복사 없음, 개념·구조만 대조):
   logseq/logseq(AGPL-3.0) · khoj-ai/khoj(AGPL-3.0) · foambubble/foam ·
   silverbulletmd/silverbullet(MIT) · vasturiano/force-graph(MIT) · d3/d3-force(ISC)
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J = root.J || {};
  var doc = root.document;
  function $(id) { return doc && doc.getElementById(id); }

  var LS_BRAIN = 'jarvisOne.brain.v1';
  var LS_INBOX = 'jarvisOne.brainInbox.v1';
  var LS_REPOS = 'jarvisOne.brainRepos.v1';
  var LS_RECIPES = 'jarvisOne.recipes.v1';

  var MAX_NOTES = 240;
  var MAX_BODY = 20000;
  var MAX_INBOX = 60;

  var TYPES = {
    note:      { label: '노트',      emoji: '📝', color: '#10A37F' },
    studio:    { label: '스튜디오',  emoji: '⚡', color: '#2F6FED' },
    dreamteam: { label: '드림팀',    emoji: '🚀', color: '#C2410C' },
    talk:      { label: 'AI TALK',   emoji: '💬', color: '#7C3AED' },
    apk:       { label: 'APK 분석',  emoji: '🔍', color: '#B42318' },
    recipe:    { label: '자동화',    emoji: '🧩', color: '#A9842B' },
    hermes:    { label: '자율 실행',  emoji: '🧠', color: '#0F766E' },
    answer:    { label: '두뇌 답변', emoji: '🧠', color: '#0891B2' },
    tag:       { label: '태그',      emoji: '#',  color: '#8B9298' },
    ghost:     { label: '빈 링크',   emoji: '◌',  color: '#B9BFC4' }
  };
  var TYPE_ORDER = ['note', 'studio', 'dreamteam', 'talk', 'apk', 'recipe', 'hermes', 'answer'];

  var B = {
    data: { ver: 1, notes: [] },
    view: 'graph',
    selected: '',
    preview: '',
    q: '',
    nq: '',
    typeFilter: '',
    legendOff: {},
    ask: { q: '', busy: false, answer: '', hits: [], demo: false, err: false, at: 0 },
    syncAt: 0,
    repos: null,
    reposAt: 0,
    reposBusy: false,
    lastImported: null
  };
  J.brain = B;

  /* =====================================================
     1) 저장
     ===================================================== */
  function load() {
    var d = J.readJSON(LS_BRAIN, null);
    if (d && Array.isArray(d.notes)) B.data = d;
    if (!Array.isArray(B.data.notes)) B.data.notes = [];
    B.data.notes = B.data.notes.filter(function (n) { return n && n.id && n.title; });
    var cached = J.readJSON(LS_REPOS, null);
    if (cached && cached.items) { B.repos = cached.items; B.reposAt = cached.at || 0; }
    return B.data;
  }
  function save() {
    if (B.data.notes.length > MAX_NOTES) {
      var keep = B.data.notes.slice().sort(function (a, b) {
        // 수동 노트 먼저, 그다음 최근 갱신 순
        var am = a.sourceKey ? 0 : 1, bm = b.sourceKey ? 0 : 1;
        if (am !== bm) return bm - am;
        return (b.updatedAt || 0) - (a.updatedAt || 0);
      }).slice(0, MAX_NOTES);
      B.data.notes = keep;
    }
    return J.writeJSON(LS_BRAIN, B.data);
  }
  function notes() { return B.data.notes; }
  function byId(id) { return B.data.notes.filter(function (n) { return n.id === id; })[0] || null; }
  function byTitle(title) {
    var k = normTitle(title);
    return B.data.notes.filter(function (n) { return normTitle(n.title) === k; })[0] || null;
  }

  /* =====================================================
     2) 파싱 (위키링크 · 태그 · 낱말)
     ===================================================== */
  function cleanTitle(t) {
    return String(t == null ? '' : t).replace(/[\[\]\n\r\t]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  }
  function normTitle(t) { return cleanTitle(t).toLowerCase(); }
  function clipBody(s) {
    s = String(s == null ? '' : s);
    return s.length > MAX_BODY ? s.slice(0, MAX_BODY) + '\n\n…(길어서 잘랐습니다)' : s;
  }
  function parseLinks(body) {
    var out = [], seen = {}, re = /\[\[([^\[\]\n]{1,80})\]\]/g, m;
    var s = String(body || '');
    while ((m = re.exec(s))) {
      var t = cleanTitle(m[1]);
      if (!t) continue;
      var k = t.toLowerCase();
      if (seen[k]) continue;
      seen[k] = 1; out.push(t);
    }
    return out;
  }
  function parseTags(body) {
    var s = String(body || ''), out = [], seen = {}, m;
    var re = /#([0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ_-]{1,24})/g;
    while ((m = re.exec(s))) {
      var at = m.index;
      var prev = at > 0 ? s.charAt(at - 1) : '';
      if (prev && /[0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ_-]/.test(prev)) continue;  // 낱말 중간
      if (prev === '/' || prev === '&' || prev === '%') continue;        // 주소의 #anchor
      var t = m[1].replace(/[-_]+$/, '');
      if (!t || /^[0-9]+$/.test(t)) continue;
      var k = t.toLowerCase();
      if (seen[k]) continue;
      seen[k] = 1; out.push(t);
    }
    return out;
  }
  var PARTICLES = ['에서는', '에게서', '으로는', '이라는', '으로', '에서', '에게', '부터', '까지', '보다', '처럼', '라고', '하고', '하며', '하는', '되면', '지만', '이나', '라도', '만큼', '은', '는', '이', '가', '을', '를', '의', '에', '도', '만', '와', '과', '로', '요', '다', '지'];
  function stem(t) {
    for (var i = 0; i < PARTICLES.length; i++) {
      var p = PARTICLES[i];
      if (t.length > p.length + 1 && t.slice(-p.length) === p) return t.slice(0, -p.length);
    }
    return t;
  }
  function tokens(text) {
    var raw = String(text || '').toLowerCase().split(/[^0-9a-z가-힣ㄱ-ㅎㅏ-ㅣ]+/);
    var out = [], seen = {};
    raw.forEach(function (t) {
      if (!t || t.length < 2) return;
      [t, stem(t)].forEach(function (x) {
        if (!x || x.length < 2 || seen[x]) return;
        seen[x] = 1; out.push(x);
      });
    });
    return out;
  }
  var STOP = { '그리고': 1, '하지만': 1, '그래서': 1, '합니다': 1, '했습니다': 1, '있습니다': 1, '없습니다': 1, '대한': 1, '위한': 1, '이것': 1, '저것': 1, '것은': 1, '것을': 1, '수': 1, '때': 1, '더': 1, '또': 1, '및': 1, '등': 1, 'the': 1, 'and': 1, 'for': 1, 'with': 1, 'this': 1, 'that': 1, 'you': 1 };
  function noteTags(n) {
    var out = [], seen = {};
    (n.tags || []).forEach(function (t) {
      var x = String(t || '').replace(/^#/, '').trim();
      if (!x) return;
      var k = x.toLowerCase();
      if (seen[k]) return;
      seen[k] = 1; out.push(x);
    });
    parseTags(n.body).forEach(function (t) {
      var k = t.toLowerCase();
      if (seen[k]) return;
      seen[k] = 1; out.push(t);
    });
    return out;
  }
  function firstHeading(body) {
    var m = String(body || '').match(/^#\s+(.+)$/m);
    return m ? cleanTitle(m[1]) : '';
  }

  /* =====================================================
     3) 노트 만들기 · 고치기
     ===================================================== */
  function uid() { return 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function autoTags(item) {
    var set = {}, out = [];
    function add(t) {
      t = String(t == null ? '' : t).replace(/^#/, '').trim().slice(0, 24);
      if (!t) return;
      var k = t.toLowerCase();
      if (set[k]) return;
      set[k] = 1; out.push(t);
    }
    var typeTag = { studio: '스튜디오', dreamteam: '드림팀', talk: 'AITALK', apk: 'APK분석', recipe: '자동화', answer: '두뇌답변' }[item.type || 'note'];
    if (typeTag) add(typeTag);
    (item.tags || []).forEach(add);
    parseTags(item.body).slice(0, 4).forEach(add);
    return out.slice(0, 8);
  }
  /* 결과를 서로 잇는 자동 링크 — 관련 노트를 [[링크]]로 붙입니다 */
  function autoWire(n) {
    try {
      var rel = relatedOf(n).filter(function (r) { return r.score >= 3; }).slice(0, 2);
      if (!rel.length) return false;
      if (String(n.body || '').indexOf('**연결된 노트**') !== -1) return false;
      var line = '\n\n**연결된 노트** ' + rel.map(function (r) { return '[[' + r.note.title + ']]'; }).join(' · ');
      n.body = clipBody(String(n.body || '') + line);
      return true;
    } catch (e) { return false; }
  }

  function upsertNote(item) {
    item = item || {};
    var key = item.sourceKey || '';
    var existing = key ? B.data.notes.filter(function (n) { return n.sourceKey === key; })[0] : null;
    var tags = autoTags(item);
    if (existing) {
      var changed = String(existing.body || '') !== String(item.body || '');
      if (!existing.locked && cleanTitle(item.title)) existing.title = cleanTitle(item.title);
      existing.body = clipBody(item.body || '');
      existing.tags = tags;
      existing.type = item.type || existing.type || 'note';
      if (changed) { existing.updatedAt = Date.now(); }
      autoWire(existing);
      return { note: existing, created: false, changed: changed };
    }
    var now = Date.now();
    var n = {
      id: uid(),
      title: cleanTitle(item.title) || '제목 없음',
      body: clipBody(item.body || ''),
      tags: tags,
      type: item.type || 'note',
      sourceKey: key,
      createdAt: item.at || now,
      updatedAt: now
    };
    B.data.notes.unshift(n);
    autoWire(n);
    return { note: n, created: true, changed: true };
  }
  function removeNote(id) {
    var n = byId(id);
    if (!n) return false;
    B.data.notes = B.data.notes.filter(function (x) { return x.id !== id; });
    save();
    return true;
  }

  /* =====================================================
     4) 검색 · 기기 안 규칙 기반 요약
     ===================================================== */
  function scoreNote(n, terms) {
    var title = String(n.title || '').toLowerCase();
    var tags = (n.tags || []).join(' ').toLowerCase();
    var body = String(n.body || '').toLowerCase();
    var score = 0, hit = [];
    terms.forEach(function (t) {
      if (!t || t.length < 2 || STOP[t]) return;
      var s = 0;
      if (title.indexOf(t) !== -1) s += 6;
      if (tags.indexOf(t) !== -1) s += 4;
      if (body.indexOf(t) !== -1) s += 2;
      if (s) { score += s; hit.push(t); }
    });
    return { score: score, hit: hit };
  }
  function search(q) {
    var terms = tokens(q);
    if (!terms.length) return [];
    var out = [];
    B.data.notes.forEach(function (n) {
      var r = scoreNote(n, terms);
      if (r.score > 0) out.push({ note: n, score: r.score, hit: r.hit });
    });
    out.sort(function (a, b) { return b.score - a.score || (b.note.updatedAt || 0) - (a.note.updatedAt || 0); });
    return out;
  }
  function pickSentences(body, hits, max) {
    var parts = String(body || '').split(/[.!?。\n]+/);
    var out = [];
    for (var i = 0; i < parts.length && out.length < max; i++) {
      var s = parts[i].replace(/^[#*_>\-\s]+/, '').replace(/\*+/g, '').trim();
      if (s.length < 12 || s.length > 260) continue;
      for (var k = 0; k < hits.length; k++) {
        if (s.toLowerCase().indexOf(hits[k]) !== -1) { out.push(s); break; }
      }
    }
    return out;
  }
  function localAnswer(q, hits) {
    if (!hits.length) {
      return '볼트에서 "' + q + '"와(과) 겹치는 노트를 찾지 못했습니다.\n\n' +
        '**이렇게 해보세요**\n' +
        '1. 🔄 가져오기에서 내 앱 자료를 먼저 연결합니다\n' +
        '2. 더 짧은 낱말로 다시 묻습니다 (예: "자동차 보험" → "보험")\n' +
        '3. 📝 노트에서 직접 노트를 추가합니다';
    }
    var lines = ['**볼트에서 찾은 근거 ' + hits.length + '개**', ''];
    hits.slice(0, 3).forEach(function (h) {
      var n = h.note;
      lines.push('**' + n.title + '**' + (h.hit.length ? ' — 일치: ' + h.hit.slice(0, 3).join(', ') : ''));
      var sent = pickSentences(n.body, h.hit.length ? h.hit : tokens(n.title), 2);
      if (sent.length) {
        sent.forEach(function (s) { lines.push('· ' + J.clip(s, 160) + ' — [[' + n.title + ']]'); });
      } else {
        lines.push('· ' + J.clip(J.plain(n.body), 150) + ' — [[' + n.title + ']]');
      }
      lines.push('');
    });
    var top = hits[0].note;
    lines.push('**정리**');
    lines.push('가장 가까운 노트는 「' + top.title + '」입니다. ' +
      '이 볼트에서 관련 근거 ' + hits.length + '개를 찾았습니다. ' +
      (hits.length > 3 ? '나머지 ' + (hits.length - 3) + '개는 아래 근거 목록에서 열 수 있습니다.' : '아래 근거 노트를 눌러 원문을 확인하세요.'));
    lines.push('');
    lines.push('_열쇠를 넣으면 같은 근거로 AI가 문장을 만들어 답합니다. 지금은 기기 안 규칙으로 요약했습니다._');
    return lines.join('\n');
  }

  /* =====================================================
     5) 지식 그래프 (Canvas Force-Directed)
     ===================================================== */
  var G = {
    nodes: [], edges: [], byId: {}, w: 0, h: 0, dpr: 1,
    zoom: 1, panX: 0, panY: 0, alpha: 1, raf: 0,
    drag: null, pointers: {}, pinch: 0, panStart: null, downAt: null,
    built: false, bound: false
  };

  function addEdge(list, seen, byIdMap, a, b, kind) {
    if (!byIdMap[a] || !byIdMap[b] || a === b) return;
    var k = a + '|' + b;
    if (seen[k]) return;
    seen[k] = 1;
    list.push({ a: a, b: b, kind: kind });
    byIdMap[a].deg++; byIdMap[b].deg++;
  }

  function buildGraph() {
    var list = B.data.notes.slice();
    var nodes = [], edges = [], map = {}, seen = {};
    function addNode(n) { map[n.id] = n; nodes.push(n); return n; }
    list.forEach(function (n) {
      addNode({ id: 'n:' + n.id, kind: 'note', refId: n.id, note: n, label: n.title, deg: 0, x: 0, y: 0, vx: 0, vy: 0 });
    });
    list.forEach(function (n) {
      var from = 'n:' + n.id;
      parseLinks(n.body).forEach(function (t) {
        var target = byTitle(t);
        if (target && target.id !== n.id) addEdge(edges, seen, map, from, 'n:' + target.id, 'link');
        else if (!target) {
          var gid = 'g:' + normTitle(t);
          if (!map[gid]) addNode({ id: gid, kind: 'ghost', label: t, deg: 0, x: 0, y: 0, vx: 0, vy: 0 });
          addEdge(edges, seen, map, from, gid, 'ghost');
        }
      });
      noteTags(n).forEach(function (tag) {
        var tid = 't:' + tag.toLowerCase();
        if (!map[tid]) addNode({ id: tid, kind: 'tag', label: tag, deg: 0, x: 0, y: 0, vx: 0, vy: 0 });
        addEdge(edges, seen, map, from, tid, 'tag');
      });
    });
    // 공통 태그 2개 이상인 노트끼리 옅은 '관련' 연결
    var tagSets = list.map(function (n) {
      var s = {};
      noteTags(n).forEach(function (t) { s[t.toLowerCase()] = 1; });
      return s;
    });
    for (var i = 0; i < list.length && list.length <= 80; i++) {
      for (var k = i + 1; k < list.length; k++) {
        var share = 0;
        for (var t in tagSets[i]) { if (tagSets[k][t]) { share++; if (share >= 2) break; } }
        if (share >= 2) addEdge(edges, seen, map, 'n:' + list[i].id, 'n:' + list[k].id, 'rel');
      }
    }
    nodes.forEach(function (nd) {
      nd.r = nd.kind === 'tag' ? 5 + Math.min(5, Math.sqrt(nd.deg) * 1.8)
        : nd.kind === 'ghost' ? 5
          : 6 + Math.min(10, Math.sqrt(nd.deg) * 2.4);
    });
    G.nodes = nodes; G.edges = edges; G.byId = map; G.built = true;
    layout();
    return G;
  }

  function layout() {
    var n = G.nodes.length;
    if (!n) return;
    var w = G.w || 390, h = G.h || 390;
    var cx = w / 2, cy = h / 2;
    var rMax = Math.min(w, h) * 0.36;
    var notesArr = [], tags = [], ghosts = [];
    G.nodes.forEach(function (nd) {
      if (nd.kind === 'tag') tags.push(nd); else if (nd.kind === 'ghost') ghosts.push(nd); else notesArr.push(nd);
    });
    function place(arr, radius, jitter) {
      arr.forEach(function (nd, i) {
        var a = (i / Math.max(1, arr.length)) * Math.PI * 2 + Math.random() * 0.25;
        var rr = radius * (0.82 + Math.random() * 0.24);
        nd.x = cx + Math.cos(a) * rr + (Math.random() - 0.5) * jitter;
        nd.y = cy + Math.sin(a) * rr + (Math.random() - 0.5) * jitter;
        nd.vx = 0; nd.vy = 0;
      });
    }
    place(notesArr, rMax * 0.62, 14);
    place(tags, rMax * 1.02, 10);
    place(ghosts, rMax * 1.18, 10);
    G.alpha = 1;
  }

  function sizeCanvas() {
    var wrap = $('br-canvas-wrap'), cv = $('br-canvas');
    if (!wrap || !cv) return false;
    var w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return false;
    var dpr = Math.min(2, root.devicePixelRatio || 1);
    if (G.w === w && G.h === h && G.dpr === dpr) return true;
    G.w = w; G.h = h; G.dpr = dpr;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    if (!G.built) buildGraph(); else layout();
    return true;
  }

  function startSim() {
    if (!G.built) buildGraph();
    G.alpha = Math.max(G.alpha, 1);
    if (!G.raf) loop();
  }
  function loop() {
    G.raf = 0;
    if (B.view !== 'graph') return;
    if (!sizeCanvas()) return;
    step();
    draw();
    if (G.alpha > 0.015 || G.drag) {
      G.raf = root.requestAnimationFrame(loop);
    }
  }
  function scheduleDraw() {
    if (!G.raf) G.raf = root.requestAnimationFrame(function () { G.raf = 0; if (B.view === 'graph' && sizeCanvas()) draw(); });
  }

  function step() {
    var nodes = G.nodes, edges = G.edges, n = nodes.length, i, j, a, b, dx, dy, d, f, ux, uy;
    if (!n) return;
    var cx = G.w / 2, cy = G.h / 2;
    for (i = 0; i < n; i++) {
      a = nodes[i];
      a.vx += (cx - a.x) * 0.0032 * G.alpha;
      a.vy += (cy - a.y) * 0.0032 * G.alpha;
    }
    for (i = 0; i < edges.length; i++) {
      var e = edges[i];
      a = G.byId[e.a]; b = G.byId[e.b];
      if (!a || !b) continue;
      dx = b.x - a.x; dy = b.y - a.y;
      d = Math.sqrt(dx * dx + dy * dy) || 0.01;
      var rest = e.kind === 'tag' ? 72 : (e.kind === 'rel' ? 126 : 94);
      var k = e.kind === 'tag' ? 0.05 : (e.kind === 'rel' ? 0.012 : 0.062);
      f = (d - rest) * k * G.alpha;
      ux = dx / d; uy = dy / d;
      a.vx += ux * f * 0.5; a.vy += uy * f * 0.5;
      b.vx -= ux * f * 0.5; b.vy -= uy * f * 0.5;
    }
    for (i = 0; i < n; i++) {
      a = nodes[i];
      for (j = i + 1; j < n; j++) {
        b = nodes[j];
        dx = b.x - a.x; dy = b.y - a.y;
        var d2 = dx * dx + dy * dy;
        if (d2 > 46000 || d2 < 0.01) continue;
        var dd = Math.sqrt(d2);
        f = Math.min(70, 560 / d2) * G.alpha;
        ux = dx / dd; uy = dy / dd;
        a.vx -= ux * f; a.vy -= uy * f;
        b.vx += ux * f; b.vy += uy * f;
      }
    }
    var pad = 24;
    for (i = 0; i < n; i++) {
      a = nodes[i];
      if (G.drag && G.drag.id === a.id) { a.vx = 0; a.vy = 0; continue; }
      a.vx *= 0.84; a.vy *= 0.84;
      var sp = Math.sqrt(a.vx * a.vx + a.vy * a.vy);
      if (sp > 24) { a.vx = a.vx / sp * 24; a.vy = a.vy / sp * 24; }
      a.x += a.vx; a.y += a.vy;
      if (a.x < pad) { a.x = pad; a.vx = Math.abs(a.vx) * 0.4; }
      if (a.x > G.w - pad) { a.x = G.w - pad; a.vx = -Math.abs(a.vx) * 0.4; }
      if (a.y < pad) { a.y = pad; a.vy = Math.abs(a.vy) * 0.4; }
      if (a.y > G.h - pad) { a.y = G.h - pad; a.vy = -Math.abs(a.vy) * 0.4; }
    }
    G.alpha *= 0.985;
    if (G.alpha < 0.01) G.alpha = 0.01;
  }

  function nodeVisible(nd) {
    if (nd.kind === 'tag') return !B.legendOff.tag;
    if (nd.kind === 'ghost') return !B.legendOff.ghost;
    var t = (nd.note && nd.note.type) || 'note';
    return !B.legendOff[t];
  }
  function matchNode(nd, q) {
    if (!q) return true;
    var s = (nd.label || '').toLowerCase();
    if (s.indexOf(q) !== -1) return true;
    if (nd.kind === 'note' && nd.note) {
      if ((nd.note.tags || []).join(' ').toLowerCase().indexOf(q) !== -1) return true;
      if (String(nd.note.body || '').toLowerCase().indexOf(q) !== -1) return true;
    }
    return false;
  }

  function draw() {
    var cv = $('br-canvas');
    if (!cv || !cv.getContext) return;
    var ctx = cv.getContext('2d');
    var dark = doc.documentElement.getAttribute('data-theme') === 'dark';
    ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
    ctx.clearRect(0, 0, G.w, G.h);
    var q = B.q.trim().toLowerCase();
    var sel = B.selected;
    var neighbor = {};
    if (sel) {
      G.edges.forEach(function (e) {
        if (e.a === sel) neighbor[e.b] = 1;
        if (e.b === sel) neighbor[e.a] = 1;
      });
    }
    ctx.save();
    ctx.translate(G.panX, G.panY);
    ctx.scale(G.zoom, G.zoom);

    // 엣지
    G.edges.forEach(function (e) {
      var a = G.byId[e.a], b = G.byId[e.b];
      if (!a || !b || !nodeVisible(a) || !nodeVisible(b)) return;
      var hot = sel && (e.a === sel || e.b === sel);
      if (e.kind === 'rel' && !hot) return;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      if (hot) {
        ctx.strokeStyle = dark ? 'rgba(79,182,140,.95)' : 'rgba(15,81,50,.85)';
        ctx.lineWidth = 2 / G.zoom;
        ctx.setLineDash([]);
      } else if (e.kind === 'tag') {
        ctx.strokeStyle = dark ? 'rgba(255,255,255,.12)' : 'rgba(20,22,25,.12)';
        ctx.lineWidth = 1 / Math.max(0.7, G.zoom);
        ctx.setLineDash([3 / G.zoom, 3 / G.zoom]);
      } else if (e.kind === 'ghost') {
        ctx.strokeStyle = dark ? 'rgba(255,255,255,.10)' : 'rgba(20,22,25,.10)';
        ctx.lineWidth = 1 / Math.max(0.7, G.zoom);
        ctx.setLineDash([2 / G.zoom, 4 / G.zoom]);
      } else {
        ctx.strokeStyle = dark ? 'rgba(255,255,255,.20)' : 'rgba(20,22,25,.20)';
        ctx.lineWidth = 1.2 / Math.max(0.7, G.zoom);
        ctx.setLineDash([]);
      }
      ctx.stroke();
    });
    ctx.setLineDash([]);

    // 노드
    var labelCand = [];
    G.nodes.forEach(function (nd) {
      if (!nodeVisible(nd)) return;
      var dim = q && !matchNode(nd, q);
      var color = nd.kind === 'tag' ? TYPES.tag.color : nd.kind === 'ghost' ? TYPES.ghost.color
        : (TYPES[(nd.note && nd.note.type) || 'note'] || TYPES.note).color;
      ctx.globalAlpha = dim ? 0.16 : 1;
      ctx.beginPath();
      ctx.arc(nd.x, nd.y, nd.r, 0, Math.PI * 2);
      if (nd.kind === 'ghost') {
        ctx.fillStyle = dark ? '#1D2124' : '#F2F2EE';
        ctx.fill();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (nd.kind === 'tag') {
        ctx.fillStyle = color;
        ctx.globalAlpha = dim ? 0.16 : 0.55;
        ctx.fill();
      } else {
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = dark ? 'rgba(14,16,18,.85)' : 'rgba(255,255,255,.9)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      if (nd.id === sel) {
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(nd.x, nd.y, nd.r + 4 / G.zoom, 0, Math.PI * 2);
        ctx.strokeStyle = dark ? '#4FB68C' : '#0F5132';
        ctx.lineWidth = 2 / G.zoom;
        ctx.stroke();
      }
      if (q && !dim && nd.id !== sel) {
        ctx.beginPath();
        ctx.arc(nd.x, nd.y, nd.r + 3 / G.zoom, 0, Math.PI * 2);
        ctx.strokeStyle = '#D9B65E';
        ctx.lineWidth = 1.6 / G.zoom;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      var wantLabel = nd.id === sel || neighbor[nd.id] || (q && !dim) || nd.kind === 'tag' || nd.deg >= 3 || G.nodes.length <= 30;
      if (wantLabel) {
        labelCand.push({
          nd: nd, dim: dim,
          pri: nd.id === sel ? 0 : neighbor[nd.id] ? 1 : (q && !dim) ? 2 : nd.kind === 'tag' ? 3 : 4 - Math.min(3, nd.deg)
        });
      }
    });
    // 라벨: 겹치면 건너뛰고, 중요한 노드부터
    labelCand.sort(function (a, b2) { return a.pri - b2.pri || b2.nd.deg - a.nd.deg; });
    var placed = [], budget = 60;
    labelCand.forEach(function (c) {
      if (budget <= 0) return;
      var nd = c.nd;
      ctx.font = (11 / G.zoom) + 'px -apple-system,"Noto Sans KR","Apple SD Gothic Neo",sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      var text = J.clip(nd.label, 16);
      var tw = ctx.measureText(text).width;
      var ty = nd.y + nd.r + 3 / G.zoom;
      var box = { x: nd.x - tw / 2 - 2 / G.zoom, y: ty - 1 / G.zoom, w: tw + 4 / G.zoom, h: 12 / G.zoom };
      for (var i = 0; i < placed.length; i++) {
        var p2 = placed[i];
        if (box.x < p2.x + p2.w && box.x + box.w > p2.x && box.y < p2.y + p2.h && box.y + box.h > p2.y) {
          if (c.pri > 1) return;
        }
      }
      placed.push(box);
      budget--;
      ctx.globalAlpha = c.dim ? 0.2 : 1;
      if (!dark) {
        ctx.fillStyle = 'rgba(247,247,245,.82)';
        ctx.fillRect(box.x, box.y, box.w, box.h);
      }
      ctx.fillStyle = nd.kind === 'tag' ? (dark ? '#9BA1A4' : '#697077') : (dark ? '#F3F4F1' : '#141619');
      ctx.fillText(text, nd.x, ty);
      ctx.globalAlpha = 1;
    });
    ctx.restore();
  }

  function dist(a, b) { var dx = a.x - b.x, dy = a.y - b.y; return Math.sqrt(dx * dx + dy * dy); }
  function toWorld(x, y) { return { x: (x - G.panX) / G.zoom, y: (y - G.panY) / G.zoom }; }
  function hitTest(x, y, tol) {
    for (var i = G.nodes.length - 1; i >= 0; i--) {
      var nd = G.nodes[i];
      if (!nodeVisible(nd)) continue;
      var dx = nd.x - x, dy = nd.y - y;
      if (dx * dx + dy * dy <= Math.pow(nd.r + tol, 2)) return nd;
    }
    return null;
  }
  function neighborsOf(id) {
    var seen = {}, out = [];
    G.edges.forEach(function (e) {
      var other = e.a === id ? e.b : (e.b === id ? e.a : '');
      if (!other || seen[other]) return;
      seen[other] = 1;
      if (G.byId[other]) out.push(G.byId[other]);
    });
    return out;
  }

  function bindCanvas() {
    var cv = $('br-canvas');
    if (!cv || G.bound) return;
    G.bound = true;
    function pos(e) {
      var r = cv.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    function onDown(e) {
      var p = pos(e);
      G.pointers[e.pointerId] = p;
      var ids = Object.keys(G.pointers);
      if (ids.length === 2) {
        var a = G.pointers[ids[0]], b = G.pointers[ids[1]];
        G.pinch = { d: dist(a, b) || 1, zoom: G.zoom, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, panX: G.panX, panY: G.panY };
        G.drag = null; G.panStart = null;
        return;
      }
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
      G.downAt = p;
      G.zoomMoved = 0;
      var wpt = toWorld(p.x, p.y);
      var hit = hitTest(wpt.x, wpt.y, 14 / G.zoom);
      if (hit) {
        G.drag = { id: hit.id };
        hit.x = wpt.x; hit.y = wpt.y; hit.vx = 0; hit.vy = 0;
        G.alpha = Math.max(G.alpha, 0.55);
        startSim();
      } else {
        G.drag = null;
        G.panStart = { x: p.x, y: p.y, panX: G.panX, panY: G.panY };
      }
    }
    function onMove(e) {
      if (!G.pointers[e.pointerId]) return;
      e.preventDefault();
      var prev = G.pointers[e.pointerId];
      var p = pos(e);
      G.pointers[e.pointerId] = p;
      var ids = Object.keys(G.pointers);
      if (ids.length === 2 && G.pinch) {
        var a = G.pointers[ids[0]], b = G.pointers[ids[1]];
        var d = dist(a, b) || 1;
        var z = Math.max(0.45, Math.min(2.8, G.pinch.zoom * (d / G.pinch.d)));
        var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        var wx = (G.pinch.mx - G.pinch.panX) / G.pinch.zoom;
        var wy = (G.pinch.my - G.pinch.panY) / G.pinch.zoom;
        G.zoom = z;
        G.panX = mx - wx * z;
        G.panY = my - wy * z;
        G.zoomMoved = 1;
        scheduleDraw();
        return;
      }
      if (G.drag) {
        var wpt = toWorld(p.x, p.y);
        var nd = G.byId[G.drag.id];
        if (nd) { nd.x = wpt.x; nd.y = wpt.y; }
        G.alpha = Math.max(G.alpha, 0.5);
        return;
      }
      if (G.panStart) {
        G.panX = G.panStart.panX + (p.x - G.panStart.x);
        G.panY = G.panStart.panY + (p.y - G.panStart.y);
        G.zoomMoved = 1;
        scheduleDraw();
      }
    }
    function onUp(e) {
      var p = pos(e);
      delete G.pointers[e.pointerId];
      if (Object.keys(G.pointers).length < 2) G.pinch = 0;
      var wasDrag = G.drag;
      var downAt = G.downAt || p;
      G.drag = null; G.panStart = null;
      var moved = Math.abs(p.x - downAt.x) + Math.abs(p.y - downAt.y);
      if (!G.zoomMoved && moved < 10) {
        var wpt = toWorld(p.x, p.y);
        var hit = (wasDrag && G.byId[wasDrag.id]) || hitTest(wpt.x, wpt.y, 14 / G.zoom);
        if (hit) selectNode(hit);
        else { B.selected = ''; B.preview = ''; renderPreview(); scheduleDraw(); }
      } else if (wasDrag) {
        G.alpha = Math.max(G.alpha, 0.45);
        startSim();
      }
      G.zoomMoved = 0;
    }
    function onWheel(e) {
      e.preventDefault();
      var r = cv.getBoundingClientRect();
      var mx = e.clientX - r.left, my = e.clientY - r.top;
      var wx = (mx - G.panX) / G.zoom, wy = (my - G.panY) / G.zoom;
      var z = Math.max(0.45, Math.min(2.8, G.zoom * (e.deltaY < 0 ? 1.12 : 0.89)));
      G.zoom = z;
      G.panX = mx - wx * z;
      G.panY = my - wy * z;
      scheduleDraw();
    }
    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', onUp);
    cv.addEventListener('wheel', onWheel, { passive: false });
  }

  function zoomBy(f) {
    var cx = G.w / 2, cy = G.h / 2;
    var wx = (cx - G.panX) / G.zoom, wy = (cy - G.panY) / G.zoom;
    G.zoom = Math.max(0.45, Math.min(2.8, G.zoom * f));
    G.panX = cx - wx * G.zoom;
    G.panY = cy - wy * G.zoom;
    scheduleDraw();
  }

  function selectNode(nd) {
    if (nd.kind === 'ghost') {
      B.selected = nd.id;
      scheduleDraw();
      newNote(String(nd.label || ''), '');
      return;
    }
    B.selected = nd.id;
    B.preview = nd.kind === 'note' ? nd.refId : '';
    renderPreview();
    scheduleDraw();
  }

  function renderPreview() {
    var host = $('br-node-preview');
    if (!host) return;
    var sel = G.byId[B.selected];
    if (!sel) {
      host.innerHTML = '';
      return;
    }
    var nb = neighborsOf(sel.id);
    var head = '';
    if (sel.kind === 'note' && sel.note) {
      var n = sel.note;
      var tp = TYPES[n.type] || TYPES.note;
      head =
        '<div class="br-preview">' +
        '<div class="br-bp-head"><span class="br-dot" style="background:' + tp.color + '"></span>' +
        '<div class="grow"><b>' + J.esc(n.title) + '</b>' +
        '<span class="xs muted">' + tp.emoji + ' ' + tp.label + ' · ' + J.fmtDay(n.updatedAt || n.createdAt || Date.now()) + ' · 연결 ' + nb.length + '</span></div>' +
        '<button class="btn primary sm" data-br-open="' + n.id + '">열기</button></div>' +
        '<div class="br-bp-body">' + J.esc(J.clip(J.plain(n.body), 160)) + '</div>' +
        (nb.length ? '<div class="br-bp-chips">' + nb.slice(0, 6).map(function (x) {
          return '<button class="br-mini" data-br-goto="' + x.id + '">' + J.esc(J.clip(x.label, 14)) + '</button>';
        }).join('') + (nb.length > 6 ? '<span class="xs muted">외 ' + (nb.length - 6) + '</span>' : '') + '</div>' : '') +
        '</div>';
    } else if (sel.kind === 'tag') {
      var tagged = nb.filter(function (x) { return x.kind === 'note'; });
      head =
        '<div class="br-preview">' +
        '<div class="br-bp-head"><span class="br-dot" style="background:' + TYPES.tag.color + '"></span>' +
        '<div class="grow"><b>#' + J.esc(sel.label) + '</b><span class="xs muted">태그 · 노트 ' + tagged.length + '개</span></div>' +
        '<button class="btn ghost sm" data-br-tagq="' + J.esc(sel.label) + '">노트 보기</button></div>' +
        (tagged.length ? '<div class="br-bp-chips">' + tagged.slice(0, 8).map(function (x) {
          return '<button class="br-mini" data-br-open="' + x.refId + '">' + J.esc(J.clip(x.label, 16)) + '</button>';
        }).join('') + '</div>' : '') +
        '</div>';
    } else {
      host.innerHTML = '';
      return;
    }
    host.innerHTML = head;
    host.querySelectorAll('[data-br-open]').forEach(function (b) {
      b.addEventListener('click', function () { openNote(b.dataset.brOpen); });
    });
    host.querySelectorAll('[data-br-goto]').forEach(function (b) {
      b.addEventListener('click', function () {
        var nd = G.byId[b.dataset.brGoto];
        if (nd) selectNode(nd);
      });
    });
    host.querySelectorAll('[data-br-tagq]').forEach(function (b) {
      b.addEventListener('click', function () {
        B.nq = '#' + b.dataset.brTagq;
        $('br-nq') && ($('br-nq').value = B.nq);
        showView('notes');
      });
    });
  }

  /* =====================================================
     6) 화면 · 뷰
     ===================================================== */
  function showView(v) {
    B.view = v || 'graph';
    if (!doc) return;
    doc.querySelectorAll('#br-tabs [data-brtab]').forEach(function (b) {
      b.classList.toggle('on', b.dataset.brtab === B.view);
    });
    var map = { graph: 'br-graph-view', notes: 'br-notes-view', ask: 'br-ask-view', sync: 'br-sync-view', note: 'br-note-view', facts: 'br-facts-view' };
    Object.keys(map).forEach(function (k) {
      var el = $(map[k]);
      if (el) el.hidden = k !== B.view;
    });
    if (B.view === 'graph') {
      renderStats(); renderLegend(); renderPreview();
      root.requestAnimationFrame(function () { sizeCanvas(); startSim(); });
    }
    if (B.view === 'notes') renderList();
    if (B.view === 'ask') renderAsk();
    if (B.view === 'sync') renderSync();
    if (B.view === 'facts') renderFactsView();
  }

  /* ---------- 🔑 핵심 사실 (mem0 · v1.5.0) ---------- */
  function renderFactsView() {
    var host = $('br-facts-body');
    if (!host) return;
    try {
      if (J.mem0) J.mem0.sync(B.data.notes);
      if (J.mem0 && J.mem0.render) { J.mem0.render(host); return; }
    } catch (e) {}
    host.innerHTML = '<p class="xs muted">핵심 사실 엔진을 불러오지 못했습니다.</p>';
  }

  function renderStats() {
    var host = $('br-stats');
    if (!host) return;
    var empty = $('br-empty');
    if (empty) empty.hidden = B.data.notes.length > 0;
    var links = 0, tags = 0, tagSeen = {};
    B.data.notes.forEach(function (n) {
      links += parseLinks(n.body).length;
      noteTags(n).forEach(function (t) { if (!tagSeen[t.toLowerCase()]) { tagSeen[t.toLowerCase()] = 1; tags++; } });
    });
    host.innerHTML =
      '<span class="br-stat"><b>' + B.data.notes.length + '</b> 노트</span>' +
      '<span class="br-stat"><b>' + links + '</b> 링크</span>' +
      '<span class="br-stat"><b>' + tags + '</b> 태그</span>' +
      '<span class="br-stat muted">' + (G.nodes.length ? G.nodes.length : B.data.notes.length + tags) + ' 노드</span>';
  }

  function renderLegend() {
    var host = $('br-legend');
    if (!host) return;
    var counts = {};
    var tagSet = {};
    B.data.notes.forEach(function (n) {
      var t = n.type || 'note';
      counts[t] = (counts[t] || 0) + 1;
      noteTags(n).forEach(function (tg) { tagSet[tg.toLowerCase()] = 1; });
    });
    counts['#'] = Object.keys(tagSet).length;
    var ghosts = G.nodes.filter(function (n) { return n.kind === 'ghost'; }).length;
    var html = TYPE_ORDER.map(function (t) {
      var on = !B.legendOff[t];
      return '<button class="chip sm br-lg' + (on ? ' on' : '') + '" data-brtype="' + t + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        '<span class="br-dot" style="background:' + TYPES[t].color + '"></span>' + TYPES[t].label + ' <b>' + (counts[t] || 0) + '</b></button>';
    }).join('');
    html += '<button class="chip sm br-lg' + (!B.legendOff.tag ? ' on' : '') + '" data-brtype="tag"><span class="br-dot" style="background:' + TYPES.tag.color + '"></span>태그 <b>' + (counts['#'] || 0) + '</b></button>';
    if (ghosts) html += '<button class="chip sm br-lg' + (!B.legendOff.ghost ? ' on' : '') + '" data-brtype="ghost"><span class="br-dot" style="background:' + TYPES.ghost.color + '"></span>빈 링크 <b>' + ghosts + '</b></button>';
    host.innerHTML = html;
    host.querySelectorAll('[data-brtype]').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = b.dataset.brtype;
        B.legendOff[t] = !B.legendOff[t];
        b.classList.toggle('on', !B.legendOff[t]);
        b.setAttribute('aria-pressed', !B.legendOff[t] ? 'true' : 'false');
        scheduleDraw();
      });
    });
  }

  function renderList() {
    var host = $('br-list');
    if (!host) return;
    var q = (B.nq || '').trim().toLowerCase();
    var list = B.data.notes.slice().sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
    if (B.typeFilter) list = list.filter(function (n) { return (n.type || 'note') === B.typeFilter; });
    if (q) {
      var bare = q.replace(/^#/, '');
      var terms = tokens(q);
      list = list.filter(function (n) {
        var hay = (n.title + ' ' + (n.body || '') + ' ' + (n.tags || []).join(' ')).toLowerCase();
        if (hay.indexOf(bare) !== -1) return true;
        if (!terms.length) return false;
        return terms.some(function (t) { return hay.indexOf(t) !== -1; });
      });
    }
    // 종류 필터 칩
    var tf = $('br-typefilter');
    if (tf) {
      var counts = { '': B.data.notes.length };
      B.data.notes.forEach(function (n) { var t = n.type || 'note'; counts[t] = (counts[t] || 0) + 1; });
      tf.innerHTML = '<button class="chip sm' + (!B.typeFilter ? ' on' : '') + '" data-brtype="">전체 ' + counts[''] + '</button>' +
        TYPE_ORDER.filter(function (t) { return counts[t]; }).map(function (t) {
          return '<button class="chip sm' + (B.typeFilter === t ? ' on' : '') + '" data-brtype="' + t + '">' + TYPES[t].emoji + ' ' + TYPES[t].label + ' ' + counts[t] + '</button>';
        }).join('');
      tf.querySelectorAll('[data-brtype]').forEach(function (b) {
        b.addEventListener('click', function () { B.typeFilter = b.dataset.brtype; renderList(); });
      });
    }
    if (!list.length) {
      host.innerHTML = '<div class="room-empty"><div class="big">🧠</div><b>노트가 없습니다</b><br>' +
        '<span class="xs">＋ 새 노트로 직접 쓰거나, 🔄 가져오기에서 내 앱 자료를 연결하세요.</span></div>';
      return;
    }
    host.innerHTML = list.map(function (n) {
      var tp = TYPES[n.type] || TYPES.note;
      var tg = noteTags(n);
      var back = backlinksOf(n).length;
      return '<button class="br-card" data-br-note="' + n.id + '">' +
        '<div class="br-card-top"><span class="br-emoji" style="background:' + hexA(tp.color, 0.14) + ';color:' + tp.color + '">' + tp.emoji + '</span>' +
        '<div class="grow"><b>' + J.esc(n.title) + '</b>' +
        '<p>' + J.esc(J.clip(J.plain(n.body), 96)) + '</p></div></div>' +
        '<div class="br-meta">' +
        (tg.slice(0, 3).map(function (t) { return '<span class="br-tag">#' + J.esc(t) + '</span>'; }).join('')) +
        '<span class="br-dim">연결 ' + (parseLinks(n.body).length + tg.length) + '</span>' +
        (back ? '<span class="br-dim">백링크 ' + back + '</span>' : '') +
        '<span class="br-dim">' + J.fmtDay(n.updatedAt || n.createdAt || Date.now()) + '</span>' +
        '</div></button>';
    }).join('');
    host.querySelectorAll('[data-br-note]').forEach(function (b) {
      b.addEventListener('click', function () { openNote(b.dataset.brNote); });
    });
  }

  function hexA(hex, a) {
    var h = String(hex || '#10A37F').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }

  /* ---------- 노트 본문 렌더 (위키링크 · 태그를 버튼으로) ---------- */
  function renderBody(body) {
    var tokensArr = [];
    var s = String(body || '');
    s = s.replace(/\[\[([^\[\]\n]{1,80})\]\]/g, function (_, t) {
      tokensArr.push({ k: 'L', t: cleanTitle(t) });
      return '\u0001L' + (tokensArr.length - 1) + '\u0001';
    });
    s = s.replace(/(^|[\s(\[,;:'"“”‘’>])#([0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ_-]{1,24})/g, function (m, pre, tag) {
      tokensArr.push({ k: 'T', t: tag });
      return pre + '\u0001T' + (tokensArr.length - 1) + '\u0001';
    });
    var html = J.md(s);
    html = html.replace(/\u0001([LT])(\d+)\u0001/g, function (_, k, i) {
      var tk = tokensArr[+i];
      if (!tk) return '';
      if (tk.k === 'L') return '<button type="button" class="br-wl" data-wl="' + J.esc(tk.t) + '">' + J.esc(tk.t) + '</button>';
      return '<button type="button" class="br-tg" data-tg="' + J.esc(tk.t) + '">#' + J.esc(tk.t) + '</button>';
    });
    return html;
  }

  function backlinksOf(n) {
    var k = normTitle(n.title);
    return B.data.notes.filter(function (x) {
      if (x.id === n.id) return false;
      return parseLinks(x.body).some(function (t) { return normTitle(t) === k; });
    });
  }
  function relatedOf(n) {
    var myTags = noteTags(n).map(function (t) { return t.toLowerCase(); });
    var myKeys = {};
    tokens(n.title).forEach(function (t) { if (!STOP[t]) myKeys[t] = 1; });
    tokens(J.clip(n.body, 1200)).slice(0, 60).forEach(function (t) { if (!STOP[t]) myKeys[t] = 1; });
    return B.data.notes.filter(function (x) { return x.id !== n.id; }).map(function (x) {
      var s = 0, why = [];
      var xt = noteTags(x).map(function (t) { return t.toLowerCase(); });
      var shared = myTags.filter(function (t) { return xt.indexOf(t) !== -1; });
      if (shared.length) { s += shared.length * 3; why.push('#' + shared[0]); }
      var xk = tokens(x.title).filter(function (t) { return !STOP[t]; });
      var common = xk.filter(function (t) { return myKeys[t]; });
      if (common.length) { s += Math.min(3, common.length); why.push(common.slice(0, 2).join(' · ')); }
      return { note: x, score: s, why: why };
    }).filter(function (r) { return r.score > 0; })
      .sort(function (a, b) { return b.score - a.score || (b.note.updatedAt || 0) - (a.note.updatedAt || 0); })
      .slice(0, 5);
  }

  function openNote(id) {
    var n = byId(id);
    if (!n) return;
    B.selected = 'n:' + id;
    B.preview = id;
    B.view = 'note';
    showView('note');
    renderNoteDetail(n);
  }

  function renderNoteDetail(n) {
    var host = $('br-note-body');
    if (!host) return;
    var tp = TYPES[n.type] || TYPES.note;
    var back = backlinksOf(n);
    var rel = relatedOf(n);
    var tg = noteTags(n);
    host.innerHTML =
      '<div class="row" style="gap:6px;align-items:center;margin-top:6px">' +
      '<button class="icon-btn" id="br-note-back" aria-label="뒤로">←</button>' +
      '<div class="grow"><h3 class="br-note-title">' + J.esc(n.title) + '</h3>' +
      '<span class="xs muted">' + tp.emoji + ' ' + tp.label + ' · ' + J.fmtDay(n.updatedAt || n.createdAt || Date.now()) + ' ' + J.fmtTime(n.updatedAt || n.createdAt || Date.now()) + '</span></div>' +
      '<button class="icon-btn" id="br-note-edit" aria-label="수정">✎</button>' +
      '</div>' +
      (tg.length ? '<div class="chips" style="padding:10px 0 0">' + tg.map(function (t) {
        return '<button class="chip sm" data-tg="' + J.esc(t) + '">#' + J.esc(t) + '</button>';
      }).join('') + '</div>' : '') +
      '<div class="card br-note-card"><div class="br-note-text">' + renderBody(n.body) + '</div></div>' +
      '<div id="br-note-facts"></div>' +
      '<div class="sec-head" style="padding:0;margin:18px 0 8px"><h3>이 노트를 연결한 자료</h3><span>백링크 ' + back.length + '</span></div>' +
      (back.length ? back.map(noteRow) : '<p class="xs muted" style="padding:2px 0 6px">아직 이 노트를 [[링크]]한 노트가 없습니다. 다른 노트에서 [[' + J.esc(J.clip(n.title, 24)) + ']]를 쓰면 자동으로 연결됩니다.</p>') +
      '<div class="sec-head" style="padding:0;margin:18px 0 8px"><h3>관련 자료</h3><span>공통 태그·키워드</span></div>' +
      (rel.length ? rel.map(function (r) {
        return noteRow(r.note, r.why.join(' · '));
      }).join('') : '<p class="xs muted" style="padding:2px 0 6px">공통 태그나 키워드가 있는 노트가 아직 없습니다.</p>') +
      '<div class="row wrap" style="margin-top:18px;gap:8px">' +
      '<button class="btn soft sm" id="br-note-edit2">✎ 수정</button>' +
      '<button class="btn ghost sm" id="br-note-copylink">[[링크]] 복사</button>' +
      '<button class="btn ghost sm" id="br-note-md">.md 저장</button>' +
      '<button class="btn primary sm" id="br-note-ask">🧠 이 노트로 묻기</button>' +
      '<button class="btn ghost sm" id="br-note-del" style="color:var(--danger)">삭제</button>' +
      '</div>' +
      '<div style="height:20px"></div>';

    try {
      if (J.mem0 && J.mem0.renderNote) {
        J.mem0.sync(B.data.notes);
        J.mem0.renderNote(host.querySelector('#br-note-facts'), n);
      }
    } catch (eF) {}
    host.querySelectorAll('[data-wl]').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = b.dataset.wl;
        var target = byTitle(t);
        if (target) openNote(target.id);
        else newNote(t, '');
      });
    });
    host.querySelectorAll('[data-tg]').forEach(function (b) {
      b.addEventListener('click', function () {
        B.nq = '#' + b.dataset.tg;
        if ($('br-nq')) $('br-nq').value = B.nq;
        showView('notes');
      });
    });
    host.querySelectorAll('[data-br-side]').forEach(function (b) {
      b.addEventListener('click', function () { openNote(b.dataset.brSide); });
    });
    host.querySelector('#br-note-back').addEventListener('click', function () { showView('notes'); });
    host.querySelector('#br-note-edit').addEventListener('click', function () { editSheet(n); });
    host.querySelector('#br-note-edit2').addEventListener('click', function () { editSheet(n); });
    host.querySelector('#br-note-copylink').addEventListener('click', function () { J.copy('[[' + n.title + ']]'); });
    host.querySelector('#br-note-md').addEventListener('click', function () {
      J.download(safeName(n.title) + '.md', noteToMd(n), 'text/markdown');
    });
    host.querySelector('#br-note-ask').addEventListener('click', function () {
      showView('ask');
      var ta = $('br-ask-in');
      if (ta) { ta.value = n.title + '에 대해 정리해줘'; }
    });
    host.querySelector('#br-note-del').addEventListener('click', function () {
      J.sheet({
        title: '노트 삭제',
        body: '<p class="small muted">「' + J.esc(n.title) + '」를 이 기기에서 지웁니다. 되돌릴 수 없습니다.</p>' +
          '<div class="row mt16" style="gap:8px"><button class="btn ghost grow" id="br-del-no">그만두기</button>' +
          '<button class="btn primary grow" id="br-del-yes" style="background:var(--danger)">삭제</button></div>',
        onMount: function (sheet) {
          sheet.querySelector('#br-del-no').addEventListener('click', J.closeSheet);
          sheet.querySelector('#br-del-yes').addEventListener('click', function () {
            removeNote(n.id);
            J.closeSheet();
            B.selected = ''; B.preview = '';
            G.built = false;
            showView('notes');
            J.toast('노트를 삭제했습니다');
          });
        }
      });
    });
  }

  function safeName(t) {
    return String(t || 'note').replace(/[\\/:*?"<>|\n\r\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'note';
  }

  function noteRow(n, why) {
    var tp = TYPES[n.type] || TYPES.note;
    return '<button class="br-row" data-br-side="' + n.id + '">' +
      '<span class="br-emoji sm" style="background:' + hexA(tp.color, 0.14) + ';color:' + tp.color + '">' + tp.emoji + '</span>' +
      '<span class="grow"><b>' + J.esc(n.title) + '</b>' +
      '<span class="br-dim">' + J.esc(why || (tp.label + ' · ' + J.fmtDay(n.updatedAt || n.createdAt || Date.now()))) + '</span></span>' +
      '<span class="go">›</span></button>';
  }

  /* ---------- 노트 편집 시트 ---------- */
  function editSheet(existing) {
    var isNew = !existing;
    var n = existing || { title: '', body: '', tags: [] };
    J.sheet({
      title: isNew ? '새 노트' : '노트 수정',
      body:
        '<label class="xs muted">제목</label>' +
        '<input id="br-ed-title" type="text" value="' + J.esc(n.title) + '" placeholder="예: 자동차 보험 정리" style="width:100%;margin:6px 0 12px;min-height:44px;border-radius:12px;border:1px solid var(--line-2);background:var(--surface);padding:0 12px;font-size:var(--fs);outline:0">' +
        '<label class="xs muted">내용 — 마크다운 · [[노트이름]] · #태그</label>' +
        '<textarea id="br-ed-body" rows="9" placeholder="예)\n#보험 #자동차\n매달 12,481원 자동이체.\n자세한 조건은 [[삼성화재 자동차보험]] 참고." style="width:100%;margin:6px 0 12px;border-radius:12px;border:1px solid var(--line-2);background:var(--surface);padding:12px;font-size:var(--fs);line-height:1.6;outline:0">' + J.esc(n.body) + '</textarea>' +
        '<label class="xs muted">태그 (쉼표로 구분)</label>' +
        '<input id="br-ed-tags" type="text" value="' + J.esc((n.tags || []).join(', ')) + '" placeholder="보험, 자동차" style="width:100%;margin:6px 0 16px;min-height:44px;border-radius:12px;border:1px solid var(--line-2);background:var(--surface);padding:0 12px;font-size:var(--fs);outline:0">' +
        '<button class="btn primary block" id="br-ed-save">저장</button>',
      onMount: function (sheet) {
        sheet.querySelector('#br-ed-save').addEventListener('click', function () {
          var title = cleanTitle(sheet.querySelector('#br-ed-title').value);
          if (!title) { J.toast('제목을 적어 주세요'); return; }
          var body = sheet.querySelector('#br-ed-body').value;
          var tags = sheet.querySelector('#br-ed-tags').value.split(',').map(function (s) { return cleanTitle(s).replace(/^#/, ''); }).filter(Boolean);
          if (isNew) {
            var res = upsertNote({ title: title, body: body, tags: tags, type: 'note' });
            res.note.locked = true;
            save();
            J.closeSheet();
            G.built = false;
            openNote(res.note.id);
          } else {
            n.title = title;
            n.locked = true;
            n.body = clipBody(body);
            n.tags = tags;
            n.updatedAt = Date.now();
            save();
            J.closeSheet();
            G.built = false;
            renderNoteDetail(n);
          }
          J.toast('저장했습니다');
        });
      }
    });
  }

  function newNote(title, body) {
    editSheet(null);
    var sheet = J._sheet && J._sheet.sheet;
    if (!sheet) return;
    if (title) sheet.querySelector('#br-ed-title').value = title;
    if (body) sheet.querySelector('#br-ed-body').value = body;
  }

  /* =====================================================
     7) 내 두뇌에 묻기 (RAG)
     ===================================================== */
  var ASK_EXAMPLES = ['내 보험은 뭘 보장하고 있지?', '요즘 내가 자주 고민한 것 정리해줘', '드림팀에서 만든 결과 요약해줘', '자동화로 뭘 해뒀지?'];

  function renderAsk() {
    var out = $('br-ask-out');
    var ex = $('br-ask-ex');
    if (ex && !ex.innerHTML) {
      ex.innerHTML = ASK_EXAMPLES.map(function (e) {
        return '<button class="chip sm" data-br-ex="' + J.esc(e) + '">' + J.esc(e) + '</button>';
      }).join('');
      ex.querySelectorAll('[data-br-ex]').forEach(function (b) {
        b.addEventListener('click', function () {
          var ta = $('br-ask-in');
          if (ta) ta.value = b.dataset.brEx;
        });
      });
    }
    if (!out) return;
    var a = B.ask;
    if (a.busy) {
      out.innerHTML = '<div class="card mt12"><div class="tools-status">🧠 내 볼트에서 근거를 찾고 답을 만드는 중…</div></div>';
      return;
    }
    if (!a.q) {
      out.innerHTML = '<div class="card mt12"><div class="card-title">이렇게 물어보세요</div>' +
        '<div class="card-sub">볼트에 있는 노트만 근거로 답합니다. 없는 내용은 찾지 못했다고 말합니다.</div>' +
        (B.data.notes.length ? '<p class="xs muted mt8">지금 볼트에 노트 ' + B.data.notes.length + '개가 있습니다.</p>'
          : '<p class="xs muted mt8">아직 노트가 없습니다. 🔄 가져오기에서 내 앱 자료를 먼저 연결하세요.</p>') +
        '</div>';
      return;
    }
    var hits = a.hits || [];
    out.innerHTML =
      '<div class="card mt12 br-answer">' +
      '<div class="card-title">🧠 답변 ' + (a.demo ? '<span class="pill" style="font-size:11px">기기 안 규칙 요약</span>' : '<span class="pill ok" style="font-size:11px">AI · 내 볼트 근거</span>') + '</div>' +
      '<p class="xs muted" style="margin-top:4px">질문: ' + J.esc(a.q) + '</p>' +
      '<div class="br-answer-body" id="br-ask-text">' + (a.answer ? renderBody(a.answer) : '<span class="typing"><i></i><i></i><i></i></span>') + '</div>' +
      '<div class="sec-head" style="padding:0;margin:14px 0 6px"><h3 style="font-size:var(--fs-sm)">근거 노트</h3><span>' + hits.length + '개</span></div>' +
      (hits.length ? hits.map(function (h) { return noteRow(h.note, (TYPES[h.note.type] || TYPES.note).label + ' · 점수 ' + h.score); }).join('')
        : '<p class="xs muted">근거로 쓸 노트를 찾지 못했습니다.</p>') +
      (a.answer ? '<div class="row wrap" style="margin-top:14px;gap:8px">' +
      '<button class="btn soft sm" id="br-ask-save">📝 노트로 저장</button>' +
      '<button class="btn ghost sm" id="br-ask-talk">💬 AI TALK로</button>' +
      '<button class="btn ghost sm" id="br-ask-dt">🚀 드림팀으로</button>' +
      '<button class="btn ghost sm" id="br-ask-copy">복사</button>' +
      '</div>' : '') +
      '</div>';

    out.querySelectorAll('[data-br-side]').forEach(function (b) {
      b.addEventListener('click', function () { openNote(b.dataset.brSide); });
    });
    out.querySelectorAll('[data-wl]').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = byTitle(b.dataset.wl);
        if (t) openNote(t.id); else newNote(b.dataset.wl, '');
      });
    });
    out.querySelectorAll('[data-tg]').forEach(function (b) {
      b.addEventListener('click', function () {
        B.nq = '#' + b.dataset.tg;
        if ($('br-nq')) $('br-nq').value = B.nq;
        showView('notes');
      });
    });
    var saveBtn = out.querySelector('#br-ask-save');
    if (saveBtn) saveBtn.addEventListener('click', saveAnswerNote);
    var talkBtn = out.querySelector('#br-ask-talk');
    if (talkBtn) talkBtn.addEventListener('click', function () {
      var text = a.q + '\n\n[내 두뇌 답변]\n' + a.answer + '\n\n[근거]\n' + (a.hits || []).map(function (h) { return '- ' + h.note.title; }).join('\n');
      J.app.go('talk');
      J.talk.start(text, {});
    });
    var dtBtn = out.querySelector('#br-ask-dt');
    if (dtBtn) dtBtn.addEventListener('click', function () {
      var text = a.q + '\n\n[내 두뇌 근거]\n' + (a.hits || []).map(function (h) { return '- ' + h.note.title + ': ' + J.clip(J.plain(h.note.body), 200); }).join('\n');
      J.app.go('dreamteam');
      var ta = $('dt-topic');
      if (ta) ta.value = text;
      J.dreamteam.start(text, {});
    });
    var copyBtn = out.querySelector('#br-ask-copy');
    if (copyBtn) copyBtn.addEventListener('click', function () { J.copy(a.answer); });
  }

  function saveAnswerNote() {
    var a = B.ask;
    if (!a || !a.answer) return;
    var body = a.answer + '\n\n**근거**\n' + (a.hits || []).map(function (h) { return '- [[' + h.note.title + ']]'; }).join('\n');
    var res = upsertNote({ title: '🧠 ' + J.clip(a.q, 56), body: body, type: 'answer', tags: ['두뇌답변'] });
    save();
    G.built = false;
    J.toast(res.created ? '답변을 새 노트로 저장했습니다' : '답변 노트를 갱신했습니다');
    if (B.view === 'ask') renderStats();
  }

  async function ask(q) {
    q = String(q == null ? '' : q).trim();
    if (!q) { J.toast('질문을 적어 주세요'); return; }
    var hits = search(q).slice(0, 6);
    B.ask = { q: q, busy: true, hits: hits, answer: '', demo: false, err: false, at: Date.now() };
    renderAsk();
    try {
      if (!J.hasAnyKey() || J.demoActive()) {
        await J.sleep(220);
        B.ask.busy = false;
        B.ask.answer = localAnswer(q, hits);
        B.ask.demo = true;
      } else {
        B.ask.busy = false;
        renderAsk();
        var text = await J.ai.ask({
          kind: 'brain',
          messages: [
            { role: 'system', content: '당신은 사용자의 개인 지식 볼트(두뇌)를 아는 비서입니다. 아래 [내 노트]만 근거로 답합니다. 근거에 없는 내용은 "볼트에서 찾지 못했습니다"라고 분명히 말합니다. 근거를 인용할 때는 [[노트제목]] 형식으로 씁니다. 한국어로 짧고 분명하게, 필요한 곳에 마크다운 표를 씁니다.' },
            { role: 'user', content: '[내 노트]\n' + (hits.length ? hits.map(function (h) { return '### ' + h.note.title + '\n' + J.clip(h.note.body, 1500); }).join('\n\n') : '(볼트가 비어 있음)') + '\n\n[질문]\n' + q }
          ],
          target: (J.parts ? J.parts.target('brain') : J.defaultTarget('fast')),
          maxTokens: 1400,
          onDelta: function (d) {
            B.ask.answer += d;
            B.ask.demo = false;
            var el = $('br-ask-text');
            if (el) el.innerHTML = renderBody(B.ask.answer);
          }
        });
        B.ask.answer = String(text || B.ask.answer || '');
      }
    } catch (e) {
      B.ask.busy = false;
      B.ask.answer = '⚠️ ' + J.aiFriendly(e);
      B.ask.err = true;
    }
    B.ask.busy = false;
    renderAsk();
  }
  B.askVault = ask;

  /* =====================================================
     8) 내 앱 자료 자동 연결 (동기화)
     ===================================================== */
  function inbox() { return J.readJSON(LS_INBOX, []) || []; }
  function pushInbox(item) {
    if (!item || !item.title) return null;
    var list = inbox();
    var key = item.key || ((item.type || 'note') + ':' + cleanTitle(item.title));
    list = list.filter(function (x) { return x.key !== key; });
    list.unshift({
      key: key,
      type: item.type || 'note',
      title: cleanTitle(item.title),
      body: clipBody(item.body || ''),
      at: item.at || Date.now()
    });
    if (list.length > MAX_INBOX) list = list.slice(0, MAX_INBOX);
    J.writeJSON(LS_INBOX, list);
    /* 파트 결과는 기다리지 않고 바로 두뇌 노트로 연결합니다(자동 연결) */
    try {
      upsertNote({ title: item.title, body: item.body, type: item.type || 'note', sourceKey: key, at: item.at || Date.now() });
      save();
      if (B.view === 'graph' || B.view === 'notes') { G.built = false; renderStats(); }
    } catch (ePush) {}
    return key;
  }
  B.push = pushInbox;

  function recipeList() {
    try { return JSON.parse((root.localStorage && root.localStorage.getItem(LS_RECIPES)) || '[]') || []; } catch (e) { return []; }
  }

  function collectSources() {
    var out = [], keySeen = {};
    function add(item) {
      var key = item.key || ((item.type || 'note') + ':' + cleanTitle(item.title));
      if (keySeen[key]) return;
      keySeen[key] = 1;
      out.push({
        key: key, type: item.type || 'note', title: cleanTitle(item.title),
        body: clipBody(item.body || ''), at: item.at || Date.now(),
        imported: !!B.data.notes.filter(function (n) { return n.sourceKey === key; })[0]
      });
    }
    // 1) 즉시 저장된 결과(훅)
    inbox().forEach(function (x) { add(x); });

    // 2) AI TALK 방(전체 대화가 남아 있음)
    var rooms = (J.ST && J.ST.rooms) || [];
    rooms.forEach(function (r) {
      var body = (r.messages || []).map(function (m) {
        if (m.type === 'sys') return '— ' + (m.text || '');
        if (m.type === 'user') return '**나**: ' + (m.text || '');
        var nm = (J.talkAI && m.who) ? J.talkAI(m.who).name : (m.who || 'AI');
        return '**' + nm + '**' + (m.role ? '(' + m.role + ')' : '') + ': ' + (m.text || '');
      }).join('\n\n');
      add({ key: 'talk:' + r.id, type: 'talk', title: r.title || 'AI TALK 대화', body: body, at: r.at });
    });

    // 3) 스튜디오 대화(세션)
    var sessions = (J.ST && J.ST.chat && J.ST.chat.sessions) || [];
    sessions.forEach(function (s) {
      if (!s.messages || !s.messages.length) return;
      var body = s.messages.map(function (m) {
        var who = m.role === 'user' ? '나' : (m.who || '자비스');
        return '**' + who + '**: ' + (m.text || '');
      }).join('\n\n');
      add({ key: 'chat:' + s.id, type: 'studio', title: s.title || '스튜디오 대화', body: body, at: s.at });
    });

    // 4) 기록(자비스·드림팀·허브 레시피 실행)
    ((J.ST && J.ST.history) || []).forEach(function (r) {
      var k = 'hist:' + r.kind + ':' + r.refId;
      if (keySeen['talk:' + r.refId] || keySeen['chat:' + r.refId] || keySeen['dt:' + r.refId]) return;
      var type = r.kind === 'dreamteam' ? 'dreamteam' : 'studio';
      add({ key: k, type: type, title: r.title, body: (r.summary || ''), at: r.at });
    });

    // 5) 자동화 레시피
    recipeList().forEach(function (r) {
      add({
        key: 'recipe:' + (r.id || r.name), type: 'recipe', title: '🧩 ' + (r.name || '자동화 레시피'),
        body: '**할 일**\n' + (r.prompt || '') + '\n\n**트리거**\n' + ({ manual: '지금 실행', share: '공유로 받을 때', time: '매일 아침' }[r.trigger] || '수동'),
        at: r.at
      });
    });
    return out;
  }

  function syncAll(items) {
    var list = items || collectSources();
    var created = 0, updated = 0, same = 0;
    list.forEach(function (it) {
      var r = upsertNote({ title: it.title, body: it.body, type: it.type, sourceKey: it.key, at: it.at, tags: [] });
      if (r.created) created++; else if (r.changed) updated++; else same++;
    });
    save();
    B.syncAt = Date.now();
    G.built = false;
    B.lastImported = { created: created, updated: updated, same: same, total: list.length, at: B.syncAt };
    return B.lastImported;
  }
  B.sync = function () { return syncAll(null); };

  function renderSync() {
    var host = $('br-sync-body');
    if (!host) return;
    var src = collectSources();
    var groups = { studio: [], dreamteam: [], talk: [], apk: [], recipe: [], note: [] };
    src.forEach(function (s) { (groups[s.type] || groups.note).push(s); });
    var rows = [
      { t: 'studio', label: '스튜디오 대화', emoji: '⚡' },
      { t: 'dreamteam', label: '드림팀 결과', emoji: '🚀' },
      { t: 'talk', label: 'AI TALK 결론', emoji: '💬' },
      { t: 'apk', label: 'APK 분석 결과', emoji: '🔍' },
      { t: 'recipe', label: '자동화 레시피', emoji: '🧩' }
    ];
    var newCount = src.filter(function (s) { return !s.imported; }).length;
    var last = B.lastImported;
    host.innerHTML =
      '<div class="card mt12">' +
      '<div class="card-title">🔄 내 앱 자료 자동 연결</div>' +
      '<div class="card-sub">JARVIS ONE 안에 쌓인 기록을 노트로 가져와 태그와 링크로 연결합니다. 이미 가져온 것은 내용이 바뀌었을 때만 갱신합니다.</div>' +
      '<div class="br-sync-rows">' + rows.map(function (r) {
        var n = groups[r.t].length;
        var done = groups[r.t].filter(function (x) { return x.imported; }).length;
        return '<div class="br-sync-row"><span class="br-emoji sm">' + r.emoji + '</span>' +
          '<span class="grow">' + r.label + '</span>' +
          '<span class="br-dim">' + (n ? done + '/' + n + ' 연결됨' : '없음') + '</span></div>';
      }).join('') + '</div>' +
      '<button class="btn primary block mt12" id="br-sync-go">' + (newCount ? '🔄 ' + newCount + '개 가져오기' : '🔄 새로 바뀐 것만 갱신') + '</button>' +
      (last ? '<p class="xs muted center" style="margin-top:8px">마지막 연결 ' + J.fmtWhen(last.at) + ' · 새로 ' + last.created + ' · 갱신 ' + last.updated + ' · 그대로 ' + last.same + '</p>' : '') +
      '</div>' +

      '<div class="card">' +
      '<div class="card-title">📥 폰의 파일 가져오기</div>' +
      '<div class="card-sub">.md · .txt · .json을 여러 개 한 번에 고를 수 있습니다. 읽기만 하고 원본은 건드리지 않습니다.</div>' +
      '<button class="btn soft block mt12" id="br-import">파일 고르기</button>' +
      '<input type="file" id="br-import-file" accept=".md,.markdown,.txt,.json,text/markdown,text/plain,application/json" multiple hidden>' +
      '<p class="xs muted" style="margin-top:8px">이 파일들은 서버로 올라가지 않고 이 기기 안에서만 읽습니다.</p>' +
      '</div>' +

      '<div class="card">' +
      '<div class="card-title">📤 볼트 내보내기</div>' +
      '<div class="card-sub">옵시디언에서 바로 열 수 있는 마크다운(프런트매터 + [[링크]] + #태그)과, 다시 가져오기용 JSON을 만듭니다.</div>' +
      '<div class="row wrap mt12" style="gap:8px">' +
      '<button class="btn soft sm" id="br-exp-md">📄 .md 내보내기</button>' +
      '<button class="btn ghost sm" id="br-exp-json">🧾 .json 내보내기</button>' +
      '</div>' +
      '<p class="xs muted" style="margin-top:8px">노트 ' + B.data.notes.length + '개 · 링크 ' + B.data.notes.reduce(function (a, n) { return a + parseLinks(n.body).length; }, 0) + '개</p>' +
      '</div>' +

      '<div class="card">' +
      '<div class="card-title">🔎 이식한 오픈소스 검증 <span class="pill" id="br-repos-when">' + (B.reposAt ? J.fmtWhen(B.reposAt) : '확인 전') + '</span></div>' +
      '<div class="card-sub">GitHub 공개 API로 스타·포크·최근 푸시·라이선스·아카이브를 확인합니다. 코드는 복사하지 않고 개념만 참고했습니다.</div>' +
      '<div id="br-repos" class="mt12"></div>' +
      '<button class="btn ghost sm block mt8" id="br-repos-refresh">GitHub에서 새로 확인</button>' +
      '</div>' +

      '<div class="card">' +
      '<div class="card-title">🔒 이렇게 동작합니다</div>' +
      '<div class="card-sub">노트·링크·그래프는 이 기기의 저장소(localStorage)에만 있습니다. 밖으로 나가는 것은 ① 내가 고른 AI 서비스로 보내는 질문 ② GitHub 공개 정보 조회뿐입니다. 파일 가져오기는 기기 안에서만 읽습니다.</div>' +
      '</div>';

    host.querySelector('#br-sync-go').addEventListener('click', function () {
      var btn = this;
      btn.disabled = true;
      var before = B.data.notes.length;
      var r = syncAll(src);
      btn.disabled = false;
      J.toast('노트 ' + (B.data.notes.length - before) + '개 추가 · ' + r.updated + '개 갱신');
      G.built = false;
      renderSync();
      renderStats();
    });
    host.querySelector('#br-import').addEventListener('click', function () { var f = $('br-import-file'); if (f) f.click(); });
    host.querySelector('#br-import-file').addEventListener('change', async function () {
      var files = Array.prototype.slice.call(this.files || []);
      this.value = '';
      if (!files.length) return;
      var added = await importFiles(files);
      J.toast(files.length + '개 파일에서 노트 ' + added + '개를 가져왔습니다');
      renderSync();
      renderStats();
    });
    host.querySelector('#br-exp-md').addEventListener('click', function () {
      J.download('jarvis-vault-' + ymd() + '.md', buildBundle(), 'text/markdown');
    });
    host.querySelector('#br-exp-json').addEventListener('click', function () {
      J.download('jarvis-vault-' + ymd() + '.json', buildJson(), 'application/json');
    });
    host.querySelector('#br-repos-refresh').addEventListener('click', function () { verifyRepos(true); });
    renderRepos();
    if (!B.repos) verifyRepos(false);
  }

  function ymd() {
    var d = new Date();
    return d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2);
  }
  function yamlVal(s) { return JSON.stringify(String(s == null ? '' : s)); }

  function noteToMd(n) {
    return '---\n' +
      'title: ' + yamlVal(n.title) + '\n' +
      'tags: [' + (noteTags(n) || []).map(yamlVal).join(', ') + ']\n' +
      'type: ' + (n.type || 'note') + '\n' +
      'created: ' + new Date(n.createdAt || Date.now()).toISOString() + '\n' +
      'updated: ' + new Date(n.updatedAt || Date.now()).toISOString() + '\n' +
      '---\n\n' + String(n.body || '') + '\n';
  }
  function buildBundle() {
    var out = ['<!-- JARVIS ONE 두뇌 볼트 · ' + new Date().toISOString() + ' · 노트 ' + B.data.notes.length + '개 -->', ''];
    B.data.notes.forEach(function (n) {
      out.push('<!-- jarvis-note -->');
      out.push(noteToMd(n));
    });
    return out.join('\n');
  }
  function buildJson() {
    return JSON.stringify({
      app: 'JARVIS ONE',
      kind: 'brain-vault',
      version: J.VERSION || '1.4.0',
      exportedAt: new Date().toISOString(),
      notes: B.data.notes.map(function (n) {
        return {
          title: n.title, body: n.body, tags: noteTags(n), type: n.type || 'note',
          links: parseLinks(n.body), sourceKey: n.sourceKey || '',
          createdAt: n.createdAt || Date.now(), updatedAt: n.updatedAt || Date.now()
        };
      })
    }, null, 2);
  }

  function parseBlock(block) {
    var meta = {}, body = String(block || '');
    var m = body.replace(/^\s+/, '').match(/^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/);
    if (m) {
      body = m[2];
      m[1].split('\n').forEach(function (line) {
        var i = line.indexOf(':');
        if (i < 0) return;
        var k = line.slice(0, i).trim().toLowerCase();
        var v = line.slice(i + 1).trim();
        if (k === 'tags') {
          var mm = v.match(/^\[(.*)\]$/);
          meta.tags = mm ? mm[1].split(',').map(function (s) {
            return cleanTitle(s.replace(/^["']|["']$/g, ''));
          }).filter(Boolean) : [];
        } else if (k === 'title') {
          meta.title = cleanTitle(v.replace(/^["']|["']$/g, ''));
        } else {
          meta[k] = v;
        }
      });
    }
    return { meta: meta, body: body.trim() };
  }

  function importJson(text, fallbackTitle) {
    var data;
    try { data = JSON.parse(text); } catch (e) { return 0; }
    var arr = [];
    if (Array.isArray(data)) arr = data;
    else if (data && Array.isArray(data.notes)) arr = data.notes;
    else if (data && typeof data === 'object') arr = [data];
    var added = 0;
    arr.forEach(function (it) {
      if (!it || typeof it !== 'object') return;
      var title = cleanTitle(it.title || it.name || it.subject || '');
      var body = typeof it.body === 'string' ? it.body : (typeof it.content === 'string' ? it.content : '');
      if (!title && !body) return;
      var tags = Array.isArray(it.tags) ? it.tags : [];
      var r = upsertNote({ title: title || fallbackTitle, body: body || ('```json\n' + JSON.stringify(it, null, 2) + '\n```'), tags: tags, type: 'note' });
      if (r.created) added++;
    });
    if (!arr.length) {
      upsertNote({ title: fallbackTitle, body: '```json\n' + text.slice(0, MAX_BODY) + '\n```', type: 'note' });
      added++;
    }
    return added;
  }

  async function importFiles(files) {
    var added = 0;
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      var name = f.name || 'note';
      var title = name.replace(/\.[a-z0-9]+$/i, '');
      var text = '';
      try { text = await J.fileToText(f); } catch (e) { continue; }
      if (/\.json$/i.test(name)) {
        added += importJson(text, title);
        continue;
      }
      if (/<!-- jarvis-note -->/.test(text)) {
        text.split(/^<!-- jarvis-note -->\s*$/m).forEach(function (chunk) {
          if (!chunk.trim()) return;
          var p = parseBlock(chunk);
          var r = upsertNote({
            title: p.meta.title || firstHeading(p.body) || title,
            body: p.body, tags: p.meta.tags || [], type: p.meta.type || 'note'
          });
          if (r.created) added++;
        });
        continue;
      }
      var one = parseBlock(text);
      upsertNote({
        title: one.meta.title || firstHeading(one.body) || title,
        body: one.body, tags: one.meta.tags || [],
        type: TYPES[one.meta.type] ? one.meta.type : 'note'
      });
      added++;
    }
    save();
    G.built = false;
    return added;
  }
  B.importFiles = importFiles;
  B.exportMd = function () {
    var text = buildBundle();
    J.download('jarvis-vault-' + ymd() + '.md', text, 'text/markdown');
    return text;
  };
  B.exportJson = function () { return buildJson(); };

  /* =====================================================
     9) GitHub 오픈소스 검증 (실시간 + 마지막 확인값)
     ===================================================== */
  var REPOS = [
    { full: 'logseq/logseq', stars: 45837, forks: 2901, pushed: '2026-12-09', license: 'AGPL-3.0', lang: 'Clojure', use: '마크다운 아웃라이너 · 블록 참조 · 백링크의 표준 사례' },
    { full: 'khoj-ai/khoj', stars: 38405, forks: 2586, pushed: '2026-08-02', license: 'AGPL-3.0', lang: 'Python', use: '내 문서를 근거로 답하는 RAG 세컨드 브레인 구조' },
    { full: 'markedjs/marked', stars: 37355, forks: 3895, pushed: '2026-12-08', license: 'NOASSERTION', lang: 'JavaScript', use: '마크다운 → HTML 변환 규칙 대조 (라이브러리 삽입 없음)' },
    { full: 'foambubble/foam', stars: 17524, forks: 795, pushed: '2026-12-09', license: 'NOASSERTION', lang: 'TypeScript', use: 'VSCode 세컨드 브레인 — 위키링크·태그·그래프 구성' },
    { full: 'cytoscape/cytoscape.js', stars: 11327, forks: 1706, pushed: '2026-12-09', license: 'MIT', lang: 'JavaScript', use: '노드·엣지 그래프 상호작용 설계 참고' },
    { full: 'dendronhq/dendron', stars: 7473, forks: 304, pushed: '2025-11-13', license: 'Apache-2.0', lang: 'TypeScript', use: '계층 노트(도트 노트)와 링크 자동 완성 구조' },
    { full: 'silverbulletmd/silverbullet', stars: 6772, forks: 573, pushed: '2026-12-09', license: 'MIT', lang: 'TypeScript', use: '마크다운이 곧 앱 — 로컬 우선 볼트 설계' },
    { full: 'jonschlinkert/gray-matter', stars: 4495, forks: 176, pushed: '2025-06-14', license: 'MIT', lang: 'JavaScript', use: 'YAML 프런트매터 파싱 규칙 (직접 구현)' },
    { full: 'vasturiano/force-graph', stars: 2179, forks: 286, pushed: '2026-11-27', license: 'MIT', lang: 'JavaScript', use: 'Canvas Force-Directed 렌더링·줌·드래그 방식' },
    { full: 'd3/d3-force', stars: 2019, forks: 398, pushed: '2026-12-08', license: 'ISC', lang: 'JavaScript', use: '반발력·스프링·감쇠 힘 모델 (직접 구현)' },
    { full: 'srid/neuron', stars: 1563, forks: 145, pushed: '2026-09-28', license: 'AGPL-3.0', lang: 'Haskell', use: 'Zettelkasten 양방향 링크의 최소 구현' }
  ];
  var REPO_DATE = '2026-12-10';

  function repoCardLive(r, live) {
    var lic = r.license === 'NOASSERTION' ? '기타(저장소 확인)' : (r.license || '없음');
    var ago = '';
    if (r.pushed) {
      var days = Math.round((Date.now() - new Date(r.pushed).getTime()) / 864e5);
      ago = days >= 0 ? days + '일 전' : '';
    }
    return '<div class="tool-card br-repo">' +
      '<div class="tc-head"><div class="grow"><div class="repo">' + J.esc(r.full) + '</div>' +
      '<div class="own">' + J.esc(r.lang || '언어 미상') + ' · ' + J.esc(lic) + (ago ? ' · ' + ago : '') + '</div></div></div>' +
      '<div class="tc-desc">' + J.esc(r.use) + '</div>' +
      '<div class="tc-checks">' +
      '<span class="tc-check ok">스타 ' + Number(r.stars || 0).toLocaleString() + '</span>' +
      '<span class="tc-check">포크 ' + Number(r.forks || 0).toLocaleString() + '</span>' +
      '<span class="tc-check">' + (r.pushed || '-') + '</span>' +
      '<span class="tc-check">' + J.esc(lic) + '</span>' +
      '</div>' +
      '<div class="tc-actions"><a class="btn ghost sm" href="https://github.com/' + r.full + '" target="_blank" rel="noopener">저장소 ↗</a></div>' +
      '</div>';
  }
  function renderRepos() {
    var host = $('br-repos');
    if (!host) return;
    var when = $('br-repos-when');
    if (when) when.textContent = B.reposAt ? J.fmtWhen(B.reposAt) : (REPO_DATE + ' 확인값');
    host.innerHTML = REPOS.map(function (r) { return repoCardLive(r, !!B.repos); }).join('') +
      '<div class="tc-note">' + (B.repos ? 'GitHub에서 방금 확인한 값입니다 · ' : REPO_DATE + ' GitHub 공개 정보 기준 · ') +
      '스타·포크·최근 활동·라이선스는 공개 정보입니다.</div>';
  }
  async function verifyRepos(force) {
    if (B.reposBusy) return;
    var cached = J.readJSON(LS_REPOS, null);
    if (!force && cached && cached.items && Date.now() - (cached.at || 0) < 12 * 3600e3) {
      B.repos = cached.items; B.reposAt = cached.at;
      applyRepos(B.repos);
      renderRepos();
      return;
    }
    B.reposBusy = true;
    var out = [], limitHit = false;
    for (var i = 0; i < REPOS.length; i++) {
      var r = REPOS[i];
      if (limitHit) { out.push(pick(r)); continue; }
      try {
        var res = await fetch('https://api.github.com/repos/' + r.full, { headers: { Accept: 'application/vnd.github+json' } });
        if (res.status === 403 || res.status === 429) { limitHit = true; out.push(pick(r)); continue; }
        if (!res.ok) { out.push(pick(r)); continue; }
        var d = await res.json();
        out.push({
          full: r.full, use: r.use,
          stars: d.stargazers_count || 0, forks: d.forks_count || 0,
          pushed: (d.pushed_at || '').slice(0, 10),
          license: d.license ? (d.license.spdx_id || d.license.name) : 'none',
          lang: d.language || r.lang, archived: !!d.archived
        });
      } catch (e) { out.push(pick(r)); }
      await J.sleep(120);
    }
    B.reposBusy = false;
    B.repos = out; B.reposAt = Date.now();
    applyRepos(out);
    J.writeJSON(LS_REPOS, { at: B.reposAt, items: out });
    renderRepos();
  }
  function pick(r) {
    return { full: r.full, use: r.use, stars: r.stars, forks: r.forks, pushed: r.pushed, license: r.license, lang: r.lang, archived: false };
  }
  function applyRepos(list) {
    list.forEach(function (x) {
      REPOS.forEach(function (r) { if (r.full === x.full) { r.stars = x.stars; r.forks = x.forks; r.pushed = x.pushed; r.license = x.license; } });
    });
  }

  /* =====================================================
     10) 초기화 · 내보내기 API
     ===================================================== */
  function bindUI() {
    if (!doc || B.__bound) return;
    B.__bound = 1;
    doc.querySelectorAll('#br-tabs [data-brtab]').forEach(function (b) {
      b.addEventListener('click', function () { showView(b.dataset.brtab); });
    });
    var q = $('br-q');
    if (q) q.addEventListener('input', function () { B.q = this.value; scheduleDraw(); });
    var nq = $('br-nq');
    if (nq) nq.addEventListener('input', function () { B.nq = this.value; renderList(); });
    var zi = $('br-zoom-in'); if (zi) zi.addEventListener('click', function () { zoomBy(1.25); });
    var zo = $('br-zoom-out'); if (zo) zo.addEventListener('click', function () { zoomBy(0.8); });
    var rl = $('br-relayout'); if (rl) rl.addEventListener('click', function () {
      layout(); G.alpha = 1; G.zoom = 1; G.panX = 0; G.panY = 0; startSim(); J.toast('다시 배치했습니다');
    });
    var nb = $('br-new'); if (nb) nb.addEventListener('click', function () { editSheet(null); });
    var es = $('br-empty-sync'); if (es) es.addEventListener('click', function () { showView('sync'); });
    var en = $('br-empty-new'); if (en) en.addEventListener('click', function () { editSheet(null); });
    var sq = $('br-sync-quick'); if (sq) sq.addEventListener('click', function () { showView('sync'); });
    var ag = $('br-ask-go'); if (ag) ag.addEventListener('click', function () {
      var ta = $('br-ask-in');
      ask(ta ? ta.value : '');
    });
    var ac = $('br-ask-clear'); if (ac) ac.addEventListener('click', function () {
      B.ask = { q: '', busy: false, answer: '', hits: [], demo: false, err: false, at: 0 };
      var ta = $('br-ask-in'); if (ta) ta.value = '';
      renderAsk();
    });
    var ai = $('br-ask-in');
    if (ai) ai.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); ask(this.value); }
    });
    bindCanvas();
    if (root.addEventListener) root.addEventListener('resize', function () { if (B.view === 'graph') scheduleDraw(); });
  }

  B.init = function () {
    load();
    bindUI();
    if (!G.built && B.data.notes.length) buildGraph();
  };

  B.render = function () {
    load();
    bindUI();
    try { if (J.mem0) J.mem0.sync(B.data.notes); } catch (eM) {}
    showView(B.view === 'note' ? 'notes' : B.view);
  };

  B.openNote = openNote;
  B.showView = showView;
  B.notes = notes;
  B.search = search;
  B.saveNote = function (item) {
    var res = upsertNote(item || {});
    save();
    G.built = false;
    if (B.view === 'graph' || B.view === 'notes') { renderStats(); }
    return res;
  };
  B.relatedOf = relatedOf;
  B.stats = function () {
    var links = 0, tagSet = {};
    B.data.notes.forEach(function (n) {
      links += parseLinks(n.body).length;
      noteTags(n).forEach(function (t) { tagSet[t.toLowerCase()] = 1; });
    });
    return { notes: B.data.notes.length, links: links, tags: Object.keys(tagSet).length };
  };

  /* 테스트용 내부 노출 (UI 없이 검증) */
  B._t = {
    load: load, save: save, notes: notes, byId: byId, byTitle: byTitle,
    cleanTitle: cleanTitle, parseLinks: parseLinks, parseTags: parseTags,
    tokens: tokens, stem: stem, autoTags: autoTags, upsertNote: upsertNote,
    removeNote: removeNote, search: search, localAnswer: localAnswer, renderFactsView: renderFactsView,
    collectSources: collectSources, syncAll: syncAll, importFiles: importFiles,
    buildBundle: buildBundle, buildJson: buildJson, parseBlock: parseBlock,
    noteTags: noteTags, renderBody: renderBody, relatedOf: relatedOf, backlinksOf: backlinksOf,
    buildGraph: buildGraph, G: G, REPOS: REPOS, TYPES: TYPES
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = B;
})(typeof window !== 'undefined' ? window : globalThis);
