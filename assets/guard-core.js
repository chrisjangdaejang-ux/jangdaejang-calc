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
  trust: { t: '신탁 원부를 떼어 임대 권한을 확인하기', s: '신탁이 되면 집의 법적 주인은 수탁자(보통 신탁회사, 개인일 수도 있어요)예요. 계약할 때 수탁자·우선수익자 동의를 받았는지 신탁 원부(등기소)로 확인해요.', l: 'iros' },
  legal: { t: '법률 상담 받기', s: '내 계약에 맞는 판단은 전문가에게 물어보세요. 대한법률구조공단은 국번 없이 132로 상담할 수 있어요.', l: 'klac' },
  keep: { t: '전입신고를 그대로 두고 이사 가지 않기', s: '대항력은 그 집에 살고 전입이 되어 있는 동안만 이어져요. 가족만 남겨 두는 것도 방법이지만, 먼저 상담해 보세요.' },
  watch: { t: '다음 변동도 계속 지켜보기', s: '한 번 정리된 뒤에도 새 권리가 또 생길 수 있어요. 알림은 계속 켜 두세요.' }
};
const WHAT = {
  auction: { head: '경매가 시작됐어요 — 가장 급한 상황이에요', why: ['집주인이 빚을 갚지 못해 채권자가 법원에 경매를 신청했고, 법원이 받아들였다는 뜻이에요.', '정해진 기한 안에 배당요구를 하지 않으면 보증금을 나눠 받지 못할 수 있어요.'], todo: ['read', 'claim', 'keep', 'hug', 'legal'] },
  seize: { head: '집에 압류·가압류가 걸렸어요 — 빨리 확인하세요', why: ['집주인에게 받을 돈이 있는 사람(세무서·은행·개인 등)이 이 집을 함부로 팔지 못하게 묶어 둔 거예요.', '내 전입·확정일자가 먼저면 내 순위가 앞서는 게 일반적이지만, 세금 압류는 순서가 다를 수 있어요.'], todo: ['read', 'date', 'ask', 'hug', 'leaseReg', 'legal'] },
  owner: { head: '집주인이 바뀌었어요', why: ['집이 팔렸거나(매매) 상속·증여 등으로 주인이 바뀐 거예요.', '대항력이 있으면 보통 새 집주인이 계약을 이어받지만, 새 주인의 빚·세금 상황은 다시 봐야 해요.'], todo: ['read', 'owner', 'date', 'hug', 'legal'] },
  notice: { head: '예고등기가 있어요 — 이 집을 두고 소송이 진행 중일 수 있어요', why: ['등기가 잘못됐다며 누군가 소송을 냈다는 것을 알리는 옛 제도의 기록이에요(2011년 폐지, 그 전 기록은 남아 있을 수 있어요).', '소송 결과에 따라 지금 집주인의 권리가 뒤집힐 수 있어요.'], todo: ['read', 'ask', 'legal'] },
  trust: { head: '집이 신탁됐어요 — 계약 권한을 확인하세요', why: ['집주인이 집을 수탁자(보통 신탁회사)에게 맡겼다는 뜻이에요. 법적으로는 수탁자가 주인이 돼요.', '내 계약보다 신탁이 먼저였다면 수탁자 동의가 없는 계약은 보호받기 어려울 수 있어요.'], todo: ['read', 'trust', 'date', 'legal'] },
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
/* 앞 글자(prefix)에는 숫자를 'N번' 꼴로만 허용 — '공유자 지분 2분의 1 김가상' 뒤 다음 줄 '2 가압류'를 '1번 줄 목적(김가상…가압류)'으로 삼켜 줄이 사라지던 것(경우의 수 시험 12/23) */
const PURP = '(?:[0-9]+(?:-[0-9]+)?번)?(?:[가-힣()·\\s]|[0-9]+(?:-[0-9]+)?번){0,30}?(?:소유권보존|소유권이전청구권가등기|소유권이전|지분전부이전|지분일부이전|지분이전|근저당권설정|근저당권변경|근저당권이전|근저당권일부이전|저당권설정|저당권변경|전세권설정|전세권변경|전세권이전|주택임차권|임차권설정|임차권등기|지상권설정|구분지상권설정|지역권설정|권리질권|근질권|환매특약|예고등기|가압류|압류|가처분|임의경매개시결정|강제경매개시결정|경매개시결정|신탁|말소회복|회복|말소|등기명의인표시변경|경정|변경|가등기)(?:등기)?';
const ROW = new RegExp('(?:^|\\s)(\\d{1,3}(?:-\\d{1,3})?)\\s*(?![번년월일호\\d])(' + PURP + ')\\s+(\\d{4})\\s*년\\s*(\\d{1,2})\\s*월\\s*(\\d{1,2})\\s*일\\s*(?:제\\s*[\\d,]+\\s*호)?', 'g');
/* 줄 시작처럼 보이는 곳(순위번호 + 권리 이름) — ROW 로 못 나눈 줄(날짜·접수 글자를 못 읽은 줄)을 찾아 '판독 불가'로 돌리는 데 써요 */
const CAND = /(?:^|\s)(\d{1,3}(?:-\d{1,3})?)(?:\s+(?=\d+(?:-\d+)?번)|\s*(?![번년월일호\d]))((?:\d+(?:-\d+)?번)?[가-힣]{0,24}?(?:소유권|근저당|저당권|전세권|임차권|지상권|지역권|질권|환매|압류|가처분|경매|신탁|가등기|예고등기|말소|회복|지분))/g;
const HOLDER = /(소유자|공유자|근저당권자|저당권자|전세권자|임차권자|지상권자|지역권자|질권자|채권자|가처분권자|수탁자|가등기권자|권리자)\s+((?:주식회사|\(주\)|유한회사|재단법인|사단법인)?\s*[가-힣A-Za-z0-9()·*＊]{1,30}(?:\s*(?:주식회사|은행|캐피탈|금고|조합|저축은행|대부))?)/;
const SHARE = /지분\s*(\d{1,4})\s*분\s*의\s*(\d{1,4})/g;
const pad2 = n => String(n).padStart(2, '0');
/* 실제로 있는 날짜인지(월별 일수·윤년) — '2023년 2월 30일'·'4월 31일'을 다 읽은 날짜로 치지 않음(ChatGPT #495 S200) */
function realDay(y, m, d) { y = +y; m = +m; d = +d; if (!(y >= 1900 && y <= 2100 && m >= 1 && m <= 12 && d >= 1)) return false; const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; return d <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]; }
function stripId(s) { return String(s || '').replace(/\d{6}\s*-\s*[\d*]{7}/g, ' ').replace(/\d{6}\s*-\s*\*+/g, ' '); }
/* 판독 상태 사전 — 사용자에게 보이는 '읽지 못한 곳' 문구 */
const SECN = { title: '표제부', sum: '요약', gap: '갑구', eul: '을구' };
/* 지금 주인을 정하는 줄: 보존·소유권 이전·공유자 전원 지분 전부 이전(한 사람 지분만 옮긴 'N번홍길동지분전부이전'은 아님) */
const FULLOWN = /소유권보존|소유권이전(?!청구권)|전원지분전부이전/;
const QMISS = { title: '표제부(어떤 집인지)', gap: '갑구(집주인)', eul: '을구(근저당·전세권 등 빚)', eulRows: '을구에 적힌 줄', gapRows: '갑구에 적힌 줄', rows: '권리 줄', amt: '채권최고액·보증금 금액', owner: '지금 집주인(소유자)', share: '공동 소유 지분', end: '마지막 쪽(이하 여백 표시 — 잘렸을 수 있어요)', page: '빠진 쪽', ocr: '흐리게 읽힌 쪽',
  pageTitle: '표제부 쪽 일부', pageSum: '요약 쪽 일부', pageGap: '갑구 쪽 일부', pageEul: '을구 쪽 일부', strike: '줄 그어진 줄', cross: '요약 쪽과 본문이 다름', mix: '다른 집 등기부가 섞였을 수 있음' };
/* 권리 판단(갑구·을구)과 상관없는 빠진 곳 — 문서 판독 상태는 '일부'로 보여 주되, 위험·안전 판단과 선순위 채권 자동 입력은 막지 않아요(표제부·요약 쪽은 권리 기록이 없어요) */
const QSOFT = ['pageTitle', 'pageSum'];
/* ---------- 사진·재구성본 모양 다듬기(12/24 대표 실제 사진: 다른 앱이 다시 그린 '등기사항 재구성' 화면 캡처) ----------
   ① 표 칸 테두리가 '|'·'ㅣ'로 읽혀 줄이 안 나뉨 → 빈칸으로
   ② 좁은 등기목적 칸에서 글자가 다음 줄로 넘어감('공유자전원지분전 / 부이전', '1번전세권설정등 / 기말소') → 앞줄에 이어 붙임
   ③ 부기 번호의 '-'를 못 읽음('4-1'이 '41') → 바로 앞 순위번호를 가리키는 부기('4번…')이고 번호가 건너뛰면 'N-M'으로 */
