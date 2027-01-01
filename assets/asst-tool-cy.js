/* 내 비서 도구 층 — 청약 법규·자격(cy_rules) · engine #333 v2 도구 층(도구 층 담당, 대표 12/24 08:49 '외부 AI 가 집예보 자료·계산기를 직접 고르게')
   #582(claude/ai-free-answer 811c679) 의 assets/asst-cy-rules.js 를 그대로 옮기고 두 가지를 고침 — 이 파일이 그 파일을 대신해요(둘 중 하나만 병합):
     ① 가점제·추첨제 비율(topic ratio)을 숫자 칸(gajum·chucheom %)으로도 돌려줌 + area(㎡)·zone(tg 투기과열·ov 청약과열·pub 수도권 공공주택지구·etc 그 밖) 을 주면
        그 칸 하나를 answer 로 — 독립 검증 12/24 08:33 P0(J02 '일반공급은?': rule_info 의 긴 문자열이 '가점제'에서 잘려 AI 가 85㎡ 초과를 100% 로 지어냄) 재발 방지
     ② 국민주택(공공) 일반공급 선정 방식(순차제)은 엔진에 숫자가 없어 gap 으로 밝힘
   대표 12/24 07:04 "청약 관련 특별공급 등 법 규정 내용 모두 있어? 그런 질문을 해도 답변이 나와야 돼":
   집예보 청약 엔진(chungyak/cy-engine.js — 「주택공급에 관한 규칙」 국토교통부령 제1635호 2026. 11. 24. 시행, 조문 대조 2026. 11. 26.)의
   특별공급 8종(신혼부부·생애최초·다자녀·노부모 부양·신생아·기관추천·청년·이전기관)·1순위·가점제/추첨제 비율·예치기준금액·무주택 예외·부양가족 인정 기준을
   외부 AI 가 부르는 도구로 그대로 돌려줌(새로 지어내지 않음 — 엔진 문장·조문 그대로). 사용자가 조건(혼인·자녀·집 수·2세 미만 자녀·65세 이상 부모 등)을 주면 엔진 판정까지.
   엔진에 없는 규정(재당첨 제한 기간 등)은 '집예보 자료에 없음'으로 밝힘 — AI 가 기억(옛 법)으로 단정하지 않게.
   브라우저 window.JDJ_XCY(DEFS 등록) · JDJ_CYRULES, node require. 시험: node tools/tool-screen-equiv-test.js */
