/* 요청한 지번·종류를 지키는지(engine #508) — node tools/lot-keep-test.js (네트워크 없음, 가상 지번)
   전국 확인: node tools/lot-keep-test.js --data <공개 자료 data 폴더>  — 매매·전월세의 모든 단지 열쇠를 넣어 말없이 다른 지번이 열리는지 셈(지번은 출력하지 않음) */
'use strict';
const fs = require('fs'), path = require('path'), K = require('../assets/lot-keep.js'), S = require('../assets/price-sheet.js');
let n = 0, bad = 0; const eq = (t, a, b) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.log('실패:', t, JSON.stringify(a), '≠', JSON.stringify(b)); } };
const G = L => new Map(L.map(([k, al]) => [k, { al: al || [] }])), A = '99999|가상동|630|성조타운', B = '99999|가상동|656|성조타운(101동)';
eq('같은 지번에서 괄호 동 표기만 바뀜', K.find('99999|가상동|630|성조타운(1동)', G([[A]])), { st: 'same', key: A });
eq('같은 지번의 별칭', K.find('99999|가상동|630|옛이름', G([[A, ['옛이름']]])), { st: 'same', key: A });
eq('이름이 같아도 다른 지번은 열지 않고 따로 알림', K.find(B, G([[A, ['성조타운(101동)']]])), { st: 'none', lot: '656', dong: '가상동', here: [], other: [A] });
eq('공개 자료가 묶은 단지는 대표 지번을 밝히고 엶', K.find(B, G([[A]]), { '가상동|656|성조타운(101동)': ['630', '성조타운'] }), { st: 'main', key: A, lot: '656', main: '630' });
eq('묶었다고 적혀 있어도 그 단지가 목록에 없으면 열지 않음', K.find(B, G([]), { '가상동|656|성조타운(101동)': ['630', '성조타운'] }).st, 'none');
eq('다른 시·군·구·다른 동은 후보도 아님', K.find(B, G([['88888|가상동|656|성조타운'], ['99999|다른동|656|성조타운']])).other, []);
eq('같은 지번에 다른 단지만 있으면 바꾸지 않고 고르게', K.find('99999|가상동|630|새이름', G([[A]])), { st: 'none', lot: '630', dong: '가상동', here: [A], other: [] });
eq('안내 글', [/656의 매매 자료를 찾지 못했어요/.test(K.noneHtml(K.find(B, G([[A]])), '매매')), /같은 단지인지는 확인되지 않았어요/.test(K.noneHtml(K.find(B, G([[A]])), '매매')), K.mainSay({ lot: '656', main: '630' })], [true, true, '신고된 지번은 656이고, 대표 지번 630으로 묶어 보여 드려요.']);
eq('글자 속 꺾쇠는 그대로 그리지 않음', /<img/.test(K.noneHtml(K.find('99999|<img>|1|x', G([])), '매매')), false);
/* 오피스텔·빌라 열쇠(시군구 없음): 같은 지번에 여럿이면 이름으로 가려질 때만(ChatGPT #1072) */
{ const L = ['가상동|33-5|가람', '가상동|33-5|나래(33-5)', '가상동|33-50|나래'], p = (k, l) => { const r = K.pick(k, l || L); return r.key || r.here.length; };
  eq('같은 지번 여럿에서 고르기', [p('가상동|33-5|나래'), p('가상동|33-5|다온'), p('가상동|33-5|'), p('가상동|33-5|33-5', ['가상동|33-5|(33-5)', '가상동|33-5|가람'])], ['가상동|33-5|나래(33-5)', 2, 2, '가상동|33-5|(33-5)']);
  eq('한 곳뿐이어도 이름이 다르면 자동으로 열지 않음', [p('가상동|33-5|다온', ['가상동|33-5|가람']), p('가상동|33-5|', ['가상동|33-5|가람']), p('가상동|33-5|다온', ['가상동|33-5|33-5'])], [1, '가상동|33-5|가람', '가상동|33-5|33-5']);
  eq('고르는 안내에 이름', /data-lk="가상동\|33-5\|가람"[^>]*>가람</.test(K.noneHtml(K.pick('가상동|33-5|다온', L), '전월세', 0)), true); }
