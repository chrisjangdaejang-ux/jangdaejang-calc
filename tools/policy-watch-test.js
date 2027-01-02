// 정책·대출 지식 베이스(assets/policy-kb.js)와 매주 공식 출처 점검(tools/policy-watch.js) 시험 — engine #239, 대표 2026-12-10 13:40
//   지식 베이스: 항목마다 공식 출처 주소·확인일·상태, 숫자는 규칙 파일에서 읽음(직접 적은 숫자가 규칙 파일과 같은지), 소문은 공식 부인 출처
//   점검: 처음은 기준만 저장(알림 없음) → 목록의 새 대출 발표 제목·안내 숫자 바뀜은 알림, 메뉴·방문자 수·시각만 바뀐 것은 알림 없음, 접속 실패는 '바뀜' 아님, 지난 예정일·오래된 확인일 알림
'use strict';
const path = require('path');
const K = require('../assets/policy-kb.js'), W = require('./policy-watch.js'), R = require('../assets/loan-rules.js');
const FX = path.join(__dirname, 'fixtures', 'policy-watch');
let ok = 0, bad = 0;
const check = (m, c, x) => { if (c) ok++; else { bad++; console.log('  ✗ ' + m + (x != null ? ' — ' + x : '')); } };

(async () => {
  console.log('① 지식 베이스');
  const it = K.items();
  check('항목 15개 이상', it.length >= 15, it.length);
  it.forEach(x => {
    const ss = (x.src || []).map(K.src);
    check(`${x.id}: 출처가 모두 풀림`, ss.length && ss.every(Boolean), (x.src || []).filter(s => !K.src(s)).join(','));
    check(`${x.id}: 공식 출처 주소(https, 정부·공공기관·법령)`, ss.some(s => s && /^https:\/\/([\w.-]+\.)?(go\.kr|korea\.kr|law\.go\.kr|lawmaking\.go\.kr)\b/.test(s.url)), ss.map(s => s && s.url).join(' '));
    check(`${x.id}: 확인일·상태·적용일`, /^\d{4}-\d{2}-\d{2}$/.test(x.checked) && ['official', 'bill', 'denied', 'unconfirmed'].includes(x.status) && /^\d{4}-\d{2}-\d{2}$/.test(x.eff));
    check(`${x.id}: 쉬운 말 설명(~요)`, /요[.)]?(\s|$)/.test(x.say));
  });
  check('2026.12.22 공포된 항목은 official 로 표시(종부세 14억·장기거주공제 — 법률 제22151호·제22153호)', K.byId('cpt2027').status === 'official' && K.byId('cgt2028').status === 'official');
  check('15억 경계선 숫자 = 규칙 파일(6억·4억·2억)', /최대 6억 원/.test(K.byId('cap').nums[0].v) && R.CAP.v[0].max === 60000 && /4억 원/.test(K.byId('cap').nums[1].v) && /2억 원/.test(K.byId('cap').nums[2].v));
  check('보금자리론 설명 숫자 = 규칙 파일(6억·3.6억·4.2억)', /6억 원 이하/.test(K.byId('bogeum').nums[0].v) && /3억 6,000만 원 · 생애최초 4억 2,000만 원/.test(K.byId('bogeum').nums[1].v));
  check('스트레스 금리 설명 = 규칙 파일(변동 +3·주기형 +1.2)', K.byId('stress').nums[0].v === '+3%p' && K.byId('stress').nums[2].v === '+1.2%p');
  check('정책 대출 상품 안내 확인일은 공사 원문을 본 날(2026-11-21)', ['bogeum', 'didim', 'baby'].every(id => K.byId(id).checked === R.SRC.hfBogeum.checked));
  const ru = K.RUMORS[0];
  check('소문: 부인 출처 + 현행 공식 규칙 출처 함께', ru.status === 'denied' && ru.src.includes('denial261020') && ru.src.includes('fsc251015'));
  check("질문으로 찾기: '15억 경계선' → cap", K.find('15억 경계선이 뭐야').some(x => x.id === 'cap'));
  check('감시 주소 20개 이상(목록 1·상품 안내 4·출처 주소)', K.watch().length >= 20 && K.watch().filter(w => w.kind === 'list').length === 1);
  check('오늘(12/10) 점검할 것 없음', K.audit('2026-12-10').length === 0, JSON.stringify(K.audit('2026-12-10')));
  const a2 = K.audit('2027-01-05');
  check('2027-01-05: 예정일(2027-01-01) 지남 알림·지방 스트레스 DSR 연장(2027-06-30까지)이라 기간 끝 알림 없음', !a2.some(a => a.kind === 'due' && /stress:/.test(a.id)) && a2.some(a => /2027-01-01/.test(a.t)));
  check('2027-07-05: 지방 스트레스 DSR 유예 끝 알림', K.audit('2027-07-05').some(a => a.kind === 'due' && /2027-06-30/.test(a.t)));
  check('2027-02-15: 확인일 30일 넘은 항목 알림', K.audit('2027-02-15').some(a => a.kind === 'stale'));

  console.log('② 매주 점검');
  const L = W.listTitles(require('fs').readFileSync(path.join(FX, 'a', 'fscList.html'), 'utf8'), K.watch()[0].kw);
  check('목록: 대출 관련 제목만(펀드·투자상품 제외)', L.length === 1 && /가계대출/.test(L[0]), L.join(' | '));
  const f1 = W.fingerprint(require('fs').readFileSync(path.join(FX, 'a', 'hfBogeum.html'), 'utf8')), f2 = W.fingerprint(require('fs').readFileSync(path.join(FX, 'b', 'hfBogeum_same.html'), 'utf8'));
  check('숫자 지문: 방문자 수·시각만 바뀌면 같음', f1.fp && f1.fp === f2.fp, `${f1.fp} ${f2.fp}`);
  const r1 = await W.check(null, { fixture: path.join(FX, 'a'), fixtureMissFail: true, today: '2026-12-10' });
  check('처음 점검: 기준만 저장, 알림 없음', r1.alerts.length === 0 && r1.state.pages.hfBogeum && r1.state.seen.length === 1, JSON.stringify(r1.alerts));
  check('처음 점검: 접속 실패(자료 없음)는 다음 주 다시(알림 아님)', r1.notes.some(n => /접속 실패/.test(n)));
  const r2 = await W.check(r1.state, { fixture: path.join(FX, 'b'), today: '2026-12-17' });
  check('둘째 점검: 새 대출 발표 제목 알림', r2.alerts.some(a => a.kind === 'new' && /2027년 상반기 스트레스 DSR/.test(a.t)), JSON.stringify(r2.alerts));
  check('둘째 점검: 보금자리론 안내 숫자 바뀜 알림(6억 → 7억)', r2.alerts.some(a => a.kind === 'changed' && a.id === 'hfBogeum'));
  check('둘째 점검: 금리 안내는 그대로라 알림 없음', !r2.alerts.some(a => a.id === 'hfRate'));
  const r3 = await W.check(r2.state, { fixture: path.join(FX, 'b'), today: '2026-12-20' });
  check('셋째 점검: 같은 내용이면 알림 없음', r3.alerts.length === 0, JSON.stringify(r3.alerts));
  const r3b = await W.check(r3.state, { fixture: path.join(FX, 'b'), today: '2026-12-28' });
  check('숫자가 그대로인 출처(보금자리론 금리 안내)는 확인일이 새로워져 오래됨 알림 없음', !r3b.alerts.some(a => a.id === 'bogeum') && r3b.alerts.some(a => a.id === 'didim' && a.kind === 'stale'), JSON.stringify(r3b.alerts.map(a => a.id)));
  const st = W.stateFromBody(W.bodyOf(r3.state, r3));
  check('이슈 본문 숨은 칸에 상태 저장·복원', st && st.pages.hfBogeum.fp === r3.state.pages.hfBogeum.fp && st.seen.length === r3.state.seen.length);
  check('보고 글: 확인할 파일 안내', /assets\/loan-rules\.js/.test(W.report(r2)));
  let s = r3.state; for (const d of ['2026-12-31', '2027-01-07']) s = (await W.check(s, { fixture: path.join(FX, 'missing'), fixtureMissFail: true, today: d })).state;
  const r4 = await W.check(s, { fixture: path.join(FX, 'missing'), fixtureMissFail: true, today: '2027-01-14' });
  check('3주 연속 접속 실패면 사람 확인 알림', r4.alerts.some(a => a.kind === 'fail'));

  console.log(`\n정책 지식 베이스·출처 점검 시험: 통과 ${ok} · 실패 ${bad}`);
  if (bad) process.exitCode = 1;
})();
