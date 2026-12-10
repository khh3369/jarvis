/* =========================================================
   알파 에이전트 — 호환성 계층 (v1.6.1)
   구형 Android WebView · 구형 Safari 에서도 앱이 멈추지 않도록
   최신 API 를 안전한 헬퍼로 감싸고, 없으면 폴리필합니다.
   ES5 문법만 씁니다. core.js 보다 먼저 로드됩니다.
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J = root.J || {};
  var C = J.compat = J.compat || {};
  C.build = '1.6.2';

  /* ---------------------------------------------- 폴리필 */
  function def(obj, name, value) {
    try {
      if (obj && obj[name] === undefined) {
        Object.defineProperty(obj, name, { value: value, writable: true, configurable: true, enumerable: false });
      }
    } catch (e) { try { obj[name] = value; } catch (e2) {} }
  }

  /* Object */
  if (!Object.assign) {
    def(Object, 'assign', function (target) {
      if (target == null) throw new TypeError('Cannot convert undefined or null to object');
      var to = Object(target);
      for (var i = 1; i < arguments.length; i++) {
        var src = arguments[i];
        if (src == null) continue;
        for (var k in src) if (Object.prototype.hasOwnProperty.call(src, k)) to[k] = src[k];
      }
      return to;
    });
  }
  def(Object, 'hasOwn', function (obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); });
  if (!Object.entries) {
    def(Object, 'entries', function (o) {
      var out = [], k;
      for (k in o) if (Object.prototype.hasOwnProperty.call(o, k)) out.push([k, o[k]]);
      return out;
    });
  }
  if (!Object.values) {
    def(Object, 'values', function (o) {
      var out = [], k;
      for (k in o) if (Object.prototype.hasOwnProperty.call(o, k)) out.push(o[k]);
      return out;
    });
  }

  /* Array */
  if (!Array.from) {
    def(Array, 'from', function (a, fn) {
      var out = [], i, n = a && a.length ? a.length : 0;
      if (a && typeof a.length !== 'number' && typeof a !== 'string') n = 0;
      for (i = 0; i < n; i++) out.push(fn ? fn(a[i], i) : a[i]);
      return out;
    });
  }
  def(Array.prototype, 'includes', function (v) { return this.indexOf(v) !== -1; });
  def(Array.prototype, 'find', function (fn, self) {
    for (var i = 0; i < this.length; i++) if (fn.call(self, this[i], i, this)) return this[i];
    return undefined;
  });
  def(Array.prototype, 'findIndex', function (fn, self) {
    for (var i = 0; i < this.length; i++) if (fn.call(self, this[i], i, this)) return i;
    return -1;
  });
  def(Array.prototype, 'at', function (i) {
    var n = this.length; var k = i < 0 ? n + i : i;
    return k < 0 || k >= n ? undefined : this[k];
  });

  /* String */
  def(String.prototype, 'includes', function (s, p) { return this.indexOf(s, p || 0) !== -1; });
  def(String.prototype, 'startsWith', function (s, p) { return this.substr(p || 0, s.length) === s; });
  def(String.prototype, 'endsWith', function (s, len) {
    var L = len === undefined ? this.length : Math.min(len, this.length);
    return this.substring(L - s.length, L) === s;
  });
  def(String.prototype, 'padStart', function (n, pad) {
    var s = String(this); pad = pad === undefined ? ' ' : String(pad);
    while (s.length < n) s = pad.slice(0, n - s.length) + s;
    return s;
  });
  def(String.prototype, 'padEnd', function (n, pad) {
    var s = String(this); pad = pad === undefined ? ' ' : String(pad);
    while (s.length < n) s = s + pad.slice(0, n - s.length);
    return s;
  });
  def(String.prototype, 'repeat', function (n) {
    var out = '', s = String(this);
    for (var i = 0; i < n; i++) out += s;
    return out;
  });
  def(String.prototype, 'trimStart', function () { return String(this).replace(/^\s+/, ''); });
  def(String.prototype, 'trimEnd', function () { return String(this).replace(/\s+$/, ''); });
  def(String.prototype, 'at', function (i) {
    var n = this.length; var k = i < 0 ? n + i : i;
    return k < 0 || k >= n ? undefined : this.charAt(k);
  });

  /* Number */
  def(Number, 'isFinite', function (v) { return typeof v === 'number' && isFinite(v); });
  def(Number, 'isInteger', function (v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v; });
  def(Number, 'isNaN', function (v) { return typeof v === 'number' && isNaN(v); });

  /* Promise.finally */
  if (root.Promise && !root.Promise.prototype['finally']) {
    def(root.Promise.prototype, 'finally', function (fn) {
      var P = this.constructor || root.Promise;
      return this.then(function (v) { return P.resolve(fn()).then(function () { return v; }); },
        function (e) { return P.resolve(fn()).then(function () { throw e; }); });
    });
  }

  /* DOM */
  if (root.Element && root.Element.prototype) {
    var EP = root.Element.prototype;
    def(EP, 'matches', EP.matches || EP.webkitMatchesSelector || EP.msMatchesSelector || EP.mozMatchesSelector);
    def(EP, 'closest', function (sel) {
      var el = this;
      while (el && el.nodeType === 1) {
        if (el.matches && el.matches(sel)) return el;
        el = el.parentElement || el.parentNode;
      }
      return null;
    });
    def(EP, 'remove', function () { if (this.parentNode) this.parentNode.removeChild(this); });
    def(EP, 'append', function () {
      for (var i = 0; i < arguments.length; i++) {
        var n = arguments[i];
        this.appendChild(typeof n === 'string' ? document.createTextNode(n) : n);
      }
    });
    def(EP, 'prepend', function () {
      var first = this.firstChild;
      for (var i = 0; i < arguments.length; i++) {
        var n = arguments[i];
        this.insertBefore(typeof n === 'string' ? document.createTextNode(n) : n, first);
      }
    });
    def(EP, 'before', function () {
      var p = this.parentNode; if (!p) return;
      for (var i = 0; i < arguments.length; i++) {
        var n = arguments[i];
        p.insertBefore(typeof n === 'string' ? document.createTextNode(n) : n, this);
      }
    });
    def(EP, 'replaceWith', function () {
      var p = this.parentNode; if (!p) return;
      var first = arguments[0];
      for (var i = 0; i < arguments.length; i++) {
        var n = arguments[i];
        p.insertBefore(typeof n === 'string' ? document.createTextNode(n) : n, this);
      }
      p.removeChild(this);
      void first;
    });
  }
  if (root.NodeList && !root.NodeList.prototype.forEach) {
    def(root.NodeList.prototype, 'forEach', Array.prototype.forEach);
  }

  /* requestAnimationFrame */
  if (!root.requestAnimationFrame) {
    root.requestAnimationFrame = function (fn) { return root.setTimeout(function () { fn(Date.now()); }, 16); };
    root.cancelAnimationFrame = function (id) { root.clearTimeout(id); };
  }
  def(root, 'requestIdleCallback', function (fn) { return root.setTimeout(function () { fn({ timeRemaining: function () { return 8; }, didTimeout: false }); }, 1); });

  /* structuredClone */
  if (!root.structuredClone) {
    root.structuredClone = function (v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); };
  }

  /* crypto.randomUUID — http·file:// 에서는 crypto.subtle 이 없습니다 */
  try {
    if (root.crypto && !root.crypto.randomUUID) {
      root.crypto.randomUUID = function () {
        var b = new Uint8Array(16), i;
        try { root.crypto.getRandomValues(b); } catch (e) {
          for (i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
        }
        b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
        var h = [], j;
        for (j = 0; j < 16; j++) h.push((b[j] + 0x100).toString(16).substr(1));
        return h.slice(0, 4).join('') + '-' + h.slice(4, 6).join('') + '-' + h.slice(6, 8).join('') + '-' +
          h.slice(8, 10).join('') + '-' + h.slice(10, 16).join('');
      };
    }
  } catch (e) {}

  /* AbortController — 없으면 '취소 불가' 스텁 (앱이 죽지 않게) */
  if (!root.AbortController) {
    function AbortSignalStub() {
      this.aborted = false;
      this.reason = undefined;
      this.onabort = null;
      this._l = [];
    }
    AbortSignalStub.prototype.addEventListener = function (t, fn) {
      if (t === 'abort' && typeof fn === 'function') this._l.push(fn);
    };
    AbortSignalStub.prototype.removeEventListener = function (t, fn) {
      var i = this._l.indexOf(fn); if (i >= 0) this._l.splice(i, 1);
    };
    AbortSignalStub.prototype._fire = function () {
      this.aborted = true;
      var ev = { type: 'abort', target: this };
      if (typeof this.onabort === 'function') { try { this.onabort(ev); } catch (e) {} }
      for (var i = 0; i < this._l.length; i++) { try { this._l[i](ev); } catch (e2) {} }
    };
    root.AbortController = function () {
      this.signal = new AbortSignalStub();
      this.abort = function () { if (!this.signal.aborted) this.signal._fire(); };
    };
  }

  /* CSS.supports */
  if (!root.CSS) root.CSS = {};
  def(root.CSS, 'supports', function () { return false; });

  /* ---------------------------------------------- 안전 헬퍼 */
  C.supports = function (prop, value) {
    try {
      if (root.CSS && typeof root.CSS.supports === 'function') return !!root.CSS.supports(prop, value);
    } catch (e) {}
    return false;
  };

  C.has = function (o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); };

  C.at = function (list, i) {
    if (!list) return undefined;
    var n = list.length || 0;
    var k = i < 0 ? n + i : i;
    return k < 0 || k >= n ? undefined : list[k];
  };

  C.uuid = function (prefix) {
    var p = prefix || 'id';
    try {
      if (root.crypto && root.crypto.randomUUID) return p + '-' + String(root.crypto.randomUUID()).slice(0, 8);
    } catch (e) {}
    return p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  };

  C.clone = function (v) {
    if (v === undefined || v === null) return v;
    try {
      if (root.structuredClone) return root.structuredClone(v);
    } catch (e) {}
    try { return JSON.parse(JSON.stringify(v)); } catch (e2) { return v; }
  };

  /* AbortSignal.timeout 폴백 — {signal, clear, timedOut} */
  C.timeoutSignal = function (ms, outer) {
    var ctl = null;
    try { ctl = new root.AbortController(); } catch (e) { ctl = null; }
    var out = { signal: ctl ? ctl.signal : null, timedOut: false, clear: function () {} };
    if (outer && outer.aborted) { if (ctl) { try { ctl.abort(); } catch (e) {} } return out; }
    var t = root.setTimeout(function () {
      out.timedOut = true;
      try { if (ctl) ctl.abort(); } catch (e) {}
      out.clear();
    }, ms);
    out.clear = function () {
      if (t) { root.clearTimeout(t); t = null; }
      if (outer && outer.removeEventListener) {
        try { outer.removeEventListener('abort', onOuter); } catch (e) {}
      }
    };
    function onOuter() { try { if (ctl) ctl.abort(); } catch (e) {} out.clear(); }
    if (outer && outer.addEventListener) { try { outer.addEventListener('abort', onOuter); } catch (e) {} }
    return out;
  };

  /* localStorage 예외(시크릿 모드·용량·차단) → 메모리 저장으로 대체 */
  var mem = {};
  var storageState = null;   /* 'local' | 'memory' */
  function probeStorage() {
    if (storageState) return storageState === 'local';
    try {
      var ls = root.localStorage;
      if (!ls) { storageState = 'memory'; return false; }
      var k = 'alphaAgent.probe.v1';
      ls.setItem(k, '1'); ls.removeItem(k);
      storageState = 'local';
      return true;
    } catch (e) {
      storageState = 'memory';
      return false;
    }
  }
  C.storageMode = function () { probeStorage(); return storageState || 'memory'; };
  C.storageGet = function (k) {
    try { if (probeStorage()) return root.localStorage.getItem(k); } catch (e) {}
    return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null;
  };
  C.storageSet = function (k, v) {
    mem[k] = String(v);
    try {
      if (probeStorage()) { root.localStorage.setItem(k, String(v)); return true; }
    } catch (e) {
      storageState = 'memory';
    }
    return false;
  };
  C.storageRemove = function (k) {
    delete mem[k];
    try { if (probeStorage()) root.localStorage.removeItem(k); } catch (e) {}
  };

  C.scrollTop = function (behavior) {
    try {
      if (root.scrollTo) {
        var smooth = behavior === 'smooth' && C.supports('scroll-behavior', 'smooth');
        root.scrollTo({ top: 0, left: 0, behavior: smooth ? 'smooth' : 'auto' });
      }
    } catch (e) { try { root.scrollTo(0, 0); } catch (e2) {} }
  };

  C.raf = function (fn) { return (root.requestAnimationFrame || function (f) { return setTimeout(f, 16); })(fn); };

  C.matchMedia = function (q) {
    try { return root.matchMedia ? root.matchMedia(q) : null; } catch (e) { return null; }
  };

  /* 기능 진단 — 설정 › 정보에서 확인 */
  C.features = function () {
    var out = {};
    out.storage = C.storageMode();
    out.webSpeech = !!(root.SpeechRecognition || root.webkitSpeechRecognition);
    out.synthesis = !!root.speechSynthesis;
    out.mediaRecorder = !!(root.MediaRecorder && root.navigator && root.navigator.mediaDevices && root.navigator.mediaDevices.getUserMedia);
    out.audioContext = !!(root.AudioContext || root.webkitAudioContext);
    out.abort = !!root.AbortController;
    out.clone = typeof root.structuredClone === 'function';
    out.safeArea = C.supports('padding-bottom', 'env(safe-area-inset-bottom)');
    out.dvh = C.supports('min-height', '100dvh');
    out.flexGap = C.supports('gap', '1px');
    out.native = !!(root.AndroidBridge && root.AndroidBridge.isApp);
    return out;
  };

  /* env(safe-area-inset-*) 를 모르는 브라우저: calc() 가 통째로 무효가 되어
     하단 탭에 내용이 가리므로 0px 로 고정합니다. */
  function fixInsets() {
    if (!root.document || !root.document.documentElement) return;
    var ok = C.supports('padding-bottom', 'env(safe-area-inset-bottom)');
    if (!ok) {
      var s = root.document.documentElement.style;
      s.setProperty('--safe-t', '0px');
      s.setProperty('--safe-b', '0px');
    }
    if (!C.supports('gap', '1px')) {
      root.document.documentElement.className += ' no-flex-gap';
    }
    if (!C.supports('min-height', '100dvh')) {
      root.document.documentElement.className += ' no-dvh';
    }
    if (!C.supports('background', 'color-mix(in srgb, red 50%, transparent)')) {
      root.document.documentElement.className += ' no-color-mix';
    }
  }
  C.fixInsets = fixInsets;
  try {
    if (root.document) {
      if (root.document.readyState === 'loading') {
        root.document.addEventListener('DOMContentLoaded', fixInsets);
      } else {
        fixInsets();
      }
    }
  } catch (e) {}

  if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
