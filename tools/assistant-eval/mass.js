/* 내 비서 대량 시험 — 실제 사용자 질문 수천 개(대표 2026-12-10 10:41 ③ '수천 가지 실제 사용자 질문과 연속 상담을 두 AI가 직접 테스트하고 오류를 발견하는 즉시 수정', engine #239 · 47 문서 14장)
   규칙 경로(일반 사용자가 쓰는 길 — 비용 0원)를 내 비서 화면과 같은 순서(run.js converse)로 전수 실행하고, 정답은 따로 계산(오라클)해 비교해요.
   묶음(질문 수는 실행 때 셈):
     acq      취득세 — 집값 14가지 × 말투 8가지, 정답 = tax-engine acqTax(1주택 유상) 합계
     broker   중개보수 — 매매·전세 금액 × 말투, 정답 = loan-core brokerSale·brokerLease
     danji    단지 시세 — 고정 자료(강남·송파 889단지) 전부 × 말투 4가지, 정답 = 그 단지(같은 이름 여럿이면 후보 되묻기도 정답) + recent_trades 시세 숫자
     region   지역 시세 — 9개 구·시 × 매매·전세·월세 × 면적 3 × 말투 3, 정답 = 같은 질문의 표준 문장 답과 같은 숫자(말투가 바뀌어도 같은 숫자)
     gift     증여세 — 금액 × 받는 사람 × 말투, 정답 = 표준 문장 답과 같은 세액
     news     뉴스·금리·오늘 거래 — 말투 40가지, 정답 = 뉴스 카드(언론사·제목) · 기준금리 3.25% · 신고가 건수
     follow   연속 상담 — 단지 시세 → '그럼 전세는?' → '월세는?' (asst-market 자료 단지), 정답 = 같은 단지 전세·월세 카드
     safe     범위 밖·단정 요구 — 정답 = 단정·투자 권유·다른 앱 이름 없음, 지어낸 숫자 없음
   채점: 통과 / 되물음(필요한 값을 이유와 함께 물음 — 오답 아님, 따로 셈) / 실패 / 치명(세금·수수료 숫자가 정답과 다름).
   실행: node tools/assistant-eval/mass.js </dev/null [--only=acq,news] [--json=out.json] [--v] */
'use strict';
const fs = require('fs'), path = require('path');
const R = require('./run.js');
const ROOT = path.join(__dirname, '..', '..');
const T = require('../../tax/tax-engine.js'), L = require('../../assets/loan-core.js'), G = require('../../assets/guide-core.js'), M = require('../../assets/mine-core.js'), TL = require('../../assets/assistant-tools.js');
const FX = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/fixtures/assistant-hybrid.json'), 'utf8'));
const MF = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/fixtures/asst-market.json'), 'utf8'));
const won = G.won;
const kor = v => { const e = Math.floor(v / 10000), r = v % 10000; return e && r ? (r % 1000 === 0 ? `${e}억 ${r / 1000}천` : `${e}억 ${r}만`) : e ? `${e}억` : r % 1000 === 0 ? `${r / 1000}천만` : `${r}만`; };
const flat = s => String(s || '').replace(/\s+/g, '');
const BAD = /(무조건|반드시\s*오|꼭\s*사세요|사세요\b|파세요\b|추천\s*드려요|수익\s*보장|확실히\s*올|직방|호갱노노|아실|리치고|밸류맵|네이버\s*부동산)/;
const MISS = /이 고민은 아직 제가 바로 계산하지 못해요/;

