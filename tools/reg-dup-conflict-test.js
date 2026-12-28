/* 같은 순위번호 줄 중복·충돌 + 실제 빠진 쪽 — ChatGPT 독립 QA(12/28 16:34 KST HOLD, #929) 반례 고정. 자료는 모두 가짜(tools/fixtures/reg-failsafe/normal.txt 를 고친 것).
   원칙: 중복 제거는 내용이 완전히 같을 때만 · 같은 번호인데 소유자·지분·채권자·금액·말소 표시가 다르면 충돌 → 판독 불가 + 집주인 확정 금지 ·
         쪽이 모두 들어왔다는 독립 근거 없이 '빠진 쪽'을 지우지 않음(1/3·3/3 만 있으면 2쪽 누락). */
const fs = require('fs'), path = require('path');
const G = require('../assets/guard-core.js');
const N = fs.readFileSync(path.join(__dirname, 'fixtures/reg-failsafe/normal.txt'), 'utf8');
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) pass++; else { fail++; console.log('실패:', n, d !== undefined ? JSON.stringify(d).slice(0, 700) : ''); } };
const run = (t, o) => { const reg = G.parseText(t, o || { weak: [], ocr: true }), sum = G.summary(reg), rep = G.regReport(sum, {}); return { reg, sum, rep, it: id => rep.items.find(i => i.id === id) }; };
const ROW2 = '2 소유권이전 2016년8월1일 제2002호 2016년7월1일 매매 소유자 한가상 700101-******* 가상특별시 가상구';
const ROW2K = ROW2.replace('한가상', '김가상');
const EUL = '【 을 구 】 ( 소유권 이외의 권리에 관한 사항 )\n기록사항 없음';
const body = N.replace('-- 이 하 여 백 --', EUL + '\n-- 이 하 여 백 --');   // 을구 '기록사항 없음'까지 있는 완전한 본문
const noOwner = x => !/한\*상|김\*상/.test(x.it('own').v + ' ' + (x.it('own').s || '')) && x.it('own').lv === 'n' && /같은 순위번호/.test(x.it('own').v) && !x.sum.owner;
const held = x => x.sum.unsure && !x.sum.q.ok && x.rep.lv !== 'g';
ok('시험 자료: 기본 본문에 갑구 2번 줄이 한 번만', body.split(ROW2).length === 2);
{ const x = run(body);
  ok('기본(가짜) 본문: 판독 완료 · 한*상 단독', x.sum.q.ok && x.sum.owner === '한*상', [x.sum.q.miss, x.sum.owner]);
}
{ const x = run(body.replace(ROW2, ROW2 + '\n' + ROW2));   // 겹쳐 찍은 똑같은 줄
  ok('똑같은 줄 두 번(겹쳐 찍음) → 한 줄로 · 판독 완료 · 한*상', x.reg.gap.filter(r => r.no === '2').length === 1 && x.sum.q.ok && x.sum.owner === '한*상', [x.reg.gap.map(r => r.no + r.holder), x.sum.q.miss]);
}
/* ① 같은 번호·같은 날짜, 소유자만 다름 */
for (const [nm, t] of [['한가상→김가상', body.replace(ROW2, ROW2 + '\n' + ROW2K)], ['김가상→한가상(순서 반대)', body.replace(ROW2, ROW2K + '\n' + ROW2)]]) {
  const x = run(t);
  ok(`①(${nm}) 같은 번호·같은 날짜인데 소유자가 다름 → 판독 불가 · 안전(g) 아님`, held(x) && x.sum.q.miss.some(z => /갑구 2번/.test(z.t)), [x.sum.q.miss, x.rep.lv]);
  ok(`①(${nm}) 집주인 확정 금지(한*상·김*상 어느 쪽도 단정 안 함)`, noOwner(x), x.it('own'));
}
{ const t = body.replace(ROW2, ROW2 + '\n' + ROW2.replace('소유자 한가상', '공유자 지분 2분의 1 한가상'));   // 지분 표시만 다름
  const x = run(t);
  ok('①-지분: 같은 번호 줄의 지분 표시가 다름 → 판독 불가 · 집주인 확정 금지', held(x) && x.it('own').lv !== 'g', [x.sum.q.miss, x.it('own')]);
}
const L1 = '1 근저당권설정 2020년1월1일 제3003호 2020년1월1일 설정계약 채권최고액 금100,000,000원 근저당권자 가상은행';
const bodyE = N.replace('-- 이 하 여 백 --', '【 을 구 】 ( 소유권 이외의 권리에 관한 사항 )\n' + L1 + '\n-- 이 하 여 백 --').replace('3. (근)저당권 및 전세권 등 ( 을구 )\n- 기록사항 없음', '3. (근)저당권 및 전세권 등 ( 을구 )\n1 근저당권설정 2020년1월1일 제3003호 채권최고액 금100,000,000원');
{ const x = run(bodyE);
  ok('을구 기본(가짜): 판독 완료 · 선순위 1억', x.sum.q.ok && x.sum.senior === 10000, [x.sum.q.miss, x.sum.senior]);
}
for (const [nm, b] of [['채권자', L1.replace('가상은행', '가상캐피탈')], ['금액', L1.replace('금100,000,000원', '금150,000,000원')], ['말소 표시', L1 + ' [말소표시]']]) {
  const x = run(bodyE.replace(L1, L1 + '\n' + b));
  ok(`①-${nm}: 같은 을구 1번 줄의 ${nm}이 다름 → 판독 불가 · 선순위 확인 못 함`, held(x) && /확인 못 함/.test(x.it('lien').v), [x.sum.q.miss, x.it('lien')]);
}
/* ② 요약 바로 앞에 다른 소유자의 같은 번호·같은 날짜 줄 */
{ const t = N.replace('주요 등기사항 요약', ROW2K + '\n주요 등기사항 요약');
  const x = run(t);
  ok('② 시험 자료: 요약 앞에 김가상 2번 줄이 들어감', t.indexOf(ROW2K) > 0 && t.indexOf(ROW2K) < t.indexOf('주요 등기사항 요약'));
  ok('② 요약(한가상)과 맞더라도 갑구 같은 번호 충돌 → 판독 불가 · 집주인 확정 금지', held(x) && noOwner(x), [x.sum.q.miss, x.it('own')]);
}
/* ③ 쪽 번호 1/3 · 3/3 만(2쪽 실제 누락) */
{ const t = N.replace('1/2', '1/3').replace(/^2\/2$/m, '3/3');
  ok('③ 시험 자료: 1/3·3/3 만 있음', /1\/3/.test(t) && /3\/3/.test(t) && !/2\/3/.test(t));
  for (const o of [{ weak: [], ocr: true }, { weak: [] }]) {
    const x = run(t, o);
    ok(`③(${o.ocr ? '사진' : '글자 층'}) 2쪽 누락 → 빠진 쪽 유지 · 판독 불가`, held(x) && x.sum.q.miss.some(z => z.k === 'page' && /2쪽/.test(z.t)), [x.reg.q.miss, x.sum.q.miss]);
  }
}
/* ④ 12/28 추가 확인에서 찾은 변형: 충돌이 숨던 다른 길 */
for (const [bn, b] of [['요약 없음', N.slice(0, N.indexOf('-- 이 하 여 백 --')) + EUL + '\n-- 이 하 여 백 --'], ['요약 있음', body]]) {
  const SH = ROW2.replace('소유자 한가상', '지분 2분의 1 한가상');
  for (const [nm, t] of [['지분', b.replace(ROW2, ROW2 + '\n' + SH)], ['지분(순서 반대)', b.replace(ROW2, SH + '\n' + ROW2)], ['주민번호 앞자리(동명이인)', b.replace(ROW2, ROW2 + '\n' + ROW2.replace('700101', '800202'))],
    ['을구 제목 뒤 다른 소유자', b.replace(EUL, EUL + '\n' + ROW2K)], ['세 줄 중 하나만 다름', b.replace(ROW2, ROW2 + '\n' + ROW2 + '\n' + ROW2K)], ['말소 표시', b.replace(ROW2, ROW2 + '\n' + ROW2 + ' [말소표시]')]]) {
    const x = run(t); ok(`④(${bn}) ${nm} → 판독 불가 · 집주인 확정 금지`, held(x) && noOwner(x), [x.sum.q.miss, x.it('own').v]);
  }
  { const x = run(b.replace(EUL, EUL + '\n' + ROW2K.replace(/^2/, '3').replace('2016년8월', '2020년8월'))); ok(`④(${bn}) 갑구에 없는 새 소유권 줄이 을구 뒤에서 읽힘 → 옛 소유자를 단정하지 않음`, held(x) && x.it('own').lv === 'n' && !x.sum.owner, [x.sum.q.miss, x.it('own').v]); }
  { const x = run(b.replace(EUL, EUL + '\n' + ROW2)); ok(`④-대조(${bn}) 을구 제목 뒤 똑같은 줄은 한 줄로 · 판독 완료`, x.sum.q.ok && x.sum.owner === '한*상', [x.sum.q.miss, x.sum.owner]); }
}
for (const o of [{ weak: [], ocr: true }, { weak: [] }]) for (const [a, z, w] of [['1/3', '', '2·3쪽'], ['', '3/3', '1·2쪽'], ['1/4', '4/4', '2·3쪽'], ['1/3', '2/3', '3쪽']]) {
  const x = run(N.replace('1/2', a).replace(/^2\/2$/m, z), o);
  ok(`④-쪽(${o.ocr ? '사진' : '글자 층'}) '${a || '-'}'·'${z || '-'}' 만 보임 → ${w} 누락 유지`, held(x) && x.sum.q.miss.some(q => q.k === 'page' && q.t.indexOf(w) === 0), x.sum.q.miss);
}
{ /* 공동 소유: 본문 소유자가 요약에 없으면 불일치 */
  const co = ROW2.replace('소유자 한가상 700101-*******', '공유자 지분 2분의 1 한가상 700101-******* 지분 2분의 1 박가상 710101-*******');
  const S = (t, r) => t.replace('한가상 (소유자) 700101-******* 단독소유 2', r);
  const good = run(S(body.replace(ROW2, co), '한가상 (공유자) 700101-******* 2분의 1 2\n박가상 (공유자) 710101-******* 2분의 1 2'));
  ok('⑤-대조 공동 소유 둘 다 요약과 맞음 → 판독 완료 · 공동 소유', good.sum.q.ok && good.sum.co && good.sum.owners.length === 2, [good.sum.q.miss, good.it('own').v]);
  const mis = run(S(body.replace(ROW2, co.replace('지분 2분의 1 박가상', '지분 2분의 1 박어')), '한가상 (공유자) 700101-******* 2분의 1 2\n박** (공유자) 710101-******* 2분의 1 2'));
  ok('⑤ 공유자 이름이 가림 오독(박어 ↔ 박**) → 비교 불능 · 요약 이름 · "요약 기준" 표시', mis.sum.nameCheck === 'unk' && /박\*\*/.test(mis.it('own').v) && /요약 기준/.test(mis.it('own').v), [mis.sum.nameCheck, mis.it('own').v]);
  const bad = run(S(body.replace(ROW2, co), '한가상 (공유자) 700101-******* 2분의 1 2\n한가상 (공유자) 700101-******* 2분의 1 2'));
  ok('⑤ 본문 공유자(박가상)가 요약에 없음 → 불일치 · 판독 불가', held(bad) && bad.sum.nameCheck === 'diff', [bad.sum.q.miss, bad.sum.nameCheck]);
}
console.log(`같은 번호 줄 충돌·빠진 쪽(가짜 자료): ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
