/* =========================================================
   AI TALK — 데모 모드 대본 엔진
   3단계: ① 독립 제안 → ② 상호 비평·추천 → ③ 비교표·통합안
   선택된 AI(최대 10명)마다 고유 관점의 제안과 비평을 생성합니다.
   화면에는 항상 '데모' 표시가 함께 나옵니다.
   ========================================================= */
(function () {
  'use strict';

  /* presetId 별 제안서 */
  const PROPOSALS = {
    chatgpt: {
      title: '목표·비용·일정 한 장 기획안',
      text: '먼저 ‘{topic}’에서 내가 얻으려는 것을 한 문장으로 정리합니다. 그다음 이해관계자, 필요한 비용, 걸리는 시간을 한 장에 적어 누가 무엇을 부담하는지 분명히 합니다. 이 장을 기준으로 4주와 12주 두 단계의 목표를 나눕니다. 마지막으로 잘됐을 때와 안 됐을 때의 모습을 각각 한 줄씩 적어 두면 판단이 흔들리지 않습니다. 화려한 전략보다 모두가 같은 그림을 보게 만드는 것이 이 안의 핵심입니다.'
    },
    claude: {
      title: '전제 분리·반론 검토안',
      text: '이 주제의 결론은 대개 숨은 전제 위에 서 있습니다. 제안은 먼저 그 전제를 세 문장으로 분리해 적는 것입니다. 다음으로 가장 강한 반대 논리를 내 편처럼 정리하고, 각 반론에 답할 근거가 있는지 확인합니다. 답하지 못하는 반론은 계획의 조건으로 바꿔 명시합니다. 이 과정을 거치면 주장이 짧아지고, 읽는 사람이 바로 이해하는 제안서가 됩니다.'
    },
    gemini: {
      title: '3안 비교·가중치표',
      text: '선택지를 세 개로 나눠 비교하는 안을 제안합니다. 첫째는 가장 빠른 안, 둘째는 가장 안전한 안, 셋째는 가장 큰 안입니다. 각 안을 비용, 시간, 효과, 리스크 네 기준으로 점수화하고 내 상황에 맞는 가중치를 정합니다. 표로 만들면 감정적 선호와 실제 조건이 분리됩니다. 마지막으로 1위와 2위의 차이가 작다면 더 빨리 시작할 수 있는 안을 고릅니다.'
    },
    perplexity: {
      title: '근거 확인·사실 분리안',
      text: '결정 전에 확인해야 할 것은 의견이 아니라 사실입니다. 제안은 주제를 사실, 추정, 의견의 세 층으로 나누는 데서 시작합니다. 사실은 출처와 시점을 적고, 추정은 틀렸을 때의 영향을 함께 씁니다. 확인되지 않은 숫자는 미확인으로 표시하고 결정의 근거로 쓰지 않습니다. 이렇게 하면 나중에 문제가 생겨도 어디서 틀렸는지 바로 알 수 있습니다.'
    },
    grok: {
      title: '실패 시나리오 3종 점검안',
      text: '이 계획이 실패한다면 이유는 세 가지일 가능성이 큽니다. 첫째, 돈이 생각보다 빨리 바닥납니다. 둘째, 결정권자가 중간에 마음을 바꿉니다. 셋째, 처음 가정한 수요가 실제로 없습니다. 제안은 이 세 가지를 먼저 적고 각각의 조기 경보 지표를 정하는 것입니다. 불편한 질문을 먼저 던져 두면 나중에 변명할 일이 줄어듭니다. 지금은 시작보다 무엇이면 그만둘지를 정하는 게 더 중요합니다.'
    },
    openclaw: {
      title: '4주 최소 실행 자동화안',
      text: '계획을 문서로만 두지 않고 돌아가게 만드는 안입니다. 1주차에 반복되는 일을 하나 골라 목록으로 만들고, 2주차에 그중 시간이 가장 많이 드는 두 가지를 자동화합니다. 3주차에 자동화가 실제로 절약한 시간을 측정하고, 4주차에 사람이 꼭 해야 할 일만 남깁니다. 이렇게 하면 4주 뒤에는 말이 아니라 돌아가는 시스템과 숫자가 남습니다. 시작 비용이 가장 낮은 안입니다.'
    },
    kanana: {
      title: '생활 루틴 결합안',
      text: '이 결정은 책상 위 논리가 아니라 일주일의 생활 속에서 판가름 납니다. 제안은 평일 아침, 퇴근 후, 주말에 실제로 쓸 수 있는 시간을 먼저 적는 것입니다. 가족과 함께하는 시간, 통근 시간, 돈이 나가는 날짜를 달력에 표시하면 계획이 현실로 바뀝니다. 무리한 목표 대신 2주 동안 지킬 수 있는 작은 약속을 정합니다. 생활이 버티는 계획만 오래 갑니다.'
    },
    sakana: {
      title: '두 영역 융합 대안',
      text: '이 문제를 원래 방식으로만 풀 필요는 없습니다. 제안은 전혀 다른 두 영역의 성공 공식을 가져와 결합하는 것입니다. 예를 들어 구독 서비스의 작게 자주와 제조업의 품질 검사를 합치면, 작은 실험을 반복하되 매번 기준을 통과한 것만 남기는 방식이 됩니다. 기존 선택지에 없던 제3의 안을 만들고 2주 안에 작은 형태로 시험합니다. 틀려도 이상한 시도 하나로 끝나고, 맞으면 판이 바뀝니다.'
    },
    mistral: {
      title: '최소 데이터·규제 안전안',
      text: '이 결정에서 가장 먼저 지켜야 할 것은 개인정보와 민감한 자료입니다. 제안은 필요한 데이터를 최소한만 모으고, 외부 AI에 보내기 전에 이름·연락처·계약 정보를 지우는 절차를 먼저 정하는 것입니다. 그다음 이 결정이 개인정보 규정과 사내 보안 기준을 넘는지 한 장으로 점검합니다. 기술 선택은 그다음입니다. 안전한 범위 안에서만 실험하면 나중에 되돌릴 수 없는 사고를 피할 수 있습니다.'
    },
    muse: {
      title: '이야기·콘텐츠 관점안',
      text: '이 주제는 결국 사람에게 어떻게 말하느냐에서 성패가 갈립니다. 제안은 먼저 이 결정이 누구의 어떤 하루를 바꾸는지 한 문장으로 적는 것입니다. 그다음 그 사람이 이해할 비유와 사례를 골라 메시지를 만들고, 어디에서 어떻게 보여 줄지 채널을 정합니다. 좋은 계획도 설명되지 않으면 선택받지 못합니다. 마지막으로 발표 자료와 한 줄 소개를 먼저 만들어 두면 실행 속도가 붙습니다.'
    },
    custom: {
      title: '맞춤 관점 제안',
      text: '저는 {role}의 관점에서 이 문제를 봅니다. 먼저 ‘{topic}’에서 제 관점이 놓치기 쉬운 부분을 짚고, 거기에 맞는 실행안을 제시합니다. 다른 AI들이 다루지 않은 조건을 하나 골라 4주 안에 확인할 수 있는 형태로 만듭니다. 기대 효과와 함께 이 접근이 틀렸을 때의 신호도 적습니다. 제안의 목적은 새로운 관점을 더해 최종안의 빈틈을 줄이는 것입니다.'
    },
    llama: {
      title: '저비용·무종속 검증안',
      text: '먼저 돈을 쓰지 않고 확인할 수 있는 방법을 찾는 안입니다. 무료 공개 도구와 기존에 가진 자원으로 2주 동안 핵심 가정을 시험합니다. 유료 도구는 그 결과가 기준을 넘었을 때만 도입하고, 특정 업체에 묶이는 기능은 가능하면 피합니다. 비용표에는 돈뿐 아니라 내가 쓰는 시간도 함께 적습니다. 이렇게 하면 실패해도 잃는 것이 적고, 성공하면 같은 구조를 더 싸게 확장할 수 있습니다.'
    }
  };

  const PLUS = {
    chatgpt: '전체 그림과 이해관계자 정리가 좋다.',
    claude: '논리와 문장이 탄탄하다.',
    gemini: '선택지 비교가 구조적이다.',
    perplexity: '근거와 사실 구분이 분명하다.',
    grok: '실패 시나리오가 날카롭다.',
    openclaw: '바로 실행할 수 있다.',
    kanana: '생활 맥락이 현실적이다.',
    sakana: '새로운 대안이 나온다.',
    llama: '비용과 의존성이 낮다.',
    mistral: '개인정보와 규제 안전을 먼저 본다.',
    muse: '메시지와 이야기가 매력적이다.',
    custom: '새로운 관점을 더한다.'
  };

  const MINUS = {
    chatgpt: '구체적인 실행 숫자가 약하다.',
    claude: '결론이 신중해 속도가 느리다.',
    gemini: '가중치가 주관적일 수 있다.',
    perplexity: '확인 비용이 들고 결론이 늦다.',
    grok: '반대에 치우쳐 대안이 약하다.',
    openclaw: '큰 그림과 확장성이 약하다.',
    kanana: '규모 있는 판단에는 좁다.',
    sakana: '검증되지 않은 발상이 섞인다.',
    llama: '성능과 지원의 한계가 있다.',
    mistral: '속도가 느리고 비용이 늘 수 있다.',
    muse: '실행 지표와 비용이 약하다.',
    custom: '근거가 추상적일 수 있다.'
  };

  /* 각 안의 장점은 더 살리고 허점은 없애는 한 문장 보강안 (v1.2.4) */
  const FIX = {
    chatgpt: '4주 일정표에 담당자와 비용 숫자를 넣어 실행력을 보강',
    claude: '결론 뒤에 "바로 할 일 1개"를 붙여 느린 판단을 보완',
    gemini: '가중치를 내 상황에 맞게 한 번만 다시 정해 주관성을 줄임',
    perplexity: '확인할 사실을 3개로 줄여 결정을 늦추지 않게 함',
    grok: '실패 시나리오마다 "그럴 때 할 대안"을 짝지어 대안 부족을 보완',
    openclaw: '자동화 뒤에 큰 그림 목표 한 줄을 붙여 확장성 보완',
    kanana: '주말 2시간짜리 큰 단계를 따로 두어 규모 있는 판단도 가능하게 함',
    sakana: '새 발상마다 2주 안에 검증할 지표를 하나씩 붙임',
    llama: '성능이 필요한 부분만 유료로 올리는 기준을 미리 정함',
    mistral: '민감 정보를 지우는 절차를 1장 체크리스트로 만들어 속도를 보완',
    muse: '이야기마다 성공을 재는 숫자 하나를 추가',
    custom: '제안마다 근거 1개와 검증 방법 1개를 붙임'
  };

  const LENS = {
    chatgpt: '전체 균형과 실행 가능성을 기준으로 보면',
    claude: '논리적 완결성과 반론 검토를 기준으로 보면',
    gemini: '선택지 비교와 기준의 명확성을 보면',
    perplexity: '근거의 확인 가능성을 기준으로 보면',
    grok: '실패 가능성과 솔직한 리스크를 기준으로 보면',
    openclaw: '실제로 돌아가는지와 시간 절약을 기준으로 보면',
    kanana: '생활에서 지킬 수 있는지를 기준으로 보면',
    sakana: '새로운 조합이 가능한지를 기준으로 보면',
    llama: '비용과 의존성을 기준으로 보면',
    mistral: '개인정보와 규제 안전을 기준으로 보면',
    muse: '사람에게 어떻게 들리는지를 기준으로 보면',
    custom: '새로운 관점의 가치를 기준으로 보면'
  };

  const PREFS = {
    chatgpt: ['openclaw', 'chatgpt', 'claude'],
    claude: ['claude', 'mistral', 'chatgpt'],
    gemini: ['gemini', 'perplexity', 'chatgpt'],
    perplexity: ['perplexity', 'gemini', 'claude'],
    grok: ['grok', 'openclaw', 'llama'],
    openclaw: ['openclaw', 'chatgpt', 'llama'],
    kanana: ['kanana', 'openclaw', 'chatgpt'],
    sakana: ['sakana', 'gemini', 'claude'],
    llama: ['llama', 'openclaw', 'chatgpt'],
    mistral: ['mistral', 'claude', 'chatgpt'],
    muse: ['muse', 'sakana', 'openclaw'],
    custom: ['openclaw', 'chatgpt', 'claude']
  };

  const CONTRIB = {
    chatgpt: '목표·이해관계자·일정 정리',
    claude: '반대 논리와 문장 완결성 점검',
    gemini: '대안 3개의 기준별 비교표',
    perplexity: '사실·추정·의견 분리와 출처 확인',
    grok: '실패 시나리오 3종과 조기 경보 지표',
    openclaw: '반복 업무 자동화와 4주 최소 버전',
    kanana: '생활 루틴·가족·통근 시간 반영',
    sakana: '두 영역을 결합한 제3의 대안',
    llama: '비용·의존성 최소화',
    mistral: '개인정보 최소화와 규제 점검',
    muse: '메시지·스토리 구성',
    custom: '새로운 관점으로 빈틈 보완'
  };

  /* ---------- 데모용 실행 시안(HTML) 만들기 (v1.2.3) ---------- */
  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function parsePlan(result) {
    const lines = String(result || '').replace(/\r/g, '').split('\n');
    const items = [];
    const steps = [];
    let mode = '';
    lines.forEach(function (line) {
      const t = line.trim();
      if (/^\*\*핵심 구성\*\*/.test(t)) { mode = 'items'; return; }
      if (/^\*\*실행 단계\*\*/.test(t)) { mode = 'steps'; return; }
      if (/^\*\*/.test(t)) { mode = ''; return; }
      if (mode === 'items') {
        const m = t.match(/^\d+\.\s*(.+)$/);
        if (m) items.push(m[1].replace(/\*\*/g, ''));
      } else if (mode === 'steps') {
        const m = t.match(/^[-•]\s*(.+)$/);
        if (m) steps.push(m[1].replace(/\*\*/g, ''));
      }
    });
    const sum = String(result || '').match(/\*\*한\s*줄\s*요약\*\*\s*[:：]\s*(.+)/);
    return { items: items, steps: steps, summary: sum ? sum[1].replace(/\*\*/g, '').trim() : '' };
  }

  function buildPrototype(topic, winnerTitle, plan) {
    const title = String(topic || 'AI TALK 설계안');
    const sub = winnerTitle ? String(winnerTitle) : '통합 실행안';
    const summary = plan.summary || '여러 AI의 제안과 비평을 하나로 합친 실행안입니다.';
    const items = (plan.items && plan.items.length) ? plan.items.slice(0, 4) : [
      '기본 구조 — 가장 많은 추천을 받은 안을 뼈대로 사용',
      '보완 장치 — 다른 안의 장점을 합쳐 빈틈 보완',
      '검증 절차 — 4주 뒤 숫자로 계속·수정·중단 판단',
      '판단 기준 — 비용과 시간을 매주 확인'
    ];
    const steps = (plan.steps && plan.steps.length) ? plan.steps.slice(0, 5) : [
      '1주차: 목표를 한 문장으로 정리하고 성공 기준 합의',
      '2~3주차: 가장 싼 실험 실행과 기록',
      '4주차: 계속·수정·중단 판단',
      '5~12주: 장점을 합쳐 확장'
    ];

    const itemHtml = items.map(function (t, i) {
      return '<article class="card"><span class="num">' + (i + 1) + '</span><p>' + escHtml(t) + '</p></article>';
    }).join('');
    const stepHtml = steps.map(function (t) {
      return '<li><span class="dot"></span><span>' + escHtml(t) + '</span></li>';
    }).join('');

    return '<!DOCTYPE html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + escHtml(title) + ' · 실행 시안</title>\n' +
      '<style>\n' +
      ':root{--bg:#f4f5fa;--surface:#fff;--text:#161a27;--muted:#6b7288;--line:#e5e7f0;--accent:#6a5bff;--soft:#efedff;--ok:#0d9d6f}\n' +
      '*{box-sizing:border-box}\n' +
      'body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Pretendard","Noto Sans KR",sans-serif;background:var(--bg);color:var(--text);line-height:1.55;-webkit-font-smoothing:antialiased}\n' +
      '.wrap{max-width:720px;margin:0 auto;padding:18px 16px 40px}\n' +
      '.top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px}\n' +
      '.brand{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:800;color:var(--accent)}\n' +
      '.brand i{width:9px;height:9px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 4px var(--soft)}\n' +
      '.tag{font-size:10px;font-weight:800;letter-spacing:.06em;color:var(--muted);border:1px solid var(--line);border-radius:999px;padding:4px 9px;background:var(--surface)}\n' +
      'h1{font-size:23px;line-height:1.3;letter-spacing:-.03em;margin:6px 0 8px}\n' +
      '.lead{color:var(--muted);font-size:13px;margin:0 0 16px}\n' +
      '.hero{background:linear-gradient(150deg,#1b2140,#3a2a72);color:#fff;border-radius:20px;padding:18px;box-shadow:0 12px 30px rgba(58,42,114,.22)}\n' +
      '.hero b{display:block;font-size:11px;letter-spacing:.12em;opacity:.75;margin-bottom:6px}\n' +
      '.hero p{margin:0;font-size:14.5px;font-weight:650}\n' +
      'h2{font-size:13px;letter-spacing:.04em;color:var(--muted);margin:22px 0 10px;text-transform:uppercase}\n' +
      '.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}\n' +
      '.card{display:flex;gap:10px;background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:13px}\n' +
      '.card .num{flex:none;width:24px;height:24px;border-radius:8px;background:var(--soft);color:var(--accent);display:grid;place-items:center;font-size:11px;font-weight:850}\n' +
      '.card p{margin:0;font-size:12.5px;font-weight:600}\n' +
      'ol.steps{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px}\n' +
      'ol.steps li{display:flex;gap:10px;padding:9px 0;border-bottom:1px dashed var(--line);font-size:12.5px;align-items:flex-start}\n' +
      'ol.steps li:last-child{border-bottom:0}\n' +
      '.dot{flex:none;width:8px;height:8px;border-radius:50%;background:var(--accent);margin-top:6px}\n' +
      '.check{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:12px 14px;margin-top:8px}\n' +
      '.check label{display:flex;align-items:center;gap:9px;padding:7px 0;font-size:12.5px;cursor:pointer}\n' +
      '.check input{width:17px;height:17px;accent-color:var(--accent)}\n' +
      '.bar{height:6px;background:var(--soft);border-radius:99px;overflow:hidden;margin:8px 0 4px}\n' +
      '.bar i{display:block;height:100%;width:0;background:var(--accent);border-radius:99px;transition:width .2s}\n' +
      '.meta{font-size:11px;color:var(--muted);text-align:right}\n' +
      'footer{margin-top:26px;text-align:center;font-size:10.5px;color:var(--muted)}\n' +
      '.jsok{display:none;margin-top:12px;font-size:11px;color:var(--ok);font-weight:800;text-align:center}\n' +
      '@media(max-width:520px){.grid{grid-template-columns:1fr}h1{font-size:20px}}\n' +
      '</style>\n</head>\n<body>\n<div class="wrap">\n' +
      '<div class="top"><span class="brand"><i></i>AI TALK</span><span class="tag">DEMO PROTOTYPE</span></div>\n' +
      '<h1>' + escHtml(title) + '</h1>\n' +
      '<p class="lead">' + escHtml(sub) + '</p>\n' +
      '<div class="hero"><b>한 줄 요약</b><p>' + escHtml(summary) + '</p></div>\n' +
      '<h2>핵심 구성</h2>\n<div class="grid">' + itemHtml + '</div>\n' +
      '<h2>실행 단계</h2>\n<ol class="steps">' + stepHtml + '</ol>\n' +
      '<h2>오늘의 체크리스트</h2>\n<div class="check">' +
      '<label><input type="checkbox" class="ck">목표를 한 문장으로 정리했다</label>' +
      '<label><input type="checkbox" class="ck">성공·실패 기준을 숫자로 합의했다</label>' +
      '<label><input type="checkbox" class="ck">가장 싼 실험을 정했다</label>' +
      '<label><input type="checkbox" class="ck">4주 뒤 판단할 날짜를 달력에 넣었다</label>' +
      '<div class="bar"><i id="bar"></i></div><div class="meta" id="meta">0 / 4 완료</div></div>\n' +
      '<div class="jsok" id="jsok">✓ 스크립트가 실행되었습니다 (sandbox allow-scripts)</div>\n' +
      '<footer>AI TALK 데모 시안 · 실제 서비스가 아닙니다</footer>\n' +
      '</div>\n<script>\n' +
      '(function(){var cks=[].slice.call(document.querySelectorAll(".ck"));var bar=document.getElementById("bar");var meta=document.getElementById("meta");function upd(){var n=cks.filter(function(c){return c.checked}).length;bar.style.width=(n/cks.length*100)+"%";meta.textContent=n+" / "+cks.length+" 완료";}cks.forEach(function(c){c.addEventListener("change",upd)});upd();document.getElementById("jsok").style.display="block";})();\n' +
      '</script>\n</body>\n</html>';
  }

  function fill(text, topic, speaker) {
    const role = (speaker && speaker.role) || '참여자';
    const name = (speaker && speaker.name) || 'AI';
    return String(text)
      .split('{topic}').join(topic)
      .split('{role}').join(role)
      .split('{name}').join(name);
  }

  function pickFor(presetId, proposals) {
    const order = PREFS[presetId] || PREFS.custom || [];
    for (let i = 0; i < order.length; i++) {
      const hit = proposals.find(function (p) { return p.presetId === order[i]; });
      if (hit) return hit;
    }
    return proposals[0];
  }

  function aggregateLeader(proposals) {
    let best = proposals[0];
    let bestScore = -1;
    proposals.forEach(function (cand) {
      let score = 0;
      (proposals || []).forEach(function (speaker) {
        const order = PREFS[speaker.presetId] || PREFS.custom || [];
        const idx = order.indexOf(cand.presetId);
        if (idx === 0) score += 3;
        else if (idx === 1) score += 2;
        else if (idx === 2) score += 1;
      });
      if (score > bestScore) { bestScore = score; best = cand; }
    });
    return best;
  }

  function proposalVoteText(votes, label) {
    return (votes[label] || 0) + '표';
  }

  /* =========================================================
     v1.2.5 — 역설계 · 벤치마킹 · 오마주 데모 대본
     ========================================================= */
  const RE_ANALYSIS = {
    chatgpt: {
      title: '정보 구조 · 기능 지도 분석',
      text: '먼저 ‘{target}’을 화면 지도로 그립니다. 첫 화면에서 눈이 머무는 곳, 핵심 작업을 시작하는 버튼, 결과를 확인하는 화면을 세 구간으로 나누면 이 앱이 무엇을 가장 중요하게 여기는지 드러납니다. 기능은 반복 사용하는 핵심 기능, 가끔 쓰는 보조 기능, 설정에 숨어 있는 기능으로 나눠 봅니다. 이 앱의 장점은 그 세 구간이 한 흐름으로 이어진다는 점이고, 약점은 보조 기능이 화면 깊숙이 들어가 처음 쓰는 사람이 발견하기 어렵다는 점입니다. 오마주 포인트는 첫 화면의 세 구간 구조를 그대로 가져오되, 보조 기능을 첫 화면에서 한 번 더 노출하는 것입니다. {direction} 방향을 넣으면 그 구조 위에 내 목적이 얹힙니다.'
    },
    claude: {
      title: '문구 · 논리 흐름 분석',
      text: '이 앱은 기능보다 문장의 순서로 사용자를 설득합니다. 첫 화면의 제목, 버튼 이름, 결과 화면의 안내 문구가 같은 말투로 이어지는지 확인하면 그 설계 의도가 보입니다. ‘{target}’의 강점은 사용자가 다음에 무엇을 해야 하는지 문장이 먼저 알려 준다는 점이고, 단점은 설정·오류 화면에서 안내가 줄어들어 갑자기 막힌다는 점입니다. 오마주할 때는 결론을 먼저 쓰고 이유를 뒤에 붙이는 문장 순서를 가져오되, 오류·빈 화면에도 같은 말투의 안내를 넣어야 합니다. {direction}을 문장으로 한 번 더 다듬으면 내 앱의 성격이 분명해집니다. 없는 정보를 추측해 채우지 않고, 확인이 필요한 부분은 확인 필요로 남깁니다.'
    },
    gemini: {
      title: '기준별 비교 · 차별점 분석',
      text: '‘{target}’과 {compare}을 같은 기준으로 놓고 비교합니다. 기준은 첫 화면에서 목적을 찾는 속도, 한 작업을 끝내는 단계 수, 되돌리기와 저장의 명확성, 모바일 한 손 조작 가능성입니다. 이 앱은 앞의 두 기준에서 강하고, 되돌리기와 저장 안내에서는 비교 대상보다 약한 모습을 보입니다. 장점은 기준이 흔들리지 않는 일관된 화면 구성이고, 단점은 기능이 늘어날수록 그 구성이 빽빽해진다는 것입니다. 오마주는 이 네 기준을 내 앱의 화면 검사표로 그대로 쓰는 것으로 충분합니다. {direction}을 기준표에 한 줄 더하면 무엇을 우선할지 결정하기 쉬워집니다.'
    },
    perplexity: {
      title: '사실 · 추정 분리 분석',
      text: '분석을 시작하기 전에 확인된 사실과 추정을 나눕니다. 화면에 보이는 구조와 문구는 확인된 사실이고, 서버 구성·수익 구조·내부 알고리즘은 확인되지 않은 추정입니다. ‘{target}’에서 확실한 것은 화면 흐름과 버튼 배치이고, 알 수 없는 것은 데이터 저장 위치와 통신 방식입니다. 첨부된 코드나 매니페스트가 있으면 그 부분이 사실로 바뀝니다. 오마주할 때는 확인된 구조만 따라가고, 추정으로 만든 기능은 내 앱의 선택으로 분명히 밝히는 것이 안전합니다. {direction}도 확인 가능한 범위와 상상의 범위로 나눠 적으면 나중에 흔들리지 않습니다.'
    },
    grok: {
      title: '실패 지점 · 약점 분석',
      text: '이 앱이 사용자를 잃는 순간을 먼저 찾습니다. 첫 실행에서 할 일이 분명하지 않을 때, 두 번째 방문에서 이전 상태가 사라졌을 때, 오류가 났는데 원인을 알 수 없을 때입니다. ‘{target}’의 강점은 첫 화면의 밀도가 높아 빠르게 뭔가 할 수 있다는 점이고, 약점은 그 밀도가 처음 쓰는 사람에게는 부담이 된다는 점입니다. 오마주에서는 첫 화면 밀도를 그대로 가져오되, 처음 한 번만 보이는 세 줄 안내를 붙여 그 부담을 없앱니다. {direction}을 넣을 때도 기능을 더하는 대신 빠지는 길을 먼저 정해야 합니다. 지금 단계에서 중요한 것은 무엇을 만들지보다 무엇을 만들지 않을지입니다.'
    },
    openclaw: {
      title: '실행 구조 · 자동화 분석',
      text: '‘{target}’을 실제로 돌아가는 구조로 뜯어봅니다. 화면이 하나의 상태를 바꾸고, 그 상태가 목록·카운터·저장에 동시에 반영되는지가 핵심입니다. 이 앱의 강점은 입력에서 결과까지 되돌아오는 흐름이 짧다는 점이고, 약점은 반복 작업을 자동화할 여지가 화면에 드러나지 않는다는 점입니다. 오마주에서는 상태를 한 곳에 모으는 구조를 그대로 가져오고, 반복 입력을 한 번에 처리하는 버튼을 더합니다. {direction} 중 반복되는 일이 있다면 그것부터 자동화 대상으로 정합니다. 4주 안에 돌아가는 최소 버전을 먼저 만들고, 나머지는 그 위에 얹습니다.'
    },
    kanana: {
      title: '한국 생활 맥락 분석',
      text: '이 앱은 책상 위가 아니라 하루의 틈에서 쓰입니다. 아침에 한 번, 이동 중에 한 번, 잠들기 전에 한 번 같은 식으로 사용 시간을 그려 보면 화면이 왜 이렇게 생겼는지 이해됩니다. ‘{target}’의 장점은 한 손으로 짧게 끝낼 수 있는 화면이고, 약점은 한국어 입력·결제·알림 같은 생활 도구와 이어지는 부분이 화면에 잘 보이지 않는다는 점입니다. 오마주에서는 짧은 입력 구조를 살리고, 가족·일정·알림과 이어지는 지점을 한 줄로 보여 줍니다. {direction}에 생활 조건을 넣으면 계획이 오래 갑니다. 무리한 목표보다 2주 동안 지킬 수 있는 작은 약속이 낫습니다.'
    },
    sakana: {
      title: '두 영역 융합 분석',
      text: '이 앱의 구조를 다른 영역의 성공 공식과 붙여 봅니다. 예를 들어 ‘{target}’의 목록 구조에 메모 앱의 빠른 붙여넣기와 가계부의 월별 요약을 합치면, 한 화면에서 기록과 확인이 같이 됩니다. 이 앱의 장점은 한 화면에 결정에 필요한 정보가 모여 있다는 점이고, 약점은 그 정보를 오래 쌓아 보는 관점이 없다는 점입니다. 오마주에서는 한 화면 구성을 살리고, 시간이 쌓이면 보이는 요약 화면을 더합니다. 새 조합은 작게 시험해야 하므로 2주 안에 확인할 지표를 하나 붙입니다. {direction}을 그 조합의 중심에 두면 내 앱만의 색이 생깁니다.'
    },
    llama: {
      title: '비용 · 의존성 분석',
      text: '‘{target}’을 유료 구독 없이 따라 만들 수 있는 범위부터 봅니다. 화면 구성과 저장은 기기 안에서 끝낼 수 있고, 서버·계정·동기화는 비용과 의존성이 생기는 지점입니다. 이 앱의 장점은 핵심 기능이 단순해 직접 만드는 비용이 낮다는 점이고, 약점은 그 단순함이 여러 기기 사용에서 불편으로 바뀐다는 점입니다. 오마주에서는 기기 안 저장으로 먼저 완성하고, 동기화는 나중에 붙일 수 있게 분리합니다. {direction} 중 서버가 꼭 필요한 기능은 뒤로 미루고, 없이 되는 형태를 먼저 찾습니다. 실패해도 잃는 것이 적은 구조가 오래 갑니다.'
    },
    mistral: {
      title: '개인정보 · 권한 분석',
      text: '이 앱이 어떤 정보를 만지고 어디로 보내는지부터 확인합니다. 화면에서 요구하는 입력, 요청하는 권한, 외부로 나가는 통신이 세 가지입니다. ‘{target}’의 장점은 필요한 입력이 적다는 점이고, 약점은 권한·통신 내역이 사용자 화면에 잘 드러나지 않는다는 점입니다. 오마주에서는 입력을 최소로 유지하고, 내 데이터가 어디에 있는지 보여 주는 화면을 하나 넣습니다. 첨부된 매니페스트의 권한 목록을 그대로 검사표로 쓰면 빠뜨릴 일이 줄어듭니다. {direction}을 넣을 때도 민감 정보를 지우는 절차를 먼저 정합니다.'
    },
    muse: {
      title: '이름 · 메시지 분석',
      text: '이 앱은 결국 이름과 한 줄 소개로 기억됩니다. ‘{target}’의 이름이 무엇을 약속하는지, 첫 화면의 제목이 그 약속을 지키는지 봅니다. 장점은 한 문장으로 설명되는 분명한 정체성이고, 약점은 그 문장이 기능이 늘어날수록 흐려진다는 점입니다. 오마주에서는 정체성 문장을 먼저 정하고 화면의 모든 문구를 그 문장에 맞춥니다. 이름·로고·색은 새로 만들되, 약속하는 바는 오마주 대상보다 좁고 선명하게 잡습니다. {direction}을 한 줄 소개로 바꿔 보면 내 앱이 무엇인지 바로 드러납니다.'
    },
    custom: {
      title: '맞춤 관점 분석',
      text: '저는 {role}의 관점에서 ‘{target}’을 봅니다. 이 관점에서 중요한 것은 화면보다 그 뒤의 판단 기준이고, 그 기준이 사용자에게 설명되는 방식입니다. 이 앱의 장점은 판단에 필요한 정보가 한 화면에 모여 있다는 점이고, 약점은 그 정보가 왜 필요한지 설명이 짧다는 점입니다. 오마주에서는 정보 배치를 살리고, 각 정보 옆에 한 줄 이유를 붙입니다. {direction}을 이 관점의 언어로 다시 적으면 최종 설계가 흔들리지 않습니다.'
    }
  };

  const RE_PLUS = {
    chatgpt: '구조를 세 구간으로 나눠 전체 그림이 분명하다.',
    claude: '문장 순서와 일관성 분석이 탄탄하다.',
    gemini: '비교 기준이 명확해 판단이 쉽다.',
    perplexity: '사실과 추정을 나눠 과장이 없다.',
    grok: '약점과 이탈 지점을 정확히 짚는다.',
    openclaw: '실제로 돌아가는 구조로 설명한다.',
    kanana: '생활 맥락이 현실적이다.',
    sakana: '기존에 없던 조합을 제안한다.',
    llama: '비용과 의존성이 낮다.',
    mistral: '개인정보와 권한을 먼저 본다.',
    muse: '정체성과 메시지가 선명하다.',
    custom: '새로운 관점을 더한다.'
  };
  const RE_MINUS = {
    chatgpt: '오마주 이후의 차별점이 약하다.',
    claude: '분석이 신중해 실행안이 늦다.',
    gemini: '기준 가중치가 주관적일 수 있다.',
    perplexity: '확인 비용이 들어 결론이 늦다.',
    grok: '비판에 치우쳐 대안이 적다.',
    openclaw: '사용자 경험·브랜딩 관점이 약하다.',
    kanana: '규모 있는 판단에는 좁다.',
    sakana: '검증되지 않은 발상이 섞인다.',
    llama: '완성도·성능의 한계가 있다.',
    mistral: '보안 절차가 늘어 첫 버전이 느리다.',
    muse: '기능·비용 지표가 약하다.',
    custom: '근거가 추상적일 수 있다.'
  };
  const RE_FIX = {
    chatgpt: '내 앱에만 있는 기능 1개를 첫 화면에 고정 배치',
    claude: '설계 맨 앞에 "내 앱이 아닌 것" 한 줄을 넣어 차별점을 고정',
    gemini: '가중치를 내 상황 기준 1개로 줄여 비교를 단순화',
    perplexity: '확인할 사실을 3개로 제한해 결정을 늦추지 않게 함',
    grok: '약점마다 그것을 없애는 장치를 짝지어 대안 부족 보완',
    openclaw: '화면 흐름 1개를 골라 4주 최소 버전으로 먼저 완성',
    kanana: '주말 2시간짜리 큰 단계를 따로 두어 규모 있는 판단도 가능하게 함',
    sakana: '새 조합마다 2주 안에 검증할 지표를 하나 붙임',
    llama: '기기 안 저장으로 먼저 완성하고 동기화는 나중에 붙임',
    mistral: '권한 최소화 체크리스트 1장을 만들어 첫 버전 속도를 보완',
    muse: '정체성 문장을 성공 지표 1개와 연결',
    custom: '분석마다 근거 1개와 검증 방법 1개를 붙임'
  };
  const RE_LENS = {
    chatgpt: '전체 구조와 실행 가능성을 기준으로 보면',
    claude: '설계 의도와 문장의 일관성을 기준으로 보면',
    gemini: '기준별 비교의 명확성을 보면',
    perplexity: '근거의 확인 가능성을 기준으로 보면',
    grok: '실패 지점과 솔직한 약점을 기준으로 보면',
    openclaw: '실제로 돌아가는지를 기준으로 보면',
    kanana: '생활에서 지킬 수 있는지를 기준으로 보면',
    sakana: '새로운 조합의 가치를 기준으로 보면',
    llama: '비용과 의존성을 기준으로 보면',
    mistral: '개인정보와 권한 안전을 기준으로 보면',
    muse: '이름과 메시지의 선명함을 기준으로 보면',
    custom: '새 관점의 가치를 기준으로 보면'
  };
  const RE_CONTRIB = {
    chatgpt: '세 구간 구조와 화면 지도',
    claude: '문장 순서와 오류 안내 톤',
    gemini: '기준별 비교표와 차별점',
    perplexity: '사실·추정 분리와 확인 항목',
    grok: '이탈 지점과 약점 제거 장치',
    openclaw: '상태 관리와 4주 최소 버전',
    kanana: '생활 시간대와 알림 연결',
    sakana: '두 영역을 합친 새 화면',
    llama: '기기 안 저장과 비용 절감',
    mistral: '권한 최소화와 데이터 위치 표시',
    muse: '이름·한 줄 소개와 색',
    custom: '새 관점의 점검 항목'
  };

  function reFill(text, topic, speaker, opts) {
    const o = opts || {};
    return fill(text, topic, speaker)
      .split('{target}').join(o.target || topic)
      .split('{direction}').join(o.direction || '내 앱 방향')
      .split('{compare}').join(o.compare || '비교 대상');
  }

  function buildReversePrototype(topic, target, direction) {
    const t = String(target || topic || '오마주 앱');
    const d = String(direction || '이 앱의 장점은 살리고, 단점은 없애고, 나에게 필요한 기능을 더합니다.');
    return '<!DOCTYPE html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + escHtml(t) + ' 오마주 시안</title>\n' +
      '<style>\n' +
      ':root{--bg:#f5f6fb;--sf:#fff;--tx:#15192a;--mu:#6b7288;--ln:#e4e7f1;--ac:#6a5bff;--soft:#efedff;--ok:#0d9d6f}\n' +
      '*{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;background:var(--bg);color:var(--tx);line-height:1.55}\n' +
      '.wrap{max-width:460px;margin:0 auto;padding:16px 14px 34px}\n' +
      '.top{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}\n' +
      '.brand{font-size:12px;font-weight:850;color:var(--ac);display:flex;align-items:center;gap:7px}\n' +
      '.brand i{width:9px;height:9px;border-radius:50%;background:var(--ac);box-shadow:0 0 0 4px var(--soft)}\n' +
      '.tag{font-size:9.5px;font-weight:800;color:var(--mu);border:1px solid var(--ln);background:var(--sf);border-radius:999px;padding:3px 8px}\n' +
      'h1{font-size:21px;margin:4px 0 6px;letter-spacing:-.03em}\n' +
      '.lead{font-size:12.5px;color:var(--mu);margin:0 0 14px}\n' +
      '.hero{background:linear-gradient(150deg,#1b2140,#3a2a72);color:#fff;border-radius:18px;padding:16px;margin-bottom:14px}\n' +
      '.hero b{display:block;font-size:10px;letter-spacing:.12em;opacity:.75;margin-bottom:5px}\n' +
      '.hero p{margin:0;font-size:14px;font-weight:650}\n' +
      '.tabs{display:flex;gap:5px;margin-bottom:12px}\n' +
      '.tabs button{flex:1;border:1px solid var(--ln);background:var(--sf);color:var(--mu);border-radius:10px;padding:8px 4px;font-size:11.5px;font-weight:750;font-family:inherit}\n' +
      '.tabs button.on{background:var(--ac);border-color:var(--ac);color:#fff}\n' +
      '.pane{display:none}.pane.on{display:block}\n' +
      '.card{background:var(--sf);border:1px solid var(--ln);border-radius:14px;padding:12px;margin-bottom:8px}\n' +
      '.card h3{margin:0 0 4px;font-size:12.5px;letter-spacing:-.02em}\n' +
      '.card p{margin:0;font-size:11.5px;color:var(--mu)}\n' +
      '.row{display:flex;gap:6px;margin-bottom:10px}\n' +
      '.row input{flex:1;min-width:0;border:1px solid var(--ln);border-radius:11px;padding:10px 11px;font:inherit;font-size:13px;background:var(--sf)}\n' +
      '.row button{flex:none;border:0;background:var(--ac);color:#fff;border-radius:11px;padding:0 14px;font:inherit;font-size:13px;font-weight:800}\n' +
      'ul.list{list-style:none;margin:0;padding:0}\n' +
      'ul.list li{display:flex;align-items:center;gap:9px;background:var(--sf);border:1px solid var(--ln);border-radius:12px;padding:10px 11px;margin-bottom:6px;font-size:12.5px}\n' +
      'ul.list li.done span.t{color:var(--mu);text-decoration:line-through}\n' +
      'ul.list li input{width:17px;height:17px;accent-color:var(--ac)}\n' +
      'ul.list li span.t{flex:1;min-width:0}\n' +
      'ul.list li button{border:0;background:none;color:var(--mu);font-size:14px}\n' +
      '.count{font-size:11px;color:var(--mu);text-align:right;margin:2px 2px 10px}\n' +
      '.empty{font-size:11.5px;color:var(--mu);text-align:center;padding:16px 8px;border:1px dashed var(--ln);border-radius:12px}\n' +
      'footer{margin-top:18px;text-align:center;font-size:10px;color:var(--mu)}\n' +
      '</style>\n</head>\n<body>\n<div class="wrap">\n' +
      '<div class="top"><span class="brand"><i></i>AI TALK · OMAJU</span><span class="tag">DEMO</span></div>\n' +
      '<h1>' + escHtml(t) + ' 오마주</h1>\n' +
      '<p class="lead">' + escHtml(clipText(d, 90)) + '</p>\n' +
      '<div class="hero"><b>내 앱의 약속</b><p>' + escHtml(clipText(d, 150)) + '</p></div>\n' +
      '<div class="tabs" id="tabs">' +
        '<button class="on" data-t="keep">살린 장점</button>' +
        '<button data-t="add">더한 것</button>' +
        '<button data-t="plan">실행 계획</button>' +
      '</div>\n' +
      '<div class="pane on" data-p="keep">' +
        '<div class="card"><h3>한 화면 · 세 구간 구조</h3><p>첫 화면에서 목적을 찾고, 한 번 누르고, 결과를 바로 확인하는 흐름을 그대로 가져왔습니다.</p></div>' +
        '<div class="card"><h3>목록 중심 정보 배치</h3><p>결정에 필요한 정보를 카드 한 줄씩 모아 보여 줍니다.</p></div>' +
        '<div class="card"><h3>짧은 문장의 안내</h3><p>다음에 무엇을 할지 화면이 먼저 말해 줍니다.</p></div>' +
      '</div>\n' +
      '<div class="pane" data-p="add">' +
        '<div class="row"><input id="in" placeholder="내가 더하고 싶은 기능" maxlength="40"><button id="add" type="button">추가</button></div>' +
        '<ul class="list" id="list"></ul>' +
        '<div class="count" id="count">0개</div>\n' +
        '<div class="empty" id="empty">아직 더한 기능이 없습니다. 위에 적고 추가를 눌러 보세요.</div>\n' +
      '</div>\n' +
      '<div class="pane" data-p="plan">' +
        '<div class="card"><h3>1주차</h3><p>살릴 구조 3개를 한 화면에 배치하고 문구를 정합니다.</p></div>' +
        '<div class="card"><h3>2~3주차</h3><p>더한 기능 중 하나를 실제로 동작하게 만들고 지표를 기록합니다.</p></div>' +
        '<div class="card"><h3>4주차</h3><p>숫자를 보고 계속·수정·중단을 결정합니다.</p></div>' +
      '</div>\n' +
      '<footer>AI TALK 데모 오마주 시안 · 실제 서비스가 아닙니다</footer>\n' +
      '</div>\n<script>\n' +
      '(function(){var tabs=document.getElementById("tabs");tabs.addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;' +
      '[].forEach.call(tabs.querySelectorAll("button"),function(x){x.classList.toggle("on",x===b)});' +
      '[].forEach.call(document.querySelectorAll(".pane"),function(p){p.classList.toggle("on",p.getAttribute("data-p")===b.getAttribute("data-t"))});});' +
      'var list=document.getElementById("list"),inp=document.getElementById("in"),empty=document.getElementById("empty"),cnt=document.getElementById("count");var items=[];' +
      'function render(){list.innerHTML="";items.forEach(function(it,i){var li=document.createElement("li");if(it.done)li.className="done";' +
      'var cb=document.createElement("input");cb.type="checkbox";cb.checked=it.done;cb.addEventListener("change",function(){it.done=!it.done;render();});' +
      'var sp=document.createElement("span");sp.className="t";sp.textContent=it.text;' +
      'var del=document.createElement("button");del.type="button";del.textContent="×";del.addEventListener("click",function(){items.splice(i,1);render();});' +
      'li.appendChild(cb);li.appendChild(sp);li.appendChild(del);list.appendChild(li);});empty.style.display=items.length?"none":"block";cnt.textContent=items.length+"개";}' +
      'function add(){var v=(inp.value||"").trim();if(!v)return;items.push({text:v,done:false});inp.value="";render();}' +
      'document.getElementById("add").addEventListener("click",add);inp.addEventListener("keydown",function(e){if(e.key==="Enter")add();});render();})();\n' +
      '</script>\n</body>\n</html>';
  }

  function clipText(s, n) {
    const t = String(s || '').replace(/\s+/g, ' ').trim();
    return t.length > n ? t.slice(0, n) + '…' : t;
  }

  /* =========================================================
     v1.2.5 — 4단계 코드 설계 · 전원 검증 · 완성 데모
     ========================================================= */
  function demoCodeDraft(topic, target, design, which) {
    const t = String(target || topic || '이 앱');
    if (which === 'openclaw') {
      return {
        text: '설계 초안(OpenClaw · 실행 구조 담당)\n' +
          '1) 구조: 상태를 한 곳(S)에 모으고 화면은 S를 그리기만 하게 했습니다. 목록·카운터·저장이 같은 값을 보므로 어긋나지 않습니다.\n' +
          '2) 화면: 상단 요약 → 입력 줄 → 목록 → 하단 실행 막대의 네 구간, 360px 한 화면 기준.\n' +
          '3) 기능: 추가(type="button"), 완료 토글, 삭제, 남은 개수 계산, 빈 화면 안내.\n' +
          '4) 예외: 빈 입력은 무시, 긴 제목은 2줄에서 자름, 삭제 후에도 카운터 재계산.\n' +
          '5) 실행: 외부 라이브러리 없이 단일 HTML, 첫 화면에서 바로 조작 가능.',
        html: buildCompletedApp(t, design, { which: 'openclaw' })
      };
    }
    return {
      text: '설계 초안(Claude · 전체 구조 담당)\n' +
        '1) 목표: 「' + clipText(design, 60) + '」를 한 화면에서 끝내는 앱.\n' +
        '2) 정보 구조: 요약(무엇을 하는 앱인지) → 입력(한 줄) → 목록(카드) → 판단(남은 일·다음 행동). 문장은 다음 행동을 먼저 말하고 이유를 뒤에 붙입니다.\n' +
        '3) 기능 명세: 항목 추가·완료·삭제, 남은 개수, 빈 화면 안내, 오류 안내 문구.\n' +
        '4) 화면 규칙: 한 손 조작, 버튼 높이 44px 이상, 표는 가로 스크롤.\n' +
        '5) 다음 단계: 이 초안을 검증받아 완성 코드로 확정.',
      html: buildCompletedApp(t, design, { which: 'claude' })
    };
  }

  /* 참여 AI별 검증 관문 */
  function demoCodeReview(topic, design, speaker, designs) {
    const pid = (speaker && speaker.presetId) || 'custom';
    const name = (speaker && speaker.name) || 'AI';
    const claudeHtml = (designs[0] && designs[0].html) || '';
    const openHtml = (designs[1] && designs[1].html) || '';
    const share = {
      chatgpt: ['설계 의도(한 화면에서 끝내기, 다음 행동 안내)가 초안에 그대로 들어가 있습니다.', '설계에 있던 "빈 화면 안내"가 Claude 초안에는 문구만 있고 동작이 없습니다.', '삭제 버튼에 확인 절차가 없어 실수로 지울 수 있습니다.', '요약과 목록의 간격이 좁아 360px에서 답답합니다.', '빈 화면 안내 동작과 삭제 확인만 보완하면 설계와 일치합니다.'],
      claude: ['문장 순서(행동 먼저, 이유 뒤)와 오류 안내 톤이 설계와 일치합니다.', 'OpenClaw 초안에는 오류 문구가 아예 없어 같은 상황에서 말투가 달라집니다.', '버튼 이름이 두 초안에서 다릅니다(추가/넣기) — 하나로 통일해야 합니다.', '완료 토글의 취소선이 색 대비가 낮아 잘 안 보입니다.', '문구 통일과 오류 안내 한 줄을 넣으면 두 초안이 같은 앱이 됩니다.'],
      gemini: ['두 초안 모두 네 구간 구조를 지켰고, 설계의 핵심 화면이 그대로 구현됐습니다.', 'OpenClaw 초안에는 "남은 개수"가 있지만 Claude 초안에는 없습니다.', '필터·정렬은 설계에 없어 넣지 않은 것이 맞습니다.', '목록이 길어질 때 스크롤 영역이 화면 전체라 하단 버튼이 가려질 수 있습니다.', 'Claude 초안에 남은 개수를 더하고, 목록만 스크롤되게 하면 균형이 맞습니다.'],
      perplexity: ['설계에 적힌 기능 5개 중 4개는 두 초안에서 확인됩니다.', '확인되지 않은 것은 "저장"입니다. 새로고침하면 사라지는지 설계에 명시가 없습니다.', '두 초안 모두 localStorage를 쓰지 않아 설계의 저장 약속과 다릅니다.', '첫 화면에서 무엇을 하는 앱인지 문구가 한 줄 더 필요합니다.', '저장을 넣거나 "저장 없음"을 설계에 명시해야 약속과 코드가 맞습니다.'],
      grok: ['사용자가 첫 화면에서 뭘 해야 할지는 분명합니다. 여기까지는 좋습니다.', '실패 지점은 빈 입력·긴 입력·연타입니다. OpenClaw는 막았고 Claude는 일부만 막았습니다.', '연타로 같은 항목이 여러 개 들어가는 문제가 Claude 초안에 남아 있습니다.', '모바일에서 하단 버튼이 목록에 가려지는 순간 사용자는 앱이 멈춘 줄 압니다.', '연타 방지와 하단 고정 여백만 넣으면 실제로 쓸 만해집니다.'],
      openclaw: ['상태를 한 곳에서 관리하는 구조가 두 초안 모두에 있습니다.', 'Claude 초안은 추가할 때마다 목록을 통째로 다시 그려 입력 중 포커스가 풀립니다.', '완료 토글 후 남은 개수 재계산이 Claude 초안에서 빠져 있습니다.', '삭제 시 이벤트가 중복 등록될 여지가 있습니다.', '렌더를 한 함수로 모으고 카운터를 같은 곳에서 계산하면 해결됩니다.'],
      kanana: ['짧게 쓰고 바로 닫는 흐름은 설계와 맞습니다.', '한국어 입력에서 조합 중 Enter가 들어가면 빈 항목이 생길 수 있습니다.', '알림·일정과 이어지는 부분은 두 초안 모두 없습니다.', '글자 크기가 작아 이동 중 보기 어렵습니다.', '조합 중 입력 처리와 글자 크기 한 단계 상향을 권합니다.'],
      sakana: ['한 화면 구성은 살아 있습니다. 다만 설계의 "요약"이 두 초안 모두 단순 숫자입니다.', '시간이 쌓였을 때 보이는 관점이 빠져 있습니다.', '두 초안의 장점(Claude의 문구, OpenClaw의 상태 관리)을 합치면 더 좋습니다.', '색·간격이 기본값이라 내 앱만의 인상이 약합니다.', '주간 요약 카드 한 줄과 강조색 하나를 더하면 차별점이 생깁니다.'],
      llama: ['외부 라이브러리 없이 단일 HTML이라는 조건을 두 초안 모두 지켰습니다.', 'Claude 초안은 폰트·색을 CSS 변수로 두지 않아 수정이 번거롭습니다.', '이미지·아이콘 파일 의존이 없어 배포가 단순합니다.', 'JS가 한 덩어리라 나중에 기능을 더할 때 읽기 어렵습니다.', 'CSS 변수와 함수 분리만 해 두면 유지비가 크게 줄어듭니다.'],
      mistral: ['입력받는 정보가 항목 텍스트 하나뿐이라 설계의 최소 수집 원칙과 맞습니다.', '두 초안 모두 localStorage에 저장하지 않아 개인정보 위험은 낮습니다.', '다만 설계의 "저장" 약속과는 어긋납니다 — 저장 시 위치·삭제 방법 안내가 필요합니다.', '외부 통신이 전혀 없어 유출 위험이 없습니다.', '저장을 넣는다면 "이 기기에만 저장됨" 한 줄을 화면에 표시해야 합니다.'],
      muse: ['첫 화면 문구가 행동을 먼저 말하는 점이 설계와 잘 맞습니다.', '앱 이름과 약속 문장이 두 초안에 없어 정체성이 약합니다.', '완료했을 때의 성취감을 주는 표현이 부족합니다.', '색이 기본 보라 하나라 기억에 남지 않습니다.', '이름·한 줄 소개·완료 축하 문구를 넣으면 같은 기능도 다르게 느껴집니다.'],
      custom: ['설계의 핵심 흐름은 초안에 구현되어 있습니다.', '설계에 있던 예외 처리 두 가지가 빠져 있습니다.', '두 초안의 동작이 미세하게 달라 어느 쪽이 맞는지 설계만으로는 판단이 어렵습니다.', '화면 밀도가 높아 처음 쓰는 사람에게는 부담입니다.', '예외 처리와 동작 통일을 먼저 하고, 안내를 한 줄 더하면 좋습니다.']
    }[pid] || null;
    if (!share) return '설계와 초안을 대조했습니다. 핵심 기능은 구현되어 있고, 예외 처리와 문구 통일이 남았습니다.';
    return '[' + name + ' 검증]\n' +
      '· 설계 일치: ' + share[0] + '\n' +
      '· 누락: ' + share[1] + '\n' +
      '· 오류 위험: ' + share[2] + '\n' +
      '· UX: ' + share[3] + '\n' +
      '· 결론: ' + share[4];
  }

  /* 4단계 완성본 — 데모에서도 실제로 눌러 동작합니다 */
  function buildCompletedApp(title, design, opts) {
    const o = opts || {};
    const t = String(title || '내 앱');
    const d = String(design || '한 화면에서 끝내는 앱');
    return '<!DOCTYPE html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + escHtml(t) + ' · 완성 앱</title>\n' +
      '<style>\n' +
      ':root{--bg:#f4f5fa;--sf:#fff;--tx:#15192a;--mu:#6b7288;--ln:#e5e7f0;--ac:#6a5bff;--ac2:#9a6bff;--soft:#efedff;--ok:#0d9d6f}\n' +
      '*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}\n' +
      'body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;background:var(--bg);color:var(--tx);line-height:1.55;-webkit-font-smoothing:antialiased}\n' +
      '.wrap{max-width:480px;margin:0 auto;padding:16px 14px 90px}\n' +
      '.top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}\n' +
      '.brand{display:flex;align-items:center;gap:7px;font-size:12px;font-weight:850;color:var(--ac)}\n' +
      '.brand i{width:9px;height:9px;border-radius:50%;background:var(--ac);box-shadow:0 0 0 4px var(--soft)}\n' +
      '.pill{font-size:9.5px;font-weight:800;color:var(--mu);border:1px solid var(--ln);background:var(--sf);border-radius:999px;padding:3px 8px}\n' +
      'h1{font-size:21px;line-height:1.3;margin:2px 0 5px;letter-spacing:-.035em}\n' +
      '.lead{font-size:12.5px;color:var(--mu);margin:0 0 13px}\n' +
      '.summary{display:grid;grid-template-columns:1fr 1fr 1fr;gap:7px;margin-bottom:12px}\n' +
      '.stat{background:var(--sf);border:1px solid var(--ln);border-radius:13px;padding:9px 8px;text-align:center}\n' +
      '.stat b{display:block;font-size:17px;font-weight:900;letter-spacing:-.03em}\n' +
      '.stat span{font-size:9.5px;color:var(--mu);font-weight:700}\n' +
      '.inputrow{display:flex;gap:6px;margin-bottom:10px}\n' +
      '.inputrow input{flex:1;min-width:0;border:1px solid var(--ln);border-radius:13px;padding:12px 13px;font:inherit;font-size:14px;background:var(--sf);outline:none}\n' +
      '.inputrow input:focus{border-color:var(--ac);box-shadow:0 0 0 3px var(--soft)}\n' +
      '.inputrow button{flex:none;border:0;border-radius:13px;padding:0 16px;background:linear-gradient(135deg,var(--ac),var(--ac2));color:#fff;font:inherit;font-size:14px;font-weight:850;min-height:46px}\n' +
      '.list{list-style:none;margin:0;padding:0}\n' +
      '.item{display:flex;align-items:center;gap:10px;background:var(--sf);border:1px solid var(--ln);border-radius:14px;padding:11px 12px;margin-bottom:7px;transition:border-color .15s}\n' +
      '.item.done{border-color:var(--soft);background:linear-gradient(160deg,var(--soft),var(--sf) 60%)}\n' +
      '.item input{width:19px;height:19px;flex:none;accent-color:var(--ac)}\n' +
      '.item .t{flex:1;min-width:0;font-size:13.5px;font-weight:650;letter-spacing:-.02em;word-break:break-word}\n' +
      '.item.done .t{color:var(--mu);text-decoration:line-through}\n' +
      '.item .x{border:0;background:none;color:var(--mu);font-size:16px;width:26px;height:26px;border-radius:8px}\n' +
      '.item .x:hover{background:#fdeaea;color:#df3b3b}\n' +
      '.empty{display:none;border:1px dashed var(--ln);border-radius:14px;padding:20px 12px;text-align:center;font-size:12px;color:var(--mu);background:var(--sf)}\n' +
      '.empty b{display:block;font-size:13px;color:var(--tx);margin-bottom:3px}\n' +
      '.footbar{position:fixed;left:0;right:0;bottom:0;max-width:480px;margin:0 auto;padding:10px 14px calc(12px + env(safe-area-inset-bottom,0px));background:rgba(244,245,250,.92);backdrop-filter:blur(12px);border-top:1px solid var(--ln)}\n' +
      '.footbar button{width:100%;border:0;border-radius:14px;padding:14px;background:linear-gradient(135deg,#8b5cf6,#6a5bff);color:#fff;font:inherit;font-size:14.5px;font-weight:850}\n' +
      '.toast{position:fixed;left:50%;bottom:86px;transform:translate(-50%,10px);background:rgba(20,23,38,.94);color:#fff;font-size:12px;font-weight:650;padding:9px 15px;border-radius:999px;opacity:0;transition:.2s;pointer-events:none;max-width:86vw;text-align:center}\n' +
      '.toast.on{opacity:1;transform:translate(-50%,0)}\n' +
      'footer{margin-top:16px;text-align:center;font-size:10px;color:var(--mu)}\n' +
      '</style>\n</head>\n<body>\n<div class="wrap">\n' +
      '<div class="top"><span class="brand"><i></i>MY APP</span><span class="pill">' + escHtml(o.which === 'openclaw' ? 'OpenClaw 초안' : (o.which === 'claude' ? 'Claude 초안' : '완성본')) + '</span></div>\n' +
      '<h1>' + escHtml(t) + '</h1>\n' +
      '<p class="lead">' + escHtml(clipText(d, 110)) + '</p>\n' +
      '<div class="summary">' +
        '<div class="stat"><b id="s-all">0</b><span>전체</span></div>' +
        '<div class="stat"><b id="s-done">0</b><span>완료</span></div>' +
        '<div class="stat"><b id="s-left">0</b><span>남은 일</span></div>' +
      '</div>\n' +
      '<div class="inputrow">' +
        '<input id="in" placeholder="할 일을 적어 주세요" maxlength="60" enterkeyhint="done">' +
        '<button id="add" type="button">추가</button>' +
      '</div>\n' +
      '<ul class="list" id="list"></ul>\n' +
      '<div class="empty" id="empty"><b>아직 비어 있어요</b>위에 한 줄 적고 추가를 누르면 여기에 쌓입니다.</div>\n' +
      '<footer>4단계 완성본 · AI TALK</footer>\n' +
      '</div>\n' +
      '<div class="footbar"><button id="done-all" type="button">남은 일 모두 완료로 바꾸기</button></div>\n' +
      '<div class="toast" id="toast"></div>\n<script>\n' +
      '(function(){\n' +
      '  var S={items:[]};\n' +
      '  var list=document.getElementById("list"),inp=document.getElementById("in"),empty=document.getElementById("empty");\n' +
      '  var sAll=document.getElementById("s-all"),sDone=document.getElementById("s-done"),sLeft=document.getElementById("s-left");\n' +
      '  var toast=document.getElementById("toast");var tt=null;\n' +
      '  function say(m){toast.textContent=m;toast.classList.add("on");clearTimeout(tt);tt=setTimeout(function(){toast.classList.remove("on")},1800);}\n' +
      '  function render(){\n' +
      '    list.innerHTML="";\n' +
      '    S.items.forEach(function(it,i){\n' +
      '      var li=document.createElement("li");li.className="item"+(it.done?" done":"");\n' +
      '      var cb=document.createElement("input");cb.type="checkbox";cb.checked=it.done;\n' +
      '      cb.setAttribute("aria-label","완료");cb.addEventListener("change",function(){it.done=!it.done;render();say(it.done?"완료로 옮겼습니다":"남은 일로 되돌렸습니다");});\n' +
      '      var sp=document.createElement("span");sp.className="t";sp.textContent=it.text;\n' +
      '      var x=document.createElement("button");x.type="button";x.className="x";x.textContent="×";x.setAttribute("aria-label","삭제");\n' +
      '      x.addEventListener("click",function(){if(!confirm("이 항목을 지울까요?"))return;S.items.splice(i,1);render();say("지웠습니다");});\n' +
      '      li.appendChild(cb);li.appendChild(sp);li.appendChild(x);list.appendChild(li);\n' +
      '    });\n' +
      '    var done=S.items.filter(function(i){return i.done}).length;\n' +
      '    sAll.textContent=S.items.length;sDone.textContent=done;sLeft.textContent=S.items.length-done;\n' +
      '    empty.style.display=S.items.length?"none":"block";\n' +
      '  }\n' +
      '  function add(){\n' +
      '    var v=(inp.value||"").trim();\n' +
      '    if(!v){say("할 일을 먼저 적어 주세요");inp.focus();return;}\n' +
      '    if(S.items.some(function(i){return i.text===v&&!i.done})){say("이미 있는 항목입니다");return;}\n' +
      '    S.items.push({text:v,done:false});inp.value="";render();say("추가했습니다");\n' +
      '  }\n' +
      '  document.getElementById("add").addEventListener("click",add);\n' +
      '  inp.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();add();}});\n' +
      '  document.getElementById("done-all").addEventListener("click",function(){\n' +
      '    var left=S.items.filter(function(i){return !i.done});\n' +
      '    if(!left.length){say("남은 일이 없습니다");return;}\n' +
      '    left.forEach(function(i){i.done=true});render();say(left.length+"개를 완료로 바꿨습니다");\n' +
      '  });\n' +
      '  S.items=[{text:"첫 화면 구조 그대로 가져오기",done:true},{text:"내 기능 하나 더하기",done:false},{text:"주 1회 점검 날짜 잡기",done:false}];\n' +
      '  render();\n' +
      '})();\n' +
      '</script>\n</body>\n</html>';
  }

  window.DEBATE_DEMO = {
    /* ---------- v1.2.5 · 역설계 · 벤치마킹 · 오마주 ---------- */
    reverseOpening: function (target, panel, rounds) {
      const n = (panel || []).length;
      const t = (target && (target.targetName || target.targetUrl)) || '분석 대상';
      const files = (target && target.files) || [];
      return '역설계 · 벤치마킹 · 오마주 모드입니다. 대상은 ‘' + t + '’' +
        (files.length ? ' (첨부 파일 ' + files.length + '개)' : '') + '이고, ' + n + '명의 AI가 세 단계를 거칩니다. ' +
        '1단계에서 각 AI가 대상의 구조·기능·장단점을 뜯어보고, 2단계에서 ' + rounds + '라운드에 걸쳐 오마주 전략을 서로 비판합니다. ' +
        '3단계에서는 비교표와 함께, 맨 앞에 어려운 말 없는 쉬운 설명, 뒤에는 살릴 장점·없앨 단점·더할 기능을 담은 내 앱 설계와 바로 눌러볼 실행 시안까지 정리합니다.';
    },

    reverseProposal: function (opts) {
      const speaker = opts.speaker || {};
      const target = opts.target || {};
      const item = RE_ANALYSIS[speaker.presetId] || RE_ANALYSIS.custom;
      return {
        title: item.title,
        text: reFill(item.text, opts.topic, speaker, {
          target: target.targetName || target.targetUrl || '분석 대상',
          direction: target.direction || '',
          compare: target.compare || '비교 대상 앱'
        })
      };
    },

    reverseCritique: function (opts) {
      const speaker = opts.speaker || {};
      const proposals = opts.proposals || [];
      const round = Math.min(opts.round || 1, 3);
      const pid = speaker.presetId;

      const lines = proposals.map(function (p) {
        const plus = RE_PLUS[p.presetId] || RE_PLUS.custom;
        const minus = RE_MINUS[p.presetId] || RE_MINUS.custom;
        const fix = RE_FIX[p.presetId] || RE_FIX.custom;
        return '[' + p.label + '] 장점: ' + plus + ' / 허점: ' + minus + ' / 보강: ' + fix;
      });

      const pick = round === 1 ? pickFor(pid, proposals) : aggregateLeader(proposals);
      const lens = RE_LENS[pid] || RE_LENS.custom;
      const second = proposals.find(function (p) { return p.label !== pick.label; });
      const mergeLine = second
        ? '  오마주에 합칠 점: ' + second.label + '의 「' + (RE_CONTRIB[second.presetId] || RE_CONTRIB.custom) + '」.'
        : '';
      const lead = round === 1 ? lens : '앞선 비평에서 가장 자주 언급된 안이므로 ' + lens;
      lines.push('[내 추천] ' + pick.label + ' — ' + lead + ' ' + pick.label + '(' + pick.title + ')을 뼈대로 삼는 것이 좋습니다.' + mergeLine);
      return lines.join('\n');
    },

    reverseSynthesis: function (opts) {
      const target = opts.target || {};
      const topic = opts.topic || '';
      const tname = target.targetName || target.targetUrl || clipText(topic, 30) || '대상 앱';
      const direction = target.direction || '';
      const proposals = opts.proposals || [];
      const votes = opts.votes || {};
      const notes = (opts.userNotes || []).map(function (n) {
        return typeof n === 'string' ? n : ((n && n.text) || '');
      }).map(function (t) { return String(t).replace(/\s+/g, ' ').trim(); }).filter(Boolean);

      let winner = proposals[0] || { label: 'A안', name: 'AI', title: '', presetId: 'custom' };
      proposals.forEach(function (p) {
        if ((votes[p.label] || 0) > (votes[winner.label] || 0)) winner = p;
      });
      const ranked = proposals.slice().sort(function (a, b) {
        return (votes[b.label] || 0) - (votes[a.label] || 0);
      });
      const second = ranked[1] || winner;
      const third = ranked[2] || second;

      let table = '| 안 | AI · 분석 | 살릴 강점 | 버릴 약점 | 오마주 적용 | 추천 수 |\n|---|---|---|---|---|---|\n';
      proposals.forEach(function (p) {
        table += '| ' + p.label + ' | ' + p.name + ' · ' + p.title +
          ' | ' + (RE_PLUS[p.presetId] || RE_PLUS.custom) +
          ' | ' + (RE_MINUS[p.presetId] || RE_MINUS.custom) +
          ' | ' + (RE_FIX[p.presetId] || RE_FIX.custom) +
          ' | ' + ((votes[p.label] || 0) + '표') + ' |\n';
      });

      const wPlus = RE_PLUS[winner.presetId] || RE_PLUS.custom;
      const wMerge = RE_CONTRIB[winner.presetId] || RE_CONTRIB.custom;
      const sMerge = RE_CONTRIB[second.presetId] || RE_CONTRIB.custom;
      const tMerge = RE_CONTRIB[third.presetId] || RE_CONTRIB.custom;
      const wFix = RE_FIX[winner.presetId] || RE_FIX.custom;
      const sFix = RE_FIX[second.presetId] || RE_FIX.custom;
      const tFix = RE_FIX[third.presetId] || RE_FIX.custom;
      const noteJoined = notes.slice(0, 2).join(' · ');
      const dirLine = direction || (noteJoined ? noteJoined : '이 앱의 장점은 살리고 단점은 없앤 내 앱');

      const easy = '‘' + tname + '’을(를) 그대로 베끼는 것이 아니라, 잘 만든 부분을 골라 내 것으로 다시 짓는 작업입니다. ' +
        '여러 AI가 구조와 기능을 뜯어보고, 살릴 장점과 버릴 단점을 나눈 뒤 하나의 설계로 합쳤습니다. ' +
        '그래서 아래 설계에는 “무엇을 가져오고 무엇을 바꿀지”가 한눈에 들어 있습니다. ' +
        '실행 단계의 맨 위 한 줄만 오늘 해보면 되고, 4주 뒤에 숫자를 보고 계속할지 정하면 됩니다.' +
        (noteJoined ? ' 말씀하신 「' + noteJoined + '」도 설계에 넣었습니다.' : '');

      return '## 🌱 아주 쉬운 설명\n' + easy + '\n\n' +
        '## 📊 벤치마킹 비교표\n' + table + '\n' +
        '## 🏆 최종 선정\n**선정: ' + winner.label + ' — ' + winner.name + '의 「' + winner.title + '」**\n' +
        '가장 많은 추천을 받았고, ' + String(wPlus).replace(/\.$/, '') + '는 점이 결정적이었습니다. ' +
        '단독으로는 약하므로 ' + second.label + '의 「' + sMerge + '」와 ' + third.label + '의 「' + tMerge + '」를 함께 살립니다.\n\n' +
        '## 🛠️ 오마주 최종 설계\n### 내 앱 이름: ‘' + clipText(tname, 16) + ' 오마주’\n' +
        '**한 줄 요약**: ' + dirLine + '\n\n' +
        '**이 장점은 살립니다**: ' + wMerge + ' (기본 구조) + ' + sMerge + ' (보완 장치) + ' + tMerge + ' (검증 절차).\n' +
        '**이 단점은 없앱니다**: ' + winner.label + '은 ' + wFix + ', ' + second.label + '은 ' + sFix + ', ' + third.label + '은 ' + tFix + '.\n' +
        '**여기에 더합니다**: ' + dirLine + '\n\n' +
        '**핵심 구성**\n' +
        '1. **첫 화면**: 살릴 구조를 세 구간으로 배치하고 한 줄 소개를 맨 위에 둡니다.\n' +
        '2. **핵심 기능**: ' + wMerge + ' — ' + wPlus + '\n' +
        '3. **차별 기능**: ' + dirLine + '\n' +
        '4. **판단 기준**: 4주 뒤 숫자로 계속·수정·중단을 결정합니다.\n\n' +
        '**실행 단계**\n' +
        '- 1주차: 살릴 구조 3개를 한 화면에 배치하고 문구를 정함\n' +
        '- 2~3주차: 차별 기능 1개를 실제로 동작하게 만들고 반응 기록\n' +
        '- 4주차: 중간 판단 — 계속, 수정, 중단 중 하나\n' +
        '- 5~12주: 남은 장점을 합쳐 확장하고 결과를 문서로 남김\n\n' +
        '**기대 효과와 리스크 관리**\n' +
        '검증된 구조에서 출발하므로 첫 화면에서 헤매는 시간이 줄어듭니다. 리스크는 “남의 앱처럼 보이는 것”이므로 이름·문구·색을 새로 만들고, 기능은 내 목적에 맞는 것만 남깁니다. 매주 남은 일과 걸린 시간을 확인해 기준을 넘으면 바로 줄입니다.\n\n' +
        '## 🚀 바로 실행 (HTML)\n' +
        '살릴 장점 세 가지와 내가 더한 기능을 그대로 눌러볼 수 있는 단일 HTML 시안입니다. 위아래의 **🚀 지금 실행해 보기**를 누르면 바로 실행됩니다.\n\n' +
        '```html\n' + buildReversePrototype(tname, tname, dirLine) + '\n```';
    },

    reversePrototypeHtml: function (opts) {
      const o = opts || {};
      const t = (o.target && (o.target.targetName || o.target.targetUrl)) || o.topic || '오마주 앱';
      const d = (o.target && o.target.direction) || '';
      return buildReversePrototype(t, t, d);
    },

    /* ---------- v1.2.5 · 4단계 코드 설계 · 검증 · 완성 ---------- */
    codeDesign: function (opts) {
      const o = opts || {};
      return demoCodeDraft(o.topic || '', o.target, o.design || '', o.which || 'claude');
    },

    codeReview: function (opts) {
      const o = opts || {};
      return demoCodeReview(o.topic || '', o.design || '', o.speaker, o.designs || []);
    },

    codeFinal: function (opts) {
      const o = opts || {};
      const t = String(o.target || o.topic || '내 앱');
      const design = String(o.design || '한 화면에서 끝내는 앱');
      const text = '**최종 완성 확정**\n' +
        '· 두 초안의 공통 구조를 뼈대로 삼았습니다.\n' +
        '· 전원 검증에서 나온 지적을 모두 반영: 빈 입력·중복 입력 차단, 삭제 확인, 남은 일 재계산, 문구 통일, 버튼 높이 44px 이상, 목록만 스크롤.\n' +
        '· 완성 코드는 외부 라이브러리 없는 단일 HTML이며, 모바일 360px에서 한 화면에 핵심이 들어옵니다.';
      return { text: text, html: buildCompletedApp(t, design, { which: 'final' }) };
    },

    prototypeHtml: function (opts) {
      const topic = (opts && opts.topic) || 'AI TALK 설계안';
      const result = (opts && opts.result) || '';
      const plan = parsePlan(result);
      const h = String(result).match(/^###\s*‘?(.+?)’?\s*(?:통합\s*실행안|—|-)/m);
      return buildPrototype(topic, h ? h[1].trim() : '통합 실행안', plan);
    },

    opening: function (topic, panel, rounds) {
      const n = (panel || []).length;
      return '오늘 주제는 ‘' + topic + '’입니다. 1단계에서 ' + n +
        '명의 AI가 서로 보지 않고 각자 제안서를 만듭니다. 2단계에서는 모든 제안을 읽고 장점을 더 살리고 단점을 없애는 보강안을 주고받으며 ' +
        rounds + '라운드에 걸쳐 추천안을 좁힙니다. 마지막 3단계에서 비교표와 함께, 맨 앞에는 어려운 말 없는 쉬운 설명, 뒤에는 바로 실행해 볼 수 있는 화면까지 정리해 드립니다. 도중에 의견을 보태면 그 의견을 가장 먼저 반영합니다.';
    },

    proposal: function (opts) {
      const speaker = opts.speaker || {};
      const item = PROPOSALS[speaker.presetId] || PROPOSALS.custom;
      return {
        title: item.title,
        text: fill(item.text, opts.topic, speaker)
      };
    },

    critique: function (opts) {
      const speaker = opts.speaker || {};
      const proposals = opts.proposals || [];
      const round = Math.min(opts.round || 1, 3);
      const pid = speaker.presetId;

      const lines = proposals.map(function (p) {
        const plus = PLUS[p.presetId] || PLUS.custom;
        const minus = MINUS[p.presetId] || MINUS.custom;
        const fix = FIX[p.presetId] || FIX.custom;
        return '[' + p.label + '] 장점: ' + plus + ' / 허점: ' + minus + ' / 보강: ' + fix;
      });

      const pick = round === 1 ? pickFor(pid, proposals) : aggregateLeader(proposals);
      const lens = LENS[pid] || LENS.custom;
      const second = proposals.find(function (p) { return p.label !== pick.label; });
      const mergeLine = second
        ? '  보완점: ' + second.label + '의 「' + (CONTRIB[second.presetId] || CONTRIB.custom) + '」.'
        : '';
      const lead = round === 1
        ? lens
        : '앞선 비평에서 가장 많이 언급된 안이므로 ' + lens;
      lines.push('[내 추천] ' + pick.label + ' — ' + lead + ' ' + pick.label + '(' + pick.title + ')이 가장 낫습니다.' + mergeLine);

      return lines.join('\n');
    },

    synthesis: function (opts) {
      const topic = opts.topic;
      const proposals = opts.proposals || [];
      const votes = opts.votes || {};
      const notes = (opts.userNotes || []).map(function (n) {
        return typeof n === 'string' ? n : ((n && n.text) || '');
      }).map(function (t) { return String(t).replace(/\s+/g, ' ').trim(); })
        .filter(function (t) { return !!t; });
      const refine = !!opts.refine;

      let winner = proposals[0];
      proposals.forEach(function (p) {
        if ((votes[p.label] || 0) > (votes[winner.label] || 0)) winner = p;
      });

      const ranked = proposals.slice().sort(function (a, b) {
        return (votes[b.label] || 0) - (votes[a.label] || 0);
      });
      const second = ranked[1] || winner;
      const third = ranked[2] || second;

      let table = '| 안 | AI · 제안 | 강점 | 약점 | 보강 아이디어 | 추천 수 |\n|---|---|---|---|---|---|\n';
      proposals.forEach(function (p) {
        table += '| ' + p.label + ' | ' + p.name + ' · ' + p.title +
          ' | ' + (PLUS[p.presetId] || PLUS.custom) +
          ' | ' + (MINUS[p.presetId] || MINUS.custom) +
          ' | ' + (FIX[p.presetId] || FIX.custom) +
          ' | ' + proposalVoteText(votes, p.label) + ' |\n';
      });

      const wPlus = PLUS[winner.presetId] || PLUS.custom;
      const wMerge = CONTRIB[winner.presetId] || CONTRIB.custom;
      const sMerge = CONTRIB[second.presetId] || CONTRIB.custom;
      const tMerge = CONTRIB[third.presetId] || CONTRIB.custom;
      const wFix = FIX[winner.presetId] || FIX.custom;
      const sFix = FIX[second.presetId] || FIX.custom;
      const tFix = FIX[third.presetId] || FIX.custom;

      const noteJoined = notes.slice(0, 2).join(' · ');
      const easy = '여러 AI가 각자 아이디어를 낸 뒤, 서로 비판하며 좋은 점은 모으고 나쁜 점은 없앤 결과입니다. ' +
        '그래서 "' + topic + '"을(를) 실제로 해보려면 무엇부터 하면 되는지가 이 한 장에 들어 있습니다. ' +
        '아래 실행 단계의 맨 위 한 줄만 오늘 해보면 되고, 4주 뒤에 숫자를 보고 계속할지 그만둘지 정합니다.' +
        (noteJoined ? (refine ? ' 다시 다듬은 이번 판에는 ' : ' 여기에 ') + '말씀하신 「' + noteJoined + '」도 함께 넣었습니다.' : '');

      const noteDesign = notes.length
        ? '**내 의견 반영**\n' + notes.map(function (t, i) {
            return (i + 1) + '. 「' + t + '」 → 최종 설계와 실행 단계에 우선 반영했습니다.';
          }).join('\n') + '\n\n'
        : '';

      return '## 🌱 아주 쉬운 설명\n' + easy + '\n\n' +
        '## 📊 각 안 비교표\n' + table + '\n' +
        '## 🏆 최종 선정\n**선정: ' + winner.label + ' — ' + winner.name + '의 「' + winner.title + '」**\n' +
        '이 안을 기본으로 삼습니다. ' +
        '가장 많은 추천을 받았고, ' + wPlus.replace(/\.$/, '') + '는 점이 다른 안과 비교해 결정적이었습니다. ' +
        '단독으로는 약한 부분이 있으므로 다음 두 안의 장점을 함께 살립니다: ' + second.label + '의 「' + sMerge + '」, ' + third.label + '의 「' + tMerge + '」.\n\n' +
        '## 🛠️ 장점 보강 · 단점 제거 설계안\n### ‘' + topic + '’ 통합 실행안 — "' + winner.title + ' 기반"\n' +
        '**한 줄 요약**: 기본 뼈대는 「' + winner.title + '」입니다. 여기에 ' + second.title + '의 장점과 ' + third.title + '의 장점을 더하고, 비교표에 적힌 약점은 보강 장치로 없앤 실행안입니다.\n\n' +
        '**장점은 이렇게 합칩니다**: ' + wMerge + ' (기본 구조) + ' + sMerge + ' (보완 장치) + ' + tMerge + ' (검증 절차).\n' +
        '**단점은 이렇게 없앱니다**: ' + winner.label + '은 ' + wFix + ', ' + second.label + '은 ' + sFix + ', ' + third.label + '은 ' + tFix + '.\n\n' +
        noteDesign +
        '**핵심 구성**\n' +
        '1. **기본 구조**: ' + wMerge + ' — ' + wPlus + '\n' +
        '2. **보완 장치**: ' + sMerge + ' — ' + (PLUS[second.presetId] || '') + '\n' +
        '3. **검증 절차**: ' + tMerge + ' — ' + (PLUS[third.presetId] || '') + '\n' +
        '4. **판단 기준**: 4주 뒤 숫자로 계속·수정·중단을 결정합니다.\n\n' +
        '**실행 단계**\n' +
        '- 1주차: 목표를 한 문장으로 정하고, 성공·실패 기준을 숫자로 합의\n' +
        '- 2~3주차: 가장 싼 실험을 실행하고 반응과 비용을 기록\n' +
        '- 4주차: 중간 판단 — 계속, 수정, 중단 중 하나를 선택\n' +
        '- 5~12주: 남은 장점을 합쳐 확장하고, 최종 결과를 문서로 남김\n\n' +
        '**기대 효과와 리스크 관리**\n' +
        '한 AI의 시각에 갇히지 않고 서로 다른 장점을 실제 결과물로 합쳤습니다. 리스크는 범위가 커지는 것이므로 매주 비용과 시간을 확인하고, 실패 기준을 넘으면 바로 멈춥니다.' +
        (noteJoined ? ' 말씀하신 의견은 실행 단계와 판단 기준에 먼저 넣었습니다.' : '') + '\n\n' +
        '## 🚀 바로 실행 (HTML)\n' +
        '이 설계안을 그대로 눌러볼 수 있는 단일 HTML 시안입니다. 위아래의 **🚀 지금 실행해 보기**를 누르면 바로 실행됩니다.\n\n' +
        '```html\n' + buildPrototype(topic, '‘' + topic + '’ 통합 실행안 — "' + winner.title + ' 기반"', {
          summary: '기본 뼈대는 「' + winner.title + '」이고, ' + second.title + '의 장점과 ' + third.title + '의 장점을 더하고 약점은 없앤 실행안입니다.',
          items: [
            noteJoined ? '내 의견 반영 — ' + noteJoined : '기본 구조 — ' + wMerge,
            noteJoined ? '기본 구조 — ' + wMerge : '보완 장치 — ' + sMerge,
            noteJoined ? '보완 장치 — ' + sMerge : '검증 절차 — ' + tMerge,
            '판단 기준 — 4주 뒤 숫자로 계속·수정·중단 결정'
          ],
          steps: [
            '1주차: 목표를 한 문장으로 정하고, 성공·실패 기준을 숫자로 합의',
            '2~3주차: 가장 싼 실험을 실행하고 반응과 비용을 기록',
            '4주차: 중간 판단 — 계속, 수정, 중단 중 하나를 선택',
            '5~12주: 남은 장점을 합쳐 확장하고, 최종 결과를 문서로 남김'
          ]
        }) + '\n```';
    }
  };
})();