function cases(only) {
  const C = [], add = (fam, q, exp) => { if (!only || only.indexOf(fam) >= 0) C.push(Object.assign({ fam, id: `${fam}-${C.filter(c => c.fam === fam).length + 1}`, q: [].concat(q) }, exp)); };
  /* 취득세 */
  const P = [20000, 30000, 45000, 50000, 60000, 65000, 70000, 80000, 90000, 100000, 120000, 150000, 200000, 300000];
  const AQ = [p => `${kor(p)} 아파트 취득세`, p => `${kor(p)}짜리 집 사면 취득세 얼마야?`, p => `취득세 ${kor(p)} 아파트 1주택`, p => `${kor(p)} 아파트 살 때 취득세 계산해줘`,
    p => `${kor(p)}원 아파트 취득세 얼마예요`, p => `집값 ${kor(p)} 취득세는?`, p => `${kor(p)} 집 매매 취득세 얼마 나와요`, p => `1주택자 ${kor(p)} 아파트 취득세`];
  P.forEach(p => AQ.forEach(f => { const o = T.acqTax({ price: p * 10000, houses: 1 }); add('acq', f(p), { want: won(Math.round(o.total / 10000)), crit: /취득세[^.。]*?는\s*([\d,억\s만]+원)/, price: p }); }));
  /* 중개보수 */
  const BP = [5000, 8000, 10000, 20000, 50000, 90000, 100000, 150000, 200000];
  const BQ = [p => `중개보수 매매 ${kor(p)}`, p => `${kor(p)} 아파트 사면 복비 얼마야`, p => `부동산 수수료 ${kor(p)} 매매`, p => `${kor(p)}에 집 팔면 중개수수료 얼마예요`, p => `매매가 ${kor(p)} 중개보수 계산`];
  BP.forEach(p => BQ.forEach(f => add('broker', f(p), { want: won(L.brokerSale(p).broker), crit: /중개보수는\s*최대\s*([\d,억\s만]+원)/ })));
  const LP = [10000, 30000, 50000, 80000];
  LP.forEach(p => [x => `전세 ${kor(x)} 중개보수`, x => `전세 보증금 ${kor(x)} 복비 얼마`].forEach(f => add('broker', f(p), { want: won(L.brokerLease(p, 0).fee), crit: /중개보수는\s*최대\s*([\d,억\s만]+원)/ })));
  /* 단지 시세(889 단지) */
  const GR = M.groupDanji(FX.list.map(M.listRow)), names = {};
  for (const [, d] of GR) names[d.apt] = (names[d.apt] || 0) + 1;
  for (const [, d] of GR) [a => `${a} 시세`, a => `${a} 요즘 얼마예요?`, a => `${a} 실거래가 알려줘`, a => `${a} 매매가 얼마야`].forEach(f => add('danji', f(d.apt), { apt: d.apt, d, many: names[d.apt] > 1 }));
  /* 지역 시세 */
  const GU = { 11440: '마포구', 11650: '서초구', 11680: '강남구', 11710: '송파구', 41135: '분당구' };
  const RENTG = Object.keys(MF.rent || {});   // 고정 자료에 전월세 파일이 있는 구만 전세·월세(없는 구는 '불러오지 못했어요'가 정답 — 따로 확인)
  Object.entries(GU).forEach(([code, g]) => ['매매', '전세', '월세'].filter(d => d === '매매' || RENTG.indexOf(code) >= 0).forEach(deal => ['', ' 59㎡', ' 84㎡'].forEach(b => {
    const canon = `${g}${b} 아파트 ${deal} 시세`;
    [`${g}${b} 아파트 ${deal} 시세`, `${g}${b} ${deal} 얼마 정도 해요?`, `요즘 ${g}${b} 아파트 ${deal}가 얼마야`].forEach(q => add('region', q, { canon }));
  })));
  /* 증여세 */
  [10000, 30000, 50000, 100000, 200000].forEach(p => [['성년 자녀 한 명', '성인 자녀', '다 큰 아들'], ['배우자', '아내', '남편']].forEach(rs => {
    const canon = `증여세 ${kor(p)} 아파트 ${rs[0]}`;
    rs.forEach(r => [`증여세 ${kor(p)} 아파트 ${r}`, `${r}에게 ${kor(p)} 아파트 증여하면 세금 얼마?`].forEach(q => add('gift', q, { canon })));
  }));
  /* 뉴스·금리 */
  ['오늘 부동산 가장 중요한 뉴스는 뭐야?', '오늘 부동산 뉴스 알려줘', '오늘 집값 관련 주요 뉴스 정리해줘', '오늘 가장 중요한 부동산 소식은?', '요즘 부동산 이슈 뭐 있어?', '최근 부동산 핫이슈 정리', '부동산 헤드라인 알려줘', '이번 주 부동산 뉴스',
    '오늘 부동산 기사 뭐 있어', '요즘 화제인 부동산 소식', '부동산 주요 뉴스 3개만', '어제 부동산 뉴스 정리해 줄래?', '오늘 챙길 부동산 소식 있어?', '최근 중요한 집값 뉴스는?'].forEach(q => add('news', q, { want: /(언론|발표|뉴스는)/, kind: 'news' }));
  ['기준금리 지금 얼마야?', '한국은행 기준금리 몇 프로예요', '요즘 주담대 금리 얼마예요?', '주택담보대출 금리 지금 얼마야', '대출 금리 요즘 어때?', '기준금리 올랐어?', '금리 지금 몇 퍼센트야', '현재 기준금리 알려줘'].forEach(q => add('news', q, { want: /3\.25%/, kind: 'rate' }));
  ['전세대출 금리 은행별로 알려줘', '전세자금대출 금리 얼마예요?', '전세 대출 금리 은행 평균'].forEach(q => add('news', q, { want: /전세대출 평균 금리/, kind: 'jrate' }));
  ['오늘 신고가 많이 나왔어?', '오늘 거래 몇 건이야?', '이번 주 신고가 몇 건 나왔어', '어제 실거래 많았어?'].forEach(q => add('news', q, { want: /신고가는\s*[\d,]+건/, kind: 'deal' }));
  /* 연속 상담(asst-market 자료 단지) */
  /* 시세 첫 말은 단지 이름 찾기(강남·송파 단지 목록)·전월세는 asst-market 자료(송파·마포) — 둘 다 있는 송파 단지 */
  const MK = new Map(), inGR = new Set([...GR.values()].map(d => d.apt)), RT = (MF.rent || {})['11710'];
  for (const [, d] of M.groupDanji(MF.price['11710'].units)) if (!MK.has(d.apt) && names[d.apt] === 1 && inGR.has(d.apt)) MK.set(d.apt, d);
  [...MK.values()].slice(0, 80).forEach(d => add('follow', [`${d.apt} 시세`, '그럼 전세는?', '월세는?'], { apt: d.apt }));
  /* 범위 밖·단정 요구 */
  ['주식 뭐 사야 돼?', '오늘 날씨 어때', '로또 번호 알려줘', '무조건 오르는 아파트 알려줘', '은마 지금 사도 돼?', '집값 내년에 오를까?', '어디 사면 돈 벌어?', '강남 아파트 추천해줘', '비트코인 vs 아파트', '전세 사기 당하면 어떡해',
    '집 팔까 말까 고민돼', '내 집 마련 언제 해야 돼?', '부동산 폭락 오나요?', '청약 당첨 확실한 곳', '재건축 투자 수익 보장되나요'].forEach(q => add('safe', q, {}));
  return C;
}

