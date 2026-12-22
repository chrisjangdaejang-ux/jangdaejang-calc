/* 분양권 계산 공용 함수(assets/presale-core.js) 시험 — 실행: node tools/presale-core-test.js
   calc #419 · 대표 2026-12-20 19:23(분양가·거래가·웃돈·중도금 승계·잔금·인근 신축) · 19:32(2007년 이후 전체, 기본 최근·기간 선택)
   자료: tools/fixtures/presale/ — 2026-12-20 공개 자료(엔진 presale.py 출력·price/rent/xy 44200)에서 자른 실제 값(지번은 해시로 바꿈)
   ① 연도 파일 고르기(기본 최근 연도·기간 선택) ② 거래 줄 → 웃돈을 주택형 최고 분양가로 따로 다시 계산해 같은지
   ③ 납부 나누기: 공고문 비율 있으면 그 값, 없으면 10/60/30 가정 표시 · 지금 줄 돈 + 입주 때 돈 = 총 취득가
   ④ 인근 신축: 같은 구·준공 5년 이내·같은 전용대·최근 12개월·직거래 포함(대표 12/21) 중간값을 따로 계산해 같은지 ⑤ 미래가치·예측 글자 없음 */
'use strict';
const fs = require('fs'), path = require('path');
const P = require('../assets/presale-core.js');
let ok = 0, bad = 0;
function check(name, cond, got) { if (cond) { ok++; console.log('ok   ' + name); } else { bad++; console.log('FAIL ' + name + (got !== undefined ? '\n     got ' + JSON.stringify(got).slice(0, 400) : '')); } }
const FX = n => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/presale', n + '.json'), 'utf8'));
const med = a => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };

const ix = FX('silv-44200-index'), y26 = FX('silv-44200-2026');
const cx = P.findComplex(ix, '아산탕정자이 메트로시티 (A3BL)', '탕정면 호산리');
check('① 단지 찾기(표기만 다른 이름)', cx && cx.nm === '아산탕정자이 메트로시티(A3BL)', cx);
check('① 기간 없으면 최근 연도 파일 하나', JSON.stringify(P.yearsFor(ix, '', '', cx)) === '["2026"]', P.yearsFor(ix, '', '', cx));
const all = P.yearsFor(ix, '20070101', '20261231', null);
check('① 2007년부터 고르면 그 사이 연도 파일 전부(자르지 않음)', all[0] === '2007' && all[all.length - 1] === '2026' && all.length === 20, all);
check('① 기간 2024-07~2025-03 → 2024·2025', JSON.stringify(P.yearsFor(ix, '20240701', '20250331', null)) === '["2024","2025"]');
check('① 연도별 원자료 줄 = 공개 줄 + 금액 없는 줄(누락 0)', ix.years.every(y => y.raw === y.n + y.bad), ix.years);

const pj = ix.pj[cx.pj];
const rows = P.rowsOf(y26.rows, { id: cx.id, kind: 'b' });
check('② 해제 거래는 기본으로 뺌', rows.every(t => !t.cancel) && P.rowsOf(y26.rows, { id: cx.id, live: false }).length > rows.length);
let same = 0, withPm = 0;
for (const t of rows) {
  const cand = pj.ty.map((x, i) => ({ i, d: Math.abs(x[1] - t.area), top: x[5] })).filter(x => x.d <= 0.5).sort((a, b) => a.d - b.d || b.top - a.top)[0];
  const want = cand && t.ymd.slice(0, 6) >= pj.pb.slice(0, 6) ? t.amt - cand.top : null;
  if (want === t.pm) same++; if (t.pm != null) withPm++;
}
check(`② 웃돈 = 거래가 − 주택형 최고 분양가 — 따로 계산과 ${rows.length}건 모두 같음`, same === rows.length && withPm > 0, { same, n: rows.length });
const last = rows[0];
check('② 최근 거래(2026-12-15 84.9923㎡ 9층 57,467만 원 − 84B 55,900만 원 = 1,567만 원)', last.ymd === '20261215' && last.amt === 57467 && last.pm === 1567 && P.typeOf(pj, last.ty).ty === '084.9923B', last);
const S = P.summary(P.rowsOf(y26.rows, { id: cx.id, kind: 'b', area: 84.99 }));
const pms = rows.filter(t => Math.abs(t.area - 84.99) <= 0.5 && t.pm != null).map(t => t.pm);
check('② 요약 웃돈 중간값 = 따로 계산', S.pmMed === Math.round(med(pms)) && S.basis.includes('단정 아님'), [S.pmMed, med(pms)]);

