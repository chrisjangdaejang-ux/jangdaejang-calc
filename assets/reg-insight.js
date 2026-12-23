/* 계약 전 서류 점검 — 등기부 읽은 뒤 '한눈에 판정 · 경매 후 남는 돈 · 최우선변제 · 보증보험·전세대출 가상 심사 · 꼭 할 일 · 등기 요약·이력'
   (대표 2026-12-12 11:22·11:23 승인 — 우리 디자인·문구, 남의 문구 쓰지 않음. 무료 올리기 길에서만, 이 기기 안에서만 계산·저장 없음)
   원칙
   - 판정은 '양호·주의·위험' + 쉬운 한 문장 + 왜 그런지. '가능성 낮음'이면 걸린 조건을 반드시 보여 줌(이유 없는 판정 금지)
   - 전입신고를 못 하는 집(업무시설·근린생활시설, 전입 불가 오피스텔)은 맨 위에 경고 — 대항력·우선변제(최우선변제 포함)가 생기지 않고 보증보험·공적 전세대출이 어려움
   - 숫자는 등기부·사용자가 넣은 값만. 경매가는 '추정'(시세 × 보수적 낙찰가율 가정, 사용자가 고칠 수 있음). 이름은 가린 것만, 상세 주소는 쓰지 않음
   - 법률 판단·보증 아님 — 끝에 전문가 확인. 등기부 원본으로 계약 전 다시 확인
   근거(2026-12-12 확인 — 코드 주석, 정본은 국가법령정보센터·각 기관 공지)
   - 최우선변제(주택임대차보호법 시행령 제10·11조, 2023.2.21 개정 현행): 서울 1억6,500만 이하·5,500만 / 과밀억제권역(서울 제외)·세종·용인·화성·김포 1억4,500만·4,800만 /
     광역시(과밀·군 제외)·안산·광주·파주·이천·평택 8,500만·2,800만 / 그 밖 7,500만·2,500만. 주택가액(경매 매각대금)의 1/2 한도, 여럿이면 비율로 나눔.
     2023.2.21 전에 담보물권(근저당 등)이 설정됐으면 그 설정 시점의 종전 기준 — 2021.5.11~2023.2.20: 서울 1억5,000만·5,000만 / 과밀 등 1억3,000만·4,300만 / 광역시 등 7,000만·2,300만 / 그 밖 6,000만·2,000만,
     2018.9.18~2021.5.10: 서울 1억1,000만·3,700만 / 그 밖 5,000만·1,700만(과밀·광역시 금액은 원문 확인 필요로 표시) — easylaw.go.kr 소액임차인 우선변제권, korea.legal 시행령 제11조, 법률신문 2021.5.4
   - 보증보험(kbthink 'HF·HUG·SGI 가입 조건 비교', hug-core.js 2026-11-25 HUG 상품개요): HUG·HF 보증금 수도권 7억·그 밖 5억 이하, 보증금 ≤ 주택가격×90% − 선순위채권,
     HUG 선순위채권 ≤ 주택가격 60%, SGI 아파트 한도 없음·그 밖 10억 이하·보증금 ≤ 주택가격 − 선순위채권. 공통: 실제 거주·전입신고·확정일자, 위반건축물이면 거절될 수 있음, 계약기간 1/2 지나기 전
   - 버팀목 전세자금(kbthink 버팀목 안내, 2025-12 기준): 무주택 세대주, 부부합산 연소득 일반 5천만(신혼 7,500만·2자녀 6천만·신생아 1억3천만) 이하,
     순자산 3억3,700만 이하(2025년), 보증금 수도권 3억(신혼 4억·신생아 5억)·그 밖 2억(신혼 3억·신생아 4억) 이하, 전용 85㎡ 이하(수도권 밖 읍·면 100㎡) — 매년 바뀔 수 있어 기금e든든 확인
   window.JDJ_REGIN / node require — 시험 tools/reg-insight-test.js */
