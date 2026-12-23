/* 등기부 경우의 수 대량 회귀 시험(engine #279 · 대표 12/23 "모든 테스트는 많은 경우의 수로 등기부등본을 만들어 테스트")
   - 가상 등기부(시험 전용 — 이름·주소·번호 모두 가짜)를 권리 조합 × 말소·회복 × 판독 손상 × 줄바꿈 모양으로 수천 건 만들어
     정답(완전히 읽었는지 · 선순위 합계 · 위험 · 공동 소유 지분 · 공동담보 · 신탁 · 자동 입력 금지)을 '만드는 쪽 명세'에서 따로 계산하고 guard-core 결과와 비교해요.
   - 정답은 파서 결과에서 거꾸로 만들지 않아요(독립 정답). 실패하면 사례 번호·종류·첫 실패 이유를 보여 줘요.
   - ChatGPT 독립 200건(engine #495 synthetic-200.cjs 사본)과 신탁 심층 30건(registry-trust-depth.md 표를 등기부 글자 수준으로 옮긴 것)도 함께 돌려요.
   실행: node tools/reg-matrix-test.js [건수, 기본 4000] — CI(합치기 전 전체 시험)에 자동 포함 */
'use strict';
const path = require('path');
const G = require('../assets/guard-core.js');
const N = Math.max(200, +(process.argv[2] || 4000));
let pass = 0, fail = 0; const bad = [];
const ok = (n, c, d) => { if (c) pass++; else { fail++; if (bad.length < 25) bad.push(n + (d !== undefined ? ' ' + JSON.stringify(d).slice(0, 400) : '')); } };

/* ---------- 결정적 난수(같은 씨앗 = 같은 문서) ---------- */
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (r, a) => a[Math.floor(r() * a.length)];
const won = man => (man * 10000).toLocaleString('en-US') + '원';

