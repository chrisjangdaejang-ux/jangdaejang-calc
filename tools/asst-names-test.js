/* 단지 이름 찾기 — 전국 이름 색인(price/ngram.json·names.json) 시험(대표 12/9 '잠실엘쓰 전세' 휴대폰 5~6초) — 실행: node tools/asst-names-test.js </dev/null
   원인: 첫 시·도(서울)에서 이름이 안 풀리면(오타·서울 밖 단지) 나머지 시·도 파일 15개를 모두 받고 단지 2만 5천 곳의 이름을 정리·색인한 뒤 오타 찾기 — 휴대폰에서 정리·색인이 대부분
   고친 것: 자료 생성 단계(엔진 aliases.py names_index)에서 만든 price/ngram.json(g)·names.json(s) —
     g 두 글자 조각 → 그 조각을 가진 단지가 있는 시·도(비트) · s 가벼운 전국 단지 목록(이름·동·지번·거래 수·별칭)
     → 후보가 있는 시·도 파일만 받고(assets/ask.js needSido), 오타는 전국 가벼운 목록으로 먼저 찾아 그 시·도만(fuzzyFind)
   확인: ① 엔진이 만든 g = 웹 단지 색인 조각(mine-core danjiGrams)으로 다시 만든 g(정리 규칙이 어긋나면 여기서 실패 — 엔진 js_bigrams 를 같이 고칠 것)
         ② 질문 40개: 색인을 쓴 찾기 결과 = 예전(모든 시·도) 결과(단지·후보 같음), 받는 시·도 파일 수
         ③ 색인이 없으면(자료 생성 전) 예전과 똑같이 동작
   자료: tools/fixtures/names-index.json(jangdaejang-data 2026-12-09 ngram.json·names.json 일부 — 구 8곳 전부 + 나머지 3%) */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let ok = 0, bad = 0;
const check = (name, cond, got) => { if (cond) ok++; else { bad++; console.log('  실패: ' + name + (got !== undefined ? ' — ' + JSON.stringify(got).slice(0, 400) : '')); } };
const FX = JSON.parse(read('tools/fixtures/names-index.json'));
const M0 = require('../assets/mine-core.js');

/* ① 엔진 g = 웹 조각 */
const gJs = {};
FX.sds.forEach((sd, bit) => { for (const code of Object.keys(FX.s[sd])) for (const r of FX.s[sd][code]) for (const b of M0.danjiGrams({ apt: r[2], al: r[4] || [], dong: r[0], jibun: r[1] })) gJs[b] = (gJs[b] || 0) | (1 << bit); });
const diff = Object.keys(Object.assign({}, gJs, FX.g)).filter(b => gJs[b] !== FX.g[b]);
check(`엔진 두 글자 시·도 가면 = 웹 danjiGrams 로 다시 만든 가면(조각 ${Object.keys(FX.g).length.toLocaleString()}개)`, !diff.length, diff.slice(0, 5).map(b => [b, gJs[b], FX.g[b]]));

