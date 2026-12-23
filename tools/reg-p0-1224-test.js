/* ChatGPT 독립 QA(engine #279 12/24 07:06) 반례 회귀 — 가짜 값만.
   ① 신탁된 집(선순위 0원)인데 '내 보증금 순서' 참고 계산이 '이 가정에서는 보증금 전액이 남아요'(초록) — 신탁·판독 불완전·대상(표제부) 미확인이면 회수액을 계산하지 않음
   ② 신탁원부 임대 조항: '동의가 필요하다'와 '필요 없다'를 같은 판정 · 개인 수탁자를 신탁회사로 단정
   실행: node tools/reg-p0-1224-test.js — CI(tools/*-test.js) 자동 포함 */
'use strict';
const path = require('path');
const G = require('../assets/guard-core.js');
const C = require('../assets/doc-check.js');
let pass = 0, fail = 0; const bad = [];
const ok = (n, c, d) => { if (c) pass++; else { fail++; if (bad.length < 25) bad.push(n + (d !== undefined ? ' ' + JSON.stringify(d).slice(0, 400) : '')); } };
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (r, a) => a[Math.floor(r() * a.length)];

/* ---------- 화면 없이 render() 돌리기(가짜 상자) ---------- */
global.window = global; global.JDJ_GUARD = G; global.document = global.document || { getElementById: () => ({}), createElement: () => ({ style: {} }), head: { appendChild() {} } };
require('../assets/reg-upload.js');
const RU = global.JDJ_REGUP;
function fakeBox() {
  const els = {}, box = { innerHTML: '' };
  box.querySelector = sel => {
    if (els[sel]) return els[sel];
    const id = /^#(\w+)$/.exec(sel), v = id ? new RegExp(`id="${id[1]}"[^>]*value="([^"]*)"`).exec(box.innerHTML) : null;
    return (els[sel] = { value: v ? v[1] : '', innerHTML: '', addEventListener() {} });
  };
  return box;
}
function simOut(text, price, dep) {
  const reg = G.parseText(text), box = fakeBox();
  const sum = RU.render(box, reg, { price: () => price, dep: () => dep });
  return { sum, out: box.querySelector('[data-sim-out]').innerHTML };
}
const HEAD = '등기사항전부증명서(말소사항 포함) - 집합건물\n고유번호 0000-0000-000000\n열람일시 : 2026년12월23일 10시00분\n【 표 제 부 】 ( 1동의 건물의 표시 ) 가상시 가상구 시험동 1 가상아파트 제101동\n【 갑 구 】 ( 소유권에 관한 사항 ) 순위번호 등기목적 접수 등기원인 권리자 및 기타사항\n1 소유권이전 2015년2월8일 제1001호 매매 소유자 김가상\n';
const END = '\n-- 이 하 여 백 --';
for (let i = 1; i <= 600; i++) {
  const r = rng(i * 31 + 9);
  const trust = pick(r, ['none', 'live', 'live', 'cancel']), lien = pick(r, [0, 0, 5000, 12000]), corp = r() < 0.6;
  let g = HEAD, n = 1;
  if (trust !== 'none') { g += `${++n} 신탁 2016년3월4일 제1002호 신탁 수탁자 ${corp ? '가상신탁주식회사' : '박가상'} 신탁원부 제2016-${i}호\n`; if (trust === 'cancel') g += `${++n} ${n - 1}번신탁등기말소 2018년5월6일 제1003호 신탁재산의귀속\n`; }
  const eul = lien ? `【 을 구 】 ( 소유권 이외의 권리에 관한 사항 ) 순위번호 등기목적 접수 등기원인 권리자 및 기타사항\n1 근저당권설정 2019년1월2일 제2001호 설정계약 채권최고액 금${(lien * 10000).toLocaleString('en-US')}원 근저당권자 가상은행` : '【 을 구 】 ( 소유권 이외의 권리에 관한 사항 ) 기록사항 없음';
  const price = pick(r, [30000, 60000, 90000]), dep = pick(r, [10000, 20000, 30000]);
  const x = simOut(g + eul + END, price, dep), live = trust === 'live';
  if (live) ok(`#${i} 신탁(${corp ? '회사' : '개인'}) 선순위 ${lien} → 회수액 계산 안 함`, /신탁된 집이라 돌려받을 금액을 계산하지 않았어요/.test(x.out) && !/전액|돌려받을 수 있는 보증금/.test(x.out), x.out.slice(0, 120));
  else ok(`#${i} 신탁 ${trust} 선순위 ${lien} → 계산함`, /돌려받을 수 있는 보증금/.test(x.out), x.out.slice(0, 160));
  ok(`#${i} 신탁이면 자동 입력 막힘`, !live || x.sum.fillBlock);
}
/* 판독 불완전(을구 금액 못 읽음)·대상 미확인(표제부 쪽 가운데 빠짐)도 계산 안 함 */
{
  const t = HEAD + '【 을 구 】 ( 소유권 이외의 권리에 관한 사항 ) 순위번호 등기목적 접수 등기원인\n1 근저당권설정 2019년1월2일 제2001호 설정계약 채권최고액 금1?0,000,000원 근저당권자 가상은행' + END;
  const x = simOut(t, 60000, 20000); ok('을구 금액 못 읽음 → 계산 안 함', /확정할 수 없어요/.test(x.out), x.out);
}