/* 시세 시트 findUnit */
const u = (j, nm, c, h) => ['99999', '가상동', nm, '84㎡대', 84, c, [], '', j, 0, [], [], h || {}], q = (j, nm) => ({ sgg: '99999', dong: '가상동', band: '84㎡대', apt: nm, jibun: j }), at = x => x && x[8];
eq('지번을 알면 그 지번만', [at(S.findUnit([u('959-8', '화인', 9), u('969', '화인', 1)], q('969', '화인(109-112동)'))), at(S.findUnit([u('959-8', '화인', 9)], q('969', '화인(109-112동)')))], ['969', null]);
{ const m = u('630', '성조타운', 9, { lots: [['630', '성조타운', [0]], ['656', '성조타운(101동)', [1]]] }); eq('공식 근거로 묶인 단지는 대표 행 + 밝히는 말', [at(S.findUnit([m], q('656', '성조타운(101동)'))), S.lotSay(m, '656'), S.lotSay(m, '630')], ['630', '신고된 지번은 656이고, 대표 지번 630으로 묶어 보여 드려요.', '']); }
eq('지번을 모르면 예전처럼 거래 많은 것', at(S.findUnit([u('1', '화인', 2), u('2', '화인', 9)], q('', '화인'))), '2');
/* 화면 연결 */
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
for (const f of ['mine/index.html', 'jeonse/index.html']) eq(f + ' 이 공용 규칙을 씀', [/lot-keep\.js/.test(rd(f)), /LK\.find\(qd,/.test(rd(f)), /\(d\.al \|\| \[\]\)\.includes\(n0\)/.test(rd(f))], [true, true, false]);
/* 전국 */
const di = process.argv.indexOf('--data');
if (di > 0) {
  const D = process.argv[di + 1], J = f => { try { return JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')); } catch (e) { return null; } }, C = { 못읽음: 0 }, add = k => { C[k] = (C[k] || 0) + 1; };
  const LIST = (dir, jb) => { const M = new Map(); for (const f of fs.readdirSync(path.join(D, dir)).filter(x => /^s\d\d\.json$/.test(x))) { const d = J(dir + '/' + f); if (!d) { C.못읽음++; continue; } for (const r of d.units) { const k = jb(r), g = k.slice(0, 5); if (!M.has(g)) M.set(g, new Map()); const m = M.get(g); if (!m.has(k)) m.set(k, { al: [] }); const al = r.find((z, i) => i > 7 && Array.isArray(z)); if (al) m.get(k).al = al; } } return M; };
  const P = LIST('price', r => [r[0], r[1], r[6], r[2]].join('|')), all = new Set(); for (const m of P.values()) for (const k of m.keys()) all.add(k);
  for (const f of fs.readdirSync(path.join(D, 'rent')).filter(x => /^\d{5}\.json$/.test(x))) { const d = J('rent/' + f); if (!d) { C.못읽음++; continue; } for (const r of d.units) all.add([f.slice(0, 5), r[0], r[3], r[1]].join('|')); }
  const H = new Map(); let raw = 0; for (const g of P.keys()) { const h = J('price/h/' + g + '.json'); if (!h) C.못읽음++; H.set(g, (h && h.mv) || {}); for (const k of Object.keys(H.get(g))) { all.add(g + '|' + k); raw++; } }
  for (const k of all) { const g = k.slice(0, 5), m = P.get(g); if (!m) { add('시·군·구 매매 목록 없음(확인 못 함)'); continue; } if (m.has(k)) { add('그대로 열림'); continue; } const r = K.find(k, m, H.get(g)); if (r.key && r.st === 'same' && r.key.split('|')[2] !== k.split('|')[2]) add('말없이 다른 지번(실패)'); else add({ same: '같은 지번의 바뀐 이름', main: '대표 지번을 밝히고 엶', none: r.other && r.other.length ? '이름만 같은 다른 지번 — 고르게 함' : '매매 자료 없음 안내' }[r.st]); }
  console.log('[전국] 열쇠', all.size.toLocaleString(), '· 묶인 이름', raw, JSON.stringify(C)); if (C['말없이 다른 지번(실패)']) bad++;
}
console.log(`lot-keep: ${n - bad}/${n} 통과`); process.exit(bad ? 1 : 0);
