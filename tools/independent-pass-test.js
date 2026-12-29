/* 독립 검증 합격 판정 — node tools/independent-pass-test.js */
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), { judge } = require('./independent-pass.js');
const H = 'a'.repeat(40), H2 = 'b'.repeat(40), G = { performed_via_github_app: { slug: 'chatgpt-codex-connector' } }, C = { performed_via_github_app: { slug: 'claude' } };
let id = 0, ok = 0; const cm = (who, body, at, up) => Object.assign({ id: ++id, body, created_at: at || '2026-12-30T01:00:00Z', updated_at: up || at || '2026-12-30T01:00:00Z' }, who), code = [{ filename: 'assets/a.js' }];
const J = o => judge(Object.assign({ head: H, opener: C, files: code, filesTotal: (o.files || code).length, comments: [] }, o)).state, T = (n, got, want) => { assert.strictEqual(got, want, n); ok++; };
const P = `검토했습니다.\n독립검증 합격 ${H}\n끝`, X = `독립검증 불합격 ${H}`;
T('댓글 없음 → 대기', J({}), 'pending'); T('ChatGPT 합격', J({ comments: [cm(G, P)] }), 'success'); T('줄바꿈 CRLF', J({ comments: [cm(G, P.replace(/\n/g, '\r\n'))] }), 'success');
T('Claude 가 합격이라 씀', J({ comments: [cm(C, P)] }), 'pending'); T('사람 계정이 합격이라 씀', J({ comments: [cm({}, P)] }), 'pending'); T('비슷한 이름의 앱', J({ comments: [cm({ performed_via_github_app: { slug: 'chatgpt-codex-connector-x' } }, P)] }), 'pending');
T('합격 뒤 코드가 바뀜', J({ head: H2, comments: [cm(G, P)] }), 'pending'); T('짧은 코드 번호', J({ comments: [cm(G, '독립검증 합격 aaaaaaaa')] }), 'pending');
T('고친 댓글(불합격을 합격으로 바꿔 씀)', J({ comments: [cm(G, P, '2026-12-30T01:00:00Z', '2026-12-30T01:05:00Z')] }), 'pending');
T('인용한 합격 줄', J({ comments: [cm(G, `> 독립검증 합격 ${H}`)] }), 'pending'); T('문장 속 합격', J({ comments: [cm(G, `아직 독립검증 합격 ${H} 이 아님`)] }), 'pending');
T('합격 뒤 불합격', J({ comments: [cm(G, P, '2026-12-30T01:00:00Z'), cm(G, X, '2026-12-30T01:01:00Z')] }), 'failure'); T('불합격 뒤 합격', J({ comments: [cm(G, X, '2026-12-30T01:00:00Z'), cm(G, P, '2026-12-30T01:01:00Z')] }), 'success'); T('순서가 섞여 와도 나중 것', J({ comments: [cm(G, X, '2026-12-30T01:02:00Z'), cm(G, P, '2026-12-30T01:01:00Z')] }), 'failure');
const ms = [{ filename: 'assistant/daily-msg.json' }, { filename: 'assistant/owner-msg.json' }], pg = [{ filename: 'apt/11680/a/index.html' }, { filename: 'sitemaps/region.xml' }];
T('ChatGPT 원고', J({ opener: G, files: ms }), 'success'); T('Claude 가 올린 원고', J({ files: ms }), 'pending'); T('원고 + 코드', J({ opener: G, files: ms.concat(code) }), 'pending'); T('원고에 불합격', J({ opener: G, files: ms, comments: [cm(G, X)] }), 'failure');
T('자동 검색용 페이지', J({ opener: {}, files: pg }), 'success'); T('Claude 가 올린 검색용 페이지', J({ files: pg }), 'pending'); T('검색용 페이지 + 코드', J({ opener: {}, files: pg.concat(code) }), 'pending'); T('페이지 자리의 다른 파일', J({ opener: {}, files: [{ filename: 'apt/a.js' }] }), 'pending'); T('첫 화면은 예외 아님', J({ opener: {}, files: [{ filename: 'comm/index.html' }] }), 'pending');
T('이름을 바꿔 옮긴 코드', J({ opener: {}, files: [{ filename: 'sitemap.xml', previous_filename: 'assets/a.js' }] }), 'pending'); T('파일 목록을 다 못 받음', J({ opener: {}, files: pg, filesTotal: 9 }), 'pending'); T('코드 번호 이상', J({ head: 'x' }), 'failure');
const y = fs.readFileSync(path.join(__dirname, '..', '.github/workflows/independent-pass.yml'), 'utf8'); T('main 의 판정 코드만 실행', /ref: main/.test(y) && !/head\.(sha|ref)|secrets\./.test(y), true);
console.log(`독립 검증 합격 판정: 통과 ${ok}`);