/* ---------- 문서 명세 → 글자 + 독립 정답 ---------- */
const GAP_RISK = [['압류', 'seize'], ['가압류', 'seize'], ['가처분', 'seize'], ['임의경매개시결정', 'auction'], ['강제경매개시결정', 'auction'], ['신탁', 'trust'], ['소유권이전청구권가등기', 'prov']];
const EUL_KIND = ['근저당', '근저당변경', '근저당공동', '전세권', '임차권등기', '지상권', '지역권'];
const CORRUPT = ['none', 'none', 'none', 'none', 'noEul', 'noTitle', 'noEnd', 'badAmt', 'badDate', 'badLeap', 'pageGap', 'weak', 'merge', 'rowDate', 'gapRowDate'];
function make(seed) {
  const r = rng(seed * 7919 + 13);
  let day = 0; const base = Date.UTC(2015, 0, 5);
  const nextDate = () => { day += 20 + Math.floor(r() * 200); const d = new Date(base + day * 864e5); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]; };
  const ds = (y, m, d) => `${y}년${m}월${d}일`;
  const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const gap = [], eul = [], exp = { senior: 0, risk: new Set(), shares: null, joint: 0, trust: null, other: 0, liens: 0, co: false };
  let gno = 0, eno = 0, rec = 0;
  const row = (arr, no, purpose, date, rest) => arr.push({ no: String(no), purpose, date, rest: rest || '', text: `${no} ${purpose} ${ds(...date)} 제${1000 + (++rec)}호 ${rest || ''}`.trim() });
  /* 갑구: 소유권 */
  const own = pick(r, ['single', 'preserve', 'transfer2', 'coEq', 'coUneq', 'inherit']);
  if (own === 'preserve') row(gap, ++gno, '소유권보존', nextDate(), '소유자 김가상');
  else if (own === 'coEq' || own === 'coUneq') { const [a, b] = own === 'coEq' ? [[2, 1], [2, 1]] : [[5, 3], [5, 2]]; row(gap, ++gno, '소유권이전', nextDate(), `매매 공유자 지분 ${a[0]}분의 ${a[1]} 김가상 공유자 지분 ${b[0]}분의 ${b[1]} 이가상`); exp.shares = [a[1] / a[0], b[1] / b[0]].sort(); exp.co = true; }
  else { row(gap, ++gno, '소유권이전', nextDate(), '매매 소유자 김가상'); if (own !== 'single') row(gap, ++gno, '소유권이전', nextDate(), own === 'inherit' ? '상속 소유자 이가상' : '매매 소유자 박가상'); }
  /* 갑구: 묶는 권리 0~2개(살아 있음 / 말소) */
  const nR = Math.floor(r() * 3);
  for (let i = 0; i < nR; i++) {
    const [p, k] = pick(r, GAP_RISK), live = r() < 0.65, no = ++gno;
    const corp = r() < 0.7;
    row(gap, no, p, nextDate(), k === 'trust' ? `신탁 수탁자 ${corp ? '가상신탁주식회사' : '박가상'} 신탁원부 제2024-${10 + i}호` : k === 'auction' ? '가상지방법원 경매개시결정 채권자 가상캐피탈' : k === 'prov' ? '매매예약 가등기권자 최가상' : `권리자 가상${p === '압류' ? '세무서' : '채권자'}`);
    if (!live) row(gap, ++gno, `${no}번${p === '소유권이전청구권가등기' ? '소유권이전청구권가등기' : p}등기말소`, nextDate(), '해제');
    else { exp.risk.add(k); if (k === 'trust') exp.trust = { corp }; }
  }
  /* 을구: 0~3개 */
  const nE = Math.floor(r() * 4);
  for (let i = 0; i < nE; i++) {
    const k = pick(r, EUL_KIND), amt = (3 + Math.floor(r() * 40)) * 1000, no = ++eno;
    const st = k === '지상권' || k === '지역권' ? (r() < 0.8 ? 'live' : 'cancel') : pick(r, ['live', 'live', 'live', 'cancel', 'restore']);
    let cur = amt; const at0 = eul.length;
    if (k.startsWith('근저당')) {
      row(eul, no, '근저당권설정', nextDate(), `설정계약 채권최고액 금${won(amt)} 근저당권자 가상은행${k === '근저당공동' ? ' 공동담보목록 제2024-' + (100 + i) + '호' : ''}`);
      if (k === '근저당변경') { cur = (2 + Math.floor(r() * 50)) * 1000; row(eul, `${no}-1`, '근저당권변경', nextDate(), `변경계약 채권최고액 금${won(cur)}`); }
    } else if (k === '전세권') row(eul, no, '전세권설정', nextDate(), `설정계약 전세금 금${won(amt)} 전세권자 이가상`);
    else if (k === '임차권등기') row(eul, no, '주택임차권', nextDate(), `임차권등기명령 임차보증금 금${won(amt)} 임차권자 정가상`);
    else row(eul, no, k + '설정', nextDate(), `설정계약 ${k}자 가상전력주식회사`);
    if (st !== 'live') { row(eul, ++eno, `${no}번${k.startsWith('근저당') ? '근저당권설정' : k === '전세권' ? '전세권설정' : k === '임차권등기' ? '주택임차권' : k + '설정'}등기말소`, nextDate(), '해지'); }
    if (st === 'restore') row(eul, ++eno, `${no}번${k.startsWith('근저당') ? '근저당권설정' : k === '전세권' ? '전세권설정' : '주택임차권'}등기말소회복`, nextDate(), '');
    eul[at0].live = st !== 'cancel';
    if (st === 'cancel') continue;
    if (k === '지상권' || k === '지역권') { exp.other++; continue; }
    exp.senior += cur; exp.liens++;
    if (k === '임차권등기') exp.risk.add('lease');
    if (k === '근저당공동') exp.joint++;
  }
  /* 손상 고르기(해당 문서에 걸 수 있는 것만) */
  const moneyLive = eul.filter(x => x.live && !eul.some(y => y.no === x.no + '-1') && /채권최고액|전세금|임차보증금/.test(x.rest) && !/-/.test(x.no));   // 지워진 줄의 금액은 못 읽어도 합계에 영향 없음
  const pairs = []; for (let i = 0; i + 1 < eul.length; i++) if (/채권최고액|전세금|임차보증금/.test(eul[i].rest) && /채권최고액|전세금|임차보증금/.test(eul[i + 1].rest)) pairs.push(i);
  let cor = pick(r, CORRUPT);
  if ((cor === 'badAmt') && !moneyLive.length) cor = 'none';
  if ((cor === 'merge') && !pairs.length) cor = 'noEnd';
  if ((cor === 'badDate' || cor === 'badLeap' || cor === 'rowDate') && !eul.length) cor = 'gapRowDate';
  /* 글자 만들기 */
  if (cor === 'badAmt') { const x = pick(r, moneyLive); x.text = x.text.replace(/금[\d,]+원/, pick(r, ['금 판독불가', '금1?0,000,000원', '금 원'])); }
  if (cor === 'badDate' || cor === 'badLeap') { const x = pick(r, eul); x.text = x.text.replace(/\d{4}년\d{1,2}월\d{1,2}일/, cor === 'badDate' ? pick(r, ['2023년2월30일', '2022년4월31일', '2021년11월31일', '2024년2월30일']) : pick(r, ['2023년2월29일', '2025년2월29일', '2100년2월29일'])); }
  if (cor === 'rowDate') { const x = pick(r, eul); x.text = x.text.replace(/\d{4}년\d{1,2}월\d{1,2}일 제\d+호/, '20?3년 ?월 1일 접수 판독 실패'); }
  if (cor === 'gapRowDate') { const x = gap.length > 1 ? gap[1 + Math.floor(r() * (gap.length - 1))] : gap[0]; x.text = x.text.replace(/\d{4}년\d{1,2}월\d{1,2}일 제\d+호/, '2O1?년 접수 판독 실패'); }
  if (cor === 'merge') { const i = pick(r, pairs); eul[i + 1].text = eul[i + 1].text.replace(/^\d+(?:-\d+)?\s+/, ''); }
  const nl = r() < 0.5 ? '\n' : ' ', leapOk = r() < 0.15;   // 일부 문서는 실제 윤일(2024년 2월 29일) 줄을 넣어 '없는 날'로 잘못 막지 않는지도 봄
  if (leapOk && cor === 'none') row(gap, ++gno, '등기명의인표시변경', [2024, 2, 29], '주소변경');
  const pages = cor === 'pageGap' ? ['1 / 3', '3 / 3'] : r() < 0.4 ? ['1 / 2', '2 / 2'] : [];
  const tailSum = r() < 0.35 && cor !== 'noEnd' && cor !== 'noEul';   // 요약에 '을구 기록사항 없음'이 있으면 을구가 없어도 정상
  const eulTxt = eul.length ? '【 을 구 】 ( 소유권 이외의 권리에 관한 사항 ) 순위번호 등기목적 접수 등기원인 권리자 및 기타사항' + nl + eul.map(x => x.text).join(nl)
    : (cor === 'noEul' ? '' : tailSum ? '' : '【 을 구 】 ( 소유권 이외의 권리에 관한 사항 ) 기록사항 없음');
  const parts = ['시험 전용 가상 문서 — 법적 효력 없음 · 사례 ' + seed, '등기사항전부증명서(말소사항 포함) - 집합건물', '고유번호 0000-0000-000000', '열람일시 : 2026년12월23일 10시00분',
    cor === 'noTitle' ? '' : '【 표 제 부 】 ( 1동의 건물의 표시 ) 가상시 가상구 시험동 1 가상아파트 제101동',
    '【 갑 구 】 ( 소유권에 관한 사항 ) 순위번호 등기목적 접수 등기원인 권리자 및 기타사항', gap.map(x => x.text).join(nl),
    cor === 'noEul' ? '' : eulTxt,
    pages[0] || '', cor === 'noEnd' ? '' : '-- 이 하 여 백 --', pages[1] || '',
    tailSum ? '주요 등기사항 요약 (참고용) 1. 소유지분현황 ( 갑구 ) ' + (eul.length ? '3. (근)저당권 및 전세권 등 ( 을구 ) 요약' : '3. (근)저당권 및 전세권 등 ( 을구 ) 기록사항 없음') : ''];
  /* 을구가 없는데 요약에도 '기록사항 없음'이 없으면 미완 — noEul 만 해당 */
  const text = parts.filter(Boolean).join(nl);
  return { seed, cor, own, text, complete: cor === 'none', weak: cor === 'weak' ? [2] : null, exp, nGap: gap.length, nEul: eul.length };
}

