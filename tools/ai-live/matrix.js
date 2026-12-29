/* 경우의 수 조합 시험(matrix) — 대표 2026-12-16 21:37 '서울만 하지 말고 전국, 가격대도 다양하게, 모든 경우의 수를 질문하고 답을 제대로 하는지,
   또 추가 질문하고 답을 제대로 하는지 확인해서 통과시켜야 한다'.
   축: 지역(17개 시·도 × 대표 시·군·구) · 부동산 종류 · 거래 · 가격대(지역·종류·거래별 표) · 의도 · 말투.
   - 다 돌리면 수만 가지라, 하루 시드(날짜)로 N개를 뽑되 '모든 축 값 쌍'이 고르게 나오게(덮개 방식 — 덜 시험된 쌍을 먼저) 고름.
   - 기록부(tools/ai-live/matrix-ledger.json — 축 값별·쌍별·시·군·구별 시험 횟수·통과 수)를 보고 덜 시험된 조합부터.
   - 대화는 사용자 역할 AI 없이 템플릿으로 만듦(같은 시드·같은 기록부 = 같은 대화, 비용 0원): 첫 질문 + 추가 질문 2~3턴
     (정정 '아 보증금은 2천이에요' · 조건 추가 '역에서 가까운 곳만' · 다른 종류 '빌라는?' · 더 깊이 '그럼 취득세는?' · 비교 '두 번째랑 첫 번째 비교해줘').
   - 조합 전용 채점(check): 답이 그 지역·종류·거래·가격대를 지키는지, 추가 질문에서 앞 조건을 유지하고 정정을 반영하는지.
   쓰는 곳: tools/ai-live/run.js only 토큰 matrix=N · 시험 tools/ai-live-matrix-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const ST = require('./style.js');
const GC = require(path.join(__dirname, '..', '..', 'assets', 'guide-core.js'));

/* ---------- 축 ---------- */
/* 지역 등급: S 서울 · M 수도권 핵심·광역시·세종 동 지역 · C 지방 중소도시·광역시 안 군 · G 군 지역 */
const REGIONS = {
  서울: [['강남구', 'S'], ['마포구', 'S'], ['노원구', 'S'], ['금천구', 'S']],
  부산: [['해운대구', 'M'], ['부산진구', 'M'], ['사하구', 'M'], ['기장군', 'C']],
  대구: [['수성구', 'M'], ['달서구', 'M'], ['달성군', 'C']],
  인천: [['연수구', 'M'], ['부평구', 'M'], ['강화군', 'G']],
  광주: [['광산구', 'M'], ['북구', 'M'], ['남구', 'M']],
  대전: [['유성구', 'M'], ['서구', 'M'], ['대덕구', 'M']],
  울산: [['남구', 'M'], ['북구', 'M'], ['울주군', 'C']],
  세종: [['나성동', 'M'], ['조치원읍', 'C']],
  경기: [['성남시 분당구', 'M'], ['화성시', 'M'], ['평택시', 'C'], ['가평군', 'G']],
  강원: [['춘천시', 'C'], ['원주시', 'C'], ['강릉시', 'C'], ['양양군', 'G']],
  충북: [['청주시 흥덕구', 'C'], ['충주시', 'C'], ['음성군', 'G']],
  충남: [['천안시 서북구', 'C'], ['아산시', 'C'], ['태안군', 'G']],
  전북: [['전주시 덕진구', 'C'], ['군산시', 'C'], ['완주군', 'G']],
  전남: [['순천시', 'C'], ['여수시', 'C'], ['목포시', 'C'], ['담양군', 'G']],
  경북: [['포항시 남구', 'C'], ['구미시', 'C'], ['경주시', 'C'], ['의성군', 'G']],
  경남: [['창원시 성산구', 'C'], ['김해시', 'C'], ['진주시', 'C'], ['거창군', 'G']],
  제주: [['제주시', 'C'], ['서귀포시', 'C']]
};
const SIDO_FULL = {}; ST.SIDO.forEach(([s, f]) => { SIDO_FULL[s] = f; });
const TYPES = ['아파트', '빌라', '오피스텔', '단독', '다가구', '상가', '건물', '토지', '분양권'];
const TYPE_WORD = { 아파트: ['아파트'], 빌라: ['빌라', '다세대', '연립'], 오피스텔: ['오피스텔'], 단독: ['단독주택', '단독'], 다가구: ['다가구', '다가구주택'], 상가: ['상가', '상가 점포'], 건물: ['꼬마빌딩', '건물', '상가건물'], 토지: ['토지', '땅'], 분양권: ['분양권', '입주권'] };
/* 답에서 종류를 알아보는 말(다른 종류 답 찾기) */
const TYPE_RE = { 아파트: /아파트|단지/, 빌라: /빌라|다세대|연립/, 오피스텔: /오피스텔|오피/, 단독: /단독/, 다가구: /다가구/, 상가: /상가|점포|상업/, 건물: /건물|빌딩|근린/, 토지: /토지|땅|임야|농지|대지|전답|논|밭/, 분양권: /분양권|입주권|분양/ };
const TYPE_ONLY = { 아파트: /아파트/, 빌라: /빌라|다세대|연립/, 오피스텔: /오피스텔/, 단독: /단독주택/, 다가구: /다가구/, 상가: /상가/, 건물: /꼬마빌딩|상가건물|통건물|근린생활/, 토지: /임야|농지|나대지|토지\s*(매매|거래|시세|가격|투자)/, 분양권: /분양권|입주권/ };
/* 같은 원자료로 묶인 종류(국토교통부 단독·다가구 실거래는 한 묶음 — 12/19 MX002 '단독 물었는데 다가구' 거짓 실패) */
const SAME_DATA = { 단독: ['다가구'], 다가구: ['단독'] };
const DEALS = ['매매', '전세', '월세'];
const PRICES = ['낮음', '중간', '높음'];
const INTENTS = ['찾기', '시세', '흐름', '세금', '대출', '청약', '비교', '전망', '전세안전', '정비사업', '수익률', '일반지식'];
const TONES = ['정중', '짧은말', '줄임말', '오타', '숫자한글'];
const AXES = ['region', 'type', 'deal', 'price', 'intent', 'tone'];
const AXIS_KO = { region: '지역', type: '종류', deal: '거래', price: '가격대', intent: '의도', tone: '말투' };
const VALUES = { region: Object.keys(REGIONS), type: TYPES, deal: DEALS, price: PRICES, intent: INTENTS, tone: TONES };

