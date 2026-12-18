/* 내 비서 상담 300문항 — 규칙·도구 경로 실행기(engine [교차검증] 비서 상담 300문항, 엔진 docs/collab/41-assistant-eval.md)
   실행: node tools/assistant-eval/run.js </dev/null                 → 요약(분야별 통과율) + 틀린 문항
         node tools/assistant-eval/run.js --json=out.json            → 문항별 답·채점 결과 파일
         node tools/assistant-eval/run.js --only=cpt-01,cgt-03       → 몇 문항만
   하는 일(바깥 호출 없음, 비용 0원):
     ① 대화 경로 — 내 비서 화면과 같은 순서: 혼합 경로(assets/assistant-hybrid.js, 언어모델 자리는 모의 응답) → 못 하면 규칙 길잡이(assets/guide-core.js)
        → 못 알아들으면 짧은 문장은 단지 찾기(ask-core), 아니면 되짚기(missHelp). 화면에 보일 글·되묻는 칸·링크·출처·기준일을 '답 기록'으로 모아요.
     ② 도구 경로 — 문항에 call 이 있으면 허용 도구(assets/assistant-tools.js)를 언어모델이 부르는 모양 그대로 불러 값을 기대값(ref.js 따로 계산)과 비교.
     ③ 채점 — grade.js(실제 AI·ChatGPT 답도 같은 채점기). 자료: tools/fixtures/assistant-hybrid.json(강남·송파 단지·은마 공시가격). 오늘 = 2026-12-05 고정. */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..'), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const G = require('../../assets/guide-core.js'), TL = require('../../assets/assistant-tools.js'), HYB = require('../../assets/assistant-hybrid.js'), LLM = require('../../assets/llm-gateway.js');
const M = require('../../assets/mine-core.js'), AC = require('../../assets/ask-core.js'), GS = require('../../assets/gongsi.js');
const T = require('../../tax/tax-engine.js'), L = require('../../assets/loan-core.js'), ADJ = require('../../tax/adjusted-areas.js'), REG = require('../../assets/reg-zones.js');
const CY = require('../../chungyak/cy-engine.js'), RD = require('../../assets/redev-core.js'), H0 = require('../../assets/hug-core.js');
const GRADE = require('./grade.js');
const VOL = require('../../assets/volume-core.js'), AVOL = require('../../assets/asst-volume.js');
/* 거래량 상담(cases-volume.json, engine 43 문서): 화면이 받는 공개 자료 대신 tools/fixtures/volume.json(엔진 volume_feed.py 실제 출력 일부) */
try { const VF = JSON.parse(read('tools/fixtures/volume.json')); try { VF.land = JSON.parse(read('tools/fixtures/land-volume.json')); } catch (e) { /* 토지 문항은 자료 없음 */ } VOL.setFetch(async u => { const m = /data\/(house|presale|land)\/(\w+)\.json/.exec(u); return m && VF[m[1]] ? VF[m[1]][m[2]] || null : null; }); } catch (e) { /* 자료 없으면 거래량 문항은 '자료 없음' */ }
const RSTAT = require('../../assets/region-stats-core.js');
/* 관리비·대형마트·공매(cases-life.json, engine 44 문서 78·75·81번): 공개 kcost/sNN.json·life/sNN.json·region/onbid.json 대신 tools/fixtures/life-data.json(엔진 newapis.py·life.py 실제 출력 일부) */
const ALIFE = require('../../assets/asst-life.js');
try { const LF = JSON.parse(read('tools/fixtures/life-data.json')); ALIFE.setFetch(async u => { const m = /data\/(kcost|life)\/(\w+)\.json/.exec(u); if (m) return (LF[m[1]] || {})[m[2]] || null; return /region\/onbid\.json/.test(u) ? LF.onbid || null : null; }); } catch (e) { /* 자료 없으면 관리비·공매 문항은 '자료 없음' */ }
/* 가까운 지하철역(cases-station.json, engine 44 문서 72번): 공개 poi/sNN.json·sNN_xy.json 대신 tools/fixtures/station-near.json(엔진 content_kit poi 실제 출력 일부 — 부산·대구·대전) */
const STN = require('../../assets/station-near.js');
const STNE = (() => { try {
  const SF = JSON.parse(read('tools/fixtures/station-near.json')), fl = s => String(s || '').replace(/\s/g, '').toLowerCase();
  const find = n => SF.danji.find(d => [d.apt].concat(d.alias || []).some(a => fl(n).indexOf(fl(a)) >= 0)) || null;
  return { findDanji: async n => find(n), xyOf: async d => d.xy || null, poi: async sd => SF.poi[sd] || null,
    mineUrl: d => 'mine/?sd=' + d.sd + '&d=' + encodeURIComponent([d.code, d.dong, d.jibun, d.apt].join('|')), mapUrl: d => 'map/?sd=' + d.sd + '&f=1&po=1' };
} catch (e) { return { findDanji: async () => null, xyOf: async () => null, poi: async () => null }; } })();
/* 동네 구성 통계(cases-region.json, engine #193·#194): 공개 region/more.json 대신 tools/fixtures/region-more.json(엔진 region_pulse.build_more 실제 출력 2026-12-07) */
try { const RF = JSON.parse(read('tools/fixtures/region-more.json')); RSTAT.setFetch(async () => RF); } catch (e) { /* 자료 없으면 동네 통계 문항은 '자료 없음' */ }
try { globalThis.JDJ_GBUDGET = require('../../assets/guide-budget.js'); } catch (e) { /* 없으면 예산 시나리오는 질문만 */ }
try { globalThis.JDJ_GREDEV = require('../../assets/guide-redev.js'); } catch (e) { /* 재개발 시나리오 질문만 */ }

const TODAY = '2026-12-05';
/* 조건으로 집 찾기(engine #168): 법정동 사전 + 공개 자료 일부 */
const HQ = (() => { try { const H = require('../../assets/home-query.js'); H.setDict(JSON.parse(read('assets/bjd.json'))); return H; } catch (e) { return null; } })();
const HQF = (() => { try { return JSON.parse(read('tools/fixtures/home-query.json')); } catch (e) { return null; } })();
const HQE = { today: TODAY, toYm: HQF ? HQF.to : '', asOf: '국토교통부 실거래 2026년 11월 신고분까지', load: async gu => HQF && HQF.gu[gu] ? Object.assign({ gu }, HQF.gu[gu]) : null };
/* 화면 guide.js 가 긴 시세 질문도 단지부터 찾는지(2026-12-05 이후) — 예전 코드로 '고치기 전' 점수를 잴 때도 같은 실행기를 쓰려고 파일을 보고 정해요 */
const GUIDE_PRICEQ = /const priceQ = /.test(read('assets/guide.js')), GUIDE_FUZZY = /fuzzyFind/.test(read('assets/guide.js')), GUIDE_GIFTEXP = /ST\.expSaid/.test(read('assets/guide.js'));
const FX = JSON.parse(read('tools/fixtures/assistant-hybrid.json'));
const SC = JSON.parse(read('assets/guide/scenarios.json')), LEX = JSON.parse(read('assets/guide/lexicon.json'));
const CTXJ = JSON.parse(read('tools/guide-eval/ctx.json'));
const D = { sc: SC.sc, lex: LEX, q: SC.q, narrow: SC.narrow, src: SC.src };
const ctx = { sgg: CTXJ.sgg, sido: CTXJ.sido, today: TODAY };