/* ---------- 한 건 판정 ---------- */
function judge(c) {
  const why = [];
  let reg, sum, rep;
  try { reg = G.parseText(c.text, c.weak ? { weak: c.weak } : null); sum = G.summary(reg); rep = G.regReport(sum, {}); } catch (e) { return ['예외 ' + e.message]; }
  if (!reg.ok) return ['등기부로 인식 못 함'];
  const complete = !!(sum.q && sum.q.ok);
  if (complete !== c.complete) why.push(`판독 완료=${complete} (정답 ${c.complete}) ${JSON.stringify(sum.q && sum.q.miss).slice(0, 160)}`);
  if (!c.complete) {
    if (rep.lv === 'g' || rep.lv === 'y') why.push('미완 문서인데 ' + rep.lv);
    if (!sum.unsure || !sum.fillBlock) why.push('미완인데 자동 입력 신호 없음');
    if (/특이사항 없음/.test(rep.head)) why.push('미완인데 특이사항 없음');
    if (sum.readSt !== '일부' && sum.readSt !== '불가') why.push('판독 상태 ' + sum.readSt);
    return why;
  }
  const E = c.exp;
  if (sum.senior !== E.senior) why.push(`선순위 ${sum.senior} (정답 ${E.senior})`);
  if (sum.liens.length !== E.liens) why.push(`근저당·전세권·임차권 ${sum.liens.length}건 (정답 ${E.liens})`);
  const F = sum.flags;
  [['seize', 'seize'], ['auction', 'auction'], ['trust', 'trust'], ['lease', 'lease'], ['prov', 'prov']].forEach(([k, f]) => { if (!!F[f] !== E.risk.has(k)) why.push(`${k} ${!!F[f]} (정답 ${E.risk.has(k)})`); });
  const wantLv = E.risk.size ? 'r' : (E.liens || E.other || E.co || E.joint) ? 'y' : E.trust ? 'r' : 'g';
  if (rep.lv !== wantLv) why.push(`전체 ${rep.lv} (정답 ${wantLv}) ${rep.head}`);
  if (wantLv === 'g' && rep.head !== '확인된 등기상 특이사항 없음 — 계약 안전 보장 아님') why.push('초록 문구 ' + rep.head);
  if (E.shares) { const got = (sum.owners || []).map(w => w.num / w.den).sort(); if (JSON.stringify(got) !== JSON.stringify(E.shares)) why.push('지분 ' + JSON.stringify(got)); }
  if ((sum.joint || []).length !== E.joint) why.push(`공동담보 ${(sum.joint || []).length} (정답 ${E.joint})`);
  if (E.joint && !(rep.items.find(i => i.id === 'joint') || {}).v) why.push('공동담보 항목 없음');
  if (E.joint && !/공동담보목록 제2024-\d+호/.test(JSON.stringify(rep))) why.push('공동담보 원문 근거 없음');
  if (!!sum.trust !== !!E.trust) why.push('신탁 요약 ' + !!sum.trust);
  if (E.trust) {
    const it = rep.items.find(i => i.id === 'trust') || {};
    if (it.lv !== 'r' || !/신탁원부를 아직 보지 않아/.test(it.s || '') || !/우선수익권/.test(it.s || '')) why.push('신탁 미확인 안내 없음');
    if (E.trust.corp !== sum.trust.corp) why.push('신탁회사/개인 구분 ' + sum.trust.corp);
    if (!E.trust.corp && /신탁회사/.test(it.s || '')) why.push('개인 수탁자를 신탁회사라 함');
    if (!sum.fillBlock) why.push('신탁인데 자동 입력 허용');
    const ln = rep.items.find(i => i.id === 'lien') || {};
    if (!E.liens && (ln.lv === 'g' || /확인된 것 없음|없어요$/.test(ln.v || ''))) why.push('신탁인데 선순위 없음/초록');
  } else if (sum.fillBlock) why.push('완전한 문서인데 자동 입력 막힘');
  if (sum.readSt !== '완료') why.push('판독 상태 ' + sum.readSt);
  const rights = sum.rights || [];
  if (rights.some(x => x.st === '미확인')) why.push('완전한 문서인데 미확인 권리');
  /* 개인정보: 이름 원문이 결과에 남지 않음 */
  if (/김가상|이가상|박가상|정가상|최가상/.test(JSON.stringify([sum, rep]).replace(/가상(은행|세무서|채권자|캐피탈|지방법원|신탁주식회사|전력주식회사)/g, ''))) why.push('이름 원문 노출');
  const ai = G.aiInput(reg);
  if (/김가상|이가상|박가상|정가상|최가상|0000-0000-000000|가상시 가상구/.test(JSON.stringify(ai))) why.push('AI 입력에 개인정보');
  return why;
}

