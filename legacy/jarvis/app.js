/* ==========================================================
   J.A.R.V.I.S. — 개인 비서 (PWA / APK 공용)
   로컬 Hermes · OpenAI 호환 서버와 직접 통신합니다.
   저장은 이 기기의 localStorage 에만 합니다.
   ========================================================== */
(function () {
  'use strict';

  var VERSION = '1.0.0';
  var NATIVE = window.JarvisNative || null;

  // 아주 오래된 WebView 대비 (AbortController 없으면 대체 구현)
  if (typeof window.AbortController === 'undefined') {
    window.AbortController = function () {
      this.signal = { aborted: false, addEventListener: function () {}, removeEventListener: function () {} };
      this.abort = function () { this.signal.aborted = true; };
    };
  }
  var K = {
    settings: 'jarvis.settings.v1',
    chats: 'jarvis.chats.v1',
    active: 'jarvis.active.v1',
    seen: 'jarvis.seen-welcome.v1'
  };

  var DEFAULT_SYSTEM =
    '당신은 \'자비스(J.A.R.V.I.S.)\'입니다. 강훈희님의 개인 AI 비서입니다.\n' +
    '- 항상 한국어로, 정중하지만 친근하게 답합니다. 호칭은 "훈희님".\n' +
    '- 결론부터 짧게 말하고, 필요한 경우에만 목록으로 정리합니다.\n' +
    '- 모르는 것은 추측하지 말고 모른다고 말합니다.\n' +
    '- 사진을 받으면 보이는 것을 구체적으로 설명하고, 사용자가 물은 것에 먼저 답합니다.\n' +
    '- 위험하거나 되돌리기 어려운 일(송금, 결제, 삭제, 전송)은 실행 전에 반드시 확인을 구합니다.';

  var DEFAULTS = {
    endpoint: '',
    apiKey: '',
    model: '',
    system: DEFAULT_SYSTEM,
    temp: 0.7,
    rate: 1,
    tts: true,
    autoSend: false,
    keepAwake: false,
    historyLimit: 24,
    cameraFacing: 'environment'
  };

  var state = {
    settings: Object.assign({}, DEFAULTS),
    chats: [],
    activeId: null,
    attachments: [],
    busy: false,
    abort: null,
    recognizing: false,
    lastError: null,
    installPrompt: null,
    wakeLock: null,
    stream: null,
    camStream: null
  };

  // ---------- 작은 도우미 ----------
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function nowISO() { return new Date().toISOString(); }
  function uid() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function clamp(n, a, b) { return Math.min(b, Math.max(a, n)); }

  var toastTimer = null;
  function toast(msg, ms) {
    var t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    requestAnimationFrame(function () { t.classList.add('show'); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      t.classList.remove('show');
      setTimeout(function () { t.hidden = true; }, 220);
    }, ms || 2600);
  }

  function store(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.warn('저장 실패', e);
      toast('저장 공간이 부족합니다. 오래된 대화를 정리해 주세요.', 4200);
      return false;
    }
  }
  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }

  // ---------- 설정 ----------
  function loadSettings() {
    var s = read(K.settings, null);
    state.settings = Object.assign({}, DEFAULTS, s && typeof s === 'object' ? s : {});
  }
  function saveSettings() { store(K.settings, state.settings); }

  function hasEndpoint() { return !!String(state.settings.endpoint || '').trim(); }

  function chatUrl() {
    var u = String(state.settings.endpoint || '').trim().replace(/\/+$/, '');
    if (!u) return '';
    if (/\/chat\/completions$/i.test(u)) return u;
    if (/\/v1$/i.test(u)) return u + '/chat/completions';
    if (/\/responses$/i.test(u)) return u;
    return u + '/v1/chat/completions';
  }
  function modelsUrl() {
    var u = chatUrl();
    return u.replace(/\/chat\/completions$/i, '/models').replace(/\/responses$/i, '/models');
  }

  // ---------- 대화 저장소 ----------
  function loadChats() {
    var list = read(K.chats, []);
    if (!Array.isArray(list)) list = [];
    state.chats = list.filter(function (c) { return c && c.id && Array.isArray(c.messages); });
    var active = read(K.active, null);
    if (active && state.chats.some(function (c) { return c.id === active; })) {
      state.activeId = active;
    } else {
      state.activeId = state.chats.length ? state.chats[0].id : null;
    }
  }
  function saveChats() { store(K.chats, state.chats); }
  function activeChat() {
    for (var i = 0; i < state.chats.length; i++) {
      if (state.chats[i].id === state.activeId) return state.chats[i];
    }
    return null;
  }
  function ensureChat() {
    var c = activeChat();
    if (c) return c;
    c = { id: uid(), title: '새 대화', createdAt: nowISO(), updatedAt: nowISO(), messages: [] };
    state.chats.unshift(c);
    state.activeId = c.id;
    saveChats();
    return c;
  }
  function deleteChat(id) {
    state.chats = state.chats.filter(function (c) { return c.id !== id; });
    if (state.activeId === id) {
      state.activeId = state.chats.length ? state.chats[0].id : null;
    }
    saveChats();
    store(K.active, state.activeId);
    renderAll();
  }
  function titleFrom(text) {
    var t = String(text || '').replace(/\s+/g, ' ').trim();
    if (!t) return '새 대화';
    return t.length > 26 ? t.slice(0, 26) + '…' : t;
  }

  // ---------- 마크다운(가벼운) ----------
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function inlineMd(s) {
    var out = escapeHtml(s);
    out = out.replace(/`([^`]+)`/g, function (_, c) { return '<code class="inline">' + c + '</code>'; });
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?]|$)/g, '$1<em>$2</em>');
    out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    out = out.replace(/(^|[\s])(https?:\/\/[^\s<]+)/g,
      '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>');
    return out;
  }

  function renderMarkdown(text) {
    var src = String(text || '');
    var parts = [];
    var re = /```([a-zA-Z0-9+#._-]*)\n?([\s\S]*?)```/g;
    var last = 0, m;
    while ((m = re.exec(src))) {
      if (m.index > last) parts.push({ t: 'txt', v: src.slice(last, m.index) });
      parts.push({ t: 'code', lang: m[1] || 'code', v: m[2].replace(/\n$/, '') });
      last = re.lastIndex;
    }
    if (last < src.length) parts.push({ t: 'txt', v: src.slice(last) });

    var html = '';
    parts.forEach(function (p) {
      if (p.t === 'code') {
        html += '<div class="code-block"><div class="code-head"><span>' + escapeHtml(p.lang) +
          '</span><button type="button" data-copy-code="' + escapeHtml(p.v) + '">COPY</button></div>' +
          '<pre><code>' + escapeHtml(p.v) + '</code></pre></div>';
        return;
      }
      var lines = p.v.split('\n');
      var buf = [], listTag = null;
      function flushPara() {
        if (!buf.length) return;
        html += '<p>' + inlineMd(buf.join(' ')) + '</p>';
        buf = [];
      }
      function closeList() { if (listTag) { html += '</' + listTag + '>'; listTag = null; } }
      lines.forEach(function (line) {
        var raw = line;
        if (!raw.trim()) { flushPara(); closeList(); return; }
        if (/^#{1,4}\s+/.test(raw)) {
          flushPara(); closeList();
          var lv = raw.match(/^#+/)[0].length;
          html += '<h' + (lv <= 2 ? 3 : 4) + '>' + inlineMd(raw.replace(/^#+\s+/, '')) + '</h' + (lv <= 2 ? 3 : 4) + '>';
          return;
        }
        if (/^\s*([-*_]\s*){3,}$/.test(raw)) { flushPara(); closeList(); html += '<hr>'; return; }
        if (/^\s*[-*+]\s+/.test(raw)) {
          flushPara();
          if (listTag !== 'ul') { closeList(); html += '<ul>'; listTag = 'ul'; }
          html += '<li>' + inlineMd(raw.replace(/^\s*[-*+]\s+/, '')) + '</li>';
          return;
        }
        if (/^\s*\d+[.)]\s+/.test(raw)) {
          flushPara();
          if (listTag !== 'ol') { closeList(); html += '<ol>'; listTag = 'ol'; }
          html += '<li>' + inlineMd(raw.replace(/^\s*\d+[.)]\s+/, '')) + '</li>';
          return;
        }
        if (/^\s*>\s?/.test(raw)) {
          flushPara(); closeList();
          html += '<blockquote>' + inlineMd(raw.replace(/^\s*>\s?/, '')) + '</blockquote>';
          return;
        }
        buf.push(raw.replace(/^\s+/, ''));
      });
      flushPara(); closeList();
    });
    return html || '<p></p>';
  }

  // ---------- 메시지 렌더 ----------
  var messagesEl, scrollEl;

  function scrollBottom(smooth) {
    requestAnimationFrame(function () {
      scrollEl.scrollTo({ top: scrollEl.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    });
  }

  function makeMsgNode(msg) {
    var wrap = el('div', 'msg ' + (msg.role === 'assistant' ? 'ai' : msg.role));
    var av = el('div', 'avatar', msg.role === 'user' ? 'ME' : 'J');
    var bubble = el('div', 'bubble');

    if (msg.role === 'error') {
      bubble.classList.add('err');
      bubble.innerHTML = '<span class="err-title">CONNECTION</span>' + renderMarkdown(msg.content);
      wrap.appendChild(av); wrap.appendChild(bubble);
      return wrap;
    }

    (msg.images || []).forEach(function (src) {
      var im = el('img', 'shot');
      im.src = src;
      im.alt = '첨부 사진';
      bubble.appendChild(im);
    });

    if (msg.role === 'user') {
      bubble.appendChild(el('p', null, msg.content || '(사진)'));
    } else {
      var body = el('div', 'md');
      body.innerHTML = renderMarkdown(msg.content || '');
      bubble.appendChild(body);
      var act = el('div', 'msg-actions');
      var copy = el('button', null, '복사');
      copy.addEventListener('click', function () {
        copyText(msg.content || '');
      });
      var speak = el('button', null, '읽기');
      speak.addEventListener('click', function () { speakText(stripMd(msg.content || '')); });
      act.appendChild(copy);
      act.appendChild(speak);
      bubble.appendChild(act);
    }

    wrap.appendChild(av);
    wrap.appendChild(bubble);
    return wrap;
  }

  function renderMessages() {
    messagesEl.innerHTML = '';
    var c = activeChat();
    var msgs = c ? c.messages : [];
    msgs.forEach(function (m) { messagesEl.appendChild(makeMsgNode(m)); });
    $('welcome').hidden = !(msgs.length === 0);
    if (!msgs.length) {
      $('welcome').hidden = false;
      $('messages').style.display = 'none';
      $('chips').hidden = true;          // 첫 화면에는 환영 칩만
      scrollEl.scrollTop = 0;
    } else {
      $('messages').style.display = 'flex';
      $('chips').hidden = false;
      scrollBottom(false);
    }
    updateChatBadge();
  }

  function updateChatBadge() {
    var b = $('chat-count');
    var n = state.chats.filter(function (c) { return c.messages.length; }).length;
    b.textContent = n > 9 ? '9+' : String(n);
    b.classList.toggle('show', n > 0);
  }

  function renderChatList() {
    var ul = $('chat-list');
    ul.innerHTML = '';
    if (!state.chats.length) {
      ul.appendChild(el('li', 'empty', '아직 대화가 없습니다.'));
      return;
    }
    state.chats.forEach(function (c) {
      var li = el('li', c.id === state.activeId ? 'active' : '');
      var t = el('span', 'ct', c.title || '새 대화');
      var d = el('span', 'cd', shortDate(c.updatedAt));
      var del = el('button', 'del');
      del.setAttribute('aria-label', '대화 삭제');
      del.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4.6h6V7M6.5 7l.8 12.4h9.4L17.5 7M10 11v5M14 11v5"/></svg>';
      del.addEventListener('click', function (ev) {
        ev.stopPropagation();
        if (confirm('이 대화를 삭제할까요?')) deleteChat(c.id);
      });
      li.appendChild(t); li.appendChild(d); li.appendChild(del);
      li.addEventListener('click', function () {
        state.activeId = c.id;
        store(K.active, c.id);
        renderAll();
        closeDrawer();
      });
      ul.appendChild(li);
    });
  }

  function shortDate(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '';
    var now = new Date();
    if (d.toDateString() === now.toDateString()) {
      return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    }
    return (d.getMonth() + 1) + '/' + d.getDate();
  }

  function renderAll() {
    renderChatList();
    renderMessages();
    updateWelcome();
    updateStatus();
    renderAttachments();
  }

  // ---------- 상태 표시 ----------
  function setStatus(kind, text) {
    var line = $('status-line');
    line.className = kind || '';
    $('status-text').textContent = text;
  }
  function updateStatus() {
    if (state.busy) { setStatus('busy', '처리 중'); return; }
    if (!hasEndpoint()) { setStatus('', '연결 필요'); return; }
    if (state.lastError) { setStatus('error', '연결 오류'); return; }
    setStatus('online', state.settings.model ? '연결됨 · ' + state.settings.model : '연결됨');
  }

  // ---------- 첫 화면 ----------
  var QUICK = [
    { label: '📷 지금 보이는 것 설명', action: 'camera' },
    { label: '오늘 할 일 정리해 줘', prompt: '오늘 할 일을 우선순위대로 정리해 줘. 내가 말할 내용을 물어봐.' },
    { label: '이 문장 다듬어 줘', prompt: '내가 보낼 문장을 자연스럽게 다듬어 줘. 문장을 붙여넣을게.' },
    { label: '코드 오류 찾아 줘', prompt: '아래 코드의 오류와 개선점을 알려 줘.\n\n```\n\n```' },
    { label: '길게 설명 말고 3줄로', prompt: '앞으로 답은 3줄 이내로 짧게 해 줘.' },
    { label: '영어로 번역', prompt: '내가 보낸 한국어를 자연스러운 영어로 번역해 줘.' }
  ];

  function updateWelcome() {
    var signed = hasEndpoint();
    $('setup-card').style.display = signed ? 'none' : 'block';
    $('welcome-title').innerHTML = signed
      ? '무엇을 도와드릴까요,<br><span>훈희님.</span>'
      : '안녕하세요, 훈희님.<br><span>자비스입니다.</span>';
    $('welcome-sub').innerHTML = signed
      ? '말하거나, 찍거나, 적으면 처리합니다.<br>' +
        (state.settings.model ? '모델 ' + escapeHtml(state.settings.model) : '내 서버에 연결됨')
      : '말하거나, 찍거나, 적으면 처리합니다.<br>먼저 내 AI 서버 주소를 연결해 주세요.';
  }

  function renderChips() {
    [$('welcome-chips'), $('chips')].forEach(function (host) {
      host.innerHTML = '';
      QUICK.forEach(function (q) {
        var b = el('button', 'chip' + (q.action === 'camera' ? ' accent' : ''), q.label);
        b.addEventListener('click', function () {
          if (q.action === 'camera') { openCamera(); return; }
          var input = $('input');
          input.value = q.prompt || '';
          input.focus();
          autoGrow();
        });
        host.appendChild(b);
      });
    });
  }

  // ---------- 입력창 ----------
  function autoGrow() {
    var t = $('input');
    t.style.height = 'auto';
    t.style.height = Math.min(t.scrollHeight, 132) + 'px';
  }

  function renderAttachments() {
    var strip = $('attach-strip');
    strip.innerHTML = '';
    strip.hidden = state.attachments.length === 0;
    state.attachments.forEach(function (att, i) {
      var item = el('div', 'attach-item');
      var img = el('img');
      img.src = att;
      img.alt = '첨부 ' + (i + 1);
      var rm = el('button');
      rm.setAttribute('aria-label', '첨부 삭제');
      rm.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
      rm.addEventListener('click', function () {
        state.attachments.splice(i, 1);
        renderAttachments();
      });
      item.appendChild(img); item.appendChild(rm);
      strip.appendChild(item);
    });
  }

  // ---------- 이미지 처리 ----------
  function fileToImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        try {
          var max = 1280;
          var w = img.naturalWidth, h = img.naturalHeight;
          var scale = Math.min(1, max / Math.max(w, h));
          var cw = Math.round(w * scale), ch = Math.round(h * scale);
          var cv = document.createElement('canvas');
          cv.width = cw; cv.height = ch;
          var cx = cv.getContext('2d');
          cx.fillStyle = '#000';
          cx.fillRect(0, 0, cw, ch);
          cx.drawImage(img, 0, 0, cw, ch);
          var data = cv.toDataURL('image/jpeg', 0.82);
          URL.revokeObjectURL(url);
          resolve(data);
        } catch (e) { reject(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('이미지를 읽을 수 없습니다')); };
      img.src = url;
    });
  }

  function addFiles(files) {
    var list = Array.prototype.slice.call(files || []);
    if (!list.length) return;
    list.slice(0, 4 - state.attachments.length).forEach(function (f) {
      if (!/^image\//.test(f.type)) return;
      fileToImage(f).then(function (data) {
        if (state.attachments.length < 4) {
          state.attachments.push(data);
          renderAttachments();
        }
      }).catch(function (e) { toast(e.message || '사진을 불러오지 못했습니다'); });
    });
  }

  // ---------- 카메라 ----------
  function openCamera() {
    var cam = $('camera');
    cam.classList.add('open');
    cam.setAttribute('aria-hidden', 'false');
    $('cam-error').hidden = true;
    $('cam-status').textContent = 'STANDBY';
    startCam();
  }
  function closeCamera() {
    stopCam();
    $('camera').classList.remove('open');
    $('camera').setAttribute('aria-hidden', 'true');
  }
  function stopCam() {
    if (state.camStream) {
      state.camStream.getTracks().forEach(function (t) { t.stop(); });
      state.camStream = null;
    }
    var v = $('cam-video');
    if (v) v.srcObject = null;
  }
  function camError(msg) {
    $('cam-error').hidden = false;
    $('cam-error-msg').textContent = msg;
    $('cam-status').textContent = 'ERROR';
  }
  function startCam() {
    var v = $('cam-video');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      camError(location.protocol === 'http:' && location.hostname !== 'localhost'
        ? '이 주소(http)에서는 브라우저가 카메라를 막습니다. APK 앱이나 https 주소에서 열어 주세요. 아래 버튼으로 사진을 찍을 수는 있습니다.'
        : '이 환경에서는 실시간 카메라를 지원하지 않습니다. 아래 버튼으로 사진을 찍어 주세요.');
      return;
    }
    var constraints = {
      audio: false,
      video: {
        facingMode: { ideal: state.settings.cameraFacing || 'environment' },
        width: { ideal: 1920 }, height: { ideal: 1080 }
      }
    };
    navigator.mediaDevices.getUserMedia(constraints).then(function (stream) {
      state.camStream = stream;
      v.srcObject = stream;
      $('cam-status').textContent = 'LIVE';
      v.play().catch(function () {});
      v.onloadedmetadata = function () {
        $('cam-status').textContent = 'LIVE · ' + v.videoWidth + '×' + v.videoHeight;
      };
    }).catch(function (err) {
      var name = err && err.name ? err.name : '';
      var msg = '카메라를 열 수 없습니다.';
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        msg = '카메라 권한이 꺼져 있습니다. 브라우저/앱 설정에서 카메라를 허용해 주세요. 아래 버튼으로 사진을 찍을 수도 있습니다.';
      } else if (name === 'NotFoundError') {
        msg = '사용 가능한 카메라를 찾지 못했습니다. 아래 버튼으로 사진을 선택해 주세요.';
      } else if (name === 'NotReadableError') {
        msg = '다른 앱이 카메라를 쓰고 있습니다. 그 앱을 닫고 다시 시도해 주세요.';
      } else if (name) {
        msg = '카메라 오류(' + name + '). 아래 버튼으로 사진을 찍어 주세요.';
      }
      camError(msg);
    });
  }
  function capturePhoto() {
    var v = $('cam-video');
    if (!v || !v.videoWidth || !state.camStream) { $('file-input').click(); return; }
    var max = 1280;
    var w = v.videoWidth, h = v.videoHeight;
    var scale = Math.min(1, max / Math.max(w, h));
    var cv = $('cam-canvas');
    cv.width = Math.round(w * scale);
    cv.height = Math.round(h * scale);
    var cx = cv.getContext('2d');
    cx.drawImage(v, 0, 0, cv.width, cv.height);
    var data = cv.toDataURL('image/jpeg', 0.85);
    if (state.attachments.length >= 4) {
      toast('사진은 최대 4장까지 보낼 수 있습니다');
      return;
    }
    state.attachments.push(data);
    renderAttachments();
    if (navigator.vibrate) navigator.vibrate(18);
    closeCamera();
    $('input').focus();
  }

  // ---------- 음성 ----------
  function stripMd(text) {
    return String(text || '')
      .replace(/```[\s\S]*?```/g, ' 코드 생략. ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/[*_>#]/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/https?:\/\/\S+/g, ' 링크 ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function speakText(text) {
    var clean = stripMd(text);
    if (!clean) return;
    if (!state.settings.tts) { toast('설정에서 "음성으로 답하기"를 켜세요'); return; }
    if (NATIVE) {
      try { if (NATIVE.setSpeechRate) NATIVE.setSpeechRate(Number(state.settings.rate) || 1); } catch (e) {}
      try { if (NATIVE.speak) { NATIVE.speak(clean); return; } } catch (e) { /* fall through */ }
    }
    if (!('speechSynthesis' in window)) { toast('이 환경은 음성 출력을 지원하지 않습니다'); return; }
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(clean.slice(0, 900));
      u.lang = 'ko-KR';
      u.rate = Number(state.settings.rate) || 1;
      var voices = window.speechSynthesis.getVoices() || [];
      for (var i = 0; i < voices.length; i++) {
        if (/^ko/i.test(voices[i].lang)) { u.voice = voices[i]; break; }
      }
      window.speechSynthesis.speak(u);
    } catch (e) { toast('음성 출력을 시작하지 못했습니다'); }
  }
  function stopSpeaking() {
    if (NATIVE && NATIVE.stopSpeaking) { try { NATIVE.stopSpeaking(); } catch (e) {} }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }

  // 네이티브(STT/TTS) 결과 콜백
  window.__jarvisOnSpeech = function (payload) {
    var data = payload;
    if (typeof payload === 'string') {
      try { data = JSON.parse(payload); } catch (e) { data = { text: payload, final: true }; }
    }
    data = data || {};
    if (data.error) {
      setMic(false);
      toast(data.error);
      return;
    }
    if (data.text) {
      var input = $('input');
      input.value = data.text;
      autoGrow();
      if (data.final) {
        setMic(false);
        if (state.settings.autoSend) send();
        else input.focus();
      }
    } else if (data.final) {
      setMic(false);
    }
  };

  function setMic(on) {
    state.recognizing = on;
    var b = $('btn-mic');
    b.classList.toggle('rec', on);
    $('composer-hint').textContent = on
      ? '듣는 중… 말을 마치면 자동으로 멈춥니다'
      : '이미지·음성 지원 · 대화는 이 기기에만 저장됩니다';
  }

  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var recog = null;

  function startListening() {
    if (state.recognizing) { stopListening(); return; }
    if (NATIVE && NATIVE.startListening) {
      try {
        setMic(true);
        NATIVE.startListening();
        return;
      } catch (e) { setMic(false); }
    }
    if (!SR) {
      toast('이 브라우저는 음성 인식을 지원하지 않습니다. 키보드로 입력해 주세요.');
      return;
    }
    try {
      recog = new SR();
      recog.lang = 'ko-KR';
      recog.interimResults = true;
      recog.continuous = false;
      recog.maxAlternatives = 1;
      var finalText = '';
      recog.onstart = function () { setMic(true); };
      recog.onresult = function (ev) {
        var txt = '';
        var isFinal = false;
        for (var i = ev.resultIndex; i < ev.results.length; i++) {
          txt += ev.results[i][0].transcript;
          if (ev.results[i].isFinal) isFinal = true;
        }
        if (isFinal) finalText += txt;
        $('input').value = (finalText || txt).trim();
        autoGrow();
        if (isFinal && state.settings.autoSend) {
          setTimeout(function () { send(); }, 120);
        }
      };
      recog.onerror = function (ev) {
        setMic(false);
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          toast('마이크 권한이 필요합니다. 설정에서 마이크를 허용해 주세요.');
        } else if (ev.error === 'no-speech') {
          toast('소리가 들리지 않았습니다. 다시 눌러 말해 주세요.');
        } else if (ev.error !== 'aborted') {
          toast('음성 인식 오류: ' + ev.error);
        }
      };
      recog.onend = function () { setMic(false); };
      recog.start();
    } catch (e) {
      setMic(false);
      toast('음성 인식을 시작하지 못했습니다');
    }
  }
  function stopListening() {
    setMic(false);
    if (recog) { try { recog.stop(); } catch (e) {} }
    if (NATIVE && NATIVE.stopListening) { try { NATIVE.stopListening(); } catch (e) {} }
  }

  // ---------- API ----------
  function buildMessages(chat) {
    var out = [];
    var sys = String(state.settings.system || '').trim();
    if (sys) out.push({ role: 'system', content: sys });
    var msgs = chat.messages.filter(function (m) { return m.role === 'user' || m.role === 'assistant'; });
    var limit = Number(state.settings.historyLimit) || 24;
    msgs = msgs.slice(-limit);
    msgs.forEach(function (m) {
      if (m.role === 'user' && m.images && m.images.length) {
        var content = [];
        if (m.content) content.push({ type: 'text', text: m.content });
        m.images.forEach(function (src) {
          content.push({ type: 'image_url', image_url: { url: src } });
        });
        out.push({ role: 'user', content: content });
      } else {
        out.push({ role: m.role, content: m.content || '' });
      }
    });
    return out;
  }

  function friendlyError(err, res) {
    var ep = String(state.settings.endpoint || '');
    if (res) {
      if (res.status === 401 || res.status === 403) {
        return '인증에 실패했습니다(HTTP ' + res.status + '). API 키를 확인해 주세요.';
      }
      if (res.status === 404) {
        return '주소를 찾지 못했습니다(HTTP 404). 서버 주소 끝에 `/v1` 이 맞는지, 서버가 켜져 있는지 확인해 주세요.\n\n지금 쓰는 주소: `' + chatUrl() + '`';
      }
      if (res.status === 400) {
        return '서버가 요청을 거부했습니다(HTTP 400). 모델 이름이 서버에 있는 이름인지 확인해 주세요.' +
          (state.settings.model ? '' : '\n\n지금은 모델 이름이 비어 있습니다. [모델 불러오기] 로 골라 주세요.');
      }
      if (res.status === 422) {
        return '요청 형식이 서버와 맞지 않습니다(HTTP 422). 모델 이름이 맞는지 확인해 주세요.';
      }
      if (res.status >= 500) {
        return '서버에서 오류가 났습니다(HTTP ' + res.status + '). 서버 로그를 확인해 주세요.';
      }
      return '요청이 거부되었습니다(HTTP ' + res.status + ').';
    }
    var name = err && err.name ? err.name : '';
    if (name === 'AbortError') return '__aborted__';
    var httpsToHttp = location.protocol === 'https:' && /^http:\/\//i.test(ep);
    if (httpsToHttp) {
      return '연결하지 못했습니다. https 페이지에서 `http://` 서버는 브라우저가 차단합니다(혼합 콘텐츠).\n\n' +
        '· APK 앱에서 열면 로컬 주소를 바로 쓸 수 있습니다.\n' +
        '· 또는 서버를 https 터널(Cloudflare Tunnel, ngrok)로 열고 그 주소를 넣으세요.';
    }
    return '연결하지 못했습니다.\n\n' +
      '· 서버가 켜져 있는지, 주소·포트가 맞는지 확인\n' +
      '· 폰과 PC가 같은 Wi-Fi인지 확인\n' +
      '· 서버에서 CORS 허용이 필요한 경우 `--cors`(또는 `*`) 설정\n' +
      '· PC 방화벽에서 해당 포트 허용\n\n주소: `' + (hasEndpoint() ? chatUrl() : '설정되지 않음') + '`';
  }

  function apiHeaders() {
    var h = { 'Content-Type': 'application/json' };
    var key = String(state.settings.apiKey || '').trim();
    if (key) h['Authorization'] = 'Bearer ' + key;
    return h;
  }

  function readStream(res, onDelta) {
    var reader = res.body.getReader();
    var decoder = new TextDecoder('utf-8');
    var buffer = '';
    var full = '';
    function pump() {
      return reader.read().then(function (r) {
        if (r.done) { return full; }
        buffer += decoder.decode(r.value, { stream: true });
        var lines = buffer.split('\n');
        buffer = lines.pop();
        lines.forEach(function (line) {
          line = line.trim();
          if (!line) return;
          if (line.indexOf('data:') !== 0) return;
          var payload = line.slice(5).trim();
          if (payload === '[DONE]') return;
          var json;
          try { json = JSON.parse(payload); } catch (e) { return; }
          var delta = '';
          if (json.choices && json.choices[0]) {
            var ch = json.choices[0];
            if (ch.delta && typeof ch.delta.content === 'string') delta = ch.delta.content;
            else if (typeof ch.text === 'string') delta = ch.text;
            else if (ch.message && typeof ch.message.content === 'string') delta = ch.message.content;
          } else if (json.delta && typeof json.delta.text === 'string') {
            delta = json.delta.text;
          }
          if (delta) { full += delta; onDelta(full, delta); }
        });
        return pump();
      });
    }
    return pump();
  }

  function callApi(messages, onDelta) {
    var url = chatUrl();
    var body = {
      model: String(state.settings.model || '').trim() || undefined,
      messages: messages,
      temperature: Number(state.settings.temp),
      stream: true
    };
    if (!body.model) delete body.model;
    if (!isFinite(body.temperature)) body.temperature = 0.7;

    state.abort = new AbortController();
    return fetch(url, {
      method: 'POST',
      headers: apiHeaders(),
      body: JSON.stringify(body),
      signal: state.abort.signal,
      mode: 'cors'
    }).then(function (res) {
      if (!res.ok) {
        return res.text().catch(function () { return ''; }).then(function (txt) {
          var e = new Error('HTTP ' + res.status);
          e.res = res;
          e.bodyText = txt;
          throw e;
        });
      }
      var ct = (res.headers.get('content-type') || '').toLowerCase();
      if (ct.indexOf('text/event-stream') >= 0 && res.body && res.body.getReader) {
        return readStream(res, onDelta).then(function (text) {
          if (!text) return nonStreamRetry(messages);
          return text;
        });
      }
      return res.json().then(function (json) {
        var text = '';
        if (json.choices && json.choices[0]) {
          var ch = json.choices[0];
          text = (ch.message && ch.message.content) || ch.text || '';
          if (Array.isArray(text)) {
            text = text.map(function (p) { return p && p.text ? p.text : ''; }).join('');
          }
        } else if (json.output_text) {
          text = json.output_text;
        } else if (json.content) {
          text = typeof json.content === 'string' ? json.content : '';
        }
        if (text) onDelta(text, text);
        return text;
      });
    });
  }

  function nonStreamRetry(messages) {
    var url = chatUrl();
    var body = {
      model: String(state.settings.model || '').trim() || undefined,
      messages: messages,
      temperature: Number(state.settings.temp),
      stream: false
    };
    if (!body.model) delete body.model;
    return fetch(url, {
      method: 'POST', headers: apiHeaders(), body: JSON.stringify(body),
      signal: state.abort ? state.abort.signal : undefined
    }).then(function (res) {
      if (!res.ok) { var e = new Error('HTTP ' + res.status); e.res = res; throw e; }
      return res.json();
    }).then(function (json) {
      var text = '';
      if (json.choices && json.choices[0]) {
        var ch = json.choices[0];
        text = (ch.message && ch.message.content) || ch.text || '';
      } else if (json.output_text) text = json.output_text;
      return text || '';
    });
  }

  // ---------- 전송 ----------
  function send() {
    if (state.busy) { toast('아직 답변을 만드는 중입니다'); return; }
    var input = $('input');
    var text = input.value.trim();
    var images = state.attachments.slice();
    if (!text && !images.length) return;

    if (!hasEndpoint()) {
      openSettings();
      toast('먼저 서버 주소를 넣어 주세요');
      return;
    }

    var chat = ensureChat();
    var userMsg = { role: 'user', content: text, images: images, ts: nowISO() };
    chat.messages.push(userMsg);
    if (chat.messages.filter(function (m) { return m.role === 'user'; }).length === 1) {
      chat.title = titleFrom(text || '사진');
    }
    chat.updatedAt = nowISO();
    input.value = '';
    autoGrow();
    state.attachments = [];
    renderAttachments();
    renderMessagesAfterAppend(chat);

    runAssistant(chat);
  }

  function renderMessagesAfterAppend(chat) {
    // 전체 다시 그리지 않고 덧붙이기 (애니메이션 유지)
    $('welcome').hidden = true;
    $('chips').hidden = false;
    $('messages').style.display = 'flex';
    var last = chat.messages[chat.messages.length - 1];
    messagesEl.appendChild(makeMsgNode(last));
    scrollBottom(true);
    updateChatBadge();
  }

  function runAssistant(chat) {
    state.busy = true;
    state.lastError = null;
    updateStatus();
    $('typing').hidden = false;
    $('btn-stop').hidden = false;

    var aiMsg = { role: 'assistant', content: '', ts: nowISO() };
    var node = makeMsgNode(aiMsg);
    messagesEl.appendChild(node);
    var bodyEl = node.querySelector('.md');
    bodyEl.innerHTML = '<p class="cursor">▍</p>';
    scrollBottom(true);

    var lastPaint = 0;
    function onDelta(full) {
      aiMsg.content = full;
      var t = Date.now();
      if (t - lastPaint > 55) {
        lastPaint = t;
        bodyEl.innerHTML = renderMarkdown(full) + '<p class="cursor">▍</p>';
        scrollBottom(false);
      }
    }

    var messages = buildMessages(chat);
    callApi(messages, onDelta).then(function (text) {
      aiMsg.content = (text || aiMsg.content || '').trim();
      if (!aiMsg.content) {
        aiMsg.content = '(빈 응답을 받았습니다. 모델 이름과 서버 상태를 확인해 주세요.)';
      }
      chat.messages.push(aiMsg);
      chat.updatedAt = nowISO();
      saveChats();
      finish();
      // 다시 그려서 복사/읽기 버튼까지 붙입니다
      renderMessages();
      if (state.settings.tts && aiMsg.content) speakText(aiMsg.content);
    }).catch(function (err) {
      var res = err && err.res;
      var msg = friendlyError(err, res);
      if (msg === '__aborted__') {
        if (aiMsg.content) { chat.messages.push(aiMsg); saveChats(); }
        else { node.remove(); }
        finish();
        renderMessages();
        toast('중단했습니다');
        return;
      }
      state.lastError = msg;
      // 실패한 사용자 메시지는 남기고, 오류 안내를 대화에 표시
      node.remove();
      var errMsg = { role: 'error', content: msg, ts: nowISO() };
      chat.messages.push(errMsg);
      saveChats();
      finish();
      renderMessages();
      if (res && err.bodyText) console.warn('서버 응답:', String(err.bodyText).slice(0, 800));
    });
  }

  function finish() {
    state.busy = false;
    state.abort = null;
    $('typing').hidden = true;
    $('btn-stop').hidden = true;
    updateStatus();
    updateChatBadge();
  }

  function abortRun() {
    if (state.abort) { try { state.abort.abort(); } catch (e) {} }
  }

  // ---------- 연결 테스트 ----------
  function testConnection(quiet) {
    var out = $('test-result');
    function put(text, cls) {
      out.textContent = text;
      out.className = 'test-result' + (cls ? ' ' + cls : '');
      if (quiet) toast(text, 3200);
    }
    if (!hasEndpoint()) { put('서버 주소를 먼저 입력하세요.', 'fail'); return Promise.resolve(false); }
    put('확인 중…');
    var started = Date.now();
    return fetch(modelsUrl(), { headers: apiHeaders(), mode: 'cors' })
      .then(function (res) {
        if (res.ok) {
          return res.json().then(function (j) {
            var names = (j && j.data ? j.data : []).map(function (m) { return m.id || m.name; }).filter(Boolean);
            state.lastError = null;
            updateStatus();
            var ms = Date.now() - started;
            var pick = state.settings.model || names[0] || '';
            put('연결됨 · ' + ms + 'ms' + (names.length ? ' · 모델 ' + names.length + '개' : '') +
              (pick ? '\n사용 모델: ' + pick : ''), 'ok');
            if (!state.settings.model && names.length) {
              $('f-model').placeholder = '예: ' + names[0];
            }
            return true;
          }).catch(function () {
            state.lastError = null; updateStatus();
            put('연결됨(모델 목록 응답 형식 다름) · ' + (Date.now() - started) + 'ms', 'ok');
            return true;
          });
        }
        // /models 가 없으면 대화 API 로 한 번 찔러 봅니다
        if (res.status === 404 || res.status === 405) {
          return testChatPing(started).then(function (ok) { return ok; });
        }
        state.lastError = 'HTTP ' + res.status;
        updateStatus();
        put('실패 · HTTP ' + res.status +
          (res.status === 401 ? ' (API 키 확인)' : res.status === 404 ? ' (주소에 /v1 확인)' : res.status === 400 ? ' (모델 이름 확인)' : ''), 'fail');
        return false;
      })
      .catch(function (err) {
        state.lastError = 'network';
        updateStatus();
        var m = friendlyError(err, null).split('\n')[0];
        put('실패 · ' + m, 'fail');
        return false;
      });
  }

  function testChatPing(started) {
    var body = { messages: [{ role: 'user', content: '핑' }], max_tokens: 1, stream: false };
    var model = String(state.settings.model || '').trim();
    if (model) body.model = model;
    return fetch(chatUrl(), {
      method: 'POST', headers: apiHeaders(), body: JSON.stringify(body), mode: 'cors'
    }).then(function (res) {
      var ms = Date.now() - started;
      if (res.ok) {
        state.lastError = null; updateStatus();
        $('test-result').textContent = '연결됨 · ' + ms + 'ms (모델 목록 없음)';
        $('test-result').className = 'test-result ok';
        return true;
      }
      state.lastError = 'HTTP ' + res.status;
      updateStatus();
      $('test-result').textContent = '실패 · HTTP ' + res.status +
        (res.status === 400 && !model ? ' — 모델 이름을 넣어 주세요' : '');
      $('test-result').className = 'test-result fail';
      return false;
    });
  }

  function loadModels() {
    if (!hasEndpoint()) { toast('서버 주소를 먼저 입력하세요'); return; }
    var btn = $('btn-load-models');
    btn.textContent = '불러오는 중…';
    fetch(modelsUrl(), { headers: apiHeaders(), mode: 'cors' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (j) {
        var names = (j && j.data ? j.data : []).map(function (m) { return m.id || m.name; }).filter(Boolean);
        btn.textContent = '모델 불러오기';
        if (!names.length) { toast('모델 목록이 비어 있습니다. 직접 입력해 주세요.'); return; }
        var current = $('f-model').value;
        var pick = null;
        // 목록을 간단한 선택 시트 대신 순환 선택
        var idx = names.indexOf(current);
        pick = names[(idx + 1) % names.length];
        $('f-model').value = pick;
        toast(names.length + '개 중 "' + pick + '" 선택 · 다시 누르면 다음 모델');
      })
      .catch(function (err) {
        btn.textContent = '모델 불러오기';
        toast('모델 목록을 못 가져왔습니다 (' + err.message + '). 직접 입력해 주세요.');
      });
  }

  // ---------- 드로어 / 시트 ----------
  function openDrawer() {
    renderChatList();
    $('drawer-overlay').hidden = false;
    $('drawer').classList.add('open');
    $('drawer').setAttribute('aria-hidden', 'false');
  }
  function closeDrawer() {
    $('drawer').classList.remove('open');
    $('drawer').setAttribute('aria-hidden', 'true');
    $('drawer-overlay').hidden = true;
  }
  function openSettings() {
    fillSettingsForm();
    $('settings-overlay').hidden = false;
    $('settings').classList.add('open');
    $('settings').setAttribute('aria-hidden', 'false');
    // 모바일에서 키보드가 설정 화면을 가리지 않도록 자동 포커스는 하지 않습니다.
  }
  function closeSettings() {
    $('settings').classList.remove('open');
    $('settings').setAttribute('aria-hidden', 'true');
    $('settings-overlay').hidden = true;
  }

  function fillSettingsForm() {
    var s = state.settings;
    $('f-endpoint').value = s.endpoint || '';
    $('f-key').value = s.apiKey || '';
    $('f-model').value = s.model || '';
    $('f-system').value = s.system || DEFAULT_SYSTEM;
    $('f-temp').value = s.temp;
    $('f-temp-out').textContent = Number(s.temp).toFixed(1);
    $('f-rate').value = s.rate;
    $('f-rate-out').textContent = Number(s.rate).toFixed(2);
    $('f-tts').checked = !!s.tts;
    $('f-autosend').checked = !!s.autoSend;
    $('f-wake').checked = !!s.keepAwake;
    $('app-version').textContent = VERSION;
    $('build-kind').textContent = NATIVE ? 'APK' : 'web';
    updateStorageInfo();
  }

  function collectSettings() {
    var s = state.settings;
    s.endpoint = $('f-endpoint').value.trim();
    s.apiKey = $('f-key').value.trim();
    s.model = $('f-model').value.trim();
    s.system = $('f-system').value;
    s.temp = clamp(parseFloat($('f-temp').value) || 0, 0, 1.5);
    s.rate = clamp(parseFloat($('f-rate').value) || 1, 0.6, 1.6);
    s.tts = $('f-tts').checked;
    s.autoSend = $('f-autosend').checked;
    s.keepAwake = $('f-wake').checked;
    saveSettings();
    state.lastError = null;
    updateStatus();
    updateWelcome();
    if (s.keepAwake) requestWakeLock(); else releaseWakeLock();
  }

  function updateStorageInfo() {
    var bytes = 0;
    try {
      bytes = new Blob([localStorage.getItem(K.chats) || '']).size;
    } catch (e) {}
    var mb = (bytes / (1024 * 1024)).toFixed(2);
    $('storage-info').textContent = '대화 저장 사용량: 약 ' + mb + ' MB · 대화 ' + state.chats.length + '개';
  }

  // ---------- 화면 켜두기 ----------
  function requestWakeLock() {
    if (NATIVE) {
      try { if (NATIVE.setKeepAwake) NATIVE.setKeepAwake(true); } catch (e) {}
    }
    if (!('wakeLock' in navigator)) return;
    if (state.wakeLock) return;
    navigator.wakeLock.request('screen').then(function (lock) {
      state.wakeLock = lock;
      lock.addEventListener('release', function () { state.wakeLock = null; });
    }).catch(function () {});
  }
  function releaseWakeLock() {
    if (NATIVE) {
      try { if (NATIVE.setKeepAwake) NATIVE.setKeepAwake(false); } catch (e) {}
    }
    if (state.wakeLock) { try { state.wakeLock.release(); } catch (e) {} state.wakeLock = null; }
  }

  // ---------- 복사 / 내보내기 ----------
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('복사했습니다'); })
        .catch(function () { legacyCopy(text); });
    } else legacyCopy(text);
  }
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('복사했습니다'); }
    catch (e) { toast('복사하지 못했습니다'); }
    document.body.removeChild(ta);
  }

  function exportData() {
    var data = { app: 'jarvis', version: VERSION, exportedAt: nowISO(), settings: state.settings, chats: state.chats };
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'jarvis-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    toast('내보냈습니다');
  }

  // ---------- 설치 ----------
  function setupInstall() {
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      state.installPrompt = e;
    });
    $('btn-install').addEventListener('click', function () {
      if (state.installPrompt) {
        state.installPrompt.prompt();
        state.installPrompt.userChoice.then(function (r) {
          if (r && r.outcome === 'accepted') toast('설치했습니다');
          state.installPrompt = null;
        });
      } else if (NATIVE) {
        toast('이미 앱으로 설치되어 있습니다');
      } else {
        toast('Chrome 메뉴 ⋮ → "앱 설치" 또는 "홈 화면에 추가"를 눌러 주세요', 4200);
      }
    });
  }

  // ---------- 이벤트 ----------
  function bind() {
    $('btn-send').addEventListener('click', send);
    $('btn-stop').addEventListener('click', abortRun);
    $('btn-mic').addEventListener('click', startListening);
    $('btn-camera').addEventListener('click', openCamera);
    $('btn-gallery').addEventListener('click', function () { $('file-input').click(); });
    $('file-input').addEventListener('change', function (ev) {
      addFiles(ev.target.files);
      ev.target.value = '';
    });

    var input = $('input');
    input.addEventListener('input', autoGrow);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        send();
      }
    });
    input.addEventListener('focus', function () {
      setTimeout(function () { scrollBottom(false); }, 250);
    });

    $('btn-drawer').addEventListener('click', openDrawer);
    $('btn-drawer-close').addEventListener('click', closeDrawer);
    $('drawer-overlay').addEventListener('click', closeDrawer);
    $('btn-new-chat').addEventListener('click', function () {
      state.activeId = null;
      ensureChat();
      renderAll();
      closeDrawer();
      $('input').focus();
    });
    $('btn-settings').addEventListener('click', openSettings);
    $('btn-settings-close').addEventListener('click', function () {
      collectSettings();
      closeSettings();
    });
    $('btn-save').addEventListener('click', function () {
      collectSettings();
      closeSettings();
      toast('저장했습니다');
    });
    $('settings-overlay').addEventListener('click', function () {
      collectSettings();
      closeSettings();
    });
    $('btn-open-settings').addEventListener('click', openSettings);
    $('btn-skip-setup').addEventListener('click', function () {
      store(K.seen, true);
      toast('설정에서 언제든 연결할 수 있습니다');
    });

    $('btn-test').addEventListener('click', function () {
      collectSettings();
      testConnection(false);
    });
    $('btn-load-models').addEventListener('click', function () {
      state.settings.endpoint = $('f-endpoint').value.trim();
      state.settings.apiKey = $('f-key').value.trim();
      loadModels();
    });
    $('btn-toggle-key').addEventListener('click', function () {
      var f = $('f-key');
      var show = f.type === 'password';
      f.type = show ? 'text' : 'password';
      this.textContent = show ? '숨기기' : '보기';
    });
    $('f-temp').addEventListener('input', function () {
      $('f-temp-out').textContent = Number(this.value).toFixed(1);
    });
    $('f-rate').addEventListener('input', function () {
      $('f-rate-out').textContent = Number(this.value).toFixed(2);
    });
    $('f-endpoint').addEventListener('change', function () {
      var v = this.value.trim();
      if (v && !/^https?:\/\//i.test(v)) {
        this.value = 'http://' + v.replace(/^\/+/, '');
      }
    });

    $('btn-export').addEventListener('click', exportData);
    $('btn-wipe').addEventListener('click', function () {
      if (confirm('이 기기의 자비스 대화와 설정을 모두 지웁니다. 되돌릴 수 없습니다.')) {
        localStorage.removeItem(K.chats);
        localStorage.removeItem(K.settings);
        localStorage.removeItem(K.active);
        state.chats = []; state.activeId = null;
        loadSettings();
        renderAll();
        fillSettingsForm();
        toast('삭제했습니다');
      }
    });
    $('btn-clear-all').addEventListener('click', function () {
      if (confirm('모든 대화를 삭제할까요?')) {
        state.chats = [];
        state.activeId = null;
        saveChats();
        store(K.active, null);
        renderAll();
        closeDrawer();
      }
    });

    // 카메라
    $('btn-cam-close').addEventListener('click', closeCamera);
    $('btn-cam-close2').addEventListener('click', closeCamera);
    $('btn-shutter').addEventListener('click', capturePhoto);
    $('btn-cam-file').addEventListener('click', function () {
      closeCamera();
      $('file-input').click();
    });
    $('btn-cam-switch').addEventListener('click', function () {
      state.settings.cameraFacing = state.settings.cameraFacing === 'environment' ? 'user' : 'environment';
      saveSettings();
      stopCam();
      startCam();
    });

    // 위임: 코드 복사 버튼
    document.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-copy-code]') : null;
      if (btn) { copyText(btn.getAttribute('data-copy-code') || ''); }
      var cbtn = e.target.closest ? e.target.closest('[data-copy]') : null;
      if (cbtn) { copyText(cbtn.getAttribute('data-copy') || ''); toast('복사했습니다'); }
    });

    // 이탈 시 정리
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        stopListening();
        stopSpeaking();
      } else if (state.settings.keepAwake) {
        requestWakeLock();
      }
    });
    window.addEventListener('pagehide', function () {
      stopSpeaking();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    });

    // 뒤로가기: 열린 패널 닫기 (웹은 history, APK는 네이티브가 __jarvisBack 호출)
    if (!NATIVE) {
      window.addEventListener('popstate', function () {
        if ($('camera').classList.contains('open')) { closeCamera(); history.pushState({}, ''); }
        else if ($('settings').classList.contains('open')) { closeSettings(); history.pushState({}, ''); }
        else if ($('drawer').classList.contains('open')) { closeDrawer(); history.pushState({}, ''); }
      });
      history.pushState({}, '');
    }

    // 키보드 높이 보정 (Android WebView/Chrome)
    if (window.visualViewport) {
      var vv = window.visualViewport;
      vv.addEventListener('resize', function () {
        var kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
        document.documentElement.style.setProperty('--kb', kb + 'px');
        if (kb > 80) scrollBottom(false);
      });
    }
  }

  // ---------- 네이티브 뒤로가기 ----------
  window.__jarvisBack = function () {
    try {
      if ($('camera').classList.contains('open')) { closeCamera(); return true; }
      if (state.recognizing) { stopListening(); return true; }
      if ($('settings').classList.contains('open')) { collectSettings(); closeSettings(); return true; }
      if ($('drawer').classList.contains('open')) { closeDrawer(); return true; }
      if (state.busy) { abortRun(); return true; }
    } catch (e) {}
    return false;
  };

  // ---------- 시작 ----------
  function boot() {
    messagesEl = $('messages');
    scrollEl = $('chat-scroll');
    loadSettings();
    loadChats();
    renderChips();
    bind();
    renderAll();

    // PWA 바로가기: ?action=camera
    try {
      var params = new URLSearchParams(location.search);
      if (params.get('action') === 'camera') setTimeout(openCamera, 350);
    } catch (e) {}
    setupInstall();
    fillSettingsForm();
    updateStatus();

    if (!state.chats.length) {
      // 첫 방문: 안내 카드가 이미 보입니다
      $('welcome').hidden = false;
    }

    // 서비스워커 (웹에서만)
    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }

    if (state.settings.keepAwake) requestWakeLock();

    // 네이티브에서 넘겨준 정보 표시
    if (NATIVE && NATIVE.getInfo) {
      try {
        var info = NATIVE.getInfo();
        console.log('Jarvis native', info);
      } catch (e) {}
    }

    // 시작 시 조용한 연결 확인 (설정돼 있으면)
    if (hasEndpoint()) {
      setTimeout(function () { testConnection(true); }, 700);
    }

    // 입력 중 표시 문구 회전
    var phrases = ['LISTENING', 'PROCESSING', 'ANALYZING', 'COMPUTING'];
    var pi = 0;
    setInterval(function () {
      if (!state.busy) return;
      var t = $('typing');
      if (!t.hidden) t.querySelector('span').textContent = phrases[pi++ % phrases.length] + '…';
    }, 2400);
  }

  document.addEventListener('DOMContentLoaded', boot);
  if (document.readyState === 'interactive' || document.readyState === 'complete') {
    setTimeout(function () { if (!messagesEl) boot(); }, 0);
  }
})();
