#!/usr/bin/env node
/* 유형별 리포트(검증 자료) 견본 PDF 만들기 — 실제 공개 자료(jangdaejang-data)로, 고객 주문처럼 유형마다 한 곳씩.
   대표 2026-12-20(calc #419) '가상 시안 말고 실제 집예보 데이터로 유형별 PDF'. 운영 화면·가격·결제와 무관한 로컬 도구예요.
   쓰는 법: node tools/type-report-samples.js <출력 폴더> [자료 캐시 폴더] [유형,유형…]
     - 자료는 https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/ 에서 받아 캐시 폴더에 둬요(있으면 다시 받지 않음).
     - 각 PDF 옆에 같은 이름의 .json(리포트 숫자 묶음)을 남겨 원자료 대조에 써요. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const T = require('../assets/type-report-core.js'), TP = require('../assets/type-report-pdf.js');
const PL = require('../assets/vendor/pdf-lib/pdf-lib.min.js'), fk = require('../assets/vendor/pdf-lib/fontkit.umd.min.js');
const V = path.join(ROOT, 'assets/vendor/pdf-lib/');
const fonts = { reg: fs.readFileSync(V + 'NanumGothic-Regular.ttf'), bold: fs.readFileSync(V + 'NanumGothic-Bold.ttf') };
const OUT = process.argv[2] || 'type-reports', CACHE = process.argv[3] || path.join(OUT, '.data'), ONLY = (process.argv[4] || '').split(',').filter(Boolean);
const BASE = 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/';
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(CACHE, { recursive: true });
const biz = (() => { const src = fs.readFileSync(path.join(ROOT, 'assets/biz.js'), 'utf8'), m = /const BIZ = (\{[\s\S]*?\n  \});/.exec(src); return m ? vm.runInNewContext('(' + m[1] + ')') : null; })();

async function get(rel, opt) {
  const f = path.join(CACHE, rel.replace(/[^\w.\-가-힣]/g, '_'));
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'));
  const r = await fetch(BASE + rel.split('/').map(encodeURIComponent).join('/'));
  if (!r.ok) { if (opt && opt.soft) return null; throw new Error(rel + ' ' + r.status); }
  const t = await r.text(); fs.writeFileSync(f, t); return JSON.parse(t);
}
/* 견본 대상(유형마다 실제 지역 1곳 — 서울·수도권·지방 섞기) */
const SAMPLES = [
  { kind: 'offi', code: '41135', sd: 's08', file: '오피스텔_경기 성남 분당구 서현동' },
  { kind: 'villa', code: '28177', sd: 's03', file: '빌라_인천 미추홀구' },
  { kind: 'redev', code: '11380', sd: 's00', zone: '독바위역세권', file: '재개발_서울 은평구 독바위역세권' },
  { kind: 'house', code: '27260', sd: 's02', dong: '만촌동', file: '단독다가구_대구 수성구 만촌동' },
  { kind: 'shop', code: '26350', sd: 's01', file: '구분상가_부산 해운대구' },
  { kind: 'bldg', code: '11440', sd: 's00', dong: '서교동', file: '통건물_서울 마포구 서교동' },
  { kind: 'land', code: '50110', sd: 's15', dong: '애월읍', file: '토지_제주 제주시 애월읍' },
  { kind: 'oneroom', code: '11620', sd: 's00', dong: '신림동', file: '원룸투룸_서울 관악구 신림동' },
  { kind: 'presale', code: '44200', sd: 's11', name: '아산탕정자이 메트로시티(A3BL)', file: '분양권_충남 아산시 탕정면' }
];

