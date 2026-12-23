// 내 비서 사진·PDF 첨부(engine #279) — 가림·문서 종류·파일 검사·보안(보내지 않음)·미리 보기 스위치·연결
// 화면 동작(촬영·여러 장·순서·삭제·취소·읽기)은 브라우저 시험(engine docs/collab/53-attach-ocr.md 4장)으로 따로 확인해요.
const fs = require('fs'), path = require('path');
const R = require('../assets/doc-read.js'), G = require('../assets/guard-core.js');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log('  실패:', name, JSON.stringify(got).slice(0, 300)); } };

/* ① 가림 — 주민·외국인·법인등록번호, 휴대폰·전화, 계좌·카드 */
const m = R.mask;
check('① 주민번호(하이픈)', m('성명 이몽룡 주민등록번호 700101-1234567 주소') === '성명 이몽룡 주민등록번호 ******-******* 주소', m('700101-1234567'));
check('① 주민번호(뒷자리 이미 가림)', !/700101/.test(m('소유자 홍길동 700101-1******')), m('소유자 홍길동 700101-1******'));
check('① 주민번호(OCR 띄어쓰기)', !/1234567/.test(m('700101 - 1234567')), m('700101 - 1234567'));
check('① 주민번호(붙여 씀 13자리)', !/7001011234567/.test(m('번호 7001011234567')), m('번호 7001011234567'));
check('① 휴대폰', m('전화 010-1234-5678') === '전화 010-****-5678', m('전화 010-1234-5678'));
check('① 휴대폰(붙여 씀)', m('연락처 01012345678') === '연락처 010-****-5678', m('연락처 01012345678'));
check('① 유선(02)', m('사무소 02-3444-5008') === '사무소 02-****-5008', m('사무소 02-3444-5008'));
check('① 계좌(하이픈) 뒤 4자리만', m('계좌 가상은행 123-456-789012') === '계좌 가상은행 ***-***-**9012', m('계좌 가상은행 123-456-789012'));
check('① 카드 번호', !/1234-5678-9012/.test(m('카드 1234-5678-9012-3456')), m('카드 1234-5678-9012-3456'));
check('① 계좌(붙여 씀, 계좌 낱말 뒤)', m('입금계좌: 국민 12345678901234') === '입금계좌: 국민 **********1234', m('입금계좌: 국민 12345678901234'));
/* 가리면 안 되는 것: 날짜·금액·등기 접수번호·순위번호·면적 */
const keep = ['2026-12-10', '2019년7월15일 제45678호', '채권최고액 금360,000,000원', '3-1 3번근저당권변경', '₩500,000,000', '면적 84.97㎡', '2027. 2. 26.'];
keep.forEach(k => check('① 그대로: ' + k, m(k) === k, m(k)));
check('① 등기부 표본 a 가린 뒤에도 같은 분석', JSON.stringify(G.parseText(m(read('tools/fixtures/reg-sample-a.txt')))) === JSON.stringify(G.parseText(read('tools/fixtures/reg-sample-a.txt'))), '');
check('① 등기부 표본 b 가린 뒤에도 같은 분석', JSON.stringify(G.parseText(m(read('tools/fixtures/reg-sample-b.txt')))) === JSON.stringify(G.parseText(read('tools/fixtures/reg-sample-b.txt'))), '');

/* ② 문서 종류 */
const regA = R.detect(read('tools/fixtures/reg-sample-a.txt'));
check('② 등기부 표본 → reg·집합건물·세 부분', regA.type === 'reg' && regA.sub === 'unit' && regA.parts.title && regA.parts.gap && regA.parts.eul, regA);
check('② 을구 빠진 등기부 → 을구 못 찾음 표시', (d => d.type === 'reg' && !d.parts.eul)(R.detect(read('tools/fixtures/reg-sample-a.txt').split('【 을 구 】')[0])), '');
const con = t => R.detect(t);
check('② 전세 계약서', con('부동산(아파트) 전세 계약서 임대인 임차인 보증금 금 오억원정 잔금').sub === 'jeonse', con('전세 계약서 임대인 임차인 보증금'));
check('② 월세 계약서', con('주택 임대차 계약서 임대인 임차인 보증금 1,000만원 차임 월 80만원').sub === 'wolse', '');
check('② 매매 계약서', con('부동산 매매 계약서 매도인 매수인 매매대금 계약금 잔금').sub === 'sale', '');
check('② 상가 임대차', con('상가건물 임대차 표준계약서 임대인 임차인 보증금 차임 권리금 업종').sub === 'shop', '');
check('② 아무 글자 → unknown', con('오늘 날씨가 맑아요 2026년 12월 10일').type === 'unknown', '');
check('② 빈 글자 → unknown', con('').type === 'unknown', '');

