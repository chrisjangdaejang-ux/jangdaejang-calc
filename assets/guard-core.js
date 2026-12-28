/* 내 전셋집 지킴이(jeonse/guard/) 계산 — 화면 없음. 소개·신청 화면(jeonse/guard/)·내 지킴이(jeonse/guard/my/)·
   '알림이 오면 이렇게 하세요'(jeonse/guard/what/, 무료)·전세 안전 점검 '등기 바로 확인'과 서버(tools/agent-backend.gs 'v73 지킴이')가 함께 써요.
   - 아래 'GUARD-CORE' 블록은 tools/agent-backend.gs 에 글자 그대로 복사돼 있어요(서버는 다른 파일을 불러올 수 없어서). tools/guard-test.js 가 두 곳이 같은지 확인해요.
   - 판매가·무료 수는 assets/config.js 의 JDJ_SITE.GUARD(화면 표시) — 서버 JG_PRICE 와 같은 값이어야 해요(서버가 결제 금액·무료 수를 정하고 대조, guard-test 가 비교).
   - 2026-11-27 개편(대표 승인 10:59 · 값 확정 11:01): 자동 지킴이는 로그인 회원 무료(회원 1곳 · 모닝 브리핑 구독자 3곳), 그보다 많은 집은 집 1곳마다 월 900원,
     등기 바로 확인(쉽게 읽는 등기부 포함) 1건 1,500원.
   - 업체 원가는 서버만 알아요(tools/agent-backend.gs JG_VCOST — 화면 파일에는 업체 이름을 쓰지 않음). 아래 jgCostOf 는 그 표를 받아 계산만 해요.
   window.JDJ_GUARD */
(function (root) {
'use strict';
/* GUARD-CORE BEGIN — 이 블록은 tools/agent-backend.gs 에 그대로 복사돼 있어요. 고칠 때는 두 곳을 똑같이 고쳐 주세요(node tools/guard-test.js 가 비교). */
const JG_V = 'guard-2026-11-27b';
/* 기본 값(대표 확정 2026-11-27 11:01) — 화면은 assets/config.js GUARD 가 있으면 그 값을 씀.
   extra = 무료 수를 넘는 집 1곳 한 달(30일) 값 · read = 등기 바로 확인 1건 · freeHomes = 로그인 회원 무료 집 수 · freeHomesSubscriber = 모닝 브리핑 구독자 무료 집 수 */
const JG_DEF = { extra: 900, read: 1500, freeHomes: 1, freeHomesSubscriber: 3, days: 30, maxMonths: 3, freeMaxMonths: 24, maxRereg: 10 };   // #86 결제 대행사 심사: 돈 내는 기간은 한 번에 최대 3개월(90일) · 회원 무료는 판매가 아니라 그대로 24개월
const JG_LV = { r: '위험', y: '주의', g: '괜찮아요', n: '확인 필요' };
/* 변동 종류 — 등기 목적 글자에서 앞에서부터 먼저 맞는 것(경매 > 압류 > 예고등기 > 소유권 > 신탁 > 임차권 > 근저당 > 말소) */
const JG_TYPES = [
  { id: 'auction', n: '경매개시결정', lv: 'r', kw: ['경매개시결정', '임의경매', '강제경매'] },
  { id: 'seize', n: '압류·가압류·가처분', lv: 'r', kw: ['가압류', '압류', '가처분'] },
  { id: 'notice', n: '예고등기(소송 중)', lv: 'r', kw: ['예고등기'] },
  { id: 'owner', n: '소유권 이전(집주인이 바뀜)', lv: 'r', kw: ['소유권이전', '소유권 이전', '가등기'] },
  { id: 'trust', n: '신탁', lv: 'r', kw: ['신탁'] },
  { id: 'lease', n: '임차권등기', lv: 'y', kw: ['임차권'] },
  { id: 'mortgage', n: '근저당·전세권 설정', lv: 'y', kw: ['근저당', '저당권', '전세권설정', '전세권 설정'] },
  { id: 'release', n: '말소(권리가 지워짐)', lv: 'g', kw: ['말소'] },
  { id: 'other', n: '그 밖의 변동', lv: 'n', kw: [] }
];
/** 등기 목적 글자 → 변동 종류 id. '근저당권설정등기말소'처럼 말소가 붙으면 말소로 봐요(권리가 늘어난 게 아니라 지워진 것) */
function jgTypeOf(purpose) {
  const s = String(purpose == null ? '' : purpose).replace(/\s+/g, '');
  if (!s) return 'other';
  if (/말소/.test(s) && !/말소회복/.test(s)) return 'release';
  const t = JG_TYPES.find(x => x.kw.some(k => s.indexOf(k.replace(/\s+/g, '')) >= 0));
  return t ? t.id : 'other';
}
function jgType(id) { return JG_TYPES.find(x => x.id === id) || JG_TYPES[JG_TYPES.length - 1]; }
/** 값 정리: 설정(config GUARD) → 숫자만, 없으면 기본값(무료 수는 0도 됨) */
function jgCfg(c) {
  c = c && typeof c === 'object' ? c : {};
  const o = {}; Object.keys(JG_DEF).forEach(k => { const v = Number(c[k]); o[k] = isFinite(v) && (v > 0 || (v === 0 && /^free/.test(k))) ? v : JG_DEF[k]; });
  return o;
}
function jgT(iso) { return Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)); }
function jgOkDate(v) { return /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(String(v || '')); }
/** 오늘 → 만기일 일수(만기일 포함 안 함). 날짜가 틀리면 0 */
function jgDays(today, end) { return jgOkDate(today) && jgOkDate(end) ? Math.max(0, Math.round((jgT(end) - jgT(today)) / 864e5)) : 0; }
/** 신청할 달 수: 만기까지 남은 날을 30일 단위로 올림, 1~maxMonths */
function jgMonthsTo(today, end, c, free) { c = jgCfg(c); const d = jgDays(today, end); return d > 0 ? Math.min(free ? c.freeMaxMonths : c.maxMonths, Math.max(1, Math.ceil(d / c.days))) : 0; }
/** 무료 수를 넘는 집 1곳의 판매가(원) — 달 수 × 월 900원 */
function jgPrice(months, c) { c = jgCfg(c); const m = Number(months); return Number.isInteger(m) && m >= 1 && m <= c.maxMonths ? m * c.extra : 0; }   // #86: 소수(3.4개월)는 반올림하지 않고 0(판매 안 함)
/** 회원이 무료로 지킬 수 있는 집 수 — 모닝 브리핑 구독자면 더 많음 */
function jgFreeAllow(c, sub) { c = jgCfg(c); return sub ? Math.max(c.freeHomes, c.freeHomesSubscriber) : c.freeHomes; }
/** 무료·유료 단계: used = 지금 무료로 지키는 집 수 → { allow, used, left, pay(다음 집은 유료) } */
function jgPlan(c, used, sub) { const allow = jgFreeAllow(c, sub), u = Math.max(0, Math.round(Number(used) || 0)); return { allow: allow, used: u, left: Math.max(0, allow - u), pay: u >= allow }; }
/** 업체 원가(원) — v = 서버 업체 원가표 한 줄.
    월 정액 업체(monthWon): 30일마다 선결제 → 올림(일수/30) × 월 값(o.list 면 정가) + 업체가 보내는 알림 수 × 건당 값(우리는 웹훅으로 받아 직접 보내서 보통 0).
    포인트 업체(regP·dayP): (등록 × (1 + 다시 등록 수) + 매일 × 일수) × 1포인트 값 */
function jgCostOf(v, days, o) {
  v = v || {}; o = o || {};
  const d = Math.max(0, Math.round(Number(days) || 0)), r = Math.max(0, Math.round(Number(o.rereg) || 0));
  if (v.monthWon != null) return Math.ceil(d / 30) * (o.list ? (v.monthList || v.monthWon) : v.monthWon) + Math.max(0, Number(o.sends) || 0) * (v.sendWon || 0);
  return Math.round(((v.regP || 0) * (1 + r) + (v.dayP || 0) * d) * (v.wonPerP || 1));
}
/** 열람 1건 원가(원) — 업체 수수료 + 법원 수수료(1,100원, 2026-11-23부터) 합계 */
function jgReadCostOf(v) { v = v || {}; return v.readWon != null ? v.readWon : Math.round((v.readP || 0) * (v.wonPerP || 1)); }
/** 유료 추가 집 한 건 손익 — 결제 수수료(pg, 기본 3.3%)를 빼고 남는 돈 */
function jgMargin(months, c, v, o, pg) { c = jgCfg(c); const p = jgPrice(months, c), cost = jgCostOf(v, months * c.days, o), fee = Math.round(p * (pg == null ? 0.033 : pg)); return { price: p, cost: cost, fee: fee, left: p - cost - fee }; }
/** 등기 고유번호: 숫자 14자리(1234-5678-901234) */
function jgUniq(v) { const d = String(v == null ? '' : v).replace(/[^0-9]/g, ''); return d.length === 14 ? `${d.slice(0, 4)}-${d.slice(4, 8)}-${d.slice(8)}` : ''; }
/** 이름 가리기: 홍길동 → 홍*동, 김수 → 김*, 법인·기관 이름(주식회사·은행 등)은 그대로 */
function jgMaskName(v) {
  const s = String(v == null ? '' : v).replace(/[\u0000-\u001F<>]/g, '').trim().slice(0, 40);
  if (!s) return '';
  if (/(주식회사|\(주\)|유한회사|법인|은행|금고|조합|공사|공단|보증|캐피탈|저축|대부|신탁|구청|시청|군청|세무서|법원|국민건강보험|근로복지)/.test(s) || /^[가-힣]{1,4}(시|구|군|도|국)$/.test(s) && s.length >= 3 && /(특별|광역|자치)?(시|구|군|도)$/.test(s) && !/^[가-힣]{3}$/.test(s)) return s;
  const a = Array.from(s);
  return a.length <= 1 ? '*' : a.length === 2 ? a[0] + '*' : a[0] + '*'.repeat(a.length - 2) + a[a.length - 1];
}
/** '금240,000,000원' → 24000(만원) */
function jgWon(v) { const d = String(v == null ? '' : v).replace(/[^0-9]/g, ''); return d ? Math.round(Number(d) / 10000) : 0; }
/** 등기 열람 결과(업체 응답을 서버 어댑터가 바꾼 모양) → 화면에 한 번 보여 줄 요약.
    reg = { asof 'YYYY-MM-DD', gap: [{ purpose, at, holder, cancelled }], eul: [{ purpose, at, amount, holder, cancelled }] }
    → { asof, senior 선순위 합계(만원), liens:[{ kind, amt, at, who }], flags:{ auction, seize, trust, lease, prov }, owner 가린 이름, ownerAt }
    주민번호·주소·전체 이름은 돌려주지 않아요(이름은 가린 것만). */
function jgParseReg(reg) {
  reg = reg && typeof reg === 'object' ? reg : {};
  const live = a => (Array.isArray(a) ? a : []).filter(x => x && typeof x === 'object' && !x.cancelled);
  const gap = live(reg.gap), eul = live(reg.eul), flags = { auction: false, seize: false, trust: false, lease: false, prov: false, notice: false };
  let owner = '', ownerAt = '';
  gap.forEach(x => {
    const t = jgTypeOf(x.purpose);
    if (t === 'auction') flags.auction = true;
    if (t === 'seize') flags.seize = true;
    if (t === 'trust') flags.trust = true;
    if (t === 'notice') flags.notice = true;
    if (/가등기/.test(String(x.purpose || ''))) flags.prov = true;
    if ((t === 'owner' && !/가등기/.test(String(x.purpose || ''))) || /소유권보존/.test(String(x.purpose || ''))) { owner = jgMaskName(x.holder); ownerAt = jgOkDate(x.at) ? String(x.at) : ''; }
  });
  const liens = [];
  eul.forEach(x => {
    const t = jgTypeOf(x.purpose);
    if (t === 'lease') flags.lease = true;
    if (t === 'mortgage' || t === 'lease') liens.push({ kind: t === 'lease' ? '임차권' : /전세권/.test(String(x.purpose || '')) ? '전세권' : '근저당', amt: jgWon(x.amount), at: jgOkDate(x.at) ? String(x.at) : '', who: jgMaskName(x.holder) });
  });
  return { asof: jgOkDate(reg.asof) ? String(reg.asof) : '', senior: liens.reduce((s, l) => s + l.amt, 0), liens: liens, flags: flags, owner: owner, ownerAt: ownerAt };
}
/* 지킴이 상태(서버 시트 '상태' 칸 글자 = 화면 표시) */
const JG_ST = { free: '무료 시작', wait: '결제대기', paid: '결제완료', on: '지켜보는 중', rereg: '다시 등록 중', done: '기간 끝', fail: '등록 실패·환불', stop: '중지', read: '열람 완료', bad: '금액불일치', reading: '열람 중', cancelWait: '취소 대기' };   // v180: 열람 중(업체 처리 중 — 화면이 다시 물음) · 취소 대기(결제 취소가 아직 확인되지 않음 → 재시도·운영 알림)
/** 화면 단계: 결제가 열렸는지 + 서버 준비(업체 키·GUARD_ENABLED) → 'open'(신청) | 'wait'(알림 신청만) */
function jgCta(site, server) { return !!(site && site.PAID_OPEN) && !!(server && server.ok && server.open) ? 'open' : 'wait'; }
/** 회원 무료 지킴이 단계: 결제가 없어서 PAID_OPEN 과 상관없이 서버 준비(GUARD_ENABLED·업체 키)만 봐요 → 'open' | 'wait' */
function jgCtaFree(server) { return server && server.ok && server.freeOpen ? 'open' : 'wait'; }
/* GUARD-CORE END */