(function (root) {
  'use strict';
  const CYE_ = E => (E && E.CYE) || root.JDJ_CYE || (typeof require === 'function' ? (() => { try { return require('../chungyak/cy-engine.js'); } catch (e) { return null; } })() : null);
  const SP = ['new', 'first', 'multi', 'old', 'baby', 'inst', 'youth', 'reloc'];
  const KO = { new: '신혼부부', first: '생애최초', multi: '다자녀가구', old: '노부모 부양', baby: '신생아', inst: '기관추천', youth: '청년(공공분양)', reloc: '이전기관 종사자 등' };
  const G_KO = { ok: '조건 충족(확인한 범위)', chk2: '확인 필요', no: '해당 안 됨' };
  const GAPS = {
    multi_score: '다자녀 특별공급 배점표의 항목별 점수(자녀 수·영유아·3세대·무주택기간·거주기간·통장 가입기간)는 집예보 엔진에 항목 이름만 있고 점수는 없어요 — 입주자모집공고문의 배점표를 확인하세요.',
    dup: '같은 단지에서 특별공급 여러 유형(예: 생애최초와 신혼부부)에 함께 신청할 수 있는지, 특별공급과 일반공급을 함께 넣을 수 있는지, 특별공급 횟수 제한(평생 횟수)은 집예보 청약 엔진에 정리돼 있지 않아요 — 입주자모집공고문의 \'중복 청약\'·\'특별공급 횟수 제한\' 안내와 청약홈에서 확인하세요.',
    smallcheap: '무주택으로 보는 소형·저가주택의 면적·가격 기준(지역별 공시가격 상한 등)은 집예보 엔진에 숫자로 정리돼 있지 않아요 — 엔진에는 \'소형·저가주택 1채(공고문 기준)\'까지만 있어요. 입주자모집공고문의 무주택 예외 기준을 확인하세요.',
    pub_general: '국민주택(공공분양) 일반공급은 가점제가 아니라 순차제(무주택 기간·납입 인정 횟수·저축 총액 순 — 규칙 제27조)로 뽑는데, 집예보 청약 엔진에는 단계별 기준 숫자가 정리돼 있지 않아요. 입주자모집공고문의 \'일반공급 입주자 선정 방법\'을 확인하세요.',
    youth_detail: '청년 특별공급의 소득·자산 기준과 공급 비율은 「공공주택 특별법 시행규칙」과 공고문을 따르며 집예보 엔진에 숫자로 정리돼 있지 않아요.'
  };
  const yn = v => /^(y|yes|네|예|있|true)/i.test(String(v == null ? '' : v)) ? 'y' : /^(n|no|아니|없|false)/i.test(String(v == null ? '' : v)) ? 'n' : '';
  const dateOf = v => { const m = /^(\d{4})(?:-(\d{1,2}))?(?:-(\d{1,2}))?/.exec(String(v || '')); return m ? `${m[1]}-${String(m[2] || 12).padStart(2, '0')}-${String(m[3] || (m[2] ? 1 : 31)).padStart(2, '0')}` : ''; };

  /** a: { topic, area(㎡ — 예치금 구간), kind('p' 민영|'g' 국민·공공), married('y'|'n'|날짜), kids, house('0'|'1'|'2'), baby('y'|'n'), old('y'|'n'), sido, size(0|1|2), reg('y'|'n'), birth, acc_months } */
  function run(a, E) {
    a = a || {}; const C = CYE_(E); if (!C || !C.eligibility) return { ok: false, why: 'nodata' };
    const topic = String(a.topic || 'special');
    const asOf = `${C.SPECIAL_LAW.name} ${C.SPECIAL_LAW.from} 시행 · 조문 대조 ${C.SPECIAL_LAW.checked}`;
    const src = [{ t: '주택공급에 관한 규칙(국가법령정보센터)', url: C.RULE_SRC }].concat((C.RULE_LINKS || []).slice(1, 3).map(x => ({ t: x[0], url: x[1] })));
    const base = (head, extra) => Object.assign({ ok: true, value: Object.assign({ head }, extra.value || {}), basis: extra.basis || [head], asOf, src }, extra.tbl ? { tbl: extra.tbl } : {});
    const today = (E && E.today) || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), ref = new Date(today);
    /* 재당첨 제한·전매제한·실거주의무: 청약 분양가·입지 화면(chungyak/price — assets/cy-plan.js rules, 2026-11-27 국가법령정보센터 원문 대조)과 같은 함수 */
    if (topic === 'rewin' || topic === 'resale' || topic === 'live') {
      const P = (E && E.CYPLAN) || root.JDJ_CYPLAN || (typeof require === 'function' ? (() => { try { return require('./cy-plan.js'); } catch (e) { return null; } })() : null);
      if (!P || !P.rules) return { ok: false, why: 'nodata' };
      if (!a.sido) {
        /* 시·도를 모를 때도 쓸모 있는 답 먼저(v2 매트릭스 12/24 — 일반 AI 는 '최대 10년, 그 밖 1~7년'으로 답하는데 집예보는 묻기만): 같은 규칙 함수로 대표 경우별 값 + 되묻기 */
        const CASES = [['서울 투기과열지구·분양가상한제', { f: ['투기과열지구', '분양가상한제'], sd: '서울특별시' }], ['수도권 규제 없는 곳', { f: [], sd: '경기도' }], ['지방 규제 없는 곳', { f: [], sd: '대전광역시' }]];
        const cases = CASES.map(([nm, c]) => { let R = null; try { R = P.rules({ f: c.f, sd: c.sd, ad: c.sd, g: '', n: '', k: a.kind === 'g' ? '국민' : '민영' }); } catch (e) { R = null; }
          return R ? { case: nm, rewin: R.rewin && R.rewin.y ? R.rewin.y + '년' : (R.rewin && R.rewin.chk ? '공고문 확인' : '보통 없음'), resale: R.resale, live: R.live && R.live.has ? '있음' : '보통 없음' } : null; }).filter(Boolean);
        return { ok: false, why: 'need', need: ['sido'], ask: { key: 'sido', t: '청약할 단지는 어느 시·도(경기면 시까지)인가요?', why: '이걸 여쭤보는 이유: 전매제한·재당첨 제한 기간은 수도권 여부·규제지역·분양가상한제에 따라 달라요' },
          value: cases.length ? { cases, msg: '지역을 모르니 대표 경우별 값(cases)을 먼저 보여 주고 지역을 물으세요 — 한 경우로 단정하지 마세요' } : undefined,
          basis: cases.map(x => `${x.case}: 재당첨 제한 ${x.rewin} · 전매제한 ${x.resale} · 실거주 의무 ${x.live}`) };
      }
      const f = [].concat(a.zone === 'tg' ? ['투기과열지구'] : a.zone === 'ov' ? ['조정대상지역'] : [], a.sh === 'y' ? ['분양가상한제'] : [], a.pub_land === 'y' ? ['공공주택지구'] : [], a.lease === 'y' ? ['토지임대부'] : []);
      const sdF = (C.SIDO || []).find(x => x === a.sido || x.indexOf(String(a.sido)) === 0) || a.sido;
      const R = P.rules({ f, sd: sdF, ad: sdF + ' ' + (a.city || ''), g: a.city || '', n: '', k: a.kind === 'g' ? '국민' : '민영' });
      const v = topic === 'rewin' ? { years: R.rewin.y, check_notice: !!R.rewin.chk, text: R.rewin.txt } : topic === 'resale' ? { period: R.resale, why: R.resaleWhy } : { has: R.live.has, text: R.live.txt };
      return { ok: true, value: Object.assign({ topic, sido: R.sd, capital: R.cap, regulated: R.reg, flags: R.flags }, v, { all: { rewin: R.rewin.y ? R.rewin.y + '년' : R.rewin.chk ? '공고문 확인' : '보통 없음', resale: R.resale, live: R.live.has ? '있음' : '보통 없음' } }),
        basis: [topic === 'rewin' ? R.rewin.txt : topic === 'resale' ? `전매제한 ${R.resale} — ${R.resaleWhy}` : R.live.txt, '단지별 확정 기간은 입주자모집공고문이 기준'],
        asOf: '주택공급에 관한 규칙 제54조 · 주택법 시행령 제73조 별표 3 · 주택법 제57조의2(2026-11-27 원문 대조)', src: [{ t: '주택공급에 관한 규칙·주택법(국가법령정보센터)', url: 'https://www.law.go.kr/법령/주택공급에관한규칙' }], screen: 'chungyak/price/' };
    }
    if (GAPS[topic]) return base('집예보 청약 자료에 없는 규정이에요', { value: { gap: GAPS[topic], msg: '이 규정은 집예보 자료에 없다고 밝히고, 기억으로 기간·점수를 단정하지 말고 공고문·청약홈 확인을 안내하세요' } });
    if (topic === 'ratio') {
      /* 숫자 칸은 엔진 lottery() 문자열에서 그대로 읽어요(새 비율을 만들지 않음) — '가점제 40% · 추첨제 60%' → {gajum:40, chucheom:60} · '…이하(시장·군수·구청장 공고)' 는 upTo 표시 */
      const cell = (f, b) => { const L = C.lottery(f, b, '경기도'), g = /가점제\s*(\d+)%/.exec(L.txt), c = /추첨제\s*(\d+)%/.exec(L.txt);
        return { txt: L.txt, gajum: g ? +g[1] : (/가점제 없음/.test(L.txt) ? 0 : null), chucheom: c ? +c[1] : (g && !/이하/.test(L.txt) ? 100 - +g[1] : null), upTo: /이하/.test(L.txt) }; };
      const ZONES = [['tg', ['투기과열지구'], '투기과열지구'], ['ov', ['조정대상지역'], '청약과열지역(조정대상지역)'], ['pub', ['공공주택지구'], '수도권 공공주택지구'], ['etc', [], '그 밖의 지역']];
      const bands = ['전용 60㎡ 이하', '60~85㎡', '85㎡ 초과'], rows = [], cells = [];
      ZONES.forEach(([k, f, nm]) => { const cs = [0, 1, 2].map(b => cell(f, b)); rows.push([nm].concat(cs.map(x => x.txt))); cs.forEach((x, b) => cells.push(Object.assign({ zone: k, zoneName: nm, band: bands[b] }, x))); });
      const note = C.lottery(['투기과열지구'], 1, '서울특별시').note.concat(C.lottery(['공공주택지구'], 1, '경기도').note);
      const ar = +a.area || 0, bi = ar > 0 ? C.bandOf(ar) : -1, zk = ['tg', 'ov', 'pub', 'etc'].indexOf(a.zone) >= 0 ? a.zone : '';
      const pick = cells.filter(x => (!zk || x.zone === zk) && (bi < 0 || x.band === bands[bi]));
      const answer = (zk || bi >= 0) && pick.length ? pick.map(x => `${x.zoneName} ${x.band}: ${x.txt}`).join(' · ') : '';
      const extra = a.kind === 'g' ? { pub_general: GAPS.pub_general } : {};
      return base('민영주택 일반공급 가점제·추첨제 비율(규칙 제28조 제2항·제4항)', { value: Object.assign({ rows: rows.map(r => r.join(' · ')), cells, notes: [...new Set(note)], scope: '민영주택 일반공급 — 국민주택(공공분양)은 순차제라 이 비율이 아니에요' }, answer ? { answer, say: `답에 '${answer}'를 그대로 쓰세요(비율을 바꾸거나 100%로 단정하지 않기)` } : {}, extra),
        basis: [answer || '민영주택 일반공급 가점제·추첨제 비율 — 규칙 제28조 제2항·제4항'].concat(note.slice(0, 1)),
        tbl: { cap: '민영주택 가점제·추첨제 비율 — 규칙 제28조 제2항·제4항(2026. 11. 24. 시행 규칙에서 바뀌지 않음)', head: ['지역', bands[0], bands[1], bands[2]], rows } });
    }
    if (topic === 'deposit') {
      const D = C.DEPOSIT, nm = { sb: '서울·부산', metro: '그 밖의 광역시', etc: '그 밖의 지역' }, rows = Object.keys(D).map(k => [nm[k]].concat(D[k].map(v => `${v.toLocaleString('ko-KR')}만 원`)));
      /* 면적을 말하면 그 구간 값을 바로(실제 AI 시험: '지방 102㎡ 예치금'에 표 칸을 한 칸 밀려 읽어 400만 원이라고 답함) — 102㎡는 '102㎡ 이하' 구간 */
      const ar = +a.area || 0, band = ar > 0 ? (ar <= 85 ? 0 : ar <= 102 ? 1 : ar <= 135 ? 2 : 3) : -1, bandKo = ['85㎡ 이하', '102㎡ 이하', '135㎡ 이하', '모든 면적(135㎡ 초과)'];
      const pick = band >= 0 ? `전용 ${ar}㎡는 '${bandKo[band]}' 구간 — ` + Object.keys(D).map(k => `${nm[k]} ${D[k][band].toLocaleString('ko-KR')}만 원`).join(' · ') : '';
      return base(pick ? `민영주택 청약 예치기준금액: ${pick}` : '민영주택 청약 예치기준금액(규칙 별표 2 — 입주자모집공고문 인용 기준)', { value: Object.assign({ rows: rows.map(r => r.join(' · ')) }, pick ? { answer: pick, say: `답 첫 문장에 '${pick}'을 그대로 쓰세요(표 칸을 옮겨 읽지 않기)` } : {}), tbl: { cap: '민영주택 예치기준금액(주민등록 주소 기준 지역별)', head: ['지역', '85㎡ 이하', '102㎡ 이하', '135㎡ 이하', '모든 면적'], rows } });
    }
    if (topic === 'nohome') {
      const m = C.mistakes({}, {}, ref), home = m.rows.find(r => r.id === 'house'), h0 = m.rows.find(r => r.id === 'home');
      return base('무주택 기준·무주택기간 산정(규칙 제2조·제53조·별표 1)', { value: { rules: [
        '무주택기간은 만 30세가 된 날부터 세요. 만 30세 전에 혼인신고를 했으면 혼인신고일부터 세요. 집을 가졌다가 팔았으면 마지막으로 판 날부터 다시 세요(별표 1 제1호 가목).',
        '무주택세대구성원은 본인·배우자(등본이 달라도)·같은 등본의 부모·조부모·자녀·손자녀 모두 집이 없어야 해요.',
        '세대원의 분양권·입주권도 주택으로 봐요(2018. 12. 11. 이후 계약·취득분).'].concat(home.items.filter(x => /예외/.test(x))), law: [home.law, h0.law] } });
    }
    if (topic === 'deps') {
      const R = C.DEP_RULE;
      return base('부양가족 인정 기준(별표 1) — 지금 시행 중인 것과 2027. 11. 25. 이후 공고부터 바뀌는 것', { value: { now: R.now, from: R.from, changes: R.changes, law: R.law } });
    }
    /* 특별공급·1순위: 엔진 판정(조건을 주면 그 조건으로, 없으면 요건 목록) */
    const kinds = a.kind === 'p' || a.kind === 'g' ? [a.kind] : ['p', 'g'];
    const mar = String(a.married || ''), married = /^\d{4}/.test(mar) ? true : yn(mar) === 'y' ? true : yn(mar) === 'n' ? false : null;
    const given = ['married', 'kids', 'house', 'baby', 'old', 'birth', 'acc_months'].some(k => a[k] != null && a[k] !== '');
    const A = { married, marDate: /^\d{4}/.test(mar) ? dateOf(mar) : (married ? today : ''), birth: a.birth ? dateOf(a.birth) : '', accDate: a.acc_months != null ? new Date(ref.getFullYear(), ref.getMonth() - (+a.acc_months || 0), ref.getDate()).toISOString().slice(0, 10) : '', own: a.house != null && String(a.house) !== '0' };
    if (a.acc_months == null) A.quick = 0;   // 통장을 모르면 '없음'이 아니라 '확인 필요'
    if (married == null) A.married = null;
    const out = [];
    kinds.forEach(k => {
      const e = { sido: a.sido || '경기도', kind: k, reg: a.reg === 'y' || a.reg === 'n' ? a.reg : 'u', house: a.house != null ? String(Math.min(2, +a.house || 0)) : '0', size: [0, 1, 2].indexOf(+a.size) >= 0 ? +a.size : 0, dep: '', cnt: '', head: 'u', win: 'u', kids: +a.kids || 0, ever: 'u', tax: 'u', old: yn(a.old) || (given ? 'n' : 'n'), baby: yn(a.baby) || 'n', inst: 'u', reloc: 'u' };
      C.eligibility(A, e, ref).forEach(r => out.push(Object.assign({ kind: k }, r)));
    });
    const want = topic === 'rank1' ? ['rank1'] : topic === 'special' || topic === 'all' ? SP.concat(topic === 'all' ? ['rank1'] : []) : [topic];
    const rows = out.filter(r => want.indexOf(r.id) >= 0);
    if (!rows.length) return { ok: false, why: 'args', need: ['topic'] };
    const kName = k => (k === 'p' ? '민영' : '국민·공공');
    /* 여러 유형을 한꺼번에(special·all) 돌려줄 때는 AI 에 넘기는 결과가 6,000자에서 잘리지 않게(llm-gateway slimOf — 잘리면 JSON 이 깨져 '가점제'처럼 끊긴 문장이 감) 줄여서:
       요건 3개·선정 방식 160자·서류 빼기. 한 유형의 전체 요건은 topic 을 그 유형으로 다시 부르면 나와요(more) */
    const many = want.length > 2, cut = (t, n) => { t = String(t || '').replace(/\s+/g, ' '); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
    const lot = rows.length > 9, L = rows.length > 16 ? { how: 80, req: 1, rq: 70, inc: 70 } : lot ? { how: 90, req: 2, rq: 70, inc: 80 } : { how: 160, req: 3, rq: 120, inc: 140 };   // 민영·국민 둘 다(16줄)면 더 짧게
    const items = rows.map(r => ({ type: r.id, name: r.t, kind: kName(r.kind), how: many ? cut(r.how, L.how) : r.how || '', req: (r.items || []).slice(0, many ? L.req : 6).map(x => many ? cut(x, L.rq) : x), income: many ? cut(r.inc, L.inc) : r.inc || '', docs: many ? [] : (r.docs || []).slice(0, 4), law: r.law, judged: given ? G_KO[r.g] || r.g : '' })).map(x => { if (many) Object.keys(x).forEach(k => { if (x[k] === '' || (Array.isArray(x[k]) && !x[k].length)) delete x[k]; }); return x; });
    const head = topic === 'special' || topic === 'all' ? `특별공급 ${new Set(rows.map(r => r.id)).size}종(${kinds.map(kName).join('·')}주택) — 「주택공급에 관한 규칙」 제35조~제49조` : `${(KO[topic] || '1순위')} ${topic === 'rank1' ? '' : '특별공급 '}— ${rows[0].law}`;
    const one = (r, f) => String(f(r) || '').replace(/\s+/g, ' ').slice(0, 140);
    const tbl = { cap: `${head}${given ? ' · 말씀하신 조건으로 판정' : ''}(${asOf})`, head: given ? ['유형', '주택', '판정', '확인할 것', '선정 방식', '근거'] : ['유형', '주택', '대상·요건', '선정 방식', '소득 기준', '근거'],
      rows: rows.map(r => given ? [r.t, kName(r.kind), G_KO[r.g] || r.g, one(r, x => (x.items || [])[0]), one(r, x => x.how), r.law] : [r.t, kName(r.kind), one(r, x => (x.items || []).join(' · ')), one(r, x => x.how), one(r, x => x.inc) || '-', r.law]) };
    const extra = [];
    if (want.indexOf('multi') >= 0) extra.push(GAPS.multi_score);
    if (want.indexOf('youth') >= 0) extra.push(GAPS.youth_detail);
    if (want.indexOf('old') >= 0) { const o = C.oldParentRule(today); if (o && o.txt) extra.push(o.txt); }
    return base(head, { value: { items, notes: extra, other: (C.SPECIAL_OTHER || []).map(x => `${x.t}(${x.law})`), foreign: many ? '' : C.FOREIGN_TXT || '', more: many ? '유형 하나의 전체 요건·서류는 topic 을 그 유형(new·first·multi·old·baby·inst·youth·reloc)으로 다시 부르세요' : '', msg: given ? '판정은 말씀하신 조건까지만이에요 — 소득·자산·세대주·당첨 이력 등 확인할 것을 함께 말하세요' : '' }, tbl, basis: [head].concat(items.slice(0, 4).map(x => `${x.name}(${x.kind}): ${x.how}`)) });
  }
  /* 특별공급 유형별 신청·공급·경쟁률(engine scripts/chungyak.py save_special → chungyak/special.json, 청약홈 특별공급 신청현황 그대로) */
  const pbKo = d => { const t = String(d || ''); return /^\d{8}$/.test(t) ? `${t.slice(0, 4)}.${t.slice(4, 6)}.${t.slice(6)}` : t; };
  const SPK = { multi: '다자녀', new: '신혼부부', first: '생애최초', old: '노부모 부양', baby: '신생아', inst: '기관추천', reloc: '이전기관', youth: '청년' };
  async function cySpecial(a, E) {
    let J = null; try { J = E && E.loadAux ? await E.loadAux('chungyak/special') : null; } catch (e) { J = null; }
    if (!J || !J.rows) return { ok: false, why: 'nodata', value: { msg: '특별공급 유형별 신청·경쟁률 자료는 아직 집예보에 들어오지 않았어요(청약홈 특별공급 신청현황 — 받는 중). 그동안은 청약홈 경쟁률 화면에서 확인해 주세요.', links: [{ t: '청약홈 청약 경쟁률', href: 'https://www.applyhome.co.kr/' }] } };   /* 통계 모음 화면에 그대로 보여서 비서용 지시문('밝히고 … 안내하세요')을 사용자 문장으로(12/25 운영 확인) */
    const nm = String(a.name || '').replace(/\s/g, ''), pbOf = no => String((J.meta[no] || {}).pb || '');
    /* 공고일(pb) 최근 순 — 같은 지역 여러 공고면 최근 것부터(12/26 운영 AI 시험 '이번 달 특별공급 경쟁률': 자료에 12월 공고가 있는데 '찾지 못했어요') */
    /* engine #551 1번(ChatGPT 12/26 901공고 전수 반례): 예전엔 no·name·region 을 '또는(OR)'로 묶고 앞 5곳만 → 공고번호 + '서울특별시'를 주면 서울 다른 공고(서초 38.07:1)가 첫째, 지정 공고는 셋째·누락.
       이제 ① 공고번호가 있으면 그 공고 하나만(없으면 비슷한 공고로 바꾸지 않고 '없음'), 단지 이름·지역이 그 공고와 안 맞으면 확인 질문 ② 번호가 없으면 이름과 지역을 '그리고(AND)' — 지역은 시·도 이름을 맞춰(서울특별시=서울=서울시) 비교 ③ 몇 곳 중 몇 곳인지 함께 */
    const SIDO = [['서울', '서울특별시|서울시'], ['부산', '부산광역시|부산시'], ['대구', '대구광역시|대구시'], ['인천', '인천광역시|인천시'], ['광주', '광주광역시'], ['대전', '대전광역시|대전시'], ['울산', '울산광역시|울산시'], ['세종', '세종특별자치시|세종시'], ['경기', '경기도'], ['강원', '강원특별자치도|강원도'], ['충북', '충청북도'], ['충남', '충청남도'], ['전북', '전북특별자치도|전라북도'], ['전남', '전라남도'], ['경북', '경상북도'], ['경남', '경상남도'], ['제주', '제주특별자치도|제주도']];
    const canon = t => SIDO.reduce((x, [k, f]) => x.replace(new RegExp('(^|\\s)(' + f + ')(?=\\s|$)', 'g'), '$1' + k), String(t || '').trim());
    /* 낱말 앞부분으로만 맞춤('영등포'→영등포구 · '대구'가 해운대구에 걸리지 않게) */
    const regHit = (no, rg) => { const ad = canon((J.meta[no] || {}).ad).split(/\s+/); return canon(rg).split(/\s+/).filter(Boolean).every(w => ad.some(t => t.indexOf(w) === 0)); };
    const nameHit = no => String((J.meta[no] || {}).n || '').replace(/\s/g, '').indexOf(nm) >= 0;
    const noArg = String(a.no || '').replace(/\D/g, '');
    let ids, conflict = '';
    if (noArg) {
      if (!J.rows[noArg]) return { ok: false, why: 'notfound', value: { msg: `공고번호 ${noArg} 는 특별공급 신청 자료에 없어요 — 다른 공고로 바꿔 보여 드리지 않아요. 번호가 맞는지(청약홈 모집공고 번호 10자리) 확인해 주세요`, links: [{ t: '청약홈 청약 경쟁률', href: 'https://www.applyhome.co.kr/' }] } };
      ids = [noArg];
      const bad = [nm && !nameHit(noArg) ? `단지 이름 '${a.name}'` : '', a.region && !regHit(noArg, a.region) ? `지역 '${a.region}'` : ''].filter(Boolean);
      if (bad.length) conflict = `공고번호 ${noArg} 는 ${(J.meta[noArg] || {}).n || '이 공고'}(${String((J.meta[noArg] || {}).ad || '').split(' ').slice(0, 2).join(' ')})예요 — 말씀하신 ${bad.join('·')}과 달라요. 번호 기준으로 보여 드리니 맞는지 확인해 주세요`;
    } else {
      ids = Object.keys(J.rows).filter(no => (!nm || nameHit(no)) && (!a.region || regHit(no, a.region)));
      if (!ids.length && nm && a.region && Object.keys(J.rows).some(nameHit)) conflict = `'${a.name}'은(는) 있지만 '${a.region}'에는 없어요 — 지역을 확인해 주세요`;
    }
    ids = ids.sort((x, y) => pbOf(y).localeCompare(pbOf(x)));
    let recent = '';
    if (!a.no && !a.name && !a.region) {
      /* 단지·지역을 말하지 않으면 최근 공고(가장 최근 공고 달 — 오늘이 속한 달에 공고가 있으면 그 달)부터 — 되묻기만 하지 않기 */
      const all = Object.keys(J.rows).filter(no => /^\d{8}$/.test(pbOf(no))).sort((x, y) => pbOf(y).localeCompare(pbOf(x)));
      if (!all.length) return { ok: false, why: 'need', need: ['name'], ask: { key: 'name', t: '어느 단지(공고) 특별공급 경쟁률을 볼까요?', why: '이걸 여쭤보는 이유: 특별공급 경쟁률은 단지·주택형·유형마다 달라요' } };
      const tm = String((E && E.today) || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)).replace(/-/g, '').slice(0, 6), lm = pbOf(all[0]).slice(0, 6), m = all.some(no => pbOf(no).slice(0, 6) === tm) ? tm : lm;
      ids = all.filter(no => pbOf(no).slice(0, 6) === m); recent = `${m.slice(0, 4)}년 ${+m.slice(4)}월 모집공고 ${ids.length}곳(공고일 최근 순${ids.length > 8 ? ' · 앞 8곳' : ''})${m !== tm ? ' — 이번 달 공고는 아직 신청 자료에 없어 가장 최근 달' : ''}`;
    }
    if (!ids.length) return { ok: false, why: 'notfound', value: { msg: conflict || '이 조건의 공고가 특별공급 신청 자료에 없어요' } };
    const lim = recent ? 8 : 5, total = ids.length;
    const items = ids.slice(0, lim).map(no => { const T = J.rows[no], tot = {};
      const tys = Object.keys(T).map(ty => ({ ty, types: Object.keys(T[ty]).map(k => { const c = T[ty][k]; (tot[k] = tot[k] || { sup: 0, req: 0 }).sup += c.sup; tot[k].req += c.req; return { type: SPK[k] || k, sup: c.sup, req: c.req, rate: c.sup > 0 ? Math.round(c.req / c.sup * 100) / 100 : null }; }) }));
      const all2 = Object.keys(tot).reduce((t, k) => ({ sup: t.sup + tot[k].sup, req: t.req + tot[k].req }), { sup: 0, req: 0 });
      return { no, name: (J.meta[no] || {}).n || '', pb: (J.meta[no] || {}).pb || '', ad: recent ? String((J.meta[no] || {}).ad || '').split(' ').slice(0, 2).join(' ') : undefined, all: { sup: all2.sup, req: all2.req, rate: all2.sup > 0 ? Math.round(all2.req / all2.sup * 100) / 100 : null },
        total: Object.keys(tot).filter(k => tot[k].sup > 0 || tot[k].req > 0).map(k => ({ type: SPK[k] || k, sup: tot[k].sup, req: tot[k].req, rate: tot[k].sup > 0 ? Math.round(tot[k].req / tot[k].sup * 100) / 100 : null })), types: recent ? undefined : tys.slice(0, 8), typesN: tys.length, typesMore: !recent && tys.length > 8 ? `주택형 ${tys.length}개 중 앞 8개 — 나머지는 단지별 합계(total)에 들어 있어요` : undefined }; });
    return { ok: true, value: Object.assign({ items, found: total, shown: items.length }, conflict ? { conflict, say: conflict } : {}, total > items.length ? { more: `조건에 맞는 공고 ${total}곳 중 공고일 최근 ${items.length}곳 — 단지 이름이나 공고번호를 주시면 그 공고만 볼 수 있어요` } : {}, recent ? { recent, say: '단지·지역을 말하지 않아 최근 공고 달의 단지들을 보여 줘요 — 단지마다 특별공급 전체(all)와 유형별(total) 신청 ÷ 공급을 그대로 쓰세요' } : {}), basis: items.map(x => `${x.name}${x.pb ? `(${pbKo(x.pb)} 공고)` : ''}: ` + x.total.map(t => `${t.type} 신청 ${t.req.toLocaleString('ko-KR')}·공급 ${t.sup.toLocaleString('ko-KR')}${t.rate != null ? ` (${t.rate}:1)` : ''}`).join(' · ')),
      asOf: (() => { const ps = items.map(x => String(x.pb || '')).filter(x => /^\d{8}$/.test(x)).sort(); return `${ps.length ? `모집공고 ${pbKo(ps[0])}${ps[0] !== ps[ps.length - 1] ? `~${pbKo(ps[ps.length - 1])}` : ''} · ` : ''}청약홈 특별공급 신청현황${J.updated ? `(집예보가 받은 날 ${J.updated})` : ''}`; })(),
      assume: ['경쟁률 = 신청 건수 ÷ 공급 세대(청약홈 공개 값 그대로)'].concat(J.unknown && J.unknown.length ? ['일부 칸은 유형을 나누지 못해 빠졌어요'] : []), src: [{ t: '한국부동산원 청약홈 특별공급 신청현황', url: 'https://www.applyhome.co.kr/' }] };
  }
  const DEFS = { cy_special: { t: '청약 특별공급 유형별 신청·공급·경쟁률(단지·주택형)', d: 'no 공고번호 또는 name 단지 이름 또는 region 주소 일부. 셋 다 비우면 최근 공고 달 단지들.', args: { no: { type: 'str', max: 20 }, name: { type: 'str', max: 60 }, region: { type: 'str', max: 30 } }, run: cySpecial },
    cy_rules: { t: '청약 법규·자격(특별공급·1순위·가점/추첨 비율·예치금·무주택·부양가족)',
    d: '청약 법규·자격. topic: special·new·first·multi·old·baby·inst·youth·reloc·rank1·ratio·deposit·nohome·deps·rewin·resale·live(sido·city·zone·sh·pub_land·lease)·dup·smallcheap·pub_general. kind p 민영/g 국민, ratio 는 area·zone(tg·ov·pub·etc). 조건을 주면 판정. 결과가 기억보다 우선',
    args: { topic: { type: 'enum', req: 1, opts: ['special', 'all', 'new', 'first', 'multi', 'old', 'baby', 'inst', 'youth', 'reloc', 'rank1', 'ratio', 'deposit', 'nohome', 'deps', 'rewin', 'resale', 'live', 'dup', 'smallcheap', 'multi_score', 'youth_detail', 'pub_general'] },
      kind: { type: 'enum', opts: ['p', 'g'] }, area: { type: 'int', min: 10, max: 400 }, zone: { type: 'enum', opts: ['tg', 'ov', 'pub', 'etc'] }, married: { type: 'str', max: 12 }, kids: { type: 'int', min: 0, max: 10 },
      house: { type: 'int', min: 0, max: 5 }, baby: { type: 'enum', opts: ['y', 'n'] }, old: { type: 'enum', opts: ['y', 'n'] }, acc_months: { type: 'int', min: 0, max: 720 }, sido: { type: 'str', max: 12 }, city: { type: 'str', max: 12 }, sh: { type: 'enum', opts: ['y', 'n'] }, pub_land: { type: 'enum', opts: ['y', 'n'] }, lease: { type: 'enum', opts: ['y', 'n'] } },
    run: (a, E) => run(a, E) } };
  const API = { run, GAPS, SP, DEFS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_CYRULES = API; root.JDJ_XCY = API;
})(typeof window !== 'undefined' ? window : globalThis);
