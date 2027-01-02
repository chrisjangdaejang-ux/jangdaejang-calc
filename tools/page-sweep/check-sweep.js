/* 화면 실사용 시험 — 매물 가격 확인(check/) · 실행: JD_GIT=<jangdaejang-data 저장소 경로> node tools/page-sweep/check-sweep.js [개수=40] [씨앗=날짜]
   대표 12/17 21:18 '내가 질문해 보고 고칠 곳 찾은 것처럼 AI 가 모든 유형·카테고리로 다양하게 써 보면 찾을 수 있을 텐데 왜 못 하지?'
   실제 공개 실거래 자료(전국 시·군·구)에서 단지를 골라, 사람들이 실제로 쓰는 매물 글(동+이름+평/평형/전용㎡+층+억)을 여러 말투로 만들어
   휴대폰 화면(360px)에서 글 읽기 → 평가하기까지 누르고, 상식 검사로 걸러요. 걸린 것은 사람이(또는 예약 작업 Claude 가) 원문을 읽고 고침.
   상식 검사: ① 글의 동과 다른 동 단지를 고름 ② 이름이 전혀 다른 단지 ③ 평형이 다름 ④ 최근 거래가 근처로 만든 가격인데 ±40% 넘게 차이
              ⑤ 결과 없음 ⑥ 화면 가로 넘침 ⑦ 같은 낱말 두 번('매매 매매') ⑧ 페이지 오류
   자료: JD_GIT 저장소의 FETCH_HEAD(없으면 HEAD) — git show 로 읽어요(이 환경은 github.io 가 막혀 있음). 결과: /tmp/page-sweep/check-<씨앗>.json */
const fs = require('fs'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const { bigFit } = require('./fit');
const ROOT = path.join(__dirname, '..', '..'), JD = process.env.JD_GIT || '';
const N = +(process.argv[2] || 40), SEED = process.argv[3] || new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
if (!JD) { console.log('JD_GIT 이 없어 건너뜀(jangdaejang-data 저장소 경로)'); process.exit(0); }
const MEMO = new Map();
const gs = f => { if (MEMO.has(f)) return MEMO.get(f); let b = null; for (const ref of ['FETCH_HEAD', 'HEAD']) { try { b = execFileSync('git', ['-C', JD, 'show', ref + ':' + f], { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] }); break; } catch (e) {} } MEMO.set(f, b); return b; };
const J = f => { const b = gs(f); return b ? JSON.parse(b) : null; };
/* 씨앗 고정 난수(같은 날 같은 시험) */
let h = 2166136261; for (const c of SEED) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1e6) / 1e6; };
const pickOne = a => a[Math.floor(rnd() * a.length)];
const PY = 3.305785;
const eok = man => { const e = Math.floor(man / 10000), m = Math.round((man % 10000) / 100) * 100; return e ? e + '억' + (m ? ' ' + m.toLocaleString('ko-KR') : '') : m.toLocaleString('ko-KR') + '만'; };
const eokDot = man => (man / 10000).toFixed(1).replace(/\.0$/, '') + '억';

/* ---------- 시험 글 만들기 ---------- */
const IX = J('data/index.json'); if (!IX) { console.log('자료 index.json 을 못 읽음'); process.exit(1); }
const to = IX.months[IX.months.length - 1], ymAdd = (ym, k) => { let y = +ym.slice(0, 4), m = +ym.slice(4) + k; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return y + String(m).padStart(2, '0'); };
const from12 = ymAdd(to, -11);
const codes = Object.keys(IX.sgg).filter(c => gs('data/price/' + c + '.json') !== null || true);
const sidoOf = c => IX.sgg[c].sido, cases = [];
/* 시·도 고르게: 시·도마다 돌아가며 */
const bySido = {}; for (const c of Object.keys(IX.sgg)) (bySido[sidoOf(c)] = bySido[sidoOf(c)] || []).push(c);
const sidos = Object.keys(bySido).sort();
const STYLES = [
  x => `${x.dong} ${x.nm} ${x.py}평 ${eok(x.price)}`,
  x => `${x.gu} ${x.nm} ${x.py}평형 매매 ${eokDot(x.price)}`,
  x => `${x.dong} ${x.nm} 전용 ${x.area}㎡ ${x.floor}층 ${eok(x.price)}`,
  x => `[${x.dong}] ${x.nm} ${x.py}평 ${x.floor}/${x.top}층 급매 ${eok(x.price)} 융자없음`,
  x => `${x.nm} ${x.py}평 ${x.dong} 매매가 ${eok(x.price)} 남향 올수리`,
  x => `${x.gu} ${x.dong} ${x.nm} ${x.area}㎡ ${x.price.toLocaleString('ko-KR')}만원`,
];
const variant = nm => { let s = nm.replace(/\(.*?\)/g, '').trim(); const r = rnd();
  if (r < 0.25) s = s.replace(/e-?편한/g, '이편한').replace(/이-편한/g, '이편한');
  else if (r < 0.45) s = s.replace(/(\d+)차/, ' $1차').replace(/(\d+)단지/, ' $1단지');
  else if (r < 0.55 && !/아파트$/.test(s)) s += '아파트';
  return s.replace(/\s+/g, ' ').trim(); };