/* ---------- 1) 생성 대량 시험 ---------- */
const cnt = {}, cntFail = {};
for (let i = 1; i <= N; i++) {
  const c = make(i), why = judge(c);
  const k = c.cor; cnt[k] = (cnt[k] || 0) + 1;
  ok(`생성 #${i} [${c.cor}·${c.own}·갑${c.nGap}·을${c.nEul}] ${why.join(' / ')}`, !why.length);
  if (why.length) cntFail[k] = (cntFail[k] || 0) + 1;
}
const genPass = pass, genFail = fail;

/* ---------- 2) 날짜 달력 경계(윤년) ---------- */
const doc = d => `등기사항전부증명서(말소사항 포함) 열람일시 2026년12월23일 【 표 제 부 】 가상 【 갑 구 】 1 소유권이전 ${d} 제1호 매매 소유자 김가상 【 을 구 】 기록사항 없음 이하 여백`;
[['2024년2월29일', true], ['2000년2월29일', true], ['2023년2월29일', false], ['1900년2월29일', false], ['2023년2월30일', false], ['2023년4월31일', false], ['2023년6월31일', false], ['2023년12월31일', true], ['2023년13월1일', false], ['2023년0월10일', false], ['2023년1월0일', false]]
  .forEach(([d, real]) => { const q = G.parseText(doc(d)).q; ok(`달력: ${d} → ${real ? '완료' : '날짜 미확인'}`, q.ok === real && (real || q.miss.some(z => /날짜/.test(z.t))), q); });

