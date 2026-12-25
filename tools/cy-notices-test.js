/* calc #544·engine #489 — 청약 진행·예정 공고(cy_notices)·비교군(cy_nearby) 데이터 도구
   ① 공고 자료(12/23 스냅숏 27행)의 모든 행이 시·도 약칭·정식 이름·시·군·구로 찾아짐(지역 이름 차이로 빠지는 일 없음)
   ② 대전 질문 → 대전도안 라온프라이빗(일정·주택형·분양가) · 비교군(같은 시·군·구·3년·±15㎡) 기준 줄·모집공고일·가점·경쟁률
   ③ 시·도가 여럿인 '서구'는 되물음 · 없는 지역은 없다고(다른 지역을 대신 쓰지 않음) · 세종·서울·지방 군
   실행: node tools/cy-notices-test.js */
'use strict';
const fs = require('fs'), path = require('path');
const X = require('../assets/asst-cy-notices.js'), AT = require('../assets/assistant-tools.js');
const FX = path.join(__dirname, 'fixtures', 'cy-1223');
let fail = 0, n = 0;
const check = (name, ok, extra) => { n++; if (!ok) { fail++; console.log('✗ ' + name, extra !== undefined ? JSON.stringify(extra).slice(0, 700) : ''); } else console.log('✓ ' + name); };
const E = { today: '2026-12-23', loadAux: p => { try { return JSON.parse(fs.readFileSync(path.join(FX, p + '.json'), 'utf8')); } catch (e) { return null; } } };
(async () => {
  const J = E.loadAux('chungyak/notices');
  /* ① 모든 행 */
  const miss = [];
  for (const r of J.rows) {
    for (const reg of [X.short(r.sd), r.sd, `${X.short(r.sd)} ${r.g}`, `${r.sd} ${r.g}`]) {
      const o = X.notices({ region: reg, status: 'all' }, J, '20261223');
      if (!o.ok || !o.value.items.some(x => x.no === r.no)) miss.push([r.no, reg]);
    }
  }
  check(`① 공고 ${J.rows.length}행 × (약칭·정식·약칭+시군구·정식+시군구) 모두 찾음`, !miss.length, miss.slice(0, 8));
  /* 시·군·구만으로(시·도가 하나뿐인 이름) */
  const guOnly = J.rows.filter(r => J.rows.filter(x => x.g === r.g && x.sd !== r.sd).length === 0 && !/^(중구|동구|서구|남구|북구)$/.test(r.g));
  const missG = guOnly.filter(r => { const o = X.notices({ region: r.g, status: 'all' }, J, '20261223'); return !(o.ok && o.value.items.some(x => x.no === r.no)); }).map(r => [r.no, r.g]);
  check(`① 시·군·구 이름만으로도(${guOnly.length}행)`, !missG.length, missG);
  /* ② 대전 */
  const dj = await AT.TOOLS.cy_notices.run({ region: '대전' }, E), it = dj.ok && dj.value.items[0];
  check('② 대전 → 대전도안 라온프라이빗 · 접수 전 · 1순위 2026.12.29 · 발표 2027년 1월 6일 · 주택형 3개·분양가', it && it.name === '대전도안 라온프라이빗' && it.phase === '접수 전' && it.first === '2026.12.29' && it.winners === '2027년 1월 6일' && it.types.length === 3 && /6억 9,980만 원/.test(it.types[0]), dj.value);
  check('② 표: 접수 시작 빠른 순 · 칸(단계·1순위·발표·주택형·분양가)', dj.tbl && dj.tbl.sort_basis === '접수 시작 빠른 순' && dj.tbl.head.join() === '단지,단계,1순위 접수,당첨자 발표,주택형(전용),분양가(최고)' && dj.tbl.rows[0][0] === '서구 대전도안 라온프라이빗', dj.tbl);
  for (const reg of ['대전광역시', '대전 서구', '대전광역시 서구', '대전시']) { const o = await AT.TOOLS.cy_notices.run({ region: reg }, E); check(`② 변형 "${reg}" → 같은 단지`, o.ok && o.value.items.some(x => x.name === '대전도안 라온프라이빗')); }
  const nb = await AT.TOOLS.cy_nearby.run({ no: it.no }, E);
  check('② 비교군: 같은 시·군·구(서구) · 최근 3년 · 전용 ±15㎡ 기준 줄 · 6곳 · 최근 모집공고 순', nb.ok && /같은 시·군·구\(서구\)/.test(nb.basis[0]) && /최근 3년/.test(nb.basis[0]) && /±15㎡/.test(nb.basis[0]) && nb.value.n >= 3 && nb.value.items.every((c, i, a) => i === 0 || String(a[i - 1].pb) >= String(c.pb)), nb.basis);
  check('② 비교군 표: 모집공고일(일까지)·전용·가점 최저·평균·최고·경쟁률 · 대상 단지 자신은 빼고', nb.tbl.head.join() === '단지,모집공고일,전용,당첨 가점(최저·평균·최고),경쟁률' && nb.tbl.rows.every(r => /^\d{4}\.\d{1,2}\.\d{1,2}$/.test(r[1])) && !nb.tbl.rows.some(r => /라온프라이빗/.test(r[0])), nb.tbl.rows);
  const nb2 = await AT.TOOLS.cy_nearby.run({ name: '대전도안 라온프라이빗' }, E);
  check('② 이름으로 불러도 같은 비교군', nb2.ok && nb2.value.n === nb.value.n);
  /* ③ */
  const sg = await AT.TOOLS.cy_notices.run({ region: '서구' }, E);
  check('③ "서구"만 → 어느 시·도인지 되물음(부산·대전 등)', !sg.ok && sg.why === 'need' && /부산/.test(sg.ask.t) && /대전/.test(sg.ask.t), sg);
  const sj = await AT.TOOLS.cy_notices.run({ region: '세종' }, E);
  check('③ 세종: 진행·예정 없음 → 없다고(다른 지역 단지 안 씀)', sj.ok && sj.value.n === 0 && /세종에는/.test(sj.value.head));
  const sjn = await AT.TOOLS.cy_nearby.run({ region: '세종', area: 84 }, E);
  check('③ 세종 비교군(지역·면적만으로)', sjn.ok && sjn.value.n >= 1 && /세종/.test(sjn.basis[0]), sjn.value && sjn.value.head);
  const se = await AT.TOOLS.cy_notices.run({ region: '서울' }, E);
  check('③ 서울: 진행·예정 공고 목록', se.ok && se.value.n >= 1 && se.value.items.every(x => x.sido === '서울특별시'));
  const gun = await AT.TOOLS.cy_notices.run({ region: '충남 예산군' }, E);
  check('③ 지방 군(충남 예산군): 없으면 없다고', gun.ok && gun.value.n === 0 && /예산군/.test(gun.value.head), gun.value && gun.value.head);
  const sh = await AT.TOOLS.cy_notices.run({ region: '부산', status: 'open' }, E), all = await AT.TOOLS.cy_notices.run({ region: '부산', status: 'all' }, E);
  check('③ status: open ⊂ upcoming ⊂ all', sh.ok && all.ok && (sh.value.n || 0) <= (await AT.TOOLS.cy_notices.run({ region: '부산' }, E)).value.n && all.value.n >= 1);
  const seoul = await AT.TOOLS.cy_notices.run({ region: '서울' }, E);
  check('LH 분양 공고·건축HUB 분양 후보: 후보는 "확정 아님" 설명과 함께 따로(청약 일정 목록에 섞지 않음)', seoul.ok && Array.isArray(seoul.value.candidates) && seoul.value.candidates.length >= 1 && /확정 아님/.test(seoul.value.candidates_note) && seoul.value.items.every(x => x.no) && seoul.value.candidates.every(c => c.units >= 100), seoul.value.candidates);
  const hw = await AT.TOOLS.cy_notices.run({ region: '경기 화성시' }, E);
  check('공고 없는 지역도 분양 후보는 따로 보여 줌(경기 화성시) · 시·군·구에 공고가 없으면 같은 시·도 공고를 "없음 → 대신"으로 밝혀 보여 줌', hw.ok && (hw.value.n === 0 || (hw.value.fallback && /화성시에는 없음/.test(hw.tbl.cap) && hw.value.items.every(x => x.sido === '경기도'))) && (hw.value.candidates || []).length >= 1 && hw.value.candidates.every(c => /화성시/.test(c.place)), hw.value);
  const dl = await AT.TOOLS.cy_notices.run({ region: '대전' }, E);
  check('대전: LH 임대(매입·국민임대)는 분양 목록에 넣지 않음', !(dl.value.lh || []).some(l => /임대/.test(l.kind)));
  check('도구 연결: 화면 자료 허용 목록에 chungyak/notices · 내 비서 화면이 파일을 읽음', require('../assets/asst-data-tools.js').AUX_RE.test('chungyak/notices') && /asst-cy-notices\.js\?v=/.test(fs.readFileSync(path.join(__dirname, '..', 'assistant', 'index.html'), 'utf8')));
  /* 단계별 수(독립 검증 12/25 CEO-CEO#1 — 표에 '발표 전' 단지가 있는데 '진행 중 공고 없음'이라 단정): counts 합 = 목록 수, phase_note 에 세 단계 */
  { const o = X.notices({ region: '경기', status: 'upcoming' }, J, '20261223'), c = o.value.counts || {};
    check('단계별 수: 접수 중·접수 전·발표 전 합 = 공고 수 · 안내 문장', o.ok && c.open + c.before + c.wait === o.value.n && /접수 중/.test(o.value.phase_note) && /당첨자 발표만 남은 곳/.test(o.value.phase_note), c); }
  console.log(`\n${n - fail}/${n} 통과`);
  process.exit(fail ? 1 : 0);
})();
