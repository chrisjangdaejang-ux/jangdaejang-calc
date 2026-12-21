/* 내 비서 '대출 갈아타기 점검'(대표 2026-12-12 07:29 승인 아이디어 ③, 1차) — 화면 없음, 비용 0원
   사용자가 말한 지금 대출 금리·남은 대출금·남은 기간만으로, 집예보가 받아 둔 은행 공시 금리와 비교해 한 달에 줄어드는 돈을 계산해요.
   자료: data/fss_loans.json(금융감독원 금융상품한눈에 주담대 공시 — 엔진 scripts/fss_loans.py, guide.js newsEnv fssLoans)
         data/region/wide.json cofix(COFIX — 자료가 들어오기 전에는 '자료 준비 중' 한 줄)
   원칙: 사실 계산만 — 특정 은행·상품 이름을 말하거나 권하지 않음(은행 이름 표시 안 함), '갈아타세요' 같은 권유 없음.
         공시 금리는 확정 제안이 아니고 신용·소득·담보에 따라 달라진다는 말, 중도상환수수료·인지세 같은 비용은 갈아타기 손익 화면(loan/refi/)에서 따로 계산.
   개인정보: 넣은 금리·금액은 이 기기 안 계산에만 써요(바깥 전송·저장 없음, 화면 주소에도 넣지 않음).
   window.JDJ_AREFI / node require — 시험 tools/idea-loan-refi-test.js */
