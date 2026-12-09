#!/usr/bin/env node
/* 1인 AI 드림팀 — 단위 테스트 (브라우저 없이 데이터·데모·마크다운·프롬프트 검증)
   실행: PATH=/workspace/build-tools/node/bin:$PATH node tools/test-dreamteam-unit.js */
'use strict';

const path = require('path');
const assert = require('assert');
const D = require(path.join(__dirname, '..', 'dreamteam', 'data.js'));
const DEMO = require(path.join(__dirname, '..', 'dreamteam', 'demo.js'));
const MD = require(path.join(__dirname, '..', 'dreamteam', 'md.js'));

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ✓', name); }
  catch (e) { fail++; console.log('  ✗', name, '\n     ', e.message); }
}
function group(name) { console.log('\n[' + name + ']'); }

/* ─────────────────────────────── 데이터: 역할·단계 */
group('역할·단계');
t('3대장 역할이 모두 있다', () => {
  ['claude', 'chatgpt', 'gemini'].forEach(id => {
    const a = D.AIS[id];
    assert.ok(a, id + ' 없음');
    assert.ok(a.name && a.title && a.duty && a.oneLine, id + ' 필수 필드 누락');
    assert.ok(a.strengths.length >= 3, id + ' 강점 3개 미만');
  });
  assert.strictEqual(D.AIS.claude.title, '총괄 팀장');
  assert.strictEqual(D.AIS.chatgpt.title, '이미지·검수 담당');
  assert.strictEqual(D.AIS.gemini.title, '영상·최신 검색 담당');
});

t('4단계 파이프라인 순서 = 조사→초안→검수→최종', () => {
  assert.deepStrictEqual(D.STAGES.map(s => s.id), ['research', 'draft', 'review', 'final']);
  assert.deepStrictEqual(D.STAGES.map(s => s.ai), ['gemini', 'claude', 'chatgpt', 'claude']);
  assert.deepStrictEqual(D.STAGES.map(s => s.no), [1, 2, 3, 4]);
});

t('단계마다 바통 문장·시스템 프롬프트가 충실하다', () => {
  D.STAGES.forEach(s => {
    assert.ok(s.baton.length >= 20, s.id + ' 바통 문장이 너무 짧음');
    assert.ok(s.sys.length >= 250, s.id + ' 시스템 프롬프트가 너무 짧음');
    assert.ok(s.sys.includes('출력 형식') || s.sys.includes('출력:'), s.id + ' 출력 형식 지시 없음');
    assert.ok(s.heading && s.sub, s.id + ' 화면 문구 누락');
  });
  assert.ok(D.STAGES[2].sys.includes('아부하지 않는다'), '검수 단계에 아부 금지 규칙 없음');
  assert.ok(D.STAGES[3].sys.includes('새 사실을 만들지 않는다'), '최종 단계에 사실 창작 금지 없음');
});

/* ─────────────────────────────── 프롬프트 10종 */
group('복붙 프롬프트 10종');
t('10종·고유 id·단계 분포', () => {
  assert.strictEqual(D.PROMPTS.length, 10);
  const ids = new Set(D.PROMPTS.map(p => p.id));
  assert.strictEqual(ids.size, 10);
  const steps = D.PROMPTS.map(p => p.step);
  assert.ok(steps.filter(x => x === 1).length >= 2, '1단계 프롬프트 2개 미만');
  assert.ok(steps.filter(x => x === 2).length >= 2, '2단계 프롬프트 2개 미만');
  assert.ok(steps.filter(x => x === 3).length >= 2, '3단계 프롬프트 2개 미만');
  assert.ok(steps.filter(x => x === 4).length >= 3, '4단계 프롬프트 3개 미만');
});

t('모든 프롬프트에 제목·상황·본문·팁·역할이 있다', () => {
  D.PROMPTS.forEach(p => {
    assert.ok(p.title.length >= 8, p.id + ' 제목');
    assert.ok(p.when.length >= 6, p.id + ' 상황 설명');
    assert.ok(p.body.length >= 120, p.id + ' 본문이 너무 짧음');
    assert.ok(/\[[^\]]+\]/.test(p.body), p.id + ' [ ] 자리 표시 없음');
    assert.ok(p.tip.length >= 8, p.id + ' 팁');
    assert.ok(D.AIS[p.ai], p.id + ' 역할 없음');
    assert.ok(p.badge.includes('단계') || p.badge.includes('설정'), p.id + ' 배지');
  });
});

t('카드뉴스의 핵심 지시 3개가 프롬프트에 그대로 살아 있다', () => {
  const all = D.PROMPTS.map(p => p.body).join('\n');
  assert.ok(all.includes('이 주제로 실무에 바로 쓸 핵심 5가지만 표로 뽑아줘') || all.includes('핵심 5가지만 뽑아줘'));
  assert.ok(all.includes('독자가 안 읽고 넘길 이유 3개'), '냉정 검수 문장 없음');
  assert.ok(all.includes('검수 의견 반영해서 최종 완성본'), '최종 합본 문장 없음');
});

