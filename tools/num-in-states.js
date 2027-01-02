/* 숫자 칸이 로그인·저장된 자료·동작 뒤에만 생기는 화면을 여는 방법(tools/num-in-screen-test.js 가 씀). 모두 가짜이고 시험 브라우저 안에서만 씀 — 실제 서버·계정·자료로는 아무것도 보내지 않음.
   화면: [{ n 이름, q 주소 뒤, ls·ss 저장 자료, api { 요청 이름: 답 }, act 칸이 나올 때까지 하는 동작 }]. NONE = 코드로 보아 숫자 칸이 생기지 않는 화면(까닭) */
'use strict';
const path = require('path'), S = 'a'.repeat(64), H64 = 'b'.repeat(64), auth = { jdj_auth: JSON.stringify({ s: S, nick: '시험', exp: Date.now() + 9e9 }) }, reg = path.join(__dirname, 'fixtures', 'reg-sample-a.pdf');
const home = { sd: 's00', code: '11710', dong: '가락동', jibun: '913', apt: '헬리오시티', band: '84㎡대', bp: 150000, bd: '2022-05', t: '2026-01-01' };
const mine = { jdj_myhome: JSON.stringify({ v: 1, list: [home] }) }, NO = '2026000640', W = (p, n) => p.waitForTimeout(n || 1500), enc = a => a.map(v => encodeURIComponent(v).replace(/~/g, '%7E').replace(/!/g, '%21')).join('~'), key = enc(['s00', '11710', '가락동', '헬리오시티', '84㎡대']), cykey = enc(['s08', '41220', '고덕동', '힐스테이트 고덕엘리스트 A31BL', 'cy' + NO]);
const pro = { id: 'P1', kn: '세무사', name: '시험', org: '시험 사무소', no: '1', area: '서울', years: 3, st: '확인', applied: '2026-12-01', hearts: 0 };
const mv = { id: 'MVP1', name: '시험이사', ceo: '시험', biz: '000-00-00000', permitKind: '허가', permit: '1', tel: '02-000-0000', gus: [{ g: '11710', n: '송파구' }], st: '이용', points: 100000, free: 3, rating: null, rn: 0, warn: 0, resp: null, contract: null, applied: '2026-12-01', mail: 't@example.com' };
const order = { orderId: 'T1', product: 'single', names: '헬리오시티 84㎡대', paidAt: '2026-12-31', viewed: true, firstViewAt: '2026-12-31', expires: '2027-12-31', amount: 0, left: 30 };
const upload = async p => { await W(p, 2500); await p.locator('#regup input[type=file]').first().setInputFiles(reg); await W(p, 7000); };
/* 길잡이 양식: 숫자를 묻는 질문을 모두 한 번 이상 보도록 상황을 고름 + 집 찾기·재개발 전용 화면 */
const G = require('../assets/guide/scenarios.json'), NUMQ = Object.keys(G.q).filter(k => ['money', 'num', 'houses'].indexOf(G.q[k].type) >= 0);
/* 질문은 많아야 네 단계로 나눠 한 단계씩 나옴 → '이어서 하기' 저장 자료로 그 단계를 바로 엶. 앞 답에 따라 나오는 질문(cond)은 그 답을 넣어 둠 */
const FLOW = (() => { const left = new Set(NUMQ), out = []; G.sc.forEach(x => { if (x.ext) { if (!out.some(o => o.ext === x.ext)) out.push({ n: x.id, ext: x.ext, q: '?s=' + x.id }); return; }
  const a = {}, cond = x.cond || {}; Object.values(cond).forEach(c => { a[c[0]] = c[1]; }); const todo = (x.ask || []).filter(k => a[k] == null), per = Math.max(1, Math.ceil(todo.length / 4));
  for (let i = 0, si = 0; i < todo.length; i += per, si++) { const now = todo.slice(i, i + per).filter(k => left.has(k)); if (!now.length) continue; now.forEach(k => left.delete(k)); out.push({ n: x.id + ' ' + (si + 1) + '단계', want: now, q: '?s=' + x.id + '&resume=1', ls: { jdj_guide: JSON.stringify({ cur: { s: x.id, a, si, t: Date.now() } }) } }); } });
  return { out: out.map(o => Object.assign(o, { act: p => W(p, 6000) })), left: [...left] }; })();
