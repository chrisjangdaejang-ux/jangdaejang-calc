/* 서버 미래가치 노출 가림(tools/agent-backend.gs v187 FUTURE_OPEN) 시험 — 실행: node tools/fv-server-gate-test.js
   대표 2026-12-20 08:02 '1차 출시는 미래가치 노출 없음(2차 출시)'. 화면 assets/config.js FUTURE_ENABLED 와 같은 값이어야 함.
   ① FUTURE_OPEN = false(화면 FUTURE_ENABLED 도 꺼짐) · 버전·요약 줄
   ② 모닝 브리핑 '미래가치 순위가 크게 오른 단지'·'지난 예측 성적', 관심 단지 '미래가치 등수', 단지 리포트 '미래가치 점수' 칸이 모두 FUTURE_OPEN 일 때만
   ③ 비서 지시문 규칙 46: 꺼짐이면 '2차 출시 때 열려요' + 지금 시세 안내, 점수·적중률 숫자 금지 — 실제로 만든 지시문(LLM_SYS)으로 확인
   (내용 문장 자체는 켠 상태로 tools/brief-test.js · tools/client-brief-test.js 가 검증) */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const gs = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8'), cfg = fs.readFileSync(path.join(ROOT, 'assets/config.js'), 'utf8');
let ok = 0, bad = 0;
function check(name, cond, got) { if (cond) { ok++; console.log('ok   ' + name); } else { bad++; console.log('FAIL ' + name + (got !== undefined ? '\n     got ' + JSON.stringify(got).slice(0, 300) : '')); } }

/* ① */
check('① 서버 FUTURE_OPEN = false', /\nconst FUTURE_OPEN = false;\n/.test(gs));
check('① 화면 config FUTURE_ENABLED 도 꺼짐(같은 값)', !/\n\s*FUTURE_ENABLED:\s*true/.test(cfg));
check('① 서버 v187 이상 · v187 요약 줄이 v185 위', /const SERVER_VERSION = 'v(?:1(?:8[7-9]|9\d)|[2-9]\d\d)';/.test(gs) && gs.indexOf('v187 변경 요약') > 0 && gs.indexOf('v187 변경 요약') < gs.indexOf('v185 변경 요약'));

/* ② */
check('② 모닝 브리핑: 미래가치 순위가 크게 오른 단지는 FUTURE_OPEN 일 때만', /\$\{FUTURE_OPEN && M\.rank && \(M\.rank\.up \|\| \[\]\)\.length \? `<b>미래가치 순위가 크게 오른 단지<\/b>/.test(gs));
check('② 모닝 브리핑: 지난 예측 성적은 FUTURE_OPEN 일 때만', /\$\{FUTURE_OPEN && M\.score \? `<p[^`]*지난 예측 성적:/.test(gs));
check('② 관심 단지 줄: 미래가치 등수는 FUTURE_OPEN 일 때만', /\(FUTURE_OPEN \? \(x\.rk \|\| \[\]\) : \[\]\)\.slice\(0, 1\)\.forEach\(r => out\.push\('미래가치 등수\('/.test(gs));
check('② 단지 리포트(REPORT-CORE, 화면 report-core.js 와 같은 글): 미래가치 점수 칸은 rpFvOn() — 서버 FUTURE_OPEN·화면 JDJ_FV_ON', /if \(rpFvOn\(\) && c\.fv\) out\.push\(\{ k: 'fv', h: '미래가치 점수'/.test(gs) && /function rpFvOn\(\) \{ try \{ if \(typeof FUTURE_OPEN !== 'undefined'\) return FUTURE_OPEN === true;/.test(gs));
const rawUse = (gs.match(/[^\n]*(미래가치 순위가 크게 오른 단지|'미래가치 등수\('|h: '미래가치 점수')[^\n]*/g) || []).filter(l => /out\.push|`<b>/.test(l) && !/FUTURE_OPEN|rpFvOn/.test(l));
check('② 가리지 않은 미래가치 출력 줄 없음', rawUse.length === 0, rawUse.map(l => l.trim().slice(0, 80)));

/* ③ 실제 지시문: LLM_SYS 배열을 꺼짐/켜짐 두 값으로 만들어 규칙 46 비교 */
function sysOf(open) {
  const i = gs.indexOf('const LLM_SYS'); if (i < 0) return null;
  const j = gs.indexOf('\n].join(', i); if (j < 0) return null; const k = gs.indexOf(';', j);
  const src = 'const FUTURE_OPEN = ' + open + ';\n' + gs.slice(i, k + 1) + '\nthis.__S = LLM_SYS;';
  /* 지시문 안에 끼는 다른 상수(SITE_NAME 등)는 빈 글로 — 규칙 46 글만 봄 */
  const out = {}, P = new Proxy(out, { has: (t, k) => k !== '__P' && k !== '__R', get: (t, k) => k === Symbol.unscopables ? undefined : k in t ? t[k] : k in globalThis ? globalThis[k] : '' });
  try { new Function('__P', '__R', 'with (__P) {' + src.replace('this.__S = LLM_SYS;', '__R(LLM_SYS);') + '}')(P, v => { out.__S = v; }); } catch (e) { return 'ERR ' + e.message; }
  return Array.isArray(out.__S) ? out.__S.join('\n') : String(out.__S);
}
const off = sysOf(false), on = sysOf(true);
const r46 = t => ((t || '').match(/46\. 집예보의 모든 공개 자료 쓰기[^\n]*/) || [''])[0];
check('③ 지시문을 만들 수 있음', typeof off === 'string' && !/^ERR/.test(off) && off.length > 1000, String(off).slice(0, 120));
check('③ 꺼짐: 규칙 46 = 2차 출시 때 열려요 + 지금 시세(recent_trades) · 점수·적중률 숫자 금지 · future_value 로 적중 기록을 말하라는 글 없음',
  /2차 출시 때 열려요/.test(r46(off)) && /recent_trades/.test(r46(off)) && /점수·적중률 숫자는 말하지 않는다/.test(r46(off)) && !/future_value\(단지 근거 사실·이 단지에 해당하는 집값 요인의 과거 성적·예측 적중 기록\)/.test(r46(off)), r46(off).slice(0, 200));
check('③ 켜짐: 규칙 46 원래 글(future_value 예측 적중 기록) 그대로', /future_value\(단지 근거 사실·이 단지에 해당하는 집값 요인의 과거 성적·예측 적중 기록\)/.test(r46(on)));
check('③ 꺼짐·켜짐 모두 뒤쪽 공통 글(future_plans·supply_info·danji_facility) 유지', [off, on].every(t => /future_plans\(projects/.test(r46(t)) && /danji_facility/.test(r46(t))));

console.log(`\nfv-server-gate-test: ${ok} 통과, ${bad} 실패`);
process.exit(bad ? 1 : 0);
