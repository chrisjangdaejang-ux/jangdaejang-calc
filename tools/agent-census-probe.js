#!/usr/bin/env node
/* engine #416: 공공데이터포털 표준데이터(전국공인중개사사무소)·등록현황 파일 '내려받기' 방식 확인(키 없는 공개 파일). 결과는 로그에만. curl(재시도) 사용 */
'use strict';
const { execFileSync } = require('child_process');
const get = u => { try { return execFileSync('curl', ['-sSL', '--retry', '5', '--retry-all-errors', '--retry-delay', '3', '-m', '60', '-A', 'Mozilla/5.0 (X11; Linux x86_64) Chrome/120', u], { maxBuffer: 64 << 20 }).toString('utf8'); } catch (e) { return 'ERR ' + String(e.message).slice(0, 200); } };
const js = get('https://www.data.go.kr/js/biz/mvc/std/std-download-manager.js');
console.log('== std-download-manager.js', js.length); console.log(js.slice(0, 7000));
const html = get('https://www.data.go.kr/data/15063946/fileData.do');
const srcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m => m[1]);
console.log('== scripts', srcs.join(' '));
for (const src of srcs) {
  const t = get(new URL(src, 'https://www.data.go.kr/').href), i = t.indexOf('fn_fileDataDown');
  if (i >= 0) { console.log('== fn_fileDataDown in', src); console.log(t.slice(Math.max(0, i - 200), i + 3000)); }
}