/* 시·도 시세 목록(price/sNN.json) — 색인의 가벼운 목록으로 같은 단지를 만든 것(평형 1개) */
const PRICE = {};
for (const sd of FX.sds) { const units = []; for (const code of Object.keys(FX.s[sd])) for (const r of FX.s[sd][code]) { const u = [code, r[0], r[2], '84㎡대', 84, r[3], r[1], 0]; if (r[4]) u.push(r[4]); units.push(u); } PRICE[sd] = { units }; }
/** 화면과 같은 ask.js 를 새 공간에서 — withNames=false 면 색인이 없는 때(404) */
function inst(withNames) {
  const log = [];
  const fetch = async url => {
    const rel = String(url).replace(/^.*\/data\//, ''); log.push(rel);
    let body = null;
    if (rel === 'index.json') body = FX.ix;
    else if (rel === 'price/ngram.json') body = withNames ? { v: FX.v, sds: FX.sds, g: FX.g } : null;
    else if (rel === 'price/names.json') body = withNames ? { v: FX.v, sds: FX.sds, s: FX.s } : null;
    else { const m = /^price\/(s\d\d)\.json$/.exec(rel); if (m) body = PRICE[m[1]]; }
    return { ok: !!body, json: async () => JSON.parse(JSON.stringify(body)) };
  };
  delete require.cache[require.resolve('../assets/mine-core.js')]; delete require.cache[require.resolve('../assets/ask-core.js')];
  const M = require('../assets/mine-core.js');
  const sb = { fetch, console, JDJ_MINE: M, setTimeout, Promise, Map, Set, JSON, Math, String, Number, Array, Object, RegExp, Date, Error };
  sb.self = sb; globalThis.JDJ_MINE = M;
  sb.JDJ_ASK_CORE = require('../assets/ask-core.js');
  vm.createContext(sb); vm.runInContext(read('assets/ask.js'), sb);
  return { A: sb.JDJ_ASK, log, sido: () => log.filter(x => /^price\/s\d\d\.json$/.test(x)).length };
}
const key = d => d ? `${d.sd}|${d.code}|${d.dong}|${d.apt}` : '';
const shape = r => r ? r.segs.map(s => [key(s.pick), (s.cands || []).map(key).sort().join(',')].join('#')).join(' / ') + ' skip:' + (r.skipped || []).join(',') : 'null';
const fshape = f => f ? key(f.pick) + '#' + (f.cands || []).map(key).join(',') : 'null';

(async () => {
  const Q = ['잠실엘스', '잠실엘쓰', '잠실엘쓰 전세', '잠실엘쓰 84 전세', '헬리오시티', '헬리오시틔', '헬리오시틔 시세', '은마', '운마 시세', '래대팰', '마래푸 전세 얼마?',
    '해운대두산위브더제니스', '해운대두산위브더제닉스', '해운대두산위브더제니스 국평 매매', '경희궁자이', '경희궁자이(2단지) 84㎡ 시세', '광교중흥S클래스 84 시세', '광교중흥에스클래스',
    '잠실엘스 해운대두산위브더제니스 비교', '아크로리버파크 래미안퍼스티지', '시범단지', '타워팰리스', '대치동 래미안', '청담 e편한세상', '리센츠 34평', '반포자이 84', '엘리트', '디아너',
    '부천 헬리오시티', '없는단지이름', '두산위브', '래미안대치팰리스 84 시세', '도곡렉슬 전세', '트리지움 25평 시세', '파크리오 34평 매매', '송파 헬리오시티', '잠실 엘스', '잠실엘스 리센츠',
    '해운대 아이파크', '센텀파크'];
  let same = 0, fsame = 0, fq = 0, fewer = 0; const dif = [];
  for (const q of Q) {
    const N = inst(true), O = inst(false);
    const rn = await N.A.ask(q), ro = await O.A.ask(q);
    if (shape(rn) === shape(ro)) same++; else dif.push(['ask', q, shape(rn), shape(ro)]);
    /* 오타 찾기는 이름이 다 풀리지 않았을 때만 부름(guide.js — picks 가 없거나 건너뛴 말이 있을 때) → 그때 예전엔 시·도 16개 모두에서 찾았음 */
    if (!(ro && ro.segs.length && !ro.skipped.length)) { fq++; const fn = await N.A.fuzzyFind(q), fo = await O.A.fuzzyFind(q);
      if (fshape(fn) === fshape(fo)) fsame++; else dif.push(['fuzzy', q, fshape(fn), fshape(fo)]); }
    if (N.sido() < O.sido()) fewer++;
  }
  check(`질문 ${Q.length}개: 색인으로 찾은 단지·후보 = 예전(모든 시·도)과 같음 — 찾기 ${same}/${Q.length}, 이름이 안 풀린 ${fq}개의 오타 찾기 ${fsame}/${fq}`, same === Q.length && fsame === fq && fq >= 8, dif.slice(0, 4));
  console.log(`  찾기 ${same}/${Q.length} 같음 · 이름이 안 풀린 ${fq}개 오타 찾기 ${fsame}/${fq} 같음 · 받는 시·도 파일이 줄어든 질문 ${fewer}/${Q.length}`);
  check(`받는 시·도 파일이 줄어든 질문 ${fewer}/${Q.length}`, fewer >= Q.length / 3, fewer);
  /* 오타 질문은 서울 파일만(받는 것 = 색인 + 서울) */
  for (const q of ['잠실엘쓰 전세', '잠실엘쓰 84 전세', '헬리오시틔 시세']) {
    const N = inst(true); await N.A.ask(q); await N.A.fuzzyFind(q);
    const O = inst(false); await O.A.ask(q); await O.A.fuzzyFind(q);
    check(`'${q}': 시·도 파일 ${O.sido()}개 → ${N.sido()}개 + 색인 2개`, N.sido() <= 2 && N.log.includes('price/ngram.json') && N.log.includes('price/names.json') && O.sido() === 16, [N.sido(), O.sido(), N.log]);
  }
  { const N = inst(true); const f = await N.A.fuzzyFind('해운대두산위브더제닉스');
    check("'해운대두산위브더제닉스' → 해운대두산위브더제니스(부산 파일을 받아 같은 단지 묶음으로)", f && f.pick && f.pick.apt === '해운대두산위브더제니스' && f.pick.sd === 's01' && Array.isArray(f.pick.bands) && f.pick.bands.length > 0, fshape(f)); }
  { const N = inst(true); const s = await N.A.needSido('잠실엘쓰 84 전세');
    check("needSido: 면적 낱말('84')·시세 말이 있어도 이름 낱말로 고름(서울 밖 후보 없음)", s && s.size === 0, s && [...s]); }
  { const N = inst(true); const s = await N.A.needSido('엘리트');
    check("needSido: 화면 별명표(엘리트 = 잠실엘스·리센츠·트리지움 — 자료의 이름·별칭엔 없음)도 색인에 더함 → 서울", s && s.has('s00'), s && [...s]); }
  { const O = inst(false); const r = await O.A.ask('잠실엘쓰'); check('색인이 없으면(자료 생성 전) 예전처럼 시·도 16개 모두', O.sido() === 16 && r && r.segs.length === 0, O.sido()); }
  /* 오타 이름 + 전세('잠실엘쓰 전세')가 매매 시세 카드로 가던 것 → 전세 답 + 이름 바로잡음 안내 */
  { const AMKT = require('../assets/asst-market.js'), CARD = require('../assets/asst-card.js'), RFD = JSON.parse(read('tools/fixtures/rent-danji.json'));
    const E = { findDanji: async n => ({ sd: 's00', code: '11710', dong: '잠실동', jibun: '19', apt: '잠실엘스', loose: true, said: n }), loadRent: async c => RFD[c], nameText: require('../assets/ask-core.js').nameText, jeonse: CARD.jeonse };
    const r = await AMKT.answer('잠실엘쓰 전세', E);
    check("asst-market: 오타 단지 전세 → 전세 답 + '‘잠실엘쓰’ 단지는 없어서 … ‘잠실엘스’로 찾았어요'", r && /^danji_jeonse/.test(r.kind) && /‘잠실엘쓰’ 단지는 없어서 이름이 가장 비슷한 ‘잠실엘스’로/.test(r.say || ''), r && [r.kind, r.say]);
    const E2 = Object.assign({}, E, { findDanji: async () => ({ fuzzy: true, cands: [{ code: '11710', dong: '가락동', apt: '헬리오시티' }, { code: '41196', dong: '작동', apt: '헬리오시티' }] }) });
    const r2 = await AMKT.answer('헬리오시틔 전세', E2);
    check("asst-market: 오타 후보 여럿 → '‘헬리오시틔’ 단지는 없어서 이름이 비슷한 단지를…'(오타를 단지 이름처럼 '헬리오시틔가 여러 단지예요'라 하지 않음)", r2 && r2.ask && /‘헬리오시틔’ 단지는 없어서 이름이 비슷한/.test(r2.ask.t), r2 && r2.ask); }
  const GS = read('assets/guide.js');
  check('guide.js: 시세 질문 단지 찾기(findDanji)가 못 찾으면 오타 찾기(fuzzyFind)로, 안내(MA.say)를 화면에', /if \(!s0\) \{   \/\/ 오타 단지 이름/.test(GS) && /if \(MA\.say\) bot\(MA\.say\);/.test(GS));
  /* 첫 단계(서울)도 색인으로 고름(12/9 — 서울 밖 정확한 이름 4.2~4.6초: 서울 파일 1MB를 먼저 받고 정리하던 것) */
  for (const [q, want] of [['해운대두산위브더제니스', ['price/s01.json']], ['해운대두산위브더제니스 국평 매매', ['price/s01.json']], ['잠실엘스', ['price/s00.json']], ['광교중흥S클래스 84 시세', null]]) {
    const N = inst(true); const r = await N.A.ask(q), got = N.log.filter(x => /^price\/s\d\d\.json$/.test(x));
    const okPick = r && r.segs.some(x => x.pick);
    check(`'${q}': 받은 시·도 파일 ${got.join(',')}${want ? ` = ${want.join(',')}` : ' — 서울 파일 없이'}`, okPick && (want ? JSON.stringify(got) === JSON.stringify(want) : got.indexOf('price/s00.json') < 0 && got.length >= 1), got);
  }
  console.log(`전국 이름 색인: ${ok}개 통과, ${bad}개 실패`);
  process.exit(bad ? 1 : 0);
})();
