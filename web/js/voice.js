/* =========================================================
   알파 에이전트 — 음성 (v1.6.1)
   · 듣기: Web Speech API → Android 네이티브 SpeechRecognizer → 고정밀 AI 오디오
   · 말하기: speechSynthesis 목소리 선택 + Android TextToSpeech 폴백
   · 한국어 명령 보정(알파·AI TALK·두뇌·드림팀·여수 …)
   ES5 문법만 씁니다.
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J = root.J || {};
  var doc = root.document;
  function $(id) { return doc ? doc.getElementById(id) : null; }

  var V = J.voice = {};

  /* ---------------------------------------------- 설정 */
  function st() {
    var s = (J.ST && J.ST.settings) || {};
    if (!s.voice || typeof s.voice !== 'object') {
      s.voice = {
        on: !!s.speak, rate: 1.0, pitch: 1.0, voiceURI: '',
        stt: 'auto', autoSend: true, correct: true, lang: 'ko-KR'
      };
    }
    var v = s.voice;
    if (typeof v.on !== 'boolean') v.on = !!s.speak;
    if (typeof v.rate !== 'number' || !isFinite(v.rate)) v.rate = 1.0;
    if (typeof v.pitch !== 'number' || !isFinite(v.pitch)) v.pitch = 1.0;
    if (['auto', 'fast', 'ai'].indexOf(v.stt) === -1) v.stt = 'auto';
    if (typeof v.autoSend !== 'boolean') v.autoSend = true;
    if (typeof v.correct !== 'boolean') v.correct = true;
    if (!v.voiceURI) v.voiceURI = '';
    return v;
  }
  V.settings = st;
  V.save = function () {
    var v = st();
    try {
      if (J.ST && J.ST.settings) J.ST.settings.speak = !!v.on;   // v1.6.0 설정과 같은 스위치
      if (J.saveSettings) J.saveSettings();
    } catch (e) {}
    try { if (root.AndroidBridge && root.AndroidBridge.setSpeechRate) root.AndroidBridge.setSpeechRate(v.rate); } catch (e) {}
    return v;
  };
  V.setOn = function (on) { var v = st(); v.on = !!on; return V.save(); };

  /* ---------------------------------------------- 기능 진단 */
  V.capabilities = function () {
    var c = (J.compat && J.compat.features) ? J.compat.features() : {};
    var SR = !!(root.SpeechRecognition || root.webkitSpeechRecognition);
    var bridge = !!(root.AndroidBridge && root.AndroidBridge.startVoice);
    var legacyBridge = !!(root.AndroidBridge && root.AndroidBridge.startListening);
    return {
      webSpeech: SR, native: bridge || legacyBridge, synth: !!root.speechSynthesis,
      synthKo: V.voices().length > 0, recorder: !!c.mediaRecorder, audioContext: !!c.audioContext,
      ai: !!(J.hasKey && (J.hasKey('gemini') || J.hasKey('openai')))
    };
  };

  /* ---------------------------------------------- 한국어 보정 */
  /* 받아쓰기는 같은 소리의 다른 표기를 자주 냅니다. 앱에서 쓰는 말만 골라 고칩니다. */
  var FIX = [
    [/(알바|알빠|아르파|알파이|알파에)/g, '알파'],
    [/(자비스|자비서|자비스야)/g, '알파'],
    [/(에이 아이 ?토크|에이아이 ?토크|아이 ?토크|에이아이톡|아이톡|에이 ?톡|ai ?talk)/gi, 'AI TALK'],
    [/(드림 ?팀|드림팀이|드림팀을)/g, '드림팀'],
    [/(두늬|두뇌야|두뇌에|더뇌)/g, '두뇌'],
    [/(스튜디오|스투디오|스튜디어)/g, '스튜디오'],
    [/(자동화|자동회|자동와)/g, '자동화'],
    [/(앱 ?분해|앱 분석|애프 분해)/g, '앱 분해'],
    [/(열쇠 ?보관함|열쇠 보관|보관함)/g, '열쇠 보관함'],
    [/(여수|여수시|요수|여서)/g, '여수'],
    [/(하남|하남시)/g, '하남'],
    [/(삼성 ?화재|삼성화제|삼성 화제)/g, '삼성화재'],
    [/(롯데 ?손해보험|롯데 ?손보|롯데손보험)/g, '롯데손해보험'],
    [/(케이비 ?손해보험|kb ?손보|케이비손보)/g, 'KB손해보험'],
    [/(연금 ?복권|연금복권)/g, '연금복권'],
    [/(로또|로떠|로토)/g, '로또'],
    [/(도미노 ?피자|도미너 피자)/g, '도미노피자'],
    [/(오늘 ?할일|오늘할일|오늘 할일)/g, '오늘 할 일'],
    [/(이번 ?달|이번달)/g, '이번 달'],
    [/(2 ?박 ?3 ?일|이박 ?삼일|이박삼일)/g, '2박 3일'],
    [/(제미나이|제미나이|재미나이|geminai|gemini)/gi, 'Gemini'],
    [/(스마트 ?싱|스마트싱스)/g, 'SmartThings']
  ];

  V.fix = function (text) {
    var t = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
    if (!t) return '';
    var v = st();
    if (!v.correct) return t;
    for (var i = 0; i < FIX.length; i++) t = t.replace(FIX[i][0], FIX[i][1]);
    /* 문장 첫머리의 군더더기 */
    t = t.replace(/^(어+|음+|그+|저기|잠깐)\s+/g, '');
    /* 끝의 마침표 중복·공백 정리 */
    t = t.replace(/\s+([,.?!])/g, '$1').replace(/([,.?!])\1+/g, '$1');
    return t.trim();
  };

  /* ---------------------------------------------- 목소리 목록 */
  var _voices = null;
  V.voices = function () {
    var out = [];
    try {
      if (!root.speechSynthesis || !root.speechSynthesis.getVoices) return out;
      var all = root.speechSynthesis.getVoices() || [];
      for (var i = 0; i < all.length; i++) {
        var v = all[i];
        if (!v || !v.lang) continue;
        if (!/^ko/i.test(v.lang)) continue;
        out.push({
          uri: v.voiceURI, name: v.name, lang: v.lang, local: !!v.localService,
          gender: genderOf(v.name), label: labelOf(v)
        });
      }
      out.sort(function (a, b) {
        if (a.local !== b.local) return a.local ? -1 : 1;
        if (a.gender !== b.gender) return a.gender === 'female' ? -1 : b.gender === 'female' ? 1 : 0;
        return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
      });
    } catch (e) { return []; }
    return out;
  };
  function genderOf(name) {
    var n = String(name || '');
    if (/(female|woman|여성|유나|yuna|sora|sunhi|sun-hi|heami|jimin|seoyeon|지민|서연|수진|nara|ara)/i.test(n)) return 'female';
    if (/(male|man|남성|minsu|min-su|junho|jun-ho|민수|준호|인준|injoon)/i.test(n)) return 'male';
    return 'any';
  }
  function labelOf(v) {
    var g = genderOf(v.name);
    var gtxt = g === 'female' ? '여성' : g === 'male' ? '남성' : '기본';
    var nm = String(v.name || '').replace(/\s*\(.*?\)\s*/g, ' ').trim();
    return gtxt + ' · ' + nm + (v.localService ? '' : ' (온라인)');
  }
  /* 목소리 목록은 비동기로 채워지는 브라우저가 있습니다 */
  V.ready = function (cb) {
    var done = false;
    function fire() { if (done) return; done = true; cb(V.voices()); }
    try {
      if (!root.speechSynthesis) return fire();
      var list = root.speechSynthesis.getVoices();
      if (list && list.length) return fire();
      root.speechSynthesis.onvoiceschanged = fire;
    } catch (e) { return fire(); }
    root.setTimeout(fire, 1200);
  };

  function pickVoice() {
    var v = st();
    var list = V.voices();
    if (!list.length) return null;
    if (v.voiceURI) {
      for (var i = 0; i < list.length; i++) if (list[i].uri === v.voiceURI) return list[i];
    }
    for (var j = 0; j < list.length; j++) if (list[j].gender === 'female') return list[j];
    return list[0];
  }
  V.current = function () { var p = pickVoice(); return p ? p.label : ''; };

  /* ---------------------------------------------- 말하기 (TTS) */
  var speaking = false;
  var queue = [];
  var currentUtt = null;

  function chunk(text) {
    var t = String(text || '').replace(/\s+/g, ' ').trim();
    if (t.length <= 160) return t ? [t] : [];
    var parts = [], buf = '';
    /* 문장 경계 — lookbehind 는 구형 Safari 에서 문법 오류라 쓰지 않습니다 */
    var segs = t.match(/[^.!?。？！]+[.!?。？！]*/g) || [t];
    for (var i = 0; i < segs.length; i++) {
      var s = segs[i];
      if (!s) continue;
      if ((buf + ' ' + s).length > 160 && buf) { parts.push(buf.trim()); buf = s; }
      else buf = buf ? buf + ' ' + s : s;
      while (buf.length > 160) { parts.push(buf.slice(0, 160)); buf = buf.slice(160); }
    }
    if (buf.trim()) parts.push(buf.trim());
    return parts;
  }
  V.chunk = chunk;

  function nativeSpeak(text) {
    try {
      if (root.AndroidBridge && root.AndroidBridge.speak) {
        root.AndroidBridge.speak(text);
        return true;
      }
    } catch (e) {}
    return false;
  }

  V.speak = function (text, opts) {
    opts = opts || {};
    var v = st();
    if (!opts.force && !v.on) return false;
    var parts = chunk(text);
    if (!parts.length) return false;
    V.stopSpeak();

    var hasSynth = !!root.speechSynthesis && typeof root.SpeechSynthesisUtterance === 'function';
    var voice = hasSynth ? pickVoice() : null;
    /* 웹 엔진에 한국어 목소리가 없으면 안드로이드 TTS 로 (발음이 훨씬 자연스럽습니다) */
    if (hasSynth && !voice && root.AndroidBridge && root.AndroidBridge.speak) hasSynth = false;
    if (!hasSynth) {
      if (nativeSpeak(parts.join(' '))) { speaking = false; return true; }
      if (root.AndroidBridge && root.AndroidBridge.speak) return false;
      if (!root.speechSynthesis) { if (!opts.quiet) J.toast('이 기기에서는 읽어주기를 지원하지 않습니다'); return false; }
    }

    try {
      queue = parts.slice(0);
      speaking = true;
      nextUtter();
    } catch (e) {
      speaking = false;
      if (!opts.quiet) J.toast('읽어주기를 시작하지 못했습니다');
      return false;
    }
    return true;

    function nextUtter() {
      if (!queue.length) { speaking = false; currentUtt = null; return; }
      var piece = queue.shift();
      var u = new root.SpeechSynthesisUtterance(piece);
      u.lang = v.lang || 'ko-KR';
      u.rate = Math.max(0.5, Math.min(2, Number(v.rate) || 1));
      u.pitch = Math.max(0, Math.min(2, Number(v.pitch) || 1));
      u.volume = 1;
      var pv = pickVoice();
      if (pv) { try { for (var i = 0; i < root.speechSynthesis.getVoices().length; i++) { var x = root.speechSynthesis.getVoices()[i]; if (x.voiceURI === pv.uri) { u.voice = x; break; } } } catch (e) {} }
      u.onend = function () { currentUtt = null; nextUtter(); };
      u.onerror = function () { currentUtterFail(); };
      currentUtt = u;
      try { root.speechSynthesis.speak(u); } catch (e) { currentUtterFail(); }
      function currentUtterFail() {
        currentUtt = null;
        /* 웹 합성이 실패하면 남은 문장은 네이티브로 */
        if (queue.length && root.AndroidBridge && root.AndroidBridge.speak) {
          var rest = queue.join(' '); queue = []; speaking = false; nativeSpeak(rest); return;
        }
        nextUtter();
      }
    }
  };
  V.stopSpeak = function () {
    queue = [];
    speaking = false;
    currentUtt = null;
    try { if (root.speechSynthesis) root.speechSynthesis.cancel(); } catch (e) {}
    try { if (root.AndroidBridge && root.AndroidBridge.stopSpeaking) root.AndroidBridge.stopSpeaking(); } catch (e) {}
  };
  V.isSpeaking = function () { return speaking; };
  V.preview = function (uri) {
    var v = st();
    if (uri) { v.voiceURI = uri; }
    V.speak('안녕하세요, 알파입니다. 오늘 할 일을 정리해 드릴까요?', { force: true });
  };

  /* ---------------------------------------------- 듣기 (STT) */
  var session = null;

  function ensurePanel() {
    var p = $('vx-ov');
    if (p) return p;
    if (!doc) return null;
    p = doc.createElement('div');
    p.id = 'vx-ov';
    p.className = 'vx-ov';
    p.hidden = true;
    p.innerHTML =
      '<div class="vx-card" role="dialog" aria-modal="true" aria-label="음성 지시">' +
      '  <div class="vx-top">' +
      '    <span class="vx-mode" id="vx-mode">⚡ 빠른 인식</span>' +
      '    <button class="vx-x" id="vx-x" aria-label="닫기">✕</button>' +
      '  </div>' +
      '  <div class="vx-wave" id="vx-wave" aria-hidden="true">' +
      '    <span></span><span></span><span></span><span></span><span></span><span></span><span></span>' +
      '  </div>' +
      '  <label class="sr-only" for="vx-ta">음성으로 받은 지시 (고쳐서 보낼 수 있습니다)</label>' +
      '  <textarea id="vx-ta" rows="2" placeholder="듣고 있습니다…"></textarea>' +
      '  <div class="vx-status" id="vx-status">말씀하세요. 끝나면 알아서 멈춥니다.</div>' +
      '  <div class="vx-row">' +
      '    <button class="vx-btn ghost" id="vx-cancel">취소</button>' +
      '    <button class="vx-btn ghost" id="vx-again">다시</button>' +
      '    <button class="vx-btn primary" id="vx-send">보내기</button>' +
      '  </div>' +
      '</div>';
    doc.body.appendChild(p);
    $('vx-x').addEventListener('click', function () { V.stop(); closePanel(); });
    $('vx-cancel').addEventListener('click', function () { V.stop(); closePanel(); });
    $('vx-again').addEventListener('click', function () {
      var ta = $('vx-ta'); if (ta) ta.value = '';
      V.stop();
      startListen();
    });
    $('vx-send').addEventListener('click', function () { finish(true); });
    p.addEventListener('click', function (e) { if (e.target === p) { V.stop(); closePanel(); } });
    return p;
  }

  function openPanel(mode) {
    var p = ensurePanel();
    if (!p) return;
    p.hidden = false;
    var m = $('vx-mode');
    if (m) m.textContent = mode === 'ai' ? '🎯 고정밀 AI 인식' : '⚡ 빠른 인식';
    var s = $('vx-status');
    if (s) s.textContent = mode === 'ai' ? '녹음 중입니다. 다 말하면 멈추거나 ‘보내기’를 누르세요.' : '말씀하세요. 끝나면 알아서 멈춥니다.';
    var ta = $('vx-ta');
    if (ta) { ta.value = ''; ta.focus(); }
    root.setTimeout(function () { try { if (ta) ta.focus(); } catch (e) {} }, 60);
  }
  function closePanel() {
    var p = $('vx-ov');
    if (p) p.hidden = true;
    stopLevels();
  }
  V.closePanel = closePanel;

  /* 파형 — 실제 레벨이 있으면 그 값으로, 없으면 부드러운 숨쉬기 */
  var levelRaf = null, analyser = null, levelData = null;
  function startLevels(a) {
    analyser = a || null;
    stopLevels();
    var bars = doc ? doc.querySelectorAll('#vx-wave span') : [];
    var t0 = Date.now();
    function tick() {
      if (!session) return;
      var vals = [];
      if (analyser) {
        try {
          if (!levelData) levelData = new Uint8Array(analyser.frequencyBinCount);
          analyser.getByteFrequencyData(levelData);
          for (var k = 0; k < 7; k++) {
            var idx = Math.floor((k + 1) * levelData.length / 10);
            vals.push(Math.max(0.08, Math.min(1, levelData[idx] / 150)));
          }
        } catch (e) { vals = []; }
      }
      if (!vals.length) {
        var t = (Date.now() - t0) / 260;
        for (var j = 0; j < 7; j++) vals.push(0.25 + 0.65 * Math.abs(Math.sin(t + j * 0.7)));
      }
      for (var i = 0; i < bars.length; i++) {
        var v = vals[i] || 0.2;
        bars[i].style.transform = 'scaleY(' + (0.25 + v).toFixed(3) + ')';
      }
      levelRaf = root.requestAnimationFrame(tick);
    }
    levelRaf = root.requestAnimationFrame(tick);
  }
  function stopLevels() {
    if (levelRaf) { try { root.cancelAnimationFrame(levelRaf); } catch (e) {} }
    levelRaf = null; analyser = null; levelData = null;
    var bars = doc ? doc.querySelectorAll('#vx-wave span') : [];
    for (var i = 0; i < bars.length; i++) bars[i].style.transform = '';
  }

  function setStatus(text) { var s = $('vx-status'); if (s) s.textContent = text; }
  function setText(text) { var ta = $('vx-ta'); if (ta) ta.value = text; }

  function finish(send) {
    var s = session;
    /* 고정밀 모드: 아직 녹음 중이면 먼저 멈추고 받아쓰기로 넘깁니다 */
    if (s && s.stopCapture && !s.captured) {
      s.sendAfter = !!send;
      setStatus('녹음을 마치고 AI가 받아쓰는 중…');
      try { s.stopCapture(true); } catch (e) {}
      return;
    }
    var ta = $('vx-ta');
    var text = V.fix(ta ? ta.value : '');
    V.stop();
    closePanel();
    if (!text) { J.toast('들은 내용이 없습니다'); return; }
    if (s && s.onDone) { try { s.onDone(text, send); } catch (e) {} return; }
    fill(s && s.input ? s.input : 'kore-input', text, s && s.sendId ? s.sendId : 'kore-send', send);
  }
  function fill(inputId, text, sendId, send) {
    var ta = $(inputId);
    if (ta) {
      ta.value = text;
      try {
        var ev;
        if (typeof root.Event === 'function') ev = new root.Event('input', { bubbles: true });
        else { ev = doc.createEvent('Event'); ev.initEvent('input', true, false); }
        ta.dispatchEvent(ev);
      } catch (e) {}
    }
    if (send && sendId) {
      var b = $(sendId);
      if (b) { try { b.click(); } catch (e) {} return; }
    }
    J.toast('음성을 받았습니다 — 확인하고 보내세요');
  }

  V.listen = function (opts) {
    opts = opts || {};
    if (session) { V.stop(); }
    session = {
      input: opts.input || 'kore-input', sendId: opts.sendId || 'kore-send',
      onDone: opts.onDone || null, autoSend: opts.autoSend === undefined ? st().autoSend : !!opts.autoSend,
      got: false
    };
    var v = st();
    var mode = opts.mode || v.stt;
    var native = !!(root.AndroidBridge && (root.AndroidBridge.startVoice || root.AndroidBridge.startListening));
    var SR = root.SpeechRecognition || root.webkitSpeechRecognition;

    if (mode === 'auto') {
      if (native) mode = 'native';
      else if (SR) mode = 'fast';
      else if (V.capabilities().ai) mode = 'ai';
      else mode = 'fast';
    }
    if (mode === 'native' && !native) mode = SR ? 'fast' : 'ai';
    if (mode === 'fast' && !SR) mode = native ? 'native' : 'ai';

    if (mode === 'ai') { openPanel('ai'); return startAI(); }
    if (mode === 'native') { openPanel('fast'); return startNative(); }
    if (!SR) {
      J.toast('이 브라우저는 음성 인식을 지원하지 않습니다 — 고정밀 AI 인식으로 시도합니다');
      openPanel('ai');
      return startAI();
    }
    openPanel('fast');
    startWeb(SR);
  };
  V.isListening = function () { return !!session; };
  V.stop = function () {
    var s = session; session = null;
    stopLevels();
    try { if (s && s.rec && s.rec.state === 'recording') s.rec.stop(); } catch (e) {}
    try { if (s && s.stream) s.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} }); } catch (e) {}
    try { if (s && s.ctx && s.ctx.state !== 'closed' && s.ctx.close) s.ctx.close(); } catch (e) {}
    try { if (s && s.recog) s.recog.stop(); } catch (e) {}
    try { if (s && s.cancelNative && root.AndroidBridge && root.AndroidBridge.stopListening) root.AndroidBridge.stopListening(); } catch (e) {}
  };

  function startNative() {
    var s = session;
    if (!s) return;
    s.final = false;
    setText('');
    setStatus('듣고 있습니다… 말이 끝나면 알파가 받습니다.');
    startLevels(null);
    try {
      if (root.AndroidBridge.startVoice) root.AndroidBridge.startVoice();
      else root.AndroidBridge.startListening();
    } catch (e) { setStatus('음성 인식을 시작하지 못했습니다'); }
  }

  function startWeb(SR) {
    var s = session;
    if (!s) return;
    var r;
    try { r = new SR(); } catch (e) { J.toast('음성 인식을 시작하지 못했습니다'); closePanel(); session = null; return; }
    s.recog = r;
    r.lang = st().lang || 'ko-KR';
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;
    var finalText = '';
    r.onstart = function () { setStatus('듣고 있습니다…'); startLevels(null); };
    r.onresult = function (ev) {
      var interim = '', fin = '';
      try {
        for (var i = ev.resultIndex; i < ev.results.length; i++) {
          var res = ev.results[i];
          if (res.isFinal) fin += res[0].transcript; else interim += res[0].transcript;
        }
      } catch (e) {}
      if (fin) finalText += fin;
      setText(V.fix(finalText || interim));
      if (fin) setStatus('알아들었습니다. 고쳐서 보내도 됩니다.');
    };
    r.onerror = function (ev) {
      var code = ev && ev.error ? ev.error : 'unknown';
      if (code === 'no-speech') setStatus('소리가 들리지 않았습니다. 다시 눌러 주세요.');
      else if (code === 'not-allowed' || code === 'service-not-allowed') {
        setStatus('마이크 권한이 꺼져 있습니다. 브라우저 설정에서 허용해 주세요.');
      } else if (code === 'network') {
        setStatus('음성 인식 서버에 연결하지 못했습니다. 고정밀 AI 인식으로 다시 시도합니다.');
        V.stop();
        openPanel('ai');
        startAI();
        return;
      } else setStatus('음성을 알아듣지 못했습니다 (' + code + ')');
    };
    r.onend = function () {
      if (!session) return;
      stopLevels();
      var text = V.fix(finalText || ($('vx-ta') ? $('vx-ta').value : ''));
      if (text && session.autoSend) { finish(true); return; }
      if (text) { setText(text); setStatus('확인하고 보내세요.'); session.got = true; }
      else setStatus('다시 눌러 말씀해 주세요.');
    };
    try { r.start(); } catch (e) { setStatus('음성 인식을 시작하지 못했습니다'); }
  }

  /* ---------- 고정밀 AI 인식 (녹음 → Gemini 오디오 / Whisper) ---------- */
  function startAI() {
    var s = session;
    if (!s) return;
    var c = V.capabilities();
    if (!c.recorder || !c.audioContext) {
      setStatus('이 기기에서는 녹음이 지원되지 않습니다 — 빠른 인식으로 전환하세요.');
      return;
    }
    if (!c.ai) {
      setStatus('고정밀 인식은 AI 열쇠가 필요합니다. 설정 › 열쇠 보관함에 Gemini 키를 넣어 주세요.');
      return;
    }
    var constraints = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } };
    setStatus('마이크를 준비하는 중…');
    root.navigator.mediaDevices.getUserMedia(constraints).then(function (stream) {
      if (!session) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
      s.stream = stream;
      startCapture(s, stream);
    }).catch(function (e) {
      var n = (e && e.name) || '';
      setStatus(n === 'NotAllowedError' ? '마이크 권한이 필요합니다.' : '마이크를 열지 못했습니다: ' + n);
    });
  }

  function startCapture(s, stream) {
    var AC = root.AudioContext || root.webkitAudioContext;
    var ctx;
    try { ctx = new AC(); } catch (e) {
      setStatus('오디오를 열지 못했습니다');
      return;
    }
    s.ctx = ctx;
    var src = ctx.createMediaStreamSource(stream);
    var analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    var proc = ctx.createScriptProcessor ? ctx.createScriptProcessor(4096, 1, 1) : null;
    var chunks = [], total = 0, rate = ctx.sampleRate;
    if (proc) {
      proc.onaudioprocess = function (e) {
        var ch = e.inputBuffer.getChannelData(0);
        var c = new Float32Array(ch.length);
        c.set(ch);
        chunks.push(c);
        total += ch.length;
        if (total > rate * 30) { stopCapture(true); }      /* 30초 상한 */
      };
      src.connect(proc);
      proc.connect(ctx.destination);
      s.proc = proc;
    }
    s.srcNode = src;
    startLevels(analyser);
    setStatus('녹음 중입니다. 다 말하면 ‘보내기’를 누르세요. (최대 30초)');

    var autoStop = root.setTimeout(function () { stopCapture(true); }, 29000);
    s.autoStop = autoStop;

    function stopCapture(send) {
      if (!s || s.captured) return;
      s.captured = true;
      try { root.clearTimeout(autoStop); } catch (e) {}
      try { if (s.proc) { s.proc.disconnect(); } } catch (e) {}
      try { if (s.srcNode) s.srcNode.disconnect(); } catch (e) {}
      try { if (s.stream) s.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
      stopLevels();
      var wav = encodeWav(chunks, rate, 16000);
      try { if (s.ctx && s.ctx.state !== 'closed' && s.ctx.close) s.ctx.close(); } catch (e) {}
      s.ctx = null;
      if (!wav || wav.byteLength < 4000) { setStatus('녹음이 너무 짧습니다. 다시 시도해 주세요.'); return; }
      setStatus('AI가 받아쓰는 중입니다…');
      transcribe(wav).then(function (text) {
        if (!session) return;
        var fixed = V.fix(text);
        if (!fixed) { setStatus('알아듣지 못했습니다. 다시 말씀해 주세요.'); return; }
        setText(fixed);
        setStatus('받아쓰기 완료 — 확인하고 보내세요.');
        s.got = true;
        var go = s.autoSend || s.sendAfter;
        s.sendAfter = false;
        if (go) finish(true);
      }).catch(function (e) {
        if (!session) return;
        setStatus('받아쓰지 못했습니다: ' + ((e && e.message) || '알 수 없는 오류') + ' — 빠른 인식을 써 보세요.');
      });
    }
    s.stopCapture = stopCapture;
  }

  function encodeFloat(chunks, srcRate, dstRate) {
    var total = 0, i;
    for (i = 0; i < chunks.length; i++) total += chunks[i].length;
    var merged = new Float32Array(total), off = 0;
    for (i = 0; i < chunks.length; i++) { merged.set(chunks[i], off); off += chunks[i].length; }
    if (dstRate && srcRate !== dstRate) {
      var ratio = srcRate / dstRate;
      var outLen = Math.floor(merged.length / ratio);
      var out = new Float32Array(outLen);
      for (var j = 0; j < outLen; j++) {
        var start = Math.floor(j * ratio), end = Math.min(merged.length, Math.floor((j + 1) * ratio));
        var sum = 0, n = 0;
        for (var k = start; k < end; k++) { sum += merged[k]; n++; }
        out[j] = n ? sum / n : 0;
      }
      return out;
    }
    return merged;
  }

  function encodeWav(chunks, srcRate, dstRate) {
    try {
      var pcm = encodeFloat(chunks, srcRate, dstRate || srcRate);
      var buffer = new ArrayBuffer(44 + pcm.length * 2);
      var view = new DataView(buffer);
      function str(pos, s) { for (var i = 0; i < s.length; i++) view.setUint8(pos + i, s.charCodeAt(i)); }
      str(0, 'RIFF'); view.setUint32(4, 36 + pcm.length * 2, true); str(8, 'WAVE');
      str(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
      view.setUint16(22, 1, true); view.setUint32(24, dstRate || srcRate, true);
      view.setUint32(28, (dstRate || srcRate) * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
      str(36, 'data'); view.setUint32(40, pcm.length * 2, true);
      var o = 44;
      for (var i = 0; i < pcm.length; i++) {
        var s = Math.max(-1, Math.min(1, pcm[i]));
        view.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
        o += 2;
      }
      return buffer;
    } catch (e) { return null; }
  }

  function b64(buf) {
    var bytes = new Uint8Array(buf), bin = '', i;
    for (i = 0; i < bytes.length; i += 0x8000) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    try { return root.btoa(bin); } catch (e) { return ''; }
  }

  function transcribe(wav) {
    var PROMPT = '다음 한국어 음성을 받아쓰기만 하세요. 요약·설명·따옴표 없이 들린 그대로의 문장만 출력합니다.';
    if (J.hasKey && J.hasKey('gemini')) {
      var key = J.activeKey('gemini');
      var model = (J.modelFor && J.modelFor('gemini', 'fast')) || 'gemini-2.5-flash';
      var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(key);
      var body = JSON.stringify({
        contents: [{ role: 'user', parts: [
          { text: PROMPT },
          { inline_data: { mime_type: 'audio/wav', data: b64(wav) } }
        ] }],
        generationConfig: { temperature: 0, maxOutputTokens: 256 }
      });
      return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body })
        .then(function (res) {
          return res.text().then(function (t) {
            if (!res.ok) throw new Error('Gemini ' + res.status + ' ' + t.slice(0, 120));
            var data = JSON.parse(t);
            var cand = (data.candidates && data.candidates[0]) || null;
            var parts = (cand && cand.content && cand.content.parts) || [];
            var out = '';
            for (var i = 0; i < parts.length; i++) out += parts[i].text || '';
            return out.replace(/^["'`\s]+|["'`\s]+$/g, '').trim();
          });
        });
    }
    if (J.hasKey && J.hasKey('openai')) {
      var k2 = J.activeKey('openai');
      var fd = new root.FormData();
      var blob = new root.Blob([new Uint8Array(wav)], { type: 'audio/wav' });
      fd.append('file', blob, 'alpha-voice.wav');
      fd.append('model', 'whisper-1');
      fd.append('language', 'ko');
      fd.append('prompt', '알파, AI TALK, 두뇌, 드림팀, 여수, 보험료');
      return fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST', headers: { Authorization: 'Bearer ' + k2 }, body: fd
      }).then(function (res) {
        return res.text().then(function (t) {
          if (!res.ok) throw new Error('Whisper ' + res.status + ' ' + t.slice(0, 120));
          try { return (JSON.parse(t).text || '').trim(); } catch (e) { return t.trim(); }
        });
      });
    }
    return Promise.reject(new Error('Gemini 또는 OpenAI 열쇠가 필요합니다'));
  }
  V.encodeWav = function (chunks, srcRate, dstRate) { return encodeWav(chunks, srcRate, dstRate); };

  /* Android 브리지가 결과를 돌려주는 자리 */
  root.__jvOnSpeech = function (o) {
    o = o || {};
    if (!session) { try { if (J.home && J.home.receiveSpeech) J.home.receiveSpeech(o); } catch (e) {} return; }
    if (o.error) { setStatus(o.error); stopLevels(); return; }
    if (!o.text) return;
    var t = V.fix(o.text);
    setText(t);
    setStatus('알아들었습니다. 고쳐서 보내도 됩니다.');
    stopLevels();
    if (session.autoSend) finish(true);
  };

  /* ---------------------------------------------- 목소리 · 인식 설정 패널 */
  V.sheet = function () {
    var v = st();
    var c = V.capabilities();
    var list = V.voices();

    function rowsHtml(items) {
      if (!items.length) {
        return '<p class="xs muted" style="margin:8px 0">이 기기에 한국어 음성이 아직 없습니다. Android 음성 엔진(TextToSpeech)으로 읽어 드립니다.</p>';
      }
      return items.map(function (it) {
        return '<button class="vx-voice' + (v.voiceURI === it.uri ? ' on' : '') + '" data-vuri="' + J.esc(it.uri) + '">' +
          '<span class="vn">' + J.esc(it.label) + '</span>' +
          '<span class="vk">' + (v.voiceURI === it.uri ? '✓' : '') + '</span></button>';
      }).join('');
    }

    var body =
      '<div class="vxs">' +
      '  <div class="vx-line"><div><b>답변을 말로 읽기</b><span>알파의 답변을 소리로 들려줍니다</span></div>' +
      '    <button class="switch' + (v.on ? ' on' : '') + '" id="vx-on" role="switch" aria-checked="' + (v.on ? 'true' : 'false') + '"></button></div>' +
      '  <div class="vx-sec"><div class="vx-lab">목소리 <b id="vx-vcount">' + list.length + '개</b></div><div id="vx-voices">' + rowsHtml(list) + '</div></div>' +
      '  <div class="vx-sec">' +
      '    <div class="vx-lab">속도 <b id="vx-rate-v">' + Number(v.rate).toFixed(1) + 'x</b></div>' +
      '    <input type="range" id="vx-rate" min="0.8" max="1.4" step="0.1" value="' + Number(v.rate).toFixed(1) + '">' +
      '    <div class="vx-lab">음높이 <b id="vx-pitch-v">' + Number(v.pitch).toFixed(1) + '</b></div>' +
      '    <input type="range" id="vx-pitch" min="0.8" max="1.2" step="0.1" value="' + Number(v.pitch).toFixed(1) + '">' +
      '  </div>' +
      '  <div class="vx-sec">' +
      '    <div class="vx-lab">듣기 방식</div>' +
      '    <div class="vx-seg" id="vx-stt">' +
      '      <button data-stt="auto" class="' + (v.stt === 'auto' ? 'on' : '') + '">자동</button>' +
      '      <button data-stt="fast" class="' + (v.stt === 'fast' ? 'on' : '') + '">⚡ 빠른</button>' +
      '      <button data-stt="ai" class="' + (v.stt === 'ai' ? 'on' : '') + '">🎯 고정밀</button>' +
      '    </div>' +
      '    <p class="xs muted" style="margin:8px 0 0;line-height:1.5">빠른 = 기기 음성 인식(무료·즉시) · 고정밀 = 녹음해서 Gemini 오디오 / Whisper 로 받아쓰기(고유명사에 강함)</p>' +
      '  </div>' +
      '  <div class="vx-line"><div><b>알아듣고 바로 보내기</b><span>끄면 확인 후 보냅니다</span></div>' +
      '    <button class="switch' + (v.autoSend ? ' on' : '') + '" id="vx-auto" role="switch" aria-checked="' + (v.autoSend ? 'true' : 'false') + '"></button></div>' +
      '  <div class="vx-line"><div><b>한국어 명령 보정</b><span>알파·AI TALK·두뇌·여수 같은 말을 바로잡습니다</span></div>' +
      '    <button class="switch' + (v.correct ? ' on' : '') + '" id="vx-correct" role="switch" aria-checked="' + (v.correct ? 'true' : 'false') + '"></button></div>' +
      '  <div class="vx-row" style="margin-top:14px">' +
      '    <button class="btn soft sm grow" id="vx-preview">🔊 미리 듣기</button>' +
      '    <button class="btn ghost sm grow" id="vx-test">🎙️ 받아쓰기 시험</button>' +
      '  </div>' +
      '  <p class="xs muted" style="margin:10px 0 0;line-height:1.6" id="vx-caps">' +
      '    이 기기: ' + (c.webSpeech ? '웹 음성 인식 ✓' : '웹 음성 인식 ✗') + ' · ' +
      (c.native ? 'Android 네이티브 ✓' : 'Android 브리지 ✗') + ' · ' +
      (c.synthKo ? '한국어 목소리 ' + list.length + '개' : '한국어 목소리 없음') + ' · ' +
      (c.ai ? '고정밀 AI ✓' : '고정밀 AI 열쇠 없음') +
      '  </p>' +
      '</div>';

    J.sheet({
      title: '🎙️ 목소리 · 음성 지시',
      body: body,
      onMount: function (sheet) {
        function bindVoices() {
          Array.prototype.forEach.call(sheet.querySelectorAll('[data-vuri]'), function (b) {
            b.addEventListener('click', function () {
              var vv = st();
              vv.voiceURI = b.getAttribute('data-vuri');
              V.save();
              Array.prototype.forEach.call(sheet.querySelectorAll('[data-vuri]'), function (x) {
                x.classList.remove('on');
                var k = x.querySelector('.vk'); if (k) k.textContent = '';
              });
              b.classList.add('on');
              var kk = b.querySelector('.vk'); if (kk) kk.textContent = '✓';
              V.speak('이 목소리로 읽어 드립니다.', { force: true });
            });
          });
        }
        bindVoices();
        /* 목소리 목록이 늦게 도착하는 기기: 도착하면 그 자리에서 채웁니다 */
        if (!list.length) {
          V.ready(function (items) {
            var host = sheet.querySelector('#vx-voices');
            if (!host || !items.length) return;
            host.innerHTML = rowsHtml(items);
            var cnt = sheet.querySelector('#vx-vcount');
            if (cnt) cnt.textContent = items.length + '개';
            bindVoices();
          });
        }
        function sw(id, key) {
          var b = sheet.querySelector('#' + id);
          if (!b) return;
          b.addEventListener('click', function () {
            var vv = st();
            if (key === 'on') vv.on = !vv.on; else vv[key] = !vv[key];
            V.save();
            var now = vv[key === 'on' ? 'on' : key];
            b.classList.toggle('on', !!now);
            b.setAttribute('aria-checked', now ? 'true' : 'false');
            if (key === 'on' && vv.on) V.speak('음성 안내를 켰습니다.', { force: true });
            if (J.app && J.app.refreshState) J.app.refreshState();
          });
        }
        sw('vx-on', 'on'); sw('vx-auto', 'autoSend'); sw('vx-correct', 'correct');
        var rate = sheet.querySelector('#vx-rate'), pitch = sheet.querySelector('#vx-pitch');
        if (rate) {
          rate.addEventListener('input', function () {
            var vv = st(); vv.rate = Number(rate.value); V.save();
            sheet.querySelector('#vx-rate-v').textContent = Number(vv.rate).toFixed(1) + 'x';
          });
          rate.addEventListener('change', function () { V.speak('속도를 이렇게 읽습니다.', { force: true }); });
        }
        if (pitch) {
          pitch.addEventListener('input', function () {
            var vv = st(); vv.pitch = Number(pitch.value); V.save();
            sheet.querySelector('#vx-pitch-v').textContent = Number(vv.pitch).toFixed(1);
          });
        }
        Array.prototype.forEach.call(sheet.querySelectorAll('[data-stt]'), function (b) {
          b.addEventListener('click', function () {
            var vv = st(); vv.stt = b.getAttribute('data-stt'); V.save();
            Array.prototype.forEach.call(sheet.querySelectorAll('[data-stt]'), function (x) { x.classList.remove('on'); });
            b.classList.add('on');
            J.toast(vv.stt === 'ai' ? '고정밀 AI 인식으로 듣습니다' : vv.stt === 'fast' ? '빠른 기기 인식으로 듣습니다' : '자동으로 고릅니다');
          });
        });
        var pv = sheet.querySelector('#vx-preview');
        if (pv) pv.addEventListener('click', function () { V.preview(); });
        var tv = sheet.querySelector('#vx-test');
        if (tv) tv.addEventListener('click', function () {
          J.closeSheet();
          root.setTimeout(function () { V.listen({ mode: 'fast', autoSend: false }); }, 260);
        });
      }
    });
  };

  V.init = function () {
    st();
    /* 첫 사용 전 목소리 목록을 미리 받아 둡니다 */
    V.ready(function () {});
    try { if (J.ST && J.ST.settings && J.ST.settings.voice) J.ST.settings.speak = !!J.ST.settings.voice.on; } catch (e) {}
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