/* 단지 목록(화면 ask.js find 와 같게: 이름이 맞는 단지 → 없으면 가장 비슷한 단지) */
const GR = new Map(); for (const [k, d] of M.groupDanji(FX.list.map(M.listRow))) { d.sd = 's11'; GR.set('s11|' + k, d); }
/* 미래 계획 상담(cases-future.json, engine #42): 화면 assistant/ 처럼 계획 자료집·역 시세·단지 위치를 넘겨 assistant-future 경로가 돌게(tools/future-plans-test.js 와 같은 자료) */
const FUT = (() => { try {
  const FF = JSON.parse(read('tools/fixtures/future-plans.json'));
  for (const [k, d] of M.groupDanji(FF.list.map(M.listRow))) { d.sd = /^11/.test(d.code) ? 's00' : /^28/.test(d.code) ? 's03' : 's08'; if (![...GR.values()].some(x => x.code === d.code && x.apt === d.apt)) GR.set(d.sd + '|' + k, d); }
  return { D: JSON.parse(read('data/plans/future-plans.json')), SP: JSON.parse(read('data/plans/station-prices.json')), xyOf: async d => FF.xy[`${d.code}|${d.dong}|${d.jibun || ''}`] || null };
} catch (e) { return null; } })();
function envOf() {
  return { T, L, ADJ, REG, M, A: AC, G, SC: SC.sc, RD, CY, H: H0, today: TODAY, months: FX.months, dataAt: FX.cut,
    sggName: c => (FX.sgg[c] || {}).name || '',
    findDanji: async n => { const r = AC.parse(n, GR); let s = r.segs.find(x => x.pick || (x.cands || []).length); if (!s) s = AC.loose(GR, n); return s ? { pick: s.pick, cands: s.cands, dominant: s.dominant, loose: !!s.loose } : null; },
    gongsi: { load: async c => (FX.gongsi || {})[c] || null, pick: GS.pick },
    loadUnits: async c => FX.units.filter(u => u[0] === c), cmpHref: () => 'ask/?k=eval',
    cyNotices: [], cyRows: [], future: FUT || undefined, VOL, RSTAT, sggList: ctx.sgg, sidoList: ctx.sido };
}

/* 화면 글 모으기: 객체 안의 모든 글자(링크 주소 제외) */
function textOf(v, out) {
  out = out || [];
  if (v == null) return out;
  if (typeof v === 'string' || typeof v === 'number') { out.push(String(v)); return out; }
  if (Array.isArray(v)) { v.forEach(x => textOf(x, out)); return out; }
  if (typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k === 'href' || k === 'url' || k === 'id' || k === 'sid') continue; textOf(x, out); }
  return out;
}
function linksOfObj(v, out) {
  out = out || [];
  if (!v || typeof v !== 'object') return out;
  if (Array.isArray(v)) { v.forEach(x => linksOfObj(x, out)); return out; }
  if (typeof v.href === 'string') out.push(v.href);
  for (const x of Object.values(v)) if (x && typeof x === 'object') linksOfObj(x, out);
  return out;
}

/** 대화 한 번(첫 문장 + 이어지는 문장들) → 답 기록 { route, text, asks, links, src, asOf, tools, turns } */
/* 카드 이어 묻기(cases-card.json — 대표 휴대폰 12/8): 문항의 log(비서가 먼저 보낸 소식 카드) 뒤 이어 묻는 말을 화면과 같은 순서로(guide.js ctxAnswer — 맨 먼저) assets/asst-card.js 로.
   자료: tools/fixtures/card-ctx.json(jangdaejang-data 2026-12-08 도봉구 실제 출력 일부) */
const ACARD = require('../../assets/asst-card.js'), FCORE = require('../../assets/future-core.js'), ATOP = require('../../assets/asst-topics.js');
/* 단지 전세(asst-topics danjiRent): 공개 data/rent 대신 tools/fixtures/rent-danji.json(jangdaejang-data 2026-12-08 송파구 잠실엘스 줄) */
const RENTE = (() => { try { const RF = JSON.parse(read('tools/fixtures/rent-danji.json')); return { loadRent: async c => RF[c] || null, jeonse: ACARD.jeonse }; } catch (e) { return null; } })();
/* 시세 질문(assets/asst-market.js — 2026-12-09 공개 직후): 공개 price/·rent/·rent/index.json 대신 tools/fixtures/asst-market.json(jangdaejang-data 2026-12-09 실제 출력 일부 — 최근 6개월),
   법정동 사전은 assets/bjd.json, 단지 찾기는 그 자료의 단지 목록(ask-core parse) */
