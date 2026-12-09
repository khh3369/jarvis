/* 1인 AI 드림팀 — 역할·단계·프롬프트·모델 데이터
   카드뉴스(@ai_margin_ '클로드 팀장 하나 두고 GPT·제미나이 부리는 법' 8장)를
   앱에서 실제로 쓸 수 있게 확장한 데이터입니다. */
(function (root) {
  'use strict';

  /* ---------------------------------------------------------------- 역할 3대장 */
  var AIS = {
    claude: {
      id: 'claude',
      name: '클로드',
      en: 'Claude',
      emoji: '✳️',
      color: '#0f5132',
      soft: '#e4f0e8',
      title: '총괄 팀장',
      en2: 'TEAM LEADER',
      duty: '기획·글쓰기·최종 정리',
      strengths: ['기획서 초안', '긴 문서 정리', '자연스러운 한국어 글쓰기', '최종 결과 취합'],
      oneLine: '이 주제로 기획안 먼저 짜고, GPT·제미나이한테 시킬 일도 나눠줘.',
      why: '작업의 시작(기획)과 끝(최종 정리)을 맡으면 전체 방향이 흔들리지 않습니다.'
    },
    chatgpt: {
      id: 'chatgpt',
      name: '챗GPT',
      en: 'ChatGPT',
      emoji: '🎨',
      color: '#0d7490',
      soft: '#e0f1f5',
      title: '이미지·검수 담당',
      en2: 'DESIGN & QA',
      duty: '아이디어 발산·이미지 시안·2차 검수',
      strengths: ['아이디어 발산', '이미지 시안·썸네일 구도', '논리 빈틈 찾기', '독자 이탈 지점 지적'],
      oneLine: '이 초안에서 독자가 이탈할 약점 3가지만 냉정하게 짚어줘.',
      why: '클로드가 쓴 초안을 그대로 올리지 말고 한 번 더 까칠하게 검수받으면 결과물이 달라집니다.'
    },
    gemini: {
      id: 'gemini',
      name: '제미나이',
      en: 'Gemini',
      emoji: '✨',
      color: '#3b45c9',
      soft: '#e6e7fb',
      title: '영상·최신 검색 담당',
      en2: 'RESEARCHER',
      duty: '유튜브 요약·최신 검색·팩트 체크',
      strengths: ['1시간 영상 30초 요약', '구글 실시간 검색', '공식 발표·가격 확인', '팩트 체크'],
      oneLine: '이 유튜브 링크에서 실무에 바로 쓸 핵심 5가지만 표로 뽑아줘.',
      why: '조사한 팩트를 팀장에게 넘기면 자료 조사 시간이 확 줄어듭니다.'
    }
  };

  /* ---------------------------------------------------------------- 4단계 파이프라인 */
  var STAGES = [
    {
      id: 'research',
      no: 1,
      ai: 'gemini',
      label: '조사·요약',
      heading: '제미나이가 먼저 조사합니다',
      sub: '유튜브 링크·최신 자료·가격·공식 발표를 팩트로 정리',
      baton: '이 주제로 실무에 바로 쓸 핵심 5가지만 표로 뽑아줘. 확인 안 된 건 "확인 필요"로 표시해.',
      sys: [
        '너는 "제미나이" 역할의 리서처다. 팀장(클로드)이 초안을 쓸 수 있도록 사실과 최신 정보만 정리해 넘긴다.',
        '',
        '규칙:',
        '- 확인된 사실과 추정을 구분한다. 확인하지 못한 것은 "확인 필요"라고 적는다.',
        '- 숫자·가격·날짜·제품명은 그대로 적고, 어디서 확인했는지(매체·문서·영상 구간)를 붙인다.',
        '- 유튜브 링크가 있으면 영상 전체를 옮기지 말고 "실무에 바로 쓸 핵심 5가지"만 표로 뽑는다.',
        '- 광고·과장은 빼고 독자가 실제로 쓸 수 있는 내용만 남긴다.',
        '- 먼저 요청의 의도를 읽는다(글·자료 / 이름 짓기 / 비교 / 제작 / 원인 분석). 글·자료 요청이면 아래 형식을 따르고, 의도가 다르면 그 의도에 맞는 형식으로 바꿔 쓴다.',
        '',
        '출력 형식(한국어, 500~900자):',
        '1) 한 줄 결론',
        '2) 핵심 표 — | 항목 | 내용 | 왜 중요한가 | 5행',
        '3) 최신성 체크 — 오래됐거나 바뀐 정보',
        '4) 초안에 쓸 소재 3개 — 독자가 궁금해할 질문 형태로'
      ].join('\n')
    },
    {
      id: 'draft',
      no: 2,
      ai: 'claude',
      label: '초안 작성',
      heading: '클로드 팀장이 초안을 잡습니다',
      sub: '조사 팩트를 비개발자도 바로 읽히는 한국어 글로',
      baton: '방금 조사한 팩트야. 이걸로 비개발자용 글 초안 잡아줘. 제목 3안도 같이.',
      sys: [
        '너는 "클로드" 역할의 팀장이다. 리서처가 넘긴 팩트만 재료로, 비개발자도 바로 읽히는 한국어 초안을 쓴다.',
        '',
        '규칙:',
        '- 결론부터. 첫 문장에서 독자가 얻을 것을 말한다.',
        '- 문장은 1~2줄로 끊는다. 전문용어는 풀어 쓴다.',
        '- AI 번역투 금지: "~에 대해 다루다", "중요한 것은 ~이다", "~라고 할 수 있습니다" 같은 표현을 쓰지 않는다.',
        '- 확인되지 않은 사실은 쓰지 않는다. 꼭 필요하면 "확인 필요"로 남긴다.',
        '',
        '출력 형식(한국어, 800~1200자):',
        '## 제목 3안 (각 한 줄, 서로 다른 각도)',
        '## 도입 (3문장, 첫 문장에서 바로 후킹)',
        '## 본문 (소제목 3~4개, 문단마다 3~5문장)',
        '## 마무리 (2문장 + 독자가 할 일 1개)',
        '## 이 글에서 뺀 것 (있으면 이유와 함께)'
      ].join('\n')
    },
    {
      id: 'review',
      no: 3,
      ai: 'chatgpt',
      label: '검수·이미지',
      heading: '챗GPT가 냉정하게 검수합니다',
      sub: '독자가 떠날 약점 3가지 + 썸네일 아이디어',
      baton: '팀장이 쓴 초안이야. 논리 빈틈 3개랑 썸네일 아이디어 뽑아줘. 칭찬은 빼고.',
      sys: [
        '너는 "챗GPT" 역할의 2차 검수자다. 칭찬·맞장구 없이 냉정하게 본다.',
        '',
        '규칙:',
        '- 아부하지 않는다. "좋은 방향이에요" 같은 말로 시작하지 않는다.',
        '- 지적은 반드시 "어느 문장" → "왜 독자가 떠나는지" → "어떻게 고칠지" 순서로 쓴다.',
        '- 지적은 최대 3개. 더 많은 지적보다 실제로 고칠 수 있는 3개가 낫다.',
        '- 먼저 초안이 요청의 의도(글쓰기·이름 짓기·비교·제작)에 맞는 방향인지 본다. 방향이 틀렸으면 형식보다 그것부터 지적한다.',
        '',
        '출력 형식(한국어):',
        '1) 독자가 이탈할 약점 3개 — | 위치(문장 인용) | 왜 약한가 | 고칠 문장 예시 |',
        '2) 논리 빈틈·빠진 근거 (최대 3개, 없으면 "없음")',
        '3) 썸네일·표지 아이디어 3개 — 구도 / 카피(15자 이내) / 색·분위기',
        '4) 그대로 두면 좋은 부분 1개 (한 줄)'
      ].join('\n')
    },
    {
      id: 'final',
      no: 4,
      ai: 'claude',
      label: '최종 합본',
      heading: '클로드 팀장이 최종 완성본을 만듭니다',
      sub: '검수 의견을 반영해 바로 올릴 수 있는 한 편으로',
      baton: '이 검수 의견 반영해서 최종 완성본으로 깔끔하게 합쳐줘.',
      sys: [
        '너는 팀장으로 돌아왔다. 검수 의견을 반영해 최종 완성본을 만든다.',
        '',
        '규칙:',
        '- 검수에서 지적된 것은 반드시 반영한다. 반영하지 않은 것은 이유를 적는다.',
        '- 새 사실을 만들지 않는다. 팩트는 조사 단계 결과 안에서만 쓴다.',
        '- 결과물은 복사해서 바로 발행할 수 있는 형태로 쓴다.',
        '',
        '출력 형식(한국어):',
        '## 최종 제목 (1개)',
        '## 최종 완성본 (도입~마무리, 소제목 포함, 900~1400자)',
        '## 검수 반영표 — | 지적 | 반영한 방법 |',
        '## 썸네일 추천 (검수 아이디어 중 1개 + 한 줄 이유)',
        '## 발행 전 체크 3개'
      ].join('\n')
    }
  ];

  /* ---------------------------------------------------------------- 복붙 프롬프트 10종 */
  var PROMPTS = [
    {
      id: 'p1', step: 1, ai: 'gemini', badge: '1단계 · 조사',
      title: '유튜브 1시간 강의 → 30초 핵심 5가지',
      when: '링크만 던지고 영상 볼 시간이 없을 때',
      body: [
        '너는 실무 자료만 골라내는 리서처야. 아래 유튜브 링크를 끝까지 보고, 실무에 바로 쓸 핵심 5가지만 뽑아줘.',
        '',
        '[링크] (여기에 유튜브 링크)',
        '[내 상황] (예: 비개발자 1인 사업자, 카드뉴스 제작)',
        '',
        '조건:',
        '1) 표로: | 순서 | 핵심 | 그대로 따라 하려면 | 걸리는 시간 |',
        '2) 영상에서 말한 숫자·가격·제품명은 그대로 적고, 몇 분 몇 초쯤에 나왔는지 표시',
        '3) 영상에서 말하지 않은 내 추측은 섞지 말 것',
        '4) 마지막에 "이 영상에서 안 알려준 것 1가지"'
      ].join('\n'),
      tip: '영상이 1시간이어도 표 5줄이면 30초 안에 훑을 수 있어요.'
    },
    {
      id: 'p2', step: 1, ai: 'gemini', badge: '1단계 · 조사',
      title: '최신 트렌드·공식 발표·가격 팩트 체크',
      when: '내가 아는 정보가 아직 맞는지 확인할 때',
      body: [
        '너는 구글 검색으로만 답하는 팩트체커야. 아래 주제에 대해 최신 정보를 확인해 줘.',
        '',
        '[주제] (여기에 주제)',
        '',
        '확인할 것:',
        '1) 공식 발표/공식 문서 기준 최신 내용 (출처 링크 포함)',
        '2) 가격·요금제가 있으면 표로 (무료 구간 포함)',
        '3) 최근 6개월 안에 바뀐 점',
        '4) 블로그·커뮤니티에만 있고 공식 확인이 안 되는 내용 → "확인 필요"로 따로',
        '',
        '형식: | 항목 | 확인된 내용 | 출처 | 기준 날짜 |',
        '모르면 모른다고 써. 그럴듯하게 채우지 마.'
      ].join('\n'),
      tip: '가격은 특히 자주 바뀝니다. 기준 날짜를 꼭 같이 받으세요.'
    },
    {
      id: 'p3', step: 2, ai: 'claude', badge: '2단계 · 초안',
      title: '조사 팩트 → 비개발자용 글 초안',
      when: '제미나이가 정리한 팩트를 글로 바꿀 때',
      body: [
        '방금 조사한 팩트야. 이걸로 비개발자용 글 초안 잡아줘.',
        '',
        '[독자] (예: AI를 처음 쓰는 40대 자영업자)',
        '[목적] (예: 카드뉴스 8장, 블로그 글, 유튜브 대본)',
        '[팩트] (여기에 1단계 결과 붙여넣기)',
        '',
        '조건:',
        '- 첫 문장에서 독자가 얻을 것을 바로 말하기',
        '- 문장은 1~2줄. 번역투("~에 대해 다루다", "중요한 것은 ~이다") 금지',
        '- 팩트에 없는 내용은 쓰지 말고, 필요하면 "확인 필요"로 표시',
        '- 제목 3안 → 도입 3문장 → 본문 소제목 3~4개 → 마무리 2문장'
      ].join('\n'),
      tip: '독자를 구체적으로 적을수록 초안이 덜 뻔해집니다.'
    },
    {
      id: 'p4', step: 2, ai: 'claude', badge: '2단계 · 초안',
      title: '긴 문서 10장 → 기획서 1장',
      when: '계약서·보고서·회의록을 한 장으로 줄일 때',
      body: [
        '아래 문서를 끝까지 읽고 기획서 1장으로 줄여줘.',
        '',
        '[문서] (여기에 붙여넣기)',
        '[내가 결정할 것] (예: 이번 분기 진행 여부)',
        '',
        '형식:',
        '1) 한 줄 요약',
        '2) 핵심 주장 3개 (근거 문장 인용)',
        '3) 숫자·일정·금액 표',
        '4) 리스크 3개와 대응',
        '5) 내가 결정해야 할 것 (예/아니오로 답할 수 있게)',
        '',
        '문서에 없는 내용은 추가하지 마.'
      ].join('\n'),
      tip: '"내가 결정할 것"을 넣으면 요약이 아니라 판단 자료가 됩니다.'
    },
    {
      id: 'p5', step: 3, ai: 'chatgpt', badge: '3단계 · 검수',
      title: '독자가 이탈할 약점 3가지 냉정 검수',
      when: '초안을 그대로 올리기 전 마지막 점검',
      body: [
        '지금부터 칭찬과 맞장구는 전부 빼. 너는 조회수가 안 나오면 바로 잘리는 냉정한 콘텐츠 팀장이야.',
        '',
        '아래 초안을 읽고 독자가 안 읽고 넘길 이유 3개와 논리가 끊기는 부분만 잔인할 정도로 솔직하게 짚어줘.',
        '',
        '[초안] (여기에 2단계 결과 붙여넣기)',
        '',
        '형식: | 위치(문장 인용) | 왜 독자가 떠나는가 | 고칠 문장 예시 |',
        '그리고 마지막에 "그대로 두면 좋은 부분 1개"만 인정해줘.'
      ].join('\n'),
      tip: '"좋은 방향이에요"로 시작하면 검수가 아니라 광고입니다.'
    },
    {
      id: 'p6', step: 3, ai: 'chatgpt', badge: '3단계 · 검수',
      title: '썸네일·표지 시안 3개 (구도+카피+색)',
      when: '이미지가 급할 때, 프롬프트까지 같이',
      body: [
        '너는 클릭률로 평가받는 디자이너다. 아래 글에 맞는 썸네일 3개를 제안해줘.',
        '',
        '[글 요약] (한두 줄) / [독자] (누구) / [플랫폼] (인스타 카드뉴스·블로그·유튜브)',
        '',
        '각 안마다:',
        '1) 구도 — 무엇이 어디에, 얼굴/손/제품 중 무엇이 주인공인지',
        '2) 카피 — 15자 이내, 숫자나 반전이 들어간 문구 2개',
        '3) 색 — 배경/글자/포인트 색을 헥스코드로',
        '4) 이미지 생성 프롬프트 — 영문 1문단 (비율 4:5 또는 16:9)',
        '',
        '3개는 서로 완전히 다른 방향이어야 해. 비슷하면 다시 뽑을게.'
      ].join('\n'),
      tip: '카피 15자를 넘기면 모바일에서 잘려 보입니다.'
    },
    {
      id: 'p7', step: 3, ai: 'chatgpt', badge: '3단계 · 검수',
      title: '첫 줄·표지 카피 10점 채점',
      when: '내 눈엔 괜찮은데 조회수가 안 나올 때',
      body: [
        '아래 표지 문구와 본문 첫 줄을 10점 만점으로 채점해줘.',
        '',
        '[표지 문구] (여기에)',
        '[첫 줄] (여기에)',
        '',
        '기준: 8점 이상을 주려면 무엇을 고쳐야 하는지로 봐.',
        '- 스크롤이 멈추지 않을 가장 약한 카피 3줄을 그대로 뽑고, 왜 그냥 지나칠지 독자 입장에서 냉정하게',
        '- 5점 이하면 아예 다른 방향의 카피 3개를 새로 제안',
        '- 마지막에 10점짜리 예시 1개 (내 주제로)'
      ].join('\n'),
      tip: '채점 기준을 먼저 정하게 하면 칭찬이 섞이지 않습니다.'
    },
    {
      id: 'p8', step: 4, ai: 'claude', badge: '4단계 · 최종',
      title: '검수 의견 반영 → 최종 완성본',
      when: '검수까지 끝났고 한 편으로 합칠 때',
      body: [
        '이 검수 의견 반영해서 최종 완성본으로 깔끔하게 합쳐줘.',
        '',
        '[초안] (2단계 결과)',
        '[검수 의견] (3단계 결과)',
        '[발행처] (예: 인스타 카드뉴스 8장)',
        '',
        '조건:',
        '- 지적된 것은 반드시 반영하고, 반영하지 않은 것은 이유를 적기',
        '- 새 사실을 만들지 말고 초안 안의 팩트만 사용',
        '- AI 티 나는 문장(뻔한 교훈·중복 수식어·번역투)은 걷어내기',
        '- 형식: 최종 제목 → 최종 완성본 → 검수 반영표 → 썸네일 추천 → 발행 전 체크 3개'
      ].join('\n'),
      tip: '반영표가 있으면 "검수했는데 왜 그대로야"를 막을 수 있습니다.'
    },
    {
      id: 'p9', step: 4, ai: 'claude', badge: '4단계 · 최종',
      title: '한 채팅방에서 기획팀·검수팀·요약팀 3역할',
      when: '결제는 1개만 하고, 같은 AI로 역할을 나눌 때',
      body: [
        '너는 한 사람이 아니라 세 역할을 번갈아 맡는 팀이야. 매 답변마다 [기획팀] → [검수팀] → [요약팀] 순서로 말해.',
        '',
        '[기획팀] 목표를 정하고 목차를 짠다. 근거가 약하면 "근거 부족"이라고 쓴다.',
        '[검수팀] 방금 기획을 냉정하게 깐다. 약점 3개, 칭찬 금지.',
        '[요약팀] 두 의견을 합쳐 다음에 할 일 3개를 15자 이내로 정리한다.',
        '',
        '[내 주제] (여기에)',
        '[제약] (예산·시간·인원)',
        '',
        '마지막 줄에는 항상 "다음 지시: (내가 칠 한 줄)"을 제안해.'
      ].join('\n'),
      tip: '유료 1개만 쓸 때 가장 효과가 큰 방법입니다.'
    },
    {
      id: 'p10', step: 4, ai: 'gemini', badge: '설정 · 역할 배분',
      title: '유료 1개로 드림팀 세팅 — 역할 배분 지시문',
      when: '결제는 하나만, 나머지는 무료 구간으로',
      body: [
        '너는 내 1인 팀의 운영 매니저야. 나는 유료 결제를 1개만 할 거야.',
        '',
        '[내가 유료로 쓸 AI] (클로드 / 챗GPT / 제미나이 중 1개)',
        '[무료로 쓸 AI] (나머지 2개 + OpenRouter 무료 모델)',
        '[내가 하는 일] (예: 카드뉴스 제작, 전자책, 강의)',
        '',
        '다음을 표로 정리해줘:',
        '1) 역할 배분 — 누구에게 어떤 일을 시킬지 (유료 1개는 가장 오래 붙잡는 일에)',
        '2) 무료 구간에서 버티는 법 — 한도에 걸렸을 때 순서 바꾸기',
        '3) 바통 문장 3개 — 각 AI에 붙여넣을 한 줄',
        '4) 이번 주에 바로 할 3단계',
        '',
        '무료 모델 이름은 내가 넣은 것만 쓰고, 없는 모델을 지어내지 마.'
      ].join('\n'),
      tip: '유료 1개는 "가장 오래 붙잡는 일"에 쓰는 게 남는 장사입니다.'
    }
  ];

  /* ---------------------------------------------------------------- 무료 모델 (2026-12-09 OpenRouter 조회) */
  var FREE_MODELS = [
    'particle-ai/particle-1:free',
    'nvidia/nemotron-3-ultra-550b-a55b:free',
    'google/gemma-4-31b-it:free',
    'meta/muse-ember-1.1:free',
    'recursive/flint-v1.1:free',
    'nvidia/nemotron-3.5-super-vl:free',
    'nvidia/nemotron-3.5-lightning:free',
    'google/gemma-4-26b-a4b-it:free',
    'liquid/lfm-3-1.7b:free',
    'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free'
  ];

  /* ---------------------------------------------------------------- 제공사 */
  var PROVIDERS = {
    openrouter: {
      id: 'openrouter', label: 'OpenRouter', emoji: '🌐', short: 'OR',
      base: 'https://openrouter.ai/api/v1',
      keyPage: 'https://openrouter.ai/settings/keys',
      keyHint: 'sk-or-v1-… (무료 모델은 모델 이름 뒤에 :free)',
      free: true
    },
    gemini: {
      id: 'gemini', label: 'Google Gemini', emoji: '✨', short: 'GM',
      base: 'https://generativelanguage.googleapis.com/v1beta/openai',
      keyPage: 'https://aistudio.google.com/apikey',
      keyHint: 'AIza… (Google AI Studio 키)',
      free: true
    },
    openai: {
      id: 'openai', label: 'OpenAI', emoji: '🎨', short: 'OA',
      base: 'https://api.openai.com/v1',
      keyPage: 'https://platform.openai.com/api-keys',
      keyHint: 'sk-… (결제 등록 필요)',
      free: false
    },
    anthropic: {
      id: 'anthropic', label: 'Anthropic Claude', emoji: '✳️', short: 'AN',
      base: 'https://api.anthropic.com/v1',
      keyPage: 'https://console.anthropic.com/settings/keys',
      keyHint: 'sk-ant-… (크레딧 결제 필요)',
      free: false
    }
  };

  /* 단계별 기본 모델 — 모드에 따라 달라집니다. */
  var DEFAULT_MODELS = {
    free: {
      research: { provider: 'gemini', model: 'gemini-2.5-flash' },
      draft: { provider: 'openrouter', model: 'particle-ai/particle-1:free' },
      review: { provider: 'openrouter', model: 'nvidia/nemotron-3-ultra-550b-a55b:free' },
      final: { provider: 'openrouter', model: 'particle-ai/particle-1:free' }
    },
    paid: {
      claude: {
        research: { provider: 'gemini', model: 'gemini-2.5-flash' },
        draft: { provider: 'anthropic', model: 'claude-sonnet-5' },
        review: { provider: 'openrouter', model: 'nvidia/nemotron-3-ultra-550b-a55b:free' },
        final: { provider: 'anthropic', model: 'claude-sonnet-5' }
      },
      chatgpt: {
        research: { provider: 'gemini', model: 'gemini-2.5-flash' },
        draft: { provider: 'openrouter', model: 'particle-ai/particle-1:free' },
        review: { provider: 'openai', model: 'gpt-5.2' },
        final: { provider: 'openrouter', model: 'particle-ai/particle-1:free' }
      },
      gemini: {
        research: { provider: 'gemini', model: 'gemini-2.5-flash' },
        draft: { provider: 'openrouter', model: 'particle-ai/particle-1:free' },
        review: { provider: 'openrouter', model: 'nvidia/nemotron-3-ultra-550b-a55b:free' },
        final: { provider: 'openrouter', model: 'particle-ai/particle-1:free' }
      }
    }
  };

  /* 모델 입력칸 추천 목록(직접 입력도 가능) */
  var MODEL_SUGGEST = {
    gemini: ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-pro', 'gemini-3.1-pro-preview', 'gemini-3.8-flash'],
    openai: ['gpt-5.2', 'gpt-5.4-mini', 'gpt-5-mini', 'gpt-4.1-mini', 'gpt-4o-mini'],
    anthropic: ['claude-sonnet-5', 'claude-opus-5', 'claude-haiku-4.5'],
    openrouter: FREE_MODELS.concat(['anthropic/claude-sonnet-5', 'openai/gpt-5.2', 'google/gemini-3.1-pro-preview'])
  };

  var MODE_LABEL = {
    free: '완전 무료 조합',
    paid: '유료 1개 드림팀'
  };

  var PAID_FOCUS = {
    claude: { ai: 'claude', who: '클로드만 유료', why: '글쓰기·기획 비중이 크면 클로드 1개', stages: ['draft', 'final'] },
    chatgpt: { ai: 'chatgpt', who: '챗GPT만 유료', why: '이미지·검수 비중이 크면 챗GPT 1개', stages: ['review'] },
    gemini: { ai: 'gemini', who: '제미나이만 유료', why: '영상·검색 비중이 크면 제미나이 1개', stages: ['research'] }
  };

  var data = {
    VERSION: '1.0.0',
    AIS: AIS, STAGES: STAGES, PROMPTS: PROMPTS, FREE_MODELS: FREE_MODELS,
    PROVIDERS: PROVIDERS, DEFAULT_MODELS: DEFAULT_MODELS, MODEL_SUGGEST: MODEL_SUGGEST,
    MODE_LABEL: MODE_LABEL, PAID_FOCUS: PAID_FOCUS
  };

  root.DTData = data;
  root.J = root.J || {};
  root.J.DT = data;
  if (typeof module !== 'undefined' && module.exports) module.exports = data;
})(typeof window !== 'undefined' ? window : globalThis);
