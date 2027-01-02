/* 지역 아파트 순위가 시세 목록 전체 단지로(대표 12/25 08:12 '지도 통계가 누락된 것처럼 보유 통계 중 반영 안 된 것 모두 반영') — 실행: node tools/asst-rank-full-units-test.js
   예전: AI 도구 region_rank·규칙 순위 카드가 미래가치 점수 단지 파일(sNN.json)만 봐서 시세 목록에만 있는 단지(소규모·거래 드문 단지)가 순위에서 빠짐.
   지금: asst-rank.js unitsFor 가 그 지역 구마다 price/{구}.json(단지 시세 화면과 같은 파일)을 받아 씀 → 점수 파일에 없는 단지도 순위에 들어감,
   구 파일을 못 받으면 점수 파일로(범위 한 줄에 밝힘). 계산 함수(rank)는 그대로라 같은 단지 숫자는 예전과 같음. */
'use strict';
const fs = require('fs'), path = require('path');
const AR = require('../assets/asst-rank.js'), M = require('../assets/mine-core.js'), TL = require('../assets/assistant-tools.js');
const OS = path.join(__dirname, 'fixtures', 'owner-seq');
const ix = JSON.parse(fs.readFileSync(path.join(OS, 'index.json'), 'utf8'));
const S02 = JSON.parse(fs.readFileSync(path.join(OS, 's02.json'), 'utf8')).units;
let ok = 0, bad = 0;
const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 600) : ''); } };

(async () => {
  /* 점수 파일에 없는 단지(시세 목록에만 있음): 수성구 단지 하나를 복사해 이름·값만 바꿈 — 1위가 되도록 평당가 2배 */
  const top = AR.rank(S02, ix.months, M, { metric: 'hi', n: 1, codes: Object.keys(ix.sgg).filter(c => /수성구/.test(ix.sgg[c].name)) }).rows[0];
  const base = top && S02.find(u => u && u[0] === top.code && u[2] === top.apt && u[3] === top.band);
  check('고정 자료: 수성구 거래 단지 있음', !!base); if (!base) { process.exitCode = 1; return; }
  const extra = base.slice(); extra[2] = '시세목록전용단지'; extra[8] = '9999'; extra[6] = base[6].map(v => Math.round(v * 1.2)); extra[9] = 0;
  const byGu = {}; S02.forEach(u => { const g = u[0]; (byGu[g] = byGu[g] || []).push(u.slice(0, 9).concat([u[9] && typeof u[9] === 'object' ? 1 : 0])); });
  byGu[base[0]].push(extra);
  const asked = [];
  const E = { ix, M, loadSido: async sid => (sid === 's02' ? S02 : []), loadAux: async p => { asked.push(p); const m = /^price\/(\d{5})$/.exec(p); return m && byGu[m[1]] ? { units: byGu[m[1]] } : null; } };
  const run = a => TL.run({ tool: 'region_rank', args: a }, E);

  let r = await run({ region: '대구 수성구', metric: 'hi' });
  check('수성구: 시세 목록에만 있는 단지가 1위로 들어감', r.ok && /시세목록전용단지/.test(r.value.rows[0] || ''), r.value);
  check('수성구: 그 구 파일만 받음(price/구 + 기간 끝 날용 price_recent/구 — 12/26 기간 하나 규칙)', asked.filter(p => /^price\//.test(p)).length === 1 && asked.filter(p => /^price\//.test(p))[0] === 'price/' + base[0] && asked.every(p => /^price(_recent)?\/27260$/.test(p)), asked);
  check('근거에 범위 한 줄(시세 목록의 모든 아파트 단지)', (r.basis || []).some(x => /시세 목록의 모든 아파트 단지/.test(x)), r.basis);

  asked.length = 0;
  r = await run({ region: '대구', metric: 'hi' });
  const nGu = Object.keys(ix.sgg).filter(c => ix.sgg[c].sido === '대구광역시').length;
  check('대구 전체: 대구 구 파일을 모두 받음(+ 순위 후보 구의 price_recent)', asked.filter(p => /^price\//.test(p)).length === nGu && asked.every(p => /^price(_recent)?\/27\d{3}$/.test(p)), { asked, nGu });
  check('대구 전체: 시세 목록 단지 1위', r.ok && /시세목록전용단지/.test(r.value.rows[0] || ''), r.value && r.value.rows);

  /* 같은 단지 숫자는 예전(점수 파일)과 같음 — 계산 함수가 같으므로 */
  const old = AR.rank(S02, ix.months, M, { metric: 'hi', n: 500, codes: [base[0]] });
  const neu = AR.rank(byGu[base[0]], ix.months, M, { metric: 'hi', n: 500, codes: [base[0]] });
  const same = old.rows.every(o => { const n = neu.rows.find(x => x.apt === o.apt && x.dong === o.dong && x.jibun === o.jibun); return n && n.price === o.price && n.ppy === o.ppy && n.at === o.at; });
  check('점수 파일에 있던 단지는 값이 그대로(같은 계산 함수)', old.rows.length > 0 && same, { o: old.rows.slice(0, 3), n: neu.rows.slice(0, 3) });

  /* 구 파일을 못 받으면 점수 파일로 + 범위 밝힘 */
  const E2 = Object.assign({}, E, { loadAux: async () => null });
  r = await TL.run({ tool: 'region_rank', args: { region: '대구 수성구', metric: 'hi' } }, E2);
  check('구 파일 실패 → 점수 파일로 답하고 범위를 밝힘', r.ok && !(r.value.rows || []).some(x => /시세목록전용단지/.test(x)) && (r.basis || []).some(x => /점수 대상 단지 파일 기준/.test(x)), r.basis);

  /* 소규모(small): 세대수는 점수 파일에서 붙임 */
  const U = await AR.unitsFor({ kind: 'sgg', id: 's02', codes: [base[0]] }, ix, { gu: c => byGu[c], sido: async () => S02 }, { small: true });
  const withHh = U.units.filter(u => u[9] && typeof u[9] === 'object' && u[9].hh > 0).length, scHh = S02.filter(u => u[0] === base[0] && u[9] && typeof u[9] === 'object' && +u[9].hh > 0).length;
  check('small: 점수 파일 세대수를 같은 단지에 붙임', U.src === 'price' && withHh === scHh, { withHh, scHh });

  /* 화면 연결: 규칙 순위 카드(guide.js)도 같은 함수 */
  const GJ = fs.readFileSync(path.join(__dirname, '..', 'assets', 'guide.js'), 'utf8');
  check('guide.js 순위 카드도 unitsFor(price/구)', /RK\.unitsFor\(rg, IX, \{ gu: c => priceOf\(c\)/.test(GJ) && /const priceOf = g => \{ const p = getJ\('pg' \+ g, DATA \+ 'price\/' \+ g/.test(GJ));
  check('비서 화면 자료 창구 허용 목록에 price/구', require('../assets/asst-data-tools.js').AUX_RE.test('price/27260'));

  console.log(`asst-rank-full-units(순위 전체 단지): ${ok} 통과 · ${bad} 실패`);
  if (bad) process.exitCode = 1;
})();
