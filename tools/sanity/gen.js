/* 질문 만들기 — '가장 싼/비싼·몇 번째·그다음·평당·많이 오른' 질문을 모든 종류 × 17개 시·도 × 기간 × 말투로 만들고,
   대표가 실제로 찾아낸 오류 질문(seed)을 전국 변형으로 늘려요. 같은 seed 면 같은 질문(시험 재현).
   각 질문: { id, q, kind(정답 종류), sido, period, metric, follow:[{q, expect}] , src } — expect 는 '도구가 받아야 할 인자'
   node: const G = require('./tools/sanity/gen.js'); G.generate({ seed: 1, n: 300 }) */
'use strict';

const SIDO = [['서울', '서울특별시'], ['부산', '부산광역시'], ['대구', '대구광역시'], ['인천', '인천광역시'], ['광주', '광주광역시'], ['대전', '대전광역시'], ['울산', '울산광역시'], ['세종', '세종특별자치시'],
  ['경기', '경기도'], ['강원', '강원특별자치도'], ['충북', '충청북도'], ['충남', '충청남도'], ['전북', '전북특별자치도'], ['전남', '전라남도'], ['경북', '경상북도'], ['경남', '경상남도'], ['제주', '제주특별자치도']];
/* 종류: 말하는 방식 여러 개(대표·일반인이 실제로 쓰는 말) */
const KINDS = {
  apt: ['아파트', '아파트 단지'],
  villa: ['빌라', '다세대', '연립'],
  offi: ['오피스텔'],
  house: ['단독주택', '다가구', '단독·다가구'],
  shop: ['상가', '구분상가', '상가 한 칸', '사무실'],
  building: ['건물', '꼬마빌딩', '통건물', '빌딩'],
  land: ['땅', '토지', '대지'],
  presale: ['분양권', '입주권']
};
const PERIOD = { thisyear: '올해', m3: '최근 3개월', lastyear: '작년', none: '' };
/* 말투: [틀, metric] */
const PHRASE = [
  ['{p} {r} {k} 중 제일 싸게 거래된 사례는?', 'lo'], ['{r}에서 {p} 가장 싼 {k}는?', 'lo'], ['{r} {k} 최저가 거래 알려줘', 'lo'],
  ['{p} {r} {k} 중 제일 비싸게 팔린 건?', 'hi'], ['{r}에서 가장 비싼 {k} 어디야', 'hi'], ['{r} {k} 최고가 거래', 'hi'],
  ['{r} {k} 평당 제일 비싼 곳', 'pp'], ['{r} {k} ㎡당 가격 높은 순으로', 'pp'],
  ['{r} {k} 거래가 세 번째로 낮은 건?', 'lo3'], ['{p} {r}에서 가장 많이 오른 {k}', 'up'], ['{p} {r}에서 가장 많이 내린 {k}', 'down']
];
const FOLLOW = [
  ['그다음은?', { same: true, offset: 5 }], ['그다음으로 저렴하게 거래된 것은?', { same: true, offset: 5, metric: 'lo' }],
  ['그 근처에서는?', { same: true, near: true }], ['아파트로 바꾸면?', { kind: 'apt' }], ['상가만 보면?', { kind: 'shop' }], ['건물 한 동 통째로 산 것만', { kind: 'building' }]
];
/* 대표가 실제로 찾아낸 오류 질문(대화·이슈 #367·#132·#410 · tools/ai-live/sets/owner*.json) — 전국 변형으로 늘림 */
const OWNER_SEEDS = [
  { q: '서울 건물중 올해 제일 싸게 거래된 사례는?', kind: 'building', sido: '서울', period: 'thisyear', metric: 'lo', date: '2026-12-18', bug: '성수동1가 대지 618㎡ 1,000만 원(비정상 거래)을 1위로', follow: [['그다음으로 저렴하게 거래된것은?', { same: true, offset: 5, metric: 'lo' }]], bug2: '충무로4가 대지 10.3㎡ 구분상가 한 칸을 건물로' },
  { q: '서울에서 가장 비싼 건물은?', kind: 'building', sido: '서울', period: 'none', metric: 'hi', date: '2026-12-12', bug: '아파트 순위로 바꿔치기' },
  { q: '대구에서 가장 비싼 아파트는?', kind: 'apt', sido: '대구', period: 'none', metric: 'hi', date: '2026-12-12', bug: "'가장동 삼성래미안1'·증평·전주 후보 되묻기" },
  { q: '대구 가장 싼 상가', kind: 'shop', sido: '대구', period: 'none', metric: 'lo', date: '2026-12-12', bug: '' },
  { q: '청담동 대림이편한세상4차 48평형 40억', kind: 'apt', sido: '서울', period: 'none', metric: 'check', date: '2026-12-17', bug: '행당동 단지로 잘못 연결' },
  { q: '광주 남구 재개발 단계', kind: 'redev', sido: '광주', period: 'none', metric: 'info', date: '2026-12-17', bug: '서울 자료만 있다고 답함' }
];

