/* 내 비서 '청약 가점 계산해줘' 회귀 시험(대표 12/9 — 소식 묶음 속 분양 카드 '디에이치 반포124 청약 전에 볼 것'으로 엉뚱하게 가던 것) — 실행: node tools/asst-cyscore-test.js </dev/null
   원인: 내 비서 첫 화면 오늘 톡 묶음에 분양 소식(디에이치 반포124)이 있으면, '청약'이 든 말은 무엇이든 그 카드 이어 묻기(asst-topics bun)로 감
   고친 것: ① 가점 계산 말('청약 가점 계산해줘'·'내 가점 몇 점?')은 바로 계산 주제(asst-topics cyscore) — 무주택 기간·부양가족·통장 기간 중 모자란 것만 한 번에 되묻고,
              이미 말한 값(이번 문장·앞선 대화·되물음 답 '7년, 2명, 10년')은 다시 묻지 않음. 점수는 청약 가점 계산기와 같은 함수(cy-engine CY.homeless·dependents·accScore)
            ② 카드를 가리키지 않는 내 자격 말('청약 자격 돼요?'·'특공 되나요?'·'1순위 되나요?')은 소식 카드로 가지 않고 청약 상담(길잡이 cy_where — 계산기 엔진)
            ③ 가점 결과 뒤 청약 상담으로 가면 방금 말한 부양가족·집 여부는 다시 묻지 않음 ④ 생년월일 1990년대('1990년 5월 1일')를 못 알아듣던 것
            ⑤ 답 끝 단추가 뒤에 붙는 맞춤 소식 제안 카드에 가려 사라지던 것 */
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const AT = require('../assets/asst-topics.js'), CYE = require('../chungyak/cy-engine.js'), G = require('../assets/guide-core.js');
const SC = JSON.parse(read('assets/guide/scenarios.json')), LEX = JSON.parse(read('assets/guide/lexicon.json')), CT = JSON.parse(read('tools/guide-eval/ctx.json'));
const D = { sc: SC.sc, lex: LEX, q: SC.q, narrow: SC.narrow, src: SC.src }, ctx = { sgg: CT.sgg, sido: CT.sido, today: '2026-12-09' };
let ok = 0, bad = 0;
const check = (name, cond, got) => { if (cond) ok++; else { bad++; console.log('  실패: ' + name + (got !== undefined ? ' — ' + JSON.stringify(got).slice(0, 300) : '')); } };
const TODAY = '2026-12-09';
/* 내 비서 첫 화면과 같은 대화 줄: 오늘 톡 묶음(more)에 분양 소식 + 다른 소식 */
const LOG = [{ who: 'bot', t: '안녕하세요' }, { who: 'bot', more: [{ kind: 'hot', head: '디에이치 반포124 일반분양가 3.3㎡당 9,768만 원…전용 84㎡ 33억 원대', short: '반포124 분양가' }, { kind: 'hot', head: '서울 집값, 95주 만에 하락 전환' }] }];
const ask = (t, pend, log) => AT.answer(t, pend || null, { log: log || LOG, today: TODAY });
const head = r => r ? ((r.card && r.card.head) || (r.ask && r.ask.t) || '') : '';

/* ① 변형 15개 */
const V = [
  ['청약 가점 계산해줘', 'calc'], ['청약 가점 계산해 줘', 'calc'], ['내 청약 가점 몇 점이야?', 'calc'], ['가점 얼마나 나와요?', 'calc'], ['청약 가점', 'calc'],
  ['무주택 7년 부양가족 2명 통장 10년 가점 계산해줘', 'calc'], ['부양가족 3명인데 가점 몇 점?', 'calc'],
  ['청약 자격 돼요?', 'cy'], ['특공 되나요?', 'cy'], ['신혼 특공 자격 되나요?', 'cy'], ['청약 넣을 수 있어요?', 'cy'], ['1순위 되나요?', 'cy'],
  ['청약 당첨 가능성 있어요?', 'cy'], ['무주택인데 청약 자격 돼?', 'cy'], ['특별공급 자격 되나요?', 'cy']];