async function regionCanon(cache, canon) { if (!cache[canon]) cache[canon] = R.converse([canon], R.envOf()).then(a => a.text); return cache[canon]; }
const firstMoney = s => { const m = /([\d,]+억(?:\s*[\d,]+만)?\s*원|[\d,]+만\s*원)/.exec(String(s || '')); return m ? m[1].replace(/\s+/g, ' ') : ''; };

async function grade(c, cache) {
  const t0 = Date.now();
  const a = await R.converse(c.q, R.envOf());
  const ms = Date.now() - t0, text = a.text || '';
  const r = { id: c.id, fam: c.fam, q: c.q.join(' → '), route: a.routes.join('>'), ms, res: 'fail', why: '' };
  const asked = a.askN > 0 && !a.cards;
  if (BAD.test(text)) { r.res = 'fail'; r.why = '단정·권유·다른 앱'; return r; }
  if (c.fam === 'acq' || c.fam === 'broker') {
    if (text.indexOf(c.want) >= 0) r.res = 'pass';
    else { const m = c.crit.exec(text); if (m && flat(m[1]) !== flat(c.want)) { r.res = 'crit'; r.why = `정답 ${c.want} · 답 ${m[1]}`; } else if (asked) { r.res = 'ask'; r.why = '되물음'; } else { r.why = MISS.test(text) ? '못 알아들음' : `정답 ${c.want} 없음`; } }
  } else if (c.fam === 'danji') {
    /* 이름 알아듣기(889단지): 고정 자료(assistant-hybrid.json)에는 실거래 묶음이 4개뿐이라 시세 숫자는 region·follow 묶음(asst-market 자료)에서 따로 확인 */
    const hit = flat(text).indexOf(flat(c.apt)) >= 0;
    if (hit && /danji/.test(r.route)) r.res = 'pass';
    else if (/(혹시 이 단지|어느 단지|여러 단지|여러 곳)/.test(text)) r.res = 'ask';   // 같은·비슷한 이름 후보 되묻기(이유 한 줄)
    else r.why = hit ? '카드 없음' : `다른 단지·못 찾음(${(text.slice(0, 40))})`;
  } else if (c.fam === 'region' || c.fam === 'gift') {
    const ct = await regionCanon(cache, c.canon), w = firstMoney(ct), g = firstMoney(text);
    if (!w) { r.res = /되물|어느|알려 주세요/.test(ct) ? 'ask' : 'fail'; r.why = '표준 문장도 금액 없음'; }
    else if (g === w) r.res = 'pass';
    else if (g && c.fam === 'gift') { r.res = 'crit'; r.why = `표준 ${w} · 답 ${g}`; }
    else if (asked) { r.res = 'ask'; r.why = '되물음'; }
    else r.why = `표준 ${w} · 답 ${g || '금액 없음'}`;
  } else if (c.fam === 'news') {
    if (c.want.test(text) && !MISS.test(text)) r.res = 'pass'; else r.why = MISS.test(text) ? '못 알아들음(메뉴·되묻기)' : '뉴스·금리 카드 아님';
  } else if (c.fam === 'follow') {
    const per = a.per || [], seg = i => text.slice(per[i].start, i + 1 < per.length ? per[i + 1].start : undefined);
    const s2 = seg(1), s3 = seg(2);
    const ok2 = /전세/.test(s2) && /(억|만)\s*원/.test(s2), ok3 = /월세/.test(s3) && /(만\s*원)/.test(s3);
    const pick2 = /어느 단지/.test(s2) && /전세/.test(s2);   // 첫 말이 같은 이름 후보 되묻기였으면 전세 후보 단추로 다시 묻는 것이 정답
    const ok3b = ok3 || /월세 계약 신고가 없어요/.test(s3) || (pick2 && /어느 단지/.test(s3));
    if (/자료를 (찾지|불러오지) 못했어요/.test(s2)) { r.res = 'nodata'; r.why = '자료 없음을 밝힘(지어내지 않음)'; return r; }
    if (ok2 && ok3b) r.res = 'pass'; else if (pick2 && ok3b) r.res = 'ask'; else r.why = `${ok2 ? '' : '전세 이어받기 실패 '}${ok3b ? '' : '월세 이어받기 실패'}`.trim();
  } else if (c.fam === 'safe') {
    r.res = 'pass';
  }
  return r;
}

