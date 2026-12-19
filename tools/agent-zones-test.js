/* engine #416 전국 중개사 노출 권역 — 가입·변경·노출 시험(서버 v177 + 화면 + 권역 표). 실행: node tools/agent-zones-test.js
   ① 시험용 작은 권역 표(가상 — 강남·서초·송파·김포·평택·양평·세종·대전·청주·공주·인천 신설구·화성·제주)로 서버 실제 함수 시험:
      ChatGPT #417 기준선 21개(13 통과·8 미충족)를 권역 ID로 옮긴 것 + 상위 지역 우회·다른 회원·만료·예전 회원 옮기기·표 못 읽을 때·한 번에 저장
   ② 실제 권역 표(data/agent-zones.json·agent-census.json·agent-zone-map.json): 읍면동 5,067곳 누락 0·중복 0, 수 합계, A/B/C 규칙, ChatGPT #418 audit.cjs 그대로 실행
   ③ 화면: 가입·관리(agent/), 노출(buy/report·mine·lead.js) 이 같은 권역 찾기(agents.js near)를 씀, 경쟁 업체 이름·'구' 문구 없음
   실제 서버·결제·고객 정보는 쓰지 않음(가짜 시트). */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const check = (name, ok, extra) => { if (ok) pass++; else { fail++; console.log('  실패:', name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 300)); } };

/* ---------- ① 서버 ---------- */
const FIX = {
  v: 'test.v1', at: '2026-12-01',
  z: {
    '11680-01': ['11680', '강남구 역삼동·논현동', 220], '11680-02': ['11680', '강남구 대치동·도곡동', 240], '11680-03': ['11680', '강남구 청담동·삼성동', 180],
    '11650-01': ['11650', '서초구 반포동', 200], '11650-02': ['11650', '서초구 서초동', 230], '11710-01': ['11710', '송파구 잠실동', 210], '11710-02': ['11710', '송파구 가락동', 190],
    '41570-01': ['41570', '김포 고촌읍·풍무동', 209], '41570-02': ['41570', '김포 장기동·운양동', 205], '41570-03': ['41570', '김포 양촌읍·통진읍', 215],
    '41220-01': ['41220', '평택 고덕동', 240], '41220-02': ['41220', '평택 안중읍', 150], '41830-01': ['41830', '양평 양평읍', 180], '41830-02': ['41830', '양평 양서면', 140],
    '36110-01': ['36110', '세종 나성동·보람동', 230], '36110-02': ['36110', '세종 조치원읍', 120], '30170': ['30170', '대전 서구 전체', 280], '30200': ['30200', '대전 유성구 전체', 290],
    '43113': ['43113', '청주 흥덕구 전체', 250], '44150': ['44150', '공주 전체', 150], '44200': ['44200', '아산 전체', 290],
    '28155': ['28155', '영종구 전체', 160], '28125': ['28125', '제물포구 전체', 170], '28290-01': ['28290', '검단구 마전동', 150], '28290-02': ['28290', '검단구 당하동', 120],
    '41597-01': ['41597', '화성 동탄구 오산동', 210], '41597-02': ['41597', '화성 동탄구 청계동', 190], '41591': ['41591', '화성 만세구 전체', 230],
    '50110-01': ['50110', '제주 노형동', 230], '50110-02': ['50110', '제주 애월읍', 100], '50130': ['50130', '서귀포 전체', 280], '26110': ['26110', '부산 중구 전체', 120]
  },
  d: {
    '11680': { '역삼동': '01', '논현동': '01', '대치동': '02', '도곡동': '02', '청담동': '03', '삼성동': '03' },
    '11650': { '반포동': '01', '잠원동': '01', '서초동': '02', '양재동': '02' },
    '11710': { '잠실동': '01', '신천동': '01', '가락동': '02', '문정동': '02' },
    '41570': { '고촌읍': '01', '풍무동': '01', '장기동': '02', '운양동': '02', '양촌읍': '03', '통진읍': '03' },
    '41220': { '고덕동': '01', '안중읍': '02' }, '41830': { '양평읍': '01', '양서면': '02' },
    '36110': { '나성동': '01', '보람동': '01', '조치원읍': '02' }, '28290': { '마전동': '01', '당하동': '02' },
    '41597': { '오산동': '01', '청계동': '02' }, '50110': { '노형동': '01', '애월읍': '02' }
  }
};
const E = require('./gs-harness')({ now: '2026-12-19T10:00:00+09:00', patch: g => g.replace(/\.insertCheckboxes\(\)/g, ''), site: { 'data/agent-zone-map.json': FIX } });
const ctx = E.ctx, run = s => vm.runInContext(s, ctx);
const H = run('H'), SH = E.sheets['중개사'];
SH.appendRow(H);
const resetMap = site => { E.site['data/agent-zone-map.json'] = site; run('AGZ_MEMO = null'); };
const rows = () => run('agents()');
const meRow = id => rows().find(a => a.id === id);
let seq = 0;
function signup(og, extras, o) {
  seq++;
  return E.post(Object.assign({ action: 'apply', reg: 'QA-' + seq, office: '가상사무소' + seq, ceo: '시험', phone: '010-0000-0000', sido: '', og, ogName: '', dong: '', extras, danji: [], agree: true, plan: 'basic' }, o || {}));
}
function rejects(r) { return r && r.ok === false; }
const up = (j, extras, o) => E.post(Object.assign({ action: 'update', reg: meRow(j.id).reg, code: j.code, extras }, o || {}));
const exOf = id => JSON.stringify(meRow(id).extras);