/* ---------- 화면 전용: '알림이 오면 이렇게 하세요' 해석(무료) ---------- */
const LINK = {
  iros: { n: '대법원 인터넷등기소', u: 'https://www.iros.go.kr/' },
  ecfs: { n: '대법원 전자소송', u: 'https://ecfs.scourt.go.kr/' },
  hug: { n: 'HUG 안심전세포털', u: 'https://www.khug.or.kr/jeonse/index_jeonse.jsp' },
  klac: { n: '대한법률구조공단(전화 132)', u: 'https://www.klac.or.kr/' },
  gov: { n: '정부24', u: 'https://www.gov.kr/' }
};
/* 할 일 사전 — 같은 할 일은 종류가 달라도 같은 글자 */
const TODO = {
  read: { t: '최신 등기부를 열어 무엇이 새로 생겼는지 보기', s: '알림은 "무언가 바뀌었다"까지만 알려 줘요. 등기부 갑구(집주인)·을구(빚) 맨 아래 줄과 접수일을 확인해요.', l: 'iros' },
  date: { t: '내 전입일·확정일자와 새 권리의 접수일 비교하기', s: '내 전입신고 다음 날·확정일자가 새 권리의 접수일보다 빠르면, 보통 내 보증금이 먼저 보호돼요. 등본(정부24)으로 내 전입일을 확인해요.', l: 'gov' },
  ask: { t: '집주인에게 이유를 물어보고 문자로 남기기', s: '왜 생겼는지, 언제 정리되는지 물어보고 답을 문자나 메신저처럼 날짜가 남는 방법으로 받아 두세요.' },
  owner: { t: '새 집주인을 확인하고 계약이 이어지는지 확인하기', s: '집이 팔려도 대항력(전입+거주)이 있으면 새 집주인이 보증금 돌려줄 의무를 이어받는 게 일반적이에요. 새 집주인 이름·연락처를 등기부와 맞춰 보세요.' },
  hug: { t: '보증보험(전세보증금 반환보증) 확인하기', s: '들어 있다면 보증 기관에 상황을 알려야 하는지, 집주인이 바뀌면 할 일이 있는지 확인해요. 아직 안 들었다면 지금 가입할 수 있는지 봐요.', l: 'hug' },
  leaseReg: { t: '만기에 보증금을 못 받으면 임차권등기명령 신청', s: '이사를 가야 하는데 보증금을 못 받았다면, 이사 전에 법원에 임차권등기명령을 신청해 두면 이사 뒤에도 순위가 지켜져요. 등기가 된 것을 확인한 뒤 이사해요.', l: 'ecfs' },
  claim: { t: '경매 법원에 권리신고·배당요구 하기(기한 안에)', s: '경매가 시작되면 법원이 정한 배당요구 종기까지 배당요구를 해야 보증금을 나눠 받을 수 있어요. 사건번호는 등기부 갑구에 적혀 있어요.', l: 'ecfs' },
  trust: { t: '신탁 원부를 떼어 임대 권한을 확인하기', s: '신탁이 되면 집의 법적 주인은 신탁회사예요. 계약할 때 신탁회사 동의를 받았는지 신탁 원부(등기소)로 확인해요.', l: 'iros' },
  legal: { t: '법률 상담 받기', s: '내 계약에 맞는 판단은 전문가에게 물어보세요. 대한법률구조공단은 국번 없이 132로 상담할 수 있어요.', l: 'klac' },
  keep: { t: '전입신고를 그대로 두고 이사 가지 않기', s: '대항력은 그 집에 살고 전입이 되어 있는 동안만 이어져요. 가족만 남겨 두는 것도 방법이지만, 먼저 상담해 보세요.' },
  watch: { t: '다음 변동도 계속 지켜보기', s: '한 번 정리된 뒤에도 새 권리가 또 생길 수 있어요. 알림은 계속 켜 두세요.' }
};
const WHAT = {
  auction: { head: '경매가 시작됐어요 — 가장 급한 상황이에요', why: ['집주인이 빚을 갚지 못해 채권자가 법원에 경매를 신청했고, 법원이 받아들였다는 뜻이에요.', '정해진 기한 안에 배당요구를 하지 않으면 보증금을 나눠 받지 못할 수 있어요.'], todo: ['read', 'claim', 'keep', 'hug', 'legal'] },
  seize: { head: '집에 압류·가압류가 걸렸어요 — 빨리 확인하세요', why: ['집주인에게 받을 돈이 있는 사람(세무서·은행·개인 등)이 이 집을 함부로 팔지 못하게 묶어 둔 거예요.', '내 전입·확정일자가 먼저면 내 순위가 앞서는 게 일반적이지만, 세금 압류는 순서가 다를 수 있어요.'], todo: ['read', 'date', 'ask', 'hug', 'leaseReg', 'legal'] },
  owner: { head: '집주인이 바뀌었어요', why: ['집이 팔렸거나(매매) 상속·증여 등으로 주인이 바뀐 거예요.', '대항력이 있으면 보통 새 집주인이 계약을 이어받지만, 새 주인의 빚·세금 상황은 다시 봐야 해요.'], todo: ['read', 'owner', 'date', 'hug', 'legal'] },
  notice: { head: '예고등기가 있어요 — 이 집을 두고 소송이 진행 중일 수 있어요', why: ['등기가 잘못됐다며 누군가 소송을 냈다는 것을 알리는 옛 제도의 기록이에요(2011년 폐지, 그 전 기록은 남아 있을 수 있어요).', '소송 결과에 따라 지금 집주인의 권리가 뒤집힐 수 있어요.'], todo: ['read', 'ask', 'legal'] },
  trust: { head: '집이 신탁됐어요 — 계약 권한을 확인하세요', why: ['집주인이 집을 신탁회사에 맡겼다는 뜻이에요. 법적으로는 신탁회사가 주인이 돼요.', '내 계약보다 신탁이 먼저였다면 신탁회사 동의가 없는 계약은 보호받기 어려울 수 있어요.'], todo: ['read', 'trust', 'date', 'legal'] },
  lease: { head: '임차권등기가 생겼어요 — 앞선 세입자가 보증금을 못 받은 신호일 수 있어요', why: ['세입자가 만기에 보증금을 못 받고 이사하면서 법원에 순위를 지켜 달라고 등기한 거예요.', '집주인이 보증금을 제때 돌려주지 못하고 있다는 뜻일 수 있어요.'], todo: ['read', 'ask', 'hug', 'leaseReg', 'legal'] },
  mortgage: { head: '집에 새 대출(근저당)이 잡혔어요', why: ['집주인이 이 집을 담보로 돈을 빌렸다는 뜻이에요.', '내 전입신고 다음 날·확정일자가 이 근저당 접수일보다 빠르면 보통 내 보증금이 먼저예요. 늦으면 은행이 먼저라 위험이 커져요.'], todo: ['read', 'date', 'ask', 'hug', 'watch'] },
  release: { head: '권리 하나가 지워졌어요 — 대개 좋은 소식이에요', why: ['대출을 갚아 근저당이 지워졌거나, 압류가 풀린 경우가 많아요.', '무엇이 지워졌는지는 등기부에서 줄이 그어진 항목으로 확인해요.'], todo: ['read', 'watch'] },
  other: { head: '등기에 변동이 있어요 — 무엇인지 확인하세요', why: ['주소 표시 변경처럼 가벼운 변동일 수도 있고, 확인이 필요한 변동일 수도 있어요.'], todo: ['read', 'ask', 'watch'] }
};
/** 해석 한 장: id → { id, n, lv, lvT, head, why, todo:[{id,t,s,href,ln}] } */
function what(id) {
  const T = jgType(id), w = WHAT[T.id] || WHAT.other;
  return { id: T.id, n: T.n, lv: T.lv, lvT: JG_LV[T.lv], head: w.head, why: w.why.slice(),
    todo: w.todo.map(k => { const d = TODO[k], L = d.l ? LINK[d.l] : null; return { id: k, t: d.t, s: d.s, href: L ? L.u : '', ln: L ? L.n : '' }; }) };
}
const ORDER = ['auction', 'seize', 'notice', 'owner', 'trust', 'lease', 'mortgage', 'release', 'other'];
/** 인터넷등기소 '등기사항 변동 알림' 신청 순서(이 안내는 무료지만 서비스 자체는 수수료를 내는 유료 서비스 — 2026-11-27 웹 안내글로 확인, 공식 화면 이름·수수료가 바뀌었을 수 있음) */
const FREE_STEPS = [
  '대법원 인터넷등기소(www.iros.go.kr)에 회원가입하고 로그인해요(본인 인증 필요).',
  '위 메뉴 [등기열람/발급]에서 [등기사항 변동 알림 서비스]를 눌러요.',
  '[서비스 신청]을 누르고, 내 전셋집 주소를 찾아 동·호수까지 골라요.',
  '알림 받을 기간(계약 만기까지)과 문자 받을 휴대폰 번호를 확인해요.',
  '신청 화면에 나오는 수수료를 결제하면 신청이 끝나요(수수료는 인터넷등기소가 정해요).',
  '문자가 오면 이 화면(알림이 오면 이렇게 하세요)에서 변동 종류를 골라 할 일을 확인해요.'
];

/* ---------- 내가 뗀 등기부 올리기(무료 · 기기 안에서만) ----------
   인터넷등기소에서 사용자가 직접 뗀 등기사항증명서(열람·발급 PDF)의 글자(assets/reg-upload.js 가 pdf.js 로 이 기기에서 읽음)를 표 모양으로 나눠요.
   글자 모양(인터넷등기소 양식): 【 갑 구 】(소유권) · 【 을 구 】(소유권 이외 권리) 표의 한 줄 = 순위번호 · 등기목적 · 접수(2020년3월5일 제12345호) · 등기원인 · 권리자 및 기타사항.
   '3번근저당권설정등기말소' 같은 줄이 있으면 그 순위번호는 지워진 것으로 봐요. 맨 뒤 '주요 등기사항 요약'은 같은 내용이 겹쳐서 읽지 않아요.
   파일·이름·주민번호는 어디에도 보내지 않고, 이 함수는 이름을 가린 결과만 돌려줘요. */