let guard = 0;
while (cases.length < N && guard++ < N * 40) {
  const sd = sidos[cases.length % sidos.length], code = pickOne(bySido[sd]);
  const P = J('data/price/' + code + '.json'); if (!P || !P.units) continue;
  const us = P.units.filter(u => Array.isArray(u[11]) && u[11].filter(t => String(t[0]).slice(0, 6) >= from12 && t[4] !== 1).length >= 2 && /㎡대$/.test(u[3]) && +u[4] >= 39 && +u[4] <= 170);
  if (!us.length) continue;
  const u = pickOne(us), tr = u[11].filter(t => String(t[0]).slice(0, 6) >= from12 && +t[1] > 0).map(t => t[3] / t[1]).sort((a, b) => a - b), med = Math.round((tr[(tr.length - 1) >> 1] + tr[tr.length >> 1]) / 2 * +u[4]);   /* 12/25: 화면처럼 ㎡당 가운데 값 × 전용(거래 2건이면 둘의 평균) — 큰 쪽 한 건 값을 썼더니 대구 신세계(5,500·1억 1,300)가 +41%로 잘못 실패 */
  const price = Math.round(med * (0.92 + rnd() * 0.16) / 100) * 100;
  const x = { code, sido: sd, gu: IX.sgg[code].name, dong: u[1], apt: u[2], nm: variant(u[2]), band: u[3], area: Math.round(+u[4]), py: Math.round(+u[4] / 0.755 / PY), floor: 2 + Math.floor(rnd() * 15), top: 20, price, med };
  x.top = x.floor + 3 + Math.floor(rnd() * 10);
  const st = Math.floor(rnd() * STYLES.length); x.style = st; x.text = STYLES[st](x);
  if (cases.some(c => c.apt === x.apt && c.code === x.code)) continue;
  cases.push(x);
}