(function (root) {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const man = v => { v = Math.round(+v || 0); const n = v < 0, a = Math.abs(v), e = Math.floor(a / 10000), r = a % 10000; return (n ? '-' : '') + (e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`); };
  const wonOf = s => { const d = String(s == null ? '' : s).replace(/[^0-9]/g, ''); return d ? Math.round(Number(d) / 10000) : 0; };
  const LV = { g: '양호', y: '주의', r: '위험', n: '확인 필요' };
  const live = rows => (rows || []).filter(x => x && !x.cancelled);
  const P = (rows, re) => live(rows).filter(x => re.test(x.purpose || ''));

  /* ---------- ① 한눈에 판정(세 영역) ---------- */
  function verdict(reg, o) {
    o = o || {}; const gap = reg && reg.gap || [], eul = reg && reg.eul || [], price = +o.price || 0;
    const liens = P(eul, /(근저당|저당권|전세권설정|전세권변경|임차권)/).filter(x => !/말소/.test(x.purpose));
    const debt = liens.reduce((a, x) => a + wonOf(x.amount), 0);
    let A;
    const trustOn = live(gap).some(x => x.trust || (/신탁/.test(x.purpose || '') && !/말소|귀속/.test(x.purpose || ''))), joint = liens.filter(x => x.joint).length;
    if (!liens.length && trustOn) A = { lv: 'n', t: '을구 담보 대출은 없어요 — 신탁 우선수익권은 확인 못 함', s: '신탁된 집은 대출해 준 곳이 신탁원부의 우선수익자로 들어가 을구에 안 보일 수 있어요. 신탁원부로 우선수익권 금액을 확인하기 전에는 앞선 돈을 0원으로 보지 않아요.' };
    else if (!liens.length) A = { lv: 'g', t: '집에 걸린 담보 대출(근저당)이 없어요', s: '을구에 지워지지 않은 근저당·전세권이 보이지 않아요.' };
    else if (price > 0) { const r = debt / price; A = { lv: r >= 0.6 ? 'r' : r >= 0.3 ? 'y' : 'g', t: `담보 대출 채권최고액 ${man(debt)} — 시세의 ${Math.round(r * 100)}%`, s: r >= 0.6 ? '먼저 갚아야 할 빚이 시세의 60%를 넘어요. 보증보험 가입이 어렵고 경매 때 보증금이 뒤로 밀려요.' : r >= 0.3 ? '빚이 적지 않아요. 아래 "경매 후 남는 돈"에서 내 보증금이 안전한지 꼭 보세요.' : '빚이 시세에 비해 많지 않아요. 잔금 날 늘지 않았는지 다시 확인해요.' }; }
    else A = { lv: 'y', t: `담보 대출 채권최고액 ${man(debt)}`, s: '시세를 넣으면 시세 대비 비율로 판정해 드려요.' };
    if (joint && A.lv === 'g') A.lv = 'y';
    if (joint) A.s += ` 공동담보 ${joint}건은 다른 부동산과 함께 잡힌 대출이라 이 집 몫의 실제 빚을 알 수 없어요 — 공동담보목록으로 관련 물건을 확인하세요.`;
    const seize = P(gap, /(압류|가압류)/), lease = P(eul, /임차권/).concat(P(gap, /임차권/));
    const B = seize.length || lease.length ? { lv: 'r', t: [seize.length ? `압류·가압류 ${seize.length}건` : '', lease.length ? `임차권등기 ${lease.length}건` : ''].filter(Boolean).join(' · ') + '이 남아 있어요', s: seize.length ? '집주인이 갚지 못한 빚·세금으로 집이 묶여 있다는 뜻이에요. 지워지지 않으면 계약하지 않는 것이 일반적인 안전 기준이에요.' : '앞선 세입자가 보증금을 돌려받지 못하고 나간 기록이에요. 집주인의 보증금 반환 능력을 꼭 확인해요.' }
      : { lv: 'g', t: '집주인 쪽 압류·가압류·임차권등기가 없어요', s: '갑구·을구에 지워지지 않은 압류·가압류·임차권등기가 보이지 않아요.' };
    const bad = [];
    if (P(gap, /경매개시/).length) bad.push('경매개시결정');
    if (P(gap, /가처분/).length) bad.push('가처분');
    if (P(gap, /가등기/).length) bad.push('가등기');
    if (trustOn) bad.push('신탁');
    const share = P(gap, /지분/).length;
    const C = bad.length ? { lv: 'r', t: `소유권에 ${bad.join('·')}이(가) 있어요`, s: bad.indexOf('경매개시결정') >= 0 ? '이미 경매 절차가 시작된 집이에요.' : bad.indexOf('신탁') >= 0 ? '법적 주인이 수탁자(보통 신탁회사)예요. 신탁원부와 수탁자·우선수익자 동의서를 꼭 확인해요.' : '소유권이 다툼 중이거나 다른 사람에게 넘어갈 수 있는 상태예요.' }
      : share ? { lv: 'y', t: '여러 사람이 지분으로 나눠 가진 집이에요', s: '공유자 모두(또는 지분 과반)의 동의로 계약해야 해요. 계약 상대가 누구인지 확인해요.' }
      : { lv: 'g', t: '소유권에 걸린 제한이 보이지 않아요', s: '가처분·가등기·경매개시결정·신탁이 보이지 않아요.' };
    return [{ k: 'loan', n: '담보 대출', ...A }, { k: 'owner', n: '집주인', ...B }, { k: 'title', n: '소유권', ...C }];
  }

  /* ---------- ⑥ 전입신고 가능 여부(건축물 용도) 맞춰 보기 ---------- */
  /** use: 'house'(주택)·'offi_home'(주거용 오피스텔)·'office'(업무시설)·'shop'(근린생활시설) · move: 'y'|'n'|'' */
  function moveCheck(o) {
    o = o || {};
    const blocked = o.move === 'n' || o.use === 'office' || o.use === 'shop';
    if (blocked) return { ok: false, lv: 'r', t: '전입신고를 할 수 없는 집이면 보증금을 법으로 보호받기 어려워요',
      s: `${o.use === 'shop' ? '건축물대장 용도가 근린생활시설(상가)이에요. ' : o.use === 'office' ? '건축물대장 용도가 업무시설이에요. ' : ''}전입신고를 못 하면 대항력·우선변제권(최우선변제 포함)이 생기지 않고, 전세보증보험 가입과 공적 전세대출도 어려워요. "전입 안 되는 조건"이라는 말이 있으면 계약 전에 꼭 다시 생각해 보세요.` };
    if (o.move === 'y' && (o.use === 'house' || o.use === 'offi_home')) return { ok: true, lv: 'g', t: '전입신고를 할 수 있는 집이에요', s: '잔금 날 바로 전입신고·확정일자를 받아야 보호가 시작돼요.' };
    return { ok: null, lv: 'n', t: '전입신고가 되는 집인지 먼저 확인해요', s: '건축물대장의 용도(주택·주거용 오피스텔인지)와 집주인·중개사에게 "전입신고 가능"을 확인해요. 전입이 안 되면 아래 보호 장치가 모두 적용되지 않아요.' };
  }

  /* ---------- ② 경매 후 남는 돈(추정) ---------- */
  const RATIO = { apt: 0.8, offi: 0.7, villa: 0.7, house: 0.7 };   // 보수적 가정(집예보가 정한 값 — 실제 낙찰가율은 지역·시기마다 다름, 화면에서 고칠 수 있음)
  function auction(o) {
    o = o || {}; const price = +o.price || 0, dep = +o.dep || 0; if (!(price > 0) || !(dep > 0)) return null;
    const ratio = Math.min(1, Math.max(0.3, +o.ratio || RATIO[o.type] || 0.7));
    const sale = Math.round(price * ratio), debt = +o.debt || 0, sdep = +o.seniorDep || 0, left = Math.max(0, sale - debt - sdep), back = Math.min(dep, left), short = dep - back;
    return { sale, ratio, debt, sdep, dep, left, back, short, lv: short <= 0 ? 'g' : short < dep * 0.3 ? 'y' : 'r',
      t: short <= 0 ? '추정 경매가로 계산하면 내 보증금을 모두 돌려받을 수 있는 수준이에요' : `추정 경매가로 계산하면 내 보증금 중 약 ${man(short)}이 모자랄 수 있어요`,
      how: `추정 경매가 = 시세 ${man(price)} × 낙찰가율 ${Math.round(ratio * 100)}%(보수적 가정) = ${man(sale)}. 여기서 먼저 받는 채권최고액 ${man(debt)}과 먼저 들어온 보증금 ${man(sdep)}을 빼고 남는 돈으로 계산했어요. 경매 비용·세금·최우선변제는 넣지 않은 단순 추정이에요.` };
  }
  function barsHtml(A) {
    if (!A) return '';
    const W = v => Math.max(0, Math.min(100, Math.round(v / Math.max(A.sale, A.dep + A.debt + A.sdep, 1) * 100)));
    const bar = (k, v, c) => `<div class="ri-bar"><span>${esc(k)}</span><i style="width:${W(v)}%;background:${c}"></i><b>${esc(man(v))}</b></div>`;
    return `<div class="ri-bars">${bar('추정 경매가', A.sale, '#8B95A1')}${bar('먼저 받는 채권최고액', A.debt, '#F04452')}${bar('먼저 들어온 보증금', A.sdep, '#FFB020')}${bar('남는 돈', A.left, '#3182F6')}${bar('내 보증금', A.dep, '#191F28')}</div>`;
  }

  /* ---------- ③ 최우선변제(담보물권 설정일 기준) ---------- */
  const ZONES = { seoul: '서울', over: '과밀억제권역(서울 제외)·세종·용인·화성·김포', metro: '광역시·안산·광주·파주·이천·평택', etc: '그 밖의 지역' };
  const SMALL = [
    { from: '2023-02-21', v: { seoul: [16500, 5500], over: [14500, 4800], metro: [8500, 2800], etc: [7500, 2500] } },
    { from: '2021-05-11', v: { seoul: [15000, 5000], over: [13000, 4300], metro: [7000, 2300], etc: [6000, 2000] } },
    { from: '2018-09-18', v: { seoul: [11000, 3700], over: null, metro: null, etc: [5000, 1700] } }];
  /** 기준 시점 = 가장 먼저 설정된(지워지지 않은) 담보물권 날짜 — 없으면 현행 */
  function baseDate(reg) { const d = live(reg && reg.eul).filter(x => /(근저당|저당권|전세권설정)/.test(x.purpose || '') && /^\d{4}-\d{2}-\d{2}$/.test(x.at || '')).map(x => x.at).sort()[0]; return d || ''; }
  function topPriority(o, reg) {
    o = o || {}; const z = ZONES[o.zone] ? o.zone : '', dep = +o.dep || 0, at = baseDate(reg);
    if (!z) return { lv: 'n', t: '지역을 고르면 최우선변제 대상인지 봐 드려요', s: '' };
    const row = at ? SMALL.find(r => at >= r.from) : SMALL[0];
    if (!row) return { lv: 'n', t: `가장 먼저 설정된 담보(${at})가 2018년 9월 18일보다 이전이에요`, s: '그 시점의 기준 금액은 국가법령정보센터 주택임대차보호법 시행령(부칙)에서 확인해 주세요.', at };
    const c = row.v[z];
    if (!c) return { lv: 'n', t: `${at} 설정 담보 기준 금액은 원문 확인이 필요해요`, s: '이 기간 이 지역의 금액은 집예보가 아직 공식 원문으로 확인하지 못했어요.', at };
    const basis = at ? `가장 먼저 설정된 담보(근저당 등) ${at} 기준` : '먼저 설정된 담보가 없어 현행 기준';
    if (!(dep > 0)) return { lv: 'n', t: `${ZONES[z]}: 보증금 ${man(c[0])} 이하면 ${man(c[1])}까지 먼저 받아요`, s: basis, at };
    if (dep > c[0]) return { lv: 'y', t: `내 보증금 ${man(dep)}은 최우선변제 대상(${man(c[0])} 이하)이 아니에요`, s: `${basis}. 경매 때 먼저 떼어 주는 돈이 없어서 확정일자 순서로만 받아요.`, at };
    return { lv: 'g', t: `최우선변제 대상이에요 — 경매 때 ${man(Math.min(dep, c[1]))}까지 먼저 받을 수 있어요`, s: `${basis}. 단, 경매로 팔린 금액의 절반까지만이고 전입신고·실제 거주가 경매개시결정 등기 전에 돼 있어야 해요.`, at };
  }

  /* ---------- ④ 보증보험·전세대출 가상 심사(걸린 조건을 늘 보여 줌) ---------- */
  function guarantees(o, mv) {
    o = o || {}; const dep = +o.dep || 0, price = +o.price || 0, debt = +o.debt || 0, metro = !!o.metro, type = o.type || '';
    const cap = metro ? 70000 : 50000, need = [];
    const C = (ok, t) => ({ ok, t });
    const common = [C(mv && mv.ok === false ? false : mv && mv.ok ? true : null, '전입신고·확정일자·실제 거주(가입 공통 조건)'), C(o.viol === 'y' ? false : o.viol === 'n' ? true : null, '위반건축물이 아님(건축물대장)')];
    const one = (n, cs) => { const fail = cs.filter(c => c.ok === false), unk = cs.filter(c => c.ok == null); return { n, lv: fail.length ? 'r' : unk.length ? 'y' : 'g', r: fail.length ? '가능성 낮음' : unk.length ? '확인 필요' : '가능성 있음', why: fail.map(c => c.t), unk: unk.map(c => c.t), checks: cs }; };
    if (!(dep > 0) || !(price > 0)) need.push('보증금·시세');
    const hug = one('HUG 전세보증금반환보증', [C(dep > 0 ? dep <= cap : null, `보증금 ${man(cap)} 이하(${metro ? '수도권' : '수도권 밖'})`), C(dep > 0 && price > 0 ? dep + debt <= price * 0.9 : null, `보증금 + 선순위채권 ≤ 시세의 90%(${price > 0 ? man(Math.round(price * 0.9)) : '-'})`), C(price > 0 ? debt <= price * 0.6 : null, '선순위채권 ≤ 시세의 60%')].concat(common));
    const hf = one('HF 전세지킴보증', [C(dep > 0 ? dep <= cap : null, `보증금 ${man(cap)} 이하`), C(dep > 0 && price > 0 ? dep + debt <= price * 0.9 : null, '보증금 + 선순위채권 ≤ 시세의 90%'), C(null, 'HF 전세자금보증 대출을 이용 중이거나 함께 신청')].concat(common));
    const sgi = one('SGI 전세금보장신용보험', [C(dep > 0 ? (type === 'apt' ? true : dep <= 100000) : null, type === 'apt' ? '아파트는 보증금 한도 없음' : '아파트 외 주택은 보증금 10억 원 이하'), C(dep > 0 && price > 0 ? dep + debt <= price : null, '보증금 + 선순위채권 ≤ 시세')].concat(common));
    return { list: [hug, hf, sgi], need };
  }
  const LOAN_KIND = { basic: ['일반', 5000, [30000, 20000]], newly: ['신혼가구', 7500, [40000, 30000]], kids2: ['미성년 2자녀 이상', 6000, [40000, 30000]], baby: ['신생아 가구', 13000, [50000, 40000]] };
  function beotimok(o, mv) {
    o = o || {}; const K = LOAN_KIND[o.hk] || LOAN_KIND.basic, dep = +o.dep || 0, inc = o.inc === '' || o.inc == null ? null : +o.inc, asset = o.asset === '' || o.asset == null ? null : +o.asset, area = +o.area || 0;
    const C = (ok, t) => ({ ok, t }), capD = o.metro ? K[2][0] : K[2][1];
    const cs = [C(o.home === 'y' ? true : o.home === 'n' ? false : null, '무주택 세대주(세대원 모두 무주택)'), C(inc == null ? null : inc <= K[1], `부부 합산 연소득 ${man(K[1])} 이하(${K[0]})`), C(asset == null ? null : asset <= 33700, '부부 합산 순자산 3억 3,700만 원 이하(2025년 기준)'),
      C(dep > 0 ? dep <= capD : null, `보증금 ${man(capD)} 이하(${o.metro ? '수도권' : '수도권 밖'})`), C(area > 0 ? area <= 85 : null, '전용면적 85㎡ 이하'), C(mv && mv.ok === false ? false : mv && mv.ok ? true : null, '전입신고가 되는 주택')];
    const fail = cs.filter(c => c.ok === false), unk = cs.filter(c => c.ok == null);
    return { n: `버팀목 전세자금대출(${K[0]})`, lv: fail.length ? 'r' : unk.length ? 'y' : 'g', r: fail.length ? '가능성 낮음' : unk.length ? '확인 필요' : '조건에 맞아요', why: fail.map(c => c.t), unk: unk.map(c => c.t), checks: cs,
      note: '기준은 해마다 바뀔 수 있어요. 최종 심사는 기금e든든·취급 은행에서 해요.' };
  }
  function checkHtml(x) {
    return `<div class="ri-ck lv-${x.lv}"><h4>${esc(x.n)} <b>${esc(x.r)}</b></h4>${x.why.length ? `<p class="ri-why">걸린 조건: ${esc(x.why.join(' · '))}</p>` : ''}${x.unk.length ? `<p class="ri-unk">더 확인할 것: ${esc(x.unk.join(' · '))}</p>` : ''}
      <ul>${x.checks.map(c => `<li class="${c.ok === true ? 'ok' : c.ok === false ? 'no' : 'q'}">${c.ok === true ? '✓' : c.ok === false ? '✕' : '?'} ${esc(c.t)}</li>`).join('')}</ul>${x.note ? `<small>${esc(x.note)}</small>` : ''}</div>`;
  }

  /* ---------- ⑤ 꼭 할 일 ---------- */
  const MUST = [
    { t: '잔금 날: 전입신고 + 확정일자를 그날 바로', s: '보증금을 보내는 날 주민센터·정부24에서 전입신고를 하고 확정일자를 받아요. 대항력은 전입신고 다음 날 0시부터 생겨요. 잔금 직전 등기부를 한 번 더 떼어 그사이 새 근저당이 없는지도 봐요.' },
    { t: '보증금을 다 돌려받기 전에는 주소를 옮기지 않기', s: '만기에 보증금을 못 받았는데 다른 곳으로 전입하면 대항력·우선변제권을 잃어요. 꼭 옮겨야 하면 먼저 임차권등기명령을 신청해 등기된 것을 확인한 뒤 옮겨요.' },
    { t: '경매가 시작되면: 배당요구 종기까지 배당요구', s: '집이 경매에 넘어가면 법원이 정한 배당요구 종기(마감일)까지 배당요구 신청을 해야 보증금을 나눠 받을 수 있어요. 법원 경매정보·우편 안내를 확인하고, 마감일을 놓치지 않게 전문가와 상의해요.' }];
  function mustHtml() { return `<div class="ri-must">${MUST.map(m => `<details><summary>${esc(m.t)}</summary><p>${esc(m.s)}</p></details>`).join('')}</div>`; }

  /* ---------- 등기 요약 · 이력 ---------- */
  const mask = s => { s = String(s || '').trim(); if (!s) return ''; if (/(주식회사|\(주\)|은행|공사|조합|금고|신탁|캐피탈|보험|공단|유한회사)/.test(s)) return s; return s.length <= 1 ? '*' : s[0] + '*'.repeat(Math.min(3, s.length - 1)); };
  function summary(reg) {
    const gap = reg && reg.gap || [], eul = reg && reg.eul || [];
    const owners = P(gap, /(소유권보존|소유권이전)/).filter(x => !/가등기|청구권/.test(x.purpose));
    const last = owners[owners.length - 1];
    return {
      own: last ? [{ who: mask(last.holder), at: last.at, cause: last.cause || '', share: /지분/.test(last.purpose) }] : [],
      gapEtc: P(gap, /(압류|가압류|가처분|가등기|경매|신탁|임차권)/).map(x => ({ p: x.purpose, at: x.at, who: mask(x.holder) })),
      eul: P(eul, /(근저당|저당권|전세권|임차권|지상권|지역권)/).filter(x => !/말소/.test(x.purpose)).map(x => ({ p: x.purpose, at: x.at, amt: wonOf(x.amount), who: mask(x.holder) }))
    };
  }
  function insights(reg, today) {
    const gap = reg && reg.gap || [], eul = reg && reg.eul || [], out = [];
    gap.filter(x => /신탁/.test(x.purpose || '') && !/말소/.test(x.purpose || '')).forEach(x => out.push({ k: 'trust', t: `${x.at.slice(0, 4)}년 ${x.cancelled ? '신탁이 설정됐다가 지금은 지워졌어요' : '신탁이 설정돼 지금도 남아 있어요'}`, s: x.cancelled ? '지금은 신탁이 아니지만, 과거에 수탁자에게 소유권이 넘어갔던 집이에요.' : '법적 주인이 수탁자예요. 신탁원부를 꼭 확인해요.' }));
    eul.filter(x => /전세권설정/.test(x.purpose || '') && wonOf(x.amount) > 0).forEach(x => out.push({ k: 'jeonse', t: `${x.at.slice(0, 4)}년 전세권 ${man(wonOf(x.amount))} 설정${x.cancelled ? ' → 이후 말소' : ''}`, s: '그 무렵 이 집의 전세 보증금 수준을 짐작할 수 있는 참고 기록이에요.' }));
    const owners = gap.filter(x => /(소유권이전|소유권보존)/.test(x.purpose || '') && !/(가등기|청구권|말소)/.test(x.purpose || ''));
    const last = owners[owners.length - 1];
    if (last) out.push({ k: 'last', t: `최근 소유권 이전: ${last.at}${last.cause ? ` · ${last.cause}` : ''}`, s: /(경매|공매)/.test(last.cause) ? '경매·공매로 주인이 바뀐 집이에요. 이전 권리가 정리됐는지 확인해요.' : /(증여|상속)/.test(last.cause) ? '돈을 주고 사지 않고 물려받은 집이에요. 집주인의 실제 자금 사정을 확인해요.' : '최근 주인이 바뀐 시점과 이유예요.' });
    const t = today || new Date().toISOString().slice(0, 10), y2 = `${+t.slice(0, 4) - 2}${t.slice(4)}`;
    const recent = owners.filter(x => x.at >= y2 && /소유권이전/.test(x.purpose));
    if (recent.length >= 2) out.push({ k: 'flip', lv: 'r', t: `최근 2년 동안 주인이 ${recent.length}번 바뀌었어요`, s: '짧은 기간에 소유자가 자주 바뀐 집은 전세 사기 사례에서 자주 보이는 신호예요. 집주인과 거래 경위를 꼭 확인해요.' });
    return out;
  }
  function timelineHtml(reg) {
    const row = x => `<li class="${x.cancelled ? 'cx' : ''}"><time>${esc(x.at)}</time> <b>${esc(x.purpose)}</b>${x.cause ? ` · ${esc(x.cause)}` : ''}${x.amount ? ` · ${esc(man(wonOf(x.amount)))}` : ''}${x.holder ? ` · ${esc(mask(x.holder))}` : ''}${x.cancelled ? ' <small>(말소)</small>' : ''}</li>`;
    return `<div class="ri-tl"><h4>갑구 — 소유권</h4><ol>${(reg.gap || []).map(row).join('')}</ol><h4>을구 — 소유권 외 권리</h4><ol>${(reg.eul || []).map(row).join('') || '<li>기록 없음</li>'}</ol></div>`;
  }
  function summaryHtml(S) {
    const tr = (a, b, c, d) => `<tr><td>${a}</td><td>${b}</td><td>${c}</td><td class="n">${d}</td></tr>`;
    return `<table class="ri-sum"><thead><tr><th>구분</th><th>내용</th><th>날짜</th><th class="n">금액</th></tr></thead><tbody>
      ${S.own.map(o => tr('1. 소유자', esc(`${o.who}${o.share ? '(지분)' : ''}${o.cause ? ' · ' + o.cause : ''}`), esc(o.at), '')).join('') || tr('1. 소유자', '읽지 못함', '', '')}
      ${S.gapEtc.map(x => tr('2. 갑구 기타', esc(`${x.p}${x.who ? ' · ' + x.who : ''}`), esc(x.at), '')).join('') || tr('2. 갑구 기타', '없음', '', '')}
      ${S.eul.map(x => tr('3. 을구', esc(`${x.p}${x.who ? ' · ' + x.who : ''}`), esc(x.at), x.amt ? esc(man(x.amt)) : '')).join('') || tr('3. 을구', '없음', '', '')}</tbody></table>`;
  }
  const NOTE = '이 화면은 올린 등기부의 글자를 읽어 정리한 참고 자료예요. 법적 효력이 없고, 계약 전에 등기부 원본을 다시 떼어 확인해 주세요. 법률 판단이 아니니 공인중개사·법무사·변호사와 함께 확인해 주세요.';
  /** 한 화면 HTML — o: 사용자가 넣은 조건(이 기기 메모리) */
  function html(reg, o, today) {
    o = o || {};
    const mv = moveCheck(o), V = verdict(reg, o), A = auction(o), T = topPriority(o, reg), G = guarantees(o, mv), L = beotimok(o, mv), S = summary(reg), I = insights(reg, today);
    return `<section class="ri">
      ${mv.lv !== 'g' ? `<div class="ri-alert lv-${mv.lv}"><b>${esc(mv.t)}</b><p>${esc(mv.s)}</p></div>` : ''}
      <h3>한눈에 판정</h3><div class="ri-v">${V.map(v => `<div class="lv-${v.lv}"><small>${esc(v.n)}</small><b>${LV[v.lv]}</b><p>${esc(v.t)}</p><small>${esc(v.s)}</small></div>`).join('')}</div>
      <h3>내 보증금 vs 경매 후 남는 돈 <small>추정</small></h3>${A ? `<p class="lv-${A.lv}"><b>${esc(A.t)}</b></p>${barsHtml(A)}<p class="ri-how">${esc(A.how)}</p>` : '<p class="ri-how">내 보증금과 시세를 넣으면 계산해요.</p>'}
      <h3>최우선변제</h3><p class="lv-${T.lv}"><b>${esc(T.t)}</b><br><small>${esc(T.s)}</small></p>
      <h3>보증보험 가상 심사</h3>${G.list.map(checkHtml).join('')}
      <h3>전세대출 가상 심사 <small>공적 상품</small></h3>${checkHtml(L)}
      <h3>꼭 할 일</h3>${mustHtml()}
      <h3>주요 등기사항 요약</h3>${summaryHtml(S)}
      ${I.length ? `<h3>등기 이력에서 보이는 것</h3><ul class="ri-ins">${I.map(x => `<li class="${x.lv ? 'lv-' + x.lv : ''}"><b>${esc(x.t)}</b><small>${esc(x.s)}</small></li>`).join('')}</ul>` : ''}
      <details><summary>갑구·을구 순서대로 보기(말소는 줄 그음)</summary>${timelineHtml(reg)}</details>
      <p class="ri-note">${esc(NOTE)}</p></section>`;
  }
  /** 우리 요약만 PDF(브라우저 인쇄 → PDF 저장) — 새 창 하나, 서버 전송 없음 */
  function printSummary(htmlStr) {
    if (typeof window === 'undefined') return false;
    const w = window.open('', '_blank'); if (!w) return false;
    /* 모든 쪽에 집예보 머리글·바닥글(발행 일시·출처)·쪽 번호·옅은 워터마크(assets/print-brand.js, 대표 12/20 10:12) — 못 불러왔으면 예전 모양 */
    const PB = root.JDJ_PRINTBRAND, body = `${CSS}details{display:block}details>*{display:block}`;
    w.document.write(PB ? PB.page(htmlStr, { title: '집예보 등기 점검 요약', doc: '등기부 분석 요약', source: '사용자가 올린 등기사항증명서(인터넷등기소)', note: NOTE, css: body + 'main.jpb-b{max-width:760px;margin:auto}' })
      : `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>집예보 등기 점검 요약</title><style>${body}body{font-family:sans-serif;padding:16px;max-width:760px;margin:auto}</style></head><body><p style="font-weight:700">집예보 · 등기부 분석 요약</p>${htmlStr}</body></html>`);
    w.document.close(); w.focus(); setTimeout(() => { try { w.print(); } catch (e) {} }, 300); return true;
  }
  const CSS = '.ri h3{font-size:16px;margin:16px 0 6px}.ri h3 small{font-size:12px;color:#6B7684}.ri-v{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.ri-v>div{border:1px solid #E5E8EB;border-radius:12px;padding:8px;font-size:13px;line-height:1.45;word-break:keep-all}.ri-v b{display:block;font-size:16px}.ri-v p{margin:2px 0;font-weight:700}'
    + '.lv-g b{color:#1B7A43}.lv-y b{color:#8A5A00}.lv-r b{color:#C2410C}.ri-alert{border:2px solid #F04452;background:#FFF5F5;border-radius:12px;padding:10px 12px}.ri-alert p{margin:4px 0 0;font-size:14px;line-height:1.55}'
    + '.ri-bars{margin:6px 0}.ri-bar{display:grid;grid-template-columns:110px 1fr auto;align-items:center;gap:6px;font-size:12.5px;margin:3px 0}.ri-bar i{display:block;height:10px;border-radius:5px;min-width:2px}.ri-how{font-size:12.5px;color:#6B7684;line-height:1.55}'
    + '.ri-ck{border:1px solid #E5E8EB;border-radius:12px;padding:8px 10px;margin:6px 0}.ri-ck h4{margin:0 0 4px;font-size:14.5px}.ri-ck ul{list-style:none;margin:4px 0 0;padding:0;font-size:13px;line-height:1.6}.ri-ck li.no{color:#C2410C;font-weight:700}.ri-ck li.q{color:#6B7684}.ri-why{color:#C2410C;font-size:13px;margin:2px 0;font-weight:700}.ri-unk{color:#6B7684;font-size:12.5px;margin:2px 0}'
    + '.ri-must details{border:1px solid #E5E8EB;border-radius:12px;padding:8px 10px;margin:6px 0}.ri-must summary{font-weight:700;font-size:14px}.ri-must p{font-size:13.5px;line-height:1.6;margin:6px 0 0}'
    + '.ri-sum{width:100%;border-collapse:collapse;font-size:12.5px}.ri-sum td,.ri-sum th{border-bottom:1px solid #E5E8EB;padding:5px 4px;text-align:left;vertical-align:top;word-break:keep-all}.ri-sum .n{text-align:right;white-space:nowrap}'
    + '.ri-tl ol{padding-left:18px;font-size:13px;line-height:1.6}.ri-tl li.cx{text-decoration:line-through;color:#8B95A1}.ri-ins{list-style:none;padding:0;margin:0}.ri-ins li{margin:6px 0;font-size:13.5px}.ri-ins small{display:block;color:#4E5968}.ri-note{font-size:12.5px;color:#6B7684;margin-top:12px}'
    + '.ri-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 8px}.ri-form label{display:flex;flex-direction:column;gap:2px;font-size:12.5px;color:#4E5968}.ri-form input,.ri-form select{min-height:44px;border:1px solid #E5E8EB;border-radius:10px;padding:0 8px;font:inherit;font-size:15px;width:100%;box-sizing:border-box}.ri-form .dck-l{grid-column:1/-1}'
    + '@media(max-width:420px){.ri-v{grid-template-columns:1fr}.ri-bar{grid-template-columns:88px 1fr auto}}';
  const API = { LV, RATIO, ZONES, SMALL, MUST, NOTE, verdict, moveCheck, auction, barsHtml, baseDate, topPriority, guarantees, beotimok, summary, insights, html, timelineHtml, summaryHtml, printSummary, mask, CSS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JDJ_REGIN = API;
})(typeof window !== 'undefined' ? window : globalThis);
