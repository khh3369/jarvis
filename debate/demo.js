/* =========================================================
   AI TALK — 데모 모드 대본 엔진
   3단계: ① 독립 제안 → ② 상호 비평·추천 → ③ 비교표·통합안
   선택된 AI(2명 이상, 인원 제한 없음)마다 고유 관점의 제안과 비평을 생성합니다.
   화면에는 항상 '데모' 표시가 함께 나옵니다.
   ========================================================= */
(function () {
  'use strict';

  /* presetId 별 제안서 */
  const PROPOSALS = {
    chatgpt: {
      title: '목표·비용·일정 한 장 정리',
      text: '저희 기획팀이 먼저 ‘{topic}’에서 진짜 얻고 싶은 걸 한 문장으로 적어 봤어요. 그다음 서칭팀이 비슷한 사례와 비용 자료를 모아 왔고, 개발팀이 4주 안에 어디까지 손댈 수 있는지 가늠해 줬어요. 이걸 한 장으로 붙여 두면 누가 무엇을 맡는지가 한눈에 보여요. 잘됐을 때와 안 됐을 때의 모습도 한 줄씩 적어 두면 판단이 흔들리지 않고요. 화려한 전략보다 모두가 같은 그림을 보게 하는 게 이 안의 핵심이에요.'
    },
    claude: {
      title: '전제 분리·반론 미리 검토',
      text: '저희 논리검토 파트가 이 주제의 숨은 전제를 세 문장으로 나눠 봤어요. 이어서 서칭팀이 가장 강한 반대 논리를 찾아 왔고, 기획팀이 각 반론에 답할 근거가 있는지 하나씩 확인했어요. 답하지 못하는 반론은 계획의 조건으로 적어 두면 나중에 흔들리지 않아요. 그러면 주장은 짧아지고, 읽는 사람은 바로 이해하게 됩니다. 오늘 결정할 것과 나중에 확인할 것을 나눠 두는 게 이 안의 매력이에요.'
    },
    gemini: {
      title: '세 안 비교·가중치표',
      text: '저희 기획팀이 선택지를 세 개로 나눠 봤어요. 가장 빠른 안, 가장 안전한 안, 가장 큰 안이에요. 개발팀이 각 안의 비용과 시간을, 서칭팀이 비슷한 사례의 결과를 가져왔고, 오류탐지 파트가 위험 요소를 네 기준으로 정리했어요. 표로 놓고 보면 감정적 선호와 실제 조건이 자연스럽게 분리됩니다. 1위와 2위 차이가 작다면 더 빨리 시작할 수 있는 안을 고르는 걸 추천해요.'
    },
    perplexity: {
      title: '사실·추정 나눠 확인',
      text: '저희 서칭팀이 결정 전에 확인해야 할 사실부터 모았어요. 주제를 사실, 추정, 의견 세 층으로 나누고, 사실에는 출처와 시점을 붙였어요. 확인되지 않은 숫자는 미확인으로 표시하고 결정의 근거로 쓰지 않았어요. 기획팀은 이 구분을 한 장으로 정리했고, 오류탐지 파트는 나중에 틀렸을 때 어디서 틀렸는지 바로 보이게 표시를 달았어요. 조금 느리지만 흔들리지 않는 방식이에요.'
    },
    grok: {
      title: '실패 시나리오 3종 점검',
      text: '저는 불편한 얘기부터 꺼내는 편이에요. 저희 오류탐지 파트가 이 계획이 실패할 지점을 세 가지로 추려 왔어요. 돈이 예상보다 빨리 바닥나는 경우, 결정권자가 중간에 마음을 바꾸는 경우, 처음 가정한 수요가 실제로 없는 경우예요. 개발팀이 각 경우의 조기 경보 지표를 숫자로 붙여 줬고요. 지금은 시작보다 무엇이면 그만둘지를 정하는 게 더 중요해요. 이 세 줄만 정해 두면 나중에 변명할 일이 줄어요.'
    },
    openclaw: {
      title: '4주 최소 실행 자동화',
      text: '저희 개발팀이 먼저 1주차에 반복되는 일을 하나 골라 목록으로 만들었어요. 2주차에는 그중 시간이 가장 많이 드는 두 가지를 자동화하고, 3주차에 실제로 절약한 시간을 재 봤어요. 기획팀은 그 숫자를 한 장으로 정리했고, 서칭팀은 비슷한 자동화 사례의 함정을 가져왔어요. 4주 뒤에는 말이 아니라 돌아가는 시스템과 숫자가 남아요. 시작 비용이 가장 낮은 안이에요.'
    },
    kanana: {
      title: '생활 루틴에 붙이기',
      text: '저희 기획팀이 평일 아침, 퇴근 후, 주말에 실제로 쓸 수 있는 시간을 먼저 적어 봤어요. 가족과 함께하는 시간, 통근 시간, 돈이 나가는 날짜를 달력에 올려 보니 계획이 현실로 바뀌더라고요. 서칭팀은 국내 사용자들이 비슷한 결정을 할 때 자주 걸리는 지점을 찾아 왔어요. 무리한 목표 대신 2주 동안 지킬 수 있는 작은 약속을 정하는 걸 추천해요. 생활이 버티는 계획만 오래 갑니다.'
    },
    sakana: {
      title: '두 영역 융합 대안',
      text: '저희 기획팀이 전혀 다른 두 영역의 성공 공식을 붙여 봤어요. 예를 들어 구독 서비스의 ‘작게 자주’와 제조업의 ‘품질 검사’를 합치면, 작은 실험을 반복하되 기준을 통과한 것만 남기는 방식이 됩니다. 개발팀이 그걸 2주 안에 돌려 볼 수 있는 형태로 줄였고, 오류탐지 파트가 틀렸을 때의 신호를 붙여 줬어요. 기존 선택지에 없던 제3의 안이라, 맞으면 판이 바뀝니다. 틀려도 이상한 시도 하나로 끝나요.'
    },
    mistral: {
      title: '최소 데이터·안전 범위',
      text: '저희 안전기획 파트가 먼저 손댄 건 데이터였어요. 필요한 정보를 최소한만 모으고, 외부로 보내기 전에 이름·연락처·계약 정보를 지우는 절차를 정했어요. 서칭팀이 관련 규정과 사례를 가져왔고, 개발팀은 그 범위 안에서 돌아가는 형태를 설계했어요. 기술 선택은 그다음이에요. 안전한 범위 안에서만 실험하면 되돌릴 수 없는 사고를 피할 수 있고, 첫 버전도 의외로 빨리 나와요.'
    },
    muse: {
      title: '이야기·콘텐츠 관점',
      text: '저희 메시지기획 팀이 먼저 이 결정이 누구의 어떤 하루를 바꾸는지 한 문장으로 적었어요. 서칭팀이 요즘 사람들이 쓰는 말투와 사례를 모아 왔고, 표현팀은 그 사람이 이해할 비유를 골랐어요. 좋은 계획도 설명되지 않으면 선택받지 못하니까요. 기획팀은 한 줄 소개와 발표 자료를 먼저 만들어 두자고 제안했어요. 그러면 실행 속도가 눈에 띄게 붙어요.'
    },
    llama: {
      title: '돈 안 쓰고 먼저 검증',
      text: '저희 개발팀이 무료 공개 도구와 이미 가진 자원만으로 2주 동안 확인할 수 있는 범위를 정리했어요. 기획팀은 유료 도구를 쓰는 기준을 ‘이 숫자를 넘으면’ 식으로 미리 정해 뒀어요. 서칭팀이 비슷한 시도를 한 사례의 비용을 가져왔고, 특정 업체에 묶이는 기능은 가능하면 피하자고 했어요. 비용표에는 돈뿐 아니라 내가 쓰는 시간도 함께 적어요. 실패해도 잃는 것이 적어요.'
    },
    custom: {
      title: '맞춤 관점 제안',
      text: '저는 {role}의 관점에서 이 문제를 봐요. 저희 기획팀이 ‘{topic}’에서 이 관점이 놓치기 쉬운 부분을 먼저 짚었어요. 서칭팀은 다른 AI들이 잘 다루지 않은 사례를 하나 찾아왔고, 개발팀이 4주 안에 확인할 수 있는 형태로 줄였어요. 기대 효과와 함께 이 접근이 틀렸을 때의 신호도 적어 뒀어요. 제 목표는 새로운 관점으로 최종안의 빈틈을 줄이는 거예요.'
    }
  };

  const PLUS = {
    chatgpt: '전체 그림과 역할 정리가 깔끔해요.',
    claude: '논리와 문장이 탄탄해요.',
    gemini: '선택지 비교가 구조적이에요.',
    perplexity: '사실과 추정을 나눠 과장이 없어요.',
    grok: '실패 시나리오가 날카로워요.',
    openclaw: '바로 실행할 수 있어요.',
    kanana: '생활 맥락이 현실적이에요.',
    sakana: '새로운 대안이 나와요.',
    llama: '비용과 의존성이 낮아요.',
    mistral: '개인정보와 규제 안전을 먼저 봐요.',
    muse: '메시지와 이야기가 매력적이에요.',
    custom: '새로운 관점을 더해요.'
  };

  const MINUS = {
    chatgpt: '구체적인 실행 숫자가 약해요.',
    claude: '결론이 신중해서 속도가 느려요.',
    gemini: '가중치가 주관적일 수 있어요.',
    perplexity: '확인 비용이 들고 결론이 늦어요.',
    grok: '반대에 치우쳐 대안이 약해요.',
    openclaw: '큰 그림과 확장성이 약해요.',
    kanana: '규모 있는 판단에는 좁아요.',
    sakana: '검증되지 않은 발상이 섞여요.',
    llama: '성능과 지원의 한계가 있어요.',
    mistral: '속도가 느리고 비용이 늘 수 있어요.',
    muse: '실행 지표와 비용이 약해요.',
    custom: '근거가 추상적일 수 있어요.'
  };

  /* 각 안의 장점은 더 살리고 허점은 없애는 한 문장 보강안 (v1.2.4) */
  const FIX = {
    chatgpt: '4주 일정표에 담당자와 비용 숫자를 넣어 실행력을 보강해요',
    claude: '결론 뒤에 "바로 할 일 1개"를 붙여 느린 판단을 보완해요',
    gemini: '가중치를 내 상황에 맞게 한 번만 다시 정해 주관성을 줄여요',
    perplexity: '확인할 사실을 3개로 줄여 결정을 늦추지 않게 해요',
    grok: '실패 시나리오마다 "그럴 때 할 대안"을 짝지어 대안 부족을 보완해요',
    openclaw: '자동화 뒤에 큰 그림 목표 한 줄을 붙여 확장성을 보완해요',
    kanana: '주말 2시간짜리 큰 단계를 따로 두어 규모 있는 판단도 가능하게 해요',
    sakana: '새 발상마다 2주 안에 검증할 지표를 하나씩 붙여요',
    llama: '성능이 필요한 부분만 유료로 올리는 기준을 미리 정해요',
    mistral: '민감 정보를 지우는 절차를 1장 체크리스트로 만들어 속도를 보완해요',
    muse: '이야기마다 성공을 재는 숫자 하나를 더해요',
    custom: '제안마다 근거 1개와 검증 방법 1개를 붙여요'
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
      '<div class="jsok" id="jsok">✓ 스크립트가 잘 돌아가고 있어요 (sandbox allow-scripts)</div>\n' +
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
      title: '정보 구조·기능 지도',
      text: '저희 기획팀이 ‘{target}’을(를) 화면 지도로 그려 봤어요. 첫 화면에서 눈이 머무는 곳, 핵심 작업을 시작하는 버튼, 결과를 확인하는 화면, 이 세 구간으로 나누면 이 앱이 무엇을 가장 중요하게 여기는지 보여요. 서칭팀이 비슷한 앱들과 나란히 놓고 보니 장점은 세 구간이 한 흐름으로 이어진다는 점, 단점은 보조 기능이 화면 깊숙이 들어가 처음 쓰는 사람이 찾기 어렵다는 점이었어요. 그래서 오마주 포인트는 첫 화면 구조는 그대로 가져오되 보조 기능을 한 번 더 보이게 하는 것으로 잡았어요. 여기에 말씀하신 「{direction}」을(를) 더하면 그 구조 위에 내 목적이 자연스럽게 올라가요.'
    },
    claude: {
      title: '문구·논리 흐름',
      text: '저희 문장설계 팀이 ‘{target}’의 제목, 버튼 이름, 결과 화면 안내가 같은 말투로 이어지는지 하나씩 읽어 봤어요. 서칭팀은 비슷한 앱들의 문구를 모아 비교했고, 오류탐지 파트는 사용자가 막히는 지점의 안내가 비어 있다는 걸 짚어 줬어요. 이 앱의 강점은 다음에 무엇을 해야 하는지 문장이 먼저 알려 준다는 점이에요. 약점은 설정·오류 화면에서 안내가 갑자기 줄어든다는 점이고요. 오마주할 때는 결론을 먼저 쓰고 이유를 뒤에 붙이는 순서를 가져오되, 오류·빈 화면에도 같은 말투로 안내를 넣으면 좋겠어요. 말씀하신 「{direction}」을 한 문장으로 다듬어 두면 내 앱의 성격이 더 분명해져요.'
    },
    gemini: {
      title: '기준별 비교·차별점',
      text: '저희 비교팀이 ‘{target}’과(와) {compare}을(를) 같은 기준으로 놓고 봤어요. 첫 화면에서 목적을 찾는 속도, 한 작업을 끝내는 단계 수, 되돌리기와 저장의 명확성, 한 손 조작 가능성, 이 네 가지예요. 서칭팀이 각 앱의 사용 후기를 모아 왔고, 오류탐지 파트가 기준별 점수를 교차 확인했어요. 이 앱은 앞의 두 기준에서 강하고, 저장 안내에서는 비교 대상보다 조금 약해 보여요. 오마주는 이 네 기준을 내 앱의 화면 검사표로 그대로 쓰는 것만으로 충분해요. 말씀하신 「{direction}」을 기준표에 한 줄 더하면 우선순위가 분명해져요.'
    },
    perplexity: {
      title: '사실·추정 분리',
      text: '저희 서칭팀이 먼저 확인된 사실과 추정을 나눠 봤어요. 화면에 보이는 구조와 문구는 사실, 서버 구성이나 수익 구조는 확인되지 않은 추정이에요. ‘{target}’에서 확실한 것은 화면 흐름과 버튼 배치이고, 모르는 것은 데이터가 어디에 저장되는지예요. 첨부해 주신 코드나 매니페스트가 있으면 그 부분이 바로 사실로 바뀌어요. 오마주할 때는 확인된 구조만 따라가고, 추정으로 만든 기능은 내 선택이라고 분명히 밝히는 게 안전해요. 말씀하신 「{direction}」도 확인 가능한 범위와 상상의 범위로 나눠 적으면 나중에 흔들리지 않아요.'
    },
    grok: {
      title: '실패 지점·약점',
      text: '저는 이 앱이 사용자를 잃는 순간부터 보는 편이에요. 저희 오류탐지 파트가 세 지점을 찾아 왔어요. 첫 실행에서 할 일이 분명하지 않을 때, 두 번째 방문에서 이전 상태가 사라졌을 때, 오류가 났는데 원인을 알 수 없을 때예요. 서칭팀이 비슷한 앱들의 이탈 후기를 보태 줬고, 기획팀은 그중 우리가 먼저 막을 수 있는 것 두 개를 골랐어요. ‘{target}’의 강점은 첫 화면 밀도가 높아 빠르게 뭔가 할 수 있다는 점이고, 약점은 그 밀도가 처음 쓰는 사람에게는 부담이라는 점이에요. 오마주에서는 밀도는 살리고, 처음 한 번만 보이는 세 줄 안내로 부담을 없애 봐요. 말씀하신 「{direction}」을 넣을 때도 기능을 더하기보다 빠질 길을 먼저 정하는 게 좋아요.'
    },
    openclaw: {
      title: '실행 구조·자동화',
      text: '저희 개발팀이 ‘{target}’을 실제로 돌아가는 구조로 뜯어봤어요. 화면 하나가 상태를 바꾸고, 그 상태가 목록·카운터·저장에 동시에 반영되는지가 핵심이더라고요. 오류탐지 파트가 연타와 중복 입력에서 상태가 꼬이는 경우를 짚어 줬어요. 이 앱의 강점은 입력에서 결과까지 되돌아오는 흐름이 짧다는 점, 약점은 반복 작업을 자동화할 여지가 화면에 드러나지 않는다는 점이에요. 오마주에서는 상태를 한 곳에 모으는 구조를 그대로 가져오고, 반복 입력을 한 번에 처리하는 버튼을 더하는 걸 추천해요. 말씀하신 「{direction}」 중 반복되는 일이 있다면 그것부터 자동화 대상으로 잡아요. 4주 안에 돌아가는 최소 버전을 먼저 만들고 나머지는 그 위에 얹으면 돼요.'
    },
    kanana: {
      title: '한국 생활 맥락',
      text: '저희 생활기획 팀이 이 앱이 하루의 어디에서 쓰이는지 시간표로 그려 봤어요. 아침에 한 번, 이동 중에 한 번, 잠들기 전에 한 번, 이런 식이면 화면이 왜 이렇게 생겼는지 이해가 돼요. 서칭팀이 국내 사용자 후기에서 자주 나오는 불편을 모아 왔고요. ‘{target}’의 장점은 한 손으로 짧게 끝낼 수 있는 화면, 약점은 한국어 입력·결제·알림 같은 생활 도구와 이어지는 부분이 잘 안 보인다는 점이에요. 오마주에서는 짧은 입력 구조는 살리고, 가족·일정·알림과 이어지는 지점을 한 줄로 보여 주면 좋겠어요. 말씀하신 「{direction}」에 생활 조건을 넣으면 계획이 오래 가요.'
    },
    sakana: {
      title: '두 영역 융합',
      text: '저희 기획팀이 ‘{target}’의 구조를 다른 영역의 성공 공식과 붙여 봤어요. 목록 구조에 메모 앱의 빠른 붙여넣기와 가계부의 월별 요약을 합치면, 한 화면에서 기록과 확인이 같이 됩니다. 서칭팀이 그런 조합을 이미 시도한 서비스가 있는지 찾아봤고, 오류탐지 파트가 처음 시도할 때 걸리는 지점을 정리했어요. 이 앱의 장점은 결정에 필요한 정보가 한 화면에 모여 있다는 점, 약점은 그 정보를 오래 쌓아 보는 관점이 없다는 점이에요. 오마주에서는 한 화면 구성은 살리고, 시간이 쌓이면 보이는 요약 화면을 더하는 걸 제안해요. 말씀하신 「{direction}」을 그 조합의 중심에 두면 내 앱만의 색이 생겨요.'
    },
    llama: {
      title: '비용·의존성',
      text: '저희 개발팀이 ‘{target}’을 유료 구독 없이 따라 만들 수 있는 범위부터 봤어요. 화면 구성과 저장은 기기 안에서 끝낼 수 있고, 서버·계정·동기화는 비용과 의존성이 생기는 지점이에요. 기획팀은 그 지점을 나중에 붙일 수 있게 따로 떼어 두자고 했어요. 서칭팀이 비슷한 앱을 직접 만든 사례의 비용을 가져왔고, 오류탐지 파트가 유지비가 새는 부분을 짚어 줬어요. 이 앱의 장점은 핵심 기능이 단순해 직접 만드는 비용이 낮다는 점, 약점은 여러 기기에서 쓸 때 불편하다는 점이에요. 말씀하신 「{direction}」 중 서버가 꼭 필요한 기능은 뒤로 미루는 걸 추천해요.'
    },
    mistral: {
      title: '개인정보·권한',
      text: '저희 안전기획 파트가 ‘{target}’이 어떤 정보를 만지고 어디로 보내는지부터 확인했어요. 화면에서 요구하는 입력, 요청하는 권한, 외부로 나가는 통신, 이 세 가지예요. 서칭팀이 비슷한 앱의 권한 목록을 모아 비교했고, 오류탐지 파트가 과하게 요청된 권한이 있는지 봤어요. 이 앱의 장점은 필요한 입력이 적다는 점, 약점은 권한·통신 내역이 사용자 화면에 잘 드러나지 않는다는 점이에요. 오마주에서는 입력을 최소로 유지하고, 내 데이터가 어디에 있는지 보여 주는 화면을 하나 넣는 걸 제안해요. 말씀하신 「{direction}」을 넣을 때도 민감 정보를 지우는 절차를 먼저 정하면 좋겠어요.'
    },
    muse: {
      title: '이름·메시지',
      text: '저희 메시지기획 팀이 ‘{target}’의 이름이 무엇을 약속하는지, 첫 화면 제목이 그 약속을 지키는지 읽어 봤어요. 서칭팀은 요즘 비슷한 앱들이 쓰는 표현을 모아 왔고, 표현팀은 그중 우리가 쓸 수 있는 말투를 골랐어요. 이 앱의 장점은 한 문장으로 설명되는 분명한 정체성, 약점은 기능이 늘어날수록 그 문장이 흐려진다는 점이에요. 오마주에서는 정체성 문장을 먼저 정하고 화면의 모든 문구를 거기에 맞추는 걸 추천해요. 말씀하신 「{direction}」을 한 줄 소개로 바꿔 보면 내 앱이 무엇인지 바로 드러나요.'
    },
    custom: {
      title: '맞춤 관점',
      text: '저는 {role}의 관점에서 ‘{target}’을 봅니다. 저희 기획팀이 이 관점에서 중요한 판단 기준을 세 줄로 정리했고, 서칭팀이 비슷한 사례를 찾아왔어요. 이 앱의 장점은 판단에 필요한 정보가 한 화면에 모여 있다는 점, 약점은 그 정보가 왜 필요한지 설명이 짧다는 점입니다. 오류탐지 파트는 설명이 없는 정보가 오해를 부를 수 있다고 짚어 줬고요. 오마주에서는 정보 배치는 살리고, 각 정보 옆에 한 줄 이유를 붙이는 걸 제안해요. 말씀하신 「{direction}」을 이 관점의 언어로 다시 적으면 최종 설계가 흔들리지 않아요.'
    }
  };

  const RE_PLUS = {
    chatgpt: '구조를 세 구간으로 나눠 전체 그림이 분명해요.',
    claude: '문장 순서와 일관성 분석이 탄탄해요.',
    gemini: '비교 기준이 명확해서 판단이 쉬워요.',
    perplexity: '사실과 추정을 나눠 과장이 없어요.',
    grok: '약점과 이탈 지점을 정확히 짚어요.',
    openclaw: '실제로 돌아가는 구조로 설명해요.',
    kanana: '생활 맥락이 현실적이에요.',
    sakana: '기존에 없던 조합을 제안해요.',
    llama: '비용과 의존성이 낮아요.',
    mistral: '개인정보와 권한을 먼저 봐요.',
    muse: '정체성과 메시지가 선명해요.',
    custom: '새로운 관점을 더해요.'
  };
  const RE_MINUS = {
    chatgpt: '오마주 이후의 차별점이 약해요.',
    claude: '분석이 신중해 실행안이 늦어요.',
    gemini: '기준 가중치가 주관적일 수 있어요.',
    perplexity: '확인 비용이 들어 결론이 늦어요.',
    grok: '비판에 치우쳐 대안이 적어요.',
    openclaw: '사용자 경험과 브랜딩 관점이 약해요.',
    kanana: '규모 있는 판단에는 좁아요.',
    sakana: '검증되지 않은 발상이 섞여요.',
    llama: '완성도와 성능의 한계가 있어요.',
    mistral: '보안 절차가 늘어 첫 버전이 느려요.',
    muse: '기능과 비용 지표가 약해요.',
    custom: '근거가 추상적일 수 있어요.'
  };
  const RE_FIX = {
    chatgpt: '내 앱에만 있는 기능 1개를 첫 화면에 고정 배치해요',
    claude: '설계 맨 앞에 "내 앱이 아닌 것" 한 줄을 넣어 차별점을 고정해요',
    gemini: '가중치를 내 상황 기준 1개로 줄여 비교를 단순하게 해요',
    perplexity: '확인할 사실을 3개로 제한해 결정을 늦추지 않게 해요',
    grok: '약점마다 그것을 없애는 장치를 짝지어 대안 부족을 보완해요',
    openclaw: '화면 흐름 1개를 골라 4주 최소 버전으로 먼저 완성해요',
    kanana: '주말 2시간짜리 큰 단계를 따로 두어 규모 있는 판단도 가능하게 해요',
    sakana: '새 조합마다 2주 안에 검증할 지표를 하나 붙여요',
    llama: '기기 안 저장으로 먼저 완성하고 동기화는 나중에 붙여요',
    mistral: '권한 최소화 체크리스트 1장을 만들어 첫 버전 속도를 보완해요',
    muse: '정체성 문장을 성공 지표 1개와 연결해요',
    custom: '분석마다 근거 1개와 검증 방법 1개를 붙여요'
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

  /* =========================================================
     v1.2.6 — 새 계열사 산하 AI(codex·sora·claudecode·gemma·notebooklm)의 데모 대본
     ========================================================= */
  Object.assign(PROPOSALS, {
    codex: {
      title: '돌아가는 첫 버전',
      text: '저희 개발팀이 먼저 ‘{topic}’을(를) 실제로 돌려 볼 수 있는 가장 작은 형태를 잡았어요. 무료 도구로 만들 수 있는 부분과 꼭 필요한 부분을 나눠서, 4주 안에 끝나는 순서로 묶었고요. 기획팀은 그 결과를 한 장으로 정리했고, 오류탐지 파트가 처음에 자주 틀리는 지점을 미리 체크리스트로 만들어 줬어요. 말보다 돌아가는 화면이 먼저 남으면 그다음 판단이 쉬워져요.'
    },
    sora: {
      title: '장면으로 보여 주기',
      text: '저희 기획팀이 ‘{topic}’을(를) 사람들이 한 번 보고 이해할 장면 세 개로 나눠 봤어요. 첫 장면은 지금 불편한 모습, 둘째는 이 안을 쓰는 모습, 셋째는 4주 뒤 달라진 모습이에요. 서칭팀이 비슷한 사례의 반응을 모아 왔고, 표현팀이 어색한 말투를 걸러 냈어요. 발표 자료에 이 세 장면만 넣어도 설명이 크게 줄어요.'
    },
    claudecode: {
      title: '고쳐 가며 완성하는 코드',
      text: '저희 개발팀이 ‘{topic}’을(를) 바로 고칠 수 있는 코드로 옮겨 봤어요. 한 번에 다 만들지 않고, 작은 기능 하나를 끝낸 뒤 실제로 눌러 보고 고치는 순서로 갑니다. 기획팀이 무엇을 끝으로 볼지 먼저 정했고, 오류탐지 파트가 빈 입력·중복·연타 같은 흔한 실수를 목록으로 만들어 줬어요. 동작하는 코드가 하나 있으면 회의가 훨씬 빨라져요.'
    },
    gemma: {
      title: '가볍게 돌아가는 최소 구성',
      text: '저희 개발팀이 ‘{topic}’을(를) 큰 모델 없이도 돌아가는 형태로 줄여 봤어요. 꼭 필요한 기능만 남기고, 기기 안에서 처리할 수 있는 일은 밖으로 보내지 않는 구성이에요. 기획팀은 그렇게 줄여도 목적을 잃지 않는지 확인했고, 서칭팀이 비슷한 경량 앱의 유지비를 가져왔어요. 빠르고 싸게 시작하고, 정말 필요한 부분만 나중에 키우는 방식이에요.'
    },
    notebooklm: {
      title: '자료에서 근거만 뽑기',
      text: '저희 서칭팀이 ‘{topic}’에 대해 이미 나와 있는 자료부터 모았어요. 주장과 근거, 확인되지 않은 숫자를 세 칸으로 나눠서 표로 정리했고요. 기획팀은 그중 결정에 꼭 필요한 세 줄만 남겼고, 오류탐지 파트가 출처가 오래된 항목을 표시해 줬어요. 새로 조사할 것보다 이미 있는 자료를 제대로 읽는 쪽이 빠를 때가 많아요.'
    }
  });
  Object.assign(PLUS, {
    codex: '바로 돌려 볼 수 있는 형태로 줄여 줘요.',
    sora: '장면으로 설명해 기억에 남아요.',
    claudecode: '고치는 과정이 현실적이에요.',
    gemma: '큰 비용 없이 시작할 수 있어요.',
    notebooklm: '근거와 출처가 분명해요.'
  });
  Object.assign(MINUS, {
    codex: '전체 기획과 설명이 짧아요.',
    sora: '숫자와 비용 근거가 약해요.',
    claudecode: '큰 그림과 우선순위가 흐려요.',
    gemma: '성능이 필요한 부분엔 부족해요.',
    notebooklm: '새로운 제안보다 정리에 치우쳐요.'
  });
  Object.assign(FIX, {
    codex: '첫 버전 앞에 목표 한 줄과 성공 숫자 하나를 붙여요',
    sora: '장면마다 비용과 일정 숫자를 한 개씩 붙여요',
    claudecode: '고칠 기능을 우선순위 3개로 먼저 줄여요',
    gemma: '성능이 필요한 부분만 유료로 올리는 기준을 미리 정해요',
    notebooklm: '정리한 근거로 새 제안을 한 문장 더 만들어요'
  });
  Object.assign(LENS, {
    codex: '실제로 돌아가는지를 기준으로 보면',
    sora: '사람들이 이해하고 기억하는지를 기준으로 보면',
    claudecode: '고칠 수 있는 코드인지를 기준으로 보면',
    gemma: '가볍고 싸게 돌아가는지를 기준으로 보면',
    notebooklm: '근거가 확인되는지를 기준으로 보면'
  });
  Object.assign(PREFS, {
    codex: ['codex', 'openclaw', 'chatgpt'],
    sora: ['sora', 'muse', 'chatgpt'],
    claudecode: ['claudecode', 'openclaw', 'codex'],
    gemma: ['gemma', 'llama', 'openclaw'],
    notebooklm: ['notebooklm', 'perplexity', 'gemini']
  });
  Object.assign(CONTRIB, {
    codex: '돌아가는 첫 버전과 체크리스트',
    sora: '장면 세 개로 된 설명',
    claudecode: '고치며 완성하는 코드 순서',
    gemma: '경량 구성과 유지 비용',
    notebooklm: '자료에서 뽑은 근거와 출처'
  });

  Object.assign(RE_ANALYSIS, {
    codex: {
      title: '구조·구현 가능성',
      text: '저희 개발팀이 ‘{target}’의 화면을 기능 단위로 나눠 봤어요. 이 중 지금 바로 흉내 낼 수 있는 것과 손이 더 필요한 것을 구분했고요. 기획팀은 그 순서를 4주 일정으로 묶었고, 오류탐지 파트가 처음 만들 때 빠지기 쉬운 예외를 짚어 줬어요. 이 앱의 장점은 기능이 단순해 직접 만들기 쉽다는 점, 약점은 화면 사이 이동이 많다는 점이에요. 말씀하신 「{direction}」은 첫 버전 다음 단계로 두는 걸 추천해요.'
    },
    sora: {
      title: '첫인상·스토리',
      text: '저희 기획팀이 ‘{target}’을(를) 처음 열었을 때 무엇이 보이고 무엇을 시키는지 순서대로 적어 봤어요. 서칭팀은 사람들이 이 앱을 왜 다시 열지 않는지 사례를 모았고, 표현팀이 그 이유를 줄이는 문구를 골랐어요. 이 앱의 장점은 첫 화면이 분명하다는 점, 약점은 처음 쓰는 사람이 다음에 뭘 할지 모른다는 점이에요. 오마주에서는 첫 화면 아래에 “다음에 할 일” 한 줄을 넣는 걸 제안해요. 말씀하신 「{direction}」을 첫 장면에 배치해 보면 좋아요.'
    },
    claudecode: {
      title: '코드 구조·유지보수',
      text: '저희 개발팀이 ‘{target}’의 화면과 저장 방식을 코드 관점에서 나눠 봤어요. 상태를 어디에 두고, 어떤 일이 한곳에 모여 있는지 봤고요. 오류탐지 파트는 예외 처리와 빈 화면이 약한 지점을 짚어 줬어요. 이 앱의 장점은 구조가 단순해 고치기 쉽다는 점, 약점은 기능이 늘면 한 파일이 길어진다는 점이에요. 오마주에서는 기능별로 파일을 나누고, 빈 화면 안내를 넣는 걸 추천해요.'
    },
    gemma: {
      title: '경량화·비용',
      text: '저희 개발팀이 ‘{target}’을(를) 서버 없이 기기 안에서 돌릴 수 있는 범위부터 봤어요. 저장·검색·알림 중 어디까지가 기기 안에서 가능한지 나눴고요. 기획팀은 그 범위를 첫 버전으로 정했고, 서칭팀이 비슷한 앱의 유지비를 가져왔어요. 이 앱의 장점은 핵심 기능이 가볍다는 점, 약점은 여러 기기에서 이어 쓰기 어렵다는 점이에요. 말씀하신 「{direction}」 중 동기화가 필요한 부분은 나중으로 미루는 걸 추천해요.'
    },
    notebooklm: {
      title: '자료·근거 구조',
      text: '저희 서칭팀이 ‘{target}’에 대한 공개 자료를 모아 읽었어요. 무엇이 확인된 사실이고 무엇이 소개 글의 추정인지 나눠 표로 정리했고요. 기획팀은 그중 지금 판단에 필요한 세 줄만 남겼고, 오류탐지 파트가 출처가 오래된 항목을 표시해 줬어요. 이 앱의 장점은 설명이 잘 정리돼 있다는 점, 약점은 사용 후기가 적다는 점이에요. 오마주에서는 쓴 사람의 후기를 한 줄 보여 주는 걸 제안해요.'
    }
  });
  Object.assign(RE_PLUS, {
    codex: '만들 수 있는 순서로 나눠 줘요.',
    sora: '첫인상과 스토리가 분명해요.',
    claudecode: '코드 구조와 수정 지점이 잘 보여요.',
    gemma: '가볍고 싼 구성을 짚어 줘요.',
    notebooklm: '자료와 근거가 분명해요.'
  });
  Object.assign(RE_MINUS, {
    codex: '사용자 경험 평가가 약해요.',
    sora: '기능·비용 분석이 얕아요.',
    claudecode: '화면 흐름 설명이 짧아요.',
    gemma: '확장성 이야기가 빠져요.',
    notebooklm: '새 제안이 적어요.'
  });
  Object.assign(RE_FIX, {
    codex: '첫 버전 다음에 붙일 기능 2개를 미리 적어 둬요',
    sora: '장면마다 실제 화면 문구를 하나씩 넣어요',
    claudecode: '화면 흐름도 한 장을 설계 앞에 붙여요',
    gemma: '나중에 서버로 옮길 부분을 표시해 둬요',
    notebooklm: '정리한 근거로 오마주 기능 1개를 제안해요'
  });
  Object.assign(RE_LENS, {
    codex: '구현 가능성과 일정을 기준으로 보면',
    sora: '첫인상과 기억에 남는지를 기준으로 보면',
    claudecode: '고치기 쉬운 코드인지를 기준으로 보면',
    gemma: '가볍고 싼지를 기준으로 보면',
    notebooklm: '근거가 확인되는지를 기준으로 보면'
  });
  Object.assign(RE_CONTRIB, {
    codex: '구현 순서와 4주 일정',
    sora: '첫 장면과 다음 할 일 안내',
    claudecode: '기능별 파일 나누기',
    gemma: '기기 안 저장과 경량 구성',
    notebooklm: '확인된 근거와 출처 목록'
  });

  /* 받침에 맞춰 조사를 고릅니다: '을(를)' 같은 표기를 실제 조사로 바꿔 줍니다 */
  function pickJosa(word, form) {
    const ch = String(word || '').slice(-1);
    const code = ch.charCodeAt(0);
    let hasFinal = true;
    if (code >= 0xAC00 && code <= 0xD7A3) hasFinal = ((code - 0xAC00) % 28) !== 0;
    else if (/[A-Za-z0-9]/.test(ch)) hasFinal = false;
    if (form === '을(를)') return hasFinal ? '을' : '를';
    if (form === '이(가)') return hasFinal ? '이' : '가';
    if (form === '은(는)') return hasFinal ? '은' : '는';
    if (form === '과(와)') return hasFinal ? '과' : '와';
    return form;
  }

  function josaFix(text) {
    let s = String(text || '');
    s = s.replace(/([가-힣A-Za-z0-9])([」』’\]"'])(을\(를\)|이\(가\)|은\(는\)|과\(와\))/g, function (m, ch, br, f) {
      return ch + br + pickJosa(ch, f);
    });
    s = s.replace(/([가-힣A-Za-z0-9])(을\(를\)|이\(가\)|은\(는\)|과\(와\))/g, function (m, ch, f) {
      return ch + pickJosa(ch, f);
    });
    return s;
  }

  function reFill(text, topic, speaker, opts) {
    const o = opts || {};
    const out = fill(text, topic, speaker)
      .split('{target}').join(o.target || topic)
      .split('{direction}').join(o.direction || '내 앱 방향')
      .split('{compare}').join(o.compare || '비교 대상');
    return josaFix(out);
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
        '<div class="card"><h3>한 화면 · 세 구간 구조</h3><p>첫 화면에서 목적을 찾고, 한 번 누르고, 결과를 바로 확인하는 흐름을 그대로 가져왔어요.</p></div>' +
        '<div class="card"><h3>목록 중심 정보 배치</h3><p>결정에 필요한 정보를 카드 한 줄씩 모아 보여 줍니다.</p></div>' +
        '<div class="card"><h3>짧은 문장의 안내</h3><p>다음에 무엇을 할지 화면이 먼저 말해 줍니다.</p></div>' +
      '</div>\n' +
      '<div class="pane" data-p="add">' +
        '<div class="row"><input id="in" placeholder="내가 더하고 싶은 기능" maxlength="40"><button id="add" type="button">추가</button></div>' +
        '<ul class="list" id="list"></ul>' +
        '<div class="count" id="count">0개</div>\n' +
        '<div class="empty" id="empty">아직 더한 기능이 없어요. 위에 적고 추가를 눌러 보세요.</div>\n' +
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
  function demoCodeDraft(topic, target, design, which, speakerName) {
    const t = String(target || topic || '이 앱');
    const who = speakerName || (which === 'openclaw' ? 'OpenClaw' : 'Claude');
    if (which === 'openclaw') {
      return {
        text: '설계 초안(' + who + ' · 실행 구조 담당)\n' +
          '저희 개발팀이 먼저 상태를 한 곳(S)에 모으고, 화면은 S를 그리기만 하게 만들었어요. 목록·카운터·저장이 같은 값을 보니 서로 어긋나지 않아요.\n' +
          '화면은 상단 요약 → 입력 줄 → 목록 → 하단 실행 막대의 네 구간으로 잡았고, 360px 한 화면에 맞췄어요.\n' +
          '기능은 추가(type="button"), 완료 토글, 삭제, 남은 개수 계산, 빈 화면 안내예요.\n' +
          '오류탐지 파트와 같이 빈 입력·긴 제목·삭제 후 재계산까지 막아 봤어요.\n' +
          '외부 라이브러리 없는 단일 HTML이라, 열자마자 바로 조작할 수 있어요.',
        html: buildCompletedApp(t, design, { which: 'openclaw' })
      };
    }
    return {
      text: '설계 초안(' + who + ' · 전체 구조 담당)\n' +
        '저희 기획팀과 맞춘 목표는 「' + clipText(design, 60) + '」를 한 화면에서 끝내는 앱이에요.\n' +
        '정보 구조는 요약(무엇을 하는 앱인지) → 입력(한 줄) → 목록(카드) → 판단(남은 일·다음 행동) 순서로 잡았어요. 문장은 다음 행동을 먼저 말하고 이유를 뒤에 붙입니다.\n' +
        '기능 명세는 추가·완료·삭제, 남은 개수, 빈 화면 안내, 오류 안내 문구까지 정리했어요.\n' +
        '화면 규칙은 한 손 조작, 버튼 높이 44px 이상, 표는 가로 스크롤입니다.\n' +
        '서칭팀이 비슷한 앱의 문구를 모아 와서 톤을 맞췄고, 이 초안을 다음 단계에서 검증받아 완성 코드로 확정할게요.',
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
      chatgpt: ['설계 의도(한 화면에서 끝내기, 다음 행동 안내)가 초안에 그대로 살아 있어요.', '다만 설계에 있던 "빈 화면 안내"가 Claude 초안에는 문구만 있고 동작이 없어요.', '삭제에 확인 절차가 없어서 실수로 지울 수 있어요.', '요약과 목록 사이 간격이 좁아 360px에서 조금 답답해요.', '빈 화면 안내 동작과 삭제 확인만 보완하면 설계와 잘 맞아요.'],
      claude: ['문장 순서(행동 먼저, 이유 뒤)와 오류 안내 톤이 설계와 잘 맞아요.', 'OpenClaw 초안에는 오류 문구가 아예 없어서 같은 상황에서 말투가 달라져요.', '버튼 이름이 두 초안에서 달라요(추가/넣기). 하나로 맞추면 좋겠어요.', '완료 토글의 취소선 색 대비가 낮아 잘 안 보여요.', '문구 통일과 오류 안내 한 줄을 넣으면 두 초안이 같은 앱이 돼요.'],
      gemini: ['두 초안 모두 네 구간 구조를 지켰고, 설계의 핵심 화면이 그대로 구현됐어요.', 'OpenClaw 초안에는 "남은 개수"가 있는데 Claude 초안에는 없어요.', '필터·정렬은 설계에 없으니 넣지 않은 게 맞아요.', '목록이 길어지면 화면 전체가 스크롤돼서 하단 버튼이 가려질 수 있어요.', 'Claude 초안에 남은 개수를 더하고, 목록만 스크롤되게 하면 균형이 맞아요.'],
      perplexity: ['설계에 적힌 기능 5개 중 4개는 두 초안에서 확인됐어요.', '확인되지 않은 건 "저장"이에요. 새로고침하면 사라지는지 설계에 명시가 없어요.', '두 초안 모두 localStorage를 쓰지 않아서 설계의 저장 약속과 달라요.', '첫 화면에서 무엇을 하는 앱인지 알려 주는 문구가 한 줄 더 있으면 좋겠어요.', '저장을 넣거나 "저장 없음"을 설계에 명시해서 약속과 코드를 맞춰야 해요.'],
      grok: ['첫 화면에서 뭘 해야 할지는 분명해요. 여기까지는 좋아요.', '실패 지점은 빈 입력·긴 입력·연타예요. OpenClaw는 막았고 Claude는 일부만 막았어요.', '연타로 같은 항목이 여러 개 들어가는 문제가 Claude 초안에 남아 있어요.', '모바일에서 하단 버튼이 목록에 가리면 사용자는 앱이 멈춘 줄 알아요.', '연타 방지와 하단 여백만 넣으면 실제로 쓸 만해져요.'],
      openclaw: ['상태를 한 곳에서 관리하는 구조가 두 초안 모두에 있어요.', 'Claude 초안은 추가할 때마다 목록을 통째로 다시 그려서 입력 중 포커스가 풀려요.', '완료 토글 후 남은 개수 재계산이 Claude 초안에서 빠져 있어요.', '삭제할 때 이벤트가 중복 등록될 여지가 있어요.', '렌더를 한 함수로 모으고 카운터를 같은 곳에서 계산하면 해결돼요.'],
      kanana: ['짧게 쓰고 바로 닫는 흐름은 설계와 잘 맞아요.', '한국어 입력에서 조합 중 Enter가 들어가면 빈 항목이 생길 수 있어요.', '알림·일정과 이어지는 부분은 두 초안 모두 없어요.', '글자 크기가 작아서 이동 중에는 보기 어려워요.', '조합 중 입력 처리와 글자 크기 한 단계 상향을 권해요.'],
      sakana: ['한 화면 구성은 살아 있어요. 다만 설계의 "요약"이 두 초안 모두 단순 숫자예요.', '시간이 쌓였을 때 보이는 관점이 빠져 있어요.', '두 초안의 장점(Claude의 문구, OpenClaw의 상태 관리)을 합치면 더 좋아요.', '색과 간격이 기본값이라 내 앱만의 인상이 약해요.', '주간 요약 카드 한 줄과 강조색 하나를 더하면 차별점이 생겨요.'],
      llama: ['외부 라이브러리 없이 단일 HTML이라는 조건을 두 초안 모두 지켰어요.', 'Claude 초안은 폰트·색을 CSS 변수로 두지 않아서 수정이 번거로워요.', '이미지·아이콘 파일 의존이 없어서 배포가 단순해요.', 'JS가 한 덩어리라 나중에 기능을 더할 때 읽기 어려워요.', 'CSS 변수와 함수 분리만 해 두면 유지비가 크게 줄어요.'],
      mistral: ['입력받는 정보가 항목 텍스트 하나뿐이라 설계의 최소 수집 원칙과 맞아요.', '두 초안 모두 localStorage에 저장하지 않아서 개인정보 위험은 낮아요.', '다만 설계의 "저장" 약속과는 어긋나요. 저장한다면 위치와 삭제 방법 안내가 필요해요.', '외부 통신이 전혀 없어서 유출 위험도 없어요.', '저장을 넣는다면 "이 기기에만 저장됨" 한 줄을 화면에 보여 주세요.'],
      muse: ['첫 화면 문구가 행동을 먼저 말하는 점이 설계와 잘 맞아요.', '앱 이름과 약속 문장이 두 초안에 없어서 정체성이 약해요.', '완료했을 때의 성취감을 주는 표현이 부족해요.', '색이 기본 보라 하나라 기억에 잘 남지 않아요.', '이름·한 줄 소개·완료 축하 문구를 넣으면 같은 기능도 다르게 느껴져요.'],
      custom: ['설계의 핵심 흐름은 초안에 잘 들어가 있어요.', '설계에 있던 예외 처리 두 가지가 빠져 있어요.', '두 초안의 동작이 조금 달라서 어느 쪽이 맞는지 설계만으로는 판단이 어려워요.', '화면 밀도가 높아서 처음 쓰는 사람에게는 부담이에요.', '예외 처리와 동작 통일을 먼저 하고, 안내를 한 줄 더하면 좋아요.']
    }[pid] || null;
    if (!share) return '다들 수고했어요. 저희 팀이 설계와 초안을 하나씩 대조해 봤는데, 핵심 기능은 잘 들어가 있고 예외 처리와 문구 통일만 남았어요. 그것만 맞추면 바로 써도 되겠어요.';
    return '[' + name + ' 검증]\n' +
      '다들 수고했어요. 저는 두 초안을 설계와 하나씩 맞춰 봤어요. ' + share[0] + ' ' +
      share[1] + ' ' + share[2] + ' ' + share[3] + ' 그래서 ' + share[4];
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
      '      cb.setAttribute("aria-label","완료");cb.addEventListener("change",function(){it.done=!it.done;render();say(it.done?"완료로 옮겼어요":"남은 일로 되돌렸어요");});\n' +
      '      var sp=document.createElement("span");sp.className="t";sp.textContent=it.text;\n' +
      '      var x=document.createElement("button");x.type="button";x.className="x";x.textContent="×";x.setAttribute("aria-label","삭제");\n' +
      '      x.addEventListener("click",function(){if(!confirm("이 항목을 지울까요?"))return;S.items.splice(i,1);render();say("지웠어요");});\n' +
      '      li.appendChild(cb);li.appendChild(sp);li.appendChild(x);list.appendChild(li);\n' +
      '    });\n' +
      '    var done=S.items.filter(function(i){return i.done}).length;\n' +
      '    sAll.textContent=S.items.length;sDone.textContent=done;sLeft.textContent=S.items.length-done;\n' +
      '    empty.style.display=S.items.length?"none":"block";\n' +
      '  }\n' +
      '  function add(){\n' +
      '    var v=(inp.value||"").trim();\n' +
      '    if(!v){say("할 일을 먼저 적어 주세요");inp.focus();return;}\n' +
      '    if(S.items.some(function(i){return i.text===v&&!i.done})){say("이미 있는 항목이에요");return;}\n' +
      '    S.items.push({text:v,done:false});inp.value="";render();say("추가했어요");\n' +
      '  }\n' +
      (o.bug
        ? '  document.getElementById("add-btn").addEventListener("click",add);\n'
        : '  var addBtn=document.getElementById("add");if(addBtn){addBtn.addEventListener("click",add);}\n') +
      '  inp.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();add();}});\n' +
      '  document.getElementById("done-all").addEventListener("click",function(){\n' +
      '    var left=S.items.filter(function(i){return !i.done});\n' +
      '    if(!left.length){say("남은 일이 없어요");return;}\n' +
      '    left.forEach(function(i){i.done=true});render();say(left.length+"개를 완료로 바꿨어요");\n' +
      '  });\n' +
      '  S.items=[{text:"첫 화면 구조 그대로 가져오기",done:true},{text:"내 기능 하나 더하기",done:false},{text:"주 1회 점검 날짜 잡기",done:false}];\n' +
      '  render();\n' +
      '})();\n' +
      '</script>\n</body>\n</html>';
  }

  /* v1.3.0 — 데모 4-4 수정: 없는 id 참조를 실제 id로 바꾸고 null 가드를 넣습니다. */
  function demoFixApp(html) {
    return String(html || '')
      .replace(/document\.getElementById\("add-btn"\)\.addEventListener\("click",add\);/, 'var addBtn=document.getElementById("add");if(addBtn){addBtn.addEventListener("click",add);}')
      .replace(/document\.getElementById\('add-btn'\)\.addEventListener\('click',add\);/, 'var addBtn=document.getElementById("add");if(addBtn){addBtn.addEventListener("click",add);}');
  }

  window.DEBATE_DEMO = {
    /* ---------- v1.2.5 · 역설계 · 벤치마킹 · 오마주 ---------- */
    reverseOpening: function (target, panel, rounds) {
      const n = (panel || []).length;
      const t = (target && (target.targetName || target.targetUrl)) || '분석 대상';
      const files = (target && target.files) || [];
      return '역설계 · 벤치마킹 · 오마주 모드예요. 대상은 ‘' + t + '’' +
        (files.length ? ' (첨부 파일 ' + files.length + '개)' : '') + '이고, ' + n + '명의 대표가 팀을 데리고 세 단계를 거칩니다. ' +
        '1단계에서는 각 팀의 서칭·기획 파트가 대상의 구조·기능·장단점을 뜯어보고, 2단계에서는 ' + rounds + '라운드에 걸쳐 오마주 전략을 서로 비판해요. ' +
        '3단계에서는 비교표와 함께, 맨 앞에 어려운 말 없는 쉬운 설명, 뒤에는 살릴 장점·없앨 단점·더할 기능을 담은 내 앱 설계와 바로 눌러볼 실행 시안까지 정리해 드립니다.';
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
        return '[' + p.label + '] ' + p.name + ' 쪽 「' + p.title + '」, 저는 좋게 봤어요. ' + plus +
          ' 다만 ' + minus + ' 그래서 ' + fix + ', 이렇게 보완하면 어떨까요?';
      });

      const pick = round === 1 ? pickFor(pid, proposals) : aggregateLeader(proposals);
      const lens = RE_LENS[pid] || RE_LENS.custom;
      const second = proposals.find(function (p) { return p.label !== pick.label; });
      const mergeLine = second
        ? '  ' + second.name + '의 「' + (RE_CONTRIB[second.presetId] || RE_CONTRIB.custom) + '」도 같이 살리고 싶어요.'
        : '';
      const lead = round === 1 ? lens : '앞선 비평에서 가장 자주 언급된 안이어서 ' + lens;
      lines.push('[내 추천] ' + pick.label + ' — ' + lead + ' ' + pick.name + '의 「' + pick.title + '」을 뼈대로 삼는 게 좋아요.' + mergeLine);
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

      const easy = '‘' + tname + '’을(를) 그대로 베끼는 게 아니라, 잘 만든 부분을 골라 내 것으로 다시 짓는 작업이에요. ' +
        '여러 AI가 구조와 기능을 뜯어보고, "이건 살리면 좋겠어요", "이건 우리 앱엔 필요 없어요" 하면서 장단점을 나눈 뒤 하나의 설계로 합쳤어요. ' +
        '그래서 아래 설계에는 무엇을 가져오고 무엇을 바꿀지가 한눈에 들어옵니다. ' +
        '실행 단계의 맨 위 한 줄만 오늘 해보면 되고, 4주 뒤에 숫자를 보고 계속할지 정하면 돼요.' +
        (noteJoined ? ' 말씀하신 「' + noteJoined + '」도 설계에 넣었어요.' : '');

      const mdRev = '## 🌱 아주 쉬운 설명\n' + easy + '\n\n' +
        '## 📊 벤치마킹 비교표\n' + table + '\n' +
        '## 🏆 최종 선정\n**선정: ' + winner.label + ' — ' + winner.name + '의 「' + winner.title + '」**\n' +
        '저는 ' + winner.name + '의 이 분석이 제일 마음에 들었어요. ' +
        '가장 많은 추천을 받았고, ' + String(wPlus).replace(/\.$/, '') + '는 점이 결정적이었거든요. ' +
        '혼자서는 약해서 ' + second.name + '의 「' + sMerge + '」와 ' + third.name + '의 「' + tMerge + '」도 같이 살립니다.\n\n' +
        '## 🛠️ 오마주 최종 설계\n### 내 앱 이름: ‘' + clipText(tname, 16) + ' 오마주’\n' +
        '**한 줄 요약**: ' + dirLine + '\n\n' +
        '**이 장점은 살립니다**: ' + wMerge + ' (기본 구조) + ' + sMerge + ' (보완 장치) + ' + tMerge + ' (검증 절차).\n' +
        '**이 단점은 없앱니다**: ' + winner.label + '은 ' + wFix + ', ' + second.label + '은 ' + sFix + ', ' + third.label + '은 ' + tFix + '.\n' +
        '**여기에 더합니다**: ' + dirLine + '\n\n' +
        '**핵심 구성**\n' +
        '1. **첫 화면**: 살릴 구조를 세 구간으로 배치하고, 한 줄 소개를 맨 위에 둬요.\n' +
        '2. **핵심 기능**: ' + wMerge + ' — ' + wPlus + '\n' +
        '3. **차별 기능**: ' + dirLine + '\n' +
        '4. **판단 기준**: 4주 뒤 숫자를 보고 계속·수정·중단을 정해요.\n\n' +
        '**실행 단계**\n' +
        '- 1주차: 살릴 구조 3개를 한 화면에 배치하고 문구를 정해요\n' +
        '- 2~3주차: 차별 기능 1개를 실제로 움직이게 만들고 반응을 기록해요\n' +
        '- 4주차: 중간 판단 — 계속, 수정, 중단 중 하나\n' +
        '- 5~12주: 남은 장점을 합쳐 넓히고 결과를 문서로 남겨요\n\n' +
        '**기대 효과와 리스크 관리**\n' +
        '이미 검증된 구조에서 출발하니 첫 화면에서 헤매는 시간이 줄어요. 리스크는 “남의 앱처럼 보이는 것”이라, 이름·문구·색을 새로 만들고 기능은 내 목적에 맞는 것만 남기면 됩니다. 매주 남은 일과 걸린 시간을 확인해서 기준을 넘으면 바로 줄여요.\n\n' +
        '## 🚀 바로 실행 (HTML)\n' +
        '살릴 장점 세 가지와 내가 더한 기능을 그대로 눌러볼 수 있는 단일 HTML 시안입니다. 위아래의 **🚀 지금 실행해 보기**를 누르면 바로 실행됩니다.\n\n' +
        '```html\n' + buildReversePrototype(tname, tname, dirLine) + '\n```';
      return josaFix(mdRev);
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
      return demoCodeDraft(o.topic || '', o.target, o.design || '', o.which || 'claude', o.speaker || '');
    },

    codeReview: function (opts) {
      const o = opts || {};
      return demoCodeReview(o.topic || '', o.design || '', o.speaker, o.designs || []);
    },

    codeFinal: function (opts) {
      const o = opts || {};
      const t = String(o.target || o.topic || '내 앱');
      const design = String(o.design || '한 화면에서 끝내는 앱');
      const notes = (o.notes || []).map(function (n) {
        return typeof n === 'string' ? n : ((n && n.text) || '');
      }).map(function (s) { return String(s).replace(/\s+/g, ' ').trim(); }).filter(Boolean);
      const text = '**최종 완성 확정**\n' +
        '· 두 초안의 공통 구조를 뼈대로 삼았어요.\n' +
        '· 전원 검증에서 나온 지적을 모두 반영: 빈 입력·중복 입력 차단, 삭제 확인, 남은 일 재계산, 문구 통일, 버튼 높이 44px 이상, 목록만 스크롤.\n' +
        (notes.length ? '· 내 의견 「' + notes.slice(0, 2).join(' · ') + '」을(를) 화면 구성과 버튼 동작에 먼저 넣었어요.\n' : '') +
        '· 완성 코드는 외부 라이브러리 없는 단일 HTML이며, 모바일 360px에서 한 화면에 핵심이 들어옵니다.';
      /* v1.3.0 — 데모는 4-3 완성본에 작은 실제 결함(없는 id 참조)을 하나 남겨 두고,
         4-4 시뮬레이션이 그것을 잡아 고치는 흐름을 그대로 보여 줍니다. */
      return { text: text, html: buildCompletedApp(t, design, { which: 'final', bug: true }) };
    },

    /* ---------- v1.3.0 · 4-4 시뮬레이션 문제 재분석 · 자동 수정 ---------- */
    codeFix: function (opts) {
      const o = opts || {};
      const html = String(o.html || '');
      const fixed = demoFixApp(html);
      const n = (o.errors || []).length;
      const text = '**[4-4 재분석 · 수정]**\n' +
        '1차 시뮬레이션에서 스크립트가 첫 줄에서 멈춘 걸 찾았어요.' +
        (n ? ' 리포트에 남은 문제 ' + n + '건을 하나씩 원인까지 짚어 봤어요.' : '') + '\n' +
        '· 원인: `document.getElementById("add-btn")` — 화면에 있는 버튼 id는 `add`인데 없는 id를 찾았어요. 그래서 null이 나왔고, 그 null에 addEventListener를 붙이려다 TypeError로 스크립트가 중단됐어요.\n' +
        '· 그 아래 render()까지 가지 못해 목록·카운터가 0으로 멈춰 있었고, 추가·완료·삭제 버튼도 반응하지 않았어요.\n' +
        '· 수정: id를 `add`로 맞추고, 그 자리에 null 가드를 넣었어요. 예시 3건이 처음부터 보이고 모든 버튼이 다시 동작합니다.\n' +
        '```html\n' + fixed + '\n```';
      return { text: text, html: fixed };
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
      return '오늘 주제는 ‘' + topic + '’이에요. 각 AI는 혼자 오지 않고 기획·개발·서칭·오류탐지 팀을 데리고 나옵니다. ' +
        n + '명의 대표가 서로 보지 않고 각자 팀 결과로 제안서를 만들고, 2단계에서는 장점은 더 살리고 단점은 없애는 보강안을 ' +
        rounds + '라운드에 걸쳐 주고받으며 추천안을 좁혀요. 마지막 3단계에서 비교표와 함께, 맨 앞에는 어려운 말 없는 쉬운 설명, 뒤에는 바로 눌러볼 화면까지 정리해 드립니다. 도중에 의견을 보태 주시면 가장 먼저 반영할게요.';
    },

    proposal: function (opts) {
      const speaker = opts.speaker || {};
      const item = PROPOSALS[speaker.presetId] || PROPOSALS.custom;
      return {
        title: item.title,
        text: reFill(item.text, opts.topic, speaker, {})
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
        return '[' + p.label + '] ' + p.name + ' 쪽 「' + p.title + '」, 저는 좋게 봤어요. ' + plus +
          ' 다만 ' + minus + ' 그래서 ' + fix + ', 이렇게 보완하면 어떨까요?';
      });

      const pick = round === 1 ? pickFor(pid, proposals) : aggregateLeader(proposals);
      const lens = LENS[pid] || LENS.custom;
      const second = proposals.find(function (p) { return p.label !== pick.label; });
      const mergeLine = second
        ? '  ' + second.name + '의 「' + (CONTRIB[second.presetId] || CONTRIB.custom) + '」도 같이 살리고 싶어요.'
        : '';
      const lead = round === 1
        ? lens
        : '앞선 비평에서 가장 많이 언급된 안이어서 ' + lens;
      lines.push('[내 추천] ' + pick.label + ' — ' + lead + ' ' + pick.name + '의 「' + pick.title + '」이 제일 끌려요.' + mergeLine);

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
      const who = (opts.panel || []).slice(0, 3).map(function (a) { return a.name; }).filter(Boolean).join('·');
      const easy = (who ? who + ' 같은 친구들이' : '여러 AI가') + ' 각자 아이디어를 내고, 서로 "이건 좋네요, 저는 여기만 보태 볼게요" 하면서 좋은 점은 모으고 나쁜 점은 없앤 결과예요. ' +
        '그래서 "' + topic + '"을(를) 실제로 해보려면 무엇부터 하면 되는지가 이 한 장에 담겨 있어요. ' +
        '아래 실행 단계의 맨 위 한 줄만 오늘 해보면 되고, 4주 뒤에 숫자를 보고 계속할지 그만둘지 정하면 됩니다.' +
        (noteJoined ? (refine ? ' 다시 다듬은 이번 판에는 ' : ' 여기에 ') + '말씀하신 「' + noteJoined + '」도 함께 넣었어요.' : '');

      const noteDesign = notes.length
        ? '**내 의견 반영**\n' + notes.map(function (t, i) {
            return (i + 1) + '. 「' + t + '」 → 최종 설계와 실행 단계에 우선 반영했어요.';
          }).join('\n') + '\n\n'
        : '';

      const mdNormal = '## 🌱 아주 쉬운 설명\n' + easy + '\n\n' +
        '## 📊 각 안 비교표\n' + table + '\n' +
        '## 🏆 최종 선정\n**선정: ' + winner.label + ' — ' + winner.name + '의 「' + winner.title + '」**\n' +
        '저는 ' + winner.name + '의 이 안이 제일 마음에 들었어요. ' +
        '가장 많은 추천을 받았고, ' + wPlus.replace(/\.$/, '') + '는 점이 다른 안과 비교해 결정적이었거든요. ' +
        '혼자서는 약한 부분이 있어서 ' + second.name + '의 「' + sMerge + '」, ' + third.name + '의 「' + tMerge + '」도 같이 살립니다.\n\n' +
        '## 🛠️ 장점 보강 · 단점 제거 설계안\n### ‘' + topic + '’ 통합 실행안 — "' + winner.title + ' 기반"\n' +
        '**한 줄 요약**: 기본 뼈대는 「' + winner.title + '」이고, 여기에 ' + second.title + '의 장점과 ' + third.title + '의 장점을 더하고 비교표의 약점은 보강 장치로 없앤 실행안이에요.\n\n' +
        '**장점은 이렇게 합칩니다**: ' + wMerge + ' (기본 구조) + ' + sMerge + ' (보완 장치) + ' + tMerge + ' (검증 절차).\n' +
        '**단점은 이렇게 없앱니다**: ' + winner.label + '은 ' + wFix + ', ' + second.label + '은 ' + sFix + ', ' + third.label + '은 ' + tFix + '.\n\n' +
        noteDesign +
        '**핵심 구성**\n' +
        '1. **기본 구조**: ' + wMerge + ' — ' + wPlus + '\n' +
        '2. **보완 장치**: ' + sMerge + ' — ' + (PLUS[second.presetId] || '') + '\n' +
        '3. **검증 절차**: ' + tMerge + ' — ' + (PLUS[third.presetId] || '') + '\n' +
        '4. **판단 기준**: 4주 뒤 숫자를 보고 계속·수정·중단을 정해요.\n\n' +
        '**실행 단계**\n' +
        '- 1주차: 목표를 한 문장으로 정하고, 성공·실패 기준을 숫자로 맞춰요\n' +
        '- 2~3주차: 가장 싼 실험을 해 보고 반응과 비용을 기록해요\n' +
        '- 4주차: 중간 판단 — 계속, 수정, 중단 중 하나를 골라요\n' +
        '- 5~12주: 남은 장점을 합쳐 넓히고, 결과를 문서로 남겨요\n\n' +
        '**기대 효과와 리스크 관리**\n' +
        '한 AI의 시각에 갇히지 않고, 서로 다른 장점을 실제 결과물로 합쳤어요. 리스크는 일이 커지는 것이라 매주 비용과 시간을 확인하고, 실패 기준을 넘으면 바로 멈추면 됩니다.' +
        (noteJoined ? ' 말씀하신 의견은 실행 단계와 판단 기준에 먼저 넣었어요.' : '') + '\n' +
        '**다음에 챙길 것**: 2주 뒤에 실제로 써 보고 불편한 점을 적어 두고, 예산이 넘으면 무엇을 먼저 줄일지 정해 보면 좋아요.\n\n' +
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
      return josaFix(mdNormal);
    },

    /* =========================================================
       v1.2.8 — 💬 결론 뒤 이어서 대화(연속 대화) 데모 답변
       질문의 결을 읽어, 앞선 토론의 주제·결론을 기억한 사람처럼 답합니다.
       ========================================================= */
    /* =========================================================
       v1.2.9+ — 📂 산하 에이전트 보고 자료 · 🆕 회의 중 자체 신설
       ========================================================= */
    agentReports: function (opts) {
      const o = opts || {};
      const topic = String(o.topic || '이 주제');
      const kind = o.kind === 'critique' ? '비평' : '제안';
      return [
        { role: '기획', text: '「' + clipText(topic, 40) + '」의 목표를 한 문장으로 정리하고, 성공·실패 기준을 숫자로 맞췄어요.' },
        { role: '개발', text: '4주 안에 끝나는 범위로 화면 2개·저장·목록까지 잘라 봤고, 버튼 높이는 44px로 잡았어요.' },
        { role: '서칭', text: '비슷한 사례 3개와 무료 도구 한도를 확인해 비용이 새는 지점을 표시했어요.' },
        { role: '오류탐지', text: '빈 입력·중복·연타·긴 제목에서 깨지는 경우를 미리 막아 두었어요. 이번 ' + kind + '에서도 같은 기준으로 다시 봤습니다.' }
      ];
    },

    newAgents: function (opts) {
      const topic = String((opts && opts.topic) || '');
      const list = [];
      if (/보안|개인정보|결제|금융|계좌|카드|비밀번호/.test(topic)) {
        list.push({ role: '보안검토', fresh: true, reason: '개인정보·결제 정보를 다루는 주제라 권한과 저장 방식을 먼저 봐야 해요.', text: '권한 최소화·암호화 저장·화면 가리기 체크리스트를 만들어 왔어요.' });
      }
      if (/앱|화면|디자인|UI|UX|사용성|체크리스트/.test(topic)) {
        list.push({ role: 'UX디자인', fresh: true, reason: '폰에서 바로 쓰는 화면이라 손이 덜 가는 동선이 중요해요.', text: '한 손 조작·44px 버튼·빈 화면 안내의 세 원칙으로 화면을 정리했어요.' });
      }
      if (/데이터|통계|분석|지표|매출/.test(topic)) {
        list.push({ role: '데이터분석', fresh: true, reason: '숫자로 판단할 기준이 필요해 보여요.', text: '봐야 할 지표 3개와 주간 측정 주기를 정해 왔어요.' });
      }
      if (/마케팅|홍보|판매|광고|고객/.test(topic)) {
        list.push({ role: '마케팅', fresh: true, reason: '만든 뒤 알리는 방법까지 같이 정해야 해요.', text: '첫 100명에게 닿는 채널 2개와 메시지 초안을 준비했어요.' });
      }
      if (/계약|법|약관|규제|세금|보험/.test(topic)) {
        list.push({ role: '법률·약관', fresh: true, reason: '약관·규제 문구를 잘못 쓰면 나중에 문제가 돼요.', text: '필수 고지 문구와 피해야 할 표현을 정리해 왔어요.' });
      }
      if (!list.length) {
        list.push({ role: '현장검증', fresh: true, reason: '실제로 써 보는 사람의 관점이 빠져 있었어요.', text: '가족에게 3일만 써 보게 하고 불편한 점을 적는 검증 계획을 가져왔어요.' });
      }
      return list.slice(0, 2);
    },

    followup: function (opts) {
      const o = opts || {};
      const q = String(o.question || '').replace(/\s+/g, ' ').trim() || '이어서 이야기해 줄래?';
      const topic = String(o.topic || o.target || '이 주제');
      const notes = (o.notes || []).map(function (n) {
        return typeof n === 'string' ? n : ((n && n.text) || '');
      }).map(function (s) { return String(s).replace(/\s+/g, ' ').trim(); }).filter(Boolean);
      const result = String(o.result || '');
      const wm = result.match(/선정\s*[:：]\s*\**\s*([^\n*]{2,60})/);
      const winner = wm ? wm[1].trim() : '';
      const turn = (o.history || []).filter(function (m) { return m && m.role === 'user'; }).length;

      const isBudget = /예산|돈|비용|가격|만원|원\b|싸게|저렴|줄이/.test(q);
      const isTime = /일정|기간|언제|시간|주\b|개월|빨리|미루/.test(q);
      const isCompare = /비교|다른|대신|말고|차이|장단점|어느 쪽/.test(q);
      const isCode = /코드|앱|만들|구현|화면|디자인|개발|버튼/.test(q);
      const isNext = /다음|뭐부터|무엇부터|할 일|이어서|계속|순서/.test(q);
      const isRisk = /위험|실패|문제|걱정|리스크|막히/.test(q);
      const isTranslate = /영어|일본어|중국어|번역|외국어|english|japanese|chinese/i.test(q);

      const head = '오, 「' + clipText(q, 56) + '」 좋은 질문이에요. 아까 ' + topic +
        (winner ? ' 토론에서 ' + winner + ' 쪽으로 정했던 결론' : ' 토론에서 정한 결론') +
        '은 그대로 두고, 말씀하신 부분만 이렇게 바꿔 보면 됩니다.';

      let body;
      if (isTranslate) {
        body = '영어로도 짧게 정리해 볼게요.\nThe plan is simple: start with one screen, keep the budget under 300,000 won, and test it with your family this weekend.\n\n바꾸고 싶은 부분이 있으면 한국어로 다시 말씀해 주세요.';
      } else if (isBudget) {
        body = '먼저 화면을 3개에서 2개로 줄이면 돈이 가장 많이 빠져요. 첫 주에는 저장·목록까지만 만들고, 공유나 통계는 두 번째로 미뤄 두면 됩니다.\n' +
          '바깥 서비스에 내는 돈은 월 1만 원 아래로 잡고 무료 한도 안에서 먼저 돌려 보세요. 예산이 30만 원이라면 절반은 남겨 두고, 남은 돈은 꼭 필요한 부분에만 쓰는 게 안전해요.';
      } else if (isTime) {
        body = '4주 계획을 2주로 줄이면 1주차에 화면 하나, 2주차에 저장과 확인만 하면 돼요. 시간이 급할수록 “일단 되는 한 줄”을 먼저 만들어 보는 게 좋습니다.\n' +
          '대신 공유·통계·꾸미기는 과감히 뒤로 빼 두세요. 2주 안에 끝나야 끝까지 갈 수 있어요.';
      } else if (isCompare) {
        body = '지금 결론은 “빠르게 써 보는 쪽”에 가까워요. 다른 방식은 처음부터 제대로 만드는 쪽인데, 3주쯤 걸리는 대신 손이 덜 가요.\n' +
          '제 판단으로는 지금은 빠른 쪽으로 먼저 써 보고, 마음에 드는 부분만 다른 방식에서 하나씩 가져오는 게 제일 편해요.';
      } else if (isCode) {
        body = '결론의 구조를 그대로 코드로 옮기면 화면 1개, 목록, 저장 버튼이면 충분해요. 버튼은 44px 이상으로 두고 목록만 스크롤되게 하면 폰에서 쓰기 편합니다.\n' +
          '바꾸고 싶은 화면이 있으면 “첫 화면에 무엇이 보여야 하는지” 한 줄로 알려 주세요. 그 한 줄을 기준으로 다시 맞춰 볼게요.';
      } else if (isNext) {
        body = '오늘은 세 개만 하면 돼요. 1) 목표를 한 문장으로 적기 2) 첫 화면 하나 만들기 3) 쓸 사람 한 명에게 보여 주기.\n' +
          '이 셋이 끝나면 그다음에 뭘 할지는 저절로 보여요. 지금은 넓히기보다 한 바퀴를 끝내는 게 먼저예요.';
      } else if (isRisk) {
        body = '가장 큰 위험은 “만들다가 지치는 것”이에요. 2주 안에 끝나는 범위로 자르고, 안 되면 멈추는 기준을 숫자로 정해 두면 마음이 편해집니다.\n' +
          '그리고 혼자 다 하려고 하지 마세요. 한 화면씩 끝내고 보여 주는 방식이 오래 갑니다.';
      } else {
        body = '결론의 큰 틀은 그대로 두고, 지금 물어보신 부분만 바꾸면 설계가 크게 흔들리지 않아요.\n' +
          '바꿀 부분을 한 문장으로 적어 주시면, 그 문장을 기준으로 화면과 순서를 다시 맞춰 볼게요.';
      }

      const noteLine = notes.length
        ? '\n\n전에 말씀하신 「' + clipText(notes.slice(-2).join(' · '), 80) + '」도 그대로 반영돼 있어요.'
        : '';
      const tail = '\n\n나중에 실제로 며칠만 써 보고 불편한 점을 한 줄씩 적어 두면 좋아요. 그걸 보면 다음에 뭘 고칠지 바로 보여요.';
      const turnLine = turn >= 2 ? '\n\n앞에서 나눈 이야기도 다 기억하고 있어요. 이어서 편하게 물어보세요.' : '';
      return josaFix(head + '\n\n' + body + noteLine + tail + turnLine);
    }
  };
})();
