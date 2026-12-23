/* 내 비서 데이터 도구 — 청약 법규·자격(cy_rules)
   대표 12/24 07:04 "청약 관련 특별공급 등 법 규정 내용 모두 있어? 그런 질문을 해도 답변이 나와야 돼":
   집예보 청약 엔진(chungyak/cy-engine.js — 「주택공급에 관한 규칙」 국토교통부령 제1635호 2026. 11. 24. 시행, 조문 대조 2026. 11. 26.)의
   특별공급 8종(신혼부부·생애최초·다자녀·노부모 부양·신생아·기관추천·청년·이전기관)·1순위·가점제/추첨제 비율·예치기준금액·무주택 예외·부양가족 인정 기준을
   외부 AI 가 부르는 도구로 그대로 돌려줌(새로 지어내지 않음 — 엔진 문장·조문 그대로). 사용자가 조건(혼인·자녀·집 수·2세 미만 자녀·65세 이상 부모 등)을 주면 엔진 판정까지.
   엔진에 없는 규정(재당첨 제한 기간 등)은 '집예보 자료에 없음'으로 밝힘 — AI 가 기억(옛 법)으로 단정하지 않게.
   브라우저 window.JDJ_CYRULES, node require. 시험: node tools/cy-rules-test.js */
(function (root) {
  'use strict';
  const CYE_ = E => (E && E.CYE) || root.JDJ_CYE || (typeof require === 'function' ? (() => { try { return require('../chungyak/cy-engine.js'); } catch (e) { return null; } })() : null);
  const SP = ['new', 'first', 'multi', 'old', 'baby', 'inst', 'youth', 'reloc'];
  const KO = { new: '신혼부부', first: '생애최초', multi: '다자녀가구', old: '노부모 부양', baby: '신생아', inst: '기관추천', youth: '청년(공공분양)', reloc: '이전기관 종사자 등' };
  const G_KO = { ok: '조건 충족(확인한 범위)', chk2: '확인 필요', no: '해당 안 됨' };
  const GAPS = {
    rewin: '재당첨 제한 기간(투기과열지구·청약과열지역·분양가상한제 주택 등 지역·주택별 기간)은 집예보 청약 엔진에 아직 정리돼 있지 않아요 — 1순위의 \'과거 5년 이내 세대원 당첨 이력\' 요건만 있어요. 기간은 입주자모집공고문·청약홈 \'청약자격 확인\'으로 확인하세요.',
    multi_score: '다자녀 특별공급 배점표의 항목별 점수(자녀 수·영유아·3세대·무주택기간·거주기간·통장 가입기간)는 집예보 엔진에 항목 이름만 있고 점수는 없어요 — 입주자모집공고문의 배점표를 확인하세요.',
    dup: '같은 단지에서 특별공급 여러 유형(예: 생애최초와 신혼부부)에 함께 신청할 수 있는지, 특별공급과 일반공급을 함께 넣을 수 있는지, 특별공급 횟수 제한(평생 횟수)은 집예보 청약 엔진에 정리돼 있지 않아요 — 입주자모집공고문의 \'중복 청약\'·\'특별공급 횟수 제한\' 안내와 청약홈에서 확인하세요.',
    smallcheap: '무주택으로 보는 소형·저가주택의 면적·가격 기준(지역별 공시가격 상한 등)은 집예보 엔진에 숫자로 정리돼 있지 않아요 — 엔진에는 \'소형·저가주택 1채(공고문 기준)\'까지만 있어요. 입주자모집공고문의 무주택 예외 기준을 확인하세요.',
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
    const today = (E && E.today) || new Date().toISOString().slice(0, 10), ref = new Date(today);
    if (GAPS[topic]) return base('집예보 청약 자료에 없는 규정이에요', { value: { gap: GAPS[topic], msg: '이 규정은 집예보 자료에 없다고 밝히고, 기억으로 기간·점수를 단정하지 말고 공고문·청약홈 확인을 안내하세요' } });
    if (topic === 'ratio') {
      const rows = [], bands = ['전용 60㎡ 이하', '60~85㎡', '85㎡ 초과'];
      [[['투기과열지구'], '투기과열지구'], [['조정대상지역'], '청약과열지역(조정대상지역)'], [['공공주택지구'], '수도권 공공주택지구'], [[], '그 밖의 지역']].forEach(([f, nm]) => rows.push([nm].concat([0, 1, 2].map(b => C.lottery(f, b, '경기도').txt))));
      const note = C.lottery(['투기과열지구'], 1, '서울특별시').note.concat(C.lottery(['공공주택지구'], 1, '경기도').note);
      return base('민영주택 일반공급 가점제·추첨제 비율(규칙 제28조 제2항·제4항)', { value: { rows: rows.map(r => r.join(' · ')), notes: [...new Set(note)] }, tbl: { cap: '민영주택 가점제·추첨제 비율 — 규칙 제28조 제2항·제4항(2026. 11. 24. 시행 규칙에서 바뀌지 않음)', head: ['지역', bands[0], bands[1], bands[2]], rows } });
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
    const items = rows.map(r => ({ type: r.id, name: r.t, kind: kName(r.kind), how: r.how || '', req: (r.items || []).slice(0, 6), income: r.inc || '', docs: (r.docs || []).slice(0, 4), law: r.law, judged: given ? G_KO[r.g] || r.g : '' }));
    const head = topic === 'special' || topic === 'all' ? `특별공급 ${new Set(rows.map(r => r.id)).size}종(${kinds.map(kName).join('·')}주택) — 「주택공급에 관한 규칙」 제35조~제49조` : `${(KO[topic] || '1순위')} ${topic === 'rank1' ? '' : '특별공급 '}— ${rows[0].law}`;
    const one = (r, f) => String(f(r) || '').replace(/\s+/g, ' ').slice(0, 140);
    const tbl = { cap: `${head}${given ? ' · 말씀하신 조건으로 판정' : ''}(${asOf})`, head: given ? ['유형', '주택', '판정', '확인할 것', '선정 방식', '근거'] : ['유형', '주택', '대상·요건', '선정 방식', '소득 기준', '근거'],
      rows: rows.map(r => given ? [r.t, kName(r.kind), G_KO[r.g] || r.g, one(r, x => (x.items || [])[0]), one(r, x => x.how), r.law] : [r.t, kName(r.kind), one(r, x => (x.items || []).join(' · ')), one(r, x => x.how), one(r, x => x.inc) || '-', r.law]) };
    const extra = [];
    if (want.indexOf('multi') >= 0) extra.push(GAPS.multi_score);
    if (want.indexOf('youth') >= 0) extra.push(GAPS.youth_detail);
    if (want.indexOf('old') >= 0) { const o = C.oldParentRule(today); if (o && o.txt) extra.push(o.txt); }
    return base(head, { value: { items, notes: extra, other: (C.SPECIAL_OTHER || []).map(x => `${x.t}(${x.law})`), foreign: C.FOREIGN_TXT || '', msg: given ? '판정은 말씀하신 조건까지만이에요 — 소득·자산·세대주·당첨 이력 등 확인할 것을 함께 말하세요' : '' }, tbl, basis: [head].concat(items.slice(0, 4).map(x => `${x.name}(${x.kind}): ${x.how}`)) });
  }
  const API = { run, GAPS, SP };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_CYRULES = API;
})(typeof window !== 'undefined' ? window : globalThis);