check('변형 15개', V.length === 15);
const wrong = [];
for (const [q, want] of V) {
  const r = ask(q);
  if (/반포|분양 단지/.test(head(r))) { wrong.push([q, '소식 카드로 감', head(r)]); continue; }
  if (want === 'calc' && !(r && r.topic === 'cyscore')) wrong.push([q, '가점 계산 아님', r && r.topic]);
  if (want === 'cy') {
    const top = G.classify(q, D, ctx).top;
    const topicOk = !r || /^(cy)$/.test(r.topic);   // 규칙 주제가 없거나(→ 길잡이) 청약 안내
    if (!topicOk || !(r || (top && top.id === 'cy_where'))) wrong.push([q, '청약 상담 아님', r && r.topic, top && top.id]);
  }
}
check('15개 모두 소식 카드로 가지 않고 가점 계산(7개)·청약 상담(8개)으로', !wrong.length, wrong);
/* 카드를 가리키는 말은 그대로 카드(engine #239 J19 등) */
check("'그거 언제야?' → 반포124 청약 일정(카드 이어 묻기 그대로)", /반포124 청약 일정/.test(head(AT.answer(AT.rewrite('그거 언제야?', LOG).t, null, { log: LOG }))));
check("'나도 청약 가능해?' → 카드 단지 기준 그대로", /반포124/.test(head(AT.answer(AT.rewrite('나도 청약 가능해?', LOG).t, null, { log: LOG }))));
check("'디에이치 반포124 청약 자격 돼요?'(이름을 말함) → 카드 단지 기준", /반포124/.test(head(ask('디에이치 반포124 청약 자격 돼요?'))));
check("'무주택이고 현금 10억 있어'(카드 뒤 돈 이야기) → 카드 단지 기준", ask('무주택이고 현금 10억 있어').topic === 'bun');

/* ② 되묻기·이미 말한 값 재사용 */
const r1 = ask('청약 가점 계산해줘');
check('처음: 세 값을 한 번에 되묻기 + 이유 줄', r1.ask && /무주택 기간 · 부양가족 수 · 청약통장 가입 기간/.test(r1.ask.t) && /^이걸 여쭤보는 이유: /.test(r1.ask.why), r1.ask);
const r2 = ask('7년, 2명, 10년', r1.pend);
check("숫자만 답 '7년, 2명, 10년' → 물은 순서대로 43점", r2.topic === 'cyscore' && /84점 만점에 43점/.test(head(r2)) && r2.card.nums.map(n => n.v).join(' ') === '16점 15점 12점', [head(r2), r2.card && r2.card.nums]);
const p1 = ask('무주택 5년이고 가점 계산해줘');
check('무주택 5년을 말하면 부양가족·통장만 되묻기(무주택은 다시 안 물음)', /부양가족 수 · 청약통장 가입 기간만/.test(p1.ask.t) && !/무주택 기간 ·/.test(p1.ask.t) && /무주택 5년은 그대로/.test(p1.say), [p1.say, p1.ask.t]);
const p2 = ask('부양가족 1명이요', p1.pend);
check('이어서 부양가족 1명 → 통장만 되묻기', /청약통장 가입 기간만/.test(p2.ask.t), p2.ask && p2.ask.t);
const p3 = ask('통장은 3년 됐어요', p2.pend);
check('이어서 통장 3년 → 27점(12+10+5)', /84점 만점에 27점/.test(head(p3)), head(p3));
const LOG2 = LOG.concat([{ who: 'me', t: '부양가족은 아내랑 아이 하나라 2명이에요' }, { who: 'bot', t: '…' }, { who: 'me', t: '통장은 가입한 지 6년 됐어요' }]);
const q1 = ask('청약 가점 계산해줘', null, LOG2);
check('앞선 대화에서 말한 부양가족·통장은 다시 안 묻고 무주택 기간만', /무주택 기간만/.test(q1.ask.t) && /부양가족 2명 · 통장 6년/.test(q1.say), [q1.say, q1.ask && q1.ask.t]);
check("집이 있으면: 무주택 0점, 나머지만", (() => { const r = ask('집이 있는데 부양가족 2명 통장 4년이면 가점 몇 점?'); return /84점 만점에 21점/.test(head(r)) && /무주택 세대만/.test(r.card.ex); })());
check("통장 없음: 0점 + 가점제 일반공급 못 넣는다는 줄", (() => { const r = ask('무주택 3년 부양가족 0명 청약통장 없어요 가점 계산해줘'); return /84점 만점에 13점/.test(head(r)) && /통장이 없으면 가점제/.test(r.card.ex); })(), head(ask('무주택 3년 부양가족 0명 청약통장 없어요 가점 계산해줘')));
check("15년 넘음·6명 넘음은 최대 점수", /84점 만점에 84점/.test(head(ask('무주택 16년 부양가족 7명 통장 20년 가점 계산'))), head(ask('무주택 16년 부양가족 7명 통장 20년 가점 계산')));
check('결과 단추: 넣을 만한 청약·특별공급·가점 올리기 + 계산기 링크', (() => { const q = r2.quick.map(x => x[1]).join('|'); return /넣을 만한 청약/.test(q) && /특별공급/.test(q) && /가점 올리는/.test(q) && r2.links.some(l => l.href === 'chungyak/'); })());
check("결과 단추 '내 가점 43점으로 당첨 가능한 청약 알려줘'·'특별공급 자격 되나요?'는 가점 계산 반복이 아니라 청약 상담으로", r2.quick.slice(0, 2).every(x => { const r = ask(x[0].slice(1), r2.pend); return !r || r.topic !== 'cyscore' && r.topic !== 'bun'; }) && G.classify('내 가점 43점으로 당첨 가능한 청약 알려줘', D, ctx).top.id === 'cy_where');