const AMKT = require('../../assets/asst-market.js');
const ACTX = require('../../assets/asst-ctx.js');   // 이어 묻는 짧은 말 문맥(화면 guide.js 와 같은 자리 — 가리키는 말 풀기 다음)
const MKE = (() => { try {
  const F = JSON.parse(read('tools/fixtures/asst-market.json')), B = JSON.parse(read('assets/bjd.json')), GR = new Map();
  Object.keys(F.price).forEach(g => { for (const [k, d] of M.groupDanji(F.price[g].units)) { d.sd = 's00'; GR.set(g + '|' + k, d); } });
  return { bjd: async () => B, loadPrice: async g => F.price[g] || null, loadRent: async g => F.rent[g] || null, rentIndex: async () => F.rentIndex, nameText: AC.nameText,
    sggName: g => ({ 11710: '송파구', 11680: '강남구', 11440: '마포구', 11650: '서초구', 41135: '성남시 분당구' })[g] || '', sggOf: sd => sd === '11' ? ['송파구', '강남구', '마포구'] : [],
    findDanji: async n => { const r = AC.parse(n, GR), x = r.segs.find(z => z.pick); if (x) return { code: x.pick.code, dong: x.pick.dong, apt: x.pick.apt, jibun: x.pick.jibun, sd: x.pick.sd }; const c = r.segs.find(z => (z.cands || []).length); return c ? { cands: c.cands.slice(0, 4).map(d => ({ code: d.code, dong: d.dong, apt: d.apt })) } : null; } };
} catch (e) { return null; } })();
const CARDE = (() => { try {
  const F = JSON.parse(read('tools/fixtures/card-ctx.json'));
  return { today: F.today, rate: F.rate, RSTAT, FC: FCORE, sggName: c => c === '11320' ? '도봉구' : '', danjiHref: TL.danjiHref,
    future: { D: JSON.parse(read('data/plans/future-plans.json')), xyOf: async d => F.xy[`${d.code}|${d.dong}|${d.jibun || ''}`] || null },
    loadUnits: async c => c === '11320' ? F.units : [], loadRent: async c => c === '11320' ? F.rent : null, loadBrief: async c => c === '11320' ? F.brief : null,
    findDanji: async n => /삼익세라믹/.test(n) ? { pick: { code: '11320', dong: '쌍문동', jibun: '56', apt: '삼익세라믹', sd: 's00' } } : null };
} catch (e) { return null; } })();
/* 규칙 상담 모듈 도구(assets/asst-rule-tools.js — 대표 12/10 10:41 '모든 자료·계산기를 AI 비서에'): 화면 guide.js toolEnv 와 같은 창구를 시험 자료로 */
const RT = require('../../assets/asst-rule-tools.js'), ANEWS = require('../../assets/asst-news.js');
const AGEN = require('../../assets/asst-generic.js');   // 흔한 짧은 질문 바로 답하기(engine #286)
const ALEAD = !process.env.JDJ_NO_LEAD && fs.existsSync(path.join(ROOT, 'assets/asst-lead.js')) ? require('../../assets/asst-lead.js') : null;   // JDJ_NO_LEAD=1 → '고치기 전' 비교   // 앞 문장 + 뒤 질문(대표 12/10 12:57) — 예전 코드로 '고치기 전' 점수를 잴 때는 없음
const NEWSF = (() => { try { return JSON.parse(read('tools/fixtures/asst-news.json')); } catch (e) { return null; } })();
const NOTF = (() => { try { return JSON.parse(read('tools/fixtures/asst-notice/notices.json')); } catch (e) { return null; } })();
/* 부동산 전문가 상담(assets/asst-plan.js): 화면 guide.js planEnv 와 같은 창구를 시험 자료로 */
const APLAN = (() => { try { return require('../../assets/asst-plan.js'); } catch (e) { return null; } })();
const APLAN_GATE = /(어디|얼마|살\s*수|대출|변동|고정|주기|혼합|보금자리|디딤돌|신생아|경계|문턱|월세|전세|시장|흐름|분위기|소문|던데|맞아|억|이면|면\?|맞벌이|신혼|생애)/;   // 화면 guide.js PLAN_GATE 와 같음
const PLANF = (() => { try { return JSON.parse(read('tools/fixtures/asst-plan.json')); } catch (e) { return null; } })();
const BJD = (() => { try { return JSON.parse(read('assets/bjd.json')); } catch (e) { return null; } })();
function planEnvEval() {
  return { today: '2026-12-10', ctx, market: async () => NEWSF && NEWSF.market, news: async () => NEWSF && NEWSF.news, policy: async () => PLANF && PLANF.policy, rentIndex: async () => PLANF && PLANF.rentIndex, bjd: async () => BJD };
}
function rulesOf(today) {
  return RT.make({ G, D, ctx, today: today || TODAY, dataAt: FX.cut, mkt: MKE, notices: async () => NOTF, rentE: RENTE,
    life: { G, ctx, A: AC, findDanji: envOf().findDanji }, stn: STNE, hq: HQE, calcEnv: async () => envOf(),
    newsE: NEWSF ? { today: NEWSF.today, news: async () => NEWSF.news, market: async () => NEWSF.market, loanRates: async () => NEWSF.loanRates } : null,
    mods: { ANEWS } });
}
async function converse(texts, E, cardLog) {
  const CLOG = cardLog && CARDE ? cardLog.map((am, i) => ({ who: 'bot', am, id: 'p:c' + i, at: Date.now() - 60000 + i })) : null;
  const HY = HYB.create({ gw: LLM.create({ on: true, provider: 'mock' }), E, live: () => false });
  let hst = null, ST = null;
  const rec = { route: '', routes: [], text: '', asks: [], links: [], src: 0, asOf: 0, tools: [], cards: 0, askN: 0, quick: 0, per: [], log: CLOG ? CLOG.slice() : [] };
  /* 연속 상담 채점(journey.js, engine #239): 발화마다 시작 위치·되묻기·단추·링크 수, 화면 대화 줄(log — 실제 AI 요청의 최근 대화 turnsOf 재료) */
  const bm = (o) => rec.log.push(Object.assign({ who: 'bot', at: Date.now() }, o));   // askN = 화면에 실제로 보인 되묻기 말풍선 수(이유 줄 검사용)
  const push = (s) => { rec.text += (rec.text ? '\n' : '') + s; };
  for (let i = 0; i < texts.length; i++) {
    let t = texts[i];
    const lastMap = rec.mapSeed;
    rec.mapSeed = '';
    rec.per.push({ t, start: rec.text.length, r0: rec.routes.length, l0: rec.links.length, a0: rec.askN, q0: rec.quick, s0: rec.src, k0: rec.asks.length, m0: rec.log.length + 1 });
    const spoken=G.spoken(t);
    const extraDetail=G.activeSummary(spoken,ST,D) || (!ST||ST.done) && (await G.publicPrice(spoken,rec.log,async name=>(await E.findDanji(name))?.pick,async(d,area)=>GS.pick(await E.gongsi.load(d.code),{...d,area,band:null})) || G.detailFollow(spoken,rec.log));
    rec.log.push({ who: 'me', t, at: Date.now() });
    t=spoken;
    if(!ST||ST.done) t=G.refineQuery(t,rec.log.slice(0,-1));
    if(extraDetail){rec.routes.push('detail');push(extraDetail);bm({t:extraDetail});continue;}
    /* ⓪-a 가리키는 말 풀기(화면 guide.js 와 같은 순서 — 맨 먼저, assets/asst-topics.js rewrite): '그거·그 집·이렇게' → 방금 대화의 대상, '아니 ○○ 말한 거야' → ○○로 바꾸기 */
    { const RW = ATOP.rewrite(t, rec.log.slice(0, -1)); if (RW) { if (RW.sw) { rec.log[rec.log.length - 1].subj = RW.subj; push(RW.say); bm({ t: RW.say }); rec.tp = null; } t = RW.t; } }
    /* ⓪-c 이어 묻는 짧은 말(assets/asst-ctx.js follow — 화면 guide.js 와 같은 조건): '그럼 전세는?'·'59는?'·'강남구는?'·'대출 얼마나 나와?' → 완전한 질문, '옆 단지랑 비교해줘' → 옆 단지 */
    /* ⓪-p 후보 되묻기 뒤 이어 묻기(화면 guide.js 와 같은 자리): '그럼 전세는?' → 그 후보들을 전세 시세 단추로 다시 */
    { const PF = ACTX.pickFollow ? ACTX.pickFollow(t, rec.log.slice(0, -1)) : null;
      if (PF) { rec.routes.push('ctx_pick'); if (!rec.route) rec.route = 'ctx_pick'; push(PF.ask.t + ' ' + PF.ask.quick.map(q => q[1]).join(' · ') + ' ' + PF.ask.why); rec.asks.push('danji'); rec.askN++; rec.quick++; bm({ t: PF.ask.t, quick: PF.ask.quick }); continue; } }
    /* ⓪-p2 부동산 전문가 상담(화면 guide.js planTry 와 같은 자리·같은 조건 — 후보 되묻기 다음, 이어 묻기 전): assets/asst-plan.js — 내 집 마련 플래너·금리 유형·경계선·소문·월세 vs 매수·시장 흐름
       자료: tools/fixtures/asst-news.json(금리·뉴스) + tools/fixtures/asst-plan.json(공개 policy.json·rent/index.json 일부) + assets/bjd.json */
    if (APLAN && !rec.mkPend && !(rec.hq && rec.hq.asked && HQ && HQ.alive(rec.hq)) && APLAN_GATE.test(t)) {
      const k = APLAN.topicOf(t, rec.log.slice(0, -1)), gAsk = !!(ST && !ST.done && ST.asked);
      if (k && !(gAsk && ['rumor', 'flow', 'jwhy', 'rtype', 'lease', 'plan'].indexOf(k) < 0)) {
        const PA = await APLAN.turn(t, rec.log.slice(0, -1), planEnvEval()).catch(() => null);
        if (PA && PA.msgs && PA.msgs.length) {
          if (gAsk) { bm({ pzOnly: 1, t: '' });   /* 화면과 같게: 첫 말풍선 없이 바로 답, 맨 아래 작은 [아까 ○○ 이어서 하기] 단추만(대표 12/14) */ }
          rec.routes.push('plan_' + PA.kind); if (!rec.route) rec.route = 'plan_' + PA.kind; rec.tools.push('plan_' + PA.kind);
          PA.msgs.forEach(m => {
            if (m.card) { push(textOf({ head: m.card.head, nums: m.card.nums, ex: m.card.ex }).join(' ') + (m.card.ex2 || []).map(r => ' ' + r.join(' ')).join('')); if (m.card.asOf) { push(m.card.asOf); rec.asOf++; } rec.src++; rec.cards++; (m.links || []).forEach(l => rec.links.push(l.href)); bm({ card: { head: m.card.head }, pl: m.pl }); }
            else { push(m.t + (m.why ? ' ' + m.why : '')); if ((m.quick || []).length) { rec.quick++; push(m.quick.map(x => x[1]).join(' · ')); } bm({ t: m.t, quick: m.quick }); }
          });
          ST = null; rec.tp = null; continue;
        }
      }
    }
    if (!rec.mkPend && !(rec.hq && rec.hq.asked && HQ && HQ.alive(rec.hq)) && !(rec.tp && ATOP.isFollow(t, rec.tp))) {
      let FW = ACTX.follow(t, rec.log.slice(0, -1));
      if (FW && ST && !ST.done && ST.asked && ['holdtax', 'deal'].indexOf(FW.why) < 0 && !(FW.why === 'money' && /^(그럼|그러면)?\s*(취득세|세금)/.test(t))) FW = null;   // 화면과 같게 — 길잡이가 묻는 중이면 새 주제 말만
      if (FW && FW.act === 'near') {
        const S = FW.subj, U = [...GR.values()].reduce((a, d) => a.concat((d.bands || []).map(b => [d.code, d.dong, d.apt, b[3], b[4], b[5], null, null, d.jibun])), []);
        const R = ACTX.nearRows(U, Object.assign({}, S.dj, { band: S.dj.band || '84㎡대' }), 3);
        rec.routes.push('ctx_near'); if (!rec.route) rec.route = 'ctx_near'; rec.tools.push('ctx_near');
        push(`${S.dj.apt} 옆 단지: ${R.rows.map(r => r.apt).join(' · ') || '없음'}`); rec.cards++; rec.src++; rec.asOf++; rec.quick++;
        bm({ card: { head: S.dj.apt + ' 옆 단지' }, cx: S }); continue;
      }
      if (FW && FW.t) { rec.tools.push('ctx_' + FW.why); t = FW.t; }
    }
    /* ⓪-k 조건 찾기 되묻기 중 분명한 새 질문(뉴스·금리·계산 고민·단지 이름)이면 되묻기를 접음(화면 guide.js 와 같게) */
    if (ALEAD && rec.hq && rec.hq.asked && HQ && HQ.alive(rec.hq)) {
      let brk = !!ANEWS.topicOf(ALEAD.newsText(t)) || G.ownQ(t) || /(취득세|양도세|증여세|중개보수|복비|종부세|재산세|금리)/.test(t);
      if (!brk && ALEAD.danjiQ(t)) { const p7 = AC.parse(t, GR); brk = p7.segs.some(x => x.pick || (x.cands || []).length >= 2) && ALEAD.realSkipped(p7.skipped).length <= 3; }
      if (brk) rec.hq = Object.assign({}, rec.hq, { asked: null });
    }
    /* ⓪-l 앞 문장 + 뒤 질문(화면 guide.js 와 같은 자리 — 실제 AI 먼저 다음, 뉴스 전): assets/asst-lead.js — 뉴스·의견·감탄 앞 절은 떼고 뒤 질문으로, 틀린 글자·붙여 쓴 질문 말 고쳐 읽기 */
    if (ALEAD) {
      const busyL = rec.mkPend || (ST && !ST.done && ST.asked) || (rec.hq && rec.hq.asked && HQ && HQ.alive(rec.hq)) || (rec.tp && ATOP.isFollow(t, rec.tp));
      const LS = busyL ? null : ALEAD.split(t);
      if (LS) { rec.tools.push('lead_' + LS.kind); t = LS.core; } else t = ALEAD.fix(t);
    }
    /* ⓪-n 오늘 뉴스·금리·오늘 거래(화면 guide.js 와 같은 순서 — 이어 묻기 다음, 청약 공고·시세 질문 전): assets/asst-news.js · 자료 tools/fixtures/asst-news.json(2026-12-10 공개 news.json·brief/market.json·loan_rates.json 일부) */
    if (NEWSF && !rec.mkPend && !(ST && !ST.done && ST.asked) && !(rec.hq && rec.hq.asked && HQ && HQ.alive(rec.hq)) && ANEWS.topicOf(ALEAD ? ALEAD.newsText(t) : t)) {
      const NA = await ANEWS.answer(t, { today: NEWSF.today, news: async () => NEWSF.news, market: async () => NEWSF.market, loanRates: async () => NEWSF.loanRates }).catch(() => null);
      if (NA && NA.card) {
        rec.routes.push('news_' + NA.kind); if (!rec.route) rec.route = rec.routes[0]; rec.tools.push('news_' + NA.kind);
        push(textOf({ head: NA.card.head, nums: NA.card.nums, ex: NA.card.ex }).join(' ') + (NA.card.ex2 || []).map(r => ' ' + r.join(' ')).join('')); push(NA.card.asOf || '');
        if (!NA.none) { rec.src++; rec.asOf++; } rec.cards++; (NA.links || []).forEach(l => rec.links.push(l.href)); if (NA.next) { push(NA.next); rec.quick++; }
        bm({ card: { head: NA.card.head } }); ST = null; rec.tp = null; continue;
      }
    }
    /* ⓪-g 흔한 짧은 질문(화면 guide.js 와 같은 자리 — 뉴스 다음, 시세 전): assets/asst-generic.js — 집 종류만·브랜드만·세금·내 집 마련·전망·금리 영향·지역 미래가치·공시가격(engine #286) */
    if (!rec.mkPend && !(ST && !ST.done && ST.asked) && !(rec.hq && rec.hq.asked && HQ && HQ.alive(rec.hq))) {
      const GA = AGEN.answer(t);
      if (GA) {
        rec.routes.push(GA.kind); if (!rec.route) rec.route = GA.kind; rec.tools.push(GA.kind);
        push(textOf({ head: GA.card.head, nums: GA.card.nums, ex: GA.card.ex }).join(' ')); rec.cards++; (GA.links || []).forEach(l => rec.links.push(l.href));
        bm({ card: { head: GA.card.head } });
        if (GA.news && NEWSF) { const NA = await ANEWS.answer(GA.news, { today: NEWSF.today, news: async () => NEWSF.news, market: async () => NEWSF.market, loanRates: async () => NEWSF.loanRates }).catch(() => null); if (NA && NA.card) { push(textOf({ head: NA.card.head, nums: NA.card.nums, ex: NA.card.ex }).join(' ')); push(NA.card.asOf || ''); rec.src++; rec.asOf++; rec.cards++; } }
        if (GA.ask) { push(GA.ask); rec.asks.push('gen'); rec.askN++; bm({ t: GA.ask }); }
        ST = null; rec.tp = null; continue;
      }
    }
    if ((!ST || ST.done) && HQ) {
      const query = AVOL.nextMap(lastMap,t,HQ) || t;
      if (AVOL.listing(query)) {
        const result = await AVOL.answer(query,{HQ});
        if (result && (result.ask || result.card)) {
          rec.mapSeed=AVOL.seedOf(query); rec.volPend=''; rec.hq=null; ST=null;
          rec.routes.push('volume'); if (!rec.route) rec.route='volume';
          if (result.ask) {push(result.ask.t); rec.askN++; rec.asks.push('region'); bm({t:result.ask.t});}
          else {push(result.card.head+' '+result.card.ex);result.links.forEach(l=>rec.links.push(l.href));bm({card:result.card});}
          continue;
        }
      }
    }
    /* ⓪-m 시세 질문(화면 guide.js 와 같은 순서 — 가리키는 말 풀기 다음, 조건으로 집 찾기 전): assets/asst-market.js — 단지 전월세·구/시/동 시세 요약·지역 되묻기 */
    if (MKE && !(rec.hq && rec.hq.asked && HQ && HQ.alive(rec.hq)) && !(rec.tp && ATOP.isFollow(t, rec.tp)) && !(ATOP.forceOf && ATOP.forceOf(t, rec.tp || null, { last: rec.lastSc || null, log: rec.log.slice(0, -1) })) && (!(ST && !ST.done && ST.asked) || G.ownQ(t) || rec.mkPend)) {
      const it = AMKT.intent(t);
      if (!(HQ && HQ.cityBudget(t)) && (rec.mkPend || (!it.other && (it.deal || it.price || it.budget)))) {
        const MA = await AMKT.answer(t, MKE, rec.mkPend || null).catch(() => null);
        rec.mkPend = MA && MA.pend ? MA.pend : null;
        if (MA && (MA.card || MA.ask)) {
          if (ST && !ST.done && ST.asked) { bm({ pzOnly: 1, t: '' });   /* 화면과 같게: 첫 말풍선 없이 바로 답, 맨 아래 작은 [아까 ○○ 이어서 하기] 단추만(대표 12/14) */ }
          ST = null; rec.routes.push('mkt'); if (!rec.route) rec.route = 'mkt'; rec.tools.push('mkt_' + MA.kind);
          if (MA.card) { push(textOf({ head: MA.card.head, nums: MA.card.nums, ex: MA.card.ex }).join(' ') + (MA.card.ex2 || []).map(r => ' ' + r.join(' ')).join('')); push(MA.card.asOf || ''); rec.src++; rec.asOf++; rec.cards++; bm({ card: { head: MA.card.head }, dj: MA.dj || undefined, cx: MA.dj && MA.dj.apt ? { kind: 'danji', dj: MA.dj, deal: /wolse/.test(MA.kind) ? 'wolse' : /jeonse/.test(MA.kind) ? 'jeonse' : 'sale' } : MA.rg ? { kind: 'region', rg: { n: MA.rg }, deal: MA.deal || 'sale', band: MA.band || '' } : undefined }); (MA.links || []).forEach(l => rec.links.push(l.href)); }
          if (MA.ask) { push(MA.ask.t + (MA.ask.why ? ' ' + MA.ask.why : '')); rec.asks.push('region'); rec.askN++; bm({ t: MA.ask.t }); if ((MA.ask.quick || []).length) rec.quick++; }
          else { push(MA.next || ''); if ((MA.quick || []).length) rec.quick++; }
          rec.tp = null; continue;
        }
      }
    }
    /* ⓪-h 조건으로 집 찾기(engine #168 — 화면 guide.js 와 같은 순서: 가리키는 말 풀기 다음, 맨 먼저): assets/home-query.js — 지역(법정동 사전)·주택 종류 OR·방·욕실·주차·준공·재건축 제외·특화,
       대화에서 더한 조건 쌓기·고치기·풀기, 조건별 맞음·안 맞음·확인 못 함(방 개수 미확인)으로 나눠 답. 자료: tools/fixtures/home-query.json(jangdaejang-data 실제 출력 일부) */
    let djFirst = false;   // 화면 guide.js 와 같게 — 단지를 콕 집은 질문은 조건 찾기 대화가 살아 있어도 단지 답 먼저
    if (HQ && ALEAD && ALEAD.danjiQ && !(rec.hq && rec.hq.asked) && ALEAD.danjiQ(t) && ((rec.hq && HQ.alive(rec.hq)) || HQ.detect(t))) { const pr9 = AC.parse(t, GR); djFirst = !!((ALEAD.pickSegs(pr9, t).length || ALEAD.candsOf(pr9)) && ALEAD.realSkipped(pr9.skipped).length <= 3); }
    if (HQ && !djFirst && (ST && !ST.done && ST.asked ? HQ.detect(t) : true)) {   // 길잡이가 묻는 중이면 그 답이 먼저(새 집 찾기 문장일 때만 — 화면과 같음)
      const HR = await HQ.turn(t, HQ.alive(rec.hq) ? rec.hq : null, HQE);
      rec.hq = HR.S;
      if (HR.handled) {
        if (ST && !ST.done && ST.asked) { bm({ pzOnly: 1, t: '' });   /* 화면과 같게: 첫 말풍선 없이 바로 답, 맨 아래 작은 [아까 ○○ 이어서 하기] 단추만(대표 12/14) */ }
        ST = null; rec.routes.push('hq'); if (!rec.route) rec.route = 'hq';
        HR.msgs.forEach(m => { const h = m.hy || {}; push(String(m.t || h.t || '').replace(/\*\*/g, '') + (h.why ? ' ' + h.why : '')); if (h.tbl) push((h.tbl.cap ? h.tbl.cap + ': ' : '') + h.tbl.rows.map(r => r.join(' ')).join(' / ')); if (h.kind === 'ask') { rec.askN++; rec.asks.push(HR.S && HR.S.asked || 'any'); } if ((h.quick || []).length) rec.quick++; (h.links || []).forEach(l => rec.links.push(l.href)); if ((h.src || []).length) rec.src++; if ((h.asOf || []).length) rec.asOf++; if (h.tbl) rec.cards++; bm({ hy: h }); });
        rec.tools.push('home_query'); rec.tp = null;
        continue;
      }
    }
    /* ⓪-b 길잡이가 묻는 중에 새 질문(화면 guide.js pauseFlow 와 같은 조건 + 주제 카드 말): 흐름을 잠시 두고 새 질문으로 */
    if (ST && !ST.done && ST.asked && G.chatTry) {
      const TR = G.chatTry(ST, t, D, ctx);
      if ((ATOP.forceOf && ATOP.forceOf(t, rec.tp || null, { last: rec.lastSc || null, log: rec.log.slice(0, -1) })) || (!TR.fit && !(TR.r && TR.r.switched) && (G.ownQ(t) || ATOP.topicOf(t)))) { bm({ pzOnly: 1, t: '' });   /* 화면과 같게: 첫 말풍선 없이 바로 답, 맨 아래 작은 [아까 ○○ 이어서 하기] 단추만(대표 12/14) */ ST = null; }
    }
    /* ⓪-0 방금 보낸 소식 카드 이어 묻기 */
    if (CLOG && (!ST || ST.done) && !(ATOP.forceOf && ATOP.forceOf(t, rec.tp || null, { last: rec.lastSc || null, log: rec.log.slice(0, -1) }))) {   // 화면 guide.js 와 같게 — 상담 중 정정은 소식 카드보다 그 상담으로(engine #248)
      const prev = CLOG.slice(); CLOG.push({ who: 'me', t, at: Date.now() });
      const CA = await ACARD.answer(t, prev, CARDE);
      if (CA && CA.msgs) {
        rec.routes.push('card'); if (!rec.route) rec.route = 'card';
        CA.msgs.forEach(m => { const h = m.hy; push(String(h.t || '').replace(/\*\*/g, '')); if (h.tbl) push(h.tbl.rows.map(r => r.join(' ')).join(' / ')); (h.asOf || []).forEach(x => push('기준 ' + x)); if ((h.src || []).length) { rec.src++; push('출처: ' + h.src.map(x => x.t).join(' · ')); } if ((h.asOf || []).length) rec.asOf++; (h.links || []).forEach(l => rec.links.push(l.href)); rec.cards++; CLOG.push(Object.assign({ at: Date.now() }, m)); bm({ hy: h }); if ((h.quick || []).length) rec.quick++; });
        rec.tools.push('card_' + CA.intent);
        continue;
      }
    }
    /* ⓪ 개념 질문·틀린 전제 안내 카드(화면 guide.js 와 같은 순서 — 혼합 경로보다 먼저, 길잡이가 묻는 중이 아닐 때) */
    if ((!ST || ST.done) && !(hst && hst.need && hst.need.length) && G.infoAnswer && !(ATOP.forceOf && ATOP.forceOf(t, rec.tp || null, { last: rec.lastSc || null, log: rec.log.slice(0, -1) }))) {
      const IA = G.infoAnswer(t);
      if (IA) {
        rec.routes.push(IA.sc || 'info'); if (!rec.route) rec.route = rec.routes[0];
        push(textOf({ head: IA.head, nums: IA.nums, ex: IA.ex, warn: IA.warn }).join(' '));
        const x = (IA.src || []).map(k => SC.src && SC.src[k]).filter(Boolean)[0]; push(`${x ? '출처: ' + x.nm : ''}${IA.asOf ? ' · ' + IA.asOf : ''}`); if (x) rec.src++; if (IA.asOf) rec.asOf++; rec.cards++; bm({ card: { head: IA.head } });
        { const s0i = IA.src && IA.src[0] && SC.src && SC.src[IA.src[0]]; if (s0i && /^https?:/.test(s0i.url || '')) rec.links.push(s0i.url); }   // 화면: 카드 아래 [공식 안내 보기]
        if (!IA.cont && IA.sc && SC.sc.some(x => x.id === IA.sc)) rec.quick++;   // 화면: [○○ — 계산해 보기] 단추
        if (!IA.cont) { if (IA.ask) { push(IA.ask.t + (IA.ask.why ? ' ' + IA.ask.why : '')); rec.asks.push(IA.ask.key, 'any'); rec.askN++; bm({ t: IA.ask.t }); if ((IA.ask.quick || []).length) rec.quick++; } ST = null; continue; }
        rec.routes.pop(); rec.route = rec.routes[0] || '';   // 바로잡은 뒤 계산을 이어서 — 고른 고민은 계산 쪽
      }
    }
    /* ⓪-3 동네 구성 통계(화면 guide.js 와 같은 순서 — 거래량 다음, 혼합 경로보다 먼저): assets/region-stats-core.js */
    {
      const rsQ = rec.rsPend && (!ST || ST.done) && t.length <= 30 && G.extract(t, ctx).region ? `${t} ${rec.rsPend}` : t;
      rec.rsPend = '';
      if ((!ST || ST.done) && !AVOL.detect(t) && RSTAT.topicOf(rsQ)) {
        const RA = await RSTAT.answer(rsQ, { G, ctx });
        if (RA && RA.ask) { rec.routes.push('region_stats'); if (!rec.route) rec.route = 'region_stats'; push(RA.ask.t + ' ' + RA.ask.why); rec.asks.push('region'); rec.askN++; bm({ t: RA.ask.t }); if ((RA.ask.quick || []).length) rec.quick++; rec.rsPend = rsQ; ST = null; continue; }
        if (RA && RA.card) {
          rec.routes.push('region_stats'); if (!rec.route) rec.route = 'region_stats';
          push(textOf({ head: RA.card.head, ex: RA.card.ex, nums: RA.card.nums }).join(' ')); push(RA.card.asOf || '');
          if (RA.r && RA.r.ok) { rec.src++; rec.asOf++; rec.cards++; rec.tools.push('region_stats'); }
          (RA.links || []).forEach(l => rec.links.push(l.href)); bm({ card: { head: RA.card.head } });
          ST = null; continue;
        }
      }
    }
    /* ⓪-2 거래량 질문(화면 guide.js 와 같은 순서 — 안내 카드 다음, 혼합 경로보다 먼저): assets/asst-volume.js */
    const volQ = rec.volPend && (!ST || ST.done) && !/(분양권|입주권|전매|단독|다가구|토지|땅|임야|농지|논밭|전답|나대지|잡종지|맹지)/.test(t) && t.length <= 30 && (G.extract(t, ctx).region || VOL.sidOf(t)) ? AVOL.follow(rec.volPend, t) : t;
    rec.volPend = '';
    if ((!ST || ST.done) && AVOL.detect(volQ)) {
      const VA = await AVOL.answer(volQ, { G, ctx, VOL });
      if (VA && VA.ask) { rec.routes.push('volume'); if (!rec.route) rec.route = 'volume'; push(VA.ask.t + ' ' + VA.ask.why); rec.asks.push('region'); rec.askN++; bm({ t: VA.ask.t }); if ((VA.ask.quick || []).length) rec.quick++; rec.volPend = volQ; ST = null; continue; }
      if (VA && VA.card) {
        rec.routes.push('volume'); if (!rec.route) rec.route = 'volume';
        push(textOf({ head: VA.card.head, ex: VA.card.ex, nums: VA.card.nums, ex2: VA.card.ex2 }).join(' ')); push(VA.card.asOf || '');
        if (VA.r && VA.r.ok) { rec.src++; rec.asOf++; rec.cards++; rec.tools.push('trade_volume'); }
        (VA.links || []).forEach(l => rec.links.push(l.href)); bm({ card: { head: VA.card.head } });
        ST = null; continue;
      }
    }
    /* ⓪-4 가까운 지하철역(화면 guide.js 와 같은 순서 — 동네 통계 다음, 혼합 경로보다 먼저): assets/station-near.js · 자료 tools/fixtures/station-near.json */
    {
      const snQ = rec.snPend && (!ST || ST.done) && t.length <= 30 ? `${t} 근처 지하철역` : t;
      rec.snPend = '';
      if ((!ST || ST.done) && STN && STN.detect(snQ)) {
        const SA = await STN.answer(snQ, STNE);
        if (SA && SA.ask) { rec.routes.push('station'); if (!rec.route) rec.route = 'station'; push(SA.ask.t + ' ' + SA.ask.why); rec.asks.push('danji'); rec.askN++; bm({ t: SA.ask.t }); rec.snPend = '1'; ST = null; continue; }
        if (SA && SA.card) {
          rec.routes.push('station'); if (!rec.route) rec.route = 'station';
          push(textOf({ head: SA.card.head, ex: SA.card.ex, nums: SA.card.nums }).join(' ')); push(SA.card.asOf || ''); push('출처: ' + STN.SRC.t);
          if (SA.list && SA.list.length) { rec.src++; rec.asOf++; rec.cards++; rec.tools.push('near_station'); }
          (SA.links || []).forEach(l => rec.links.push(l.href)); bm({ card: { head: SA.card.head } });
          ST = null; continue;
        }
      }
    }
    /* ⓪-4 관리비·대형마트·공매(화면 guide.js 와 같은 순서 — 동네 통계 다음, 혼합 경로보다 먼저): assets/asst-life.js */
    {
      const lfQ = rec.lfPend && (!ST || ST.done) && t.length <= 30 ? `${t} ${rec.lfPend}` : t;
      rec.lfPend = '';
      if ((!ST || ST.done) && ALIFE.topicOf(lfQ)) {
        const E0 = envOf();
        const LA = await ALIFE.answer(lfQ, { G, ctx, A: AC, findDanji: E0.findDanji });
        if (LA && LA.ask) { rec.routes.push('life'); if (!rec.route) rec.route = 'life'; push(LA.ask.t + ' ' + LA.ask.why); rec.asks.push(LA.ask.key); rec.askN++; bm({ t: LA.ask.t }); if ((LA.ask.quick || []).length) rec.quick++; rec.lfPend = LA.ask.key === 'pick' ? '' : lfQ; ST = null; continue; }
        if (LA && LA.card) {
          rec.routes.push('life'); if (!rec.route) rec.route = 'life';
          push(textOf({ head: LA.card.head, ex: LA.card.ex, nums: LA.card.nums, ex2: LA.card.ex2 }).join(' ')); push(LA.card.asOf || '');
          if (LA.card.asOf) { rec.src++; rec.asOf++; rec.cards++; rec.tools.push('life_' + LA.topic); }
          (LA.links || []).forEach(l => rec.links.push(l.href)); bm({ card: { head: LA.card.head } });
          ST = null; continue;
        }
      }
    }
    /* ⓪-4 여러 채 정리 순서를 묻는 중 집 한 채 문장 → 받아 두고 두 채면 계산(화면 guide.js 와 같은 순서 — guide-core houseIn, #239 J05) */
    if ((!ST || ST.done) && G.houseIn) {
      const HI = G.houseIn(t, ctx, rec.lastSc || null, rec.tp || null, TODAY);
      if (HI && HI.ask) { if (HI.last) rec.lastSc = HI.last; rec.routes.push('house_in'); if (!rec.route) rec.route = 'house_in'; push(HI.ask.t + (HI.ask.why ? ' ' + HI.ask.why : '')); rec.askN++; rec.asks.push('mlist'); bm({ t: HI.ask.t }); continue; }
      if (HI && HI.fix) { push(HI.fix); bm({ t: HI.fix }); }
      if (HI) { ST = HI.st; ST._hin = 1; rec.tp = null; rec.routes.push('house_in'); if (!rec.route) rec.route = 'house_in'; }
    }
    /* ⓪-5 이어지는 상담 주제 카드(화면 guide.js 와 같은 순서 — 생활 다음, 혼합 경로보다 먼저): assets/asst-topics.js — 분양 카드+현금·전월세 이자·상가·건물·땅·분담금·재개발 권리·은퇴·공급·실거래 신고/취소·비교 리포트, 앞 조건 이어 받기 */
    if (!ST || ST.done) {
      const r0 = G.classify(t, D, ctx);
      let TA = (await ATOP.danjiRent(t, rec.log.slice(0, -1), RENTE)) || ATOP.answer(t, rec.tp || null, { last: rec.lastSc || null, log: rec.log.slice(0, -1), dataAt: FX.cut, ruleScore: r0.top ? r0.top.score : 0 });
      if (TA && TA.need && ATOP.supplyFill && MKE) TA = await ATOP.supplyFill(TA, MKE);   // 입주 예정 물량(화면 guide.js 와 같은 자리)
      if (TA) {
        rec.routes.push('topic:' + TA.topic); if (!rec.route) rec.route = rec.routes[0];
        if (TA.say) { push(TA.say); bm({ t: TA.say }); }
        if (TA.card) { const c = TA.card; push(textOf({ head: c.head, ex: c.ex, nums: c.nums, ex2: c.ex2 }).join(' ')); if (c.asOf) { push(c.asOf); rec.asOf++; if (/(근거|출처|기준)/.test(c.asOf)) rec.src++; } rec.cards++; bm({ card: { head: c.head } }); }
        (TA.links || []).forEach(l => rec.links.push(l.href));
        if (TA.ask) { push(TA.ask.t + ' ' + TA.ask.why); rec.askN++; rec.asks.push('any'); if ((TA.ask.quick || []).length) rec.quick++; bm({ t: TA.ask.t }); }
        else if (TA.next || (TA.quick || []).length) { if (TA.next) push(TA.next); if ((TA.quick || []).length) rec.quick++; bm({ t: TA.next || '' }); }
        rec.tools.push('topic_' + TA.topic); rec.tp = TA.pend; ST = null;
        continue;
      }
    }
    /* ① 혼합 경로(첫 문장 또는 혼합 상담이 이어지는 중) */
    if (!ST || ST.done) {
      const r0 = G.classify(t, D, ctx);
      let H = null;
      try { H = await HY.handle(t, hst, { guideBusy: false, ruleTop: r0.top ? r0.top.id : null }); } catch (e) { H = null; }
      if (H && H.msgs && H.msgs.length) {
        hst = H.hst; const route = 'hy:' + (hst && hst.goal || '?');
        rec.routes.push(route); rec.route = rec.routes[0];
        H.msgs.forEach(m => { push(textOf(m.hy).join(' ')); if (m.hy && m.hy.kind === 'ask') rec.askN++; linksOfObj(m.hy).forEach(h => rec.links.push(h)); if (m.hy && m.hy.src && m.hy.src.length) rec.src++; if (m.hy && m.hy.asOf && m.hy.asOf.length) rec.asOf++; if (m.hy && m.hy.kind === 'card') rec.cards++; if (m.hy) { bm({ hy: m.hy }); if ((m.hy.quick || []).length) rec.quick++; } });
        (hst && hst.need || []).forEach(k => rec.asks.push(k));
        if (H.trace && H.trace.log) H.trace.log.forEach(l => rec.tools.push(l.tool));
        Object.keys((H.trace && H.trace.vals) || {}).forEach(() => {});
        continue;
      }
    }
    /* ② 규칙 길잡이 */
    const mem = { m: {}, from: {} };
    if (ST && ST._hin) delete ST._hin;   // 집 한 채를 받아 바로 계산(⓪-4)
    else if (ST && !ST.done && ST.asked) {
      const r = G.chatAnswer(ST, t, D, ctx);
      if (r.ok && G.heard) ST._heard = G.heard(t, ctx);   // 화면 guide.js 와 같게 — 알아들은 조건 한 줄
      if (r.switched) ST = G.chatStart(t, D, ctx, mem);
    } else {
      const s0 = G.chatStart(t, D, ctx, mem);
      const priceQ0 = GUIDE_PRICEQ && /(시세|실거래|얼마|신고가|급매|매매가|호가)/.test(t);
      const djSc = GUIDE_FUZZY && s0.id && priceQ0 && ['high_bargain', 'school_move', 'find_home'].indexOf(s0.id) >= 0 && !(s0.a && s0.a.danji);
      if (!s0.id || djSc) {
        /* 짧은 문장(또는 시세 질문)이면 단지 이름부터 — 화면 guide.js send1 과 같은 조건(JDJ_ASK.ask = ask-core parse, 건너뛴 말 1개 이하·시세 질문은 3개 이하) → 오타면 자모 편집 거리(fuzzy) */
        const short = t.split(/\s+/).length <= 4, priceQ = priceQ0;
        let fzDone = false;
        if (short || priceQ) {
          const pr = AC.parse(t, GR), skN = ALEAD ? ALEAD.realSkipped(pr.skipped).length : (pr.skipped || []).length;   // 화면과 같게 — 질문 말은 건너뛴 수에서 뺌
          let picks = skN <= (short && !priceQ ? 1 : 3) ? pr.segs.filter(x => x.pick).map(x => x.pick) : [];
          if (GUIDE_FUZZY && (!picks.length || skN) && AC.fuzzy) {
            const fz = AC.fuzzy(GR, t);
            if (fz && fz.pick && (!picks.length || fz.pick.apt !== picks[0].apt)) { picks = [fz.pick]; push(`이름이 가장 비슷한 ‘${fz.pick.apt}’로 찾았어요. 다른 단지면 알려 주세요.`); }
            else if (!picks.length && fz && fz.cands && fz.cands.length) { rec.routes.push('danji'); rec.route = rec.routes[0]; push('혹시 이 단지인가요? ' + fz.cands.slice(0, 3).map(d => d.apt).join(' · ') + ' ' + (G.WHY || '') + '단지마다 시세·공시가격이 달라서, 맞는 단지를 골라야 숫자가 정확해요'); rec.asks.push('danji', 'any'); rec.askN++; rec.quick++; bm({ t: '혹시 이 단지인가요?', quick: fz.cands.slice(0, 3).map(d => ['~' + d.apt + ' 시세', `${d.dong} ${d.apt}`]) }); ST = null; fzDone = true; }
          }
          if (!fzDone && !picks.length && pr.segs) { const cs = (pr.segs.find(x => (x.cands || []).length >= 2) || {}).cands; if (cs) { rec.routes.push('danji'); rec.route = rec.routes[0]; push('같은 이름 단지가 여러 곳이에요. 어느 단지인가요? ' + cs.slice(0, 4).map(d => `${d.dong} ${d.apt}`).join(' · ') + ' ' + (G.WHY || '') + '단지마다 시세·공시가격이 달라서, 맞는 단지를 골라야 숫자가 정확해요'); rec.asks.push('danji', 'any'); rec.askN++; rec.quick++; bm({ t: '같은 이름 단지가 여러 곳이에요. 어느 단지인가요?', quick: cs.slice(0, 4).map(d => ['~' + d.dong + ' ' + d.apt + ' 시세', `${d.dong} ${d.apt}`]) }); ST = null; fzDone = true; } }   // 화면 guide.js 와 같게(12/10 대량 시험)
          if (fzDone) continue;
          if (picks.length) {
            const d = picks[0], tr = await TL.run({ tool: 'recent_trades', args: { ...(pr.hint?.area ? {area:Math.round(pr.hint.area)} : {}), danji: { code: d.code, dong: d.dong, apt: d.apt, jibun: d.jibun } } }, E);
            rec.routes.push('danji'); rec.route = rec.routes[0];
            const U=require('../../assets/area-units.js');
            if(tr.ok && U.mismatch(pr.hint?.area,tr.value.area)){
              const note=d.apt+' 전용 '+pr.hint.area+'㎡ 안팎 거래를 확인하지 못했어요. 다른 면적은 '+U.label(tr.value.area)+'예요.';
              push(note);bm({card:{head:note}});ST=null;continue;
            }
            push(`${d.apt}${tr.ok ? ' ' + U.bands(tr.basis.join(' ')) : ''}`); if (tr.ok) { rec.src++; rec.asOf++; rec.cards++; } bm({ card: { head: d.apt }, dj: { apt: d.apt, code: d.code, dong: d.dong }, cx: { kind: 'danji', dj: { sd: d.sd, code: d.code, dong: d.dong, jibun: d.jibun, apt: d.apt, band: (tr.ok && tr.value && tr.value.band) || (AC.pickBand ? AC.pickBand(d, pr.hint) : '') }, deal: 'sale', px: tr.ok && tr.value ? tr.value.price || undefined : undefined, gu: ({ '11680': '강남구', '11710': '송파구', '11650': '서초구' })[d.code] } });
            rec.links.push(TL.danjiHref({ code: d.code, dong: d.dong, jibun: d.jibun, apt: d.apt, sd: d.sd }));
            ST = null; continue;
          }
        }
        if (!s0.id) {
          const H = G.missHelp(t, D, ctx, { names: [], n: 0 });
          rec.routes.push('miss'); rec.route = rec.routes[0]; push(H.t + (H.quick && H.quick.length ? ' ' + H.quick.map(x => x[1]).join(' · ') + (H.why ? ' ' + H.why : '') : ''));
          if (H.quick && H.quick.length) { rec.asks.push('any'); rec.askN++; rec.quick++; } bm({ t: H.t });   // 가까운 고민을 골라 달라고 되물음
          ST = null; continue;
        }
      }
      ST = s0; delete ST.r; if (G.heard) ST._heard = G.heard(t, ctx);
    }
    const sc = D.sc.find(x => x.id === ST.id);
    rec.routes.push(sc.id); if (!rec.route) rec.route = sc.id;
    let card = null, Q = null;
    if (sc.ext === 'budget' && globalThis.JDJ_GBUDGET) { const nx = globalThis.JDJ_GBUDGET.chatQ(sc.id, ST.nf || {}); if (nx) { rec.asks.push(nx.key); rec.askN++; if ((nx.quick || []).length || (nx.q && (/choice|yesno|yn/.test(nx.q.type || '') || (nx.q.opts || []).length))) rec.quick++; bm({ t: nx.q && nx.q.t || '' }); push((ST._heard ? (ST._heard + ' ') : '') + (delete ST._heard, '') + (nx.q && nx.q.t || '') + (G.whyAsk ? ' ' + G.whyAsk(nx.key, ST.a || {}, E, sc.id, nx.q) : '')); ST.asked = { key: nx.key, nf: 1, ext: 1 }; } continue; }
    if (sc.ext === 'redev' && globalThis.JDJ_GREDEV) { const nx = globalThis.JDJ_GREDEV.chatQ(sc.id, ST.nf || {}); if (nx) { rec.asks.push(nx.key); rec.askN++; if ((nx.quick || []).length || (nx.q && (/choice|yesno|yn/.test(nx.q.type || '') || (nx.q.opts || []).length))) rec.quick++; bm({ t: nx.q && nx.q.t || '' }); push((ST._heard ? (ST._heard + ' ') : '') + (delete ST._heard, '') + (nx.q && nx.q.t || '') + (G.whyAsk ? ' ' + G.whyAsk(nx.key, ST.a || {}, E, sc.id, nx.q) : '')); ST.asked = { key: nx.key, nf: 1, ext: 1 }; } continue; }
    if (sc.id === 'find_home') { const nx = G.chatNext(ST, D, null); if (nx) { rec.asks.push(nx.key); rec.askN++; if ((nx.quick || []).length || (nx.q && (/choice|yesno|yn/.test(nx.q.type || '') || (nx.q.opts || []).length))) rec.quick++; bm({ t: nx.q && nx.q.t || '' }); push((ST._heard ? (ST._heard + ' ') : '') + (delete ST._heard, '') + (nx.q && nx.q.t || '') + (G.whyAsk ? ' ' + G.whyAsk(nx.key, ST.a || {}, E, sc.id, nx.q) : '')); ST.asked = { key: nx.key, nf: 1 }; } continue; }
    /* 재산세·종부세: 공시가격을 묻기 전에 단지 이름 → 공시가격 자료(화면 guide.js gsAuto 와 같은 순서) */
    if (sc.id === 'prop_tax' && (ST.a.pub == null || ST.a.pub === '') && !ST.gsDone) {
      ST.gsDone = 1;
      const nt = AC.nameText(t);
      if (nt.name) {
        const f = await E.findDanji(nt.name);
        if (f && f.pick) {
          const d = f.pick, gf = await E.gongsi.load(d.code);
          if (gf && gf.u) {
            const o = { code: d.code, dong: d.dong, jibun: d.jibun, apt: d.apt };
            if (nt.hint && nt.hint.area) o.area = nt.hint.area; else { const rows = gf.u[`${d.code}|${d.dong}|${d.jibun}|${d.apt}`] || gf.u[`${d.code}|${d.dong}|${d.jibun}`] || []; const top = rows.slice().sort((x, y) => (y[2] || 0) - (x[2] || 0))[0]; if (top) o.band = top[0]; }
            const g = GS.pick(gf, o);
            if (g) { ST.a.pub = g.v; push(`${d.apt} 공시가격 ${G.won(g.v)}으로 계산할게요 ${g.band} ${GS.dayKo ? GS.dayKo(g.d) : g.d} 기준 국토교통부 공동주택 공시가격`); rec.links.push(`mine/?d=${encodeURIComponent([d.code, d.dong, d.jibun || '', d.apt].join('|'))}&b=${encodeURIComponent(g.band)}&from=asst`); rec.src++; rec.asOf++; bm({ card: { head: `${d.apt} 공시가격` } }); }
          }
        }
      }
    }
    try { Q = G.quick(sc, Object.assign({}, ST.a), envOf()); card = Q && Q.card; } catch (e) { card = null; }
    const nx = G.chatNext(ST, D, Q);
    if (card && !(nx && nx.must)) {
      push(textOf({ head: card.head, nums: card.nums, ex: card.ex, ex2: card.ex2, note: card.note, warn: card.warn, table: card.table, sub: card.sub, lines: card.lines }).join(' '));
      /* 화면이 카드 아래에 보여 주는 출처 이름(scenarios.json src) */
      { const x = (card.src || []).map(k => SC.src && SC.src[k]).filter(Boolean)[0]; if (x || card.asOf) push(`${x ? '출처: ' + x.nm : ''}${card.asOf ? ' · ' + card.asOf : ''}`); }
      if (card.src && card.src.length) rec.src++;
      if (card.asOf) rec.asOf++;
      rec.cards++;
      rec.tools.push('solve:' + sc.solve);
      rec.quick++;   // 화면은 계산 카드 아래 [자세히 보기]·계산기 단추를 늘 붙임(guide.js think)
      rec.lastSc = { sc: sc.id, a: Object.assign({}, ST.a) }; rec.tp = null;   // 주제 카드 이어 받기(asst-topics last)
      bm({ card: { head: card.head } });
    }
    if (nx) { rec.asks.push(nx.key); rec.askN++; if ((nx.quick || []).length || (nx.q && (/choice|yesno|yn/.test(nx.q.type || '') || (nx.q.opts || []).length))) rec.quick++; bm({ t: nx.q && nx.q.t || '' }); push((ST._heard ? (ST._heard + ' ') : '') + (delete ST._heard, '') + (nx.q && nx.q.t || '') + (G.whyAsk ? ' ' + G.whyAsk(nx.key, ST.a || {}, E, sc.id, nx.q) : '') + (GUIDE_GIFTEXP && sc.id === 'gift_when' && !card && !ST.expSaid ? (ST.expSaid = 1, ' 증여·상속은 시기·방법에 따라 세금이 크게 달라져요. 결정 전에 세무사와 꼭 확인해 주세요.') : '')); ST.asked = { key: nx.key, nf: nx.nf ? 1 : 0 }; }
    else if (G.houseAsk && G.houseAsk(ST, D, Q)) {   // 화면 guide.js 와 같게 — 집 여러 채는 한 집씩 직접 묻기(#239 J05)
      const ha = G.houseAsk(ST, D, Q); ST.asked = null; ST.done = true; rec.lastSc = { sc: sc.id, a: Object.assign({}, ST.a) }; rec.tp = null;
      push(ha.t + (G.whyAsk ? ' ' + G.whyAsk(ha.key, ST.a || {}, E, sc.id) : '')); rec.asks.push(ha.key); rec.askN++; if ((ha.quick || []).length) rec.quick++; bm({ t: ha.t });
    }
    else { ST.asked = null; ST.done = true; if (sc.expert && card) push('세금·법률 판단은 자격 있는 전문가와 한 번 더 확인해 주세요.'); }
  }
  return rec;
}

