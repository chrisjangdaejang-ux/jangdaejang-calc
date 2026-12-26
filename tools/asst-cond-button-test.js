/* '조건 직접 입력해서 찾기' 단추(대표 12/16 21:29 — 혹시 답을 잘못 찾아 줄 경우를 대비해 모든 답에, 누르면 그 조건을 넣는 화면으로).
   대표 질문 6종(월세 오피스텔·대출 한도·양도세·청약 가점·단지 비교·재건축 투자) + 일반 지식: 이동 화면·주소 조건(사용자 값만)·단추 하나·'이렇게 이해했어요' 줄.
   실행: node tools/asst-cond-button-test.js */
const fs = require('fs'), path = require('path');
const R = require('./assistant-eval/run.js'), HYB = require('../assets/assistant-hybrid.js');
let ok = 0, bad = 0; const check = (n, c, x) => { if (c) ok++; else { bad++; console.log('✗', n, x === undefined ? '' : JSON.stringify(x).slice(0, 600)); } };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
(async () => {
  const E = Object.assign(R.envOf(), { rules: R.rulesOf() });
  /* 가짜 창구: AI 가 도구를 차례로 부르고(인자는 실제 AI 모양), 결과를 받아 끝냄 */
  const mkGw = calls => ({ cfg: { on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678' }, adapter: () => ({ ready: () => true }), state: { srvLive: true, live: true },
    chat: async (req, cb) => { const results = []; for (const c of calls) { const args = typeof c.args === 'function' ? c.args(results) : c.args; results.push({ tool: c.name, args, r: await cb(c.name, args) }); } return { ok: true, text: '답이에요.', results, won: 0.3, tier: 'luna', model: 'gpt-6-luna', rounds: 2 }; } });
  const run = async (q, calls) => { const H = HYB.create({ gw: mkGw(calls), E }); const o = await H.handle(q, null, { live: true, first: 1, turns: [], users: [], noPre: 1 }); return o && o.msgs ? o.msgs[o.msgs.length - 1].hy : null; };
  const view = hy => HYB.html(hy, { esc, href: x => x, row: 1 });
  const one = (n, hy) => { const h = view(hy), c = (h.match(/data-track="asst_cond"/g) || []).length, p = hy && hy.cond ? hy.cond.href.split(/[?#]/)[0] : '';
    const same = (h.match(/<a [^>]*href="([^"]*)"/g) || []).map(a => /href="([^"]*)"/.exec(a)[1].split(/[?#]/)[0]).filter(x => x === p).length;
    check(n + ': 단추 하나(같은 화면 링크와 합침)·이름', c === 1 && same === 1 && /조건 직접 입력해서 찾기 ›<\/a>/.test(h) && !/양식으로 자세히 계산하기/.test(h), h.slice(-700)); return h; };
  const qOf = href => { const i = href.indexOf('?'); return i < 0 ? {} : Object.fromEntries(new URLSearchParams(href.slice(i + 1))); };

  /* ① 월세 오피스텔 — 보증금은 AI 가 가정(assume) → 주소·요약에 넣지 않음 */
  const h1 = await run('서울에서 월세 100만 원 이하 오피스텔 찾아줘', [{ name: 'budget_search', args: { deal: 'wolse', max: 10000, rent_max: 100, region: '서울', kind: 'offi', assume: '보증금 1억 원 이하로 가정' } }]);
  check('월세 오피스텔: 전월세 화면(오피스텔·서울)', h1 && h1.cond && /^jeonse\/\?/.test(h1.cond.href) && qOf(h1.cond.href).k === 'o' && qOf(h1.cond.href).sdn === '서울', h1 && h1.cond);
  check('월세 오피스텔: 요약 = 월세 100만 원 이하 · 서울 · 오피스텔(가정한 보증금은 없음)', h1 && h1.cond.sum.join(' · ') === '월세 100만 원 이하 · 서울 · 오피스텔', h1 && h1.cond.sum);
  const v1 = one('월세 오피스텔', h1);
  check('월세 오피스텔: 화면에 이렇게 이해했어요 줄', /<p class="hy-und2"><b>이렇게 이해했어요:<\/b> <button[^>]*data-fix="월세 100만 원 이하"[^>]*>월세 100만 원 이하<\/button> · <button[^>]*data-fix="서울"[^>]*>서울<\/button> · <button[^>]*data-fix="오피스텔"[^>]*>오피스텔<\/button> <small class="hy-fixh">[^<]*<\/small><\/p><div class="ac">/.test(v1), v1.slice(-600));
  /* 아파트 월세는 지도 조건(hq)에 월세 상한까지 */
  const h1b = await run('마포구 아파트 보증금 2억에 월세 150만 원 이하', [{ name: 'budget_search', args: { deal: 'wolse', max: 20000, rent_max: 150, region: '마포구', kind: 'apt' } }]);
  const hq = h1b && /^map\/\?hq=/.test(h1b.cond.href) ? JSON.parse(decodeURIComponent(h1b.cond.href.slice(8))) : null;
  check('아파트 월세: 지도 조건(마포구 11440·아파트·월세·보증금 0~2억·월세 150)', hq && hq.g[0] === '11440' && hq.t[0] === 'apt' && hq.l[0] === 'wolse' && hq.b[1] === 20000 && hq.m === 150, h1b && h1b.cond);
  const HQ = require('../assets/home-query.js'); HQ.setDict(JSON.parse(fs.readFileSync(path.join(__dirname, '../assets/bjd.json'), 'utf8')));
  const Qb = hq && HQ.fromUrl(h1b.cond.href.slice(8));
  check('지도가 같은 조건으로 되살림(지역·종류·거래·보증금)', Qb && Qb.deal[0] === 'wolse' && Qb.types[0] === 'apt' && Qb.budget.hi === 20000 && Qb.region.gus[0].code === '11440', Qb);
  // 지도 초기화 함수에 실제 비서 링크를 전달해 조건과 화면 표시를 함께 확인한다.
  const mapPage = fs.readFileSync(path.join(__dirname, '../map/index.html'), 'utf8');
  const init = mapPage.match(/async function hqInit\(\)\s*\{[\s\S]*?\n\}/);
  const bar = { hidden: true };
  const ctx = { Q: new URL(h1b.cond.href, 'https://example.invalid/').searchParams,
    window: { JDJ_HQ: HQ }, JDJ_HQ: HQ, JB: { SITE: '' }, GEO: null, HQQ: null,
    J: async () => JSON.parse(fs.readFileSync(path.join(__dirname, '../assets/bjd.json'), 'utf8')), $: () => bar, esc };
  if (init) await require('node:vm').runInNewContext(init[0] + '\nhqInit()', ctx);
  check('지도 화면: 월세 150만 원과 보증금 2억원이 동시에 복원·표시됨',
    ctx.HQQ?.rent?.hi === 150 && ctx.HQQ?.budget?.hi === 20000 && !bar.hidden &&
    /150만/.test(bar.innerHTML) && /2억/.test(bar.innerHTML), bar);

  /* ② 대출 한도 */
  const h2 = await run('연봉 7천 무주택인데 9억 아파트 사면 대출 얼마나 나와요?', [{ name: 'loan_limit', args: { price: 90000, income: 7000, own: 'none' } }]);
  check('대출 한도: loan/?p=90000&o=none#i=7000(소득은 # 뒤에만)', h2 && h2.cond.href === 'loan/?p=90000&o=none#i=7000', h2 && h2.cond);
  check('대출 한도: 요약', h2 && h2.cond.sum.join(' · ') === '집값 9억 원 · 연 소득 7,000만 원 · 무주택', h2 && h2.cond.sum);
  one('대출 한도', h2);
  /* AI 가 가정한 금리·집값(assume)은 주소에 넣지 않음 */
  const h2b = await run('연봉 7천이면 대출 얼마나 나와요?', [{ name: 'loan_limit', args: { price: 80000, income: 7000, rate: 4, assume: '수도권 8억 아파트·연 4%' } }]);
  check('대출 한도(가정): 가정한 집값·금리는 빼고 연 소득만', h2b && h2b.cond.href === 'loan/#i=7000', h2b && h2b.cond);

  /* ③ 양도세 — 날짜는 일까지 말했을 때만 주소에(지어내지 않음) */
  const h3 = await run('2015년 3월 2일에 5억에 산 아파트 12억에 팔면 양도세 얼마예요? 1주택이에요', [{ name: 'transfer_tax', args: { acq: '2015-03-02', acqp: 50000, salep: 120000, hh: 1 } }]);
  check('양도세: tax/#cgt;ad;ap;sp;hs', h3 && h3.cond.href === 'tax/#cgt;ad=2015-03-02;ap=50000;sp=120000;hs=1', h3 && h3.cond);
  check('양도세: 요약', h3 && /산 때 2015년 3월 2일 · 산 가격 5억 원 · 팔 가격 12억 원 · 우리 세대 1주택/.test(h3.cond.sum.join(' · ')), h3 && h3.cond.sum);
  one('양도세', h3);
  const h3b = await run('2015년에 5억에 산 집 12억에 팔면 양도세?', [{ name: 'transfer_tax', args: { acq: '2015', acqp: 50000, salep: 120000, hh: 1, assume: '1세대 1주택' } }]);
  check('양도세(연도만·집 수 가정): 날짜·집 수는 주소에 없음', h3b && h3b.cond.href === 'tax/#cgt;ap=50000;sp=120000', h3b && h3b.cond);

  /* ④ 청약 가점 */
  const h4 = await run('무주택 5년 부양가족 3명 통장 10년이면 청약 가점 몇 점?', [{ name: 'chungyak', args: { homeown: 'n', nohome_years: 5, deps: 3, acc_years: 10 } }]);
  check('청약: chungyak/?own=n', h4 && h4.cond.href === 'chungyak/?own=n', h4 && h4.cond);
  check('청약: 요약', h4 && h4.cond.sum.join(' · ') === '무주택 · 무주택 5년 · 부양가족 3명 · 통장 10년', h4 && h4.cond.sum);
  one('청약', h4);
  const h4b = await run('청약 가점 64점이면 서울 당첨 가능해요?', [{ name: 'rule_info', args: { q: '청약 가점 64점 서울 당첨' } }]);
  check('청약(가점을 말함, 일반 상담 도구): 청약 화면(대표 12/17 13:22 — 전체가 아니라 그 분야)', h4b && /^chungyak\//.test(h4b.cond.href), h4b && h4b.cond);

  /* ⑤ 단지 비교 */
  const djA = { name: '은마' }, djB = { name: '잠실엘스' };
  const h5 = await run('은마랑 잠실엘스 비교해줘', [{ name: 'danji_find', args: djA }, { name: 'danji_find', args: djB },
    { name: 'danji_compare', args: rs => ({ a: rs[0].r.value, b: rs[1].r.value }) }]);
  const k5 = h5 && qOf(h5.cond.href).k;
  check('단지 비교: ask/?k= 두 단지', h5 && /^ask\/\?k=/.test(h5.cond.href) && k5 && k5.split('!').length === 2 && /은마/.test(k5) && /잠실엘스/.test(k5), h5 && h5.cond);
  check('단지 비교: 요약 = 은마 · 잠실엘스', h5 && h5.cond.sum.join(' · ') === '은마 · 잠실엘스', h5 && h5.cond.sum);
  one('단지 비교', h5);

  /* ⑥ 재건축 투자 */
  const h6 = await run('은마 재건축 투자하면 얼마 남아요?', [{ name: 'redev_value', args: { zones: '은마' } }]);
  check('재건축 투자: 분담금 계산 화면', h6 && /^villa\/calc\//.test(h6.cond.href), h6 && h6.cond);
  check('재건축 투자: 요약 = 은마', h6 && h6.cond.sum[0] === '은마', h6 && h6.cond.sum);
  one('재건축 투자', h6);
  check('재건축: 구역 링크가 있으면 그 구역(z=)으로', HYB.condOf([{ tool: 'redev_value', args: { zones: '한남3구역' } }], { t: 'x', E, links: [{ t: '한남3 구역 정보', href: 'villa/z/H3/' }] }).href === 'villa/calc/?z=H3');

  /* 일반 지식 → 길잡이(질문을 넣은 주소) */
  const h7 = await run('전세권 설정이 뭐예요?', [{ name: 'rule_info', args: { q: '전세권 설정' } }]);
  check('일반 지식(전세권): 그 분야 화면 jeonse/(대표 12/17 13:22)', h7 && h7.cond.href === 'jeonse/', h7 && h7.cond);
  check('일반 지식: 조건 없으면 이해 줄 없음', h7 && !h7.cond.sum.length && !/hy-und2/.test(view(h7)));
  one('일반 지식', h7);

  /* 기존 양식 링크와 합치기·cond 없는 옛 답 */
  const L = HYB.condLinks([{ t: '대출 한도 자세히', href: 'loan/' }, { t: '지도', href: 'map/' }], { t: HYB.COND_T, href: 'loan/?p=1' });
  check('같은 화면(대출) 링크는 단추 하나로 맨 끝', L.length === 2 && L[0].href === 'map/' && L[1].cond && L[1].href === 'loan/?p=1', L);
  check('cond 없는 답은 예전 양식 단추 그대로', /양식으로 자세히 계산하기 \(대출 한도\)/.test(view({ kind: 'ai', t: 'x', links: [{ t: '대출 한도 자세히', href: 'loan/' }] })));

  /* 규칙 경로(실제 AI 아님) 답에도: 대출 상담 */
  const gwR = { cfg: { on: true, provider: 'server' }, adapter: () => ({ ready: () => true }), state: {},
    plan: async () => ({ ok: true, provider: 'local', live: false, model: '', tier: '', pick: '', won: 0, plan: { goal: 'loan', say: '', slots: { price: 90000, income: 7000 }, calls: [{ tool: 'loan_limit', args: { price: 90000, income: 7000 } }], ask: [], conf: 0.9 } }) };
  const oR = await HYB.create({ gw: gwR, E, live: () => false }).handle('연봉 7천인데 9억 집 사면 대출 한도 얼마예요', null, { live: false, turns: [], users: [] });
  const cR = oR && oR.msgs && oR.msgs.map(m => m.hy && m.hy.cond).filter(Boolean);
  check('규칙 경로 대출: 마지막 답 칸에 단추 하나·loan/?p=90000#i=7000', cR && cR.length === 1 && cR[0].href === 'loan/?p=90000#i=7000', oR && (oR.msgs || oR));
  if (cR && cR.length) { const m = oR.msgs.find(x => x.hy && x.hy.cond), h = HYB.html(m.hy, { esc, href: x => x }); check('규칙 경로: 화면 단추 하나', (h.match(/asst_cond/g) || []).length === 1 && (h.match(/href="loan\//g) || []).length === 1, h); }

  /* 페이지가 주소 조건을 읽는지(작게 더한 곳) */
  const rd = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
  check('대출 화면: #i= 연 소득(주소 ? 에는 없음)', /i=\(\\d\{1,6\}\)/.test(rd('loan/index.html')) && !/Q\.get\('i'\)/.test(rd('loan/index.html')));
  check('내 집 마련 화면: #i=;c=;d=', /\[icd\]\)=/.test(rd('buy/index.html')));
  const af = HYB.condOf([{ tool: 'afford', args: { income: 7000, cash: 30000, own: 'none', region: '서울' } }], { t: 'x', E });
  check('살 수 있는 집값: buy/?o=none&r=seoul#i=7000;c=30000', af.href === 'buy/?o=none&r=seoul#i=7000;c=30000', af);
  check('전월세 화면: ?sdn= 시·도 이름', /q\.get\('sdn'\)/.test(rd('jeonse/index.html')));
  check('청약 화면: ?own=·birth=·acc=', /P0\.get\('own'\)/.test(rd('chungyak/index.html')) && /P0\.get\('acc'\)/.test(rd('chungyak/index.html')));
  check('내 집 마련 화면: ?i=·c=·o=·r=', ['i', 'c', 'o', 'r'].every(k => rd('buy/index.html').indexOf(`QS.get('${k}')`) >= 0 || rd('buy/index.html').indexOf(`QS.has('${k}')`) >= 0));
  check('세금 화면: #cgt;·#acq; 읽기', /v === 'cgt'/.test(rd('tax/tax-ui.js')) && /v === 'acq'/.test(rd('tax/tax-ui.js')));
  console.log(`asst-cond-button: ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
