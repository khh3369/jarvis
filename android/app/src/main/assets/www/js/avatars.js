/* =========================================================
   알파 에이전트 — AI 브랜드 아바타 (v1.4.1)
   · 각 AI를 글자·이모지 대신 회사 로고(인라인 SVG)로 표시합니다.
   · 이미지 파일이 아니라 SVG라서 오프라인·APK에서도 100% 선명합니다.
   ========================================================= */
(function (root) {
  'use strict';
  var J = root.J = root.J || {};

  function mark(inner) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + inner + '</svg>';
  }

  /* 브랜드색 배경 + 흰색 마크 — 어떤 테마에서도 또렷하게 보이는 공통 규칙 */
  var BRANDS = {
    chatgpt: {
      label: 'ChatGPT', short: 'GPT',
      bg: 'linear-gradient(145deg,#1FC98A,#0B8A5B)', fg: '#FFFFFF',
      mark: mark('<g transform="translate(12 12)" fill="none" stroke="currentColor" stroke-width="1.45">' +
        '<ellipse cx="0" cy="-4.3" rx="2.6" ry="4.3"/>' +
        '<ellipse cx="0" cy="-4.3" rx="2.6" ry="4.3" transform="rotate(60)"/>' +
        '<ellipse cx="0" cy="-4.3" rx="2.6" ry="4.3" transform="rotate(120)"/>' +
        '<ellipse cx="0" cy="-4.3" rx="2.6" ry="4.3" transform="rotate(180)"/>' +
        '<ellipse cx="0" cy="-4.3" rx="2.6" ry="4.3" transform="rotate(240)"/>' +
        '<ellipse cx="0" cy="-4.3" rx="2.6" ry="4.3" transform="rotate(300)"/>' +
        '</g>')
    },
    claude: {
      label: 'Claude', short: 'Claude',
      bg: 'linear-gradient(145deg,#E08A66,#B4572F)', fg: '#FFF7F1',
      mark: mark('<g stroke="currentColor" stroke-width="1.65" stroke-linecap="round" fill="none">' +
        '<path d="M12 3.6v16.8M3.6 12h16.8"/>' +
        '<path d="M6.1 6.1l11.8 11.8M17.9 6.1L6.1 17.9" opacity=".85"/>' +
        '</g>')
    },
    gemini: {
      label: 'Gemini', short: 'Gemini',
      bg: 'linear-gradient(145deg,#4285F4,#9B72CB 55%,#D96570)', fg: '#FFFFFF',
      mark: mark('<path fill="currentColor" d="M12 2.1c.78 5.2 4.2 8.62 9.4 9.4-5.2.78-8.62 4.2-9.4 9.4-.78-5.2-4.2-8.62-9.4-9.4 5.2-.78 8.62-4.2 9.4-9.4Z"/>')
    },
    /* v1.6.2 — Groq · SambaNova · OpenRouter (공식 무료 엔진) */
    groq: {
      label: 'Groq', short: 'Groq',
      bg: 'linear-gradient(145deg,#FF7A3D,#E03A0C)', fg: '#FFF6F0',
      mark: mark('<path fill="currentColor" d="M13.6 2.6 5.4 13.1h4.9l-1.2 8.3 8.5-11h-5.1l1.1-7.8Z"/>')
    },
    sambanova: {
      label: 'SambaNova', short: 'SambaNova',
      bg: 'linear-gradient(145deg,#22B8CF,#12657F)', fg: '#F0FDFF',
      mark: mark('<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round">' +
        '<path d="M17.4 7.6c-1.1-1.2-2.9-1.9-4.9-1.9-2.4 0-4.3 1.1-4.3 2.7 0 3.6 9.9 1.8 9.9 5.5 0 1.7-2 2.9-4.7 2.9-2.2 0-4.1-.8-5.3-2.1"/>' +
        '</g>')
    },
    openrouter: {
      label: 'OpenRouter', short: 'OpenRouter',
      bg: 'linear-gradient(145deg,#6E56CF,#3B2A8C)', fg: '#F5F2FF',
      mark: mark('<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M3.6 12h7.2M13.2 12h7.2"/>' +
        '<path d="M7.4 8.4 11 12l-3.6 3.6M16.6 8.4 13 12l3.6 3.6"/>' +
        '</g>')
    },
    grok: {
      label: 'Grok', short: 'Grok',
      bg: 'linear-gradient(145deg,#2A2D31,#0A0B0C)', fg: '#FFFFFF',
      mark: mark('<g stroke="currentColor" stroke-linecap="round" fill="none">' +
        '<path d="M4.4 4.2 19.6 19.8" stroke-width="2.05"/>' +
        '<path d="M4.4 19.8 12 12.2" stroke-width="2.05"/>' +
        '<path d="M12 12.2 19.6 4.2" stroke-width="1.15" opacity=".65"/>' +
        '</g>')
    },
    perplexity: {
      label: 'Perplexity', short: 'Perplexity',
      bg: 'linear-gradient(145deg,#2AA3B0,#136C77)', fg: '#FFFFFF',
      mark: mark('<g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round">' +
        '<path d="M12 3 19 7.5v9L12 21 5 16.5v-9L12 3Z"/>' +
        '<path d="M12 3v18M5 7.5l14 9M19 7.5l-14 9" opacity=".5"/>' +
        '</g>')
    },
    deepseek: {
      label: 'DeepSeek', short: 'DeepSeek',
      bg: 'linear-gradient(145deg,#5B79FF,#2B45D6)', fg: '#FFFFFF',
      mark: mark('<g fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round">' +
        '<path d="M3.6 15.2C7 9.4 11.4 8 15.4 10.6c1.9 1.2 3.1 2.7 3.9 4.1"/>' +
        '<path d="M4.6 17.2c4 1 8-.5 10-3.5"/>' +
        '</g><circle cx="16.4" cy="9.2" r=".95" fill="currentColor"/>')
    },
    llama: {
      label: 'Llama', short: 'Llama',
      bg: 'linear-gradient(145deg,#3D8BFF,#0866FF)', fg: '#FFFFFF',
      mark: mark('<path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" d="M12 12c-1.4-2.7-2.8-4.2-4.7-4.2C4.9 7.8 3.4 9.7 3.4 12s1.5 4.2 3.9 4.2c1.9 0 3.3-1.5 4.7-4.2Zm0 0c1.4 2.7 2.8 4.2 4.7 4.2 2.4 0 3.9-1.9 3.9-4.2s-1.5-4.2-3.9-4.2c-1.9 0-3.3 1.5-4.7 4.2Z"/>')
    },
    mistral: {
      label: 'Mistral', short: 'Mistral',
      bg: 'linear-gradient(145deg,#FF9A1F,#F0560B)', fg: '#FFF3C4',
      mark: mark('<g fill="currentColor">' +
        '<rect x="3.9" y="4.4" width="3.9" height="3.9" rx=".7"/><rect x="10" y="4.4" width="3.9" height="3.9" rx=".7"/><rect x="16.1" y="4.4" width="3.9" height="3.9" rx=".7"/>' +
        '<rect x="3.9" y="10.1" width="3.9" height="3.9" rx=".7"/><rect x="10" y="10.1" width="3.9" height="3.9" rx=".7" opacity=".75"/><rect x="16.1" y="10.1" width="3.9" height="3.9" rx=".7"/>' +
        '<rect x="3.9" y="15.8" width="3.9" height="3.9" rx=".7" opacity=".75"/><rect x="10" y="15.8" width="3.9" height="3.9" rx=".7"/><rect x="16.1" y="15.8" width="3.9" height="3.9" rx=".7" opacity=".75"/>' +
        '</g>')
    },
    openclaw: {
      label: 'OpenClaw', short: 'OpenClaw',
      bg: 'linear-gradient(145deg,#F97316,#B23A06)', fg: '#FFF6E9',
      mark: mark('<g fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round">' +
        '<path d="M7 4.6c1.5 4 1.5 8 0 12"/>' +
        '<path d="M12 3.9c1.7 4.7 1.7 9.3 0 14"/>' +
        '<path d="M17 4.6c1.5 4 1.5 8 0 12"/>' +
        '</g>')
    },
    jarvis: {
      label: '알파 에이전트', short: '알파',
      bg: 'linear-gradient(145deg,#137A55,#0B3F2B)', fg: '#EAFBF2',
      mark: mark('<path d="M6.2 18.6 12 5.4l5.8 13.2" fill="none" stroke="currentColor" stroke-width="2.05" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M8.6 14.2h6.8" fill="none" stroke="currentColor" stroke-width="2.05" stroke-linecap="round"/>')
    },
    alpha: {
      label: '알파 에이전트', short: '알파',
      bg: 'linear-gradient(145deg,#137A55,#0B3F2B)', fg: '#EAFBF2',
      mark: mark('<path d="M6.2 18.6 12 5.4l5.8 13.2" fill="none" stroke="currentColor" stroke-width="2.05" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M8.6 14.2h6.8" fill="none" stroke="currentColor" stroke-width="2.05" stroke-linecap="round"/>')
    }
  };

  J.AI_BRANDS = BRANDS;

  J.avatar = function (id, opts) {
    opts = opts || {};
    var b = BRANDS[id] || BRANDS.jarvis;
    var cls = 'ai-av' + (opts.size ? ' ' + opts.size : '') + (opts.cls ? ' ' + opts.cls : '');
    return '<span class="' + cls + '" style="background:' + b.bg + ';color:' + b.fg + '"' +
      ' role="img" aria-label="' + J.esc(b.label) + ' 로고" title="' + J.esc(opts.title || b.label) + '">' +
      b.mark + '</span>';
  };

  J.avatarOf = function (ai, opts) {
    if (!ai) return J.avatar('jarvis', opts);
    return J.avatar(ai.brand || ai.id, opts);
  };

  J.brandLabel = function (id) {
    return (BRANDS[id] || BRANDS.jarvis).label;
  };

  /* 부트 전(단위 테스트·부분 로드)에서도 터지지 않게 */
  if (typeof module !== 'undefined' && module.exports) module.exports = J;
})(typeof window !== 'undefined' ? window : globalThis);
