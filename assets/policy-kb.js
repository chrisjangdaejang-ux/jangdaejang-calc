/* 집예보 부동산 정책·대출 지식 베이스(대표 2026-12-10 13:40 '집예보는 그야말로 최고의 부동산 전문가여야 해' — engine #239)
   - 숫자는 새로 적지 않아요. 대출 규칙은 assets/loan-rules.js(공식 출처·적용일), 세금은 tax/tax-engine.js·tax/changes-data.js 에서 그대로 읽어
     비서·내 집 마련 플래너(plan/)·대출 계산기가 같은 값을 써요. 이 파일은 '설명(쉬운 말) + 출처 + 기준일 + 확인 상태'를 묶는 곳이에요.
   - 항목마다 src(공식 출처 id — loan-rules SRC·tax changes SRC·아래 SRC2), checked(공식 원문을 마지막으로 확인한 날), status:
       official 공식 발표·법령 / bill 국회 통과·공포 전 또는 예고 / denied 정부가 사실 아니라고 밝힌 소문 / unconfirmed 공식 확인 안 된 보도
   - 매주 자동 점검: tools/policy-watch.js(.github/workflows/policy-watch.yml) 가 WATCH 주소를 받아 바뀐 내용·새 발표·지난 예정일·오래된 확인일을 찾아 이슈로 알려요.
   - 원칙: 투자 권유·수익 보장 없음, 특정 금융사 권유 없음, 확인 안 된 소문은 '확인 안 됨'으로만.
   window.JDJ_PKB / node require — 시험 tools/policy-kb-test.js */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const R = () => root.JDJ_LOAN_RULES || req('./loan-rules.js');
  const T = () => root.JDJ_TAX || req('../tax/tax-engine.js');
  const TC = () => root.JDJ_TAX_CHANGES || req('../tax/changes-data.js');

  /* 지식 베이스 전체 기준일: 공식 출처 목록을 마지막으로 훑어본 날(금융위원회 보도자료 목록 2026-12-10까지 새 대출 규칙 발표 없음 확인) */
  const ASOF = '2026-12-10';

  /* 대출·세금 파일에 없는 공식 출처(법령·정부 발표) */
  const SRC2 = {
    lawLease: { org: '국가법령정보센터', title: '주택임대차보호법 제6조의3(계약갱신 요구 등)·제7조(차임 등의 증감청구권)', checked: '2026-12-10', url: 'https://www.law.go.kr/법령/주택임대차보호법' },
    lawLeaseDec: { org: '국가법령정보센터', title: '주택임대차보호법 시행령 제9조(월차임 전환 시 산정률 — 연 10%와 기준금리 + 2%p 중 낮은 비율)', checked: '2026-12-10', url: 'https://www.law.go.kr/법령/주택임대차보호법시행령' },
    fscList: { org: '금융위원회', title: '보도자료 목록(가계대출·주택담보대출 새 발표 감시)', checked: '2026-12-10', url: 'https://www.fsc.go.kr/no010101' },
    fsc251112: { org: '금융위원회·정책브리핑', title: '2026년 10월 가계대출 동향(잠정)', pub: '2026-11-12', url: 'https://m.korea.kr/briefing/pressReleaseView.do?newsId=156788858' },
    fsc261015: { org: '금융위원회', title: '2026년 9월 가계대출 동향(잠정) 및 가계부채 점검회의 — 보금자리론 결혼 페널티 해소(2026.10.19 시행)', pub: '2026-10-15', url: 'https://fsc.go.kr/no010101/87939' },
    bogeumDisc: { org: '보금자리론 취급 은행 상품공시(한국주택금융공사 상품 · 준법감시인 심의필 제2026-상품공시-0893호)', title: '보금자리론 상품 안내 — 만기별 고정금리(2026.11.9 기준)·우대금리 항목·40·50년 만기 나이 조건', pub: '2026-11-09', checked: '2026-12-10', url: 'https://kebhana.com/cont/mall/mall08/mall0802/mall080202/1420305_115196.jsp', note: '한국주택금융공사 누리집이 이 작업 환경에서 열리지 않아(2026-12-10) 같은 상품을 파는 은행의 공식 상품공시로 확인 — 30년 금리(아낌e 5.20%)는 공사 금리 안내(2026.11.9 공시)와 같음. 공사 원문으로 다시 확인할 항목' },
    denial261020: { org: 'SBS Biz(금융위원장 공개 발언 보도)', title: "금융위원장 '주택 가격별 대출 한도 추가 축소는 전혀 사실 아냐'", pub: '2026-10-20', url: 'https://biz.sbs.co.kr/amp/article/20000341118', note: '정부 보도자료가 아니라 금융위원장 공개 발언을 전한 기사 — 현행 공식 규칙(금융위원회 10·15 발표)과 함께 봐요' }
  };
  /** 출처 id → { org, title, date, url } (loan-rules SRC → tax changes SRC → SRC2 순) */
  function src(id) {
    const L = R() && R().SRC[id]; if (L) return { id, org: L.org, title: L.title, date: L.pub || L.checked || '', url: L.url };
    const C = TC() && TC().SRC[id]; if (C) return { id, org: '법령·정부 발표', title: C.nm, date: '', url: C.url };
    const S = SRC2[id]; if (S) return { id, org: S.org, title: S.title, date: S.pub || S.checked || '', url: S.url, note: S.note || '' };
    return null;
  }

  const man = v => { v = Math.round(+v || 0); const e = Math.floor(v / 10000), m = v % 10000; return (e ? e + '억' : '') + (m ? (e ? ' ' : '') + m.toLocaleString('ko-KR') + '만' : '') + ' 원'; };
  const pc = v => Math.round(v * 1000) / 10 + '%';

  /* ---------- 지식 항목 ---------- 값은 함수로 규칙 파일에서 읽어요(규칙이 바뀌면 설명도 같이 바뀜) */
  function items() {
    const L = R(), P = L.POLICY, cap = L.CAP.v, st = L.STRESS, tx = T() ? T().CONST : {};
    const sp = L.STRESS.periods[0], spl = L.STRESS.periods[1];
    const ratio = (rt, b) => L.typeRatio(3, rt, b);
    return [
      { id: 'cap', topic: 'loan', status: 'official', title: '15억·25억 경계선(가격대별 주담대 최대 금액)',
        re: /(15\s*억|25\s*억).*(경계|문턱|선|넘|이하|초과|한도)|(경계선|문턱).*(대출|한도|15|25)|가격대별\s*(한도|대출)/,
        say: `수도권·규제지역에서 집을 사려고 받는 주택담보대출은 집값에 따라 최대 금액이 정해져 있어요. 집값 15억 원 이하는 최대 ${man(cap[0].max)}, 15억 원 넘고 25억 원 이하는 ${man(cap[1].max)}, 25억 원 넘으면 ${man(cap[2].max)}이에요. 그래서 15억 원을 조금만 넘어도 대출이 2억 원 줄어 현금이 그만큼 더 필요해요 — 이걸 흔히 '15억 경계선'이라고 불러요.`,
        nums: [{ k: '15억 원 이하', v: `최대 ${man(cap[0].max)}` }, { k: '15억 초과~25억 원', v: `최대 ${man(cap[1].max)}` }, { k: '25억 원 초과', v: `최대 ${man(cap[2].max)}` }],
        note: 'LTV(집값 대비 비율)·DSR(소득 대비 상환액) 한도와 비교해 가장 작은 금액까지만 나와요. 정책 대출(보금자리론 등)은 상품별 한도를 따라요.',
        src: L.CAP.src, eff: L.CAP.eff.from },
      { id: 'ltv', topic: 'loan', status: 'official', title: 'LTV(집값 대비 대출 비율)',
        re: /\bltv\b|담보\s*(인정\s*)?비율|집값\s*대비\s*대출/i,
        say: `규제지역(서울 전역 등)에서 무주택자가 집을 사면 집값의 ${pc(L.LTV.reg.none.v)}까지, 생애 처음 사는 집이면 ${pc(L.LTV.reg.first.v)}까지 빌릴 수 있어요(6개월 안에 전입). 규제지역이 아닌 수도권은 ${pc(L.LTV.capfree.none.v)}, 수도권·규제지역의 2주택 이상은 집 사는 주담대가 막혀 있어요.`,
        nums: [{ k: '규제지역 무주택', v: pc(L.LTV.reg.none.v) }, { k: '규제지역 생애최초', v: pc(L.LTV.reg.first.v) }, { k: '비규제 수도권', v: pc(L.LTV.capfree.none.v) }, { k: '지방 생애최초', v: pc(L.LTV.local.first.v) }],
        src: ['fsc251015', 'fsc250627', 'fscfaq251017'], eff: '2025-10-16' },
      { id: 'stress', topic: 'loan', status: 'official', title: '스트레스 DSR(한도 계산 때만 더하는 금리)',
        re: /스트레스\s*(dsr|금리)?|가산\s*금리.*(한도|dsr)/i,
        say: `대출 한도를 정할 때만 실제 금리에 '스트레스 금리'를 더해 한도를 줄여요(실제로 내는 이자는 그대로). 수도권·규제지역은 ${sp.rate}%p에 금리 유형 비율을 곱해요 — 변동 ${pc(ratio('var'))}, 혼합형(고정 5~9년) ${pc(ratio('mix', '5-9'))}, 주기형(5~9년마다 바뀜) ${pc(ratio('cyc', '5-9'))}, 전 기간 고정 0%. 지방은 ${spl.rate}%p × ${pc(spl.base)}(${spl.eff.to.slice(0, 4)}년 ${+spl.eff.to.slice(5, 7)}월 ${+spl.eff.to.slice(8)}일까지)예요.`,
        nums: [{ k: '수도권·규제 변동', v: `+${L.stressAdd('reg', 'var')}%p` }, { k: '혼합형(5~9년)', v: `+${L.stressAdd('reg', 'mix', '5-9')}%p` }, { k: '주기형(5~9년)', v: `+${L.stressAdd('reg', 'cyc', '5-9')}%p` }, { k: '전 기간 고정', v: '+0%p' }],
        note: st.typeNote, src: sp.src.concat(st.typeSrc).filter((v, i, a) => a.indexOf(v) === i), eff: sp.eff.from },
      { id: 'dsr', topic: 'loan', status: 'official', title: 'DSR 40%(소득 대비 1년 원리금)',
        re: /\bdsr\b|총부채\s*원리금|소득\s*대비.*(상환|원리금)/i,
        say: `1년 동안 갚는 모든 대출의 원금+이자가 연 소득의 ${pc(L.DSR.bank.v)}(은행)·${pc(L.DSR.nonbank.v)}(2금융권)를 넘으면 안 돼요. 대출 합계가 ${man(L.DSR.over.v)}을 넘을 때 적용해요. 스트레스 금리를 더한 금리로 계산하니 실제보다 한도가 작아져요.`,
        nums: [{ k: '은행', v: pc(L.DSR.bank.v) }, { k: '2금융권', v: pc(L.DSR.nonbank.v) }, { k: '적용', v: `대출 합계 ${man(L.DSR.over.v)} 초과` }],
        src: L.DSR.bank.src, eff: L.DSR.bank.eff.from },
      { id: 'bogeum', topic: 'policyLoan', status: 'official', checked: '2026-11-21', title: '보금자리론(한국주택금융공사)',
        re: /보금자리/,
        say: `집값 ${man(P.bogeum.price.v)} 이하 주택을 살 때 쓰는 장기 고정금리 정책 대출이에요. 부부 합산 연 소득 ${man(P.bogeum.income.v)} 이하(신혼은 부부 중 한 명이 ${man(P.bogeum.income.newlyOne)} 이하이거나 자녀 수에 따라 ${man(P.bogeum.income.newly[0])}~${man(P.bogeum.income.newly[2])}), 한도 ${man(P.bogeum.cap.v)}(생애최초 ${man(P.bogeum.cap.first)}, 다자녀 ${man(P.bogeum.cap.multiKid)}), LTV ${pc(P.bogeum.ltv.v)}·DTI ${pc(P.bogeum.dti)}로 심사해요. 은행 주담대의 가격대별 최대 금액(6억·4억·2억)과 스트레스 DSR 대신 상품 한도와 DTI를 봐요.`,
        nums: [{ k: '집값', v: `${man(P.bogeum.price.v)} 이하` }, { k: '한도', v: `${man(P.bogeum.cap.v)} · 생애최초 ${man(P.bogeum.cap.first)}` }, { k: '소득', v: `부부 합산 ${man(P.bogeum.income.v)} 이하(신혼 완화)` }, { k: '금리(공시)', v: `${P.bogeum.rate.v}% (${P.bogeum.rate.kind}, ${P.bogeum.rate.pub} 공시)` }],
        note: `만기는 10~50년(40년은 만 40세 미만·신혼 만 50세 미만, 50년은 만 35세 미만·신혼 만 40세 미만)이고, 신혼 0.3%p·다자녀 0.5~0.7%p·신생아 0.2%p·저소득 청년 0.1%p 등 우대금리를 합쳐 최대 1.0%p 깎아 줘요(생애최초는 금리가 아니라 한도 우대). ${man(P.bogeum.price.v)}을 1원이라도 넘으면 대상이 아니에요. 규제지역은 LTV·DTI 10%p 낮추지만 생애최초·실수요자는 그대로예요. 금리는 공사가 매달 공시해요(우대 조건별 차이).`,
        src: P.bogeum.src.concat(['fsc261015', 'bogeumDisc']), eff: P.bogeum.eff.from },
      { id: 'didim', topic: 'policyLoan', status: 'official', checked: '2026-11-21', title: '내집마련 디딤돌대출(주택도시기금)',
        re: /디딤돌(?!.*신생아)/,
        say: `무주택 세대주가 집값 ${man(P.didim.price.v)}(신혼·2자녀 이상 ${man(P.didim.price.newlyOrTwoKid)}) 이하, 전용 ${P.didim.area}㎡ 이하 주택을 살 때 쓰는 정책 대출이에요. 부부 합산 소득 ${man(P.didim.income.v)} 이하(생애최초·2자녀 ${man(P.didim.income.first)}, 신혼 ${man(P.didim.income.newly)}), 순자산 ${man(P.didim.asset)} 이하, 한도 ${man(P.didim.cap.v)}(생애최초 ${man(P.didim.cap.first)}, 신혼·2자녀 ${man(P.didim.cap.newlyOrTwoKid)})예요.`,
        nums: [{ k: '집값', v: `${man(P.didim.price.v)} 이하(신혼·2자녀 ${man(P.didim.price.newlyOrTwoKid)})` }, { k: '한도', v: `${man(P.didim.cap.v)} · 생애최초 ${man(P.didim.cap.first)}` }, { k: '면적', v: `전용 ${P.didim.area}㎡ 이하` }],
        note: '금리는 소득·만기별로 달라 공식 안내에서 확인해 주세요(공식 안내 페이지끼리 금리 범위가 달라 집예보는 금리를 적지 않아요).',
        src: P.didim.src, eff: P.didim.eff.from },
      { id: 'baby', topic: 'policyLoan', status: 'official', checked: '2026-11-21', title: '신생아 특례 디딤돌대출(주택도시기금)',
        re: /신생아/,
        say: `대출 신청일 기준 2년 안에 아이를 낳았거나 입양한 무주택 세대주가 집값 ${man(P.baby.price.v)} 이하, 전용 ${P.baby.area}㎡ 이하 주택을 살 때 쓰는 특례 대출이에요. 부부 합산 소득 ${man(P.baby.income.v)}(맞벌이 ${man(P.baby.income.dual)}) 이하, 한도 ${man(P.baby.cap.v)}, 금리 ${P.baby.rate.lo}~${P.baby.rate.hi}%(소득·기간별)예요.`,
        nums: [{ k: '집값', v: `${man(P.baby.price.v)} 이하` }, { k: '한도', v: man(P.baby.cap.v) }, { k: '소득', v: `${man(P.baby.income.v)} · 맞벌이 ${man(P.baby.income.dual)}` }, { k: '금리', v: `${P.baby.rate.lo}~${P.baby.rate.hi}%` }],
        src: P.baby.src, eff: P.baby.eff.from },
      { id: 'renew', topic: 'lease', status: 'official', title: '계약갱신요구권·5% 상한',
        re: /(갱신\s*(청구|요구)권?|5\s*%\s*(상한|만|까지)|5\s*퍼)/,
        say: '세입자는 계약이 끝나기 6개월~2개월 전에 한 번 갱신을 요구해 2년 더 살 수 있어요. 이때 보증금·월세는 5%까지만 올릴 수 있어요. 집주인(직계가족 포함)이 직접 살겠다고 하면 거절될 수 있고, 새 계약은 5% 상한이 없어요.',
        nums: [{ k: '요구 시기', v: '만기 6개월~2개월 전' }, { k: '횟수·기간', v: '한 번, 2년 더' }, { k: '올릴 수 있는 폭', v: '보증금·월세 5% 이내' }],
        src: ['lawLease'], eff: '2020-07-31' },
      { id: 'conv', topic: 'lease', status: 'official', title: '전월세 전환율 상한',
        re: /전환\s*율|전월세\s*전환|보증금.*월세로\s*(바꾸|전환)/,
        say: '계약 중이나 갱신 때 보증금 일부를 월세로 바꾸면, 1년 월세 합계가 바꾼 보증금의 일정 비율을 넘을 수 없어요. 그 비율은 연 10%와 한국은행 기준금리 + 2%p 중 낮은 쪽이에요.',
        nums: [{ k: '상한', v: '기준금리 + 2%p(최대 10%)' }],
        src: ['lawLeaseDec'], eff: '2020-09-29' },
      { id: 'jeonseLoan', topic: 'lease', status: 'official', title: '전세대출 규칙(1주택자)',
        re: /전세\s*(자금\s*)?대출.*(dsr|이자|보증|1주택|규제)|1주택.*전세\s*대출/i,
        say: '1주택자가 수도권·규제지역에서 전세대출을 받으면 그 이자가 DSR에 들어가요(2025년 10월 29일부터). 2027년 1월 1일부터는 1주택자 전세대출 보증 비율이 수도권·규제지역 70%, 그 밖 80%로 낮아져요.',
        nums: [{ k: '이자 DSR 반영', v: '1주택자 · 수도권·규제지역' }, { k: '보증 비율(2027.1.1~)', v: '수도권·규제 70% · 그 밖 80%' }],
        src: ['fsc251015', 'fscfaq251015', 'fsc260813', 'kr260814'], eff: '2025-10-29' },
      { id: 'reg1015', topic: 'reg', status: 'official', title: '10·15 대책(서울 전역 규제지역)',
        re: /10\s*[.·]\s*15|10월\s*15일\s*대책|규제\s*지역.*(어디|서울)|투기\s*과열/,
        say: `2025년 10월 16일부터 서울 25개 구 전역과 경기 12곳이 투기과열지구·조정대상지역·토지거래허가구역이 됐어요(2026년 7월 1일 동탄·기흥·구리 추가). 규제지역 무주택 LTV ${pc(L.LTV.reg.none.v)}, 집값별 주담대 최대(6억·4억·2억), 스트레스 금리 ${sp.rate}%p, 1억 원 넘는 신용대출을 받으면 1년 동안 규제지역 주택 구입 제한이 함께 시작됐어요.`,
        nums: [{ k: '규제지역', v: '서울 전역 + 경기 일부' }, { k: '토지거래허가', v: '허가 후 2년 실거주' }, { k: '스트레스 금리', v: `${sp.rate}%p` }],
        src: ['kr251015', 'fsc251015', 'kr260630'], eff: '2025-10-16' },
      { id: 'firstTax', topic: 'tax', status: 'official', title: '생애최초 취득세 감면',
        re: /생애\s*(최초|첫).*(취득세|감면)|취득세.*생애/,
        say: `본인·배우자 모두 집을 가진 적이 없을 때 ${man((tx.FIRST_MAX || 1200000000) / 10000)} 이하 주택을 사면 취득세를 ${man((tx.FIRST_CAP || 2000000) / 10000)}(소형 주택 등은 ${man((tx.FIRST_CAP_SMALL || 3000000) / 10000)})까지 줄여 줘요. ${String(tx.FIRST_TO || '2028-12-31').slice(0, 4)}년 말까지 산 집이 대상이고, 3년 안에 팔거나 임대하면 다시 내요.`,
        nums: [{ k: '집값', v: `${man((tx.FIRST_MAX || 1200000000) / 10000)} 이하` }, { k: '감면 한도', v: man((tx.FIRST_CAP || 2000000) / 10000) }],
        src: ['first', 'first2'], eff: '2026-01-01' },
      { id: 'cpt2027', topic: 'tax', status: 'official', title: '종부세 1주택 14억 원 넘을 때만 과세(실거주 14억·비거주 12억 공제) — 2027년분부터',
        re: /종부세|종합\s*부동산세/,
        say: '2026년 12월 22일 공포된 개정 종합부동산세법(법률 제22153호)에 따라 2027년 6월 1일 기준 종부세부터 1주택은 공시가격 14억 원을 넘을 때만 내요(안 사는 집도 14억 원 이하면 0원). 넘으면 실제로 사는 집은 14억 원, 안 사는 집은 12억 원을 빼고 계산해요. 다주택은 합계 9억 원 넘을 때 4억 원 + 5억 원 × (사는 집 값 비율)을 빼고, 공정시장가액비율 70% 이상 등도 함께 바뀌어요.',
        nums: [{ k: '실거주 1주택', v: '공시가격 14억 원 공제' }, { k: '비거주 1주택', v: '14억 원 넘으면 12억 원 공제' }, { k: '상태', v: '2026.12.22 공포 · 2027.1.1 시행' }],
        src: ['cptBill', 'reform'], eff: '2027-06-01' },
      { id: 'cgt2028', topic: 'tax', status: 'official', title: '양도세 장기보유공제 → 장기거주공제(2028년 양도분부터)',
        re: /장기\s*(보유|거주)\s*(특별)?\s*공제|장특/,
        say: '2026년 12월 22일 공포(법률 제22151호): 2027년 양도분부터 10년 거주·30억 원 이하 1주택 기본공제 2,500만 원, 2028년 양도분부터 1주택 공제가 보유 연 2% + 거주 연 6%로, 2029년부터는 거주 연 8%만 남아요. 공제 금액 한도(2028년 20억·2029년 10억)도 생겨요. 조정대상지역 다주택 중과는 2027년 +5·10%p, 2028년 +10·15%p로 한시 완화돼요(2026년 5월 10일~12월 31일 양도분도 2027년 1월 1일 이후 실제로 신고하면 +5·10%p).',
        nums: [{ k: '2027년 양도', v: '지금 규칙' }, { k: '2028년 양도', v: '보유 2% + 거주 6%' }, { k: '2029년~', v: '거주 8%만' }],
        src: ['cgtBill', 'reform'], eff: '2028-01-01' },
      { id: 'nontax12', topic: 'tax', status: 'official', title: '1세대 1주택 양도세 비과세 12억',
        re: /비과세|1\s*주택.*양도세|양도세.*1\s*주택/,
        say: `2년 이상 보유(취득 때 조정대상지역이면 2년 거주도)한 1세대 1주택은 파는 값 ${man((tx.HIGH_PRICE || 1200000000) / 10000)}까지 양도세가 없어요. 넘는 부분만 세금을 매겨요.`,
        nums: [{ k: '비과세 기준', v: `양도가액 ${man((tx.HIGH_PRICE || 1200000000) / 10000)}` }],
        src: ['cgt155'], eff: '2021-12-08' }
    ].map(x => Object.assign({ checked: x.status === 'bill' ? '2026-12-04' : ASOF }, x));
    /* checked: 공식 원문을 직접 확인한 날. 대출 규칙(금융위원회)은 2026-12-10 보도자료 목록까지 새 발표가 없음을 확인 · 정책 대출 상품 안내(한국주택금융공사·주택도시기금)는
       2026-11-21 확인(12-10 공사 누리집 접속 실패 — 다음 자동 점검에서 다시) · 세제개편은 2026-12-04 국회 가결 확인(공포 전) */
  }

  /* ---------- 보금자리론 만기별 금리·40·50년 나이 조건·우대금리(bogeumDisc, 2026.11.9 기준) ----------
     아낌e = u보금자리론 − 0.1%p(u: 10년 5.10·15년 5.20·20년 5.25·30년 5.30·40년 5.35·50년 5.40). 30년 5.20% 는 loan-rules POLICY.bogeum.rate(공사 공시)와 같아야 해요(시험).
     우대금리 합계 최대 1.0%p · 신혼과 신생아 출산은 중복 불가 · 사회적 배려(한부모·장애인·다문화)는 최대 2개 · 생애최초는 우대금리가 아니라 한도(4.2억)만 */
  const BOGEUM_X = {
    src: 'bogeumDisc', pub: '2026-11-09', checked: '2026-12-10',
    byTerm: { 10: 5.00, 15: 5.10, 20: 5.15, 30: 5.20, 40: 5.25, 50: 5.30 },
    termAge: { 40: { age: 40, newly: 50 }, 50: { age: 35, newly: 40 } },
    pref: { max: 1.0, newly: { v: 0.3, income: 7000, t: '신혼가구' }, baby: { v: 0.2, income: 7000, t: '신생아 출산 가구' }, kids2: { v: 0.5, income: 10000, t: '다자녀(2자녀)' }, kids3: { v: 0.7, income: 10000, t: '다자녀(3자녀 이상)' },
      youngLow: { v: 0.1, income: 7000, age: 40, t: '저소득 청년(만 40세 미만)' }, social: { v: 0.7, income: 7000, max: 2, t: '한부모·장애인·다문화 가구' } }
  };

  /* ---------- 공식 확인이 안 됐거나 부인된 소문 ---------- re 에 걸리면 비서가 '공식 확인 상태'를 먼저 밝혀요 */
  const RUMORS = [
    { id: 'r1020', status: 'denied',
      re: /(10\s*억.*(초과|넘|이상).*(2\s*억|축소|줄)|15\s*억\s*(이상|넘).*(대출\s*)?(금지|막|안\s*나와|못\s*받)|대출\s*한도.*(추가\s*)?(축소|줄인)다?.*(소문|카더라|맞아|진짜|사실))/,
      claim: "'10억 원 넘는 집은 대출 2억 원, 10억 이하 4억 원, 15억 이상은 대출 금지'로 바뀐다는 온라인 글",
      verdict: '사실이 아니에요. 금융위원장이 2026년 10월 20일 \'주택 가격에 따라 대출 한도를 추가로 줄인다는 내용은 전혀 사실이 아니다\'라고 밝혔어요.',
      truth: '지금 공식 규칙(2025년 10월 15일 발표, 2026년 8월 13일 유지 발표)은 수도권·규제지역 15억 원 이하 6억 원, 15억~25억 원 4억 원, 25억 원 초과 2억 원이에요.',
      src: ['denial261020', 'fsc251015', 'fsc260813'] }
  ];
  /** 문장에 걸리는 소문 */
  function rumorOf(text) { const t = String(text || ''); return RUMORS.find(r => r.re.test(t)) || null; }

  /* ---------- 뉴스 제목의 '확인 상태' ---------- 집예보가 판단하는 것은 표현뿐(내용의 참·거짓을 단정하지 않음) */
  function claimLevel(title) {
    const t = String(title || '');
    if (rumorOf(t)) return { lv: 'denied', t: '정부가 사실 아니라고 밝힌 내용과 겹쳐요' };
    if (/(카더라|루머|소문|지라시|가짜\s*뉴스|허위)/.test(t)) return { lv: 'rumor', t: '소문·허위 정보 관련 보도예요' };
    if (/(검토|추진|유력|가닥|만지작|저울질|가능성|전망|관측|예상|우려|할\s*수도|될\s*수도|떨어질\s*수도|\?)/.test(t)) return { lv: 'unconfirmed', t: '검토·전망 단계 보도 — 공식 확정 아님' };
    if (/(국토부|국토교통부|금융위|기재부|재정경제부|정부|국회|시행|발표|확정|통과|의결|고시)/.test(t)) return { lv: 'report', t: '정부·국회 발표를 전한 보도 — 원문 확인 권장' };
    return { lv: 'report', t: '' };
  }

  /* ---------- 질문 → 지식 항목 ---------- */
  function find(text) {
    const t = String(text || '');
    return items().filter(x => x.re.test(t));
  }
  function byId(id) { return items().find(x => x.id === id) || null; }

  /* ---------- 자동 점검(tools/policy-watch.js) 감시 목록 ----------
     kind: list(목록에서 새 제목 찾기 — kw 에 걸리는 새 제목만 알림) · page(본문 숫자·문장 지문 비교) · alive(주소가 살아 있는지만) */
  function watch() {
    const L = R(), out = [];
    out.push({ id: 'fscList', kind: 'list', url: SRC2.fscList.url, kw: '(가계대출|가계부채|주택담보|주담대|DSR|LTV|스트레스|전세대출|보금자리|디딤돌|대출\\s*규제|부동산)' });
    out.push({ id: 'hfBogeum', kind: 'page', url: L.SRC.hfBogeum.url });
    out.push({ id: 'hfRate', kind: 'page', url: L.SRC.hfRate.url });
    out.push({ id: 'hfDidim', kind: 'page', url: L.SRC.hfDidim.url });
    out.push({ id: 'nhufBaby', kind: 'page', url: L.SRC.nhufBaby.url });
    out.push({ id: 'bogeumDisc', kind: 'page', url: SRC2.bogeumDisc.url });   // 공사 누리집이 안 열릴 때 같은 상품 공시로 숫자 변화 감시
    Object.keys(L.SRC).filter(k => !/^hf|^nhuf/.test(k)).forEach(k => out.push({ id: k, kind: 'alive', url: L.SRC[k].url }));
    return out;
  }
  /** 점검이 필요한 것: 확인일이 오래된 항목(days 일 넘음)·지난 예정일(규칙 파일 UPCOMING·스트레스 기간 끝) */
  /** okAt: 자동 점검에서 안내 숫자가 그대로임을 본 출처 { 출처 id: 날짜 } — 그 출처를 쓰는 항목은 그날 확인한 것으로 봐요 */
  function audit(today, days, okAt) {
    today = today || ASOF; days = days || 30; okAt = okAt || {};
    const d = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
    const L = R(), out = [];
    items().forEach(x => { const last = [x.checked].concat((x.src || []).map(s => okAt[s]).filter(Boolean)).sort().pop(); if (d(last, today) > days) out.push({ kind: 'stale', id: x.id, t: `'${x.title}' 공식 원문 확인이 ${d(last, today)}일 지났어요(마지막 ${last})` }); });
    (L.UPCOMING || []).forEach(u => { if (u.d <= today) out.push({ kind: 'due', id: 'upcoming:' + u.d, t: `예정일이 지났어요(${u.d}): ${u.t}` }); });
    L.STRESS.periods.forEach(p => { if (p.eff.to && p.eff.to < today) out.push({ kind: 'due', id: 'stress:' + p.id, t: `스트레스 DSR '${p.scope}' 적용 기간(${p.eff.to}까지)이 끝났어요 — 새 발표 확인 필요` }); });
    if (d(L.ASOF, today) > 45) out.push({ kind: 'stale', id: 'loan-rules', t: `대출 규칙 파일 기준일(${L.ASOF})이 ${d(L.ASOF, today)}일 지났어요` });
    return out;
  }

  const API = { ASOF, SRC2, BOGEUM_X, src, items, find, byId, RUMORS, rumorOf, claimLevel, watch, audit, man };
  root.JDJ_PKB = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
