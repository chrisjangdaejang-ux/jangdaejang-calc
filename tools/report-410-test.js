/* 오류·의견 보내기(12/28 대표 승인 #410) — 실제 화면(크로미움, 412 안드로이드·390 아이폰+카카오톡 글자) ↔ 실제 서버 코드(tools/agent-backend.gs 를 Node 가짜 시트·Drive 로)
   실행: node tools/report-410-test.js
   두세 번 터치(유형 칩 → [의견 보내기]) · 질문·답 전문 함께 보내기(기본 켬, 가림) · 사진 10장(장별 크게 보기·삭제, 합치지 않고 한 장씩 rptShot)
   12/28 ChatGPT 독립 QA 반례(8136517375 · 8136874687)를 모두 그대로 넣음:
   ① 같은 기기·같은 유형, 질문 A·B 각각 접수 → 2건 ② 각각 다른 사진 10장 → 2건·20장 ③ 첫 접수 응답만 끊김 → [다시 보내기] 같은 접수에 10장 이어서
   ④ '함께 보내기' 끄면 질문 칸·함께 보낸 내용 모두 없음(동의 기기·마지막 질문 B 가 있어도) ⑤ 켜면 고른 답의 질문 A 만(B 섞이지 않음)
   ⑥ 예전 서버(새 방식 모름) → 보내지 않고 글·사진·유형 그대로, 완료 표시 없음 ⑦ 공용 접수 창 10장 중 3번째 저장 실패 → 완료 아님·실패한 장만 다시 → 10장
   ⑧ 10장 중 3번째 끊김 → 9/10 표시 → 그 장만 다시 → 10장·서버 확인 · 긴 답 뒷부분 오류도 함께(생략 안내) · 판 v1/v2 는 화면이 실제로 쓰는 경로 */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const SIM = require('./report-gs-sim.js');
