/* #469. 기기 설정, 선정 순서, 실제 페이지의 오늘 원고/추가 질문/알림 자료를 합성 자료로 검증 */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict'), vm = require('vm');
const M = require('../assets/morning-interests.js'), A = require('../assets/assistant-core.js');
const MEM = require('../assets/amem.js'), TH = require('../assets/asst-thread.js'), WC = require('../assets/watch-core.js');
const html = fs.readFileSync(path.join(__dirname, '../assistant/index.html'), 'utf8');
let count = 0;
function check(t, x) { assert.ok(x, t); count++; }
const ls = new Map(), storage = { getItem: k => ls.get(k) || null, setItem: (k, v) => ls.set(k, v), removeItem: k => ls.delete(k) };
const day = A.todayKST(), now = Date.now(), day8 = day.replace(/-/g, '');
const a = { sd: 's00', code: '99110', apt: '가람단지', dong: '가동', band: '84㎡대' };
const b = { ...a, band: '59㎡대' }, c = { ...a, dong: '나동' }, d = { ...a, code: '99120' }, e = { ...a, apt: '새봄마을' };
const query = { ...a, apt: '솔빛단지', at: now }, st = A.store(storage);
function select(x) {
  return M.select({ today: day, stopped: M.read(st), homes: [], watch: [], all: [], recent: [], ...x }).list;
}
check('최근 조회', select({ recent: [query] }).length === 1);
const start = Date.parse(day + 'T00:00:00+09:00') - 6 * 864e5;
check('한국 날짜 7일 경계 포함', select({ recent: [{ ...query, at: start }] }).length === 1);
check('지난 검색·시각 없음·내일 제외', !select({ recent: [{ ...query, at: start - 1 }, e, { ...a, at: now + 864e5 }] }).length);
check('평형 유지와 중복 제거', select({ homes: [a], watch: [b, a, { ...b, band: '' }] }).length === 2);
check('관심 설정에서 빼면 검색으로 복귀하지 않음', !select({ all: [query], recent: [query] }).length);
check('계속 볼 주택 우선', select({ homes: [a], watch: [e], recent: [query] })[0].own === 1);
const all = [a, b, c, d, e];
ls.set(WC.KEY, JSON.stringify(all)); ls.set('jdj_myhome', JSON.stringify({ list: [a] }));
check('중단 성공', M.change(st, { ...a, price: 1, q: '문의', jibun: '제외' }, true));
check('최소 항목만 저장', Object.keys(JSON.parse(ls.get(M.KEY))[0]).join() === 'code,dong,apt');
check('모든 평형 중지·같은 이름 다른 동/구 유지', select({ homes: [a], watch: all, all }).map(M.key).join() === [c, d, e].map(M.key).join());
check('동이 빠진 재검색으로 복귀하지 않음', !select({ recent: [{ ...a, dong: '', at: now }] }).length);
check('새로 연 화면에서도 유지', M.same(M.read(A.store(storage))[0], b));
check('관심·내 집 원본 유지', JSON.parse(ls.get(WC.KEY)).length === 5 && JSON.parse(ls.get('jdj_myhome')).list.length === 1);
check('등록 한도 전에 제외', select({ watch: [a, b, c, d, e, query, { ...e, apt: '다섯째' }] }).length === 5);
check('복원', M.change(st, a, false) && !M.read(st).length);
const blocked = A.store(null);
check('저장 불가를 성공으로 표시하지 않음', !M.change(blocked, a, true) && M.read(blocked).length === 1);
check('저장 손상 예외', M.read({ get: () => 'x' }).length === 0);
const sample = M.week({ list: ['가람단지 84㎡대 · 매매 1건', '가람단지 59㎡대 · 전월세 1건'] }, [a, b], A.esc);
check('평형 두 개여도 중단 버튼 한 개', sample.split('data-mi-stop').length === 2 && sample.includes('59㎡대'));
check('거래 없는 단지 접기', M.week({ list: ['가 · 이번 주 새 거래 없음', '나 · 이번 주 새 거래 없음'] }, [a,e], A.esc).includes('단지 2곳'));
check('단지명 안전 표시', !M.week({ list: ['<b>'] }, [{ ...a, apt: '"><b>' }], A.esc).includes('<b>'));
const g = a.code, region = { g, n: '가나구', sd: '가상' };
const brief = { date: day, g, name: region.n, sido: region.sd, win: { t: { from: day, to: day, st: 'ok' } },
  trades: [a,e].map(x => ({ a: x.apt, d: x.dong, b: x.band, p: 120000, f: 2, dt: day8 })), rents: [], ntr: 2 };
