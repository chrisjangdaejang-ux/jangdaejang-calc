/* 실제 AI 시험 결과 가리기(tools/ai-live/pii-mask.js) 시험 — 지번·호수·전화·이메일은 가리고, 금액·날짜·건수·면적·층·시험 번호는 그대로.
   표본 주소는 만든 것(가상동·예시리)이에요. */
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const PM = require('./ai-live/pii-mask.js');
let n = 0; const eq = (a, b, m) => { assert.strictEqual(a, b, m); n++; }, ok = (c, m) => { assert.ok(c, m); n++; };
// 1) 지번·호수·전화·이메일 가림
eq(PM.mask('가상동 123-45 빌라'), '가상동 ○ 빌라', '동 + 번호-번호');
eq(PM.mask('예시리 산 12-3 (전용 3.3㎡)'), '예시리 ○ (전용 3.3㎡)', '산 지번');
eq(PM.mask('가상동434-2,3다세대주택'), '가상동○다세대주택', '쉼표 붙은 지번');
eq(PM.mask('| 가상동 156 | 제2종근린생활'), '| 가상동 ○ | 제2종근린생활', '동 + 본번만');
eq(PM.mask('101동 1203호 매물'), '○호 매물', '동·호수');
eq(PM.mask('문의 010-1234-5678'), '문의 ○', '휴대전화');
eq(PM.mask('메일 someone@example.com'), '메일 ○@○', '이메일');
eq(PM.mask('가상동 12번지'), '가상동 ○번지', '번지');
// 2) 금액·날짜·건수·층·면적·호선·시험 번호는 그대로
const keep = ['거래가 1억 2,300만 원', '2026-12-27 계약', '최근 3개월 10건', '10-15층', '전용 84.64㎡(25.6평)', '2호선·6호선', 's001-1 qa0408-1 S012-P05', '3.3㎡당 1,214만 원', '2025.11.24~2026.11.23', '61-85㎡'];
keep.forEach(s => eq(PM.mask(s), s, '그대로: ' + s));
// 3) JSON — 한글이 든 문자열만 가림(구조 값·열쇠는 그대로)
const j = { key: '11-110', run: 3, rows: [{ q: '가상동 123-45 시세?', text: '가상동 123-45 빌라는 1억 2,000만 원이에요', args: { code: '11-110' } }] };
const mj = JSON.parse(PM.maskFileText('result.json', JSON.stringify(j, null, 1)));
eq(mj.key, '11-110', '구조 값 그대로'); eq(mj.rows[0].args.code, '11-110', '도구 인자 코드 그대로');
eq(mj.rows[0].text, '가상동 ○ 빌라는 1억 2,000만 원이에요', '답 글 가림 · 금액 그대로');
// 3-2) 이름표 속 번지·단지 링크(12/29 ChatGPT #945 2차): 만든 값. 연도·면적·금액·호선은 그대로
{ const L = require('./ai-live/run.js').resBrief, AL = require('../assets/asst-lot.js'), AT = require('../assets/assistant-tools.js');
  eq(PM.mask('가상빌라(98) · 가상빌라(산 12-3) · 가상빌라(12-3번지)'), '가상빌라(○) · 가상빌라(○) · 가상빌라(○)', '이름 뒤 괄호 속 번지');
  ['가상아파트(2004) 84㎡(25평)', '2호선(강남역)', '전세 3억(중간값)', '거래 12건(3개월)'].forEach(x => eq(PM.mask(x), x, '그대로: ' + x));
  for (const jb of ['9876', '9876-4321', '산 12-3']) { const h = AT.danjiHref({ code: '99999', dong: '가상동', apt: '가상아파트', jibun: jb, band: '84㎡대' }, '84㎡대'), r = L([{ tool: 'budget', args: {}, r: { ok: true, value: { price: 30000, code: '99999', alts: [{ href: h, station: '가상역' }] } } }]), z = JSON.stringify(r) + PM.maskFileText('result.json', JSON.stringify({ rows: [{ res: r, links: [h] }] })); const d = decodeURIComponent(z.replace(/%(?![0-9A-F]{2})/gi, ''));
    ok(!/9876|4321|12-3/.test(z + d) && /30000/.test(z) && /99999/.test(z), '단지 링크의 번지: ' + jb + ' ' + z); }
  const E = { loadNR: async f => (f === 'villa' ? { b: [{ d: '가상동', j: '9876', n: '가상빌라', tr: [[20261214, 30000, 84, 0, 4]] }, { d: '가상동', j: '2004', n: '가상빌라', tr: [[20261214, 31000, 59, 0, 3]] }] } : null) }, run = AL.DEFS && AL.DEFS.lot_lookup;
  global.__q = Promise.resolve(run.run({ code: '99999', dong: '가상동', name: '가상빌라' }, E)).then(async x => { const raw = JSON.stringify(x), r = L([{ tool: 'lot_lookup', args: { name: '가상빌라' }, r: x }]), got = []; ok(/9876/.test(raw), '실제 도구 결과에는 번지가 있음(시험이 헛돌지 않음)');
    await require('./ai-live/sim.js').judgeTurn('k'.repeat(30), { name: 'x', facts: 'y' }, [], '가상 건물 시세?', { text: '가상빌라(9876)는 3억이에요', res: r }, '', async (u, o) => { got.push(String(o.body)); return { ok: true, json: async () => ({ output: [], usage: {} }) }; }, {}).catch(() => 0);
    const all = [JSON.stringify(r), PM.maskFileText('result.json', JSON.stringify({ rows: [{ res: r, text: '가상빌라(9876)는 3억이에요' }] })), got.join()]; ok(all.every(z => z && !/9876|\(2004\)/.test(z)) && /3억/.test(all[0]) && /84/.test(all[0]), '건물 찾기 결과: 기록·공개 파일·채점 입력 모두 번지 없음: ' + all[0].slice(0, 300)); process.stdout.write('건물 찾기 확인 통과\n'); }).catch(e => { process.stdout.write('FAIL ' + e.message + '\n'); process.exitCode = 1; }); }
