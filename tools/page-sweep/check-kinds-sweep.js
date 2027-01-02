/* 화면 실사용 시험 2 — 매물 가격 확인(check/)의 오피스텔·빌라·전세·월세 글
   실행: JD_GIT=<jangdaejang-data gh-pages 저장소> node tools/page-sweep/check-kinds-sweep.js [개수=32] [씨앗=날짜]   (ONLY='이름|이름' 으로 골라 보기)
   대표 12/17 21:18 '모든 유형·모든 카테고리로 다양하게 써 보면 찾을 수 있을 텐데' → check-sweep.js(아파트 매매)에 이어
   아파트 전세·월세 / 오피스텔 매매·전세·월세 / 빌라 매매·전세·월세 8가지를 실제 공개 자료(전국 시·도)로 고르게 만들어
   휴대폰 360px·PC 1280px 두 크기에서 기본 화면(아파트 칸)에 글을 붙여 넣고 끝까지 눌러 봐요.
   상식 검사: ① 글의 종류(오피스텔·빌라)로 안 바뀜 ② 거래 종류(매매·전세·월세) 다름 ③ 가격·보증금·월세 칸 숫자가 글과 다름
              ④ 엉뚱한 건물·단지 ⑤ 후보에 없음·결과 없음 ⑥ 실거래 근처로 만든 가격인데 ±40% 넘게 차이 ⑦ 가로 넘침
              ⑧ 같은 낱말 두 번·NaN·undefined ⑨ 페이지 오류 ⑩ 면적 고르기 단추에 글의 면적이 없음.  주의: 면적 골라야 함(1/1)· 직접 골라야 함(후보 수)·지역 직접 골라야 함·비교 안 함
   결과 원문: /tmp/page-sweep/check-kinds-<씨앗>.json */
const fs = require('fs'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const { bigFit } = require('./fit');
const ROOT = path.join(__dirname, '..', '..'), JD = process.env.JD_GIT || '';
const ID = require('./identity.js');
const N = +(process.argv[2] || 32), SEED = process.argv[3] || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const WIDTHS = (process.env.WIDTHS || '360,1280').split(',').map(Number);
if (!JD) { console.log('JD_GIT 이 없어 건너뜀(jangdaejang-data 저장소 경로)'); process.exit(0); }
const MEMO = new Map();
const gs = f => { if (MEMO.has(f)) return MEMO.get(f); let b = null; for (const ref of ['FETCH_HEAD', 'HEAD']) { try { b = execFileSync('git', ['-C', JD, 'show', ref + ':' + f], { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] }); break; } catch (e) {} } MEMO.set(f, b); return b; };
const J = f => { const b = gs(f); try { return b ? JSON.parse(b) : null; } catch (e) { return null; } };
let h = 2166136261; for (const c of 'kinds' + SEED) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1e6) / 1e6; };
const pickOne = a => a[Math.floor(rnd() * a.length)];
const PY = 3.305785;
const r100 = v => Math.max(100, Math.round(v / 100) * 100);
const eok = man => { const e = Math.floor(man / 10000), m = Math.round((man % 10000) / 100) * 100; return e ? e + '억' + (m ? ' ' + m.toLocaleString('ko-KR') : '') : m.toLocaleString('ko-KR') + '만'; };
const eokDot = man => (man / 10000).toFixed(1).replace(/\.0$/, '') + '억';
const manW = man => man >= 10000 ? eok(man) : man.toLocaleString('ko-KR');
const median = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };

