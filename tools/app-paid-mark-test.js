/* data-paid = 첫 앱에서만 숨기는 유료 글(대표 결정 11, 2027-01-02). 숨기는 일은 앱 도우미(engine app/www/zy-app.js)가 하고, 웹에서는 지금 그대로 보여야 함. 실행: node tools/app-paid-mark-test.js */
'use strict'; const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), R = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(R, f), 'utf8'); let ok = 0, bad = 0; const ck = (n, c) => { if (c) ok++; else { bad++; console.log('  실패: ' + n); } };
ck('홈 친구 초대(유료 이용권) 글에 표시', /id="hshareRef" data-paid/.test(rd('index.html')));
for (const [f, w] of [['jeonse/safety/index.html', '등기 바로 확인'], ['about/index.html', '무료와 유료는 무엇이 다른가요?'], ['all/index.html', '유료는'], ['switch/index.html', '심층 컨설팅은 유료로']]) ck(f + ' 유료 글에 표시가 있음', new RegExp('data-paid>[^]{0,80}' + w.replace(/[?]/g, '\\?')).test(rd(f)));
let g = ''; try { g = execFileSync('git', ['grep', '-lE', '\\[data-paid\\]', '--', '*.css', '*.html', 'assets/*.js'], { cwd: R, encoding: 'utf8' }); } catch (e) { g = ''; } const hide = g.trim().split('\n').filter(Boolean); ck('웹에서는 data-paid 를 숨기지 않음', !hide.length);
console.log(`앱 유료 표시: ${ok}개 통과, ${bad}개 실패`); process.exit(bad ? 1 : 0);