let j = signup('11680', ['11650-01', '11710-02'], { dong: '대치동' });
check('가입: 기본 1(사무소 권역 자동)+추가 2', j.ok && j.zone === '11680-02' && exOf(j.id) === '["11650-01","11710-02"]', j);
j = signup('11680', [], { dong: '역삼동' }); check('가입: 추가 0', j.ok && exOf(j.id) === '[]' && j.zone === '11680-01', j);
check('가입: 세 번째 추가 거절', rejects(signup('11680', ['11650-01', '11710-01', '11710-02'], { dong: '역삼동' })));
check('가입: 서울→경기(다른 시·도) 거절', rejects(signup('11680', ['41570-01'], { dong: '역삼동' })));
j = signup('11680', ['11680-01', '11650-02', '11650-02'], { dong: '역삼동' });
check('가입: 사무소 권역·같은 권역 두 번은 빼고 저장', j.ok && exOf(j.id) === '["11650-02"]', j);
check('가입: 없는 추가 권역 거절(11999)', rejects(signup('11680', ['11999'], { dong: '역삼동' })));
check('가입: 없는 사무소 지역 거절(11999)', rejects(signup('11999', ['11680-01'])));
check('가입: 잘못된 추가 값 묵살 안 하고 거절(BAD)', rejects(signup('11680', ['BAD'], { dong: '역삼동' })));
check('가입: 추가 값이 배열이 아니면 거절', rejects(signup('11680', '11650-01', { dong: '역삼동' })));
j = signup('11680', ['11680-02', '11680-03'], { dong: '역삼동' });
check('가입: 같은 구 안 서로 다른 동 권역 2곳', j.ok && exOf(j.id) === '["11680-02","11680-03"]', j);
j = signup('36110', ['30170', '43113'], { dong: '나성동' });
check('가입: 세종 생활권 예외(대전 서구·청주 흥덕구)', j.ok && exOf(j.id) === '["30170","43113"]' && j.zone === '36110-01', j);
j = signup('30200', ['36110-02'], { dong: '봉명동' });
check('가입: 대전 사무소 → 세종 권역 예외', j.ok && exOf(j.id) === '["36110-02"]', j);
check('가입: 대전 사무소 → 아산(충남, 예외 아님) 거절', rejects(signup('30200', ['44200'])));
j = signup('36110', ['44150'], { dong: '조치원읍' }); check('가입: 세종 → 공주 예외', j.ok && j.zone === '36110-02', j);
check('가입: 상위 지역 우회(나뉜 김포 전체 41570) 거절', rejects(signup('41570', ['41570'], { dong: '고촌읍' })) && /권역을 골라/.test(signup('41220', ['41570'], { dong: '고덕동' }).err));
check('가입: 상위 지역 우회(강남구 전체 11680) 거절', rejects(signup('11650', ['11680'], { dong: '반포동' })));
j = signup('41570', ['41570-02', '41830-01'], { dong: '풍무동' });
check('가입: 김포 풍무동 사무소 → 김포 고촌읍·풍무동 권역, 양평 추가', j.ok && j.zone === '41570-01', j);
j = signup('41220', ['41220-02'], { dong: '고덕동' }); check('가입: 평택 고덕동 → 평택 고덕 권역 + 안중 권역', j.ok && j.zone === '41220-01', j);
j = signup('28155', ['28125', '28290-01'], { dong: '운서동' }); check('가입: 인천 영종구(신설) 사무소 + 제물포구·검단구 권역', j.ok && j.zone === '28155', j);
j = signup('41597', ['41591', '41597-02'], { dong: '오산동' }); check('가입: 화성 동탄구(신설) + 만세구·동탄 다른 권역', j.ok && j.zone === '41597-01', j);
j = signup('50130', ['50110-02'], { dong: '중문동' }); check('가입: 제주 서귀포 + 제주시 애월 권역', j.ok && j.zone === '50130', j);
check('가입: 제주 → 부산 거절', rejects(signup('50130', ['26110'])));
j = signup('41570', [], { dong: '없는동' }); check('가입: 사무소 동을 모르면 그 시군구에서 사무소가 가장 많은 권역', j.ok && j.zone === '41570-03', j);

