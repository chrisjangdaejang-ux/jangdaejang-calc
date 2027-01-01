/* 내 비서 도구 층 — 집 살 때·팔 때 부대비용 · 대출 갈아타기(대환) 손익 · 전세보증(HUG) 가입 점검 · engine #333 v2 도구 층(도구 층 담당, 대표 12/24 08:49)
   원칙: 입력형 화면과 '같은 핵심 함수·같은 입력 모양'을 그대로 불러요(새 계산식 없음).
     부대비용      → tax/cost/ 화면과 같은 JDJ_CLOSING.buyCosts / sellCosts (취득세 = tax-engine buyerAcqTax, 중개보수 = loan-core brokerSale)
     대출 갈아타기 → loan/refi/ 화면과 같은 JDJ_REFI.waitCompare(o).now (수수료가 끝날 때까지 기다리면 어떤지까지)
     전세보증 점검 → jeonse/safety(jsafe-core)와 같은 JDJ_HUG.check({ dep, senior, pub, kb, type, metro, months })
   필수 입력이 없으면 가정하지 않고 { ok:false, why:'need', need:[칸], ask:{ t, why } }.
   금액: 인자는 만 원, 결과는 만 원(*_won 원 단위 함께). 개인정보: 넣은 금액은 이 기기 안 계산에만 써요(서버로 보내지 않음).
   브라우저 window.JDJ_XCOST · node require. 시험: node tools/tool-screen-equiv-test.js */
