/* 등기부 판독 안전 관문 회귀 시험 — engine #279 · 대표 12/23 P0(ChatGPT 독립 시험 11건 중 3건 + 추가 3건 오류 재현)
   원칙: 다 읽지 못한(을구 누락·줄/날짜/금액 판독 실패·쪽 빠짐·잘림·흐린 사진·표제부 없음) 등기부는 절대 '괜찮아요'·'없어요'·0원·자동 입력으로 보이지 않음.
   정상 / 위험 / 말소 / 판독 불가 4종 + ChatGPT 재현 6건. 문서는 모두 합성(tools/fixtures/reg-failsafe — 가상 이름·주소). */
const fs = require('fs'), path = require('path');
const G = require('../assets/guard-core.js');
const R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const FX = n => R('tools/fixtures/reg-failsafe/' + n);
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) pass++; else { fail++; console.log('실패:', n, d !== undefined ? JSON.stringify(d).slice(0, 600) : ''); } };
const run = (t, o) => { const reg = G.parseText(t, o), sum = reg.ok ? G.summary(reg) : null, rep = sum ? G.regReport(sum, {}) : null; return { reg, sum, rep, it: id => rep && rep.items.find(i => i.id === id) }; };
const NOT_SAFE = (n, x) => {   // 판독 불가 공통 단언
  ok(n + ' → 등기부로는 인식', x.reg.ok, x.reg);
  ok(n + ' → 판독 상태 불완전(q.ok=false)', x.reg.q && (x.reg.q.ok === false || x.sum.unsure), x.reg.q);
  ok(n + ' → 전체 판정이 괜찮아요(g)·주의(y)가 아님', x.rep && x.rep.lv !== 'g' && x.rep.lv !== 'y', x.rep && [x.rep.lv, x.rep.head]);
  ok(n + ' → "판독 불가 — 원본 확인 필요" 안내 + 읽지 못한 곳', x.rep && /판독 불가 — 원본 확인 필요/.test(x.rep.head + x.rep.items.map(i => i.v).join()) && /읽지 못한 곳/.test(x.rep.sub), x.rep && [x.rep.head, x.rep.sub]);
  ok(n + ' → "큰 위험 신호는 보이지 않아요" 없음', x.rep && !/큰 위험 신호는 보이지 않아요/.test(x.rep.head));
  ok(n + ' → sum.unsure=true(선순위 자동 입력 금지 신호)', x.sum && x.sum.unsure === true);
};
const EULX = (t, a, b) => { const i = t.indexOf('【 을 구 】'); return i < 0 ? t : t.slice(0, i) + t.slice(i).replace(a, b); };