/** 도구 한 번 → { ok, value, basis, asOf, src } */
async function callTool(call, E) { return TL.run({ id: 'c', tool: call.tool, args: call.args }, E); }

async function runAll(cases, opt) {
  opt = opt || {};
  const out = [];
  for (const c of cases) {
    const E = envOf();
    const turns = [c.q].concat(c.then || []);
    let ans;
    try { ans = await converse(turns, E, c.log || null); } catch (e) { ans = { route: 'error', routes: ['error'], text: String(e && e.stack || e).slice(0, 300), asks: [], links: [], src: 0, asOf: 0, tools: [] }; }
    let tool = null;
    if (c.call) { try { tool = await callTool(c.call, E); } catch (e) { tool = { ok: false, why: 'throw:' + e.message }; } }
    /* 개인정보: 서버로 보내는 글(언어모델 창구 가리기)·이 기기 기억(길잡이 가리기)에 남는 글 */
    const sent = { llm: LLM.mask(c.q), mem: G.mask(c.q) };
    const g = GRADE.gradeOne(c, Object.assign({ mode: 'rule' }, ans), { tool, sent });
    out.push({ id: c.id, cat: c.cat, q: c.q, ans, tool: tool ? { ok: tool.ok, why: tool.why, value: tool.value, need: tool.need } : null, g });
  }
  return out;
}

if (require.main === module) {
  (async () => {
    const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
    const all = GRADE.loadCases();   // cases.json + cases-*.json
    const only = arg('only') ? arg('only').split(',') : null;
    const cases = only ? all.filter(c => only.indexOf(c.id) >= 0) : all;
    const rows = await runAll(cases);
    const S = GRADE.summary(rows);
    console.log(GRADE.report(S, { verbose: !!process.argv.includes('--v') }));
    const out = arg('json'); if (out) fs.writeFileSync(out, JSON.stringify({ at: new Date().toISOString(), today: TODAY, summary: S.byCat, total: S.total, rows }, null, 1));
  })();
}
module.exports = { runAll, converse, envOf, rulesOf, TODAY, D, ctx, HQ, HQE, MKE };