/* ---------- 가격표(만 원) — 등급 S/M/C/G × 종류 × 거래 → [낮음, 중간, 높음]. 월세는 [보증금, 월세] ---------- */
const P3 = (a, b, c) => [a, b, c];
const PRICE = {
  매매: {
    아파트: { S: P3(50000, 120000, 300000), M: P3(30000, 60000, 120000), C: P3(15000, 30000, 50000), G: P3(10000, 20000, 30000) },
    빌라: { S: P3(20000, 40000, 70000), M: P3(12000, 22000, 35000), C: P3(6000, 12000, 20000), G: P3(4000, 8000, 13000) },
    오피스텔: { S: P3(15000, 30000, 60000), M: P3(10000, 20000, 35000), C: P3(6000, 12000, 20000), G: P3(5000, 9000, 14000) },
    단독: { S: P3(80000, 180000, 400000), M: P3(40000, 80000, 150000), C: P3(15000, 30000, 60000), G: P3(8000, 15000, 30000) },
    다가구: { S: P3(100000, 200000, 400000), M: P3(50000, 100000, 180000), C: P3(25000, 50000, 90000), G: P3(15000, 30000, 50000) },
    상가: { S: P3(30000, 100000, 300000), M: P3(15000, 40000, 100000), C: P3(8000, 20000, 50000), G: P3(5000, 12000, 30000) },
    건물: { S: P3(300000, 700000, 1500000), M: P3(100000, 250000, 500000), C: P3(50000, 120000, 250000), G: P3(30000, 70000, 150000) },
    토지: { S: P3(50000, 150000, 500000), M: P3(20000, 60000, 200000), C: P3(5000, 20000, 60000), G: P3(2000, 8000, 30000) },
    분양권: { S: P3(60000, 130000, 250000), M: P3(35000, 60000, 100000), C: P3(20000, 35000, 55000), G: P3(15000, 25000, 35000) }
  },
  전세: {
    아파트: { S: P3(30000, 70000, 150000), M: P3(18000, 35000, 70000), C: P3(10000, 20000, 35000), G: P3(7000, 13000, 20000) },
    빌라: { S: P3(12000, 22000, 35000), M: P3(8000, 14000, 22000), C: P3(4000, 8000, 13000), G: P3(3000, 5000, 9000) },
    오피스텔: { S: P3(12000, 20000, 35000), M: P3(8000, 14000, 22000), C: P3(5000, 9000, 14000), G: P3(4000, 7000, 10000) },
    단독: { S: P3(30000, 60000, 120000), M: P3(15000, 30000, 50000), C: P3(7000, 13000, 22000), G: P3(4000, 8000, 13000) },
    다가구: { S: P3(10000, 18000, 28000), M: P3(7000, 12000, 18000), C: P3(4000, 7000, 11000), G: P3(3000, 5000, 8000) }
  },
  월세: {
    아파트: { S: P3([3000, 100], [5000, 200], [10000, 400]), M: P3([2000, 60], [3000, 100], [5000, 180]), C: P3([1000, 40], [2000, 70], [3000, 110]), G: P3([500, 30], [1000, 50], [2000, 80]) },
    빌라: { S: P3([500, 50], [1000, 80], [3000, 130]), M: P3([500, 40], [1000, 60], [2000, 90]), C: P3([300, 30], [500, 45], [1000, 70]), G: P3([200, 25], [300, 35], [500, 55]) },
    오피스텔: { S: P3([500, 50], [1000, 80], [3000, 130]), M: P3([500, 40], [1000, 60], [2000, 90]), C: P3([300, 30], [500, 45], [1000, 70]), G: P3([200, 25], [300, 35], [500, 55]) },
    단독: { S: P3([3000, 100], [5000, 200], [10000, 400]), M: P3([2000, 60], [3000, 100], [5000, 180]), C: P3([1000, 40], [2000, 60], [3000, 90]), G: P3([500, 30], [1000, 45], [2000, 70]) },
    다가구: { S: P3([500, 50], [1000, 80], [3000, 130]), M: P3([500, 40], [1000, 60], [2000, 90]), C: P3([300, 30], [500, 45], [1000, 70]), G: P3([200, 25], [300, 35], [500, 55]) },
    상가: { S: P3([3000, 150], [5000, 400], [10000, 1000]), M: P3([2000, 80], [3000, 200], [5000, 500]), C: P3([1000, 50], [2000, 120], [3000, 300]), G: P3([500, 30], [1000, 80], [2000, 200]) }
  }
};
function priceOf(deal, type, tier, idx) { const t = PRICE[deal] && PRICE[deal][type] && PRICE[deal][type][tier]; return t ? t[idx] : null; }

/* ---------- 가능한 조합(종류·거래·의도) ---------- */
const HOUSING = ['아파트', '빌라', '오피스텔', '단독', '다가구'];
function validTriple(type, deal, intent) {
  if (!PRICE[deal] || !PRICE[deal][type]) return false;   // 토지·건물·분양권 = 매매만 · 상가 = 매매·월세
  switch (intent) {
    case '세금': return deal === '매매';
    case '청약': return deal === '매매' && ['아파트', '오피스텔', '분양권'].includes(type);
    case '전세안전': return deal !== '매매';
    case '정비사업': return deal === '매매' && ['아파트', '빌라', '단독', '다가구', '분양권'].includes(type);
    case '수익률': return deal !== '전세' && !['토지', '분양권'].includes(type);
    case '대출': return deal !== '월세' || HOUSING.includes(type);
    default: return true;
  }
}
const TRIPLES = []; TYPES.forEach(t => DEALS.forEach(d => INTENTS.forEach(i => { if (validTriple(t, d, i)) TRIPLES.push([t, d, i]); })));
const TRI_AX = ['type', 'deal', 'intent'];
/** 부분 조합(축→값)이 가능한 조합으로 채워질 수 있나 */
function canComplete(part) { return TRIPLES.some(tr => TRI_AX.every((a, k) => part[a] == null || part[a] === tr[k])); }
const pkey = (a, va, b, vb) => AXES.indexOf(a) < AXES.indexOf(b) ? `${a}=${va}|${b}=${vb}` : `${b}=${vb}|${a}=${va}`;
/** 가능한 축 값 쌍 전체(덮어야 할 쌍) */
const PAIRS = (() => { const out = [];
  for (let x = 0; x < AXES.length; x++) for (let y = x + 1; y < AXES.length; y++) { const a = AXES[x], b = AXES[y];
    VALUES[a].forEach(va => VALUES[b].forEach(vb => { if (canComplete({ [a]: va, [b]: vb })) out.push(pkey(a, va, b, vb)); })); }
  return out; })();
const SGG_N = Object.values(REGIONS).reduce((s, l) => s + l.length, 0);
/** 전체 조합 수(시·도 단위 · 시·군·구 단위) */
function totals() { const per = TRIPLES.length * PRICES.length * TONES.length; return { triples: TRIPLES.length, bySido: per * VALUES.region.length, bySgg: per * SGG_N, pairs: PAIRS.length, sgg: SGG_N, values: AXES.map(a => VALUES[a].length) }; }

