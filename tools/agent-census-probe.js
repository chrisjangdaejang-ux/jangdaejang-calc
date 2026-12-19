#!/usr/bin/env node
/* engine #416: 공공데이터포털 표준데이터(전국공인중개사사무소)·등록현황 파일 '내려받기' 방식 확인(키 없는 공개 파일). 결과는 로그에만. */
'use strict';
const UA = { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36' };
(async () => {
  const get = async u => { try { const r = await fetch(u, { headers: UA }); return [r.status, await r.text()]; } catch (e) { return ['ERR ' + e.message, '']; } };
  const [s1, js] = await get('https://www.data.go.kr/js/biz/mvc/std/std-download-manager.js');
  console.log('== std-download-manager.js', s1, js.length); console.log(js.slice(0, 6000));
  const [s2, html] = await get('https://www.data.go.kr/data/15063946/fileData.do');
  const srcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m => m[1]);
  for (const src of srcs) {
    const [st, t] = await get(new URL(src, 'https://www.data.go.kr/').href);
    const i = t.indexOf('fn_fileDataDown');
    if (i >= 0) { console.log('== fn_fileDataDown in', src, st); console.log(t.slice(Math.max(0, i - 200), i + 2500)); }
  }
  const j = html.indexOf('fn_fileDataDown = '); if (j >= 0) console.log('== inline', html.slice(j, j + 2500));
})();
