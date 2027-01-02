/* 바깥 글꼴·모양을 기다리는 줄이 새로 들어오면 실패 — node tools/font-line-test.js */
'use strict';
const fs = require('fs'), path = require('path'), F = require('./font-line.js'), R = f => fs.readFileSync(path.join(F.ROOT, f), 'utf8');
let ok = 0, bad = 0; const t = (n, c, x) => { c ? ok++ : bad++; console.log((c ? '통과: ' : '실패: ') + n + (c ? '' : ' ' + JSON.stringify(x).slice(0, 600))); };
const G = '<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR&display=swap" rel="stylesheet">';
t('기다리는 꼴 여섯 가지를 모두 잡음', [['a.html', G], ['a.html', "<LINK rel='stylesheet' href='//x.y/z.css'>"], ['a.html', '<link rel="preload stylesheet" href="https://x.y/z.css" media="all">'], ['a.html', "<style>@import url('https://x.y/z.css');</style>"], ['a.css', "@import 'https://x.y/z.css';\n"], ['a.html', '<script src="https://x.y/z.js"></script>']].every(x => F.waits(...x).length === 1));
t('기다리지 않는 꼴은 그대로 둠', [['a.html', F.fix(G)], ['a.html', '<link rel="stylesheet" href="../assets/aplus.css?v=1">'], ['a.html', '<link rel="preconnect" href="https://x.y">'], ['a.html', '<script async src="https://x.y/z.js"></script>'], ['a.css', "/* @import url('https://x.y') */ a{}"]].every(x => !F.waits(...x).length));
t('두 번 바꿔도 같음', F.fix(F.fix(G)) === F.fix(G));
const L = F.files(), out = []; L.forEach(f => { const w = F.waits(f, R(f)); if (w.length) out.push([f, w[0]]); }); t(`모든 화면·모양 파일 ${L.length}개에 기다리는 바깥 줄 없음`, L.length > 3000 && !out.length, out.slice(0, 3));
const ap = L.filter(f => /\.html$/.test(f) && /assets\/aplus\.css/.test(R(f))), no = ap.filter(f => !/assets\/back\.js/.test(R(f))); t(`글꼴을 쓰는 화면 ${ap.length}개가 모두 글꼴 불러오는 파일(back.js)을 씀`, ap.length > 3000 && !no.length, no.slice(0, 3));
t('back.js 가 Pretendard 를 한 번만 넣음', (R('assets/back.js').match(/pretendardvariable-dynamic-subset/g) || []).length === 1 && /getElementById\('jdjFont'\)/.test(R('assets/back.js')));
t('늦게 온 글꼴은 이번 화면에 입히지 않음(읽는 중에 밀리지 않게) — 화면 줄과 back.js 가 같은 시간', /performance\.now\(\) < 2500/.test(R('assets/back.js')) && F.LATE === 2500 && R('assets/back.js').includes(F.PRE));
t('새 화면을 만드는 프로그램도 기다리지 않는 줄', !F.waits('a.html', R('tools/lab-build.js')).length, F.waits('a.html', R('tools/lab-build.js')));
console.log(`글꼴 줄: ${ok} 통과 · ${bad} 실패`); process.exit(bad ? 1 : 0);