/* ─────────────────────────────── 모델·모드 */
group('무료/유료 모델');
t('무료 모델은 전부 :free 이고 제공사가 유효하다', () => {
  D.FREE_MODELS.forEach(m => {
    assert.ok(m.endsWith(':free'), m + ' 는 무료 모델이 아님');
    assert.ok(D.FREE_MODELS.length >= 6, '무료 모델이 너무 적음');
  });
});

t('무료 조합은 OpenRouter 무료 모델 + Gemini 무료를 쓴다', () => {
  const f = D.DEFAULT_MODELS.free;
  assert.deepStrictEqual(Object.keys(f).sort(), ['draft', 'final', 'research', 'review']);
  assert.strictEqual(f.research.provider, 'gemini');
  ['draft', 'review', 'final'].forEach(k => {
    assert.strictEqual(f[k].provider, 'openrouter');
    assert.ok(f[k].model.endsWith(':free'), k + ' 무료 모델 아님: ' + f[k].model);
  });
});

t('유료 1개 모드는 그 AI만 유료 제공사를 쓴다', () => {
  const p = D.DEFAULT_MODELS.paid;
  assert.deepStrictEqual(Object.keys(p).sort(), ['chatgpt', 'claude', 'gemini']);
  // 클로드 유료: 초안·최종이 Anthropic
  assert.strictEqual(p.claude.draft.provider, 'anthropic');
  assert.strictEqual(p.claude.final.provider, 'anthropic');
  assert.ok(p.claude.draft.model.startsWith('claude'));
  // 챗GPT 유료: 검수만 OpenAI
  assert.strictEqual(p.chatgpt.review.provider, 'openai');
  const chatgptProviders = Object.keys(p.chatgpt).map(k => p.chatgpt[k].provider);
  assert.strictEqual(chatgptProviders.filter(x => x === 'openai').length, 1, '유료 제공사가 2단계 이상');
  // 제미나이 유료: 조사만 Gemini (무료 조합과 같은 주소지만 결제 계정)
  assert.strictEqual(p.gemini.research.provider, 'gemini');
  // 유료 모드에서도 나머지는 무료 모델만
  ['claude', 'chatgpt', 'gemini'].forEach(role => {
    Object.keys(p[role]).forEach(k => {
      const m = p[role][k];
      if (m.provider === 'openrouter') assert.ok(m.model.endsWith(':free'), role + '/' + k + ' 무료 아님');
    });
  });
  // 단계 정의와 맞물림
  assert.deepStrictEqual(D.PAID_FOCUS.claude.stages, ['draft', 'final']);
  assert.deepStrictEqual(D.PAID_FOCUS.chatgpt.stages, ['review']);
  assert.deepStrictEqual(D.PAID_FOCUS.gemini.stages, ['research']);
});