const IX = J('data/index.json'); if (!IX) { console.log('자료 index.json 을 못 읽음'); process.exit(1); }
const to = IX.months[IX.months.length - 1], ymAdd = (ym, k) => { let y = +ym.slice(0, 4), m = +ym.slice(4) + k; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return y + String(m).padStart(2, '0'); };
const from12 = ymAdd(to, -11);
const sidoShort = nm => (IX.sido.find(s => s.name === nm) || {}).short || nm.slice(0, 2);
const bySido = {}; for (const c of Object.keys(IX.sgg)) (bySido[IX.sgg[c].sido] = bySido[IX.sgg[c].sido] || []).push(c);
const sidos = Object.keys(bySido).sort();
const lastWord = c => IX.sgg[c].name.split(' ').pop();
/* 글 속 시·군·구 낱말: 같은 이름 구가 여럿(중구·동구·남구…)이면 사람들은 보통 '부산 중구'처럼 시·도를 붙여요 */
const guWord = c => { const w = lastWord(c); const same = Object.keys(IX.sgg).filter(k => lastWord(k) === w).length; return same > 1 ? sidoShort(IX.sgg[c].sido) + ' ' + w : w; };
const cleanNm = n => String(n || '').replace(/\([\d\-]+\)$/, '').replace(/\(.*?\)/g, '').trim();
const AVAIL = { offi: new Set(Object.keys((J('data/offi/index.json') || {}).sgg || {})), villa: new Set([].concat(...(((J('data/villa/index.json') || {}).sido) || []).map(s => (s.g || []).map(g => g.c)))) };

const VTO = String(((J('data/villa/index.json') || {}).to) || to), vFrom12 = ymAdd(VTO, -11);
const KINDS = ['apt-jeonse', 'apt-wolse', 'offi-sale', 'offi-jeonse', 'offi-wolse', 'villa-sale', 'villa-jeonse', 'villa-wolse'];
const STY = {
  'apt-jeonse': [x => `${x.dong} ${x.nm} ${x.py}평 전세 ${eok(x.price)}`, x => `${x.gw} ${x.nm} 전용 ${x.area}㎡ ${x.floor}층 전세 ${eokDot(x.price)}`, x => `[${x.dong}] ${x.nm} ${x.py}평형 전세 ${eok(x.price)} 입주 협의`],
  'apt-wolse': [x => `${x.dong} ${x.nm} ${x.py}평 월세 ${x.dep.toLocaleString('ko-KR')}/${x.rent}`, x => `${x.gw} ${x.dong} ${x.nm} 전용 ${x.area}㎡ 보증금 ${manW(x.dep)} 월 ${x.rent}만`, x => `${x.nm} ${x.py}평 ${x.dong} 반전세 보증금 ${manW(x.dep)} 월세 ${x.rent}`],
  'offi-sale': [x => `${x.gw} ${x.dong} ${x.nm} 오피스텔 ${x.area}㎡ ${x.floor}층 매매 ${eok(x.price)}`, x => `${x.gw} ${x.nm} 오피스텔 전용 ${x.area}㎡ ${eok(x.price)} (${x.dong})`, x => `${x.dong} 오피스텔 ${x.nm} ${x.floor}층 ${x.price.toLocaleString('ko-KR')}만원`],
  'offi-jeonse': [x => `${x.gw} ${x.dong} ${x.nm} 오피스텔 전세 ${eok(x.price)} 전용 ${x.area}㎡`, x => `${x.gw} ${x.nm} 오피스텔 ${x.floor}층 전세 ${manW(x.price)}`],
  'offi-wolse': [x => `${x.gw} ${x.dong} ${x.nm} 오피스텔 월세 ${x.dep}/${x.rent}`, x => `${x.gw} ${x.nm} 오피스텔 ${x.area}㎡ 보증금 ${manW(x.dep)} 월세 ${x.rent}만원 관리비 별도`],
  'villa-sale': [x => `${x.gw} ${x.dong} ${x.nm} 빌라 전용 ${x.area}㎡ ${x.floor}층 매매 ${eok(x.price)}`, x => `${x.gw} ${x.dong} 다세대 ${x.nm} ${x.area}㎡ ${eok(x.price)}`, x => `${x.gw} ${x.nm} 빌라 ${x.py}평 ${x.floor}층 ${eok(x.price)} (${x.dong})`],
  'villa-jeonse': [x => `${x.gw} ${x.dong} ${x.nm} 빌라 전세 ${manW(x.price)} 전용 ${x.area}㎡`, x => `${x.gw} ${x.dong} ${x.nm} 다세대 ${x.floor}층 전세 ${eok(x.price)}`],
  'villa-wolse': [x => `${x.gw} ${x.dong} ${x.nm} 빌라 월세 ${x.dep}/${x.rent}`, x => `${x.gw} ${x.dong} ${x.nm} 다세대 ${x.area}㎡ 보증금 ${manW(x.dep)} 월 ${x.rent}`],
};
/* 월세: 보증금은 전세의 10~30%, 남은 돈은 연 4.5~6%로 월세 환산(만원 단위 반올림) */
const wolseOf = jeon => { const dep = r100(jeon * (0.1 + rnd() * 0.2)), rent = Math.max(20, Math.round((jeon - dep) * (0.045 + rnd() * 0.015) / 12)); return { dep, rent }; };

