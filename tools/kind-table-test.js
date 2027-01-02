/* 거래 종류 표 하나(assets/trade-list.js KINDS) — 실행: node tools/kind-table-test.js (인터넷 안 씀)
   1/2 #1069: 종류를 여러 곳에 손으로 늘어놓아 토지·단독·통건물·공장이 빠져 새던 것. 표에 종류를 더하거나 어느 한 곳이 빠지면 여기서 실패 */
'use strict';
const A = f => require('../assets/' + f), TL = A('trade-list.js'), PL = A('place-link.js'), DR = A('deal-rank.js'), fs = require('fs'), path = require('path');
let ok = 0, bad = 0; const t = (n, c, d) => { if (c) ok++; else { bad++; console.log('  실패 ' + n, JSON.stringify(d === undefined ? '' : d).slice(0, 400)); } };
const K = TL.KINDS, ks = Object.keys(K), F = 'date,dong,jibun,name,area,floor,amt,d,built,ri'.split(',');
for (const k of ks) { const x = K[k]; t(`${k}: 연도 파일·건물 목록 칸을 적음`, typeof x.y === 'string' && x.y && typeof x.ub === 'string', x); t(`${k}: 전월세면 부동산 종류가 있고 표에 있음`, x.rent ? !!K[x.of] && !K[x.of].rent : x.of === undefined, x.of); }
/* 전월세가 있는 종류마다 짝이 하나 */
for (const k of ['apt', 'offi', 'villa', 'house']) t(`${k}: 전월세 짝 하나`, ks.filter(r => K[r].of === k).length === 1);
/* 순위가 모든 종류를 다룸(분양권은 따로) · 이름이 나옴 */
{ const S = new Set([].concat(...Object.values(DR.KIND).map(x => x.src.map(y => y[0])))); t('순위: 표의 모든 종류(분양권 빼고)', ks.filter(k => !K[k].silv).every(k => S.has(k)), ks.filter(k => !S.has(k))); t('순위: 표에 없는 종류를 쓰지 않음', [...S].every(k => K[k]), [...S]); }
/* 새 모양(맨 뒤 ri)과 옛 모양을 모든 종류가 같은 값으로 읽음 — 리만 더 알게 됨 */
{ const Y = { house: [[20261201, '애월읍', '단독', '1*', 100, 200, '1999', 30000, 0], 'date,dong,type,jibun,area,land,built,amt,d'], hrent: [[20261201, '애월읍', '단독', 50, 1000, 50, 0], 'date,dong,type,area,dep,mon,renew'], comm: [[20261201, '애월읍', '9-1', '제2종근린생활', '', 50, null, 1, 30000, 0, 2001], 'date,dong,jibun,use,zone,area,land,floor,amt,flag,built'], land: [[20261201, '애월읍', '1*', '전', '', 50, 30000, 0], 'date,dong,jibun,jimok,zone,area,amt,flag'], apt: [[20261201, '애월읍', '9-1', '가', 84, 3, 30000, 0, '2001'], 'date,dong,jibun,name,area,floor,amt,d,built'], villa: [[20261201, '애월읍', '9-1', '가', 84, 40, 3, 30000, 0, '다세대'], 'date,dong,jibun,name,area,land,floor,amt,d,type'], offi: [[20261201, '애월읍', '9-1', '가', 30, 3, 9000, 0], 'date,dong,jibun,name,area,floor,amt,d'], rent: [[20261201, '애월읍', '9-1', '가', 84, 3, 9000, 50, 0], 'date,dong,jibun,name,area,floor,dep,mon,renew'] };
  Y.bldg = Y.comm; Y.indu = [Y.comm[0].concat('g'), Y.comm[1] + ',bt']; Y.vrent = Y.orent = Y.rent;
  for (const k of ks) { if (K[k].silv) continue; t(`${k}: 견본이 있음`, !!Y[k]); if (!Y[k]) continue; const [r, f] = Y[k], f0 = f.split(','), a = TL.txRow(k, r, f0), b = TL.txRow(k, r.concat('하귀1리'), f0.concat('ri')), c = TL.txRow(k, r.concat(''), f0.concat('ri')); t(`${k}: 옛·새 모양을 읽음`, a && b && c, [a, b]); if (!a) continue;
    const no = (x, y) => Object.keys(Object.assign({}, x, y)).filter(z => z !== 'dong' && z !== 'ri' && JSON.stringify(x[z]) !== JSON.stringify(y[z])); t(`${k}: 리 말고는 같은 값`, !no(a, b).length && !no(a, c).length, no(a, b)); t(`${k}: 리가 붙음·모름은 모름`, b.dong === '애월읍 하귀1리' && c.ri === '' && c.dong === '애월읍', [b.dong, c]);
    if (k === 'hrent') { const d = TL.txRow(k, r.concat('', '하귀1리'), f0.concat('built', 'ri')); t('hrent: 빈 준공 칸이 있는 모양도', d.dong === '애월읍 하귀1리' && !d.by, d); } } }
/* 링크: 전월세 짝이 표와 같음 */
for (const k of ks.filter(x => K[x].rent && K[x].ub)) { const r = { date: '20261201', dong: '연동', jibun: '9-1', name: '가', area: 50, dep: 1000, mon: 0 }; t(`${k}: 전월세 상세로 이어짐`, /^jeonse\/\?k=[aov]&/.test(PL.rowHref(k, r, '50110', '제주시')) && /^jeonse\//.test(TL.rowLink(k, r, { g: '50110', gu: '제주시' }).href), PL.rowHref(k, r, '50110', '제주시')); }
/* 종류별 파일 이름을 표 밖에 다시 적지 않음 */
for (const f of ['trade-list.js', 'deal-rank.js', 'asst-view.js', 'place-link.js']) { const s = fs.readFileSync(path.join(__dirname, '../assets', f), 'utf8'); t(`${f}: 종류→파일 표를 따로 두지 않음`, !/rent: 'rent\/'[^}]*vrent: 'rent\/v\//.test(s) && !/vrent: 'vrent', orent: 'orent'/.test(s)); }
console.log(`kind-table: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