// 3-3) 실제 건물 찾기 결과의 모든 주소 표현(12/29 ChatGPT #945 3차): 동·리·읍·면·산·부번, 이름 없는 건물, 여러 후보, 연도처럼 보이는 본번
{ const L = require('./ai-live/run.js').resBrief, run = require('../assets/asst-lot.js').DEFS.lot_lookup.run, SIMx = require('./ai-live/sim.js');
  global.__r = (async () => { let c = 0; for (const [dong, jb, nm] of [['가상동', '9876', ''], ['가상리', '9876', ''], ['가상읍', '9876', ''], ['가상면', '9876', ''], ['가상동', '산9876', ''], ['가상동', '9876-4321', ''], ['가상1동', '9876', ''], ['가상동', '2004', '가상빌라'], ['가상리', '산9876-4321', '가상빌라']]) {
    const E = { loadNR: async f => (f === 'villa' ? { b: [{ d: dong, j: jb, n: nm, tr: [[20261214, 30000, 84, 0, 4]] }, { d: dong, j: jb.replace(/\d+/, '8765'), n: nm, tr: [[20261213, 31000, 59, 0, 3]] }] } : null) }, a = nm ? { code: '99999', dong, name: nm } : { code: '99999', dong, jibun: jb }, x = await run(a, E); assert.ok(x.ok && /9876|2004/.test(JSON.stringify(x)), '시험이 헛돌지 않음 ' + dong + jb);
    const r = L([{ tool: 'lot_lookup', args: a, r: x }]), say = `${dong} ${nm || '건물'}(${jb})은 3억 원, ${dong} ${jb} — 84㎡예요. 2021년 준공, 2호선 도보 5분`, got = [];
    await SIMx.judgeTurn('k'.repeat(30), { name: 'x', facts: 'y' }, [], '시세?', { text: say, res: r }, '', async (u, o) => { got.push(String(o.body)); return { ok: true, json: async () => ({ output: [], usage: {} }) }; }, {}).catch(() => 0);
    const all = [JSON.stringify(r), PM.maskFileText('result.json', JSON.stringify({ rows: [{ res: r, text: say }] })), PM.mask('기록: ' + say), got.join()];
    all.forEach((z, i) => assert.ok(z && !/9876|4321|8765|(?<!\d)2004(?!\d)/.test(z), `번지 남음 ${dong} ${jb} 경계${i}: ${(z.match(/.{40}(9876|4321|8765|2004).{20}/) || [z.slice(0, 200)])[0]}`));
    assert.ok(/30000|3억/.test(all[0]) && /84/.test(all[0]) && /99999/.test(all[0]) && /3억 원/.test(all[1]) && /84㎡/.test(all[1]) && /2021년 준공, 2호선 도보 5분/.test(all[2]), '금액·면적·코드·연도·호선 유지 ' + dong + jb); c++; }
    /* 4차: 'N가' 땅 이름 · 다른 건물의 준공 연도 · 링크로만 나온 번지 */
    const four = async (tool, a, x, say) => { const r = L([{ tool, args: a, r: x }]), got = []; await SIMx.judgeTurn('k'.repeat(30), { name: 'x', facts: 'y' }, [], '시세?', { text: say, res: r }, '', async (u, o) => { got.push(JSON.parse(o.body)); return { ok: true, json: async () => ({ output: [], usage: {} }) }; }, {}).catch(() => 0); return [JSON.stringify(r), PM.maskFileText('result.json', JSON.stringify({ rows: [{ res: r, text: say }] })), PM.mask('기록: ' + say), JSON.stringify(got[0])]; };
    const vil = (d, n, j, y) => ({ loadNR: async f => (f === 'villa' ? { b: [{ d, j, n, y, tr: [[20261214, 30000, 84, 0, 4]] }] } : null) }), look = async (d, n, j, y) => { const a = { code: '99999', dong: d, name: n }; return [a, await run(a, vil(d, n, j, y))]; };
    for (const d of ['가상동2가', '가상동 2가']) { const [a, x] = await look(d, '가상빌라', '9876', 1998), z = await four('lot_lookup', a, x, `${d} 가상빌라(9876)는 3억 원, 준공(1998)`); assert.ok(z.every(q => q.includes(d) && !/9876/.test(q)), 'N가 땅 이름 유지 ' + d + ' ' + z.map(q => q.includes(d)) + z[0].slice(0, 200)); }
    { const say = '둘째빌라는 준공(1998), 매매 3억 원, 전용 84㎡예요', [a2, x2] = await look('다른동', '둘째빌라', '8765', 1998), z1 = await four('lot_lookup', a2, x2, say), [a1, x1] = await look('가상동', '첫째빌라', '1998', 2015), z0 = await four('lot_lookup', a1, x1, '가상동 첫째빌라(1998)는 3억, 가상동 1998 — 준공(2015)'), z2 = await four('lot_lookup', a2, x2, say);
      assert.ok(z1.slice(1).every(q => q.includes('준공(1998)')) && JSON.stringify(z1) === JSON.stringify(z2), '다른 건물의 번지가 연도를 지우지 않음 · 차례 무관'); assert.ok(z0.slice(1).every(q => !/첫째빌라\(1998\)|가상동 1998/.test(q) && q.includes('준공(2015)')), '그 건물의 번지는 가림 ' + z0[2]); }
    for (const d of ['가상동 2가', '가상동2가']) for (const jb of ['9876', '2008', '산9876', '9876-4321']) { const a = { code: '99999', dong: d, jibun: jb }, x = await run(a, vil(d, '', jb, 2015)), z = await four('lot_lookup', a, x, `${d} ${jb} — 시세는 3억 원, 전용 84㎡, 준공(2015)이에요`); assert.ok(x.ok && z.every(q => q.includes(d) && !/9876|4321|(?<!\d)2008/.test(q)) && z.slice(1).every(q => /3억 원, 전용 84㎡, 준공\(2015\)/.test(q)), "'2가' 뒤 번지 " + d + ' ' + jb + ' ' + z[0].slice(0, 260) + z[2]); }
    { const say = '다른동 같은이름빌라(1998) 준공, 매매 3억 원', [a2, x2] = await look('다른동', '같은이름빌라', '8765', 1998), z1 = await four('lot_lookup', a2, x2, say), [a1, x1] = await look('가상동', '같은이름빌라', '1998', 2015), z0 = await four('lot_lookup', a1, x1, '가상동 같은이름빌라(1998)는 3억, 준공(2015)'), z2 = await four('lot_lookup', a2, x2, say);
      assert.ok(z1.slice(1).every(q => q.includes(say)) && JSON.stringify(z1) === JSON.stringify(z2), '이름이 같은 다른 동 건물의 준공 연도 유지 ' + z2[2]); assert.ok(z0.slice(1).every(q => !/같은이름빌라\(1998\)/.test(q) && /준공\(2015\)/.test(q)), '그 동의 번지는 가림'); }
    /* 6차: 주소가 실패 안내에 되풀이됨(실제 parcel_info) · 동 이름까지 같은 다른 시·군·구 · 대화마다 따로 기억 */
    for (const ad of ['가상시 가상구 가상로 9876 (가상동)', '가상시 가상구 가상로 2008 — 건물', '가상시 가상구 가상길 9876-4321', '가상시 가상구 가상동 9876']) { const x = await require('../assets/assistant-tools.js').TOOLS.parcel_info.run({ addr: ad }, { parcelLegacy: true, landAddr: async () => ({ ok: false, err: 'notfound' }) }), z = await four('parcel_info', { addr: ad }, x, `${ad} 주소를 찾지 못했어요. 기준으로 84㎡, 3억 원`); assert.ok(/9876|2008/.test(JSON.stringify(x)) && z.every(q => !/9876|4321|(?<!\d)2008/.test(q)) && z.slice(1).every(q => /기준으로 84㎡, 3억 원/.test(q)), '실패 안내 속 주소 ' + ad + ' ' + z[0] + z[2]); }
    { const say = '가상시 가상구 중앙동 같은이름빌라(1998) 준공, 매매 3억 원', [a2, x2] = await look('중앙동', '같은이름빌라', '8765', 1998), z1 = await four('lot_lookup', a2, x2, say), [a1, x1] = await look('중앙동', '같은이름빌라', '1998', 2015); await four('lot_lookup', a1, x1, '중앙동 같은이름빌라(1998)'); const z2 = await four('lot_lookup', a2, x2, say); assert.ok(z1.slice(1).every(q => q.includes(say)) && JSON.stringify(z1) === JSON.stringify(z2), '동 이름까지 같아도 다른 대화의 번지는 영향 없음 ' + z2[2]);
      const A9 = new Set(), B9 = new Set(); L([{ tool: 'lot_lookup', args: a1, r: x1 }], A9); L([{ tool: 'lot_lookup', args: a2, r: x2 }], B9); const mr = c => PM.use(c, () => PM.maskValue({ text: say })).text; assert.ok(/\(○\)/.test(mr(A9)) && mr(B9) === say && mr(A9) !== say, '두 대화를 함께 돌려도 기억이 섞이지 않음'); }
    { const AT9 = require('../assets/assistant-tools.js'), h = AT9.danjiHref({ code: '99999', dong: '가상동', apt: '두번째아파트', jibun: '2007', band: '84㎡대' }, '84㎡대'), z = await four('budget', {}, { ok: true, value: { alts: [{ href: h }], price: 30000 } }, '가상동 두번째아파트(2007)는 3억이에요. 가상아파트(2007) 준공'); assert.ok(z.slice(1).every(q => !/두번째아파트\(2007\)/.test(q) && q.includes('가상아파트(2007) 준공')), '링크로만 나온 번지도 그 이름 뒤에서 가림 ' + z[2]); }
    ['최근 3개월 거래 12건', '강동구 아파트 84㎡ 3억 2,000만 원', '신길동 3억 원대', '성수동 2가', '보증금이면 4%', '가상아파트(1998) 준공'].forEach(z => eq(PM.mask(z), z, '그대로: ' + z)); process.stdout.write('주소 표현 ' + c + '종 × 네 경계 통과\n'); })().catch(e => { process.stdout.write('FAIL ' + e.message + '\n'); process.exitCode = 1; }); }
