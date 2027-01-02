/* 탈퇴 안내 화면(withdraw/) ↔ 실제 화면 글자·서버 처리·처리방침이 같은지 — node tools/withdraw-page-test.js */
'use strict';
const fs = require('fs'), path = require('path'), rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const W = rd('withdraw/index.html'), L = rd('login/index.html'), A = rd('assets/auth.js'), G = rd('tools/agent-backend.gs'), P = rd('privacy/index.html'), T = rd('terms/index.html');
let ok = 0, bad = 0; const check = (n, c) => { if (c) ok++; else { bad++; console.log('  실패: ' + n); } }, main = W.slice(W.indexOf('<main')), gone = main.slice(main.indexOf('id="gone"'), main.indexOf('</ul>', main.indexOf('id="gone"'))), keep = main.slice(main.indexOf('id="keep"'), main.indexOf('</table>'));
for (const t of ['탈퇴하기', '한 번 더 누르면 탈퇴해요']) check('단추 글자가 실제 화면과 같음: ' + t, main.includes('[' + t + ']') && L.includes(t));
check('로그인 단추 글자', main.includes('[카카오 간편 로그인]') && A.includes("'카카오 간편 로그인'")); check('끝났다는 글', main.includes('탈퇴했어요.') && L.includes('<b>탈퇴했어요.</b>'));
check('로그인 없이 열림(로그인 코드를 부르지 않음)', !/assets\/auth\.js/.test(W) && !/noindex/.test(W)); check('연락처 자리와 그것을 채우는 파일', /data-biz="contact"/.test(main) && /assets\/biz\.js/.test(W));
check('다시 확인 10분 · 다시 가입 20분 · 탈퇴 기록 30일 = 서버', /WD_RECHECK_MIN = 10, WD_KEEP_DAYS = 30/.test(G) && /약 10분 뒤/.test(main) && /20분쯤 뒤/.test(G) && /20분쯤/.test(main) && /탈퇴를 끝냈다는 기록[^]*?30일/.test(keep));
/* 서버가 회원 자료를 지우는 곳(wdStores)마다 안내에 해당하는 말이 있어야 함. 새 저장소가 생기면 여기서 걸림 */
const MAP = { SH_AX: '알림', SH_UA: '알림', SH_BPP: '브리핑', SH_BPC: '브리핑', SH_B: '브리핑', SH_BR: '회원번호', SH_BMF: '브리핑', SH_CMP: '건물 후기', SH_CMV: '인증 사진', SH_DP: '제휴 업체', SH_DPA: '제휴 업체', SH_QA: '예측', SH_QN: '예측', SH_QP: '예측', SH_QSE: '예측', SH_QR: '예측', SH_MVL: '이사 견적', SH_MVP: '제휴 업체', SH_CSB: '상담 채팅', SH_CSRM: '상담 채팅', SH_CSQ: '질문·답변', SH_CSA: '질문·답변', SH_CSP: '전문가', SH_HT: '회원번호', SH_LDL: '분양 상담', SH_LDA: '분양 상담', SH_PXP: '제휴 업체', SH_PX: '제휴 업체', SH_U: '회원번호', SH_S: '로그인 기록', SH_LK: '회원번호' };
const st = G.slice(G.indexOf('function wdStores('), G.indexOf('/** 이 표에 남은 줄')), ns = [...new Set([...st.matchAll(/n: (SH_\w+)/g)].map(m => m[1]))]; check('지우는 표 ' + ns.length + '개가 모두 안내에 있음', ns.length >= 29 && ns.every(n => MAP[n] && gone.includes(MAP[n])));
check('대화 기록도 지움', /'대화'/.test(G) && /AI 비서 대화/.test(gone)); check('무료 지킴이만 바로 지우고 결제한 지킴이는 끝난 뒤 30일', /JGC\['상품'\]\]\) === 'free'/.test(G) && /무료 지킴이/.test(gone) && /끝나거나 중지한 날부터 30일 뒤/.test(P) && /따로 결제한 지킴이[^]*?30일/.test(keep));
check('결제 5년·분쟁 3년 = 처리방침', /대금 결제 기록 5년, 소비자 불만·분쟁 처리 기록 3년/.test(P) && /결제·환불·계약 기록<\/td><td>5년/.test(keep) && /분쟁 처리 기록<\/td><td>3년/.test(keep)); check('세금 증빙 5년 = 처리방침', /「국세기본법」에 따라 5년/.test(P) && /증빙<\/td><td>5년/.test(keep));
check('지운 글 처리 기록·신고 기록 1년 = 약관', /처리 기록\(글 번호·상태·날짜\)만 1년/.test(T) && /신고 기록<\/td><td>1년/.test(keep));
check('휴대폰 알림: 계정과 이어진 신청은 탈퇴로 지우고(실제 동작은 withdraw-push-test), 로그인 없이 켠 것만 남는다고 안내', /function pushUserGone[^]{0,900}sh\.deleteRow/.test(G) && /휴대폰 알림 신청\(로그인한 모든 기기\)/.test(gone) && /로그인하지 않은 채 켠 알림/.test(main) && /\[휴대폰 알림 끄기\]/.test(main) && /탈퇴하면 회원번호·닉네임과 계정에 저장한 자료·알림 신청을 바로 삭제/.test(P.replace(/<[^>]+>/g, '')) && rd('assets/asst-push.js').includes('b.au = 1'));
check('아침 소식 보낸 기록 7일 = 서버·처리방침', /DYC_KEEP = 7/.test(G) && /7일 동안/.test(P) && /아침 소식을 보낸 기록[^]*?<td>7일/.test(keep));
console.log('탈퇴 안내 화면: ' + ok + '개 통과, ' + bad + '개 실패'); process.exit(bad ? 1 : 0);
