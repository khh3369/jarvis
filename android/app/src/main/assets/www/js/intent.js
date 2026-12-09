/* =========================================================
   JARVIS ONE — 의도 파악 · GitHub 도구 탐색/안전 검증 · 실행 연결
   "내가 의도한 것을 이해하는 게 먼저" — 실행 전에 의도 카드로 확인합니다.
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J = root.J || {};
  var doc = root.document;
  function $(id) { return doc.getElementById(id); }

  /* ------------------------------------------------ 의도 파악 (규칙 기반, 즉시) */
  var FORM = [
    { k: '앱', re: /(앱|어플|애플리케이션|프로그램|게임|웹사이트|웹앱|홈페이지|툴|도구)/ },
    { k: '글', re: /(글|블로그|카드뉴스|보고서|기획서|원고|대본|스크립트|발표|ppt|제안서|요약|정리)/i },
    { k: '결정', re: /(vs|비교|뭐가 나|뭐 살|어떤 게|선택|고르|추천해|토론|찬반)/i },
    { k: '코드', re: /(코드|함수|버그|에러|오류|리팩터|api|json|html|css|javascript)/i }
  ];
  var TOOL_HINT = /(설치|프로그램|도구|라이브러리|패키지|오픈소스|깃허브|github|자동화|스크립트|앱을?\s*만|만들어|apk|다운로드)/i;

  var DICT = [
    [/자막|字幕/, 'subtitle'],
    [/번역|통역/, 'translation'],
    [/타이머|집중|뽀모도로/, 'pomodoro timer'],
    [/메모|할\s*일|투두|todo/, 'todo list'],
    [/가계부|지출|예산/, 'budget tracker'],
    [/이미지|사진|그림 편집/, 'image editor'],
    [/유튜브|동영상|영상 다운/, 'youtube downloader'],
    [/음성|녹음|받아쓰기|stt/, 'speech to text'],
    [/채팅|메신저|대화/, 'chat ui'],
    [/달력|일정|캘린더/, 'calendar'],
    [/주식|코인|비트코인|차트/, 'stock chart'],
    [/크롤링|스크래핑|수집/, 'crawler'],
    [/pdf/, 'pdf'],
    [/마크다운|md/, 'markdown editor'],
    [/이력서|포트폴리오/, 'resume builder'],
    [/설문|투표/, 'survey'],
    [/날씨/, 'weather'],
    [/로또|복권/, 'lottery'],
    [/가계|장부/, 'ledger']
  ];

  J.intent = {
    parse: function (text) {
      var t = String(text || '').trim();
      var form = '답변';
      FORM.forEach(function (f) { if (f.re.test(t)) form = f.k; });
      if (form === '답변' && J.route) {
        var r = J.route(t, {});
        if (r.mode === 'dreamteam') form = '글';
        if (r.mode === 'talk') form = '결정';
      }
      if (form === '앱' && /(카드뉴스|블로그|보고서)/.test(t) && !/(앱|프로그램|게임|웹사이트|웹앱)/.test(t)) form = '글';

      var who = '나';
      var mWho = t.match(/(비개발자|초보|초짜|처음\s*하는|40대|50대|60대|자영업자|사장님|학생|가족|아이|부모님|어르신)/);
      if (mWho) who = mWho[1];

      var goal = J.plain(t).replace(/\s+/g, ' ');
      if (goal.length > 70) goal = J.clip(goal, 70);

      var keywords = [];
      DICT.forEach(function (d) { if (d[0].test(t)) keywords.push(d[1]); });
      // 영어 단어도 키워드로
      (t.match(/[A-Za-z][A-Za-z0-9.+-]{2,}/g) || []).slice(0, 3).forEach(function (w) {
        if (keywords.indexOf(w.toLowerCase()) === -1) keywords.push(w.toLowerCase());
      });
      var needsTools = TOOL_HINT.test(t) && (form === '앱' || /(설치|라이브러리|오픈소스|깃허브|도구|자동화)/i.test(t));
      if (form === '앱') needsTools = true;
      if (!keywords.length && needsTools) {
        // 키워드가 없으면 형태에서 유추
        keywords.push(form === '앱' ? 'web app' : 'utility');
      }
      var out = form === '앱' ? '작동하는 앱' : form === '글' ? '완성된 글' : form === '결정' ? '비교·결론' : '바로 쓸 답';
      return {
        goal: goal,
        audience: who,
        form: form,
        output: out,
        keywords: keywords.slice(0, 3),
        needsTools: needsTools,
        raw: t
      };
    },

    card: function (intent, opts) {
      opts = opts || {};
      var tools = (intent.keywords || []).map(function (k) { return '<span class="tc-check">' + J.esc(k) + '</span>'; }).join('');
      return '<div class="intent-card ' + (opts.inline ? 'inline' : '') + '">' +
        '<div class="ic-head"><span class="em">🎯</span>' +
        '<div class="grow"><b>이렇게 이해했습니다</b><span>틀리면 고쳐 주세요 — 바로 반영합니다</span></div>' +
        '<button class="ic-edit" data-intent-edit="1">수정</button></div>' +
        '<div class="ic-rows">' +
        '<div class="ic-row"><span class="k">목적</span><span class="v">' + J.esc(intent.goal) + '</span></div>' +
        '<div class="ic-row"><span class="k">대상</span><span class="v">' + J.esc(intent.audience) + '</span></div>' +
        '<div class="ic-row"><span class="k">결과물</span><span class="v">' + J.esc(intent.output) + '</span></div>' +
        '</div>' +
        (tools ? '<div class="ic-tools"><span class="xs muted" style="align-self:center">찾을 도구</span>' + tools + '</div>' : '') +
        '<div class="ic-note">' + (intent.needsTools ? '필요한 도구가 있으면 GitHub에서 스타 많은 것을 먼저 검증해 알려 드립니다.' : '도구 없이 바로 진행할 수 있는 요청입니다.') + '</div>' +
        '</div>';
    },

    editSheet: function (intent, onSave) {
      J.sheet({
        title: '의도 고치기',
        body: '<p class="small muted" style="margin-bottom:10px">제가 이해한 것이 맞나요? 고쳐 주시면 그대로 다시 진행합니다.</p>' +
          '<label class="xs muted">목적</label>' +
          '<textarea id="ie-goal" rows="3" style="width:100%;margin:6px 0 12px;border-radius:12px;border:1px solid var(--line-2);background:var(--surface);padding:12px;font-size:var(--fs);line-height:1.6;outline:0">' + J.esc(intent.goal) + '</textarea>' +
          '<label class="xs muted">대상</label>' +
          '<input id="ie-who" type="text" value="' + J.esc(intent.audience) + '" style="width:100%;margin:6px 0 12px;min-height:44px;border-radius:12px;border:1px solid var(--line-2);background:var(--surface);padding:0 12px;font-size:var(--fs);outline:0">' +
          '<label class="xs muted">결과물</label>' +
          '<input id="ie-out" type="text" value="' + J.esc(intent.output) + '" style="width:100%;margin:6px 0 12px;min-height:44px;border-radius:12px;border:1px solid var(--line-2);background:var(--surface);padding:0 12px;font-size:var(--fs);outline:0">' +
          '<label class="xs muted">찾을 도구 (쉼표로 구분, 비우면 없음)</label>' +
          '<input id="ie-tools" type="text" value="' + J.esc((intent.keywords || []).join(', ')) + '" style="width:100%;margin:6px 0 16px;min-height:44px;border-radius:12px;border:1px solid var(--line-2);background:var(--surface);padding:0 12px;font-size:var(--fs);outline:0">' +
          '<button class="btn primary block" id="ie-save">이대로 진행</button>',
        onMount: function (sheet) {
          sheet.querySelector('#ie-save').addEventListener('click', function () {
            var n = {
              goal: sheet.querySelector('#ie-goal').value.trim(),
              audience: sheet.querySelector('#ie-who').value.trim() || '나',
              output: sheet.querySelector('#ie-out').value.trim(),
              keywords: sheet.querySelector('#ie-tools').value.split(',').map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 3),
              form: intent.form,
              raw: intent.raw
            };
            n.needsTools = n.keywords.length > 0;
            J.closeSheet();
            if (typeof onSave === 'function') onSave(n);
          });
        }
      });
    }
  };

  /* ------------------------------------------------ GitHub 검색 + 안전 검증 */
  var cache = {};
  function cacheGet(k) {
    var c = cache[k];
    if (c && Date.now() - c.at < 3600e3) return c.value;
    return null;
  }
  function cacheSet(k, v) { cache[k] = { at: Date.now(), value: v }; }

  J.tools = {
    search: async function (keywords) {
      var q = (keywords || []).join(' ');
      if (!q) return [];
      var hit = cacheGet('s:' + q);
      if (hit) return hit;
      var url = 'https://api.github.com/search/repositories?q=' + encodeURIComponent(q + ' in:name,description') + '&sort=stars&order=desc&per_page=5';
      var res;
      try {
        res = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } });
      } catch (e) {
        throw J.aiErr('network', 'GitHub에 연결하지 못했습니다.');
      }
      if (res.status === 403 || res.status === 429) {
        var e2 = J.aiErr('limit', 'GitHub 검색 한도에 걸렸습니다. 잠시 뒤 다시 시도하거나 GitHub에서 직접 검색해 주세요.');
        e2.href = 'https://github.com/search?q=' + encodeURIComponent(q) + '&s=stars&type=repositories';
        throw e2;
      }
      if (!res.ok) throw J.aiErr('http', 'GitHub 검색이 실패했습니다(HTTP ' + res.status + ').');
      var data = await res.json();
      var items = (data.items || []).map(J.tools.verify);
      cacheSet('s:' + q, items);
      return items;
    },

    verify: function (repo) {
      var pushed = new Date(repo.pushed_at || repo.updated_at || Date.now()).getTime();
      var days = Math.round((Date.now() - pushed) / 864e5);
      var stars = repo.stargazers_count || 0;
      var forks = repo.forks_count || 0;
      var lic = repo.license ? (repo.license.spdx_id || repo.license.name) : '';
      var archived = !!repo.archived;
      var official = /^(microsoft|google|facebook|facebookresearch|openai|anthropics|vercel|github|mozilla|apache|kubernetes|nodejs|python|electron|microsoft|vuejs|angular|sveltejs|tailwindlabs|remix-run|denoland|oven-sh|ionic-team|flutter)$/i.test(repo.owner ? repo.owner.login : '');
      var checks = [
        { k: '스타', v: stars.toLocaleString(), ok: stars >= 1000, warn: stars < 200 },
        { k: '포크', v: forks.toLocaleString(), ok: forks >= 100, warn: forks < 20 },
        { k: '최근 활동', v: archived ? '아카이브' : days + '일 전', ok: !archived && days <= 365, warn: archived || days > 730 },
        { k: '라이선스', v: lic || '없음', ok: !!lic, warn: !lic },
        { k: '공식', v: official ? '공식 조직' : '커뮤니티', ok: official, warn: false }
      ];
      var score = 0;
      if (stars >= 10000) score += 34; else if (stars >= 3000) score += 28; else if (stars >= 1000) score += 22; else if (stars >= 300) score += 14; else score += 6;
      if (forks >= 1000) score += 14; else if (forks >= 200) score += 10; else if (forks >= 50) score += 6;
      if (!archived && days <= 90) score += 26; else if (!archived && days <= 365) score += 20; else if (!archived && days <= 730) score += 10;
      if (lic) score += 12;
      if (official) score += 8;
      if (repo.open_issues_count != null && stars > 0) score += 4;
      return {
        name: repo.full_name,
        owner: repo.owner ? repo.owner.login : '',
        url: repo.html_url,
        desc: repo.description || '',
        stars: stars, forks: forks, days: days, license: lic, archived: archived,
        official: official, issues: repo.open_issues_count, lang: repo.language,
        topics: repo.topics || [], hasReleases: repo.has_downloads !== false,
        score: Math.min(100, score),
        checks: checks
      };
    }
  };

  function badgeClass(c) { return c.warn ? 'warn' : (c.ok ? 'ok' : ''); }

  J.tools.cardHTML = function (list, opts) {
    opts = opts || {};
    if (!list.length) return '';
    var top = list[0];
    return '<div class="tools-head"><span class="em">🔎</span><span>GitHub에서 검증한 도구</span>' +
      '<span class="pill ' + (top.score >= 70 ? 'ok' : 'warn') + '" style="margin-left:auto">1순위 안전도 ' + top.score + '/100</span></div>' +
      list.map(function (r, i) {
        return '<div class="tool-card" data-tool="' + i + '">' +
          '<div class="tc-head"><div class="grow"><div class="repo">' + J.esc(r.name) + '</div>' +
          '<div class="own">' + (r.official ? '공식 조직 · ' : '') + (r.lang || '언어 미상') + ' · ' + J.esc(r.license || '라이선스 없음') + '</div></div>' +
          '<span class="score' + (r.score >= 70 ? '' : ' warn') + '">' + r.score + '</span></div>' +
          '<div class="tc-desc">' + J.esc(J.clip(r.desc, 120)) + '</div>' +
          '<div class="tc-checks">' + r.checks.map(function (c) {
            return '<span class="tc-check ' + badgeClass(c) + '">' + c.k + ' ' + J.esc(String(c.v)) + '</span>';
          }).join('') + '</div>' +
          '<div class="tc-actions">' +
          '<a class="btn ghost sm" href="' + r.url + '" target="_blank" rel="noopener">저장소 ↗</a>' +
          '<a class="btn ghost sm" href="' + r.url + '/releases" target="_blank" rel="noopener">릴리스 ↗</a>' +
          '<button class="btn soft sm" data-tool="' + i + '" data-actate="use">이 구조로 만들기</button>' +
          '</div>' +
          '<div class="tc-note">' + (r.archived ? '⚠️ 아카이브된 저장소입니다. 대안을 함께 비교하세요. ' : '') +
          (r.days > 365 ? '⚠️ 1년 넘게 업데이트가 없습니다. ' : '') +
          (!r.license ? '⚠️ 라이선스가 없으면 상업적 사용에 주의하세요. ' : '') +
          '스타·활동·라이선스는 GitHub 공개 정보로 자동 확인한 결과입니다.</div>' +
          '</div>';
      }).join('') +
      '<div class="tc-note">설치는 사용자가 버튼을 눌러야 진행됩니다. 앱이 몰래 설치하지 않습니다.</div>';
  };

  /* 웹에서 바로 실행 가능한지 / 설치가 필요한지 */
  J.tools.kind = function (repo) {
    var lang = String(repo.lang || '').toLowerCase();
    var topics = (repo.topics || []).join(' ').toLowerCase();
    if (/javascript|typescript|html|css|vue|svelte/.test(lang) || /web|pwa|browser/.test(topics)) return 'web';
    return 'install';
  };

  J.tools.usageHTML = function (repo) {
    var kind = J.tools.kind(repo);
    if (kind === 'web') {
      return '<div class="tc-note">웹에서 바로 되는 도구입니다 — 검증된 구조를 반영해 앱을 만들고 <b>🚀 지금 실행</b>으로 바로 씁니다.</div>';
    }
    var cmd = 'adb install -r ' + (repo.name.split('/')[1] || 'app') + '.apk';
    return '<div class="tc-note">설치가 필요한 프로그램입니다. 아래에서 공식 릴리스를 열어 직접 설치하세요. (안드로이드 보안상 자동 설치는 하지 않습니다)</div>' +
      '<div class="row wrap mt8"><a class="btn primary sm" href="' + repo.url + '/releases/latest" target="_blank" rel="noopener">⬇ 공식 릴리스 열기</a>' +
      '<button class="btn ghost sm" data-copycmd="' + J.esc(cmd) + '">설치 명령 복사</button></div>' +
      '<pre style="margin-top:8px;font-size:11.5px">' + J.esc(cmd) + '</pre>';
  };

  J.tools.bindCards = function (scope) {
    if (!scope) return;
    scope.querySelectorAll('[data-copycmd]').forEach(function (b) {
      b.addEventListener('click', function () { J.copy(b.dataset.copycmd); });
    });
  };

  /* 한 번에: 검색 + 카드 + 상태 */
  J.tools.discover = async function (intent, host, opts) {
    opts = opts || {};
    if (!host) return [];
    if (!intent.keywords || !intent.keywords.length) {
      host.innerHTML = '<div class="tools-status">필요한 외부 도구가 없어 바로 만들 수 있습니다.</div>';
      return [];
    }
    host.innerHTML = '<div class="tools-status">🔎 GitHub에서 스타 많은 도구를 찾고 안전성을 확인하는 중…</div>';
    try {
      var list = await J.tools.search(intent.keywords);
      if (!list.length) {
        host.innerHTML = '<div class="tools-status">조건에 맞는 검증된 도구를 찾지 못했습니다. 기본 구조로 만듭니다.</div>';
        return [];
      }
      host.innerHTML = J.tools.cardHTML(list);
      J.tools.bindCards(host);
      host.querySelectorAll('[data-actate]').forEach(function (b) {
        b.addEventListener('click', function () {
          var repo = list[+b.dataset.tool];
          J.toast(repo.name + ' 구조를 반영합니다');
          if (opts.onPick) opts.onPick(repo);
        });
      });
      return list;
    } catch (e) {
      var msg = J.aiFriendly(e);
      host.innerHTML = '<div class="tools-status">⚠️ ' + J.esc(msg) + '</div>' +
        (e.href ? '<div class="mt8"><a class="btn ghost sm" href="' + e.href + '" target="_blank" rel="noopener">GitHub에서 직접 검색 ↗</a></div>' : '');
      return [];
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = J.intent;
})(typeof window !== 'undefined' ? window : globalThis);