// 3-1) 칸 이름으로 가림(12/29 ChatGPT #945): 숫자만 든 지번·PNU·호수·연락처 — 만든 값. 지역 코드·금액·면적·날짜·기록부 열쇠는 그대로
{ const P19 = '9999900000101230045', v = { sid: 'S14441-P03', i: 3, seed: '2026-12-29#14440', key: '11-110', matrix: { '11-110': 2 }, res: [{ tool: 'lot_lookup', args: { jibun: '123-45', code: '11680', pnu: P19, dong: '가상동', months: 6, price: 98000, area: 84.99 }, r: JSON.stringify({ ok: true, asOf: '2026-12-28', value: { jibun: '산 12-3', lot: 156, ho: 1203, PNU: P19, addr: '가상로 12-3', road_addr: ['예시길 45', '가상동 123-45'], tel: '02-123-4567', email: 'a@example.com', other: '77-8', rows: ['거래 수 12건', '10-15층'], price: '1억 2,000만', code: '11680', [P19]: { n: 1 } } }) }], text: '답' };
  const m = PM.maskValue(v), s = JSON.stringify(m), r = JSON.parse(m.res[0].r);
  ok(!/123-45|12-3\b|99999000001|1203|156|02-123|example\.com|77-8|예시길 45/.test(s), '지번·PNU·호수·전화·이메일·이름 모르는 칸의 번지 모두 가림: ' + s);
  ok(m.res[0].args.code === '11680' && m.res[0].args.months === 6 && m.res[0].args.price === 98000 && m.res[0].args.area === 84.99 && r.asOf === '2026-12-28' && r.value.code === '11680' && r.value.price === '1억 2,000만' && r.value.rows.join() === '거래 수 12건,10-15층', '지역 코드·개월·금액·면적·날짜·층은 그대로');
  ok(m.sid === v.sid && m.i === 3 && m.seed === v.seed && m.key === '11-110' && m.matrix['11-110'] === 2, '이어 하기 번호·시드·기록부 열쇠는 그대로');
  ok(!/123-45|99999000001/.test(PM.maskFileText('result.json', JSON.stringify(v, null, 1))), '파일로 쓸 때도 가림');
  const RL = require('./ai-live/run.js').resBrief([{ tool: 'x', args: v.res[0].args, r: JSON.parse(v.res[0].r) }]); ok(!/123-45|99999000001|1203/.test(JSON.stringify(RL)) && /11680/.test(JSON.stringify(RL)), '기록·채점으로 나가는 도구 결과');
  const got = []; global.__p = require('./ai-live/sim.js').judgeTurn('k'.repeat(30), { name: 'x', facts: 'y' }, [{ r: 'u', t: '가상동 123-45 얼마예요' }], '가상동 123-45 전화는 010-1234-5678', { text: '가상동 123-45 빌라는 1억 2,000만 원이에요', res: RL }, '', async (u, o) => { got.push(String(o.body)); return { ok: true, json: async () => ({ output: [], usage: {} }) }; }, {}).catch(() => 0).then(() => { ok(got.length > 0 && !/123-45|1234-5678|99999000001/.test(got.join()) && /1억 2,000만 원/.test(got.join()) && /11680/.test(got.join()), '밖으로 보내는 채점 입력도 가림(금액·지역 코드 그대로)'); process.stdout.write(`채점 입력 확인 포함 ${n}개 통과\n`); }).catch(e => { process.stdout.write('FAIL ' + e.message + '\n'); process.exitCode = 1; }); }