t('제공사 4곳의 주소·키 페이지가 있다', () => {
  ['openrouter', 'gemini', 'openai', 'anthropic'].forEach(id => {
    const p = D.PROVIDERS[id];
    assert.ok(p, id);
    assert.ok(/^https:\/\//.test(p.base), id + ' base');
    assert.ok(/^https:\/\//.test(p.keyPage), id + ' keyPage');
    assert.ok(p.keyHint, id + ' 키 힌트');
  });
  assert.strictEqual(D.PROVIDERS.anthropic.base, 'https://api.anthropic.com/v1');
});

/* ─────────────────────────────── 데모 생성기 */
group('체험 데모');
const TOPICS = [
  { topic: '여수 가족 여행 2박 3일 코스', url: 'https://youtu.be/abc', purpose: 'card' },
  { topic: '40대 직장인 재테크 시작', url: '', purpose: 'blog' },
  { topic: '1인 사업자가 AI로 카드뉴스 만드는 법', url: '', purpose: 'script' },
  { topic: '아침 습관 3개로 하루 바꾸기', url: '', purpose: 'blog' },
  { topic: '동네 빵집 온라인 판매 시작', url: '', purpose: 'doc' },
  { topic: '고양이 화장실 냄새 없애는 법', url: '', purpose: 'blog' }
];

t('6개 주제 × 4단계: 필수 섹션이 모두 나온다', () => {
  TOPICS.forEach(ctx => {
    const r = DEMO.research(ctx);
    const dr = DEMO.draft(ctx);
    const rv = DEMO.review(ctx, dr);
    const fn = DEMO.final(ctx, dr, rv);
    assert.ok(r.text.includes('핵심 표'), ctx.topic + ' 조사 표');
    assert.strictEqual((r.text.match(/^\| \d\. /gm) || []).length, 5, ctx.topic + ' 조사 표 5행');
    assert.ok(dr.text.includes('제목 3안') && dr.text.includes('## 본문'), ctx.topic + ' 초안');
    assert.ok(rv.text.includes('이탈할 약점 3개') && rv.text.includes('썸네일'), ctx.topic + ' 검수');
    assert.ok(fn.text.includes('검수 반영표') && fn.text.includes('발행 전 체크'), ctx.topic + ' 최종');
  });
});

t('데모는 확인되지 않은 숫자·가격을 만들지 않는다', () => {
  TOPICS.forEach(ctx => {
    const all = [DEMO.research(ctx).text, DEMO.draft(ctx).text].join('\n');
    assert.ok(!/\d{1,3}(,\d{3})*원/.test(all), ctx.topic + ' 금액 표기 발견');
    assert.ok(!/\d{4}년 \d{1,2}월/.test(all), ctx.topic + ' 날짜 단정 발견');
  });
});

t('주제에 맞는 카테고리를 고른다', () => {
  assert.strictEqual(DEMO.pickCat('여수 가족 여행').id, 'travel');
  assert.strictEqual(DEMO.pickCat('주식·적금 재테크').id, 'money');
  assert.strictEqual(DEMO.pickCat('클로드 프롬프트 자동화').id, 'ai');
  assert.strictEqual(DEMO.pickCat('다이어트 습관').id, 'health');
  assert.strictEqual(DEMO.pickCat('전자책 판매 마케팅').id, 'business');
  assert.strictEqual(DEMO.pickCat('고양이 화장실').id, 'general');
});

t('한국어 조사(을/를)가 받침에 맞는다', () => {
  const a = DEMO.draft({ topic: '여수 가족 여행', purpose: 'blog' }).text;
  const b = DEMO.draft({ topic: '카드뉴스', purpose: 'blog' }).text;
  assert.ok(a.includes('『여수 가족 여행』을 검색하면'), '받침 있는 말에 을');
  assert.ok(b.includes('『카드뉴스』를 검색하면'), '받침 없는 말에 를');
  assert.ok(!/부터 정하면/.test(a), '중복 조사 남음');
});

t('데모 4단계는 실제 응답과 같은 마크다운 형식이다', () => {
  const ctx = TOPICS[2];
  const out = DEMO.final(ctx, DEMO.draft(ctx), DEMO.review(ctx, DEMO.draft(ctx))).text;
  assert.ok(/^## 최종 제목/m.test(out));
  assert.ok(/\| 지적 \| 반영한 방법 \|/.test(out), '반영표 헤더');
  assert.ok(out.split('\n').length > 20, '본문이 너무 짧음');
});

/* ─────────────────────────────── 마크다운 렌더러 */
group('마크다운 렌더러');
t('표를 tablewrap 안의 table로 만든다', () => {
  const html = MD.mdToHtml('| 항목 | 내용 |\n|---|---|\n| 1 | 가 |\n| 2 | 나 |');
  assert.ok(html.includes('<div class="tablewrap"><table>'), 'tablewrap 없음');
  assert.strictEqual((html.match(/<tr>/g) || []).length, 3, '헤더+2행');
  assert.ok(html.includes('<th>항목</th>'));
});

t('소제목·목록·인용·굵게', () => {
  const html = MD.mdToHtml('### 소제목\n\n- 하나\n- **둘**\n\n> 인용문\n\n1. 첫째\n2. 둘째');
  assert.ok(html.includes('<h4>소제목</h4>') || html.includes('<h3>소제목</h3>'));
  assert.ok(html.includes('<ul><li>하나</li><li><strong>둘</strong></li></ul>'));
  assert.ok(html.includes('<blockquote>인용문</blockquote>'));
  assert.ok(html.includes('<ol><li>첫째</li><li>둘째</li></ol>'));
});

t('HTML을 이스케이프해 스크립트가 실행되지 않는다', () => {
  const html = MD.mdToHtml('<img src=x onerror=alert(1)>\n\n<script>alert(2)</script>');
  assert.ok(!html.includes('<img'), 'img 태그 통과');
  assert.ok(!html.includes('<script>'), 'script 태그 통과');
  assert.ok(html.includes('&lt;script&gt;'), '이스케이프 안 됨');
});

t('이모지·한글·파이프가 섞인 실제 응답도 깨지지 않는다', () => {
  const src = '## 최종 제목\n\n🚀 **드림팀** 결과\n\n| 구분 | 값 |\n|---|---|\n| 가격 | 확인 필요 |';
  const html = MD.mdToHtml(src);
  assert.ok(html.includes('🚀'), '이모지 유실');
  assert.ok(html.includes('<strong>드림팀</strong>'));
  assert.ok(html.includes('확인 필요'));
  assert.ok(!html.includes('undefined'));
});

console.log('\n────────────────────────');
console.log(`단위 테스트: ${pass} 통과 / ${fail} 실패`);
process.exit(fail ? 1 : 0);
