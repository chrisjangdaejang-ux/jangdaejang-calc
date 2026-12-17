'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const HY = require('../assets/assistant-hybrid.js');
const TL = require('../assets/assistant-tools.js');
const R = require('../assets/rent-core.js');
const L = require('../assets/loan-core.js');
const M = require('../assets/mine-core.js');
const G = require('../assets/guide-core.js');
const read = name => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'asst-budget', name), 'utf8'));
const ix = read('index.json');
const seoul = read('s00.json').units;
const E = { L, M, G, ix, today: '2026-12-17', loadSido: async sid => sid === 's00' ? seoul : [] };
const original = '현금5억 있는데 대출까지 받아서 살수 있는 집중에 가장 미래가치가 뛰어난 집 추천해줘';
const plan = { cash: 50000, income: 6000, group: 'reg', own: 'none', assume: '연소득 6천만 원·기존 대출 없음 가정' };
const bank = (environment, previousSearch) => HY.create({
  E: environment,
  live: () => true,
  gw: {
    async chat(req, runTool) {
      const r = await runTool('afford', plan);
      const results = [{ tool: 'afford', args: plan, r }];
      if (previousSearch) results.push(previousSearch);
      return { ok: true, results, text: '매수 상한을 계산했어요.' };
    }
  }
});
const chat = (text, environment = E, turns = [], previousSearch) => bank(environment, previousSearch).handle(text, null, { first: true, noPre: true, turns });
const search = output => output.trace.res.find(x => x.tool === 'budget_search');
(async () => {
  // 기존 서울 표본은 고가 위주여서 합성 가격으로 경계를 고정한다.
  const units = seoul.slice(0, 25).map(row => {
    const copy = row.slice();
    copy[6] = row[6].map(v => v > 0 ? Math.round(v / 4) : v);
    return copy;
  });
  const fixture = { ...E, loadSido: async sid => sid === 's00' ? units : [] };
  const raw = await chat(original, fixture);
  const match = search(raw);
  assert.equal(match.args.max, 76900);
  assert.equal(match.args.region, '서울');
  assert.ok(match.r.ok && match.r.total > 0);
  assert.ok(match.r.value.items.every(item => item.price <= 76900));
  assert.match(raw.msgs[0].hy.t, /서울 실거래를 예시/);
  assert.match(raw.msgs[0].hy.t, /3,140만 원/);
  assert.deepEqual(raw.msgs[0].hy.tbl.rows, match.r.tbl.rows);
  const withHistory = await chat(original, fixture, [{ r: 'u', t: '서울에서 보고 있어요' }]);
  assert.doesNotMatch(withHistory.msgs[0].hy.t, /서울 실거래를 예시/);
  const withCap = await chat(original + ' 예산은 7억 원', fixture);
  assert.equal(search(withCap).args.max, 70000);
  const transit = await chat(original + ' 삼성역까지 대중교통 30분 이내', fixture);
  assert.equal(search(transit), undefined);
  const nonres = await chat('현금5억에 대출을 받아 매수할 상가 추천해줘', fixture);
  assert.equal(search(nonres), undefined);
  const empty = await chat(original, { ...fixture, loadSido: async () => [] });
  assert.equal(empty.msgs[0].hy.tbl, undefined);
  const existing = await chat(original, fixture, [], match);
  assert.equal(existing.trace.tools.filter(tool => tool === 'budget_search').length, 1);
  const saleHtml = HY.tblH(raw.msgs[0].hy.tbl, String);
  assert.match(saleHtml, /href="mine\/\?sd=/);
  assert.doesNotMatch(HY.tblH({ rows: [['샘플']], hrefs: ['javascript:alert(1)'] }, String), /href=/);
  const unit = ['노고산동', '시험 오피스텔', '30㎡대', '101-1', 30.7, 0, 3, [], [], [],
    [[20261102, 30.7, 3, 1000, 85, 0]], { xy: [126.9368, 37.5552] }];
  const rental = await TL.run({ tool:'budget_search', args:{deal:'wolse',kind:'offi',region:'마포구',rent_max:150,n:'3'} }, {
    ...E,
    ix: { ...ix, sgg: { ...ix.sgg, '11440': { name:'마포구',sido:'서울' } } },
    loadNR: async (f, g) => g === '11440' ? {to:'202611',units:[unit]} : null
  });
  assert.equal(rental.ok, true, JSON.stringify(rental));
  const address = new URL(rental.tbl.hrefs[0], 'https://example.invalid/').searchParams;
  assert.equal(address.get('k'), 'o');
  assert.equal(address.get('g'), '11440');
  assert.equal(R.groupBld([unit]).get(address.get('d')).name, '시험 오피스텔');
  assert.equal(address.get('b'), '30㎡대');
  assert.match(HY.tblH(rental.tbl, String), /class="hy-property-link"/);
  console.log('매수 예산→실거래 후보 8개 흐름과 부동산 상세 링크 통과');
})().catch(error => { console.error(error); process.exitCode = 1; });
