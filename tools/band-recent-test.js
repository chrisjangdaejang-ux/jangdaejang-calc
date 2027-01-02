/* 기간 기준 하나(메인 12/26): 아파트 단지·평형 '최근 3개월' = 그 시·군·구 공개 자료의 마지막 계약일부터 거꾸로(단지별 마지막 계약일 아님) — 거래 목록과 같은 날짜·건수.
   지도 카드(map/index.html cardTrades)·내 집(mine render·homeCard)이 assets/price-sheet.js bandRecent 하나를 씀. 가짜 단지·동만 사용.
   실행: node tools/band-recent-test.js */
'use strict';
const fs = require('fs'), path = require('path');
globalThis.JDJ_TLIST = require('../assets/trade-list.js');
const P = require('../assets/price-sheet.js'), TL = globalThis.JDJ_TLIST;
let n = 0, fail = 0;
const check = (name, got, want) => { n++; const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) fail++; console.log((ok ? '✓ ' : '✗ ') + name + (ok ? '' : ` — 받은 값 ${JSON.stringify(got)}, 기대 ${JSON.stringify(want)}`)); };

// 구 시세 파일 단지 행(u[11] = 개별 거래 [계약일, 전용, 층, 금액, 유형, 0], 최신순) — 끝 달 2026-11
const uA = ['99999', '가나동', '가나아파트', '84㎡대', 84.5, 4, [], '', '1', 0, [], [[20261120, 84.5, 3, 120000, 0, 0], [20260922, 84.5, 5, 110000, 0, 0], [20260921, 84.5, 7, 100000, 0, 0], [20260101, 84.5, 7, 90000, 0, 0]]];
const uB = ['99999', '다라동', '다라아파트', '59㎡대', 59.9, 1, [], '', '2', 0, [], [[20261130, 59.9, 3, 80000, 0, 0]]];
P.PTO['99999'] = '202611';
// 이번 달(신고 중) — 구 마지막 계약일 12.21 (다른 단지 거래)
P.RECX['99999'] = { to: '202611', last: 20261221, u: { '다라동|2|다라아파트': [[20261221, 59.9, 3, 81000, 0, '59㎡대', 0]], '가나동|1|가나아파트': [[20261205, 84.5, 9, 130000, 0, '84㎡대', 0], [20261210, 84.5, 9, 999999, 0, '84㎡대', 1]] } };

check('구 마지막 계약일 = 이번 달 신고분 포함 가장 늦은 날(단지 것 아님)', P.sggLast('99999', [uA, uB]), '20261221');
const r = P.bandRecent(uA, 3, [uA, uB]);
check('최근 3개월 = 2026.09.22~12.21(거래 목록 periodFrom 과 같은 날)', [r.from, r.to], [TL.periodFrom('20261221', 3), '20261221']);
check('건수: 09.22·11.20·12.05 = 3건(09.21 빠짐, 해제 빠짐)', r.n, 3);
check('가운데값(금액)·평당(전용 3.3㎡당)', [r.med, r.ppy], [120000, Math.round(120000 / 84.5 * 3.3058)]);
check('날짜 글자', P.rangeTxt(r.from, r.to), '2026.09.22~12.21');
const r1 = P.bandRecent(uA, 12, [uA, uB]);
check('최근 1년 = 2025.12.22~2026.12.21 → 5건', [r1.from, r1.n], ['20251222', 5]);
delete P.RECX['99999'];
check('이번 달 자료가 없으면 시세 파일 개별 거래 중 가장 늦은 날(구 전체)', P.sggLast('99999', [uA, uB]), '20261130');