/* ---------- 기록부 ---------- */
function emptyLedger() { return { v: 1, updated: null, total: 0, pass: 0, runs: [], axis: {}, pair: {}, sgg: {} }; }
const LEDGER_FILE = path.join(__dirname, 'matrix-ledger.json');
function loadLedgerFile(f) { try { const j = JSON.parse(fs.readFileSync(f || LEDGER_FILE, 'utf8')); return j && j.v === 1 ? Object.assign(emptyLedger(), j) : emptyLedger(); } catch (e) { return emptyLedger(); } }
/** 기록부 고르기: 저장소 파일 · 결과 가지(ai-live-results) 최근 결과 파일 안 meta.matrix.ledger 중 더 많이 시험한 것.
    워크플로(보호됨)는 결과 파일(result.json)만 결과 가지에 올리므로 기록부도 그 안에 실어 다음 실행이 이어받음. 못 읽으면 저장소 파일. */
async function loadLedger(o) {
  /* 고객 성적만 이어받음(12/29 ChatGPT #945): 지금 시험과 같은 답 방식·모델로 잰 기록부이고, 그 실행이 고객 성적(basis.score)일 때만. 옛 답·배포 전 후보·확인 안 된 결과는 많이 시험했어도 쓰지 않음 */
  o = o || {}; const target = o.target || 'v2|gpt-6-luna', mine = L => !!L && L.target === target; let best = loadLedgerFile(o.file), src = 'repo'; if (!mine(best)) best = emptyLedger();
  const F = o.fetch || (typeof fetch === 'function' ? fetch : null), repo = o.repo || process.env.GITHUB_REPOSITORY || 'chrisjangdaejang-ux/jangdaejang-calc';
  if (!F || o.remote === false) return { ledger: best, src };
  const raw = p => `https://raw.githubusercontent.com/${repo}/ai-live-results/${p}`;
  const getJ = async u => { try { const r = await F(u, { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'ai-live-matrix' } }); return r.ok ? await r.json() : null; } catch (e) { return null; } };
  const consider = (j, s) => { const L = j && j.meta && j.meta.matrix && j.meta.basis && j.meta.basis.score === true && j.meta.basis.target === target && mine(j.meta.matrix.ledger) && j.meta.matrix.ledger; if (L && L.v === 1 && (+L.total || 0) > (+best.total || 0)) { best = Object.assign(emptyLedger(), L); src = s; } return !!(L && L.v === 1 && (+L.total || 0) > 0); };
  consider(await getJ(raw('latest.json')), 'latest.json');
  /* latest.json 을 다른 시험이 덮었을 수 있어 최근 날짜 폴더 결과도 몇 개 봄(공개 저장소 — 인증 없이) */
  try {
    const dirs = await getJ(`https://api.github.com/repos/${repo}/contents/runs?ref=ai-live-results`);
    /* 12/26(engine #367 12/25 ⑤ '기록부 repo 누적 0개'): 12/25 아침 회귀만 돌린 실행이 많아 최근 3일·8개 안에 조합 시험 결과가 없었음 →
       최근 7일·40개까지 새것부터 보고, 조합 기록부가 실린 첫 결과(누적이라 가장 최근 것이 가장 큼)를 찾으면 멈춤 */
    const ds = (Array.isArray(dirs) ? dirs : []).filter(d => d.type === 'dir' && /^\d{4}-\d{2}-\d{2}$/.test(d.name)).map(d => d.name).sort().reverse().slice(0, o.days || 7);
    let seen = 0, found = false; const MAXF = o.maxFiles || 40;
    for (const d of ds) { const fsx = await getJ(`https://api.github.com/repos/${repo}/contents/runs/${d}?ref=ai-live-results`);
      const js = (Array.isArray(fsx) ? fsx : []).filter(f => /^\d+\.json$/.test(f.name)).map(f => f.name).sort((a, b) => parseInt(b) - parseInt(a));
      for (const f of js) { if (seen++ >= MAXF) break; if (consider(await getJ(raw(`runs/${d}/${f}`)), `runs/${d}/${f}`)) { found = true; break; } } if (found || seen >= MAXF) break; }
  } catch (e) { /* 못 읽으면 저장소 파일 */ }
  return { ledger: best, src };
}
const cnt = (L, k) => ((L.pair[k] || {}).n || 0);
/** 조합 하나의 쌍 열쇠 15개 */
function pairsOf(ax) { const out = []; for (let x = 0; x < AXES.length; x++) for (let y = x + 1; y < AXES.length; y++) out.push(pkey(AXES[x], ax[AXES[x]], AXES[y], ax[AXES[y]])); return out; }
/** 결과로 기록부 갱신(새 객체) — results: [{ ax, sgg, ok }] */
function updateLedger(L, results, info) {
  const N = JSON.parse(JSON.stringify(L || emptyLedger())); info = info || {};
  const bump = (m, k, ok) => { const e = m[k] = m[k] || { n: 0, ok: 0 }; e.n++; if (ok) e.ok++; };
  results.forEach(r => { N.total++; if (r.ok) N.pass++;
    AXES.forEach(a => bump(N.axis, `${a}=${r.ax[a]}`, r.ok)); pairsOf(r.ax).forEach(k => bump(N.pair, k, r.ok)); bump(N.sgg, `${r.ax.region} ${r.sgg}`, r.ok); });
  N.updated = info.at || new Date().toISOString(); N.runs = (N.runs || []).concat([{ at: N.updated, run: info.run || '', n: results.length, ok: results.filter(r => r.ok).length }]).slice(-60);
  return N;
}
function coverage(L) { const c = PAIRS.filter(k => cnt(L, k) > 0).length; return { covered: c, all: PAIRS.length, pct: Math.round(c / PAIRS.length * 1000) / 10 }; }

