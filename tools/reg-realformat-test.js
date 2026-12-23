/* 실제 문서 형식 회귀(engine #279 · 12/24 대표 실제 등기부 2건) — 이름·주소·번호는 모두 가짜(시험 전용).
   ① 다른 앱이 다시 그린 '집합건물 등기사항 재구성(말소사항 포함)' 화면 캡처 여러 장 — 쪽마다 머리말·꼬리 '등기사항전부증명서 원본발급일시: YYYY/MM/DD hh:mm:ss N/M',
      주황 안내 띠, 이름 가림(*), 말소는 빨간 취소선(사진 판독이 글자를 깨뜨림), 좁은 칸 줄바꿈('공유자전원지분전 / 부이전'), 부기 '4-1'이 '41'로, 표 테두리 '|',
      쪽 꼬리의 '/'가 '7'·'0'으로('4/7' → '477'·'407'), 캡처 사이 빠진 쪽 가운데, 맨 뒤 '주요 등기사항 요약'.
   ② 인터넷등기소 '열람용' 스캔 PDF — 권리자 칸 안 주소 '…아파트 108-1203'·법인등록번호 '110111-0000000' 뒤 '근저당권자'를 새 순위번호 줄로 보지 않기.
   정답은 만드는 쪽 명세에서 따로 계산(파서 결과에서 거꾸로 만들지 않음). 잘못된 '위험'도 잘못된 '안전'만큼 큰 오류로 셈.
   실행: node tools/reg-realformat-test.js [건수, 기본 3000] — CI(tools/*-test.js) 자동 포함 */
'use strict';
const G = require('../assets/guard-core.js');
const D = require('../assets/doc-read.js');
const N = Math.max(300, +(process.argv[2] || 3000));
let pass = 0, fail = 0; const bad = [];
const ok = (n, c, d) => { if (c) pass++; else { fail++; if (bad.length < 25) bad.push(n + (d !== undefined ? ' ' + JSON.stringify(d).slice(0, 500) : '')); } };
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (r, a) => a[Math.floor(r() * a.length)];
const won = man => (man * 10000).toLocaleString('en-US') + '원';
const run = (text, o) => { const t = D.mask(text).replace(/[【[(〈]\s*([갑을])\s*구\s*[】\])〉]/g, '【 $1 구 】'); const reg = G.parseText(t, o || { weak: [] }), sum = G.summary(reg), rep = G.regReport(sum, {}); return { reg, sum, rep, it: id => rep.items.find(i => i.id === id) || {} }; };

