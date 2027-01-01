/* 답 글이 조회한 값과 맞는지(2027-01-02 실제 AI 339턴 대조에서 나온 오류) — 실행: node tools/asst-fact-test.js · 고치기 전 코드: ASSETS=다른폴더/assets node tools/asst-fact-test.js
   1 두 곳 비교(광교·동탄 결론 반대) 2 1년 전 비교(앞뒤 바뀜) 3 전세대출 지역 4 남은 대출 5 첫 집 6 월세 세액공제. 가짜 AI 가 일부러 틀리게 쓰고, 고객에게 나가는 글을 봄 */
'use strict';
const K = require('./asst-cond-kit.js'), { A, t, setSec, talk, last, S, T, G, N3, am } = K;
const TB = A('asst-tables.js'), won = v => `${Math.floor(v / 1e4) ? Math.floor(v / 1e4) + '억' : ''}${v % 1e4 ? `${v >= 1e4 ? ' ' : ''}${(v % 1e4).toLocaleString('ko-KR')}만` : ''} 원`;
/* 지역마다 정해진 값 하나(코드로 만듦) */
const H = s => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7), priceOf = (a, k) => 12000 + (H(`${a.region}|${a.dong || ''}|${k}`) % 600) * 100, ratioOf = a => 40 + (H(`${a.region}|${a.dong || ''}|r`) % 400) / 10;
const tab = a => { const r = a.deal === 'rent', p = priceOf(a, r ? 'j' : 's'), n = 20 + H(a.region + 'n') % 300, per = a.months === 12 ? '최근 1년\n2026.01.01~12.31' : '최근 3개월\n2026.10.01~12.31';
  return { ok: true, value: { head: `${a.region} ${a.dong || ''}` }, tradeTables: [{ cap: `${String(a.region).split(' ').slice(1).join(' ')}${a.dong ? ' ' + a.dong : ''} · 아파트 기간별 거래 수·중간값`, months: [a.months || 3], head: r ? ['기간(계약일)', '계약 수', '전세 보증금 중간값(신규 계약)', '월세 중간값(신규 계약 · 보증금·월세)'] : ['기간(계약일)', '거래 수', '거래가 중간값'], rows: [r ? [per, `${n * 3}건`, `${won(p)}\n${n}건 기준`, `3,000만 원 · 월 80만 원\n${n}건 기준`] : [per, `${n}건`, `${won(p)}\n${n}건 기준`]] }], asOf: '2026.12.31 계약' }; };