/* ③ 파일 검사 */
const F = (name, type, size) => ({ name, type, size });
const c1 = R.check([F('a.pdf', 'application/pdf', 1e5), F('b.jpg', 'image/jpeg', 2e6), F('c.png', '', 1e5), F('d.heic', 'image/heic', 1e6)]);
check('③ PDF·사진·확장자·HEIC 받음', c1.ok.map(x => x.kind).join() === 'pdf,image,image,heic' && !c1.err.length, c1);
const c2 = R.check([F('x.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 1e4), F('e.exe', 'application/octet-stream', 1e4), F('z.pdf', 'application/pdf', 0), F('big.pdf', 'application/pdf', 25 * 1048576)]);
check('③ 워드·실행 파일·빈 파일·20MB 넘는 파일 거절', !c2.ok.length && c2.err.length === 4, c2);
const c3 = R.check(Array.from({ length: 15 }, (_, i) => F(i + '.jpg', 'image/jpeg', 1e5)));
check('③ 한 번에 12개까지', c3.ok.length === 12 && c3.err.length === 1, c3.err);
const c4 = R.check([F('a.jpg', 'image/jpeg', 15 * 1048576)], { files: 3, pages: 3, bytes: 50 * 1048576 });
check('③ 모두 합쳐 60MB까지', !c4.ok.length && /60MB/.test(c4.err[0]), c4);
check('③ 글자 있음 판정(공백 뺀 30자)', !R.hasText('   가 나 다 ') && R.hasText('가'.repeat(30)), '');

/* ④ 보안 — 문서 내용을 어디에도 보내지 않음(라이브러리 파일만 이 사이트에서) */
const DR = read('assets/doc-read.js'), DA = read('assets/doc-attach.js');
const net = /fetch\(|XMLHttpRequest|sendBeacon|navigator\.share|WebSocket|EventSource|\.postMessage\(/;
check('④ doc-read·doc-attach 에 네트워크 전송 없음', !net.test(DR) && !net.test(DA), '');
check('④ 저장소에 내용 저장 없음(미리 보기 스위치 1개만)', !/indexedDB|sessionStorage/.test(DR + DA) && (DA.match(/localStorage\.setItem\(/g) || []).length === 1 && /localStorage\.setItem\(LS, '1'\)/.test(DA), '');
check('④ 외부 CDN 안 씀(tesseract·pdf.js 경로 = 이 사이트)', !/https?:\/\/(?!www\.w3\.org)/.test(DR) && /workerPath: V \+ 'worker\.min\.js', corePath: V, langPath: V \+ 'lang'/.test(DR) && /assets\/vendor\/pdfjs\/pdf\.min\.mjs/.test(DR), '');
check('④ 통계는 쓴 사실만(feature 이름 하나)', /jdjStat\('feature_use', \{ feature: 'attach' \}\)/.test(DA) && (DA.match(/jdjStat\(/g) || []).length === 1, '');
check('④ 화면에 그리기 전 가림(mask) 거침', /pg\.text = D\(\)\.mask\(pg\.text\)/.test(DA) && DA.indexOf('D().mask(pg.text)') < DA.indexOf('out.push(pg)'), '');
check('④ 대화 기록(LOG)·비서 대화로 넘기지 않음', !/JDJ_GUIDE|gcIn'\)\.value\s*=|\.value = .*text/.test(DA), '');
check('④ 닫으면 지움(wipe: 파일·문서·OCR 엔진)', /function wipe\(\)/.test(DA) && /ocrStop\(\)/.test(DA) && /DOCS\[k\]\.doc\.destroy\(\)/.test(DA), '');
check('④ 안전 보장·법률 판단 문구 없음', !/안전합니다|안전해요|문제없(어요|습니다)|보장합니다/.test(DA) && /법률 판단이나 안전 보장이 아니에요/.test(DA), '');

/* ⑤ OCR 자료(자체 호스팅) */
const V = 'assets/vendor/tesseract/';
['tesseract.min.js', 'worker.min.js', 'tesseract-core-relaxedsimd-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js', 'tesseract-core-lstm.wasm.js', 'lang/kor.traineddata.gz', 'LICENSE', 'README.txt']
  .forEach(f => check('⑤ 파일 있음: ' + f, fs.existsSync(path.join(__dirname, '..', V + f)), f));
check('⑤ 한국어 자료 gzip(1F 8B)', (b => b[0] === 0x1f && b[1] === 0x8b)(fs.readFileSync(path.join(__dirname, '..', V + 'lang/kor.traineddata.gz'))), '');
check('⑤ 라이선스 Apache-2.0 표기', /Apache-2\.0/.test(read(V + 'README.txt')) && /Apache License/.test(read(V + 'LICENSE')), '');

/* ⑥ 연결 — 미리 보기 스위치 뒤에서만, 내 비서 화면·서비스 워커 */
const A = read('assistant/index.html'), SW = read('sw.js'), CF = read('assets/config.js');
check('⑥ 내 비서가 두 파일을 순서대로 불러옴(doc-read → doc-attach data-auto)', /<script src="\.\.\/assets\/doc-read\.js\?v=\d+" defer><\/script>\s*<script src="\.\.\/assets\/doc-attach\.js\?v=\d+" defer data-auto><\/script>/.test(A), '');
check('⑥ 켜짐 = config ATTACH_ENABLED 또는 ?preview=attach', /S\.ATTACH_ENABLED === true/.test(DA) && /preview=attach-off/.test(DA) && /preview=attach\(&\|\$\)/.test(DA), '');
check('⑥ 정식 공개(1차 출시 필수 — 12/19): config ATTACH_ENABLED: true · 공개 뒤에는 \'미리 보기\' 표시 없음', /ATTACH_ENABLED\s*:\s*true/.test(CF) && /const pvOnly = \(\) =>/.test(DA), '');
check('⑥ 서비스 워커 목록', /'\.\/assets\/doc-read\.js\?v=\d+'/.test(SW) && /'\.\/assets\/doc-attach\.js\?v=\d+'/.test(SW), '');
check('⑥ 등기부 분석은 기존 파일 재사용(guard-core·reg-upload render)', /JDJ_GUARD\.parseText\(all[,)]/.test(DA) && /JDJ_REGUP\.render\(/.test(DA) && /guard-core\.js\?v=\d+/.test(DA), '');
check('⑥ 촬영은 휴대폰에서만(capture=environment)', /touch\(\) \? `<label data-track="attach_cam">/.test(DA) && /capture="environment"/.test(DA), '');

console.log(`doc-attach: ${pass} 통과 · ${fail} 실패`);
if (fail) process.exit(1);