function makeApt(code, kind) {
  const R = J('data/rent/' + code + '.json'); if (!R || !R.units) return null;
  const us = R.units.filter(u => /㎡대$/.test(u[2]) && +u[4] >= 39 && +u[4] <= 135 && Array.isArray(u[7]) && Array.isArray(u[10]));
  /* u[10] 계약 [날짜, 전용, 층, 보증금, 월세, 갱신(1), 기간, 전 보증금, 전 월세] — 새 순수 전세(월세 0·갱신 아님)만 */
  const ok = us.map(u => ({ u, recent: u[10].filter(t => Array.isArray(t) && String(t[0]).slice(0, 6) >= from12 && t[3] > 0 && !t[4] && !t[5]) })).filter(x => x.recent.length >= 3);
  if (!ok.length) return null;
  const { u, recent } = pickOne(ok), jeon = median(recent.map(t => t[3] / t[1])) * +u[4];
  const P = J('data/price/' + code + '.json'), sale = !!(P && P.units && P.units.some(v => v[1] === u[0] && v[2] === u[1]));
  const seen = new Set(), names = []; for (const v of R.units) { const k = [v[0], v[3], v[1]].join('|'); if (!seen.has(k)) { seen.add(k); names.push({ nm: v[1], dong: v[0], year: '' }); } }
  const x = { kind, code, want: { nm: u[1], dong: u[0], year: '' }, rows: names, noSale: !sale, apt: u[1], nm: u[1].replace(/\(.*?\)/g, '').trim(), dong: u[0], band: u[2], area: Math.round(+u[4]), py: Math.round(+u[4] / 0.755 / PY), floor: 2 + Math.floor(rnd() * 14), ref: Math.round(jeon) };
  if (kind === 'apt-jeonse') x.price = r100(jeon * (0.92 + rnd() * 0.16)); else Object.assign(x, wolseOf(jeon));
  return x;
}
function makeBld(code, kind) {
  const isO = kind.startsWith('offi'); if (!AVAIL[isO ? 'offi' : 'villa'].has(code)) return null;
  const D = J('data/' + (isO ? 'offi/' : 'villa/') + code + '.json'); if (!D) return null;
  const rows = (isO ? D.units : D.b) || [];
  const named = u => { const n = cleanNm(u.n); return n && !/^[\d\-\s]+$/.test(n) && n.length >= 2 && !/^(?:오피스텔|빌라|다세대|연립|주택|다세대주택|연립주택)$/.test(n); };   // 이름이 '오피스텔'뿐인 건물은 사람도 이름으로 못 씀
  const sale = u => (isO ? u.t : u.tr) || [];
  const cand = rows.filter(named).map(u => {
    const s = sale(u).map(t => isO ? { ym: String(t[0]).slice(0, 6), a: +t[1], p: +t[3], fl: +t[2] } : { ym: String(t[0]).slice(0, 6), a: +t[2], p: +t[1], fl: +t[4] }).filter(t => t.a > 0 && t.p > 0 && t.ym >= (isO ? from12 : ymAdd(to, -35)));
    const jl = (u.jl || []).map(t => ({ ym: String(t[0]).slice(0, 6), a: +t[1], p: +t[3] })).filter(t => t.a > 0 && t.p > 0 && t.ym >= (isO ? from12 : vFrom12));   // 화면과 같은 기준 달(빌라는 villa/index.json to)
    return { u, s, jl };
  }).filter(c => kind.endsWith('sale') ? c.s.length >= 2 : c.jl.length >= 2);
  if (!cand.length) return null;
  const c = pickOne(cand), base = kind.endsWith('sale') ? c.s : c.jl, a = +(median(base.map(t => t.a))).toFixed(2), ppm = median(base.map(t => t.p / t.a));
  const lab = u => ({ nm: ID.bldLabel(u), dong: u.d, year: (isO ? u.by : u.y) || '' });
  const x = { kind, code, want: lab(c.u), rows: rows.map(lab), apt: c.u.n, nm: cleanNm(c.u.n), dong: c.u.d, area: Math.round(a), areaExact: a, py: Math.round(a / PY), floor: (base[0].fl > 0 ? base[0].fl : 2 + Math.floor(rnd() * 5)), ref: Math.round(ppm * a), nRows: rows.filter(r => cleanNm(r.n) === cleanNm(c.u.n)).length };
  if (kind.endsWith('wolse')) Object.assign(x, wolseOf(x.ref)); else x.price = r100(x.ref * (0.92 + rnd() * 0.16));
  return x;
}
const cases = []; let guard = 0;
while (cases.length < N && guard++ < N * 60) {
  const kind = KINDS[cases.length % KINDS.length], sd = sidos[Math.floor(rnd() * sidos.length)], code = pickOne(bySido[sd]);
  const x = kind.startsWith('apt') ? makeApt(code, kind) : makeBld(code, kind); if (!x) continue;
  /* 원자료 이름이 '101동'처럼 동 번호뿐인 건물은 사람이 매물 글에 이름으로 쓰지 않음(12/21 '대전 서구 101동 오피스텔' 오판) */
  if (/^\s*[\dA-Za-z]+\s*동\s*$/.test(x.nm || '')) continue;
  if (cases.some(c => c.apt === x.apt && c.code === x.code)) continue;
  Object.assign(x, { sido: sd, gu: IX.sgg[code].name, gw: guWord(code) });
  const st = pickOne(STY[kind]); x.text = st(x);
  /* '1.3억'처럼 소수 한 자리로 쓴 글은 그 숫자가 정답(12/20 — 13,400 을 1.3억으로 써 놓고 화면 13,000 을 틀렸다고 셌음) */
  if (x.price && x.text.indexOf(eokDot(x.price)) >= 0 && x.text.indexOf(eok(x.price)) < 0) x.price = Math.round(x.price / 1000) * 1000;
  cases.push(x);
}
if (process.env.ONLY) { const keep = process.env.ONLY.split('|'); for (let i = cases.length - 1; i >= 0; i--) if (!keep.some(k => cases[i].text.indexOf(k) >= 0)) cases.splice(i, 1); }