const PEND = /(보존|이전|말소|설정|변경|경정|결정|가압류|압류|가처분|신탁|회복|가등기|등기|귀속)$/;
function unwrap(t) {
  const L = String(t).replace(/[|¦｜]/g, ' ').replace(/(^|[ \t])[ㅣ.,'`"·:;~^]+(?=[ \t]|$)/gm, '$1 ').replace(/(^|[ \t])ㅣ(?=\d)/gm, '$1 ').split('\n');   // 칸 테두리·점 부스러기
  let last = 0;
  for (let i = 0; i < L.length; i++) {
    let m = /^(\s*)(\d{1,2})(\d)(\s+)(\d{1,2})번/.exec(L[i]);
    if (m && m[2] === m[5] && +(m[2] + m[3]) > last + 1 && +m[2] <= last) L[i] = m[1] + m[2] + '-' + m[3] + m[4] + L[i].slice(m[1].length + m[2].length + 1);
    m = /^\s*(\d{1,3})(?:-\d{1,3})?\s+[가-힣0-9번]{2,30}\s+\d{4}\s*년/.exec(L[i]); if (m) last = Math.max(last, +m[1]);
    if (/소\s*유\s*권\s*(?:에\s*관\s*한|이\s*외)/.test(L[i])) last = 0;   // 새 표(갑구→을구)
    const w = /^(\s*\d{1,3}(?:-\d{1,3})?\s+)([가-힣0-9번]{2,30}?)(\s+\d{4}\s*년.*)$/.exec(L[i]);
    if (!w || PEND.test(w[2]) || i + 1 >= L.length) continue;
    const f = /^\s*([가-힣]{1,6})(?=\s|$)/.exec(L[i + 1]);
    if (f && PEND.test(w[2] + f[1])) { L[i] = w[1] + w[2] + f[1] + w[3]; L[i + 1] = L[i + 1].slice(f[0].length); }
  }
  return L.join('\n');
}
/* 여러 등기부 섞임(ChatGPT engine #279 12/24 P0 — 같은 단지 제301호·제302호, 다른 번지를 앞 16자 비교가 놓침):
   쪽마다 찍히는 '[집합건물/건물/토지] 주소' 머리줄에서 지번(○○동 123-4)·동(제101동)·호(제301호)를 떼어 서로 비교. 고유번호도 비교.
   → { k: 'multi'(둘 이상 묶음이 각각 2번 넘게 보임 → 막음) | 'unsure'(한 번만 다르게 보임 → 판독 흔들림일 수 있어 '확인 필요') | '', why }
   가림(*)·판독 흔들림(“ " ')이 있는 칸은 비교하지 않음 */
function docMix(text) {
  const t = String(text == null ? '' : text);
  const ids = {}; (t.match(/\d{4}\s*-\s*\d{4}\s*-\s*\d{6}/g) || []).forEach(x => { const k = x.replace(/\s+/g, ''); ids[k] = (ids[k] || 0) + 1; });
  const idk = Object.keys(ids);
  const diff1 = (a, b) => { let d = 0; for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) d++; return d; };
  if (idk.length > 1) { const far = idk.some((a, i) => idk.slice(i + 1).some(b => diff1(a, b) >= 2)); const many = idk.filter(k => ids[k] >= 2).length >= 2; if (far && many) return { k: 'multi', why: '고유번호가 서로 달라요' }; return { k: 'unsure', why: '고유번호가 서로 다르게 읽혔어요' }; }
  const H = []; let m; const HR = /[\[【「(]\s*(집합\s*건물|건\s*물|토\s*지)\s*[\]】」)]\s*([^\n]{6,140})/g;
  while ((m = HR.exec(t))) {
    const a = m[2], MK = /[*＊“”"'’]/;
    const lot = /([가-힣]{1,8}(?:동|리|가))\s*(\d{1,5}(?:\s*-\s*\d{1,5})?)(?![\d-])/.exec(a), bd = /제\s*([^\s제]{1,6}?)\s*동(?![가-힣])/.exec(a), ho = /제\s*([^\s제]{1,6}?)\s*호/.exec(a);
    const f = x => x && !MK.test(x) ? x.replace(/\s+/g, '') : '';
    H.push({ lot: lot ? f(lot[2]) : '', ld: lot ? lot[1] : '', bd: bd ? f(bd[1]) : '', ho: ho ? f(ho[1]) : '', pre: a.replace(/[^가-힣0-9]/g, '').slice(0, 16), kind: m[1].replace(/\s+/g, '') });
  }
  if (H.length < 2) return { k: '', why: '' };
  const lev = (a, b) => { const d = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const q = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } } return d[b.length]; };
  const same = (x, y) => ['lot', 'bd', 'ho'].every(k => !x[k] || !y[k] || x[k] === y[k]) && (!x.ld || !y.ld || lev(x.ld, y.ld) <= 1) && (x.lot && y.lot || lev(x.pre, y.pre) <= 3) && x.kind === y.kind;   // 동 이름은 한 글자 흔들림 허용, 번지 숫자는 정확히
  /* 서로 맞는 머리줄끼리 묶음 */
  const G0 = [];
  H.forEach(h => { const g = G0.find(g => g.every(y => same(h, y))); if (g) g.push(h); else G0.push([h]); });
  if (G0.length < 2) return { k: '', why: '' };
  const big = G0.filter(g => g.length >= 2);
  const what = (a, b) => ['lot', 'bd', 'ho'].filter(k => a[k] && b[k] && a[k] !== b[k]).map(k => ({ lot: '지번', bd: '동', ho: '호수' }[k])).join('·') || '주소';
  const w = what(G0[0][0], G0[1][0]), why = `쪽마다 적힌 주소의 ${w}${/(지번|동)$/.test(w) ? '이' : '가'} 서로 달라요`;
  return { k: big.length >= 2 ? 'multi' : 'unsure', why: why };
}
/* 쪽 번호: 인터넷등기소 '1/3' · 재구성본 꼬리 '원본발급일시: 2026/12/12 11:15:24 4/7'(사진 판독은 '/'를 '7'·'0'으로 읽어 '477'·'607'이 됨).
   '⟪쪽경계⟫'(사진 한 장의 끝)로 나뉜 사진마다 꼬리 쪽 번호를 모아, 앞 사진 마지막 쪽 다음 쪽이 다음 사진 맨 위에서 바로 끝나면 그 쪽 가운데가 빠진 것.
   그 쪽이 무슨 칸인지(표제부·갑구·을구·요약)는 앞 사진의 쪽 머리말로 알아요 → 빠진 쪽이 표제부·요약뿐이면 권리(갑구·을구) 판단은 그대로 */
