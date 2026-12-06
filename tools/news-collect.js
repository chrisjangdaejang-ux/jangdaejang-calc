/* 주말·오늘 부동산 '많이 보도된 이슈' 모으기 → data/news.json (대표 지시 2026-12-07 08:05 — 내 비서 아침 소식 ①)
   - 어디서 도나: 공개 자료 정기 갱신(timing update.yml 6시간마다 → 엔진 scripts/today_feed.py 끝에서 엔진 scripts/hot_news.py 가 이 파일을 받아 node 로 실행)
     + 월요일 주간 발표(timing .github/scripts/weekly_release.sh). 결과: 공개 저장소 jangdaejang-data data/news.json (집예보 화면·알림과 같은 출처).
   - 자료: Google 뉴스 RSS(검색어 여러 개, 한국어) — 기사 제목·언론사·링크·날짜만. 기사 본문은 받지도 싣지도 않아요(저작권).
   - 최근 72시간(월요일은 금요일 저녁부터 — 주말 포함) 안이고 날짜를 확실히 읽은 기사만. 날짜가 없거나 미래·창 밖이면 버려요.
   - 비슷한 제목 = 같은 이슈로 묶고, 그 이슈를 다룬 언론사 수(n)가 많은 순 상위 8개. 종류(k)·지역(rg)은 제목 낱말로만, 설명(why)은 집예보가 쓴 종류별 한 줄.
   실행: node tools/news-collect.js --out data/news.json [--now 2026-12-07T08:00+09:00] [--fixture 파일(RSS 여러 개를 이어 붙인 것, 시험용)]
   시험: node tools/hotnews-test.js */
'use strict';
const fs = require('fs');

const QUERIES = ['부동산', '아파트 대출', '주택담보대출 규제', '청약', '전세', '재건축 재개발', '집값', '부동산 세금', '국토교통부 주택', '아파트 공급'];
const RSS = q => `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=ko&gl=KR&ceid=KR:ko`;
const TOP = 8;

