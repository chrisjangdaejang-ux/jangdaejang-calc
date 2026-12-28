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
  const S1 = RR.smallPrio({ zone: { z: 'seoul', sure: true }, dep: 10000, sale: 40000, at: '2021-05-03' });
  ok('최우선변제: 2021.5.11 이전 담보 → 2018.9.18 기준(서울 1억 1천만·3,700만)', S1.cap === 11000 && S1.amt === 3700 && S1.lv === 'g' && S1.get === 3700, S1);
  const S2 = RR.smallPrio({ zone: { z: 'seoul', sure: true }, dep: 16000, sale: 60000, at: '' });
  ok('최우선변제: 담보 없음 → 현행(서울 1억 6,500만 이하 → 5,500만)', S2.cap === 16500 && S2.get === 5500 && S2.lv === 'g', S2);
  const S3 = RR.smallPrio({ zone: { z: 'seoul', sure: true }, dep: 20000, sale: 60000, at: '2024-01-01' });
  ok('최우선변제: 보증금이 기준 초과 → 대상 아님(주의)', S3.lv === 'y' && /대상\(1억 6,500만 원 이하\)이 아니에요/.test(S3.t), S3.t);
  const S4 = RR.smallPrio({ zone: { z: 'over', sure: true }, dep: 5000, sale: 6000, at: '2023-03-01' });
  ok('최우선변제: 경매가 절반 한도(6,000만 → 3,000만)', S4.get === 3000, S4);
  const S5 = RR.smallPrio({ zone: { z: 'metro', sure: true }, dep: 5000, sale: 30000, at: '2019-01-01' });
  ok('최우선변제: 원문 미확인 기간·지역은 금액을 지어내지 않음', S5.lv === 'n' && !S5.get, S5);
  const S6 = RR.smallPrio({ zone: { z: 'seoul', sure: true }, dep: 5000, sale: 30000, at: '2016-01-01' });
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
  if (x.reg.q.ok) {
    ok('가처분만: 압류·가압류 없어요', rowOf(x.m, 'seize').lv === 'g', rowOf(x.m, 'seize'));
    ok('가처분만: 소유권 영역 가처분 위험', rowOf(x.m, 'disp').lv === 'r' && area(x.m, 'title').lv === 'r');
  } else ok('가처분만 합성 등기부 판독', false, x.reg.q);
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
  ok('원본 대조: 말소 숨기기 단추·안내', /data-rr-off/.test(x.h) && /원본과 맞춰/.test(x.h));
  ok('고지: 계약 전·잔금 직전 재확인 + 법적 효력 없음', /잔금 보내기 직전/.test(x.h) && /법적 효력이 없고/.test(x.h));
  const hug = x.m.GU[0];
  ok('HUG: 보증금 3억 + 빚 2.4억 ≤ 5억×90%? → 아님(✕)', hug.cs.some(c => c.ok === false && /90%/.test(c.t)), hug.cs);
}
{ const R = RR.repOf([{ d: '20261120', a: 59.9, p: 80000 }, { d: '20261001', a: 59.9, p: 78000 }, { d: '20260301', a: 84.9, p: 100000 }], '20261130', 59.9);
  ok('기간 규칙: 3개월 5건 미만 → 최근 1년, 같은 면적 가운데값', R && R.lab === '최근 1년' && R.n === 2 && R.med === 79000 && R.few, R);
  const R2 = RR.repOf([{ d: '20261120', a: 84.9, p: 100000 }], '20261130', 59.9);
  ok('같은 면적 없으면 3.3㎡당 값 × 내 면적', R2 && R2.by === 'ppy' && Math.abs(R2.med - 100000 / 84.9 * 59.9) / R2.med < 0.002, R2);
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
  /* 시세를 못 찾은 화면: 계산하지 않고 직접 넣기 안내 */
  const x = run(FX('normal.txt'), { dep: 20000 }, { p: {}, why: 'price' });
  ok('시세 없음: 돈 그래프 "아직 계산하지 못했어요" + 직접 넣기', /시세를 찾지 못해 아직 계산하지 못했어요/.test(x.h) && /시세 직접 고치기/.test(x.h));
  ok('건물 용도 없음: "확인 필요 — 건축물대장"', /확인 필요 — 정부24·세움터/.test(x.h));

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