/* ---------- ① 정상 ---------- */
{ const x = run(FX('normal.txt'));
  ok('정상: 판독 완료(q.ok)', x.reg.ok && x.reg.q.ok && x.reg.q.eulNone, x.reg.q);
  ok('정상: 괜찮아요(g) · 선순위 없어요', x.rep.lv === 'g' && x.it('lien').v === '없어요' && x.sum.senior === 0, [x.rep.lv, x.it('lien')]);
  ok('정상: 집주인 한*상(단독) · 2016.08부터', x.sum.owner === '한*상' && x.sum.ownerAt === '2016-08-01' && !x.sum.co, [x.sum.owner, x.sum.ownerAt]);
  ok('정상: 을구 기록사항 없음이 적힌 경우만 "좋은 신호"', /좋은 신호/.test(G.easyView(x.reg)));
}
{ const x = run(FX('normal-lien.txt'));
  ok('정상(근저당): 판독 완료 · 주의(y) · 선순위 2.4억', x.reg.q.ok && x.rep.lv === 'y' && x.sum.senior === 24000 && x.sum.liens.length === 1, [x.reg.q, x.rep.lv, x.sum.senior]);
}
/* ---------- ② 위험 ---------- */
{ const x = run(FX('risk.txt'));
  ok('위험: 위험(r)', x.rep.lv === 'r', x.rep.lv);
  ok('위험: 압류·가처분·경매·신탁·임차권 모두 있어요', ['seize', 'auction', 'trust', 'lease'].every(k => x.it(k).lv === 'r'), x.rep.items.map(i => i.id + i.lv));
  ok('위험: 선순위 근저당 9,600만 + 임차권 2억', x.sum.senior === 9600 + 20000, x.sum.senior);
  ok('위험: 판독 완료(q.ok — 표제부·갑구·을구·이하 여백)', x.reg.q.ok, x.reg.q);
}
/* ---------- ③ 말소 ---------- */
{ const x = run(FX('cancelled.txt'));
  ok('말소: 판독 완료', x.reg.q.ok, x.reg.q);
  ok('말소: 근저당(변경 포함)·전세권 말소 → 선순위 0 · 없어요', x.sum.senior === 0 && x.sum.liens.length === 0 && x.it('lien').v === '없어요', x.sum);
  ok('말소: 가압류·경매·신탁(신탁재산의 귀속으로 말소) 모두 없어요', !x.sum.flags.seize && !x.sum.flags.auction && !x.sum.flags.trust, x.sum.flags);
  ok('말소: 지금 집주인 = 신탁재산 귀속 받은 표*상', x.sum.owner === '표*상', x.sum.owner);
  ok('말소: 괜찮아요(g)', x.rep.lv === 'g', [x.rep.lv, x.rep.items.map(i => i.id + i.lv)]);
  const ez = G.easyView(x.reg);
  ok('말소: 쉽게 읽는 등기부에 지워진 기록 표시', (ez.match(/지워진 기록/g) || []).length >= 6, (ez.match(/지워진 기록/g) || []).length);
}
/* ---------- ④ 판독 불가 ---------- */
const L = FX('normal-lien.txt');
{ const t = L.slice(0, L.indexOf('【 을 구 】')) + '-- 이 하 여 백 --'; const x = run(t);   // ChatGPT ① 을구 누락
  NOT_SAFE('ChatGPT①을구 누락', x);
  ok('ChatGPT①을구 누락: 선순위 "확인 못 함"(0원·없어요 아님)', x.it('lien').lv === 'n' && x.it('lien').v === '확인 못 함', x.it('lien'));
  ok('ChatGPT①을구 누락: 임차권등기도 "확인 못 함"', x.it('lease').lv === 'n', x.it('lease'));
  ok('ChatGPT①을구 누락: 쉽게 읽는 등기부가 "좋은 신호"라 하지 않음', !/좋은 신호/.test(G.easyView(x.reg)) && /을구를 읽지 못했어요/.test(G.easyView(x.reg)));
  ok('ChatGPT①을구 누락: 중개사 확인·설명서 을구 칸이 "해당 없음"이 아님', !/해당 없음/.test(G.confirmDoc(x.reg).eul), G.confirmDoc(x.reg).eul);
}
{ const x = run(EULX(L, '2021년5월3일 제5101호 2021년5월3일', '2O21넌5윌3일 제51O1호 2021년5월3일'));   // ChatGPT ② 근저당 줄 날짜 판독 실패
  NOT_SAFE('ChatGPT②근저당 날짜 판독 실패', x);
  ok('ChatGPT②: 읽지 못한 곳에 을구 1번 줄', x.rep.miss.some(z => z.k === 'rows' && /을구 1번/.test(z.t)), x.rep.miss);
  ok('ChatGPT②: 선순위 0원으로 안 보임', x.it('lien').v !== '없어요' && !/^0원/.test(x.it('lien').v), x.it('lien'));
}
{ const x = run(EULX(L, '채권최고액 금240,000,000원', '채권최고액 금24O,OOO,OOO'));   // ChatGPT ③ 채권최고액 판독 실패
  NOT_SAFE('ChatGPT③채권최고액 판독 실패', x);
  ok('ChatGPT③: 근저당 줄은 읽었지만 금액은 "확인 못 함"', x.sum.liens.length === 1 && x.it('lien').lv === 'n' && /확인 못 함/.test(x.it('lien').v) && /금액 확인 못 함/.test(x.it('lien').s), x.it('lien'));
}
{ const x = run(EULX(L, '채권최고액 금240,000,000원', '채무자 오가상'));
  NOT_SAFE('채권최고액 글자 자체가 없음', x);
}
{ const t = FX('normal.txt').replace('1/2', '1/3').replace('2/2', '3/3'); const x = run(t); NOT_SAFE('쪽 빠짐(1·3쪽만)', x); ok('쪽 빠짐: 2쪽', x.rep.miss.some(z => z.k === 'page' && /2쪽/.test(z.t)), x.rep.miss); }
{ const x = run(L.replace('-- 이 하 여 백 --', '')); NOT_SAFE('끝이 잘림(이하 여백 없음)', x); }
{ const x = run(FX('normal.txt'), { weak: [2] }); NOT_SAFE('흐린 사진 쪽', x); }
{ const x = run(FX('normal.txt').replace(/【 표 제 부 】[^\n]*\n[^\n]*\n[^\n]*\n/, '')); NOT_SAFE('표제부 없음', x); }
{ const x = run(FX('normal.txt').replace('3. (근)저당권 및 전세권 등 ( 을구 )\n- 기록사항 없음', '3. (근)저당권 및 전세권 등 ( 을구 )')); NOT_SAFE('을구 표 없음 + 기록사항 없음 문구도 없음', x); }
{ const t = L.replace('2 소유권이전 2021년5월3일 제5100호', '2 소유권이전 2O21넌5윌3일 제51OO호'); const x = run(t); NOT_SAFE('갑구 소유권 줄 날짜 판독 실패', x); ok('갑구 줄 판독 실패: 압류 등 "확인 못 함"', x.it('seize').lv === 'n', x.it('seize')); }
{ const x = run(EULX(L, '-- 이 하 여 백 --', '2 압류 2026년1월2일 제12호 2026년1월1일 압류 권리자 가상구\n-- 이 하 여 백 --'));
  ok('을구에 섞인 압류도 줄로 읽음(판독 완료)', x.reg.eul.length === 2 && x.reg.q.ok, x.reg); }