/* ---------- ① 재구성본 캡처 ---------- */
const CHROME = r => ['SKT 11:19 TALK', '<  등기사항 재구성', `${1 + Math.floor(r() * 3)}/${4 + Math.floor(r() * 3)}`];   // 앱 화면 머리(쪽 번호처럼 보이는 앱 표시 포함)
const BANNER = '본 자료는 등기사항전부증명서 원문 데이터를 가공한 문서로, 법적인 효력을 갖지 않습니다.';
const ADDR = '[ 집합건물 ] 가상시 가상구 시험동 100외 3필지 가상타워 제***층 제***호';
function foot(r, n, tot, style) {
  const tok = style === 'ocr' ? `${n}${pick(r, ['7', '0', '/'])}${tot}` : `${n}/${tot}`;
  return `등기사항전부증명서 원본발급일시: 2026/12/12 11:15:24                          ${tok}`;
}
function recon(seed) {
  const r = rng(seed * 4099 + 7);
  const S = {
    trust: pick(r, ['none', 'ended', 'ended', 'live']),          // 신탁: 없음 · 귀속으로 끝남(대표 사례) · 살아 있음
    final: pick(r, ['single', 'single', 'co']),                  // 지금 주인: 단독 · 공동
    jeonse: pick(r, ['none', 'cancel', 'cancel', 'live']),       // 을구 전세권
    mort: pick(r, ['none', 'none', 'live', 'cancel']),           // 을구 근저당
    seize: pick(r, ['none', 'none', 'none', 'live', 'cancel']),  // 갑구 압류
    struck: pick(r, ['marker', 'marker', 'garbled', 'clean']),   // 말소 줄이 판독에 어떻게 나오나: 취소선 표시 · 깨진 글자 · 그대로 읽힘
    wrap: r() < 0.6, sub41: r() < 0.5, pipes: r() < 0.5, mask: pick(r, ['진**', '진어', '진*“', '진']),
    ftr: pick(r, ['ocr', 'ocr', 'plain']), title: r() < 0.5,      // '(말소사항 포함)' 제목을 제대로 읽었나
    sum: pick(r, ['none', 'ok', 'ok', 'conflict']), numLost: r() < 0.25,               // 맨 뒤 요약 쪽
    gapPage: pick(r, ['none', 'none', 'titleMid', 'titleMid', 'gapMid', 'eulMid', 'lost', 'lostEul', 'unrefStrike'])
  };
  if (S.trust === 'live' && S.final === 'co') S.final = 'single';
  const E = { risk: new Set(), liens: 0, senior: 0, co: S.final === 'co', hard: false, soft: false, oldTrust: S.trust === 'ended', oldJeonse: S.jeonse === 'cancel' };
  const P = S.pipes ? pick(r, [' | ', ' . ㅣ ', ' ｜ ', ' ㅣ ']) : '   ';
  const struck = (no, legible) => S.struck === 'marker' ? [`${no} ⟪말소선⟫`, '⟪말소선⟫', '⟪말소선⟫ 가상구 ⟪말소선⟫ 44'] : S.struck === 'garbled' ? ['부아전 짜17706추 신탁 144 25', '때 ,,  , ,,,Ｌㄴ,,'] : legible;
  /* 갑구 */
  const gap = [];
  let gno = 1;
  gap.push(`1       소유권보존           2008년 6월 2일                            공유자 주식회사가상엔터 150111-0000002`, '제11111호', '가상시 가상구 시험동 50-5 가상빌딩 5층', '공유자 주식회사가상개발 110111-0000001');
  if (S.trust !== 'none') {
    const no = ++gno;
    const L = [`${no}       소유권이전${P}2008년 6월 2일       2008년 5월 28일       수탁자 가상신탁주식회사`, '제11112호           신탁                 가상시 가상구 ***', '신탁원부 제2008-31호'];
    if (S.trust === 'live') { gap.push(...L); E.risk.add('trust'); }
    else {
      gap.push(...struck(no, L));
      const k = ++gno;
      gap.push(`${k}       소유권이전           2008년 9월 1일       2008년 8월 29일       공유자 주식회사가상엔터 150111-0000002`, '제22221호           신탁재산의귀속       공유자 주식회사가상개발 110111-0000001',
        `${no}번 신탁등기말소                     신탁재산의귀속`);
    }
  }
  if (S.trust !== 'live') {
    const k = ++gno, own = S.final === 'co' ? `공유자 지분 2분의 1 ${S.mask} 공유자 지분 2분의 1 이**` : `소유자 ${S.mask} ******-*******`;
    if (S.wrap) gap.push(`${k}       공유자전원지분전${P}2008년 9월 1일      2004년 2월 9일       ${own}`, '부이전              제22222호           매매                 가상시 가상구 가상동 ***');
    else gap.push(`${k}       공유자전원지분전부이전${P}2008년 9월 1일      2004년 2월 9일       ${own}`, '제22222호           매매                 가상시 가상구 가상동 ***');
    const sn = S.sub41 ? `${k}1` : `${k}-1`;
    if (S.wrap) gap.push(`${sn}      ${k}번등기명의인표      2014년 3월 4일      2014년 2월 20일       진**의 주소 가상시 가상구 가상대로 ***`, '시변경             제33331호          전거');
    else gap.push(`${sn}      ${k}번등기명의인표시변경      2014년 3월 4일      2014년 2월 20일       진**의 주소 가상시 가상구 가상대로 ***`, '제33331호          전거');
  }
  if (S.seize !== 'none') {
    const no = ++gno, L = [`${no}       압류${P}2019년 6월 3일       2019년 5월 30일       권리자 가상세무서`, '제55501호           압류(징세과-1234)'];
    if (S.seize === 'live') { gap.push(...L); E.risk.add('seize'); }
    else { gap.push(...struck(no, L)); gap.push(`${++gno}       ${no}번압류등기말소      2020년 1월 7일        2020년 1월 6일`, '제1101호            해제'); }
  }
  /* 을구 */
  const eul = []; let eno = 0;
  if (S.jeonse !== 'none') {
    const no = ++eno, L = [`${no}      전세권설정${P}2014년 3월 4일     2014년 2월 25일     전세금 금190,000,000원`, '제33332호          설정계약            전세권자 김** ******-*******', '가상시 가상구 가상로3길 ***'];
    if (S.jeonse === 'live') { eul.push(...L); E.liens++; E.senior += 19000; }
    else {
      eul.push(...struck(no, L)); eul.push(`${no}${S.sub41 ? '1' : '-1'}`);
      const k = ++eno;
      if (S.wrap) eul.push(`${k}       ${no}번전세권설정등      2015년 7월 6일        2015년 7월 6일`, '기말소             제44441호          해지');
      else eul.push(`${k}       ${no}번전세권설정등기말소      2015년 7월 6일        2015년 7월 6일`, '제44441호          해지');
    }
  }
  if (S.mort !== 'none') {
    const no = ++eno, L = [`${no}      근저당권설정${P}2016년 2월 3일     2016년 2월 3일     채권최고액 금180,000,000원`, '제55551호          설정계약            채무자 진**', '가상시 가상구 가상아파트 108-1203', '근저당권자 가상은행 110111-0000000', '가상시 중구 가상로1가 75'];
    if (S.mort === 'live') { if (S.numLost) { L[0] = L[0].replace(/^\d+/, pick(r, ["'", '', '그', '>'])); E.hard = true; } eul.push(...L); E.liens++; E.senior += 18000; }   // 순위번호를 못 읽은 살아 있는 근저당 — 앞 줄에 붙어 사라지면 안 됨
    else { eul.push(...struck(no, L)); eul.push(`${++eno}       ${no}번근저당권설정등기말소      2018년 5월 2일        2018년 5월 2일`, '제55552호          해지'); }
  }
  if (S.gapPage === 'unrefStrike') { if (S.struck === 'marker') E.hard = true, eul.push(`${++eno + 1} ⟪말소선⟫`, '⟪말소선⟫'); else S.gapPage = 'none'; }   // 지운 기록 없는 취소선 → 확인 필요
  /* 쪽: 1 안내 · 2~3 표제부 · 4 표제부(전유) · 5 갑구 · 6 을구 · 7 요약 */
  const pages = [
    { sec: 'cover', L: ['가상부동산', '집합건물 등기사항 재구성', S.title ? '(말소사항 포함)' : '맘소사히       함)', '주의사항', '본 문서는 2026년 12월 12일 발급된 등기사항전부증명서를 가공한 문서로 법적인 효력을 갖지 않으며,'] },
    { sec: 'title', L: ['가상부동산 집합건물 등기사항', '- 표제부 -', ADDR, '표 제 부 (1동의 건물의 표시 )', '표시번호 접수 소재지번, 건물명칭 및 번호 건물내역 등기원인 및 기타사항', '1  가상시 가상구 시험동 100  철근콘크리트조 20층'] },
    { sec: 'title', L: ['가상부동산 집합건물 등기사항', '- 표제부 -', ADDR, '( 대지권의 목적인 토지의 표시 )', '1     1. 가상시 가상구 시험동 100     대    425.2㎡'] },
    { sec: 'title', L: ['가상부동산 집합건물 등기사항', '- 표제부 -', ADDR, '표 제 부 ( 전유부분의 건물의 표시 )', '1  2008년6월2일  제10층 제1001호  철근콘크리트구조 84.9㎡'] },
    { sec: 'gap', L: ['가상부동산 집합건물 등기사항', '- 갑구 -', ADDR, '갑 구 (소유권에 관한 사항 )', '순위번호     등기목적         접수          등기원인              권리자 및 기타사항'].concat(gap) },
    { sec: 'eul', L: ['가상부동산 집합건물 등기사항', '- 을구 -', ADDR].concat(eul.length ? ['을 구 (소유권 이외의 권리에 관한 사항 )', '순위번호      등기목적            접수            등기원인                  권리자 및 기타사항'].concat(eul) : ['을 구 (소유권 이외의 권리에 관한 사항 )', '기록사항 없음']) },
    { sec: 'sum', L: ['가상부동산 집합건물 등기사항', '- 주요 등기사항 요약 (참고용) -', ADDR, '1. 소유지분현황 (갑구 )', '등기명의인 (주민)등록번호 최종지분 주소 순위번호'] }
  ];
  const liveLien = E.liens > 0;
  if (S.sum === 'conflict' && !(S.trust === 'live' && !liveLien)) { E.hard = true; }
  const sumOwner = S.trust === 'live' ? '가상신탁주식회사 (수탁자)' : S.final === 'co' ? `${S.mask} (공유자) 2분의 1  이** (공유자) 2분의 1` : `${S.mask} (소유자)  단독소유`;
  const sumOwnerX = S.sum === 'conflict' && !liveLien && S.trust !== 'live' ? (S.final === 'single' ? `${S.mask} (공유자) 2분의 1  이** (공유자) 2분의 1` : `${S.mask} (소유자)  단독소유`) : sumOwner;
  pages[6].L.push(sumOwnerX, '2. 소유지분을 제외한 소유권에 관한 사항 (갑구 )', S.seize === 'live' ? `${gno} 압류 2019년 6월 3일 가상세무서` : '기록사항 없음', '3. (근)저당권 및 전세권 등 (을구 )',
    S.sum === 'conflict' && liveLien ? '기록사항 없음' : liveLien ? (S.mort === 'live' ? '근저당권설정 채권최고액 금180,000,000원' : '전세권설정 전세금 금190,000,000원') : '기록사항 없음');
  if (S.sum === 'none') pages.pop();
  const tot = pages.length;
  /* 캡처: 쪽 k 를 한 장에(앞 쪽 꼬리 + 이 쪽 + 이 쪽 꼬리 + 다음 쪽 머리 일부) — 가끔 두 쪽을 한 장에 */
  const imgs = []; let lost = 0, partSec = '';
  const target = S.gapPage === 'titleMid' ? 4 : S.gapPage === 'gapMid' ? 5 : S.gapPage === 'eulMid' ? 6 : 0;
  for (let k = 1; k <= tot; k++) {
    if (S.gapPage === 'lost' && k === 3) { lost = 3; continue; }       // 3쪽(표제부)이 통째로 없음
    if (S.gapPage === 'lostEul' && k === 6) { lost = 6; continue; }    // 을구 쪽이 통째로 없음 → 을구를 못 봄(판독 불완전)
    const pgL = pages[k - 1].L, L = CHROME(r).concat(k > 1 ? [foot(r, k - 1, tot, S.ftr), BANNER] : [BANNER]);
    if (k === target) {                                                 // 이 쪽은 머리말만 앞 장 끝에 보이고, 다음 장은 이 쪽 꼬리부터
      imgs[imgs.length - 1] += '\n' + pgL.slice(0, 3).join('\n');
      imgs.push(CHROME(r).concat([foot(r, k, tot, S.ftr), BANNER]).join('\n'));
      partSec = pages[k - 1].sec; continue;
    }
    imgs.push(L.concat(pgL, [foot(r, k, tot, S.ftr)]).join('\n'));
  }
  if (S.gapPage === 'lost') E.soft = true;                              // 3쪽 앞뒤(2·4쪽)가 모두 표제부 → 빠진 3쪽도 표제부 — 권리 판단은 그대로
  if (S.gapPage === 'lostEul') E.hard = true;
  if (target === 5 || target === 6) E.hard = true;
  if (target === 4) E.soft = true;
  if (S.trust === 'live' && S.sum === 'conflict' && !liveLien) { /* 요약 수탁자 1명 vs 본문 — 충돌 아님 */ }
  return { seed, S, E, text: imgs.join('\n⟪쪽경계⟫\n'), lost, partSec };
}
function judgeRecon(c) {
  const why = [], x = run(c.text), E = c.E, S = c.S;
  if (!x.reg.ok) return E.hard ? [] : ['등기부로 인식 못 함'];             // 갑구 쪽이 통째로 빠지면 '등기부를 찾지 못했어요'로 돌려보냄(결과 없음) — 안전 쪽
  const hard = !!x.sum.unsure;
  if (E.hard && !hard) why.push('빠진 곳·엇갈림이 있는데 판독 완료로 봄');
  if (E.hard) {
    if (x.rep.lv === 'g' || /특이사항 없음/.test(x.rep.head)) why.push('미완인데 특이사항 없음');
    if (!x.sum.fillBlock) why.push('미완인데 자동 입력 허용');
    if (x.rep.lv === 'r' && !E.risk.size) why.push('없는 위험을 위험으로 ' + x.rep.items.filter(i => i.lv === 'r').map(i => i.id));
    if (E.risk.has('trust') && !x.sum.flags.trust) why.push('살아 있는 신탁을 놓침');
    return why;
  }
  if (hard) return ['완전한 문서인데 판독 불완전 ' + JSON.stringify(x.sum.q.miss)];
  if (E.soft !== (x.sum.readSt === '일부')) why.push(`판독 상태 ${x.sum.readSt} (표제부 일부 빠짐=${E.soft})`);
  ['trust', 'seize'].forEach(k => { if (!!x.sum.flags[k] !== E.risk.has(k)) why.push(`${k} ${!!x.sum.flags[k]} (정답 ${E.risk.has(k)})`); });
  if (x.sum.senior !== E.senior) why.push(`선순위 ${x.sum.senior} (정답 ${E.senior})`);
  if (x.sum.liens.length !== E.liens) why.push(`근저당·전세권 ${x.sum.liens.length} (정답 ${E.liens})`);
  if (!!x.sum.co !== E.co) why.push(`공동 소유 ${x.sum.co} (정답 ${E.co}) ${x.sum.owner}`);
  if (!E.co && S.trust !== 'live' && (!x.sum.owner || /가상엔터|가상개발|가상신탁/.test(x.sum.owner))) why.push('지금 주인(마지막 전체 이전) 아님: ' + x.sum.owner);
  const want = E.risk.size ? 'r' : (E.liens || E.co) ? 'y' : 'g';
  if (x.rep.lv !== want) why.push(`전체 ${x.rep.lv} (정답 ${want}) ${x.rep.head}`);
  if (want === 'g' && !/^확인된 등기상 특이사항 없음 — 계약 안전 보장 아님/.test(x.rep.head)) why.push('초록 문구 ' + x.rep.head);
  if (E.oldTrust && !E.risk.has('trust') && !/말소된\(끝난\) 기록/.test(x.it('trust').s || '')) why.push('말소된 신탁 기록 안내 없음');
  if (E.oldJeonse && !E.liens && !E.risk.has('trust') && !/말소된\(지워진\)[^]*전세권/.test(x.it('lien').s || '')) why.push('말소된 전세권 기록 안내 없음');
  if (/진\*\*의 주소|김\*\*/.test(JSON.stringify(G.aiInput(x.reg)))) why.push('AI 입력에 이름');
  return why;
}
const cnt = {}, ALLWHY = [];
for (let i = 1; i <= N; i++) {
  const c = recon(i), why = judgeRecon(c), k = `${c.S.struck}/${c.S.gapPage}`;
  cnt[k] = (cnt[k] || 0) + 1;
  ok(`재구성 #${i} ${JSON.stringify(c.S)} ${why.join(' / ')}`, !why.length); why.forEach(w => ALLWHY.push(w.replace(/[\d,]+|\[.*$|:.*$/g, '#').slice(0, 40)));
}

/* ---------- ② 인터넷등기소 열람용 스캔 PDF(판독 글자 모양) ---------- */
function iros(seed) {
  const r = rng(seed * 131 + 3);
  const nM = 1 + Math.floor(r() * 3), addrKind = pick(r, ['apt', 'corp', 'road', 'mixed']);
  const tail = () => addrKind === 'apt' ? '가상시 가상구 시험동 77\n가상타운아파트 108-1203' : addrKind === 'corp' ? '110111-0000000\n가상시 중구 가상로1가 9' : addrKind === 'road' ? '가상시 가상구 가상로7길 5-1, 101동 1203호' : '가상타운아파트 109-702\n110111-0000001';
  const eul = []; let senior = 0, liens = 0, nc = 0;
  for (let i = 1; i <= nM; i++) {
    const amt = (5 + Math.floor(r() * 40)) * 1000, live = i === nM || r() < 0.6;
    eul.push(`${i}    근저당권설정       2011년3월${i + 2}일 | 2010년11월19일 | 채권최고액 금${won(amt)}`, `제1100${i}호      설정계약      채무자 박**`, tail(), `근저당권자 가상농업협동조합중앙회`, tail(), '( 시험동지점 )');
    if (live) { senior += amt; liens++; } else eul.push(`${nM + (++nc)}    ${i}번근저당권설정등기말소   2015년1월${i + 1}일 | 2015년1월${i + 1}일 | 해지`, `제200${i}호`);
  }
  /* 말소 줄 번호를 위로 맞춤(말소 줄은 뒤 번호) */
  const lines = eul.join('\n');
  const text = ['<. 동기사항전부증명서(말소사항 포함)', '- 집합건물 -', '고유번호 0000-2011-000000', '[집합건물] 가상시 가상구 시험동 12-3 가상아파트 제101동 제10층 제1001호',
    '【 표 제 부 】  (1동의 건물의 표시 )', '28-20             15충 아파트         2013년2월21일 등기', '열람일시 : 2026년12월19일 17시12분37초', '1/3', '⟪쪽경계⟫',
    '[집합건물] 가상시 가상구 시험동 12-3 가상아파트 제101동 제10층 제1001호', '【 표 제 부 】  ( 전유부분의 건물의 표시 )', '1    2011년3월3일   제10층 제1001호    철근콘크리트구조   도면 제2012-55호',
    '【 감    구 ]  ( 소유권에 관한 사항 )', '1   소유권보존     2011년3월3일         소유자 박** 700101-*******', '제10001호                      ' + tail().split('\n')[0], tail().split('\n')[1] || '',
    '열람일시 : 2026년12월19일 17시12분37초', '2/3', '⟪쪽경계⟫',
    '[집합건물] 가상시 가상구 시험동 12-3 가상아파트 제101동 제10층 제1001호', nM ? '「 을     구 ]   ( 소유권 이외의 권리에 관한 사항 )' : '', lines,
    '- 이 하 여 백 -', '관할등기소 가상지방법원 등기국', '*＊ 실선으로 그어진 부분은 말소사항을 표시함.                * 기록사항 없는 갑구, 을구는 。기록사항 없음\' 으로 표시함.',
    '열람일시 : 2026년12월19일 17시12분37초', '3/3'].join('\n');
  return { seed, text, senior, liens, nM, addrKind };
}
for (let i = 1; i <= Math.round(N / 3); i++) {
  const c = iros(i), x = run(c.text), why = [];
  if (!x.reg.ok) why.push('인식 못 함');
  else {
    if (x.sum.unsure) why.push('판독 불완전 ' + JSON.stringify(x.sum.q.miss));
    if (x.sum.senior !== c.senior) why.push(`선순위 ${x.sum.senior} (정답 ${c.senior})`);
    if (x.sum.liens.length !== c.liens) why.push(`근저당 ${x.sum.liens.length} (정답 ${c.liens})`);
    if (x.sum.owner !== '박**') why.push('소유자 ' + x.sum.owner);
    if (x.rep.lv !== (c.liens ? 'y' : 'g')) why.push('전체 ' + x.rep.lv + ' ' + x.rep.head);
  }
  ok(`열람용 스캔 #${i} 근저당 ${c.nM}건 주소 ${c.addrKind} ${why.join(' / ')}`, !why.length);
}

/* ---------- ③ 하나씩 고정 사례(대표 실제 2건의 구조를 가짜 값으로) ---------- */
{
  const c = recon(1); c.S = null;
  const fx = (S) => { for (let i = 1; i < 50000; i++) { const z = recon(i); if (Object.keys(S).every(k => z.S[k] === S[k])) return z; } return null; };
  const real1 = fx({ trust: 'ended', final: 'single', jeonse: 'cancel', mort: 'none', seize: 'none', struck: 'marker', gapPage: 'titleMid', sum: 'ok', wrap: true, sub41: true, mask: '진**', numLost: false });
  ok('대표 사례 1(재구성본 캡처) 모양을 만들 수 있음', !!real1);
  if (real1) {
    const x = run(real1.text);
    ok('사례1: 특이사항 없음(표제부 일부 쪽 없음 표시)', x.rep.lv === 'g' && /^확인된 등기상 특이사항 없음/.test(x.rep.head) && /표제부/.test(x.rep.head), [x.rep.lv, x.rep.head, x.sum.q]);
    ok('사례1: 지금 주인 = 4번 단독(법인 공유 아님)', !x.sum.co && /^진/.test(x.sum.owner) && /단독 소유/.test(x.it('own').v), [x.sum.owner, x.it('own').v]);
    ok('사례1: 신탁 없음 + 말소된 기록', x.it('trust').lv === 'g' && /말소된\(끝난\)/.test(x.it('trust').s), x.it('trust'));
    ok('사례1: 전세권 없음 + 말소된 기록 · 선순위 0', x.sum.senior === 0 && /전세권 기록은 있어요/.test(x.it('lien').s), x.it('lien'));
    ok('사례1: 2번(신탁)·을구 1번(전세권)은 말소된 줄로 표시', x.reg.gap.some(y => y.no === '2' && y.ghost && y.cancelled && /신탁/.test(y.purpose)) && x.reg.eul.some(y => y.no === '1' && y.ghost && /전세권/.test(y.purpose)), [x.reg.gap.map(y => [y.no, y.purpose]), x.reg.eul.map(y => [y.no, y.purpose])]);
    ok('사례1: 4-1 부기는 새 권리로 세지 않음', x.reg.gap.some(y => y.no === '4-1'), x.reg.gap.map(y => y.no));
    ok('사례1: 표제부 일부 없음 → 권리 판단은 그대로, 대상 확인 전이라 선순위 자동 입력은 안 함', !x.sum.unsure && x.sum.fillBlock && x.sum.idUnsure, [x.sum.unsure, x.sum.fillBlock]);
    ok('사례1: 쉽게 읽는 등기부에 판독 불가 문구 없음', !/판독 불가/.test(G.easyView(x.reg)) && /일부 판독/.test(G.easyView(x.reg)));
    /* 같은 문서에서 취소선 표시가 없어도(깨진 글자) 같은 결론 */
    const g = fx({ trust: 'ended', final: 'single', jeonse: 'cancel', mort: 'none', seize: 'none', struck: 'garbled', gapPage: 'none', sum: 'ok', numLost: false });
    if (g) { const y = run(g.text); ok('사례1 변형: 깨진 글자(취소선 못 찾음) — 신탁 위험으로 보지 않음', y.rep.lv === 'g' && !y.sum.flags.trust, [y.rep.lv, y.rep.head]); }
  }
  /* 여러 등기부 섞임(guard-core docMix — ChatGPT #279 12/24 P0): 쪽 꼬리마다 '등기사항전부증명서'가 찍혀도 한 건 · 같은 단지 다른 호수·다른 번지는 막거나 확인 필요 */
  ok('재구성본(쪽마다 꼬리 글자) = 한 건', !G.docMix(recon(5).text).k);
  ok('고유번호 둘(각각 여러 번) = 섞임', G.docMix('고유번호 1111-2222-333333 … 고유번호 1111-2222-333333 … 고유번호 4444-5555-666666 … 고유번호 4444-5555-666666').k === 'multi');
  ok('고유번호 한 자리만 다름(판독 흔들림) = 확인 필요', G.docMix('고유번호 1111-2222-333333 … 고유번호 1111-2222-333383').k === 'unsure');
  ok('주소 판독 흔들림(3자 이내) = 한 건', !G.docMix('[ 집합건물 ] 가상시 가상구 시험동 100외 3필지 가상타워\n[ 집합건물 ] 가상시 가상구 시헙동 100외 3필지 가상타워').k);
}
/* 섞임 변형 대량: 같은 단지 다른 호수·다른 동·다른 번지 × 몇 쪽이 섞였나 × 가림(*) */
{
  let cm = 0;
  for (let i = 1; i <= Math.round(N / 3); i++) {
    const r = rng(i * 977 + 5), pick2 = a => a[Math.floor(r() * a.length)];
    const lot = `${10 + Math.floor(r() * 80)}-${1 + Math.floor(r() * 9)}`, bd = 100 + Math.floor(r() * 9), ho = `${1 + Math.floor(r() * 15)}0${1 + Math.floor(r() * 4)}`;
    const kind = pick2(['ho', 'bd', 'lot', 'none', 'none', 'mask']), nOther = pick2([1, 2, 3]), nMain = 2 + Math.floor(r() * 3);
    const H = (l, b, h) => `[집합건물] 가상시 가상구 시험동 ${l} 가상아파트 제${b}동 제${String(h).slice(0, -2) || 1}층 제${h}호`;
    const other = kind === 'ho' ? H(lot, bd, +ho + 1) : kind === 'bd' ? H(lot, bd + 1, ho) : kind === 'lot' ? H(lot.replace(/\d+$/, d => +d + 1), bd, ho) : kind === 'mask' ? H(lot, bd, ho).replace(/제\d+층 제\d+호/, '제***층 제*“*호') : H(lot, bd, ho);
    const pages = []; for (let k = 0; k < nMain; k++) pages.push(H(lot, bd, ho)); for (let k = 0; k < nOther; k++) pages.push(other);
    const t = pages.map((p, k) => `${p}\n본문 ${k}`).join('\n⟪쪽경계⟫\n'), x = G.docMix(t);
    const want = kind === 'none' || kind === 'mask' ? '' : nOther >= 2 ? 'multi' : 'unsure';
    ok(`섞임 #${i} ${kind} 다른 쪽 ${nOther}장 → ${want || '한 건'}`, x.k === want, x); cm++;
  }
  /* 섞임이 의심되면 등기부 결과도 '판독 불완전' — 0원·자동 입력 없음 */
  const base = iros(7).text, t2 = base.replace(/(\[집합건물\][^\n]*?)제1001호/, '$1제1002호');
  const y = run(t2); ok('호수가 한 쪽만 다른 등기부 → 확인 필요 · 자동 입력 없음', y.sum.unsure && y.sum.fillBlock && y.rep.lv === 'n' && /섞였/.test(JSON.stringify(y.sum.q.miss)), y.sum.q && y.sum.q.miss);
  console.log('섞임 변형:', cm);
}
{
  /* 실제 PDF 사례 2: 동·호수 '108-1203' 뒤 '근저당권자'를 순위번호 줄로 보지 않음 */
  const t2 = iros(3); const y = run(t2.text); ok('사례2: 열람용 스캔 — 판독 완료', !y.sum.unsure, y.sum.q && y.sum.q.miss);
  /* 진짜 빠진 줄은 여전히 잡음(주소 걸러내기가 진짜 못 읽은 줄을 숨기지 않게) */
  const z = run(t2.text.replace(/\n1    근저당권설정[^\n]*/, '\n1    근저당권설정  20?1년 판독 실패'));
  ok('사례2 변형: 근저당 줄 날짜를 못 읽으면 여전히 판독 불완전', z.sum.unsure || !t2.nM, z.sum.q && z.sum.q.miss);
}

/* ---------- ④ 취소선 찾기(그림) — 가짜 그림 ---------- */
{
  const mk = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4).fill(255) });
  const px = (im, x, y, c) => { const i = (y * im.width + x) * 4; im.data[i] = c[0]; im.data[i + 1] = c[1]; im.data[i + 2] = c[2]; };
  const glyphs = (im, x0, y0, n, col) => { for (let k = 0; k < n; k++) for (let y = y0 + 2; y < y0 + 18; y++) for (let x = x0 + k * 22 + 2; x < x0 + k * 22 + 16; x += 3) px(im, x, y, col || [20, 20, 20]); };
  const line = (im, x0, x1, y, col, th) => { for (let t = 0; t < (th || 2); t++) for (let x = x0; x <= x1; x++) px(im, x, y + t, col); };
  const W = { b: { x0: 10, y0: 10, x1: 10 + 22 * 5, y1: 30 } };
  let im = mk(200, 60); glyphs(im, 10, 10, 5); ok('취소선: 글자만 → 아님', D.strikes(im, [[W]]).n === 0);
  im = mk(200, 60); glyphs(im, 10, 10, 5); line(im, 10, 120, 20, [210, 80, 80]); ok('취소선: 빨간 선 → 찾음', D.strikes(im, [[W]]).n === 1);
  im = mk(200, 60); glyphs(im, 10, 10, 5); line(im, 10, 120, 20, [255, 0, 0]); ok('취소선: 순수 빨강 → 찾음', D.strikes(im, [[W]]).n === 1);
  im = mk(200, 60); glyphs(im, 10, 10, 5); line(im, 10, 120, 19, [0, 0, 0]); ok('취소선: 검은 실선(흑백 출력) → 찾음', D.strikes(im, [[W]]).n === 1);
  im = mk(200, 60); glyphs(im, 10, 10, 5); line(im, 10, 120, 29, [0, 0, 0]); ok('밑줄(아래쪽) → 취소선 아님', D.strikes(im, [[W]]).n === 0);
  im = mk(200, 60); for (let y = 0; y < 60; y++) line(im, 0, 199, y, [255, 102, 0], 1); glyphs(im, 10, 10, 5, [140, 30, 0]); ok('주황 안내 띠 위 글자 → 취소선 아님', D.strikes(im, [[W]]).n === 0);
  im = mk(200, 60); for (let y = 0; y < 60; y++) line(im, 0, 199, y, [17, 18, 20], 1); glyphs(im, 10, 10, 5, [255, 255, 255]); ok('검은 앱 머리줄 위 흰 글자 → 취소선 아님', D.strikes(im, [[W]]).n === 0);
  im = mk(200, 60); glyphs(im, 10, 10, 5); line(im, 10, 50, 20, [210, 80, 80]); ok('짧은 빨간 표시(낱말 일부) → 아님', D.strikes(im, [[W]]).n === 0);
  const L = [{ t: '1', b: { x0: 0, y0: 10, x1: 8, y1: 30 } }, { t: '전세', b: { x0: 40, y0: 10, x1: 70, y1: 30 } }, { t: '권설정', b: { x0: 72, y0: 10, x1: 110, y1: 30 } }, { t: '2013년', b: { x0: 160, y0: 10, x1: 200, y1: 30 } }];
  ok('줄 다시 쓰기: 그어진 낱말 묶음은 표시 하나 · 붙은 상자는 붙여 씀', D.strikeLine(L, [false, true, true, false]) === '1 ⟪말소선⟫ 2013년' && D.strikeLine(L, [false, false, false, false]) === '1 전세권설정 2013년', D.strikeLine(L, [false, true, true, false]));
}

console.log('재구성본 분포:', Object.entries(cnt).map(([k, v]) => k + ' ' + v).join(', '));
bad.forEach(b => console.log('실패:', b));
if (process.env.WHY) { const w = {}; ALLWHY.forEach(x => { w[x] = (w[x] || 0) + 1; }); console.log(w); }
console.log(`실제 문서 형식 회귀(재구성본 캡처 ${N}건 · 열람용 스캔 ${Math.round(N / 3)}건 · 고정·그림 사례): ${pass} 통과 · ${fail} 실패`);
if (fail) process.exitCode = 1;