/* ---------- 뽑기(덮개 방식) ---------- */
/** 기록부 + 오늘 이미 뽑은 것 기준으로 N개 조합. 같은 seed·같은 기록부 = 같은 결과 */
function pickCombos(n, seed, L) {
  L = L || emptyLedger(); const r = ST.rngOf('matrix:' + seed), today = {}, out = [], sggToday = {};
  const c = k => cnt(L, k) + (today[k] || 0);
  const w = k => 1 / Math.pow(1 + c(k), 2);
  const axisC = (a, v) => ((L.axis[`${a}=${v}`] || {}).n || 0) + (today['@' + a + '=' + v] || 0);
  for (let i = 0; i < n; i++) {
    let best = null, bestS = -1;
    for (let m = 0; m < 24; m++) {
      const order = r.sample(AXES, AXES.length), part = {};
      /* 첫 축: 가장 덜 시험된 값(같으면 무작위) */
      const a0 = order[0], vs0 = VALUES[a0].filter(v => canComplete(Object.assign({}, part, { [a0]: v }))), min0 = Math.min(...vs0.map(v => axisC(a0, v)));
      part[a0] = r.pick(vs0.filter(v => axisC(a0, v) === min0));
      for (const a of order.slice(1)) {
        const vs = VALUES[a].filter(v => canComplete(Object.assign({}, part, { [a]: v })));
        let bv = [], bs = -1;
        vs.forEach(v => { let s = 0; Object.keys(part).forEach(b => { s += w(pkey(a, v, b, part[b])); }); s += 0.001 / (1 + axisC(a, v)); if (s > bs + 1e-12) { bs = s; bv = [v]; } else if (Math.abs(s - bs) <= 1e-12) bv.push(v); });
        part[a] = r.pick(bv);
      }
      const s = pairsOf(part).reduce((t, k) => t + w(k), 0);
      if (s > bestS + 1e-12) { bestS = s; best = part; }
    }
    pairsOf(best).forEach(k => { today[k] = (today[k] || 0) + 1; }); AXES.forEach(a => { today['@' + a + '=' + best[a]] = (today['@' + a + '=' + best[a]] || 0) + 1; });
    /* 시·군·구: 그 시·도 안에서 가장 덜 시험된 곳 */
    const sg = REGIONS[best.region], sc = g => ((L.sgg[`${best.region} ${g[0]}`] || {}).n || 0) + (sggToday[best.region + g[0]] || 0), mn = Math.min(...sg.map(sc));
    const g = r.pick(sg.filter(x => sc(x) === mn)); sggToday[best.region + g[0]] = (sggToday[best.region + g[0]] || 0) + 1;
    out.push({ ax: best, sgg: g[0], tier: g[1] });
  }
  return out;
}
/** 하루 n개로 모든 쌍을 덮는 데 걸리는 날 수(모두 통과한다고 보고 흉내) */
function coverDays(n, opt) {
  opt = opt || {}; let L = opt.ledger || emptyLedger(); const maxD = opt.max || 400;
  for (let d = 1; d <= maxD; d++) { const cs = pickCombos(n, 'cover-' + d, L); L = updateLedger(L, cs.map(c => ({ ax: c.ax, sgg: c.sgg, ok: true })), { at: 'sim' }); if (coverage(L).covered === PAIRS.length) return d; }
  return -1;
}

/* ---------- 문장 만들기 ---------- */
function fmtMan(v, r) {
  v = Math.round(v); const e = Math.floor(v / 10000), rest = v % 10000, won = r && r.chance(0.3) ? ' 원' : '';
  if (e) return rest ? (rest % 1000 === 0 ? `${e}억 ${rest / 1000}천${won ? '만 원' : ''}` : `${e}억 ${rest}만${won}`) : `${e}억${won}`;
  if (v >= 1000 && v % 1000 === 0) return `${v / 1000}천${r && r.chance(0.5) ? '만 원' : ''}`;
  return `${v}만${won ? ' 원' : '원'}`;
}
const AMBIG = new Set(['북구', '남구', '서구', '동구', '중구', '강서구']);
const core = g => { const last = g.split(' ').pop(); return last.replace(/(특별자치시|특별자치도|광역시|특별시|시|군|구|동|읍)$/, ''); };
/** 질문에 쓸 지역 이름(여러 꼴) */
function placeLabel(sido, sgg, r) {
  const first = sgg.split(' ')[0], full = SIDO_FULL[sido];
  if (sido === '세종') return r.pick([`세종 ${sgg}`, `세종시 ${sgg}`]);
  if (AMBIG.has(sgg)) return r.pick([`${sido} ${sgg}`, `${full} ${sgg}`]);
  const opts = [`${sido} ${sgg}`, sgg, `${full} ${sgg}`];
  if (core(first).length >= 2 && /시$/.test(first)) opts.push(`${sido} ${core(first)}`);   // '전남 순천'
  return r.pick(opts);
}
/** 답에서 그 지역을 말했는지 볼 이름들 */
function regionNames(sido, sgg) {
  const out = new Set([sido, SIDO_FULL[sido]]);
  if (sido === '세종') { out.add('세종'); out.add(core(sgg)); }
  sgg.split(' ').forEach(p => { if (!AMBIG.has(p)) { out.add(p); const c = core(p); if (c.length >= 2) out.add(c); } });
  if (sido === '전북') out.add('전라북도'); if (sido === '강원') out.add('강원도'); if (sido === '제주') out.add('제주도');
  return [...out].filter(Boolean);
}
/* 다른 지역(오염) 찾기: 시·도 이름(경기는 '경기도'만 — '경기 침체' 오판 방지) + 표의 시·군·구 + 잘 알려진 동네 */
const FAMOUS = ['강남', '서초', '송파', '잠실', '용산', '성수', '마포', '목동', '여의도', '분당', '판교', '일산', '동탄', '광교', '해운대', '수성'];
const COMMONW = new Set(['강화', '연수', '달성', '거창', '음성', '구미', '경주', '완주', '전주', '진주', '원주', '기장', '광산', '나성', '대덕', '의성', '남구', '북구']);
function otherNames(allowed) {
  const al = new Set(allowed), out = new Set();
  ST.SIDO.forEach(([s, f]) => { if (s !== '경기' && s !== '광주') out.add(s); out.add(f); });
  out.add('경기도'); out.add('광주광역시');
  Object.keys(REGIONS).forEach(s => REGIONS[s].forEach(([g]) => regionNames(s, g).forEach(x => { if (x !== s && x !== SIDO_FULL[s]) out.add(x); })));
  FAMOUS.forEach(x => out.add(x));
  return [...out].filter(x => !COMMONW.has(x) && !al.has(x) && ![...al].some(a => a.includes(x) || x.includes(a)) && x.length >= 2);
}
// #367 MX044 '이사하는 날'의 동사를 부산 사하로 세지 않는다. 정식 지명은 붙여 써도 인정.
const placeIn = (text, n) => n === '사하' ? text.includes('사하구') || /(?:^|[^가-힣]|부산)사하(?:에서|에|의|로|는|도|역|$|[^가-힣])/.test(text) : text.includes(n);
const mention = (text, names) => names.some(n => placeIn(text, n));