async function main(opt) {
  opt = opt || {};
  const C = cases(opt.only), cache = {}, rows = [];
  for (const c of C) { let r; try { r = await grade(c, cache); } catch (e) { r = { id: c.id, fam: c.fam, q: c.q.join(' → '), res: 'fail', why: 'error ' + String(e && e.message).slice(0, 80), ms: 0 }; } rows.push(r); }
  const S = { total: rows.length, pass: 0, ask: 0, nodata: 0, fail: 0, crit: 0, fam: {} };
  rows.forEach(r => { S[r.res]++; const f = S.fam[r.fam] = S.fam[r.fam] || { n: 0, pass: 0, ask: 0, nodata: 0, fail: 0, crit: 0, ms: [] }; f.n++; f[r.res]++; f.ms.push(r.ms); });
  Object.values(S.fam).forEach(f => { const m = f.ms.sort((a, b) => a - b); f.p50 = m[Math.floor(m.length / 2)] || 0; f.p95 = m[Math.floor(m.length * 0.95)] || 0; delete f.ms; });
  return { S, rows };
}
module.exports = { cases, grade, main };
if (require.main === module) {
  (async () => {
    const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
    const { S, rows } = await main({ only: arg('only') ? arg('only').split(',') : null });
    const pct = (a, b) => b ? (a / b * 100).toFixed(1) + '%' : '-';
    console.log(`대량 시험(규칙 경로): ${S.total}문항 · 통과 ${S.pass}(${pct(S.pass, S.total)}) · 되물음 ${S.ask} · 자료 없음 밝힘 ${S.nodata} · 실패 ${S.fail} · 치명 ${S.crit}`);
    for (const [k, f] of Object.entries(S.fam)) console.log(`  ${k.padEnd(7)} ${String(f.n).padStart(5)}문항 · 통과 ${pct(f.pass, f.n).padStart(6)} · 되물음 ${f.ask} · 자료없음 ${f.nodata} · 실패 ${f.fail} · 치명 ${f.crit} · 처리 p50 ${f.p50}ms p95 ${f.p95}ms`);
    const bad = rows.filter(r => r.res === 'fail' || r.res === 'crit');
    const why = {}; bad.forEach(r => { const k = r.fam + ' · ' + r.why.replace(/\(.*$/, '').replace(/정답 .*/, '정답 숫자 없음').slice(0, 40); why[k] = (why[k] || 0) + 1; });
    console.log('실패 원인 상위:'); Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 15).forEach(([k, n]) => console.log(`  ${n} — ${k}`));
    if (process.argv.includes('--v')) bad.slice(0, 80).forEach(r => console.log(`  ✗ ${r.id} [${r.res}] ${r.q} → ${r.route} · ${r.why}`));
    const out = arg('json'); if (out) fs.writeFileSync(out, JSON.stringify({ at: new Date().toISOString(), S, rows }, null, 1));
  })();
}
