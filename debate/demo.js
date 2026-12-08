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

  window.DEBATE_DEMO = {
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