ok('등기부 아님 → ok=false(안전 판정 없음)', !G.parseText('아무 문서 2026년1월1일 근저당').ok && !G.parseText('').ok);
ok('스캔(글자 없음) → ok=false', !G.parseText('   \n  ').ok);
/* ---------- ④-2 사진 판독에서 실제로 나온 모양(12/23 화면 시험) ---------- */
{ const x = run(FX('risk.txt').replace('1 근저당권설정 2019년1월7일', '1근저당권설정 2019년1월7일'));
  ok('번호와 목적이 붙은 줄(1근저당권설정)도 읽음 → 선순위 9,600만+2억', x.sum.senior === 29600 && x.reg.q.ok, [x.sum.senior, x.reg.q]); }
{ const x = run(FX('normal-lien.txt').replace('1 근저당권설정 2021년5월3일 제5101호', 'l 근저당권설정 2O21넌5윌3일 제51O1호'));
  NOT_SAFE('을구 첫 줄 번호·날짜를 통째로 못 읽음', x); }
{ const x = run(FX('cancelled.txt').replace('2 1번근저당권설정등기말소 2022년9월1일', '21번근저당권설정등기말소 2O22넌9윌1일'));
  NOT_SAFE('말소 줄을 못 읽음(지워진 근저당이 살아 있는 것처럼 보일 수 있음)', x); }
{ const t = FX('normal-lien.txt').replace('-- 이 하 여 백 --', '2 근저당권설정 2022년1월1일 제1호 2022년1월1일 설정계약 채권최고액 금50,000,000원 근저당권자 가상금고 3 근저당권설정 2O22 채권최고액 금60,000,000원 근저당권자 가상조합\n-- 이 하 여 백 --');
  NOT_SAFE('두 줄이 붙어 읽힘(채권최고액 2개)', run(t)); }