const map = fs.readFileSync(path.join(__dirname, '../map/index.html'), 'utf8'), mine = fs.readFileSync(path.join(__dirname, '../mine/index.html'), 'utf8');
check('지도 카드: 같은 함수(bandRecent · 구 파일 units)로 건수·날짜', /P\.bandRecent\(u, 3, g\.units \|\| \[\]\)/.test(map) && /최근 3개월\(\$\{P\.rangeTxt\(r3\.from, r3\.to\)\} 계약\)/.test(map) && !/s3\.recent3/.test(map), true);
check('내 집: 단지 화면·내 집 카드 모두 같은 함수', (mine.match(/P\.bandRecent\((u0|u0 \|\| u|x), (3|12), units\)/g) || []).length, 5);
check('내 집 맨 위 최근 시세 = 대표값(repRecent: 3개월 5건 미만이면 최근 1년 — 기간 공통 규칙, 월별 시세로 메우지 않음)', /const KS = rr \? \[`최근 시세 \(\$\{esc\(BN\(S\.band\)\)\}\)`, M\.won\(rr\.med\)/.test(mine) && /function repRecent\(u, units, r3\)\{ return u && P\.bandRep/.test(mine) && !/월별 시세\(\$\{ym3\(/.test(mine) && !/기준 월별 시세/.test(mine), true);
check('내 집 카드 큰 숫자·평형별 표·대출·지도 연결도 같은 대표값', /const pr = r3ok \? rr\.med/.test(mine) && /qq = repRecent\(x, units, q3\)/.test(mine) && /loanHref\(\{src:'mine', price: \(rr \? rr\.med : 0\)/.test(mine), true);
{ const PS = require('../assets/price-sheet.js'), save = PS.bandRecent;
  const fake = u => (uu, m) => m === 3 ? { n: u.n3, med: u.n3 ? 100 : 0, from: '20260924', to: '20261223' } : { n: u.n12, med: u.n12 ? 200 : 0, from: '20251224', to: '20261223' };
  const g = u => { const br = fake(u); const r = PS.bandRep.call(null, u, [], br(u, 3)) ; return r; };
  check('bandRep 공용(내 집·매물 확인·성적표): 함수 있음 · 내 집·매물 확인·성적표가 씀', [typeof PS.bandRep, /P\.bandRep\(u, units, r3\)/.test(mine), /P\.bandRep\(S\.row \|\| u, S\.units\)/.test(require('fs').readFileSync(require('path').join(__dirname, '../check/index.html'), 'utf8')), /v\.rep \|\|/.test(require('fs').readFileSync(require('path').join(__dirname, '../my/report/index.html'), 'utf8'))], ['function', true, true, true]);
  { const rp = require('fs').readFileSync(require('path').join(__dirname, '../my/report/index.html'), 'utf8');
  check('반례 12/28 A: 내 집 계산 근거·계산 방법 글도 대표값 이름(rr.lab — 1년이면 최근 1년), 3개월 고정 문구 없음', [/rr \? `최근 시세 = \$\{rr\.lab\}\(\$\{P\.rangeTxt\(rr\.from, rr\.to\)\} 계약/.test(mine), /r3 && r3\.n > 0 && r3\.med > 0 \? `최근 시세 = 최근 3개월/.test(mine), /3개월 거래가 5건보다 적으면 최근 1년 가운데값/.test(mine)], [true, false, true]);
  check('반례 12/28 B: 주간 성적표 순자산·기록·옆 칸 = 위 최근 시세(bandRep) 값 — 성적표 지난 주 가격을 그대로 쓰지 않음', [/c\.price = Object\.assign\(\{\}, c\.price \|\| \{\}, \{ v: Math\.round\(q\.med\)/.test(rp), /const same = fillSame\(it\);/.test(rp), /Promise\.resolve\(same\)[^\n]*recordNet\(c\)[^\n]*drawSide\(c, it\)/.test(rp), /it\._c = c; fillSame\(it\);\n  drawActs\(it\.p\);\n  if \(it\.mine && recordNet\(c\)\)/.test(rp)], [true, true, true, false]); }
check('bandRep 3개월 5건 → 3개월', (r => [r.lab, r.n])(PS.bandRep([], [], { n: 5, med: 100, from: 'a', to: 'b' })), ['최근 3개월', 5]); }
check('지도 카드 큰 숫자 = bandRecent 가운데값(3개월 5건 미만이면 1년) · 월별 시세는 작은 글씨', /\$\('r3B'\)\.textContent = M\.won\(rr\.med\)/.test(map) && /월별 시세\(\$\{atText\(sb\.dataset\.at, rr\.to\)\}\) \$\{sb\.dataset\.mp\}/.test(map) && /P\.bandRep\(u, g\.units/.test(map) && !/기준 월별 시세/.test(map), true);
/* 지도 말풍선: 엔진 pmap 평형 칸(engine #541 — [3개월 수, 1년 수, 3개월 평당 가운데, 3개월 금액 가운데])이 있으면 그 금액(카드·내 집·AI 와 같은 숫자), 없으면 월별 시세 */
{ globalThis.JDJ_MINE = require('../assets/mine-core.js'); globalThis.JDJ_MAPK = require('../assets/map-kinds.js');
  const C = require('../assets/map-core.js'), months = ['202609', '202610', '202611'];
  const s = { units: [], list: [], byKey: new Map() };
  const doc = { g: '99999', pr: { to: '20261221', f3: '20260922', f12: '20251222' }, d: [['가나동', '가나아파트', '1', 127, 37.5, [['84㎡대', 84.5, 4, [0, 0, 9000], 1, 2, 1, 9000, [[20261120, 84.5, 120000]]]], { '84㎡대': [3, 5, 4695, 120000] }]] };
  C.mergeGu(s, doc, 's00', 36);
  const b = C.bandInfo(s.list[0].bands[0], months);
  check('말풍선 값 = 엔진 3개월 금액 가운데값 · 월별 시세는 따로(mprice)', [b.price, b.q3 && b.q3.n, b.mprice > 0], [120000, 3, true]);
  const s2 = { units: [], list: [], byKey: new Map() }, d2 = JSON.parse(JSON.stringify(doc)); delete d2.pr;
  C.mergeGu(s2, d2, 's00', 36);
  check('엔진 pr 이 없으면 예전 월별 시세 그대로', [C.bandInfo(s2.list[0].bands[0], months).q3 || null, C.bandInfo(s2.list[0].bands[0], months).price === C.bandInfo(s2.list[0].bands[0], months).mprice], [null, false]);
}
/* 전세가율 하나(대표 원칙 12/26): 매매·전세 같은 3개월·같은 평형 가운데값(모자라면 1년) — 지도 카드·내 집·내 비서가 jrCalc/jrRecent 하나 */
{ P.RECX['88888'] = { to: '202611', last: 20261221, u: {} }; P.PTO['88888'] = '202611';
  const uS = ['88888', '마바동', '마바아파트', '84㎡대', 84.5, 4, [], '', '7', 0, [], [[20261201, 84.5, 3, 100000, 0, 0], [20261101, 84.5, 3, 110000, 0, 0], [20261001, 84.5, 3, 90000, 0, 0], [20260301, 84.5, 3, 80000, 0, 0]]];
  const J = [[20261210, 84.5, 2, 60000, 0, 0], [20261120, 84.5, 2, 50000, 0, 0], [20261020, 84.5, 2, 55000, 0, 0], [20261015, 84.5, 2, 30000, 100, 0], [20260401, 84.5, 2, 40000, 0, 0]];
  const v = P.jrCalc(uS, [uS], J);
  /* 2027-01-02: 계산은 rep-core gapOf 하나 — 대표값과 같은 5건 규칙, 신규 전세만. 3건뿐이면 둘 다 1년(참고) */
  check('3개월 5건이 안 되면 매매·신규 전세 모두 1년(참고)', [v.months, v.ns, v.sale, v.nj, v.jeonse, Math.round(v.r * 100), v.from, v.to, v.few, v.gap], [12, 4, 95000, 4, 52500, 55, '20251222', '20261221', true, 42500]);
  const uM = uS.slice(); uM[11] = [[20261210, 84.5, 3, 100000], [20261205, 84.5, 3, 102000]].concat(uS[11]); const J5 = J.concat([[20261201, 84.5, 2, 57000, 0, 0], [20261202, 84.5, 2, 58000, 0, 0], [20261204, 84.5, 2, 90000, 0, 2], [20261203, 84.5, 2, 20000, 0, 1]]), v5 = P.jrCalc(uM, [uM], J5);
  check('둘 다 5건이면 3개월 · 갱신 전세(2억)와 구분이 안 적힌 계약(9억)은 뺌', [v5.months, v5.ns, v5.sale, v5.nj, v5.jeonse, v5.few], [3, 5, 100000, 5, 57000, false]);
  check('3개월 매매 값 = 대표값(bandRep)', v5.sale, P.bandRep(uM, [uM]).med);
  check('둘 다 1년에도 없으면 계산 안 함', P.jrCalc(uS, [uS], []), null);
check('근거 한 줄', P.jrSay(v5), '최근 3개월(2026.09.22~12.21 계약) 신규 전세 가운데값 ' + require('../assets/mine-core.js').won(57000) + '(5건) ÷ 매매 가운데값 ' + require('../assets/mine-core.js').won(100000) + '(5건)');
  const at = fs.readFileSync(path.join(__dirname, '../assets/assistant-tools.js'), 'utf8');
  check('지도 카드·내 집·내 비서가 같은 함수', /P\.gapRecent\(u, units \|\| \[\]\)/.test(map) && /P\.gapRecent\(u0, units\)/.test(mine) && /PS\.gapCalc\(pu, punits/.test(at) && /jeonseOf\(dj, u\[3\], \{ price: sm\.price, at: sm\.at, lastOnly \}, E, u, units\)/.test(at), true);
}
{ const wt = fs.readFileSync(path.join(__dirname, '../my/watch/index.html'), 'utf8'), rp = fs.readFileSync(path.join(__dirname, '../my/report/index.html'), 'utf8');
  check('관심 목록·성적표도 같은 함수(unitStats → bandRecent·jrCalc) · 필요한 스크립트', /P\.unitStats\(p\)/.test(wt) && /price-sheet\.js\?v=\d+/.test(wt) && /mine-core\.js\?v=\d+/.test(wt) && /P\.unitStats\(it\.p\)/.test(rp) && /price-sheet\.js\?v=\d+/.test(rp) && /trade-list\.js\?v=\d+/.test(rp), true); }
check('내 비서: \'전세가율\' 질문에 매매 첫 줄(siseLead)을 앞에 붙이지 않음', /SISE_Q\.test\(String\(t \|\| ''\)\.replace\(\/전세\\s\*가율\/g, ''\)\)/.test(fs.readFileSync(path.join(__dirname, '../assets/assistant-hybrid.js'), 'utf8')), true);
/* 매물 가격 확인(아파트)·내 비서 price_check: 비교 기간 = 시·군·구 마지막 계약일부터(trade-list periodFrom 과 같은 날) · 이번 달 신고분 포함 */
{ const CK = require('../assets/check-core.js');
  check('check-core periodFromD = 화면 periodFrom', ['20261221', '20261231', '20260228'].every(d => [3, 6, 12].every(m => CK.periodFromD(d, m) === TL.periodFrom(d, m))), true);
  check('계약일 8자리 표시', [CK.ymLabel('20261221'), CK.ymLabel('202611')], ['2026.12.21', '2026.11']);
  const row = ['77777', '사동', '사아파트', '84㎡대', 84.5, 6, [0, 0, 9000], '0', '3', 0, [], [[20261120, 84.5, 3, 100000, 0, 0], [20260701, 84.5, 3, 95000, 0, 0], [20260622, 84.5, 3, 94000, 0, 0], [20260621, 84.5, 3, 10, 0, 0], [20260101, 84.5, 3, 90000, 0, 0]]];
  const add = x => Object.assign(x.slice(), { 11: [[20261210, 84.5, 9, 110000, 0, 0]].concat(x[11]) });
  const X = CK.aptEval({ M: require('../assets/mine-core.js'), bands: [row], units: [row], band: '84㎡대', area: 84.5, shownArea: 84.5, months: ['202609', '202610', '202611'], to: '202611', toD: '20261221', withRecent: add, price: 100000, kind: 'sale' });
  check('aptEval: 6개월 = 2026.06.22~12.21(이번 달 12.10 포함, 06.21 빠짐) · 날짜 표시', [X.r.from, X.r.to, X.r.n, X.r.dated, X.latest.d], ['20260622', '20261221', 4, true, '20261210']);
  const ck = fs.readFileSync(path.join(__dirname, '../check/index.html'), 'utf8'), tc = fs.readFileSync(path.join(__dirname, '../assets/asst-tool-check.js'), 'utf8');
  check('매물 가격 확인·price_check 가 같은 기준값을 넘김(toD·withRecent) · 전세가율 jrRecent · 최근 시세 bandRep(기간 공통 규칙)', /toD: P\.sggLast \? P\.sggLast\(d\.code, S\.units\) : '', withRecent: P\.withRecent/.test(ck) && /P\.jrRecent\(row, S\.units\)/.test(ck) && /P\.bandRep\(S\.row \|\| u, S\.units\)/.test(ck) && /toD, withRecent: PS && PS\.withRecent/.test(tc), true);
}
check('성적표 최근 실거래 = 최신 자료(unitStats last — 시세 파일 거래 + 이번 달 신고분)', /te\.innerHTML = `<h3>최근 실거래/.test(fs.readFileSync(path.join(__dirname, '../my/report/index.html'), 'utf8')) && /const last = L\.slice\(0, 8\)/.test(fs.readFileSync(path.join(__dirname, '../assets/price-sheet.js'), 'utf8')), true);
{ const mp = fs.readFileSync(path.join(__dirname, '../map/index.html'), 'utf8'), mn = fs.readFileSync(path.join(__dirname, '../mine/index.html'), 'utf8');
  check('지도 아파트 카드 재건축 안내 = 내 집과 같은 함수(JDJ_REDEV_NOTE.match·html)', /redev-note\.js\?v=\d+/.test(mp) && /N\.match\(\{ code: d\.code, dong: d\.dong, apt: d\.apt, jibun: d\.jibun \}, Z\.z \|\| \[\], X && X\.xy\)/.test(mp) && /id="redevNote"/.test(mp), true);
  check('내 집 1년 범위 = 실거래(bandRecent 12개월 lo~hi) — 월별 시세 범위 문구 없음', /P\.bandRecent\(u0, 12, units\)/.test(mn) && !/월별 시세 범위/.test(mn), true);
  const r = P.bandRecent(['99999', '가나동', '가나아파트', '84㎡대', 84.5, 4, [], '', '1', 0, [], [[20261120, 84.5, 3, 120000, 0, 0], [20260922, 84.5, 5, 110000, 0, 0]]], 3, []);
  check('bandRecent 최저·최고가', r && [r.lo, r.hi], [110000, 120000]); }
check('지도 통계 층 요약: 사이트 사본을 먼저(공개 data 404 요청 막기)', /MLF\(JB\.SITE \+ 'assets\/map-layers\.json'\)\)\.then\(x => x && x\.g \? Object\.assign\(x, \{ copy: true \}\) : Promise\.resolve\(MLF\(JB\.DATA/.test(fs.readFileSync(path.join(__dirname, '../assets/map-stats.js'), 'utf8')), true);
{ const mp = fs.readFileSync(path.join(__dirname, '../map/index.html'), 'utf8');
  const m = /const rentAt = (\(at, lastD\) => \{[\s\S]*?기준`\); \});/.exec(mp), m2 = /const ym3Span = (\(at, lastD\) => \{[\s\S]*?계약`; \});/.exec(mp);
  const ym3Span = m2 ? eval(m2[1]) : null;
  const ymdK = d => { const t = String(d || ''); return /^\d{8}$/.test(t) ? `${t.slice(0, 4)}.${t.slice(4, 6)}.${t.slice(6, 8)}` : ''; }, ymL = ym => `${String(ym).slice(0, 4)}.${String(ym).slice(4, 6)}`;
  const rentAt = m ? eval(m[1]) : null;
  check('전월세 기준 표기: 마지막 계약일이 시세 달까지 3개월 안이면 날짜, 아니면·모르면 그 달 값의 실제 범위(달 표기 없음, 12/26)', rentAt && [rentAt('202612', 20261223), rentAt('202612', 20261123), rentAt('202612', 20260930), rentAt('202612', ''), rentAt('202602', '')], ['2026.12.23 계약분까지', '2026.11.23 계약분까지', '2026.10.01~12.31 계약', '2026.10.01~12.31 계약', '2025.12.01~2026.02.28 계약']);
  check('단독·빌라 동 카드가 마지막 계약일을 넘김', /rentDd\(rj, rj \? `계약면적 \$\{rj\.band\} 최근 3개월 가운데값` : '', LJ, LW\)/.test(mp) && /rentAt\(it\.j\.at, it\.last && it\.last\.j && it\.last\.j\.d\)/.test(mp), true); }
{ const K2 = require('../assets/map-kinds.js'), mt = { m0: '202612', to: '202612' };
  const a = K2.rentOf(['84㎡대', 84.5, 3, 2, [0, 50000], [0, 1000], [0, 100], [20261223, 20261221]], mt, '가나동', '가나', '1'), b = K2.rentOf(['84㎡대', 84.5, 3, 2, [0, 50000], [0, 1000], [0, 100]], mt, '가나동', '가나', '1');
  check('아파트·오피스텔 전월세 평형 줄: 엔진 8번째 칸(마지막 계약일) 읽기 · 없으면 0(예전 표기)', [a.lastJ, a.lastW, b.lastJ, b.lastW], [20261223, 20261221, 0, 0]);
  check('카드 rentDd 가 평형 줄의 마지막 계약일을 씀', /lastJ = lastJ \|\| r\.lastJ; lastW = lastW \|\| r\.lastW;/.test(fs.readFileSync(path.join(__dirname, '../map/index.html'), 'utf8')), true); }
console.log(`band-recent: ${n - fail}/${n} 통과`);
process.exit(fail ? 1 : 0);
