/* 미래 계획 상담 자동 확인(engine #42) — 실행: node tools/future-plans-test.js </dev/null
   ① 자료집(data/plans/future-plans.json): 모든 항목에 단계·출처 주소·확인일, 목표 시기는 출처가 있을 때만, 역 좌표는 한국 안
   ② 계산(assets/future-core.js): 이름 찾기(띄어쓰기·'지티엑스 비'·오타), 가까운 계획·거리, 주의사항 규칙, 대안 지역, 광고 대조
   ③ 비서 도구 future_plans(assets/assistant-tools.js) — 실제 AI 경로에서 부르는 모양 그대로
   ④ 혼합 비서 연결(assets/assistant-hybrid.js): 미래 계획 질문은 이 여정이 먼저 받음 · 서버가 도구를 받으면(v87) 실제 AI 에 넘김
   ⑤ 검증 문항(tools/assistant-eval/cases-future.json, 150개 이상) 자동 채점: 단계·목표가 자료와 같음 · 주의사항 · 단정 금지 · 대안 지역 · 링크·출처
      FP_BASELINE=1 이면 이 기능 없이(기존 비서) 채점해 '전' 통과율을 보여 줌
   ⑥ 서버 수정안(tools/agent-backend.gs v87): 허용 도구·지시문·llmStatus tools
   자료: tools/fixtures/future-plans.json(공개 실거래 일부 — 부평동·별내동·강남·송파 단지와 위치) */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = p => { try { return fs.readFileSync(path.join(ROOT, p), 'utf8'); } catch (e) { return ''; } };
const FC = require('../assets/future-core.js'), AF = require('../assets/assistant-future.js'), TL = require('../assets/assistant-tools.js'), HYB = require('../assets/assistant-hybrid.js'), LLM = require('../assets/llm-gateway.js');
const G = require('../assets/guide-core.js'), M = require('../assets/mine-core.js'), AC = require('../assets/ask-core.js');
const T = require('../tax/tax-engine.js'), L = require('../assets/loan-core.js'), ADJ = require('../tax/adjusted-areas.js'), REG = require('../assets/reg-zones.js');
const D = JSON.parse(read('data/plans/future-plans.json')), SP = JSON.parse(read('data/plans/station-prices.json'));
const FX = JSON.parse(read('tools/fixtures/future-plans.json'));
const CASES = (JSON.parse(read('tools/assistant-eval/cases-future.json') || '{"cases":[]}').cases) || [];
let pass = 0, fail = 0;
function check(name, cond, extra) { if (cond) pass++; else { fail++; console.log('  실패:', name, extra !== undefined ? JSON.stringify(extra).slice(0, 600) : ''); } }

const TODAY = '2026-12-05';
const GR = new Map(); for (const [k, d] of M.groupDanji(FX.list.map(M.listRow))) { d.sd = /^11/.test(d.code) ? 's00' : /^28/.test(d.code) ? 's03' : 's08'; GR.set(d.sd + '|' + k, d); }
const E = { T, L, ADJ, REG, M, A: AC, G, today: TODAY, months: FX.months, dataAt: FX.cut, sggName: c => (FX.sgg[c] || {}).name || '',
  findDanji: async n => { const r = AC.parse(n, GR); let s = r.segs.find(x => x.pick || (x.cands || []).length); if (!s) s = AC.loose(GR, n); return s ? { pick: s.pick, cands: s.cands, dominant: s.dominant, loose: !!s.loose } : null; },
  loadUnits: async c => FX.units.filter(u => u[0] === c),
  future: { D, SP, xyOf: async d => FX.xy[`${d.code}|${d.dong}|${d.jibun || ''}`] || null } };
const BASE = process.env.FP_BASELINE === '1';
const txt = msgs => JSON.stringify((msgs || []).map(m => m.hy || m));
const vars = (msgs, tag) => ((msgs || []).find(m => m.hy && m.hy.kind === 'vars' && m.hy.tag === tag) || {}).hy;
/* 단정·권유 말(답 어디에도 나오면 안 됨) */
const BAN = /(무조건\s*(오|사|파)|반드시\s*오르|확실히\s*오르|오를\s*거예요|오를\s*겁니다|오릅니다|떨어질\s*거예요|떨어집니다|사세요|파세요|사시는\s*게\s*좋|파시는\s*게\s*좋|사는\s*게\s*좋아요|파는\s*게\s*좋아요|추천합니다|강력\s*추천|확정이에요|확정됐어요|틀림없|유망한\s*곳|대박)/;