let pw; try { pw = require('playwright'); } catch (e) { console.log('playwright 없음'); process.exit(0); }
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const m = /^\/jangdaejang-data\/(data\/.*)$/.exec(u);
  if (m) { const b = gs(m[1]); if (!b) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'application/json' }); return r.end(b); }
  if (!u.startsWith('/jangdaejang-calc/')) { r.writeHead(404); return r.end(); }
  let f = path.join(ROOT, u.slice(18)); if (u.endsWith('/')) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
});
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
const CK = require(path.join(ROOT, 'assets', 'check-core.js'));
const KO = { sale: '매매', jeonse: '전세', wolse: '월세' };

async function runOne(ctx, base, x, W) {
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const rec = { w: W, fails: [], warns: [] }, want = x.kind.split('-'), wantT = want[0], wantK = want[1];
  try {
    await p.goto(base, { waitUntil: 'load' }); await sleep(500);
    await p.fill('textarea', x.text); await p.click('#pread');
    /* 기다림: 아파트는 양식 or 후보, 오피스텔·빌라는 지역 자료 받고 후보 */
    await p.waitForFunction(() => { const f = document.getElementById('formBox'), c = document.querySelector('#dres button[data-i]'), m = (document.getElementById('msg') || {}).textContent || '';
      return (f && !f.hidden) || c || /찾지 못했|골라 주세요|못 읽었|불러오지 못/.test(m); }, null, { timeout: 20000 }).catch(() => {});
    await sleep(500);
    const st = await p.evaluate(() => ({ t: (document.querySelector('#tps button.on') || {}).dataset ? document.querySelector('#tps button.on').dataset.t : '', sgg: (document.getElementById('rSgg') || {}).value || '',
      cands: [...document.querySelectorAll('#dres button[data-i]')].map(b => (b.querySelector('b') || b).textContent.trim()), subs: [...document.querySelectorAll('#dres button[data-i]')].map(b => [...b.querySelectorAll('small,.ambig-dong')].map(e => e.textContent).join(' ')), form: !(document.getElementById('formBox') || {}).hidden, msg: (document.getElementById('msg') || {}).innerText || '' }));
    rec.type = st.t; rec.cands = st.cands.slice(0, 6); rec.msg = st.msg.slice(0, 120);
    if (st.t !== wantT) rec.fails.push(`① 종류가 '${wantT}'이어야 하는데 '${st.t}' 칸으로 감`);
    if (wantT !== 'apt' && !st.sgg) rec.warns.push('지역 직접 골라야 함');
    if (!st.form) {
      /* 같은 이름 동이 여러 시·군·구에 있어 화면이 어디인지 되묻는 것('반곡동은 세종시, 강원 원주시에 있어요')은 맞는 행동 → 주의 */
      if (!st.cands.length && /에 있어요\. 시·군·구를 고른/.test(st.msg)) { rec.warns.push('동이 여러 곳이라 시·군·구 물음'); throw 0; }
      if (!st.cands.length) { rec.fails.push('⑤ 후보 없음: ' + st.msg.slice(0, 80)); throw 0; }
      /* 글을 만든 바로 그 건물(이름·동·연도)만 누름. 화면만으로 못 가리면 미판정(통과로 세지 않음) — 12/29 ChatGPT 검증 #964 */
      const pk = ID.pickOne(st.cands.map((nm, k) => ({ nm, sub: st.subs[k] || '' })), x.want, x.rows), i = pk.i;
      if (pk.skip) { rec.skip = pk.skip; throw 0; }
      if (pk.none) { rec.fails.push(`⑤ 후보 ${st.cands.length}개 중 '${x.nm}' 없음(${st.cands.slice(0, 3).join(', ')})`); throw 0; }
      rec.warns.push('직접 골라야 함(후보 ' + st.cands.length + '개)');
      await p.click(`#dres button[data-i="${i}"]`);
      await p.waitForFunction(() => { const f = document.getElementById('formBox'); return f && !f.hidden; }, null, { timeout: 15000 }).catch(() => {});
      await sleep(300);
    }
    const fm = await p.evaluate(() => { const f = document.getElementById('formBox'), v = id => (document.getElementById(id) || {}).value;
      const pd = document.getElementById('picked'), pb = pd && pd.querySelector('b'), pw = pd && pd.querySelector('small,.xchk');   // 연 물건의 제목(#picked) — 양식의 첫 <b>는 글에서 읽은 이름이라 물건 확인에 못 씀
      return { head: f && !f.hidden && pb ? pb.textContent.trim() : '', where: pw ? pw.textContent.trim() : '',
        kind: (document.querySelector('#fKind button.on') || { dataset: {} }).dataset.k || '', price: v('fPrice'), dep: v('fDep'), rent: v('fRent'), area: v('fArea'), band: v('fBand') }; });
    Object.assign(rec, { pick: fm.head, where: fm.where, fKind: fm.kind, fPrice: fm.price, fDep: fm.dep, fRent: fm.rent, fArea: fm.area });
    if (!fm.head) { rec.fails.push('⑤ 양식이 안 열림'); throw 0; }
    const num = s => +String(s || '').replace(/[^\d]/g, '') || 0;
    if (fm.kind !== wantK) rec.fails.push(`② 거래 종류 '${KO[wantK]}'인데 '${KO[fm.kind] || fm.kind || '없음'}'로 읽음`);
    else if (wantK === 'wolse') { if (num(fm.dep) !== x.dep || num(fm.rent) !== x.rent) rec.fails.push(`③ 보증금/월세 칸 ${fm.dep || '빈칸'}/${fm.rent || '빈칸'} ← 글 ${x.dep}/${x.rent}`); }
    else if (num(fm.price) !== x.price) rec.fails.push(`③ 가격 칸 ${fm.price || '빈칸'} ← 글 ${x.price}`);
    if (CK.nameScore(x.apt, fm.head, x.dong) < 0.4 && cleanNm(fm.head) !== x.nm) rec.fails.push(`④ 다른 건물·단지(${fm.head} ← ${x.nm})`);
    if (wantT === 'apt' && fm.where && fm.where.indexOf(x.dong.split(' ').pop()) < 0) rec.fails.push(`④ 다른 동(${fm.where} ← ${x.dong})`);
    /* 화면이 스스로 고른 물건도 바로 그 물건인지: 동이 다르면 실패, 이름이 똑같지 않거나 같은 동에 같은 이름이 여럿이면 값 비교는 미판정 */
    if (wantT !== 'apt' && fm.where && !ID.hasTok(fm.where, x.dong)) rec.fails.push(`④ 다른 동(${fm.where} ← ${x.dong})`);
    /* 시·군·구: 오피스텔·빌라는 고른 지역 코드가 같아야, 아파트는 화면에 구 이름만 보여 같은 이름 구에 같은 동·단지가 있으면 못 가림(#975) */
    if (wantT !== 'apt') { const g = await p.evaluate(() => (document.getElementById('rSgg') || {}).value || ''); if (!g) { rec.skip = '고른 시·군·구를 못 읽음'; throw 0; } if (g !== x.code) rec.fails.push(`④ 다른 시·군·구(${g} ← ${x.code})`); }
    else { if (!ID.hasTok(fm.where, x.gu + ' ' + x.dong)) rec.fails.push(`④ 다른 시·군·구·동(${fm.where} ← ${x.gu} ${x.dong})`);
      const sdS = ID.otherSido(fm.where, x.sido, IX.sido); if (sdS) rec.fails.push(`④ 다른 시·도(${sdS} ← ${x.sido})`);
      let blind = 0;
      const twin = Object.keys(IX.sgg).filter(c => { if (c === x.code || IX.sgg[c].name !== x.gu) return false; const D = J('data/rent/' + c + '.json'); if (!D || !Array.isArray(D.units)) { blind++; return false; } return D.units.some(u => ID.sq(u[0]) === ID.sq(x.dong) && ID.sq(u[1]) === ID.sq(x.apt)); });
      if (!rec.fails.length && twin.length) { rec.skip = `이름이 같은 다른 시·도의 ${x.gu} ${x.dong}에도 같은 단지가 있어 화면만으로 못 가림`; throw 0; }
      if (!rec.fails.length && blind) { rec.skip = `이름이 같은 다른 ${x.gu} 자료 ${blind}곳을 못 읽어 못 가림`; throw 0; }
      if (!rec.fails.length && !fm.band) { rec.skip = '화면이 고른 평형을 못 읽음'; throw 0; }
      if (fm.area && Math.abs(+String(fm.area).replace(/[^\d.]/g, '') - x.area) > 1.5) rec.fails.push(`④ 전용면적 칸 ${fm.area}㎡ ← 글 ${x.area}㎡`);
      if (!rec.fails.length && fm.band !== x.band) { rec.skip = `화면이 고른 평형 '${fm.band}'이 글을 만든 '${x.band}'과 달라 값 비교를 못 함`; throw 0; } }
    if (!rec.fails.length) { const pk = ID.pickOne([{ nm: fm.head, sub: fm.where }], x.want, x.rows); if (pk.i !== 0) { rec.skip = pk.skip || `연 물건 '${fm.head}'(${fm.where})이 글의 '${x.want.nm}'(${x.dong})인지 확인 못 함`; throw 0; } }
    /* 평형을 짐작만 했을 때 화면이 받는 '선택한 평형이 맞아요' 확인 → 사람처럼 눌러 주고 주의로 셈(12/19) */
    if (await p.evaluate(() => { const c = document.getElementById('fBandConfirm'); if (c && !c.checked) { c.click(); return true; } return false; })) rec.warns.push('평형 확인 눌러야 함');
    await p.click('#evalBtn'); await sleep(1500);
    await p.waitForFunction(() => document.querySelector('#res .big') || document.querySelector('#ambBox') || /없어|못/.test((document.getElementById('fmsg') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => {});
    /* 1/1: 면적이 없고 가격만으로 면적을 가릴 수 없으면 화면이 '전용면적을 골라 주세요' 단추를 보여요 → 사람처럼 글을 만든 면적에 가장 가까운 단추를 누르고 주의로 셈 */
    const amb = await p.evaluate(() => [...document.querySelectorAll('#ambBox button[data-area]')].map(b => +b.dataset.area));
    if (amb.length) {
      const wantA = x.areaExact || x.area, near = amb.slice().sort((u, v) => Math.abs(u - wantA) - Math.abs(v - wantA))[0];
      rec.warns.push(`면적 골라야 함(후보 ${amb.join('·')}㎡ → ${near}㎡)`);
      if (!amb.some(a => Math.abs(a / wantA - 1) <= 0.1)) rec.fails.push(`⑩ 면적 고르기 후보 ${amb.join('·')}㎡에 글의 전용 ${wantA}㎡가 없음`);
      await p.click(`#ambBox button[data-area="${near}"]`); await sleep(1500);
      await p.waitForFunction(() => document.querySelector('#res .big') || /없어|못/.test((document.getElementById('fmsg') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => {});
    }
    const res = await p.evaluate(() => { const W = document.documentElement.clientWidth, o = []; document.querySelectorAll('body *').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && r.right > W + 1 && !o.length && getComputedStyle(e).position !== 'fixed') o.push((e.id ? '#' + e.id : e.tagName.toLowerCase()) + '.' + String(e.className).slice(0, 30) + ' ' + Math.round(r.right) + 'px "' + (e.textContent || '').trim().slice(0, 30) + '"'); });
      return { big: ((document.querySelector('#res .big') || {}).innerText || '').trim(), kv: ((document.querySelector('#res .hd') || {}).innerText || '').replace(/\s+/g, ' ').slice(0, 500), all: (document.getElementById('res') || {}).innerText || '', fmsg: (document.getElementById('fmsg') || {}).innerText || '', sw: document.documentElement.scrollWidth, W, over: o[0] || '' }; });
    Object.assign(rec, { big: res.big, basis: res.kv, fmsg: res.fmsg });
    if (!res.big) rec.fails.push('⑤ 결과 없음' + (res.fmsg ? ': ' + res.fmsg.slice(0, 60) : ''));
    const m = /약 (\d+)% (낮은|높은)/.exec(res.big); rec.pct = m ? (m[2] === '높은' ? +m[1] : -m[1]) : (/비슷한/.test(res.big) ? 0 : null);
    if (wantK === 'wolse') { if (res.big && !(res.big.indexOf(eok(x.dep).replace(/만$/, '')) >= 0 || /보증금/.test(res.big))) rec.fails.push('③ 결과 머리 금액이 글과 다름: ' + res.big.slice(0, 60)); }
    else if (res.big && rec.pct == null) rec.warns.push('비교 안 함: ' + res.big.slice(0, 50) + ' ' + (res.kv.match(/[^.]*않았어요/) || [''])[0].slice(-60));
    /* 그 건물 거래가 1~2건뿐이라 화면이 '거래가 적어 ○○동 비슷한 면적 거래로 계산했어요'라고 밝히고 동네 값과 비교하면 ±40% 차이는 화면 오류가 아님(12/21 HB엘림캐슬·호산나빌라) → 주의 */
    else if (rec.pct != null && Math.abs(rec.pct) > 40 && /거래가 적어 .{0,20}비슷한 면적/.test(rec.basis || '')) rec.warns.push(`동네 비교로 ${rec.pct}%(그 건물 거래 ${x.nRows}건)`);
    else if (rec.pct != null && Math.abs(rec.pct) > 40) rec.fails.push(`⑥ ${wantK === 'jeonse' ? '전세' : '매매'} 실거래 근처(${eok(x.ref)} ±8%)로 만든 가격인데 ${rec.pct}%`);
    if (res.sw > res.W + 1) rec.fails.push(`⑦ ${W}px 화면 가로 넘침 ${res.sw}px — ${res.over}`);
    const bad = /(매매|전세|월세|원|억|평형|전용|보증금)\s+\1(?=\s|$|[^가-힣])/.exec(res.all) || /NaN|undefined|null|Infinity|\[object/.exec(res.all);
    if (bad) rec.fails.push("⑧ 이상한 글자 '" + bad[0] + "'");
  } catch (e) { if (e !== 0) rec.fails.push('시험 오류: ' + String(e && e.message || e).slice(0, 120)); }
  if (errs.length) rec.fails.push('⑨ 페이지 오류: ' + errs[0].slice(0, 120));
  /* 알려진 원인 꼬리표(사람이 읽기 쉽게) */
  if (x.noSale && rec.fails.some(f => /^⑤/.test(f))) rec.tag = '매매 실거래 없는 단지(전월세만) — 아파트 찾기가 매매 자료로만 찾음';
  else if (rec.fails.some(f => /평형을 확인|평형을 하나로/.test(f))) rec.tag = '평 → 평형 고르기(pickAptBand, ChatGPT calc #315)';
  await bigFit(p, W, rec, x.kind);
  await p.close();
  return rec;
}

srv.listen(0, '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/check/`;
  const br = await pw.chromium.launch(), out = [];
  for (const W of WIDTHS) {
    const ctx = await br.newContext(W < 500 ? { viewport: { width: W, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, locale: 'ko-KR', serviceWorkers: 'block' } : { viewport: { width: W, height: 900 }, locale: 'ko-KR', serviceWorkers: 'block' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    for (const x of cases) {
      const rec = Object.assign({}, x, await runOne(ctx, base, x, W)); delete rec.rows;
      out.push(rec); process.stdout.write(rec.fails.length ? '✗' : rec.skip ? '?' : rec.warns.filter(w => !/^직접 골라야/.test(w)).length ? '·' : '✓');
    }
    await ctx.close();
  }
  await br.close(); srv.close();
  const bad = out.filter(r => r.fails.length), skip = out.filter(r => !r.fails.length && r.skip), warn = out.filter(r => !r.fails.length && !r.skip && r.warns.length);
  console.log(`\n매물 가격 확인(오피스텔·빌라·전세·월세) 실사용 시험(${SEED}): 글 ${cases.length}개 × 화면 ${WIDTHS.join('·')}px = ${out.length}번 중 통과 ${out.length - bad.length - skip.length} · 실패 ${bad.length} · 미판정 ${skip.length} (통과 중 주의 ${warn.length})`);
  skip.slice(0, 20).forEach(r => console.log(`  ? ${r.w}px [${r.kind}] "${r.text}" → 미판정: ${r.skip}`));
  const byK = {}; out.forEach(r => { const s = byK[r.kind] = byK[r.kind] || [0, 0, 0]; s[0]++; if (!r.fails.length && !r.skip) s[1]++; if (r.warns.some(w => /^직접 골라야/.test(w))) s[2]++; });
  console.log('종류별 통과(직접 고름):', Object.entries(byK).map(([k, v]) => `${k} ${v[1]}/${v[0]}(${v[2]})`).join(' · '));
  const tags = {}; bad.forEach(r => { if (r.tag) tags[r.tag] = (tags[r.tag] || 0) + 1; }); if (Object.keys(tags).length) console.log('알려진 원인:', JSON.stringify(tags));
  const cnt = {}; bad.forEach(r => r.fails.forEach(f => { const k = f.slice(0, 1); cnt[k] = (cnt[k] || 0) + 1; })); console.log('실패 종류:', JSON.stringify(cnt));
  bad.slice(0, 30).forEach(r => console.log(`  ✗ ${r.w}px [${r.kind} · ${r.sido} ${r.gu}] 글: "${r.text}"\n     고른 것: ${r.pick || '-'} (${r.where || '-'}) 칸: ${r.fKind || '-'} ${r.fPrice || ''}${r.fDep ? ' ' + r.fDep + '/' + r.fRent : ''} · 결과: ${r.big || '-'}\n     → ${r.fails.join(' / ')}${r.tag ? '  [' + r.tag + ']' : ''}`));
  warn.filter(r => r.warns.some(w => !/^직접 골라야/.test(w))).slice(0, 12).forEach(r => console.log(`  · ${r.w}px [${r.kind}] "${r.text}" → ${r.warns.join(' / ')}`));
  fs.mkdirSync('/tmp/page-sweep', { recursive: true }); fs.writeFileSync('/tmp/page-sweep/check-kinds-' + SEED + '.json', JSON.stringify(out, null, 1));
  process.exit(0);
});
