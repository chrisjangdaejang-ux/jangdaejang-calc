/* 단지 리포트 — 공개된 월별 실거래·청약홈과 기존 계산기 결과만 사용 */
(function (root) {
  'use strict';
  const num = v => Math.round(v).toLocaleString('ko-KR');
  function supply(d, code, to) {
    if (!d || d.dataTo !== to || !/^\d{4}(0[1-9]|1[012])$/.test(to)) return null;
    const a = d.gu && d.gu[code] && d.gu[code].sup;
    if (!Array.isArray(a) || a.length < 2 || ![a[0], a[1]].every(n => Number.isSafeInteger(n) && n >= 0)) return null;
    const month = k => {
      const m = +to.slice(4) - 1 + k;
      return (+to.slice(0, 4) + Math.floor(m / 12)) + '.' + String(m % 12 + 1).padStart(2, '0');
    };
    return [0, 12].map((k, i) => [month(k+1) + ' ~ ' + month(k+12), a[i]]);
  }

  // 시세 화면과 같은 월별 실거래 함수 사용. 3개월 이동 중간값을 단월 값으로 쓰지 않는다.
  function comparison(units, u, months, mine) {
    const list = [];
    for (const a of units) {
      if (a[0] !== u[0] || a[1] !== u[1] || a[3] !== u[3] || !(a[4] > 0) || !Array.isArray(a[10])) continue;
      const deals = mine.monthDeals(a, months);
      const prices = deals.filter(v => months.slice(-12).includes(v.at) && v.price > 0 && v.real);
      const last = prices[0];
      if (!last || !months.slice(-3).includes(last.at) || last !== deals[0]) continue;
      list.push({name:a[2], own:a === u, month:last.at, price:last.price, n:last.n, prices});
    }
    const own = list.find(v => v.own);
    if (!own) return [];
    return [own, ...list.filter(v => !v.own).sort((a,b) => Math.abs(a.price-own.price) - Math.abs(b.price-own.price)).slice(0,3)];
  }

  function market(data, u, months, mine) {
    const empty = {peers:[], recent:[]};
    if (!data || !data.price || !mine) return empty;
    const matches = data.units.filter(a => a[0] === u[0] && a[1] === u[1] && a[2] === u[2] && a[3] === u[3] && a[8] === u[8]);
    if (matches.length !== 1 || matches[0][7] !== u[7]) return empty;
    const unit = matches[0], period = months.slice(-3);
    const recent = mine.trades(unit).filter(t => period.includes(String(t.ymd).slice(0,6)) &&
      Number.isFinite(t.amt) && t.amt > 0 && Math.abs(t.area - u[4]) <= 0.5);
    const prices = recent.filter(t => t.type === '중개').map(t => t.amt);
    const expected = mine.counts(unit[7]).slice(-3).reduce((a,b) => a+b, 0);
    const median = prices.length && prices.length === expected ? mine.median(prices) : null;
    return {peers:comparison(data.units, unit, months, mine), recent, median, samples:prices.length};
  }

  function offerHtml(x, esc, fmt) {
    const list = x.recent.map(t => `<tr><td>${esc(t.date)}<br><small>${esc(t.type || '유형 미확인')}</small></td><td>${esc(t.area)}㎡ · ${t.floor == null ? '층 미상' : esc(t.floor)+'층'}</td><td>${fmt(t.amt)}</td></tr>`).join('');
    return `<h3 style="margin-top:18px">검토 중인 가격으로 계산해 보세요</h3>
      <div data-offer class="px-in noprint" style="grid-template-columns:1fr 1fr"></div>
      <div data-gap></div>
      ${list ? `<details class="jp-check"><summary>최근 3개월 계약 ${x.recent.length}건 · 층과 거래 유형 보기</summary>
      <div class="tblwrap"><table class="pr-tbl"><thead><tr><th>계약일</th><th>전용면적 · 층</th><th>계약금액</th></tr></thead><tbody>${list}</tbody></table></div>
      <small>국토교통부 실거래 자료 · 같은 단지와 면적대에서 대표 전용면적과 차이가 0.5㎡ 이내인 거래예요. 직거래는 중개거래 중간값에서 제외해요.</small></details>` : ''}`;
  }

  function gap(x, buy, fmt) {
    if (!x.median) return '최근 3개월 중개거래 중간값을 확인할 자료가 부족해요. 매물가로 자금 부담을 계산해 보세요.';
    const diff = buy - x.median;
    return '최근 3개월 중개거래 ' + x.samples + '건의 중간값은 ' + fmt(x.median) + '이에요. ' +
      (diff ? '입력한 매수가가 ' + fmt(Math.abs(diff)) + ' (' + (100*Math.abs(diff)/x.median).toFixed(1) + '%) ' + (diff > 0 ? '높아요.' : '낮아요.') : '입력한 매수가와 같아요.') +
      ' 층과 향, 수리 상태를 함께 비교하세요.';
  }

  function bars(rows, unit, esc) {
    const max = Math.max(1, ...rows.map(r => r[1]));
    return rows.map(([name, v, primary]) => `<div style="margin:10px 0;break-inside:avoid">
      <div style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap"><span>${esc(name)}</span><b>${unit(v)}</b></div>
      <div aria-hidden="true" style="background:#ebeff6;border-radius:6px;overflow:hidden;margin-top:4px"><div style="width:${100*v/max}%;border-top:9px solid ${primary ? '#4338ca' : '#0f847c'}"></div></div></div>`).join('');
  }

  function local(x, g, notes, esc, fmt) {
    const part = (title, html) => '<div class="pr-sec"><h3>' + title + '</h3>' + html + '</div>';
    const a = x.peers, s = x.plan;
    let html = '';
    if (a.length) {
      const p = a[0].prices.map(v => v.price);
      if (p.length >= 3) html += part('최근 12개월 가격대', `거래 금액을 확인한 ${p.length}개월의 월별 중간값은 <b>${fmt(Math.min(...p))} ~ ${fmt(Math.max(...p))}</b>이에요. 최근 거래월은 ${fmt(a[0].price)}이에요. 층·향·수리 상태에 따라 개별 거래가는 달라져요.`);
      if (a.length > 1) html += part(esc(x.dong + ' · ' + x.band) + ' 가격 비교',
        bars(a.map(v => [v.name + ' · ' + v.month.slice(0,4) + '.' + v.month.slice(4) + ' · ' + v.n + '건', v.price, v.own]), fmt, esc) +
        '<small>최근 3개월 중 각 단지의 마지막 거래월 실제 계약금액 중간값이에요. 직거래는 제외했어요. 같은 동·면적대에서 가격 차이가 작은 순으로 최대 3곳을 골랐어요. 거래가 적으면 한 건의 영향이 커요.</small>');
    }
    const place = esc(g.name || '이 지역');
    html += part(place + ' · 앞으로 2년 입주 예정', s ?
      `<b>청약홈 모집공고 기준 총 ${num(s[0][1]+s[1][1])}세대</b>` + bars(s, v => num(v)+'세대', esc) +
      '<small>시·군·구 전체 합계예요. 조합원 등 공고에 빠진 물량이 있고 일정도 바뀔 수 있어요. 0세대는 공고에서 확인된 물량이 없다는 뜻이에요. 전세 만기와 입주가 겹치면 주변 전세 매물과 보증금을 함께 확인하세요.</small>'
      : '같은 기준월의 청약홈 모집공고에서 입주 세대 수를 확인하지 못했어요.');
    const n = notes && notes.notes[x.code];
    if (n && n.t && n.t.length) {
      const links = notes.sources.filter(r => r[3] && r[3].includes(x.code) && /^https:\/\//.test(r[2])).map(r => `<li><a target="_blank" rel="noreferrer" href="${esc(r[2])}">${esc(r[0] + ' · ' + r[1])}</a></li>`);
      html += part(place + ' 교통 여건', esc(n.t.join(' · ')) + '<p>' + esc(notes.asOf) + ' 지역 자료예요. 예정 사업은 일정이 달라질 수 있어요. 단지에서 역까지 이동 시간과 환승 횟수를 따로 확인하세요.</p>' + (links.length ? '<details><summary>지역별 발표 자료</summary><ul>'+links.join('')+'</ul></details>' : ''));
    }
    return html;
  }

  function risk(x, m, monthly, esc, fmt) {
    const a = x.peers, loan = m.l.L, c = m.c, deposit = x.P * (x.f || {}).jr;
    const rate = +c.rate;
    let out = '<div class="pr-sec"><h3>내 조건에서 확인할 부담</h3>';
    if (loan > 0) out += '<b>실거주 · 같은 대출액으로 금리만 달라지면</b>' +
      bars([0,1,2].map(k => [(rate+k).toFixed(2)+'%', monthly(loan, rate+k, c.term), !k]), v => '월 '+fmt(v), esc) +
      '<small>원리금균등 ' + c.term + '년 기준이에요. 한도는 다시 산정하지 않았어요.</small>';
    if (deposit > 0 && Number.isFinite(deposit)) out += '<p><b>임대 · 보증금 반환 준비</b></p>전세가율로 추정한 보증금 ' + fmt(deposit) +
      '에서 다음 계약의 보증금이 낮아지면 아래 차액을 따로 마련해야 해요.' +
      bars([5,10,15].map(k => [k+'% 하락', deposit*k/100]), fmt, esc);
    if (a.length > 1) {
      const diff = a[1].price - a[0].price;
      out += '<p><b>갈아타기</b> · ' + esc(a[1].name) + '의 최근 거래월 기준 가격은 ' + (diff ? '이 단지보다 '+fmt(Math.abs(diff)) + (diff>0?' 높아요.':' 낮아요.') : '이 단지와 같아요.') + ' 기존 대출 상환액과 매매 비용은 별도예요.</p>';
    }
    return out + '<p><b>보유 · 매도</b> · 집값이 10% 낮아지면 지금 추정 시세보다 ' + fmt(x.P/10) + ' 낮은 ' + fmt(x.P*0.9) + '이에요. 위의 팔 가격에 넣으면 기간별 손익을 비교할 수 있어요.</p><small>변화 폭은 부담을 가늠하기 위한 가정이에요. 실제 변동을 예측한 값이 아니에요.</small></div>';
  }

  // 중개보수 요율이 바뀌면 순손익이 일시적으로 줄 수 있어 요율 구간별로 탐색.
  // 매도가 100만원 단위. 회수액은 가격 전망이 아니며 탐색 한도 밖은 표시하지 않는다.
  function recovery(buy, fixed, taxAt, loan) {
    const net = p => p - buy - fixed - loan.brokerSale(p).broker - taxAt(p).total / 10000;
    const cap = Math.ceil((buy + fixed) * 4 / 100);
    if (!Number.isSafeInteger(cap) || !Number.isFinite(buy) || buy <= 0) return null;
    let lo = Math.ceil((buy + fixed) / 100);
    for (const [limit] of loan.FEE_SALE) {
      let hi = Math.min(cap, Math.ceil(limit / 100) - 1);
      if (hi < lo) continue;
      if (net(hi * 100) < 0) { lo = hi + 1; continue; }
      while (lo < hi) {
        const mid = lo + Math.floor((hi - lo) / 2);
        if (net(mid * 100) >= 0) hi = mid;
        else lo = mid + 1;
      }
      const price = lo * 100;
      return net(price) >= 0 && net(price - 100) < 0 ? price : null;
    }
    return null;
  }

  function result(o, R, m, sellFee, etc, fmt, loan, panel, x) {
    if (panel) {
      panel.replaceChildren();
      panel.parentElement.querySelector('[data-gap]').textContent = gap(x, o.buy, fmt);
    }
    if (!R.one || !o.std || !['none','first'].includes(m.c.own) || !o.buy) return '<p>비용 반영 손익은 무주택·생애최초로 매수해 1주택을 보유하는 경우에 공시가격을 입력하면 표시돼요.</p>';
    let balance = m.l.L, interest = 0, month = 0;
    const points = [];
    const rows = R.rows.map(r => {
      while (month < Math.min(r.h, m.c.term)*12) {
        const charge = balance * m.c.rate / 1200;
        interest += charge;
        balance = Math.max(0, balance + charge - m.mon);
        month++;
      }
      const net = o.sale - o.buy - m.cd.total - sellFee - etc - interest - r.total / 10000;
      if (loan && r.taxAt && r.holdSum != null) {
        const fixed = m.cd.total + etc + interest + r.holdSum / 10000;
        const price = recovery(o.buy, fixed, r.taxAt, loan);
        if (price) points.push({ h: r.h, price, net, interest, hold: r.holdSum / 10000, fee: loan.brokerSale(price).broker, tax: r.taxAt(price).total / 10000 });
      }
      return `<tr><td>${r.h}년</td><td>${fmt(interest)}</td><td><b>${net < 0 ? '−' : ''}${fmt(Math.abs(net))}</b><br>${(100*net/o.buy).toFixed(1)}%</td></tr>`;
    });
    if (panel && points.length) {
      const last = x.peers[0];
      const caution = last && last.n === 1 ? '최근 거래월에 한 건만 거래됐어요. 계약 전 같은 면적의 비슷한 층·향 거래를 더 확인하세요.' : '';
      panel.innerHTML = `<section style="margin-top:18px;padding:16px;border:1px solid #cbd5ee;border-radius:14px;background:#f6f8ff">
        <h3>얼마에 팔아야 비용까지 회수할까요?</h3>
        <p>${fmt(o.buy)}에 사면 처음에 <b>현금 ${fmt(m.need)}</b>이 필요해요. 대출 ${fmt(m.l.L)} 기준 월 원리금은 <b>${fmt(m.mon)}</b>이에요. ${m.left < 0 ? '보유 현금보다 '+fmt(-m.left)+' 부족해요.' : '매수 후 현금 '+fmt(m.left)+'이 남아요.'}</p>
        <label>보유 기간 <select style="font-size:16px;padding:7px 12px;border-radius:8px">${points.map(v => `<option value="${v.h}" ${v.h === (x.holdYears || 2) ? 'selected' : ''}>${v.h}년</option>`).join('')}</select></label>
        <div aria-live="polite"></div>
        <small>비용 회수 기준은 예상 시세와 달라요. ${caution}</small>
        <details class="jp-check"><summary>어떤 비용을 넣었나요?</summary>
        <p data-split></p>
        <small>보유 기간이 지난 다음 날 매도하는 1주택 기준이에요. 100만원 단위로 매도가를 높여 손실이 사라지는 첫 금액을 찾았어요. 중개보수는 상한, 금리·공시가격은 고정, 양도세 필요경비는 0원으로 가정해 실제보다 비용이 커질 수 있어요. 거주 편익·임대수입·추가 수리비는 제외해요.</small></details></section>`;
      const select = panel.querySelector('select');
      const update = () => {
        const v = points[select.selectedIndex];
        x.holdYears = v.h;
        const gap = v.price - o.buy;
        const other = points.find(p => p.h === (v.h === 1 ? 2 : 1));
        const explain = v.h <= 2 && other && (v.h === 1 ? v : other).price > (v.h === 2 ? v : other).price &&
          (v.h === 1 ? v : other).tax > (v.h === 2 ? v : other).tax
          ? '<p>이 조건에서는 1년 뒤 팔 때 단기 양도세 부담이 커서 2년 뒤보다 비용 회수에 필요한 매도가가 더 높아요. 양도세 계산에서 필요경비는 0원으로 가정했어요.</p>' : '';
        const outcome = Math.round(Math.abs(v.net)) ? fmt(Math.abs(v.net)) + (v.net < 0 ? ' 손실' : ' 이익') : '손익 약 0원';
        panel.querySelector('[aria-live]').innerHTML = `<p><strong style="font-size:1.35em;color:#3730a3">${fmt(v.price)}</strong> · 매입가보다 ${fmt(gap)} 높아요 (+${(100*gap/o.buy).toFixed(1)}%).</p>
          <div style="display:flex;height:12px;border-radius:8px;overflow:hidden" aria-hidden="true"><div style="width:${100*o.buy/v.price}%;background:#4338ca"></div><div style="flex:1;background:#0f847c"></div></div>
          <p><b style="color:#3730a3">매입가 ${fmt(o.buy)}</b> ＋ <b style="color:#09665f">회수할 비용 약 ${fmt(gap)}</b></p>
          <p>${v.h}년 뒤 ${fmt(o.sale)}에 팔면 <b>${outcome}</b>입니다.</p>${explain}`;
        panel.querySelector('[data-split]').textContent = `회수 기준 가격으로 팔 때 취득세 등과 매수 중개보수 ${fmt(m.cd.total)}, 대출이자 ${fmt(v.interest)}, 보유세 ${fmt(v.hold)}, 양도세 ${fmt(v.tax)}, 매도 중개보수 ${fmt(v.fee)}, 기타 비용 ${fmt(etc)}을 반영했어요.`;
      };
      select.onchange = update;
      update();
    }
    return '<h3>매도 후 손익 · 매입가 대비 누적 수익률</h3><div class="tblwrap"><table class="pr-tbl"><thead><tr><th>보유</th><th>누적 이자</th><th>손익 · 수익률</th></tr></thead><tbody>' + rows.join('') +
      '</tbody></table></div><small>매매 차액에서 취득세 등과 매수 중개보수 합계 ' + fmt(m.cd.total) + ', 매도 중개보수 상한 ' + fmt(sellFee) + ', 기타 비용 ' + fmt(etc) + ', 위 표 세금과 누적 이자를 뺐어요. 금리는 일정하다고 봤어요. 원금 상환은 비용에서 제외했고 임대 수입·수리비·중도상환수수료·물가 변화는 반영하지 않았어요.</small>';
  }
  const api = { market, offerHtml, gap, recovery, supply, comparison, local, risk, result };
  if (typeof module !== 'undefined') module.exports = api;
  else root.JDJ_INSIGHT = api;
})(typeof window !== 'undefined' ? window : {});
