/* 홈 '자료 계기판'·'오늘의 통계' 자료(data/site-stats.json) 만들기 시험 — engine #381 (대표 12/18 15:58·15:59)
   ① 형식(화면이 읽는 칸) ② 숫자는 원자료 합계와 같음(손으로 적은 숫자 없음 — 원자료를 바꾸면 숫자도 바뀜)
   ③ 갱신 시각은 원자료의 실제 시각 그대로 ④ '실시간' 금지·미래가치(fv·gs) 안 씀·경쟁사 이름 없음
   ⑤ solved: 정의대로 하루 합계·장부 이어 받기·1,000 넘을 때만 보임·서버 opsStat 모양과 맞음 ⑥ 오늘의 통계: 근거·신고 기한 지난 달
   실행: node tools/site-stats-test.js */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const S = require('./site-stats');
let pass = 0, fail = 0;
function check(name, ok, info) { if (ok) pass++; else { fail++; console.log('실패: ' + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 400) : '')); } }

/* ---------- 가짜 원자료 ---------- */
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-'));
const raw = path.join(T, 'raw'), site = path.join(T, 'site');
fs.mkdirSync(path.join(raw, 'source_status'), { recursive: true }); fs.mkdirSync(site, { recursive: true });
const wj = (f, o) => fs.writeFileSync(f, JSON.stringify(o));
function mf(seed) {   // 시군구 4곳 × 2025-10·2026-10·2006-01
  const o = {};
  ['11110', '11680', '41310', '26110'].forEach((c, i) => {
    o[c] = { '200601': { n: 10 + i, ts: '2026-11-30T09:19' }, '202510': { n: 200 + i * 100 + seed, ts: '2026-12-01T01:00' }, '202610': { n: 150 + i * 120 + seed, ts: '2026-12-19T05:12' } };
  });
  o['99999'] = 'bad';                // 깨진 칸은 건너뜀
  return o;
}
S.TRADE_KINDS.forEach((K, i) => wj(path.join(raw, K.mf), mf(i)));
const expectTotal = S.TRADE_KINDS.reduce((a, K, i) => a + [0, 1, 2, 3].reduce((b, j) => b + (10 + j) + (200 + j * 100 + i) + (150 + j * 120 + i), 0), 0);
wj(path.join(raw, 'source_status', 'apt_trade.json'), { k: 'apt_trade', status: 'ok', label: '아파트 매매 실거래(국토부)', last_ok: '2026-12-19T05:12', every_h: 6 });
wj(path.join(raw, 'source_status', 'kosis_pop.json'), { k: 'kosis_pop', status: 'ok', label: 'KOSIS 주민등록 인구·세대', last_ok: '2026-12-18T22:10', every_h: 6 });
wj(path.join(raw, 'source_status', 'cofix.json'), { k: 'cofix', status: 'failed', label: 'COFIX', last_ok: null });
wj(path.join(raw, 'source_status', 'bigstore.json'), { k: 'bigstore', status: 'ok', label: '대규모점포', last_ok: '2026-12-14T06:28', every_h: 168 });
wj(path.join(raw, 'source_status', 'nolabel.json'), { k: 'nolabel', status: 'ok', last_ok: '2026-12-19T01:00' });
wj(path.join(site, 'index.json'), { updated: '2026-12-19',
  sido: [{ id: 's00', name: '서울특별시', short: '서울', units: 4119 }, { id: 's08', name: '경기도', short: '경기', units: 7787 }, { id: 's01', name: '부산광역시', short: '부산', units: 1762 }],
  sgg: { 11110: { sido: '서울특별시', name: '종로구', fv: 99, gs: 88 }, 11680: { sido: '서울특별시', name: '강남구' }, 41310: { sido: '경기도', name: '구리시' }, 26110: { sido: '부산광역시', name: '중구' } } });

const NOW = '2026-12-19T18:30+09:00';
const opsFor = (d, ai, rule, down, rptN, st) => ({ ok: true, use: { days: [{ d: '2026-12-17', ai: 999, rule: 999 }, { d, dau: 3, ses: 4, q: 9, ai, rule }] },
  asstFb: { yday: { d, up: 3, down }, today: { d: '2026-12-19', up: 0, down: 0 } }, rpt: { n: rptN, st: st || {} } });