/* ---------- RSS 읽기(의존성 없이 — 필요한 칸만) ---------- */
const unesc = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&').trim();
const tag = (s, t) => { const m = new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`).exec(s); return m ? unesc(m[1]) : ''; };
function parseRss(xml) {
  const out = [], rx = /<item>([\s\S]*?)<\/item>/g; let m;
  while ((m = rx.exec(String(xml || '')))) {
    const it = m[1], src = tag(it, 'source');
    let t = tag(it, 'title');
    if (src && t.endsWith(' - ' + src)) t = t.slice(0, -(src.length + 3)).trim();
    out.push({ t, src: src || '', u: tag(it, 'link'), pd: tag(it, 'pubDate') });
  }
  return out;
}

/* ---------- 날짜 ---------- */
const kstIso = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
/** 창: 보통 72시간, 월요일(한국 시각)은 금요일 18시부터(주말 포함) — 둘 중 더 긴 쪽 */
function windowOf(nowMs) {
  const dow = new Date(nowMs + 9 * 3600e3).getUTCDay();
  let from = nowMs - 72 * 3600e3;
  if (dow === 1) { const d = new Date(nowMs + 9 * 3600e3); const fri = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - 3, 18) - 9 * 3600e3; from = Math.min(from, fri); }
  return { from, to: nowMs };
}
function pubMs(s) { const v = Date.parse(String(s || '')); return isFinite(v) ? v : NaN; }

/* ---------- 거르기 ---------- */
const RE_KEEP = /(부동산|아파트|주택|집값|전세|월세|청약|분양|재건축|재개발|정비사업|대출|DSR|LTV|주담대|종부세|양도세|취득세|재산세|보유세|공시가격|국토교통부|국토부|토지거래허가|규제지역|조정대상|투기과열|공급|신도시|입주|임대|빌라|오피스텔|실거래|매매|GTX)/i;
const RE_DROP = /(\[포토\]|\[사진\]|\[영상\]|\[인사\]|\[부고\]|부고|인사\s*발령|\[광고\]|\[AD\]|모델하우스\s*오픈|견본주택\s*오픈|분양\s*광고|운세|날씨|\[카드뉴스\]|\[그래픽\]|\[표\]|\[게시판\]|\[알림\])/i;

/* ---------- 같은 이슈 묶기 ---------- */
const norm = t => String(t || '').replace(/\[[^\]]*\]|【[^】]*】|<[^>]*>|\([^)]*\)/g, ' ').replace(/["'“”‘’…·,.!?:;~\-–—|/]/g, ' ').replace(/\s+/g, ' ').trim();
const STOP = new Set(['단독', '속보', '종합', '오늘', '이번', '올해', '내년', '정부', '관련', '위해', '대한', '이후', '사실', '것으로', '있다', '없다', '한다', '했다', '된다', '어디', '얼마']);
function words(t) { return norm(t).split(' ').map(w => w.replace(/(은|는|이|가|을|를|에|의|도|로|으로|과|와|에서|까지|부터|만)$/, '')).filter(w => w.length >= 2 && !STOP.has(w)); }
function bigrams(t) { const s = norm(t).replace(/\s/g, ''), b = new Set(); for (let i = 0; i < s.length - 1; i++) b.add(s.slice(i, i + 2)); return b; }
function sim(a, b) {
  const A = a._b || (a._b = bigrams(a.t)), B = b._b || (b._b = bigrams(b.t));
  let x = 0; A.forEach(g => { if (B.has(g)) x++; });
  const jac = x / Math.max(1, A.size + B.size - x), cov = x / Math.max(1, Math.min(A.size, B.size));
  const wa = a._w || (a._w = words(a.t)), wb = b._w || (b._w = words(b.t));
  const wx = wa.filter(w => wb.indexOf(w) >= 0).length;
  return Math.max(jac, cov * 0.75, wx >= 3 ? 0.5 : wx >= 2 && Math.min(wa.length, wb.length) <= 4 ? 0.42 : 0);
}
const SAME = 0.4;
/** items(날짜 순) → [[item...]] 같은 이슈끼리 */
function cluster(items) {
  const groups = [];
  items.forEach(it => {
    let best = null, bv = 0;
    groups.forEach(g => { const v = Math.max(...g.slice(0, 6).map(x => sim(it, x))); if (v > bv) { bv = v; best = g; } });
    if (best && bv >= SAME) best.push(it); else groups.push([it]);
  });
  return groups;
}

/* ---------- 종류·지역 ---------- */
const KINDS = [
  ['대출', /(대출|DSR|LTV|DTI|주담대|가계부채|스트레스\s*금리|디딤돌|보금자리|신생아\s*특례|금리)/i],
  ['세금', /(종부세|종합부동산세|양도세|양도소득세|취득세|재산세|보유세|세제|세율|과세|공시가격|공시지가|비과세|중과)/],
  ['청약', /(청약|입주자\s*모집|특별공급|특공|무순위|줍줍|당첨|분양가)/],
  ['전세', /(전세|월세|임대차|보증금|깡통|역전세|세입자|임차인)/],
  ['재건축', /(재건축|재개발|정비사업|정비구역|리모델링|신속통합|모아타운|조합|분담금|안전진단)/],
  ['교통', /(GTX|지하철|철도|노선|개통|역세권|트램|광역교통|도로)/i],
  ['공급', /(공급|신도시|택지|공공주택|입주\s*물량|착공|인허가|미분양|주택\s*\d+만)/],
  ['정책', /(대책|규제|토지거래허가|토허|조정대상|투기과열|규제지역|국토부|국토교통부|금융위|정부\s*발표|법\s*개정|시행령)/],
  ['시장', /(집값|아파트값|매매가|시세|거래량|신고가|상승|하락|오름|내림|급등|급락|거래|매수|매도|호가|실거래)/]
];
function kindOf(t) { for (const [k, rx] of KINDS) if (rx.test(t)) return k; return '기타'; }
const SIDO = ['서울', '경기', '인천', '부산', '대구', '광주', '대전', '울산', '세종', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];
const SEOUL_GU = ['강남구', '강동구', '강북구', '강서구', '관악구', '광진구', '구로구', '금천구', '노원구', '도봉구', '동대문구', '동작구', '마포구', '서대문구', '서초구', '성동구', '성북구', '송파구', '양천구', '영등포구', '용산구', '은평구', '종로구', '중랑구'];
const SGG = SEOUL_GU.concat(['수원', '성남', '분당', '판교', '용인', '수지', '고양', '일산', '과천', '안양', '평촌', '광명', '하남', '구리', '남양주', '의정부', '부천', '김포', '파주', '화성', '동탄', '평택', '시흥', '안산', '광주시', '군포', '의왕', '오산', '이천', '송도', '청라', '검단', '해운대', '수영구', '수성구', '유성구', '창원', '천안', '청주', '전주', '포항', '김해', '세종시']);
const GU_SHORT = SEOUL_GU.map(g => [g, g.replace(/구$/, '')]).filter(([g, s]) => s.length >= 2 && !/^(중|동|서|남|북|강서|강북)$/.test(s));
/** 제목에 지역 이름이 있을 때만: 구체적인 곳(시·군·구) > 시·도 > '전국' — 없으면 '' */
function regionOf(t) {
  t = String(t || '');
  for (const g of SGG) if (t.indexOf(g) >= 0) return g === '세종시' ? '세종' : g;
  for (const [g, s] of GU_SHORT) if (new RegExp(`(^|[^가-힣])${s}(\\s|$|[^가-힣])`).test(t) || t.indexOf(s + '·') >= 0 || t.indexOf('·' + s) >= 0) return g;
  for (const s of SIDO) if (t.indexOf(s) >= 0) return s;
  if (/(전국|수도권|지방)/.test(t)) return /수도권/.test(t) ? '수도권' : '전국';
  return '';
}
/** 집예보가 쓴 한 줄(기사 문장 복사 아님 — 종류별 쉬운 설명) */
const WHY = {
  '대출': '집 살 때·전세 얻을 때 빌릴 수 있는 돈(한도)과 이자에 관한 소식이에요.',
  '세금': '집을 사고, 갖고 있고, 팔 때 내는 세금에 관한 소식이에요.',
  '청약': '새 아파트 분양(청약) 일정·자격·당첨에 관한 소식이에요.',
  '전세': '전세·월세 보증금과 세입자 계약에 관한 소식이에요.',
  '재건축': '오래된 아파트·동네를 새로 짓는 재건축·재개발 소식이에요.',
  '교통': '새 철도·도로처럼 집값에 영향을 줄 수 있는 교통 소식이에요.',
  '공급': '앞으로 지어질 집(공급·입주 물량)에 관한 소식이에요.',
  '정책': '정부·지자체의 부동산 규칙(규제·제도)에 관한 소식이에요.',
  '시장': '집값·거래 흐름에 관한 소식이에요.',
  '기타': '부동산 관련 소식이에요.'
};
function whyOf(k, rg) { return (rg && rg !== '전국' ? `${rg} — ` : '') + (WHY[k] || WHY['기타']); }
function hash(s) { let h = 5381; s = String(s || ''); for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); }

/** 핵심: 모은 기사(여러 검색어, 중복 포함) → news.json 내용 */
function build(raw, nowMs, top) {
  const W = windowOf(nowMs), seen = new Set(), items = [];
  (raw || []).forEach(r => {
    const ms = pubMs(r.pd); if (!isFinite(ms) || ms < W.from || ms > W.to + 15 * 60e3) return;   // 날짜 불확실·창 밖·미래는 버림
    const t = String(r.t || '').trim(); if (t.length < 8 || !RE_KEEP.test(t) || RE_DROP.test(t)) return;
    if (!/^https:\/\//.test(String(r.u || '')) || !r.src) return;
    const key = r.src + '|' + norm(t); if (seen.has(key)) return; seen.add(key);
    items.push({ t, src: String(r.src).slice(0, 40), u: r.u, ms });
  });
  items.sort((a, b) => a.ms - b.ms);
  const groups = cluster(items).map(g => {
    const srcs = [...new Set(g.map(x => x.src))];
    /* 대표 제목: 다른 기사와 가장 많이 겹치는 제목(가장 '그 이슈다운' 제목), 같으면 먼저 나온 것 */
    let rep = g[0], rv = -1;
    g.forEach(x => { const v = g.reduce((s, y) => s + (x === y ? 0 : sim(x, y)), 0); if (v > rv + 1e-9) { rv = v; rep = x; } });
    const k = kindOf(rep.t) !== '기타' ? kindOf(rep.t) : kindOf(g.map(x => x.t).join(' '));
    const rg = regionOf(rep.t) || '';
    const last = Math.max(...g.map(x => x.ms));
    return { id: hash(norm(g[0].t)), t: rep.t.slice(0, 120), src: rep.src, u: rep.u, d: kstIso(rep.ms), k, rg, n: srcs.length, why: whyOf(k, rg), _last: last };
  });
  groups.sort((a, b) => b.n - a.n || b._last - a._last);
  const out = groups.filter(g => g.n >= 1).slice(0, top || TOP).map(g => { delete g._last; return g; });
  return { at: new Date(nowMs).toISOString(), win: [kstIso(W.from), kstIso(W.to)], src: 'Google 뉴스 검색(제목·언론사·링크만) — 집예보가 묶고 정리', items: out };
}

/* ---------- 전국 눈에 띄는 거래(대표 2026-12-07 08:14) — 매일 아침 브리핑(market.json kr.hi·kr.drop·himax, 국토교통부 공개 실거래 그대로)을 7일 동안 모아 둠 ----------
   주말처럼 어제 올라온 거래가 적은 날도 지난 7일 치를 보여 주려고. 숫자는 브리핑 값 그대로(새로 계산·추측 없음). 주간 자료(data/weekly)는 지역별 움직임만 */
const DKEEP = 7, DMAX = 40;
const dealKey = x => [x.g, x.a, x.b, x.dt, x.p, x.f == null ? '' : x.f].join('|');
function mergeDeals(prev, M, todayIso) {
  const out = new Map(), lim = new Date(Date.parse(todayIso + 'T00:00:00Z') - DKEEP * 864e5).toISOString().slice(0, 10);
  (Array.isArray(prev) ? prev : []).forEach(x => { if (x && x.at && x.at >= lim && x.a && x.p > 0) out.set(dealKey(x), x); });
  const kr = M && M.kr, at = M && /^\d{4}-\d\d-\d\d$/.test(String(M.date || '')) ? M.date : '';
  if (kr && at && at >= lim) {
    const add = (x, ty) => { if (!x || !x.a || !(x.p > 0) || !/^\d{5}$/.test(String(x.g || ''))) return; const k = dealKey(x); const o = Object.assign({}, out.get(k) || {}, x, { ty: (out.get(k) || {}).ty || ty, at: (out.get(k) || {}).at || at }); out.set(k, o); };
    (kr.hi || []).forEach(x => add(x, 'hi')); if (kr.himax) add(kr.himax, 'hi'); (kr.drop || []).forEach(x => add(x, 'drop'));
  }
  return [...out.values()].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).slice(0, DMAX);
}
function weekMoves(ix, W) {
  if (!W || !W.top || !W.top.w) return null;
  const pick = a => (a || []).slice(0, 3).map(x => ({ c: x.c, nm: x.nm, sd: x.sd, chg: x.chg, np: x.np }));
  return { w: W.w, from: W.from, to: W.to, status: W.status, up: pick(W.top.w.up), down: pick(W.top.w.down), url: ix && ix.latest ? `https://chrisjangdaejang-ux.github.io/jangdaejang-calc/weekly/${ix.latest}/` : '' };
}
const DATA_URL = process.env.DATA_URL || 'https://chrisjangdaejang-ux.github.io/jangdaejang-data/data/';
async function getJ(u) { try { const r = await fetch(u, { cache: 'no-store' }); return r.ok ? r.json() : null; } catch (e) { return null; } }

