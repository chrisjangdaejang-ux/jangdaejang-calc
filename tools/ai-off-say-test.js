/* AI 답을 못 만든 까닭마다 맞는 말(2027-01-02) — 꺼짐·월 한도·하루 한도·이 기기 한도·너무 빠름·동의 안 함·연결 실패를 모두 '오늘 AI 사용 한도'라고 하던 것.
   서버 까닭 → llm-gateway chat → assistant-v2 안내까지 실제 코드로(가짜 서버, 바깥 호출 없음). node tools/ai-off-say-test.js */
'use strict';
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), R = require('./assistant-eval/run.js');
let ok = 0, bad = 0; const t = (n, c, d) => { if (c) ok++; else { bad++; console.log('  실패 ' + n, d !== undefined ? JSON.stringify(d).slice(0, 400) : ''); } };
const WANT = { stop: /꺼져 있어/, nokey: /꺼져 있어/, nocode: /꺼져 있어/, pubcap: /이번 달 AI 사용 한도/, budget: /이번 달 AI 사용 한도/, betacap: /이번 달 AI 사용 한도/, pubday: /오늘 전체 AI 사용 한도/, day: /오늘 전체 AI 사용 한도/, dev: /이 기기에서 오늘/, slow: /짧은 시간에/, long: /너무 길어/, fail: /AI 연결이 잠시 원활하지/, bad: /AI 답 형식이|AI 연결이/ };
const LIM = /한도|횟수/, LIMK = /^(pubcap|budget|betacap|pubday|day|dev)$/;
(async () => {
  const E = R.envOf(), ask = async (cfg, st) => { const gw = LLM.create(Object.assign({ on: true, provider: 'server', dev: 'abcdefabcdef1234' }, cfg)); Object.assign(gw.state, st || {}); if (cfg.recheckOf) gw.cfg.recheck = cfg.recheckOf(gw); const r = await V2.create({ gw, E, retryMs: 0 }).handle('강남구 아파트 시세', null, {}); return r.msgs[0].hy; };
  for (const why of Object.keys(WANT)) {
    /* 물을 때 서버가 거절 */
    const h = await ask({ pub: true, post: async () => ({ ok: false, why }) }, { srvLive: true });
    t(`서버 거절 ${why}`, h.fail === 1 && WANT[why].test(h.t), h.t); t(`${why}: 한도가 아니면 한도라고 하지 않음`, LIM.test(h.t) === LIMK.test(why), h.t);
    t(`${why}: [다시 시도]는 연결·형식 실패에만`, !!(h.quick && h.quick.length) === /^(fail|bad)$/.test(why), h.quick);
    /* 열 때 상태 확인에서 이미 안 됨(일반 공개 화면은 cfg.pub 을 끔) */
    if (why !== 'long' && why !== 'bad') { const g = await ask({ pub: false, post: async () => ({ ok: false, why }) }, { srvLive: false, srvWhy: why }); t(`열 때 확인 ${why}`, WANT[why].test(g.t), g.t); }
  }
  { const h = await ask({ on: false, post: async () => ({}) }); t('설정에서 끔', /꺼져 있어/.test(h.t) && !LIM.test(h.t), h.t); }
  { const h = await ask({ pub: false, post: async () => ({}) }, { srvLive: false }); t('까닭을 모르는 꺼짐', /꺼져 있어/.test(h.t) && !LIM.test(h.t), h.t); }
  { const h = await ask({ pub: true, post: async () => { throw new Error('net'); } }, { srvLive: true }); t('연결 끊김은 연결 실패 + [다시 시도]', /연결/.test(h.t) && !LIM.test(h.t) && h.quick, h.t); }
  /* 열 때 확인이 끊겼으면 물을 때 다시 확인: 살아났으면 정상으로 부름, 다시 끊기면 연결 실패 */
  { let n = 0, c = 0; const back = gw => async () => { n++; gw.cfg.pub = true; gw.state.srvLive = true; gw.state.srvWhy = ''; }, post = async () => { c++; return { ok: false, why: 'dev' }; };
    const h = await ask({ pub: false, post, recheckOf: back }, { srvLive: false, srvWhy: 'fail' }); t('다시 확인해 살아나면 AI 를 부름', n === 1 && c >= 1 && /이 기기에서 오늘/.test(h.t), [n, c, h.t]);
    n = 0; const h2 = await ask({ pub: false, post, recheckOf: () => async () => { n++; } }, { srvLive: false, srvWhy: 'fail' }); t('다시 끊기면 연결 실패', n >= 1 && /연결/.test(h2.t) && h2.quick, [n, h2.t]);
    n = 0; await ask({ pub: false, post, recheckOf: () => async () => { n++; } }, { srvLive: false, srvWhy: 'pubcap' }); t('한도·꺼짐이면 다시 확인하지 않음', n === 0, n); }
  console.log(`ai-off-say: ${ok} 통과 · ${bad} 실패`); if (bad) process.exitCode = 1;
})().catch(e => { console.log('시험 중단', e); process.exitCode = 1; });
