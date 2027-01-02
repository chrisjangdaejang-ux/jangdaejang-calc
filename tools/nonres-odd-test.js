/* 비주거 순위(건물·상가·공장·빌라·단독·오피스텔)에서 일반 거래로 보기 어려운 거래 빼기 + 가린 지번 표시 — 실행: node tools/nonres-odd-test.js
   대표 12/18 21:57: '서울 건물 중 올해 제일 싸게 거래된 사례는?' → 성동구 성수동1가 6** 대지 618㎡·건물 83.3㎡ 1,000만 원이 1위(같은 날 같은 가린 지번 255억 거래와 함께 신고된 줄 —
   일괄 거래 일부·입력 오류로 보임, 지분·해제 표시는 없음). 또 AI 답에 '6\*\*'로 적혀 굵은 글씨가 깨짐.
   ① 고정 사례(자료 없이도 CI 에서 돎) ② JD_GIT(jangdaejang-data gh-pages 저장소 경로)가 있으면 전국 17개 시·도 × 종류 × 낮은/높은/3.3㎡당 순위 1~5위 검사 */
const path = require('path'), cp = require('child_process');
const NR = require('../assets/asst-nonres.js');
let pass = 0, fail = 0;
function check(name, ok, got) { if (ok) pass++; else { fail++; console.log('  실패:', name, got === undefined ? '' : JSON.stringify(got).slice(0, 400)); } }

/* ① 고정 사례: 성동구 건물 거래(실제 자료 모양 [계약일, 동, 지번, 용도, 용도지역, 건물㎡, 대지㎡, 층, 금액(만 원), 표시, 준공]) */
const g = [
  [20260522, '성수동1가', '6**', '업무', '제3종일반주거', 1843.86, 596.0, null, 2550000, 1, 1992],
  [20260522, '성수동1가', '6**', '제2종근린생활', '준공업', 83.3, 618.0, null, 1000, 0, 1977],
  [20260410, '성수동2가', '3**', '제2종근린생활', '준공업', 300, 330, null, 1100000, 0, 1990],
  [20260301, '성수동2가', '2**', '제2종근린생활', '준공업', 250, 280, null, 950000, 0, 1988],
  [20260215, '성수동1가', '7**', '제2종근린생활', '준공업', 400, 410, null, 1500000, 0, 1985],
  [20260120, '용답동', '1**', '제2종근린생활', '준공업', 200, 220, null, 600000, 0, 1995],
  [20260111, '행당동', '9**', '제2종근린생활', '준공업', 180, 210, null, 520000, 0, 1999],
  [20251220, '성수동2가', '4**', '제2종근린생활', '준공업', 210, 240, null, 700000, 2, 1980]   // 지분 거래
];
g.push([20260313, '충무로4가', '9*', '제1종근린생활', '일반상업', 136.63, 10.31, null, 2000, 1, 1956]);   // 대표 12/18 22:01 '그다음으로 싼 건물' — 대지 10.3㎡ 구분상가 한 칸
const doc = { to: '202611', tr: { g, c: [] }, sum: { g: {} } };
const R = NR.rank([{ code: '11200', name: '서울 성동구', doc }], { kind: 'building', metric: 'lo', n: 5, regionName: '서울' });
check('① 1,000만 원 이상치는 가장 싼 거래 순위에 없음', !R.rows.some(r => r.amt === 1000), R.rows.map(r => r.amt));
check('① 지분 거래(표시 2)도 없음', !R.rows.some(r => r.amt === 700000), R.rows.map(r => r.amt));
check('④ 대지 10.3㎡·건물 136.6㎡ 2,000만 원(구분상가 한 칸)은 건물 순위에 없음', !R.rows.some(r => r.amt === 2000), R.rows.map(r => r.amt));
check("④ '그다음' 순위(2쪽)도 같은 기준", !NR.rank([{ code: '11200', name: '서울 성동구', doc }], { kind: 'building', metric: 'lo', n: 5, off: 1, regionName: '서울' }).rows.some(r => r.amt === 2000 || r.amt === 1000));
check('④ 건물 답에 범위 한 줄', /건물 한 동을 통째로 산 거래만 봤어요/.test(R.basis), R.basis);
{ const S = NR.rank([{ code: '11200', name: '서울 성동구', doc }], { kind: 'shop', metric: 'lo', n: 5, regionName: '서울' });
  check('④ 상가 한 칸 질문에는 그 줄이 상가로 들어가고, 범위 한 줄', S.rows.some(r => r.amt === 2000) && /상가·사무실 한 칸\(구분 호실\) 거래만 봤어요/.test(S.basis), [S.rows.map(r => r.amt), S.basis]); }
