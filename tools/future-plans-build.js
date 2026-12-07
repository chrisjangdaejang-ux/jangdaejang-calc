/* 미래 계획 자료집 만들기(engine #42) — data/plans/future-plans.json · data/plans/station-prices.json
   원자료
     - tools/future-plans-src.js : 철도·개발 계획(2026-12-05 웹 원문 확인, 출처·확인일)
     - jangdaejang-data data/devmap.json : 재건축·재개발 구역·업무지구·3기 신도시(엔진 devmap, 공식 원문 확인 2026-11-20)
     - jangdaejang-data data/poi/sNN.json st : 수도권 전철역 좌표(서울시 역사마스터 정보)
     - jangdaejang-data data/sNN.json units + sNN_xy.json : 단지 실거래 평당가(국토교통부 실거래) · 단지 위치 → 역 주변 84㎡대 시세(대안 지역 찾기용)
     - assets/dong/{시도}.json : 법정동 가운데 점(신도시 위치 어림)
   실행: node tools/future-plans-build.js <jangdaejang-data 의 data 폴더> </dev/null
   (자료 폴더 없이 돌리면 아무것도 바꾸지 않아요) */
'use strict';
const fs = require('fs'), path = require('path');
const SRC = require('./future-plans-src.js');
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'data', 'plans');
const R = 800;   // 역 주변 단지 반경(m)

function hav(a, b) { const t = x => x * Math.PI / 180, R0 = 6371000, dLa = t(b[1] - a[1]), dLo = t(b[0] - a[0]); const h = Math.sin(dLa / 2) ** 2 + Math.cos(t(a[1])) * Math.cos(t(b[1])) * Math.sin(dLo / 2) ** 2; return 2 * R0 * Math.asin(Math.sqrt(h)); }
const median = a => { const v = a.slice().sort((x, y) => x - y), n = v.length; return n ? (n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2) : 0; };
const STAGE_FROM_DEVMAP = { '공사 중': 'start', '계획 확정': 'basic', '계획': 'plan', '분양 시작': 'start', '지구 지정': 'plan', '구역 지정': 'zone', '조합 준비': 'zone', '조합 설립': 'union', '인허가': 'permit', '이주 준비': 'move', '준공': 'open' };