(function (root) {
  'use strict';
  const req = p => (typeof require === 'function' ? (() => { try { return require(p); } catch (e) { return null; } })() : null);
  const CL = E => (E && E.CLOSING) || root.JDJ_CLOSING || req('./closing-core.js');
  const RF = E => (E && E.REFI) || root.JDJ_REFI || req('./refi-core.js');
  const HG = E => (E && E.H) || root.JDJ_HUG || req('./hug-core.js');
  const man = w => Math.round((+w || 0) / 1e4);
  const won = m => { m = Math.round(+m || 0); const s = m < 0 ? '-' : '', v = Math.abs(m), e = Math.floor(v / 1e4), r = v % 1e4; return !v ? '0원' : s + (e && r ? `${e}억 ${r.toLocaleString('ko-KR')}만 원` : e ? `${e}억 원` : `${r.toLocaleString('ko-KR')}만 원`); };
  const wonW = w => { w = Math.round(+w || 0); return Math.abs(w) >= 1e4 ? won(w / 1e4) : `${w.toLocaleString('ko-KR')}원`; };
  const need = (k, t, why) => ({ ok: false, why: 'need', need: [k], ask: { key: k, t, why: '이걸 여쭤보는 이유: ' + why } });
  const BIG = /^(11|26|27|28|29|30|31)/;   // 서울특별시·광역시(국민주택채권 매입 비율 '서울·광역시' 칸) — 시·군·구 코드 앞 두 자리
  const CAP = /^(11|28|41)/;               // 수도권(서울·인천·경기) — HUG 보증 한도(jsafe-core metroOf 와 같음)

  /* ---------- 부대비용 ---------- */
  function closingCosts(a, E) {
    const C = CL(E); if (!C || !C.buyCosts) return { ok: false, why: 'nodata' };
    if (!(a.price > 0)) return need('price', '거래 금액(매매가)은 얼마인가요?', '취득세·중개보수·인지세·법무사 보수가 모두 매매가 구간에 따라 정해져요');
    const side = a.side === 'sell' ? 'sell' : 'buy', P = a.price * 1e4;
    if (side === 'sell') {
      const r = C.sellCosts({ price: P });
      return { ok: true, value: { side, total: man(r.total), total_won: r.total, items: r.items.map(x => ({ name: x.name, won: x.v, note: x.note })) },
        basis: r.items.map(x => `${x.name} ${wonW(x.v)} — ${x.note}`), asOf: `규칙 확인일 ${C.CHECKED}`, assume: ['양도세는 빠졌어요(transfer_tax 로 따로)', '중개보수는 법정 상한(최대 금액) — 협의해서 낮출 수 있어요'],
        src: [C.SRC.broker, C.SRC.stamp].filter(Boolean).map(s => ({ t: s.nm, url: s.url || '' })), screen: 'tax/cost/?side=sell' };
    }
    /* 전세 끼고 사는 현금(jeonse)만 묻고 집 수를 말하지 않았으면 되묻기로 끝내지 않고 무주택 기준으로 먼저 계산 + 집이 이미 있을 때 취득세를 함께(대표 12/26 '전세 끼고 사면 얼마 필요해?'에 숫자 없이 설명만 하던 것) */
    let ownAsm = false; if (['none', 'first', 'one', 'multi'].indexOf(a.own) < 0 && +a.jeonse > 0 && +a.jeonse < a.price) { a = Object.assign({}, a, { own: 'none' }); ownAsm = true; }
    if (['none', 'first', 'one', 'multi'].indexOf(a.own) < 0) return need('own', '지금 집이 몇 채인가요? (없음·생애 첫 집·1채 있음·2채 이상)', '생애 첫 집이면 취득세 감면(최대 200만 원)을 받고, 2채 이상이면 규제지역에서 8~12%로 중과돼 취득세가 수천만 원씩 달라져요');
    const metro = a.metro === 'y' ? true : a.metro === 'n' ? false : a.code ? BIG.test(a.code) : true;
    const regulated = a.regulated === 'y' ? true : a.regulated === 'n' ? false : !!(a.code && E && E.ADJ && E.ADJ.isAdjusted && E.ADJ.isAdjusted(/^11/.test(a.code) ? '서울' : /^41/.test(a.code) ? '경기' : /^28/.test(a.code) ? '인천' : '그 밖의 지역', a.gu || '', E.today, { code: a.code }) === true);
    /* 전용면적(area)을 알면 85㎡ 초과 여부는 그 값으로(6차 재확인 M3-10-apt#3: 142.1㎡ 단지에 85㎡ 이하·초과를 둘 다 계산해 같은 단지 조건처럼 보이던 것) — 사용자가 over85 를 말했으면 그 값 */
    const large = a.over85 === 'y' ? true : a.over85 === 'n' ? false : +a.area > 0 ? +a.area > 85 : false;
    const o = { price: P, std: a.pub > 0 ? a.pub * 1e4 : null, metro, own: a.own, regulated, large, discount: a.discount == null ? null : a.discount, method: a.method === 'paper' ? 'paper' : 'e', self: a.self === 'y' };
    const r = C.buyCosts(o);
    /* own one(지금 1채) = 일시적 2주택(기존 집을 기한 안에 팔 조건)으로 1주택 세율 — 6차 J5#3 '2주택이 돼'에 조건 없이 1%만 말하던 것. 기존 집을 계속 가지면 세율이 다르니 그 값도 같은 세금 엔진으로 함께(규제지역이면 8% 중과) */
    let alt2 = null; if (ownAsm) { const TX = (E && E.T) || root.JDJ_TAX || req('../tax/tax-engine.js'); if (TX && TX.acqTax) { try { const k = TX.acqTax({ price: P, houses: 2, adj: regulated, over85: o.large }); alt2 = { acq_total: man(k.total), rate: k.rate, heavy: !!k.heavy }; } catch (e) { alt2 = null; } } }
    let keep = null; if (a.own === 'one') { const TX = (E && E.T) || root.JDJ_TAX || req('../tax/tax-engine.js'); if (TX && TX.acqTax) { const k = TX.acqTax({ price: P, houses: 2, adj: regulated, over85: o.large }); keep = { acq_total: man(k.total), acq_total_won: k.total, rate: k.rate, heavy: !!k.heavy, note: '기존 집을 팔지 않고 계속 가지면(2주택) 취득세' }; } }
    /* 전세 끼고 사는 경우(승계 전세 jeonse): 필요한 현금 = 매매가 − 전세 + 취득세(또는 부대비용 전체) — 도구가 계산(AI 가 더하지 않게 · 6차 재확인 J4#3 '취득세까지 포함하면?'에 목표가 매매가+세금으로 바뀌던 것) */
    const acqIt = r.items.find(x => x.k === 'acq'), acqW = acqIt && acqIt.v != null ? acqIt.v : null;
    const J = +a.jeonse > 0 && +a.jeonse < a.price ? +a.jeonse : 0;
    /* 토지거래허가구역 아파트는 허가 뒤 직접 살아야 해 전세 끼고 사기가 막힘(부동산 거래신고법 제11조·제17조) — 금액만 보여 주고 끝내지 않게 */
    let permit = ''; if (J && a.code && a.apt) { const RG = (E && E.REG) || root.JDJ_REG || req('./reg-zones.js'); try { const th = RG && RG.thpRows ? RG.thpRows(String(a.code), E && E.today) : null; if (th && th.apt) permit = '이 지역 아파트는 토지거래허가구역이라 허가를 받고 직접 살아야 해서 전세를 낀 채 사기(갭투자)는 막혀 있어요(부동산 거래신고법 제11조·제17조) — 아래 금액은 참고용이에요'; } catch (e) { permit = ''; } }
    const cash = J ? { jeonse: J, gap: a.price - J, acq_total: acqW == null ? undefined : man(acqW), cash_with_acq: acqW == null ? undefined : a.price - J + man(acqW), cash_with_all: a.price - J + man(r.total),
      permit_note: permit || undefined, label_gap: '갭(매매가 − 전세)', label_with_acq: '갭 + 취득세(지방교육세 등 포함) — 중개보수 등은 빠짐', label_with_all: '갭 + 취득세 + 중개보수·인지세·등기·법무사(국민주택채권 제외)',
      note: '매매가 − 승계 전세 + 취득세(지방교육세 등 포함) · 부대비용 전체를 더한 값은 cash_with_all — 지금 세입자의 실제 보증금이 다르면 달라져요. 금액을 말할 때 label_* 그대로 이름 붙이세요(취득세만 더한 값을 부대비용까지라고 하지 않기)' } : null;
    /* 전세가 매매가 이상(운영 v2 12/26 구미 진평미래타운 전세 8,200만 > 매매 7,200만 — 갭 계산을 통째로 빼 '전세 끼고 얼마?'에 금액 없이 끝나던 것): 갭은 0 이하라 필요한 현금은 취득세·부대비용, 역전세 위험을 함께 */
    const JO = !cash && +a.jeonse > 0 && +a.jeonse >= a.price ? +a.jeonse : 0;
    const cashOver = JO ? { jeonse: JO, gap: a.price - JO, over: 1, acq_total: acqW == null ? undefined : man(acqW), cash_with_acq: acqW == null ? undefined : man(acqW), cash_with_all: man(r.total),
      label_gap: '갭(매매가 − 전세) — 0 이하', label_with_acq: '전세가 매매가 이상이라 갭 없이 취득세(지방교육세 등 포함)만', label_with_all: '취득세 + 중개보수·인지세·등기·법무사(국민주택채권 제외)',
      note: `전세(${won(JO)})가 매매가(${won(a.price)}) 이상이라 갭은 ${won(Math.abs(a.price - JO))} 마이너스예요 — 전세를 끼면 현금은 취득세·부대비용 정도지만, 보증금이 집값보다 커서 세입자 보증금 반환(역전세)·보증보험 가입 거절 위험이 커요. 실제 승계 보증금·선순위 권리를 꼭 확인하세요` } : null;
    const out0 = { ok: true, value: { side, own_assumed: ownAsm ? '무주택(말씀하지 않아 가정)' : undefined, acq_if_have_home: alt2 || undefined, apt: a.apt ? String(a.apt).slice(0, 30) : undefined, area: +a.area > 0 ? +a.area : undefined, price: a.price, acq_total: acqW == null ? undefined : man(acqW), cash: cash || undefined, cash_over: cashOver || undefined, risk: jeonseRisk(a.price, a.jeonse) || undefined, total: man(r.total), total_won: r.total, lo_won: r.lo, hi_won: r.hi, missing: r.missing, acq_rate: r.acq.rate, items: r.items.map(x => ({ name: x.name, won: x.v, lo_won: x.lo, hi_won: x.hi, note: x.note })), input: { metro, regulated, large: o.large }, temp_two: a.own === 'one' ? '지금 1채 → 일시적 2주택(기존 집을 기한 안에 팔 조건) 세율로 계산 — 기존 집을 계속 가지면 keep 값' : undefined, keep: keep || undefined },
      basis: (cash ? [`${a.apt ? String(a.apt).slice(0, 30) + ' ' : ''}매매가 ${won(a.price)} − 전세 ${won(J)} = ${won(a.price - J)}${cash.cash_with_acq != null ? ` · + 취득세 ${won(cash.acq_total)} = ${won(cash.cash_with_acq)}` : ''} · 부대비용 전체 더하면 ${won(cash.cash_with_all)}`] : []).concat(r.items.map(x => `${x.name} ${x.v == null ? '계산 전' : wonW(x.v)} — ${x.note}`)).slice(0, 7),
      asOf: `규칙 확인일 ${C.CHECKED}`,
      assume: [ownAsm ? `집 수를 말씀하지 않아 무주택으로 보고(생애최초 감면은 빼고) 계산했어요${alt2 ? (acqW != null && alt2.acq_total === man(acqW) ? ' — 이미 집이 1채 있어도 이 집은 취득세가 같아요(규제지역 아님)' : ` — 이미 집이 1채 있고 계속 가지면 취득세 ${won(alt2.acq_total)}(세율 ${Math.round(alt2.rate * 10000) / 100}%${alt2.heavy ? ' 중과' : ''})라 필요한 현금이 달라져요`) : ''}` : '', a.own === 'one' ? `지금 집 1채 있는 상태에서 사면 일시적 2주택(기존 집을 기한 안에 팔 조건)으로 보고 1주택 세율로 계산했어요${keep ? ` — 기존 집을 계속 가지면 취득세 ${wonW(keep.acq_total_won)}(세율 ${Math.round(keep.rate * 10000) / 100}%${keep.heavy ? ' 중과' : ''})` : ''}` : '', a.metro == null && !a.code ? '집이 서울·광역시에 있다고 보고 국민주택채권 비율을 골랐어요(화면 기본값)' : '', r.missing.length ? `${r.missing.join('·')}은(는) 합계에 넣지 않았어요(공시가격·그날 채권 할인율을 주면 계산)` : '', a.self === 'y' ? '' : '법무사 보수는 보수기준 최대 금액이에요 — 직접 등기하면 0원'].filter(Boolean),
      src: Object.keys(C.SRC).filter(k => ['acq', 'broker', 'stamp', 'bond', 'reg', 'scr'].indexOf(k) >= 0).map(k => ({ t: C.SRC[k].nm, url: C.SRC[k].url || '' })), screen: 'tax/cost/' };
    if (out0.value && out0.value.risk) out0.links = [].concat(out0.links || [], [RISK_LINK]);   // 깡통전세 위험이면 전세 안전 점검 화면
    return out0;
  }

  /* ---------- 대출 갈아타기(대환) 손익 ---------- */
  function refiCalc(a, E) {
    const R = RF(E); if (!R || !R.waitCompare) return { ok: false, why: 'nodata' };
    if (!(a.balance > 0)) return need('balance', '남은 대출금은 얼마인가요?', '아끼는 이자와 중도상환수수료가 모두 남은 대출금에 비례해요');
    if (!(a.cur_rate > 0)) return need('cur_rate', '지금 대출 금리는 연 몇 %인가요?', '지금 금리와 새 금리의 차이가 갈아타서 아끼는 이자를 정해요');
    if (!(a.new_rate > 0)) return need('new_rate', '갈아탈 대출 금리는 연 몇 %인가요?', '새 금리가 0.3%p만 달라도 아끼는 돈이 크게 달라져요');
    if (!(a.years > 0)) return need('years', '남은 대출 기간은 몇 년인가요?', '남은 기간이 길수록 같은 금리 차이로 아끼는 이자가 커져요');
    if (a.elapsed == null) return need('elapsed', '지금 대출을 받은 지 몇 개월 됐나요?', '대출받고 3년이 지나면 중도상환수수료가 0원이라, 수수료가 수백만 원이 될지 0원일지가 갈려요');
    /* loan/refi/ 화면 run() 과 같은 모양 — 기본값도 화면과 같음(수수료율 0.6%, 보유 5년) */
    const o = { balance: a.balance * 1e4, curRate: a.cur_rate, newRate: a.new_rate, months: Math.round(a.years * 12), type: ['eq', 'pr', 'bl'].indexOf(a.type) >= 0 ? a.type : 'eq', feeRate: a.fee_rate == null ? 0.6 : a.fee_rate, elapsed: a.elapsed || 0, otherCost: (a.other_cost || 0) * 1e4, horizon: a.horizon == null ? 60 : a.horizon };
    const W = R.waitCompare(o), r = W && W.now; if (!r) return { ok: false, why: 'args' };
    const hl = o.horizon ? `${o.horizon / 12}년` : '남은 기간 끝까지';
    return { ok: true, value: { net_won: r.net, saved_won: r.saved, cost_won: r.cost, fee_won: r.fee, stamp_won: r.stamp, other_won: r.other, monthly_diff_won: r.monthlyDiff, pay_cur_won: r.payCur, pay_new_won: r.payNew, break_even_months: r.breakEven, verdict: r.verdict, horizon_months: r.horizon,
        wait: W.wait ? { months: W.wait.months, net_won: W.wait.net, beyond: !!W.wait.beyond } : null,
        rows: [[`${hl} 동안 아끼는 이자`, wonW(r.saved)], ['드는 비용(중도상환수수료·인지세·기타)', wonW(r.cost)], ['손익', (r.net >= 0 ? '+' : '') + wonW(r.net)], ['월 상환액 변화', `${wonW(r.payCur)} → ${wonW(r.payNew)}`], ['본전 되는 시점', r.breakEven ? `${r.breakEven}개월` : '메우지 못함']] },
      basis: [`중도상환수수료 ${wonW(r.fee)}(수수료율 ${o.feeRate}% · 대출 ${o.elapsed}개월째${r.feeFree ? ' · 3년 지나 면제' : ''})`, `인지세(내 몫) ${wonW(r.stamp)}`, `이자: 지금 ${a.cur_rate}% → 새 ${a.new_rate}%, ${hl} 기준`],
      asOf: `규칙 확인일 ${R.CHECKED}`, assume: [a.fee_rate == null ? '중도상환수수료율은 2025년 이후 은행 평균인 0.6%로 봤어요(약정서 값으로 바꿔 주세요)' : '', a.horizon == null ? '앞으로 5년 더 갖고 있다고 보고 계산했어요(화면 기본값)' : '', '새 대출 금리는 확정 제안이 아니에요 — 신용·소득·담보에 따라 달라요'].filter(Boolean),
      src: Object.keys(R.SRC || {}).map(k => ({ t: R.SRC[k].nm, url: R.SRC[k].url || '' })), screen: 'loan/refi/' };
  }

  /* ---------- 전세보증금반환보증(HUG) 가입 가능성·보증료 ---------- */
  const TYPE = { apt: 'apt', offi: 'offi', villa: 'villa', house: 'house', dandok: 'house', dagagu: 'house' };
  function hugCheck(a, E) {
    const H = HG(E); if (!H || !H.check) return { ok: false, why: 'nodata' };
    if (!(a.dep > 0)) return need('dep', '전세 보증금은 얼마인가요?', '보증 한도(수도권 7억·그 밖 5억)와 주택가격 90% 기준을 보증금으로 따져요');
    if (!TYPE[a.type]) return need('type', '어떤 집인가요? (아파트·오피스텔·빌라·단독·다가구)', '아파트·오피스텔은 시세로, 빌라·단독은 공시가격 × 140%로 주택가격을 매겨 가입 가능 여부가 달라져요');
    if (a.senior == null) return need('senior', '집에 먼저 잡힌 빚(근저당 등 선순위 채권)은 얼마인가요? 없으면 0', '선순위 채권 + 보증금이 주택가격의 90%를 넘으면 가입이 안 돼서, 이 값으로 결과가 뒤집혀요');
    if (!(a.pub > 0) && !(a.kb > 0 && (a.type === 'apt' || a.type === 'offi'))) return need('pub', '공시가격(아파트·오피스텔은 시세도 가능)은 얼마인가요?', '주택가격을 모르면 보증금이 90% 기준 안인지 판정할 수 없어요');
    const metro = a.metro === 'y' ? true : a.metro === 'n' ? false : a.code ? CAP.test(a.code) : null;
    if (metro == null) return need('region', '집이 수도권(서울·인천·경기)인가요?', '보증금 한도가 수도권 7억 원·그 밖 5억 원으로 달라요');
    const r = H.check({ dep: a.dep, senior: a.senior, pub: a.pub || 0, kb: a.kb || 0, type: TYPE[a.type], metro, months: a.months || 24, disc: a.disc || 0 });
    const ck = (r.checks || []).map(c => ({ k: c.k, ok: c.ok, val: c.val, lim: Math.round(c.lim) }));
    const NM = { cap: `보증금 한도(${metro ? '수도권 7억' : '그 밖 5억'} 원)`, limit: '보증금 + 선순위 채권 ≤ 주택가격 × 90%', senior: '선순위 채권 ≤ 주택가격 × 60%' };
    return { ok: true, value: { pass: r.ok, checks: ck, price: r.price, price_by: r.by, limit: r.limit, max_dep: r.maxDep, rate_pct: r.rate, fee_won: r.fee, days: r.days,
        rows: ck.map(c => [NM[c.k] || c.k, `${c.ok ? '통과' : '안 됨'} (${won(c.val)} / 기준 ${won(c.lim)})`]).concat(r.fee != null ? [['예상 보증료', `${wonW(r.fee)}(연 ${r.rate}% · ${r.days}일)`]] : [], [['이 조건에서 가능한 최대 보증금', won(r.maxDep)]]) },
      basis: [`주택가격 ${won(r.price)} — ${r.by === 'kb' ? '시세' : '공시가격 × 140%'}`, `기준(주택가격 × 90%) ${won(r.limit)}`],
      asOf: (H.SRC && H.SRC.checked) ? `규칙 확인일 ${H.SRC.checked}` : '', assume: [a.months ? '' : '계약 기간 2년(730일)으로 보증료를 계산했어요', '가입·심사는 HUG 가 해요 — 정보 제공용 계산이에요'].filter(Boolean),
      src: [{ t: 'HUG 전세보증금반환보증 상품 안내', url: (H.SRC && H.SRC.url) || 'https://www.khug.or.kr/' }], screen: 'jeonse/safety/' };
  }

  /* 이미 정해진 대출 원금의 월 상환액 — 원금·기간·금리를 칸으로 받음. 전에는 이 계산을 하는 도구가 없어 AI 가 calc_card 에 문장으로 물었고,
     '대출 4억 원 30년'을 '4억 원짜리 집'으로 읽어 상한 2억 8,000만 원의 상환액 134만 원을 4억의 상환액이라고 답함(12/30 실제 AI 시험 — 바른 값 191만 원) */
  function loanPayment(a) {
    const P = +a.principal, y = +a.years, gr = Math.round(+a.grace || 0), n = Math.round(y * 12); if (!(P > 0)) return need('principal', '대출 원금이 얼마인가요?', '원금에 따라 월 상환액이 정해져요'); if (!(y > 0)) return need('years', '몇 년 동안 갚는 조건인가요?', '기간이 길수록 월 상환액은 줄고 총이자는 늘어요');
    if (gr >= n) return { ok: false, why: 'args', value: { msg: '거치 기간이 전체 기간보다 짧아야 해요' } };
    const said = a.rate != null, R = said ? +a.rate : 4, m = n - gr, W = v => `${Math.round(v).toLocaleString('ko-KR')}만 원`;
    const calc = rt => { const i = rt / 1200, eq = i ? P * i / (1 - Math.pow(1 + i, -m)) : P / m, io = P * i, gi = io * gr;
      return { rate_pct: rt, eq: eq, eq_interest: eq * m - P + gi, pr_first: P / m + io, pr_last: P / m + P / m * i, pr_interest: P * i * (m + 1) / 2 + gi, io: io, io_interest: io * n }; };
    const c = calc(R), t = a.type || 'eq', r1 = o => Math.round(o * 10) / 10, NM = { eq: '원리금균등', pr: '원금균등', bl: '만기일시(이자만)' };
    const rows = [[`원리금균등(매달 같은 금액)`, `월 ${W(c.eq)}`, `총이자 ${won(c.eq_interest)}`], ['원금균등(첫 달 → 마지막 달)', `월 ${W(c.pr_first)} → ${W(c.pr_last)}`, `총이자 ${won(c.pr_interest)}`], ['만기일시(이자만 내다가 만기에 원금)', `월 이자 ${W(c.io)}`, `총이자 ${won(c.io_interest)}`]];
    const alt = said ? [] : [3.5, 4.5, 5].map(x => { const z = calc(x); return { rate_pct: x, eq_month: r1(z.eq) }; });
    return { ok: true, value: { principal: P, years: y, grace_months: gr || undefined, rate_pct: R, type: t, month: r1(t === 'pr' ? c.pr_first : t === 'bl' ? c.io : c.eq), month_say: t === 'pr' ? `첫 달 ${W(c.pr_first)}, 마지막 달 ${W(c.pr_last)}` : `월 ${W(t === 'bl' ? c.io : c.eq)}`, total_interest: Math.round(t === 'pr' ? c.pr_interest : t === 'bl' ? c.io_interest : c.eq_interest), grace_say: gr ? `처음 ${gr}개월은 이자만 월 ${W(c.io)}` : undefined, rows, other_rates: alt.length ? alt : undefined },
      basis: [`원금 ${won(P)} · ${y}년(${n}개월)${gr ? ` · 거치 ${gr}개월` : ''} · 연 ${R}% · ${NM[t]}`, '월 상환액 = 원금 × 월금리 ÷ (1 − (1 + 월금리)^−개월수)'], asOf: '계산식 — 입력한 조건 그대로', assume: (said ? [] : ['금리는 연 4%로 보고 계산했어요(3.5·4.5·5%일 때 값도 함께)']).concat(a.years_free === 'y' ? [`갚는 기간은 ${y}년으로 보고 계산했어요`] : []), src: [], screen: 'loan/' };
  }

  /** 한 말 속 금액마다 이름 붙이기 → [{ v 만 원, k: 무슨 돈(loan|price|own|income|deposit|pay|''), st: 지금 유효한지(now|off|paid|'') }] — 둘은 서로 다른 것이라 따로 읽음('현재 6억짜리 아파트'의 6억은 지금 값이지만 집값) */
  function loanRoles(x) { const FM = root.JDJ_FACTS || req('./asst-facts.js'); if (!FM || !FM.moneyAt) return []; const s = FM.flatMoney(x), T = FM.moneyAt(s).filter(m => m.v > 0);
    return T.map((m, i) => { const pre = s.slice(Math.max(i ? T[i - 1].end : 0, m.at - 16), m.at), post = s.slice(m.end, Math.min(T[i + 1] ? T[i + 1].at : 1e9, m.end + 16)), J = '\\s*(?:원금|금액|금|액|돈)?\\s*(?:이|가|은|는|을|를|만|으로|로|:)?\\s*(?:(?:약|한|총|현재|지금|이미|원래|기존|대략|딱)\\s*)*$', p = w => new RegExp('(?:' + w + ')' + J).test(pre), q = w => new RegExp('^\\s*(?:원)?\\s*(?:정도|쯤|가량|만)?\\s*(?:을|를|의)?\\s*(?:' + w + ')').test(post);
      /* 지금 유효한 원금인지: '4억 아니고 3억'·'남은 3억'·'4억 중 1억을 갚았'·'3억으로 바꿔' */
      const R1 = '^\\s*(?:원)?\\s*', st = new RegExp(R1 + '(?:이|가|은|는|을|를)?\\s*(?:아니|말고|대신|취소|이었|였)').test(post) || /(기존|원래|처음|애초|당초)\s*(?:에|엔)?\s*(?:대출|원금|빌린)?\s*(?:금액|돈|원금|금)?\s*(?:은|는|이|을)?\s*$/.test(pre) ? 'off' : /(남은|잔액|잔여)\s*(?:대출|원금|갚을)?\s*(?:원금|잔액|금액|금|돈|건|게)?\s*(?:은|는|이|가|을)?\s*$/.test(pre) || new RegExp(R1 + '(?:이|가)?\\s*(?:남았|남아|남은)').test(post) || new RegExp(R1 + '(?:만)?\\s*(?:으로|로)\\s*(?:정정|바꿔|바꾸|변경|수정|줄|늘|낮|올|할게|하면|해|다시|계산|봐)').test(post) ? 'now' : new RegExp(R1 + '(?:은|는|을|를|만)?\\s*(?:이미|먼저|벌써)?\\s*(?:갚았|갚은|상환했|상환한|상환하고|갚고)').test(post) ? 'paid' : /(현재|지금)\s*(?:대출|빌린)?\s*(?:원금|금액|금|돈)?\s*(?:은|는|이|가|을)?\s*$/.test(pre) ? 'cur' : '';
      const k = p('대출|원금|융자|주담대|빌린|빌리는|빌릴') || q('대출|빌리|빌려|빌린|빌릴|융자|주담대|원금') ? 'loan' : p('연봉|소득|월급|수입|벌이') || q('벌|버는|소득|연봉') ? 'income' : p('보증금|전세금|전세|전세가') || q('보증금|전세') ? 'deposit' : p('내\\s*돈|제\\s*돈|자기\\s*자금|자기\\s*자본|자본금|자본|현금|모은|가진|보유|보유\\s*자금|종잣돈|저축|예금') || q('있|모았|모은|들고|보유|현금|내\\s*돈|자기') ? 'own' : p('집값|매매가|매매|분양가|가격|시세|집|아파트|주택|빌라|오피스텔') || q('짜리|집|아파트|주택|빌라|오피스텔|상가|토지|에\\s*(?:사|산|매수|매매)') ? 'price' : p('월세|매달|매월|한\\s*달') ? 'pay' : (/[가-힣]+(?:비|료)\s*(?:은|는|이|가)?\s*(?:월|매달|한\s*달)?\s*$/.test(pre)) || p('비용|이사비|수리비|인테리어|취득세|세금|수수료|관리비|생활비|교육비|복비') ? 'cost' : ''; return { v: m.v, k, chg: /^\s*(?:원)?\s*(?:만)?\s*(?:으로|로)\s*(?:정정|바꿔|바꾸|변경|수정|줄|늘|낮|올)/.test(post) ? 1 : 0, st: st === 'cur' ? (k === 'loan' ? 'now' : '') : st }; }); }   // '현재·지금'만으로는 무슨 돈인지 알 수 없으므로 대출이라고 했을 때만
  /** 대출 상환 도구에 들어온 값을 사용자 말의 숫자·단위와 대조(질문을 가로채지 않음 — AI 가 이 도구를 골랐을 때만).
      o = { now, before(최근 것부터), money: 글 → 금액(만 원) 목록, known: 이 대화에서 도구가 낸 자료 글 } → { args } | { stop } */
  function loanArgs(a0, o) {
    const a = Object.assign({}, a0), stop = msg => ({ stop: { ok: false, why: 'args_said', value: { msg } } }), all = [o.now].concat(o.before || []), W = v => won(v);
    const rates = x => [...String(x || '').matchAll(/(\d+(?:\.\d+)?)\s*(?:%|퍼센트|프로(?![가-힣]))/g)].filter(m => !/(?:전세가율|수익[율률]|담보\s*(?:인정)?\s*비율|비율|세율|LTV|DSR|DTI|상승률?|하락률?)\s*(?:은|는|이|가|을|도)?\s*(?:약|최대)?\s*$/i.test(String(x).slice(0, m.index))).map(m => +m[1]);
    const years = x => [...String(x || '').matchAll(/(\d+)\s*년(?!\s*(?:차|전|뒤|후|된|생|식|거치|보유|거주|\d))/g)].map(m => +m[1]).filter(v => v >= 1 && v <= 50).concat([...String(x || '').matchAll(/(\d+)\s*개월(?!\s*(?:전|뒤|후|거치))/g)].map(m => +m[1] / 12));
    const types = x => { const s = String(x || ''), L = []; if (/원리금\s*균등/.test(s)) L.push('eq'); if (/원금\s*균등/.test(s)) L.push('pr'); if (/이자만|만기\s*일시/.test(s) && !/거치/.test(s)) L.push('bl'); return L; };
    const loanish = x => /(대출|빌리|빌려|상환|갚|이자|금리|원금|원리금|균등|만기\s*일시)/.test(String(x || '')), last = f => { if (f(o.now).length) return f(o.now); for (const x of o.before || []) if (loanish(x) && f(x).length) return f(x); return []; };
    const multi = L => ({ stop: { ok: false, why: 'loan_multi', value: { msg: '사용자가 대출을 여럿 말해 어느 대출의 조건인지 확인이 필요해요 — 계산하지 말고 물어보세요', ask: `${L.length > 1 ? `말씀하신 ${L.slice(0, 4).map(W).join('·')} 가운데 어느 대출을 계산할까요?` : `${W(L[0])} 대출의 조건을 확인할게요.`} 금액·기간·금리·상환 방식을 한 줄로 알려 주시면 바로 계산해 드릴게요. 예: “${W(L[L.length - 1])} 30년 연 4% 원리금균등”` } } });
    /* 앞말의 숫자가 '그 대출'의 조건인지: 대화에 나왔다는 것만으로는 증명이 아님(퇴직금 2억·구독 5년·카드 이자 17%, #984).
       own(i) = ① 대출 금액을 함께 말한 말 ② 숫자·대출 칸 이름·고친다는 말만으로 된 말(다른 대상이 한 낱말이라도 섞이면 아님)이고, 대출이라고 적었거나 바로 앞말이 대출 이야기.
       그 밖의 말의 숫자는 프로그램이 쓰지 않고, AI 가 그 값을 골랐으면 계산하지 않고 확인 */
    const CORE = /(대출|주담대|융자|원금|원리금|빌리|빌려|빌린|빌릴)/, NUMT = /\d[\d,.]*\s*(?:억|천만|백만|만|천)?\s*(?:원|년|개월|%|퍼센트|프로)?/g;
    const TOK = /^(?:(?:주택\s*담보\s*)?대출|주담대|융자|원금|원리금|금리|이율|이자율|이자|상환|기간|만기|거치|방식|조건|금액|균등|일시|고정|변동|빌리|빌려|빌린|빌릴|갚|바꾸|바꿔|바꿀|바꿨|변경|정정|수정|고치|고쳐|고칠|줄이|줄여|줄일|늘리|늘려|늘릴|낮추|낮춰|낮출|올리|올려|올릴|할게|할래|할까|하자|하겠|하려|해\s*줘|해주|했|합니다|하면|볼게|볼까|봐|다시|아니|말고|계산|생각|예정|싶|이에요|예요|입니다|이고|이야|정도|으로|부탁)[가-힣]*$|^(?:연|월|약|총|그|저|제|내|아|아까|그냥|그럼|그러면|음|네|응|로|은|는|이|가|을|를|만|도|의|에|요|고|면|짜리|동안|간|씩|해|해요|할|하는|걸로|것으로|게|좀|한|매달|매월|받을|받는|받고|받으려고|받을게요)$/;
    const ASKT = /^(?:얼마|월상환|상환액|납입|총이자|부담|내야|내는|내면|낼|나와|나오|나가|나갈|되나|되는|될까|돼|어떻게|어때|알려|궁금|보여|줄어|늘어|커져|달라|차이|비교|은행|고마워|고맙|감사|알겠|좋아|오케이|혹시|만약|이번|지금|현재|별도|신규|새|새로|추가|다른|첫|두|번째|그중|중|나머지|부분|몫|전체|가운데|이요|이면|이라면|부터|까지|우리|저희|부부|제가|남편|아내|본인|신혼|직장인)[가-힣]*$|^(?:랑|이랑|와|과|하고)$/;
    const pure = x => String(x || '').replace(NUMT, ' ').replace(/[^가-힣A-Za-z]+/g, ' ').trim().split(/\s+/).filter(Boolean).every(w => TOK.test(w) || ASKT.test(w)), BL = (o.before || []).map(String), NOW = String(o.now || ''), hasLoan = x => loanRoles(x).some(z => z.k === 'loan');
    /* 한 말 안에서도 마디마다: 숫자가 든 마디는 대출 금액을 함께 말했거나, 다른 대상이 섞이지 않은 마디(바로 앞 마디도 다른 대상 이야기가 아님)일 때만 그 대출의 것. 이름 붙은 금액(집값·내 돈·소득…)은 원금 계산이 이름으로 가리므로 남김 */
    const parts = x => String(x || '').split(/(?<=[.!?\n])(?!\d)\s*|(?<!\d),\s*|,\s+|(?<=(?:인데|는데|이고|하고|이며|지만|거든|고요|구요|데요))\s+/).filter(z => z && z.trim());
    /* 이름 붙은 금액(취득세 800만 원)·담보 비율(전세가율 60%)은 이미 따로 읽으므로 걷어 내고 봄 */
    const bare = (c, A) => { let x = String(c).replace(/(?:전세가율|담보\s*(?:인정)?\s*비율|LTV|DSR|DTI)\s*(?:은|는|이|가)?\s*\d+(?:\.\d+)?\s*(?:%|퍼센트|프로)\S*(?:\s*(?:집|아파트|빌라|주택)[가-힣]*)?/gi, ' '); if (A.length && A.every(z => z.k)) x = x.replace(/[가-힣]+\s*\d[\d,.]*\s*(?:억|천만|백만|만|천)(?:\s*\d[\d,]*\s*(?:천만|백만|만|천)?)?\s*원?\s*(?:짜리)?\s*(?:집|아파트|빌라|주택)?[가-힣]*/g, ' '); return x; };
    const cond = c => years(c).length || rates(c).length || types(c).length || /거치/.test(c), mine = (P, i) => { const c = P[i]; if (hasLoan(c)) return true; const A = loanRoles(c); if (!cond(c)) return !A.length || A.every(z => z.k) || pure(c); return pure(bare(c, A)) && (CORE.test(c) || !i || pure(P[i - 1]) || hasLoan(P[i - 1]) || CORE.test(P[i - 1])); };
    /* 대출 금액이 든 마디 안에서도 숫자마다: 숫자 바로 앞 이름씨 묶음('자동차 할부 5년'의 '자동차 할부')이나 바로 뒤 말('5년 할부', '17%인 신용카드')에 다른 대상이 있으면 그 숫자는 대출의 것이 아님 → 지움(AI 가 골랐으면 확인).
       이음끝(면·서·고·는데·려고·때문에…)에서 묶음이 끊김 — '아파트 사면 30년 동안'의 30년은 대출의 것. 값이 대화에 하나뿐이거나 AI 가 골랐다는 것은 근거가 아님 */
    const VAL = /(\d+(?:\.\d+)?\s*(?:%|퍼센트|프로(?![가-힣]))|\d+\s*(?:년|개월)(?!\s*(?:차|전|뒤|후|된|생|식|보유|거주))|원리금\s*균등|원금\s*균등|만기\s*일시|이자만)|(\d[\d,.]*\s*(?:억|천만|백만|만|천)(?:\s*\d[\d,]*\s*(?:천만|백만|만|천)?)?\s*원?)/g, APART = /(별개|별도로|따로|무관|상관\s*없|관계\s*없|말고|빼고|제외)/, JOIN = /(?:면|서|면서|는데|은데|인데|려고|니까|지만|때문에|동안|하고|받고|갚고|살고)$/;
    const head = seg => { const W = seg.replace(/[^가-힣A-Za-z]+/g, ' ').trim().split(/\s+/).filter(Boolean); let k = 0; W.forEach((w, i) => { if (JOIN.test(w)) k = i + 1; }); return W.slice(k).join(' '); };
    const strip = c => { let prev = 0, had = 0, bad = 0, out = '', cut = 0; const amts = loanRoles(c), loanC = amts.some(z => z.k === 'loan'), apart = APART.test(c);
      for (const m of c.matchAll(VAL)) { const end = m.index + m[0].length, seg = c.slice(prev, m.index), tail = c.slice(end); if (!m[1]) { bad = 0; if (loanC) had = 1; prev = end; continue; }
        const f = /%|퍼센트|프로/.test(m[1]) ? rates : /년|개월/.test(m[1]) ? years : types; let sg = apart ? bare(seg, amts.filter(z => z.k)) : head(bare(seg, amts.filter(z => z.k))); if (!had && !apart && !BL.some(x => x !== c && f(x).length)) { const q = [...sg.matchAll(new RegExp(CORE.source, 'g'))].pop(); if (q) sg = sg.slice(q.index); }
        const post = /^\s*(?:(?:인|짜리|의)\s+)?([가-힣]+)/.exec(tail), pw = post && post[1], alone = !/[가-힣]/.test(seg.replace(/^\s*(?:원|은|는|이|가|을|를|과|와|에|으로|로|동안|씩|연|이고|에다|이랑|랑)+\s*/, '')), foreign = (bad && alone) || !pure(sg) || (pw && !JOIN.test(pw) && !pure(pw) && !/^(?:로|으로|에|이|은|는|를|을|동안|간|씩|만|정도|쯤)/.test(pw));
        bad = foreign ? 1 : 0; if (foreign) { out += c.slice(cut, m.index) + ' '; cut = end; } prev = end; }
      return out + c.slice(cut); };
    const clip = x => { const P = parts(x), K = P.filter((c, i) => mine(P, i)).map(c => (hasLoan(c) && cond(c) ? strip(c) : c)); return K.length === P.length && K.every((c, i) => c === P[i]) ? String(x) : K.join(' '); }, memo = {};
    const own = i => { if (memo[i] != null) return memo[i]; const x = clip(BL[i]); return (memo[i] = hasLoan(x) || (!!x && pure(BL[i]) && (CORE.test(x) || i + 1 >= BL.length || own(i + 1) || (CORE.test(BL[i + 1]) && pure(BL[i + 1]))))); };
    if (hasLoan(NOW) || BL.some((x, i) => own(i) && hasLoan(x))) { const now2 = clip(NOW), bf2 = BL.map((x, i) => (own(i) ? clip(x) : '')).filter(Boolean), near6 = (v, w) => Math.abs(+v - +w) < 1e-6 || v === w, am = x => loanRoles(x).filter(z => !z.k || z.k === 'loan').map(z => z.v);
      /** AI 가 고른 값이 그 대출의 말에는 없고 다른 대상의 말에만 있음 → 계산하지 않고 확인 */
      const alien = (f, val) => val != null && [NOW].concat(BL).some(x => f(x).some(v => near6(v, val))) && ![now2].concat(bf2).some(x => f(x).some(v => near6(v, val))), L0 = [now2].concat(bf2).flatMap(x => loanRoles(x).filter(z => z.k === 'loan' && z.st !== 'off').map(z => z.v));
      if (alien(years, a.years) || alien(rates, a.rate) || alien(types, a.type) || alien(am, a.principal)) return multi([L0.length ? L0[0] : +a.principal]);
      o = Object.assign({}, o, { now: now2, before: bf2 }); }
    /* 앞말을 둘로 나눔: talk = 대출 낱말이 있는 말(프로그램이 조건을 가져와도 되는 말) · loose = 그 뒤에 이어진 다른 말.
       loose 의 숫자가 대출 이야기인지는 AI 가 읽음 — 프로그램은 그 숫자로 값을 바꾸지 않고, AI 가 그 값을 골랐으면 인정, 대출 칸 이름(기간·만기)을 대고 고친 말인데 AI 가 옛 값을 냈으면 확인(#984) */
    const B0 = o.before || [], lastLoan = B0.findIndex(loanish), talk = B0.filter(loanish), loose = lastLoan > 0 ? B0.slice(0, lastLoan) : [], FRESH = /(별도|신규|새로\s*(?:받|빌)|새\s*대출|추가\s*(?:로|대출)|다른\s*대출|또\s*(?:다른|하나)|(?:두|세|\d)\s*번째)/, ASIF = /(그럼|그러면|만약|라면|이면|(?:원|억|만)\s*(?:대출)?\s*(?:이|으로\s*(?:하|바꾸|줄이|늘리))?면)/;
    /* 원금: 금액마다 붙은 이름(대출·집값·내 돈·소득·보증금)을 읽어 정함 — 대출 원금을 말했으면 언제나 그 금액, 아니면 집값 − 내 돈, 아니면 이름 없는 금액. 집값·연봉이나 금액을 더한 값을 원금으로 쓰지 않음(#984) */
    const P = +a.principal, known = new RegExp('(^|[^\\d.])' + P + '(?![\\d.])').test(String(o.known || '')), eqP = v => Math.abs(v - P) < 0.5;
    { const lm = loose.flatMap(x => loanRoles(x).filter(z => !z.k || z.k === 'loan')); if (+a.principal > 0 && !loanRoles(o.now).some(z => z.k === 'loan' || !z.k)) { const P1 = +a.principal, c0 = loose.map(x => loanRoles(x).filter(z => !z.k && /(?:으로|로)\s*(?:할게|해|바꿀|바꿔|변경|정정|수정|다시)/.test(String(x)))).find(L => L.length === 1); if (lm.some(z => Math.abs(z.v - P1) < 0.5)) o = Object.assign({}, o, { pOk: 1 }); else if (c0 && Math.abs(c0[0].v - P1) >= 0.5) return multi([P1, c0[0].v]); } }
    const said = o.pOk ? null : (() => { for (const x of [o.now].concat(talk)) { const R = loanRoles(x), all0 = R.map(z => z.v).concat(R.length ? [] : o.money(x)); if (x === o.now && all0.length && !R.some(z => z.k === 'loan' || Math.abs(z.v - +a.principal) < 0.5) && !ASIF.test(String(x)) && talk.some(y => loanRoles(y).some(z => z.k === 'loan' && Math.abs(z.v - +a.principal) < 0.5))) continue; if (all0.length) return { R, all0, x }; } return null; })();
        if (P > 0 && said) { const uq = L => [...new Set(L.map(z => z.v))], by = k => uq(said.R.filter(z => z.k === k)), pr = by('price'), own = by('own'), can = said.R.length ? said.R.filter(z => z.k === 'loan' || !z.k) : said.all0.map(v => ({ v, k: '', st: '' })), live = can.filter(z => z.st !== 'off' && z.st !== 'paid'), L = uq(live.filter(z => z.k === 'loan')), un = uq(live.filter(z => !z.k)), pct = pr.length ? [...String(said.x).matchAll(/(\d+(?:\.\d+)?)\s*(?:%|퍼센트|프로)\s*(?:를|을|만|정도|까지)?\s*(?:대출|빌리|빌려)/g)].map(m => Math.round(pr[0] * m[1] / 100)) : [], limit = /한도|최대|상한/.test(String(said.x)) && known;
      /* 어느 금액이 이번 질문의 원금인지(전체·일부·나머지·정정·비교)는 AI 가 읽음. 프로그램은 AI 가 고른 값을 '아닌 것이 분명할 때'만 막음:
         사용자가 말한 적 없는 값·집값·소득·내 돈·보증금·취소한 금액·갚은 금액·합계. 남을 수 있는 금액이 하나뿐일 때만 그 값으로 바로잡고, 둘 이상이면 고르지 않고 돌려줌(#984) */
      const nowL = uq(live.filter(z => z.st === 'now')), paid = uq(can.filter(z => z.st === 'paid')), left = L.length && paid.length ? L.map(v => v - paid.reduce((x, y) => x + y, 0)).filter(v => v > 0) : [], whole = L.some(eqP) && !un.some(eqP) && ((nowL.length && !nowL.some(eqP)) || (paid.length && left.length && !nowL.some(eqP)));   // 이미 줄어든 대출의 처음 금액
      /* 한 말에 대출이라고 이름 붙은 유효한 금액이 둘 이상이면(값이 같아도, '현재 대출 4억 · 별도 대출 3억'도) 대출이 여럿 — 처음 금액이 줄어든 같은 대출('4억 중 1억 갚고 남은 3억')만 예외 */
      const loanN = live.filter(z => z.k === 'loan'), shrunk = nowL.length === 1 && ((paid.length > 0 && left.some(v => Math.abs(v - nowL[0]) < 0.5)) || (live.length === 2 && live.some(z => z.chg && Math.abs(z.v - nowL[0]) < 0.5))), nowOne = nowL.length === 1 && eqP(nowL[0]) && !un.some(v => !eqP(v)) && (shrunk || !loanN.some(z => Math.abs(z.v - nowL[0]) >= 0.5) || !live.some(z => z.k === 'loan' && z.st === 'now')), base = uq(L.concat(un).map(v => ({ v }))), der = pct.concat(!L.length && pr.length === 1 && own.length === 1 && pr[0] > own[0] ? [pr[0] - own[0]] : []), pick = nowL.length ? nowL : left.length ? left : der.length ? der : base;
      /* 대출 금액을 둘 이상 말한 질문(전체 중 일부·별도 대출·비교)은 어느 대출에 어느 기간·금리·방식이 붙는지 글만으로 증명할 수 없음 → AI 가 무엇을 골랐든 계산하지 않고 한 번 확인(#984 — 규칙이나 근거 칸을 늘려 맞히려 하지 않음) */
      if ((!nowOne && base.length > 1) || (loanN.length > 1 && !shrunk)) return multi(base);
      if (!whole && (base.some(eqP) || der.some(eqP) || left.some(eqP))) { /* AI 가 고른 값 그대로 */ }
      else if (whole) return stop(`${W(P)}은 처음 대출 금액이고 지금 남은 원금은 ${pick.map(W).join('·')}이에요 — 이번 질문의 원금으로 다시 부르세요`);
      else if (limit && !L.length) { /* 한도 도구가 낸 금액 */ }
      else if (base.concat(der).length === 1 || (!base.length && der.length === 1)) a.principal = pick[0];
      else if (pick.length) return stop(`원금 ${W(P)}은 사용자가 말한 대출 금액이 아니에요(말한 금액 ${uq(base.concat(der).map(v => ({ v }))).map(W).join('·')}) — 이번 질문의 원금으로 다시 부르거나 물어보세요`);
      else if (!known) return stop(`사용자는 대출 원금을 말하지 않았어요(말한 금액 ${said.all0.map(W).join('·')}은 집값·소득 같은 다른 금액) — 얼마를 빌리는지 물어보세요`); }
    else if (P > 0 && !known && !o.pOk) return stop(`원금 ${W(P)}은 사용자가 말한 금액이 아니에요 — 말한 금액으로 부르거나 얼마를 빌리는지 물어보세요`);
    /* 앞말의 조건을 가져오는 규칙(금액은 대출의 이름이 아님 — 같은 3억 대출이 둘일 수 있음, #984):
       앞 대화에서 '금액과 조건을 함께 말한 대출'이 하나뿐이고, 이번 말이 그 대출이거나(같은 금액·금액 없음) 그 대출을 가정으로 바꾼 말('그럼 2억이면')일 때만 가져옴.
       그런 대출이 둘 이상인데 조건이 다르거나, 이번 말이 새로운 대출이면 앞 조건을 붙이지 않고 확인 */
    const PF = +a.principal, amt = x => { const R = loanRoles(x); return R.length ? R.filter(z => z.k === 'loan' || !z.k).map(z => z.v) : o.money(x); }, G1 = 0, G0f = x => [...String(x || '').matchAll(/거치\s*(?:기간\s*)?(\d+)\s*(년|개월)|(\d+)\s*(년|개월)\s*(?:은\s*|동안\s*)?거치/g)].map(m => +(m[1] || m[3]) * ((m[2] || m[4]) === '년' ? 12 : 1));
    const said1 = talk.filter(x => amt(x).length && (years(x).length || rates(x).length || types(x).length || G0f(x).length)), nowA = amt(o.now), sameA = !nowA.length || !said1.length || nowA.some(v => said1.some(x => amt(x).some(w => Math.abs(v - w) < 0.5))), asIf = ASIF.test(String(o.now)), fresh = FRESH.test(String(o.now));
    /* 새 대출을 따로 꺼낸 앞말이 있으면('별도 신규 대출 3억도 받을 예정') 그 뒤에 말한 조건만 그 대출의 것 */
    const iNew = talk.findIndex(x => FRESH.test(x) && loanRoles(x).some(z => z.k === 'loan' || !z.k)), sameNew = iNew >= 0 && (!nowA.length ? !talk.slice(iNew + 1).some(x => amt(x).some(v => Math.abs(v - PF) < 0.5)) || fresh : amt(talk[iNew]).some(v => Math.abs(v - PF) < 0.5));
    const twinNew = iNew >= 0 && nowA.length > 0 && amt(talk[iNew]).some(v => Math.abs(v - PF) < 0.5) && talk.some((x, i) => i !== iNew && amt(x).some(v => Math.abs(v - PF) < 0.5));   // 새로 꺼낸 대출과 앞 대출의 금액이 같아 어느 쪽인지 알 수 없음
    const srcOf = (f, val, slot) => { if (f(o.now).length) return { v: f(o.now) }; const near = v => val != null && Math.abs(v - val) < 1e-6 || v === val;
      if (val != null && loose.some(x => f(x).some(near))) return { v: [val] };   // AI 가 뒤에 고친 말의 값을 고름
      const H = (sameNew ? talk.slice(0, iNew + 1) : talk).filter(x => f(x).length); if (slot && loose.some(x => slot.test(x) && f(x).length)) return { mix: 1 };
      if (twinNew && new Set(talk.filter(x => f(x).length).flatMap(f)).size > 1) return { mix: 1 };
      if (!H.length) return sameNew && talk.slice(iNew + 1).some(x => f(x).length) ? { mix: 1 } : { v: [] };
      if (fresh && (nowA.length || iNew < 0)) return { mix: 1 }; if (nowA.length && !sameA && !asIf) return { mix: 1 }; if (!sameNew && said1.length > 1 && new Set(said1.flatMap(f)).size > 1) return { mix: 1 }; if (new Set(amt(H[0])).size > 1 && new Set(f(H[0])).size > 1) return { mix: 1 }; return { v: f(H[0]) }; };
    const Y0 = srcOf(years, a.years, /기간|만기/), R0 = srcOf(rates, a.rate), T0 = srcOf(types, a.type), GR = srcOf(G0f);
    if (Y0.mix || R0.mix || T0.mix || GR.mix) return multi([PF]);
    const fix = (k, L, name) => { if (!L.length) return null; if (a[k] != null && L.some(v => Math.abs(v - a[k]) < 1e-6)) return null; if (L.length === 1) { a[k] = L[0]; return null; } return stop(`사용자가 말한 ${name}은 ${L.join('·')}이에요 — ${name}마다 따로 부르세요`); };
    const yr = Y0.v, rt = R0.v, ty = T0.v; const s1 = fix('years', yr, '기간(년)') || fix('rate', rt, '금리(%)'); if (s1) return s1;
    if (ty.length === 1) a.type = ty[0]; else if (ty.length && ty.indexOf(a.type) < 0) a.type = ty[0]; else if (!ty.length) delete a.type;
    if (!rt.length && a.rate != null) delete a.rate;   // 말하지 않은 금리는 AI 가 정하지 않음 → 도구가 연 4% 가정과 다른 금리 값을 함께 밝힘
    if (!yr.length && a.years != null && !years(o.now).concat(...(o.before || []).filter(loanish).map(years)).some(v => Math.abs(v - a.years) < 1e-6)) a.years_free = 'y'; else delete a.years_free;   // 말한 기간을 '말하지 않아'라고 하지 않음
    const g = GR.v; if (g.length) a.grace = g[0]; else delete a.grace;
    return { args: a };
  }

  /** 상환 도구를 부른 답의 금액 검사 — '이상한 것을 찾아 빼기'가 아니라 '증명된 금액만 남기기'(#984):
      ① 표기는 모두 만 원으로(asst-facts moneyAt — 0원·원·천 원·억) ② 증명된 금액 = 조회한 조건의 월 납입·총이자 | 다른 조건을 분명히 적고 그 조건으로 다시 계산해 맞는 값(견줌) | 원금·집값처럼 이미 나온 금액을 그 이름으로 쓴 것
      ③ 견줌은 물은 값(월 납입을 물었으면 월 납입)이 답 안에 함께 있을 때만. 틀린 문장 목록을 돌려줌. said 사용자 말들 */
  const LTYPE = [['pr', /원금\s*균등/g], ['eq', /원리금\s*균등|매달\s*같은\s*금액/g], ['bl', /이자만|만기\s*일시|거치/g]], PAYW = /(월(?!세|급|소득|\s*소득)|매달|매월|한\s*달|다달이|상환액|상환금|납입|갚(?:는|을|아)|첫\s*(?:달|회)|마지막\s*(?:달|회)|내야|내면)/, INTW = /(총\s*이자|이자\s*(?:총액|합계|총합)|이자(?:는|만)?\s*(?:모두|전부|총))/;
  function loanJudge(text, results, said) {
    const L = (results || []).filter(x => x && x.tool === 'loan_payment'), FM = root.JDJ_FACTS || req('./asst-facts.js'); if (!L.length || !FM || !FM.moneyAt) return []; const OK = L.filter(x => x.r && x.r.ok && x.r.value).map(x => x.r.value), eqv = (x, y) => y > 0 && Math.abs(x - y) <= Math.max(0.6, y * 0.01);
    /* 이미 나온 금액: 사용자가 말한 금액·다른 도구의 금액·이 도구의 원금 */
    const seen = new Set(OK.map(v => Math.round(v.principal))); (said || []).forEach(x => FM.moneyAt(FM.flatMoney(x)).forEach(m => seen.add(Math.round(m.v)))); (results || []).filter(x => x && x.tool !== 'loan_payment' && x.r && x.r.ok).forEach(x => (JSON.stringify(x.r.value || {}).replace(/(\d),(?=\d{3})/g, '$1').match(/\d+(?:\.\d+)?/g) || []).forEach(n => seen.add(Math.round(+n)))); (results || []).filter(x => x && x.tool !== 'loan_payment' && x.r && x.r.ok).forEach(x => FM.moneyAt(FM.flatMoney(JSON.stringify(x.r.value || {}))).forEach(m => seen.add(Math.round(m.v))));
    OK.forEach(v => { if (v.grace_say) FM.moneyAt(FM.flatMoney(v.grace_say)).forEach(m => seen.add(Math.round(m.v))); });
    const judge = (s0, col) => { const s = FM.flatMoney(s0), toks = FM.moneyAt(s), res = [], near = (re, at, skip) => { const M = [...s.matchAll(re)].filter(m => !(skip && skip(m))); return M.filter(m => m.index <= at).pop() || M[0] || null; };
      const isPr = z => /(대출(?:금|액|원금)?|원금)\s*(?:이|가|은|는|을|를)?\s*$/.test(s.slice(Math.max(0, z.at - 9), z.at)) || /^\s*(?:원\s*)?(?:을|를|의)?\s*(?:대출|빌리|빌려|빌린|원금)/.test(s.slice(z.end, z.end + 10));
      toks.forEach((k, ki) => { const from = ki ? toks[ki - 1].end : 0, pre = s.slice(Math.max(from, k.at - 40), k.at), post = s.slice(k.end, Math.min(toks[ki + 1] ? toks[ki + 1].at : 1e9, k.end + 16)), rv = Math.round(k.v), near0 = pre.slice(-14), other = /(소득|연봉|월급|월세|보증금|집값|매매|시세|가격|관리비|생활비|취득세|세금|수수료|한도)/.test(near0) || /^\s*(?:원\s*)?(?:짜리\s*)?(?:집|주택|아파트|빌라|오피스텔|상가|보증금|소득|월세)/.test(post) || isPr(k);
        const tot = !other && (INTW.test(pre) || /^\s*(?:원\s*)?(?:이|가)?\s*(?:총\s*이자|이자\s*총)/.test(post) || !!(col && INTW.test(col)));
        const range = !!ki && /^\s*(?:원)?\s*(?:~|→|에서|부터|-)\s*(?:점점|차츰)?\s*(?:줄어)?\s*(?:마지막\s*달)?\s*$/.test(pre) && res.some(z => z.ki === ki - 1 && z.r === 'pay');
        const pay = !tot && !other && (range || PAYW.test(pre) || !!(col && PAYW.test(col)) || /^\s*(?:원)?\s*(?:씩|을|를|이|가|은|는)?\s*(?:매달|매월|다달이|씩|월\s*(?:상환|납입|부담)|\/\s*월|\(?\s*월|상환|납입)/.test(post));
        if (!tot && !pay && seen.has(rv)) return;   // 이미 나온 금액을 상환액이라고 하지 않고 씀
        if (other && !pay && !tot && (seen.has(rv) || !OK.length || !/대출|원금/.test(near0 + post))) return;   // 월세·소득 같은 다른 금액
        if (!OK.length) { res.push({ ki, r: tot ? 'int' : 'pay', k: seen.has(rv) && rv > 0 ? 'main' : 'bad' }); return; }
        let ty = null; { let b = null; LTYPE.forEach(([t, re]) => { for (const m of s.matchAll(re)) { const d = m.index <= k.at ? k.at - m.index : (m.index - k.at) + 200; if (!b || d < b.d) b = { t, d }; } }); ty = b && b.t; }
        const rt = near(/(\d+(?:\.\d+)?)\s*(?:%|퍼센트|프로)/g, k.at, m => +m[1] > 20 || /(LTV|DSR|DTI|전세가율|비율|한도|의)\s*(?:은|는|이|가)?\s*$/i.test(s.slice(0, m.index))), yr = near(/(\d+)\s*년(?!\s*\d+\s*월)/g, k.at, m => +m[1] > 50), pr = toks.filter(z => z !== k && z.v >= 100 && isPr(z)).map(z => z.v)[0];
        const near2 = pre + ' ' + (col || ''), iF = Math.max(near2.lastIndexOf('첫'), near2.lastIndexOf('처음')), iL = Math.max(near2.lastIndexOf('마지막'), near2.lastIndexOf('끝')), end = range ? 'last' : iL > iF ? 'last' : iF >= 0 ? 'first' : '';
        const val = (q, type) => { const r = loanPayment(Object.assign({}, q, { type })); if (!r.ok) return []; const M = type === 'pr' && end === 'last' ? +String(r.value.rows[1][1]).replace(/,/g, '').split('→')[1].replace(/[^\d.]/g, '') : r.value.month, I = r.value.total_interest; return tot ? [['int', I]] : pay ? [['pay', M]] : [['pay', M], ['int', I]]; };
        let got = 'bad', cond = null, role = tot ? 'int' : 'pay'; for (const v of OK) { const q0 = { principal: v.principal, years: v.years, rate: v.rate_pct, grace: v.grace_months || 0 }, t0 = v.type || 'eq', q = Object.assign({}, q0, pr ? { principal: pr } : {}, yr ? { years: +yr[1] } : {}, rt ? { rate: +rt[1] } : {}), type = ty || t0, same = eqv(q.principal, q0.principal) && q.years === q0.years && Math.abs(q.rate - q0.rate) < 1e-9 && type === t0, h = val(q, type).find(x => eqv(k.v, x[1])); if (h) { role = h[0]; if (same) { got = 'main'; break; } got = 'alt'; cond = Object.assign({}, q, { type }); } }
        res.push({ ki, r: role, k: got, q: cond }); }); return res; };
    const all = []; let head = null; String(text || '').split('\n').forEach(l => { if (/^\s*\|/.test(l)) { const c = l.trim().replace(/^\||\|$/g, '').split('|').map(x => x.trim()); if (c.every(x => /^:?-+:?$/.test(x))) return; if (!head) { head = c; return; } all.push({ l, J: c.flatMap((x, i) => (i ? judge([c[0], head[i] || '', x].join(' '), `${c[0]} ${head[i] || ''}`) : [])) }); return; } head = null;
      l.split(/(?<=[.!?])\s+/).forEach(x => all.push({ l: x, J: judge(x) })); });
    return all; }
  /** 물은 것: 이자 총액만 물었으면 총이자, 아니면 월 납입 */
  const loanAsk = said => { const q = String((said || [])[0] || ''); return /이자/.test(q) && /(총|모두|전부|합|다\s*해서|얼마나\s*내)/.test(q) && !/(월|매달|한\s*달|다달이)/.test(q) ? 'int' : 'pay'; };
  function loanWrong(text, results, said) { const all = loanJudge(text, results, said), ask = loanAsk(said), main = all.some(z => z.J.some(y => y.k === 'main' && y.r === ask)); return all.filter(z => z.J.some(y => y.k === 'bad' || (y.k === 'alt' && !main))).map(z => z.l); }
  /** 상환 답의 마무리: 상환에 관한 금액은 AI 문장을 고르지 않고 모두 프로그램이 씀(계산은 집예보, 설명은 AI). AI 글에서는 상환·이자·원금을 말하며 금액을 적은 문장과 표를 빼고 설명만 남김.
      AI 가 다른 조건을 바르게 셈해 견줬으면 그 조건도 프로그램이 다시 씀 */
  const NMT = { eq: '원리금균등', pr: '원금균등', bl: '만기일시(이자만 내는 방식)' }, LOANW = /(이자|원금|원리금|상환|납입|갚|부담|월(?!세|급|소득|\s*소득)|매달|매월|한\s*달|다달이|격월|분기|매주|내야|내면|내는)/, KNUM = /[일이삼사오육칠팔구십백천영공]{1,}\s*(?:만|억)\s*[일이삼사오육칠팔구십백천]*\s*원/;
  function loanBlock(results, said, alts, table) {
    const W = v => `${Math.round(v).toLocaleString('ko-KR')}만 원`, seen = new Set(), OK = (results || []).filter(z => z && z.tool === 'loan_payment' && z.r && z.r.ok && z.r.value).filter(z => { const v = z.r.value, k = [v.principal, v.years, v.rate_pct, v.type, v.grace_months || 0].join('/'); if (seen.has(k)) return false; seen.add(k); return true; }); if (!OK.length) return '';
    const one = v => { const io = v.principal * v.rate_pct / 1200, sub = v.type === 'pr' ? `첫 달 **${W(v.month)}**에서 시작해 마지막 달 ${String(v.month_say).split('마지막 달 ')[1]}까지 줄어요` : v.type === 'bl' ? `매달 이자 **${W(v.month)}**을 내고 원금은 만기에 갚아요` : `매달 약 **${W(v.month)}**이에요`; return `대출 ${won(v.principal)}을 ${v.years}년 동안 연 ${v.rate_pct}% ${NMT[v.type]}으로 갚으면${v.grace_months ? ` ${v.grace_say}을 내고, 그 뒤` : ''} ${sub}.${v.type === 'eq' && !v.grace_months ? ` 첫 달은 이자 ${W(io)}, 원금 ${W(v.month - io)}이에요.` : ''} ${v.years}년 동안 총이자는 ${won(v.total_interest)}이에요.`; };
    const L = OK.slice(-3).map(z => one(z.r.value)), v0 = OK[OK.length - 1].r, extra = []; if (v0.assume && v0.assume.length) { const o = v0.value.other_rates || []; extra.push(`${v0.assume.map(x => x.replace(/\(.*$/, '').replace(/했어요$/, '한 값이에요')).join('. ')}.${o.length && v0.value.type === 'eq' && !v0.value.grace_months ? ` 금리가 ${o.map(x => `연 ${x.rate_pct}%면 월 ${W(x.eq_month)}`).join(', ')}이에요.` : ''}`); }
    const done = new Set(seen); (alts || []).slice(0, 4).forEach(q => { const k = [q.principal, q.years, q.rate, q.type, q.grace || 0].join('/'); if (done.has(k)) return; done.add(k); const r = loanPayment(q); if (r.ok) L.push(one(r.value)); });
    const tb = table ? '| 상환 방식 | 납입액 | 총이자 |\n|---|---|---|\n' + v0.value.rows.map(x => `| ${x.map(y => String(y).replace(/^총이자 /, '')).join(' | ')} |`).join('\n') : ''; return [L.join('\n\n'), extra.join(' '), tb].filter(Boolean).join('\n\n'); }
  function loanFinish(text, results, said) {
    const FM = root.JDJ_FACTS || req('./asst-facts.js'), J = loanJudge(text, results, said), bad = new Set(J.filter(z => z.J.length).map(z => z.l)), alts = J.filter(z => z.J.length && z.J.every(y => y.k !== 'bad')).flatMap(z => z.J.filter(y => y.k === 'alt' && y.q).map(y => y.q)), hit = x => { const s = FM.flatMoney(x); return bad.has(x) || (FM.moneyAt(s).length > 0 && LOANW.test(s)) || /[-−–]\s*\d[\d.]*\s*(?:억|만|천|원)/.test(s.replace(/\d[^\s]*\s*[-−–]\s*\d/g, '')) || (KNUM.test(s) && LOANW.test(s)); };
    let table = false; const out = []; let tb = []; const flush = () => { if (tb.length) { if (tb.some(l => FM.moneyAt(FM.flatMoney(l)).length) && tb.some(l => LOANW.test(l))) table = true; else out.push(...tb); tb = []; } };
    String(text || '').split('\n').forEach(l => { if (/^\s*\|/.test(l)) { tb.push(l); return; } flush(); const S0 = l.split(/(?<=[.!?])\s+/), K = S0.filter(x => !hit(x)); if (K.length === S0.length) out.push(l); else if (K.join(' ').replace(/^[\s\-*•\d.]+/, '').trim()) out.push(K.join(' ')); }); flush();
    const types = new Set(LTYPE.filter(([, re]) => new RegExp(re.source).test(String(text || ''))).map(z => z[0])); if (types.size > 1) table = true;
    const rest = out.join('\n').replace(/^[^\n]*[:：]\s*$(?=\n*(?:\n[^\-*|\s]|$))/gm, '').replace(/\n{3,}/g, '\n\n').trim(); return [loanBlock(results, said, alts, table), rest].filter(Boolean).join('\n\n'); }

  const DEFS = {
    loan_payment: { t: '정해진 대출 원금의 월 상환액·총이자(원리금균등·원금균등·이자만)', d: '빌리는 금액(원금)이 정해진 질문 — "4억 대출 30년이면 한 달에 얼마", "3억 빌리면 매달", 이자 총액·거치. principal(만 원)·years 필수, rate(연 %)는 말했을 때만, type eq 원리금균등·pr 원금균등·bl 이자만. 집값으로 얼마까지 빌릴 수 있나(한도)는 loan_limit.',
      args: { principal: { type: 'money', req: 1 }, years: { type: 'int', min: 1, max: 50, dec: 1, req: 1 }, rate: { type: 'int', min: 0, max: 30, dec: 2 }, type: { type: 'enum', opts: ['eq', 'pr', 'bl'] }, grace: { type: 'int', min: 0, max: 240, desc: '거치(이자만 내는) 개월' }, years_free: { type: 'enum', opts: ['y'], desc: '사용자가 기간을 말하지 않아 흔한 기간으로 넣었으면 y' } },
      run: loanPayment },
    closing_costs: { t: '집 살 때·팔 때 드는 돈(부대비용: 취득세·중개보수·인지세·국민주택채권·등기 수수료·법무사)', d: '부대비용(취득세·중개보수·인지세·채권·등기·법무사). price 필수, 사는 쪽은 own(지금 가진 집: none 없음·first 생애 첫 집·one 1채(일시적 2주택으로 계산 — 기존 집을 계속 가지면 결과 keep 값)·multi 2채 이상) 필수, code(시·군·구 코드)로 규제지역 판단, side sell 이면 팔 때. 단지 후보를 계산할 때는 area(전용㎡ — 85㎡ 초과 여부를 이 값으로)·apt(단지 이름)를 넣고, 전세 끼고 사는 경우 jeonse(승계 전세 — 후보의 jeonse_med)를 넣으면 결과 cash(매매가−전세 gap, + 취득세 cash_with_acq, + 부대비용 전체 cash_with_all)를 그대로 쓰세요. 후보 여러 곳(전부·모두·각각)을 물으면 후보마다 부르지 말고 all=y 한 번(price 는 아무 후보 값 — 화면이 최근 후보 전부를 후보 값으로 계산해 rows 로 돌려줌).',
      args: { side: { type: 'enum', opts: ['buy', 'sell'] }, price: { type: 'money', req: 1 }, own: { type: 'enum', opts: ['none', 'first', 'one', 'multi'] }, code: { type: 'code' }, gu: { type: 'str' }, metro: { type: 'enum', opts: ['y', 'n'] }, regulated: { type: 'enum', opts: ['y', 'n'] }, over85: { type: 'enum', opts: ['y', 'n'] }, area: { type: 'int', min: 1, max: 2000, dec: 1 }, jeonse: { type: 'money' }, apt: { type: 'str' }, all: { type: 'enum', opts: ['y', 'n'] }, pub: { type: 'money' }, discount: { type: 'int', min: 0, max: 30, dec: 1 }, method: { type: 'enum', opts: ['e', 'paper'] }, self: { type: 'enum', opts: ['y', 'n'] } },
      run: closingCosts },
    refi_calc: { t: '대출 갈아타기(대환) 손익 — 아끼는 이자 vs 중도상환수수료·인지세', d: '대출 갈아타기 손익. balance·cur_rate·new_rate·years(남은 년)·elapsed(받은 지 개월) 필수. type·fee_rate·horizon 선택.',
      args: { balance: { type: 'money', req: 1 }, cur_rate: { type: 'int', min: 0, max: 30, dec: 1 }, new_rate: { type: 'int', min: 0, max: 30, dec: 1 }, years: { type: 'int', min: 1, max: 50 }, elapsed: { type: 'int', min: 0, max: 600 }, type: { type: 'enum', opts: ['eq', 'pr', 'bl'] }, fee_rate: { type: 'int', min: 0, max: 5, dec: 1 }, horizon: { type: 'int', min: 1, max: 600 }, other_cost: { type: 'int', min: 0, max: 100000 } },
      run: refiCalc },
    hug_check: { t: '전세보증금반환보증(HUG) 가입 가능 여부·예상 보증료', d: 'HUG 전세보증 가입 가능·보증료. dep·type·senior(없으면 0)·pub(아파트·오피스텔은 kb 가능)·code 필수.',
      args: { dep: { type: 'money', req: 1 }, type: { type: 'enum', opts: ['apt', 'offi', 'villa', 'house', 'dandok', 'dagagu'] }, senior: { type: 'int', min: 0, max: 9999999 }, pub: { type: 'money' }, kb: { type: 'money' }, code: { type: 'code' }, metro: { type: 'enum', opts: ['y', 'n'] }, months: { type: 'int', min: 1, max: 120 }, disc: { type: 'int', min: 0, max: 1, dec: 1 } },
      run: hugCheck }
  };
  /* 깡통전세 위험 신호(메인 12/26 — 구미 진평미래타운 갭 −1,000만 원을 '돈이 남는다'처럼 보이게 둔 것): 갭 0 이하 또는 전세가율 90% 이상이면 첫머리 안내 + 전세 안전 점검 화면.
     투자 매력(돈이 남음·소액 투자)처럼 말하지 않게. 만 원 */
  const RISK_LINK = { t: '전세 안전 점검', href: 'jeonse/safety/' };
  function jeonseRisk(price, jeonse) {
    const p = +price, j = +jeonse; if (!(p > 0) || !(j > 0)) return null;
    const ratio = Math.round(j / p * 1000) / 10; if (j < p && ratio < 90) return null;
    const say = j >= p ? `전세가(${won(j)})가 매매가(${won(p)}) 이상이라(전세가율 ${ratio}%) 집값이 조금만 내려도 보증금을 돌려주기 어려울 수 있어요 — 깡통전세 위험 신호예요`
      : `전세가율이 ${ratio}%(전세 ${won(j)} · 매매 ${won(p)})로 높아 집값이 조금만 내려도 보증금을 돌려주기 어려울 수 있어요 — 깡통전세 위험 신호예요`;
    return { level: j >= p ? 'over' : 'high', ratio, say, use: '이 말을 답 첫머리에 그대로 쓰고, 갭이 작거나 마이너스인 것을 돈이 남는다·소액 투자 기회처럼 말하지 마세요. 전세 안전 점검 화면을 함께 안내하세요', link: RISK_LINK };
  }
  const API = { DEFS, loanPayment, loanArgs, loanWrong, loanRoles, loanFinish, closingCosts, refiCalc, hugCheck, jeonseRisk, RISK_LINK };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_XCOST = API;
})(typeof window !== 'undefined' ? window : globalThis);