async function fetchAll(qs) {
  const raw = [];
  for (const q of qs) {
    try {
      const r = await fetch(RSS(q), { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; news-reader)' } });
      if (!r.ok) { console.log(`[news] ${q}: HTTP ${r.status}`); continue; }
      const its = parseRss(await r.text()); raw.push(...its); console.log(`[news] ${q}: ${its.length}건`);
    } catch (e) { console.log(`[news] ${q}: 실패 ${String(e && e.message || e).slice(0, 80)}`); }
  }
  return raw;
}
async function main() {
  const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); if (a) return a.slice(k.length + 3); const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : ''; };
  const out = arg('out') || 'data/news.json', nowMs = arg('now') ? Date.parse(arg('now')) : Date.now();
  const raw = arg('fixture') ? parseRss(fs.readFileSync(arg('fixture'), 'utf8')) : await fetchAll(QUERIES);
  const N = build(raw, nowMs);
  /* 거래·주간 움직임: 직전 news.json(--prev 또는 공개본)에 쌓인 7일 치 + 오늘 브리핑 */
  const prevF = arg('prev'), prev = prevF && fs.existsSync(prevF) ? JSON.parse(fs.readFileSync(prevF, 'utf8')) : arg('fixture') ? null : await getJ(DATA_URL + 'news.json');
  const M = arg('market') ? JSON.parse(fs.readFileSync(arg('market'), 'utf8')) : arg('fixture') ? null : await getJ(DATA_URL + 'brief/market.json');
  N.deals = mergeDeals(prev && prev.deals, M, kstIso(nowMs));
  if (!arg('fixture')) { const ix = await getJ(DATA_URL + 'weekly/index.json'); const W = ix && ix.latest ? await getJ(DATA_URL + 'weekly/' + ix.latest + '.json') : null; N.wk = weekMoves(ix, W) || (prev && prev.wk) || null; }
  console.log(`[news] 눈에 띄는 거래(7일) ${N.deals.length}건 · 주간 ${N.wk ? N.wk.w : '없음'}`);
  console.log(`[news] 모은 기사 ${raw.length}건 → 이슈 ${N.items.length}개 (창 ${N.win.join('~')})`);
  N.items.forEach((x, i) => console.log(`[news] ${i + 1}. [${x.k}${x.rg ? '·' + x.rg : ''}] 언론사 ${x.n}곳 · ${x.d} · ${x.t}`));
  if (N.items.length < 3) {
    /* 뉴스가 안 모이면 직전 뉴스는 그대로 두되(지난 소식은 화면이 날짜로 걸러요) 거래 모음은 새로 */
    if (prev && Array.isArray(prev.items) && (N.deals.length || N.wk)) { fs.writeFileSync(out, JSON.stringify(Object.assign({}, prev, { deals: N.deals, wk: N.wk || prev.wk || null }))); console.log('[news] 뉴스 3개 미만 — 뉴스는 직전 그대로, 거래만 새로'); }
    else console.log('[news] 이슈가 3개보다 적어요 — 직전 파일 그대로 둠');
    process.exitCode = 2; return;
  }
  fs.writeFileSync(out, JSON.stringify(N));
  console.log('[news] 씀: ' + out);
}
module.exports = { mergeDeals, weekMoves, dealKey, parseRss, windowOf, cluster, sim, kindOf, regionOf, whyOf, build, norm, words, QUERIES, TOP };
if (require.main === module) main().catch(e => { console.log('[news] 멈춤: ' + String(e && e.message || e).slice(0, 200)); process.exitCode = 1; });