function main() {
  const DD = process.argv[2];
  if (!DD || !fs.existsSync(path.join(DD, 'devmap.json'))) { console.log('자료 폴더(jangdaejang-data data)를 알려 주세요 — 바꾸지 않았어요'); return; }
  const J = f => JSON.parse(fs.readFileSync(path.join(DD, f), 'utf8'));
  const dm = J('devmap.json');
  /* 역 좌표: 이름 → [경도, 위도] (처음 나온 것) */
  const ST = {}, STSD = {};
  /* 수도권(서울 s00·경기 s08·인천 s03) 먼저 — 2026-12-07 부터 poi 에 지방 도시철도역(전국도시철도역사정보 표준데이터)이 들어와 같은 이름(동백·용문·중앙 등)이 생김.
     이름 하나에 좌표 하나라서 수도권 역을 그대로 두고 지방 역은 이름이 겹치지 않을 때만 더함(수도권 계획 노선·역 시세가 바뀌지 않게) */
  const CAP = ['s00.json', 's08.json', 's03.json'];
  fs.readdirSync(path.join(DD, 'poi')).filter(f => /^s\d\d\.json$/.test(f)).sort((a, b) => ((CAP.indexOf(a) + 1 || 9) - (CAP.indexOf(b) + 1 || 9)) || (a < b ? -1 : a > b ? 1 : 0)).forEach(f => {
    const d = J('poi/' + f); (d.st || []).forEach(([n, x, y]) => { if (!ST[n]) { ST[n] = [x, y]; STSD[n] = d.sd; } });
  });
  const stXY = n => ST[n] || ST[n.replace(/역$/, '')] || null;
  const dongC = {};
  ['11', '28', '41'].forEach(s => { const p = path.join(ROOT, 'assets', 'dong', s + '.json'); if (fs.existsSync(p)) Object.assign(dongC, JSON.parse(fs.readFileSync(p, 'utf8')).rows); });

  const srcOf = k => { const s = SRC.S[k]; if (!s) throw new Error('출처 없음 ' + k); return { org: s.org, title: s.title, date: s.date, url: s.url, basis: s.basis }; };
  const lines = SRC.LINES.map(L => {
    const stations = (L.stations || []).map(([n, st, alias, basis]) => { const xy = stXY(alias || n); return { n, st, xy: xy ? [+xy[0].toFixed(5), +xy[1].toFixed(5)] : null, basis: basis || (SRC.S[L.stationSrc] || {}).basis || 'press' }; });
    const src = {}; [].concat(L.stageSrc || [], L.due ? [L.due.src].concat(L.due.also || []) : [], (L.delays || []).map(d => d.src), L.stationSrc || [], L.riskSrc || [], L.riskSrc2 || []).forEach(k => { src[k] = srcOf(k); });
    return { id: L.id, type: 'line', name: L.name, alias: L.alias || [], region: L.region, stage: L.stage, stageSay: L.stageSay, stageSrc: L.stageSrc,
      due: L.due ? { y: L.due.y, h: L.due.h || 0, what: L.due.what || '', say: L.due.say, src: L.due.src } : null, dueNote: L.dueNote || '',
      delays: L.delays || [], progress: L.progress || '', risks: L.risks || [], stations, stationNote: L.stationNote || '', src, checked: SRC.CK, verified: true };
  });
  /* devmap: 업무지구·신도시·정비구역 — 이미 공식 원문으로 확인된 것(엔진 devmap, 확인일 dm.checked) */
  const patch = {}; SRC.AREAS.forEach(a => { patch[a.id] = a; });
  const areaOf = (it, omitted) => {
    const P = patch[it.id] || null;
    let at = it.at || null, atBasis = it.at_basis || '';
    if (!at && P && P.atDong) { const pts = P.atDong.map(k => dongC[k]).filter(Boolean); if (pts.length) { at = [+(pts.reduce((s, p) => s + p[0], 0) / pts.length).toFixed(4), +(pts.reduce((s, p) => s + p[1], 0) / pts.length).toFixed(4)]; atBasis = '주변 법정동 가운데 점(어림 — 지구 경계 아님)'; } }
    const ss = it.stage_src || {};
    const src = { s0: { org: ss.org || '', title: ss.title || '', date: ss.date || '', url: ss.url || '', basis: ss.official ? 'official' : 'press' } };
    let due = null;
    if (it.due && it.due.length) { const d0 = it.due[it.due.length - 1]; src.d0 = { org: d0.src.org, title: d0.src.title, date: d0.src.date, url: d0.src.url, basis: d0.src.official ? 'official' : 'press' }; due = { y: d0.y, say: d0.say, what: d0.s, src: 'd0' }; }
    if (P && P.due) { src.p0 = srcOf(P.due.src); due = { y: P.due.y, say: P.due.say, what: '', src: 'p0' }; }
    if (P && P.riskSrc) src.r0 = srcOf(P.riskSrc);
    if (P && P.stageSrc) src.p1 = srcOf(P.stageSrc);   // #183 독립 확인으로 바로잡은 단계(엔진 devmap 보다 새 원문)
    const kind = /^zone_/.test(it.id) ? '정비사업' : /^sup_/.test(it.id) ? '공공주택지구·신도시' : (it.kind || '개발');
    return { id: it.id, type: 'area', kind, name: it.name, alias: [it.short].filter(x => x && x !== it.name), region: /^zone_11|^dev_(?!yongin)/.test(it.id) || (it.sgg || []).some(c => /^11/.test(c)) ? '서울' : '수도권',
      stage: (P && P.stage) || STAGE_FROM_DEVMAP[it.stage] || 'plan', stageSay: (P && P.stageSay) || `${it.stage}${it.stage_at ? `(${it.stage_at.replace(/-/g, '.').slice(0, 7)})` : ''}`, stageSrc: P && P.stageSrc ? ['p1', 's0'] : ['s0'],
      due, dueNote: it.due_note || (due ? '' : '목표 시기는 공식 발표로 확인하지 못했어요.'), delays: [], risks: (P && P.risks) || [], at, atBasis, src, checked: P ? SRC.CK : dm.checked, verified: true, zone: /^zone_/.test(it.id) ? 1 : 0 };
  };
  const LINE_IDS = { rail_dongbuk: 1, rail_gtxb: 1, rail_sinansan: 1, rail_gtxc: 1, rail_daegu_exco: 0, rail_daegu1_yeongcheon: 0, rail_busan_sasang_hadan: 1, rail_busan_hadan_noksan: 0, rail_gwangju2_1: 1, rail_daejeon2_tram: 1, rail_wirye_sinsa: 1, rail_seobu: 1, rail_gtxe: 1, rail_gtxd: 1 };
  const areas = [], extraLines = [];
  dm.items.concat(dm.omitted).forEach(it => {
    if (it.type === 'line' || /^rail_/.test(it.id)) {
      if (LINE_IDS[it.id] === 1) return;     // 같은 노선을 손으로 다시 확인해 위에 넣었어요
      const ss = it.stage_src || {};
      extraLines.push({ id: it.id, type: 'line', name: it.name, alias: [], region: /대구/.test(it.name) ? '대구' : /부산/.test(it.name) ? '부산' : '지방', stage: STAGE_FROM_DEVMAP[it.stage] || 'plan', stageSay: `${it.stage === '계획' ? '계획(예비타당성조사 통과)' : it.stage}(${String(it.stage_at || '').replace(/-/g, '.')})`, stageSrc: ['s0'],
        due: null, dueNote: '개통 목표 연도는 공식 발표로 확인하지 못했어요.', delays: [], progress: '', risks: ['착공 전 계획이에요 — 지연·변경·취소될 수 있어요'], stations: [], stationNote: '', src: { s0: { org: ss.org || '', title: ss.title || '', date: ss.date || '', url: ss.url || '', basis: ss.official ? 'official' : 'press' } }, checked: dm.checked, verified: true });
      return;
    }
    areas.push(areaOf(it));
  });
  const unverified = SRC.UNVERIFIED.map(u => ({ name: u.name, alias: u.alias || [], why: u.why }));
  /* 역 이름 목록(오타 바로잡기용 — 이미 운행 중인 역) */
  const stationNames = Object.keys(ST).sort();
  const nSt = lines.reduce((s, l) => s + l.stations.length, 0), nStXY = lines.reduce((s, l) => s + l.stations.filter(x => x.xy).length, 0);
  const plans = { v: 1, asof: SRC.CK, checked: SRC.CK, devmapChecked: dm.checked,
    note: '단계·목표 시기는 국토교통부·국가철도공단·지자체·정부 정책브리핑 원문(official) 또는 공공기관 발표를 전한 언론 보도(press)로 확인한 것만 실었어요. 목표 시기는 목표일 뿐이고 바뀔 수 있어요.',
    stageKo: { plan: '계획 발표(착공 전)', prelim: '예비타당성조사 통과(착공 전)', basic: '기본계획·설계(착공 전)', start: '공사 중', part: '일부 개통', open: '개통', zone: '구역 지정', union: '조합 설립', permit: '인허가(사업시행·관리처분)', move: '이주·철거 준비' },
    lines: lines.concat(extraLines), areas, unverified, stations: stationNames.map(n => [n].concat(ST[n].map(v => +v.toFixed(5)))),
    /* 철도 가격 효과 숫자(엔진 rail.json)는 싣지 않아요 — 엔진 공개 보류 요인(leakfree.HOLD rp·rs·ro, 노선 목록 전수 정리 뒤 재검증) */
    hist: null,
    count: { lines: lines.length + extraLines.length, areas: areas.length, zones: areas.filter(a => a.zone).length, unverified: unverified.length, lineStations: nSt, lineStationsXY: nStXY } };

  /* 역 주변 시세(대안 지역 찾기용) — 84㎡대(없으면 74·59㎡대) 최근 실거래 평당가 × 전용면적 */
  const ix = J('index.json'), months = ix.months || [];
  const sp = [];
  const DAN = [];
  ['s00', 's03', 's08'].forEach(sd => {
    if (!fs.existsSync(path.join(DD, sd + '.json'))) return;
    const u = J(sd + '.json').units || [], xy = (J(sd + '_xy.json').xy) || {};
    u.forEach(r => {
      if (!/^(84|74|59)㎡대$/.test(r[3])) return;
      const p = xy[`${r[0]}|${r[1]}|${r[8]}`]; if (!p) return;
      const m = r[6] || []; let i = m.length - 1; while (i >= m.length - 3 && !(m[i] > 0)) i--; if (i < m.length - 3 || !(m[i] > 0)) return;
      const price = Math.round(m[i] * r[4] / 3.3058 / 100) * 100;
      DAN.push({ sd, code: r[0], dong: r[1], apt: r[2], band: r[3], area: r[4], jibun: r[8], n: r[5], price, at: months[months.length - (m.length - i)] || '', xy: p });
    });
  });
  Object.keys(ST).forEach(n => {
    const s = ST[n], near = DAN.filter(d => Math.abs(d.xy[1] - s[1]) < 0.01 && Math.abs(d.xy[0] - s[0]) < 0.012).map(d => Object.assign({ dm: Math.round(hav(s, d.xy)) }, d)).filter(d => d.dm <= R);
    if (!near.length) return;
    const b84 = near.filter(d => d.band === '84㎡대'), use = b84.length ? b84 : near;
    const top = use.slice().sort((a, b) => b.n - a.n).slice(0, 6).map(d => [d.code, d.dong, d.jibun, d.apt, d.band, d.price, d.dm, d.sd]);
    sp.push([n, +s[0].toFixed(5), +s[1].toFixed(5), Math.round(median(use.map(d => d.price)) / 100) * 100, use.length, b84.length ? '84㎡대' : '84㎡대 없음(74·59㎡대)', top]);
  });
  const prices = { v: 1, asof: ix.updated, dataTo: ix.dataTo, r: R, note: `역에서 ${R}m(직선) 안 단지의 최근 3개월 실거래 평당가 중간값 × 전용면적(국토교통부 실거래). 84㎡대가 없으면 74·59㎡대.`,
    cols: ['역', '경도', '위도', '중간 시세(만원)', '단지 수', '평형 기준', '대표 단지[구코드, 동, 지번, 단지, 평형, 시세, 역까지 m, 시도]'], rows: sp };
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'future-plans.json'), JSON.stringify(plans));
  fs.writeFileSync(path.join(OUT, 'station-prices.json'), JSON.stringify(prices));
  console.log('future-plans', JSON.stringify(plans.count), 'station-prices', sp.length, '역');
}
main();
