/* 등기부 진단 결과 보고서(assets/reg-report.js) 시험 — 가짜 데이터만(가상구·시험동·가상아파트, 지어낸 시세·건축물대장).
   보는 것: ① 결론·기준일·말소 제외 ② 3영역(판독 불가면 '확인 필요', 가처분은 소유권 영역) ③ 예상 경매가 = 우리 실거래 시세 × 가정 + 근거(건수·기간·평)
   ④ 3조건 ⑤ 최우선변제(지역·담보 설정일 기준 표) ⑥ HUG·HF·SGI ⑦ 공적 전세대출 ⑧ 매물 요약(건물 용도 = 건축물대장) ⑨ 말소 줄·원본 대조 ⑩ 재확인·고지
   + 안전: 판독 불가에서 '양호'·'없어요'·'모두 돌려받아요' 단정 0건 · 서류 글자·동·지번·이름은 자료 요청 주소에 들어가지 않음 · 경쟁 앱 이름 없음 */
const fs = require('fs'), path = require('path');
const G = require('../assets/guard-core.js');
const RR = require('../assets/reg-report.js');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) pass++; else { fail++; console.log('실패:', n, d !== undefined ? JSON.stringify(d).slice(0, 700) : ''); } };
const FX = n => fs.readFileSync(path.join(ROOT, 'tools/fixtures/reg-failsafe', n), 'utf8');
RR.hook(G);
const run = (text, st, L) => { const reg = G.parseText(text), sum = G.summary(reg), rep = G.regReport(sum, {}), m = RR.model(reg, sum, rep, st || {}, L || {}); return { reg, sum, rep, m, h: RR.html(m, L || {}, st || {}, reg, sum) }; };
const area = (m, k) => m.A.find(a => a.k === k);
const rowOf = (m, id) => [].concat.apply([], m.A.map(a => a.rows)).find(r => r.id === id);

