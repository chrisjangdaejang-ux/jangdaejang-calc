/* AI 답 안 '양식으로 자세히 계산하기' 단추(대표 12/15 13:16 — 홈 질문창 하나, 계산 양식은 답 안 단추로) */
const path = require('path');
const H = Object.assign({}, require('../assets/answer-render.js'), require('../assets/asst-view.js'));
let pass = 0, fail = 0;
const check = (n, c, i) => { if (c) pass++; else { fail++; console.log('  실패: ' + n, i === undefined ? '' : JSON.stringify(i)); } };
const f1 = H.formLinks([{ t: '지도에서 찾아보기', href: 'map/' }, { t: '대출 한도 자세히', href: 'loan/' }]);
check('계산 화면 링크를 맨 앞 [양식으로 자세히 계산하기 (대출 한도)]로', f1[0].form && f1[0].t === '양식으로 자세히 계산하기 (대출 한도)' && f1[0].href === 'loan/' && f1[1].href === 'map/', f1);
check('계산 화면이 아니면 그대로', JSON.stringify(H.formLinks([{ t: '단지 정보', href: 'mine/?d=1' }])) === JSON.stringify([{ t: '단지 정보', href: 'mine/?d=1' }]));
check('세금·갈아타기·청약·전세 안전·재개발·은퇴', ['tax/#acq', 'switch/', 'chungyak/', 'jeonse/safety/', 'villa/calc/', 'retire/', 'buy/'].every(h => H.formLinks([{ t: 'x 계산', href: h }])[0].form));
check('보고서(buy/report)는 양식 아님', !H.formLinks([{ t: '보고서', href: 'buy/report/' }])[0].form);
check('계산 링크가 둘이면 하나만 이름 바꿈', H.formLinks([{ t: '대출', href: 'loan/' }, { t: '세금', href: 'tax/' }]).filter(l => l.form).length === 1);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ai = H.html({ kind: 'ai', t: '대출 한도는 약 3억 원이에요.', links: [{ t: '대출 한도 자세히', href: 'loan/' }] }, { esc, href: x => x, row: 1 });
check('AI 답 화면에 단추가 보임', /class="p hy-form"[^>]*>양식으로 자세히 계산하기 \(대출 한도\) ›<\/a>/.test(ai), ai.slice(-300));
const nx = H.html({ kind: 'next', head: '다음에 해 볼 것', links: [{ t: '종부세 계산(여러 채)', href: 'tax/#cpt' }] }, { esc, href: x => x });
check('규칙 답(다음에 해 볼 것)에도', /양식으로 자세히 계산하기 \(종부세 계산\(여러 채\)\)/.test(nx), nx);
console.log(`asst-form-button: ${pass} 통과 · ${fail} 실패`);
if (fail) process.exitCode = 1;
/* 12/15 홈 확인 반복 오류: 일반 지식 답에 '집예보 자료에서 확인하지 못했어요'·용어 답에 '지도에서 찾아보기' */
{
  const fs = require('fs'), gs = fs.readFileSync(path.join(__dirname, 'agent-backend.gs'), 'utf8'), hy = (fs.readFileSync(path.join(__dirname, '..', 'assets', 'asst-view.js'), 'utf8') + fs.readFileSync(path.join(__dirname, '..', 'assets', 'assistant-v2.js'), 'utf8'));
  const ok1 = /'47\. 일반 지식은 자신 있게[^\n]*쓰지 않는다[^\n]*법정 기준·세율 숫자는 정확한 값으로/.test(gs);   // v197 대표 12/22: 일반 지식 숫자는 정확하게 씀
  const ok2 = /if \(!L\.length && results\.some\(x => x && x\.r && x\.r\.ok && x\.tool !== 'rule_info'/.test(hy);
  console.log((ok1 ? '  통과: ' : '  실패: ') + '규칙 47 일반 지식은 자료 유무 말 없이');
  /* (v1 파일 assistant-hybrid.js 삭제 — v1 전용 확인 뺌: 용어 답에는 기본 '지도에서 찾아보기' 안 붙임) */
  if (!ok1) process.exitCode = 1;
}