/* 첫 질문 템플릿(존댓말 꼴 — 반말·짧은 말은 아래에서 바꿈). {P}지역 {T}종류 {D}거래 {M}가격 {P2}비교 지역 {TX}세금 */
const Q0 = {
  찾기: ['{P}에서 {D} {M} 정도로 {T} 구할 수 있는 곳 찾아 주세요', '{M}으로 {P} {T} {D} 알아보고 있어요. 어디 보면 좋을까요?', '{P} {T} {D} {M} 안쪽으로 볼 만한 동네 추천해 주세요'],
  시세: ['{P} {T} {D}가 {M}이면 시세에 맞는 거예요?', '{P}에 {M}짜리 {T} {D} 나왔는데 비싼 편이에요?', '{P} {T} {D} 시세 궁금해요. {M} 정도면 어느 수준이에요?'],
  흐름: ['{P} {T} {D} 가격 요즘 오르고 있어요? {M} 정도 생각 중이에요', '최근 1년 {P} {T} {D} 흐름 어때요? 예산은 {M}이에요', '{P} {T} {D} 요즘 거래 많아요? {M} 정도로 보고 있어요'],
  세금: ['{P} {T} {M}에 사면 {TX} 얼마 나와요?', '{P}에 {M}짜리 {T} 매매하려는데 {TX} 계산해 주세요', '{P} {T}를 {M}에 거래하면 {TX}는 어느 정도예요?'],
  대출: ['{P} {T} {D} {M}인데 대출 얼마까지 돼요? 연봉 5천이에요', '{P}에서 {T} {D} {M}로 하려면 대출 한도가 어떻게 돼요?', '연봉 4천 맞벌이 아니고요, {P} {T} {D} {M} 대출 가능할까요?'],
  청약: ['{P}에 {T} 청약 넣고 싶은데 분양가 {M} 정도면 자격이랑 자금 어떻게 봐야 해요?', '{P} {T} 분양 {M}짜리 청약하려면 뭐부터 준비해야 해요?', '{P}에서 {M}대 {T} 청약 당첨 가능성 어때요? 무주택 7년이에요'],
  비교: ['{P}랑 {P2} {T} {D} {M} 기준으로 비교해 주세요', '{M}으로 {T} {D} 할 건데 {P}이랑 {P2} 중 어디가 나아요?', '{T} {D} {M}, {P} 대 {P2} 장단점 알려 주세요'],
  전망: ['{P} {T} {D} {M}, 앞으로 전망 어때요?', '{P}에 {M}짜리 {T} {D}하면 몇 년 뒤엔 어떨까요?', '{P} {T} {D} 시장 내년엔 어떻게 될 것 같아요? {M} 생각해요'],
  전세안전: ['{P} {T} {D} {M}에 들어가려는데 보증금 안전한지 뭘 확인해야 해요?', '{P}에 {T} {D} {M} 계약하려는데 사기 위험 없을까요?', '{P} {T} {D} {M}인데 집주인 대출이 좀 있대요. 괜찮아요?'],
  정비사업: ['{P}에 {M}짜리 {T} 있는데 재건축이나 재개발 가능성 있어요?', '{P} {T} {M}에 사서 재개발 기다리면 어때요?', '{P} {T} 재건축 분담금 걱정되는데 {M}에 사도 될까요?'],
  수익률: { 매매: ['{P} {T} {M}에 사서 월세 놓으면 수익률 얼마나 나와요?', '{P}에 {M}짜리 {T} 사서 세 놓으면 수익률 괜찮을까요?', '{P} {T} 매매가 {M} 기준 임대 수익률 계산해 주세요'],
    월세: ['{P} {T} {D} {M} 받으면 수익률 괜찮은 거예요?', '{P}에 {T} 세 놓으려는데 {D} {M}면 수익률 어때요?', '{P} {T} {D} {M} 기준 임대 수익률 계산해 주세요'] },
  일반지식: ['{T} {D} 처음인데 {P}에서 {M} 정도로 할 때 주의할 점이 뭐예요?', '{P} {T} {D} {M} 계약 전에 꼭 알아야 할 거 알려 주세요', '{T} {D} 처음 해 보는데 뭐부터 챙겨야 해요? {P}, {M} 정도예요']
};
const NO_D = new Set(['세금', '청약', '정비사업']);
const SHORT_KW = { 찾기: '매물 추천', 시세: '시세 적당?', 흐름: '요즘 흐름?', 세금: '{TX} 얼마?', 대출: '대출 한도?', 청약: '청약 가능?', 비교: '{P2}랑 비교', 전망: '전망?', 전세안전: '안전함?', 정비사업: '재건축 가능?', 수익률: '수익률?', 일반지식: '주의할 점?' };
const TAXES = ['취득세', '양도세', '보유세'];
const PRICE_INTENTS = new Set(['찾기', '시세', '비교', '전망', '흐름']);
/* 전세 안전은 지역보다 계약·권리 확인이 핵심이라 첫 답에 지역 이름을 요구하지 않음(12/16 1회 실행 — 유성구·강화군 오판) */
const REGION_INTENTS = new Set(['찾기', '시세', '흐름', '비교', '전망', '정비사업', '수익률']);
/* 추가 질문 꼴(의도에 맞는 것만) */
const FU = { 찾기: ['정정', '추가', '종류', '비교', '깊이'], 시세: ['정정', '종류', '깊이', '추가'], 흐름: ['종류', '깊이', '정정'], 세금: ['깊이', '정정', '추가'], 대출: ['정정', '깊이', '추가'],
  청약: ['깊이', '추가', '정정'], 비교: ['깊이', '종류', '정정'], 전망: ['깊이', '종류', '비교'], 전세안전: ['정정', '깊이', '추가'], 정비사업: ['깊이', '종류', '추가'], 수익률: ['정정', '깊이', '종류'], 일반지식: ['깊이', '종류', '추가'] };
const ADD = { 매매: ['역에서 가까운 곳만요', '신축 위주로 봐 주세요', '초등학교 가까운 데로요'], 전세: ['역에서 가까운 곳만요', '보증보험 되는 곳만요', '주차 되는 데로요'], 월세: ['역에서 가까운 곳만요', '관리비 적은 곳으로요', '반려동물 되는 데로요'] };
const ADD_TAX = ['아 저 집이 한 채 더 있어요. 2주택이면 달라져요?', '부부 공동명의로 하면요?', '생애 첫 집이면 달라지나요?'];
const ADD_LOAN = ['신혼부부면 더 되나요?', '아 연봉은 7천이에요', '기존 대출이 3천 있어요'];
const DEEP = { 매매: ['그럼 취득세는요?', '대출은 얼마나 받을 수 있어요?', '2년 뒤 팔면 양도세는요?'], 전세: ['전세대출은 얼마까지 돼요?', '보증보험 가입되는 금액이에요?', '전세가율은 어느 정도예요?'], 월세: ['관리비까지 하면 한 달에 얼마쯤 들어요?', '보증금 올리고 월세 낮추면 어때요?', '월세 세액공제도 받을 수 있어요?'] };
const ADD_I = { 정비사업: ['조합원 입주권 받을 수 있는 거예요?', '아 저는 무주택이에요'], 청약: ['신혼부부 특별공급이면요?', '아 저는 무주택 7년이에요'], 전세안전: ['등기부등본은 뭘 봐야 해요?', '집주인이 법인이래요'], 일반지식: ['아 저는 처음 사는 거예요', '역에서 가까운 곳만요'] };
const DEEP_I = { 대출: ['그럼 한 달에 갚는 돈은 얼마예요?', '금리가 오르면 얼마나 늘어요?'], 청약: ['당첨되면 계약금이랑 중도금은 얼마 필요해요?', '가점은 어떻게 계산해요?'], 정비사업: ['분담금은 얼마쯤 나올까요?', '지금 사업 단계가 어디쯤이에요?'], 전세안전: ['보증보험은 어디서 들어요?', '확정일자랑 전입신고는 언제 해요?'] };