const item = (t, rg, extra) => ({ t, rg, org: '공식 발표', u: 'https://example.org/' + encodeURIComponent(t), d: day, ...extra });
const items = [item('다른역 대규모 착공', '타시'), item('외곽 지역 특별공급', '전국'), item('전국 최대 단지 분양', '전국'),
  item('가나구 재건축 정비계획', '가상'), item('가나구 재건축 정비계획', '가상'), item('전국 주택담보대출 규제 변경', '전국'),
  item('가나구 도시철도 개통', '가나구'), item('가나구 취득세 변경', '가상'), item('가나구 착공', '가상', { d: '2100-01-01' })];
const deal = { g: '99120', d:'타동', a: '무관마을', dt: day8, b:a.band, p:125000, pm:115000, up:8, ty:'hi', at:day };
const market = { status:'ok', date:day, pnews:{ items }, kr:{ hi:[deal], himax:deal, drop:[], n:2 },
  cy:{ rows:[{ n:'다른 동네 청약', g:deal.g }, { n:'지역 모호',sd:'가상' },{ n:'가나구 공급',g, gn:region.n, k:'민영' }] } };
const news = { at: new Date().toISOString(), deals:[deal], items:[{ id:'i', t:'무관 지역 아파트 공급', d:day, n:999 }], wk:{ up:[{ nm:'외지' }] } };
const base = { today: day, prefs:{ areas:[region], topics:['tax','cy'] }, briefs:{ [g]:brief }, M:market, news, watch:[a],
  f:{morning:{stopped:[]}}, base:{ ...a, p:120000, sim:[deal] } };
const before = JSON.stringify(base), result = A.proactive(base), policies = result.filter(x => x.kind === 'policy');
check('상위 후보 자르기 전 선별, 중복 제거, 관심 주제 우선', policies.length === 3 && policies[0].head === '가나구 취득세 변경');
check('선정 근거', policies[0].imp.includes('관심 지역 가나구') && policies[0].imp.includes('적용'));
check('중대한 전국 정책만 한 건', policies.filter(x => /전국/.test(x.imp)).length === 1);
check('타지 거래·주간 순위·다른 지역 청약·자동 기사 없음', !/무관마을|다른 동네|지역 모호|외지|무관 지역|다른역|대규모/.test(JSON.stringify(result)));
check('선택한 지역 청약은 유지', result.some(x => x.kind === 'cy' && /가나구 공급/.test(x.head)));
check('원래 자료는 그대로', before === JSON.stringify(base));
const empty = A.proactive({ ...base, prefs:{}, watch:[], base:null, briefs:{} });
check('관심 미확인 시 큰 정책만 남기기', empty.filter(x => x.kind === 'policy').length === 1 && !empty.some(x => ['cy','deal','hot'].includes(x.kind)));
const disabled = A.proactive({ ...base, f:{morning:{stopped:[a]}}, homes:[a], mem:{ danji:[a], cmps:[{ds:[a,e]}] } });
check('보유·조회·비교·후속 질문에서 중단 우선', !JSON.stringify(disabled).includes(a.apt));
check('모호한 중구는 시·도 확인 전 제외', !A.proactive({ ...base, prefs:{ areas:[{g:'99125', n:'중구',sd:'가상'}]}, watch:[], M:{pnews:{items:[item('중구 정비사업','중구')]}} }).some(m => m.kind === 'policy'));
check('스크립트 문법', [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].every(x => new Function(x[1])));
check('설정·바로 취소·중단 연결', ['miUndo','miStops','data-mi-stop','data-mi-resume','miStatus'].every(s => html.includes(s)));
/* 원본 페이지의 refresh·omBody·omFold·morningRow 실행. 저장소·입력 자료·시간만 테스트용으로 분리 */
function section(a,b) { const pos = html.indexOf(a), end = html.indexOf(b,pos); assert.ok(pos >= 0 && end > pos, a); return html.slice(pos,end); }
const source = [section('  function stops()', '  if (/[?&]preview=assistant'), section('  function watchAll()', '  function opt('),
  section('  function omBody(', '  function fuWon('), section('  function omRow()', '  function omShown('),
  section('  function hotSig(', '  function planMsg(').split('  function lastBot(')[0]].join('\n');
