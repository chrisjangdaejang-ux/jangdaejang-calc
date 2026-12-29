/* 화면 실사용 시험 도구가 같이 쓰는 '바로 그 물건인가' 판정 — 12/29 ChatGPT 검증(#964·#968·#969)
   이름이 비슷한 첫 후보를 눌러 놓고 그 후보 자신의 값과 견주면, 다른 동·다른 건물을 골라도 통과로 세어졌음.
   → 자료의 그 물건 하나로 확정될 때만 { i } , 후보에 있는지 화면만으로 못 가리면 { skip: 까닭 }(미판정 — 통과로 세지 않음), 아예 없으면 { none: true }.
   시험: node tools/sweep-identity-1229-test.js */
'use strict';
const sq = s => String(s == null ? '' : s).replace(/[\s\u00a0\u2060\u200b]+/g, '');
/** 주소 글 안에 그 말이 '낱말 그대로' 있는지 — '고삼동'에서 '삼동', '70-1'에서 '70'을 찾았다고 하지 않음(12/29 ChatGPT 검증 #975) */
const norm = s => String(s == null ? '' : s).replace(/[\u2060\u200b]/g, '').replace(/[\s\u00a0]+/g, ' ').trim();
const hasTok = (txt, tok) => { const t = norm(tok); if (!t) return false; const x = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return new RegExp('(?:^|[\\s·(),✓])' + x + '(?=$|[\\s·(),])').test(norm(txt)); };
const bare = s => sq(s).replace(/\(.*?\)/g, '');
/** 매물 가격 확인의 오피스텔·빌라 후보 이름(check/index.html bldName 과 같은 규칙) */
const bldLabel = u => { const n = String(u.n || '').replace(/\([\d\-]+\)$/, '').trim(); return n && !/^\(?[\d\-]+\)?$/.test(n) ? n : `${u.d} ${u.j || ''}`.trim(); };
/** cands: 화면 후보 [{ nm, sub }], want: { nm(화면에 보일 이름), dong, year }, rows: 같은 자료의 모든 물건 [{ nm, dong, year }] (want 포함) */
function pickOne(cands, want, rows) {
  const hit = (c, y) => sq(c.nm) === sq(want.nm) && hasTok(c.sub, want.dong) && (!y || !want.year || new RegExp('(?:^|\\D)' + want.year + '년').test(norm(c.sub)));
  const twins = (rows || []).filter(r => sq(r.nm) === sq(want.nm) && sq(r.dong) === sq(want.dong) && (!r.year || !want.year || String(r.year) === String(want.year))).length;   // 한쪽이라도 연도를 모르면 가릴 수 없음(#975)
  const at = cands.map((c, i) => hit(c, true) ? i : -1).filter(i => i >= 0);
  if (twins > 1) return { skip: `같은 동에 같은 이름·연도 건물이 ${twins}곳이라 화면 후보만으로 가릴 수 없음` };
  if (at.length === 1) return { i: at[0] };
  if (at.length > 1) return { skip: `같은 이름·동 후보가 ${at.length}개` };
  const near = cands.filter(c => bare(c.nm) === bare(want.nm) || sq(c.nm) === sq(want.nm)).length;
  if (near) return { skip: `이름이 같은 다른 물건 ${near}개만 보이고 '${want.nm}'(${want.dong})은 후보에 없음` };
  return { none: true };
}
/** 대출 화면: 후보 단추의 data-i = 시·군·구 자료의 몇 번째 평형인지. units 의 그 줄이 만든 물건과 같고, 화면 글도 같아야 함
    want: { apt, dong, jibun, area }, units: price/<구>.json 의 units, cands: [{ i, t }] */
function pickLoan(cands, want, units) {
  const k = u => [sq(u[1]), sq(u[2]), sq(u[8]), +u[4]].join('|'), w = [sq(want.dong), sq(want.apt), sq(want.jibun), +want.area].join('|');
  const ok = cands.filter(c => { const u = units[+c.i]; return u && k(u) === w && norm(c.t).indexOf(norm(want.apt) + ' ·') === 0 && hasTok(c.t, '전용 ' + want.area + '㎡') && sq(c.t).indexOf(sq(want.dong + ' · 전용')) >= 0; });
  if (ok.length === 1) return { hit: ok[0] };
  if (ok.length > 1) return { skip: `같은 단지·평형 후보가 ${ok.length}개` };
  const near = cands.filter(c => bare(c.t).indexOf(bare(want.apt)) === 0).length;
  if (near) return { skip: `이름이 비슷한 후보 ${near}개만 보이고 ${want.dong} ${want.apt} 전용 ${want.area}㎡는 후보(8개)에 없음` };
  return { none: true };
}
/** 전월세 화면: 후보 단추 data-k = [구|]동|지번|이름 — 전부 같아야 그 집 */
function pickKey(cands, want) {
  const i = cands.findIndex(c => c.k === want.key); if (i >= 0) return { i };
  const near = cands.filter(c => sq(String(c.k).split('|').pop()) === sq(want.apt)).length;
  return near ? { skip: `이름이 같은 다른 지번 ${near}개만 보임` } : { none: true };
}
/** 결과 카드가 그 집인가: 제목이 이름과 같고 주소에 동·지번이 있음 */
function cardIs(head, want) {
  if (!head || !head.title || !head.loc) return { skip: '카드 제목·주소를 못 읽음' };
  if (sq(head.title) !== sq(want.apt)) return { bad: `카드 제목 '${head.title}' ≠ '${want.apt}'` };
  /* 같은 이름·동·지번이 다른 시·군·구에도 있을 수 있음: 시·도 + 시·군·구까지(#975) */
  if (!want.sido || !want.gu) return { skip: '견줄 시·군·구를 모름' };
  if (!hasTok(head.loc, want.sido + ' ' + want.gu) && !(want.sidoShort && hasTok(head.loc, want.sidoShort + ' ' + want.gu)) && sq(want.sido) !== sq(want.gu)) return { bad: `카드 지역 '${head.loc}' ≠ ${want.sido} ${want.gu}` };
  if (!hasTok(head.loc, want.dong)) return { bad: `카드 주소 '${head.loc}'에 ${want.dong} 없음` };
  if (want.jibun && !hasTok(head.loc, want.dong + ' ' + want.jibun)) return { bad: `카드 지번이 다름('${head.loc}' ← ${want.jibun})` };
  return { ok: true };
}
/** 주소 글에 적힌 시·도가 want 와 다르면 그 이름(안 적혔으면 '') */
function otherSido(txt, want, list) {
  const L = (list || []).filter(s => hasTok(txt, s.name) || (s.short && hasTok(txt, s.short)));
  return L.length && !L.some(s => s.name === want) ? L[0].name : '';
}
module.exports = { otherSido, sq, hasTok, bare, bldLabel, pickOne, pickLoan, pickKey, cardIs };