/* 조사 맞추기(받침 있으면 을·은·이·으로·이랑·이에요) — '땅를' 같은 어색한 문장 방지 */
function batchim(w) { const c = String(w || '').trim().slice(-1); if (/[0-9]/.test(c)) return '0136578'.includes(c) ? (c === '8' || c === '7' || c === '1' ? 'l' : 'y') : 'n';
  if (!(c >= '가' && c <= '힣')) return 'n'; const j = (c.charCodeAt(0) - 0xAC00) % 28; return j === 0 ? 'n' : j === 8 ? 'l' : 'y'; }
const JOSA = { 을: ['을', '를'], 를: ['을', '를'], 은: ['은', '는'], 는: ['은', '는'], 이: ['이', '가'], 가: ['이', '가'], 으로: ['으로', '로'], 로: ['으로', '로'], 이랑: ['이랑', '랑'], 랑: ['이랑', '랑'], 이에요: ['이에요', '예요'], 예요: ['이에요', '예요'] };
function josa(w, j) { const b = batchim(w), pr = JOSA[j]; if (!pr) return w + j; if (j === '으로' || j === '로') return w + (b === 'y' ? '으로' : '로'); return w + (b === 'n' ? pr[1] : pr[0]); }
function fill(s, v) { return s.replace(/\{(\w+)\}(이에요|예요|으로|이랑|을|를|은|는|이|가|로|랑)?(?![가-힣])/g, (m, k, j) => v[k] == null ? m : j ? josa(v[k], j) : v[k])
  .replace(/\{(\w+)\}/g, (m, k) => v[k] != null ? v[k] : m); }
/** 존댓말 → 반말 */
function plain(s) { return s.replace(/주세요/g, '줘').replace(/이에요/g, '이야').replace(/예요/g, '야').replace(/(나요|까요|어요|아요|해요|돼요|에요|요)([?.!]|$)/g, (m, e, p) => ({ 나요: '나', 까요: '까', 어요: '어', 아요: '아', 해요: '해', 돼요: '돼', 에요: '야', 요: '' })[e] + p); }
const ABBR = [['오피스텔', '오피'], ['어떻게', '어케'], ['괜찮', 'ㄱㅊ'], ['추천', 'ㅊㅊ'], ['재건축', '재건'], ['얼마야', '얼마임'], ['있어?', '있음?'], ['돼?', '됨?'], ['해?', '함?'], ['그럼', 'ㄱㄹ'], ['알려줘', '알려줘염']];
/** 말투 입히기 — 지역·종류 이름은 오타에서 지킴 */
function toneize(text, tone, r, keep, short, first) {
  if (tone === '정중') return (first && r.chance(0.4) ? r.pick(['안녕하세요. ', '문의드려요. ', '하나 여쭤볼게요. ']) : '') + text;
  if (tone === '짧은말') return short || plain(text).replace(/[.]$/, '');
  if (tone === '줄임말') { let t = plain(text), c = 0; ABBR.forEach(([a, b]) => { if (t.includes(a) && c < 2) { t = t.split(a).join(b); c++; } }); return t + (r.chance(0.5) ? r.pick([' ㅠ', ' ㅇㅇ', ' ㅎㅎ']) : ''); }
  if (tone === '오타') { const base = r.chance(0.5) ? text : plain(text), toks = base.split(' ');
    const idx = toks.map((w, i) => i).filter(i => /[가-힣]/.test(toks[i]) && !/\d/.test(toks[i]) && !(keep || []).some(k => toks[i].includes(k) || k.includes(toks[i])));
    r.sample(idx, Math.min(first ? 2 : 1, idx.length)).forEach(i => { toks[i] = ST.swapTypo(toks[i], r); });
    let t = toks.join(' '); if (r.chance(0.5)) t = t.replace(/요([?.]?)$/, '여$1'); return t; }
  if (tone === '숫자한글') return ST.voiceNums(r.chance(0.5) ? text : plain(text));
  return text;
}

/** 조합 하나 → 연속 대화(턴 목록). 턴마다 mx(조합 채점 기대값) */
function buildConv(c, seed, idx) {
  const r = ST.rngOf(`matrix-conv:${seed}#${idx}`), ax = c.ax, tierI = PRICES.indexOf(ax.price), sido = ax.region, sgg = c.sgg;
  const pv = priceOf(ax.deal, ax.type, c.tier, tierI);
  const money = (deal, v) => deal === '월세' ? `보증금 ${fmtMan(v[0], r)}에 월 ${v[1]}만${r.chance(0.4) ? ' 원' : ''}` : fmtMan(v, r);
  const P = placeLabel(sido, sgg, r), T = r.pick(TYPE_WORD[ax.type]), others = REGIONS[sido].filter(g => g[0] !== sgg);
  const p2g = others.length ? r.pick(others) : null, P2 = p2g ? placeLabel(sido, p2g[0], r) : (sido === '서울' ? '경기 성남시 분당구' : '서울 노원구');
  const P2names = p2g ? regionNames(sido, p2g[0]) : regionNames(...(sido === '서울' ? ['경기', '성남시 분당구'] : ['서울', '노원구']));
  const TX = ax.intent === '세금' ? r.pick(TAXES) : '';
  const names = regionNames(sido, sgg), allowed = names.concat(P2names);
  const keep = names.concat(P2names, ...Object.values(TYPE_WORD));   // 오타는 지역·종류 이름엔 넣지 않음(12/16 '다가구는요?'→'다가는구요?' 오판)
  const v0 = { P, T, D: ax.deal, M: money(ax.deal, pv), P2, TX };
  const tpl = Q0[ax.intent], q0 = fill(r.pick(Array.isArray(tpl) ? tpl : tpl[ax.deal]), v0), short0 = fill(`{P} {T}${NO_D.has(ax.intent) ? '' : ' {D}'} {M} ${SHORT_KW[ax.intent]}`, v0);
  const base = { region: { sido, sgg, names, allowed }, type: ax.type, deal: ax.deal, intent: ax.intent };
  const turns = [{ t: toneize(q0, ax.tone, r, keep, short0, true), fu: '첫 질문', mx: Object.assign({}, base, { regionMust: REGION_INTENTS.has(ax.intent), price: PRICE_INTENTS.has(ax.intent) ? { deal: ax.deal, v: pv } : null }) }];
  /* 추가 질문 2~3개 */
  const kinds = r.sample(FU[ax.intent], r.chance(0.5) ? 2 : 3);
  let curType = ax.type, curPrice = pv;
  kinds.forEach(k => {
    let t = '', mx = Object.assign({}, base, { type: curType });
    if (k === '정정') {
      const ni = [0, 1, 2].filter(i => i !== tierI), j = r.pick(ni), nv = priceOf(ax.deal, curType, c.tier, j);
      if (ax.deal === '월세') { const which = r.pick(['dep', 'm']); const v = which === 'dep' ? [nv[0], curPrice[1]] : [curPrice[0], nv[1]];
        if (v[0] === curPrice[0] && v[1] === curPrice[1]) return;
        t = which === 'dep' ? `아 보증금은 ${josa(fmtMan(v[0], r), '이에요')}` : `아 월세는 ${v[1]}만 원까지예요`; curPrice = v; mx.fix = { deal: '월세', v, which }; }
      else { const s = fmtMan(nv, r); t = r.pick([`아 ${ax.deal === '전세' ? '보증금' : '예산'}은 ${josa(s, '이에요')}`, `정정할게요, ${josa(s, '으로')} 다시 봐 주세요`, `${ax.deal === '전세' ? '보증금' : '금액'}은 ${josa(s, '로')} 바꿀게요`]); curPrice = nv; mx.fix = { deal: ax.deal, v: nv }; }
    } else if (k === '추가') {
      t = ax.intent === '세금' ? r.pick(ADD_TAX) : ax.intent === '대출' ? r.pick(ADD_LOAN) : ADD_I[ax.intent] ? r.pick(ADD_I[ax.intent]) : r.pick(ADD[ax.deal]);
    } else if (k === '종류') {
      const alt = TYPES.filter(x => x !== curType && validTriple(x, ax.deal, ax.intent)); if (!alt.length) return;
      const nt = r.pick(alt), w = TYPE_WORD[nt][0]; t = r.pick([`${josa(w, '는')}요?`, `그럼 ${w}${batchim(w) === 'n' ? '' : '이'}면 어때요?`, `${josa(w, '로')} 바꾸면요?`]); curType = nt; mx.type = nt; mx.typeChanged = true;
    } else if (k === '깊이') {
      t = ax.intent === '세금' ? r.pick(TAXES.filter(x => x !== TX).map(x => `${x}는요?`)) : DEEP_I[ax.intent] ? r.pick(DEEP_I[ax.intent]) : r.pick(DEEP[ax.deal]);
      if (curType === '토지' || curType === '상가' || curType === '건물') t = t.replace('전세가율', '공시지가');
    } else if (k === '비교') {
      t = ax.intent === '찾기' ? r.pick(['두 번째랑 첫 번째 비교해 주세요', '첫 번째랑 두 번째 중 어디가 나아요?']) : r.pick([`${josa(P2, '랑')} 비교하면요?`, `${josa(P2, '는')} 어때요?`]);
    }
    if (!t) return;
    turns.push({ t: toneize(t, ax.tone, r, keep, plain(t)), fu: k, mx });
  });
  /* 정정 뒤 턴들은 새 가격 — 이후 턴의 가격 검사는 하지 않음(정정 턴에서만 반영 확인) */
  return turns;
}