const STATES = {
  'counsel/admin': [{ ls: Object.assign({ jdj_cs_preview: '1' }, auth), q: '?preview=counsel', api: { csAdminQueue: { cfg: {}, fresh: [], holdQ: [], holdA: [], repQ: [], repA: [], pros: [], rooms: [], refunds: [], autoRefunds: [], seeds: [], prosOk: [pro] } } }],
  'counsel/expert': [{ ls: Object.assign({ jdj_cs_preview: '1' }, auth), q: '?preview=counsel', api: { csProMine: { pro: null } } }],
  'counsel/chat': [{ ls: Object.assign({ jdj_cs_preview: '1' }, auth), q: '?preview=counsel&id=R0123456789', api: { csRoom: { n: 0, st: '진행', msgs: [], room: { id: 'R0123456789', st: '진행', side: 'q', sent: false, mail: false, other: { name: '시험', kn: '세무사', org: '시험 사무소' }, q: { title: '시험 질문', id: 'Q1' } } } }, act: async p => { await W(p, 2000); await p.click('#ct', { timeout: 4000 }); await W(p, 600); } }],
  'move': [{ ls: Object.assign({ jdj_mv_preview: '1' }, auth), q: '?preview=move', api: { mvConfig: { open: false, preview: true }, mvMine: { list: [] } } }],
  'move/partner': [{ ls: Object.assign({ jdj_mv_preview: '1' }, auth), q: '?preview=move', api: { mvConfig: { open: false, preview: true, agree: { privacy: '시험 동의' } }, mvPartner: { me: null } } }],
  'move/admin': [{ ls: Object.assign({ jdj_mv_preview: '1' }, auth), q: '?preview=move', api: { mvAdminQueue: { open: false, week: {}, settings: {}, apps: [], reports: [], low: [], live: [mv], tpl: { strike: [{ k: 'a', name: '가', body: '나' }], ban: [{ k: 'a', name: '가', body: '나' }] }, log: [], blacks: [], leads: [] } } }],
  'ad/console': [{ ls: Object.assign({ jdj_leads_pv: 'live' }, auth), api: { leadAdv: { admin: true, adv: { id: 'V1', co: '시험 회사', credit: 0, trial: 3, ads: [], chat: false }, list: [], leads: [], report: [], price: null, rules: null, pay: false }, leadAdminExc: { list: [] } } }],
  'agent/pro/reg': [{ ls: Object.assign({ jdj_pt_preview: '1' }, auth), q: '?preview=pro', act: upload }],
  'jeonse/guard': [{ act: upload }],
  'assistant': [{ n: '서류 올리기', act: async p => { await W(p, 5000); await p.evaluate(() => window.JDJ_ATTACH.open()); await W(p, 1200); await p.locator('input[data-in=file]').setInputFiles(reg); await W(p, 5000); await p.click('[data-act=read]', { timeout: 15000 }); await p.waitForSelector('[data-ri],[data-cmb]', { timeout: 40000, state: 'attached' }); await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); } }],
  'solve': FLOW.out,
  'mine': [{ n: '내 집', ls: mine, act: async p => { await W(p, 7000); await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); }); await W(p, 1500); } }],
  'mine/calendar': [{ ls: Object.assign({ jdj_cal: JSON.stringify({ h: { [require('../assets/mine-core.js').homeId(home)]: { t: 'jeonse', cs: '2025-06-01', ce: '2027-06-01', ta: { on: true, areas: [{ g: '11710', d: '가락동' }], ty: 'a', band: '84㎡대', buy: true } } }, n: 1 }) }, mine), act: async p => { await W(p, 5000); } }],
  'my/report': [{ ls: mine, act: async p => { await W(p, 7000); } }],
  'brief/manage': [{ ls: auth, api: { briefMine: { subs: [{ active: true, tier: 'brief', state: '이용', start: '2026-12-01', end: '2027-02-01', left: 20, orderId: 'T1' }], channels: {}, brief: { areas: [{ g: '11710', n: '송파구' }], apts: [], cy: {} }, mail: 't@example.com', email: 't@example.com' } }, act: p => W(p, 2500) }],
  'bunyang/check': [{ act: async p => { await W(p, 1500); await p.locator('#adc textarea').first().fill('서울 송파구 가락동 역세권 도보 5분 전용 59㎡ 분양가 9억 8,000만원 중도금 무이자'); await p.click('#adcRun'); await W(p, 6000); await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); } }],
  'chungyak/price': [{ q: '?no=' + NO, act: p => W(p, 4000) }],
  'premium/view': [{ n: '단지', q: '?o=T1&t=' + S, api: { openReport: { keys: [key], order } }, act: p => W(p, 9000) }, { n: '청약', q: '?o=T1&t=' + S, api: { openReport: { keys: [cykey], order } }, act: p => W(p, 7000) }],
  'premium/pro': [{ q: '?o=T1&t=' + S, ls: auth, api: { openReport: { keys: [key], order }, proList: { list: [] } }, act: p => W(p, 9000) }],
  'premium/r': [{ q: '#P0123456789A.' + H64, api: { proOpen: { report: { profile: { office: '시험 사무소', name: '시험', job: '공인중개사', tel: '02-000-0000' }, keys: [key], secs: ['cmp', 'money', 'tax'], notes: {}, client: '', created: '2026-12-31', expires: '2027-12-31', dataTo: '202612', cond: null } } }, act: p => W(p, 9000) }]
};
const NONE = { 'index.html': '질문을 보내면 내 비서 화면으로 넘어감', 'lead/confirm': '신청 확인 단추만 있음', 'my/leads': '보낸 신청 목록만 있음(신청 창은 이 화면에서 열리지 않음)', bunyang: '분양 목록·주변 시세 카드만 있고 자금 계산 칸은 chungyak/price 에 있음' };
module.exports = { NUMQ, FLOW,  STATES, NONE, key };
