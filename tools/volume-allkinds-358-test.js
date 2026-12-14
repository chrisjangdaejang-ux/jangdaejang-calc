/* 아파트·빌라·오피스텔·상가·건물·공장 거래량(volume-core queryX) 검증 — 실행: node tools/volume-allkinds-358-test.js </dev/null
   자료: tools/fixtures/volume-358/ = 공개 자료 repo(jangdaejang-data gh-pages, 2026-12-14)의 실제 파일에서 쓰는 칸만 뽑은 것(시험은 인터넷을 쓰지 않음)
     index.json(아파트 — sgg 의 sido·name·c 만) · land-index.json(시군구 이름 — sido·g 의 c·n 만) · offi-index.json(n 만) · comm-index.json·villa-index.json(목록만)
     offi-{코드}.json(units 의 tc 만) · comm-{코드}.json(n 과 ind — ind.tr 줄은 계약일 칸만) · villa-h-{코드}.json(ta — 줄은 계약일 칸만, 건물 이름 열쇠는 번호로 바꿈)
     코드: 36110 세종 · 11680 강남 · 26350 해운대 · 41591·41593·41595·41597 화성시 4개 구(41590 = 구가 있는 시)
   기대값은 volume-core 의 함수를 쓰지 않고 이 파일 안의 따로 짠 반복문(달 이름 집합으로 세기)으로 다시 계산해 비교함 */
'use strict';
const fs = require('fs'), path = require('path');
const FX = path.join(__dirname, 'fixtures', 'volume-358');
const rd = f => JSON.parse(fs.readFileSync(path.join(FX, f), 'utf8'));
const V = require('../assets/volume-core.js'), TL = require('../assets/assistant-tools.js'), G = require('../assets/guide-core.js');
const CTX = JSON.parse(fs.readFileSync(path.join(__dirname, 'guide-eval', 'ctx.json'), 'utf8'));
let pass = 0, fail = 0;
function check(name, ok, info) { if (ok) pass++; else { fail++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info).slice(0, 400)); } }

/* ---- 가짜 받기: URL → 시험 자료(없는 파일은 null = 못 받음) ---- */
const SKIP = new Set();       // 못 받는 척할 파일 이름(예 'offi-41593.json')
const OVER = {};               // 이름 → 바꿔 끼울 자료
function fileOf(u) {
  let m;
  if (/\/data\/index\.json$/.test(u)) return 'index.json';
  if ((m = /\/data\/(land|offi|comm|villa)\/index\.json$/.exec(u))) return `${m[1] === 'land' ? 'land' : m[1]}-index.json`;
  if ((m = /\/data\/(offi|comm)\/(\d{5})\.json$/.exec(u))) return `${m[1]}-${m[2]}.json`;
  if ((m = /\/data\/villa\/h\/(\d{5})\.json$/.exec(u))) return `villa-h-${m[1]}.json`;
  return null;
}
const FETCHED = [];
const MOCK = async u => {
  FETCHED.push(u); const f = fileOf(u); if (!f || SKIP.has(f)) return null;
  if (OVER[f]) return JSON.parse(JSON.stringify(OVER[f]));
  try { return rd(f); } catch (e) { return null; }
};
const reset = () => V.setFetch(MOCK);   // 받아 둔 파일 비우기(SKIP·OVER 를 바꾼 뒤마다 호출)
reset();
V.setToday('202612');         // 시험 날짜 2026-12-14 — 빌라 자료는 이번 달(202612)까지 들어 있어 끝 달을 지난달(202611)로 맞춤