const A = P.payPlan({ price: 55900, amt: 57467 });
check('③ 공고문 비율 없음 → 10/60/30·6회 가정 표시', A.assumed && A.deposit === 5590 && A.mid === 33540 && A.midEach === 5590 && A.balance === 16770 && /모집공고문/.test(A.notes[0]), A);
const B = P.payPlan({ price: 55900, amt: 57467, ratio: { dep: 10, mid: 60, bal: 30, midN: 6 }, paidN: 3, midCash: 0 });
check('③ 공고문 비율 입력 → 가정 아님 · 중도금 3회분 대출 승계 16,770 · 지금 줄 돈 = 계약금+웃돈 7,157', !B.assumed && B.loanTake === 16770 && B.midLeft === 16770 && B.cashNow === 5590 + 1567, B);
check('③ 지금 줄 돈 + 입주 때까지 돈 = 총 취득가(분양가+웃돈)', B.cashNow + B.atMoveIn === B.total && B.total === 57467, B);
const C = P.payPlan({ price: 50000, premium: -1000, ratio: { dep: 20, mid: 50, bal: 30, midN: 5 }, paidN: 2, midCash: 5000, opt: 1500 });
check('③ 마이너스 웃돈·현금 낸 중도금·옵션', C.premium === -1000 && C.cashNow === 10000 - 1000 + 5000 && C.loanTake === 5000 && C.total === 50500 && C.cashNow + C.atMoveIn === C.total - C.opt, C);
check('③ 비율 합이 100이 아니면 가정값으로', P.payPlan({ price: 1000, ratio: { dep: 10, mid: 50, bal: 30 } }).assumed === true);
check('③ 분양가 없으면 계산 안 함', P.payPlan({ amt: 50000 }).err === 'price');

const D = { price: FX('price-44200-band1'), rent: FX('rent-44200-band1'), xy: FX('xy-44200-band1') };
const N = P.nearNew(D, { code: '44200', area: 84.99, end: '20261130' });
// 따로 계산
const byOf = u => { const r = D.rent.units.find(x => x[0] === u[1] && x[1] === u[2] && x[2] === u[3] && x[3] === u[8]); return r && r[11] && r[11].by > 1900 ? r[11].by : null; };
const tr = []; let cnt = 0;
for (const u of D.price.units) { if (!(u[4] > 60 && u[4] <= 85)) continue; const by = byOf(u); if (!by || by < 2021) continue; const t = u[11].filter(t => t[0] >= 20251201 && t[0] <= 20261130);   /* 직거래 포함(대표 12/21) */ if (t.length) cnt++; t.forEach(x => tr.push(x)); }
check(`④ 인근 신축(같은 구·2021년 이후 준공·60~85㎡·2025-12-01~2026-11-30·직거래 포함): ${N.n}건·${N.list.length}단지 — 따로 계산과 같음`, N.n === tr.length && N.list.length === cnt && N.med === Math.round(med(tr.map(t => t[3]))) && N.n > 0, [N.n, tr.length, N.med, med(tr.map(t => t[3]))]);
check('④ 직거래 수 nx = 직접 센 수, 근거 문구 "직거래 포함"', N.nx === tr.filter(t => t[4] === 1).length && /직거래 포함/.test(N.basis) && !/직거래 제외/.test(N.basis), [N.nx, N.basis]);
check('④ 3.3㎡당은 전용 기준 중간값', N.ppa === Math.round(med(tr.map(t => t[3] / t[1] * 3.3058))) && /전용 기준/.test(N.basis), N.ppa);
check('④ 기간은 실제 날짜', N.win.from === '20251201' && N.win.to === '20261130', N.win);
const anyXy = Object.values(D.xy.xy)[0];
const N2 = P.nearNew(D, { area: 84.99, end: '20261130', center: anyXy, radius: 2000 });
check('④ 좌표가 있으면 직선 2km 안만', N2.scope === '직선 2km 안' && N2.list.every(x => x.dist <= 2000), N2.list.map(x => x.dist));
check('④ 전용 없으면 계산 안 함', P.nearNew(D, { code: '44200' }).err === 'area');

const src = fs.readFileSync(path.join(__dirname, '../assets/presale-core.js'), 'utf8');
check('⑤ 미래가치·예측·추천 글자 없음', !/미래\s*가치|점수|예측|전망|추천|상승\s*여력/.test(JSON.stringify([A, B, N, S]) + src.replace(/새 점수·예측 없음/g, '')));

console.log(`\n${ok}/${ok + bad} 통과`);
console.log(`[참고] 인근 신축 ${N.scope} ${N.band}: ${N.n}건 · 중간값 ${N.med}만 원 · 3.3㎡당 ${N.ppa}만 원 · 단지·평형 줄 ${N.list.length}개 · 준공 연도 모름 ${N.noBuilt}`);
process.exit(bad ? 1 : 0);
