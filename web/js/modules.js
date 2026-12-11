/* =========================================================
   알파 에이전트 — 모듈 레지스트리 (붙였다 떼기)
   기본 모듈 6개 + 사용자가 추가하는 확장 슬롯.
   OFF 한 모듈은 하단 탭·화면에서 바로 사라집니다.
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J = root.J || {};
  var doc = root.document;
  function $(id) { return doc.getElementById(id); }

  J.MODULES = [
    { id: 'studio', name: '스튜디오', emoji: '✨', desc: '한 줄 입력 · 자동 라우팅 · 카메라·음성', tab: true, core: true, icon: 'spark' },
    { id: 'brain', name: '두뇌', emoji: '🧠', desc: '옵시디언식 지식 그래프 · 노트 · 백링크', tab: true },
    { id: 'knowledge', name: '지식 도서관', emoji: '📚', desc: '본체와 분리된 지식 서가 · 날짜별 자동 업데이트', tab: true },
    { id: 'tasks', name: '예약 태스크', emoji: '⏰', desc: '앱을 닫아도 정해진 시각에 실행 · WorkManager', tab: true },
    { id: 'dreamteam', name: '드림팀', emoji: '🚀', desc: '조사 → 초안 → 검수 → 완성 4단계', tab: true },
    { id: 'talk', name: 'AI TALK', emoji: '💬', desc: '멀티 AI 단톡방 · 앱 빌더', tab: true },
    { id: 'hub', name: '자동화 허브', emoji: '🤖', desc: '모바일 레시피 · GitHub 도구 검증', tab: true },
    { id: 'hermes', name: '자율 엔진', emoji: '🧠', desc: '계획→실행→자기 검증→수정→스킬 학습 · 승인 게이트', tab: true },
    { id: 'inspector', name: '앱 분해', emoji: '🔍', desc: 'APK 구조·권한·DEX·assets 코드 뜯어보기', tab: true },
    { id: 'library', name: '기록', emoji: '🗂️', desc: '대화·결과·기억 알람', tab: true },
    { id: 'settings', name: '설정', emoji: '⚙️', desc: '열쇠 · 화면 · 모듈 관리', tab: true, core: true }
  ];

  var M = {};
  J.modules = M;

  function defaults() { return { on: {}, custom: [] }; }
  function state() {
    if (!J.ST.settings.modules) J.ST.settings.modules = defaults();
    var m = J.ST.settings.modules;
    if (!m.on) m.on = {};
    if (!Array.isArray(m.custom)) m.custom = [];
    return m;
  }
  function save() { J.saveSettings(); }

  M.all = function () { return J.MODULES.slice(); };
  M.get = function (id) { return J.MODULES.filter(function (m) { return m.id === id; })[0]; };
  M.isOn = function (id) {
    var m = M.get(id);
    if (m && m.core) return true;
    var st = state();
    return st.on[id] !== false;
  };
  M.setOn = function (id, on) {
    var m = M.get(id);
    if (m && m.core) return;
    var st = state();
    st.on[id] = !!on;
    save();
    if (J.app && J.app.applyModules) J.app.applyModules();
  };
  M.tabs = function () {
    return J.MODULES.filter(function (m) { return m.tab && M.isOn(m.id); }).map(function (m) { return m.id; });
  };
  M.custom = function () { return state().custom; };
  M.addCustom = function (item) {
    var st = state();
    var m = {
      id: J.uid('mod'),
      name: J.clip(item.name || '새 모듈', 30),
      emoji: item.emoji || (item.type === 'link' ? '🔗' : '🧩'),
      type: item.type === 'link' ? 'link' : 'prompt',
      prompt: item.prompt || '',
      url: item.url || '',
      source: item.source || '',
      note: item.note || '',
      on: true,
      at: Date.now()
    };
    st.custom.unshift(m);
    save();
    if (J.app && J.app.applyModules) J.app.applyModules();
    return m;
  };
  M.removeCustom = function (id) {
    var st = state();
    st.custom = st.custom.filter(function (m) { return m.id !== id; });
    save();
    if (J.app && J.app.applyModules) J.app.applyModules();
  };
  M.toggleCustom = function (id) {
    var st = state();
    st.custom.forEach(function (m) { if (m.id === id) m.on = !m.on; });
    save();
    if (J.app && J.app.applyModules) J.app.applyModules();
  };
  M.activeCustom = function () { return state().custom.filter(function (m) { return m.on !== false; }); };

  M.runCustom = function (m) {
    if (m.type === 'link') {
      if (root.AndroidBridge && root.AndroidBridge.openExternal) root.AndroidBridge.openExternal(m.url);
      else root.open(m.url, '_blank', 'noopener');
      return;
    }
    if (J.app) J.app.go('studio');
    var ta = $('st-input');
    if (!ta) return;
    ta.value = m.prompt || m.name;
    ta.dispatchEvent(new Event('input'));
    ta.focus();
    J.toast('모듈 프롬프트를 넣었습니다 — 보내기를 누르세요');
  };

  /* ------------------------------------------------ 모듈 관리 시트 */
  M.sheet = function () {
    var st = state();
    var base = J.MODULES.map(function (m) {
      return '<div class="set-row"><div class="si">' + m.emoji + '</div>' +
        '<div class="stx"><b>' + m.name + (m.core ? ' 🔒' : '') + '</b><span>' + m.desc + (m.core ? ' · 항상 켜짐' : '') + '</span></div>' +
        '<div class="sx"><button class="switch' + (M.isOn(m.id) ? ' on' : '') + '" role="switch" aria-checked="' + (M.isOn(m.id) ? 'true' : 'false') + '" data-mod="' + m.id + '"' + (m.core ? ' disabled style="opacity:.45"' : '') + '></button></div></div>';
    }).join('');
    var custom = st.custom.length ? st.custom.map(function (m) {
      return '<div class="set-row"><div class="si">' + m.emoji + '</div>' +
        '<div class="stx"><b>' + J.esc(m.name) + '</b><span>' + (m.type === 'link' ? '링크 · ' + J.esc(J.clip(m.url, 40)) : '프롬프트 모듈') + '</span></div>' +
        '<div class="sx"><button class="switch' + (m.on !== false ? ' on' : '') + '" role="switch" aria-checked="' + (m.on !== false ? 'true' : 'false') + '" data-cmod="' + m.id + '"></button>' +
        '<button class="mini-btn" data-delmod="' + m.id + '" aria-label="삭제" style="color:var(--danger)">✕</button></div></div>';
    }).join('') : '<p class="xs muted" style="padding:10px 16px">아직 추가한 모듈이 없습니다.</p>';

    J.sheet({
      title: '🧩 모듈 관리',
      body:
        '<p class="xs muted" style="margin-bottom:8px">필요한 것만 켜 두세요. 끈 모듈은 하단 탭에서도 사라집니다.</p>' +
        '<div class="set-group" style="margin:0">' + base + '</div>' +
        '<div class="sec-head" style="padding:0;margin:18px 0 6px"><h3 style="font-size:var(--fs)">내 모듈 (확장 슬롯)</h3><span>직접 추가</span></div>' +
        '<div class="set-group" style="margin:0">' + custom + '</div>' +
        '<div class="row wrap mt12">' +
        '<button class="btn soft sm grow" id="mod-add-prompt">＋ 프롬프트 모듈</button>' +
        '<button class="btn ghost sm grow" id="mod-add-link">＋ 링크 모듈</button>' +
        '</div>' +
        '<p class="xs muted mt12" style="line-height:1.7">GitHub에서 검증한 도구는 <b>자동화 › 도구 카드</b>의 “모듈로 추가”로 붙일 수 있습니다. 언제든 떼어낼 수 있습니다.</p>',
      onMount: function (sheet) {
        sheet.querySelectorAll('[data-mod]').forEach(function (b) {
          b.addEventListener('click', function () {
            var id = b.dataset.mod;
            var next = !M.isOn(id);
            M.setOn(id, next);
            b.classList.toggle('on', next);
            b.setAttribute('aria-checked', next ? 'true' : 'false');
            J.toast((M.get(id).name || id) + (next ? ' 모듈을 붙였습니다' : ' 모듈을 떼었습니다'));
          });
        });
        sheet.querySelectorAll('[data-cmod]').forEach(function (b) {
          b.addEventListener('click', function () {
            M.toggleCustom(b.dataset.cmod);
            var m = M.custom().filter(function (x) { return x.id === b.dataset.cmod; })[0];
            b.classList.toggle('on', m && m.on !== false);
            b.setAttribute('aria-checked', m && m.on !== false ? 'true' : 'false');
            J.toast('모듈을 ' + (m && m.on !== false ? '켰습니다' : '껐습니다'));
          });
        });
        sheet.querySelectorAll('[data-delmod]').forEach(function (b) {
          b.addEventListener('click', function () {
            M.removeCustom(b.dataset.delmod);
            b.closest('.set-row').remove();
            J.toast('모듈을 삭제했습니다');
          });
        });
        sheet.querySelector('#mod-add-prompt').addEventListener('click', function () {
          J.closeSheet();
          M.addSheet('prompt');
        });
        sheet.querySelector('#mod-add-link').addEventListener('click', function () {
          J.closeSheet();
          M.addSheet('link');
        });
      }
    });
  };

  M.addSheet = function (type, preset) {
    preset = preset || {};
    var isLink = type === 'link';
    J.sheet({
      title: isLink ? '링크 모듈 추가' : '프롬프트 모듈 추가',
      body:
        '<p class="small muted" style="margin-bottom:10px">' + (isLink ? '검증한 사이트·도구를 한 번에 여는 버튼을 만듭니다.' : '자주 쓰는 지시를 버튼 하나로 저장합니다.') + '</p>' +
        '<label class="xs muted">이름</label>' +
        '<input id="ma-name" type="text" value="' + J.esc(preset.name || '') + '" placeholder="예: 뉴스 요약" style="width:100%;margin:6px 0 12px;min-height:44px;border-radius:12px;border:1px solid var(--line-2);background:var(--surface);padding:0 12px;font-size:var(--fs);outline:0">' +
        (isLink
          ? '<label class="xs muted">주소</label><input id="ma-url" type="url" value="' + J.esc(preset.url || '') + '" placeholder="https://…" style="width:100%;margin:6px 0 12px;min-height:44px;border-radius:12px;border:1px solid var(--line-2);background:var(--surface);padding:0 12px;font-size:var(--fs);outline:0">'
          : '<label class="xs muted">지시문</label><textarea id="ma-prompt" rows="4" placeholder="예: 공유한 사진을 읽고 3줄로 설명해줘" style="width:100%;margin:6px 0 12px;border-radius:12px;border:1px solid var(--line-2);background:var(--surface);padding:12px;font-size:var(--fs);line-height:1.6;outline:0">' + J.esc(preset.prompt || '') + '</textarea>') +
        '<button class="btn primary block" id="ma-save">추가</button>',
      onMount: function (sheet) {
        sheet.querySelector('#ma-save').addEventListener('click', function () {
          var name = (sheet.querySelector('#ma-name').value || '').trim();
          if (!name) { J.toast('이름을 적어 주세요'); return; }
          var item = { name: name, type: isLink ? 'link' : 'prompt', emoji: isLink ? '🔗' : '🧩', source: preset.source || '' };
          if (isLink) {
            var url = (sheet.querySelector('#ma-url').value || '').trim();
            if (!/^https?:\/\//.test(url)) { J.toast('주소를 확인해 주세요'); return; }
            item.url = url;
          } else {
            var p = (sheet.querySelector('#ma-prompt').value || '').trim();
            if (!p) { J.toast('지시문을 적어 주세요'); return; }
            item.prompt = p;
          }
          M.addCustom(item);
          J.closeSheet();
          J.toast('모듈을 추가했습니다');
        });
      }
    });
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = M;
})(typeof window !== 'undefined' ? window : globalThis);