const PURP = '(?:[0-9]+(?:-[0-9]+)?번)?(?:(?!\\s\\d{1,3}\\s)[가-힣0-9()· ]){0,30}?(?:소유권보존|소유권이전청구권가등기|소유권일부이전|소유권이전|지분전부이전|지분일부이전|지분이전|근저당권설정|근저당권변경|근저당권이전|근저당권일부이전|저당권설정|저당권변경|전세권설정|전세권변경|전세권이전|주택임차권|임차권설정|임차권등기|지상권설정|구분지상권설정|지역권설정|권리질권|근질권|환매특약|예고등기|가압류|압류|가처분|임의경매개시결정|강제경매개시결정|경매개시결정|신탁|말소회복|회복|말소|등기명의인표시변경|경정|변경|가등기)(?:등기)?';
const ROW = new RegExp('(?:^|\\s)(\\d{1,3}(?:-\\d{1,3})?)(?=(\\s*))\\2(?![번년월일호]|층|동|길|\\d+(?:[^\\d번]|$))(' + PURP + ')\\s+(\\d{4})\\s*년\\s*(\\d{1,2})\\s*월\\s*(\\d{1,2})\\s*일\\s*(?:제\\s*[\\d,]+\\s*호)?', 'g');
/* 줄 시작처럼 보이는 곳(순위번호 + 권리 이름) — ROW 로 못 나눈 줄(날짜·접수 글자를 못 읽은 줄)을 찾아 '판독 불가'로 돌리는 데 써요 */
const CAND = /(?:^|\s)(\d{1,3}(?:-\d{1,3})?) *(?![번년월일호\d])((?:\d+(?:-\d+)?번)?[가-힣]{0,24}?(?:소유권|근저당|저당권|전세권|임차권|지상권|지역권|질권|환매|압류|가처분|경매|신탁|가등기|예고등기|말소|회복|지분))(?![가-힣]{0,2}자(?:\s|$))/g;
const HOLDER = /(소유자|공유자|근저당권자|저당권자|전세권자|임차권자|지상권자|지역권자|질권자|채권자|가처분권자|수탁자|가등기권자|권리자)\s+((?:주식회사|\(주\)|유한회사|재단법인|사단법인)?\s*[가-힣A-Za-z0-9()·*“”"]{1,30}(?:\s*(?:주식회사|은행|캐피탈|금고|조합|저축은행|대부))?)/;
const SHARE = /지분\s*(\d{1,4})\s*분\s*의\s*(\d{1,4})/g;
const pad2 = n => String(n).padStart(2, '0');
function stripId(s) { return String(s || '').replace(/\d{6}\s*-\s*[\d*]{7}/g, ' ').replace(/\d{6}\s*-\s*\*+/g, ' '); }
/* 판독 상태 사전 — 사용자에게 보이는 '읽지 못한 곳' 문구 */
const QMISS = { title: '표제부(어떤 집인지)', gap: '갑구(집주인)', eul: '을구(근저당·전세권 등 빚)', eulRows: '을구에 적힌 줄', gapRows: '갑구에 적힌 줄', rows: '권리 줄', amt: '채권최고액·보증금 금액', owner: '지금 집주인(소유자)', share: '공동 소유 지분', end: '마지막 쪽(이하 여백 표시 — 잘렸을 수 있어요)', page: '빠진 쪽', ocr: '흐리게 읽힌 쪽' };
/** PDF·사진 글자 → reg { asof, gap:[…], eul:[…], ok, q } — jgParseReg 에 넣는 모양. ok=false 면 등기부 모양이 아님.
    q = 판독 상태 { ok: 모든 칸을 끝까지 읽었는지, miss:[{ k, t 읽지 못한 곳 }], eulNone: 을구 '기록사항 없음'이 적혀 있는지 }.
    o = { weak: [흐린 쪽 번호…] } (사진·스캔 판독에서). q.ok=false 면 화면은 '안전'·0원·자동 입력을 하지 않아요(engine #279 12/23 P0). */
/* 등기목적 칸이 끝난 모양(줄바꿈으로 잘린 '공유자전원지분전 / 부이전' · '1번전세권설정등 / 기말소' 를 이어 붙일 때 씀) */
const PEND = /(?:소유권보존|소유권이전|지분전부이전|지분일부이전|지분이전|설정|변경|이전|말소|회복|경정|가압류|압류|가처분|개시결정|신탁|가등기|임차권|예고등기|등기)$/;
/* 원본이 아닌 앱·업체 재구성본(당근 '등기사항 재구성' 등) 표시 문구 */
const REBUILT = /당\s*근|재\s*구\s*성|가\s*공\s*한\s*문\s*서|법\s*적\s*(?:인\s*)?효\s*력\s*(?:을|이)?\s*(?:갖\s*지|없)/;
const REBUILT_TX = '원본이 아닌 재구성본이에요. 계약 전 대법원 인터넷등기소 원본으로 맞춰 보세요.';
/** 줄 단위 다듬기(줄을 합치기 전에): 표 칸 줄(|)·안내 띠 줄 빼기, 칸 안에서 줄바꿈된 등기목적 이어 붙이기 */
function preLines(text) {
  const L = String(text == null ? '' : text).replace(/\r/g, '\n').replace(/[ 　]/g, ' ').split('\n')
    .map(l => /가\s*공\s*한\s*문\s*서|법\s*적\s*인?\s*효\s*력\s*을?\s*갖\s*지|권\s*리\s*분\s*석/.test(l) && !/\d{4}\s*년/.test(l) || /^\s*열\s*람\s*용\s*$/.test(l) ? ''
      /* 사진·스캔 글자 인식이 표 세로줄을 | ㅣ ｜ ¦ _ ! 로 읽어요(12/28 형태별 시험 R2) — 낱자 'ㅣ'·'|' 는 등기부 글자에 없어서 어디서든 지우고, _ ! 는 따로 떨어진 것만 */
      : l.replace(/[|ㅣ｜¦]/g, ' ').replace(/(^|\s)[_!]+(?=\s|$)/g, '$1'));
  /* 앱 재구성 화면 모양('3 가압류 [말소]' / '접수 2024년2월1일 제3333호ㆍ원인 …'): 목적 줄과 접수 줄을 한 줄로 합쳐요(12/28 형태별 시험 R5).
     '[말소]' 표시는 그 줄 내용 끝에 남겨 지워진 권리로 봐요 */
  for (let i = 0; i < L.length; i++) {
    const m = /^\s*(\d{1,3}(?:-\d{1,3})?)\s+((?:\d+(?:-\d+)?번)?[가-힣]{2,24})\s*(\[\s*말\s*소\s*\])?\s*$/.exec(L[i]);
    if (!m) continue;
    let j = i + 1; while (j < L.length && !L[j].trim()) j++;
    const n = j < L.length ? /^\s*접\s*수\s*:?\s*(\d{4}\s*년.*)$/.exec(L[j]) : null;
    if (!n) continue;
    L[i] = `${m[1]} ${m[2]} ${n[1].replace(/ㆍ\s*원\s*인/, ' ')}${m[3] ? ' ·[말소표시]' : ''}`; L[j] = '';
  }
  /* 줄 맨 앞 순위번호를 못 읽은 줄('!! 소유권보존 2015년…' · '일 소유권이전 …'): 앞뒤 번호가 딱 하나 비면(1 다음 3) 그 번호로 채워요.
     더 비거나 'N번…'(부기) 줄이면 채우지 않고 못 읽은 줄로 둬요 */
  const MIS = /^\s*(?:(?:[^\s\d]{1,3}|\d{1,3}[^\d\s-]\S{0,2})\s+)?((?:소유권보존|소유권이전|소유권일부이전|공유자전원지분|근저당권설정|전세권설정|가압류|압류|가처분|임의경매|강제경매|주택임차권|임차권설정|지상권설정)[가-힣]*)[.,·]?(\s+\d{4}\s*년.*)$/;
  let prevNo = 0;
  for (let i = 0; i < L.length; i++) {
    if (/【|\(\s*소\s*유\s*권\s*(?:에|이)/.test(L[i])) { prevNo = 0; continue; }
    const r0 = /^\s*(\d{1,3})(?:-\d{1,3})?\s+\S/.exec(L[i]);
    if (r0 && /\d{4}\s*년/.test(L[i])) { prevNo = +r0[1]; continue; }
    const q = MIS.exec(L[i]); if (!q) continue;
    let nx = 0, end = false;
    for (let j = i + 1; j < L.length && j <= i + 14; j++) { if (/【|\(\s*소\s*유\s*권\s*(?:에|이)|주\s*요\s*등\s*기\s*사\s*항|이\s*하\s*여\s*백/.test(L[j])) { end = true; break; } const r1 = /^\s*(\d{1,3})(?:-\d{1,3})?\s+\S.*\d{4}\s*년/.exec(L[j]); if (r1) { nx = +r1[1]; break; } }
    /* 다음 번호가 딱 하나 건너뛰었거나(1 다음 3), 구 끝의 마지막 줄이면(앞 줄 번호 다음) 그 번호 */
    if ((nx && nx === prevNo + 2) || (!nx && end && prevNo > 0)) { L[i] = `${prevNo + 1} ${q[1]}${q[2]}`; prevNo++; }
  }
  const RL = /^(\s*\d{1,3}(?:-\d{1,3})?\s+)([가-힣0-9()]+?)(\s+\d{4}\s*년.*)$/;
  for (let i = 0; i + 1 < L.length; i++) {
    const m = RL.exec(L[i]);
    if (!m) continue;
    /* 등기목적 칸이 여러 줄(인터넷등기소 PDF: '소유권이전 / 신탁', '소유권이전 / 2번신탁등기 / 말소')이면 다음 줄들 맨 앞 조각을 모아요.
       목적이 덜 끝났으면 목적에 잇고, 이미 끝났으면 그 줄 내용 끝에 붙여 'N번…등기말소'(같은 줄 안 말소)를 알아보게 해요 */
    let pur = m[2], frag = '';
    for (let j = i + 1; j < L.length && j <= i + 8 && !RL.test(L[j]); j++) {
      const n = /^\s*((?:\d{1,3}(?:-\d{1,3})?번)?[가-힣]{1,12})(?=\s|$)/.exec(L[j]);
      if (!n) continue;
      const tk = n[1], open = !PEND.test(pur) || (/^\d+(?:-\d+)?번/.test(pur) && !/(?:말소|회복|변경|이전|경정)$/.test(pur)), fr = frag && !PEND.test(frag);
      const isF = /^\d/.test(tk) ? /번/.test(tk) : (open && PEND.test(pur + tk)) || (fr && PEND.test(frag + tk)) || /^(?:신탁|말소|기말소|등기말소|설정등기말소|부이전|시변경|표시변경)$/.test(tk);
      if (!isF) continue;
      if (open && !frag && (PEND.test(pur + tk) || /^(?:말소|기말소|등기말소)$/.test(tk))) pur += tk; else frag += (frag && !fr ? ' ' : '') + tk;
      L[j] = L[j].slice(n[0].length);
    }
    /* 접수 날짜 칸 줄바꿈('2024년10월10' / '일') — 다음 줄 맨 앞(목적 조각 뒤)의 '일'을 붙여요 */
    let rest = m[3];
    const dm = /^(\s+\d{4}\s*년\s*\d{1,2}\s*월\s*\d{1,2})(?!\s*일)(?=\s|$)/.exec(rest), dn = i + 1 < L.length ? /^\s*일(?=\s|$)/.exec(L[i + 1]) : null;
    if (dm && dn) { rest = dm[1] + '일' + rest.slice(dm[1].length); L[i + 1] = L[i + 1].slice(dn[0].length); }
    L[i] = m[1] + pur + rest + (frag ? ' ·' + frag : '');   // '·' 를 앞에 둬 앞 글자(주소 번지 '110')와 이어져 줄 시작처럼 보이지 않게
  }
  return L.join('\n');
}
/** 맨 뒤 '주요 등기사항 요약'의 1. 소유지분현황 → { rows:[{ name, role, no, sole }] } (이름은 가린 모양 그대로 — 확인용으로만 씀) */
function sumOwners(tail) {
  const t = String(tail || ''), a = t.search(/소\s*유\s*지\s*분\s*현\s*황/); if (a < 0) return null;
  let b = t.slice(a).search(/2\s*\.\s*소\s*유\s*지\s*분\s*을|소\s*유\s*지\s*분\s*을\s*제\s*외/); const sec = b > 0 ? t.slice(a, a + b) : t.slice(a, a + 400);
  const rows = [], R = /(\S{1,30})\s*\(\s*(소\s*유\s*자|공\s*유\s*자)\s*\)/g; let m; const hits = [];
  while ((m = R.exec(sec))) hits.push({ i: m.index, end: R.lastIndex, name: m[1], role: m[2].replace(/\s+/g, '') });
  hits.forEach((h, k) => {
    const body = sec.slice(h.end, k + 1 < hits.length ? hits[k + 1].i : undefined), bt = body.replace(/지\s*분\s*\d{1,4}\s*분\s*의\s*\d{1,4}/g, ' ').replace(/[/,·]/g, ' ').trim(), no = /(?:^|\s)(\d{1,3}(?:-\d{1,3})?)\s*$/.exec(bt ? ' ' + bt : '');
    rows.push({ name: h.name.replace(/[“”"'*]+/g, '**').replace(/^[^가-힣A-Za-z(]+/, ''), role: h.role, no: no ? no[1] : '', sole: /단\s*독\s*소\s*유/.test(body) });
  });
  /* 2. 소유지분을 제외한 소유권에 관한 사항(갑구 압류·가처분 등) · 3. (근)저당권 및 전세권 등(을구) — 쪽이 빠졌는지 본문과 맞춰 보는 데 써요(12/28 ChatGPT QA P0-1).
     st: 'none' '기록사항 없음'이 적혀 있음 · 'items' 항목을 읽음 · 'unk' 글자는 있는데 줄을 나누지 못함(판독 불능) · 'blank' 빈칸(미수신일 수 있음) · '' 제목을 못 찾음 */
  const h2 = /소\s*유\s*지\s*분\s*을\s*제\s*외\s*한\s*소\s*유\s*권\s*에\s*관\s*한\s*사\s*항\s*(?:\(\s*갑\s*구\s*\))?/.exec(t);
  const h3 = /\(\s*근\s*\)\s*저\s*당\s*권\s*및\s*전\s*세\s*권\s*등\s*(?:\(\s*을\s*구\s*\))?/.exec(t);
  const part = (h, end) => {
    if (!h) return { st: '', items: [] };
    let x = t.slice(h.index + h[0].length, end != null && end > h.index ? end : undefined);
    x = x.replace(/등\s*기\s*사\s*항\s*전\s*부\s*증\s*명\s*서\s*원\s*본\s*발\s*급\s*일\s*시\s*:?\s*[\d/.\-\s:]+/g, ' ')
      .replace(/순\s*위\s*번\s*호|등\s*기\s*목\s*적|접\s*수\s*정\s*보|주\s*요\s*등\s*기\s*사\s*항|대\s*상\s*소\s*유\s*자|[|ㅣ｜]/g, ' ').replace(/(?:^|\s)3\s*\.\s*$/, ' ');
    /* 남은 글자 보기: 앱 화면 버튼 글자('PDF 다운로드' 등)·열람일시·쪽 번호·[참고사항] 이후·한 글자짜리 부스러기(『매)는 빼고, 숫자나 두 글자 이상 낱말이 남으면 '글자가 있음'.
       소유권·지분 이전 줄(본문 대조에서도 빼는 줄 — 집주인은 1. 소유지분현황으로 맞춰 봐요)은 날짜까지 바르게 읽혔으면 남은 글자로 치지 않아요 */
    const hasText = v => v.replace(/\[?\s*참\s*고\s*사\s*항\s*\]?[^]*$/, ' ')
      .replace(/(?:열\s*람|발\s*급)\s*일\s*시\s*:?\s*[\d년월일시분초/.:\s-]*|열\s*람\s*용|(?:^|\s)\d{1,2}\s*\/\s*\d{1,2}(?=\s|$)/g, ' ')
      .replace(/(?:^|\s)\d{1,3}(?:-\d{1,3})?\s*(?:\d+(?:-\d+)?번)?[가-힣]{0,12}?(?:소유권|지분)[가-힣]{0,10}\s+\d{4}\s*년\s*\d{1,2}\s*월\s*\d{1,2}\s*일(?:\s*제\s*[\d,]+\s*호)?/g, ' ')
      .replace(/-+\s*이\s*하\s*여\s*백\s*-+|이\s*하\s*여\s*백|\(\s*참\s*고\s*용\s*\)|PDF|다\s*운\s*로\s*드|공\s*유\s*하\s*기|인\s*쇄\s*하\s*기|[\[\]【】『』「」()\-–—:.,·*“”"'~_=+<>]/g, ' ')
      .split(/\s+/).some(w => /\d/.test(w) || /[가-힣A-Za-z]{2,}/.test(w));
    const NONE = /기\s*록\s*사\s*항\s*없\s*음/;
    /* '기록사항 없음'이 적혀 있으면 none — 다만 그 밖에 읽지 못한 글자가 같이 있으면 판독 불능(unk) */
    if (NONE.test(x) && !/금\s*[\d,]{5,}\s*원/.test(x)) return { st: hasText(x.replace(new RegExp(NONE.source, 'g'), ' ')) ? 'unk' : 'none', items: [] };
    const KW = '근저당권|저당권|전세권|임차권|지상권|지역권|질권|가압류|압류|가처분|경매개시결정|경매|가등기|예고등기|환매|신탁';
    const IT = new RegExp('(?:^|\\s)(\\d{1,3}(?:-\\d{1,3})?)\\s*((?:\\d+(?:-\\d+)?번)?[가-힣()]{0,12}?(?:' + KW + ')[가-힣]{0,8})', 'g');
    const its = []; let m;
    while ((m = IT.exec(x))) its.push({ i: m.index, no: m[1], purpose: m[2] });
    its.forEach((z, k) => { const b = x.slice(z.i, k + 1 < its.length ? its[k + 1].i : undefined), a = /금\s*([\d,]{5,})\s*원/.exec(b); z.amount = a ? jgWon(a[1]) : 0; z.amtBad = !a && /최\s*고\s*액|전\s*세\s*금|보\s*증\s*금|청\s*구\s*금\s*액|금\s*[\dOoIl,]{3,}/.test(b); delete z.i; });
    if (its.length) return { st: 'items', items: its };
    /* '기록사항 없음'이 적혀 있지 않은데 줄도 못 나눔: 글자가 남아 있으면 판독 불능(unk), 아무것도 없으면 빈칸(blank) — 둘 다 '항목 없음'의 근거로 쓰지 않아요(12/28 ChatGPT QA HOLD ①) */
    return { st: hasText(x) ? 'unk' : 'blank', items: [] };
  };
  return { rows: rows, gapEtc: part(h2, h3 ? h3.index : null), eul: part(h3, null) };
}
/** 가린 이름 비교: 'ok' 보이는 글자가 맞음 · 'diff' 보이는 글자가 다름 · 'unk' 사진 글자 인식이 이름을 깨뜨려 비교할 수 없음.
    '*'(가림)는 비교하지 않아요. 모양·순위가 같아도 보이는 글자가 다르면 같은 사람으로 보지 않아요(12/28 ChatGPT QA P0-2). */
function nameCmp(a, b) {
  const nz = v => String(v == null ? '' : v).replace(/\s+/g, '').replace(/[“”"'＊]+/g, '*').replace(/주식회사|\(주\)|유한회사/g, '');
  a = nz(a); b = nz(b);
  if (!a || !b || !/^[가-힣()*]+$/.test(a) || !/^[가-힣()*]+$/.test(b)) return 'unk';
  const A = Array.from(a), B = Array.from(b);
  if (!A.some(c => c !== '*') || !B.some(c => c !== '*')) return 'unk';
  /* 가린 쪽은 '*' 앞(앞 글자)·뒤(끝 글자)의 보이는 글자를 모두 맞춰 봐요 — 가*민 ↔ 가상인, 나*인 ↔ 나가민 은 끝 글자가 달라 불일치(12/28 ChatGPT QA HOLD ③).
     안 가린 쪽 글자 수가 가린 자리보다 모자라면(나** ↔ 나어 · 나*인 ↔ 나인) 가림 표시를 글자로 잘못 읽은 모양이라 '일치'로 치지 않고 비교 불능(12/28 #929).
     안 가린 쪽이 한 글자뿐이면(사람 이름은 두 글자 이상) 이름이 깨진 것이라 비교 불능 · 앞 글자(성)가 가려져 있으면 끝 글자만으로 같은 사람이라 하지 않아요(불능) */
  const ma = a.indexOf('*') >= 0, mb = b.indexOf('*') >= 0;
  if (!ma && !mb) return a === b ? 'ok' : 'diff';
  if ((!ma && A.length < 2) || (!mb && B.length < 2)) return 'unk';
  if (ma && mb && A.length === B.length) { for (let i = 0; i < A.length; i++) if (A[i] !== '*' && B[i] !== '*' && A[i] !== B[i]) return 'diff'; }
  const pre = X => { const i = X.indexOf('*'); return i < 0 ? X : X.slice(0, i); }, suf = X => { const i = X.lastIndexOf('*'); return i < 0 ? X : X.slice(i + 1); };
  const pa = pre(A), pb = pre(B), sa = suf(A), sb = suf(B), kp = Math.min(pa.length, pb.length), ks = Math.min(sa.length, sb.length);
  for (let i = 0; i < kp; i++) if (pa[i] !== pb[i]) return 'diff';
  for (let i = 1; i <= ks; i++) if (sa[sa.length - i] !== sb[sb.length - i]) return 'diff';
  if (!kp) return 'unk';
  if (ma !== mb) { const M = ma ? A : B, U = ma ? B : A, pm = ma ? pa : pb, sm = ma ? sa : sb, stars = M.length - pm.length - sm.length; if (U.length - pm.length - sm.length < (!sm.length && stars >= 2 ? 2 : 1)) return 'unk'; }
  return 'ok';
}
function parseText(text, o) {
  o = o || {};
  const rebuilt = REBUILT.test(String(text == null ? '' : text));
  /* 줄 경계는 '\u2028'(정규식 \s 에 들어감)로 남겨요 — 순위번호는 표의 줄 맨 앞에만 있어서, 앞 줄 끝 숫자(주소 '시험로 10'·'(2024카단1234)')를
     순위번호로 잡지 않게 해요(12/28 형태별 시험 R1) */
  let s = preLines(text).split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\u2028');
  let tail = '';
  const cut = s.search(/주\s*요\s*등\s*기\s*사\s*항\s*요\s*약/); if (cut > 0) { tail = s.slice(cut); s = s.slice(0, cut); }
  const asofM = /(?:열람|발급)\s*일시\s*:?\s*(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(s) || /(?:열람|발급)\s*일시\s*:?\s*(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(tail)
    || /(?:열람|발급)\s*일시\s*:?\s*(20\d\d)\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{1,2})/.exec(s + ' ' + tail);   // 재구성본 '원본발급일시: 2026/12/12'
  /* 12/19 대표 휴대폰 '등기부 모양을 찾지 못했어요': 한글 PDF로 인쇄한 등기부(글자 없는 그림)·사진은 기기 안 OCR 이 【 】 괄호를 「·[·( 등으로 읽어요.
     → 괄호를 못 찾으면 바로 뒤 '( 소유권에 관한 사항 )'·'( 소유권 이외의 권리에 관한 사항 )' 문구로 갑구·을구를 찾음(을구를 못 찾아 근저당이 갑구로 섞이는 것도 막음) */
  const fsec = (br, tail) => { const i = s.search(br); if (i >= 0) return i; const m = tail.exec(s); return m ? Math.max(0, m.index - 12) : -1; };
  let gi = fsec(/【\s*갑\s*구\s*】/, /소\s*유\s*권\s*에\s*관\s*한/);
  const ei = fsec(/【\s*을\s*구\s*】/, /소\s*유\s*권\s*이\s*외/);
  const ti = fsec(/【\s*표\s*제\s*부\s*】/, /(?:건\s*물\s*의\s*표\s*시|토\s*지\s*의\s*표\s*시|표\s*시\s*번\s*호)/);
  let gapNoTitle = false;
  if (gi < 0) { const m = /(?:^|\s)\d{1,3}\s+소\s*유\s*권\s*(?:보\s*존|이\s*전)/.exec(ei > 0 ? s.slice(0, ei) : s); if (m) { gi = Math.max(0, m.index - 1); gapNoTitle = true; } }   // 갑구 제목을 통째로 못 읽어도 첫 소유권 줄부터
  const sec = (a, b) => a < 0 ? '' : s.slice(a, b > a ? b : undefined);
  let gapDone = null;
  const DUP = '같은 번호 두 줄 내용이 달라요', markOf = new Map(), idOf = new Map();   // 줄 → 말소 표시·주민번호 앞자리(중복 줄 비교에만 쓰고 결과에는 넣지 않음)
  const unread = [], RL0 = /^\d{1,3}(?:-\d{1,3})?\s/;
  const rows = (part, name) => {
    const out = [], ms = [];
    let m; ROW.lastIndex = 0;
    while ((m = ROW.exec(part))) {
      const lead = m[0].length - m[0].replace(/^\s+/, '').length;
      ms.push({ i: m.index + lead, end: ROW.lastIndex, no: m[1], purpose: m[3].replace(/\s+/g, ''), at: `${m[4]}-${pad2(m[5])}-${pad2(m[6])}`, okDate: +m[5] >= 1 && +m[5] <= 12 && +m[6] >= 1 && +m[6] <= 31 });
    }
    /* 줄 단위 글자(PDF·사진)면 순위번호는 줄 맨 앞에만 있어요 → 줄 중간에서 잡힌 '번호+목적+날짜'(앞 줄 끝 주소 번지 등)는 줄 시작으로 보지 않아요.
       줄 중간 것을 버려 번호가 비면 아래 '번호 없음'·못 나눈 줄 확인이 판독 불가로 돌려요(틀린 단정 대신 멈춤) */
    const atLine = i => i === 0 || part[i - 1] === '\u2028';
    const nLine = ms.filter(x => atLine(x.i)).length;
    if (nLine >= 1 && part.split('\u2028').length >= 3) { for (let k = ms.length - 1; k >= 0; k--) if (!atLine(ms[k].i)) ms.splice(k, 1); }
    /* 줄 맨 앞 순위번호를 글자로 잘못 읽은 줄('2 소유권이전' → '일 소유권이전 2013년…'): 목적+날짜 모양인데 번호가 없으면 못 읽은 줄 */
    if (part.indexOf('\u2028') >= 0) part.split('\u2028').forEach(l => {
      const q = /^(?:([^\s\d]{1,3}|\d{1,3}[^\d\s-][^\s]{0,2})\s+)?((?:\d+(?:-\d+)?번)?(?:소유권보존|소유권이전|소유권일부이전|공유자전원지분|근저당권설정|근저당권변경|근저당권이전|전세권설정|가압류|압류|가처분|임의경매|강제경매|주택임차권|임차권설정|지상권설정|가등기)[가-힣]*)\s+\d{4}\s*년/.exec(l);
      if (q && !RL0.test(l)) unread.push({ sec: name, no: '?', purpose: q[2] + '(줄 번호 못 읽음)' });
    });
    /* 사진 글자 인식이 부기 번호의 '-'를 빠뜨림('4-1' → '41'): 번호가 건너뛰고 목적이 'N번…'으로 앞 줄을 가리키면 부기로 되돌림 */
    let topNo = 0;
    ms.forEach(x => {
      if (/^\d{2,3}$/.test(x.no) && +x.no > topNo + 1) { const a = x.no.slice(0, -1); if (+a >= 1 && +a <= topNo && x.purpose.indexOf(a + '번') === 0) x.no = a + '-' + x.no.slice(-1); }
      const b = +x.no.split('-')[0]; if (b > topNo) topNo = b;
    });
    /* 못 나눈 줄: 순위번호 + 권리 이름이 보이는데 ROW 로 나뉜 줄 시작이 아닌 곳 */
    const starts = ms.map(x => x.i);
    let c; CAND.lastIndex = 0;
    while ((c = CAND.exec(part))) {
      const at = c.index + (c[0].length - c[0].replace(/^\s+/, '').length);
      if (/^\s*[년월일호]/.test(part.slice(at + c[1].length, at + c[1].length + 2))) continue;
      if (starts.some(i => Math.abs(i - at) <= 1)) continue;
      if (ms.some(x => at > x.i && at < x.end)) continue;               // 이미 나눈 줄의 목적 칸 안
      unread.push({ sec: name, no: c[1], purpose: c[2] });
    }
    /* 첫 줄 앞에 권리 글자가 남아 있으면(줄 번호·날짜를 못 읽어 통째로 빠진 줄) 판독 불가 */
    const pre = part.slice(0, ms.length ? ms[0].i : part.length).replace(/【[^】]{0,12}】|\(\s*소\s*유\s*권[^)]{0,30}\)|순\s*위\s*번\s*호|등\s*기\s*목\s*적|접\s*수|등\s*기\s*원\s*인|권\s*리\s*자\s*및\s*기\s*타\s*사\s*항|[갑을]\s*구|소유권에\s*관한\s*사항|소유권\s*이외의\s*권리에\s*관한\s*사항/g, ' ');
    if (ms.length && /(채권최고액|전세금|보증금|청구금액|근저당|저당권|전세권|임차권|지상권|지역권|압류|가처분|경매|신탁|소유권|소유자|공유자)/.test(pre)) unread.push({ sec: name, no: '첫', purpose: '앞부분' });
    ms.forEach((x, k) => {
      const raw = part.slice(x.end, k + 1 < ms.length ? ms[k + 1].i : undefined), body = stripId(raw);
      const am = /(?:채권최고액|전세금|임차보증금|보증금|청구금액)\s*금?\s*([\d,OoIl]+)\s*원?/.exec(body);
      let amount = '', amtBad = false;
      if (am) { if (/^\d{1,3}(?:,\d{3})*$|^\d{4,}$/.test(am[1]) && /원/.test(body.slice(am.index, am.index + am[0].length + 2))) amount = am[1]; else amtBad = true; }
      else if (/채권최고액|전세금|임차보증금/.test(body)) amtBad = true;
      if ((body.match(/채권최고액|전세금|임차보증금|청구금액/g) || []).length >= 2) unread.push({ sec: name, no: x.no, purpose: '다음 줄과 붙어 읽힘' });   // 두 줄이 한 줄로 붙음(다음 줄 번호를 못 읽음)
      const h = HOLDER.exec(body.replace(/권\s*리\s*자\s*및\s*기\s*타\s*사\s*항/g, ' '));   // 화면을 넘기며 다시 찍힌 표 머리글('권리자 및 기타사항')을 권리자 이름으로 읽지 않음
      const cause = /(임의경매로\s*인한\s*매각|강제경매로\s*인한\s*매각|협의분할에\s*의한\s*상속|신탁재산의\s*귀속|매매|증여|상속|신탁|공매|판결|교환|재산분할|설정계약|해지|해제|가압류결정|압류|임차권등기명령|경매개시결정)/.exec(body);
      /* 공동 소유(지분): '공유자 지분 2분의 1 홍길동 …' 또는 '공유자 홍길동 지분 2분의 1' */
      const owners = []; let sm; SHARE.lastIndex = 0;
      while ((sm = SHARE.exec(body))) {
        const aft = /^\s*(?:공유자\s*)?(?:제\s*[\d,]+\s*호\s*)?(?:(?:매매|증여|상속|교환|판결|공매|재산분할|협의분할에\s*의한\s*상속)\s+)?((?:주식회사\s*)?[가-힣]{2,12}(?:주식회사)?)/.exec(body.slice(SHARE.lastIndex)), bef = /(?:공유자|소유자)\s+([가-힣]{2,12})\s*$/.exec(body.slice(Math.max(0, sm.index - 24), sm.index));
        const nm = aft && !/^(?:공유자|소유자|지분|주소|서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주)/.test(aft[1]) ? aft[1] : bef ? bef[1] : '';
        owners.push({ name: nm, num: +sm[2], den: +sm[1] });
      }
      const cut2 = []; let em; const EMB = /(\d+(?:-\d+)?)번\s*[가-힣]{0,20}?등기\s*말소(?!\s*회복)/g;
      while ((em = EMB.exec(body))) cut2.push(em[1]);
      const pur = x.purpose.replace(/^(\d+(?:-\d+)?번)([가-힣]{2,4})(지분)/, (q0, a, b, d) => a + jgMaskName(b) + d);   // '2번홍길동지분전부이전' → 이름 가림
      out.push({ no: x.no, purpose: pur, at: x.okDate ? x.at : '', cause: cause && !/소유권보존/.test(x.purpose) ? cause[1].replace(/\s+/g, ' ') : '', amount: amount, amtBad: amtBad, holder: h ? h[2].trim().replace(/[*“”"]+/g, '**') : '', role: h ? h[1] : '', owners: owners, cut: cut2, mark: /\[말소표시\]/.test(raw),
        trust: !/귀속/.test(body) && (/신탁원부/.test(body) || /수탁자/.test(body) || (cause && cause[1] === '신탁' && !/소유권보존/.test(x.purpose))), cancelled: false });
      const idm = raw.match(/\d{6}(?=\s*-\s*[\d*])/g); if (idm) idOf.set(out[out.length - 1], idm.join());   // 보존 등기는 신탁 원인이 없어요(사진에서 못 읽은 다음 줄 '신탁' 글자가 붙어도 신탁으로 보지 않음)
    });
    /* 순위번호 차례로 놓기(최신 줄이 위인 역순 캡처) · 화면을 스크롤해 겹쳐 찍은 같은 줄은 한 번만 세기(12/28 형태별 시험 R5).
       같은 번호인데 목적·날짜가 다르면 어느 쪽이 맞는지 모르니 판독 불가 */
    const key = y => { const p = y.no.split('-'); return +p[0] * 1000 + (+p[1] || 0); };
    out.forEach((y, k) => { y.ord = k; markOf.set(y, y.mark); });
    out.sort((p1, p2) => key(p1) - key(p2) || p1.ord - p2.ord);
    const same1 = (p, q) => !p || !q || p === q;
    const ownSig = y => JSON.stringify((y.owners || []).map(w => [w.name, w.num, w.den]));
    const cutSig = y => JSON.stringify((y.cut || []).slice().sort());
    const nOwn = y => (y.owners || []).length, soleRow = y => y.role === '소유자' && !!y.holder && !nOwn(y);   // 한 줄은 단독 소유자, 다른 줄은 지분 → 다른 내용
    const clash = (y, x) => y.purpose !== x.purpose || !same1(y.at, x.at) || !same1(y.cause, x.cause) || !same1(y.holder, x.holder) || !same1(y.role, x.role) || !same1(idOf.get(y), idOf.get(x))
      || !same1(y.amount ? String(jgWon(y.amount)) : '', x.amount ? String(jgWon(x.amount)) : '') || (nOwn(y) && nOwn(x) && ownSig(y) !== ownSig(x)) || (soleRow(y) && nOwn(x) > 0) || (soleRow(x) && nOwn(y) > 0)
      || cutSig(y) !== cutSig(x) || !!markOf.get(y) !== !!markOf.get(x);
    /* 화면 캡처를 겹쳐 찍으면 을구 제목 뒤에 갑구 줄이 다시 나와요 → 갑구에 똑같은 줄이 있으면 빼요 */
    if (name === 'eul' && gapDone) for (let k = out.length - 1; k >= 0; k--) {
      const x = out[k]; if (!/^(?:\d+(?:-\d+)?번)?[가-힣]*?(?:소유권|가압류|압류|가처분|경매|가등기|신탁|공유자|지분|등기명의인)/.test(x.purpose) || /근저당|저당권|전세권|임차권|지상권|지역권|질권/.test(x.purpose)) continue;
      const y = gapDone.find(v => v.no === x.no);
      if (y && y.purpose === x.purpose && !clash(y, x)) { out.splice(k, 1); continue; }   // 갑구에 없는 줄은 그대로 둬요(섞여 읽힌 압류도 위험 신호로 남김)
      /* 을구 제목 뒤에 다시 나온 갑구 줄이 갑구와 다르거나(같은 번호 · 다른 소유자) 갑구에 없는 소유권 줄이면 버리지 않고 갑구 판독 불가로 알려요(#929) */
      /* 이미 넘어간 옛 소유자 줄(뒤에 소유권 전부 이전이 또 있음)에서 이름 글자만 다르게 읽힘 → 지금 집주인과 무관하니 어느 이름도 쓰지 않고(빈칸) 넘어가요 */
      const FO = /^소유권(?:보존|이전)$/, past = y && FO.test(y.purpose) && gapDone.some(v => FO.test(v.purpose) && !v.cancelled && !v.clash && /^\d+$/.test(v.no) && +v.no > +y.no);
      if (past && y.purpose === x.purpose && !clash(Object.assign({}, y, { holder: '' }), Object.assign({}, x, { holder: '' })) && !!markOf.get(y) === !!markOf.get(x) && !nOwn(y) && !nOwn(x)) { y.holder = ''; out.splice(k, 1); continue; }
      if (y && (y.purpose === x.purpose || /소유권|지분/.test(x.purpose))) { unread.push({ sec: 'gap', no: x.no, purpose: DUP }); y.clash = 1; if (/소유권|지분|등기명의인/.test(x.purpose)) out.splice(k, 1); }
      else if (/소유권|지분/.test(x.purpose)) unread.push({ sec: 'gap', no: x.no, purpose: '을구 뒤에서 읽힘' });
    }
    /* 겹쳐 찍은 같은 줄은 읽힌 내용이 모두 같을 때만 한 줄로 합쳐요(목적·날짜·원인·권리자·지분·금액·말소 표시).
       화면 끝에 걸려 한쪽 줄에서 못 읽은 칸(빈칸)은 다른 쪽에서 채우지만, 같은 번호인데 양쪽 모두 읽힌 칸이 하나라도 다르면
       (한가상 ↔ 김가상 · 소유자 ↔ 공유자 · 채권자 · 금액 · 말소 표시) 어느 쪽이 맞는지 모르니 충돌 → 판독 불가, 그 번호 줄은 집주인·권리 근거로 단정하지 않아요(12/28 ChatGPT QA HOLD #929 ①②) */
    const seenNo = {};
    for (let k = 0; k < out.length; k++) {
      const x = out[k], y = seenNo[x.no]; delete x.ord;
      if (!y) { seenNo[x.no] = x; continue; }
      if (y.clash || clash(y, x)) { if (!y.clash) unread.push({ sec: name, no: x.no, purpose: DUP }); y.clash = 1; x.clash = 1; continue; }
      if (!y.at) y.at = x.at;
      if (!y.amount && x.amount) { y.amount = x.amount; y.amtBad = x.amtBad; } else if (y.amtBad && x.amount && !x.amtBad) y.amtBad = false;
      if (!y.holder && x.holder) { y.holder = x.holder; y.role = x.role; }
      if (!(y.owners || []).length && (x.owners || []).length) y.owners = x.owners;
      if (!y.cause) y.cause = x.cause;
      if (!(y.cut || []).length) y.cut = x.cut || [];
      if (x.trust) y.trust = true;
      out.splice(k--, 1);
    }
    /* 순서대로: 'N번…말소' → 그 순위(N, N-1…)를 지움 · 'N번…회복'(말소회복) → 지웠던 N번을 다시 살림 · 줄 안의 'N번…등기말소'(신탁재산의 귀속 등)도 지움 */
    const hit = (y, n) => y.no === n || (n.indexOf('-') < 0 && y.no.split('-')[0] === n);
    const isAct = y => /^\d+(?:-\d+)?번/.test(y.purpose) && /(말소|회복)/.test(y.purpose);
    const dead = {};   // 말소 기록이 가리키는 순위번호(그 줄을 못 읽었어도 지워진 권리라는 건 확실)
    out.forEach(x => {
      const c1 = /^(\d+(?:-\d+)?)번.*?(말소회복|회복|말소)/.exec(x.purpose);
      if (c1 && c1[2] === '말소') dead[c1[1]] = 1; else if (c1) delete dead[c1[1]];
      (x.cut || []).forEach(n => { dead[n] = 1; });
      if (c1 && c1[2] === '말소') { out.forEach(y => { if (y !== x && hit(y, c1[1]) && !isAct(y)) y.cancelled = true; }); x.cancelled = true; x.rec = 1; }
      else if (c1) { out.forEach(y => { if (y !== x && hit(y, c1[1]) && !isAct(y)) y.cancelled = false; }); x.cancelled = true; x.rec = 1; x.restore = c1[1]; }
      (x.cut || []).forEach(n => out.forEach(y => { if (y !== x && hit(y, n) && !isAct(y)) y.cancelled = true; }));
    });
    out.forEach(x => { if (x.mark) { x.cancelled = true; dead[x.no] = 1; } delete x.mark; });   // 앱 재구성 화면의 '[말소]' 표시
    /* 부기(N-1) 변경·이전·경정: 원래 줄을 바꾸는 기록 — 채권최고액이 바뀌면 원래 줄 금액을 바꾸고, 새 권리로 세지 않음 */
    out.forEach(x => {
      if (!/-/.test(x.no) || !/(변경|이전|경정)/.test(x.purpose) || /소유권이전/.test(x.purpose) && !/^\d+(?:-\d+)?번/.test(x.purpose)) return;
      const base = out.find(y => y.no === x.no.split('-')[0]);
      if (base && x.amount && /변경/.test(x.purpose)) { base.amount = x.amount; base.amtBad = false; }
      x.sub = 1; if (x.amount) x.cancelled = true;
    });
    out.dead = dead;
    return out;
  };
  const gapPart = sec(gi, ei > gi ? ei : -1), eulPart = sec(ei, -1);
  const gap = rows(gapPart, 'gap'); gapDone = gap; const eul = rows(eulPart, 'eul');
  /* ---------- 판독 상태(빠진 칸이 있으면 '안전'으로 보이지 않게) ---------- */
  const miss = [], add = (k, t) => { if (!miss.some(z => z.k === k && z.t === t)) miss.push({ k: k, t: t || QMISS[k] }); };
  const ns = (tail + ' ' + s).replace(/\s+/g, '');
  const eulNone = /을구\)?[^가-힣0-9]{0,6}기록사항없음/.test(ns) || /소유권이외의권리에관한사항\)?[^가-힣0-9]{0,6}기록사항없음/.test(ns);
  /* 쪽 번호(1/2 · 2/2)가 처음부터 끝까지 다 보이면 마지막 쪽까지 읽은 것으로 봐요 */
  const pgAll = (() => { const P = /(?:^|\s)(\d{1,2})\s*\/\s*(\d{1,2})(?=\s|$)/g, got = {}; let q, tot = 0; while ((q = P.exec(s))) { const a = +q[1], b = +q[2]; if (a >= 1 && b >= 2 && a <= b) { got[b] = got[b] || {}; got[b][a] = 1; tot = Math.max(tot, b); } } if (!tot) return false; for (let i = 1; i <= tot; i++) if (!got[tot][i]) return false; return true; })();
  /* 표제부 제목이 없는 앱 화면(사진 판독 + 쪽 번호가 처음부터 끝까지 다 보임 = 빠진 쪽 없음): 증명서 머리글 + 갑구 앞 주소(시·구·동)가 있으면 어떤 집인지는 읽은 것으로 봐요 */
  const titleAlt = ti < 0 && !!o.ocr && pgAll && /등\s*기\s*사\s*항\s*(?:전\s*부|일\s*부)\s*증\s*명\s*서/.test(s) && /[가-힣]+(?:특별시|광역시|특별자치시|도)\s*[가-힣]+(?:구|군|시)\s*[가-힣0-9]+(?:동|읍|면|리|로|길)/.test(gi > 0 ? s.slice(0, gi) : '');
  if (ti < 0 && !titleAlt) add('title');
  if (gi < 0) add('gap');
  else if (!gap.length) add('gapRows');
  if (ei < 0) { if (!eulNone) add('eul'); }
  else if (!eul.length && !/기록사항없음/.test(eulPart.replace(/\s+/g, ''))) add('eulRows');
  /* '말소사항 포함' 등기부는 순위번호(본번)가 1부터 빠짐없이 이어져요 → 빠진 번호 = 못 읽은 줄 */
  /* 말소 기록 줄(N번…말소)이 보이면 말소사항 포함본이에요(현재 유효사항만 뗀 등기부에는 말소 줄이 없어요) — 사진에서 '말소사항 포함' 글자를 못 읽어도 번호 이어짐을 봐요.
     못 읽은 번호라도 말소 기록이 가리키는 번호(이미 지워진 권리)는 '못 읽음'으로 치지 않아요 */
  const hasRec = a => a.some(x => x.rec && !x.restore);
  const seq = /말\s*소\s*사\s*항\s*포\s*함/.test(s) || hasRec(gap) || hasRec(eul);   // 순위번호 이어짐을 확인했는지(쪽 번호 오독을 너그럽게 볼 때 조건)
  if (seq) [['gap', gap], ['eul', eul]].forEach(([nm, a]) => { const ns0 = a.map(x => +x.no.split('-')[0]).filter(n => n > 0); if (!ns0.length) return; const mx = Math.max.apply(null, ns0); for (let i = 1; i <= mx; i++) if (ns0.indexOf(i) < 0 && !(a.dead || {})[String(i)]) unread.push({ sec: nm, no: String(i), purpose: '번호 없음' }); });
  unread.forEach(u => add('rows', `${u.sec === 'eul' ? '을구' : '갑구'} ${u.no}번 줄(${u.purpose === DUP ? DUP : u.purpose.replace(/^\d+(?:-\d+)?번/, '').slice(0, 12)})`));
  gap.concat(eul).forEach(x => { if (!x.at && !x.rec) add('rows', `${x.no}번 줄 날짜`); });
  eul.forEach(x => { if (x.cancelled || x.sub) return; const t = jgTypeOf(x.purpose); if ((t === 'mortgage' || t === 'lease') && (!x.amount || x.amtBad)) add('amt', `을구 ${x.no}번 ${t === 'lease' ? '임차보증금' : /전세권/.test(x.purpose) ? '전세금' : '채권최고액'}`); });
  if (!/이\s*하\s*여\s*백/.test(s + ' ' + tail) && !tail && !pgAll) add('end');
  const pm = []; let pq; const PG = /(?:^|\s)(\d{1,2})\s*\/\s*(\d{1,2})(?=\s|$)/g; while ((pq = PG.exec(s + ' ' + tail))) { if (/지분\s*$/.test((s + ' ' + tail).slice(Math.max(0, pq.index - 6), pq.index + 1))) continue; const a = +pq[1], b = +pq[2]; if (a >= 1 && b >= 2 && a <= b) pm.push([a, b]); }
  if (pm.length >= 1) { const tot = Math.max.apply(null, pm.map(p => p[1])), seen = {}; pm.filter(p => p[1] === tot).forEach(p => { seen[p[0]] = 1; }); const lost = []; for (let i = 1; i <= tot; i++) if (!seen[i]) lost.push(i);
    if (lost.length && lost.length < tot) {
      /* 사진 판독에서 그 쪽이 실제로 들어왔다는 흔적: 쪽 바닥 '원본발급일시 … 11:15:24 177'(= 1/7 의 '/'를 7·1·0 으로 잘못 읽음).
         흔적이 있는 쪽만 '오독'으로 볼 수 있고, 흔적이 없는 쪽(1/3·3/3 만 있고 2쪽 표시가 아예 없음)은 진짜로 빠진 쪽이에요(12/28 ChatGPT QA HOLD) */
      const all = s + ' ' + tail, mis = o.ocr ? lost.filter(i => new RegExp('\\d{1,2}:\\d{2}(?::\\d{2})?\\s+' + i + '[017lI|]' + tot + '(?=\\s|$)').test(all)) : [];
      miss.push({ k: 'page', t: `${lost.join('·')}쪽(전체 ${tot}쪽 중)`, lost: lost, mis: mis });
    } }
  if ((o.weak || []).length) add('ocr', `${o.weak.join('·')}쪽 글자가 흐려요`);
  const gapA = gap.slice(), eulA = eul.slice();   // 배열에 붙인 dead 표시는 밖으로 내보내지 않음
  return { ok: gi >= 0 && (gap.length > 0), asof: asofM ? `${asofM[1]}-${pad2(asofM[2])}-${pad2(asofM[3])}` : '', gap: gapA, eul: eulA, rebuilt: rebuilt, sumOwn: sumOwners(tail),
    q: { ok: !miss.length, miss: miss, eulNone: eulNone, ocr: !!o.ocr, seq: seq } };
}
/** 내가 올린 등기부(parseText 결과) → 진단용 요약. jgParseReg(서버와 같은 계산) 위에 화면 전용 판독 결과를 더해요:
    owners 공동 소유자(이름 가림·지분) · co 공동 소유 · other 그 밖의 권리(지상권 등) · amtMiss 금액을 못 읽은 근저당·전세권 수 · q 판독 상태 · unsure(일부를 못 읽음 → 안전·0원·자동 입력 금지).
    서버 열람 결과처럼 q 가 없는 모양은 jgParseReg 와 같아요. */
function regSum(reg) {
  reg = reg && typeof reg === 'object' ? reg : {};
  const keep = a => (Array.isArray(a) ? a : []).filter(x => x && typeof x === 'object' && !x.sub && !x.rec);
  const G0 = keep(reg.gap), E0 = keep(reg.eul);
  const sum = jgParseReg({ asof: reg.asof, gap: G0, eul: E0 });
  const liveG = G0.filter(x => !x.cancelled), liveE = E0.filter(x => !x.cancelled);
  if (liveG.some(x => x.trust)) sum.flags.trust = true;
  /* 지금 집주인 = 마지막으로 살아 있는 '소유권 전부' 이전(보존·소유권이전·공유자전원지분전부이전) 줄. 그보다 앞선 지분 기록은 이미 넘어간 것이라 보지 않아요
     (12/28 대표: '공유자전원지분전부이전 … 매매'를 못 알아보고 앞 줄의 공유 법인을 지금 집주인으로 보여 줌) */
  const FULL = /소유권보존|소유권이전|공유자전원지분(?:전부)?이전/;
  const own = liveG.filter(x => FULL.test(x.purpose) && !/가등기/.test(x.purpose) && !/^\d+(?:-\d+)?번/.test(x.purpose));
  const last = own[own.length - 1], lastNo = last ? +last.no.split('-')[0] : 0;
  const shareRows = liveG.filter(x => /지분|소유권일부이전/.test(x.purpose) && !FULL.test(x.purpose.replace('소유권일부이전', '')) && !x.sub && !x.rec && +x.no.split('-')[0] > lastNo);
  const grp = last ? own.filter(x => x.no === last.no) : [];
  if (last) { sum.owner = jgMaskName(last.holder); sum.ownerAt = jgOkDate(last.at) ? String(last.at) : ''; }
  /* 지분 장부: 마지막 소유권 전부 줄의 소유자(들)에서 시작해, 그 뒤 지분 이전(소유권일부이전 · N번 OOO 지분전부/일부이전)을 차례로 옮겨요
     (12/28 형태별 시험 R3: 지분전부이전으로 혼자 남았는데 공동 소유로 표시 · R4: 소유권일부이전으로 공유가 됐는데 단독으로 표시) */
  const fr = (n, d) => ({ n: n, d: d }), fadd = (a, b) => fr(a.n * b.d + b.n * a.d, a.d * b.d), fsub = (a, b) => fr(a.n * b.d - b.n * a.d, a.d * b.d), fz = a => Math.abs(a.n / a.d) < 1e-9;
  let book = null, bookOk = true, bookAt = '';
  if (last) {
    const ws = []; grp.forEach(x => (x.owners || []).forEach(w => ws.push(w)));
    if (ws.length) book = ws.map(w => ({ raw: w.name, f: fr(w.num, w.den) }));
    else if (last.role !== '공유자' && last.holder) book = [{ raw: last.holder, f: fr(1, 1) }];
  }
  const findW = nm => (book || []).filter(w => w.raw && nameCmp(w.raw, nm) === 'ok');
  shareRows.forEach(x => {
    if (!book) { bookOk = false; return; }
    const tg = (x.owners || []).filter(w => w.den > 0);
    const sm = /^(\d+(?:-\d+)?)번(.+?)지분(전부|일부)?이전/.exec(x.purpose);
    let src = null;
    if (sm) { const c = findW(sm[2]); if (c.length === 1) src = c[0]; }
    else if (/소유권일부이전/.test(x.purpose) && book.length === 1) src = book[0];
    if (!src || !tg.length || tg.some(w => !w.name)) { bookOk = false; return; }
    const moved = tg.reduce((v, w) => fadd(v, fr(w.num, w.den)), fr(0, 1));
    if (sm && sm[3] !== '일부' && Math.abs(moved.n / moved.d - src.f.n / src.f.d) > 1e-9) { bookOk = false; return; }
    src.f = fsub(src.f, moved);
    if (src.f.n / src.f.d < -1e-9) { bookOk = false; return; }
    tg.forEach(w => { const c = findW(w.name); if (c.length === 1) c[0].f = fadd(c[0].f, fr(w.num, w.den)); else book.push({ raw: w.name, f: fr(w.num, w.den) }); });
    book = book.filter(w => !fz(w.f)); bookAt = jgOkDate(x.at) ? String(x.at) : '';
  });
  const red = f => { const g = (a, b) => b ? g(b, a % b) : a, k = g(Math.abs(f.n), Math.abs(f.d)) || 1; return { num: f.n / k, den: f.d / k }; };
  const owners = [], raws = [];   // raws: 가리기 전 이름(요약과 비교할 때만 쓰고 결과에는 넣지 않음)
  if (book && bookOk && (book.length >= 2 || shareRows.length)) book.forEach(w => { const r = red(w.f); raws.push(w.raw); owners.push({ name: jgMaskName(w.raw), num: r.num, den: r.den }); });
  else grp.forEach(x => (x.owners || []).forEach(w => { raws.push(w.name); owners.push({ name: jgMaskName(w.name), num: w.num, den: w.den }); }));
  const soleNow = book && bookOk && shareRows.length && book.length === 1;
  sum.co = !soleNow && (owners.length >= 2 || grp.some(x => x.role === '공유자') || shareRows.length > 0);
  if (soleNow) { sum.owner = jgMaskName(book[0].raw); sum.ownerAt = bookAt || sum.ownerAt; }
  sum.owners = sum.co ? owners : [];
  const extra = [];
  if (sum.co) {
    if (owners.length) sum.owner = owners.map(w => `${w.name || '이름 확인 필요'}(지분 ${w.den}분의 ${w.num})`).join(' · ');
    const tot = owners.reduce((v, w) => v + (w.den > 0 ? w.num / w.den : 0), 0);
    if ((shareRows.length && !bookOk) || !owners.length || Math.abs(tot - 1) > 0.001) extra.push({ k: 'share', t: QMISS.share + (shareRows.length ? '(지분이 따로 옮겨진 기록이 있어요)' : '') });
  } else if (shareRows.length && !soleNow) extra.push({ k: 'share', t: QMISS.share + '(지분이 따로 옮겨진 기록이 있어요)' });
  /* 맨 뒤 '주요 등기사항 요약'(소유지분현황)과 맞춰 보기: 순위번호·단독/공동이 다르면 집주인을 단정하지 않고 '확인 필요' */
  const SR = reg.sumOwn || null, SO = SR && SR.rows && SR.rows.length ? SR.rows : null;
  sum.ownerCheck = ''; sum.nameCheck = '';
  if (SO && last) {
    const soleS = SO.length === 1 && (SO[0].sole || SO[0].role === '소유자'), noOk = SO.every(r => !r.no || +r.no.split('-')[0] === lastNo || shareRows.some(x => x.no === r.no));
    /* 이름: 보이는 글자(가린 * 빼고)가 다르면 '불일치' — 모양·순위가 같아도 같은 사람으로 보지 않아요(12/28 ChatGPT QA P0-2: 나** ↔ 김**, 가상인 ↔ 김가상) */
    /* 재구성본은 이름을 모두 가려서 찍어요 → 본문 이름에 가림 표시가 없으면 글자 인식이 '*'를 글자로 읽은 것이라, 앞 글자가 같아도 '일치'가 아니라 비교 불능(#929) */
    const cmp = (body, sm) => { const c = nameCmp(body, sm); return c === 'ok' && reg.rebuilt && /\*/.test(sm) && !/\*/.test(body) ? 'unk' : c; };
    const best = r => { const c = soleS ? [cmp(soleNow ? book[0].raw : last.holder, r.name)] : raws.map(w => cmp(w, r.name)).concat(grp.map(x => cmp(x.holder, r.name))); return c.indexOf('ok') >= 0 ? 'ok' : c.indexOf('unk') >= 0 || !c.length ? 'unk' : 'diff'; };
    const nc = SO.map(best); sum.nameCheck = nc.indexOf('diff') >= 0 || (sum.co && raws.some(w => w && SO.every(r => nameCmp(w, r.name) === 'diff'))) ? 'diff' : nc.indexOf('unk') >= 0 ? 'unk' : 'ok';
    if (soleS === !sum.co && noOk && sum.nameCheck !== 'diff') {
      sum.ownerCheck = 'ok';
      /* 사진 글자 인식이 이름을 깨뜨려 비교할 수 없을 때만 요약 쪽 이름을 쓰고 '요약 기준'이라고 적어요 */
      if (soleS && sum.nameCheck === 'unk' && /[가-힣]/.test(SO[0].name) && !(/^[가-힣]+\*/.test(last.holder) && !/\*/.test(SO[0].name))) { sum.owner = jgMaskName(SO[0].name); sum.ownerBy = 'sum'; }
      else if (soleS && /\*/.test(SO[0].name) && /^[가-힣*]+$/.test(SO[0].name)) sum.owner = jgMaskName(SO[0].name);   // 같은 사람이면 가린 모양은 요약 쪽 그대로
      /* 공동 소유: 비교 불능인 사람만 짝이 하나로 정해질 때 요약 쪽 가린 이름으로 바꾸고 '요약 기준'으로 적어요 */
      if (sum.co && sum.nameCheck === 'unk') {
        SO.forEach((r, i) => { const c = raws.map((w, k) => cmp(w, r.name) !== 'diff' ? k : -1).filter(k => k >= 0); if (nc[i] === 'unk' && c.length === 1 && /^[가-힣]+\*/.test(r.name)) { owners[c[0]].name = jgMaskName(r.name); sum.ownerBy = 'sum'; } });
        if (sum.ownerBy === 'sum') sum.owner = owners.map(w => `${w.name || '이름 확인 필요'}(지분 ${w.den}분의 ${w.num})`).join(' · ');
      }
    } else {
      sum.ownerCheck = 'diff'; extra.push({ k: 'owner', t: QMISS.owner + (sum.nameCheck === 'diff' ? ' — 갑구와 맨 뒤 요약의 이름이 서로 달라요' : ' — 갑구와 맨 뒤 요약이 서로 달라요') });   // 판독 불가로 돌리고, 집주인 칸에도 단정하지 않는다고 적어요
      sum.ownerDiff = true;
    }
  }
  sum.other = liveG.concat(liveE).filter(x => jgTypeOf(x.purpose) === 'other' && !/(등기명의인표시|경정|변경|소유권보존|지분)/.test(x.purpose)).map(x => ({ no: x.no, purpose: x.purpose, at: x.at }));
  sum.amtMiss = liveE.filter(x => { const t = jgTypeOf(x.purpose); return (t === 'mortgage' || t === 'lease') && (!x.amount || x.amtBad); }).length;
  /* 맨 뒤 요약의 갑구 기타 권리(압류·가처분 등)·을구 권리(근저당·전세권 등)를 본문과 맞춰 보기(12/28 ChatGPT QA P0-1).
     요약에 있는데 본문에 없으면 쪽(줄)이 빠진 것 → 판독 불가 · 금액이 다르면 금액 확인 못 함 · 본문에 살아 있는데 요약에 없어도 판독 불가 */
  const isMain = x => !x.sub && !x.rec && !/^\d+(?:-\d+)?번/.test(x.purpose);
  const bodyE = liveE.filter(isMain), bodyG = liveG.filter(x => isMain(x) && !(FULL.test(x.purpose) && !/가등기/.test(x.purpose)) && !/(지분|소유권일부이전|등기명의인표시|경정|변경)/.test(x.purpose));
  const same = (y, z) => y.no === z.no || (z.no.indexOf('-') < 0 && y.no.split('-')[0] === z.no);
  /* 요약 칸 상태: items(줄을 읽음) · none('기록사항 없음' 명시) · blank(빈칸 — 미수신일 수 있어 '없음'의 근거로 안 씀) · unk(글자는 있는데 못 읽음 → 판독 불가).
     요약 줄 ↔ 본문 줄은 순번 + 권리 종류 + 금액(요약에 금액이 적혀 있으면 양쪽 모두 읽혀야 함)이 모두 맞아야 일치 — 하나라도 다르거나 못 읽으면 보류(12/28 ChatGPT QA HOLD ②).
     말소 여부: 요약은 살아 있는 권리만 적으므로, 본문에서 말소된 줄은 살아 있는 줄(B)에 없어 '본문에서 찾지 못함'으로 걸려요 */
  [['eul', SR && SR.eul, bodyE, '을구'], ['gap', SR && SR.gapEtc, bodyG, '갑구']].forEach(([k, P, B, nm]) => {
    if (!P || !P.st) return;
    if (P.st === 'unk') { extra.push({ k: k + 'Rows', t: `맨 뒤 요약의 ${nm} 칸(글자는 보이는데 읽지 못했어요)` }); return; }
    P.items.forEach(z => {
      const ys = B.filter(v => same(v, z));
      if (!ys.length) { extra.push({ k: k + 'Rows', t: `${nm} ${z.no}번 줄(맨 뒤 요약에는 있는데 본문에서 찾지 못했어요 — 빠진 쪽이 있을 수 있어요)` }); return; }
      const y = ys[0];
      if (ys.length > 1 || jgTypeOf(y.purpose) !== jgTypeOf(z.purpose)) { extra.push({ k: k + 'Rows', t: `${nm} ${z.no}번 줄 권리 종류(본문과 맨 뒤 요약이 달라요)` }); return; }
      /* 금액: 요약에 금액 글자(채권최고액 등)가 있는데 못 읽었거나, 요약 금액이 있는데 본문 금액을 못 읽으면 대조 불능 → 보류. 요약 양식에 금액 칸이 아예 없으면 금액은 본문 판독(금액 확인)으로만 봐요 */
      if (z.amtBad || (z.amount && (!y.amount || y.amtBad))) extra.push({ k: 'amt', t: `${nm} ${z.no}번 금액(본문과 맨 뒤 요약을 맞춰 볼 수 없어요)` });
      else if (z.amount && jgWon(y.amount) !== z.amount) extra.push({ k: 'amt', t: `${nm} ${z.no}번 금액(본문과 맨 뒤 요약이 달라요)` });
    });
    B.forEach(y => { if (!P.items.some(z => same(y, z))) extra.push({ k: k + 'Rows', t: `${nm} ${y.no}번 줄(본문에는 있는데 맨 뒤 요약에 없어요)` }); });
  });
  let miss0 = (reg.q && reg.q.miss) || [];
  /* 사진에서 읽은 쪽 번호(4/7 → 477)는 자주 틀려요. 그래도 '빠진 쪽'을 지우는 건 쪽이 다 있다는 근거가 모두 있을 때만이에요 — 집주인 요약 일치만으로는 안 돼요(12/28 ChatGPT QA P0-1).
     조건: 사진 판독 · 순위번호 이어짐 확인(말소 짝 포함) · 요약 소유자 일치 · 요약의 갑구 기타·을구 칸이 모두 '항목 없음' · 본문에도 살아 있는 기타·을구 권리 없음 · 그 밖에 못 읽은 곳 없음 */
  /* 12/28 ChatGPT QA HOLD ①: 요약 칸이 비었거나('blank') 못 읽었으면('unk') '항목 없음'의 근거가 아니에요. 그리고 쪽을 지우는 핵심 근거는
     '그 쪽이 실제로 들어온 흔적'(쪽 바닥 쪽 번호 오독 177·477 등)이에요 — 빠진 쪽마다 흔적이 있어야 하고, 하나라도 없으면 진짜 누락으로 남겨요.
     조건: 사진 판독 · 빠진 쪽 모두 오독 흔적 · 순위번호 이어짐 확인 · 요약 소유자 일치 · 요약 두 칸을 모두 읽음(items 이면 본문과 모두 일치, 아니면 '기록사항 없음'·빈칸이면서 본문에도 살아 있는 권리 없음) · 그 밖에 못 읽은 곳 없음 */
  const secOk = (P, B) => P && (P.st === 'items' || ((P.st === 'none' || P.st === 'blank') && !B.length));
  const pageOk = reg.q && reg.q.ocr && reg.q.seq && sum.ownerCheck === 'ok' && SR && secOk(SR.eul, bodyE) && secOk(SR.gapEtc, bodyG) && !extra.length;
  if (pageOk && miss0.length && miss0.every(z => z.k === 'page' && Array.isArray(z.lost) && Array.isArray(z.mis) && z.lost.length > 0 && z.mis.length === z.lost.length)) miss0 = [];
  sum.q = reg.q ? { ok: !miss0.length && !extra.length, miss: miss0.concat(extra), eulNone: !!reg.q.eulNone, ocr: !!reg.q.ocr } : null;
  sum.rebuilt = !!reg.rebuilt;
  sum.unsure = !!(sum.q && !sum.q.ok);
  /* 판독 불가면 읽힌 줄만으로 단정하지 않아요(12/28 형태별 시험 R6): 갑구를 다 못 읽었으면 지금 집주인·공동 소유를, 을구를 다 못 읽었으면 '확인된' 금액 목록을 비워 두고
     읽은 값은 ownerRead·liensRead 로만 남겨 화면에 '확인 필요(읽은 줄 기준)'로 보여 줘요 */
  if (sum.unsure) {
    const M = sum.q.miss || [], has = ks => M.some(z => ks.indexOf(z.k) >= 0);
    sum.gapUnk = has(['gap', 'gapRows', 'page', 'end', 'ocr', 'owner', 'share']) || M.some(z => z.k === 'rows' && !/^을구/.test(z.t));
    sum.eulUnk = has(['eul', 'eulRows', 'page', 'end', 'ocr']) || M.some(z => z.k === 'rows' && !/^갑구/.test(z.t));   // 금액만 못 읽은 건 줄 자체는 확실해서 목록을 남겨요
    if (sum.gapUnk) {
      sum.ownerRead = sum.owner || ''; sum.ownerAtRead = sum.ownerAt || ''; sum.coRead = !!sum.co; sum.ownersRead = sum.owners || [];
      sum.owner = ''; sum.ownerAt = ''; sum.co = false; sum.owners = [];
    }
    /* 마지막 소유권 줄과 같은 번호에 내용이 다른 줄이 있으면(한가상 ↔ 김가상) 읽은 이름도 보여 주지 않아요 — 어느 쪽인지 모름(12/28 ChatGPT QA HOLD #929 ①②) */
    if (last && liveG.some(x => x.clash && x.no === last.no)) { sum.ownerClash = true; sum.ownerRead = ''; sum.ownerAtRead = ''; sum.coRead = false; sum.ownersRead = []; sum.owner = ''; sum.ownerAt = ''; sum.co = false; sum.owners = []; }
    if ((sum.liens || []).length && liveE.some(x => x.clash)) { sum.liensRead = sum.liens; sum.liens = []; }
    if (sum.eulUnk && (sum.liens || []).length) { sum.liensRead = sum.liens; sum.liens = []; }
  }
  return sum;
}
/** 진단 한 장(assets/diag.js 모양). sum = regSum(또는 jgParseReg) 결과, o = { dep 보증금(만원, 기기에만), base 사이트 주소 }.
    판독 상태(sum.q)에 읽지 못한 곳이 있으면 '괜찮아요'·'없어요'·0원을 보여 주지 않고 '판독 불가 — 원본 확인 필요'(engine #279 12/23 P0) */
function regReport(sum, o) {
  o = o || {}; const F = sum.flags || {}, dep = Number(o.dep) || 0, items = [];
  const Q = sum.q || null, miss = Q && !Q.ok ? Q.miss || [] : [], unsure = miss.length > 0;
  const mk = ks => miss.some(z => ks.indexOf(z.k) >= 0);
  const gapUnk = mk(['gap', 'gapRows', 'page', 'end', 'ocr', 'owner']) || miss.some(z => z.k === 'rows' && /^갑구/.test(z.t));
  const eulUnk = mk(['eul', 'eulRows', 'page', 'end', 'ocr', 'amt']) || miss.some(z => z.k === 'rows' && !/^갑구/.test(z.t)) || (sum.amtMiss > 0);
  const missT = miss.map(z => z.t).join(' · ');
  if (unsure) items.push({ id: 'read', t: '판독 상태', lv: 'n', v: '판독 불가 — 원본 확인 필요', s: `읽지 못한 곳: ${missT}. 이 부분은 '없음'이나 0원으로 치지 않았어요.`,
    why: ['사진·스캔이 흐리거나, 쪽이 빠졌거나, 표 모양이 달라 일부를 읽지 못하면 위험 신호를 놓칠 수 있어요.', '그래서 다 읽지 못한 등기부는 안전하다고 보여 드리지 않아요. 인터넷등기소에서 받은 PDF 원본(말소사항 포함, 전체 쪽)을 다시 올리거나 원본을 직접 확인해 주세요.'] });
  const recent = sum.ownerAt && sum.asof ? (jgT(sum.asof) - jgT(sum.ownerAt)) / 864e5 < 92 : false;
  if (sum.ownerClash) items.push({ id: 'own', t: '집주인(갑구 소유자)', lv: 'n', v: '확인 필요 — 같은 순위번호 줄이 서로 달라요',
    s: '갑구 마지막 소유권 줄과 같은 순위번호에 소유자 등 내용이 다른 줄이 함께 읽혀, 어느 쪽이 맞는지 알 수 없어 지금 집주인을 단정하지 않았어요. 원본 갑구 맨 아래 소유권 줄을 직접 확인해 주세요.',
    why: ['같은 순위번호에는 한 줄만 있어야 해요. 두 줄이 다르게 읽히면 사진이 겹쳤거나 다른 등기부가 섞였을 수 있어요.', '계약은 반드시 지금 집주인(또는 정식 위임을 받은 사람)과 해야 해요.'] });
  else if (!sum.owner && !sum.co && sum.ownerRead) items.push({ id: 'own', t: '집주인(갑구 소유자)', lv: 'n', v: '확인 필요 — 갑구를 다 읽지 못했어요',
    s: `읽은 줄로는 ${sum.coRead ? '공동 소유 · ' : ''}${sum.ownerRead}${sum.ownerBy === 'sum' ? ' (요약 기준)' : ''}${sum.ownerAtRead ? `(${sum.ownerAtRead.replace(/-/g, '.')})` : ''}로 보이지만, 갑구에 읽지 못한 곳이 있어 지금 집주인으로 단정하지 않았어요. 원본 갑구 맨 아래 소유권 줄을 직접 확인해 주세요.`,
    why: ['등기부 갑구 맨 아래쪽 소유권 이전 줄의 소유자가 지금 집주인이에요. 그 줄이나 그 뒤 지분 기록을 못 읽으면 앞 주인을 지금 주인으로 잘못 볼 수 있어요.', '계약은 반드시 지금 집주인(또는 정식 위임을 받은 사람)과 해야 해요.'] });
  else if (sum.co) items.push({ id: 'own', t: '집주인(갑구 소유자)', lv: 'y', v: (sum.owner ? `공동 소유 · ${sum.owner}` : '공동 소유 — 지분 확인 필요') + (sum.ownerBy === 'sum' ? ' (요약 기준)' : '') + (sum.ownerDiff ? ' — 맨 뒤 요약과 달라 확인 필요' : ''),
    s: '여러 사람이 함께 가진 집이에요. 계약은 공유자 모두(또는 정식 위임을 받은 사람)와 해야 하고, 지분은 원본으로 꼭 맞춰 보세요.',
    why: ['공동 소유 집은 한 사람과만 계약하면 나중에 다른 공유자가 문제를 삼을 수 있어요.', '임대는 보통 지분의 과반수 동의가 필요해요. 계약서에 공유자 모두의 이름·도장을 받는 게 안전해요.'] });
  else if (sum.ownerDiff) items.push({ id: 'own', t: '집주인(갑구 소유자)', lv: 'n', v: '확인 필요 — 갑구와 맨 뒤 요약이 달라요',
    s: `갑구 마지막 소유권 줄${sum.owner || sum.ownerRead ? `(${sum.owner || sum.ownerRead})` : ''}과 맨 뒤 '주요 등기사항 요약'의 소유자가 서로 달라 지금 집주인을 단정하지 않았어요. 원본 갑구 맨 아래 소유권 줄을 직접 확인해 주세요.`,
    why: ['등기부 갑구 맨 아래쪽 소유권 이전 줄의 소유자가 지금 집주인이에요.', '계약은 반드시 이 사람(또는 정식 위임을 받은 사람)과 해야 해요.'] });
  else items.push({ id: 'own', t: '집주인(갑구 소유자)', lv: sum.owner ? (recent ? 'y' : 'g') : 'n', v: sum.owner ? `${sum.owner}${sum.ownerBy === 'sum' ? ' (요약 기준)' : ''}${sum.ownerAt ? ` · ${sum.ownerAt.slice(0, 7).replace('-', '.')}부터` : ''}` : '읽지 못했어요',
    s: sum.owner ? (recent ? '최근 3개월 안에 집주인이 바뀌었어요. 계약서의 임대인과 같은 사람인지 꼭 맞춰 보세요.' : '계약서의 임대인 이름과 같은지 맞춰 보세요(이름은 이 화면에서도 가려서 보여 드려요).') : '등기부의 소유자 줄을 찾지 못했어요. 원본에서 직접 확인해 주세요.',
    why: ['등기부 갑구 맨 아래쪽 소유권 이전 줄의 소유자가 지금 집주인이에요.', '계약은 반드시 이 사람(또는 정식 위임을 받은 사람)과 해야 해요.'] });
  const LR = sum.liensRead || [], lrTx = LR.map(l => `${l.kind} ${l.amt ? man(l.amt) : '금액 확인 못 함'}${l.at ? ` (${l.at.replace(/-/g, '.')})` : ''}`).join(', ');
  const nL = (sum.liens || []).length, lienTx = nL ? sum.liens.map(l => `${l.kind} ${l.amt ? man(l.amt) : '금액 확인 못 함'}${l.at ? ` (${l.at.replace(/-/g, '.')})` : ''}`).join(', ') : '';
  const lienWhy = ['근저당의 채권최고액은 은행이 경매 때 나보다 먼저 가져갈 수 있는 최대 금액이에요(실제 빚보다 보통 120~130% 높게 잡아요).', '집값(시세)에서 이 금액을 빼고도 내 보증금이 남는지 봐야 해요. 전세 안전 점검의 선순위 채권 칸에 이 합계를 넣어 계산해요.'];
  if (eulUnk) items.push({ id: 'lien', t: '선순위 채권(을구 근저당·전세권 등)', lv: 'n', v: nL && sum.senior > 0 ? `확인된 것만 ${man(sum.senior)} — 전체는 확인 못 함` : '확인 못 함',
    s: `${nL ? `읽은 것: ${nL}건 · ${lienTx}. ` : LR.length ? `읽은 줄(지워졌는지·금액이 바뀌었는지 확인 필요): ${LR.length}건 · ${lrTx}. ` : ''}을구를 끝까지 읽지 못해 합계를 확정할 수 없어요. 선순위 채권 칸에 자동으로 넣지 않았어요 — 원본 을구의 지워지지 않은 근저당·전세권 금액을 직접 더해 넣어 주세요.`, why: lienWhy });
  else items.push({ id: 'lien', t: '선순위 채권(을구 근저당·전세권 등)', lv: nL ? 'y' : 'g', v: nL ? man(sum.senior) : '없어요',
    s: nL ? `${nL}건 · ${lienTx}${dep > 0 ? ` · 내 보증금과 합치면 ${man(sum.senior + dep)}` : ''}` : (Q && Q.eulNone ? '등기부에 을구 기록사항이 없다고 적혀 있어요.' : '지워지지 않은 근저당·전세권이 보이지 않아요.'), why: lienWhy });
  /* 판독 불가 칸에서 읽힌 권리는 '있어요'로 단정하지 않아요 — 말소 줄을 못 읽었을 수 있어서 '확인 필요(읽은 줄에 있어요)'로 보여요(R6) */
  const flag = (id, on, t, yes, no, why, unk) => items.push({ id: id, t: t, lv: on && !(unk && unsure) ? 'r' : unk || on ? 'n' : 'g', v: on && !(unk && unsure) ? '있어요' : on ? '확인 필요 — 읽은 줄에 있어요' : unk ? '확인 못 함' : '없어요', s: on && unk && unsure ? `읽은 줄에 이 기록이 보여요. 다만 읽지 못한 곳이 있어 지워졌는지(말소) 확인하지 못했어요. 원본에서 꼭 확인해 주세요 — 살아 있다면: ${yes}` : on ? yes : unk ? '읽은 부분에는 보이지 않지만, 읽지 못한 곳이 있어 없다고 할 수 없어요. 원본에서 직접 확인해 주세요.' : no, why: why });
  flag('seize', F.seize, '압류·가압류·가처분', '집주인의 빚 때문에 집이 묶여 있어요. 계약 전이라면 정리(말소)된 것을 확인하기 전에는 계약하지 않는 게 안전해요.', '보이지 않아요.', ['압류·가압류가 있으면 경매로 넘어갈 수 있고, 세금 압류는 보증금보다 먼저 가져갈 수 있어요.'], gapUnk);
  flag('auction', F.auction, '경매개시결정', '이미 경매가 시작된 집이에요. 계약하면 보증금을 잃을 위험이 매우 커요.', '보이지 않아요.', ['경매가 시작된 뒤 들어온 세입자는 보호받기 어려워요.'], gapUnk);
  flag('trust', F.trust, '신탁', '집의 법적 주인이 신탁회사예요. 신탁 원부로 임대 권한(신탁회사 동의)을 꼭 확인하세요.', '보이지 않아요.', ['신탁된 집은 집주인 이름만 믿고 계약하면 안 돼요. 신탁회사 동의 없는 계약은 보호받기 어려울 수 있어요.'], gapUnk);
  flag('lease', F.lease, '임차권등기', '앞선 세입자가 보증금을 못 받고 나간 기록이에요. 집주인이 보증금을 돌려주기 어려운 상황일 수 있어요.', '보이지 않아요.', ['임차권등기가 남아 있는 집은 새 세입자의 최우선변제도 제한될 수 있어요.'], eulUnk);
  if (F.notice) flag('notice', true, '예고등기', '이 집을 두고 소송이 있었거나 진행 중이라는 기록이에요. 결과에 따라 집주인 권리가 바뀔 수 있어요.', '', ['예고등기는 2011년에 없어진 제도지만 그 전 기록은 남아 있을 수 있어요.']);
  flag('prov', F.prov, '가등기', '다른 사람이 이 집을 넘겨받기로 예약해 둔 기록이에요. 나중에 소유권이 넘어가면 내 계약이 흔들릴 수 있어요.', '보이지 않아요.', ['소유권이전청구권 가등기가 본등기로 바뀌면 그 뒤 생긴 권리는 지워질 수 있어요.'], gapUnk);
  if ((sum.other || []).length) items.push({ id: 'other', t: '그 밖의 권리(지상권·지역권 등)', lv: 'y', v: `${sum.other.length}건`,
    s: `${sum.other.map(x => `${x.no}번 ${x.purpose}${x.at ? ` (${x.at.replace(/-/g, '.')})` : ''}`).join(', ')} — 집예보가 자동으로 풀이하지 않는 권리예요. 무슨 뜻인지 원본과 중개사·법률 전문가에게 꼭 확인하세요.`,
    why: ['지상권은 다른 사람이 이 땅을 쓸 권리, 지역권은 이웃 땅을 위해 이 땅을 쓰게 하는 권리예요. 집 사용이나 경매 때 영향을 줄 수 있어요.'] });
  const r = items.filter(i => i.lv === 'r'), y = items.filter(i => i.lv === 'y');
  const lv = r.length ? 'r' : unsure ? 'n' : y.length ? 'y' : items.some(i => i.lv === 'n') ? 'n' : 'g';
  return { title: '내가 뗀 등기부 진단', lv: lv, unsure: unsure, miss: miss.slice(),
    head: r.length ? `위험 신호 ${r.length}개 — 계약 전에 꼭 정리됐는지 확인하세요${unsure ? ' (일부는 읽지 못했어요)' : ''}` : unsure ? '판독 불가 — 원본 확인 필요' : y.length ? `주의할 점 ${y.length}개 — 금액과 날짜를 한 번 더 보세요` : lv === 'n' ? '일부를 읽지 못했어요 — 원본에서 직접 확인해 주세요' : '큰 위험 신호는 보이지 않아요',
    sub: unsure ? `읽지 못한 곳: ${missT}${r.length ? ' · 위험: ' + r.map(i => i.t).join(' · ') : ''}` : r.length ? r.map(i => i.t).join(' · ') : y.length ? y.map(i => i.t).join(' · ') : '잔금 직전에 등기부를 한 번 더 떼어 그사이 바뀐 게 없는지 확인하세요',
    asof: sum.asof ? `등기부 ${sum.asof.replace(/-/g, '.')} 기준` : '', items: items,
    todo: [
      { id: 'again', t: '잔금 직전에 등기부를 한 번 더 떼어 보기', s: '계약한 날과 잔금 날 사이에 새 대출·압류가 생길 수 있어요.', href: LINK.iros.u, ext: 1, ln: LINK.iros.n },
      { id: 'free', t: '내 전셋집 지킴이 무료로 켜기(로그인 회원)', s: '살고 있는 동안 집에 새 권리가 생기면 알려 드리고, 무슨 뜻인지와 할 일까지 안내해요.', href: 'jeonse/guard/#apply', ln: '지킴이 켜기' },
      { id: 'what', t: '알림이 오면 이렇게 하세요(무료)', s: '변동 종류별 위험 정도와 다음 할 일을 정리했어요.', href: 'jeonse/guard/what/', ln: '해석 보기' }
    ],
    rebuilt: !!sum.rebuilt,
    note: (sum.rebuilt ? REBUILT_TX + ' ' : '') + '내가 올린 등기부 파일을 이 기기 안에서만 읽어 만든 정보예요. 파일·이름·주민번호는 집예보 서버를 포함해 어디에도 보내지 않아요. 표 모양이 특이하면 잘못 읽을 수 있으니 원본과 꼭 맞춰 보세요. 법률 판단이 아닌 참고 정보예요.' };
}

/* ---------- 쉽게 읽는 등기부(무료 · 기기 안 또는 열람 결과 한 번 보기) ----------
   reg = parseText 결과(또는 서버 열람 어댑터가 같은 모양으로 바꾼 것 — 이름은 가린 것만). 한 줄씩 쉬운 말로 풀어요. */
const TAGC = { r: '#B42318', y: '#A15C07', g: '#0E7A4F', n: '#4E5968' };
const CAUSE_KO = { '매매': '사서(매매)', '증여': '증여받아', '상속': '상속받아', '신탁': '신탁으로', '공매': '공매로 사서', '판결': '판결로', '교환': '교환으로', '재산분할': '재산분할로' };
/* 채권최고액 → 실제 빚 일반 관행: 은행은 보통 대출 원금의 110~120%를 근저당 설정액으로 잡아요(금융위원회 2013.11.29 보도자료 '생활밀착형 금융관행 개선') */
const MAX_RATE = { lo: 1.1, hi: 1.2, src: { n: '금융위원회 「생활밀착형 금융관행 개선 추진」(2013.11.29) — 시중은행 주택담보대출 근저당 설정비율 관행 120%(일부 110%)', u: 'https://fsc.go.kr/no010101/70927' } };
function rowPlain(x, sec) {
  /* 공유자전원지분전부이전 = 공유자 모두의 지분이 넘어감(집주인이 바뀜) — GUARD-CORE 블록은 서버와 같아야 해서 여기서만 */
  const t = /공유자전원지분(?:전부)?이전/.test(x.purpose) && !/말소/.test(x.purpose) ? 'owner' : jgTypeOf(x.purpose), who = jgMaskName(x.holder), d = x.at ? x.at.replace(/-/g, '.') : '', amt = jgWon(x.amount);
  if (/^\d+(-\d+)?번/.test(x.purpose) && /회복/.test(x.purpose)) return `${d}에 ${x.purpose.match(/^\d+(-\d+)?/)[0]}번 줄의 지워졌던 권리를 다시 살렸어요(말소회복). 그 권리는 지금도 살아 있어요.`;
  if (/-/.test(x.no) && /이전/.test(x.purpose) && /^\d+(-\d+)?번/.test(x.purpose) && !/지분/.test(x.purpose)) return `${d}에 ${x.no.split('-')[0]}번 줄의 권리를 ${who || '다른 사람'}에게 넘겼어요. 권리(금액)는 그대로 남아 있어요.`;
  if (t === 'owner' && /공유자전원지분/.test(x.purpose)) return `${who || '새 주인'}이(가) ${d}에 ${CAUSE_KO[x.cause] || (x.cause ? x.cause + '(으)로' : '')} 공유자 모두의 지분을 넘겨받아 집주인이 됐어요(공유자전원지분전부이전).`;
  if (/지분/.test(x.purpose)) return `${d}에 공동 소유자 지분이 옮겨졌어요${who ? `(${who})` : ''}. 지금 누가 얼마나 가졌는지 원본으로 꼭 맞춰 보세요.`;
  if (/^\d+(-\d+)?번/.test(x.purpose) && /말소/.test(x.purpose)) return `${d}에 ${x.purpose.match(/^\d+(-\d+)?/)[0]}번 줄의 권리를 지웠다는 기록이에요.`;
  if (/변경/.test(x.purpose) && /-/.test(x.no)) return `${d}에 ${x.no.split('-')[0]}번 줄의 내용을 바꿨어요${amt ? `(채권최고액 → ${man(amt)})` : ''}. 바뀐 값이 원래 줄에 반영돼요.`;
  if (/소유권보존/.test(x.purpose)) return `${who || '첫 주인'}이(가) 이 집의 첫 주인으로 등기했어요(${d}). 새로 지은 집은 보통 이 줄부터 시작해요.`;
  if (t === 'owner' && /가등기/.test(x.purpose)) return `${who || '누군가'}이(가) 나중에 이 집을 넘겨받기로 예약(가등기)해 뒀어요(${d}). 본등기가 되면 이 뒤에 생긴 권리는 지워질 수 있어요.`;
  if (t === 'owner') return `${who || '새 주인'}이(가) ${d}에 ${CAUSE_KO[x.cause] || (x.cause ? x.cause + '(으)로' : '')} 집주인이 됐어요.`;
  if (t === 'mortgage' && /전세권/.test(x.purpose)) return `${who || '전세권자'}이(가) 전세금 ${man(amt)}에 대해 전세권을 등기했어요(${d}). 이 사람의 보증금이 나보다 먼저일 수 있어요.`;
  if (t === 'mortgage') return `${who || '채권자'}이(가) 이 집을 담보로 최대 ${man(amt)}까지 먼저 받을 수 있게 해 뒀어요(${d}). 일반적으로 실제 빌린 돈은 이 금액의 약 ${Math.round(100 / MAX_RATE.hi)}~${Math.round(100 / MAX_RATE.lo)}%(약 ${man(amt / MAX_RATE.hi)}~${man(amt / MAX_RATE.lo)}) 수준이에요.`;
  if (t === 'lease') return `세입자 ${who || ''}이(가) 보증금 ${amt ? man(amt) : ''}을(를) 돌려받지 못해 임차권을 등기했어요(${d}).`;
  if (t === 'seize') return `${who || '채권자'}이(가) ${d}에 이 집을 ${/가처분/.test(x.purpose) ? '함부로 처분하지 못하게(가처분)' : /가압류/.test(x.purpose) ? '임시로 묶어(가압류)' : '묶어(압류)'} 뒀어요${amt ? `(청구 ${man(amt)})` : ''}.`;
  if (t === 'auction') return `${who || '채권자'}의 신청으로 ${d}에 경매가 시작됐어요.`;
  if (t === 'trust') return `${d}에 집을 신탁회사${who ? `(${who})` : ''}에 맡겼어요. 법적인 주인은 신탁회사예요.`;
  if (t === 'notice') return `${d}에 이 집 등기를 두고 소송이 있다는 예고등기가 됐어요.`;
  if (t === 'release') return `${d}에 권리 하나를 지웠다는 기록이에요.`;
  if (/지상권/.test(x.purpose)) return `${who || '다른 사람'}이(가) 이 땅을 쓸 수 있는 지상권을 등기했어요(${d}). 집예보가 자동으로 풀이하지 않는 권리라 원본과 전문가에게 꼭 확인하세요.`;
  if (/지역권|질권|환매/.test(x.purpose)) return `${d} · ${x.purpose} — 집예보가 자동으로 풀이하지 않는 권리예요. 원본과 전문가에게 꼭 확인하세요.`;
  return `${d} · ${x.purpose}${x.cause ? ` (${x.cause})` : ''}`;
}
/** 쉽게 읽는 등기부 HTML. o = { brand: {name, office, tel, logo} 중개사 설명용(선택) } */
function easyView(reg, o) {
  o = o || {};
  const Q = reg.q ? (regSum(reg).q || reg.q) : null, unsure = !!(Q && !Q.ok);   // 진단(diag)과 같은 판독 상태(요약 대조·쪽 번호 오독 너그럽게 봄 포함)
  const tag = x => { if (x.rec && x.restore) return `<span class="ez-tag" style="background:#F2F4F6;color:#6B7684">회복 기록</span>`; if (x.cancelled) return `<span class="ez-tag" style="background:#F2F4F6;color:#6B7684">지워진 기록</span>`; const T = jgType(jgTypeOf(x.purpose)); return T.id === 'other' || /소유권보존/.test(x.purpose) ? '' : `<span class="ez-tag" style="background:${TAGC[T.lv]}14;color:${TAGC[T.lv]}">${esc(T.n)}</span>`; };
  const rows = (a, sec) => (a || []).length ? `<ol class="ez-rows">${a.map(x => `<li class="${x.cancelled ? 'ez-off' : ''}"><span class="ez-no">${esc(x.no)}</span><div><b>${esc(x.purpose)}</b> ${tag(x)}<p>${esc(rowPlain(x, sec))}</p></div></li>`).join('')}</ol>` : `<p class="ez-none">${sec === 'eul' ? (!Q || Q.eulNone ? '을구에 적힌 권리가 없어요. 근저당·전세권이 없다는 뜻이라 좋은 신호예요.' : '을구를 읽지 못했어요. 근저당·전세권이 없다는 뜻이 아니에요 — 원본에서 직접 확인해 주세요.') : '읽은 줄이 없어요.'}</p>`;
  const B = o.brand && o.brand.name ? `<div class="ez-brand">${o.brand.logo ? `<img src="${esc(o.brand.logo)}" alt="" width="40" height="40">` : ''}<div><b>${esc(o.brand.office || '')} ${esc(o.brand.name)}</b><small>${o.brand.tel ? '문의 ' + esc(o.brand.tel) + ' · ' : ''}손님 설명용으로 정리했어요</small></div></div>` : '';
  return `<section class="ez" aria-label="쉽게 읽는 등기부">${B}
    <h3>쉽게 읽는 등기부${reg.asof ? ` <small>${esc(reg.asof.replace(/-/g, '.'))} 열람 기준</small>` : ''}</h3>${unsure ? `<p class="ez-none" style="color:#B42318;font-weight:700">판독 불가 — 원본 확인 필요 · 읽지 못한 곳: ${esc(Q.miss.map(z => z.t).join(' · '))}. 아래는 읽은 부분만이에요.</p>` : ''}
    <div class="ez-part"><h4>표제부 <small>어떤 집인가요</small></h4><p>집의 주소·건물 구조·면적이 적힌 곳이에요. 계약서의 주소·동·호수와 똑같은지 먼저 맞춰 보세요.</p></div>
    <div class="ez-part"><h4>갑구 <small>누가 주인인가요 · 집을 묶는 권리</small></h4>${rows(reg.gap, 'gap')}</div>
    <div class="ez-part"><h4>을구 <small>집에 걸린 빚 · 다른 사람의 권리</small></h4>${rows(reg.eul, 'eul')}</div>
    <p class="ez-src">근저당 설명의 '실제 빌린 돈' 범위는 일반 관행으로 계산한 참고값이에요. 근거: <a href="${MAX_RATE.src.u}" target="_blank" rel="noopener">${esc(MAX_RATE.src.n)} ↗</a>. 실제 남은 빚은 집주인·은행만 알 수 있어요.</p>
  </section>`;
}
/** 내 보증금 순서 참고 계산. o = { price 집값(만원), ratio 경매에서 팔릴 비율(0~1, 사용자가 고침), dep 내 보증금(만원), senior 나보다 앞선 권리 합계(만원) }
    → { sale 예상 매각가, ahead, left 내 몫, back 돌려받을 수 있는 금액 범위 {lo, hi}, short 모자랄 수 있는 금액 } — 경매 비용·세금·최우선변제는 넣지 않은 단순 계산 */
function simulate(o) {
  const P = Math.max(0, Number(o.price) || 0), R = Math.min(1, Math.max(0.3, Number(o.ratio) || 0.8)), D = Math.max(0, Number(o.dep) || 0), S = Math.max(0, Number(o.senior) || 0);
  const at = r => Math.max(0, Math.min(D, Math.round(P * r - S)));
  const hi = at(R), lo = at(Math.max(0.3, R - 0.1));
  return { sale: Math.round(P * R), ahead: S, back: { lo: lo, hi: hi }, short: Math.max(0, D - lo), ratio: R };
}
/** 계약서에 넣을 만한 특약 문구 예시(널리 쓰이는 일반 문구). sum = parseReg 결과 */
function clauses(sum) {
  sum = sum || { liens: [], flags: {} };
  const c = ['임대인은 잔금일 다음 날까지 이 집에 저당권 등 담보권을 새로 설정하지 않는다. 이를 어기면 임차인은 계약을 해제할 수 있고, 임대인은 받은 보증금 전액을 즉시 돌려준다.',
    '임대인은 잔금일까지 매매·증여·신탁 등으로 소유권을 넘기지 않는다.',
    '임대인은 계약일 현재 국세·지방세 체납이 없음을 확인한다. 잔금 전 체납 사실이 확인되면 임차인은 계약을 해제할 수 있고, 임대인은 받은 금액 전부를 즉시 돌려준다.',
    '임차인의 전세보증금 반환보증 가입이 임대인 사유로 거절되면 이 계약은 효력을 잃고, 임대인은 받은 금액 전부를 즉시 돌려준다.'];
  if ((sum.liens || []).some(l => l.kind === '근저당')) c.unshift('임대인은 등기부 을구의 근저당권(채권최고액 ○○원)을 잔금일에 받은 잔금으로 갚고 말소하며, 말소 접수증을 임차인에게 준다.');
  if (sum.flags && sum.flags.trust) c.unshift('임대인은 계약 전 신탁회사(수탁자)의 임대 동의서를 받아 이 계약서에 붙인다. 동의서가 없으면 이 계약은 효력을 잃는다.');
  if (sum.flags && sum.flags.seize) c.unshift('임대인은 잔금일까지 등기부의 압류·가압류를 모두 말소하고, 말소되지 않으면 임차인은 계약을 해제할 수 있다.');
  return c;
}

/* ---------- 중개대상물 확인·설명서 '권리관계' 칸 작성 보조(중개사용) ----------
   서식: 공인중개사법 시행규칙 [별지 제20호서식] 중개대상물 확인·설명서[Ⅰ](주거용 건축물) ② 권리관계 — 등기부 기재사항(소유권에 관한 사항 · 소유권 외의 권리사항).
   최신 개정 서식은 국가법령정보센터에서 확인. 이름은 가린 값이라 중개사가 원본 등기부로 직접 채우고 확인해야 해요. */
const CONFIRM_SRC = { n: '공인중개사법 시행규칙 [별지 제20호서식] 중개대상물 확인·설명서[Ⅰ](주거용 건축물) — 최신 개정본은 국가법령정보센터에서 확인', u: 'https://www.law.go.kr/%EB%B2%95%EB%A0%B9/%EA%B3%B5%EC%9D%B8%EC%A4%91%EA%B0%9C%EC%82%AC%EB%B2%95%EC%8B%9C%ED%96%89%EA%B7%9C%EC%B9%99' };
function confirmDoc(reg) {
  const sum = regSum(reg), F = sum.flags, live = a => (a || []).filter(x => !x.cancelled && !x.sub && !x.rec), Q = reg.q || null;
  const own = `소유자: ${sum.owner || '(원본 확인)'}${sum.ownerAt ? ` · ${sum.ownerAt.replace(/-/g, '.')} 소유권 취득` : ''}`;
  const gapEtc = live(reg.gap).filter(x => ['seize', 'auction', 'trust', 'notice'].indexOf(jgTypeOf(x.purpose)) >= 0 || /가등기/.test(x.purpose))
    .map(x => `${x.purpose}(${x.at.replace(/-/g, '.')} 접수${x.amount ? ` · 청구 ${man(jgWon(x.amount))}` : ''}${x.holder ? ` · ${jgMaskName(x.holder)}` : ''})`);
  const eul = live(reg.eul).filter(x => !/^\d+(-\d+)?번/.test(x.purpose)).map(x => `${x.purpose}(${x.at.replace(/-/g, '.')} 접수${x.amount ? ` · ${/전세/.test(x.purpose) ? '전세금' : /임차/.test(x.purpose) ? '임차보증금' : '채권최고액'} ${man(jgWon(x.amount))}` : ''}${x.holder ? ` · ${jgMaskName(x.holder)}` : ''})`);
  return { gap: [own].concat(gapEtc.length ? gapEtc : ['소유권 외 갑구 권리: 없음']).join('\n'), eul: eul.length ? eul.join('\n') + (sum.unsure ? '\n(일부를 읽지 못했어요 — 원본 을구로 직접 확인해 주세요)' : '') : (!Q || Q.eulNone ? '해당 없음' : '(을구를 읽지 못했어요 — 원본 을구로 직접 적어 주세요)'), asof: sum.asof, unsure: sum.unsure, flags: F, src: CONFIRM_SRC,
    note: '자동으로 읽은 값이에요. 원본 등기사항증명서와 한 줄씩 맞춰 보고, 소유자 이름은 원본으로 직접 적어 주세요. 확인·설명 책임은 개업공인중개사에게 있어요.' };
}

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function won(n) { return Math.round(Number(n) || 0).toLocaleString('ko-KR') + '원'; }
function man(m) { m = Math.round(Number(m) || 0); if (!m) return '0원'; const e = Math.floor(m / 10000), r = m % 10000; return e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`; }
/** 화면 가격: config GUARD 값 */
function cfg() { return jgCfg(root && root.JDJ_SITE && root.JDJ_SITE.GUARD); }
/** 카카오 간편 로그인 세션 열쇠(assets/auth.js 가 이 기기에 둔 값) — 없거나 만료면 '' (회원 무료 지킴이 신청·내 지킴이 목록에 씀) */
function sess() {
  try { const j = JSON.parse((root.localStorage && root.localStorage.getItem('jdj_auth')) || 'null'); if (!j || !/^[0-9a-f]{64}$/.test(String(j.s || ''))) return ''; if (j.exp && j.exp < new Date().toISOString().slice(0, 10)) return ''; return j.s; } catch (e) { return ''; }
}

const API = { V: JG_V, REBUILT_TX, DEF: JG_DEF, LV: JG_LV, TYPES: JG_TYPES, ST: JG_ST, ORDER, FREE_STEPS, LINK, typeOf: jgTypeOf, type: jgType, cfgOf: jgCfg, cfg, days: jgDays, monthsTo: jgMonthsTo,
  price: jgPrice, freeAllow: jgFreeAllow, plan: jgPlan, costOf: jgCostOf, readCostOf: jgReadCostOf, margin: jgMargin, ctaFree: jgCtaFree, sess, uniq: jgUniq, maskName: jgMaskName, wonOf: jgWon, parseReg: jgParseReg, summary: regSum, nameCmp, QMISS, cta: jgCta, what, parseText, regReport, easyView, simulate, clauses, rowPlain, confirmDoc, MAX_RATE, esc, won, man };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
else root.JDJ_GUARD = API;
})(typeof window !== 'undefined' ? window : this);
