/* 집예보 통계 검색. 고른 항목과 지역 코드만 기존 비서 도구에 전달한다.
   자유 입력은 기기 안의 메뉴 검색에만 쓰며 URL, AI, 기록으로 보내지 않는다. */
(function (root) {
  'use strict';
  const indicators = [
    ['vac', '빈집 비율', '공가 미거주 주택 빈집률'],
    ['jacc', '전세보증 사고', '전세금 반환보증 사고율 금액 건수'],
    ['bp', '민간아파트 평균 분양가', '청약 평당 시도'],
    ['hh', '1·2인 세대 비중', '1인 2인 1인가구 가구 구성 소형'],
    ['age', '30년 넘은 노후주택', '노후도 구축 노후 주택'],
    ['com', '출퇴근·통학 지역', '통근 직주근접'],
    ['cci', '건설공사비지수', '건축비 건설비 공사비'],
    ['kicox', '산업단지 수', '산단 공장 국가산업단지']
  ];
  const clean = s => String(s || '').toLowerCase().replace(/[\s·,./-]/g, '');
  const level = k => ['cci', 'kicox'].includes(k) ? '전국' : k === 'bp' ? '시·도' : '시·군·구';
  function find(S, text) {
    const words = String(text || '').trim().split(/\s+/).map(clean).filter(Boolean);
    const list = indicators.map(([k, title, tags]) => ({ k, title, tags, group: level(k), type: 'stat' }));
    for (const [k, t] of S.TYPES) list.push({ k, title: t + ' 거래량', group: '계약 건수', type: 'volume',
      tags: ({ house: '단독주택', land: '땅', villa: '연립', building: '빌딩', house_rent: '전세 월세' })[k] });
    for (const [, items] of S.TOPICS) for (const [title, k] of items) {
      // 기존 지도는 이 항목을 고르면 아파트 가격이 열리므로 구성 통계는 위 전용 항목을 쓴다.
      if (k !== 'regionlife') list.push({ k, title, group: '관련 화면', type: 'link', tags: k === 'jeonse/' ? '아파트 오피스텔 빌라 다세대 전세 월세' : '' });
    }
    return list.filter(i => words.every(w => clean([i.title, i.group, i.tags].join(' ')).includes(w)));
  }
  function query(k, code) {
    if (!indicators.some(i => i[0] === k)) return null;
    if (level(k) === '전국') return { tool: 'public_stats', args: { topic: k } };
    return /^\d{5}$/.test(code) ? { tool: 'region_stats', args: { topic: k, code } } : null;
  }
  function result(r) {
    if (!r || !r.ok || !r.value) return null;
    const v = r.value, rows = [];
    for (const n of v.nums || []) if (n && n.k && n.v != null) rows.push([n.k, n.v, n.s || '']);
    for (const row of v.rows || []) if (Array.isArray(row) && row[0] && row[1] != null) rows.push(row.slice(0, 2));
    if (!rows.length) return null;
    return { rows, asOf: r.asOf || '', sources: (r.src || []).map(s => s.t).filter(Boolean),
      notes: (r.assume || []).filter(Boolean), head: v.head || '' };
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { find, query, result }; return; }
  const S = root.JDJ_STATS, T = root.JDJ_ATOOLS;
  if (!S || !T) return;
  const d = root.document, id = key => d.getElementById(key);
  const input = id('statFind'), matches = id('statMatches'), area = id('district'), province = id('sido'), out = id('statData');
  const create = (tag, t) => { const e = d.createElement(tag); e.textContent = t; return e; };
  let request = 0, pending = null;
  function clear() { ++request; out.replaceChildren(); out.hidden = true; pending = null; }
  function options() {
    clear();
    matches.replaceChildren();
    const items = find(S, input.value);
    if (!items.length) matches.append(create('p', '일치하는 통계가 없어요. 항목 이름으로 다시 찾아보세요.'));
    for (const i of items) {
      const b = create(i.type === 'link' ? 'a' : 'button', i.title);
      b.append(create('span', i.group));
      if (i.type === 'link') b.href = S.topicHref(i.k, area.value);
      else {
        b.type = 'button';
        b.onclick = () => {
          clear(); matches.hidden = true; input.value = i.title;
          if (i.type === 'stat') { load(i); return; }
          const btn = id('types').querySelector('[data-kind="' + i.k + '"]');
          if (!btn) return;
          btn.click();
          if (area.value) { id('filters').requestSubmit(); id('status').scrollIntoView({ block: 'center' }); }
          else (province.value ? area : province).focus();
        };
      }
      matches.append(b);
    }
    matches.hidden = false;
  }
  async function load(i) {
    const token = ++request, code = area.value, call = query(i.k, code);
    pending = i; out.hidden = false;
    if (!call) {
      out.replaceChildren(create('p', '아래에서 시·도와 시·군·구를 고르면 ' + i.title + ' 통계를 보여 드려요.'));
      (province.value ? area : province).focus(); return;
    }
    const district = area.selectedOptions[0]?.textContent || '';
    const where = i.group === '전국' ? '전국' : i.group === '시·도' ? province.value : province.value + ' ' + district;
    out.replaceChildren(create('h3', where + ' · ' + i.title), create('p', '통계 확인 중…'));
    let r;
    try { r = await T.run(call, { ix: { sgg: { [code]: { name: district } } } }); } catch (_) { r = null; }
    if (token !== request) return;
    out.lastChild.remove();
    const v = result(r);
    if (!v) {
      out.append(create('p', r && r.why === 'none' ? '이 지역의 해당 통계가 집예보 자료에 없어요.' : '자료를 확인하지 못했어요. 잠시 뒤 다시 선택해 주세요.'));
      return;
    }
    const dl = create('dl', '');
    for (const [k, value, note] of v.rows) {
      const dd = create('dd', value);
      if (note) dd.append(create('small', note));
      dl.append(create('dt', k), dd);
    }
    out.append(dl);
    if (v.asOf) out.append(create('p', i.k === 'cci' ? '자료 수집일 ' + v.asOf : v.asOf));
    if (v.sources.length) out.append(create('p', '출처 · ' + v.sources.join(' · ')));
    for (const note of v.notes) out.append(create('p', note));
    if (d.activeElement === area) out.scrollIntoView({ block: 'nearest' });
  }
  id('topics').addEventListener('click', e => {
    const a = e.target.closest('a');
    if (!a || a.textContent !== '지역 가구·주택 구성') return;
    e.preventDefault();
    input.value = '세대';
    options();
    input.focus();
  });
  input.addEventListener('input', () => { if (input.value.trim()) options(); else { clear(); matches.hidden = true; } });
  input.addEventListener('keydown', e => {
    if (e.isComposing) return;
    if (e.key === 'Escape') matches.hidden = true;
    if (e.key === 'Enter') { e.preventDefault(); options(); const b = matches.querySelector('button,a'); if (b) b.focus(); }
  });
  id('allStats').onclick = () => {
    const close = !matches.hidden && !input.value;
    input.value = ''; if (close) matches.hidden = true; else options();
  };
  function changed() {
    if (!matches.hidden) options();
    else if (pending && pending.group !== '전국') load(pending);
  }
  province.addEventListener('change', changed); area.addEventListener('change', changed);
  id('types').addEventListener('click', () => { clear(); matches.hidden = true; input.value = ''; });
})(typeof window !== 'undefined' ? window : globalThis);
