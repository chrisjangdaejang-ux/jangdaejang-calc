/* 단지 소식 설정은 이 기기에만 둔다. 매물·주소·금액·대화·사용자 식별자는 저장하지 않는다. */
(function (root) {
  'use strict';
  const KEY = 'jdj_asst_morning_stop';
  const norm = v => String(v || '').normalize('NFC').replace(/\s+/g, '');
  const place = d => ({ code: String(d.code || ''), dong: norm(d.dong).slice(0, 30), apt: norm(d.apt).slice(0, 60) });
  const valid = d => d && /^\d{5}$/.test(String(d.code)) && typeof d.apt === 'string' && norm(d.apt);
  const key = d => JSON.stringify(Object.values(place(d)));
  // 단지의 모든 면적을 함께 중단한다. 동이 빠진 옛 기록으로 중단을 우회하지 않는다.
  function same(x, y) {
    const a = place(x), b = place(y);
    return a.code === b.code && a.apt === b.apt && (!a.dong || !b.dong || a.dong === b.dong);
  }
  function read(st) {
    try {
      const rows = JSON.parse(st.get(KEY) || '[]');
      return Array.isArray(rows) ? rows.filter(valid).map(place) : [];
    } catch (_) { return []; }
  }
  function change(st, d, stop) {
    if (!valid(d)) return false;
    const rows = read(st).filter(x => key(x) !== key(d));
    if (stop) rows.push(place(d));
    return st.set(KEY, rows.length ? JSON.stringify(rows) : null);
  }
  function select({ stopped, homes, watch, all, recent, today }) {
    const allow = d => valid(d) && !stopped.some(x => same(x, d));
    const own = homes.filter(allow).map(d => Object.assign({}, d, { own: 1 }));
    const chosen = watch.filter(allow);
    const direct = own.concat(chosen);
    const end = Date.parse(today + 'T00:00:00+09:00') + 864e5;
    const ephemeral = recent.filter(d => allow(d) && +d.at >= end - 7 * 864e5 && +d.at < end &&
      !homes.concat(all).some(x => same(d, x))).sort((a, b) => b.at - a.at);
    const seen = new Set(), bands = new Set(), rows = [];
    for (const d of direct.concat(ephemeral)) {
      const id = key(d), k = id + '|' + norm(d.band);
      if (seen.has(k)) continue;
      seen.add(k);
      if (d.band) bands.add(id);
      rows.push(d);
    }
    return { own, chosen, direct, list: rows.filter(d => d.band || !bands.has(key(d))).slice(0, 5) };
  }
  // 1개 단지에 여러 면적이 있어도 단추는 한 번만 표시한다.
  function week(card, list, esc) {
    const groups = new Map();
    list.forEach((d, i) => {
      const line = card.list[i];
      if (!line) return;
      const id = key(d);
      if (!groups.has(id)) groups.set(id, { d, lines: [] });
      groups.get(id).lines.push(line);
    });
    const active = [], quiet = [];
    for (const { d, lines } of groups.values()) {
      const label = [d.dong, d.apt].filter(Boolean).join(' ');
      const row = '<li><div class="mi-line"><span>' + lines.map(esc).join('<br>') + '</span>' +
        '<button type="button" class="mi-btn" data-mi-stop="' + esc(key(d)) + '" aria-label="' +
        esc(label) + ' 소식 그만 받기">소식 그만 받기</button></div></li>';
      (lines.every(t => /이번 주 새 거래 없음$/.test(t)) ? quiet : active).push(row);
    }
    if (quiet.length < 2) return active.concat(quiet).join('');
    return active.join('') + '<li><details class="mi-quiet"><summary>새 거래가 확인되지 않은 단지 ' +
      quiet.length + '곳</summary><ul>' + quiet.join('') + '</ul></details></li>';
  }
  const api = { KEY, key, same, read, change, select, week };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.JDJ_MORNING = api;
})(typeof window === 'undefined' ? globalThis : window);
