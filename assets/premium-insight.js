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

  // 같은 동·면적대의 최근 3개월 중 마지막 거래월을 본문과 같은 방식으로 환산
  function comparison(units, u, months, counts, py) {
    const list = [];
    for (const a of units) {
      if (a[0] !== u[0] || a[1] !== u[1] || a[3] !== u[3] || !(a[4] > 0)) continue;
      const c = counts(a[7]), s = a[6];
      if (!s || s.length !== months.length || c.length !== s.length) continue;
      const prices = [];
      for (let i = Math.max(0, s.length - 12); i < s.length; i++) {
        if (c[i] > 0 && s[i] > 0) prices.push({ i, p: Math.round(s[i] * a[4] / py / 100) * 100, n: c[i] });
      }
      const last = prices[prices.length - 1];
      if (!last || last.i < s.length - 3) continue;
      list.push({ name:a[2], own:a === u, month:months[last.i], price:last.p, n:last.n, prices });
    }
    const own = list.find(v => v.own);
    if (!own) return [];
    return [own, ...list.filter(v => !v.own).sort((a,b) => Math.abs(a.price-own.price) - Math.abs(b.price-own.price)).slice(0,3)];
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
      const p = a[0].prices.map(v => v.p);
      if (p.length >= 3) html += part('최근 12개월 가격대', `거래가 있었던 ${p.length}개월의 월별 중간값은 <b>${fmt(Math.min(...p))} ~ ${fmt(Math.max(...p))}</b>이에요. 최근 거래월은 ${fmt(a[0].price)}이에요. 층·향·수리 상태에 따라 개별 거래가는 달라져요.`);
      if (a.length > 1) html += part(esc(x.dong + ' · ' + x.band) + ' 가격 비교',
        bars(a.map(v => [v.name + ' · ' + v.month.slice(0,4) + '.' + v.month.slice(4) + ' · ' + v.n + '건', v.price, v.own]), fmt, esc) +
        '<small>최근 3개월 중 마지막 거래월의 평당가 중간값을 각 전용면적으로 환산했어요. 같은 동·면적대에서 가격 차이가 작은 순으로 최대 3곳을 골랐어요. 거래가 적으면 한 건의 영향이 커요.</small>');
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
      out += '<p><b>갈아타기</b> · ' + esc(a[1].name) + '의 최근 거래월 기준 가격은 이 단지와 ' + (diff ? fmt(Math.abs(diff)) + (diff>0?' 더 높아요.':' 더 낮아요.') : '같아요.') + ' 기존 대출 상환액과 매매 비용은 별도예요.</p>';
    }
    return out + '<p><b>보유 · 매도</b> · 집값이 10% 낮아지면 지금 추정 시세보다 ' + fmt(x.P/10) + ' 낮은 ' + fmt(x.P*0.9) + '이에요. 아래 팔 가격에 넣으면 기간별 손익을 비교할 수 있어요.</p><small>변화 폭은 부담을 가늠하기 위한 가정이에요. 실제 변동을 예측한 값이 아니에요.</small></div>';
  }

  function result(o, R, m, sellFee, etc, fmt) {
    if (!R.one || !o.std || o.buy !== o.price || !['none','first'].includes(m.c.own) || !o.buy) return '<p>비용 반영 손익은 무주택·생애최초로 지금 시세에 매수해 1주택을 보유하는 경우에 공시가격을 입력하면 표시돼요.</p>';
    let balance = m.l.L, interest = 0, month = 0;
    const rows = R.rows.map(r => {
      while (month < Math.min(r.h, m.c.term)*12) {
        const charge = balance * m.c.rate / 1200;
        interest += charge;
        balance = Math.max(0, balance + charge - m.mon);
        month++;
      }
      const net = o.sale - o.buy - m.cd.total - sellFee - etc - interest - r.total / 10000;
      return `<tr><td>${r.h}년</td><td>${fmt(interest)}</td><td><b>${net < 0 ? '−' : ''}${fmt(Math.abs(net))}</b><br>${(100*net/o.buy).toFixed(1)}%</td></tr>`;
    });
    return '<h3>매도 후 손익 · 매입가 대비 누적 수익률</h3><div class="tblwrap"><table class="pr-tbl"><thead><tr><th>보유</th><th>누적 이자</th><th>손익 · 수익률</th></tr></thead><tbody>' + rows.join('') +
      '</tbody></table></div><small>매매 차액에서 취득세 등과 매수 중개보수 합계 ' + fmt(m.cd.total) + ', 매도 중개보수 상한 ' + fmt(sellFee) + ', 기타 비용 ' + fmt(etc) + ', 위 표 세금과 누적 이자를 뺐어요. 금리는 일정하다고 봤어요. 원금 상환은 비용에서 제외했고 임대 수입·수리비·중도상환수수료·물가 변화는 반영하지 않았어요.</small>';
  }
  const api = { supply, comparison, local, risk, result };
  if (typeof module !== 'undefined') module.exports = api;
  else root.JDJ_INSIGHT = api;
})(typeof window !== 'undefined' ? window : {});