if (process.env.ONLY) { const keep = process.env.ONLY.split('|'); for (let i = cases.length - 1; i >= 0; i--) if (!keep.some(k => cases[i].text.indexOf(k) >= 0)) cases.splice(i, 1); }
/* ---------- 화면 ---------- */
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
srv.listen(0, '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${srv.address().port}/jangdaejang-calc/check/`;
  const br = await pw.chromium.launch(), out = [];
  const ctx = await br.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'ko-KR', serviceWorkers: 'block' });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  for (const x of cases) {
    const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    const rec = Object.assign({}, x, { fails: [], warns: [] });
    try {
      await p.goto(base, { waitUntil: 'load' }); await sleep(600);
      await p.fill('textarea', x.text); await p.click('#pread');
      await p.waitForFunction(() => { const f = document.getElementById('formBox'), c = document.querySelector('#dres button[data-i]'); return (f && !f.hidden) || (c && !/찾는 중/.test((document.getElementById('msg') || {}).textContent || '')); }, null, { timeout: 25000 }).catch(() => {});
      await sleep(400);
      /* 바로 고른 단지도 후보 한 줄을 먼저 그린 뒤 평가 칸을 열어요 — 컴퓨터가 바쁘면 그 사이를 '직접 골라야 함'으로 잘못 셌음(12/21: 60건 중 30건 오판) → 평가 칸이 열리는지 잠깐 더 기다림 */
      await p.waitForFunction(() => { const f = document.getElementById('formBox'); return f && !f.hidden; }, null, { timeout: 4000 }).catch(() => {});
      /* 바로 고르지 않고 후보만 보여 주면: 사람처럼 맨 위 후보를 누르고, '직접 골라야 함'으로 셈 */
      /* 글을 쓴 사람은 자기 단지를 알아요 → 후보 중 진짜 단지가 있으면 그것을 누름(없으면 맨 위). 맨 위만 누르면 차수 없이 쓴 글('아중마을부영' → 3·5·6차)에서 시험 도구가 틀린 단지를 골라 놓고 실패로 셌음(12/22) */
      const manual = await p.evaluate(apt => { const f = document.getElementById('formBox'); if (f && !f.hidden) return 0; const c = [...document.querySelectorAll('#dres button[data-i]')]; if (c.length) { const i = c.findIndex(b => ((b.querySelector('b') || {}).textContent || '').trim() === apt); (c[i >= 0 ? i : 0]).click(); window.__pos = i; return i >= 0 ? c.length : -c.length; } return -1e9; }, x.apt);
      const pos = manual > 0 ? await p.evaluate(() => window.__pos) : 0;
      /* 글 이름이 괄호만 다른 여러 단지의 같은 이름('이매동 아름마을' → 건영·태영·풍림… 8곳)이면 앞 후보도 모두 글과 맞는 단지 — 순서는 실패가 아님(12/24) */
      const same = pos >= 3 ? await p.evaluate(([n, k]) => [...document.querySelectorAll('#dres button[data-i]')].slice(0, k).every(b => ((b.querySelector('b') || {}).textContent || '').replace(/\(.*?\)|\s/g, '') === n.replace(/\s/g, '')), [x.nm, pos]) : false;
      if (pos >= 3 && same) rec.warns.push('진짜 단지가 후보 ' + (pos + 1) + '번째(글 이름이 같은 이름 단지 여럿 — 앞 후보도 모두 같은 이름)');
      else if (pos >= 3) rec.fails.push('② 진짜 단지가 후보 ' + (pos + 1) + '번째(맨 위 셋 안에 없음 — 사람이 잘못 누르기 쉬움)');
      else if (pos > 0) rec.warns.push('진짜 단지가 후보 ' + (pos + 1) + '번째');
      if (manual < 0 && manual > -1e9) rec.fails.push('② 진짜 단지가 후보에 없음(후보 ' + (-manual) + '개)');
      if (manual !== 0 && manual > -1e9) { rec.warns.push('직접 골라야 함(후보 ' + Math.abs(manual) + '개)'); await p.waitForFunction(() => { const f = document.getElementById('formBox'); return f && !f.hidden; }, null, { timeout: 15000 }).catch(() => {}); }
      /* 고른 단지는 #picked 안 — 위 '이렇게 읽었어요'(#got)의 굵은 글자는 글에서 읽은 이름이라, 그것을 읽으면 엉뚱한 단지를 골라도 통과로 셌음(12/22) */
      const pick = await p.evaluate(() => { const f = document.getElementById('formBox'), pk = document.getElementById('picked') || f, hd = pk && pk.querySelector('b'), sm = pk && (pk.querySelector('.xchk') || pk.querySelector('b + small')), bd = document.getElementById('fBand');
        return { apt: hd ? hd.textContent.trim() : '', where: sm ? sm.textContent.replace(/^.*[(·]\s*/, '').replace(/\)\s*$/, '').trim() : '',   /* 12/23 디자인 개편(#552): 위치가 <small> → '✓ 주소·법정동 일치 (구 동)' 표시(.xchk) 안으로 옮겨짐 — 옛 자리만 읽어 60건 모두 '다른 곳 단지'로 잘못 셌음 */ band: bd ? bd.value : '', opts: bd && bd.options ? [...bd.options].map(o => o.textContent.trim()).filter(Boolean).slice(0, 8) : [], got: (document.getElementById('got') || {}).innerText || '', hint: ((f && f.querySelector('.hint')) || {}).textContent || '', msg: (document.getElementById('msg') || document.querySelector('.msg') || {}).innerText || '' }; });
      Object.assign(rec, { pApt: pick.apt, pWhere: pick.where, pBand: pick.band, got: pick.got.replace(/\s+/g, ' ').slice(0, 300) });
      if (pick.apt && !pick.band && pick.opts.length) {
        /* 화면이 평형을 비워 두고 '맞는 평형을 골라 주세요'만 띄우면: 사람처럼 자기 평형(글을 만든 평형)을 골라 주고 주의로 셈(12/25 — 안 고르면 '비교 결과 없음'으로 잘못 셌음) */
        const chose = await p.evaluate(want => { const bd = document.getElementById('fBand'); if (!bd || !bd.options) return ''; const o = [...bd.options].find(o => o.value && o.textContent.replace(/\u2060/g, '').includes(want)) || [...bd.options].find(o => o.value); if (!o) return ''; bd.value = o.value; bd.dispatchEvent(new Event('change', { bubbles: true })); return o.value; }, x.band);
        if (chose) { rec.warns.push('평형 직접 골라야 함(' + pick.opts.slice(1).map(t => t.replace(/\u2060/g, '').replace(/ \(전용 약[^)]*\)/, '')).join(' / ').slice(0, 90) + ')'); pick.band = chose; rec.pBand = chose; }
      }
      if (pick.apt) {
        /* 평형을 짐작만 했을 때 화면이 '선택한 평형이 맞아요' 확인을 받음 → 사람처럼 눌러 주고 주의로 셈(12/19 — 안 누르면 결과가 안 나와 '비교 결과 없음'으로 잘못 셌음) */
        if (await p.evaluate(() => { const c = document.getElementById('fBandConfirm'); if (c && !c.checked) { c.click(); return true; } return false; })) rec.warns.push('평형 확인 눌러야 함');
        await p.click('#evalBtn'); await sleep(2500);
        await p.waitForFunction(() => document.querySelector('#res .big'), null, { timeout: 15000 }).catch(() => {});
        const res = await p.evaluate(() => ({ big: ((document.querySelector('#res .big') || {}).innerText || '').trim(), basis: ((document.querySelector('#res .hd') || {}).innerText || '').replace(/\s+/g, ' ').slice(0, 400), peer: ((document.getElementById('peerBox') || {}).innerText || '').replace(/\s+/g, ' ').slice(0, 300), all: (document.getElementById('res') || {}).innerText || '', sw: document.documentElement.scrollWidth, W: document.documentElement.clientWidth, over: (() => { const W = document.documentElement.clientWidth, o = []; document.querySelectorAll('body *').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && r.right > W + 1 && !o.length) o.push((e.id ? '#' + e.id : e.tagName.toLowerCase()) + '.' + String(e.className).slice(0, 30) + ' ' + Math.round(r.right) + 'px "' + (e.textContent || '').trim().slice(0, 30) + '"'); }); return o[0] || ''; })() }));
        Object.assign(rec, { big: res.big, basis: res.basis, peer: res.peer });
        const m = /약 (\d+)% (낮은|높은)/.exec(res.big); rec.pct = m ? (m[2] === '높은' ? +m[1] : -m[1]) : (/비슷한/.test(res.big) ? 0 : null);
        if (res.sw > res.W + 1) rec.fails.push('⑥ 화면 가로 넘침 ' + res.sw + 'px — ' + res.over);
        const dup = /(매매|전세|월세|원|억|평형|전용)\s+\1(?=\s|$|[^가-힣])/.exec(res.all); if (dup) rec.fails.push("⑦ 같은 낱말 두 번 '" + dup[0] + "'");
        { const z = /\(0건, 전체 0건\)/.exec(res.all); if (z) rec.fails.push("⑨ 앞뒤 안 맞는 0건 표시 '" + z[0] + "'(12/29 원창주택)"); }
        if (rec.pct == null) rec.warns.push('⑤ 비교 결과 없음: ' + res.big.slice(0, 60));
        else if (Math.abs(rec.pct) > 40) rec.fails.push(`④ 최근 거래 근처(${eok(x.med)} 근처 ±8%)로 만든 가격인데 ${rec.pct}%`);
      } else rec.fails.push('⑤ 단지를 못 고름: ' + (pick.msg || '').slice(0, 80));
      if (pick.apt) {
        const wrote = x.dong.split(' ').filter(w => x.text.indexOf(w) >= 0);   // 글에 쓴 동·읍·면·리
        if (wrote.length && !wrote.every(w => (' ' + pick.where + ' ').indexOf(' ' + w + ' ') >= 0)) rec.fails.push(`① 글의 동(${wrote.join(' ')})과 다른 곳 단지(${pick.where} ${pick.apt})`);
        else if (!wrote.length && x.text.indexOf(x.gu) >= 0 && pick.where.indexOf(x.gu) < 0) rec.fails.push(`① 글의 시·군·구(${x.gu})와 다른 곳 단지(${pick.where} ${pick.apt})`);
        if (CK.nameScore(x.apt, pick.apt, x.dong) < 0.4 && pick.apt !== x.apt) rec.fails.push(`② 이름이 다른 단지(${pick.apt} ← ${x.apt})`);
        /* 'N평'(공급 평형)만 쓴 글은 자료에 공급면적이 없어 전용 비율(약 0.72~0.86)에 따라 두 평형이 다 맞을 수 있어요 → 화면이 '실제 전용면적을 확인해 주세요'를 띄웠으면 주의로만(12/19 — 30평 74㎡/84㎡) */
        if (pick.apt === x.apt && pick.band && pick.band !== x.band) { const m3 = `③ 평형 다름(${pick.band} ← ${x.band}, 글: ${/평/.test(x.text) ? x.py + '평' : x.area + '㎡'})`;
          if (/평/.test(x.text) && !/전용/.test(x.text) && /확인해 주세요/.test(pick.hint || '')) rec.warns.push(m3 + ' — 화면이 전용면적 확인 요청'); else rec.fails.push(m3); }
      }
    } catch (e) { rec.fails.push('시험 오류: ' + e.message.slice(0, 120)); }
    if (errs.length) rec.fails.push('⑧ 페이지 오류: ' + errs[0].slice(0, 120));
    await bigFit(p, 360, rec, 'check'); out.push(rec); await p.close();
    process.stdout.write(rec.fails.length ? '✗' : rec.warns.length ? '·' : '✓');
  }
  await br.close(); srv.close();
  const bad = out.filter(r => r.fails.length), warn = out.filter(r => !r.fails.length && r.warns.length);
  console.log(`\n매물 가격 확인 실사용 시험(${SEED}): ${out.length}건 중 통과 ${out.length - bad.length - warn.length} · 주의 ${warn.length} · 실패 ${bad.length}`);
  const cnt = {}; bad.forEach(r => r.fails.forEach(f => { const k = f.slice(0, 1); cnt[k] = (cnt[k] || 0) + 1; })); console.log('실패 종류:', JSON.stringify(cnt));
  const bySd = {}; out.forEach(r => { const s = bySd[r.sido] = bySd[r.sido] || [0, 0]; s[0]++; if (!r.fails.length) s[1]++; }); console.log('시·도별 통과:', Object.entries(bySd).map(([k, v]) => (/^(충청|경상|전라)(남|북)도$/.test(k) ? k[0] + k[2] : k.slice(0, 2)) + ' ' + v[1] + '/' + v[0]).join(' · '));
  bad.slice(0, 25).forEach(r => console.log(`  ✗ [${r.sido} ${r.gu}] 글: "${r.text}"\n     고른 단지: ${r.pApt || '-'} (${r.pWhere || '-'}, ${r.pBand || '-'}) · 결과: ${r.big || '-'}\n     → ${r.fails.join(' / ')}`));
  warn.slice(0, 10).forEach(r => console.log(`  · [${r.sido} ${r.gu}] "${r.text}" → ${r.warns.join(' / ')}`));
  fs.mkdirSync('/tmp/page-sweep', { recursive: true }); fs.writeFileSync('/tmp/page-sweep/check-' + SEED + '.json', JSON.stringify(out, null, 1));
  process.exit(0);
});
