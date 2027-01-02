/* Contract import candidates: pure, device-local, no storage/network.
 * Nothing is applied until the user explicitly confirms each candidate.
 * Currency output: integer won; date output: YYYY-MM-DD.
 */
(function (root) {
  'use strict';
  const LABELS = {
    sale: { price: '매매대금|매매가액', down: '계약금', middle: '중도금', balance: '잔금' },
    lease: { deposit: '임대차보증금|보증금', rent: '월차임|월세|차임', down: '계약금', balance: '잔금' }
  };
  const DATES = { signed: '계약체결일|계약일자|계약일', start: '임대차시작일|계약시작일|임대차개시일', moveIn: '입주일', end: '임대차만료일|계약만료일|계약종료일|임대차종료일|만기일', closing: '잔금지급일|잔금일' };
  const norm = v => String(v == null ? '' : v).normalize('NFKC').trim();
  function kind(pages) {
    const titles = pages.flatMap(p => norm(p.text).split(/\r?\n/).slice(0, 8).map(x => x.replace(/\s/g, '')));
    const sale = titles.some(x => /^(?:부동산|아파트|주택|상가|토지|건물|공장)?매매(?:표준)?계약서$/.test(x));
    const shop = titles.some(x => /^(?:상가건물|상가|상업용건물)(?:임대차|임대)(?:표준)?계약서$/.test(x));
    const home = titles.some(x => /^(?:아파트|주택|부동산주택)(?:전세|월세|임대차)(?:표준)?계약서$/.test(x));
    const generic = titles.some(x => /^(?:부동산)?(?:전세|월세|임대차)(?:표준)?계약서$/.test(x));
    if (+sale + +shop + +home + +generic !== 1) return 'unknown';
    return sale ? 'sale' : shop ? 'shop' : home ? 'home' : 'lease-unknown';
  }
  // Strict decimal notation: never guess the unit or repair OCR substitutions.
  const num = '(?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)';
  const digits = s => Number(s.replace(/,/g, ''));
  function money(input) {
    // Adjacent table cells must not turn into one larger amount.
    if (/\d\s+\d/.test(norm(input))) return null;
    let s = norm(input).replace(/^금\s*/, '').replace(/\s+/g, '').replace(/원정$/, '원');
    const patterns = [
      { re: new RegExp('^(' + num + ')억(?:(' + num + ')만)?원?$'), value: m => digits(m[1]) * 1e8 + (m[2] ? digits(m[2]) * 1e4 : 0), valid: m => !m[2] || digits(m[2]) < 10000 },
      { re: new RegExp('^(' + num + ')만원$'), value: m => digits(m[1]) * 1e4 },
      { re: new RegExp('^(' + num + ')원$'), value: m => digits(m[1]) }
    ];
    for (const {re,value,valid} of patterns) {
      const m = s.match(re); if (!m || (valid && !valid(m))) continue;
      const v = value(m); if (Number.isSafeInteger(v) && v >= 0) return v;
    }
    return null;
  }
  function date(input) {
    const s = norm(input);
    const m = s.match(/^(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일$/) ||
      s.match(/^(\d{4})([-./])(\d{1,2})\2(\d{1,2})\.?$/);
    if (!m) return null;
    const y = +m[1], mo = +(m.length === 5 ? m[3] : m[2]), d = +(m.length === 5 ? m[4] : m[3]);
    if (y < 1900 || y > 2199 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    const obj = new Date(Date.UTC(y, mo - 1, d));
    if (obj.getUTCFullYear() !== y || obj.getUTCMonth() + 1 !== mo || obj.getUTCDate() !== d) return null;
    return obj.toISOString().slice(0, 10);
  }
  function read(pages) {
    const list = Array.isArray(pages) ? pages.filter(p => p && typeof p.text === 'string') : [];
    const type = kind(list);
    if (type === 'unknown') return { type, fields: {}, needsReview: true };
    const labels = Object.assign({}, LABELS[type === 'sale' ? 'sale' : 'lease'], DATES);
    if (type === 'sale') { delete labels.start; delete labels.end; }
    const ordered = Object.entries(labels).flatMap(([k, alternatives]) => alternatives.split('|').map(label=>[k,label])).sort((a,b)=>b[1].length-a[1].length);
    const hits = Object.fromEntries(Object.keys(labels).map(k => [k, []]));
    list.forEach((p, i) => {
      const sheet = i + 1;
      for (const line of norm(p.text).split(/\r?\n/)) {
        // Require two explicit dates. Never infer the end date from a duration.
        const range = type !== 'sale' && line.trim().match(/^(?:임대차|임대|계약)\s*기간\s*:?\s*(.*)$/);
        if (range) {
          const pair = range[1].match(/^(.+?)\s*(?:~|∼|–|부터)\s*(.+?)(?:\s*까지)?$/);
          const from = pair && date(pair[1]), to = pair && date(pair[2]);
          const ok = from && to && from <= to;
          hits.start.push({ value: ok ? from : null, page: sheet, weak: !!p.weak });
          hits.end.push({ value: ok ? to : null, page: sheet, weak: !!p.weak });
          continue;
        }
        // Match exactly one labelled value on one line; don't use incidental numbers.
        for (const [k, label] of ordered) {
          const m = line.trim().match(new RegExp('^(?:' + label + ')\\s*[:：]?\\s*(.*)$'));
          if (!m) continue;
          const val = Object.hasOwn(DATES, k) ? date(m[1]) : money(m[1]);
          hits[k].push({ value: val, page: sheet, weak: !!p.weak });
          break;
        }
      }
    });
    const fields = {};
    for (const [k, h] of Object.entries(hits)) {
      const values = [...new Set(h.filter(v => v.value !== null).map(v => v.value))];
      const pageNumbers = [...new Set(h.map(v => v.page))];
      if (!h.length) fields[k] = { status: 'missing', pages: [] };
      else if (values.length !== 1 || h.some(v => v.value === null || v.weak)) fields[k] = { status: 'uncertain', pages: pageNumbers };
      else fields[k] = { status: 'review', value: values[0], pages: pageNumbers };
    }
    // Never propose mutually inconsistent contract dates.
    if (fields.start?.status === 'review' && fields.end?.status === 'review' && fields.start.value > fields.end.value) {
      for (const k of ['start','end']) fields[k] = {status: 'uncertain', pages: fields[k].pages};
    }
    return { type, fields, needsReview: true };
  }
  const API = { read, money, date };
  root.JDJ_LEASE_IMPORT = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);