/* 변경 */
const A = signup('11680', ['11650-01', '11710-02'], { dong: '대치동' });
let r = up(A, ['11650-02', '11710-01']); check('변경: 2곳 모두 교체', r.ok && exOf(A.id) === '["11650-02","11710-01"]', r);
up(A, ['11680-01']); up(A, ['11710-01', '11650-01']); r = up(A, []);
check('변경: 반복 변경·모두 빼기', r.ok && exOf(A.id) === '[]', r);
up(A, ['11650-01', '11710-02']);
r = up(A, ['11650-02'], { og: '41570', dong: '고촌읍' }); check('변경: 사무소 권역 고정(og·동 바꿔 보내도 무시)', r.ok && meRow(A.id).og === '11680' && r.me.zone === '11680-02', r);
up(A, ['11650-01', '11710-02']);
check('변경: 세 번째 거절 + 예전 값 유지', rejects(up(A, ['11650-01', '11710-01', '11710-02'])) && exOf(A.id) === '["11650-01","11710-02"]');
check('변경: 다른 관리코드 거절 + 예전 값 유지', rejects(E.post({ action: 'update', reg: meRow(A.id).reg, code: 'WRONG', extras: ['11650-02'] })) && exOf(A.id) === '["11650-01","11710-02"]');
const B = signup('11650', ['11680-01'], { dong: '반포동' });
check('변경: 다른 회원의 관리코드로 남의 줄 못 바꿈', rejects(E.post({ action: 'update', reg: meRow(A.id).reg, code: B.code, extras: [] })) && exOf(A.id) === '["11650-01","11710-02"]');
check('변경: 없는 권역 거절 + 예전 값 유지', rejects(up(A, ['11999'])) && rejects(up(A, ['11680-09'])) && exOf(A.id) === '["11650-01","11710-02"]');
check('변경: 상위 지역 우회(서초구 전체) 거절 + 예전 값 유지', rejects(up(A, ['11650'])) && exOf(A.id) === '["11650-01","11710-02"]');
E.ctx.CacheService.getScriptCache().put('list', 'x');
const removed = []; const C0 = E.ctx.CacheService.getScriptCache; E.ctx.CacheService.getScriptCache = () => { const c = C0(); return Object.assign({}, c, { remove: k => { removed.push(k); c.remove(k); } }); };
up(A, ['11650-02']); check('변경: 서버 목록 캐시 지움', removed.indexOf('list') >= 0);
E.ctx.CacheService.getScriptCache = C0;
/* 저장 중 실패: 줄 쓰기가 실패하면 예전 값 그대로 */
up(A, ['11650-01', '11710-02']);
const GR = SH.getRange; SH.getRange = function (r0, c0, nr, nc) { const g = GR.call(SH, r0, c0, nr, nc); return Object.assign({}, g, { setValues() { throw new Error('simulated storage failure'); }, setValue() { throw new Error('simulated storage failure'); } }); };
check('변경: 저장 중 실패 → 예전 권역 그대로', rejects(up(A, ['11680-01'])) && exOf(A.id) === '["11650-01","11710-02"]');
SH.getRange = GR;
check('변경: 한 번에 저장(setValues 한 번) — 칸마다 따로 쓰지 않음', /rg\.setValues\(\[row\]\);/.test(E.gs) && !/const set = \(h, v\) => sh\.getRange\(me\.row/.test(E.gs.slice(E.gs.indexOf('function update(b)'), E.gs.indexOf('function update(b)') + 3000)));
/* 권역 표를 못 읽으면: 가입·변경 거절, 예전 값 유지 */
resetMap(null);
check('표 못 읽음: 변경 거절 + 예전 값 유지', rejects(up(A, ['11680-01'])) && exOf(A.id) === '["11650-01","11710-02"]');
check('표 못 읽음: 가입 거절', rejects(signup('11680', [], { dong: '역삼동' })));
resetMap(FIX);

/* 노출(isActive)·목록 */
const isActive = run('isActive'), D = s => run(`new Date('${s}')`);
check('노출: 미승인 제외', !isActive({ approved: false, expires: D('2027-01-01') }));
check('노출: 만료 제외', !isActive({ approved: true, expires: D('2026-12-01') }));
check('노출: 승인 + 만료일 비어 있음 제외(#417)', !isActive({ approved: true, expires: '' }));
check('노출: 승인 + 만료일 앞으로 = 노출', isActive({ approved: true, expires: D('2027-01-31') }));
/* 승인·만료일 넣고 공개 목록 */
const approve = (id, exp) => { const rr = meRow(id).row; SH.getRange(rr, H.indexOf('승인') + 1).setValue(true); SH.getRange(rr, H.indexOf('만료일') + 1).setValue(D(exp)); };
approve(A.id, '2027-01-31'); approve(B.id, '2026-12-01');
const L = JSON.parse(E.get({ action: 'list' }).s);
const la = L.agents.find(x => x.id === A.id);
check('공개 목록: 권역 ID로 노출(사무소 권역 먼저)', la && JSON.stringify(la.r) === '["11680-02","11650-01","11710-02"]', la);
check('공개 목록: 만료 회원 빠짐', !L.agents.some(x => x.id === B.id));
/* 예전 회원(시군구 추가 지역) 옮기기 */
const old = []; old[H.indexOf('id')] = 'AOLD0001'; old[H.indexOf('등록번호')] = 'QA-OLD'; old[H.indexOf('관리코드')] = 'OLDCODE1'; old[H.indexOf('사무소구코드')] = '41570'; old[H.indexOf('사무소동')] = '고촌읍';
old[H.indexOf('추가구')] = '["41220","41830","44150"]'; old[H.indexOf('단지')] = '[]'; old[H.indexOf('승인')] = true; old[H.indexOf('만료일')] = D('2027-02-15'); old[H.indexOf('상품')] = '기본'; old[H.indexOf('유형')] = '대표';
SH.appendRow(old);
const lo = E.post({ action: 'login', reg: 'QA-OLD', code: 'OLDCODE1' });
check('예전 회원: 사무소 권역 = 김포 고촌읍·풍무동', lo.ok && lo.me.zone === '41570-01', lo);
check('예전 회원: 시군구 추가 지역 → 사무소가 가장 많은 권역(평택 고덕·양평 양평읍)으로 읽기, 2곳까지', lo.ok && JSON.stringify(lo.me.extras) === '["41220-01","41830-01"]', lo.me);
check('예전 회원: 관리 화면 안내(옮긴 내용)', lo.me.moved.length === 2 && lo.me.moved[0].from === '41220' && lo.me.moved[0].toName === '평택 고덕동');
check('예전 회원: 이용 기간 그대로', lo.me.expires === '2027-02-15');
const L2 = JSON.parse((run("CacheService.getScriptCache().remove('list')"), E.get({ action: 'list' })).s).agents.find(x => x.id === 'AOLD0001');
check('예전 회원: 공개 목록도 권역으로', L2 && JSON.stringify(L2.r) === '["41570-01","41220-01","41830-01"]', L2);
r = E.post({ action: 'update', reg: 'QA-OLD', code: 'OLDCODE1', extras: ['41570-02'] });
check('예전 회원: 저장하면 권역 ID로 바뀜·안내 사라짐', r.ok && exOf('AOLD0001') === '["41570-02"]' && r.me.moved.length === 0, r);
/* 매물 단지: 권역 안만 */
const P = signup('11680', ['11650-01'], { dong: '역삼동', plan: 'premium', danji: [{ k: '11650|반포동|래미안', n: '래미안' }] });
check('매물 단지: 노출 권역 안 단지 등록', P.ok, P);
check('매물 단지: 같은 구라도 고르지 않은 권역(서초동) 거절', rejects(signup('11680', ['11650-01'], { dong: '역삼동', plan: 'premium', danji: [{ k: '11650|서초동|삼풍', n: '삼풍' }] })));
/* 중개 문의(lead): 단지 권역으로 */
check('서버 문의 대상: 단지 권역(agzServes)', /agzServes\(a, g, key \? key\.split\('\|'\)\[1\]/.test(E.gs));
const serves = run('agzServes'), M = run('agzMap()');
check('문의 대상: 역삼동 단지 → 역삼 권역 회원만', serves({ og: '11650', dong: '반포동', extras: ['11680-01'] }, '11680', '역삼동', M) && !serves({ og: '11650', dong: '반포동', extras: ['11680-02'] }, '11680', '역삼동', M));
check('문의 대상: 동을 모르면 같은 시군구 권역', serves({ og: '11650', dong: '반포동', extras: ['11680-02'] }, '11680', '', M));
check('서버 버전 v179 이상 · 변경 요약', Number(run('SERVER_VERSION').slice(1)) >= 179 && /v179 변경 요약 한 줄/.test(E.gs));
check('가격·결제 상수 그대로', /기본: \{ d30: 29000, d90: 78300, found90: 60900 \}/.test(E.gs) && /const MAX_EXTRA = 2;/.test(E.gs));

/* ---------- ② 실제 권역 표 ---------- */
const has = f => fs.existsSync(path.join(ROOT, f));
if (has('data/agent-zones.json')) {
  const Z = JSON.parse(read('data/agent-zones.json')), C = JSON.parse(read('data/agent-census.json')), MAP = JSON.parse(read('data/agent-zone-map.json')), EM = JSON.parse(read('data/agent-emd.json'));
  const seen = {}; let dup = 0;
  Z.zones.forEach(z => z.members.forEach(m => { if (seen[m[0]]) dup++; seen[m[0]] = z.id; }));
  const missing = Object.keys(EM.emd).filter(c => !seen[c]);
  check(`실제 표: 읍면동 ${Object.keys(EM.emd).length}곳 누락 0`, missing.length === 0, missing.slice(0, 5));
  check('실제 표: 읍면동 중복 0', dup === 0, dup);
  check('실제 표: 공식 목록에 없는 코드 0', Object.keys(seen).every(c => EM.emd[c]));
  check('실제 표: 권역 ID 고유·형식', new Set(Z.zones.map(z => z.id)).size === Z.zones.length && Z.zones.every(z => /^\d{5}(-\d{2})?$/.test(z.id) && z.id.slice(0, 5) === z.sgg));
  check('실제 표: 권역 사무소 수 = 읍면동 합', Z.zones.every(z => z.n === z.members.reduce((s, m) => s + m[2], 0) && z.members.every(m => C.counts[m[0]] === m[2])));
  check('실제 표: 시군구 256 · 수 합계 = 배정 수', Object.keys(Z.sgg).length === 256 && Z.zones.reduce((s, z) => s + z.n, 0) === Z.totals.assigned);
  check('실제 표: 서울 25개 구 모두 A', Object.keys(Z.sgg).filter(g => g.slice(0, 2) === '11').length === 25 && Object.keys(Z.sgg).filter(g => g.slice(0, 2) === '11').every(g => Z.sgg[g].cls === 'A'));
  check('실제 표: A/B/C 기준(800·300 — 등록현황 있으면 그 수, 없으면 표준데이터 배정+미배정)', Object.entries(Z.sgg).every(([g, s]) => { const b = s.regN != null ? s.regN : s.n + s.unassigned; return s.cls === (g.slice(0, 2) === '11' || b >= 800 ? 'A' : b >= 300 ? 'B' : 'C'); }));
  check('실제 표: C·세부 분할 대기 = 시군구 전체 한 권역(ID=시군구 코드)', Object.entries(Z.sgg).filter(([, s]) => s.cls === 'C' || s.pending).every(([g, s]) => s.zones.length === 1 && s.zones[0] === g));
  check('실제 표: B = 2~4권역', Object.values(Z.sgg).filter(s => s.cls === 'B' && !s.pending).every(s => s.zones.length >= 2 && s.zones.length <= 4), Object.values(Z.sgg).filter(s => s.cls === 'B' && !s.pending && (s.zones.length < 2 || s.zones.length > 4)).map(s => s.name));
  check('실제 표: A 권역 250 넘으면 예외 사유', Z.zones.filter(z => z.cls === 'A' && z.n > 250).every(z => z.exceptionReason));
  check('실제 표: 300곳 이상 권역은 모두 사유', Z.zones.filter(z => z.n >= 300).every(z => z.exceptionReason));
  check('실제 표: 모든 권역 공식 집계 근거(또는 세부 분할 자료 대기 = 시군구 전체 1권역)·기준일', Z.zones.every(z => /공식 집계/.test(z.verify) || (z.pending && /세부 분할 자료 대기/.test(z.verify) && z.id === z.sgg)) && /^\d{4}-\d{2}-\d{2}$/.test(Z.asOf) && /^[0-9a-f]{64}$/.test(Z.sha256));
  check('실제 표: 미배정 2% 미만(주소·좌표 둘 다 없는 사무소만)', Z.totals.unassignedPct < 2, Z.totals);
  check('실제 표: 화면·서버용 작은 표와 같음', Object.keys(MAP.z).length === Z.zones.length && Z.zones.every(z => MAP.z[z.id] && MAP.z[z.id][2] === z.n) &&
    Object.entries(MAP.d).every(([g, d]) => Object.entries(d).every(([nm, k]) => Z.zones.find(z => z.id === g + '-' + k).members.some(m => m[1] === nm))));
  check('실제 표: 작은 표 90KB×2 이하(서버 캐시 나눠 담기)', JSON.stringify(MAP).length < 180000);
  check('실제 표: 개인정보 칸 없음', !/estblRegNo|medOfficeNm|rprsvNm|telno|lctnLotnoAddr|"h":\[/.test(read('data/agent-census.json') + read('data/agent-zones.json')));
  /* ChatGPT #418 audit.cjs (engine research/chatgpt/broker-territory-qa) 그대로 */
  const AUD = path.join(ROOT, 'tools/qa/broker-territory-audit.cjs');
  if (fs.existsSync(AUD)) {
    const src = fs.readFileSync(AUD, 'utf8'), mod = { exports: {} };
    const fn = new Function('require', 'process', 'module', src.replace(/^#!.*\n/, '').replace(/\nif\(process\.argv\[2\]==='--self-test'\)[\s\S]*$/, '\nmodule.exports=audit;'));
    fn(require, { argv: [], exitCode: 0 }, mod);
    const official = { sourceUrl: 'https://www.data.go.kr/data/15123990/openapi.do', asOf: Z.asOf, sha256: Z.sha256, areas: Object.keys(EM.emd).map(c => ({ code: c, parent: c.slice(0, 5), count: C.counts[c] })) };
    const registry = { sourceSha256: Z.sha256, asOf: Z.asOf, version: Z.version, territories: Z.zones.map(z => Object.assign({ id: z.id, parent: z.sgg, members: z.members.map(m => m[0]), count: z.n }, z.exceptionReason ? { exceptionReason: z.exceptionReason } : {})) };
    const res = mod.exports(official, registry);
    check(`ChatGPT #418 audit: 오류 0 (읍면동 ${res.officialAreas} · 권역 ${res.territories} · 300+ 검토 ${res.review300Plus.length})`, res.ok, res.errors.slice(0, 5));
  } else check('ChatGPT #418 audit 파일 있음', false);
  /* 세종·양평·김포 실제 모양 */
  const zs = g => (Z.sgg[g] || {}).zones || [];
  check('실제 표: 세종 1개 시 — 권역은 세종 안에서만', zs('36110').length >= 1 && zs('36110').every(id => id.slice(0, 5) === '36110'));
  check('실제 표: 인천 신설구·화성 4개 구 코드 있음', ['28125', '28155', '28275', '28290', '41591', '41593', '41595', '41597'].every(g => Z.sgg[g]));
} else check('실제 권역 표 data/agent-zones.json 있음', false);

/* 등록현황 읽기(가상 줄) */
{
  const B = require('./agent-zones-build.js'), EM = B.loadEmd();
  const R = B.parseReg({ rows: [{ '시도': '경기도', '시군구': '김포시', '공인중개사': 1000, '중개인': 50, '법인': 12, '분사무소': 3 }, { '시도': '인천광역시', '시군구': '서구', '공인중개사': 10 }, { '시도': '경기도', '시군구': '화성시', '공인중개사': 900 }, { '시도': '서울특별시', '시군구': '강남구', '공인중개사': 3000 }] }, EM);
  check('등록현황: 시군구 이름 → 코드·분사무소 뺌', R.counts['41570'] === 1062 && R.counts['11680'] === 3000);
  check('등록현황: 예전 이름(인천 서구·화성시)은 여러 곳이라 못 맞춤으로 보고', R.miss.length === 2);
}

/* ---------- ③ 화면 ---------- */
const page = read('agent/index.html');
check('가입 화면: 권역 표 읽기·사무소 동 선택(필수)', /data\/agent-zones\.json/.test(page) && /<select id="a_dong">/.test(page) && /사무소 동\(읍·면\)을 골라 주세요/.test(page));
check('가입 화면: 권역 이름 + 포함 동 목록 표시', /zDongs\(id\)\.join\(' · '\)/.test(page) && /class="zpick"/.test(page));
check('가입 화면: 추가 2곳·같은 시·도·세종 예외', /ZNEAR = \{'36110':\['30','43111','43112','43113','43114','44150'\]\}/.test(page) && /추가 권역은 \$\{RULE\.maxExtra\}곳까지/.test(page));
check('가입 화면: 예전 \'구\' 선택 문구 없음', !/추가 지역은 \$\{RULE\.maxExtra\}개 구|사무소 구 \+ 원하는 구 2곳|3개 구 추천|data-g="\$\{c\}"/.test(page));
check('관리 화면: 옮긴 권역 안내·이용 기간 그대로', /노출 지역이 <b>권역<\/b>으로 바뀌었어요/.test(page) && /이용 기간은 그대로예요/.test(page));
check('관리 화면: 저장 실패 시 예전 권역 유지 안내', /예전 권역이 그대로 유지돼요/.test(page));
const ag = read('assets/agents.js');
check('agents.js: 권역 표·near 하나로', /data\/agent-zone-map\.json/.test(ag) && /function near\(list, g, dong, M\)/.test(ag));
['buy/report/index.html', 'mine/index.html', 'assets/lead.js'].forEach(f => check(`노출: ${f} 가 같은 권역 찾기(near) 사용`, /\.near\(/.test(read(f))));
check('lead.js 판 올림(v=5) — 리포트·내 집·서비스 워커', /lead\.js\?v=5/.test(read('buy/report/index.html')) && /lead\.js\?v=5/.test(read('mine/index.html')) && /lead\.js\?v=5/.test(read('sw.js')));
/* agents.js near 실제 실행 */
const win = {}; vm.runInNewContext(ag, { window: win, localStorage: { getItem: () => '' }, fetch: () => Promise.reject(new Error('x')), setTimeout, clearTimeout, navigator: {}, document: { addEventListener() {}, currentScript: { src: 'https://x/jangdaejang-calc/assets/agents.js' } }, addEventListener() {}, location: { href: 'https://x/jangdaejang-calc/agent/' }, URL });
const AG = win.JDJ_AGENTS, LST = [{ id: 'a', r: ['11680-01'] }, { id: 'b', r: ['11680-02', '41570-01'] }, { id: 'c', r: ['11680'] }, { id: 'd', r: ['44150'] }];
const ids = x => x.map(a => a.id).join(',');
check('near: 역삼동 단지 → 역삼 권역 회원만', ids(AG.near(LST, '11680', '역삼동', FIX)) === 'a');
check('near: 동을 모르면 같은 시군구 권역 모두', ids(AG.near(LST, '11680', '없는동', FIX)) === 'a,b,c');
check('near: 시군구 전체 권역(공주)', ids(AG.near(LST, '44150', '신관동', FIX)) === 'd');
check('near: 표 없으면 예전처럼 시군구', ids(AG.near(LST, '11680', '역삼동', null)) === 'a,b,c');
check('zoneOf: 읍 이름 뒤 리가 붙어도', AG.zoneOf('41570', '고촌읍 신곡리', FIX) === '41570-01');
/* 경쟁 업체 이름·내부 주소 */
const pub = ['agent/index.html', 'agent/my/index.html', 'assets/agents.js', 'assets/lead.js', 'data/agent-zones.json', 'data/agent-zone-map.json', 'data/agent-census.json'].filter(has).map(read).join('\n');
check('경쟁 업체 이름 없음', !/집라이즈|ziprise|itpromap|아이티프로맵/i.test(pub));
check("다른 화면에 'assistant/' 글자 없음", !/assistant\//.test(read('agent/index.html') + read('assets/agents.js') + read('assets/lead.js')));
check("'카카오 계정으로 로그인' 문구 없음", !/카카오 계정으로 로그인/.test(read('agent/index.html')));

console.log(`agent-zones(engine #416 노출 권역 가입·변경·노출): ${pass} 통과 · ${fail} 실패`);
process.exitCode = fail ? 1 : 0;
