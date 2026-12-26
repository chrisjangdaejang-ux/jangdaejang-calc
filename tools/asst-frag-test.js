/* 조각 입력 되묻기 시험(대표 12/25 20:04 '가평에.' · 사용자 점검 P1-5 '?' · P1-6 '가평'): node tools/asst-frag-test.js
   v1(assistant-hybrid)·v2(assistant-v2) 둘 다: 지역 이름만·물음표만이면 AI·도구 호출 없이 짧게 되묻고, 앞 대화 주제(청약)를 붙이지 않음.
   '강남구는?'(앞 질문을 그 지역으로)·비서가 지역을 물은 뒤의 지역 답·보통 질문은 되묻지 않음 */
'use strict';
const V2 = require('../assets/assistant-v2.js'), HB = require('../assets/assistant-hybrid.js'), B = require('../assets/bjd.json');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x !== undefined ? JSON.stringify(x) : ''); } };
const F = (s, p) => HB.FRAG(s, B, p);   // FRAG 는 v1 전용(12/26 assistant-hybrid.js 로 옮김)
t(F('가평에.', 1) && F('가평에.', 1).name === '가평군' && /경기도 가평군에서 무엇을 알아볼까요/.test(HB.fragMsg(F('가평에.', 1)).hy.t), "'가평에.' → 경기도 가평군에서 무엇을 알아볼까요?");
t(HB.fragMsg(F('가평', 0)).hy.quick.some(q => /전원주택/.test(q[0])), '군 지역 되묻기에 전원주택 짓는 비용 단추');
t(F('?', 0) && F('?', 0).kind === 'empty', "'?'만 → 되묻기");
t(F('해운대에서', 1) && F('해운대에서', 1).full === '부산광역시 해운대구', "'해운대에서' → 부산광역시 해운대구");
t(F('부산', 0) && F('부산', 0).sido, "'부산' → 시·도 되묻기");
t(F('강남구는?', 1) === null, "'강남구는?'(앞 대화 있음) → AI 로");
for (const s of ['가평에 전원주택 지을려면', '부산 해운대구 아파트', '네', '좋아요', '3년 보유면?']) t(F(s, 1) === null, `보통 말은 그대로: ${s}`);
(async () => {
  let calls = 0;
  const gw = { chat: async () => { calls++; return { ok: true, text: '가평군 청약·신혼부부 특별공급 안내 …', live: true }; }, status: async () => ({ live: true }) };
  const E = { today: '2026-12-25' };
  const turns = [{ r: 'u', t: '결혼 2년 차 분당 살고 통장 7년 2개월이야 청약 가능해?' }, { r: 'b', t: '청약 가점은 무주택 기간·부양가족·통장 기간으로 정해져요. 생년월일은요?' }];
  const R1 = await HB.create({ gw, E }).handle('가평에.', null, { first: 1, live: true, turns });
  const m1 = R1 && R1.msgs && R1.msgs[0];
  t(m1 && m1.hy && /가평군에서 무엇을 알아볼까요/.test(m1.hy.t) && !/청약/.test(m1.hy.t) && calls === 0, 'v1: 앞 대화 청약이 있어도 가평에. → 되묻기 · AI 호출 0회', { t: m1 && m1.hy && m1.hy.t, calls });
  const R2 = await HB.create({ gw, E }).handle('?', null, { first: 1, live: true, turns });
  t(R2 && R2.msgs[0].hy.frag && calls === 0, "v1: '?' → 되묻기(표·AI 없음)");
  const turns2 = [{ r: 'u', t: '전세 시세 알려 줘' }, { r: 'b', t: '어느 지역을 보실까요?' }];
  const R3 = await HB.create({ gw, E }).handle('가평', null, { first: 1, live: true, turns: turns2 }).catch(() => null);
  t(!(R3 && R3.msgs && R3.msgs[0] && R3.msgs[0].hy && R3.msgs[0].hy.frag), '비서가 지역을 물은 뒤 지역 답 → 되묻지 않음');
  { let c2 = 0; const H2 = V2.create({ gw: { chat: async () => { c2++; return { ok: true, text: 'x' }; } }, E });
    const R4 = await H2.handle('가평에.', null, { turns });
    t(R4 && R4.msgs && R4.msgs[0].hy.v2 === 1 && !R4.msgs[0].hy.frag && c2 === 1, 'v2: 가평에. → 규칙 되묻기 없이 AI 가 이해(대표 12/26 질문 가로채기 제거 — FRAG 는 AI 장애 때 v1 에서만)', R4 && R4.msgs && R4.msgs[0].hy); }
  console.log(`asst-frag: ${ok} ok, ${bad} fail`);
  if (bad) process.exit(1);
})();