(function (root) {
  'use strict';
  /* 대출을 갈아타는 말 — '집 갈아타기(이사·매수)'와 구분: 대출·주담대·금리·대환 낱말이 함께 있어야 함 */
  const REFI = /(대환|갈아\s*타|갈아\s*탈|갈아\s*탄|갈아탈까|옮겨\s*(타|갈)|바꿔\s*(타|탈)|리파이낸싱)/;
  const LOANW = /(대출|주담대|담보\s*대출|금리|이자|대환)/;
  const HOUSEW = /(집을?\s*갈아|아파트\s*갈아|갈아타기\s*순자금|이사|팔고\s*사|매도|매수|청약|평수|넓은\s*집|상급지)/;
  const NOT = /(전세\s*(자금)?\s*대출|신용\s*대출|자동차|카드)/;   // 1차는 주택담보대출만 — 전세대출·신용대출은 기존 금리 답으로
  function isRefi(text) {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    if (!t || t.length > 160) return false;
    if (/대환/.test(t)) return !NOT.test(t);
    return REFI.test(t) && LOANW.test(t) && !HOUSEW.test(t) && !NOT.test(t);
  }
  /* 금액(만 원): '3억'·'3억 5천'·'3억5천만'·'2억 5000만'·'35000만 원'·'5천만'·'1.5억' */
  function moneyOf(text) {
    const t = String(text || '').replace(/,/g, '');
    /* 억 뒤 숫자는 천·백·만 단위가 붙을 때만 금액('3억, 25년 남았어'의 25는 기간) */
    const m = t.match(/(\d+(?:\.\d+)?)\s*억(?:\s*(\d+(?:\.\d+)?)\s*(천|백|만))?/);
    if (m) {
      let v = +m[1] * 10000;
      if (m[2]) v += m[3] === '천' ? +m[2] * 1000 : m[3] === '백' ? +m[2] * 100 : +m[2];
      return Math.round(v);
    }
    const k = t.match(/(\d+(?:\.\d+)?)\s*천\s*만/); if (k) return Math.round(+k[1] * 1000);
    const w = t.match(/(\d{3,6})\s*만\s*원?/); if (w) return +w[1];
    return 0;
  }
  /* 금리(%): '4.5%'·'연 4.5'·'금리 4.5'·'4.5프로' — 앞에서부터 차례로(첫 값 = 지금 금리, 둘째 = 사용자가 들은 새 금리) */
  function ratesOf(text) {
    const t = String(text || ''), out = [], re = /(?:연\s*|금리\s*(?:는|가|이)?\s*)?(\d{1,2}(?:\.\d{1,3})?)\s*(%|퍼센트|프로)|(?:연|금리\s*(?:는|가|이)?)\s*(\d{1,2}\.\d{1,3})(?!\s*(억|만|년|개월))/g;
    let m; while ((m = re.exec(t))) { const v = +(m[1] || m[3]); if (v > 0 && v < 20) out.push(v); }
    return out;
  }
  function yearsOf(text) {
    const t = String(text || '');
    const m = t.match(/(\d{1,2})\s*년\s*(?:정도\s*)?(?:남|남았|남은)/) || t.match(/남은\s*(?:기간|만기)?\s*(?:은|이)?\s*(\d{1,2})\s*년/) || t.match(/만기\s*(?:까지)?\s*(\d{1,2})\s*년/);
    const y = m ? +m[1] : 0; return y > 0 && y <= 50 ? y : 0;
  }
  const TYPE = t => /고정/.test(t) ? '고정' : /혼합/.test(t) ? '혼합' : /변동/.test(t) ? '변동' : '';
  /* 원리금균등 한 달 상환액(원) */
  function payOf(P, ratePct, months) { const r = ratePct / 100 / 12; if (!(P > 0) || !(months > 0)) return 0; return r === 0 ? P / months : P * r / (1 - Math.pow(1 + r, -months)); }
  const won = v => { v = Math.round(v); const a = Math.abs(v); return Math.round(a / 1e4) >= 1e4 ? `${(Math.round(a / 1e6) / 100).toLocaleString('ko-KR')}억 원` : a >= 1e4 ? `${Math.round(a / 1e4).toLocaleString('ko-KR')}만 원` : `${a.toLocaleString('ko-KR')}원`; };
  const man = v => v >= 10000 ? `${Math.floor(v / 10000)}억${v % 10000 ? ` ${(v % 10000).toLocaleString('ko-KR')}만` : ''} 원` : `${v.toLocaleString('ko-KR')}만 원`;
  const ymKo = s => { s = String(s || ''); return s.length >= 6 ? `${s.slice(0, 4)}년 ${+s.slice(4, 6)}월` : s; };
  /* 공시 요약(asst-news.js fssPart 와 같은 규칙) — 은행 이름은 쓰지 않음 */
  function fssOf(F) {
    const p = F && F.mortgage, sm = p && p.sum, by = sm && sm.by_type;
    if (!by || typeof by !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(String(F.collected || ''))) return null;
    const types = ['고정', '혼합', '변동'].filter(t => by[t] && isFinite(by[t].min) && isFinite(by[t].max));
    if (!types.length) return null;
    return { by, types, asOf: `${F.label || '금융감독원 금융상품한눈에 공시 기준'}, ${F.collected}${F.month ? ` (${ymKo(F.month)} 공시)` : ''}` };
  }
  /* COFIX(신규취급액 기준) — region/wide.json cofix: { new: [[YYYYMM, %], ...] } 또는 { new_last: {ym, v} }. 없으면 null */
  function cofixOf(W) {
    const c = W && W.cofix; if (!c) return null;
    const arr = Array.isArray(c.new) ? c.new.filter(r => Array.isArray(r) && isFinite(r[1])) : [];
    if (arr.length) { const l = arr[arr.length - 1]; return { ym: String(l[0]), v: +l[1] }; }
    if (c.new_last && isFinite(c.new_last.v)) return { ym: String(c.new_last.ym || ''), v: +c.new_last.v };
    return null;
  }
  const SRC = { t: '금융감독원 금융상품한눈에 원문', href: 'https://finlife.fss.or.kr/', ext: 1 };
  const REFI_LINK = { t: '수수료까지 넣은 갈아타기 손익 계산', href: 'loan/refi/' };
  const CAVEAT = '공시 금리는 은행이 알린 범위라 확정 제안이 아니에요. 실제 금리는 신용·소득·담보·우대 조건에 따라 달라져요.';
  const COST = '갈아탈 때는 중도상환수수료(대출 받은 지 3년 안이면)·인지세·감정평가 같은 비용이 들어요. 아낀 이자에서 이 비용을 빼야 실제로 남는 돈이에요.';

  /** answer(text, E) — E = { fssLoans(), wide() }(Promise·공개 자료) → { kind:'refi', card, links, next } | { kind:'refi', ask:{t, why} } | null
      예시 금액 단추는 두지 않음(사용자 값이 아닌 예시를 누르면 남의 숫자로 계산돼서) */
  async function answer(text, E) {
    if (!isRefi(text)) return null;
    E = E || {};
    const safe = f => (typeof f === 'function' ? Promise.resolve(f()).catch(() => null) : Promise.resolve(null));
    const t = String(text || ''), rs = ratesOf(t), cur = rs[0] || 0, mine = rs[1] || 0, B = moneyOf(t), Y = yearsOf(t), ty = TYPE(t);
    if (!cur) return { kind: 'refi', ask: { t: '지금 대출 금리가 연 몇 %인지 알려 주세요. 남은 대출금과 남은 기간도 함께 알려 주시면 한 달에 얼마가 달라지는지 계산해 드릴게요.', why: '은행 공시 금리와 비교하려면 지금 금리가 꼭 필요해요.' } };
    const [F, W] = await Promise.all([safe(E.fssLoans), safe(E.wide)]);
    const P = fssOf(F), cf = cofixOf(W);
    const cofixLine = cf ? `참고: 변동금리 기준이 되는 COFIX(신규취급액 기준)는 ${ymKo(cf.ym)} 연 ${cf.v}%예요.` : '참고: COFIX(변동금리 기준 지표) 자료는 준비 중이에요.';
    if (!P) return { kind: 'refi', none: 1, card: { head: '아직 금리 자료를 받기 전이에요', ex: `은행 공시 금리가 들어오면 지금 금리 연 ${cur}%와 바로 비교해 드릴게요(지어내지 않아요). 금융감독원 금융상품한눈에서 직접 확인할 수도 있어요.`, nums: [], asOf: '' }, links: [REFI_LINK, SRC] };
    const types = ty && P.types.indexOf(ty) >= 0 ? [ty] : P.types;
    const lo = Math.min.apply(null, types.map(k => +P.by[k].min));
    const avs = types.map(k => P.by[k].avg).filter(v => v != null && isFinite(v)).map(Number);
    const avg = avs.length ? Math.round(avs.reduce((a, b) => a + b, 0) / avs.length * 100) / 100 : null;
    const tyW = ty && types.length === 1 ? `${ty}금리 ` : '';
    const nums = [{ k: '지금 금리', v: `연 ${cur}%`, s: '알려 주신 값' }, { k: `은행 공시 ${tyW}가장 낮은 금리`, v: `연 ${lo}%`, s: '은행마다 신용·조건별 범위의 아래쪽' }];
    if (avg != null) nums.push({ k: `은행 공시 ${tyW}평균`, v: `연 ${avg}%` });
    const won0 = B * 10000;
    /* 한 달에 달라지는 돈: 기간을 알면 원리금균등 한 달 상환액 차이, 모르면 첫 달 이자 차이(남은 대출금 × 금리 차이 ÷ 12) */
    const diffOf = nr => Y ? payOf(won0, cur, Y * 12) - payOf(won0, nr, Y * 12) : won0 * (cur - nr) / 100 / 12;
    const how = Y ? `남은 대출금 ${man(B)}, 남은 기간 ${Y}년, 원리금균등 상환으로 한 달 상환액을 비교했어요.` : `남은 대출금 ${man(B)}의 첫 달 이자로 비교했어요(남은 기간을 알려 주시면 한 달 상환액으로 다시 계산해요).`;
    let head, ex;
    if (!B) {
      head = cur <= lo ? `지금 금리 연 ${cur}%는 은행 공시 가장 낮은 금리(연 ${lo}%)보다 낮거나 같아요` : `지금 금리 연 ${cur}%는 은행 공시 가장 낮은 금리(연 ${lo}%)보다 ${Math.round((cur - lo) * 100) / 100}%p 높아요`;
      ex = `남은 대출금을 알려 주시면 한 달에 얼마가 달라지는지 계산해 드릴게요. ${CAVEAT}`;
    } else if (cur <= lo) {
      head = `지금 금리(연 ${cur}%)가 은행 공시 가장 낮은 금리(연 ${lo}%)보다 낮거나 같아서, 공시 금리로는 한 달 부담이 줄지 않아요`;
      ex = `${CAVEAT} ${COST}`;
    } else {
      const dLo = diffOf(lo), dAv = avg != null && avg < cur ? diffOf(avg) : null;
      head = dAv != null ? `은행 공시 평균(연 ${avg}%)으로 바뀌면 한 달에 약 ${won(dAv)}, 가장 낮은 공시(연 ${lo}%)면 약 ${won(dLo)} 줄어요` : `은행 공시 가장 낮은 금리(연 ${lo}%)로 바뀌면 한 달에 약 ${won(dLo)} 줄어요`;
      nums.push({ k: `한 달 차이(가장 낮은 공시 연 ${lo}%)`, v: `약 ${won(dLo)}`, s: Y ? '원리금균등 한 달 상환액 차이' : '첫 달 이자 차이' });
      if (dAv != null) nums.push({ k: `한 달 차이(공시 평균 연 ${avg}%)`, v: `약 ${won(dAv)}` });
      if (mine && mine < cur) nums.push({ k: `한 달 차이(알려 주신 새 금리 연 ${mine}%)`, v: `약 ${won(diffOf(mine))}` });
      ex = `${how} ${CAVEAT} ${COST}`;
    }
    const nums4 = nums.length > 4 ? [nums[0]].concat(nums.slice(-3)) : nums;
    return { kind: 'refi', card: { head, ex, nums: nums4, ex2: [[cofixLine, '']], asOf: P.asOf },
      links: [REFI_LINK, SRC], next: B ? '대출 받은 지 몇 개월 됐는지와 중도상환수수료율을 알려 주시면, 비용을 빼고 실제로 남는 돈과 본전이 되는 달을 계산해 드릴게요.' : '남은 대출금과 남은 기간을 알려 주시면 한 달 차이를 계산해 드릴게요.' };
  }
  const API = { isRefi, moneyOf, ratesOf, yearsOf, payOf, fssOf, cofixOf, answer };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_AREFI = API;
})(typeof window !== 'undefined' ? window : globalThis);