/* ---- 따로 짠 기대값 계산(달 이름 문자열 집합으로 세기) ---- */
const addM = (ym, k) => { let y = +ym.slice(0, 4), m = +ym.slice(4) + k; while (m > 12) { y++; m -= 12; } while (m < 1) { y--; m += 12; } return `${y}${String(m).padStart(2, '0')}`; };
const win = (end, n, back) => { const s = []; for (let i = 0; i < n; i++) s.push(addM(end, -i - (back || 0))); return s; };   // end 달까지 최근 n달(back 달 전)
const TO = '202611', OK = '202610';   // 자료 끝 달 · 비교 끝 달(끝 달의 전달)
const CODES = { 세종: ['36110'], 강남: ['11680'], 해운대: ['26350'], 화성: ['41591', '41593', '41595', '41597'] };
const monthOfDate = d => String(d).slice(0, 6);
/** 종류·코드들 → { 달: 건수 } — 파일 값에서 직접 세기 */
function expectedMonthly(kind, codes) {
  const out = {}, add = (m, v) => { out[m] = (out[m] || 0) + v; };
  codes.forEach(c => {
    if (kind === 'apt') { const I = rd('index.json'), a = I.sgg[c] && I.sgg[c].c; if (a) a.forEach((v, i) => add(I.months[i], v)); }
    else if (kind === 'off') rd(`offi-${c}.json`).units.forEach(u => { for (let i = 1; i < u.tc.length; i++) add(addM(rd(`offi-${c}.json`).hm, u.tc[0] + i - 1), u.tc[i]); });
    else if (kind === 'shop' || kind === 'building') { const F = rd(`comm-${c}.json`), p = F.n[kind === 'shop' ? 'c' : 'g']; if (p) for (let i = 1; i < p.length; i++) add(addM(F.hm, p[0] + i - 1), p[i]); }
    else if (kind === 'villa') Object.values(rd(`villa-h-${c}.json`).ta).forEach(l => l.forEach(r => add(monthOfDate(r[0]), 1)));
    else if (kind === 'factory') { const F = rd(`comm-${c}.json`); if (F.ind) ['c', 'g'].forEach(k => (F.ind.tr[k] || []).forEach(r => add(monthOfDate(r[0]), 1))); }
  });
  return out;
}
const sumM = (mo, months) => months.reduce((s, m) => s + (mo[m] || 0), 0);

/** 공장 기대: 줄이 잘린(36달 건수보다 적은) 구·종류의 가장 오래된 달(포함) 이전은 모름 → 그 달이 비교 달에 걸리면 yago null */
function factoryFloor(codes) {
  let floor = '';
  codes.forEach(c => { const F = rd(`comm-${c}.json`); if (!F.ind) return; ['c', 'g'].forEach(k => { const tr = F.ind.tr[k] || [], n36 = (F.ind.n[k] || [])[1]; if (tr.length && tr.length < n36) { const o = monthOfDate(Math.min(...tr.map(r => r[0]))); if (o > floor) floor = o; } }); });
  return floor;
}
function villaFloor(codes) {
  let floor = '';
  codes.forEach(c => { const l = Object.values(rd(`villa-h-${c}.json`).ta), mx = Math.max(...l.map(x => x.length)); l.forEach(x => { if (x.length === mx) { const o = monthOfDate(Math.min(...x.map(r => r[0]))); if (o > floor) floor = o; } }); });
  return floor;
}