function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const pick = (R, a) => a[Math.floor(R() * a.length)];

/* 틀에 {p} 자리가 없으면 기간을 맨 앞에 붙임 — 전에는 기간 표시 없는 질문에도 '올해' 정답을 붙여 거짓 '기간 어긋남'이 났음 */
function fill(t, k, sido, period) { if (t.indexOf('{p}') < 0 && PERIOD[period]) t = '{p} ' + t; return t.replace('{k}', k).replace('{r}', sido).replace('{p}', PERIOD[period] || '').replace(/\s+/g, ' ').replace(/^ /, '').trim(); }

/** 질문 만들기. o: { seed, n, kinds, sidos, full } — full 이면 모든 조합 */
function generate(o) {
  o = o || {};
  const R = rng(o.seed || 1), out = [];
  const kinds = o.kinds || Object.keys(KINDS), sidos = o.sidos || SIDO.map(s => s[0]);
  const add = (q, kind, sido, period, metric, follow, src) => out.push({ id: 'G' + String(out.length + 1).padStart(5, '0'), q, kind, sido, period, metric, follow: follow || [], src: src || 'gen' });
  /* 대표 seed → 전국 변형(같은 종류·같은 말투, 17개 시·도 × 기간 3) */
  OWNER_SEEDS.forEach(S => {
    add(S.q, S.kind, S.sido, S.period, S.metric, (S.follow || []).map(([fq, e]) => ({ q: fq, expect: e })), 'owner:' + S.date);
    if (!KINDS[S.kind]) return;
    sidos.forEach(sd => ['thisyear', 'm3', 'lastyear'].forEach(p => {
      if (sd === S.sido && p === S.period) return;
      const q = S.q.replace(S.sido, sd).replace(/올해|최근 3개월|작년/, PERIOD[p]);
      add(q.indexOf(PERIOD[p]) >= 0 || !PERIOD[p] ? q : PERIOD[p] + ' ' + q, S.kind, sd, p, S.metric, (S.follow || []).map(([fq, e]) => ({ q: fq, expect: e })), 'owner-var:' + S.date);
    }));
  });
  if (o.full) {
    kinds.forEach(k => sidos.forEach(sd => Object.keys(PERIOD).forEach(p => PHRASE.forEach(([t, m]) => KINDS[k].forEach(word => add(fill(t, word, sd, p), k, sd, p, m, FOLLOW.map(([fq, e]) => ({ q: fq, expect: e })), 'full'))))));
  } else {
    const n = o.n || 300;
    while (out.length < n) {
      const k = pick(R, kinds), sd = pick(R, sidos), p = pick(R, Object.keys(PERIOD)), [t, m] = pick(R, PHRASE), word = pick(R, KINDS[k]);
      const f = R() < 0.5 ? [pick(R, FOLLOW)].map(([fq, e]) => ({ q: fq, expect: e })) : [];
      add(fill(t, word, sd, p), k, sd, p, m, f, 'rand');
    }
  }
  return out;
}

module.exports = { generate, SIDO, KINDS, PERIOD, PHRASE, FOLLOW, OWNER_SEEDS };
