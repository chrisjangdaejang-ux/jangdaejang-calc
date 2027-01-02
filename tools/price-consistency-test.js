/* 같은 단지·평형 '최근 시세'가 지도 카드와 내 집 시세에서 같은지 — 실행: node tools/price-consistency-test.js [자료 폴더(선택, 예: /tmp/dchk/data)]
   원인 기록(2026-11-25): 헬리오시티 84㎡대가 지도 29억 2,200만 / 내 집 시세 29억으로 달랐던 것은 두 화면 계산 규칙 차이가 아니라,
   화면 점검 서버(tools/e2e/server.js)가 공개 데이터를 파일마다 처음 받은 때의 판으로 계속 써서 지도용 s00.json(평당 11,363만, 11월 16일 판)과
   내 집 시세용 price/11710.json(평당 11,280만, 뒤 판)이 섞였기 때문. 두 화면 모두 '최근 3개월 실거래 평당가 중간값 × 대표 전용 ÷ 3.3058, 100만 원 반올림'.
   ① 규칙: 지도(map-core bandInfo)와 내 집 시세(mine-core bandSummary·areaUnit 대표 타입)가 같은 행에서 같은 금액·기준 달
   ② 서버: 공개 데이터를 한 커밋 주소로 고정하고 캐시를 커밋마다 따로 둠
   ③ (자료 폴더를 주면) 같은 판의 sNN.json 과 price/{구}.json 의 모든 단지·평형 최근 시세가 같은지 */
require('./verdict.js');   // 못 받음·브라우저 없음을 통과로 세지 않음
const fs = require('fs'), path = require('path');
const M = require('../assets/mine-core.js');
global.JDJ_MINE = M;
const C = require('../assets/map-core.js');
const S = require('./e2e/server.js');
const rows = [];
function check(name, got, want) { rows.push({ ok: JSON.stringify(got) === JSON.stringify(want), name, got, want }); }
const months = []; for (let y = 2023, m = 11; months.length < 36; m++) { if (m > 12) { m = 1; y++; } months.push(String(y) + String(m).padStart(2, '0')); }
const ser = last => months.map((_, i) => i === 35 ? last : i === 34 ? 0 : 11000);
const mineOf = (u, ar) => { const v = M.areaUnit(u, ar, months); const b = M.bandSummary(v, months); return [b.price, b.at]; };
const mapOf = u => { const b = C.bandInfo(u, months); return [b.price, b.at]; };

/* ① 헬리오시티 84㎡대 모양(2026-11-25 판 값): 평당 11,280만 × 85.0㎡ */
const helio = ['11710', '가락동', '헬리오시티', '84㎡대', 85.0, 452, ser(11280), '0'.repeat(36), '913', 1];
check('헬리오시티 84㎡대: 지도 = 내 집 시세', mapOf(helio), mineOf(helio));
check('헬리오시티 84㎡대 금액 = 29억(11,280 × 85 ÷ 3.3058 → 100만 원 반올림)', mapOf(helio)[0], 290000);
check('옛 판 평당가(11,363)면 29억 2,200만 — 한 화면만 옛 판이면 이렇게 달라 보임', M.toPrice(11363, 85.0), 292200);
const last2 = ['11710', '가락동', 'X', '59㎡대', 59.9, 10, months.map((_, i) => i === 34 ? 15000 : 0), '0'.repeat(36), '1', 1];
check('마지막 달 거래 없으면 둘 다 앞 달 값·같은 기준 달', mapOf(last2), mineOf(last2));
/* 한 평형에 전용 타입이 여럿(칸 13): 고르지 않으면 둘 다 대표 타입(칸 4·6) */
const multi = helio.slice(0, 10).concat([null, [], {}, [[59.9, 30, 59, 60, ser(14000)], [84.9, 40, 84, 85, 0]]]);
multi[4] = 84.9;
check('전용 타입 여럿: 고르지 않으면 지도 = 내 집 시세(대표 타입)', mapOf(multi), mineOf(multi));

/* ② 서버 한 판 고정 */
const sha = 'a'.repeat(40);
check('공개 데이터를 커밋 주소에서 받음', S.snapOrigin(sha), `https://raw.githubusercontent.com/chrisjangdaejang-ux/jangdaejang-data/${sha}/`);
check('캐시 폴더가 커밋마다 다름', S.cacheDirFor(sha) !== S.cacheDirFor('b'.repeat(40)) && /snap-a{40}$/.test(S.cacheDirFor(sha)), true);

/* ③ 같은 판 실제 자료 */
const dir = require('./verdict.js').real(['index.json'], (rd, codes) => (rd('index.json') || { sido: [] }).sido.flatMap(s => [s.id + '.json', s.xy]).concat(codes.flatMap(c => [`price/${c}.json`, `pmap/${c}.json`])));
if (dir && fs.existsSync(path.join(dir, 'index.json'))) {
  const ix = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
  /* 지도 화면과 똑같이: 점수 단지 목록에 구 파일(pmap)을 합친 뒤(mergeGu) 말풍선 값 ↔ 내 집 시세 월별 값 */
  require('../assets/map-kinds.js');
  const rd = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  let n = 0, lag = 0; const diff = [];
  for (const f of fs.readdirSync(path.join(dir, 'pmap')).filter(f => /^\d{5}\.json$/.test(f) && f !== 'index.json')) {
    const g = f.slice(0, 5), sd = ix.sido.find(s => s.name === (ix.sgg[g] || {}).sido); if (!sd || !fs.existsSync(path.join(dir, 'price', f))) continue;
    const us = rd(sd.id + '.json').units.filter(u => u[0] === g), pm = rd('pmap/' + f), S = { units: us, list: C.danjiList(us, rd(sd.xy).xy, sd.id) };
    S.byKey = new Map(S.list.map(d => [d.key, d])); C.mergeGu(S, pm, sd.id, ix.months.length); if (pm.v !== ix.updated) lag++;
    const P = new Map(rd('price/' + f).units.map(u => [[u[1], u[2], u[3], u[8]].join('|'), u]));
    for (const d of S.list) for (const u of d.bands) {
      const pu = P.get([u[1], u[2], u[3], u[8]].join('|')); if (!pu) continue;
      n++; const a = C.bandInfo(u, ix.months), b = M.bandSummary(pu, ix.months), v = a.mprice != null ? a.mprice : a.price;
      if (v !== b.price) diff.push(`${u[2]} ${u[3]} 지도 ${v} / 내 집 ${b.price}`);
    }
  }
  check('실제 자료: 견준 단지·평형이 1,000개 넘음', n > 1000, true);
  /* 지도 파일이 시세 파일보다 하루 늦게 나온 날은 새 거래만큼 다를 수 있음 → 그날만 1%까지 */
  check(`지도·내 집 시세가 같음(${n.toLocaleString()}개 중 다른 것 ${diff.length}개${lag ? ` · 지도 파일이 하루 늦은 구 ${lag}곳` : ''})`, diff.length <= (lag ? n * 0.01 : 0) ? [] : diff.slice(0, 5), []);
}
const bad = rows.filter(r => !r.ok);
rows.forEach(r => console.log((r.ok ? 'ok   ' : 'FAIL ') + r.name + (r.ok ? '' : `  got=${JSON.stringify(r.got)} want=${JSON.stringify(r.want)}`)));
console.log(`${rows.length - bad.length}/${rows.length} 통과`);
process.exit(bad.length ? 1 : 0);
