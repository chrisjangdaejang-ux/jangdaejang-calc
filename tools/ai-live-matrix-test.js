/* 경우의 수 조합 시험(matrix — 대표 12/16 21:37 '전국·가격대 다양하게·모든 경우의 수·추가 질문까지') 생성기·기록부·채점 확인. 비용 0원(AI 호출 없음).
   실행: node tools/ai-live-matrix-test.js */
'use strict';
const path = require('path'), fs = require('fs');
const M = require(path.join(__dirname, 'ai-live/matrix.js'));
const G = require(path.join(__dirname, 'ai-live/grade.js'));
let pass = 0, fail = 0; const check = (n, ok, x) => { if (ok) pass++; else { fail++; console.log('✗', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };

/* ① 축·조합 수 */
const T = M.totals();
check('축 값 개수: 지역 17 · 종류 9 · 거래 3 · 가격대 3 · 의도 12 · 말투 5', JSON.stringify(T.values) === '[17,9,3,3,12,5]', T.values);
check('시·도마다 대표 시·군·구 2~4곳', Object.values(M.REGIONS).every(l => l.length >= 2 && l.length <= 4));
check('지역 등급 골고루(서울·광역시·중소도시·군)', ['S', 'M', 'C', 'G'].every(g => Object.values(M.REGIONS).some(l => l.some(x => x[1] === g))));
check('말이 안 되는 조합 제외(토지 전세·건물 월세·청약 전세·전세 안전 매매)', !M.validTriple('토지', '전세', '찾기') && !M.validTriple('건물', '월세', '시세') && !M.validTriple('아파트', '전세', '청약') && !M.validTriple('아파트', '매매', '전세안전') && M.validTriple('상가', '월세', '수익률'));
check('덮을 쌍 수 > 0 · 전체 조합 수 수만 개', T.pairs > 500 && T.bySido > 20000, T);

/* ② 재현성 */
const L0 = M.emptyLedger();
const a = M.makeConvs(40, '2026-12-16', L0), b = M.makeConvs(40, '2026-12-16', L0), c = M.makeConvs(40, '2026-12-17', L0);
check('같은 시드·같은 기록부 = 같은 대화', JSON.stringify(a) === JSON.stringify(b));
check('다른 시드 = 다른 대화', JSON.stringify(a) !== JSON.stringify(c));

/* ③ 17개 시·도 모두(충분한 N) · 가격대가 지역·종류별 표 안 */
const big = M.makeConvs(60, '2026-12-16', L0);
const sidos = new Set(big.map(cv => cv[0].mxc.ax.region));
check('N=60 이면 17개 시·도 모두 나옴', sidos.size === 17, [...sidos]);
['type', 'deal', 'price', 'intent', 'tone'].forEach(ax => { const vs = new Set(big.map(cv => cv[0].mxc.ax[ax])); check(`N=60 이면 ${M.AXIS_KO[ax]} 값 모두 나옴`, vs.size === M.VALUES[ax].length, [...vs]); });
let priceOk = true, bad = null;
big.concat(a).forEach(cv => { const x = cv[0].mxc, pv = M.priceOf(x.ax.deal, x.ax.type, x.tier, M.PRICES.indexOf(x.ax.price));
  const tierOk = M.REGIONS[x.ax.region].some(([g, t]) => g === x.sgg && t === x.tier);
  if (pv == null || !tierOk || (cv[0].mx.price && JSON.stringify(cv[0].mx.price.v) !== JSON.stringify(pv))) { priceOk = false; bad = x; } });
check('가격이 지역 등급·종류·거래별 표 값과 같음', priceOk, bad);
let mono = true; Object.keys(M.PRICE).forEach(d => Object.keys(M.PRICE[d]).forEach(t => Object.keys(M.PRICE[d][t]).forEach(g => { const v = M.PRICE[d][t][g].map(x => Array.isArray(x) ? x[1] : x); if (!(v[0] < v[1] && v[1] < v[2])) mono = false; })));
check('가격표: 낮음 < 중간 < 높음', mono);
check('가격표 예: 서울 아파트 매매 5억/12억/30억 · 군 아파트 1억/2억/3억', JSON.stringify(M.PRICE.매매.아파트.S) === '[50000,120000,300000]' && JSON.stringify(M.PRICE.매매.아파트.G) === '[10000,20000,30000]');

/* ④ 추가 질문 꼴 */
let fuOk = true, fuBad = null, kinds = {};
big.concat(a, c).forEach(cv => { const x = cv[0].mxc.ax;
  if (cv.length < 3 || cv.length > 4) { fuOk = false; fuBad = cv.map(t => t.t); }
  cv.slice(1).forEach(t => { kinds[t.fu] = (kinds[t.fu] || 0) + 1;
    if (!M.FU[x.intent].includes(t.fu)) { fuOk = false; fuBad = [x.intent, t.fu]; }
    if (t.fu === '정정' && !t.mx.fix) { fuOk = false; fuBad = ['정정 기대값 없음', t.t]; }
    if (t.fu === '종류' && (!t.mx.typeChanged || !M.validTriple(t.mx.type, x.deal, x.intent))) { fuOk = false; fuBad = ['종류', t.t]; } });
  if (cv.some(t => /\{[A-Z0-9]+\}/.test(t.t))) { fuOk = false; fuBad = ['빈 자리', cv.map(t => t.t)]; }
  if (cv.some(t => /땅를|땅는|건물으로|오피스텔으로|분양권로|토지을/.test(t.t))) { fuOk = false; fuBad = ['조사', cv.map(t => t.t)]; } });
check('대화 = 첫 질문 + 추가 질문 2~3턴 · 의도에 맞는 꼴 · 정정/종류 기대값 · 빈 자리·조사 오류 없음', fuOk, fuBad);
check('추가 질문 꼴 다섯 가지 모두 나옴(정정·추가·종류·깊이·비교)', ['정정', '추가', '종류', '깊이', '비교'].every(k => kinds[k] > 0), kinds);
check('정정 문장: 월세 보증금 정정 꼴', big.concat(a, c).some(cv => cv.some(t => t.fu === '정정' && /보증금은/.test(t.t))));
check('말투: 숫자 한글 표기(삼억 등)가 실제로 들어감', big.concat(a, c).some(cv => cv[0].mxc.ax.tone === '숫자한글' && /[일이삼사오육칠팔구십]억|[이삼사오육칠팔구]천|[일이삼사오육칠팔구십백]만/.test(cv[0].t)));

/* ⑤ 기록부 우선 뽑기 */
const Lb = M.emptyLedger(); M.PAIRS.forEach(k => { Lb.pair[k] = { n: /region=제주/.test(k) ? 0 : 5, ok: 5 }; });
M.VALUES.region.forEach(v => { Lb.axis['region=' + v] = { n: v === '제주' ? 0 : 50, ok: 50 }; });
const pb = M.pickCombos(4, '2026-12-16', Lb);
check('기록부: 덜 시험된 쌍(제주)이 먼저 뽑힘', pb[0].ax.region === '제주' && pb.filter(x => x.ax.region === '제주').length >= 3, pb.map(x => x.ax.region));
const Ls = M.emptyLedger(); Ls.sgg['전남 순천시'] = { n: 9, ok: 9 }; Ls.sgg['전남 여수시'] = { n: 9, ok: 9 }; Ls.sgg['전남 목포시'] = { n: 9, ok: 9 };
const ps = M.pickCombos(80, '2026-12-16', Ls).filter(x => x.ax.region === '전남');
check('기록부: 시·도 안에서도 덜 시험된 시·군·구(담양군) 먼저', ps.length && ps[0].sgg === '담양군', ps.map(x => x.sgg));
const L1 = M.updateLedger(L0, a.map(cv => ({ ax: cv[0].mxc.ax, sgg: cv[0].mxc.sgg, ok: true })), { at: 't', run: 'r' });
check('기록부 갱신: 총·축·쌍·시·군·구·실행 기록', L1.total === 40 && L1.runs.length === 1 && Object.keys(L1.pair).length > 300 && Object.values(L1.sgg).reduce((s, e) => s + e.n, 0) === 40 && L0.total === 0);
const a2 = M.makeConvs(40, '2026-12-16', L1); const cov1 = M.coverage(L1), cov2 = M.coverage(M.updateLedger(L1, a2.map(cv => ({ ax: cv[0].mxc.ax, sgg: cv[0].mxc.sgg, ok: true }))));
check('기록부 반영 후 다음 날 뽑기는 새 쌍을 더 덮음', cov2.covered > cov1.covered + 150, [cov1, cov2]);
const days = M.coverDays(40);
check('하루 40개면 모든 쌍을 30일 안에 덮음', days > 0 && days <= 30, days);
check('저장소 기록부 파일 모양', M.loadLedgerFile().v === 1);
/* 12/26 기록부 이어받기(engine #367 12/25 ⑤): 최근 날짜에 회귀만 돌린 결과가 10개 넘어도 그 전 날 조합 기록부를 찾음 */
const ledP = (async () => {
  const L = Object.assign(M.emptyLedger(), { total: 850, target: 'v2|gpt-6-luna' }), calls = [];
  const files = { '2026-12-25': Array.from({ length: 12 }, (_, i) => ({ name: (900 + i) + '.json' })), '2026-12-24': [{ name: '800.json' }, { name: '799.json' }] };
  const F = async u => { calls.push(u); const ok = j => ({ ok: true, json: async () => j });
    if (/latest\.json$/.test(u)) return ok({ meta: {} });
    if (/contents\/runs\?ref/.test(u)) return ok([{ type: 'dir', name: '2026-12-25' }, { type: 'dir', name: '2026-12-24' }, { type: 'dir', name: '2026-12-23' }]);
    const m = /contents\/runs\/([\d-]+)\?ref/.exec(u); if (m) return ok((files[m[1]] || []).map(f => Object.assign({ type: 'file' }, f)));
    if (/runs\/2026-12-24\/800\.json$/.test(u)) return ok({ meta: { basis: { score: true, target: 'v2|gpt-6-luna' }, matrix: { ledger: L } } });
    return ok({ meta: {} }); };
  const r = await M.loadLedger({ fetch: F, file: '/nonexistent' });
  check('기록부: 회귀만 12개 뒤 전날 조합 결과에서 이어받음(누적 850)', r.ledger.total === 850 && r.src === 'runs/2026-12-24/800.json', r.src);
  /* 12/29: 고객 성적이 아닌 기록부는 많이 시험했어도 이어받지 않음 */
  for (const [nm, basis, tg] of [['배포 전 후보', { score: false, target: 'v2|gpt-6-luna' }, 'v2|gpt-6-luna'], ['무엇을 쟀는지 없음(옛 결과)', undefined, undefined], ['옛 답', { score: true, target: 'v1|gpt-6-luna' }, 'v1|gpt-6-luna'], ['다른 모델', { score: true, target: 'v2|gpt-6.2-sol' }, 'v2|gpt-6.2-sol'], ['겉과 속이 다름', { score: true, target: 'v2|gpt-6-luna' }, 'v1|gpt-6-luna']]) {
    const B = { ok: true, json: async () => ({ meta: { basis, matrix: { ledger: Object.assign(M.emptyLedger(), { total: 999, target: tg }) } } }) }, q = await M.loadLedger({ file: '/nonexistent', fetch: async u => (/latest\.json$/.test(u) ? B : { ok: true, json: async () => [] }) }); check('기록부: ' + nm + ' 결과는 이어받지 않음', q.ledger.total === 0 && q.src === 'repo', q); }
  check('기록부: 찾으면 더 옛 결과는 안 받음', !calls.some(u => /799\.json|2026-12-23\?/.test(u)));
})();

/* ⑥ 조합 채점(가짜 답) */
const mk = (sido, sgg, o) => Object.assign({ region: { sido, sgg, names: M.regionNames(sido, sgg), allowed: M.regionNames(sido, sgg) }, type: '아파트', deal: '매매', intent: '시세', regionMust: true, price: { deal: '매매', v: 20000 } }, o || {});
const S1 = mk('전남', '순천시');
check('채점: 순천 아파트 2억 질문에 순천 2억대 답 = 통과', !M.check(S1, '순천시 연향동 아파트 매매는 최근 실거래 1억 8천~2억 3천이라 2억이면 적당해요.').length);
check('채점: 서울 답 = 실패(지역)', M.check(S1, '서울 강남구 아파트는 30억 안팎이에요.').some(f => /지역/.test(f)));
{ const U1 = mk('충북', '음성군', { type: '빌라', deal: '전세', intent: '대출', regionMust: false, price: null });
  check('채점: 기관 이름 속 지역(SGI서울보증·부산은행)은 다른 지역 답 아님(#367 12/28 RE-MX013 음성 #2 오판)', !M.check(U1, '보증금 3,000만 원 기준 HUG 상한은 2,400만 원이에요. | SGI서울보증 | 공식 기준 확인 중이에요 | 서울보증보험·부산은행에도 문의해 보세요. 빌라 전세 보증금 기준이에요.').some(f => /지역/.test(f)));
  check('채점: 기관 이름 말고 진짜 서울 답은 그대로 실패', M.check(U1, '서울 강남구 빌라 전세는 보증금 3억이에요. SGI서울보증 기준이에요.').some(f => /다른 지역/.test(f))); }
check('채점: 다른 가격대 답 = 실패', M.check(S1, '순천 아파트는 요즘 12억 수준이에요.').some(f => /다른 가격대/.test(f)));
check('채점: 다른 종류 답 = 실패', M.check(S1, '순천시 빌라는 1억 정도예요.').some(f => /다른 종류/.test(f)));
check('채점: 전세 물었는데 매매로 답 = 실패', M.check(mk('대구', '수성구', { deal: '전세', price: null }), '수성구 아파트 매매가는 7억이에요.').some(f => /다른 거래/.test(f)));
const F1 = mk('전남', '순천시', { regionMust: false, price: null, fix: { deal: '매매', v: 50000 } });
check('채점: 추가 질문에서 정정(5억) 반영 안 함 = 실패', M.check(F1, '순천 아파트 2억 기준으로 보면 괜찮아요.').some(f => /정정 반영/.test(f)));
check('채점: 정정 반영 = 통과', !M.check(F1, '예산 5억이면 순천에서 신축 대단지도 가능해요.').length);
const F2 = mk('부산', '해운대구', { deal: '월세', regionMust: false, price: null, fix: { deal: '월세', v: [2000, 100], which: 'dep' } });
check('채점: 월세 보증금 정정(2천) 반영 = 통과 · 안 함 = 실패', !M.check(F2, '보증금 2천에 월 100만이면 해운대구에서 무난해요.').length && M.check(F2, '보증금 500만에 월 100만이면 해운대구에서 무난해요.').some(f => /정정/.test(f)));
const K1 = mk('전남', '순천시', { regionMust: false, price: null });
check('채점: 추가 질문에서 지역 말 없이 세금만 = 통과(문맥 유지)', !M.check(K1, '취득세는 1.1%로 약 220만 원이에요.').length);
check('채점: 추가 질문에서 다른 지역으로 바뀜 = 실패', M.check(K1, '대구 수성구 아파트 기준으로는 취득세 220만 원이에요.').some(f => /다른 지역/.test(f)));
check('채점: "경기 침체"·"규제 강화" 같은 말은 다른 지역으로 안 봄', !M.check(K1, '경기 침체와 규제 강화로 거래가 줄었어요.').length);
check('채점: 일반 낱말 "건물·세대별"·"토지이용계획"은 다른 종류로 안 봄', !M.check(mk('강원', '강릉시', { type: '다가구', regionMust: false, price: null }), '관리비는 건물·세대별로 달라요. 토지이용계획도 보세요.').length);
check('오타 말투에서도 종류 이름은 그대로', M.makeConvs(60, '2026-12-16', L0).every(cv => cv.every(t => t.fu !== '종류' || cv[0].mxc.ax.tone !== '오타' || /아파트|빌라|다세대|연립|오피스텔|단독|다가구|상가|꼬마빌딩|건물|토지|땅|분양권|입주권/.test(t.t))));
check('채점: 실패 갈래 mx', G.catOf('조합: 지역 빠짐(x)') === 'mx' && /조합/.test(G.CAT_KO.mx));

/* ⑦ 요약 */
const rows = []; a.slice(0, 6).forEach((cv, ci) => cv.forEach(t => rows.push({ sid: t.sid, i: t.i, q: t.t, mxc: t.mxc, fu: t.fu, ok: !(ci === 0 && t.i === 1), fails: ci === 0 && t.i === 1 ? ['조합: 다른 지역 답(x)'] : [], text: '답' })));
const S = M.summarize(rows), md = M.markdown(S, { cov: M.coverage(L1), n: 40, days: 5 });
check('요약: 대화 통과율·조합 실패 대화·약한 쌍 10개', S.n === 6 && S.ok === 5 && S.mxFailConvs === 1 && S.weak.length === 10 && S.weak[0].rate === 0, S);
check('요약 표: 축 여섯 개·약한 쌍', ['지역별', '종류별', '거래별', '가격대별', '의도별', '말투별', '가장 약한 쌍 10개'].every(h => md.includes(h)));
check('실패 대화 원문', /실패: 조합: 다른 지역 답/.test(M.failText(rows, 20)));

/* ⑧ 실행기 연결(run.js) */
const RUN = require(path.join(__dirname, 'ai-live/run.js'));
const o1 = RUN.args(['--only=matrix=40;base;luna', '--sim=1']);
check('실행기: only=matrix=40;base;luna 해석', o1.matrix === '40' && o1.base === '1' && o1.luna === '1' && o1.only === '', o1);
const o2 = RUN.args(['--only=matrix=10@2026-12-01']);
check('실행기: matrix=N@날짜 = 시드 지정', o2.matrix === '10' && o2.mxseed === '2026-12-01', o2);
const run = fs.readFileSync(path.join(__dirname, 'ai-live/run.js'), 'utf8');
check('실행기: 조합 채점·기록부 결과 파일·로그 축별 표·8대 동시·sim=1 은 키만', /MX\.check\(x\.mx, ans\.text\)/.test(run) && /matrix-ledger\.json/.test(run) && /MX\.markdown\(S/.test(run) && /SIMN \|\| MXN \? 8/.test(run) && /o\.matrix && \+o\.sim === 1 \? 0/.test(run) && /meta\.matrix = \{[^}]*ledger: score \? L2/.test(run));

ledP.catch(e => { fail++; console.log('  실패: 기록부 시험 오류', e && e.message); }).then(() => {
console.log(`조합 시험(matrix): ${pass} 통과 / ${fail} 실패 · 축 ${T.values.join('×')} · 조합 ${T.bySido.toLocaleString()}(시·군·구 ${T.bySgg.toLocaleString()}) · 쌍 ${T.pairs} · 하루 40개면 ${days}일`);
process.exit(fail ? 1 : 0);
});