function pageNo(tok) {
  const t = String(tok).replace(/\s+/g, '');
  let m = /^(\d{1,2})[\/lI|](\d{1,2})$/.exec(t); if (m) return [+m[1], +m[2]];
  m = /^(\d)[\/701lI|]{1,2}(\d)$/.exec(t); if (m && +m[1] <= +m[2]) return [+m[1], +m[2]];
  m = /^(\d{2})[70](\d{2})$/.exec(t); if (m) return [+m[1], +m[2]];
  return null;
}
function secOf(t) {
  const x = String(t).replace(/\s+/g, '');
  const k = [['sum', /주요등기사항요약|소유지분현황/], ['title', /-표제부-|표제부\(|【표제부】/], ['gap', /-갑구-|갑구\(소유권에관한|【갑구】/], ['eul', /-을구-|을구\(소유권이외|【을구】/]]
    .map(([n, r]) => { const m = r.exec(x); return m ? [n, m.index] : null; }).filter(Boolean).sort((a, b) => a[1] - b[1]);
  return k.length ? k[0][0] : '';
}
/* 캡처 겹침 없애기: 휴대폰 캡처는 앞 장 끝과 다음 장 머리가 겹쳐요(같은 쪽 꼬리가 두 장에 · 같은 권리 줄이 두 번) — 그대로 두면 근저당을 두 번 세요.
   ① 다음 장에 앞 장의 마지막 쪽 꼬리가 또 있으면: 앞 장의 그 꼬리 뒤 + 다음 장의 그 꼬리까지를 겹침으로 보고 한 번만 남김
   ② 꼬리가 겹치지 않아도, 다음 장 첫 꼬리 앞 줄 중 앞 장 끝부분(마지막 꼬리 뒤 또는 끝 40줄)과 거의 같은 줄은 지움(글자 6자 이상 · 85% 같음) */
function dedupe(raw) {
  const imgs = String(raw).split('⟪쪽경계⟫');
  if (imgs.length < 2) return String(raw);
  const FT = /발급\s*일시\s*:?\s*\d{4}\s*[\/.\-]\s*\d{1,2}\s*[\/.\-]\s*\d{1,2}\s+\d{1,2}\s*:\s*\d{2}(?:\s*:\s*\d{2})?\s+(\S{1,6})(?=\s|$)|(?:^|\n)\s*(\d{1,2}\s*\/\s*\d{1,2})\s*(?=\n|$)/g;
  const foots = t => { const a = []; let m; FT.lastIndex = 0; while ((m = FT.exec(t))) { const p = pageNo(m[1] || m[2]); if (p) a.push({ n: p[0], at: m.index, end: FT.lastIndex }); } return a; };
  const norm = l => l.replace(/[^가-힣0-9]/g, '');
  const near = (a, b) => { if (a === b) return true; if (Math.abs(a.length - b.length) > Math.max(2, a.length * 0.15)) return false; const d = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length] <= Math.max(a.length, b.length) * 0.15; };
  for (let i = 1; i < imgs.length; i++) {
    const A = foots(imgs[i - 1]), B = foots(imgs[i]);
    if (A.length) {
      const last = A[A.length - 1], same = B.find(f => f.n === last.n);
      if (same) {
        /* 겹친 부분은 한 번만 — 앞 장 꼬리 뒤(다음 쪽 윗부분)와 다음 장의 같은 부분 중 줄 시작(순위번호+목적+날짜)을 더 많이 읽은 쪽을 남김(한쪽 판독이 번호를 놓쳐도) */
        const tA = imgs[i - 1].slice(last.end), nA = tA.split('\n').length, restB = imgs[i].slice(same.end), lb = restB.split('\n'), segB = lb.slice(0, nA).join('\n');
        const rowsN = t => (t.match(/(?:^|\n)\s*\d{1,3}(?:-\d{1,3})?\s+[가-힣0-9번]{2,30}\s+\d{4}\s*년/g) || []).length;
        imgs[i - 1] = imgs[i - 1].slice(0, last.end);
        imgs[i] = rowsN(tA) > rowsN(segB) ? tA + '\n' + lb.slice(nA).join('\n') : restB;
        continue;
      }
    }
    const tail = (A.length ? imgs[i - 1].slice(A[A.length - 1].end) : imgs[i - 1]).split('\n').slice(-40).map(norm).filter(l => l.length >= 6);
    if (!tail.length) continue;
    const cut = B.length ? B[0].at : imgs[i].length, head = imgs[i].slice(0, cut).split('\n');
    imgs[i] = head.map(l => { const n0 = norm(l); return n0.length >= 6 && tail.some(t => near(n0, t)) ? '' : l; }).join('\n') + imgs[i].slice(cut);
  }
  return imgs.join('⟪쪽경계⟫');
}
function pageInfo(raw) {
  const imgs = String(raw).split('⟪쪽경계⟫'), FT = /발급\s*일시\s*:?\s*\d{4}\s*[\/.\-]\s*\d{1,2}\s*[\/.\-]\s*\d{1,2}\s+\d{1,2}\s*:\s*\d{2}(?:\s*:\s*\d{2})?\s+(\d{1,2}\s*[\/lI|]\s*\d{1,2}|\d{3,5}|\d\/\d?)(?=\s|$)/g;
  const per = imgs.map(t => { const a = []; let m; FT.lastIndex = 0; while ((m = FT.exec(t))) { const p = pageNo(m[1]); if (p && p[0] >= 1 && p[0] <= p[1]) a.push({ n: p[0], tot: p[1], at: m.index, end: FT.lastIndex }); } return { t: t, f: a }; });
  const all = [].concat.apply([], per.map(x => x.f));
  if (all.length < 2) return null;
  const tot = Math.max.apply(null, all.map(f => f.tot)), seen = {}; all.filter(f => f.tot === tot).forEach(f => { seen[f.n] = 1; });
  const lost = []; for (let i = 1; i <= tot; i++) if (!seen[i]) lost.push(i);
  /* 쪽마다 무슨 칸인지: 꼬리 바로 앞(같은 사진 안 앞 꼬리 뒤부터)의 머리말. 통째로 빠진 쪽의 앞뒤 쪽이 같은 칸이면 그 쪽도 같은 칸(표제부→갑구→을구 순서라서) */
  const psec = {};
  per.forEach(x => x.f.forEach((f, j) => { if (f.tot !== tot) return; const sc = secOf(x.t.slice(j ? x.f[j - 1].end : 0, f.at)); if (sc && !psec[f.n]) psec[f.n] = sc; }));
  const part = [];
  const chrome = l => /(등기사항\s*재구성|본\s*자료는|법적인\s*효력|PDF|다운로드|원본발급일시|집합건물\s*등기사항$)/.test(l);
  for (let i = 1; i < per.length; i++) {
    const a = per[i - 1].f, b = per[i].f; if (!a.length || !b.length) continue;
    const pl = a[a.length - 1], nf = b[0];
    if (nf.n !== pl.n + 1) continue;
    const before = per[i].t.slice(0, nf.at).split('\n').filter(l => (l.match(/[가-힣]/g) || []).length >= 6 && !chrome(l));
    if (before.length >= 2) continue;                                  // 다음 사진에 그 쪽 아래쪽 내용이 보임 → 이어짐
    part.push({ n: nf.n, sec: secOf(per[i - 1].t.slice(pl.end)) || (psec[nf.n - 1] && psec[nf.n - 1] === psec[nf.n + 1] ? psec[nf.n - 1] : '') });
  }
  return { tot: tot, lost: lost, lostSec: lost.map(n => psec[n - 1] && psec[n - 1] === psec[n + 1] ? psec[n - 1] : ''), part: part, seenLast: !!seen[tot] };
}
/** PDF·사진 글자 → reg { asof, gap:[…], eul:[…], ok, q } — jgParseReg 에 넣는 모양. ok=false 면 등기부 모양이 아님.
    q = 판독 상태 { ok: 모든 칸을 끝까지 읽었는지, miss:[{ k, t 읽지 못한 곳 }], eulNone: 을구 '기록사항 없음'이 적혀 있는지 }.
    o = { weak: [흐린 쪽 번호…] } (사진·스캔 판독에서). q.ok=false 면 화면은 '안전'·0원·자동 입력을 하지 않아요(engine #279 12/23 P0). */
function parseText(text, o) {
  o = o || {};
  const raw0 = String(text == null ? '' : text).replace(/\r/g, '\n').replace(/[ 　]/g, ' ');
  const pg = pageInfo(raw0);                                          // 쪽 번호·사진 경계(빠진 쪽·쪽 가운데가 빠진 곳)
  let s = unwrap(dedupe(raw0).replace(/⟪쪽경계⟫/g, '\n'));
  s = s.replace(/\s+/g, ' ');
  let tail = '';
  const cut = s.search(/주\s*요\s*등\s*기\s*사\s*항\s*요\s*약/); if (cut > 0) { tail = s.slice(cut); s = s.slice(0, cut); }
  const asofM = /(?:열람|발급)\s*일시\s*:?\s*(\d{4})\s*(?:년|[\/.])\s*(\d{1,2})\s*(?:월|[\/.])\s*(\d{1,2})/.exec(s) || /(?:열람|발급)\s*일시\s*:?\s*(\d{4})\s*(?:년|[\/.])\s*(\d{1,2})\s*(?:월|[\/.])\s*(\d{1,2})/.exec(tail);
  /* 12/19 대표 휴대폰 '등기부 모양을 찾지 못했어요': 한글 PDF로 인쇄한 등기부(글자 없는 그림)·사진은 기기 안 OCR 이 【 】 괄호를 「·[·( 등으로 읽어요.
     → 괄호를 못 찾으면 바로 뒤 '( 소유권에 관한 사항 )'·'( 소유권 이외의 권리에 관한 사항 )' 문구로 갑구·을구를 찾음(을구를 못 찾아 근저당이 갑구로 섞이는 것도 막음) */
  const fsec = (br, tail) => { const i = s.search(br); if (i >= 0) return i; const m = tail.exec(s); return m ? Math.max(0, m.index - 12) : -1; };
  let gi = fsec(/【\s*갑\s*구\s*】/, /소\s*유\s*권\s*에\s*관\s*한/);
  const ei = fsec(/【\s*을\s*구\s*】/, /소\s*유\s*권\s*이\s*외/);
  const ti = fsec(/【\s*표\s*제\s*부\s*】/, /(?:건\s*물\s*의\s*표\s*시|토\s*지\s*의\s*표\s*시|표\s*시\s*번\s*호)/);
  let gapNoTitle = false;
  if (gi < 0) { const m = /(?:^|\s)\d{1,3}\s+소\s*유\s*권\s*(?:보\s*존|이\s*전)/.exec(ei > 0 ? s.slice(0, ei) : s); if (m) { gi = Math.max(0, m.index - 1); gapNoTitle = true; } }   // 갑구 제목을 통째로 못 읽어도 첫 소유권 줄부터
  const sec = (a, b) => a < 0 ? '' : s.slice(a, b > a ? b : undefined);
  const unread = [];
  const rows = (part, name) => {
    const out = [], ms = [];
    let m; ROW.lastIndex = 0;
    while ((m = ROW.exec(part))) {
      const lead = m[0].length - m[0].replace(/^\s+/, '').length;
      ms.push({ i: m.index + lead, end: ROW.lastIndex, no: m[1], purpose: m[2].replace(/\s+/g, ''), at: `${m[3]}-${pad2(m[4])}-${pad2(m[5])}`, okDate: realDay(m[3], m[4], m[5]), raw: `${m[3]}년 ${+m[4]}월 ${+m[5]}일` });
    }
    /* 못 나눈 줄: 순위번호 + 권리 이름이 보이는데 ROW 로 나뉜 줄 시작이 아닌 곳 */
    const starts = ms.map(x => x.i);
    let c; CAND.lastIndex = 0;
    while ((c = CAND.exec(part))) {
      const at = c.index + (c[0].length - c[0].replace(/^\s+/, '').length);
      if (/^\s*[년월일호]/.test(part.slice(at + c[1].length, at + c[1].length + 2))) continue;
      /* 권리자 칸 안의 주소·번호를 줄 시작으로 보지 않음(12/24 대표 실제 PDF: 채무자 주소 끝의 아파트 동-호수 뒤 '근저당권자'가 '을구 (동-호수)번 줄'로 잡혀 판독 불가):
         ① 권리자 이름표(근저당권자·전세권자·지상권자 — 주소 번지 '…1가 9' 뒤에 와도) ② 순위번호로 있을 수 없는 번호(본번 200 넘음·부기 50 넘음·읽은 줄보다 10 넘게 큼) */
      if (/^[가-힣]{0,2}자(?![가-힣])/.test(part.slice(c.index + c[0].length, c.index + c[0].length + 4))) continue;   // '근저당'+'권자' · '전세권'+'자'
      { const nn = c[1].split('-'), mx = ms.reduce((v, x) => Math.max(v, +x.no.split('-')[0]), 0); if (+nn[0] > 200 || (nn[1] && +nn[1] > 50) || (mx && +nn[0] > mx + 10)) continue; }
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
      /* 순위번호를 못 읽은 줄이 앞 줄에 붙음: 몸통 안에 '권리 이름 + 날짜'(새 줄의 시작 모양)가 있으면 못 읽은 줄 — 말소 줄에 살아 있는 근저당이 붙어 사라지던 것(12/24 화면 시험) */
      { const br = /(?:^|\s)(?:[^\s\d]{1,2}\s+)?(근저당권설정|저당권설정|전세권설정|주택임차권|임차권설정|가압류|압류|가처분|임의경매개시결정|강제경매개시결정|소유권이전청구권가등기|소유권이전|지분이전|신탁)\s+(\d{4})\s*년\s*\d{1,2}\s*월/.exec(body);
        if (br) unread.push({ sec: name, no: x.no, purpose: br[1], t: `${name === 'eul' ? '을구' : '갑구'} ${x.no}번 다음 줄(${br[1]} — 순위번호를 못 읽음)` }); }
      if ((body.match(/채권최고액|전세금|임차보증금|청구금액/g) || []).length >= 2) unread.push({ sec: name, no: x.no, purpose: '다음 줄과 붙어 읽힘' });   // 두 줄이 한 줄로 붙음(다음 줄 번호를 못 읽음)
      const h = HOLDER.exec(body);
      const cause = /(임의경매로\s*인한\s*매각|강제경매로\s*인한\s*매각|협의분할에\s*의한\s*상속|신탁재산의\s*귀속|매매|증여|상속|신탁|공매|판결|교환|재산분할|설정계약|해지|해제|가압류결정|압류|임차권등기명령|경매개시결정)/.exec(body);
      /* 공동 소유(지분): '공유자 지분 2분의 1 홍길동 …' 또는 '공유자 홍길동 지분 2분의 1' */
      const owners = []; let sm; SHARE.lastIndex = 0;
      while ((sm = SHARE.exec(body))) {
        const aft = /^\s*(?:공유자\s*)?((?:주식회사\s*)?[가-힣]{2,12}(?:주식회사)?)/.exec(body.slice(SHARE.lastIndex)), bef = /(?:공유자|소유자)\s+([가-힣]{2,12})\s*$/.exec(body.slice(Math.max(0, sm.index - 24), sm.index));
        const nm = aft && !/^(?:공유자|소유자|지분|주소|서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주)/.test(aft[1]) ? aft[1] : bef ? bef[1] : '';
        owners.push({ name: nm, num: +sm[2], den: +sm[1] });
      }
      const cut2 = [], cutK = {}; let em; const EMB = /(\d+(?:-\d+)?)번\s*([가-힣]{0,20}?)등기\s*말소(?!\s*회복)/g;
      while ((em = EMB.exec(body))) { cut2.push(em[1]); cutK[em[1].split('-')[0]] = em[2]; }
      /* 공동담보: 같은 빚을 다른 부동산과 함께 담보로 잡은 근저당 — 금액은 그대로 두되 '공동담보목록 미확인'으로 따로 표시(ChatGPT #495 S036~040) */
      const jm = /공\s*동\s*담\s*보(?:\s*목\s*록)?\s*((?:제\s*)?[0-9]{1,4}\s*[-–]\s*[0-9]{1,6}\s*호|(?:[가-힣]{0,6}\s*)?제\s*[0-9]{1,6}\s*호)?/.exec(body);
      /* 신탁 줄: 수탁자(신탁회사 또는 개인)·신탁원부 번호 — 원부 내용은 등기부에 없어서 따로 확인 필요 */
      const tm = /수탁자\s+((?:주식회사|\(주\))?\s*[가-힣A-Za-z0-9()]{1,24}(?:\s*주식회사)?)/.exec(body), dm = /신탁\s*원부\s*((?:제\s*)?[0-9]{2,4}\s*[-–]\s*[0-9]{1,6}\s*호|(?:[가-힣]{0,6}\s*)?(?:제\s*)?[0-9]{1,6}\s*호|[가-힣]{1,6}\s*호)?/.exec(body);
      const pur = x.purpose.replace(/^(\d+(?:-\d+)?번)([가-힣]{2,4})(지분)/, (q0, a, b, d) => a + jgMaskName(b) + d);   // '2번홍길동지분전부이전' → 이름 가림
      out.push({ no: x.no, purpose: pur, at: x.okDate ? x.at : '', badDay: x.okDate ? '' : x.raw, joint: jm ? { list: jm[1] ? jm[1].replace(/\s+/g, '') : '', src: jm[0].replace(/\s+/g, ' ').trim().slice(0, 40) } : null,
        trustee: tm ? tm[1].trim() : '', deed: dm ? (dm[1] || '').replace(/\s+/g, '') : '', deedSaid: !!dm, cause: cause ? cause[1].replace(/\s+/g, ' ') : '', amount: amount, amtBad: amtBad, holder: h ? h[2].trim() : '', role: h ? h[1] : '', owners: owners, cut: cut2, cutK: cutK,
        trust: !/귀속/.test(body) && !/보존|말소|변경|경정/.test(x.purpose) && (/신탁/.test(x.purpose) || /소유권이전|지분.*이전/.test(x.purpose)) && (/신탁원부/.test(body) || /수탁자/.test(body) || !!(cause && cause[1] === '신탁')),
        ends: /신탁재산의\s*귀속/.test(body) || /신탁재산의귀속/.test(x.purpose), struck: /⟪말소선⟫/.test(raw.slice(0, 40)), cancelled: false });
    });
    /* 순서대로: 'N번…말소' → 그 순위(N, N-1…)를 지움 · 'N번…회복'(말소회복) → 지웠던 N번을 다시 살림 · 줄 안의 'N번…등기말소'(신탁재산의 귀속 등)도 지움 */
    const hit = (y, n) => y.no === n || (n.indexOf('-') < 0 && y.no.split('-')[0] === n);
    const isAct = y => /^\d+(?:-\d+)?번/.test(y.purpose) && /(말소|회복)/.test(y.purpose);
    out.forEach(x => {
      const c1 = /^(\d+(?:-\d+)?)번.*?(말소회복|회복|말소)/.exec(x.purpose);
      if (c1 && c1[2] === '말소') { out.forEach(y => { if (y !== x && hit(y, c1[1]) && !isAct(y)) y.cancelled = true; }); x.cancelled = true; x.rec = 1; }
      else if (c1) { out.forEach(y => { if (y !== x && hit(y, c1[1]) && !isAct(y)) { y.cancelled = false; y.restored = 1; } }); x.cancelled = true; x.rec = 1; x.restore = c1[1]; }
      (x.cut || []).forEach(n => out.forEach(y => { if (y !== x && hit(y, n) && !isAct(y)) y.cancelled = true; }));
      /* 신탁재산의 귀속 줄인데 'N번 신탁등기말소' 번호를 못 읽었으면 → 그보다 앞 순위의 신탁은 끝난 것(번호가 있으면 그 번호만 지움) */
      if (x.ends && !(x.cut || []).length) out.forEach(y => { if (y !== x && +y.no.split('-')[0] < +x.no.split('-')[0] && (y.trust || jgTypeOf(y.purpose) === 'trust')) y.cancelled = true; });
    });
    /* 부기(N-1) 변경·이전·경정: 원래 줄을 바꾸는 기록 — 채권최고액이 바뀌면 원래 줄 금액을 바꾸고, 새 권리로 세지 않음 */
    out.forEach(x => {
      if (!/-/.test(x.no) || !/(변경|이전|경정)/.test(x.purpose) || /소유권이전/.test(x.purpose) && !/^\d+(?:-\d+)?번/.test(x.purpose)) return;
      const base = out.find(y => y.no === x.no.split('-')[0]);
      if (base && x.amount && /변경/.test(x.purpose)) { base.amount = x.amount; base.amtBad = false; }
      x.sub = 1; if (x.amount) x.cancelled = true;
    });
    return out;
  };
  const gapPart = sec(gi, ei > gi ? ei : -1), eulPart = sec(ei, -1);
  const gap = rows(gapPart, 'gap'), eul = rows(eulPart, 'eul');
  /* ---------- 판독 상태(빠진 칸이 있으면 '안전'으로 보이지 않게) ---------- */
  const miss = [], add = (k, t) => { if (!miss.some(z => z.k === k && z.t === t)) miss.push({ k: k, t: t || QMISS[k] }); };
  const ns = (tail + ' ' + s).replace(/\s+/g, '');
  const eulNone = /을구\)?[^가-힣0-9]{0,6}기록사항없음/.test(ns) || /소유권이외의권리에관한사항\)?[^가-힣0-9]{0,6}기록사항없음/.test(ns);
  if (ti < 0) add('title');
  if (gi < 0) add('gap');
  else if (!gap.length) add('gapRows');
  if (ei < 0) { if (!eulNone) add('eul'); }
  else if (!eul.length && !/기록사항없음/.test(eulPart.replace(/\s+/g, ''))) add('eulRows');
  /* '말소사항 포함' 등기부는 순위번호(본번)가 1부터 빠짐없이 이어져요 → 빠진 번호 = 못 읽은 줄 */
  /* 빠진 번호라도 다른 줄이 'N번 …말소'(또는 신탁재산의 귀속 '2번 신탁등기말소')로 지운 번호면 → 말소된 줄(사진 판독은 줄 그어진 글자를 깨뜨려 읽어요) — 못 읽은 줄이 아님.
     지운 기록은 없는데 그 자리에 줄 그어진 글자만 보이면 → 말소로 단정하지 않고 '확인 필요'(근거가 엇갈리면 위험도 안전도 아님) */
  /* '현재 유효사항'만 뗀 등기부는 지워진 번호가 원래 빠져 있어요. 그 밖(말소사항 포함 · 제목을 못 읽은 사진)은 빠진 번호 = 못 읽은 줄로 봐요 —
     사진에서 '(말소사항 포함)' 제목이 깨져 읽히면 빠진 근저당 줄을 그냥 넘기던 틈을 막음 */
  const withCut = /말\s*소\s*사\s*항\s*포\s*함/.test(s) || !/현\s*재\s*유\s*효\s*사\s*항/.test(s);
  const secRefs = {};
  [['gap', gap, gapPart], ['eul', eul, eulPart]].forEach(([nm, a, part]) => {
    const refs = secRefs[nm] = {};
    a.forEach(x => { const c1 = /^(\d+)(?:-\d+)?번(.*?)(?:등기)?말소/.exec(x.purpose); if (c1 && !/말소회복/.test(x.purpose)) refs[c1[1]] = c1[2] || '권리'; (x.cut || []).forEach(n => { const k = String(n).split('-')[0]; refs[k] = (x.cutK || {})[k] || '권리'; }); });
    a.forEach(x => { const c2 = /^(\d+)(?:-\d+)?번.*?회복/.exec(x.purpose); if (c2) delete refs[c2[1]]; });   // 말소회복된 번호는 다시 살아 있음
    const ns0 = a.map(x => +x.no.split('-')[0]).filter(n => n > 0); if (!ns0.length) return;
    const mx = Math.max.apply(null, ns0);
    for (let i = 1; i <= mx; i++) if (ns0.indexOf(i) < 0) {
      if (refs[i]) a.push({ no: String(i), purpose: `말소된 줄(${String(refs[i]).replace(/등기$/, '').slice(0, 12) || '권리'})`, at: '', cancelled: true, ghost: 1, owners: [], cut: [], cause: '', amount: '', holder: '', role: '' });
      else if (!withCut && !/⟪말소선⟫/.test(part)) continue;                // '현재 유효사항'만 뗀 등기부는 지워진 번호가 원래 빠져 있어요
      else if (new RegExp('(?:^|\\s)' + i + '(?:-\\d+)?\\s+⟪말소선⟫').test(part)) add('strike', `${nm === 'eul' ? '을구' : '갑구'} ${i}번 줄 — 줄이 그어져 보이지만 이를 지운 기록을 찾지 못했어요`);
      else unread.push({ sec: nm, no: String(i), purpose: '번호 없음' });
    }
    let sm; const SM = /(?:^|\s)(\d{1,3})(?:-\d{1,3})?\s+⟪말소선⟫/g;
    while ((sm = SM.exec(part))) { const n = +sm[1]; if (n > 0 && n <= 200 && ns0.indexOf(n) < 0 && n > mx && !refs[n]) add('strike', `${nm === 'eul' ? '을구' : '갑구'} ${n}번 줄 — 줄이 그어져 보이지만 이를 지운 기록을 찾지 못했어요`); }
    a.sort((x, y) => (+x.no.split('-')[0] - +y.no.split('-')[0]) || ((+x.no.split('-')[1] || 0) - (+y.no.split('-')[1] || 0)));
  });
  /* 첫 줄 앞 글자: 그 앞 번호가 모두 '지운 기록이 있는 말소된 줄'이면 그 줄의 깨진 글자 — 못 읽은 줄이 아님 */
  const lead = { gap: gap, eul: eul };
  for (let i = unread.length - 1; i >= 0; i--) { const u = unread[i]; if (u.no !== '첫') continue; const a = lead[u.sec] || [], live = a.filter(x => !x.ghost); const first = live.length ? Math.min.apply(null, live.map(x => +x.no.split('-')[0])) : 0; let all = first > 1; for (let n = 1; n < first; n++) if (!a.some(x => x.ghost && +x.no === n)) all = false; if (all) unread.splice(i, 1); }
  /* 못 나눈 줄이라도 그 번호를 다른 줄이 'N번 …말소'로 지웠으면(말소회복 없음) 지워진 줄 — 내용을 몰라도 지금 효력은 없음(줄 그어진 글자가 깨져 읽힌 것) */
  const struckIn = { gap: /⟪말소선⟫/.test(gapPart), eul: /⟪말소선⟫/.test(eulPart) };   // 두 근거(그림의 취소선 + 지운 기록)가 같이 있을 때만 — 숫자 오독으로 엉뚱한 번호를 지우지 않게
  for (let i = unread.length - 1; i >= 0; i--) { const u = unread[i], n = String(u.no).split('-')[0]; if (struckIn[u.sec] && /^\d+$/.test(n) && !/붙어/.test(u.purpose) && (secRefs[u.sec] || {})[n]) unread.splice(i, 1); }
  unread.forEach(u => u.t ? add('rows', u.t) : add('rows', `${u.sec === 'eul' ? '을구' : '갑구'} ${u.no}번 줄(${u.purpose.replace(/^\d+(?:-\d+)?번/, '').slice(0, 12)})`));
  gap.concat(eul).forEach(x => { if (!x.at && !x.ghost) add('rows', `${x.no}번 줄 날짜${x.badDay ? `(${x.badDay} — 달력에 없는 날)` : ''}`); });
  eul.forEach(x => { if (x.cancelled || x.sub) return; const t = jgTypeOf(x.purpose); if ((t === 'mortgage' || t === 'lease') && (!x.amount || x.amtBad)) add('amt', `을구 ${x.no}번 ${t === 'lease' ? '임차보증금' : /전세권/.test(x.purpose) ? '전세금' : '채권최고액'}`); });
  if (!/이\s*하\s*여\s*백/.test(s + ' ' + tail) && !tail && !(pg && !pg.lost.length && pg.seenLast)) add('end');   // 쪽 꼬리 'M/M'까지 다 보이면 끝까지 있는 것
  if (pg) {
    if (pg.lost.length && pg.lost.length < pg.tot) pg.lost.forEach((n, i) => { const z = pg.lostSec[i], k = { title: 'pageTitle', sum: 'pageSum', gap: 'pageGap', eul: 'pageEul' }[z] || 'page'; add(k, `${n}쪽(전체 ${pg.tot}쪽 중${z ? ` · ${SECN[z]}` : ''})`); });
    pg.part.forEach(z => { const k = { title: 'pageTitle', sum: 'pageSum', gap: 'pageGap', eul: 'pageEul' }[z.sec] || 'page'; add(k, `${z.n}쪽 가운데(${SECN[z.sec] || '어느 칸인지 모름'}) — 사진에 빠져 있어요`); });
  } else {
  const pm = []; let pq; const PG = /(?:^|\s)(\d{1,2})\s*\/\s*(\d{1,2})(?=\s|$)/g; while ((pq = PG.exec(s + ' ' + tail))) { if (/지분\s*$/.test((s + ' ' + tail).slice(Math.max(0, pq.index - 6), pq.index + 1))) continue; const a = +pq[1], b = +pq[2]; if (a >= 1 && b >= 2 && a <= b) pm.push([a, b]); }
  if (pm.length >= 2) { const tot = Math.max.apply(null, pm.map(p => p[1])), seen = {}; pm.filter(p => p[1] === tot).forEach(p => { seen[p[0]] = 1; }); const lost = []; for (let i = 1; i <= tot; i++) if (!seen[i]) lost.push(i); if (lost.length && lost.length < tot) add('page', `${lost.join('·')}쪽(전체 ${tot}쪽 중)`); }
  }
  /* 재구성본 맨 뒤 '주요 등기사항 요약'과 본문 판독이 엇갈리면 '확인 필요'(요약은 참고용 — 본문을 대신하지 않고 맞춰 보는 데만 써요) */
  if (tail) {
    const tn = tail.replace(/\s+/g, ''), roles = (tn.match(/\((소유자|공유자)\)/g) || []);
    const liveG = gap.filter(x => !x.cancelled && !x.sub && !x.rec), liveE = eul.filter(x => !x.cancelled && !x.sub && !x.rec);
    const lastOwn = liveG.filter(x => FULLOWN.test(x.purpose) && !/가등기/.test(x.purpose)).pop();
    const coNow = !!lastOwn && (lastOwn.role === '공유자' || (lastOwn.owners || []).length >= 2) || liveG.some(x => /지분/.test(x.purpose) && !/전원지분/.test(x.purpose) && lastOwn && +x.no.split('-')[0] > +lastOwn.no.split('-')[0]);
    if (roles.length && lastOwn && (roles.some(r => /공유자/.test(r)) !== coNow)) add('cross', '맨 뒤 요약 쪽의 소유 형태(단독·공동)가 본문과 달라요');
    const eS = /\(근\)저당권및전세권등(?:\(을구\))?(.*)$/.exec(tn);
    if (eS) { const lienS = /(근저당권설정|저당권설정|전세권설정|임차권)/.test(eS[1]), lienB = liveE.some(x => ['mortgage', 'lease'].indexOf(jgTypeOf(x.purpose)) >= 0);
      if (lienS && !lienB) add('cross', '맨 뒤 요약 쪽에는 근저당·전세권이 있는데 본문에서 찾지 못했어요');
      else if (/기록사항없음/.test(eS[1]) && !lienS && lienB) add('cross', '맨 뒤 요약 쪽에는 을구 기록이 없다는데 본문에는 근저당·전세권이 보여요'); }
    const gS = /소유지분을제외한소유권에관한사항(.*?)(?:3\.|\(근\)저당권|$)/.exec(tn);
    if (gS && /(압류|가처분|경매개시|신탁|가등기)/.test(gS[1].replace(/신탁재산의귀속/g, ''))) {
      const any = liveG.some(x => /(압류|가처분|경매|신탁|가등기)/.test(x.purpose) || x.trust);
      if (!any) add('cross', '맨 뒤 요약 쪽에 압류·신탁 같은 기록이 있는데 본문에서 찾지 못했어요');
    }
  }
  if ((o.weak || []).length) add('ocr', `${o.weak.join('·')}쪽 글자가 흐려요`);
  const mix = docMix(raw0);
  if (mix.k) add('mix', `${mix.why} — 다른 집 등기부가 섞였는지 확인 필요`);
  /* 갑구는 찾았는데 줄을 하나도 못 나눴어도(날짜를 못 읽은 줄만 있음) 등기부로 보고 '판독 불가'로 — '등기부가 아니에요'로 돌려보내지 않음 */
  return { mix: mix.k, ok: gi >= 0 && (gap.length > 0 || unread.some(u => u.sec === 'gap')), asof: asofM ? `${asofM[1]}-${pad2(asofM[2])}-${pad2(asofM[3])}` : '', gap: gap, eul: eul, q: { ok: !miss.length, miss: miss, eulNone: eulNone } };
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
  const own = liveG.filter(x => FULLOWN.test(x.purpose) && !/가등기/.test(x.purpose));
  const last = own[own.length - 1], li = last ? liveG.indexOf(last) : -1;
  /* 지분만 따로 옮긴 줄은 마지막 전체 이전 뒤의 것만(그 앞 지분 기록은 이미 전체 이전으로 정리됨) · '공유자 전원 지분 전부 이전'은 전체 이전 */
  const shareRows = liveG.filter((x, i) => i > li && /지분/.test(x.purpose) && !/전원지분/.test(x.purpose));
  if (last && last.holder && /전원지분/.test(last.purpose)) { sum.owner = jgMaskName(last.holder); sum.ownerAt = last.at || ''; }
  const grp = last ? own.filter(x => x.no === last.no || (x.at && x.at === last.at && x.purpose === last.purpose)) : [];
  const owners = [];
  grp.forEach(x => (x.owners || []).forEach(w => owners.push({ name: jgMaskName(w.name), num: w.num, den: w.den })));
  sum.co = owners.length >= 2 || grp.some(x => x.role === '공유자') || shareRows.length > 0;
  sum.owners = owners;
  const extra = [];
  if (sum.co) {
    if (owners.length) sum.owner = owners.map(w => `${w.name || '이름 확인 필요'}(지분 ${w.den}분의 ${w.num})`).join(' · ');
    const tot = owners.reduce((v, w) => v + (w.den > 0 ? w.num / w.den : 0), 0);
    if (shareRows.length || !owners.length || Math.abs(tot - 1) > 0.001) extra.push({ k: 'share', t: QMISS.share + (shareRows.length ? '(지분이 따로 옮겨진 기록이 있어요)' : '') });
  }
  sum.other = liveG.concat(liveE).filter(x => jgTypeOf(x.purpose) === 'other' && !/(등기명의인표시|경정|변경|소유권보존|지분)/.test(x.purpose)).map(x => ({ no: x.no, purpose: x.purpose, at: x.at }));
  sum.amtMiss = liveE.filter(x => { const t = jgTypeOf(x.purpose); return (t === 'mortgage' || t === 'lease') && (!x.amount || x.amtBad); }).length;
  sum.q = reg.q ? { ok: reg.q.ok && !extra.length, miss: (reg.q.miss || []).concat(extra), eulNone: !!reg.q.eulNone } : null;
  sum.unsure = !!(sum.q && !sum.q.ok && sum.q.miss.some(z => QSOFT.indexOf(z.k) < 0));
  /* ① 문서 판독 상태(완료·일부·불가) — 권리 상태·거래 위험과 따로(ChatGPT 12/23 13:09 검토 (2)) */
  sum.readSt = !sum.q ? '' : sum.q.ok ? '완료' : (G0.length + E0.length) ? '일부' : '불가';
  /* ② 권리별 상태(유효·말소·회복·미확인) — 줄마다. 말소는 그 권리의 상태일 뿐 문서 전체 상태가 아님 */
  const all = (Array.isArray(reg.gap) ? reg.gap.map(x => [x, 'gap']) : []).concat(Array.isArray(reg.eul) ? reg.eul.map(x => [x, 'eul']) : []);
  sum.rights = all.filter(p => p[0] && typeof p[0] === 'object' && !p[0].sub).map(([x, sec]) => {
    const t = jgTypeOf(x.purpose), money = sec === 'eul' && (t === 'mortgage' || t === 'lease');
    const st = x.rec ? (x.restore ? '회복 기록' : '말소 기록') : x.cancelled ? '말소' : (!x.at || (money && (!x.amount || x.amtBad))) ? '미확인' : x.restored ? '유효(회복됨)' : '유효';
    return { sec: sec, no: x.no, purpose: x.purpose, at: x.at || '', st: st, amt: money ? jgWon(x.amount) : 0, joint: !!x.joint, trust: !!x.trust };
  });
  /* 공동담보: 금액은 채권최고액 그대로(이 집에 걸린 최대 금액) — 다른 담보 물건·실제 남은 빚은 등기부만으로 모름 */
  sum.joint = liveE.filter(x => x.joint && jgTypeOf(x.purpose) === 'mortgage').map(x => ({ no: x.no, purpose: x.purpose, at: x.at, amt: jgWon(x.amount), list: (x.joint && x.joint.list) || '', src: (x.joint && x.joint.src) || '공동담보' }));
  /* 신탁: 지금 살아 있는 신탁 줄 · 수탁자 이름(신탁회사인지 개인인지) · 신탁원부 번호 · 신탁 전후 권리 · 지워진 과거 신탁 */
  const tLive = liveG.filter(x => x.trust || jgTypeOf(x.purpose) === 'trust'), tOld = G0.filter(x => x.cancelled && (x.trust || jgTypeOf(x.purpose) === 'trust'));
  if (tLive.length) {
    const tr = tLive[tLive.length - 1], who = tr.trustee || (tr.role === '수탁자' ? tr.holder : '');
    const corp = /(주식회사|\(주\)|신탁|은행|금융|자산)/.test(who), tAt = tr.at || '';
    const side = (a, before) => a.filter(x => x.at && tAt && (before ? x.at < tAt : x.at > tAt)).map(x => ({ no: x.no, purpose: x.purpose, at: x.at, amt: jgWon(x.amount) }));
    const rights = liveE.filter(x => ['mortgage', 'lease'].indexOf(jgTypeOf(x.purpose)) >= 0);
    sum.trust = { at: tAt, no: tr.no, who: who ? jgMaskName(who) : '', corp: corp, whoT: who ? (corp ? `수탁자 ${jgMaskName(who)}(신탁회사)` : `수탁자 ${jgMaskName(who)}(개인 또는 일반 법인일 수 있어요)`) : '수탁자(등기부에서 이름을 읽지 못했어요)',
      deed: tr.deed || '', deedSaid: !!tr.deedSaid, before: side(rights, true), after: side(rights, false), old: tOld.length, again: tOld.length > 0,
      change: G0.some(x => /수탁자/.test(x.purpose) && /(변경|경질|이전)/.test(x.purpose)) || liveG.some(x => x !== tr && x.trustee && tr.trustee && x.trustee !== tr.trustee),
      sale: liveG.some(x => /공매/.test(x.cause || '')), docs: false };
    sum.flags.trust = true;
  } else sum.trust = null;
  /* 자동 입력 금지 신호: 판독 불완전 또는 신탁(우선수익권은 을구에 안 나와서 '선순위 0원'으로 칠 수 없음) */
  /* 표제부 일부가 빠지면 권리(갑구·을구) 판단은 그대로지만 '어떤 집인지'(대상)를 다 확인하지 못해 선순위 칸 자동 입력(0원 포함)은 하지 않음(ChatGPT #279 12/24 P0) */
  sum.idUnsure = !!(sum.q && !sum.q.ok && sum.q.miss.some(z => QSOFT.indexOf(z.k) >= 0 && z.k !== 'pageSum'));
  sum.fillBlock = sum.unsure || !!sum.trust || sum.idUnsure;
  /* 지금은 효력이 없는 말소 기록(줄 그어진 줄·'N번 …말소'·신탁재산의 귀속) — '없어요'와 함께 '말소된 기록이 있어요'로 알려 줘요(12/24 대표 실제 사진: 말소된 신탁을 위험으로 잘못 보임) */
  const oldK = { trust: 0, jeonse: 0, mort: 0, seize: 0 };
  all.forEach(([x]) => { if (!x || typeof x !== 'object' || x.sub) return; const p0 = String(x.purpose || ''); const p = x.rec ? p0.replace(/^\d+(?:-\d+)?번/, '') : p0;
    if (!(x.rec || (x.cancelled && !x.ghost)) && !x.ends) return;
    if (x.ends || /신탁/.test(p) || (x.cancelled && x.trust)) oldK.trust = 1;
    if (/전세권/.test(p)) oldK.jeonse = 1; if (/저당/.test(p)) oldK.mort = 1; if (/압류|가처분/.test(p)) oldK.seize = 1; });
  sum.oldRec = oldK;
  return sum;
}
/* 개인정보 안내 — 실제로 쓴 경로에 맞춰서만(ChatGPT 12/23 13:09 (3)): o.src 'server' 업체 열람 · o.ai 외부 AI 설명에 비식별 요약을 보냄 · 그 밖 = 이 기기 안에서만 읽음 */
function privacyNote(o) {
  o = o || {};
  const tail = ' 표 모양이 특이하면 잘못 읽을 수 있으니 원본과 꼭 맞춰 보세요. 법률 판단이 아닌 참고 정보예요.';
  if (o.src === 'server') return '등기 바로 확인(열람) 결과를 이 화면에 한 번 보여 드린 거예요. 열람 결과는 이름을 가린 줄만 받았고 저장하지 않아요.' + tail;
  if (o.ai) return '올린 파일은 이 기기 안에서 읽었어요. AI 설명을 요청한 경우에만 이름·주민번호·주소·고유번호를 지운 권리 요약(종류·날짜·금액·상태)을 보내고, 파일 원본은 보내지 않아요.' + tail;
  return '올린 등기부 파일을 이 기기 안에서 읽어 만든 정보예요. 이 화면은 파일·이름·주민번호를 서버로 보내지 않아요.' + tail;
}
/** 외부 AI·독립 검증 어댑터용 비식별 입력(정답 없음): 이름·주소·고유번호·주민번호 없이 권리 줄의 종류·날짜·금액·상태와 판독 상태만. 이 함수는 아무 데도 보내지 않아요 */
function aiInput(reg) {
  const sum = regSum(reg);
  return { v: 1, asof: sum.asof, read: { st: sum.readSt || '', miss: sum.q ? sum.q.miss.map(z => z.t.replace(/[가-힣]\*+[가-힣]?/g, '○')) : [] },
    rights: (sum.rights || []).map(x => ({ sec: x.sec === 'eul' ? '을구' : '갑구', no: x.no, kind: jgTypeOf(x.purpose), purpose: x.purpose.replace(/^(\d+(?:-\d+)?번)[가-힣*]{1,6}(지분)/, '$1$2'), at: x.at, st: x.st, amtMan: x.amt || 0, joint: x.joint, trust: x.trust })),
    co: !!sum.co, shares: (sum.owners || []).map(w => [w.num, w.den]), joint: (sum.joint || []).length, trust: sum.trust ? { at: sum.trust.at, corp: sum.trust.corp, deedSaid: sum.trust.deedSaid, before: sum.trust.before.length, after: sum.trust.after.length, again: sum.trust.again, change: sum.trust.change } : null,
    seniorMan: sum.senior, unsure: sum.unsure, fillBlock: sum.fillBlock };
}
/** 진단 한 장(assets/diag.js 모양). sum = regSum(또는 jgParseReg) 결과, o = { dep 보증금(만원, 기기에만), base 사이트 주소 }.
    판독 상태(sum.q)에 읽지 못한 곳이 있으면 '괜찮아요'·'없어요'·0원을 보여 주지 않고 '판독 불가 — 원본 확인 필요'(engine #279 12/23 P0) */