async function exercise() {
  const msg = { id:'om:unit', who:'bot', at:now, om:1, t:'인사 문단\n\n원고 본문' }, log = [msg];
  ls.set(WC.KEY, JSON.stringify([a,b,e])); MEM.allow(storage,day); MEM.note(storage,'search', query,now);
  const noop = () => {}, snapshot = [], el = {};
  const env = { window:{ JDJ_ACTX:require('../assets/asst-ctx.js') }, st, A, MI:M, WC, MEM:{ ...MEM, mirror:s=>snapshot.push(s) },
    TH:{ ...TH, seenMirror:noop }, LSO:storage, TS:{meta:{}}, TODAY:day, QA:{ date:day,mode:'normal' }, M:market, DATA:'', NEWS:news,
    IX:{areas:[region]}, plans:[], prefs:A.cleanPrefs({}), busy:0, consent:()=>MEM.consent(storage), J:async()=>brief, baseOf:async()=>null,
    CHAT:{ log:()=>log, push:rows=>log.push(...rows), repaint:noop }, drawMem:noop, preview:()=>false, bump:noop,
    pinMine:x=>x, hotNum:x=>x, dk:A.todayKST, OMX:require('../assets/owner-msg.js'), esc:A.esc, tidyToday:noop, updateTodayTalk:noop,
    drawTasks:noop, drawQuick:noop, BUN:{}, $:id=>el[id]||(el[id]={}), setTimeout:noop,clearTimeout:noop, miTimer:0 };
  vm.createContext(env);
  vm.runInContext(source,env);
  await env.refresh();
  const first = env.omBody(msg), original = msg.t;
  check('원고·단지·지역 발표 순서', first.startsWith('인사 문단') && first.includes('소식 그만 받기') && first.includes('가나구 재건축') && first.endsWith('원고 본문'));
  check('하나의 단지당 단추 하나', first.split('data-mi-stop').length === 4);
  check('검색만 한 곳을 알림 구독으로 취급하지 않음', !JSON.stringify(snapshot.at(-1)).includes(query.apt));
  const saved = ls.get(WC.KEY), home = ls.get('jdj_myhome');
  const run = env.refresh; let pending;
  env.refresh = () => (pending = run());
  env.setMorning(a,true); await pending;
  check('실제 원고 중단 후 보유·다른 평형까지 비노출', !env.omBody(msg).includes(a.apt) && env.omBody(msg).includes(e.apt));
  check('후속 제안 및 알림 목록 제거', !JSON.stringify(env.FU).includes(a.apt) && !snapshot.at(-1).danji.some(x=>x.apt===a.apt));
  check('과거 대화 유지', !!env.morningRow({ who:'bot',at:now-864e5,am:{kind:'trade',head:a.apt} }));
  check('오늘 접힌 목록에서 제거', !env.morningRow({who:'bot',at:now,more:[{kind:'trade',head:a.apt}]}));
  check('되돌리기 제공', !el.miUndo.hidden);
  el.miUndo.onclick(); await pending;
  check('돌아온 단지와 원래 등록·원고 유지', env.omBody(msg).includes(a.apt) && msg.t === original && saved === ls.get(WC.KEY) && home === ls.get('jdj_myhome'));
  MEM.off(storage,day); await env.refresh();
  check('해제 뒤 대화 이력으로 재선정하지 않음', !env.MYDJ && !snapshot.at(-1).danji.length);
  console.log('morning-interests:',count,'통과');
}
exercise().catch(e => { console.error(e); process.exitCode=1; });