/* ---------- ⑤ ChatGPT 추가 3건(12/23 20:34 댓글) ---------- */
{ const t = FX('normal.txt').replace('2 소유권이전 2016년8월1일 제2002호 2016년7월1일 매매 소유자 한가상 700101-******* 가상특별시 가상구',
    '2 소유권이전 2016년8월1일 제2002호 2016년7월1일 매매 공유자 지분 2분의 1 한가상 700101-******* 가상특별시 가상구 지분 2분의 1 두가상 710101-******* 가상특별시 가상구')
    .replace('한가상 (소유자) 700101-******* 단독소유 2', '한가상 (공유자) 700101-******* 2분의 1 2\n두가상 (공유자) 710101-******* 2분의 1 2');   // 맨 뒤 요약도 같은 공유로(12/28 요약 대조 뒤 — 요약과 갑구가 다르면 판독 불가가 맞음)
  { const y = run(t.replace('한가상 (공유자) 700101-******* 2분의 1 2\n두가상 (공유자) 710101-******* 2분의 1 2', '한가상 (소유자) 700101-******* 단독소유 2'));
    ok('공유자 2인 · 요약은 단독: 공동/단독을 단정하지 않고 판독 불가 · 집주인 확인 필요', y.sum.unsure && !y.sum.co && !y.sum.owner && y.it('own').lv === 'n' && /확인 필요/.test(y.it('own').v), [y.sum.q.miss, y.it('own')]); }
  const x = run(t);
  ok('공유자 2인: 공동 소유로 표시 · 두 사람·지분 모두', x.sum.co && x.sum.owners.length === 2 && /한\*상\(지분 2분의 1\)/.test(x.sum.owner) && /두\*상\(지분 2분의 1\)/.test(x.sum.owner), [x.sum.owner, x.sum.owners]);
  ok('공유자 2인: 괜찮아요(g) 아님 · 집주인 칸 주의', x.rep.lv !== 'g' && x.it('own').lv === 'y', [x.rep.lv, x.it('own')]);
  ok('공유자 2인: 이름 전체·주민번호 없음', !/한가상|두가상|\d{6}-/.test(JSON.stringify(x.sum)));
}
{ const t = FX('normal.txt').replace('3. (근)저당권 및 전세권 등 ( 을구 )\n- 기록사항 없음', '3. (근)저당권 및 전세권 등 ( 을구 )\n1 지상권설정 가상전력공사')
    .replace('-- 이 하 여 백 --', '【 을 구 】 ( 소유권 이외의 권리에 관한 사항 )\n순위번호 등 기 목 적 접 수 등 기 원 인 권리자 및 기타사항\n1 지상권설정 2019년9월9일 제909호 2019년9월1일 설정계약 목적 송전선 소유 범위 토지 일부 존속기간 30년 지상권자 가상전력공사\n-- 이 하 여 백 --');
  const x = run(t);
  ok('지상권: 을구 줄로 읽음', x.reg.eul.length === 1 && /지상권설정/.test(x.reg.eul[0].purpose), x.reg.eul);
  ok('지상권: 그 밖의 권리(주의)로 표시 · 괜찮아요(g) 아님', x.it('other') && x.it('other').lv === 'y' && x.rep.lv !== 'g', [x.rep.lv, x.it('other')]);
}
{ const t = EULX(L, '-- 이 하 여 백 --', '2 1번근저당권설정등기말소 2023년1월1일 제11호 2023년1월1일 해지\n3 1번근저당권설정등기말소회복 2023년2월1일 제22호 2023년1월20일 가상지방법원의 판결\n-- 이 하 여 백 --');
  const x = run(t);
  ok('말소회복: 회복된 근저당 2.4억이 살아 있음', x.sum.liens.length === 1 && x.sum.senior === 24000, [x.sum.liens, x.reg.eul]);
  ok('말소회복: 괜찮아요(g) 아님 · 판독 완료', x.rep.lv === 'y' && x.reg.q.ok, [x.rep.lv, x.reg.q]);
  ok('말소회복: 쉽게 읽는 등기부에 "다시 살렸어요"', /다시 살렸어요/.test(G.easyView(x.reg)));
}
/* ---------- ⑥ 부기(이전·변경) 중복 계산 없음 ---------- */
{ const t = EULX(L, '-- 이 하 여 백 --', '1-1 1번근저당권이전 2024년3월3일 제33호 2024년3월2일 확정채권양도 근저당권자 주식회사가상캐피탈\n1-2 1번근저당권변경 2024년4월4일 제44호 2024년4월4일 변경계약 채무자 오가상\n-- 이 하 여 백 --');
  const x = run(t);
  ok('근저당 이전·채무자 변경 부기: 근저당 1건 2.4억(두 번 세지 않음) · 판독 완료', x.sum.liens.length === 1 && x.sum.senior === 24000 && x.reg.q.ok, [x.sum.liens, x.reg.q]);
}
/* ---------- ⑦ 화면 연결: 판독 불가면 자동 입력·안전 표시 금지 ---------- */
const RU = R('assets/reg-upload.js'), DA = R('assets/doc-attach.js'), JS = R('jeonse/safety/index.html');
ok('reg-upload: 판독 결과(q)를 넘기고 흐린 쪽 번호 전달', /G\.parseText\(text,\s*ocr \? \{ weak: ocr\.weak(?:, ocr: true)? \}/.test(RU));
ok('reg-upload: 요약은 summary(판독 상태 포함)로', /G\.summary \? G\.summary\(reg\)/.test(RU));
ok('reg-upload: 판독 불가면 onResult(선순위 자동 입력) 호출 안 함', /if \(sum\.unsure\)[\s\S]{0,400}return;[\s\S]{0,200}opt\.onResult/.test(RU));
ok('reg-upload: 판독 불가면 참고 계산에 "보증금 전액이 남아요" 안 보임', /sum\.unsure\) \{ out\.innerHTML/.test(RU));
ok('doc-attach: 판독 불가면 모아서 보기에 채권최고액·등기부 읽음 등록 안 함', /!sum\.unsure/.test(DA) && /weak:/.test(DA));
ok('전세 안전 점검: regFill 이 판독 불가 결과를 넣지 않음', /function regFill\(sum\)\{\s*if \(!\(sum && sum\.senior >= 0\) \|\| sum\.unsure\)/.test(JS));
console.log(`등기부 판독 안전 관문(정상·위험·말소·판독 불가 + ChatGPT 재현 6건): ${pass} 통과 · ${fail} 실패`);
if (fail) process.exitCode = 1;