const r = S.build({ raw, site, now: NOW });

/* ① 형식 */
['v', 'generated_at', 'period', 'trades', 'complexes', 'sgg', 'stat_kinds', 'solved', 'solved_show', 'today_stat'].forEach(k => check('칸 있음: ' + k, k in r));
check('trades.items 12종(아파트·연립다세대·오피스텔·단독다가구·상가건물·공장창고·토지·분양권, 매매/전월세)', r.trades.items.length === 12 && r.trades.items.every(x => x.k && x.name && x.deal && Number.isInteger(x.n) && x.src));
check('by_type 8종 trade+rent=total', Object.keys(r.trades.by_type).length === 8 && Object.values(r.trades.by_type).every(b => b.trade + b.rent === b.total));
check('기간 2006-01부터', r.period.from === '2006-01' && r.period.text === '2006년 1월부터', r.period);

/* ② 숫자 = 원자료 합계 */
check('실거래 합계 = manifest n 합계', r.trades.total === expectTotal, [r.trades.total, expectTotal]);
check('단지 수 = index.sido units 합', r.complexes.n === 4119 + 7787 + 1762);
check('시군구 수 = 이름 있는 시군구', r.sgg.n === 4);
check('통계 종류 = 이름표 있고 성공 기록 있는 원천(실패·이름표 없음 제외)', r.stat_kinds.n === 3 && r.stat_kinds.sources.every(x => x.k !== 'cofix' && x.k !== 'nolabel'), r.stat_kinds.sources);
// 원자료를 바꾸면 숫자도 바뀜(손으로 적은 값 아님)
const m0 = JSON.parse(fs.readFileSync(path.join(raw, 'manifest.json'), 'utf8')); m0['11110']['202611'] = { n: 777, ts: '2026-12-19T06:00' };
wj(path.join(raw, 'manifest.json'), m0);
const r2 = S.build({ raw, site, now: NOW });
check('원자료 +777 → 합계 +777', r2.trades.total === r.trades.total + 777);
delete m0['11110']['202611']; wj(path.join(raw, 'manifest.json'), m0);
// 소스에 큰 숫자 상수가 없음
const src = fs.readFileSync(path.join(__dirname, 'site-stats.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const bigNums = (src.match(/\b\d{4,}\b/g) || []).filter(x => !/^(1000|0xAC00|0xD7A3)$/.test(x) && !/^20\d\d$/.test(x));
check('생성기 코드에 손으로 적은 큰 숫자 없음(1,000 기준값만)', bigNums.length === 0, bigNums);

/* ③ 시각 */
check('아파트 매매 갱신 = source_status last_ok 그대로(한국 시각)', r.trades.items[0].updated === '2026-12-19T05:12+09:00' && r.trades.items[0].updated_text === '오늘 05:12 갱신', r.trades.items[0]);
check('어제 표시', S.agoText(S.parseKst('2026-12-18T22:10'), S.parseKst(NOW)) === '어제 22:10 갱신');
check('며칠 전 표시', S.agoText(S.parseKst('2026-12-14T06:28'), S.parseKst(NOW)) === '12월 14일 갱신');
check('UTC 표기도 한국 시각으로', S.kstIso(S.parseKst('2026-12-18T20:00Z')) === '2026-12-19T05:00+09:00');
check('generated_at = 실행 시각', r.generated_at === '2026-12-19T18:30+09:00');
check('source_status 없으면 manifest 마지막 ts', r.trades.items[1].updated === '2026-12-19T05:12+09:00');
check('통계 원천 갱신 시각도 원자료 그대로', r.stat_kinds.sources.find(x => x.k === 'bigstore').updated_text === '12월 14일 갱신');

/* ④ 금지어 */
const txt = JSON.stringify(r);
check("'실시간' 없음", !/실시간/.test(txt) && !/실시간/.test(src));
check('미래가치 점수(fv·gs) 안 씀', !/"(fv|gs)"/.test(txt) && !/\.fv\b|\.gs\b|\['fv'\]|\['gs'\]/.test(src));
check('경쟁 앱 이름 없음', !/(호갱노노|직방|다방|네이버|부동산114|리치고|아실|KB부동산|밸류맵|디스코)/.test(txt));
check('개인정보 모양 없음(전화·메일)', !/01[0-9]-?\d{3,4}-?\d{4}|@[a-z]/i.test(txt));

/* ⑤ solved */
check('opsStat 없으면 solved null·숨김', r.solved === null && r.solved_show === false);
const opsF = path.join(T, 'ops.json');
wj(opsF, opsFor('2026-12-18', 40, 60, 5, 2, { fixed: 3, correct: 1, new: 4 }));
const s1 = S.build({ raw, site, now: NOW, ops: opsF });
check('어제 = 답 100 − 👎5 − 제보2 = 93, + 처리 완료 4 = 97', s1.solved === 97 && s1.solved_days['2026-12-18'] === 93 && s1.solved_fixed === 4, [s1.solved, s1.solved_days]);
check('👎 숫자 없는 날(12/17)은 넣지 않음', !('2026-12-17' in s1.solved_days));
check('1,000 안 되면 숨김', s1.solved_show === false && s1.solved_text === '고객 고민 해결 97건');
const prevF = path.join(T, 'prev.json');
wj(prevF, Object.assign({}, s1, { solved_days: { '2026-12-16': 600, '2026-12-17': 350, '2026-12-18': 1 } }));
const s2 = S.build({ raw, site, now: NOW, ops: opsF, prev: prevF });
check('직전 장부 이어 받기 + 어제 값은 새로 계산', s2.solved === 600 + 350 + 93 + 4 && s2.solved_show === true, [s2.solved, s2.solved_days]);
const s3 = S.build({ raw, site, now: NOW, prev: prevF });
check('서버를 못 읽어도 장부는 유지', s3.solved === 600 + 350 + 1 + 4 && s3.solved_fresh === false);
wj(opsF, opsFor('2026-12-18', 1, 0, 9, 9));
check('음수는 0', S.build({ raw, site, now: NOW, ops: opsF }).solved_days['2026-12-18'] === 0);
fs.writeFileSync(opsF, '<html>error'); check('깨진 응답 → null', S.build({ raw, site, now: NOW, ops: opsF }).solved === null);
// 서버(opsStat) 응답 모양과 맞는지 — 실제 서버 코드로
try {
  const E = require('./gs-harness')({ now: '2026-12-19T07:00:00+09:00', cache: true });
  E.props.USE_20261218 = JSON.stringify({ dau: 5, ses: 6, q: 20, ai: 7, rule: 11 });
  const o = JSON.parse(E.get({ action: 'opsStat' }).s);
  check('서버 opsStat: use.days[].ai·rule, asstFb.yday.down·d, rpt.n·st', o.use && o.use.days.some(x => x.d === '2026-12-18' && x.ai === 7 && x.rule === 11)
    && o.asstFb && o.asstFb.yday && 'down' in o.asstFb.yday && o.asstFb.yday.d === '2026-12-18' && o.rpt && 'n' in o.rpt, { use: o.use && o.use.days, fb: o.asstFb, rpt: o.rpt });
  fs.writeFileSync(opsF, JSON.stringify(o));
  const s4 = S.build({ raw, site, now: '2026-12-19T07:00+09:00', ops: opsF });
  check('서버 응답 그대로 넣으면 어제 18건', s4.solved_days['2026-12-18'] === 18, s4.solved_days);
} catch (e) { check('서버 하네스 실행', false, String(e && e.stack || e)); }

/* ⑥ 오늘의 통계 */
const t = r.today_stat;
check('오늘의 통계 있음·문장·근거(출처·기간·방법)', t && t.text && t.title && t.basis && t.basis.source && t.basis.period && t.basis.method, t);
check('신고 기한 지난 달 = 10월(12/19 기준)', S.closedMonth(S.parseKst(NOW)) === '202610' && S.closedMonth(S.parseKst('2027-01-02T09:00+09:00')) === '202611' && S.closedMonth(S.parseKst('2026-12-30T09:00+09:00')) === '202610');
/* 대표 2026-12-20 08:02 '통계가 있는 날짜로 표기' — 달 이름만이 아니라 실제 계약 날짜와 신고분 날짜(아파트 매매 원천 마지막 성공 시각) */
check('근거 기간 = 실제 날짜(2026년 10월 1일 ~ 31일 계약 vs 2025년 10월 1일 ~ 31일 계약 · ○월 ○일까지 신고분)', /^2026년 10월 1일 ~ 31일 계약 vs 2025년 10월 1일 ~ 31일 계약 · \d{1,2}월 \d{1,2}일까지 신고분$/.test(t.basis.period) && t.basis.from === '20261001' && t.basis.to === '20261031', t.basis);
check('근거 기간: 달 이름만 쓰던 예전 글 없음', !/^2026년 10월 vs/.test(t.basis.period) && !/^2026년 10월 (전국|아파트)/.test(t.text), t.text);
check('문장 맨 앞 = 실제 계약 날짜', /^2026년 10월 1일 ~ 31일 계약 기준, /.test(t.text), t.text);
check('신고분 날짜 = 아파트 매매 원천 마지막 성공 날(2026-12-19 05:12 → 12월 19일)', / · 12월 19일까지 신고분$/.test(t.basis.period) && t.basis.got === '2026-12-19', t.basis);
check('문장 숫자 = 원자료 숫자', (() => { const a = t.area.code; if (a === '00') return /건/.test(t.text); const m = JSON.parse(fs.readFileSync(path.join(raw, 'manifest.json'), 'utf8'))[a]; return t.text.indexOf(m['202610'].n.toLocaleString('en-US') + '건') > 0 && t.text.indexOf(m['202510'].n.toLocaleString('en-US') + '건') > 0; })(), t.text);
const ks = new Set(); for (let d = 10; d < 16; d++) { const x = S.build({ raw, site, now: `2026-12-${d}T12:00+09:00` }).today_stat; if (x) ks.add(x.k); }
check('날마다 돌아가며 다른 사실(3가지)', ks.size === 3, [...ks]);
check('받침: 구리시예요 · 강남구예요 · 종로구예요 · 서울역이에요', S.ieyo('구리시') === '예요' && S.ieyo('강남구') === '예요' && S.ieyo('서울역') === '이에요');
check('100건 미만 시군구는 비교에서 뺌', t.basis.n_sgg === 4);

/* 명령줄 */
const out = path.join(T, 'out', 'site-stats.json');
const cr = cp.spawnSync(process.execPath, [path.join(__dirname, 'site-stats.js'), '--raw', raw, '--site', site, '--out', out, '--now', NOW], { encoding: 'utf8' });
check('명령줄 실행·파일 생성', cr.status === 0 && JSON.parse(fs.readFileSync(out, 'utf8')).v === 1, cr.stderr);
fs.rmSync(path.join(raw, 'manifest.json')); S.TRADE_KINDS.forEach(K => { try { fs.rmSync(path.join(raw, K.mf)); } catch (e) {} });
const cr2 = cp.spawnSync(process.execPath, [path.join(__dirname, 'site-stats.js'), '--raw', raw, '--site', site, '--out', out + '2'], { encoding: 'utf8' });
check('원자료가 없으면 실패(빈 숫자 파일을 만들지 않음 — 직전 공개본 유지)', cr2.status !== 0 && !fs.existsSync(out + '2'));

/* 워크플로 연결(timing 저장소 site_stats.yml 사본) */
const wf = path.join(__dirname, 'site-stats.workflow.yml');
if (fs.existsSync(wf)) {
  const y = fs.readFileSync(wf, 'utf8');
  check('워크플로: 정기 수집 끝날 때 + 매시', /workflow_run:/.test(y) && /실거래 수집 및 사이트 갱신/.test(y) && /schedule:/.test(y));
  check('워크플로: 공개 저장소 data/site-stats.json 으로', /data\/site-stats\.json/.test(y) && /jangdaejang-data/.test(y) && !/push -f|--force/.test(y));
}

fs.rmSync(T, { recursive: true, force: true });
console.log(`site-stats: ${pass} 통과, ${fail} 실패`);
process.exit(fail ? 1 : 0);