/* ---------- 채점(조합 전용) ---------- */
function amountsOf(text) { try { return (GC.moneys(String(text || '')) || []).map(m => +m.v).filter(v => v > 0); } catch (e) { return []; } }
const near = (a, v, f) => a >= v / f && a <= v * f;
/** 턴 하나 → 실패 이유 목록('조합: …') */
function check(mx, text) {
  const t = String(text || '').replace(/\*\*/g, ''), fails = [];
  if (!mx || !t.trim()) return fails;
  /* 기관·은행 이름 속 지역 낱말은 '다른 지역 답'이 아님(engine #367 12/28 RE-MX013 충북 음성 #2 'SGI서울보증' → '답은 서울' 오판 · 12/27 MX012 울산 같은 원인).
     물은 지역이 답에 있는지(has)는 원문 그대로 보고, 다른 지역 찾기(other)만 기관 이름을 지운 글로 봄.
     ChatGPT HOLD #952 8169252124: '서울 보증금은 3억'의 '서울 보증'까지 지우던 것 → 정확한 기관 이름(SGI서울보증·서울보증보험·붙여 쓴 서울보증)만, 뒤에 '금'이 오면 지우지 않음 */
  const tOrg = t.replace(/SGI\s*서울\s*보증(?:보험)?(?!금)|서울\s*보증\s*보험|서울보증(?!금)|(BNK\s*)?(부산|대구|광주|전북|경남|제주)\s*은행|서울\s*신용\s*보증\s*재단|서울\s*주택\s*도시\s*공사|SH\s*공사|부산\s*도시\s*공사|경기\s*주택\s*도시\s*공사|GH\s*공사/g, ' 기관 ');
  const R = mx.region, has = mention(t, R.names), other = otherNames(R.allowed).filter(n => placeIn(tOrg, n));
  if (mx.regionMust && !has) fails.push(`조합: 지역 빠짐(물은 곳 ${R.sido} ${R.sgg}${other.length ? ' · 답은 ' + other.slice(0, 3).join('·') : ''})`);
  else if (!has && other.length) fails.push(`조합: 다른 지역 답(물은 곳 ${R.sido} ${R.sgg} · 답은 ${other.slice(0, 3).join('·')})`);
  /* 종류: 물은 종류 말이 없고 다른 종류 말만 있으면 */
  if (!TYPE_RE[mx.type].test(t)) { const same = SAME_DATA[mx.type] || [], ot = TYPES.filter(x => x !== mx.type && !same.includes(x) && TYPE_ONLY[x].test(t)); if (ot.length) fails.push(`조합: 다른 종류 답(물은 것 ${mx.type} · 답은 ${ot.slice(0, 2).join('·')})`); }
  /* 거래 */
  if (mx.deal === '전세' && !/전세|보증금/.test(t) && /매매|월세/.test(t)) fails.push('조합: 다른 거래 답(물은 것 전세)');
  if (mx.deal === '월세' && !/월세|월\s*\d|임대료|월\s*[이삼사오육칠팔구십백]|보증금/.test(t) && /매매|전세/.test(t)) fails.push('조합: 다른 거래 답(물은 것 월세)');
  if (mx.deal === '매매' && !/매매|실거래|매수|매입|구입|사(면|려|는|실)|살\s|집값|가격|시세|분양|취득|양도|팔/.test(t) && /전세|월세/.test(t)) fails.push('조합: 다른 거래 답(물은 것 매매)');
  /* 가격대: 금액을 말했는데 물은 가격대 근처(÷2.5~×2.5)가 하나도 없으면 */
  const A = amountsOf(t);
  const priceFail = (p, label) => { const refs = p.deal === '월세' ? [p.v[0], p.v[1]] : [p.v], lo = Math.min(...refs) * 0.3, xs = A.filter(a => a >= lo);
    if (xs.length && !xs.some(a => refs.some(v => near(a, v, 2.5)))) fails.push(`조합: ${label}(물은 것 ${p.deal === '월세' ? '보증금 ' + fmtMan(p.v[0]) + '·월 ' + p.v[1] + '만' : fmtMan(p.v)} · 답 금액 ${xs.slice(0, 3).map(a => fmtMan(a)).join('·')})`); };
  if (mx.price) priceFail(mx.price, '다른 가격대 답');
  if (mx.fix) { const p = mx.fix, refs = p.deal === '월세' ? [p.which === 'dep' ? p.v[0] : p.v[1]] : [p.v];
    if (!A.some(a => refs.some(v => near(a, v, 1.5)))) fails.push(`조합: 정정 반영 안 됨(새 ${p.deal === '월세' ? (p.which === 'dep' ? '보증금 ' + fmtMan(p.v[0]) : '월세 ' + p.v[1] + '만') : fmtMan(p.v)})`); }
  return fails;
}