function regReport(sum, o) {
  o = o || {}; const F = sum.flags || {}, dep = Number(o.dep) || 0, items = [];
  const Q = sum.q || null, miss0 = Q && !Q.ok ? Q.miss || [] : [], miss = miss0.filter(z => QSOFT.indexOf(z.k) < 0), soft = miss0.filter(z => QSOFT.indexOf(z.k) >= 0), unsure = miss.length > 0;
  const mk = ks => miss.some(z => ks.indexOf(z.k) >= 0);
  const gapUnk = mk(['gap', 'gapRows', 'page', 'pageGap', 'end', 'ocr', 'strike', 'cross', 'mix']) || miss.some(z => z.k === 'rows' && /^갑구/.test(z.t));
  const eulUnk = mk(['eul', 'eulRows', 'page', 'pageEul', 'end', 'ocr', 'amt', 'strike', 'cross', 'mix']) || miss.some(z => z.k === 'rows' && !/^갑구/.test(z.t)) || (sum.amtMiss > 0);
  const missT = miss.map(z => z.t).join(' · ');
  const readSt = sum.readSt || (unsure ? '일부' : Q ? '완료' : ''), readV = readSt === '불가' ? '판독 불가 — 원본 확인 필요' : '판독 불완전(일부만 읽음) — 원본 확인 필요';
  if (unsure) items.push({ id: 'read', t: '문서 판독 상태', lv: 'n', v: readV, s: `읽지 못한 곳: ${missT}. 이 부분은 '없음'이나 0원으로 치지 않았어요.`,
    why: ['사진·스캔이 흐리거나, 쪽이 빠졌거나, 표 모양이 달라 일부를 읽지 못하면 위험 신호를 놓칠 수 있어요.', '그래서 다 읽지 못한 등기부는 안전하다고 보여 드리지 않아요. 인터넷등기소에서 받은 PDF 원본(말소사항 포함, 전체 쪽)을 다시 올리거나 원본을 직접 확인해 주세요.'] });
  if (!unsure && soft.length) items.push({ id: 'readSoft', t: '문서 판독 상태', lv: 'n', v: '일부 판독 — 갑구·을구는 끝까지 읽었어요', s: `빠진 곳: ${soft.map(z => z.t).join(' · ')}. 이 쪽에는 집주인·빚 같은 권리 기록이 없어서 아래 위험 판단에는 영향이 없지만, 집 주소·동·호수·면적은 원본으로 맞춰 보세요.`,
    why: ['표제부는 어떤 집인지(주소·구조·면적)를, 요약 쪽은 본문을 줄여 다시 적은 것이에요. 권리(집주인·근저당·압류·신탁)는 갑구·을구에만 적혀요.'] });
  const recent = sum.ownerAt && sum.asof ? (jgT(sum.asof) - jgT(sum.ownerAt)) / 864e5 < 92 : false;
  if (sum.co) items.push({ id: 'own', t: '집주인(갑구 소유자)', lv: 'y', v: sum.owner ? `공동 소유 · ${sum.owner}` : '공동 소유 — 지분 확인 필요',
    s: '여러 사람이 함께 가진 집이에요. 계약은 공유자 모두(또는 정식 위임을 받은 사람)와 해야 하고, 지분은 원본으로 꼭 맞춰 보세요.',
    why: ['공동 소유 집은 한 사람과만 계약하면 나중에 다른 공유자가 문제를 삼을 수 있어요.', '임대는 보통 지분의 과반수 동의가 필요해요. 계약서에 공유자 모두의 이름·도장을 받는 게 안전해요.'] });
  else items.push({ id: 'own', t: '집주인(갑구 소유자)', lv: sum.owner ? (recent ? 'y' : 'g') : 'n', v: sum.owner ? `${Q ? '단독 소유 · ' : ''}${sum.owner}${sum.ownerAt ? ` · ${sum.ownerAt.slice(0, 7).replace('-', '.')}부터` : ''}` : '읽지 못했어요',
    s: sum.owner ? (recent ? '최근 3개월 안에 집주인이 바뀌었어요. 계약서의 임대인과 같은 사람인지 꼭 맞춰 보세요.' : '계약서의 임대인 이름과 같은지 맞춰 보세요(이름은 이 화면에서도 가려서 보여 드려요).') : '등기부의 소유자 줄을 찾지 못했어요. 원본에서 직접 확인해 주세요.',
    why: ['등기부 갑구 맨 아래쪽 소유권 이전 줄의 소유자가 지금 집주인이에요.', '계약은 반드시 이 사람(또는 정식 위임을 받은 사람)과 해야 해요.'] });
  const OLD = sum.oldRec || {};
  const nL = (sum.liens || []).length, JT = sum.joint || [], TR = sum.trust || null, lienTx = nL ? sum.liens.map(l => `${l.kind} ${l.amt ? man(l.amt) : '금액 확인 못 함'}${l.at ? ` (${l.at.replace(/-/g, '.')})` : ''}${l.kind === '근저당' && JT.some(j => j.at === l.at && j.amt === l.amt) ? ' · 공동담보' : ''}`).join(', ') : '';
  const lienWhy = ['근저당의 채권최고액은 은행이 경매 때 나보다 먼저 가져갈 수 있는 최대 금액이에요. 실제 남은 빚은 등기부에 나오지 않아 집주인·은행 확인서로만 알 수 있어요.', '집값(시세)에서 이 금액을 빼고도 내 보증금이 남는지 봐야 해요. 전세 안전 점검의 선순위 채권 칸에 이 합계를 넣어 계산해요.'];
  if (eulUnk) items.push({ id: 'lien', t: '선순위 채권(을구 근저당·전세권 등)', lv: 'n', v: nL && sum.senior > 0 ? `확인된 것만 ${man(sum.senior)} — 전체는 확인 못 함` : '확인 못 함',
    s: `${nL ? `읽은 것: ${nL}건 · ${lienTx}. ` : ''}을구를 끝까지 읽지 못해 합계를 확정할 수 없어요. 선순위 채권 칸에 자동으로 넣지 않았어요 — 원본 을구의 지워지지 않은 근저당·전세권 금액을 직접 더해 넣어 주세요.`, why: lienWhy });
  else if ((TR || F.trust) && !nL) items.push({ id: 'lien', t: '선순위 채권(을구 근저당·전세권 등)', lv: 'n', v: '을구에는 없어요 — 신탁 우선수익권은 확인 못 함',
    s: '신탁된 집은 대출해 준 곳이 을구 근저당 대신 신탁원부의 우선수익자로 들어가는 경우가 많아요. 그래서 을구가 비어 있어도 앞선 돈이 0원이라는 뜻이 아니에요. 선순위 채권 칸에 0원을 자동으로 넣지 않았어요.', why: lienWhy });
  else items.push({ id: 'lien', t: '선순위 채권(을구 근저당·전세권 등)', lv: nL ? 'y' : 'g', v: nL ? man(sum.senior) : '확인된 것 없음',
    s: nL ? `${nL}건 · ${lienTx}${dep > 0 ? ` · 내 보증금과 합치면 ${man(sum.senior + dep)}` : ''}${TR ? ' · 신탁 우선수익권은 따로 확인해야 해요' : ''}` : (Q && Q.eulNone ? '등기부에 을구 기록사항이 없다고 적혀 있어요.' : '지워지지 않은 근저당·전세권이 보이지 않아요.') + (OLD.jeonse || OLD.mort ? ` 말소된(지워진) ${[OLD.mort ? '근저당' : '', OLD.jeonse ? '전세권' : ''].filter(Boolean).join('·')} 기록은 있어요 — 지금은 효력이 없어요.` : ''), why: lienWhy });
  if (JT.length) items.push({ id: 'joint', t: '공동담보(다른 부동산과 함께 잡힌 근저당)', lv: 'y', v: `${JT.length}건 — 이 집 몫의 실제 빚은 알 수 없어요`,
    s: `${JT.map(j => `을구 ${j.no}번 ${j.purpose}(${j.at ? j.at.replace(/-/g, '.') + ' · ' : ''}채권최고액 ${j.amt ? man(j.amt) : '금액 확인 못 함'})${j.src ? ` — 원문: ${j.src}` : ''}`).join(', ')}. 같은 대출에 어떤 부동산이 함께 묶였는지(관련 물건)와 공동담보목록 내용은 아직 확인하지 않았어요. 실제 남은 빚을 짐작해 줄이지 않고 채권최고액 전액을 앞선 권리로 계산했어요.`,
    why: ['공동담보는 하나의 대출을 여러 부동산이 함께 책임지는 거예요. 경매 때 이 집에서 얼마를 먼저 가져갈지는 다른 물건의 값과 순서에 따라 달라져요.', '인터넷등기소에서 등기부를 뗄 때 "공동담보목록"을 함께 발급하면 묶인 물건을 볼 수 있어요. 실제 남은 대출은 집주인에게 은행 대출잔액 확인서를 받아 확인하세요.'] });
  const flag = (id, on, t, yes, no, why, unk) => items.push({ id: id, t: t, lv: on ? 'r' : unk ? 'n' : 'g', v: on ? '있어요' : unk ? '확인 못 함' : '없어요', s: on ? yes : unk ? '읽은 부분에는 보이지 않지만, 읽지 못한 곳이 있어 없다고 할 수 없어요. 원본에서 직접 확인해 주세요.' : no, why: why });
  flag('seize', F.seize, '압류·가압류·가처분', '집주인의 빚 때문에 집이 묶여 있어요. 계약 전이라면 정리(말소)된 것을 확인하기 전에는 계약하지 않는 게 안전해요.', '보이지 않아요.', ['압류·가압류가 있으면 경매로 넘어갈 수 있고, 세금 압류는 보증금보다 먼저 가져갈 수 있어요.'], gapUnk);
  flag('auction', F.auction, '경매개시결정', '이미 경매가 시작된 집이에요. 계약하면 보증금을 잃을 위험이 매우 커요.', '보이지 않아요.', ['경매가 시작된 뒤 들어온 세입자는 보호받기 어려워요.'], gapUnk);
  if (TR) items.push({ id: 'trust', t: '신탁', lv: 'r', v: TR.docs ? '있어요' : '있어요 — 신탁원부 확인 전',
    s: `${TR.at ? TR.at.replace(/-/g, '.') + ' · ' : ''}갑구 ${TR.no}번 · ${TR.whoT}${TR.deed ? ` · 원문: 신탁원부 ${TR.deed}` : TR.deedSaid ? ' · 원문에 신탁원부 표시' : ''}. 법적인 주인은 수탁자예요. 신탁원부를 아직 보지 않아 다음은 확인하지 못했어요: ① 누가 임대·매매 계약을 할 수 있는지 ② 수탁자·우선수익자 동의가 필요한지 ③ 우선수익권(먼저 돈 받을 권리) 금액 ④ 보증금을 누가 돌려주고 회수할 수 있는지.`
      + (TR.before.length ? ` 신탁 전에 설정된 권리: ${TR.before.map(x => `을구 ${x.no}번 ${x.purpose}(${x.at.replace(/-/g, '.')})`).join(', ')}.` : '')
      + (TR.after.length ? ` 신탁 뒤에 설정된 권리: ${TR.after.map(x => `을구 ${x.no}번 ${x.purpose}(${x.at.replace(/-/g, '.')})`).join(', ')} — 신탁원부에서 설정 근거를 맞춰 봐야 해요.` : '')
      + (TR.again ? ' 예전 신탁이 지워진 뒤 다시 신탁된 기록이 있어요 — 지금 살아 있는 신탁 기준으로 보세요.' : '') + (TR.change ? ' 수탁자가 바뀐 기록이 있어요 — 지금 수탁자를 원부로 확인하세요.' : '') + (TR.sale ? ' 공매 기록이 있어요 — 법원 경매와 다른 절차라 공매 공고·조건을 따로 확인하세요.' : ''),
    why: ['신탁된 집은 원래 집주인(위탁자) 이름만 믿고 계약하면 안 돼요. 수탁자·우선수익자 동의 없이 맺은 계약은 보호받기 어려울 수 있어요.', '수탁자는 보통 신탁회사지만 개인이나 다른 법인일 수도 있어요. 신탁원부는 인터넷등기소나 등기소에서 누구나 뗄 수 있어요.', '집예보는 신탁원부 없이 안전 여부나 돌려받을 금액을 정하지 않아요.'] });
  else flag('trust', F.trust, '신탁', '집의 법적 주인이 수탁자(보통 신탁회사, 개인일 수도 있어요)예요. 신탁원부를 보기 전에는 임대·매매 권한, 수탁자·우선수익자 동의 필요 여부, 우선수익권 금액, 보증금 회수 가능성을 확인할 수 없어요.', OLD.trust ? '지금 살아 있는 신탁은 보이지 않아요. 예전 신탁은 말소된(끝난) 기록이에요 — 지금은 신탁된 집이 아니에요.' : '보이지 않아요.', ['신탁된 집은 집주인 이름만 믿고 계약하면 안 돼요. 수탁자 동의 없는 계약은 보호받기 어려울 수 있어요.'], gapUnk);
  flag('lease', F.lease, '임차권등기', '앞선 세입자가 보증금을 못 받고 나간 기록이에요. 집주인이 보증금을 돌려주기 어려운 상황일 수 있어요.', '보이지 않아요.', ['임차권등기가 남아 있는 집은 새 세입자의 최우선변제도 제한될 수 있어요.'], eulUnk);
  if (F.notice) flag('notice', true, '예고등기', '이 집을 두고 소송이 있었거나 진행 중이라는 기록이에요. 결과에 따라 집주인 권리가 바뀔 수 있어요.', '', ['예고등기는 2011년에 없어진 제도지만 그 전 기록은 남아 있을 수 있어요.']);
  flag('prov', F.prov, '가등기', '다른 사람이 이 집을 넘겨받기로 예약해 둔 기록이에요. 나중에 소유권이 넘어가면 내 계약이 흔들릴 수 있어요.', '보이지 않아요.', ['소유권이전청구권 가등기가 본등기로 바뀌면 그 뒤 생긴 권리는 지워질 수 있어요.'], gapUnk);
  if ((sum.other || []).length) items.push({ id: 'other', t: '그 밖의 권리(지상권·지역권 등)', lv: 'y', v: `${sum.other.length}건`,
    s: `${sum.other.map(x => `${x.no}번 ${x.purpose}${x.at ? ` (${x.at.replace(/-/g, '.')})` : ''}`).join(', ')} — 집예보가 자동으로 풀이하지 않는 권리예요. 무슨 뜻인지 원본과 중개사·법률 전문가에게 꼭 확인하세요.`,
    why: ['지상권은 다른 사람이 이 땅을 쓸 권리, 지역권은 이웃 땅을 위해 이 땅을 쓰게 하는 권리예요. 집 사용이나 경매 때 영향을 줄 수 있어요.'] });
  const r = items.filter(i => i.lv === 'r'), y = items.filter(i => i.lv === 'y');
  const lv = r.length ? 'r' : unsure ? 'n' : y.length ? 'y' : items.some(i => i.lv === 'n' && i.id !== 'readSoft') ? 'n' : 'g';
  return { title: '내가 뗀 등기부 진단', lv: lv, unsure: unsure, miss: miss.slice(),
    readSt: readSt, rights: (sum.rights || []).slice(),
    head: r.length ? `위험 신호 ${r.length}개 — 계약 전에 꼭 정리됐는지 확인하세요${unsure ? ' (일부는 읽지 못했어요)' : ''}` : unsure ? readV : y.length ? `주의할 점 ${y.length}개 — 금액과 날짜를 한 번 더 보세요` : lv === 'n' ? '일부를 확인하지 못했어요 — 원본에서 직접 확인해 주세요' : '확인된 등기상 특이사항 없음 — 계약 안전 보장 아님' + (soft.length ? ' (표제부 등 일부 쪽 없음 — 주소·면적은 원본 확인)' : ''),
    sub: unsure ? `읽지 못한 곳: ${missT}${r.length ? ' · 위험: ' + r.map(i => i.t).join(' · ') : ''}` : r.length ? r.map(i => i.t).join(' · ') : y.length ? y.map(i => i.t).join(' · ') : '등기부에 보이는 권리만 본 결과예요. 세금 체납·먼저 들어온 세입자·실제 남은 빚은 등기부에 나오지 않아요. 잔금 직전에 등기부를 한 번 더 떼어 그사이 바뀐 게 없는지 확인하세요',
    asof: sum.asof ? `등기부 ${sum.asof.replace(/-/g, '.')} 기준` : '', items: items,
    todo: [
      { id: 'again', t: '잔금 직전에 등기부를 한 번 더 떼어 보기', s: '계약한 날과 잔금 날 사이에 새 대출·압류가 생길 수 있어요.', href: LINK.iros.u, ext: 1, ln: LINK.iros.n },
      { id: 'free', t: '내 전셋집 지킴이 무료로 켜기(로그인 회원)', s: '살고 있는 동안 집에 새 권리가 생기면 알려 드리고, 무슨 뜻인지와 할 일까지 안내해요.', href: 'jeonse/guard/#apply', ln: '지킴이 켜기' },
      { id: 'what', t: '알림이 오면 이렇게 하세요(무료)', s: '변동 종류별 위험 정도와 다음 할 일을 정리했어요.', href: 'jeonse/guard/what/', ln: '해석 보기' }
    ],
    note: privacyNote(o) };
}