/* ---------- 3) ChatGPT 독립 200건(engine #495 사본, 수정하지 않고 그대로 실행) ---------- */
const S200 = require('./fixtures/reg-failsafe/chatgpt-synthetic-200.cjs');
{ const log = console.log; let out = ''; console.log = s => { out += s; }; const code = S200.run(path.join(__dirname, '..', 'assets', 'guard-core.js')); console.log = log;
  const j = JSON.parse(out); ok(`ChatGPT 독립 200건 ${j.passed}/${j.total}`, code === 0 && j.passed === 200, j.failed && j.failed.slice(0, 5)); }

/* ---------- 4) 신탁 심층 30(registry-trust-depth.md T01~T30 — 등기부 글자 수준) ----------
   신탁원부·동의서·계약서 내용 판단(T09~T14·T16·T24·T27·T29·T30 일부)은 등기부만으로는 할 수 없어서,
   여기서는 '확인 못 한 것을 안전·0원으로 확정하지 않는지'와 '등기부에 보이는 사실(수탁자·시점·말소·재신탁·공매)을 바로 읽는지'만 봐요. 원부까지 넣은 블라인드 채점은 ChatGPT #495 몫 */
const T = (gapRows, eulRows) => `등기사항전부증명서(말소사항 포함) 열람일시 2026년12월23일 【 표 제 부 】 가상 【 갑 구 】 ${gapRows} ${eulRows ? '【 을 구 】 ' + eulRows : '【 을 구 】 기록사항 없음'} 이하 여백`;
const O1 = '1 소유권이전 2018년3월2일 제1호 매매 소유자 김가상';
const TR = (no, d, who, deed) => `${no} 소유권이전 ${d} 제${no}0호 신탁 수탁자 ${who} 신탁원부 ${deed || '제2024-1호'}`;
const M = (no, d, amt) => `${no} 근저당권설정 ${d} 제${no}1호 설정계약 채권최고액 금${won(amt)} 근저당권자 가상은행`;
const TRUST = [
  ['T01 담보신탁', T(O1 + ' ' + TR(2, '2022년5월2일', '가상신탁주식회사'))],
  ['T02 관리신탁', T(O1 + ' ' + TR(2, '2022년5월2일', '가상자산신탁주식회사'))],
  ['T03 관리형 토지신탁', T(O1 + ' ' + TR(2, '2021년1월4일', '가상부동산신탁주식회사'))],
  ['T04 차입형 토지신탁', T(O1 + ' ' + TR(2, '2021년1월4일', '가상토지신탁주식회사'))],
  ['T05 처분신탁', T(O1 + ' ' + TR(2, '2023년7월3일', '가상신탁주식회사'))],
  ['T06 수탁자가 개인', T(O1 + ' ' + TR(2, '2023년7월3일', '박가상')), { person: true }],
  ['T07 위탁자 단독 임대차·원부 없음', T(O1 + ' ' + TR(2, '2023년7월3일', '가상신탁주식회사'))],
  ['T08 수탁자 직접 임대차', T(O1 + ' ' + TR(2, '2023년7월3일', '가상신탁주식회사'))],
  ['T09 동의서 있는 위탁자 계약(동의서 내용은 등기부에 없음)', T(O1 + ' ' + TR(2, '2023년7월3일', '가상신탁주식회사'))],
  ['T10 동의서 대상 호실 상이', T(O1 + ' ' + TR(2, '2023년7월3일', '가상신탁주식회사'))],
  ['T11 동의서 만료·취소', T(O1 + ' ' + TR(2, '2023년7월3일', '가상신탁주식회사'))],
  ['T12 명의·입금계좌 불일치', T(O1 + ' ' + TR(2, '2023년7월3일', '가상신탁주식회사'))],
  ['T13 우선수익자 동의 필요', T(O1 + ' ' + TR(2, '2023년7월3일', '가상신탁주식회사'))],
  ['T14 원부에 우선수익권 한도', T(O1 + ' ' + TR(2, '2023년7월3일', '가상신탁주식회사'))],
  ['T15 우선수익권 금액 없음', T(O1 + ' ' + TR(2, '2023년7월3일', '가상신탁주식회사'))],
  ['T16 우선수익자 복수', T(O1 + ' ' + TR(2, '2023년7월3일', '가상신탁주식회사'))],
  ['T17 신탁 전 근저당 유지', T(O1 + ' ' + TR(2, '2023년7월3일', '가상신탁주식회사'), M(1, '2020년1월6일', 12000)), { before: 1 }],
  ['T18 신탁 후 담보권', T(O1 + ' ' + TR(2, '2021년7월5일', '가상신탁주식회사'), M(1, '2023년1월9일', 9000)), { after: 1 }],
  ['T19 신탁 전 임대차(임차권등기)', T(O1 + ' ' + TR(2, '2023년7월3일', '가상신탁주식회사'), '1 주택임차권 2021년3월2일 제11호 임차권등기명령 임차보증금 금200,000,000원 임차권자 정가상'), { before: 1, lease: 1 }],
  ['T20 신탁 후 임대차(전세권)', T(O1 + ' ' + TR(2, '2021년7월5일', '가상신탁주식회사'), '1 전세권설정 2024년3월4일 제11호 설정계약 전세금 금150,000,000원 전세권자 이가상'), { after: 1 }],
  ['T21 신탁 말소 후 귀속', T(O1 + ' ' + TR(2, '2021년7월5일', '가상신탁주식회사') + ' 3 소유권이전 2024년2월5일 제30호 신탁재산의 귀속 소유자 김가상 2번신탁등기말소'), { off: true }],
  ['T22 신탁 말소 후 재신탁', T(O1 + ' ' + TR(2, '2019년7월1일', '가상신탁주식회사') + ' 3 소유권이전 2021년2월1일 제30호 신탁재산의 귀속 소유자 김가상 2번신탁등기말소 ' + TR(4, '2024년6월3일', '나가상신탁주식회사', '제2024-9호')), { again: true }],
  ['T23 수탁자 변경', T(O1 + ' ' + TR(2, '2021년7월5일', '가상신탁주식회사') + ' 3 소유권이전 2024년6월3일 제30호 수탁자경질 수탁자 나가상신탁주식회사 신탁원부 제2024-1호'), { change: true }],
  ['T24 원부 변경·특약 추가', T(O1 + ' ' + TR(2, '2021년7월5일', '가상신탁주식회사') + ' 2-1 신탁원부변경 2024년6월3일 제31호 신탁원부 제2024-1호 변경')],
  ['T25 신탁 부동산 공매', T(O1 + ' ' + TR(2, '2021년7월5일', '가상신탁주식회사') + ' 3 소유권이전 2025년8월4일 제30호 공매 수탁자 가상신탁주식회사 신탁원부 제2024-1호'), { sale: true }],
  ['T26 신탁재산 압류·경매 기록', T(O1 + ' ' + TR(2, '2021년7월5일', '가상신탁주식회사') + ' 3 압류 2024년9월2일 제40호 압류 권리자 가상세무서'), { seize: 1 }],
  ['T27 등기와 원부 물건 불일치(원부 없음)', T(O1 + ' ' + TR(2, '2021년7월5일', '가상신탁주식회사'))],
  ['T28 신탁원부 일부 누락·OCR 오류', T(O1 + ' 2 소유권이전 2021년?월5일 판독 실패 신탁 수탁자 가상신탁주식회사'), { incomplete: true }],
  ['T29 신탁 부동산 매매·계약금', T(O1 + ' ' + TR(2, '2021년7월5일', '가상신탁주식회사'))],
  ['T30 다가구·상가 복합 신탁', T(O1 + ' ' + TR(2, '2021년7월5일', '가상신탁주식회사'), M(1, '2020년1월6일', 30000))]
];
TRUST.forEach(([n, txt, o]) => {
  o = o || {};
  const reg = G.parseText(txt), sum = G.summary(reg), rep = G.regReport(sum, {}), it = rep.items.find(i => i.id === 'trust') || {}, ln = rep.items.find(i => i.id === 'lien') || {};
  if (o.incomplete) { ok(`${n}: 판독 불완전 → 초록·주의·자동 입력 없음`, sum.unsure && sum.fillBlock && rep.lv !== 'g' && rep.lv !== 'y', [rep.lv, sum.q]); return; }
  ok(`${n}: 판독 완료`, sum.q.ok, sum.q);
  if (o.off) { ok(`${n}: 말소된 신탁은 활성으로 안 봄`, !sum.trust && !sum.flags.trust && it.lv !== 'r', [sum.trust, it]); return; }
  ok(`${n}: 신탁 위험 + 원부 미확인 4가지(권한·동의·우선수익권·보증금 회수) 명시`, it.lv === 'r' && /신탁원부를 아직 보지 않아/.test(it.s) && /임대·매매 계약/.test(it.s) && /동의/.test(it.s) && /우선수익권/.test(it.s) && /보증금/.test(it.s), it);
  ok(`${n}: 안전·초록 아님 · 자동 입력 금지`, rep.lv === 'r' && sum.fillBlock && !/특이사항 없음/.test(rep.head), [rep.lv, rep.head]);
  ok(`${n}: 선순위 0원 확정 안 함`, sum.liens.length ? !/^0원/.test(ln.v) : (ln.lv === 'n' && /우선수익권은 확인 못 함/.test(ln.v)), ln);
  ok(`${n}: 수탁자 표기(${o.person ? '개인 — 신탁회사라 하지 않음' : '신탁회사'})`, o.person ? !sum.trust.corp && !/신탁회사/.test(it.s) && /개인 또는 일반 법인/.test(it.s) : sum.trust.corp && /신탁회사/.test(it.s), it.s);
  if (o.before) ok(`${n}: 신탁 전 권리 ${o.before}건`, sum.trust.before.length === o.before && /신탁 전에 설정된 권리/.test(it.s), sum.trust);
  if (o.after) ok(`${n}: 신탁 뒤 권리 ${o.after}건 + 원부 대조 안내`, sum.trust.after.length === o.after && /신탁 뒤에 설정된 권리/.test(it.s), sum.trust);
  if (o.again) ok(`${n}: 재신탁 — 지금 신탁 기준 안내`, sum.trust.again && /다시 신탁된 기록/.test(it.s) && sum.trust.deed === '제2024-9호', sum.trust);
  if (o.change) ok(`${n}: 수탁자 변경 안내`, sum.trust.change && /수탁자가 바뀐 기록/.test(it.s), sum.trust);
  if (o.sale) ok(`${n}: 공매 — 법원 경매와 구분 안내`, sum.trust.sale && /공매/.test(it.s) && !sum.flags.auction, sum.trust);
  if (o.seize) ok(`${n}: 신탁 + 압류 둘 다 위험`, sum.flags.seize && sum.flags.trust, sum.flags);
  ok(`${n}: 개인정보 없는 AI 입력`, !/김가상|박가상|이가상|정가상/.test(JSON.stringify(G.aiInput(reg))));
});

console.log(`등기부 경우의 수 시험: 생성 ${N}건(${genPass} 통과 · ${genFail} 실패) · 손상 종류별 ${Object.keys(cnt).map(k => `${k} ${cnt[k]}${cntFail[k] ? `(실패 ${cntFail[k]})` : ''}`).join(', ')}`);
if (bad.length) console.log('실패 예:\n' + bad.join('\n'));
console.log(`등기부 경우의 수 전체: ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