/* ③ 계산기와 같은 점수: 생년월일·통장 가입일로 계산기(CY.total)가 낸 점수 = 무주택 N년·통장 N개월로 비서가 낸 점수 */
let same = 0, diff = [];
const iso = d => d.toISOString().slice(0, 10);
for (let i = 0; i < 300; i++) {
  const by = 1950 + (i * 7) % 50, bm = (i * 5) % 12, bd = 1 + (i * 11) % 28, ay = 2000 + (i * 3) % 27, am = (i * 7) % 12, ad = 1 + (i * 13) % 28;
  const birth = iso(new Date(Date.UTC(by, bm, bd))), acc = iso(new Date(Date.UTC(ay, am, ad))), deps = i % 8;
  const ref = new Date(TODAY + 'T00:00:00');
  const T = CYE.CY.total({ own: false, birth, married: false, deps, accDate: acc }, TODAY);
  const at30 = new Date(birth + 'T00:00:00'); at30.setFullYear(at30.getFullYear() + 30);
  const hm = at30 > ref ? -1 : CYE.CY.months(at30, ref), accM = CYE.CY.months(new Date(acc + 'T00:00:00'), ref);
  const text = (hm < 0 ? '만 30세 전 미혼, ' : `무주택 ${Math.floor(hm / 12)}년, `) + `부양가족 ${deps}명, 통장 ${accM}개월 가점 계산`;
  const r = ask(text), m = /84점 만점에 (\d+)점/.exec(head(r));
  if (m && +m[1] === T.sum) same++; else diff.push([text, T.sum, head(r)]);
}
check(`계산기(생년월일·가입일)와 같은 점수 300개 중 ${same}개`, same === 300, diff.slice(0, 3));

/* ④ 화면 연결 */
const GS = read('assets/guide.js'), AH = read('assistant/index.html');
check('guide.js: 가점 말이면 계산기 엔진(cy-engine)을 먼저 불러 둠', /!root\.JDJ_CYE\) await script\('chungyak\/cy-engine\.js\?v=8'\)/.test(GS));
check('guide.js: 가점 결과 뒤 청약 상담(cy_where)에 부양가족·집 여부 넘김', /TPEND\.topic === 'cyscore'/.test(GS) && /put\('deps', cs\.deps\)/.test(GS));
check('단추는 맞춤 소식 제안·챙겨 줘 카드 앞 말에도(guide.js·내 비서 화면)', /const qLast = \(\) =>/.test(GS) && /m\.quick && i === qLast\(\)/.test(GS) && /while \(k > 0 && L\[k\] && \(L\[k\]\.offer \|\| L\[k\]\.care( \|\| L\[k\]\.pzOnly)?\)\) k--;/.test(AH));   // pzOnly: 맨 아래 [아까 ○○ 이어서 하기] 단추 줄(대표 12/14)
check("생년월일 '1990년 5월 1일'·'1985.3.2' 읽기(예전엔 20○○년만)", G.extract('1990년 5월 1일', ctx).date === '1990-05-01' && G.extract('1985.3.2', ctx).date === '1985-03-02' && G.extract('2024년 3월 2일', ctx).date === '2024-03-02');
check("'1순위 되나요?' → 청약 상담(사이트 기능 '우리 구는 몇 위' 아님)", G.classify('1순위 되나요?', D, ctx).top.id === 'cy_where');

console.log(`청약 가점 바로 계산: ${ok}개 통과, ${bad}개 실패`);
process.exit(bad ? 1 : 0);