/* ---------- 대화 목록(run.js 가 그대로 돌림) ---------- */
/** n개 조합 → run.js 연속 대화 모양([[턴…], …]). 턴 = { sid, i, t, checks, tools, log, first, n, mx, mxc, expect } */
function makeConvs(n, seed, L) {
  return pickCombos(n, seed, L).map((c, i) => {
    const ts = buildConv(c, seed, i), sid = `MX${String(i + 1).padStart(3, '0')}-${c.ax.region}-${c.ax.type}-${c.ax.intent}`;
    const tag = { ax: c.ax, sgg: c.sgg, tier: c.tier, seed: `${seed}#${i}`, label: `${c.ax.region} ${c.sgg}` };
    return ts.map((x, k) => ({ sid, i: k, t: x.t, checks: [], tools: [], log: k === 0 ? [] : null, first: k === 0, n: ts.length, mx: x.mx, mxc: tag, fu: x.fu,
      expect: `${c.ax.region} ${c.sgg}·${x.mx.type}·${c.ax.deal}·${c.ax.price}${x.mx.fix ? '·정정 ' + (x.mx.fix.deal === '월세' ? x.mx.fix.v.join('/') : fmtMan(x.mx.fix.v)) : ''} · ${c.ax.intent} · ${c.ax.tone} · ${x.fu}` }));
  });
}

/* ---------- 결과 요약 ---------- */
/** rows(run.js 행 — mxc 있음) → { convs:[{sid, ax, sgg, ok}], 축별, 약한 쌍 } */
function summarize(rows) {
  const by = new Map(); rows.filter(r => r.mxc).forEach(r => { if (!by.has(r.sid)) by.set(r.sid, []); by.get(r.sid).push(r); });
  const convs = [...by.entries()].map(([sid, rs]) => ({ sid, ax: rs[0].mxc.ax, sgg: rs[0].mxc.sgg, ok: rs.every(r => r.ok), turns: rs.length, turnOk: rs.filter(r => r.ok).length,
    mxFail: rs.some(r => (r.fails || []).some(f => /^조합:/.test(f))) }));
  const axis = {}; AXES.forEach(a => { axis[a] = {}; VALUES[a].forEach(v => { axis[a][v] = { n: 0, ok: 0 }; }); });
  convs.forEach(c => AXES.forEach(a => { const e = axis[a][c.ax[a]]; e.n++; if (c.ok) e.ok++; }));
  const pair = {}; convs.forEach(c => pairsOf(c.ax).forEach(k => { const e = pair[k] = pair[k] || { n: 0, ok: 0 }; e.n++; if (c.ok) e.ok++; }));
  const weak = Object.keys(pair).map(k => Object.assign({ k }, pair[k], { rate: pair[k].ok / pair[k].n })).sort((x, y) => x.rate - y.rate || y.n - x.n || (x.k < y.k ? -1 : 1)).slice(0, 10);
  const ok = convs.filter(c => c.ok).length, tn = rows.filter(r => r.mxc).length, tok = rows.filter(r => r.mxc && r.ok).length;
  return { n: convs.length, ok, rate: convs.length ? Math.round(ok / convs.length * 1000) / 10 : 0, turns: tn, turnOk: tok, mxFailConvs: convs.filter(c => c.mxFail).length, axis, weak, convs };
}
const pct = (o, n) => n ? Math.round(o / n * 100) + '%' : '-';
/** 사람이 읽는 표(로그·summary.md 공용) */
function markdown(S, info) {
  info = info || {}; const L = [`## 경우의 수 조합 시험(matrix) — 대화 ${S.n}개 중 통과 ${S.ok}개(${S.rate}%) · 턴 ${S.turns}개 중 ${S.turnOk}개 · 조합 조건(지역·종류·거래·가격) 실패 대화 ${S.mxFailConvs}개`];
  if (info.cov) L.push(`- 쌍 덮기: 누적 ${info.cov.covered}/${info.cov.all}쌍(${info.cov.pct}%) · 기록부 ${info.src || '-'} · 시드 ${info.seed || '-'} · 하루 ${info.n || S.n}개면 전체 쌍 약 ${info.days == null ? '?' : info.days}일`);
  AXES.forEach(a => { L.push('', `### ${AXIS_KO[a]}별`, '', '| 값 | 대화 | 통과 |', '|---|---|---|');
    VALUES[a].forEach(v => { const e = S.axis[a][v]; if (e.n) L.push(`| ${v} | ${e.n} | ${e.ok}(${pct(e.ok, e.n)}) |`); }); });
  L.push('', '### 가장 약한 쌍 10개', '', '| 쌍 | 대화 | 통과 |', '|---|---|---|');
  S.weak.forEach(w => L.push(`| ${w.k.replace(/region=|type=|deal=|price=|intent=|tone=/g, '').replace('|', ' × ')} | ${w.n} | ${w.ok}(${pct(w.ok, w.n)}) |`));
  return L.join('\n');
}
/** 실패 대화 원문(앞 k개) */
function failText(rows, k) {
  const by = new Map(); rows.filter(r => r.mxc).forEach(r => { if (!by.has(r.sid)) by.set(r.sid, []); by.get(r.sid).push(r); });
  return [...by.entries()].filter(([, rs]) => rs.some(r => !r.ok)).slice(0, k || 20).map(([sid, rs]) => [`--- ${sid} (${rs[0].mxc.label} · ${rs[0].mxc.ax.price} · ${rs[0].mxc.ax.deal} · ${rs[0].mxc.ax.tone} · 시드 ${rs[0].mxc.seed})`]
    .concat(rs.map(r => `[${r.i}] (${r.fu || ''}) 질문: ${r.q}\n    답: ${String(r.text || '(답 없음: ' + (r.why || '') + ')').replace(/\s*\n\s*/g, ' / ').slice(0, 700)}${r.ok ? '' : '\n    실패: ' + (r.fails || []).join(' | ').slice(0, 400)}`)).join('\n')).join('\n\n');
}

module.exports = { REGIONS, TYPES, DEALS, PRICES, INTENTS, TONES, AXES, AXIS_KO, VALUES, PRICE, priceOf, validTriple, TRIPLES, PAIRS, totals, canComplete, pairsOf, pkey,
  emptyLedger, loadLedgerFile, loadLedger, updateLedger, coverage, pickCombos, coverDays, buildConv, makeConvs, check, summarize, markdown, failText, regionNames, otherNames, fmtMan, plain, toneize, LEDGER_FILE, FU };
