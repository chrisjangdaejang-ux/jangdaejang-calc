// engine PR #265(ChatGPT, #168): '그·이·저'로 시작하는 실제 지명(이천시·이문동·이매동·저전동)이 지시어로 빠져 이어 묻기가 안 되던 것
const { follow } = require('../assets/asst-ctx.js');
const now = Date.parse('2026-12-09T20:00:00+09:00');
const log = [{ who: 'bot', at: now - 1000, cx: { kind: 'region', rg: { n: '송파구' }, deal: 'jeonse' } }];
const cases = [
  ['이천시는?', '이천시 아파트 전세 시세'], ['이문동은요?', '이문동 아파트 전세 시세'], ['이매동 매매는?', '이매동 아파트 매매 시세'],
  ['저전동은?', '저전동 아파트 전세 시세'], ['수원시는?', '수원시 아파트 전세 시세'], ['그동은?', null], ['이구는?', null],
  ['그 동은?', null], ['이 구는?', null], ['저 동은?', null], ['그쪽 동은?', null], ['이곳 동은?', null],
];
let ok = 0;
for (const [q, want] of cases) { const got = (follow(q, log, now) || {}).t || null; if (got === want) ok++; else console.log('FAIL', q, got, want); }
console.log(`asst-region-168: ${ok}/${cases.length}`);
if (ok !== cases.length) process.exit(1);

// engine PR #266(ChatGPT, #168): 지역 시세에서 거래 유형만 바꿀 때 앞 면적대 유지(송파구 59㎡ → '그럼 전세는?')
const band = [
  ['59㎡대', '그럼 전세는?', '송파구 59㎡ 아파트 전세 시세'], ['84㎡대', '월세는?', '송파구 84㎡ 아파트 월세 시세'],
  ['114㎡대', '매매는?', '송파구 114㎡ 아파트 매매 시세'], ['', '그럼 전세는?', '송파구 아파트 전세 시세'],
  ['84㎡대', '59㎡는 전세 얼마?', '송파구 59㎡ 전세 시세'],
];
let ok2 = 0;
for (const [b, q, want] of band) { const lg = [{ who: 'bot', at: now - 1000, cx: { kind: 'region', rg: { n: '송파구' }, band: b, deal: 'sale' } }]; const got = (follow(q, lg, now) || {}).t || null; if (got === want) ok2++; else console.log('FAIL', b, q, got, want); }
console.log(`asst-region-band-266: ${ok2}/${band.length}`);
if (ok2 !== band.length) process.exit(1);