let ok = 0, bad = 0; const check = (n, c, d) => { if (c) ok++; else { bad++; console.log('  실패: ' + n, d !== undefined ? JSON.stringify(d).slice(0, 600) : ''); } };
const SRC = fs.readFileSync(path.join(__dirname, '..', 'assets', 'report.js'), 'utf8');
const CONSENT_VER = (/CONSENT_VER = '([^']+)'/.exec(SRC) || [])[1];
(async () => {
  let pw = null; try { pw = require(process.env.PLAYWRIGHT_PATH || 'playwright'); } catch (e) {}
  if (!pw) { console.log('playwright 없음 — 건너뜀'); console.log(`report-410: ${ok} 통과 · ${bad} 실패`); return; }
  const br = await pw.chromium.launch();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r410-'));
  /* 서로 다른 사진(색이 다른 작은 PNG) */
  const zlib = require('zlib');
  const png = (r, g, b) => { const crc = buf => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } c = 0xffffffff; for (const x of buf) c = t[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const ch = (ty, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(ty), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
    const W = 8, raw = Buffer.alloc((W * 3 + 1) * W); for (let y = 0; y < W; y++) { raw[y * (W * 3 + 1)] = 0; for (let x = 0; x < W; x++) { const o = y * (W * 3 + 1) + 1 + x * 3; raw[o] = r; raw[o + 1] = (g + x * 9) & 255; raw[o + 2] = (b + y * 7) & 255; } }
    const hd = Buffer.alloc(13); hd.writeUInt32BE(W, 0); hd.writeUInt32BE(W, 4); hd[8] = 8; hd[9] = 2;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', hd), ch('IDAT', zlib.deflateSync(raw)), ch('IEND', Buffer.alloc(0))]); };
  const pics = (tag, n) => Array.from({ length: n }, (x, i) => { const f = path.join(dir, tag + i + '.png'); fs.writeFileSync(f, png((i * 23 + tag.charCodeAt(0) * 5) & 255, i * 11, 200 - i * 9)); return f; });
  const QA = { mid: 'mA', q: 'qA', qt: '서울 잠실엘스 84㎡ 시세 알려줘', ans: '최근 3개월 30억 원이에요.', full: '최근 3개월 30억 원이에요.\n구분 | 값 |\n매매 | 30억 원 |\n문의 010-1234-5678 · a@b.co · 900101-1234567' };
  const QB = { mid: 'mB', q: 'qB', qt: '부산 해운대 아이파크 시세', ans: '최근 3개월 25억 원이에요.', full: '최근 3개월 25억 원이에요.' };
  for (const D of [{ n: 'android412', viewport: { width: 412, height: 915 } }, { n: 'iphone390', viewport: { width: 390, height: 844 }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.9.0' }]) {
    let failAt = null; const S = SIM.make({ failCreate: n => failAt ? failAt(n) : false });
    const ctx = await br.newContext({ viewport: D.viewport, isMobile: true, hasTouch: true, userAgent: D.userAgent }), pg = await ctx.newPage(), got = [];
    const net = { old: false, drop: {}, abort: {} };   // old: 예전 서버 · drop[action]: 서버는 처리하고 응답만 끊김 · abort['rptShot:3']: 그 장 요청이 서버에 닿지 않음
    await pg.route('https://script.google.com/**', r => { const b = JSON.parse(r.request().postData() || '{}'); got.push(b);
      if (net.abort[b.action + ':' + (b.k || '')] > 0) { net.abort[b.action + ':' + (b.k || '')]--; return r.abort(); }
      if (net.old && b.action === 'rptCaps') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, err: 'unknown' }) });
      if (b.action === 'rptAdd') delete S.props.RPT_DAY;   // 이 시험은 하루 한도(기기 5건)를 보지 않음 — 한도는 report-intake-test
      const out = S.G.rptDispatch(b);
      if (net.drop[b.action] > 0) { net.drop[b.action]--; return r.abort(); }
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(out) }); });
    await pg.route('https://jdj.test/**', r => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>내 비서</title></head><body><div id="chat"></div></body></html>' }));
    await pg.goto('https://jdj.test/jangdaejang-calc/assistant/');
    /* 동의한 기기 + 대화 기록: 질문 A → 답 A → 질문 B → 답 B (마지막 질문 = B) */
    await pg.evaluate(V => { localStorage.setItem('jdj_consent', JSON.stringify({ it: { fbtext: { on: true, ver: V } } })); localStorage.setItem('jdj_asst_thread', JSON.stringify({ v: 1, log: [{ who: 'me', id: 'qA', t: '서울 잠실엘스 84㎡ 시세 알려줘' }, { who: 'bot', id: 'mA', t: '30억' }, { who: 'me', id: 'qB', t: '부산 해운대 아이파크 시세' }, { who: 'bot', id: 'mB', t: '25억' }] })); window.JDJ_APPV = 'jdj-v999'; }, CONSENT_VER);
    await pg.addScriptTag({ content: SRC });
    const openA = o => pg.evaluate(x => { JDJ_REPORT.close(); JDJ_REPORT.answer(x); }, o);
    const rows = () => S.rows(), last = () => S.rows()[S.rows().length - 1];
    const T = () => pg.evaluate(() => document.getElementById('jrp') ? document.getElementById('jrp').innerText : '');
    const waitT = async re => { for (let i = 0; i < 60; i++) { const t = await T(); if (re.test(t)) return t; await pg.waitForTimeout(100); } return T(); };

    /* ── 처음 화면 ── */
    await openA(Object.assign({ ver: 'v2' }, QA));
    const t0 = await pg.evaluate(() => ({ h: document.getElementById('jrp-h').textContent, k: [...document.querySelectorAll('[data-k5]')].map(b => b.textContent), with: !!document.querySelector('.atc:checked'), go: document.querySelector('#jrp .go').disabled, note: document.querySelector('#jrp .note').textContent, pre: document.querySelector('#jrp .attp pre').textContent }));
    check(`${D.n}: 제목·유형 칩 5개·함께 보내기 기본 켬·유형 고르기 전 [의견 보내기] 잠김·회신 안내`, t0.h.indexOf('오류·의견 보내기') === 0 && t0.k.join('|') === '정보·수치 오류|지역·단지 오류|답변이 이상해요|화면이 불편해요|개선 제안' && t0.with && t0.go && /접수 후 처리 결과를 비서톡에서 알려드려요/.test(t0.note), t0);
    check(`${D.n}: [보낼 내용 보기] = 고른 질문 A·답 전문·판 v2(화면이 쓰는 경로)·전화·메일·주민번호 가림`, /\[질문\] 서울 잠실엘스/.test(t0.pre) && !/부산/.test(t0.pre) && /매매 \| 30억 원/.test(t0.pre) && /판 v2 · jdj-v999/.test(t0.pre) && !/1234-5678|a@b\.co|900101/.test(t0.pre), t0.pre);

    /* ── 사진 12장 → 10장 · 크게 보기 · 삭제 ── */
    await pg.setInputFiles('#jrp input[type=file]', pics('x', 12)); await pg.waitForTimeout(1200);
    check(`${D.n}: 사진 12장 골라도 10장만·안내`, await pg.locator('#jrp .pv .th').count() === 10 && /10장까지/.test(await pg.innerText('#jrp .msg')));
    await pg.click('#jrp .pv .th .big >> nth=0'); await pg.waitForTimeout(200);
    check(`${D.n}: 장별 크게 보기`, await pg.locator('#jrp-zoom img').count() === 1);
    await pg.click('#jrp-zoom .zd'); await pg.waitForTimeout(200);
    check(`${D.n}: 크게 보기에서 삭제 → 9장`, await pg.locator('#jrp .pv .th').count() === 9 && await pg.locator('#jrp-zoom').count() === 0);
    await pg.setInputFiles('#jrp input[type=file]', pics('y', 1)); await pg.waitForTimeout(600);
    if (process.env.SHOTS) { await pg.click('[data-k5="num"]'); await pg.screenshot({ path: path.join(process.env.SHOTS, `r410-${D.n}.png`), fullPage: true }); }

    /* ── ③ 첫 접수: 서버는 저장했는데 응답만 끊김 → [다시 보내기] → 같은 접수번호로 10장 이어서(새 줄 없음) ── */
    const n0 = rows().length; net.drop.rptAdd = 1;
    await pg.click('[data-k5="num"]'); await pg.click('#jrp .go');
    let tx = await waitT(/다시 보내기/);
    const f1 = await pg.evaluate(() => ({ go: document.querySelector('#jrp .go').textContent, n: document.querySelectorAll('#jrp .pv .th').length, sel: (document.querySelector('[data-k5][aria-checked=true]') || {}).dataset }));
    check(`${D.n}: ③ 응답 끊김 → 이유·[다시 보내기]·사진 10장·고른 유형 그대로(완료 아님)`, f1.go === '다시 보내기' && f1.n === 10 && f1.sel && f1.sel.k5 === 'num' && rows().length === n0 + 1 && !/접수번호/.test(tx), { f1, tx });
    await pg.click('#jrp .go'); tx = await waitT(/서버에 접수된 것을 확인했어요|보내지 못했어요/);
    const rA = last(), shotsA = S.G.rptShotsOf(rA[9]);
    check(`${D.n}: ③ 다시 보내기 = 같은 접수(1줄) · 10장 모두 저장 · '사진 10장 저장됨'·질문·답 함께 저장됨·서버 확인`, rows().length === n0 + 1 && shotsA.length === 10 && new Set(shotsA.map(x => x.k)).size === 10 && /접수번호 r[a-f0-9]{14} · 사진 10장 저장됨 · 질문·답 함께 저장됨/.test(tx) && /서버에 접수된 것을 확인했어요/.test(tx), { tx, n: shotsA.length });
    const addA = got.filter(x => x.action === 'rptAdd');
    check(`${D.n}: ③ 두 번 보낸 접수 몸통이 같은 요청 번호 · 사진은 몸통에 없음 · 예전 서버 확인 먼저(rptCaps)`, addA.length === 2 && addA[0].rq === addA[1].rq && /^[a-f0-9]{32}$/.test(addA[0].rq) && addA.every(x => !x.img && !x.imgs) && got.findIndex(x => x.action === 'rptCaps') < got.findIndex(x => x.action === 'rptAdd'));
    check(`${D.n}: ⑤ 켬 — 질문 칸 = 고른 답의 질문 A(마지막 질문 B 아님) · 함께 보낸 내용도 A · 가림`, rA[6] === '서울 잠실엘스 84㎡ 시세 알려줘' && /\[함께 보낸 질문·답\]/.test(rA[4]) && /\[질문\] 서울 잠실엘스/.test(rA[4]) && !/부산/.test(rA[4]) && !/1234-5678|a@b\.co|900101/.test(rA[4]) && /rp:talk/.test(rA[8]), rA.slice(4, 9));

    /* ── ① ② 같은 기기·같은 유형, 질문 B 의 답에도 사진 없이 / 사진 10장 각각 → 서로 다른 접수 ── */
    await openA(Object.assign({ ver: 'v2' }, QB)); await pg.click('[data-k5="num"]'); await pg.click('#jrp .go'); tx = await waitT(/서버에 접수된 것을 확인했어요|보내지 못했어요/);
    const rB = last();
    check(`${D.n}: ① 같은 기기·같은 유형만, 질문 B 답 → 새 접수(같은 내용을 이미 받았어요 아님) · 질문 칸 B`, rows().length === n0 + 2 && rB[0] !== rA[0] && rB[6] === '부산 해운대 아이파크 시세' && !/이미 받았어요/.test(tx), { tx, q: rB[6] });
    await openA(Object.assign({ ver: 'v2' }, QB)); await pg.click('[data-k5="num"]'); await pg.setInputFiles('#jrp input[type=file]', pics('z', 10)); await pg.waitForTimeout(1200);
    await pg.click('#jrp .go'); tx = await waitT(/서버에 접수된 것을 확인했어요|보내지 못했어요/);
    const rB2 = last();
    check(`${D.n}: ② 다른 사진 10장 묶음 → 또 새 접수 · 10장 따로 저장(합쳐서 20장)`, rows().length === n0 + 3 && rB2[0] !== rB[0] && S.G.rptShotsOf(rB2[9]).length === 10 && /사진 10장 저장됨/.test(tx), tx);

    /* ── ④ '함께 보내기' 끔 → 질문 칸·함께 보낸 내용 없음(동의 기기·마지막 질문 B 있어도) ── */
    await openA(Object.assign({ ver: 'v2' }, QA)); await pg.click('[data-k5="odd"]'); await pg.click('#jrp .atc'); await pg.click('#jrp .go'); tx = await waitT(/서버에 접수된 것을 확인했어요|보내지 못했어요/);
    const rOff = last(), bOff = got.filter(x => x.action === 'rptAdd').pop();
    check(`${D.n}: ④ 끔 — 몸통에 질문·답 없음(ctx.q 없음·qc 0) · 시트 질문 칸 비어 있음 · 내용에 질문·답 없음`, !bOff.att && !bOff.ctx.q && bOff.ctx.qc === 0 && rOff[6] === '' && !/함께 보낸 질문·답|잠실|부산/.test(rOff[4]) && !/질문·답/.test(tx), { ctx: bOff.ctx, q: rOff[6], t: rOff[4] });

    /* ── ⑥ 예전 서버(새 접수 방식 모름) → 보내지 않음·글·사진·유형 그대로·완료 아님 → 서버가 바뀐 뒤 다시 보내기 ── */
    net.old = true; const nOld = rows().length, addN = got.filter(x => x.action === 'rptAdd').length;
    await openA(Object.assign({ ver: 'v1' }, QA)); await pg.click('[data-k5="screen"]'); await pg.fill('#jrp-t', '표가 잘려요'); await pg.setInputFiles('#jrp input[type=file]', pics('o', 2)); await pg.waitForTimeout(800);
    await pg.click('#jrp .go'); tx = await waitT(/다시 보내기/);
    const o1 = await pg.evaluate(() => ({ t: document.getElementById('jrp-t').value, n: document.querySelectorAll('#jrp .pv .th').length, sel: (document.querySelector('[data-k5][aria-checked=true]') || {}).dataset, go: document.querySelector('#jrp .go').textContent }));
    check(`${D.n}: ⑥ 예전 서버 → 접수 안 보냄 · 안내 · 글·사진 2장·유형 그대로 · '잘 받았어요' 없음`, got.filter(x => x.action === 'rptAdd').length === addN && rows().length === nOld && /접수 창을 새로 바꾸는 중/.test(tx) && !/잘 받았어요|접수번호/.test(tx) && o1.t === '표가 잘려요' && o1.n === 2 && o1.sel && o1.sel.k5 === 'screen', { tx, o1 });
    net.old = false; await pg.click('#jrp .go'); tx = await waitT(/서버에 접수된 것을 확인했어요|보내지 못했어요/);
    check(`${D.n}: ⑥ 서버가 바뀐 뒤 다시 보내기 → 접수·사진 2장·판 v1(화면이 쓰는 경로)`, rows().length === nOld + 1 && S.G.rptShotsOf(last()[9]).length === 2 && /판 v1 · jdj-v999/.test(last()[4]) && /사진 2장 저장됨/.test(tx), tx);

    /* ── ⑧ 10장 중 3번째 요청이 끊김 → 9/10 · 실패 1장 표시 → 그 장만 다시 → 10장 ── */
    net.abort['rptShot:3'] = 1;
    await openA(Object.assign({ ver: 'v2' }, QA)); await pg.click('[data-k5="place"]'); await pg.setInputFiles('#jrp input[type=file]', pics('p', 10)); await pg.waitForTimeout(1200);
    await pg.click('#jrp .go'); tx = await waitT(/실패한 사진만 다시 보내기|서버에 접수된 것을 확인했어요/);
    if (process.env.SHOTS) await pg.screenshot({ path: path.join(process.env.SHOTS, `r410-${D.n}-fail.png`) });
    const v1 = await pg.evaluate(() => ({ t: document.getElementById('jrp').innerText, bad: document.querySelectorAll('#jrp .th.bad').length }));
    check(`${D.n}: ⑧ 3번째 실패 → '사진 9/10장 저장됨'·실패 1장 빨간 표시·[실패한 사진만 다시 보내기](완료 아님)`, /사진 9\/10장 저장됨/.test(v1.t) && v1.bad === 1 && /실패한 사진만 다시 보내기/.test(v1.t) && !/잘 받았어요/.test(v1.t), v1);
    const before = got.filter(x => x.action === 'rptShot').length;
    await pg.click('#jrp .go'); tx = await waitT(/사진 10장 저장됨|보내지 못했어요\. /);
    const re = got.filter(x => x.action === 'rptShot').slice(before);
    check(`${D.n}: ⑧ 다시 보내기는 3번째만 · 끝나면 '사진 10장 저장됨'·서버 확인`, re.length === 1 && re[0].k === 3 && /사진 10장 저장됨/.test(tx) && S.G.rptShotsOf(last()[9]).length === 10, { re: re.map(x => x.k), tx });

    /* ── ⑦ 공용 접수 창(화면 오른쪽 아래 의견 단추 → 잘못된 정보) 10장, 3번째 Drive 저장 실패 → 완료 아님 → 실패한 장만 → 10장 ── */
    let cnt = 0; failAt = () => (++cnt === 3);
    await pg.evaluate(() => { JDJ_REPORT.close(); JDJ_REPORT.open({ cat: 'wrong' }); });
    await pg.fill('#jrp-t', '대림4차 거래가가 틀려요'); await pg.setInputFiles('#jrp input[type=file]', pics('w', 10)); await pg.waitForTimeout(1200);
    const nW = rows().length; await pg.click('#jrp .go'); tx = await waitT(/실패한 사진만 다시 보내기|서버에 접수된 것을 확인했어요/);
    const w1 = await pg.evaluate(() => ({ t: document.getElementById('jrp').innerText, bad: document.querySelectorAll('#jrp .th.bad').length, go: document.querySelector('#jrp .go').textContent }));
    check(`${D.n}: ⑦ 공용 창 3번째 저장 실패 → '9/10장'·실패 표시·[실패한 사진만 다시 보내기]·완료 화면 아님`, rows().length === nW + 1 && S.G.rptShotsOf(last()[9]).length === 9 && /9\/10장 저장됨/.test(w1.t) && w1.bad === 1 && w1.go === '실패한 사진만 다시 보내기' && !/고마워요/.test(w1.t), w1);
    failAt = null; await pg.click('#jrp .go'); tx = await waitT(/서버에 접수된 것을 확인했어요/);
    check(`${D.n}: ⑦ 실패한 장만 다시 → 10장·완료 화면(접수번호·사진 10장 저장됨·서버 확인)`, S.G.rptShotsOf(last()[9]).length === 10 && rows().length === nW + 1 && /고마워요/.test(tx) && /사진 10장 저장됨/.test(tx), tx);

    /* ── 긴 답: 3,000자 넘으면 앞·끝을 남기고 생략 안내 — 답 끝의 오류 문장이 빠지지 않음 ── */
    const longA = '첫 문단: 일반 안내입니다.\n\n' + '가'.repeat(5000) + '\n\n두 번째 오류: 999억 원입니다.';
    await openA({ mid: 'mL', q: 'qA', qt: QA.qt, ans: '첫 문단: 일반 안내입니다.', full: longA, ver: 'v2' });
    const pre = await pg.evaluate(() => document.querySelector('#jrp .attp pre').textContent);
    check(`${D.n}: 긴 답 — 끝의 '999억 원' 오류 문장 남음 · '자 생략' 안내`, /두 번째 오류: 999억 원입니다/.test(pre) && /가운데 \d+자 생략/.test(pre) && pre.length <= 4000, pre.length);
    /* 아침 원고(질문 없음): 다른 질문을 붙이지 않음 */
    await openA({ mid: 'om1', q: '', qt: '', ans: '오늘 아침 소식', full: '오늘 아침 소식입니다. 1,587가구', om: 1, ver: 'v2' });
    const preO = await pg.evaluate(() => document.querySelector('#jrp .attp pre').textContent);
    check(`${D.n}: 아침 원고 — '[질문] 없음(아침 비서톡 원고)' · 다른 질문 안 붙음`, /\[질문\] 없음\(아침 비서톡 원고\)/.test(preO) && !/잠실|부산/.test(preO), preO);
    await ctx.close();
  }
  await br.close();
  console.log(`report-410: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('시험 오류', e); process.exit(1); });
