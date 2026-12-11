/* =========================================================
   알파 에이전트 — 📚 지식 도서관 (v1.6.3)
   · 본체(앱)와 분리된 '지식 전용' 데이터 레이어입니다.
   · 개인 두뇌 노트(jarvisOne.brain.v1)와 섞이지 않도록 전용 저장소
     (jarvisOne.knowledgeLibrary.v1)에만 씁니다.
   · 분야(field) + 날짜(YYYY-MM-DD)로 권(edition)을 나누고,
     같은 분야·같은 날짜는 덮어써서 '그날의 최신판'만 남깁니다(중복 방지).
   · 정적 팩(web/knowledge/) + 공개 피드(arXiv·Google News)를 함께 씁니다.
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J;
  var doc = root.document;
  function $(id) { return doc.getElementById(id); }

  var LS_LIB = 'jarvisOne.knowledgeLibrary.v1';     /* 지식 도서관 전용 (두뇌와 분리) */
  var LS_PERSONAL = 'jarvisOne.knowledgePersonal.v1'; /* 기기 전용 개인 설정(학교·학년) */
  var KB_BASE = 'knowledge/';
  var RSS2JSON = 'https://api.rss2json.com/v1/api.json?rss_url=';
  var ARXIV_Q = 'https://export.arxiv.org/api/query?search_query=cat:cs.AI+OR+cat:cs.CL+OR+cat:cs.LG&sortBy=submittedDate&sortOrder=descending&max_results=12';
  var NEWS_Q = 'https://news.google.com/rss?hl=ko&gl=KR&ceid=KR:ko';
  var NEWS_ECON = 'https://news.google.com/rss/search?q=' + encodeURIComponent('경제 금리 증시') + '&hl=ko&gl=KR&ceid=KR:ko';
  var MAX_EDITIONS = 240;

  var FIELDS = [
    { id: 'ai-papers', name: 'AI 논문', emoji: '📄', desc: 'arXiv 최신 논문 · AI 표준·동향', live: true },
    { id: 'current-affairs', name: '시사상식', emoji: '📰', desc: '국내외 헤드라인 · 경제 · 시사 용어', live: true },
    { id: 'daily', name: '오늘의 복습', emoji: '📅', desc: '매일 1개념·1전략 — 날짜별로 쌓이는 복습 카드', live: true },
    { id: 'elem', name: '초등 교과', emoji: '🎒', desc: '초1~초6 학년·과목별 단원', live: true },
    { id: 'middle', name: '중등 교과', emoji: '🏫', desc: '중1~중3 단원 · 중2 내신·AI 변형 대비', live: true },
    { id: 'high', name: '고등 교과', emoji: '🎓', desc: '고1~고3 · 192학점 · 수능', live: true },
    { id: 'university', name: '대학 전공', emoji: '🏛️', desc: '계열별 표준 전공서적 · 선수과목', live: false },
    { id: 'instructors', name: '1타 강사 분석', emoji: '🎤', desc: '과목별 강사 커리큘럼·교수법', live: true }
  ];
  var FIELD = {};
  FIELDS.forEach(function (f) { FIELD[f.id] = f; });

  var K = J.knowledge = {
    st: null,
    personal: null,
    view: 'shelf',
    field: '',
    date: '',
    open: '',
    q: '',
    busy: false,
    status: null
  };

  /* ---------------------------------------------- 저장 */
  function defaults() {
    return {
      ver: 1,
      editions: {},          /* "field|date" → edition */
      lastSyncAt: 0,
      lastSync: null,
      seenLibraryVersion: '',
      study: [],             /* AI 심층 학습 결과(지식 전용) */
      autoDaily: true,
      autoHour: 7
    };
  }
  function load() {
    var d = J.readJSON(LS_LIB, null);
    K.st = d && typeof d === 'object' ? d : defaults();
    if (!K.st.editions || typeof K.st.editions !== 'object') K.st.editions = {};
    if (!Array.isArray(K.st.study)) K.st.study = [];
    if (typeof K.st.autoDaily !== 'boolean') K.st.autoDaily = true;
    if (!K.st.autoHour) K.st.autoHour = 7;
    K.personal = J.readJSON(LS_PERSONAL, null) || { school: '', grade: '중2', child: '' };
    return K.st;
  }
  function save() {
    var keys = Object.keys(K.st.editions);
    if (keys.length > MAX_EDITIONS) {
      keys.sort(function (a, b) {
        var da = (K.st.editions[a].date || ''), db = (K.st.editions[b].date || '');
        return da < db ? -1 : da > db ? 1 : 0;
      });
      keys.slice(0, keys.length - MAX_EDITIONS).forEach(function (k) { delete K.st.editions[k]; });
    }
    if (K.st.study.length > 30) K.st.study = K.st.study.slice(0, 30);
    var ok = J.writeJSON(LS_LIB, K.st);
    K.status = null;
    return ok;
  }
  function savePersonal() { J.writeJSON(LS_PERSONAL, K.personal); }

  K.load = function () { return load(); };
  K.save = function () { return save(); };
  K.fields = function () { return FIELDS.slice(); };
  K.fieldOf = function (id) { return FIELD[id] || null; };

  /* ---------------------------------------------- 병합 · 중복 방지 */
  function keyOf(field, date) { return field + '|' + date; }

  function dedupeItems(items, seenUrl, seenTitle) {
    var out = [];
    (items || []).forEach(function (it) {
      if (!it || !it.title) return;
      var u = String(it.url || '').replace(/[?#].*$/, '');
      var t = String(it.title || '').replace(/\s+/g, ' ').trim().slice(0, 80);
      if (u && seenUrl[u]) return;
      if (!u && seenTitle[t]) return;
      if (u) seenUrl[u] = 1;
      seenTitle[t] = 1;
      out.push(it);
    });
    return out;
  }

  /** 같은 분야·같은 날짜는 '최신판'으로 덮어씁니다. (중복 생성 방지) */
  K.merge = function (ed) {
    if (!ed || !ed.field || !ed.date) return 'bad';
    if (!FIELD[ed.field]) return 'bad';
    var k = keyOf(ed.field, ed.date);
    var cur = K.st.editions[k];
    if (cur) {
      var a = Date.parse(cur.checkedAt || '') || 0;
      var b = Date.parse(ed.checkedAt || '') || 0;
      if (a > b && !ed.force) return 'kept';
      ed.items = dedupeItems(ed.items, {}, {});
      ed.updatedAt = Date.now();
      K.st.editions[k] = ed;
      return 'replaced';
    }
    ed.items = dedupeItems(ed.items, {}, {});
    ed.updatedAt = Date.now();
    K.st.editions[k] = ed;
    return 'added';
  };

  K.all = function (field) {
    var out = [];
    Object.keys(K.st.editions).forEach(function (k) {
      var e = K.st.editions[k];
      if (field && e.field !== field) return;
      out.push(e);
    });
    out.sort(function (a, b) {
      var fa = (FIELD[a.field] || {}).id || '', fb = (FIELD[b.field] || {}).id || '';
      if (fa !== fb) return FIELDS.map(function (f) { return f.id; }).indexOf(a.field) - FIELDS.map(function (f) { return f.id; }).indexOf(b.field);
      return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
    });
    return out;
  };
  K.dates = function (field) {
    var set = {};
    K.all(field).forEach(function (e) { set[e.date] = 1; });
    return Object.keys(set).sort().reverse();
  };
  K.get = function (field, date) { return K.st.editions[keyOf(field, date)] || null; };
  K.latestDate = function () {
    var d = '';
    Object.keys(K.st.editions).forEach(function (k) {
      var x = K.st.editions[k].date || '';
      if (x > d) d = x;
    });
    return d;
  };
  K.count = function () { return Object.keys(K.st.editions).length; };
  K.statusOf = function () {
    if (!K.st) load();
    var latest = K.latestDate();
    var today = todayStr();
    var per = {};
    FIELDS.forEach(function (f) { per[f.id] = K.dates(f.id).length; });
    return {
      bodyVersion: J.VERSION || '',
      libraryVersion: (K.st.seenLibraryVersion || ''),
      latest: latest,
      today: today,
      fresh: latest === today,
      editions: K.count(),
      perField: per,
      lastSyncAt: K.st.lastSyncAt || 0,
      lastSync: K.st.lastSync || null
    };
  };

  /* ---------------------------------------------- 날짜 · 요청 */
  function todayStr() {
    var d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  K.today = todayStr;

  function fetchText(url, ms) {
    var opt = { cache: 'no-store' };
    if (root.AbortController) {
      var ac = new AbortController();
      opt.signal = ac.signal;
      var t = setTimeout(function () { ac.abort(); }, ms || 9000);
      return root.fetch(url, opt).then(function (r) {
        clearTimeout(t);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      }, function (e) { clearTimeout(t); throw e; });
    }
    return root.fetch(url, opt).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    });
  }
  function fetchJSON(url, ms) {
    return fetchText(url, ms).then(function (t) { return JSON.parse(t); });
  }
  function rss2json(feed, n) {
    return fetchJSON(RSS2JSON + encodeURIComponent(feed) + '&count='
      + encodeURIComponent(String(n || 12)), 12000).then(function (d) {
      if (!d || d.status !== 'ok' || !Array.isArray(d.items)) throw new Error('피드 응답 없음');
      return d.items;
    });
  }

  /* ---------------------------------------------- 정적 팩 받기 */
  K.syncManifest = function (opts) {
    opts = opts || {};
    var base = opts.base || KB_BASE;
    var bust = '?v=' + Date.now();
    return fetchJSON(base + 'index.json' + bust, 12000).then(function (idx) {
      if (!idx || !Array.isArray(idx.editions)) throw new Error('매니페스트 형식 오류');
      var eds = idx.editions.slice(0, 40);
      var added = 0, kept = 0, failed = 0;
      var i = 0;
      function next() {
        if (i >= eds.length) {
          if (idx.libraryVersion) K.st.seenLibraryVersion = idx.libraryVersion;
          K.st.manifest = {
            libraryName: idx.libraryName || '알파 지식 도서관',
            libraryVersion: idx.libraryVersion || '',
            updatedAt: idx.updatedAt || '',
            fields: idx.fields || [],
            sources: idx.sources || []
          };
          return { added: added, kept: kept, failed: failed, manifest: K.st.manifest };
        }
        var it = eds[i++];
        var cur = K.st.editions[keyOf(it.field, it.date)];
        /* 이미 더 새 판이 있으면 내려받지 않습니다(트래픽·중복 방지) */
        if (cur && cur.checkedAt && it.checkedAt && Date.parse(cur.checkedAt) >= Date.parse(it.checkedAt)) {
          kept++;
          return next();
        }
        return fetchJSON(base + it.path + bust, 12000).then(function (ed) {
          var r = K.merge(ed);
          if (r === 'added' || r === 'replaced') added++; else kept++;
          return next();
        }, function () { failed++; return next(); });
      }
      return next();
    });
  };

  /* ---------------------------------------------- 실시간 피드 → 오늘의 권 */
  function arxivEdition() {
    return rss2json(ARXIV_Q, 12).then(function (items) {
      var out = items.filter(function (x) { return x && x.title; }).slice(0, 12).map(function (x) {
        var pub = (x.pubDate || '').slice(0, 10);
        return {
          title: x.title.replace(/\s+/g, ' ').trim(),
          meta: 'arXiv · ' + (pub || '최근') + ' · ' + (x.author || ''),
          url: x.link || '',
          published: pub,
          note: '누르면 AI가 한국어로 핵심을 정리합니다.'
        };
      });
      var today = todayStr();
      return {
        schema: 1, field: 'ai-papers', fieldName: 'AI 논문', emoji: '📄', date: today,
        title: 'AI 논문 · 실시간 ' + out.length + '편',
        subtitle: 'arXiv cs.AI·cs.CL·cs.LG 최신 제출분 (공개 API)',
        summary: 'arxiv.org 공개 API에서 방금 받은 최신 논문입니다. 초록 요약은 항목을 눌러 AI에게 요청하세요.',
        tags: ['arXiv', '실시간'],
        checkedAt: new Date().toISOString(),
        sections: [{
          heading: '오늘 받은 논문 읽는 순서',
          bullets: [
            '① 제목만 훑어 내 분야(에이전트·멀티모달·효율·검증)와 가까운 2편을 고릅니다.',
            '② 항목을 눌러 "초록을 한국어 3줄 + 한계 1줄로" 요청합니다.',
            '③ 원문 링크에서 표·그림의 숫자만 확인합니다.'
          ]
        }],
        items: out, sources: [{ name: 'arXiv API', url: 'https://arxiv.org', note: '공개 메타데이터' }],
        limits: 'arXiv는 동료검토 전 프리프린트입니다. 수치는 원문에서 확인하세요.',
        live: true, library: true
      };
    });
  }

  function newsEdition() {
    var tasks = [rss2json(NEWS_Q, 12), rss2json(NEWS_ECON, 8)];
    return Promise.all(tasks.map(function (p) {
      return p.then(function (v) { return v; }, function () { return []; });
    })).then(function (groups) {
      var items = [], seen = {};
      groups.forEach(function (g) {
        (g || []).forEach(function (x) {
          var t = String(x.title || '').replace(/\s+/g, ' ').trim();
          if (!t || seen[t]) return;
          seen[t] = 1;
          items.push({
            title: t,
            meta: (x.author || 'Google News') + ' · ' + (x.pubDate || '').slice(0, 10),
            url: x.link || '',
            note: ''
          });
        });
      });
      items = items.slice(0, 16);
      if (!items.length) throw new Error('뉴스 피드 응답 없음');
      var today = todayStr();
      return {
        schema: 1, field: 'current-affairs', fieldName: '시사상식', emoji: '📰', date: today,
        title: '시사상식 · 오늘의 헤드라인',
        subtitle: 'Google News 공개 RSS (주요 뉴스 + 경제)',
        summary: '오늘의 헤드라인 ' + items.length + '건입니다. 제목은 원문 그대로이며, 해석은 넣지 않았습니다. 항목을 누르면 AI에게 "배경·용어·왜 중요한지"를 물을 수 있습니다.',
        tags: ['헤드라인', '경제', '실시간'],
        checkedAt: new Date().toISOString(),
        sections: [{
          heading: '헤드라인을 지식으로 바꾸는 3단계',
          bullets: [
            '① 제목에서 모르는 용어 1개를 고릅니다(예: NCG, 국제안정화군).',
            '② 그 용어를 항목에서 AI에게 "중학생도 이해하게 3문장" 요청합니다.',
            '③ 같은 사안을 다른 매체 제목과 비교해 사실과 평가를 나눕니다.'
          ]
        }],
        items: items, sources: [{ name: 'Google News RSS', url: 'https://news.google.com/', note: '공개 헤드라인' }],
        limits: '헤드라인만 받았습니다. 기사 본문·사실관계는 원문에서 확인하세요.',
        live: true, library: true
      };
    });
  }

  /* 정적 팩에서 오늘의 복습 1개념을 뽑습니다(같은 날짜는 한 번만). */
  function dayIndex(n) {
    var d = new Date();
    var seed = d.getFullYear() * 372 + (d.getMonth() + 1) * 31 + d.getDate();
    return seed % (n || 1);
  }
  function reviewEdition(fieldId) {
    var base = K.all(fieldId).filter(function (e) { return !e.live && e.grades && e.grades.length; })[0];
    if (!base) return null;
    var pool = [];
    base.grades.forEach(function (g) {
      (g.subjects || []).forEach(function (s) {
        (s.units || []).forEach(function (u) { pool.push({ grade: g.grade, subject: s.name, unit: u }); });
      });
    });
    if (!pool.length) return null;
    return pool[dayIndex(pool.length)];
  }

  /** 📅 오늘의 복습 — 교과 1개념 + 강사 1전략을 '하루 한 권'으로. (같은 날은 한 번만) */
  function dailyEdition() {
    var picks = ['elem', 'middle', 'high'].map(function (f) { return reviewEdition(f); }).filter(Boolean);
    var base = K.all('instructors').filter(function (e) { return Array.isArray(e.instructors) && e.instructors.length; })[0];
    var ins = base ? base.instructors[dayIndex(base.instructors.length)] : null;
    if (!picks.length && !ins) return null;
    var today = todayStr();
    var sections = [], focus = {}, tags = ['1일1개념'];
    picks.forEach(function (p) {
      focus[p.grade + ' ' + p.subject] = p.unit;
      sections.push({
        heading: '🎒 ' + p.grade + ' ' + p.subject + ' — ' + p.unit,
        bullets: [
          '① 이 개념을 **한 문장**으로 정의해 보세요.',
          '② **예 1개**와 **반례 1개**를 들어 보세요.',
          '③ 시험에서 **어떻게 변형**되어 나올지 1가지 적어 보세요.'
        ]
      });
    });
    if (ins) {
      sections.push({
        heading: '🎤 오늘의 전략 — ' + ins.name + ' (' + ins.subject + ')',
        bullets: [ins.method].concat((ins.mistakes || []).map(function (m) { return '⚠️ ' + m + ' → 오늘 30분은 이걸 고치는 데 씁니다.'; }))
      });
      tags.push('오늘의전략');
    }
    sections.push({ heading: '더 깊이 (AI에게)', bullets: ['아래 버튼으로 오늘의 개념을 "핵심 강의 · 변형 문제 · 서술형 채점 포인트"로 바로 받을 수 있습니다.'] });
    return {
      schema: 1, field: 'daily', fieldName: '오늘의 복습', emoji: '📅', date: today,
      title: '오늘의 복습 · ' + picks.map(function (p) { return p.grade + ' ' + p.subject; }).join(' · '),
      subtitle: (picks[0] ? picks[0].unit : '') + (picks[1] ? ' / ' + picks[1].unit : ''),
      summary: '오늘 복습할 개념은 **' + picks.map(function (p) { return p.grade + ' ' + p.subject + ' — ' + p.unit; }).join('**, **')
        + '** 입니다. 3분 안에 설명할 수 있으면 아는 것입니다.',
      tags: tags, checkedAt: new Date().toISOString(),
      sections: sections, focus: focus, items: [], sources: [],
      limits: '교육과정 단원에서 날짜별로 하나씩 고릅니다(같은 날은 한 번만).', live: true, library: true
    };
  }

  /* ---------------------------------------------- 동기화 */
  K.sync = function (opts) {
    opts = opts || {};
    if (K.busy) return Promise.resolve({ ok: false, busy: true, note: '이미 업데이트 중입니다.' });
    K.busy = true;
    load();
    var t0 = Date.now();
    var result = { ok: false, added: 0, kept: 0, failed: 0, fields: [], route: [], at: Date.now(), note: '' };
    function done() {
      K.busy = false;
      K.st.lastSyncAt = Date.now();
      K.st.lastSync = result;
      save();
      if (opts.silent !== true && J.toast) {
        J.toast(result.ok
          ? '📚 지식 도서관 업데이트 · 새 권 ' + result.added + '개' + (result.route.length ? ' · ' + result.route.join(' → ') : '')
          : '지식 도서관: ' + (result.note || '업데이트하지 못했습니다'));
      }
      if (K.view === 'shelf' && J.app && J.app.tab === 'knowledge') K.render();
      return result;
    }
    /* 1) 정적 팩(내 사이트) — 같은 출처라 프록시가 필요 없습니다 */
    return K.syncManifest(opts).then(function (m) {
      result.added += m.added; result.kept += m.kept; result.failed += m.failed;
      result.route.push('정적 팩 ' + m.added + '권');
      result.ok = true;
      /* 2) 실시간 피드 */
      var jobs = [];
      if (FIELD[opts.field || ''] ? true : true) {
        jobs.push(arxivEdition().then(function (ed) {
          K.merge(ed); result.added++; result.fields.push('ai-papers'); result.route.push('arXiv');
        }, function () { result.failed++; }));
        jobs.push(newsEdition().then(function (ed) {
          K.merge(ed); result.added++; result.fields.push('current-affairs'); result.route.push('Google News');
        }, function () { result.failed++; }));
      }
      /* 3) 교과·강사는 '오늘의 복습' 한 권으로 날짜를 쌓습니다(정적 팩은 건드리지 않음) */
      var de = dailyEdition();
      if (de) { K.merge(de); result.added++; result.fields.push('daily'); }
      return Promise.all(jobs).then(function () { return done(); });
    }, function (e) {
      /* 정적 팩이 막혀도 실시간 피드는 시도합니다 */
      result.note = '정적 팩을 받지 못했습니다(' + (e && e.message || '오프라인') + ')';
      return Promise.all([
        arxivEdition().then(function (ed) { K.merge(ed); result.added++; result.route.push('arXiv'); }, function () { result.failed++; }),
        newsEdition().then(function (ed) { K.merge(ed); result.added++; result.route.push('Google News'); }, function () { result.failed++; })
      ]).then(function () {
        var de2 = dailyEdition(); if (de2) { K.merge(de2); result.added++; }
        result.ok = result.added > 0;
        if (!result.ok) result.note = '오프라인입니다. 저장된 권은 그대로 볼 수 있습니다.';
        return done();
      });
    });
  };

  /* ---------------------------------------------- AI 심층 학습 */
  var PROMPTS = {
    lecture: function (ctx) {
      return '너는 한국 중·고등학교 선생님이다. 아래 단원을 2022 개정 교육과정 범위 안에서 설명해라.\n'
        + '- ① 한 문장 정의 ② 왜 중요한가 ③ 쉬운 예 1개 ④ 자주 틀리는 함정 ⑤ 30초 요약\n'
        + '- 교육과정 밖 내용은 넣지 말고, 모르면 모른다고 써라.\n\n[단원] ' + ctx;
    },
    quiz: function (ctx) {
      return '너는 학교 시험 출제자다. 아래 범위에서 문제 3개를 내라.\n'
        + '- ① 기본 확인형 ② 조건을 바꾼 변형형 ③ 서술형(채점 포인트 포함)\n'
        + '- 각 문제 아래에 정답과 해설, 그리고 "이 문제가 노리는 함정"을 한 줄로 써라.\n'
        + '- 교육과정 밖 내용·복수 정답은 금지.\n\n[범위] ' + ctx;
    },
    chapter: function (ctx) {
      return '너는 대학 전공 조교다. 아래 전공서적 주제를 대학생 수준으로 설명해라.\n'
        + '- ① 직관 ② 정의·정리 ③ 증명 또는 유도 흐름 ④ 연습문제 2개(정답 포함) ⑤ 다음에 읽을 장\n\n[주제] ' + ctx;
    },
    summarise: function (ctx) {
      return '아래 논문 초록을 한국어로 정리해라. ① 한 줄 요지 ② 기존 방법의 한계 ③ 이 논문의 방법 ④ 결과(숫자가 있으면 그대로) ⑤ 한계. 초록에 없는 내용은 쓰지 마라.\n\n[논문] ' + ctx;
    },
    news: function (ctx) {
      return '아래 뉴스 헤드라인을 중학생도 이해할 수 있게 설명해라. ① 무슨 일 ② 모르는 용어 2개 풀이 ③ 왜 중요한지 ④ 더 확인할 것. 헤드라인에 없는 사실은 추측이라고 표시해라.\n\n[헤드라인] ' + ctx;
    }
  };
  K.prompts = PROMPTS;

  K.study = function (kind, ctx, opts) {
    opts = opts || {};
    var text = '';
    var sheet = J.sheet({
      title: opts.title || 'AI 심층 학습',
      body:
        '<p class="xs muted" style="margin-bottom:8px">' + J.esc(J.clip(ctx, 160)) + '</p>' +
        '<div class="kn-ai-out" id="kn-ai-out"><span class="muted">연결된 AI에게 요청하는 중…</span></div>' +
        '<div class="row mt12" style="gap:8px">' +
        '<button class="btn ghost sm grow" id="kn-ai-copy">결과 복사</button>' +
        '<button class="btn soft sm grow" id="kn-ai-save">지식 기록에 저장</button>' +
        '</div>' +
        '<p class="xs muted mt8">무중단 릴레이: 한 엔진이 막히면 다음 무료 엔진이 이어받습니다.</p>',
      onMount: function (s) {
        var out = s.querySelector('#kn-ai-out');
        function paint(t) { out.innerHTML = J.md(t); }
        if (!J.ai || !J.ai.ready()) {
          out.innerHTML = '<div class="card"><b>🔑 열쇠가 없어 실제 AI가 답할 수 없습니다.</b>'
            + '<p class="xs muted mt8">설정 › 열쇠 보관함에서 무료 키(Gemini·Groq·SambaNova·OpenRouter)를 1분이면 붙일 수 있습니다.</p>'
            + '<button class="btn primary sm mt8" id="kn-ai-key">🚀 무료 열쇠 1분 세팅</button></div>';
          var kb = out.querySelector('#kn-ai-key');
          if (kb) kb.addEventListener('click', function () {
            J.closeSheet();
            if (J.settings && J.settings.keyWizard) J.settings.keyWizard();
            else if (J.app) J.app.go('settings');
          });
          return;
        }
        var buf = '';
        J.ai.ask({
          messages: [{ role: 'system', content: '한국어로 간결하고 정확하게 답합니다. 모르는 것은 모른다고 말합니다.' },
                     { role: 'user', content: PROMPTS[kind](ctx) }],
          maxTokens: 1400, temperature: 0.3,
          onDelta: function (d) { buf += d; paint(buf); },
          onNotice: function (n) { paint(buf + '\n\n_(' + n + ')_'); },
          onRoute: function (r) { K._lastRoute = r; }
        }).then(function (full) {
          buf = full || buf;
          paint(buf);
          K._lastText = buf;
          K._lastKind = kind;
          K._lastCtx = ctx;
        }, function (e) {
          out.innerHTML = '<div class="card"><b>답을 받지 못했습니다</b><p class="xs muted mt8">'
            + J.esc(e && e.message || '') + '</p></div>' + out.innerHTML;
        });
        s.querySelector('#kn-ai-copy').addEventListener('click', function () {
          try {
            if (root.navigator.clipboard) root.navigator.clipboard.writeText(K._lastText || '');
            J.toast('복사했습니다');
          } catch (e) { J.toast('복사할 수 없습니다'); }
        });
        s.querySelector('#kn-ai-save').addEventListener('click', function () {
          if (!K._lastText) return J.toast('아직 결과가 없습니다');
          K.st.study.unshift({ at: Date.now(), kind: kind, ctx: J.clip(ctx, 120), text: K._lastText });
          save();
          J.toast('📚 지식 기록에 저장했습니다');
        });
      }
    });
    return sheet;
  };

  /* ---------------------------------------------- 화면 */
  function chip(label, on, attrs) {
    return '<button class="chip sm' + (on ? ' on' : '') + '" ' + (attrs || '') + '>' + label + '</button>';
  }
  function fmtWhen(ts) {
    if (!ts) return '아직';
    return J.fmtDay(ts) + ' ' + J.fmtTime(ts);
  }

  K.render = function () {
    var host = $('kn-body');
    if (!host) return;
    load();
    var st = K.statusOf();
    var head = $('kn-status');
    if (head) {
      head.innerHTML =
        '<div class="kn-stat">' +
        '<span class="kn-badge body">본체 v' + J.esc(J.VERSION || '') + '</span>' +
        '<span class="kn-badge lib' + (st.fresh ? ' ok' : '') + '">📚 지식 도서관 ' + (st.latest || '비어 있음') + (st.fresh ? ' · 오늘 최신' : '') + '</span>' +
        '</div>' +
        '<p class="kn-stat-sub">' + (st.editions) + '권 · 마지막 업데이트 ' + fmtWhen(st.lastSyncAt)
        + (K.personal && K.personal.school ? ' · ' + J.esc(K.personal.school) + ' ' + J.esc(K.personal.grade || '') : '') + '</p>';
    }
    var fchips = $('kn-fields');
    if (fchips) {
      fchips.innerHTML = chip('📚 전체', !K.field, 'data-knf=""') +
        FIELDS.map(function (f) {
          return chip(f.emoji + ' ' + f.name + (st.perField[f.id] ? ' <b>' + st.perField[f.id] + '</b>' : ''), K.field === f.id, 'data-knf="' + f.id + '"');
        }).join('');
      fchips.querySelectorAll('[data-knf]').forEach(function (b) {
        b.addEventListener('click', function () { K.field = b.dataset.knf; K.date = ''; K.open = ''; K.render(); });
      });
    }
    var dchips = $('kn-dates');
    if (dchips) {
      var ds = K.dates(K.field);
      dchips.innerHTML = ds.length
        ? ds.slice(0, 12).map(function (d) {
          return chip(d === st.today ? '📅 오늘 ' + d : '📅 ' + d, K.date === d, 'data-knd="' + d + '"');
        }).join('')
        : '<span class="xs muted">아직 쌓인 날짜가 없습니다. 아래 <b>지식 도서관만 업데이트</b>를 눌러 주세요.</span>';
      dchips.querySelectorAll('[data-knd]').forEach(function (b) {
        b.addEventListener('click', function () { K.date = K.date === b.dataset.knd ? '' : b.dataset.knd; K.open = ''; K.render(); });
      });
    }
    /* 본문 */
    if (K.open) return renderReader(host);
    var list = K.all(K.field).filter(function (e) { return !K.date || e.date === K.date; });
    if (K.q) {
      var q = K.q.toLowerCase();
      list = list.filter(function (e) {
        if (String(e.title || '').toLowerCase().indexOf(q) >= 0) return true;
        if (String(e.summary || '').toLowerCase().indexOf(q) >= 0) return true;
        return (e.items || []).some(function (it) { return String(it.title || '').toLowerCase().indexOf(q) >= 0; });
      });
    }
    var html = '';
    if (!list.length) {
      html = '<div class="card kn-empty"><div class="big">📚</div><b>서가가 비어 있습니다</b>'
        + '<p class="xs muted">‘지식 도서관만 업데이트’를 누르면 AI 논문·시사·교과·전공서적이 날짜별로 쌓입니다.</p>'
        + '<button class="btn primary sm mt8" id="kn-empty-sync">🔄 지식 도서관만 업데이트</button></div>';
    } else {
      /* 시험 카드(중등) */
      var exam = list.filter(function (e) { return e.field === 'middle' && e.exam; })[0];
      if (exam && !K.date) html += examCard(exam);
      html += '<div class="kn-list">' + list.map(cardHtml).join('') + '</div>';
    }
    host.innerHTML = html;
    var es = $('kn-empty-sync');
    if (es) es.addEventListener('click', function () { K.syncNow(); });
    host.querySelectorAll('[data-knopen]').forEach(function (b) {
      b.addEventListener('click', function () { K.open = b.dataset.knopen; K.render(); });
    });
    host.querySelectorAll('[data-knai]').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var e = K.get(b.dataset.knfield, b.dataset.kndate);
        var kind = b.dataset.knai;
        K.study(kind, kind === 'quiz' ? (e.subtitle + ' — ' + e.title) : (e.title + ' / ' + (e.subtitle || '')), { title: '📚 ' + FIELD[e.field].name + ' · AI 학습' });
      });
    });
  };

  function examCard(e) {
    var days = (e.exam.days || []).map(function (d) {
      return '<div class="kn-exam-day"><b>' + d.date.slice(5).replace('-', '/') + '</b><span>' + d.subjects.join(' · ') + '</span></div>';
    }).join('');
    return '<div class="kn-exam" data-knopen="' + e.field + '|' + e.date + '">'
      + '<div class="row" style="justify-content:space-between;align-items:center"><b>🎯 ' + J.esc(e.exam.title) + '</b>'
      + '<span class="kn-pill">' + J.esc(e.exam.period) + '</span></div>'
      + '<div class="kn-exam-days">' + days + '</div>'
      + '<p class="xs muted" style="margin:8px 0 0">교과서 출판사·범위·AI 변형 대비까지 정리 — 눌러서 열기</p></div>';
  }

  function cardHtml(e) {
    var f = FIELD[e.field];
    var n = (e.items || []).length;
    return '<button class="kn-card" data-knopen="' + e.field + '|' + e.date + '">'
      + '<div class="kn-card-top"><span class="kn-em">' + f.emoji + '</span>'
      + '<span class="kn-card-date">' + e.date + '</span>'
      + (e.live ? '<span class="kn-pill">새로 받음</span>' : '')
      + '</div>'
      + '<b class="kn-card-title">' + J.esc(e.title) + '</b>'
      + '<p class="kn-card-sub">' + J.esc(e.subtitle || '') + '</p>'
      + '<div class="kn-card-foot">' + f.name
      + (e.grades && e.grades.length ? ' · ' + e.grades.length + '개 학년' : '')
      + (e.majors && e.majors.length ? ' · ' + e.majors.length + '개 계열' : '')
      + (n ? ' · ' + n + '건' : '') + '</div></button>';
  }

  function sectionHtml(s) {
    var h = '<div class="kn-sec"><h4>' + J.esc(s.heading || '') + '</h4>';
    if (s.body) h += '<div class="kn-md">' + J.md(s.body) + '</div>';
    if (s.bullets && s.bullets.length) {
      h += '<ul class="kn-bul">' + s.bullets.map(function (b) { return '<li>' + J.md(b).replace(/^<p>|<\/p>$/g, '') + '</li>'; }).join('') + '</ul>';
    }
    if (s.table && s.table.head) {
      h += '<div class="md-table-wrap"><table class="md-table"><thead><tr>'
        + s.table.head.map(function (c) { return '<th>' + J.esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>'
        + (s.table.rows || []).map(function (r) {
          return '<tr>' + r.map(function (c) { return '<td>' + J.md(c) + '</td>'; }).join('') + '</tr>';
        }).join('') + '</tbody></table></div>';
    }
    return h + '</div>';
  }

  function renderReader(host) {
    var parts = K.open.split('|');
    var e = K.get(parts[0], parts[1]);
    if (!e) { K.open = ''; return K.render(); }
    var f = FIELD[e.field];
    var html = '<div class="kn-reader-head">'
      + '<button class="btn ghost sm" id="kn-back">← 서가</button>'
      + '<div class="kn-reader-title"><span class="kn-em">' + f.emoji + '</span>'
      + '<div><b>' + J.esc(e.title) + '</b><span class="xs muted">' + J.esc(f.name) + ' · ' + e.date + ' · 확인 ' + J.esc((e.checkedAt || '').slice(0, 16).replace('T', ' ')) + '</span></div></div>'
      + '</div>';
    html += '<div class="kn-ai-row">'
      + '<button class="btn primary sm" data-knr="lecture">🎓 핵심 개념 강의</button>'
      + '<button class="btn soft sm" data-knr="quiz">✏️ 변형 문제 출제</button>'
      + '<button class="btn ghost sm" data-knr="summarise">📄 3줄 요약</button>'
      + '</div>';
    html += '<div class="kn-summary">' + J.md(e.summary || '') + '</div>';
    (e.sections || []).forEach(function (s) { html += sectionHtml(s); });

    /* 학년 트리 */
    if (e.grades && e.grades.length) {
      html += '<div class="kn-sec"><h4>학년별 단원</h4>';
      e.grades.forEach(function (g) {
        html += '<div class="kn-grade"><div class="kn-grade-name">' + J.esc(g.grade) + '</div>';
        (g.subjects || []).forEach(function (s) {
          html += '<div class="kn-subj"><b>' + J.esc(s.name) + '</b>'
            + (s.areas && s.areas.length ? '<span class="kn-areas">' + s.areas.map(function (a) { return '<i>' + J.esc(a) + '</i>'; }).join('') + '</span>' : '')
            + '<div class="chips kn-units">' + (s.units || []).map(function (u) {
              return '<button class="chip sm" data-knunit="' + J.esc(g.grade + '|' + s.name + '|' + u) + '">' + J.esc(u) + '</button>';
            }).join('') + '</div></div>';
        });
        html += '</div>';
      });
      html += '<p class="xs muted">단원을 누르면 그 단원으로 AI 강의·변형 문제를 바로 요청합니다.</p></div>';
    }

    /* 전공 */
    if (e.majors && e.majors.length) {
      html += '<div class="kn-sec"><h4>계열별 전공서적</h4>';
      e.majors.forEach(function (m) {
        html += '<div class="kn-major"><div class="kn-major-head"><b>' + m.emoji + ' ' + J.esc(m.name) + '</b></div>'
          + '<div class="kn-road">' + (m.roadmap || []).map(function (r, i) {
            return '<span class="kn-step">' + (i + 1) + '. ' + J.esc(r) + '</span>';
          }).join('<span class="kn-arrow">→</span>') + '</div>';
        (m.books || []).forEach(function (b) {
          html += '<div class="kn-book"><div class="row" style="justify-content:space-between;gap:8px;align-items:flex-start">'
            + '<b>' + J.esc(b.title) + '</b><span class="kn-pill">' + J.esc(b.level || '') + '</span></div>'
            + '<span class="xs muted">' + J.esc(b.authors) + '</span>'
            + '<p class="kn-book-why">' + J.esc(b.why) + '</p>'
            + '<div class="chips kn-topics">' + (b.topics || []).map(function (t) {
              return '<button class="chip sm" data-knchapter="' + J.esc(b.title + ' — ' + t) + '">' + J.esc(t) + '</button>';
            }).join('') + '</div>'
            + (b.prereq && b.prereq.length ? '<p class="xs muted" style="margin:6px 0 0">선수: ' + J.esc(b.prereq.join(', ')) + '</p>' : '')
            + '</div>';
        });
        html += '</div>';
      });
      html += '</div>';
    }

    /* 항목 */
    if (e.items && e.items.length) {
      html += '<div class="kn-sec"><h4>항목 ' + e.items.length + '건</h4><div class="kn-items">'
        + e.items.map(function (it, i) {
          return '<div class="kn-item">'
            + '<b>' + J.esc(it.title) + '</b>'
            + '<span class="xs muted">' + J.esc(it.meta || '') + '</span>'
            + (it.note ? '<p class="kn-item-note">' + J.esc(it.note) + '</p>' : '')
            + '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">'
            + (it.url ? '<button class="btn ghost sm" data-knlink="' + J.esc(it.url) + '">원문 열기 ↗</button>' : '')
            + '<button class="btn soft sm" data-knitemai="' + i + '">AI에게 묻기</button>'
            + '</div></div>';
        }).join('') + '</div></div>';
    }

    /* 출처·한계 */
    if (e.sources && e.sources.length) {
      html += '<div class="kn-sec"><h4>출처</h4><ul class="kn-src">'
        + e.sources.map(function (s) {
          return '<li>' + (s.url ? '<button class="linkbtn" data-knlink="' + J.esc(s.url) + '">' + J.esc(s.name) + ' ↗</button>' : J.esc(s.name))
            + (s.note ? '<span class="xs muted"> — ' + J.esc(s.note) + '</span>' : '') + '</li>';
        }).join('') + '</ul></div>';
    }
    if (e.limits) html += '<p class="kn-limits">⚠️ ' + J.esc(e.limits) + '</p>';

    host.innerHTML = html;
    $('kn-back').addEventListener('click', function () { K.open = ''; K.render(); });
    host.querySelectorAll('[data-knr]').forEach(function (b) {
      b.addEventListener('click', function () {
        var kind = b.dataset.knr;
        var ctx = e.subjectContext || (e.title + ' / ' + (e.subtitle || ''));
        if (kind === 'summarise') {
          if (e.field === 'ai-papers' || e.field === 'current-affairs') {
            ctx = (e.items || []).slice(0, 6).map(function (x) { return x.title + ' — ' + (x.note || ''); }).join('\n') || ctx;
          } else {
            /* 교과·전공 권에는 '논문 초록 요약'이 맞지 않으므로 핵심 강의로 보냅니다. */
            kind = 'lecture';
            ctx = e.subtitle ? (e.subtitle + ' — ' + e.title) : e.title;
          }
        }
        K.study(kind, ctx, { title: '📚 ' + f.name + ' · ' + (kind === 'quiz' ? '변형 문제' : kind === 'summarise' ? '3줄 요약' : '핵심 강의') });
      });
    });
    host.querySelectorAll('[data-knunit]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.dataset.knunit.split('|');
        K.unitSheet(p[0], p[1], p[2]);
      });
    });
    host.querySelectorAll('[data-knchapter]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.dataset.knchapter;
        K.study('chapter', p, { title: '🏛️ 전공 챕터 해설' });
      });
    });
    host.querySelectorAll('[data-knlink]').forEach(function (b) {
      b.addEventListener('click', function () {
        var u = b.dataset.knlink;
        try { if (root.AndroidBridge && root.AndroidBridge.openExternal) return root.AndroidBridge.openExternal(u); } catch (err) {}
        root.open(u, '_blank', 'noopener');
      });
    });
    host.querySelectorAll('[data-knitemai]').forEach(function (b) {
      b.addEventListener('click', function () {
        var it = e.items[+b.dataset.knitemai];
        var kind = e.field === 'ai-papers' ? 'summarise' : e.field === 'current-affairs' ? 'news' : 'lecture';
        K.study(kind, it.title + (it.note ? ' — ' + it.note : '') + (it.url ? '\n' + it.url : ''), { title: '📚 ' + f.name + ' · AI에게 묻기' });
      });
    });
  }

  /** 단원 하나 → AI 강의 / 변형 문제 선택 시트 */
  K.unitSheet = function (grade, subject, unit) {
    var ctx = grade + ' ' + subject + ' — ' + unit;
    J.sheet({
      title: '🎓 ' + unit,
      body: '<p class="xs muted">' + J.esc(grade + ' · ' + subject) + '</p>'
        + '<div class="kn-ai-row" style="flex-direction:column">'
        + '<button class="btn primary" data-u="lecture">🎓 핵심 개념 강의 (정의·예·함정)</button>'
        + '<button class="btn soft" data-u="quiz">✏️ 기출·AI 변형 문제 3개 (서술형 포함)</button>'
        + '<button class="btn ghost" data-u="chapter">🏛️ 더 깊이 (원리·증명)</button>'
        + '</div>'
        + '<p class="xs muted" style="margin-top:10px">요청은 연결된 AI에게 그대로 갑니다. 교육과정 범위를 넘지 않도록 프롬프트에 넣어 두었습니다.</p>',
      onMount: function (s) {
        s.querySelectorAll('[data-u]').forEach(function (b) {
          b.addEventListener('click', function () {
            var kind = b.dataset.u;
            J.closeSheet();
            K.study(kind, ctx, { title: '📚 ' + subject + ' · ' + (kind === 'quiz' ? '변형 문제' : '핵심 강의') });
          });
        });
      }
    });
  };

  K.syncNow = function () {
    if (K.busy) return J.toast('이미 업데이트 중입니다');
    J.toast('📚 지식 도서관만 업데이트하는 중…');
    K.render();
    K.sync({}).then(function (r) {
      if (J.app && J.app.tab === 'knowledge') K.render();
      if (r && r.ok) J.toast('📚 새 권 ' + r.added + '개 · ' + (r.route.join(' · ') || '정적 팩'));
    });
  };

  /* ---------------------------------------------- 개인 설정(기기 전용) */
  K.personalSheet = function () {
    var p = K.personal || {};
    J.sheet({
      title: '🎯 내 서가 설정',
      body: '<p class="xs muted">이 값은 <b>이 기기에만</b> 저장됩니다(공개 지식 팩에는 들어가지 않습니다).</p>'
        + '<label class="xs muted" for="knp-school">학교(선택)</label>'
        + '<input id="knp-school" value="' + J.esc(p.school || '') + '" placeholder="예: ○○중학교" style="width:100%;padding:10px;border-radius:12px;border:1px solid var(--line-2);background:var(--surface-2)">'
        + '<label class="xs muted mt8" for="knp-grade">학년</label>'
        + '<input id="knp-grade" value="' + J.esc(p.grade || '중2') + '" style="width:100%;padding:10px;border-radius:12px;border:1px solid var(--line-2);background:var(--surface-2)">'
        + '<label class="xs muted mt8" for="knp-child">이름/별명(선택)</label>'
        + '<input id="knp-child" value="' + J.esc(p.child || '') + '" style="width:100%;padding:10px;border-radius:12px;border:1px solid var(--line-2);background:var(--surface-2)">'
        + '<button class="btn primary mt12" id="knp-save" style="width:100%">저장</button>',
      onMount: function (s) {
        s.querySelector('#knp-save').addEventListener('click', function () {
          K.personal = {
            school: s.querySelector('#knp-school').value.trim(),
            grade: s.querySelector('#knp-grade').value.trim() || '중2',
            child: s.querySelector('#knp-child').value.trim()
          };
          savePersonal();
          J.closeSheet();
          J.toast('저장했습니다');
          K.render();
        });
      }
    });
  };

  /* ---------------------------------------------- 두뇌로 보내기(선택) */
  K.sendToBrain = function (e) {
    if (!J.brain || !J.brain.importNote) return J.toast('두뇌를 사용할 수 없습니다');
    var md = '# ' + e.title + '\n\n' + (e.summary || '') + '\n\n'
      + (e.sections || []).map(function (s) {
        return '## ' + s.heading + '\n' + (s.bullets || []).map(function (b) { return '- ' + b; }).join('\n');
      }).join('\n\n');
    try {
      J.brain.importNote({ title: e.title, body: md, source: '📚 지식 도서관 ' + e.date, tags: ['지식도서관', FIELD[e.field].name] });
      J.toast('🧠 두뇌에 복사했습니다');
    } catch (err) { J.toast('두뇌로 보내지 못했습니다'); }
  };

  K.init = function () {
    load();
    var btn = $('kn-sync');
    if (btn) btn.addEventListener('click', function () { K.syncNow(); });
    var ps = $('kn-personal');
    if (ps) ps.addEventListener('click', function () { K.personalSheet(); });
    var q = $('kn-q');
    if (q) q.addEventListener('input', function () { K.q = q.value.trim(); K.render(); });
    var auto = $('kn-auto');
    if (auto) auto.addEventListener('click', function () {
      K.st.autoDaily = !K.st.autoDaily;
      save();
      if (J.tasks) J.tasks.setDailyLibrary(K.st.autoDaily);
      J.toast(K.st.autoDaily ? '⏰ 매일 아침 자동 업데이트 켜짐' : '자동 업데이트 꺼짐');
      K.render();
    });
    K.render();
  };
})(typeof window !== 'undefined' ? window : globalThis);