(async () => {
  /* ① 종류 고르기 */
  const K = V.kindOf;
  const KT = [['세종시 아파트 거래량 알려줘', 'apt'], ['강남구 오피스텔 요즘 많이 거래돼?', 'off'], ['해운대구 빌라 최근 6개월 매매 건수', 'villa'], ['화성시 공장 거래 늘었어?', 'factory'],
    ['강남구 구분상가 거래량', 'shop'], ['강남 사무실 매매 건수', 'shop'], ['성수동 통건물 거래 늘었어?', 'building'], ['마포구 꼬마빌딩 거래량', 'building'], ['김포 창고 거래 많아?', 'factory'], ['연립 다세대 거래량', 'villa'],
    ['아파트 분양권 거래량', 'bunyang'], ['아파트 입주권 거래', 'ipju'], ['아파트 분양권 입주권 전매 거래', 'presale'], ['단독주택 거래량', 'house'], ['다가구 전월세 거래', 'house_rent'], ['세종시 토지 거래량', 'land'], ['공장용지 거래량', 'land'], ['논현동 땅 거래', 'land'],
    ['아파트형 공장 거래량', 'factory'], ['아파트 대지지분 거래량', 'apt']];
  KT.forEach(([t, k]) => check(`종류: ${t} → ${k}`, K(t) === k, K(t)));
  ['아파트 전세 거래량', '강남구 오피스텔 월세 거래', '아파트 가장 거래 많은 단지', '강남구 아파트 거래 순위', '이 아파트 거래 늘었어?', '아파트 양도세 얼마'].forEach(t => check(`종류 아님(다른 도구 몫): ${t}`, !['apt', 'villa', 'off', 'shop', 'building', 'factory'].includes(K(t)) || /양도세/.test(t), K(t)));
  check('KINDS 에 새 6종류', ['apt', 'villa', 'off', 'shop', 'building', 'factory'].every(k => V.KINDS[k] && V.KINDS[k].nm));

  /* ② 종류 × 지역: 시·군·구 하나(세종·강남·해운대) + 구가 있는 시(화성 41590) + 시·도(세종 s07) */
  const KINDS = ['apt', 'villa', 'off', 'shop', 'building', 'factory'];
  const REG = [['세종', '36110', '세종시'], ['강남', '11680', '강남구'], ['해운대', '26350', '해운대구'], ['화성', '41590', '화성시']];
  const names = {};
  for (const kind of KINDS) for (const [rn, code, area] of REG) for (const n of [3, 12]) {
    const r = await V.query({ kind, code, months: n }), mo = expectedMonthly(kind, CODES[rn]);
    const now = sumM(mo, win(OK, n)), yago = sumM(mo, win(OK, n, 12)), prev = sumM(mo, win(OK, n, n));
    const fl = kind === 'factory' ? factoryFloor(CODES[rn]) : kind === 'villa' ? villaFloor(CODES[rn]) : '';
    const yagoKnown = !(fl && win(OK, n, 12).some(m => m <= fl)), nowKnown = !(fl && win(OK, n).some(m => m <= fl));
    const tag = `${kind} ${rn} ${n}개월`;
    if (!nowKnown) { check(`${tag}: 지금 기간을 모르면 자료 없음`, !r.ok && r.why === 'nodata', r); continue; }
    check(`${tag}: ok·지역 이름`, r.ok && r.value.area === area && r.value.kind === kind, r.ok ? r.value : r);
    if (!r.ok) continue;
    check(`${tag}: now ${now}`, r.value.now === now, [r.value.now, now]);
    if (yagoKnown) {
      check(`${tag}: yago ${yago}·prev·pct`, r.value.yago === yago && r.value.prev === prev && r.value.pct === (yago ? Math.round((now - yago) / yago * 100) : null), [r.value.yago, yago, r.value.prev, prev]);
      check(`${tag}: say 는 1년 전 비교 문장`, r.value.say === V.dirKo({ now, yago, pct: yago ? Math.round((now - yago) / yago * 100) : null }), r.value.say);
    } else {
      check(`${tag}: 1년 전 모르면 yago·pct null + 안내`, r.value.yago === null && r.value.pct === null && /비교하지 않았어요/.test(r.value.say) && r.assume.some(a => /최근 건수만/.test(a)), r.value);
      check(`${tag}: basis 에 1년 전 숫자 없음`, !/1년 전/.test(r.basis[0]), r.basis);
    }
    check(`${tag}: 기간(끝 달 ${OK}) · 12달 칸`, r.value.to === OK && r.value.from === addM(OK, -(n - 1)) && r.value.monthly.length === 12 && r.value.monthly[11][0] === TO, [r.value.from, r.value.to, r.value.monthly.slice(-2)]);
    check(`${tag}: 월별 마지막 칸은 자료 끝 달 건수 그대로`, r.value.monthly[11][1] === (mo[TO] || 0) || (fl && TO <= fl), [r.value.monthly[11], mo[TO]]);
    check(`${tag}: 결과 모양(기준일·근거·가정·출처)`, /계약까지\(자료 /.test(r.asOf) && r.basis.length >= 1 && r.assume.some(a => /오르거나 내린다는 뜻이 아니/.test(a)) && r.assume.some(a => /가장 최근 달/.test(a)) && r.assume.some(a => /해제/.test(a)) && r.src[0].url === 'https://rt.molit.go.kr/' && r.value.dongSum === null && Array.isArray(r.value.recent), r);
    check(`${tag}: 값이 오른다·내린다 말 없음`, !/(오릅니다|내립니다|오를 거|떨어질 거|사세요|파세요|추천)/.test(JSON.stringify(r)));
    names[`${kind}|${rn}`] = r;
  }
  /* 화성(구가 있는 시)은 4개 파일을 더한 값 */
  check('화성시 41590 = 4개 구 파일 수', (await V.query({ kind: 'off', code: '41590' })).value.nFiles === 4);
  check('화성시 4개 구 각각 + 41590 합 = 같음(오피스텔 now)', (await Promise.all(CODES.화성.map(c => V.query({ kind: 'off', code: c })))).reduce((s, r) => s + r.value.now, 0) === (await V.query({ kind: 'off', code: '41590' })).value.now);
  /* 해운대·화성 공장은 자료 줄이 잘려 1년 전 비교가 안 되는 게 실제 자료의 모습(아래 값이 달라지면 자료가 바뀐 것 — 시험 기대값은 위 따로 계산) */
  check('공장: 세종은 줄이 다 있어 1년 전 비교 있음 / 화성(구·종류마다 줄 상한에 걸림)은 없음', names['factory|세종'].value.yago !== null && names['factory|화성'].value.yago === null, [names['factory|세종'].value.yago, names['factory|화성'].value.yago]);

  /* ③ 시·도: 세종(s07 = 36110) · 아파트 전국·경기도(파일 하나라 합계), 그 밖 종류는 코드 목록 전체 필요 */
  for (const kind of KINDS) { const a = await V.query({ kind, code: 's07' }), b = await V.query({ kind, code: '36110' }); check(`시·도 세종 s07 = 36110 (${kind})`, a.ok === b.ok && (!a.ok || (a.value.now === b.value.now && a.value.yago === b.value.yago && a.value.area === '세종특별자치시')), [a.value, b.value]); }
  const AI = rd('index.json');
  const sumApt = pred => { const mo = {}; Object.keys(AI.sgg).filter(c => pred(AI.sgg[c])).forEach(c => AI.sgg[c].c.forEach((v, i) => { mo[AI.months[i]] = (mo[AI.months[i]] || 0) + v; })); return mo; };
  const ka = await V.query({ kind: 'apt', months: 6 }), kmo = sumApt(() => true);
  check('아파트 전국 = index.json 시군구 합', ka.ok && ka.value.area === '전국' && ka.value.now === sumM(kmo, win(OK, 6)) && ka.value.yago === sumM(kmo, win(OK, 6, 12)), [ka.value && ka.value.now, sumM(kmo, win(OK, 6))]);
  check('아파트 전국: 자료에 없는 시군구는 assume 으로 알림', ka.assume.some(a => /옹진군·영양군.*합계에 넣지 못했/.test(a)), ka.assume);
  const gg = await V.query({ kind: 'apt', code: 's08' }), gmo = sumApt(s => s.sido === '경기도');
  check('아파트 경기도 = 경기도 시군구 합', gg.ok && gg.value.area === '경기도' && gg.value.now === sumM(gmo, win(OK, 3)) && gg.value.yago === sumM(gmo, win(OK, 3, 12)), [gg.value && gg.value.now, sumM(gmo, win(OK, 3))]);
  check('아파트 이름만(region 수원시) → 구 4곳 합', (await V.query({ kind: 'apt', code: 'kr', region: '수원시' })).value.nFiles === 4);

  /* ④ 다 못 받으면 partial / 끝 달이 다르면 partial / 모르는 지역 / 전국 필요한 종류 */
  SKIP.add('offi-41593.json');
  reset();
  let r = await V.query({ kind: 'off', code: '41590' });
  check('오피스텔 화성: 구 파일 하나 빠지면 partial(need 4·got 3)', !r.ok && r.why === 'partial' && r.value.need === 4 && r.value.got === 3 && r.value.area === '화성시', r);
  r = await V.query({ kind: 'off', code: '41593' });
  check('오피스텔: 단일 구 파일을 못 받으면 nodata', !r.ok && r.why === 'nodata', r);
  SKIP.delete('offi-41593.json');
  reset();
  r = await V.query({ kind: 'off', code: 's08' });
  check('오피스텔 경기도: 시군구 파일 대부분 없음 → partial', !r.ok && r.why === 'partial' && r.value.need > r.value.got && r.value.got === 4, r);
  r = await V.query({ kind: 'building', code: 's08' });
  check('건물 경기도: partial', !r.ok && r.why === 'partial' && r.value.area === '경기도', r);
  SKIP.add('villa-h-41597.json');
  reset();
  r = await V.query({ kind: 'villa', code: '41590' });
  check('빌라 화성: 파일 하나 빠지면 partial', !r.ok && r.why === 'partial' && r.value.need === 4 && r.value.got === 3, r);
  SKIP.delete('villa-h-41597.json');
  reset();
  const cm = rd('comm-41595.json'); cm.to = '202610'; OVER['comm-41595.json'] = cm;
  reset();
  r = await V.query({ kind: 'shop', code: '41590' });
  check('상가 화성: 파일 끝 달이 다르면 partial(got 3)', !r.ok && r.why === 'partial' && r.value.need === 4 && r.value.got === 3, r);
  delete OVER['comm-41595.json'];
  reset();
  const of2 = rd('offi-41595.json'); delete of2.hm; OVER['offi-41595.json'] = of2;
  reset();
  r = await V.query({ kind: 'off', code: '41590' });
  check('오피스텔 화성: 모양이 틀린 파일도 못 받은 것으로 → partial', !r.ok && r.why === 'partial' && r.value.got === 3, r);
  delete OVER['offi-41595.json'];
  reset();
  r = await V.query({ kind: 'apt', code: '99999' });
  check('모르는 지역 코드 → noregion', !r.ok && r.why === 'noregion', r);
  r = await V.query({ kind: 'shop', code: 's99' });
  check('모르는 시·도 → noregion', !r.ok && r.why === 'noregion', r);
  for (const kind of ['villa', 'off', 'shop', 'building', 'factory']) { r = await V.query({ kind }); check(`${kind}: 지역 없으면 되물음(전국 합계 없음)`, !r.ok && r.why === 'need' && r.need[0] === 'region' && /이걸 여쭤보는 이유/.test(r.ask.why), r); }
  r = await V.query({ kind: 'off', region: '없는동네' });
  check('이름을 못 찾으면 전국 아닌 되묻기', !r.ok && r.why === 'need', r);
  r = await V.query({ kind: 'apt', region: '없는동네' });
  check('아파트도 이름 못 찾으면 전국으로 답하지 않고 되묻기', !r.ok && r.why === 'need', r);
  r = await V.query({ kind: 'villa', code: 'kr', region: '세종특별자치시' });
  check('region 이름(세종특별자치시) → 세종', r.ok && r.value.area === '세종시', r);
  r = await V.query({ kind: 'off', code: '12730' });
  check('오피스텔 자료 없는 구(12730 — 칸에 n 없음)는 0건이라고 하지 않고 nodata', !r.ok && r.why === 'nodata', r);

  /* ⑤ 잘린 목록(빌라): 건물 하나의 목록이 상한에서 잘려 가장 오래된 달이 기간 안이면 그 달 이전은 모름 → 1년 전 null, 지금은 그대로 */
  const vh = rd('villa-h-36110.json'), rowsX = []; for (let i = 0; i < 130; i++) rowsX.push([20260101 + (i % 28) * 0 + 0]);   // 130줄 모두 2026-01 → 가장 긴 목록(잘린 것으로 봄), 가장 오래된 달 202601
  vh.ta.X = rowsX; OVER['villa-h-36110.json'] = vh;
  reset();
  r = await V.query({ kind: 'villa', code: '36110', months: 3 });
  const mo0 = expectedMonthly('villa', ['36110']);
  check('빌라: 잘린 건물 목록이 지금 기간 밖(202601)이면 now 정상 · 1년 전(202507~09)은 모름 → yago null', r.ok && r.value.now === sumM(mo0, win(OK, 3)) && r.value.yago === null && r.value.pct === null, r.value);
  r = await V.query({ kind: 'villa', code: '36110', months: 12 });
  check('빌라: 12개월은 잘린 달(202601)이 지금 기간에 걸림 → 자료 없음(건수를 지어내지 않음)', !r.ok && r.why === 'nodata', r);
  delete OVER['villa-h-36110.json'];
  reset();
  /* 공장: 줄 수가 36달 건수보다 적으면 잘린 것 — 가짜 자료로 확인 */
  const cf = rd('comm-36110.json'); cf.ind.n.c = [4, 40]; OVER['comm-36110.json'] = cf;   // c 줄(12개)이 36달 40건보다 적음 = 잘림
  reset();
  r = await V.query({ kind: 'factory', code: '36110', months: 3 });
  const oldest = monthOfDate(Math.min(...cf.ind.tr.c.map(x => x[0])));
  check(`공장: 줄이 잘렸으면(가장 오래된 달 ${oldest}) 그 달 이전 비교는 null`, r.ok && (oldest >= addM(OK, -14) ? r.value.yago === null : r.value.yago !== null), r.value);
  delete OVER['comm-36110.json'];
  reset();
  /* 빌라: 이번 달 파일 포함 자료 — 시험 날짜를 12월 말이 아닌 11월로 두면 끝 달이 11월 → 비교 끝 달 10월은 같음, 12월 자료 칸은 세지 않음 */
  const vA = await V.query({ kind: 'villa', code: '11680', months: 3 });
  V.setToday('202701');   // 1월이면 자료 끝 달(202612)이 지난달 → 끝 달 202612, 비교 끝 달 202611
  const vB = await V.query({ kind: 'villa', code: '11680', months: 3 });
  const mv = expectedMonthly('villa', ['11680']);
  check('빌라: 시험 날짜 12월 → 끝 달 202611(비교 202610)', vA.value.to === '202610' && vA.value.monthly[11][0] === '202611', vA.value);
  check('빌라: 시험 날짜 다음 해 1월 → 자료 끝 달 202612 까지 쓰고 비교 끝 달 202611', vB.ok && vB.value.to === '202611' && vB.value.now === sumM(mv, win('202611', 3)) && vB.value.monthly[11][0] === '202612', vB.value);
  V.setToday('202612');

  /* ⑥ 도구 trade_volume(내 비서): 종류 허용·이름으로 지역·기간 */
  const TE = { G, sggList: CTX.sgg, sidoList: CTX.sido, VOL: V }, T = TL.TOOLS.trade_volume;
  check('도구: kind 허용 목록에 새 6종류 + 기존 6종류', ['apt', 'villa', 'off', 'shop', 'building', 'factory', 'land', 'house', 'house_rent', 'presale', 'bunyang', 'ipju'].every(k => T.args.kind.opts.includes(k)));
  check('도구: 설명에 새 종류·아파트 분양권은 bunyang·yago null 안내', /apt 아파트/.test(T.d) && /off 오피스텔/.test(T.d) && /factory 공장·창고/.test(T.d) && /bunyang/.test(T.d) && /yago 가 null/.test(T.d) && /값이 오른다·내린다는 말은 하지 마세요/.test(T.d));
  check('도구: 인자 확인(새 종류)', TL.checkCall({ tool: 'trade_volume', args: { kind: 'factory', region: '화성시' } }).ok && !TL.checkCall({ tool: 'trade_volume', args: { kind: 'factory2' } }).ok);
  let t = await TL.run({ tool: 'trade_volume', args: { kind: 'off', region: '강남구', months: 3 } }, TE);
  check('도구: 강남구 오피스텔', t.ok && t.value.code === '11680' && t.value.now === sumM(expectedMonthly('off', ['11680']), win(OK, 3)), t.value || t);
  t = await TL.run({ tool: 'trade_volume', args: { kind: 'apt', region: '세종시' } }, TE);
  check('도구: 세종시 아파트(시·도 코드로 풀림)', t.ok && t.value.area === '세종특별자치시' || t.ok && t.value.area === '세종시', t.value || t);
  t = await TL.run({ tool: 'trade_volume', args: { kind: 'villa', region: '해운대구', months: 6 } }, TE);
  check('도구: 해운대구 빌라 6개월', t.ok && t.value.months === 6 && t.value.now === sumM(expectedMonthly('villa', ['26350']), win(OK, 6)), t.value || t);
  t = await TL.run({ tool: 'trade_volume', args: { kind: 'factory', region: '화성시' } }, TE);
  check('도구: 화성시 공장(구가 있는 시 → 4개 구 합)', t.ok && t.value.area === '화성시' && t.value.nFiles === 4, t.value || t);
  t = await TL.run({ tool: 'trade_volume', args: { kind: 'shop' } }, TE);
  check('도구: 상가 지역 없으면 되물음', !t.ok && t.need[0] === 'region' && /이걸 여쭤보는 이유/.test(t.ask.why), t);
  t = await TL.run({ tool: 'trade_volume', args: { kind: 'building', region: '없는동네' } }, TE);
  check('도구: 건물 모르는 지역은 되물음', !t.ok && t.need[0] === 'region', t);
  t = await TL.run({ tool: 'trade_volume', args: { kind: 'apt' } }, TE);
  check('도구: 아파트 지역 없으면 전국', t.ok && t.value.area === '전국', t.value || t);
  /* 말한 종류와 AI 가 고른 종류가 다르면 말한 종류로 바로잡음(assistant-hybrid groundArgs) */
  const HYB = require('../assets/assistant-hybrid.js');
  const g1 = HYB.groundArgs('trade_volume', { kind: 'apt', region: '강남구' }, ['강남구 오피스텔 거래량 알려줘'], [], {});
  check('말한 종류로 바로잡기: AI 가 apt 를 골라도 오피스텔 질문이면 off', g1.args.kind === 'off', g1);
  const g2 = HYB.groundArgs('trade_volume', { kind: 'apt', region: '강남구' }, ['아파트 분양권 거래량'], [], {});
  check('아파트 분양권은 bunyang 으로 바로잡기', g2.args.kind === 'bunyang', g2);
  const g3 = HYB.groundArgs('trade_volume', { kind: 'apt', region: '세종시' }, ['세종시 아파트 거래량'], [], {});
  check('말한 종류가 같으면 그대로', g3.args.kind === 'apt', g3);
  const g4 = HYB.groundArgs('trade_volume', { kind: 'house', region: '세종시' }, ['세종시 공장 거래 늘었어?'], [], {});
  check('단독·다가구로 잘못 고르면 factory 로', g4.args.kind === 'factory', g4);

  /* ⑦ 받는 파일 수: 시군구 하나는 필요한 파일만 */
  FETCHED.length = 0; reset();
  await V.query({ kind: 'shop', code: '11680' });
  check('상가 강남구: 받은 파일 = land/index·comm/index·comm/11680 3개', FETCHED.length === 3 && FETCHED.some(u => /comm\/11680\.json$/.test(u)), FETCHED);

  console.log(`volume-allkinds-358-test: ${pass} pass, ${fail} fail`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('ERROR', e); process.exit(1); });