const lease = a => ({ ok: true, value: { head: `${a.region} 아파트 매매·전월세 대표값` }, tbl: { cap: `${a.region} 대표값`, head: ['항목', '값', '거래 수·기간'], rows: [['매매 가운데값', won(priceOf(a, 's')), '30건 · 최근 3개월'], ['전세가율(같은 건물 짝)', `${ratioOf(a)}%`, '짝 40곳'], ['단순 수익률(연, 같은 건물 짝)', '2.4%', '짝 30곳']] } });
const fake = { area_trades: tab, region_lease: lease }, nm = g => `${g.sido} ${g.name}`, sh = g => g.name.split(' ').pop(), jo = (w, a, b) => ((w.charCodeAt(w.length - 1) - 44032) % 28 > 0 ? a : b), ga = w => w + jo(w, '이', '가');
const call = (tool, g, x) => [tool, Object.assign({ kind: 'apt', region: nm(g), place_src: 'now', place_said: g.name }, x || {})];
(async () => {
  setSec('1 두 곳 비교');
  /* 이름 끝이 서로 다른 시·군·구 짝(중구·동구처럼 같은 이름은 제외) */
  const U = S.filter(g => S.filter(z => sh(z) === sh(g)).length === 1 && sh(g).length >= 3), P = U.map((g, i) => [g, U[(i + 41) % U.length]]);
  let i = 0; for (const [a, b] of P.filter((x, k) => process.env.ALL || k % 3 === 0)) { i++; const kind = ['sale', 'rent', 'ratio'][i % 3], q = `${nm(a)}${jo(nm(a), '이랑', '랑')} ${nm(b)} 아파트 ${{ sale: '매매가', rent: '전세', ratio: '전세가율' }[kind]} 어디가 더 높아?`, tl = kind === 'ratio' ? 'region_lease' : 'area_trades', x = kind === 'rent' ? { deal: 'rent' } : {}, v = g => (kind === 'ratio' ? ratioOf({ region: nm(g) }) : priceOf({ region: nm(g) }, kind === 'rent' ? 'j' : 's')); if (v(a) === v(b)) continue;
    const hi = v(a) > v(b) ? a : b, lo = hi === a ? b : a, W = { sale: '매매 가운데값', rent: '전세 보증금', ratio: '전세가율' }[kind], wrong = i % 2 ? `${W}은 ${ga(sh(lo))} ${sh(hi)}보다 더 높아요.` : `${W}은 ${ga(sh(hi))} ${sh(lo)}보다 낮아요.`, right = `${W}은 ${ga(sh(hi))} ${sh(lo)}보다 더 높아요.`, two = [call(tl, a, x), call(tl, b, x)];
    let r = last(await talk([{ q, calls: two, say: wrong }], { fake })); t(r.text.indexOf(wrong) < 0 && new RegExp(`${sh(hi)}[이가] 더 높아요`).test(r.text), `${sh(a)}·${sh(b)} ${kind}: 반대 결론은 내보내지 않고 계산값으로`, r.text);
    r = last(await talk([{ q, calls: two, say: right }], { fake })); t(r.text.indexOf(right) >= 0 && !r.fix.length, `${sh(a)}·${sh(b)} ${kind}: 맞는 결론은 그대로(다시 쓰게 하지 않음)`, [r.text, r.fix]);
    /* 한쪽이 실패 */
    const f2 = { [tl]: z => (z.region === nm(b) ? { ok: false, why: 'fail' } : fake[tl](z)) }; r = last(await talk([{ q, calls: two, say: right }], { fake: f2 })); t(r.text.indexOf(right) < 0 && new RegExp(sh(b)).test(r.text) && /확인하지 못/.test(r.text), `${sh(b)} 실패 ${kind}: 결론 대신 못 본 곳을 말함`, r.text);
    /* 면적 조건이 다름 */
    if (TB.cmpBad && kind !== 'ratio') { const B = TB.cmpBad(right, TB.points([[a, { area: 59 }], [b, {}]].map(([g, z]) => { const ar = Object.assign({ kind: 'apt', region: nm(g) }, x, z); return { tool: tl, args: ar, said: g.name, r: fake[tl](ar) }; }), q0 => Object.assign({}, q0.args, { region: undefined }))); t(B.length === 1 && B[0].t === 'none', `${sh(a)} 59㎡ · ${sh(b)} 전체 ${kind}: 조건이 달라 결론을 내지 않음`, B); }
    /* 숫자의 주인 바뀜(문장·표) */
    if (kind !== 'ratio') { const say = `${sh(a)}는 가운데값이 ${won(v(b))}이고 ${sh(b)}는 ${won(v(b))}이에요.`, tb = `| 지역 | 가운데값 |\n|---|---|\n| ${sh(a)} | ${won(v(b))} |\n| ${sh(b)} | ${won(v(b))} |`; r = last(await talk([{ q, calls: two, say: say + '\n\n' + tb }], { fake })); t(r.text.indexOf(say) < 0 && r.text.indexOf(`| ${sh(a)} | ${won(v(b))}`) < 0 && r.text.indexOf(`| ${sh(b)} | ${won(v(b))}`) >= 0, `${sh(a)} 값으로 ${sh(b)} 값을 쓴 문장·줄은 빠짐`, r.text); } }
  /* 앞 대화에서 본 곳과 견줌 */
  for (const [a, b] of P.filter((x, k) => k % 6 === 0)) { const v = g => priceOf({ region: nm(g) }, 's'); if (v(a) === v(b)) continue; const hi = v(a) > v(b) ? a : b, lo = hi === a ? b : a, wrong = `가운데값은 ${ga(sh(lo))} ${sh(hi)}보다 더 비싸요.`;
    const r = last(await talk([{ q: `${nm(a)} 아파트 시세`, calls: [call('area_trades', a)] }, { q: `${nm(b)}랑 비교하면?`, calls: [call('area_trades', b)], say: wrong }], { fake })); t(r.text.indexOf(wrong) < 0 && new RegExp(`${sh(hi)}[이가] 더 높아요`).test(r.text), `앞에서 본 ${sh(a)}과 견줌`, r.text); }
  { /* 실제로 틀렸던 말(광교 = 영통구 전체 값) */ const dt = { kind: 'apt', deal: 'rent', region: '경기도 화성시 동탄구', dong: '동탄', months: 12, place_src: 'now', place_said: '동탄' }, yt = { kind: 'apt', deal: 'rent', region: '경기도 수원시 영통구', months: 12, place_src: 'wider', place_said: '광교' }, say = '동탄은 전세 보증금 중간값이 3억 3,000만 원이고 광교는 3억 3,000만 원이에요. 광교가 더 낮지만, 평형이 다를 수 있어요.';
    const r = last(await talk([{ q: '경기 화성시 동탄 아파트 전세 최근 1년', calls: [['area_trades', dt]] }, { q: '수원 광교랑 비교하면?', calls: [['area_trades', yt]], say }], { fake })); t(r.text.indexOf('광교가 더 낮') < 0, 'L20-4 구 전체 값으로는 광교·동탄 결론을 내지 않음', r.text); t(!r.ran.some(x => !x[1].dong), 'L20-4 영통구 전체로는 조회하지 않고 광교로 다시 부르게', r.ran); }

  setSec('2 1년 전 비교');
  const yo = (a, b, c, d) => ({ area_trades: z => { const r = tab(z); r.value.yoy_pairs = [{ k: '거래가 가운데값', ago: won(a), now: won(b), pct: Math.round((b / a - 1) * 1000) / 10 }, { k: '전용 3.3㎡당 가운데값', ago: won(c), now: won(d), pct: Math.round((d / c - 1) * 1000) / 10 }]; return r; } });
  for (const g of S.filter((x, k) => k % (process.env.ALL ? 1 : 4) === 0)) { const a = priceOf({ region: nm(g) }, 'a'), b = a + 1850, c = 2000 + H(g.code) % 900, d = c - 104, q = `${nm(g)} 아파트 시세는 이전보다 올랐나요?`, pc = Math.round((b / a - 1) * 1000) / 10, one = async say => last(await talk([{ q, calls: [call('area_trades', g)], say }], { fake: yo(a, b, c, d) }));
    const W = `거래가 가운데값은 ${won(b)}에서 ${won(a)}으로 ${pc}% 높아졌어요.`, R = `거래가 가운데값은 ${won(a)}에서 ${won(b)}으로 ${pc}% 높아졌어요.`, TW = `| 기준 | 최근 기간 | 1년 전 같은 기간 |\n|---|---|---|\n| 거래가 | ${won(b)} | ${won(a)} |\n| 전용 3.3㎡당 | ${won(c)} | ${won(d)} |`;
    let r = await one(W); t(r.text.indexOf(W) < 0 && r.text.indexOf(`1년 전 같은 기간 ${won(a)}에서 최근 ${won(b)}`) >= 0, `${g.name} 앞뒤가 바뀐 문장을 바로잡음`, r.text);
    r = await one(R); t(r.text.indexOf(R) >= 0 && !r.fix.length, `${g.name} 맞는 문장은 그대로`, [r.text, r.fix]);
    r = await one(R + '\n\n' + TW); t(new RegExp(`전용 3\\.3㎡당 \\|\\s*${won(d)}\\s*\\|\\s*${won(c)}`).test(r.text), `${g.name} 표의 최근·1년 전 칸이 바뀐 줄을 바로잡음`, r.text);
    r = await one('거래가 가운데값은 1년 전보다 낮아졌어요.'); t(r.text.indexOf('낮아졌') < 0, `${g.name} 숫자 없이 방향만 틀린 문장`, r.text); }

  setSec('3 전세대출 지역');
  const JL = A('asst-tool-jeonse.js'), EE = { G, sggList: S, sidoList: K.SD, today: '2027-01-02', ADJ: K.ADJ };
  for (const g of S) for (const rg of ['metro', 'local', undefined]) { const r = await T.TOOLS.jeonse_loan.run({ deposit: 18000, gu: nm(g), region: rg }, EE), v = r.ok ? r.value.calcView.inputs[1].value.split(' · ')[0] : r.why, want = /^(11|28|41)/.test(g.code) ? '수도권' : '수도권 밖'; t(v === want, `${nm(g)} (AI 가 ${rg}) → ${want}`, v); }
  for (const [x, want] of [[{ code: '26350', region: 'metro' }, '수도권 밖'], [{ gu: '부산', region: 'metro' }, '수도권 밖'], [{ gu: '수원', region: 'local' }, '수도권'], [{ region: 'local' }, '수도권 밖']]) { const r = await T.TOOLS.jeonse_loan.run(Object.assign({ deposit: 18000 }, x), EE); t(r.ok && r.value.calcView.inputs[1].value.split(' · ')[0] === want, `V2-0 ${JSON.stringify(x)}`, r.why); }

  setSec('4 남은 대출');
  const DS = A('asst-deal-scope.js'); for (const v of ['1억', '1억 5천', '2억', '3억 2천', '7억']) for (const w of ['대출', '주담대', '기존 대출', '은행 대출']) for (const e of ['갚고 있어요', '갚는 중이에요']) { const R = DS.amountsOf(`${w} ${v} ${e}`, G).map(x => x.role); t(R[0] === 'debt', `${w} ${v} ${e} → 남은 대출`, R); }
  for (const [q, w] of [['대출 월 120만 원 갚고 있어요', 'debtMon'], ['1년에 6천만 원 갚고 있어요', 'debtPay'], ['대출 원리금 6천만 원 갚아요', 'debtPay'], ['대출 600만 원씩 매년 갚아요', 'debtPay']]) t((DS.amountsOf(q, G)[0] || {}).role === w, q, DS.amountsOf(q, G));

  setSec('5 첫 집');
  for (const [q, said] of [['생애 처음으로 4억짜리 빌라 사요. 취득세는?', '생애 처음으로'], ['평생 첨 집 사는데 4억이에요 취득세요', '평생 첨 집 사는데'], ['첫 집 4억 빌라 취득세', '첫 집'], ['집을 산 적이 한 번도 없어요. 4억 빌라 취득세 얼마', '집을 산 적이 한 번도 없어요']]) { const r = last(await talk([{ q, calls: [['acq_tax', { kind: 'villa', price: 40000, first: 'y', houses: 1, own_said: said, amounts: [am(40000, 'price', q.replace(/[.?!].*$/, ''))] }]] }], {})), c = (r.ran.find(x => x[0] === 'acq_tax') || [])[1] || {}; t(c.first === 'y', `V13 '${said}' → 첫 집을 지우지 않음`, r.why.slice(0, 300)); }
  for (const g of N3.slice(0, 40)) { const r = last(await talk([{ q: `${nm(g)} 4억 빌라 취득세 얼마예요?`, calls: [['acq_tax', { kind: 'villa', price: 40000, first: 'y', houses: 1, own_said: '', amounts: [am(40000, 'price', '4억 빌라')] }]] }], {})), c = (r.ran.find(x => x[0] === 'acq_tax') || [])[1] || {}; t(c.first !== 'y', `${g.name} 말하지 않은 첫 집은 넣지 않음`, c); }

  setSec('6 월세 세액공제');
  const ER = Object.assign(require('./assistant-eval/run.js').envOf(), { rules: require('./assistant-eval/run.js').rulesOf() });
  for (const q of ['월세 세액공제가 뭐예요? 조건 알려 주세요', '월세 세액공제 받을 수 있어요?', '월세 연말정산 세액공제 얼마나 돌려받아요']) { const r = await T.run({ tool: 'rule_info', args: { q } }, ER), s = JSON.stringify(r); t(r.ok && /8천만 원/.test(s) && /17%/.test(s) && /2025년/.test(s) && /nts\.go\.kr/.test(s) && !/반환보증/.test(s), q, s.slice(0, 300)); }
  K.finish('글과 값 맞춤');
})();