/* ---------- 쉽게 읽는 등기부(무료 · 기기 안 또는 열람 결과 한 번 보기) ----------
   reg = parseText 결과(또는 서버 열람 어댑터가 같은 모양으로 바꾼 것 — 이름은 가린 것만). 한 줄씩 쉬운 말로 풀어요. */
const TAGC = { r: '#B42318', y: '#A15C07', g: '#0E7A4F', n: '#4E5968' };
const CAUSE_KO = { '매매': '사서(매매)', '증여': '증여받아', '상속': '상속받아', '신탁': '신탁으로', '공매': '공매로 사서', '판결': '판결로', '교환': '교환으로', '재산분할': '재산분할로' };
/* 채권최고액 → 실제 빚 일반 관행: 은행은 보통 대출 원금의 110~120%를 근저당 설정액으로 잡아요(금융위원회 2013.11.29 보도자료 '생활밀착형 금융관행 개선') */
const MAX_RATE = { lo: 1.1, hi: 1.2, src: { n: '금융위원회 「생활밀착형 금융관행 개선 추진」(2013.11.29) — 시중은행 주택담보대출 근저당 설정비율 관행 120%(일부 110%)', u: 'https://fsc.go.kr/no010101/70927' } };
function rowPlain(x, sec) {
  const t = jgTypeOf(x.purpose), who = jgMaskName(x.holder), d = x.at ? x.at.replace(/-/g, '.') : '', amt = jgWon(x.amount);
  if (/^\d+(-\d+)?번/.test(x.purpose) && /회복/.test(x.purpose)) return `${d}에 ${x.purpose.match(/^\d+(-\d+)?/)[0]}번 줄의 지워졌던 권리를 다시 살렸어요(말소회복). 그 권리는 지금도 살아 있어요.`;
  if (/-/.test(x.no) && /이전/.test(x.purpose) && /^\d+(-\d+)?번/.test(x.purpose) && !/지분/.test(x.purpose)) return `${d}에 ${x.no.split('-')[0]}번 줄의 권리를 ${who || '다른 사람'}에게 넘겼어요. 권리(금액)는 그대로 남아 있어요.`;
  if (x.ghost) return '줄이 그어진(말소된) 기록이에요. 같은 구의 다른 줄이 이 번호를 지웠다고 적혀 있어 지금은 효력이 없어요(사진에서 내용은 읽지 않았어요 — 원본으로 확인).';
  if (/전원지분전부이전/.test(x.purpose)) return `${d}에 공동 소유자 모두의 지분이 ${who ? `${who}에게 ` : ''}넘어갔어요${x.cause ? `(${x.cause})` : ''}. 이 줄 뒤로 지분이 다시 나뉜 기록이 없으면 이 사람이 지금 주인이에요.`;
  if (/지분/.test(x.purpose)) return `${d}에 공동 소유자 지분이 옮겨졌어요${who ? `(${who})` : ''}. 지금 누가 얼마나 가졌는지 원본으로 꼭 맞춰 보세요.`;
  if (/^\d+(-\d+)?번/.test(x.purpose) && /말소/.test(x.purpose)) return `${d}에 ${x.purpose.match(/^\d+(-\d+)?/)[0]}번 줄의 권리를 지웠다는 기록이에요.`;
  if (/변경/.test(x.purpose) && /-/.test(x.no)) return `${d}에 ${x.no.split('-')[0]}번 줄의 내용을 바꿨어요${amt ? `(채권최고액 → ${man(amt)})` : ''}. 바뀐 값이 원래 줄에 반영돼요.`;
  if (/소유권보존/.test(x.purpose)) return `${who || '첫 주인'}이(가) 이 집의 첫 주인으로 등기했어요(${d}). 새로 지은 집은 보통 이 줄부터 시작해요.`;
  if (t === 'owner' && /가등기/.test(x.purpose)) return `${who || '누군가'}이(가) 나중에 이 집을 넘겨받기로 예약(가등기)해 뒀어요(${d}). 본등기가 되면 이 뒤에 생긴 권리는 지워질 수 있어요.`;
  if (t === 'owner') return `${who || '새 주인'}이(가) ${d}에 ${CAUSE_KO[x.cause] || (x.cause ? x.cause + '(으)로' : '')} 집주인이 됐어요.`;
  if (t === 'mortgage' && /전세권/.test(x.purpose)) return `${who || '전세권자'}이(가) 전세금 ${man(amt)}에 대해 전세권을 등기했어요(${d}). 이 사람의 보증금이 나보다 먼저일 수 있어요.`;
  if (t === 'mortgage') return `${who || '채권자'}이(가) 이 집을 담보로 최대 ${amt ? man(amt) : '(금액 확인 못 함)'}까지 먼저 받을 수 있게 해 뒀어요(${d}). 이 금액은 채권최고액(최대 한도)이고, 실제 남은 빚은 등기부에 나오지 않아요.${x.joint ? ` 다른 부동산과 함께 잡힌 공동담보예요${x.joint.list ? `(공동담보목록 ${x.joint.list})` : ''} — 함께 묶인 물건은 공동담보목록으로 확인해야 해요.` : ''}`;
  if (t === 'lease') return `세입자 ${who || ''}이(가) 보증금 ${amt ? man(amt) : ''}을(를) 돌려받지 못해 임차권을 등기했어요(${d}).`;
  if (t === 'seize') return `${who || '채권자'}이(가) ${d}에 이 집을 ${/가처분/.test(x.purpose) ? '함부로 처분하지 못하게(가처분)' : /가압류/.test(x.purpose) ? '임시로 묶어(가압류)' : '묶어(압류)'} 뒀어요${amt ? `(청구 ${man(amt)})` : ''}.`;
  if (t === 'auction') return `${who || '채권자'}의 신청으로 ${d}에 경매가 시작됐어요.`;
  if (t === 'trust' || x.trust) { const tw = jgMaskName(x.trustee || (x.role === '수탁자' ? x.holder : '')), corp = /(주식회사|\(주\)|신탁|은행|금융|자산)/.test(tw); return `${d}에 집을 ${tw ? (corp ? `신탁회사(${tw})` : `수탁자(${tw})`) : '수탁자'}에게 맡겼어요(신탁). 법적인 주인은 수탁자예요. 누가 임대·매매할 수 있는지는 신탁원부${x.deed ? `(${x.deed})` : ''}로 확인해야 해요.`; }
  if (t === 'notice') return `${d}에 이 집 등기를 두고 소송이 있다는 예고등기가 됐어요.`;
  if (t === 'release') return `${d}에 권리 하나를 지웠다는 기록이에요.`;
  if (/지상권/.test(x.purpose)) return `${who || '다른 사람'}이(가) 이 땅을 쓸 수 있는 지상권을 등기했어요(${d}). 집예보가 자동으로 풀이하지 않는 권리라 원본과 전문가에게 꼭 확인하세요.`;
  if (/지역권|질권|환매/.test(x.purpose)) return `${d} · ${x.purpose} — 집예보가 자동으로 풀이하지 않는 권리예요. 원본과 전문가에게 꼭 확인하세요.`;
  return `${d} · ${x.purpose}${x.cause ? ` (${x.cause})` : ''}`;
}
/** 쉽게 읽는 등기부 HTML. o = { brand: {name, office, tel, logo} 중개사 설명용(선택) } */
function easyView(reg, o) {
  o = o || {};
  const Q = reg.q || null, hard = Q && !Q.ok ? (Q.miss || []).filter(z => QSOFT.indexOf(z.k) < 0) : [], softM = Q && !Q.ok ? (Q.miss || []).filter(z => QSOFT.indexOf(z.k) >= 0) : [], unsure = hard.length > 0;
  const tag = x => { if (x.rec && x.restore) return `<span class="ez-tag" style="background:#F2F4F6;color:#6B7684">회복 기록</span>`; if (x.cancelled) return `<span class="ez-tag" style="background:#F2F4F6;color:#6B7684">지워진 기록</span>`; if (!x.at || x.amtBad) return `<span class="ez-tag" style="background:#F2F4F6;color:#4E5968">미확인</span>`; const T = jgType(jgTypeOf(x.purpose)); return T.id === 'other' || /소유권보존/.test(x.purpose) ? '' : `<span class="ez-tag" style="background:${TAGC[T.lv]}14;color:${TAGC[T.lv]}">${esc(T.n)}</span>`; };
  const rows = (a, sec) => (a || []).length ? `<ol class="ez-rows">${a.map(x => `<li class="${x.cancelled ? 'ez-off' : ''}"><span class="ez-no">${esc(x.no)}</span><div><b>${esc(x.purpose)}</b> ${tag(x)}<p>${esc(rowPlain(x, sec))}</p></div></li>`).join('')}</ol>` : `<p class="ez-none">${sec === 'eul' ? (!Q || Q.eulNone ? '을구에 기록사항이 없다고 적혀 있어요. 확인된 근저당·전세권은 없어요(계약 안전 보장은 아니에요).' : '을구를 읽지 못했어요. 근저당·전세권이 없다는 뜻이 아니에요 — 원본에서 직접 확인해 주세요.') : '읽은 줄이 없어요.'}</p>`;
  const B = o.brand && o.brand.name ? `<div class="ez-brand">${o.brand.logo ? `<img src="${esc(o.brand.logo)}" alt="" width="40" height="40">` : ''}<div><b>${esc(o.brand.office || '')} ${esc(o.brand.name)}</b><small>${o.brand.tel ? '문의 ' + esc(o.brand.tel) + ' · ' : ''}손님 설명용으로 정리했어요</small></div></div>` : '';
  return `<section class="ez" aria-label="쉽게 읽는 등기부">${B}
    <h3>쉽게 읽는 등기부${reg.asof ? ` <small>${esc(reg.asof.replace(/-/g, '.'))} 열람 기준</small>` : ''}</h3>${unsure ? `<p class="ez-none" style="color:#B42318;font-weight:700">판독 불가 — 원본 확인 필요 · 읽지 못한 곳: ${esc(Q.miss.map(z => z.t).join(' · '))}. 아래는 읽은 부분만이에요.</p>` : softM.length ? `<p class="ez-none">일부 판독 — 갑구·을구는 끝까지 읽었어요. 빠진 곳: ${esc(softM.map(z => z.t).join(' · '))}.</p>` : ''}
    <div class="ez-part"><h4>표제부 <small>어떤 집인가요</small></h4><p>집의 주소·건물 구조·면적이 적힌 곳이에요. 계약서의 주소·동·호수와 똑같은지 먼저 맞춰 보세요.</p></div>
    <div class="ez-part"><h4>갑구 <small>누가 주인인가요 · 집을 묶는 권리</small></h4>${rows(reg.gap, 'gap')}</div>
    <div class="ez-part"><h4>을구 <small>집에 걸린 빚 · 다른 사람의 권리</small></h4>${rows(reg.eul, 'eul')}</div>
    <p class="ez-src">근저당 금액은 채권최고액(최대 한도)이에요. 실제 남은 빚은 등기부에 나오지 않으니 집주인에게 은행 대출잔액 확인서를 받아 확인하세요.</p>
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
  if (sum.flags && sum.flags.trust) c.unshift('임대인은 계약 전 수탁자(신탁회사 등)와 우선수익자의 임대 동의서를 받아 이 계약서에 붙인다. 동의서가 없으면 이 계약은 효력을 잃는다.');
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

const API = { V: JG_V, DEF: JG_DEF, LV: JG_LV, TYPES: JG_TYPES, ST: JG_ST, ORDER, FREE_STEPS, LINK, typeOf: jgTypeOf, type: jgType, cfgOf: jgCfg, cfg, days: jgDays, monthsTo: jgMonthsTo,
  price: jgPrice, freeAllow: jgFreeAllow, plan: jgPlan, costOf: jgCostOf, readCostOf: jgReadCostOf, margin: jgMargin, ctaFree: jgCtaFree, sess, uniq: jgUniq, maskName: jgMaskName, wonOf: jgWon, parseReg: jgParseReg, summary: regSum, QMISS, cta: jgCta, what, parseText, pageInfo, dedupe, docMix, regReport, privacyNote, aiInput, easyView, simulate, clauses, rowPlain, confirmDoc, MAX_RATE, esc, won, man };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
else root.JDJ_GUARD = API;
})(typeof window !== 'undefined' ? window : this);