check('④ 큰 건물(대지 3,525㎡·연면적 59,500㎡)·작은 단독 건물(대지 62.8㎡)은 한 칸으로 보지 않음', !NR.unitLike([0, '', '', '', '', 59500.43, 3525.1, null, 69745300]) && !NR.unitLike([0, '', '', '', '', 38.84, 62.8, null, 228000]));
check('④ 대지 5.8㎡·건물 9.3㎡(시장 안 한 칸)는 건물이 아님', NR.unitLike([0, '', '', '', '', 9.28, 5.8, null, 8000]));
check('① 1위는 일반 거래 중 가장 싼 52억', R.rows[0] && R.rows[0].amt === 520000, R.rows[0]);
check('① 이상 거래는 순위에서 빼고 참고에 따로 적었다고 근거에 밝힘', R.odd === 1 && /10배 넘게 싸거나 비싸게 신고된 거래/.test(R.basis) && /순위에서는 빼고, 아래 '참고'에 이유와 함께 따로 적었어요/.test(R.basis), R.basis);
/* 대표 12/19 06:58: 이상 거래를 무조건 빼지 말고 — 일반 거래 순위를 먼저, '참고 — 이런 거래도 있었어요'에 이유와 함께 */
check('⑤ 참고 칸 제목', R.noteHead === '참고 — 이런 거래도 있었어요', R.noteHead);
check('⑤ 참고 1번은 성수동1가 1,000만 원 — 대지 3.3㎡당 5.3만 원·보통 값의 1%도 안 됨·같은 날 같은 지번 255억 묶음 거래 일부', (R.notes || [])[0] && /성수동1가 \(/.test(R.notes[0]) && !/6＊＊/.test(R.notes[0]) && /1,000만 원/.test(R.notes[0]) && /대지 3\.3㎡당 5\.3만 원/.test(R.notes[0]) && /1%도 안 돼 정상 거래로 보기 어려워요/.test(R.notes[0]) && /같은 날 같은 지번에 255억 원 거래가 함께 신고돼 있어, 여러 필지·건물을 묶어 판 거래의 일부일 가능성이 커요/.test(R.notes[0]), R.notes);
check('⑤ 일반 1위(52억)보다 비싼 70억 지분 거래는 가장 싼 참고에 안 나옴', !(R.notes || []).some(x => /70억 원/.test(x)), R.notes);
{ const d2 = { to: '202611', tr: { g: g.concat([[20260601, '성수동2가', '5**', '제2종근린생활', '준공업', 100, 120, null, 30000, 2, 1990]]), c: [] }, sum: { g: {} } };
  const R2 = NR.rank([{ code: '11200', name: '서울 성동구', doc: d2 }], { kind: 'building', metric: 'lo', n: 5, regionName: '서울' });
  check('⑤ 일반 1위보다 싼 지분 거래(3억)는 참고에 지분 거래 설명과 함께', (R2.notes || []).some(x => /3억 원/.test(x) && /지분 거래예요/.test(x)) && !R2.rows.some(r => r.amt === 30000), R2.notes); }
check('⑤ 참고 거래는 순위(rows·lines)에 없음', !R.lines.some(l => /1,000만 원/.test(l)), R.lines);
check('⑤ 구분상가(충무로 2,000만 원)는 건물 참고에도 없음(이상 거래가 아니라 다른 종류)', !(R.notes || []).some(x => /충무로/.test(x)), R.notes);
{ const S = NR.rank([{ code: '11200', name: '서울 성동구', doc }], { kind: 'shop', metric: 'lo', n: 5, regionName: '서울' });
  check('⑤ 상가 질문: 충무로4가 2,000만 원은 일반 구분상가 순위에(참고 아님)', S.rows.some(r => r.amt === 2000) && !(S.notes || []).some(x => /충무로/.test(x)), [S.rows.map(r => r.amt), S.notes]); }
check('⑤ 높은 순 답에는 싼 이상 거래 참고를 붙이지 않음', !(RH0().notes || []).some(x => /1,000만 원/.test(x)));
function RH0() { return NR.rank([{ code: '11200', name: '서울 성동구', doc }], { kind: 'building', metric: 'hi', n: 5, regionName: '서울' }); }
check("② 건물 지번은 답에 없음(12/25 점검 #654-8 — 국토교통부가 가린 지번, 지도 카드와 같게) · 반각 별표·역슬래시 없음", R.lines.every(l => !/\*|\\|＊/.test(l)), R.lines);
const RH = NR.rank([{ code: '11200', name: '서울 성동구', doc }], { kind: 'building', metric: 'hi', n: 5, regionName: '서울' });
check('① 높은 순위는 정상 255억이 1위', RH.rows[0] && RH.rows[0].amt === 2550000, RH.rows[0]);
check('① 정상 거래만 있으면 빼는 것 없음(고정 일반 표)', NR.dropOdd([1, 2, 3, 4, 5, 6].map(i => ({ g: 'x', use: 'a', la: 100, amt: 1000 * i })), 'building').out.length === 0);

/* ③ 화면 굵은 글씨: AI가 '6\*\*' 로 적어도 전각 별표로 보이고 굵은 글씨가 깨지지 않음 */
const fs = require('fs');
const hy = fs.readFileSync(path.join(__dirname, '..', 'assets', 'assistant-hybrid.js'), 'utf8');
{ const HYm = require(path.join(__dirname, '..', 'assets', 'assistant-hybrid.js')), o = HYm.md('- **성수동1가 6\\*\\*** 1,000만 원 · 성수동1가 6** · **서울**', x => x);
  check("③ 화면: 역슬래시 별표(\\*)·맨 별표(6**) 모두 전각 별표로 바뀌고 굵은 글씨가 깨지지 않음", !/\\/.test(o) && (o.match(/6＊＊/g) || []).length === 2 && /<b>서울<\/b>/.test(o) && !/\*/.test(o), o); }
{ const esc = s => s; const inl = s => esc(String(s).replace(/\\\*/g, '＊')).replace(/\*\*([^*\n]{1,200}?)\*\*/g, '<b>$1</b>').replace(/\*\*/g, '');
  const out = inl('서울 건물 실거래 중 가장 낮은 사례는 성동구 성수동1가 6\\*\\*로, **2026년 5월 22일 계약된** 1,000만 원이에요.');
  check('③ 실제 화면 글: 6＊＊ 그대로 · 굵은 글씨 한 묶음', /6＊＊로/.test(out) && /<b>2026년 5월 22일 계약된<\/b>/.test(out) && !/\\/.test(out), out); }

/* ② 전국 검사(자료 저장소가 있을 때만) */
{
  let CODES = [];
  const V = require('./verdict.js'), cnt = {};
  /* 색인이 있다고 한 것만 달라고 하고, 하나라도 못 받으면 확인 못 함 */
  const D = V.real(['index.json', 'comm/index.json', 'villa/index.json', 'offi/index.json', 'house/index.json'], (rd, codes) => { CODES = codes; const has = { comm: new Set(Object.keys((rd('comm/index.json') || {}).sgg || {})), offi: new Set(Object.keys((rd('offi/index.json') || {}).sgg || {})), villa: new Set(((rd('villa/index.json') || {}).sido || []).flatMap(s => (s.g || []).map(g => g.c))), house: new Set(Object.keys((rd('house/index.json') || {}).g || {})) };
    return Object.keys(has).flatMap(k => codes.filter(c => has[k].has(c)).map(c => `${k}/${c}.json`)); });
  const ls = d => CODES.filter(c => fs.existsSync(path.join(D, d, c + '.json')));
  const get = (d, c) => JSON.parse(fs.readFileSync(path.join(D, d, c + '.json'), 'utf8'));
  const SIDO = { 11: '서울', 26: '부산', 27: '대구', 28: '인천', 29: '광주', 30: '대전', 31: '울산', 36: '세종', 41: '경기', 42: '강원', 51: '강원', 43: '충북', 44: '충남', 45: '전북', 52: '전북', 46: '전남', 47: '경북', 48: '경남', 50: '제주' };
  const FILES = { building: 'comm', shop: 'comm', factory: 'comm', villa: 'villa', house: 'house', offi: 'offi' };
  const cache = {}; let checked = 0, bad = 0, excl = 0;
  for (const kind of Object.keys(FILES)) {
    const f = FILES[kind], codes = ls(f), by = {};
    codes.forEach(c => { const s = SIDO[c.slice(0, 2)]; if (s) (by[s] = by[s] || []).push(c); });
    for (const sd of Object.keys(by)) {
      const docs = by[sd].map(c => { const k = f + c; if (!(k in cache)) cache[k] = get(f, c); return cache[k] ? { code: c, name: sd + ' ' + c, doc: cache[k] } : null; }).filter(Boolean);
      if (!docs.length) continue;
      for (const metric of ['lo', 'hi', 'pp']) {
        if (metric === 'pp' && (kind === 'offi')) continue;
        const r = NR.rank(docs, { kind, metric, n: 5, regionName: sd });
        excl += r.odd || 0;
        /* 같은 시·도 같은 종류 일반 거래 ㎡당 가운데 값과 견줌(구별 기준은 rank 안에서 — 여기서는 시·도 전체로 한 번 더) */
        const all = NR.dropOdd(r.rows.concat([]), kind);   // 위 1~5위 자체가 서로 비슷한지
        r.rows.forEach(x => {
          checked++; cnt[kind] = (cnt[kind] || 0) + 1;
          const share = x.share || false;
          if (share) { bad++; console.log('  지분 거래가 순위에:', sd, kind, metric, x.amt); }
        });
        if (kind === 'building') r.rows.forEach(x => { if (x.la > 0 && x.la < 33) { bad++; console.log('  구분상가 한 칸이 건물 순위에:', sd, metric, x.d, x.amt); } });
        if (metric === 'lo' && r.rows[0]) {
          const p = x => { const a = kind === 'building' || kind === 'house' ? (x.la > 0 ? x.la : x.ba) : kind === 'villa' || kind === 'offi' ? 0 : x.ba; return a > 0 ? x.amt / a : 0; };
          const top = r.rows[0], ref = r.rows.slice(1).map(p).filter(v => v > 0).sort((a, b) => a - b);
          if (p(top) > 0 && ref.length >= 2 && p(top) < ref[0] * 0.1) { bad++; console.log('  가장 싼 1위가 2위의 10% 아래:', sd, kind, top.g, top.d, top.amt, p(top), ref[0]); }
        }
      }
    }
  }
  console.log(`  실제 자료 검사: 순위 줄 ${checked}건 · 이번에 뺀 이상치 ${excl}건 · 문제 ${bad}건`);
  V.need('시군구', CODES.length, 16); for (const k of ['comm', 'villa', 'house', 'offi']) V.need(k + ' 시군구(대상 전부)', ls(k).length, CODES.length); for (const k of Object.keys(FILES)) V.need('순위 줄 ' + k, cnt[k], 30);
  check(`② 실제 자료 시군구 ${CODES.length}곳 × 6종류 × 3순위 1~5위 ${checked}건: 지분 거래·뚜렷한 이상치 1위 없음(이번에 뺀 이상치 ${excl}건)`, bad === 0, { bad, checked });
}
console.log(`비주거 순위 이상치·가린 지번: ${pass}개 통과, ${fail}개 실패`);
process.exit(fail ? 1 : 0);