async function load(s) {
  const ix = await get('index.json'), sg = (ix.sgg || {})[s.code] || {};
  const D = { ix, now: Date.parse('2026-12-20T12:00:00+09:00'), sdName: sg.sido || '', sgName: sg.name || '' };
  const lifeAll = async () => { D.life = await get(`life/${s.sd}.json`, { soft: 1 }); D.poi = await get(`poi/${s.sd}.json`, { soft: 1 }); D.xy = await get(`${s.sd}_xy.json`, { soft: 1 }); };
  const key = { code: s.code };
  if (s.kind === 'offi') {
    D.file = await get(`offi/${s.code}.json`);
    /* 같은 구에서 최근 1년 매매가 가장 많은 건물(이름 있는 곳) */
    const u = D.file.units.filter(x => x.t && !T.util.isJibunName(x.n)).map(x => ({ x, n: x.t.filter(t => String(t[0]) >= '20251201').length })).sort((a, b) => b.n - a.n)[0].x;
    Object.assign(key, { dong: u.d, name: u.n }); s.file = `오피스텔_경기 성남 분당구 ${u.d}`; await lifeAll();
  } else if (s.kind === 'villa') {
    D.file = await get(`villa/${s.code}.json`); D.hist = await get(`villa/h/${s.code}.json`); D.rent = await get(`rent/v/${s.code}.json`, { soft: 1 }); D.ixv = await get('villa/index.json');
    const cand = D.file.b.filter(b => !T.util.isJibunName(b.n)).map(b => { const a = (D.hist.ta[`${b.d}|${b.j}|${b.n}`] || []).filter(t => String(t[0]) >= '20251201' && t[4] !== 1); return { b, n: new Set(a.map(t => t[0])).size }; }).sort((a, b) => b.n - a.n)[0].b;
    Object.assign(key, { dong: cand.d, name: cand.n, j: cand.j }); s.file = `빌라_인천 미추홀구 ${cand.d}`; await lifeAll();
  } else if (s.kind === 'redev') {
    D.file = await get(`villa/${s.code}.json`); D.hist = await get(`villa/h/${s.code}.json`); D.ixv = await get('villa/index.json');
    const zi = await get('redev/zone/index.json'), z = zi.z.find(x => x.g === s.code && x.n === s.zone);
    D.zone = await get(`redev/zone/${z.id}.json`); key.zone = s.zone; await lifeAll(); D.center = D.zone.map && D.zone.map.pt;
  } else if (s.kind === 'house') {
    D.file = await get(`house/${s.code}.json`); D.rent = await get(`rent/d/${s.code}.json`, { soft: 1 }); key.dong = s.dong; await lifeAll();
  } else if (s.kind === 'shop') {
    D.file = await get(`comm/${s.code}.json`); D.bm = await get(`bmap/${s.code}.json`);
    const u = D.file.units.filter(x => /근린생활/.test(x.u)).map(x => ({ x, n: new Set(x.t.filter(t => String(t[0]) >= '20241201' && !(t[5] & 3) && t[1] >= 20).map(t => t[0])).size })).sort((a, b) => b.n - a.n)[0].x;
    Object.assign(key, { dong: u.d, j: u.j }); s.file = `구분상가_부산 해운대구 ${u.d}`; await lifeAll(); D.center = D.bm.dc && D.bm.dc[u.d] ? D.bm.dc[u.d].slice(0, 2) : null;
  } else if (s.kind === 'bldg') {
    D.bm = await get(`bmap/${s.code}.json`); D.file = await get(`comm/${s.code}.json`); key.dong = s.dong; await lifeAll(); D.center = D.bm.dc && D.bm.dc[s.dong] ? D.bm.dc[s.dong].slice(0, 2) : null;
  } else if (s.kind === 'land') {
    D.file = await get(`land/${s.code}.json`); D.ixv = await get('land/index.json'); key.dong = s.dong; D.lifeOn = false;
  } else if (s.kind === 'oneroom') {
    D.rv = await get(`rent/v/${s.code}.json`); D.ro = await get(`rent/o/${s.code}.json`); D.rd = await get(`rent/d/${s.code}.json`, { soft: 1 }); key.dong = s.dong; await lifeAll();
  } else if (s.kind === 'presale') {
    D.file = await get(`presale/${s.code}.json`); const nt = await get('bunyang/notices.json'); D.notices = nt.rows; key.name = s.name;
    const c = D.file.cx.find(x => x.a === s.name); key.dong = c ? c.e : ''; await lifeAll();
  }
  return { D, key };
}

(async () => {
  const sum = [];
  for (const s of SAMPLES) {
    if (ONLY.length && !ONLY.includes(s.kind)) continue;
    try {
      const { D, key } = await load(s);
      const M = T.build(D, s.kind, key);
      if (M.err) { console.log('✗', s.kind, M.err); sum.push({ kind: s.kind, err: M.err }); continue; }
      if (M.fvHit) throw new Error('금지 낱말: ' + M.fvHit);
      const out = await TP.make(M, { PDFLib: PL, fontkit: fk, fonts, biz, now: D.now, sample: true });
      const name = s.file.replace(/[^\w가-힣 .\-]/g, '');
      fs.writeFileSync(path.join(OUT, name + '.pdf'), out.bytes);
      fs.writeFileSync(path.join(CACHE, '_' + name + '.json'), JSON.stringify({ key, M }, null, 1));
      console.log('✓', s.kind, name + '.pdf', out.pages + '쪽', out.missing.length ? '빠진 글자 ' + out.missing.join('') : '');
      sum.push({ kind: s.kind, file: name + '.pdf', pages: out.pages, missing: out.missing });
    } catch (e) { console.log('✗', s.kind, e.stack); sum.push({ kind: s.kind, err: String(e.message) }); }
  }
  fs.writeFileSync(path.join(CACHE, '_summary.json'), JSON.stringify(sum, null, 1));
})();
