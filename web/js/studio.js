/* =========================================================
   알파 에이전트 — 스튜디오 (한 줄 입력 → 자동 라우팅 → 실행)
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J;
  var doc = root.document;
  function $(id) { return doc.getElementById(id); }

  var S = {
    atts: [],          // {id, name, type, size, dataUrl, text}
    mode: 'auto',
    busy: false,
    route: null,
    abort: null,
    session: null
  };
  J.studio = S;

  function session() {
    var st = J.ST.chat;
    if (!st.currentId) {
      var s = { id: J.uid('c'), title: '새 대화', at: Date.now(), messages: [] };
      st.sessions.unshift(s);
      st.currentId = s.id;
      J.saveChat();
    }
    var cur = st.sessions.filter(function (x) { return x.id === st.currentId; })[0];
    if (!cur) {
      cur = { id: J.uid('c'), title: '새 대화', at: Date.now(), messages: [] };
      st.sessions.unshift(cur);
      st.currentId = cur.id;
    }
    return cur;
  }
  S.session = session;

  function newSession() {
    var s = { id: J.uid('c'), title: '새 대화', at: Date.now(), messages: [] };
    J.ST.chat.sessions.unshift(s);
    J.ST.chat.currentId = s.id;
    J.saveChat();
    render();
    return s;
  }
  S.newSession = newSession;

  /* ------------------------------------------------ 렌더 */
  function render() {
    var box = $('st-chat');
    if (!box) return;
    var s = session();
    var msgs = s.messages;
    $('st-empty').hidden = msgs.length > 0;
    box.innerHTML = '';
    msgs.forEach(function (m) { box.appendChild(msgNode(m)); });
    scrollBottom();
  }
  S.render = render;

  function scrollBottom() {
    if (J.app && J.app.tab && J.app.tab !== 'studio') return;   /* 숨은 화면이 다른 탭을 스크롤하지 않게 (v1.6.0) */
    requestAnimationFrame(function () {
      var h = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
      window.scrollTo({ top: h, behavior: 'smooth' });
    });
  }

  function msgNode(m) {
    var el = doc.createElement('div');
    el.className = 'msg ' + (m.role === 'user' ? 'user' : 'ai');
    el.dataset.id = m.id;
    if (m.role === 'user') {
      el.innerHTML =
        '<div class="av" aria-hidden="true">🙂</div>' +
        '<div class="body"><div class="who"><b>나</b><span>' + J.fmtTime(m.at) + '</span></div>' +
        (m.images && m.images.length ? '<div class="attachments">' + m.images.map(function (src) {
          return '<div class="att" style="padding:4px"><img src="' + src + '" alt="첨부 사진" style="width:96px;height:96px;border-radius:10px;object-fit:cover"></div>';
        }).join('') + '</div>' : '') +
        '<div class="bubble">' + J.esc(m.text).replace(/\n/g, '<br>') + '</div></div>';
    } else {
      var who = m.who || '알파';
      el.innerHTML =
        J.avatar('jarvis', { cls: 'av', title: who }) +
        '<div class="body"><div class="who"><b>' + J.esc(who) + '</b><span>' + J.fmtTime(m.at) + '</span>' +
        (m.demo ? '<span class="pill" style="padding:1px 7px;font-size:11px">체험</span>' : '') + '</div>' +
        '<div class="bubble' + ((m.nokey || m.recover || m.keyfail) ? ' bare' : '') + '">' + (m.nokey ? J.nokeyCard() : m.recover ? J.aiRecoverCard(m.recover) : m.keyfail ? J.aiKeyCard(m.keyfail, { retry: true }) : (m.text ? J.md(m.text) : '<span class="typing"><i></i><i></i><i></i></span>') + (m.routeText ? '<div class="kroute">' + J.esc(m.routeText) + '</div>' : '')) + '</div>' +
        (m.streaming || m.nokey || m.recover || m.keyfail ? '' : actionsHTML(m)) + '</div>';
      if (m.nokey) {
        J.bindNokeyCard(el, { onTrial: m.retry || function () { J.toast('🎭 체험 모드를 켰습니다 — 같은 질문을 한 번 더 보내면 예시 답변이 나옵니다'); } });
      }
      if (m.recover && J.bindRecoverCard) J.bindRecoverCard(el, { onRetry: m.retryFn });
      if (m.keyfail && J.bindKeyCard) J.bindKeyCard(el, { fail: m.keyfail, onRetry: m.retryFn, onChanged: function () { render(); } });
    }
    return el;
  }

  function actionsHTML(m) {
    return '<div class="msg-actions">' +
      '<button class="mini-btn" data-ma="copy">복사</button>' +
      '<button class="mini-btn" data-ma="speak">읽기</button>' +
      '<button class="mini-btn" data-ma="save">저장</button>' +
      '<button class="mini-btn" data-ma="brain">🧠 두뇌</button>' +
      '<button class="mini-btn" data-ma="remind">기억</button>' +
      '</div>';
  }

  function bindActions(el, m) {
    el.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-ma]');
      if (!b) return;
      var act = b.dataset.ma;
      if (act === 'copy') J.copy(m.text);
      if (act === 'speak') speak(m.text);
      if (act === 'save') J.download('jarvis-' + Date.now() + '.md', m.text, 'text/markdown');
      if (act === 'brain') {
        if (J.parts && J.parts.saveToBrain) J.parts.saveToBrain('studio', J.clip(J.plain(m.text), 40) || '알파 답변', m.text);
      }
      if (act === 'remind') {
        var t = J.clip(J.plain(m.text), 50);
        J.addReminder(t, 0);
        J.toast('기억함에 넣었습니다');
        if (J.library) J.library.renderBadge();
      }
    });
  }

  function updateBubble(m) {
    var el = $('st-chat').querySelector('[data-id="' + m.id + '"]');
    if (!el) return;
    var b = el.querySelector('.bubble');
    if (!b) return;
    if (m.recover && J.aiRecoverCard) {
      /* 429는 말풍선 문구 대신 복구 카드로 (버튼 포함) */
      b.classList.add('bare');
      b.innerHTML = J.aiRecoverCard(m.recover);
      if (J.bindRecoverCard) J.bindRecoverCard(b, { onRetry: m.retryFn });
      return;
    }
    if (m.keyfail && J.aiKeyCard) {
      b.classList.add('bare');
      b.innerHTML = J.aiKeyCard(m.keyfail, { retry: true });
      if (J.bindKeyCard) J.bindKeyCard(b, { fail: m.keyfail, onRetry: m.retryFn, onChanged: function () { render(); } });
      return;
    }
    b.innerHTML = (m.text ? J.md(m.text) : '<span class="typing"><i></i><i></i><i></i></span>') +
      (m.routeText ? '<div class="kroute">' + J.esc(m.routeText) + '</div>' : '');
  }

  /* ------------------------------------------------ 입력 */
  function autoGrow(ta) {
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 180) + 'px';
  }

  function setMode(mode) {
    S.mode = mode;
    J.ST.settings.lastMode = mode;
    J.saveSettings();
    Array.prototype.forEach.call(doc.querySelectorAll('#mode-row .mode-chip'), function (b) {
      var on = b.dataset.mode === mode;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    updateRoute();
  }
  S.setMode = setMode;

  function updateRoute() {
    var text = ($('st-input').value || '').trim();
    var hint = $('route-hint');
    if (S.mode !== 'auto' || !text) { hint.classList.add('hidden'); S.route = null; return; }
    var r = J.route(text, { files: S.atts });
    S.route = r;
    $('rh-ico').textContent = r.icon;
    $('rh-title').textContent = r.title + ' 추천';
    $('rh-why').textContent = r.why;
    hint.classList.remove('hidden');
  }

  /* ------------------------------------------------ 첨부 */
  function addFiles(files) {
    Array.prototype.slice.call(files || []).forEach(function (f) {
      if (S.atts.length >= 4) return;
      if (/^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|heic)$/i.test(f.name)) {
        J.fileToDataUrl(f).then(function (url) {
          return J.shrinkImage(url, 900);
        }).then(function (small) {
          S.atts.push({ id: J.uid('a'), name: f.name, type: 'image', size: f.size, dataUrl: small });
          renderAtts();
          updateRoute();
        }).catch(function () { J.toast('사진을 불러오지 못했습니다'); });
      } else if (/\.(apk|pdf)$/i.test(f.name)) {
        S.atts.push({ id: J.uid('a'), name: f.name, type: 'file', size: f.size });
        renderAtts();
        updateRoute();
        if (/\.apk$/i.test(f.name)) J.toast('APK는 🔍 앱 분해 탭에서 구조·권한·코드까지 볼 수 있습니다');
      } else if (f.size > 400 * 1024) {
        S.atts.push({ id: J.uid('a'), name: f.name, type: 'file', size: f.size });
        renderAtts(); updateRoute();
        J.toast('파일이 커서 이름만 참고합니다');
      } else {
        J.fileToText(f).then(function (txt) {
          S.atts.push({ id: J.uid('a'), name: f.name, type: 'text', size: f.size, text: txt });
          renderAtts(); updateRoute();
        }).catch(function () { J.toast('파일을 읽지 못했습니다'); });
      }
    });
  }
  S.addFiles = addFiles;

  function renderAtts() {
    var host = $('st-atts');
    if (!S.atts.length) { host.hidden = true; host.innerHTML = ''; return; }
    host.hidden = false;
    host.innerHTML = S.atts.map(function (a) {
      return '<div class="att" data-att="' + a.id + '">' +
        (a.type === 'image' ? '<img src="' + a.dataUrl + '" alt="">' : '<span class="em">' + (/\.apk$/i.test(a.name) ? '📦' : /\.pdf$/i.test(a.name) ? '📄' : '🗎') + '</span>') +
        '<span class="nm">' + J.esc(a.name) + '</span>' +
        '<button class="x" aria-label="빼기">✕</button></div>';
    }).join('');
    host.querySelectorAll('[data-att]').forEach(function (el) {
      el.querySelector('.x').addEventListener('click', function () {
        S.atts = S.atts.filter(function (a) { return a.id !== el.dataset.att; });
        renderAtts(); updateRoute();
      });
    });
  }

  function attsBlock() {
    var t = [];
    S.atts.forEach(function (a) {
      if (a.type === 'text' && a.text) t.push('[첨부 ' + a.name + ']\n' + J.clip(a.text, 3500));
      else if (a.type === 'file') t.push('[첨부 ' + a.name + '] (내용은 열지 못했습니다. 파일 이름과 크기만 참고)');
    });
    return t.join('\n\n');
  }
  function imagesOf() {
    return S.atts.filter(function (a) { return a.type === 'image'; }).map(function (a) { return a.dataUrl; });
  }

  /* ------------------------------------------------ 보내기 */
  async function send(fixedText) {
    if (S.busy) { J.toast('지금 처리 중입니다'); return; }
    var text = (fixedText != null ? fixedText : $('st-input').value || '').trim();
    if (!text && !S.atts.length) { $('st-input').focus(); return; }

    var s = session();
    var imgs = imagesOf();
    var attsSnapshot = S.atts.slice();
    var block = attsBlock();
    var full = text + (block ? '\n\n' + block : '');

    var um = { id: J.uid('m'), role: 'user', text: text || (S.atts.length ? '(첨부한 자료를 봐 주세요)' : ''), images: imgs, at: Date.now() };
    s.messages.push(um);
    if (s.messages.length === 1) s.title = J.clip(text || '사진 문의', 40);
    J.saveChat();
    $('st-input').value = '';
    autoGrow($('st-input'));
    S.atts = [];
    renderAtts();
    var node = msgNode(um);
    $('st-chat').appendChild(node);
    $('st-empty').hidden = true;
    scrollBottom();
    updateRoute();

    var r = S.route && S.mode === 'auto' ? S.route : (S.mode !== 'auto' ? { mode: S.mode } : J.route(text, { files: [] }));
    if (S.mode === 'auto' && !r.build && !r.reverse) {
      var fresh = J.route(text, { files: attsSnapshot });
      r = fresh;
    }

    var intent = J.intent ? J.intent.parse(full || text) : null;
    if (r.mode === 'dreamteam') {
      $('route-hint').classList.add('hidden');
      if (J.app) J.app.go('dreamteam');
      noteHandoff(s, '🚀 4단계 드림팀으로 넘겼습니다 — 드림팀 탭에서 진행 상황을 볼 수 있어요');
      J.dreamteam.start(text || full, { atts: attsSnapshot, intent: intent });
      return;
    }
    if (r.mode === 'talk') {
      $('route-hint').classList.add('hidden');
      if (J.app) J.app.go('talk');
      noteHandoff(s, (r.build ? '🛠️ 앱 만들기' : '💬 AI 단톡방') + '으로 넘겼습니다 — AI TALK 탭에서 이어집니다');
      J.talk.start(text || full, { reverse: !!r.reverse, build: !!r.build, atts: attsSnapshot, images: imgs, intent: intent });
      return;
    }

    // 알파 즉답
    await runAnswer(full || text, s, imgs, text);
  }
  S.send = send;

  function noteHandoff(s, text) {
    s.messages.push({ id: J.uid('m'), role: 'ai', text: text, at: Date.now(), who: '안내', emoji: '↗️', demo: false, streaming: false });
    J.saveChat();
    render();
  }

  async function runAnswer(prompt, s, imgs, rawText) {
    S.busy = true;
    setSendState('stop');
    /* 키도 없고 체험 모드도 꺼져 있으면 — 예시 답 대신 안내 카드 */
    if (!J.ai.ready()) {
      var nm = { id: J.uid('m'), role: 'ai', text: '', at: Date.now(), who: '안내', nokey: true, streaming: false };
      s.messages.push(nm);
      J.saveChat();
      nm.retry = function () {
        var idx = s.messages.indexOf(nm);
        if (idx >= 0) s.messages.splice(idx, 1);
        var old = $('st-chat').querySelector('[data-id="' + nm.id + '"]');
        if (old) old.remove();
        J.saveChat();
        runAnswer(prompt, s, imgs, rawText);
      };
      var nel = msgNode(nm);
      $('st-chat').appendChild(nel);
      $('st-empty').hidden = true;
      scrollBottom();
      J.bindNokeyCard(nel, { onTrial: nm.retry });
      S.busy = false;
      setSendState('send');
      return;
    }
    var m = { id: J.uid('m'), role: 'ai', text: '', at: Date.now(), who: '알파', emoji: '⚡', demo: J.demoActive(), streaming: true };
    s.messages.push(m);
    var el = msgNode(m);
    $('st-chat').appendChild(el);
    bindStreamActions(el, m);
    scrollBottom();

    var content = [];
    if (imgs && imgs.length) {
      imgs.forEach(function (src) { content.push({ type: 'image_url', image_url: { url: src } }); });
    }
    content.push({ type: 'text', text: prompt });
    var messages = [
      { role: 'system', content: '당신은 알파입니다 — 사용자의 모든 AI와 일을 하나로 모은 한국어 개인 비서 코어입니다. 짧고 분명하게, 바로 쓸 수 있게 답합니다. 모르면 모른다고 말합니다.' }
    ];
    // 이전 대화 맥락(최근 6개)
    s.messages.slice(-8, -2).forEach(function (x) {
      if (x.text && !x.streaming) messages.push({ role: x.role === 'user' ? 'user' : 'assistant', content: x.text });
    });
    messages.push({ role: 'user', content: content.length === 1 ? prompt : content });

    var ctrl = new AbortController();
    S.abort = ctrl;
    var throttled = 0;
    try {
      var text = await J.ai.ask({
        kind: 'jarvis',
        messages: messages,
        target: (J.parts ? J.parts.target('studio') : J.defaultTarget('fast')),
        signal: ctrl.signal,
        maxTokens: 1600,
        onDelta: function () {
          var now = Date.now();
          if (now - throttled > 60) { throttled = now; updateBubble(m); }
        },
        onNotice: function (msg) { showNotice(msg); },
        onFallback: function (c) { m.via = (J.SERVICES[c.service] || {}).label; },
        onRoute: function (route) {
          var t = J.aiRelayText ? J.aiRelayText(route) : '';
          if (t) { m.routeText = t; updateBubble(m); }
        }
      });
      m.text = text;
      m.streaming = false;
      updateBubble(m);
      var host = $('st-chat').querySelector('[data-id="' + m.id + '"]');
      if (host) {
        var acts = doc.createElement('div');
        acts.innerHTML = actionsHTML(m);
        host.querySelector('.body').appendChild(acts.firstChild);
        bindActions(host, m);
      }
      if (J.ST.settings.speak) speak(text);
      if (J.ST.settings.auto) maybeRemind(text, rawText);
    } catch (e) {
      m.streaming = false;
      if (J.isAbort(e)) {
        m.text = m.text || '(중지했습니다)';
      } else if (e && e.fail && e.fail.kind === 'limit') {
        /* 429는 한 장의 복구 카드 + 그 자리에서 재시도 */
        m.recover = e.fail;
        m.error = true;
        m.retryFn = function () {
          var idx = s.messages.indexOf(m);
          if (idx >= 0) s.messages.splice(idx, 1);
          J.saveChat();
          render();
          runAnswer(prompt, s, imgs, rawText);
        };
      } else if (e && e.fail && e.fail.kind === 'key') {
        /* 열쇠 거절 — 어느 서비스의 어떤 키가 왜인지 카드로 */
        m.keyfail = e.fail;
        m.error = true;
        m.retryFn = function () {
          var idx = s.messages.indexOf(m);
          if (idx >= 0) s.messages.splice(idx, 1);
          J.saveChat();
          render();
          runAnswer(prompt, s, imgs, rawText);
        };
        if (J.aiBar && J.aiBar.update) J.aiBar.update();
      } else {
        m.text = '⚠️ ' + J.aiFriendly(e);
        m.error = true;
      }
      updateBubble(m);
      var host2 = $('st-chat').querySelector('[data-id="' + m.id + '"]');
      if (host2 && !m.error) {
        var a2 = doc.createElement('div');
        a2.innerHTML = actionsHTML(m);
        host2.querySelector('.body').appendChild(a2.firstChild);
        bindActions(host2, m);
      }
    } finally {
      S.busy = false;
      S.abort = null;
      setSendState('send');
      J.saveChat();
      var title = s.title || J.clip(rawText || '알파 대화', 40);
      s.title = title;
      J.addRecord('jarvis', { id: s.id, refId: s.id, title: title, summary: m.text, at: Date.now() });
    }
  }

  function bindStreamActions(el, m) {
    // 스트리밍 중에도 중지는 가능하게
  }

  function maybeRemind(answer, question) {
    // "기억해" 같은 요청이면 알람으로
    if (!/기억해|잊지\s*마|알려줘.*까지|리마인드/.test(question || '')) return;
    J.addReminder(J.clip(J.plain(question), 60), 0);
    J.toast('기억함에 넣어 뒀습니다');
    if (J.library) J.library.renderBadge();
  }

  function showNotice(msg) {
    var n = doc.createElement('div');
    n.className = 'notice';
    n.textContent = msg;
    $('st-chat').appendChild(n);
    setTimeout(function () { n.remove(); }, 4200);
  }

  function setSendState(state) {
    var b = $('st-send');
    if (!b) return;
    b.classList.toggle('stop', state === 'stop');
    b.innerHTML = state === 'stop'
      ? '<svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>'
      : '<svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
    b.setAttribute('aria-label', state === 'stop' ? '중지' : '보내기');
  }

  /* ------------------------------------------------ 음성 · 읽기 */
  var recog = null;
  /* v1.6.1 — 음성은 J.voice 로 통일 (빠른 인식·네이티브·고정밀 AI) */
  function startVoice() {
    J.haptic(10);
    if (J.voice) { J.voice.listen({ input: 'st-input', sendId: 'st-send' }); return; }
    var SR = root.SpeechRecognition || root.webkitSpeechRecognition;
    if (!SR) { J.toast('이 기기에서는 음성 입력을 지원하지 않습니다'); return; }
    try {
      recog = new SR();
      recog.lang = 'ko-KR';
      recog.interimResults = true;
      recog.continuous = false;
      var btn = $('st-mic');
      btn.classList.add('rec');
      recog.onresult = function (ev) {
        var t = '';
        for (var i = ev.resultIndex; i < ev.results.length; i++) t += ev.results[i][0].transcript;
        $('st-input').value = t;
        autoGrow($('st-input'));
        updateRoute();
      };
      recog.onerror = function () { J.toast('음성을 알아듣지 못했습니다'); };
      recog.onend = function () { btn.classList.remove('rec'); };
      recog.start();
    } catch (e) { J.toast('음성 입력을 시작하지 못했습니다'); }
  }

  root.__jvOnSpeech = function (obj) {
    var o = typeof obj === 'string' ? JSON.parse(obj) : obj;
    /* 홈(알파 홈)이 열려 있으면 알파 입력창으로 (v1.6.0) */
    if (J.app && J.app.tab === 'home' && J.home && J.home.receiveSpeech) { J.home.receiveSpeech(o); return; }
    if (o.error) { J.toast(o.error); return; }
    if (o.text) {
      $('st-input').value = o.text;
      autoGrow($('st-input'));
      updateRoute();
      J.toast('음성을 받았습니다 — 보내기를 누르세요');
    }
  };

  var speaking = false;
  function speak(text) {
    var t = J.plain(text).slice(0, 1500);
    if (!t) return;
    /* v1.6.1 — 고른 목소리·속도로 (J.voice) */
    if (J.voice) {
      if (J.voice.isSpeaking()) { J.voice.stopSpeak(); return; }
      J.voice.speak(text, { force: true });
      return;
    }
    if (root.AndroidBridge && root.AndroidBridge.speak) {
      root.AndroidBridge.speak(t);
      root.AndroidBridge.setSpeechRate && root.AndroidBridge.setSpeechRate(J.ST.settings.speechRate || 1);
      return;
    }
    if (!root.speechSynthesis) { J.toast('이 기기에서는 읽어주기를 지원하지 않습니다'); return; }
    if (speaking) { root.speechSynthesis.cancel(); speaking = false; return; }
    var u = new SpeechSynthesisUtterance(t);
    u.lang = 'ko-KR';
    u.rate = J.ST.settings.speechRate || 1;
    u.onend = function () { speaking = false; };
    speaking = true;
    root.speechSynthesis.speak(u);
  }
  S.speak = speak;

  /* ------------------------------------------------ 초기화 */
  S.init = function () {
    var ta = $('st-input');
    ta.addEventListener('input', function () { autoGrow(ta); updateRoute(); });
    ta.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); }
    });
    $('st-send').addEventListener('click', function () {
      if (S.busy && S.abort) { S.abort.abort(); return; }
      send();
    });
    $('st-camera').addEventListener('click', function () { $('st-caminput').click(); });
    $('st-caminput').addEventListener('change', function (e) { addFiles(e.target.files); e.target.value = ''; });
    $('st-file').addEventListener('click', function () { $('st-fileinput').click(); });
    $('st-fileinput').addEventListener('change', function (e) { addFiles(e.target.files); e.target.value = ''; });
    $('st-mic').addEventListener('click', startVoice);
    $('rh-go').addEventListener('click', function () { send(); });
    doc.querySelectorAll('#mode-row .mode-chip').forEach(function (b) {
      b.addEventListener('click', function () { setMode(b.dataset.mode); });
    });
    doc.querySelectorAll('#start-chips [data-start]').forEach(function (b) {
      b.addEventListener('click', function () { quickStart(b.dataset.start); });
    });
    doc.querySelectorAll('#quick-chips [data-quick]').forEach(function (b) {
      b.addEventListener('click', function () {
        $('st-input').value = b.dataset.quick;
        autoGrow($('st-input'));
        updateRoute();
        if (b.dataset.quick === '이 사진 설명해줘') { $('st-caminput').click(); return; }
        send(b.dataset.quick);
      });
    });
    // 드래그 앤 드롭
    ['dragover', 'drop'].forEach(function (ev) {
      doc.addEventListener(ev, function (e) {
        if (ev === 'dragover') { e.preventDefault(); return; }
        e.preventDefault();
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
      });
    });
    // 공유로 들어온 내용 (안드로이드)
    root.__jvShare = function (obj) {
      var o = typeof obj === 'string' ? JSON.parse(obj) : obj;
      if (!o) return;
      if (o.text) { $('st-input').value = o.text; autoGrow($('st-input')); updateRoute(); }
      if (o.image) {
        S.atts.push({ id: J.uid('a'), name: o.name || '공유한 사진', type: 'image', dataUrl: o.image });
        renderAtts(); updateRoute();
      }
      if (J.app) J.app.go('studio');
      J.toast('공유한 내용을 받았습니다');
    };
    setMode(J.ST.settings.lastMode || 'auto');
    render();
    renderAtts();
  };

  function quickStart(kind) {
    if (kind === 'camera') { $('st-caminput').click(); return; }
    if (kind === 'hermes') {
      if (J.app) J.app.go('hermes');
      if (J.hermes) J.hermes.showView('run');
      var hi = $('hm-input');
      if (hi) setTimeout(function () { hi.focus(); }, 200);
      return;
    }
    if (kind === 'apk') {
      if (J.modules && !J.modules.isOn('inspector')) { J.toast('설정 › 모듈 관리에서 앱 분해를 먼저 켜 주세요'); return; }
      if (J.app) J.app.go('inspector');
      setTimeout(function () { if (J.inspector) J.inspector.pick(); }, 160);
      return;
    }
    if (kind === 'research') {
      setMode('auto');
      $('st-input').value = '유튜브 링크나 자료를 조사해서 블로그 글 한 편으로 완성해줘';
      autoGrow($('st-input')); updateRoute();
      J.toast('주제만 바꿔서 보내면 4단계로 완주합니다');
      $('st-input').focus();
      return;
    }
    if (kind === 'app') {
      setMode('auto');
      $('st-input').value = '할 일을 적으면 남는 메모 앱을 만들어줘';
      autoGrow($('st-input')); updateRoute();
      send();
      return;
    }
    if (kind === 'talk') {
      setMode('talk');
      $('st-input').value = '전기차 vs 하이브리드, 지금 뭐 살까?';
      autoGrow($('st-input')); updateRoute();
      J.toast('주제를 바꿔도 됩니다 — 보내면 AI들이 토론합니다');
      $('st-input').focus();
    }
  }
  S.quickStart = quickStart;

  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