/* ---------- 표제부·주소 ---------- */
const VAR = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/reg-variants/fixtures/apt-basic.pdf.json'), 'utf8')).a.text;
{ const t = RR.title(VAR);
  ok('표제부: 집합건물·주소·전유 84.97㎡·아파트', t.kind === '집합건물' && /시험동 123 가상아파트 제101동 제1001호/.test(t.addr) && t.area === 84.97 && t.use === '아파트', t);
  const p = RR.addrParts(t.addr);
  ok('주소 나누기: 서울특별시 / 가상구 / 시험동 / 123 / 가상아파트', p.sido === '서울특별시' && p.sgg === '가상구' && p.dong === '시험동' && p.jibun === '123' && p.name === '가상아파트', p);
  const q = RR.addrParts('경기도 수원시 팔달구 인계동 1000-2 가상빌 제3층 제301호');
  ok('주소 나누기: 시+구 두 칸 · 지번 1000-2', q.sgg === '수원시 팔달구' && q.dong === '인계동' && q.jibun === '1000-2' && q.name === '가상빌', q);
  const r = RR.addrParts('경기도 남양주시 와부읍 도곡리 12 가상아파트 제1동 제101호');
  ok('주소 나누기: 읍·리', r.dong === '와부읍 도곡리' && r.jibun === '12', r);
}
/* hook: 표제부는 보이지 않는 칸 — JSON 으로 나가지 않음 */
{ const reg = G.parseText(VAR);
  ok('hook: reg.title 붙음', reg.title && reg.title.area === 84.97);
  ok('hook: JSON 에 표제부 주소 없음(보이지 않는 칸)', !/가상아파트 제101동/.test(JSON.stringify(reg)) && Object.keys(reg).indexOf('title') < 0);
  ok('hook: 두 번 감싸지 않음', (RR.hook(G), G.parseText.__rr === 1));
}
/* ---------- 최우선변제 지역·기준 ---------- */
{ const z = s => RR.zoneOf(RR.addrParts(s));
  ok('지역: 서울 → seoul', z('서울특별시 강남구 청담동 1').z === 'seoul');
  ok('지역: 수원시 → 과밀억제권역', z('경기도 수원시 팔달구 인계동 1').z === 'over');
  ok('지역: 용인시 → 과밀 등(over)', z('경기도 용인시 수지구 풍덕천동 1').z === 'over');
  ok('지역: 안산시 → metro', z('경기도 안산시 단원구 고잔동 1').z === 'metro');
  ok('지역: 부산 기장군 → 그 밖(군 제외)', z('부산광역시 기장군 기장읍 대라리 1').z === 'etc');
  ok('지역: 대전 서구 → metro', z('대전광역시 서구 둔산동 1').z === 'metro');
  ok('지역: 인천 연수구 → 확정 못 함(경제자유구역)', z('인천광역시 연수구 송도동 1').sure === false);
  ok('지역: 남양주 → 확정 못 함(일부 동)', z('경기도 남양주시 별내동 1').sure === false);
  ok('지역: 강원 → 그 밖', z('강원특별자치도 춘천시 효자동 1').z === 'etc');
}
{ const L0 = FX('normal-lien.txt').replace('가상특별시', '서울특별시').replace('가상특별시', '서울특별시');
  const reg = G.parseText(L0);
  ok('최우선변제 기준 날짜 = 살아 있는 근저당 2021-05-03', RR.baseDate(reg) === '2021-05-03', RR.baseDate(reg));
  const S1 = RR.smallPrio({ zone: { z: 'seoul', sure: true }, dep: 10000, sale: 40000, at: '2021-05-03', use: '아파트' });
  ok('최우선변제: 2021.5.11 이전 담보 → 2018.9.18 기준(서울 1억 1천만·3,700만)', S1.cap === 11000 && S1.amt === 3700 && S1.lv === 'g' && S1.get === 3700, S1);
  const S2 = RR.smallPrio({ zone: { z: 'seoul', sure: true }, dep: 16000, sale: 60000, at: '', use: '아파트' });
  ok('최우선변제: 담보 없음 → 현행(서울 1억 6,500만 이하 → 5,500만)', S2.cap === 16500 && S2.get === 5500 && S2.lv === 'g', S2);
  const S3 = RR.smallPrio({ zone: { z: 'seoul', sure: true }, dep: 20000, sale: 60000, at: '2024-01-01' });
  ok('최우선변제: 보증금이 기준 초과 → 대상 아님(주의)', S3.lv === 'y' && /대상\(1억 6,500만 원 이하\)이 아니에요/.test(S3.t), S3.t);
  const S4 = RR.smallPrio({ zone: { z: 'over', sure: true }, dep: 5000, sale: 6000, at: '2023-03-01', use: '다세대주택' });
  ok('최우선변제: 경매가 절반 한도(6,000만 → 3,000만)', S4.get === 3000, S4);
  const S5 = RR.smallPrio({ zone: { z: 'metro', sure: true }, dep: 5000, sale: 30000, at: '2019-01-01' });
  ok('최우선변제: 원문 미확인 기간·지역은 금액을 지어내지 않음', S5.lv === 'n' && !S5.get, S5);
  const S6 = RR.smallPrio({ zone: { z: 'seoul', sure: true }, dep: 5000, sale: 30000, at: '2016-01-01' });
  const S7 = RR.smallPrio({ zone: { z: 'seoul', sure: true }, dep: 5000, sale: 30000, at: '2016-01-01', unsure: true, use: '아파트' });
  ok('최우선변제: 판독 불가면 기준 날짜(2018 이전) 문장도 단정하지 않음', S7.lv === 'n' && /확정할 수 없어요/.test(S7.t), S7.t);
  ok('최우선변제: 2018.9.18 이전 담보 → 원문 확인 안내', S6.lv === 'n' && /2018년 9월 18일보다 이전/.test(S6.t), S6.t);
  ok('최우선변제 표: 현행 4지역 금액 = 시행령 원문(2023.2.21)', JSON.stringify(RR.SMALL[0].v) === JSON.stringify({ seoul: [16500, 5500], over: [14500, 4800], metro: [8500, 2800], etc: [7500, 2500] }));
  ok('최우선변제 출처: 국가법령정보센터 링크·확인일', /law\.go\.kr/.test(RR.LAW.u) && /^\d{4}-\d{2}-\d{2}$/.test(RR.LAW.at));
}
/* ---------- 3영역 · 결론 ---------- */
{ const x = run(FX('normal.txt'));
  ok('정상: 결론 양호(g) · 3영역 모두 양호', x.m.V.lv === 'g' && x.m.A.every(a => a.lv === 'g'), [x.m.V, x.m.A.map(a => a.k + a.lv)]);
  ok('정상: 결론 카드에 기준일·말소 제외 문구', /2026\.12\.23 열람 기준/.test(x.h) && /지워진\(말소\) 기록은 판단에서 뺐어요/.test(x.h));
  ok('정상: 집 담보 대출 "없어요"', rowOf(x.m, 'lien').sv === '없어요');
  ok('정상: 소유권 "단독 소유"', rowOf(x.m, 'own').sv === '단독 소유', rowOf(x.m, 'own'));
}
{ const x = run(FX('risk.txt'), { dep: 15000 });
  ok('위험: 결론 위험(r)', x.m.V.lv === 'r' && /위험 신호가 있어요/.test(x.m.V.t), x.m.V);
  ok('위험: 집주인 영역 위험 — 압류·가압류 있어요 · 임차권등기 있어요', area(x.m, 'owner').lv === 'r' && rowOf(x.m, 'seize').sv === '있어요' && rowOf(x.m, 'lease').sv === '있어요');
  ok('위험: 소유권 영역에 가처분·경매개시결정·신탁 있어요', area(x.m, 'title').lv === 'r' && rowOf(x.m, 'disp').lv === 'r' && rowOf(x.m, 'auction').lv === 'r' && rowOf(x.m, 'trust').lv === 'r');
  ok('위험: 항목마다 더보기(쉬운 설명 + 이 집은)', (x.h.match(/<details><summary>/g) || []).length >= 8 && /이 집은/.test(x.h));
  const hug = x.m.GU[0];
  ok('위험: HUG 가상 심사 가입 어려움 — 권리침해 ✕', hug.lv === 'r' && hug.cs.some(c => c.ok === false && /권리침해/.test(c.t)), hug.cs);
  ok('위험: 신탁 → 임대인 조건 ✕', hug.cs.some(c => c.ok === false && /신탁회사/.test(c.t)));
  ok('위험: 표제부 건물 용도 = 다세대주택(건축물대장 없을 때 쓰는 값)', x.reg.title && x.reg.title.use === '다세대주택', x.reg.title);
}
{ const x = run(FX('cancelled.txt'));
  ok('말소: 결론 양호 · 말소 줄은 판단에서 빠짐', x.m.V.lv === 'g', [x.m.V, x.m.A.map(a => a.k + a.lv)]);
}
/* 압류 없이 가처분만 → 집주인 '압류·가압류'는 없어요, 소유권 '가처분' 있어요 */
{ const t = FX('normal.txt').replace('-- 이 하 여 백 --', '3 가처분 2026년8월1일 제8001호 2026년7월30일 가상지방법원의 가처분결정 채권자 문가상\n-- 이 하 여 백 --');
  const x = run(t);
  if (x.reg.q.ok && !x.sum.unsure && (rowOf(x.m, 'seize') || {}).lv !== 'n') {
    ok('가처분만: 압류·가압류 없어요', rowOf(x.m, 'seize').lv === 'g', rowOf(x.m, 'seize'));
    ok('가처분만: 소유권 영역 가처분 위험', rowOf(x.m, 'disp').lv === 'r' && area(x.m, 'title').lv === 'r');
  } else ok('가처분만(파서가 확인 필요로 둔 경우): 압류·가처분 모두 "없어요" 단정 없음', rowOf(x.m, 'seize').lv !== 'g' && rowOf(x.m, 'disp').lv !== 'g' && area(x.m, 'title').lv !== 'g', [rowOf(x.m, 'seize').lv, rowOf(x.m, 'disp').lv]);
}
/* ---------- 판독 불가 — 단정 금지 ---------- */
{ const L0 = FX('normal-lien.txt'); const t = L0.slice(0, L0.indexOf('【 을 구 】')) + '-- 이 하 여 백 --';
  const L = { p: RR.addrParts('서울특별시 가상구 시험동 2'), kind: 'apt', price: { med: 50000, n: 6, from: '20260901', to: '20261130', lab: '최근 3개월', ppy: 2000, by: 'band', name: '가상아파트', band: '84㎡대' }, bld: { use: '아파트', by: '건축물대장' } };
  const x = run(t, { dep: 20000 }, L);
  ok('을구 누락: 결론이 양호·주의가 아님(판독 불가)', x.m.V.lv === 'n' || x.m.V.lv === 'r', x.m.V);
  ok('을구 누락: "판독 불가 — 원본 확인" 결론', /판독 불가/.test(x.m.V.t));
  ok('을구 누락: 집 담보 대출 영역 = 확인 필요', area(x.m, 'loan').lv === 'n' && rowOf(x.m, 'lien').sv === '확인 필요');
  ok('을구 누락: 임차권등기 = 확인 필요', rowOf(x.m, 'lease').sv === '확인 필요');
  ok('을구 누락: 돈 그래프 결론 확인 필요(전액 돌려받아요 단정 안 함)', x.m.M && x.m.M.lv === 'n' && !/모두 돌려받을 수/.test(x.m.M.t), x.m.M);
  ok('을구 누락: HUG 가상 심사가 "통과"가 아님', x.m.GU.every(g => g.lv !== 'g'), x.m.GU.map(g => g.lv));
  ok('을구 누락: 요약표 채권최고액 확인 필요', /채권최고액 합계<\/th><td>확인 필요/.test(x.h));
  ok('을구 누락: 화면 어디에도 "위험 신호를 찾지 못했어요" 없음', !/위험 신호를 찾지 못했어요/.test(x.h));
}
/* ---------- 돈 그래프·시세 근거 ---------- */
{ const M = RR.money({ price: 50000, ratio: 0.8, dep: 30000, senior: 12000, prio: 0 });
  ok('돈: 경매가 4억 − 빚 1.2억 = 2.8억 → 3억 중 2,000만 모자람', M.sale === 40000 && M.back === 28000 && M.short === 2000 && M.lv === 'y', M);
  const M2 = RR.money({ price: 50000, ratio: 0.8, dep: 5000, senior: 38000, prio: 2500 });
  ok('돈: 최우선변제 2,500만 먼저 + 남는 돈', M2.back === Math.min(5000, 2500 + Math.max(0, 40000 - 2500 - 38000)), M2);
  const L = { p: RR.addrParts('서울특별시 가상구 시험동 2'), kind: 'apt', dataTo: '202611', price: { med: 50000, n: 6, from: '20260901', to: '20261130', lab: '최근 3개월', ppy: 1945, by: 'band', name: '가상아파트', band: '84㎡대' }, bld: { use: '아파트', by: '건축물대장', at: '2026-12-28' } };
  const x = run(FX('normal-lien.txt').replace(/가상특별시/g, '서울특별시'), { dep: 30000 }, L);
  ok('시세 근거: 건수·기간·1평(3.3㎡)당·기준일', /실거래 6건/.test(x.h) && /2026\.09\.01~2026\.11\.30/.test(x.h) && /3\.3㎡\(1평\)당/.test(x.h) && /2026년 11월 신고분까지/.test(x.h), x.h.match(/최근 3개월[^<]{0,200}/));
  ok('예상 경매가 = 시세 × 80%(아파트) 자동', x.m.sale === 40000);
  ok('요약표 건물 용도 = 건축물대장', /아파트 \(건축물대장/.test(x.h));
  ok('막대: 예상 경매가·빚·내 보증금·돌려받을 돈', /예상 경매가/.test(x.h) && /나보다 먼저 받는 빚/.test(x.h) && /돌려받을 수 있는 돈/.test(x.h));
  ok('"예상 경매가는 어떻게 쟀나요?" 설명', /예상 경매가는 어떻게 쟀나요\?/.test(x.h));
  ok('HUG 탭·HF·SGI 탭 + 나머지 조건 확인하기', /data-rr-tab="hug"/.test(x.h) && /data-rr-tab="hf"/.test(x.h) && /data-rr-tab="sgi"/.test(x.h) && /나머지 조건 확인하기/.test(x.h));
  ok('보증보험 근거 링크(HUG 공식)', /khug\.or\.kr/.test(x.h));
  ok('전세대출: 버팀목·안심전세 + 전용 85㎡ 조건', /버팀목 전세자금대출/.test(x.h) && /안심전세대출/.test(x.h) && /85㎡/.test(x.h));
  ok('3조건: 전입신고+확정일자 · 주소 유지 · 배당요구', /전입신고 \+ 확정일자/.test(x.h) && /주소를 옮기지 않기/.test(x.h) && /배당요구/.test(x.h));
  ok('원본 대조: 말소 숨기기 단추·안내', /data-rr-off/.test(x.h) && /원본과 꼭 맞춰 보세요/.test(x.h));
  ok('고지: 계약 전·잔금 직전 재확인 + 법적 효력 없음', /잔금 보내기 직전/.test(x.h) && /법적 효력이 없고/.test(x.h));
  const hug = x.m.GU[0];
  ok('HUG: 보증금 3억 + 빚 2.4억 ≤ 5억×90%? → 아님(✕)', hug.cs.some(c => c.ok === false && /90%/.test(c.t)), hug.cs);
}
{ const R = RR.repOf([{ d: '20261120', a: 59.9, p: 80000 }, { d: '20261001', a: 59.9, p: 78000 }, { d: '20260301', a: 84.9, p: 100000 }], '20261130', 59.9);
  ok('기간 규칙: 3개월 5건 미만 → 최근 1년, 같은 면적 가운데값', R && R.lab === '최근 1년' && R.n === 2 && R.med === 79000 && R.few, R);
  /* 반례 4: 3개월에 59.9㎡ 1건 + 84.9㎡ 4건, 그 전 59.9㎡ 1건 → 같은 면적 1년 2건(3개월 1건으로 대표값 금지) */
  const R4 = RR.repOf([{ d: '20261120', a: 59.9, p: 80000 }, { d: '20261115', a: 84.9, p: 100000 }, { d: '20261110', a: 84.9, p: 101000 }, { d: '20261020', a: 84.9, p: 99000 }, { d: '20261001', a: 84.9, p: 98000 }, { d: '20260501', a: 59.9, p: 60000 }], '20261130', 59.9);
  ok('반례4: 같은 면적 3개월 1건 → 최근 1년 2건 가운데값 7억', R4 && R4.lab === '최근 1년' && R4.n === 2 && R4.med === 70000, R4);
  const R5 = RR.repOf([{ d: '20240301', a: 59.9, p: 90000 }], '20261130', 59.9);
  ok('반례4: 1년 안 거래 없음(2024.3 한 건) → 자동 추정 안 함(최근 3년 값 금지)', R5 === null, R5);
  const R2 = RR.repOf([{ d: '20261120', a: 84.9, p: 100000 }], '20261130', 59.9);
  ok('같은 면적 없고 면적 차이도 크면(84.9 vs 59.9㎡) 자동 추정 안 함(null)', R2 === null, R2);
  const R2b = RR.repOf([{ d: '20261120', a: 66, p: 66000 }, { d: '20261010', a: 68, p: 68000 }, { d: '20260601', a: 54, p: 54000 }], '20261130', 59.9);
  ok('같은 면적 없으면 면적 차이 20% 안 1년 3건 이상일 때만 3.3㎡당 환산(환산 표시)', R2b && R2b.by === 'ppy' && R2b.few && Math.abs(R2b.med - 59900) < 200, R2b);
}
/* ---------- 12/28 ChatGPT 독립 QA 반례(#928 HOLD) — 가짜 데이터로 고정 ---------- */
const SEOUL = n => FX(n).replace(/가상특별시/g, '서울특별시');
const LAPT = use => ({ kind: 'apt', bld: { use: use || '아파트', by: '건축물대장' } });
/* 반례 1: 먼저 들어온 세입자 보증금 2억 — 보증보험 90%·60% 계산에 넣어야 해요 */
{ const x = run(SEOUL('normal.txt'), { price: 50000, dep: 30000, sdep: 20000, sdepSet: true }, LAPT());
  ok('반례1: 돈 그래프는 다른 세입자 2억 반영(1억 모자람)', x.m.M.back === 20000 && x.m.M.short === 10000, x.m.M);
  ok('반례1: HUG·HF·SGI 어느 것도 녹색(통과) 아님', x.m.GU.every(g => g.lv !== 'g'), x.m.GU.map(g => g.k + g.lv));
  ok('반례1: HUG 90% 조건 ✕(3억 + 2억 > 4.5억)', x.m.GU[0].cs.some(c => /90%/.test(c.t) && c.ok === false), x.m.GU[0].cs);
  ok('반례1: HF 90% ✕', x.m.GU[1].cs.some(c => /90%/.test(c.t) && c.ok === false));
  ok('HF·SGI: 공식 원문 미확인 기준이라 조건을 다 넘어도 녹색 아님(통과(공식 확인 필요))', x.m.GU[2].lv === 'n' && /공식 확인 필요/.test(x.m.GU[2].r), x.m.GU[2]);
  ok('반례1: 선순위 채권 근거에 다른 세입자 보증금 표시', /다른 세입자 보증금 2억 원 포함/.test(x.h));
  const x2 = run(SEOUL('normal.txt'), { price: 50000, dep: 30000, sdep: 25000, sdepSet: true }, LAPT());
  ok('반례1-b: 3억+2.5억 > 5억 → SGI 도 ✕', x2.m.GU[2].cs.some(c => /≤ 주택가격$/.test(c.t) && c.ok === false), x2.m.GU[2].cs);
  /* 호수별로 나뉘지 않은 건물(다가구 등)인데 다른 세입자 보증금을 모름 → 통과 금지 · 돈 그래프 확인 필요 */
  const tb = SEOUL('normal.txt').replace(/집합건물/g, '건물');
  const x3 = run(tb, { price: 50000, dep: 10000 }, LAPT('다가구주택'));
  ok('다가구·모름: 표제부 종류 = 건물', x3.reg.title.kind === '건물', x3.reg.title);
  ok('다가구·모름: 보증보험 녹색 없음 · 90% 조건 "?"', x3.m.GU.every(g => g.lv !== 'g') && x3.m.GU[0].cs.some(c => /90%/.test(c.t) && c.ok == null), x3.m.GU.map(g => g.lv));
  ok('다가구·모름: 돈 그래프 확인 필요(전액 단정 없음) + 직접 바꿔 보기 펼침', x3.m.M.lv === 'n' && !/모두 돌려받을 수/.test(x3.m.M.t) && /data-rr-edit open/.test(x3.h), x3.m.M);
  const x4 = run(tb, { price: 50000, dep: 10000, sdep: 0, sdepSet: true }, LAPT('다가구주택'));
  ok('다가구·0 이라고 직접 넣으면 계산', x4.m.M.lv === 'g' && x4.m.GU[0].cs.some(c => /90%/.test(c.t) && c.ok === true), x4.m.M);
}
/* 반례 2: 전제가 불확실하면 최우선변제 확정 문장·금액·회수액 반영 금지 */
{ const noAmt = S => !S.get && !/대상이에요/.test(S.t) && !/\d억|\d,?\d{3}만 원/.test(S.t);
  const a = run(SEOUL('normal-lien.txt'), { price: 50000, dep: 5000 }, LAPT('제2종근린생활시설'));
  ok('반례2-근생: 최우선변제 확인 필요 · 금액 문장 없음', a.m.SP.lv === 'n' && noAmt(a.m.SP) && /근린생활/.test(a.m.SP.s), a.m.SP);
  ok('반례2-근생: 회수액에 최우선변제 넣지 않음(prio 0)', a.m.M.prio === 0, a.m.M);
  ok('반례2-근생: 화면에 "최우선변제 대상이에요" 없음', !/최우선변제 대상이에요/.test(a.h));
  ok('반례2-근생: HUG 위험(용도 ✕) 유지', a.m.GU[0].lv === 'r');
  const ic = FX('normal-lien.txt').replace(/가상특별시 가상구/g, '인천광역시 연수구');
  const b = run(ic, { price: 50000, dep: 13000 }, LAPT());
  ok('반례2-인천 연수구: 지역 미확정 → 확인 필요 · 4,800만 문장 없음 · prio 0', b.m.zone.sure === false && b.m.SP.lv === 'n' && noAmt(b.m.SP) && b.m.M.prio === 0 && !/4,800만 원을 다른 빚보다/.test(b.h), [b.m.zone, b.m.SP.t, b.m.M.prio]);
  const L0 = SEOUL('normal-lien.txt'), cut = L0.slice(0, L0.indexOf('【 을 구 】')) + '-- 이 하 여 백 --';
  const c = run(cut, { price: 50000, dep: 5000 }, LAPT());
  ok('반례2-을구 잘림: 결론 판독 불가 · 최우선변제 확인 필요 · 금액 없음 · prio 0', c.m.V.lv === 'n' && c.m.SP.lv === 'n' && noAmt(c.m.SP) && c.m.M.prio === 0, [c.m.V.lv, c.m.SP, c.m.M.prio]);
  const d = run(SEOUL('normal-lien.txt'), { price: 50000, dep: 5000 }, LAPT());
  ok('대조군: 서울·아파트·다 읽음 → 최우선변제 확정(g)·회수액 반영', d.m.SP.lv === 'g' && d.m.SP.get > 0 && d.m.M.prio === d.m.SP.get, d.m.SP);
  const e = run(SEOUL('normal-lien.txt'), { price: 50000, dep: 5000 }, { kind: 'apt' });
  const tl = d.reg.title.use;
  ok('건물 용도: 건축물대장 없으면 표제부 글자로(없으면 확인 필요)', tl ? e.m.use === tl : e.m.SP.lv === 'n', [tl, e.m.use, e.m.SP.lv]);
}
/* 반례 3: AI 첨부 첫 업로드 — hook 전에 parseText 가 돌면 표제부가 빠짐 → 읽기 전에 rrReady 를 기다리는 구조 */
{ const up = fs.readFileSync(path.join(ROOT, 'assets/reg-upload.js'), 'utf8'), da = fs.readFileSync(path.join(ROOT, 'assets/doc-attach.js'), 'utf8');
  const i1 = up.indexOf('await rrReady(base)'), i2 = up.indexOf('const reg = G.parseText(text');
  ok('반례3: 직접 올리기 — parseText 바로 앞에서 rrReady 기다림', i1 > 0 && i2 > i1 && i2 - i1 < 200);
  const j1 = da.indexOf('JDJ_REGUP.rrReady(BASE)'), j2 = da.indexOf('root.JDJ_GUARD.parseText(all');
  ok('반례3: AI 첨부 — parseText 바로 앞에서 rrReady 기다림', j1 > 0 && j2 > j1 && j2 - j1 < 300);
  ok('반례3: rrLoad 가 불러오면 바로 hook(onload 순서와 무관)', /const rrHook = R =>/.test(up) && /ok\(rrHook\(root\.JDJ_REGRPT/.test(up));
  /* 같은 글자: hook 전/후 — 후에는 주소·84.97㎡ */
  delete require.cache[require.resolve('../assets/guard-core.js')];
  const G2 = require('../assets/guard-core.js');
  const before = G2.parseText(VAR); RR.hook(G2); const after = G2.parseText(VAR);
  ok('반례3: hook 전에는 표제부 없음 → hook 후 주소·84.97㎡', !before.title && after.title && after.title.area === 84.97 && /가상아파트/.test(after.title.addr), [!!before.title, after.title]);
  RR.hook(G);
}
/* ---------- ① 순서 칸 합침: 돈 그래프 하나 + '직접 바꿔 보기'(집값·낙찰가율 가정) ---------- */
{ const x = run(SEOUL('normal-lien.txt'), { dep: 30000 }, { kind: 'apt', bld: { use: '아파트' }, price: { med: 50000, n: 6, from: '20260901', to: '20261130', lab: '최근 3개월', ppy: 1945, by: 'band', name: '가상아파트', band: '84㎡대' } });
  ok('합침: 직접 바꿔 보기(집값·낙찰가율·다른 세입자)', /직접 바꿔 보기/.test(x.h) && /data-rr="price"/.test(x.h) && /data-rr="ratio"/.test(x.h) && /data-rr="sdep"/.test(x.h));
  ok('합침: 낙찰가율 80%는 "가정"으로 표시', /낙찰가율 80%\(가정\)/.test(x.h) && /시세 × 80% 가정/.test(x.h));
  ok('합침: 낮은 낙찰가율(70%) 범위 한 줄', /낙찰가율이 70%로 더 낮으면/.test(x.h), x.h.match(/낙찰가율이[^<]{0,80}/));
  ok('합침: 예전 칸 id(simP) 없음', !/simP|내 보증금 순서 — 참고 계산/.test(x.h));
  const src = fs.readFileSync(path.join(ROOT, 'assets/reg-report.js'), 'utf8');
  ok('합침: 보고서가 붙으면 예전 section.sim 을 지움', /querySelector\('section\.sim'\)/.test(src));
  const y = run(SEOUL('normal-lien.txt'), { dep: 30000, price: 60000, ratio: 70 }, { kind: 'apt', bld: { use: '아파트' } });
  ok('합침: 직접 넣은 집값·낙찰가율로 계산', y.m.sale === 42000 && /직접 넣은 값/.test(y.h), y.m.sale);
}
/* ---------- ⑨ 등기 재구성 문서(원본 표 모양) ---------- */
{ const x = run(SEOUL('cancelled.txt'));
  const D = RR.docHtml(x.reg, x.sum);
  ok('⑨: 맨 위 "원본과 꼭 맞춰 보세요"', D.indexOf('원본과 꼭 맞춰 보세요') >= 0 && D.indexOf('원본과 꼭 맞춰 보세요') < D.indexOf('<table'));
  ok('⑨: 표제부·갑구·을구 + 5칸 머리(순위번호·등기목적·접수·등기원인·권리자 및 기타사항)', /표 제 부/.test(D) && /갑 구/.test(D) && /을 구/.test(D) && ['순위번호', '등기목적', '접수', '등기원인', '권리자 및 기타사항'].every(h => D.indexOf(`>${h}</th>`) >= 0));
  const offNo = [...D.matchAll(/<tr class="off[^"]*"><td data-h="순위번호"><span>([\d-]+)<\/span>/g)].map(m => m[1]).join(',');
  ok('⑨: 말소 줄 = 갑구 2(신탁 귀속)·4·6 + 을구 1·3 — 빨간 줄(class off)', offNo === '2,4,6,1,3', offNo);
  ok('⑨: 말소 기록 줄(5·7·을구 2·4)은 rec(숨기기 때 함께)', (D.match(/<tr class="[^"]*rec/g) || []).length >= 4);
  ok('⑨: [지워진 기록 숨기기] 단추', /data-rr-off[^>]*>지워진 기록 숨기기/.test(D));
  ok('⑨: 접수번호 제1501호·등기원인 2015.05.05 설정계약(원문 그대로)', /2015\.05\.05<br>제1501호/.test(D) && /2015\.05\.05 설정계약/.test(D), D.match(/제1501호[^]{0,200}/));
  ok('⑨: 금액은 그 줄 원문 그대로 — 을구 1번 금120,000,000원(파서가 바꾼 변경 후 금액 아님) · 1-1 줄 금100,000,000원', /<span>1<\/span>[^]*?금120,000,000원/.test(D) && /<span>1-1<\/span>[^]*?금100,000,000원/.test(D), D.match(/<span>1<\/span>[^]{0,600}/));
  ok('⑨: 금액 표시가 파서 결과(을구 1번 amount)를 바꾸지 않음', x.reg.eul[0].amount === '100,000,000' && Object.keys(x.reg.eul[0]).indexOf('chg') < 0);
  ok('⑨: 이름 가림·주민번호 없음', /표\*상/.test(D) && !/표가상/.test(D) && !/\d{6}-[\d*]{7}/.test(D));
  ok('⑨: 화면 안에 들어감(보고서 html 에 포함)', run(SEOUL('cancelled.txt')).h.indexOf('등기 재구성 문서 보기') > 0);
  /* 판독 못 한 줄: '읽지 못함' — 지어내지 않음 */
  const t2 = SEOUL('normal-lien.txt').replace('2 소유권이전 2021년5월3일 제5100호', '2 소유권이전 2021년5윌3일 제5100호');
  const y = run(t2), D2 = RR.docHtml(y.reg, y.sum);
  ok('⑨: 날짜·줄을 못 읽으면 "읽지 못함" 표시', /rr-nr">읽지 못함/.test(D2) && /읽지 못한 곳/.test(D2), y.reg.q);
  const cutE = SEOUL('normal-lien.txt').replace(/【 을 구 】[^]*$/, '-- 이 하 여 백 --'), z = run(cutE), D3 = RR.docHtml(z.reg, z.sum);
  ok('⑨: 을구를 못 찾으면 "을구를 읽지 못했어요"(빈 표로 안전해 보이지 않게)', /을구를 읽지 못했어요/.test(D3), z.reg.q);
  const none = SEOUL('normal.txt'), w = run(none), D4 = RR.docHtml(w.reg, w.sum);
  ok('⑨: 을구 기록사항 없음 문구(원문에 적혀 있을 때만)', w.reg.q.eulNone ? /기록사항 없음/.test(D4) : !/기록사항 없음/.test(D4), w.reg.q);
  /* 접수번호: 같은 순위·날짜가 두 번이면 붙이지 않음 */
  const dup = { gap: [{ no: '1', purpose: '소유권보존', at: '2018-03-02' }], eul: [] };
  RR.rowExtra('【 갑 구 】 1 소유권보존 2018년3월2일 제300호 1 소유권보존 2018년3월2일 제301호 【 을 구 】', dup);
  ok('⑨: 같은 순위·날짜 두 번 → 접수번호 비움(지어내지 않음)', !dup.gap[0]._x);
  ok('⑨: 접수번호는 JSON 에 안 나감(보이지 않는 칸)', !/1501/.test(JSON.stringify(x.reg)) || !/"_x"/.test(JSON.stringify(x.reg)));
  ok('⑨: 좁은 화면 카드형 CSS(640px 이하 thead 숨김·td 제목)', /@media\(max-width:640px\)\{\.rr-dt\{table-layout:auto/.test(RR.CSS) && /td::before\{content:attr\(data-h\)/.test(RR.CSS));
}
/* ---------- 자료 조회 — 시·군·구 파일만(동·지번·이름이 주소에 안 들어감) ---------- */
(async () => {
  const asked = [];
  const IX = { dataTo: '202611', sgg: { '99999': { sido: '서울특별시', name: '가상구' }, '99998': { sido: '경기도', name: '수원시 팔달구' } } };
  const tr = [[20261120, 84.97, 10, 98000, 0, 0], [20261110, 84.97, 5, 97000, 0, 0], [20261020, 84.97, 7, 96000, 0, 0], [20261001, 84.97, 3, 95000, 0, 0], [20260915, 84.97, 12, 99000, 0, 0], [20260910, 84.97, 9, 90000, 1, 0]];
  const FILES = { 'index.json': IX,
    'struct/99999.json': { at: '2026-12-28', src: { hub: { name: '건축HUB' } }, u: { '시험동|123|가상아파트': [{ a: 59.9, purp: '아파트', at: '2026-12-28' }, { a: 84.97, purp: '아파트', at: '2026-12-28' }] } },
    'price/99999.json': { units: [['99999', '시험동', '가상아파트', '84㎡대', 84.97, 500, [], '', '123', 1, [], tr], ['99999', '시험동', '가상아파트', '59㎡대', 59.9, 500, [], '', '123', 1, [], [[20261120, 59.9, 3, 70000, 0, 0]]]] } };
  const E = { get: async p => { asked.push(p); return FILES[p] || null; } };
  const t = RR.title(VAR);
  const L = await RR.lookup(t, E);
  ok('조회: 시·군·구 코드 99999 · 건축물대장 아파트 · 아파트 시세', L.code === '99999' && L.bld && L.bld.use === '아파트' && L.bld.by === '건축물대장' && L.kind === 'apt' && L.price, L);
  ok('조회: 84㎡대(내 전용 84.97㎡에 가까운 평형) · 취소 거래 뺌 · 3개월 5건 가운데값 9억 7천', L.price && L.price.band === '84㎡대' && L.price.n === 5 && L.price.med === 97000 && L.price.lab === '최근 3개월', L.price);
  ok('조회: 요청 주소는 시·군·구 단위 파일만(동·지번·단지 이름 없음)', asked.every(p => /^(index|(struct|price|offi|villa)\/\d{5})\.json$/.test(p)) && !asked.some(p => /시험동|123|가상/.test(p)), asked);
  const L2 = await RR.lookup({ addr: '서울특별시 가상구 없는동 9', area: 30, use: '다세대주택', kind: '집합건물' }, E);
  ok('조회: 못 찾으면 건물 용도 = 등기부 표제부, 시세 없음(지어내지 않음)', L2.bld && L2.bld.by === '등기부 표제부' && !L2.price && L2.why === 'price', L2);
  const L3 = await RR.lookup({ addr: '', area: 0 }, E);
  ok('조회: 주소 없으면 바로 멈춤', L3.why === 'addr' && !L3.price);
  /* 반례 4: 같은 지번에 84.97㎡ 9.8억만 있는데 등기부 전용 20㎡ → 그 시세를 쓰지 않음 */
  const L4 = await RR.lookup({ addr: '서울특별시 가상구 시험동 123 가상아파트 제1동 제101호', area: 20, use: '아파트', kind: '집합건물' }, { get: async p => p === 'price/99999.json' ? { units: [FILES['price/99999.json'].units[0]] } : FILES[p] || null });
  ok('반례4: 20㎡ 집에 84㎡대 시세 안 씀 · why=area', !L4.price && L4.why === 'area', L4.price);
  const L5 = await RR.lookup({ addr: '서울특별시 가상구 시험동 123 가상아파트', area: 0, use: '아파트', kind: '집합건물' }, E);
  ok('반례4: 전용면적 모르면 자동 시세 없음', !L5.price && L5.why === 'area');
  /* 공용 시세 시트(bandRep)가 3개월 1건만 주면 쓰지 않음(3개월 5건 미만이면 1년 규칙) */
  const PSx = { loadSgg: async () => ({ units: FILES['price/99999.json'].units }), bandRep: () => ({ n: 1, med: 80000, ppy: 3000, from: '20260901', to: '20261130', lab: '최근 3개월', m: 3, few: true }) };
  const L6 = await RR.lookup(t, Object.assign({}, E, { ps: async () => PSx }));
  ok('반례4: bandRep 3개월 1건 값은 대표값으로 안 씀', !L6.price || L6.price.med !== 80000, L6.price);
  const PSy = { loadSgg: PSx.loadSgg, bandRep: () => ({ n: 2, med: 70000, ppy: 2900, from: '20251201', to: '20261130', lab: '최근 1년', m: 12, few: true }) };
  const L7 = await RR.lookup(t, Object.assign({}, E, { ps: async () => PSy }));
  ok('반례4: bandRep 최근 1년 값은 그대로(참고용 표시)', L7.price && L7.price.med === 70000 && L7.price.lab === '최근 1년' && L7.price.few, L7.price);
  /* 시세를 못 찾은 화면: 계산하지 않고 직접 넣기 안내 */
  const x = run(FX('normal.txt'), { dep: 20000 }, { p: {}, why: 'price' });
  ok('시세 없음: 돈 그래프 "아직 계산하지 못했어요" + 직접 넣기', /시세를 찾지 못해 아직 계산하지 못했어요/.test(x.h) && /직접 바꿔 보기/.test(x.h) && /data-rr="price"/.test(x.h));
  ok('건물 용도 없음: "확인 필요 — 건축물대장"', /확인 필요 — 정부24·세움터/.test(x.h));

  /* ---------- 12/28 반례: 대상 일치(같은 건물·같은 종류) + 전제 조건(주택인지) + 낙찰가율 범위 ---------- */
  { const T5 = (n, p, a) => [[20261120, a, 5, p, 0, 0], [20261110, a, 6, p, 0, 0], [20261020, a, 7, p, 0, 0], [20261001, a, 8, p, 0, 0], [20260915, a, 9, p, 0, 0]];
    const U = (n, p, a, jb) => ['99999', '시험동', n, '84㎡대', a || 84.97, 500, [], '', jb || '123', 1, [], T5(n, p, a || 84.97)];
    const mk = (files) => ({ get: async p => files[p] || null });
    const base = { 'index.json': IX };
    /* 한 지번에 다른 건물(근생 '다른빌딩' 먼저) + 다른 아파트 9.8억 · 대상 '가상아파트' 4억 */
    const F1 = Object.assign({}, base, { 'struct/99999.json': { at: '2026-12-28', u: { '시험동|123|다른빌딩': [{ a: 84.97, purp: '제2종근린생활시설' }], '시험동|123|가상아파트': [{ a: 84.97, purp: '아파트' }] } },
      'price/99999.json': { units: [U('다른아파트', 98000), U('가상아파트', 40000)] } });
    const tA = { addr: '서울특별시 가상구 시험동 123 가상아파트 제101동 제1001호', area: 84.97, use: '아파트', kind: '집합건물' };
    const M1 = await RR.lookup(tA, mk(F1));
    ok('대상 일치: 같은 지번 다른 아파트(9.8억) 대신 가상아파트 4억', M1.price && M1.price.name === '가상아파트' && M1.price.med === 40000, M1.price);
    ok('대상 일치: 건축물대장도 같은 이름 건물(근생 다른빌딩 아님)', M1.bld && M1.bld.use === '아파트' && M1.bld.by === '건축물대장', M1.bld);
    /* 이름이 맞는 건물이 없으면 자동 시세·용도 없음 */
    const F2 = Object.assign({}, base, { 'struct/99999.json': { u: { '시험동|123|다른빌딩': [{ a: 84.97, purp: '제2종근린생활시설' }] } }, 'price/99999.json': { units: [U('다른아파트', 98000)] } });
    const M2 = await RR.lookup(tA, mk(F2));
    ok('대상 일치: 이름이 다른 건물 시세는 안 씀(why=name)', !M2.price && M2.why === 'name', M2);
    ok('대상 일치: 이름이 다른 건물 건축물대장도 안 씀(등기부 표제부로)', M2.bld && M2.bld.by === '등기부 표제부' && M2.bld.use === '아파트', M2.bld);
    /* 등기부에 건물 이름이 없고 같은 지번에 후보가 둘 → 보류 */
    const M3 = await RR.lookup({ addr: '서울특별시 가상구 시험동 123', area: 84.97, use: '아파트', kind: '집합건물' }, mk(F1));
    ok('대상 일치: 이름 모르고 후보 둘 → 자동 시세 없음(why=multi)', !M3.price && M3.why === 'multi', M3);
    { const xm = run(SEOUL('normal.txt'), { dep: 3000 }, M3); ok('대상 일치: 화면 "같은 지번에 건물이 여러 개" + 직접 입력 안내 · 계산 안 함', /같은 지번에 건물이 여러 개 있어/.test(xm.h) && !xm.m.M && /가상아파트|다른빌딩|다른아파트/.test(xm.h)); }
    { const xn = run(SEOUL('normal.txt'), { dep: 3000 }, M2); ok('대상 일치: 화면 "건물 이름이 … 맞지 않아"', /등기부 건물 이름과 맞지 않아/.test(xn.h)); }
    ok('대상 일치: 이름 모르고 후보 둘 → 건축물대장 자동 채우기 없음', !M3.bld || M3.bld.by !== '건축물대장', M3.bld);
    /* 아파트+오피스텔 혼재(주상복합 '가상타워'): 등기부가 오피스텔이면 오피스텔 거래만 */
    const F3 = Object.assign({}, base, { 'struct/99999.json': { u: { '시험동|123|가상타워': [{ a: 84.97, purp: '아파트' }, { a: 84.5, purp: '업무시설(오피스텔)' }] } },
      'price/99999.json': { units: [U('가상타워', 90000)] },
      'offi/99999.json': { units: [{ d: '시험동', j: '123', n: '가상타워', t: T5('가상타워', 30000, 84.5) }] } });
    const tO = { addr: '서울특별시 가상구 시험동 123 가상타워 제15층 제1501호', area: 84.5, use: '오피스텔', kind: '집합건물' };
    const M4 = await RR.lookup(tO, mk(F3));
    ok('혼재: 오피스텔 등기부 → 오피스텔 시세 3억(아파트 9억 아님)', M4.price && M4.kind === 'offi' && M4.price.med === 30000, M4.price);
    ok('혼재: 오피스텔 등기부 → 건축물대장도 오피스텔 줄', M4.bld && /오피스텔/.test(M4.bld.use), M4.bld);
    const M5 = await RR.lookup(Object.assign({}, tO, { use: '' }), mk(F3));
    ok('혼재: 종류 모르고 아파트·오피스텔 둘 다 있으면 보류(why=multi)', !M5.price && M5.why === 'multi', M5);
    /* 등기부 '아파트'인데 건축물대장 같은 이름 줄이 근생 → 서로 다름 = 확인 필요 */
    const F4 = Object.assign({}, base, { 'struct/99999.json': { u: { '시험동|123|가상아파트': [{ a: 84.97, purp: '제1종근린생활시설' }] } }, 'price/99999.json': { units: [U('가상아파트', 40000)] } });
    const M6 = await RR.lookup(tA, mk(F4));
    ok('대상 일치: 등기부 아파트 ↔ 건축물대장 근생 → 용도 확인 필요(conflict)', M6.bld && M6.bld.conflict && !M6.bld.use, M6.bld);
    const x6 = run(SEOUL('normal.txt'), { dep: 3000, price: 50000 }, M6);
    ok('대상 일치: 용도가 서로 다르면 보증·대출 녹색 없음', x6.m.GU.every(g => g.lv !== 'g') && x6.m.LO.every(l => l.lv !== 'g'), x6.m.GU.map(g => g.lv));
  }
  /* ---------- 12/28 17:58 HOLD 3건: 이름 완전 일치 · 비주택 시세 대입 금지 · 낮은 값도 절반 한도 ---------- */
  { const T5 = (p, a) => ['20261120', '20261110', '20261020', '20261001', '20260915'].map((d, i) => [+d, a, 5 + i, p, 0, 0]);
    const mkE = (k, names, o) => { o = o || {}; const f = { 'index.json': IX }, a = o.a || 84.97, purp = { apt: '아파트', offi: '오피스텔', villa: '다세대주택' }[k];
      const st = o.st === undefined ? ['가상' + { apt: '아파트', offi: '오피스텔', villa: '빌라' }[k]] : o.st;
      if (st) { f['struct/99999.json'] = { u: {} }; st.forEach(n => { f['struct/99999.json'].u['시험동|123|' + n] = [{ a, purp: o.purp || purp }]; }); }
      f[`${k === 'apt' ? 'price' : k}/99999.json`] = k === 'apt' ? { units: names.map(n => ['99999', '시험동', n, '84㎡대', a, 500, [], '', '123', 1, [], T5(98000, a)]) }
        : k === 'offi' ? { units: names.map(n => ({ d: '시험동', j: '123', n, t: T5(98000, a) })) } : { b: names.map(n => ({ d: '시험동', j: '123', n, dt: '20261120', tr: T5(98000, a).map(x => [x[0], x[3], x[1], x[2], 0, 0]) })) };
      return { get: async p => f[p] || null }; };
    const USE = { apt: '아파트', offi: '오피스텔', villa: '다세대주택' };
    const q = (nm, k, o) => Object.assign({ addr: `서울특별시 가상구 시험동 123 ${nm} 제101동 제10층 제1001호`, area: 84.97, use: USE[k], kind: '집합건물' }, o || {});
    /* ① 원문 4건 + 변형: 다른 차수·단지·별관·동 → 시세 없음 */
    for (const [k, w, n] of [['apt', '가상아파트', '가상2차아파트'], ['apt', '가상1차아파트', '가상1차별관아파트'], ['offi', '가상오피스텔', '가상2차오피스텔'], ['villa', '가상빌라', '가상2차빌라'],
      ['apt', '가상2차아파트', '가상아파트'], ['apt', '가상1단지아파트', '가상2단지아파트'], ['apt', '가상1차아파트', '가상11차아파트'], ['apt', '가상 1-2차아파트', '가상12차아파트'], ['apt', '가상아파트', '가상아파트별관'], ['apt', '가상아파트', '가상아파트(2단지)'], ['apt', '가상아파트', '가상아파트 102동'], ['apt', '가상아파트', '신가상아파트'], ['apt', '가상아파트', '가상오피스텔'], ['villa', '가상빌라', '가상빌라 나동'], ['villa', '가상빌라 가동', '가상빌라 나동'], ['villa', '가상빌라', '가상맨션'], ['apt', '', '가상2차아파트']]) {
      const z = await RR.lookup(q(w, k), mkE(k, [n], { st: w ? [w] : [] }));
      ok(`①이름: 등기부 '${w || '(이름 없음)'}' ↔ 시세 '${n}' → 시세 없음 · 이름 안내`, !z.price && z.why === 'name', [z.price && z.price.name, z.why]);
      const b = await RR.lookup(q(w, k), mkE(k, [n], { st: [n] }));
      ok(`①이름: 건축물대장도 '${n}' 것을 쓰지 않음`, !b.price && (!b.bld || b.bld.by !== '건축물대장'), b.bld);
    }
    { const z = await RR.lookup(q('가상아파트', 'apt'), mkE('apt', ['가상 아파트', '가상아파트 ', '가상2차아파트'])); ok('①이름: 같은 이름 후보가 둘이면 보류(multi)', !z.price && z.why === 'multi', z); }
    /* 실제 파서 길: apt-basic(표제부) → 조회 → 계산 → 화면 */
    { const txt = SEOUL('normal.txt'), t1 = Object.assign({}, RR.title(VAR)), nm2 = RR.addrParts(t1.addr).name.replace('아파트', '2차아파트');
      const z = await RR.lookup(t1, mkE('apt', [nm2], { st: [RR.addrParts(t1.addr).name] })), x = run(txt, { dep: 50000 }, z);
      ok('①화면: 다른 차수 9.8억이 화면·계산에 없음', !z.price && !x.m.M && !/9억 8,000/.test(x.h) && /건물 이름과 맞지 않아/.test(x.h), [z.price, x.m.M]); }
    /* 대조: 적는 법만 다른 같은 건물은 계속 맞음 */
    for (const [k, w, n] of [['apt', '가상아파트', '가상아파트'], ['apt', '가상아파트', '가상'], ['apt', '가상', '가상아파트'], ['apt', '가상 2차 아파트', '가상2차'], ['apt', '가상아파트 제2차', '가상2차아파트'], ['apt', '가상아파트 1단지', '가상아파트(1단지)'], ['apt', '가상아파트', '가상아파트 101동'], ['apt', 'ＳＫ가상아파트', 'sk가상'], ['apt', '외 2필지 가상아파트', '가상아파트'], ['offi', '가상오피스텔', '가상'], ['villa', '가상빌라', '가상빌라'], ['villa', '가상 빌라', '가상']]) {
      const z = await RR.lookup(q(w, k), mkE(k, [n], { st: [n] }));
      ok(`①대조: '${w}' = '${n}' → 시세·건축물대장 그대로 씀`, z.price && z.price.med === 98000 && z.bld && z.bld.by === '건축물대장', [z.price, z.why, z.bld]);
    }
    for (const sd of ['서울', '서울시', '서울특별시']) { const z = await RR.lookup(q('가상아파트', 'apt', { addr: `${sd} 가상구 시험동 123 가상아파트 제101동 제1001호` }), mkE('apt', ['가상아파트', '가상2차아파트'])); ok(`①대조: '${sd}' 표기 → 같은 시세(2차 아님)`, z.price && z.price.name === '가상아파트', z); }
    { const z = await RR.lookup(q('가상빌라 가동', 'villa', { addr: '서울특별시 가상구 시험동 123 가상빌라 가동 제2층 제201호' }), mkE('villa', ['가상빌라(가동)', '가상빌라(나동)'], { st: ['가상빌라(가동)', '가상빌라(나동)'] })); ok('①대조: 가동 ↔ (가동)·(나동) → 가동', z.price && z.price.name === '가상빌라(가동)', z); }
    /* ② 비주택·용도 충돌 → 집 시세 대체 금지 */
    for (const k of ['apt', 'offi', 'villa']) for (const u of ['공장', '창고시설', '제2종근린생활시설', '판매시설', '숙박시설', '기숙사']) {
      const nm = { apt: '가상아파트', offi: '가상오피스텔', villa: '가상빌라' }[k];
      for (const [lab, use, purp] of [['등기부·대장 모두', u, u], ['등기부 모름·대장', '', u], ['등기부만', u, null], ['등기부 집 ↔ 대장', USE[k], u]]) {
        const z = await RR.lookup(q(nm, k, { use }), mkE(k, [nm], { purp: purp || undefined, st: purp ? [nm] : null })), x = run(SEOUL('normal.txt'), { dep: 5000 }, z);
        ok(`②(${k}·${lab} ${u}): 집 시세 대입 안 함 · 경매 계산 없음`, !z.price && z.why === 'use' && !x.m.M && /집 시세를 대신 넣지 않았어요/.test(x.h), [z.price, z.why, z.kind]);
      }
    }
    { const L = { kind: 'apt', bld: { use: '공장' }, price: { med: 98000, n: 5, name: '가상아파트', lab: '최근 1년', from: '20251201', to: '20261130' } }, x = run(SEOUL('normal.txt'), { dep: 5000 }, L); ok('②model: 시세가 함께 들어와도 공장이면 안 씀(화면에도 없음)', !x.m.M && !/9억 8,000/.test(x.h), x.m.price); }
    { const z = await RR.lookup(q('가상오피스텔', 'offi'), mkE('offi', ['가상오피스텔'], { purp: '업무시설' })); ok('②대조: 오피스텔 ↔ 건축물대장 업무시설은 정상 → 오피스텔 시세 씀', z.price && z.kind === 'offi', z); }
    { const z = await RR.lookup(q('가상아파트', 'apt', { use: '공동주택' }), mkE('apt', ['가상아파트'])); ok('②대조: 공동주택(아파트) → 시세 씀', z.price && z.kind === 'apt', z); }
    { const z = await RR.lookup(q('가상아파트', 'apt', { use: '제1종근린생활시설', mixed: true }), mkE('apt', ['가상아파트'])); ok('②대조: 주상복합 1동 표시(상가가 먼저 적힘) + 이 호수 대장 아파트 → 시세 씀', z.price && !z.bld.conflict, z); }
    { const t2 = RR.title('[집합건물] 서울특별시 가상구 시험동 123 가상공장 제101호 고유번호 1\n【 표 제 부 】 ( 1동의 건물의 표시 )\n철근콘크리트구조 3층 공장\n【 갑 구 】'); ok('②표제부: 공장 글자를 용도로 읽음', t2.use === '공장', t2); }
    /* ③ 10%p 낮은 값도 절반 한도로 최우선변제 재계산 */
    { const x = run(SEOUL('normal-lien.txt'), { price: 10000, dep: 5000, ratio: 80 }, { kind: 'apt', bld: { use: '아파트' } }), M = x.m.M;
      ok('③원문: 80% prio 3,700 → 70%(7,000)는 3,500까지만', M && M.sale === 8000 && M.prio === 3700 && M.saleLo === 7000 && M.prioLo === 3500 && M.backLo === 3500, M); }
    for (const price of [4000, 6000, 9000, 10000, 15000, 40000]) for (const ratio of [30, 35, 60, 80, 100]) for (const dep of [2000, 5000, 9000]) {
      const M = run(SEOUL('normal-lien.txt'), { price, dep, ratio }, { kind: 'apt', bld: { use: '아파트' } }).m.M;
      const left = Math.max(0, M.saleLo - M.prioLo - M.ahead);
      if (!(M.prioLo <= Math.round(M.saleLo / 2) && M.prio <= Math.round(M.sale / 2) && M.backLo === Math.min(dep, M.prioLo + left) && M.backLo <= M.back && M.backLo <= M.saleLo)) ok(`③조합 ${price}/${ratio}/${dep}`, false, M);
    }
    ok('③조합 90가지: 낮은 값 최우선변제 ≤ 그 값의 절반 · 회수액 ≤ 기본 값 회수액', true);
    { const M = RR.money({ price: 50000, ratio: 0.8, dep: 5000, senior: 0, prio: 5000 }); ok('③대조: 한도에 안 걸리면 두 값 모두 그대로 5,000', M.prio === 5000 && M.prioLo === 5000 && M.backLo === 5000, M); }
  }
  /* 주택이 아닌 건물: 공장·창고·근생·업무·판매·숙박 → 보증·대출 '대상 아님', 최우선변제 확정 안 함 */
  for (const u of ['공장', '창고시설', '제2종근린생활시설', '업무시설', '판매시설', '숙박시설']) {
    const x = run(SEOUL('normal.txt'), { dep: 3000, price: 50000 }, { kind: 'apt', bld: { use: u } });
    ok(`전제(${u}): HUG·HF·SGI 모두 대상 아님(빨강)`, x.m.GU.every(g => g.lv === 'r' && g.r === '대상 아님'), x.m.GU.map(g => [g.lv, g.r]));
    ok(`전제(${u}): 버팀목·안심전세 대상 아님`, x.m.LO.every(l => l.lv === 'r' && l.r === '대상 아님'), x.m.LO.map(l => [l.lv, l.r]));
    ok(`전제(${u}): 주택 조건 체크 통과(✓) 없음`, ![].concat.apply([], x.m.GU.concat(x.m.LO).map(g => g.cs)).some(c => /대상 주택 유형|전입신고가 되는/.test(c.t) && c.ok === true));
    ok(`전제(${u}): 최우선변제 확정 안 함`, x.m.SP.lv !== 'g' && !(x.m.M && x.m.M.prio > 0), x.m.SP);
    ok(`전제(${u}): 화면 경고 + 3조건에 전제 안내`, /rr-alert/.test(x.h) && /rr-keep-pre/.test(x.h));
  }
  /* 용도 모름 · 주거용 여부 모르는 오피스텔 → 확인 필요(녹색 금지) */
  for (const u of ['', '오피스텔', '기숙사', '가상용도']) {
    const x = run(SEOUL('normal.txt'), { dep: 3000, price: 50000 }, { kind: u === '오피스텔' ? 'offi' : 'apt', bld: { use: u } });
    ok(`전제(용도 '${u || '모름'}'): 보증 녹색 없음·대상 아님 단정도 없음`, x.m.GU.every(g => g.lv === 'n'), x.m.GU.map(g => [g.lv, g.r]));
    ok(`전제(용도 '${u || '모름'}'): 대출 녹색 없음`, x.m.LO.every(l => l.lv !== 'g'), x.m.LO.map(l => l.lv));
  }
  /* 아파트(주택)는 그대로 진행 — 관문 통과 */
  { const x = run(SEOUL('normal.txt'), { dep: 3000, price: 50000 }, { kind: 'apt', bld: { use: '아파트' } });
    ok('전제(아파트): 주택 유형 관문 ✓ · HUG 진행(대상 아님 아님)', x.m.GU[0].cs[0].ok === true && x.m.GU[0].r !== '대상 아님', x.m.GU[0]);
    ok('전제(아파트): 3조건 전제 안내 없음', !/rr-keep-pre/.test(x.h)); }
  /* 낙찰가율 범위: 30~100%만 계산 — 150%·20%는 경고하고 계산 보류, 표기 = 계산값 */
  for (const r of [150, 20, 101]) {
    const x = run(SEOUL('normal.txt'), { dep: 30000, price: 50000, ratio: r }, { kind: 'apt', bld: { use: '아파트' } });
    ok(`낙찰가율 ${r}%: 계산 보류(돈 그래프·경매가 없음)`, x.m.ratioBad && !x.m.M && !x.m.sale, { rb: x.m.ratioBad, sale: x.m.sale, M: !!x.m.M });
    ok(`낙찰가율 ${r}%: 경고 문구 · '${r}%(직접 넣은 값)' 표기 없음`, /낙찰가율은 30~100% 사이로/.test(x.h) && x.h.indexOf(`${r}%(직접 넣은 값)`) < 0);
  }
  { const x = run(SEOUL('normal.txt'), { dep: 30000, price: 50000, ratio: 100 }, { kind: 'apt', bld: { use: '아파트' } });
    ok('낙찰가율 100%: 화면 표기·계산 값 같음', x.m.ratio === 1 && x.m.M.ratio === 1 && x.m.sale === 50000 && x.m.M.sale === 50000 && /낙찰가율 100%\(직접 넣은 값\)/.test(x.h), [x.m.ratio, x.m.M && x.m.M.ratio]);
    ok('money(): 범위 밖 비율은 null(조용히 바꾸지 않음)', RR.money({ price: 50000, ratio: 1.5, dep: 30000 }) === null && RR.money({ price: 50000, ratio: 0.2, dep: 30000 }) === null); }
  /* HF 공식 산식(색인 기준): 비단독·다가구 선순위 ≤ 주택가액(시세×90%)×60% */
  { const c = { dep: 10000, price: 50000, senior: 30000, sdep: 0, metro: true, jeonse: false, bad: [], trust: false, corp: false, use: '아파트', joint: false, kind: 'apt', daeji: true };
    const hf = RR.guarantees(c).find(g => g.k === 'hf');
    ok('HF: 선순위 3억 > 주택가액 4.5억×60%=2.7억 → 가입 어려움', hf.lv === 'r' && hf.cs.some(x => x.ok === false && /60%/.test(x.t)), hf.cs.map(x => [x.ok, x.t]));
    const hf2 = RR.guarantees(Object.assign({}, c, { senior: 20000 })).find(g => g.k === 'hf');
    ok('HF: 선순위 2억 ≤ 2.7억 → 통과지만 녹색 아님(공식 확인 필요)', hf2.lv === 'n' && !hf2.cs.some(x => x.ok === false), hf2.cs.map(x => [x.ok, x.t]));
    const hf3 = RR.guarantees(Object.assign({}, c, { use: '다가구주택', kind: '', senior: 25000, sdep: 12000 })).find(g => g.k === 'hf');
    ok('HF: 다가구 — 선순위 총액 3.7억 > 4.5억×80%=3.6억 → 가입 어려움', hf3.lv === 'r' && hf3.cs.some(x => x.ok === false && /80%/.test(x.t)), hf3.cs.map(x => [x.ok, x.t]));
    ok('HF 근거: 공식 주소(corp.hf.go.kr) · 원문 확인 필요', /corp\.hf\.go\.kr/.test(JSON.stringify(hf.src)) && hf.src.every(s => !s.at)); }
  /* 버팀목: 순자산 3억 4,500만 · 보증금 70% · 수도권 밖 비도시 읍·면 100㎡ */
  { const L1 = RR.loans({ dep: 15000, metro: false, area: 95, use: '단독주택', bad: [], trust: false }, null)[0];
    const ar = L1.cs.find(x => /85㎡/.test(x.t));
    ok('버팀목: 수도권 밖 95㎡ · 읍·면 여부 모름 → 면적 확인 필요(빨강 아님)', ar.ok === null && L1.lv !== 'r', ar);
    const L2 = RR.loans({ dep: 15000, metro: false, area: 95, use: '단독주택', bad: [], trust: false, eup: true }, null)[0].cs.find(x => /85㎡/.test(x.t));
    ok('버팀목: 수도권 밖 읍·면 95㎡ → 도시지역 아닌지 확인 필요', L2.ok === null && /도시지역/.test(L2.why), L2);
    const L3 = RR.loans({ dep: 15000, metro: false, area: 95, use: '단독주택', bad: [], trust: false, eup: false }, null)[0].cs.find(x => /85㎡/.test(x.t));
    ok('버팀목: 수도권 밖 동 지역 95㎡ → 85㎡ 넘음', L3.ok === false, L3);
    const L4 = RR.loans({ dep: 15000, metro: true, area: 95, use: '아파트', bad: [], trust: false }, null)[0].cs.find(x => /85㎡/.test(x.t));
    ok('버팀목: 수도권 95㎡ → 85㎡ 넘음', L4.ok === false, L4);
    ok('버팀목: 순자산 3억 4,500만 · 보증금 70%', L1.rest.some(t => /3억 4,500만/.test(t)) && L1.rest.some(t => /70%/.test(t)) && !L1.rest.some(t => /3억 3,700만|80% 이내/.test(t)), L1.rest); }

  /* 형태별 시험 문서(tools/reg-variants, 가상 데이터) 전부: 판독 불가에서 단정 0건 */
  const dir = path.join(ROOT, 'tools/reg-variants/fixtures'); let n = 0, bad = [];
  for (const f of fs.readdirSync(dir).filter(f => /\.json$/.test(f))) {
    const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    for (const side of ['a', 'b']) {
      const s = j[side]; if (!s || !s.text) continue;
      const reg = G.parseText(s.text, s.weak ? { weak: s.weak } : null); if (!reg.ok) continue;
      const sum = G.summary(reg), rep = G.regReport(sum, {}), m = RR.model(reg, sum, rep, { dep: 20000 }, { p: {}, why: 'price' }), h = RR.html(m, {}, { dep: 20000 }, reg, sum); n++;
      const lienN = (rep.items.find(i => i.id === 'lien') || {}).lv === 'n';
      if (sum.unsure && (m.V.lv === 'g' || m.V.lv === 'y' || /위험 신호를 찾지 못했어요/.test(h))) bad.push(f + side + ':결론');
      if (lienN && (area(m, 'loan').lv !== 'n' || /채권최고액 합계<\/th><td>없어요/.test(h))) bad.push(f + side + ':을구');
      if (sum.unsure && m.GU.some(g => g.lv === 'g')) bad.push(f + side + ':보증');
      const SU = RR.secUnsure(sum), GAPI = ['seize', 'disp', 'auction', 'prov', 'trust', 'notice'], EULI = ['lien', 'lease'];
      if (m.A.some(a => a.rows.some(r => r.lv === 'g' && ((SU.gap && GAPI.indexOf(r.id) >= 0) || (SU.eul && EULI.indexOf(r.id) >= 0))))) bad.push(f + side + ':없어요 단정');
      if (sum.unsure && (m.SP.lv === 'g' || m.SP.get)) bad.push(f + side + ':최우선변제');
      if (!/등기 재구성 문서 보기/.test(h) || !/원본과 꼭 맞춰 보세요/.test(h) || (sum.unsure && !/읽지 못한 곳/.test(h))) bad.push(f + side + ':재구성 문서');
      if (!/등기부 진단 결과/.test(h) || !/보증금 지키는 3가지 조건/.test(h)) bad.push(f + side + ':구성');
    }
  }
  ok(`형태별 문서 ${n}건: 판독 불가 단정 0건·구성 빠짐 0건`, n >= 50 && !bad.length, bad.slice(0, 10));
  /* 경쟁 앱 이름·외부 전송 코드 없음 */
  const src = fs.readFileSync(path.join(ROOT, 'assets/reg-report.js'), 'utf8');
  ok('경쟁 앱 이름 없음', !/당근|daangn|직방|다방|호갱노노|네이버\s*부동산|아실/.test(src));
  ok('서류 글자 외부 전송 없음(fetch 는 공개 자료 경로만, POST 없음)', !/method\s*:\s*['"]POST/i.test(src) && (src.match(/fetch\(/g) || []).length === 1 && /fetch\(DATA \+ p/.test(src));
  ok('화면 문구 ~요체(습니다 없음)', !/습니다/.test(src));
  console.log(`reg-report: ${pass} 통과, ${fail} 실패`);
  process.exit(fail ? 1 : 0);
})();
