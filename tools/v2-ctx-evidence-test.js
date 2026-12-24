/* v2 앞 턴 집예보 도구 값(ctxEv)을 숫자 근거로 — 단지 이름·역할이 맞을 때만 · node tools/v2-ctx-evidence-test.js
   배경: 운영 J2 '앞서 확인한 실거래 중간값 기준 산들마을(서광) 매매−전세 7,500만 원' 문장이 이번 턴에 도구를 다시 안 불렀다고 빠짐.
   독립 검증 12/25 06:33 반례(평면 숫자 근거의 위험): ㉠ 의정부 가상A 값을 '부산 가상B 매매가'로 ㉡ 갭 7,500만 원을 '취득세'로 — 둘 다 막아야 함.
   ① 같은 단지 + 같은 역할(매매·전세·차액) 문장은 남음 ② 다른 단지 이름 → 빠짐 ③ 세금 문장 → 빠짐 ④ 근거 없는 숫자 → 빠짐
   ⑤ 역할이 다름(매매 값을 전세라고) → 빠짐 ⑥ v1(mode 없음)은 ctxEv 를 쓰지 않음 ⑦ 화면(assistant-v2)이 다음 턴에 단지·역할 값만 넘김(지번 없음) */
'use strict';
const LLM = require('../assets/llm-gateway.js'), V2 = require('../assets/assistant-v2.js'), AT = require('../assets/assistant-tools.js');
let fail = 0, n = 0; const check = (k, ok, x) => { n++; if (!ok) { fail++; console.log('✗ ' + k, x !== undefined ? JSON.stringify(x).slice(0, 600) : ''); } else console.log('✓ ' + k); };
const mk = text => LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => {
  if (b.action === 'llmStatus') return { ok: true, live: true };
  return { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.3, step: 'final', text };
} });
const EV = [{ names: ['산들마을(서광)'], vals: { price: 35000, jeonse: 27500, gap: 7500 } }];
const say = async (txt, mode, ev) => { const r = await mk(txt).chat(Object.assign({ text: '취득세까지 포함하면?', turns: [{ r: 'u', t: '의정부 민락동 4억 아파트' }], today: '2026-12-25', tools: [] }, mode ? { mode } : {}, ev ? { ctxEv: ev } : {}), async () => ({ ok: false })); return String((r && r.text) || ''); };
(async () => {
  const good = '앞서 확인한 실거래 중간값 기준으로 산들마을(서광)은 매매 3억 5,000만 원, 전세 2억 7,500만 원이라 차액 7,500만 원이 필요해요.';
  const otherDanji = '집예보 실거래 기준 부산 가상B 매매가는 3억 5,000만 원이에요.';
  const tax = '집예보 계산 결과 취득세는 7,500만 원이에요.';
  const noSrc = '산들마을(서광) 실거래 중간값 기준 매매는 4억 1,000만 원이에요.';
  const roleBad = '산들마을(서광) 실거래 전세 중간값은 3억 5,000만 원이에요.';
  const t1 = await say([good, otherDanji, tax, noSrc, roleBad].join(' '), 'v2', EV);
  check('① 같은 단지 + 같은 역할(매매·전세·차액) 문장은 남음', /차액 7,500만 원이 필요해요/.test(t1), t1);
  check('② 다른 단지(부산 가상B)에 앞 턴 값 → 빠짐', !/가상B/.test(t1), t1);
  check('③ 세금 문장(취득세 7,500만 원) → 빠짐', !/취득세는 7,500/.test(t1), t1);
  check('④ 근거 없는 숫자(4억 1,000만) → 빠짐', !/4억 1,000만/.test(t1), t1);
  check('⑤ 역할이 다름(매매 값을 전세라고) → 빠짐', !/전세 중간값은 3억 5,000만/.test(t1), t1);
  const t6 = await say(good, '', EV);
  check('⑥ v1(mode 없음)은 ctxEv 를 쓰지 않음', !/차액 7,500만 원이 필요해요/.test(t6), t6);
  /* ⑦ 화면: 다음 턴 요청의 ctxEv = 단지 이름·역할 값만(지번·호수 없음) */
  { const TLs = { NAMES: ['budget_search'], TOOLS: AT.TOOLS, checkCall: AT.checkCall, run: async () => ({ ok: true, value: { head: '민락동 후보', items: [{ code: '41150', dong: '민락동', apt: '산들마을(서광)', jibun: '692-1', price: 35000, jeonse_med: 27500, gap_real: 7500 }] }, basis: ['b'] }) };
    let k = 0; const sent = []; const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => {
      if (b.action === 'llmStatus') return { ok: true, live: true }; sent.push(JSON.parse(JSON.stringify(b)));
      const outs = (b.items || []).filter(i => i && i.type === 'function_call_output');
      if (!outs.length && k++ === 0) return { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.3, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c0', name: 'budget_search', arguments: JSON.stringify({ deal: 'sale', region: '의정부시', dong: '민락동', max: 40000 }) }] };
      return { ok: true, live: true, tier: 'luna', model: 'gpt-6-luna', won: 0.3, step: 'final', text: k > 1 ? good : '후보는 산들마을(서광)이에요.' }; } });
    const H = V2.create({ gw, E: { today: '2026-12-25' }, TL: TLs });
    const r1 = await H.handle('의정부 민락동 4억 아파트', null, {}); const n1 = sent.length;
    const r2 = await H.handle('전세 끼고 사면?', null, { turns: [{ r: 'u', t: '의정부 민락동 4억 아파트' }, { r: 'b', t: r1.msgs[0].hy.t }] });
    const st = (sent.slice(n1).find(b => b.start) || {}).start || {};
    check('⑦ 화면이 앞 턴 단지·역할 값으로 문장을 남김 · 그 구조(ctxEv)는 서버로 보내지 않음(화면 안 검사용)', st.ctxEv === undefined && !JSON.stringify(sent.slice(n1)).includes('ctxEv') && /차액 7,500만 원/.test((r2.msgs && r2.msgs[0].hy.t) || ''), { r2: r2 && (r2.msgs ? r2.msgs[0].hy.t : r2) }); }
  /* 독립 검증 07:33 신규 반례 3건(합성) + 지나치게 빼지 않기 */
  { const EVr = [{ names: ['가상A'], vals: { price: 35000, jeonse: 27500, gap: 7500 }, where: ['의정부시', '민락동'], area: 84.9 }];
    const r1 = await say('집예보 실거래 기준 부산 가상A 매매가는 3억 5,000만 원이에요.', 'v2', EVr);
    check('⑧ 반례 ① 같은 이름 다른 지역(부산 가상A) → 빠짐', !/3억 5,000만/.test(r1), r1);
    const r2 = await say('집예보 실거래 기준 가상A가 아니라 가상B 매매가는 3억 5,000만 원이에요.', 'v2', EVr);
    check('⑨ 반례 ② 부정·대조(가상A가 아니라 가상B) → 빠짐', !/3억 5,000만/.test(r2), r2);
    const r3 = await say('집예보 실거래 기준 가상A 매매가는 5,000만 원이에요.', 'v2', EVr);
    check('⑩ 반례 ③ 금액 일부(3억 5,000만의 5,000만) → 빠짐', !/5,000만 원이에요/.test(r3), r3);
    const r4 = await say('앞서 본 의정부시 민락동 가상A 매매 중간값은 3억 5,000만 원이에요. 전세 끼고 사면 가상A 차액은 7,500만 원이에요.', 'v2', EVr);
    check('⑪ 같은 지역·같은 단지·전체 금액은 남음(\'사면\'은 지역 말이 아님)', /3억 5,000만 원이에요/.test(r4) && /차액은 7,500만 원/.test(r4), r4);
    const r5 = await say('가상A 전용 59㎡ 매매 중간값은 3억 5,000만 원이에요.', 'v2', EVr);
    check('⑫ 다른 면적(59㎡ — 앞 턴 84.9㎡)을 말하면 → 빠짐', !/3억 5,000만/.test(r5), r5);
    const EV2 = EVr.concat([{ names: ['가상A'], vals: { price: 41000 }, where: ['부산광역시', '해운대구'], area: 84.9 }]);
    const r6 = await say('집예보 실거래 기준 가상A 매매가는 3억 5,000만 원이에요.', 'v2', EV2);
    check('⑬ 같은 이름이 두 지역에 있고 문장에 지역이 없으면 → 빠짐(어느 단지인지 하나로 정해지지 않음)', !/3억 5,000만/.test(r6), r6); }
  console.log(`\n${n - fail}/${n} 통과`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