/* ---------- 신탁원부 임대 조항 ---------- */
const NEED = ['위탁자는 수탁자의 사전 승낙 없이 임대차 계약을 할 수 없다', '임대차 계약은 수탁자 및 우선수익자의 동의를 받아야 한다', '위탁자가 임대하는 경우 우선수익자의 승인을 얻어야 한다', '수탁자의 동의 없이는 임대할 수 없음', '임대차는 수탁자의 서면 동의를 요한다', '전세 계약은 우선수익자 동의가 필요하다'];
const NONEED = ['위탁자는 수탁자의 동의 없이 임대할 수 있다', '위탁자의 임대차 계약은 수탁자의 동의를 요하지 아니한다', '임대차 계약에는 수탁자의 동의가 필요 없다', '전세 계약은 우선수익자 승낙 없이 할 수 있다'];
const NAMES = [['가상신탁주식회사', 'corp'], ['(주)가상자산신탁', 'corp'], ['김가상', 'person'], ['박가상', 'person']];
NAMES.forEach(([nm, k]) => {
  NEED.forEach(c => { const R = C.read('trust', `신탁원부 제2024-1호 수탁자 ${nm} 위탁자 이가상. ${c}.`); ok(`필요: ${c} / ${nm}`, R.f.some(f => f.lv === 'r' && /동의가 필요하다/.test(f.t)) && !R.f.some(f => /필요 없다/.test(f.t)) && R.who === k, [R.f, R.who]);
    if (k === 'person') ok(`개인 수탁자를 신탁회사로 단정하지 않음 / ${nm}`, !/수탁자\(신탁회사\)/.test(JSON.stringify(R.f)) && /신탁회사로 단정하지 않아요/.test(R.f[0].s)); });
  NONEED.forEach(c => { const R = C.read('trust', `신탁원부 수탁자 ${nm} 위탁자 이가상. ${c}.`); ok(`불필요: ${c} / ${nm}`, !R.f.some(f => f.lv === 'r') && R.f.some(f => f.lv === 'y' && /필요 없다는 조항으로 읽혀요 — 원문 확인/.test(f.t)), R.f); });
  NEED.forEach(a => NONEED.forEach(b => { const R = C.read('trust', `수탁자 ${nm}. ${a}. ${b}.`); ok(`엇갈림: ${a} + ${b}`, R.f.some(f => f.lv === 'n' && /확정하지 못했어요/.test(f.t)) && !R.f.some(f => f.lv === 'r' || /필요 없다는/.test(f.t)), R.f); }));
});
{ const R = C.read('trust', '신탁원부 수탁자 및 우선수익자 임대 관련 조항'); ok('수탁자 이름 못 찾음 → 단정 안 함', R.who === '' && /개인일 수도/.test(R.f[0].s), R); }
ok('신탁원부 설명에 신탁회사 단정 없음', !/주인은 신탁회사\(수탁자\)/.test(JSON.stringify(C.KINDS.trust)));

bad.forEach(b => console.log('실패:', b));
console.log(`ChatGPT 12/24 반례(신탁 회수 계산·신탁원부 동의 조항): ${pass} 통과 · ${fail} 실패`);
if (fail) process.exitCode = 1;