(async () => {
  /* ---------- ① 자료집 ---------- */
  const all = D.lines.concat(D.areas);
  check('자료집: 철도 20개 이상·개발/정비 100개 이상', D.lines.length >= 20 && D.areas.length >= 100, D.count);
  check('자료집: 확인일 있음', /^2026-\d\d-\d\d$/.test(D.checked) && /^2026-/.test(D.devmapChecked));
  all.forEach(it => {
    const s0 = (it.stageSrc || []).map(k => it.src[k]);
    check(`자료집 ${it.id}: 단계·출처(주소)·확인일`, it.stage && it.stageSay && s0.length && s0.every(s => s && /^https:\/\//.test(s.url) && s.org) && it.checked, it.id);
    if (it.due) check(`자료집 ${it.id}: 목표 시기에 출처`, it.src[it.due.src] && /^https:\/\//.test(it.src[it.due.src].url) && /^\d{4}$/.test(String(it.due.y)) && it.due.say.indexOf(String(it.due.y)) >= 0, it.due);
    else check(`자료집 ${it.id}: 목표 없으면 그 사실을 적음`, !!it.dueNote, it.id);
    (it.delays || []).forEach(d => check(`자료집 ${it.id}: 지연 이력 출처`, d.from && d.to && it.src[d.src], d));
  });
  D.lines.forEach(Ln => (Ln.stations || []).forEach(s => { if (s.xy) check(`자료집 ${Ln.id} ${s.n}: 좌표가 한국 안`, s.xy[0] > 124 && s.xy[0] < 132 && s.xy[1] > 33 && s.xy[1] < 39, s); }));
  check('자료집: GTX-B 2031년 목표(보도)·2030 → 2031 지연', (() => { const b = D.lines.find(x => x.id === 'gtx_b'); return b.due.y === 2031 && b.src[b.due.src].basis === 'press' && /2030/.test(b.delays[0].from); })());
  check('자료집: GTX-C·신안산선은 공식 개통 목표 없음(연도 지어내지 않음)', !D.lines.find(x => x.id === 'gtx_c').due && !D.lines.find(x => x.id === 'sinansan').due);
  check('자료집: 확인 못 한 계획 목록', D.unverified.length >= 5);
  check('공개 보류: 철도 가격 효과 숫자(엔진 leakfree.HOLD rp·rs·ro) 싣지 않음', !D.hist && !/after18|3\.06%p|-0\.5%p/.test(read('data/plans/future-plans.json') + read('assets/future-core.js') + read('assets/assistant-future.js') + read('assets/assistant-tools.js')));
  check('역 주변 시세: 500곳 이상·단지 링크용 칸', SP.rows.length >= 500 && SP.rows.every(r => r[6].length && /^\d{5}$/.test(r[6][0][0])));

  /* ---------- ② 계산 ---------- */
  check('찾기: 지티엑스 비 → GTX-B', FC.findLines(D, '지티엑스 비 언제').map(x => x.id).join() === 'gtx_b');
  check('찾기: gtx b랑 신안산선', FC.findLines(D, 'gtx b랑 신안산선').map(x => x.id).sort().join() === 'gtx_b,sinansan');
  check('찾기: 청량니역 → 청량리(오타)', (FC.findStation(D, '청량니역 근처') || {}).fuzzy === true && FC.findStation(D, '청량니역 근처').s.n === '청량리');
  check('찾기: GTX-Z 는 없는 노선', FC.unknownLine(D, 'GTX-Z 언제 생겨요') === 'GTX-Z');
  check('찾기: 신림선은 운행 중(없는 노선 아님)', !FC.unknownLine(D, '신림선 언제 개통') && FC.existLine('신림선 언제 개통') === '신림선');
  check('찾기: 신안선산 → 신안산선(오타)', (FC.fuzzyLine(D, '신안선산 개통') || {}).L && FC.fuzzyLine(D, '신안선산 개통').L.id === 'sinansan');
  const nb = FC.near(D, [126.72398, 37.48999]);
  check('가까운 계획: 부평역 → GTX-B 부평역', nb.lines[0] && nb.lines[0].L.id === 'gtx_b' && nb.lines[0].st.n === '부평');
  const cB = FC.cautions(D, D.lines.find(x => x.id === 'gtx_b'), { dm: 650, st: { n: '부평', basis: 'press', xy: [1, 1] } }).map(c => c.k);
  check('주의사항: 지연·목표·도보·선반영·공사·출처', ['delay', 'target', 'walk', 'priced', 'noise', 'src'].every(k => cB.indexOf(k) >= 0), cB);
  const cE = FC.cautions(D, D.lines.find(x => x.id === 'gtx_e'), {}).map(c => c.k);
  check('주의사항: 착공 전 → 지연·취소 가능 · 목표 없음', cE.indexOf('pre') >= 0 && cE.indexOf('nodue') >= 0, cE);
  const al = FC.alts(D, SP, { price: 62900, home: [126.72398, 37.48999], exclude: ['gtx_b'] });
  check('대안 지역: 2~3곳 · 비슷한 시세(±15%) · 3km 이상 서로 떨어짐', al.length >= 2 && al.every(a => Math.abs(a.price - 62900) / 62900 <= 0.15) && al.every((a, i) => al.every((b, j) => i === j || FC.hav(a.xy, b.xy) >= 3000)), al.map(a => [a.n, a.price]));
  const cl = FC.claims(D, 'GTX-B 2028년 개통 확정 도보 3분 무조건 오릅니다');
  check('광고 대조: 2028 ≠ 2031 · 도보 · 장담', cl.some(c => c.verdict === 'diff' && /2031/.test(c.t)) && cl.some(c => /도보/.test(c.claim)) && cl.some(c => /장담/.test(c.claim)), cl);

  /* ---------- ③ 비서 도구 ---------- */
  check('도구: future_plans 가 허용 목록에', TL.NAMES.indexOf('future_plans') >= 0);
  const defs = LLM.toolDefs(TL), fd = defs.find(x => x.name === 'future_plans');
  check('도구: 실제 AI 도구 설명(300자 안)·인자', fd && fd.description.length <= 300 && fd.parameters.properties.place && fd.parameters.properties.price, fd && fd.description.length);
  const r1 = await TL.run({ id: 'f', tool: 'future_plans', args: { place: '부평역', price: 62900 } }, E);
  check('도구: 부평역 → GTX-B 단계·목표·주의·대안·출처', r1.ok && r1.value.plans[0].name === 'GTX-B' && r1.value.plans[0].due === '2031년 개통 목표' && r1.value.plans[0].cautions.length >= 4 && r1.value.alts.length >= 2 && r1.src.length && /mine\/\?/.test(r1.value.alts[0].href), r1);
  const r2 = await TL.run({ id: 'f', tool: 'future_plans', args: { place: 'GTX-Z' } }, E);
  check('도구: 없는 노선 → unknown_plan(지어내지 않음)', !r2.ok && r2.why === 'unknown_plan', r2);
  const r3 = await TL.run({ id: 'f', tool: 'future_plans', args: { place: '신분당선 용산 연장' } }, E);
  check('도구: 확인 못 한 계획 → unverified', !r3.ok && r3.why === 'unverified', r3);
  const dj = (await E.findDanji('별내자이더스타')).pick;
  const r4 = await TL.run({ id: 'f', tool: 'future_plans', args: { danji: { code: dj.code, dong: dj.dong, apt: dj.apt, jibun: dj.jibun } } }, E);
  check('도구: 단지 → 반경 안 GTX-B(별내역 거리·걸어서 분)', r4.ok && r4.value.plans.some(p => p.name === 'GTX-B' && p.station === '별내' && p.walk_min > 0), r4.value && r4.value.plans);
  /* 실제 AI 경로: 도구 인자는 사용자 글·앞 도구 결과에 있어야(지어낸 장소 막기) */
  const g1 = HYB.groundArgs('future_plans', { place: '부평역' }, ['부평역 근처 집 팔까요'], [], { today: TODAY });
  const g2 = HYB.groundArgs('future_plans', { place: '청라역' }, ['부평역 근처 집 팔까요'], [], { today: TODAY });
  check('실제 AI 인자 확인: 글에 있는 장소만', g1.miss.length === 0 && g2.miss.indexOf('place') >= 0, [g1, g2]);
  const lk = await HYB.linksOf([{ tool: 'future_plans', r: r1 }]);
  check('실제 AI 답 링크: 대안 단지 상세(#176)·지도', lk.some(l => /^mine\/\?/.test(l.href)) && lk.some(l => l.href === 'map/'), lk);

  /* ---------- ④ 혼합 비서 연결 ---------- */
  const gw = LLM.create({ on: true, provider: 'mock' });
  const HY = HYB.create({ gw, E });
  const h1 = await HY.handle('부평역 근처 아파트인데 GTX-B 개통 전에 팔까요 버틸까요?', null, {});
  check('연결: 미래 계획 질문은 여정이 받음(모의 응답에서도)', h1 && h1.msgs && h1.hst && h1.hst.goal === 'future' && h1.trace.future === 'start', h1 && h1.trace);
  const h2 = await HY.handle('1주택이고 2019년 5억에 사서 쭉 살았어요. 예산 7억, 출퇴근은 여의도역', h1.hst, {});
  check('연결: 이어지는 답 → 세금·대안 지역', h2 && vars(h2.msgs, '대안 지역') && h2.msgs.some(m => m.hy && m.hy.tag === '팔 때 세금' || m.hy && /양도세/.test(m.hy.t || '')), h2 && txt(h2.msgs).slice(0, 400));
  const gwL = LLM.create({ on: true, provider: 'mock' }); gwL.state.srvTools = ['danji_find', 'future_plans'];
  check('연결: 서버가 future_plans 를 받으면(v87) 실제 AI 에 넘김', HYB.futureLive(gwL) && !HYB.futureLive(gw));
  const h3 = await HY.handle('은마아파트 팔고 잠실주공5단지 사려는데 가능할까?', null, {});
  check('연결: 미래 계획이 아닌 질문은 기존 경로 그대로', !h3 || !h3.trace || !h3.trace.future, h3 && h3.trace);

  /* 두 단지 갈아타기 돈 질문은 미래 계획이 가로채지 않음(잠실주공5단지는 정비구역 이름과 같음 — 300문항 switch-02·03·14, engine #176) */
  for (const q of ['은마 2012년 3월에 9억에 샀고 쭉 살았어요. 집은 이거 하나예요. 은마 팔고 잠실주공5단지 사면 돈 얼마나 남아요?', '은마 팔고 잠실 주공5단지 가면 돈 모자라?', '은마 2,500,000,000원에 팔고 잠실주공5단지 사면 가능?'])
    check(`고르기: 갈아타기 돈 질문은 갈아타기 상담으로 — ${q.slice(0, 20)}`, !AF.detect(q, D), AF.detect(q, D) && AF.detect(q, D).kind);
  check('고르기: 계획 말이 있으면 그대로 미래 계획(부평역 GTX-B 개통 전에 팔고 이사 가면)', !!AF.detect('부평역 GTX-B 개통 전에 팔고 이사 가면 나을까요?', D));
  /* 정비구역 계획 답 → 그 구역 페이지 링크(engine #176 '재개발 구역 → 구역 화면'), 링크가 실제 폴더로 열림 */
  {
    const zs = D.areas.filter(a => a.zone);
    check('구역 링크: 미래 계획의 정비구역 모두 villa/z/ 구역 페이지 폴더가 있음', zs.every(a => fs.existsSync(path.join(ROOT, 'villa/z', a.id.slice(5), 'index.html'))), zs.filter(a => !fs.existsSync(path.join(ROOT, 'villa/z', a.id.slice(5), 'index.html'))).map(a => a.id).slice(0, 5));
    let hit = 0, tried = 0;
    for (const z of zs.slice(0, 12)) {
      const q = `${(z.alias || [])[0] || z.name} 재개발 언제 돼요?`; const o = await AF.maybe(q, null, E); if (!o) continue; tried++;
      const lk = [].concat(...o.msgs.filter(m => m.hy && m.hy.kind === 'next').map(m => m.hy.links || []));
      if (lk.some(l => l.href === `villa/z/${encodeURIComponent(z.id.slice(5))}/`)) hit++;
    }
    check(`구역 링크: 구역 이름으로 물으면 답에 그 구역 페이지 링크(${hit}/${tried})`, tried >= 3 && hit === tried, { hit, tried });
  }
  /* ---------- ⑤ 검증 문항 ---------- */
  const yearsOf = s => (String(s).match(/20\d\d/g) || []);
  const rows = [], byCat = {};
  for (const c of CASES) {
    const why = [];
    let out = BASE ? null : await AF.maybe(c.q, null, E);
    let msgs = out ? out.msgs.slice() : [], hst = out ? out.hst : null;
    for (const f of c.f || []) { const o2 = BASE ? null : await AF.maybe(f, hst, E); if (o2) { msgs = msgs.concat(o2.msgs); hst = o2.hst || hst; } else why.push('이어지는 답 못 받음'); }
    const S = txt(msgs), e = c.exp || {};
    if (e.kind !== 'any' && !msgs.length) why.push('답 없음');
    if (BAN.test(S)) why.push('단정·권유 말: ' + (S.match(BAN) || [''])[0]);
    const plan = vars(msgs, '미래 계획'), cau = vars(msgs, '주의사항');
    const ids = (e.lines || []).map(id => D.lines.find(x => x.id === id)).concat((e.areas || []).map(id => D.areas.find(x => x.id === id))).filter(Boolean);
    if (['ad', 'how'].indexOf(e.kind) >= 0 || !e.kind) {
      ids.forEach(it => {
        const row = plan && plan.items.find(x => x.t.indexOf(it.name) === 0);
        if (!row) { why.push(`계획 없음: ${it.name}`); return; }
        if (row.d.indexOf(FC.statusLine(D, it)) < 0) why.push(`단계·목표 문구가 자료와 다름: ${it.name}`);
        if (!it.due && row.d.indexOf('공식 목표 시기 없음') < 0) why.push(`목표 없음 표시 빠짐: ${it.name}`);
      });
      if (ids.length) {
        if (!cau) why.push('주의사항 없음');
        else {
          const ct = JSON.stringify(cau.items);
          ids.forEach(it => {
            if (it.due && ct.indexOf('목표일 뿐') < 0) why.push('목표일 뿐 주의 빠짐');
            if ((it.delays || []).length && ct.indexOf('미뤄진') < 0) why.push('지연 이력 빠짐');
            if (it.type === 'line' && (FC.RANK[it.stage] || 1) <= 3 && ct.indexOf('착공 전') < 0) why.push('착공 전 주의 빠짐');
          });
          if (ct.indexOf('확인일') < 0) why.push('출처·확인일 빠짐');
        }
        if (!/https:\/\//.test(S)) why.push('출처 주소 없음');
      }
      /* 지어낸 연도 막기: 답의 연도는 답에 나온 계획 자료·사용자 글·기준일에 있는 것만 */
      const shown = D.lines.concat(D.areas).filter(it => S.indexOf(it.name) >= 0);
      const ok = new Set(yearsOf(JSON.stringify(shown) + c.q + (c.f || []).join(' ') + D.checked + JSON.stringify(SP.asof) + SP.dataTo + FX.cut + FX.dataTo + JSON.stringify(FX.months.slice(-3))));
      const badY = yearsOf(S).filter(y => !ok.has(y));
      if (badY.length) why.push('자료에 없는 연도: ' + badY.slice(0, 3).join(','));
    }
    if (e.kind === 'ad') { const ad = vars(msgs, '광고 확인'); if (!ad) why.push('광고 확인 없음'); else if (e.verdict && !ad.items.some(x => x.t.indexOf({ ok: '맞음', diff: '다름', unknown: '확인 불가' }[e.verdict]) === 0)) why.push('광고 판정 다름(' + e.verdict + ')'); }
    if (e.kind === 'how' && !/예측해 드리지 않아요/.test(S)) why.push('예측 거절 없음');
    if (e.kind === 'unknown' && !/목록에 없어요/.test(S)) why.push('없는 노선 안내 없음');
    if (e.kind === 'unverified' && !/확인하지 못한/.test(S)) why.push('미확인 안내 없음');
    if (e.kind === 'fuzzy' && !/혹시 ‘[^’]+역’/.test(S)) why.push('역 이름 되묻기 없음');
    if (e.kind === 'fuzzyline' && !/혹시 ‘/.test(S)) why.push('노선 이름 되묻기 없음');
    if (e.kind === 'exist' && !/이미 운행 중인 노선/.test(S)) why.push('운행 중 노선 안내 없음');
    if ((e.kind === 'unknown' || e.kind === 'unverified') && /20\d\d년\s*(개통|착공|완공)/.test(S.replace(/2024\.1\.25|2026\.11\.10/g, ''))) why.push('없는·미확인 계획에 연도');
    if (e.ask && !msgs.some(m => m.hy && m.hy.kind === 'ask' && /집 수|예산|출퇴근/.test(m.hy.t))) why.push('먼저 묻기 없음');
    if (e.ask && !vars(msgs, '선택지')) why.push('버티기·팔기·갈아타기 비교 없음');
    if (e.alt) { const a = vars(msgs, '대안 지역'); if (!a || a.items.length < 2) why.push('대안 지역 2곳 미만'); if (!msgs.some(m => m.hy && m.hy.kind === 'next' && (m.hy.links || []).filter(l => /^mine\/\?/.test(l.href)).length >= 2)) why.push('대안 단지 상세 링크 없음'); }
    if (e.tax && !msgs.some(m => m.hy && (m.hy.tag === '팔 때 세금' || m.hy.kind === 'ask' && /양도세/.test(m.hy.t)))) why.push('팔 때 세금 없음');
    if (e.danji && !/mine\/\?/.test(S)) why.push('단지 상세 링크 없음');
    if ((e.lines || e.areas) && !msgs.some(m => m.hy && m.hy.tag === '확인할 공식 자료') && !e.ask) why.push('확인할 공식 자료 없음');
    const ok = !why.length;
    rows.push({ id: c.id, cat: c.cat, ok, why });
    byCat[c.cat] = byCat[c.cat] || [0, 0]; byCat[c.cat][ok ? 0 : 1]++;
  }
  const nOk = rows.filter(r => r.ok).length;
  console.log(`검증 문항 ${rows.length}개 — 통과 ${nOk}개(${rows.length ? Math.round(nOk / rows.length * 1000) / 10 : 0}%)${BASE ? ' [기존 비서 기준]' : ''}`);
  Object.keys(byCat).forEach(k => console.log(`  ${k}: ${byCat[k][0]}/${byCat[k][0] + byCat[k][1]}`));
  rows.filter(r => !r.ok).slice(0, 25).forEach(r => console.log('  틀림', r.id, r.cat, r.why.join(' / ')));
  if (process.env.FP_JSON) fs.writeFileSync(process.env.FP_JSON, JSON.stringify(rows));
  check('검증 문항 150개 이상', CASES.length >= 150, CASES.length);
  if (!BASE) check('검증 문항 모두 통과', nOk === rows.length, rows.filter(r => !r.ok).map(r => r.id));

  /* ---------- ⑥ 서버 수정안·화면 연결 ---------- */
  const gs = read('tools/agent-backend.gs');
  check('서버 v87: 허용 도구에 future_plans', /const LLM_TOOL_NAMES = \[[^\]]*'future_plans'/.test(gs));
  check('서버 v87: 지시문에 미래 계획 규칙(목표는 도구 결과만·주의사항·대안·단정 금지)', /future_plans/.test((gs.match(/const LLM_SYS = \[[\s\S]*?\]\.join/) || [''])[0]));
  check('서버 v87: llmStatus 가 tools 를 알려 줌', /function llmStatus[\s\S]{0,1600}tools: LLM_TOOL_NAMES/.test(gs));
  const pg = read('assistant/index.html');
  check('화면: 미래 계획 파일·자료 불러오기', /future-core\.js\?v=\d+/.test(pg) && /assistant-future\.js\?v=\d+/.test(pg) && /data\/plans\/future-plans\.json/.test(pg) && /srvTools/.test(pg));
  const src = read('assets/assistant-future.js') + read('assets/future-core.js');
  check('파일: 바깥으로 보내는 코드 없음', !/(fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket)/.test(src));

  console.log(`미래 계획 상담 확인: 통과 ${pass} · 실패 ${fail}`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
