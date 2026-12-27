/* 실제 AI 시험 결과 가리기(tools/ai-live/pii-mask.js) 시험 — 지번·호수·전화·이메일은 가리고, 금액·날짜·건수·면적·층·시험 번호는 그대로.
   표본 주소는 만든 것(가상동·예시리)이에요. */
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const PM = require('./ai-live/pii-mask.js');
let n = 0; const eq = (a, b, m) => { assert.strictEqual(a, b, m); n++; }, ok = (c, m) => { assert.ok(c, m); n++; };
// 1) 지번·호수·전화·이메일 가림
eq(PM.mask('가상동 123-45 빌라'), '가상동 ○ 빌라', '동 + 번호-번호');
eq(PM.mask('예시리 산 12-3 (전용 3.3㎡)'), '예시리 ○ (전용 3.3㎡)', '산 지번');
eq(PM.mask('가상동434-2,3다세대주택'), '가상동○다세대주택', '쉼표 붙은 지번');
eq(PM.mask('| 가상동 156 | 제2종근린생활'), '| 가상동 ○ | 제2종근린생활', '동 + 본번만');
eq(PM.mask('101동 1203호 매물'), '○호 매물', '동·호수');
eq(PM.mask('문의 010-1234-5678'), '문의 ○', '휴대전화');
eq(PM.mask('메일 someone@example.com'), '메일 ○@○', '이메일');
eq(PM.mask('가상동 12번지'), '가상동 ○번지', '번지');
// 2) 금액·날짜·건수·층·면적·호선·시험 번호는 그대로
const keep = ['거래가 1억 2,300만 원', '2026-12-27 계약', '최근 3개월 10건', '10-15층', '전용 84.64㎡(25.6평)', '2호선·6호선', 's001-1 qa0408-1 S012-P05', '3.3㎡당 1,214만 원', '2025.11.24~2026.11.23', '61-85㎡'];
keep.forEach(s => eq(PM.mask(s), s, '그대로: ' + s));
// 3) JSON — 한글이 든 문자열만 가림(구조 값·열쇠는 그대로)
const j = { key: '11-110', run: 3, rows: [{ q: '가상동 123-45 시세?', text: '가상동 123-45 빌라는 1억 2,000만 원이에요', args: { code: '11-110' } }] };
const mj = JSON.parse(PM.maskFileText('result.json', JSON.stringify(j, null, 1)));
eq(mj.key, '11-110', '구조 값 그대로'); eq(mj.rows[0].args.code, '11-110', '도구 인자 코드 그대로');
eq(mj.rows[0].text, '가상동 ○ 빌라는 1억 2,000만 원이에요', '답 글 가림 · 금액 그대로');
// 4) install: out 안 파일·로그는 가림, 원문은 out 밖 raw 에만(워크플로는 out 만 올림)
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pii-')), out = path.join(tmp, 'out'), raw = path.join(tmp, 'ai-live-raw'); fs.mkdirSync(out);
const logs = []; const L0 = console.log; console.log = (...a) => logs.push(a.join(' '));
PM.install({ out, raw });
fs.writeFileSync(path.join(out, 'summary.md'), '답: 가상동 123-45 · 2억 원');
fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify(j, null, 1));
fs.writeFileSync(path.join(tmp, 'other.md'), '가상동 123-45');   // out 밖은 건드리지 않음
console.log('답: 가상동 123-45 · 2억 원');
console.log = L0;
eq(fs.readFileSync(path.join(out, 'summary.md'), 'utf8'), '답: 가상동 ○ · 2억 원', 'out 의 md 가림');
ok(!/123-45/.test(fs.readFileSync(path.join(out, 'result.json'), 'utf8')), 'out 의 json 가림');
ok(/123-45/.test(fs.readFileSync(path.join(raw, 'summary.md'), 'utf8')), '원문은 raw(out 밖)에만');
ok(!fs.existsSync(path.join(out, 'ai-live-raw')), 'raw 는 out 안에 없음');
eq(fs.readFileSync(path.join(tmp, 'other.md'), 'utf8'), '가상동 123-45', 'out 밖 파일은 그대로');
ok(logs.some(x => x === '답: 가상동 ○ · 2억 원'), '실행 기록(로그)도 가림');
assert.throws(() => PM.install({ out, raw: path.join(out, 'raw') }), /out 밖/, 'raw 를 out 안에 두면 막음'); n++;
console.log(`ai-live pii-mask 시험 ${n}개 통과`);
