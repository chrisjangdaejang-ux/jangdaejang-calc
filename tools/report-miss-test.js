/* 단지 리포트·단지 비교: 못 받은 자료를 '계약 없음·자료 없음'으로 적지 않음(2027-01-02) — 실행: node tools/report-miss-test.js
   실제 자료 모으기(load)를 그대로 돌리고 받기만 대역: 서울 강남 은마·경기 수원·충북 괴산 × 전월세·정비구역·위치를 하나씩 끊김 / 503 / 정말 없음(404) */
'use strict';
const fs = require('fs'), path = require('path'), FX = n => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/danji-report', n + '.json'), 'utf8'));
let ok = 0, bad = 0; const check = (n, c, x) => { if (c) ok++; else { bad++; console.log('✗ ' + n, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), around = (t, re) => { const m = re.exec(t); return m ? t.slice(Math.max(0, m.index - 40), m.index + 80) : ''; };
(async () => {
  const fresh = () => { for (const k of Object.keys(require.cache)) if (/danji-(report|compare)-core/.test(k)) delete require.cache[k]; const R = require('../assets/danji-report-core.js'); globalThis.JDJ_DRPT = R; return { R, C: require('../assets/danji-compare-core.js') }; };
  for (const n of ['gangnam', 'suwon', 'goesan']) { const D = FX(n), K = D.key, seoul = /^11/.test(K.code), key = [K.sd, K.code, K.dong, K.apt, K.band].map(encodeURIComponent).join('~');
    const run = async (re, mode) => { let hit = 0; globalThis.fetch = async u => { u = String(u); const p = u.split('/data/')[1] || u;
        if (re && re.test(p)) { hit++; if (mode === 'abort') throw new Error('끊김'); return { ok: false, status: mode, json: async () => null }; }
        const v = p === 'index.json' ? D.ix : /^price\/\d{5}/.test(p) ? D.price : /^rent\/\d{5}/.test(p) ? D.rent : p === 'rent/index.json' ? D.rentIx : /^life\//.test(p) ? D.life : /^poi\//.test(p) ? D.poi : /_xy/.test(p) ? D.xy : /redev\/zones/.test(p) ? D.zones : null; return v ? { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(v)) } : { ok: false, status: 404, json: async () => null }; };
      const { R, C } = fresh(), r = await R.load(key, { base: 'https://x/data/' }), c = await C.load([key, key.replace(/~[^~]*$/, m => m)], { base: 'https://x/data/' }).catch(e => ({ err: String(e) })); return { hit, r, t: r.err ? r.msg : text(R.html(r)), rows: r.err ? [] : C.rentRows({ rent: [{ has: !!r.rent, lost: !!(r.miss && r.miss.rent), jr: r.jr, label: '' }] }), c }; };
    const g = await run(null); check(`${n} 정상: 확인 못 함 글 없음`, !g.r.err && !/불러오지 못/.test(g.t) && !Object.values(g.r.miss).some(Boolean), g.r.miss);
    for (const m of ['abort', 503]) { const a = await run(/^rent\/(\d{5}|q\/)/, m); check(`${n} 전월세 ${m}: 비교표가 계약 없음이라 하지 않음`, a.hit >= 2 && a.r.miss.rent && !/계약 없음/.test(JSON.stringify(a.rows)) && /확인 못 함/.test(JSON.stringify(a.rows)), [a.hit, a.r.miss, a.rows.slice(1, 3)]);
      if (seoul) { const z = await run(/redev\/zones/, m); check(`${n} 정비구역 ${m}: 서울인데 '서울 자료만 있어요'라 하지 않음`, z.hit && /정비사업 단계 자료를 불러오지 못해/.test(z.t) && !/지금 서울시 자료만 있어요\. 이 지역은 미확인/.test(z.t), around(z.t, /정비사업 단계 자료/)); }
      const x = await run(/_xy/, m); check(`${n} 위치 ${m}: 위치 자료가 없다고 하지 않음`, x.hit && x.r.miss.xy && !/위치 자료가 없어/.test(x.t), around(x.t, /위치 자료/)); }
    const e = await run(/^rent\/(\d{5}|q\/)/, 404); check(`${n} 전월세 404(정말 없음): 예전처럼 계약 없음`, !e.r.miss.rent && /계약 없음/.test(JSON.stringify(e.rows)), e.rows.slice(1, 3)); }
  /* 같은 화면에서 서울 리포트의 정비구역 받기가 실패한 뒤 다른 지역을 열 때(ChatGPT #1044): 그 지역은 원래 서울 자료 대상이 아니라 '못 받음'이 아님 · 다시 받아지면 서울도 정상 */
  { const { R } = fresh(), key = D => [D.key.sd, D.key.code, D.key.dong, D.key.apt, D.key.band].map(encodeURIComponent).join('~'); let D = FX('gangnam'), down = true;
    globalThis.fetch = async u => { const p = String(u).split('/data/')[1]; if (/redev\/zones/.test(p) && down) throw new Error('끊김'); const v = p === 'index.json' ? D.ix : /^price\/\d{5}/.test(p) ? D.price : /^rent\/\d{5}/.test(p) ? D.rent : p === 'rent/index.json' ? D.rentIx : /^life\//.test(p) ? D.life : /^poi\//.test(p) ? D.poi : /_xy/.test(p) ? D.xy : /redev\/zones/.test(p) ? D.zones : null; return v ? { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(v)) } : { ok: false, status: 404, json: async () => null }; };
    const a = await R.load(key(D), { base: 'https://s/data/' }), G = D; D = FX('suwon'); const b = await R.load(key(D), { base: 'https://w/data/' }), b2 = await R.load(key(D), { base: 'https://s/data/' }); D = G; down = false; const c = await R.load(key(D), { base: 'https://s2/data/' });
    check('강남 실패 뒤 수원: 못 받음으로 번지지 않음', a.miss.zones && !b.miss.zones && !b2.miss.zones && /지금 서울시 자료만 있어요/.test(text(R.html(b))), [a.miss, b.miss, b2.miss]); check('다시 받아지면 강남도 정상', !c.miss.zones && c.redev.covered, c.miss); }
  console.log(`report-miss(리포트·비교 못 받음·없음 구분): ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('오류', e); process.exit(1); });