// 4) install: out 안 파일·로그는 가림, 원문은 out 밖 raw 에만(워크플로는 out 만 올림)
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pii-')), out = path.join(tmp, 'out'), raw = path.join(tmp, 'ai-live-raw'); fs.mkdirSync(out);
const logs = []; const L0 = console.log; console.log = (...a) => logs.push(a.join(' '));
PM.install({ out, raw });
fs.writeFileSync(path.join(out, 'summary.md'), '답: 가상동 123-45 · 2억 원');
fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify(j, null, 1));
fs.writeFileSync(path.join(tmp, 'other.md'), '가상동 123-45');   // out 밖은 건드리지 않음
console.log('답: 가상동 123-45 · 2억 원');
console.log = L0;
eq(fs.readFileSync(path.join(out, 'summary.md'), 'utf8'), '답: 가상동 ○ · 2억 원', 'out 의 md 가림');
ok(!/123-45/.test(fs.readFileSync(path.join(out, 'result.json'), 'utf8')), 'out 의 json 가림');
ok(/123-45/.test(fs.readFileSync(path.join(raw, 'summary.md'), 'utf8')), '원문은 raw(out 밖)에만');
ok(!fs.existsSync(path.join(out, 'ai-live-raw')), 'raw 는 out 안에 없음');
eq(fs.readFileSync(path.join(tmp, 'other.md'), 'utf8'), '가상동 123-45', 'out 밖 파일은 그대로');
ok(logs.some(x => x === '답: 가상동 ○ · 2억 원'), '실행 기록(로그)도 가림');
assert.throws(() => PM.install({ out, raw: path.join(out, 'raw') }), /out 밖/, 'raw 를 out 안에 두면 막음'); n++;
/* 1/2: 기록부 지문(sha256 16진수 64자) 안의 19자리 숫자를 PNU 로 보고 가리던 것(run 53084413742) */
{ const d = '9b49336cf7d59503f1c8405837ea70c6bc202b2f8e3bc1234567890123456789'.slice(0, 64);
  eq(PM.maskValue({ digest: d }).digest, d, '지문 칸은 그대로');
  eq(PM.maskValue({ sha256: d }).sha256, d, 'sha256 칸도 그대로');
  eq(PM.maskValue({ recheck: { pending: [{ digest: d }] } }).recheck.pending[0].digest, d, '기록부 안 지문 그대로');
  const P = '1168010100100010000', v = 'abcdefabcdef' + P + 'abcde';   // ChatGPT 1/2 반례
  const has19 = x => /\d{19}/.test(JSON.stringify(x));
  for (const o of [{ res: { opaque: v } }, { res: { addr: v } }, { memo: v }, { x: d }, { res: { digest: d } }, { digest: d.toUpperCase() }, { digest: 'a'.repeat(45) + P }])
    ok(o.digest === 'a'.repeat(45) + P ? !has19(PM.maskValue(o)) === false : !has19(PM.maskValue(o)), '지문 칸·소문자 64자 아니면 19자리 숫자 가림: ' + Object.keys(o)[0] + ' ' + JSON.stringify(o).length);
  eq(PM.maskValue({ memo: '필지 1168010100100010000 확인' }).memo.includes('1168010100100010000'), false, 'PNU 는 여전히 가림');
  eq(PM.maskValue({ pnu: '1168010100100010000' }).pnu, '○', 'pnu 칸 가림 그대로'); }
console.log(`ai-live pii-mask 시험 ${n}개 통과`);
