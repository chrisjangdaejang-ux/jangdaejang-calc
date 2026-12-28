/* 재건축(아파트 단지) 질문 — 대표 12/28 16:36 운영 '노원구에서 재건축 사업성이 제일 좋은 아파트는?'
   ① 결론(상계주공5단지 '덜 불리한 참고 후보')과 표(월계동신 어림)가 다른 단지 ② 분담금 어림 10.3~14.2억(시세 10.3억 이상)·다른 구 소형 비교 신축 4.2억
   ③ 아파트 재건축에 재개발(빌라) 도구 — 단지마다 '법정동 확인 못함·동네 빌라 매매…' 안내 5번 ④ '월계동(재해관리구역)'(단독주택 재건축) 섞임
   ⑤ 사업성 근거(세대·대지지분·용적률·단지 실거래·대지지분 3.3㎡당) 없음 ⑥ 단추 11개·기준일 두 가지.
   자료: tools/fixtures/redev-apt — jangdaejang-data 2026-12-28 공개 자료 일부(서울 노원·강남·송파·양천, 부산 해운대, 대구 수성 구역·단지 실거래). 만들기: node tools/redev-apt-fixture-build.js <받은 폴더>
   AI 는 가짜(정해진 도구 호출) — 도구·v2 화면 재료는 실제 코드. 실행: node tools/v2-rebuild-apt-test.js */
'use strict';
const fs = require('fs'), path = require('path');
global.JDJ_REDEV = require('../assets/redev-core.js');
const V2 = require('../assets/assistant-v2.js'), LLM = require('../assets/llm-gateway.js'), AT = require('../assets/assistant-tools.js'), G = require('../assets/guide-core.js');
const P = require('../assets/asst-redev-pick.js'), M = require('../assets/mine-core.js'), T = require('../tax/tax-engine.js');
const FX = p => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'redev-apt', p + '.json'), 'utf8'));
const ZI = FX('zone-index'), DT = FX('zone-detail'), UN = FX('units'), ZN = FX('zones-nowon');
let ok = 0, bad = 0; const t = (c, m, x) => { if (c) ok++; else { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 700)); } };
const sggList = [['11350', '노원구', '서울특별시', '서울'], ['11680', '강남구', '서울특별시', '서울'], ['11710', '송파구', '서울특별시', '서울'], ['11470', '양천구', '서울특별시', '서울'], ['26350', '해운대구', '부산광역시', '부산'], ['27260', '수성구', '대구광역시', '대구']].map(([code, name, sido, short]) => ({ code, name, sido, short }));
const sidoList = [{ id: 's00', name: '서울특별시', short: '서울' }, { id: 's01', name: '부산광역시', short: '부산' }, { id: 's02', name: '대구광역시', short: '대구' }];
const months = []; for (let y = 2023; y <= 2026; y++) for (let m = 1; m <= 12; m++) { const k = String(y) + String(m).padStart(2, '0'); if (k >= '202312' && k <= '202611') months.push(k); }
const ENV = { G, sggList, sidoList, M, T, today: '2026-12-28', months, now: new Date('2026-12-28T07:00:00Z'), loadUnits: async c => UN[c] || [],
  loadAux: async p => p === 'redev/zone/index' ? ZI : p === 'redev/zones' ? ZN : /^redev\/zone\//.test(p) ? DT[p.slice(11)] || null : /^price\/\d{5}$/.test(p) ? { units: UN[p.slice(6)] || [] } : null };
/** 가짜 AI: calls 를 차례로 부르고 마지막에 final 글 */
async function go(q, calls, final, turns, final2) {
  let k = 0; const seen = [], fixes = [];
  const TL = { NAMES: AT.NAMES, TOOLS: AT.TOOLS, run: async (c, E) => { seen.push([c.tool, JSON.parse(JSON.stringify(c.args))]); return AT.run(c, E); } };
  const gw = LLM.create({ on: true, provider: 'server', code: 'jdj-test-2026', dev: 'abcdefgh12345678', post: async b => { if (b.action === 'llmStatus') return { ok: true, live: true };
    const fx = b.fix || (b.body && b.body.fix); if (fx) fixes.push(fx.prev);
    if (k < calls.length) { const c = calls[k++]; return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: [{ call_id: 'c' + k, name: c[0], arguments: JSON.stringify(c[1]) }] }; }
    return { ok: true, live: true, tier: 'luna', model: 'x', won: 0.1, step: 'final', text: (fx && final2) || final || '공개 자료 기준으로 정리했어요.' }; } });
  const r = await V2.create({ gw, E: Object.assign({}, ENV), TL }).handle(q, null, { turns: turns || [] });
  return { seen, fixes, msg: r && r.msgs && r.msgs[0] && r.msgs[0].hy, r };
}
const ran = (r, tool) => r.seen.filter(x => x[0] === tool);
const count = (s, sub) => String(s).split(sub).length - 1;
(async () => {
  /* ── 단지 이름 맞추기(구역 이름 ↔ 시세 파일 단지 이름) ── */
  const key = (zn, dong, code) => P.aptMatch(UN[code], code, dong, zn).map(u => u[2]).filter((x, i, a) => a.indexOf(x) === i).sort();
  t(JSON.stringify(key('상계주공5단지', '상계동', '11350')) === '["상계주공5(저층)"]', "'상계주공5단지' ↔ '상계주공5(저층)'", key('상계주공5단지', '상계동', '11350'));
  t(JSON.stringify(key('월계동신아파트', '월계동', '11350')) === '["동신"]', "'월계동신아파트' ↔ 월계동 '동신'(공릉동 동신 아님)", key('월계동신아파트', '월계동', '11350'));
  t(JSON.stringify(key('월계시영(미륭,미성,삼호3)', '월계동', '11350')) === '["미륭","미성","삼호3"]', "'월계시영(미륭,미성,삼호3)' ↔ 월계동 미륭·미성·삼호3(하계동 미성 아님)", UN['11350'].filter(u => key('월계시영(미륭,미성,삼호3)', '월계동', '11350').indexOf(u[2]) >= 0).map(u => u[1]));
  t(P.aptMatch(UN['11350'], '11350', '월계동', '월계시영(미륭,미성,삼호3)').every(u => u[1] === '월계동'), '괄호 안 단지는 같은 동에서만');
  t(JSON.stringify(key('목동10단지', '신정동', '11470')) === '["목동신시가지10"]', "'목동10단지' ↔ '목동신시가지10'", key('목동10단지', '신정동', '11470'));
  t(JSON.stringify(key('대우마리나1,2차 재건축', '', '26350')) === '["대우마리나1","대우마리나2"]', "'대우마리나1,2차 재건축' ↔ 대우마리나1·2", key('대우마리나1,2차 재건축', '', '26350'));
  t(key('대치우성1차(통합재건축)', '대치동', '11680').indexOf('개포우성1') < 0, "'대치우성1차'를 '개포우성1'과 잇지 않음", key('대치우성1차(통합재건축)', '대치동', '11680'));
  t(JSON.stringify(key('수성구28(을지맨션)', '', '27260')) === '["을지맨션"]', "동을 모를 때 '수성구28(을지맨션)' ↔ '을지맨션'(구 전체 한 곳)", key('수성구28(을지맨션)', '', '27260'));
  t(key('반여3 재건축', '', '26350').length === 0, '지역 이름 구역(반여3 재건축)은 단지로 지어내지 않음');
  t(JSON.stringify(P.placeOf('대구 수성구').gu) === '["수성구"]', "'대구 수성구'의 '대구'는 구 이름이 아님", P.placeOf('대구 수성구'));

  /* ── ① 대표 질문 그대로 ── */
  const Q = '노원구에서 재건축 사업성이 제일 좋은 아파트는?';
  /* AI 는 도구 설명대로 kind rb(아파트 재건축)를 넣어 부름 — 질문 낱말로 인자를 바꾸지 않음(engine #333 '단어 가로채기 금지') */
  let r = await go(Q, [['redev_pick', { region: '서울 노원구', kind: 'rb' }]], '공개 자료 기준 구조적 사업성 1순위는 태릉우성아파트예요. 순위 기준과 단지별 근거는 아래 표에 정리했어요.');
  const rp = ran(r, 'redev_pick')[0], h = r.msg || {};
  t(rp && rp[1].kind === 'rb', 'AI 인자 그대로(kind rb)', r.seen);
  t(h.tbl && h.tbl.head[1] === '사업성 점수' && /전체 9곳 중 단계가 앞선 9곳을 살펴 같은 조건 비교 가능 3곳/.test(h.tbl.cap), '전체 분모·비교 가능 수를 밝힘', h.tbl && h.tbl.head);
  t(h.tbl && h.tbl.head.indexOf('평균 대지지분(어림)') >= 0 && h.tbl.head.indexOf('계획 용적률') >= 0 && h.tbl.head.indexOf('최근 실거래(대표 평형)') >= 0 && h.tbl.head.indexOf('대지지분 3.3㎡당(어림)') >= 0 && h.tbl.head.indexOf('세대(기존→계획)') >= 0, '단지 비교표: 단계·세대·대지지분·용적률·실거래·대지지분 3.3㎡당', h.tbl && h.tbl.head);
  t(h.tbl && /태릉우성/.test(h.tbl.rows[0][0]) && /태릉우성/.test(h.t) && (h.quick || []).length && /태릉우성/.test(h.quick[0][1] || h.quick[0]), '결론 단지 = 표 1순위 = 첫 이어 묻기 단추(태릉우성 — 세대 +63%·평균 대지지분 63.5㎡)', [h.tbl && h.tbl.rows.map(x => x[0]), h.quick]);
  const wr = h.tbl && h.tbl.rows.find(x => /월계동신/.test(x[0]));
  t(wr && wr[3] === '864→1,029(+19%)' && /44\.6㎡\(13\.5평\)/.test(wr[4]) && wr[5] === '249.7%' && /동신 74㎡대 10억 2,650만 원\(최근 3개월 8건\)/.test(wr[6]), '월계동신 칸: 864→1,029세대·평균 대지지분 44.6㎡(13.5평)·계획 용적률 249.7%·74㎡대 10억 2,650만(3개월 8건)', wr);
  t(h.tbl && h.tbl.rows.slice(0, 3).every(x => /\/100$/.test(x[1])) && h.tbl.rows.slice(3).every(x => x[1] === '비교 자료 부족'), '비교 자료가 빠진 곳(월계시영·월계삼호4차)은 순위 점수 없이 뒤에', h.tbl && h.tbl.rows.map(x => x[0] + ' ' + x[1]));
  t(h.tbl && h.tbl.rows.every(x => !/재해관리구역|백사마을|상계1$|상계2$/.test(x[0])), "단독주택 재건축('월계동(재해관리구역)')·재개발 구역 안 섞임", h.tbl && h.tbl.rows.map(x => x[0]));
  const J = JSON.stringify(h);
  t(!/법정동|동네 빌라|빌라 매매/.test(J), '아파트 재건축 답에 빌라·법정동 안내문 없음', (J.match(/.{40}(법정동|동네 빌라|빌라 매매).{40}/) || [])[0]);
  t(!h.tradeTables || !h.tradeTables.length, '빌라 거래 표 없음', h.tradeTables && h.tradeTables.map(x => x.cap));
  t(h.tbl && h.tbl.rows.every(x => x.every(c => c !== '미확인' && c !== '-')), "없는 칸은 '자료 없음' 한 가지 말", h.tbl && h.tbl.rows);
  t(h.tbl && h.tbl.rows.every(x => /\d/.test(x[6])), '노원 5곳 모두 단지 아파트 실거래로 찾음(상계주공5·태릉우성·월계시영·월계삼호4차 포함)', h.tbl && h.tbl.rows.map(x => x[0] + ' ' + x[5]));
  t((h.links || []).length + (h.quick || []).length <= 5, '단추는 핵심 5개 안(바로가기 2 + 이어 묻기 3)', { links: h.links, quick: h.quick });
  t((h.quick || []).some(q => /태릉우성.*분담금/.test(q[1] || q)), '이어 묻기: 1순위 분담금', h.quick);
  const asof = (h.asOf || []).join(' / ');
  t(/아파트 실거래 계약일 \d{4}\.\d\d\.\d\d~2026\.11\.30/.test(asof) && /정비사업 세대·면적·용적률 2026\.06·2026\.12\.27 공개 자료/.test(asof) && !/2026\.12\.28/.test(asof) && !/빌라 계약일/.test(asof), '기준일: 자료마다 실제 기준일(정비사업 2026.06·12.27 · 실거래 마지막 계약일) — 오늘 날짜를 자료 기준처럼 쓰지 않음', h.asOf);
  t(count(J, '현재 용적률·공시가격') <= 1, '같은 안내문은 한 번만', count(J, '현재 용적률·공시가격'));
  t(!/㎡당/.test(J.replace(/3\.3㎡당/g, '')), '면적당 가격은 3.3㎡(1평) 기준만', (J.replace(/3\.3㎡당/g, '').match(/.{30}㎡당.{10}/) || [])[0]);

  /* ── ② 운영에서 AI 가 순위와 함께 두 단지 어림까지 부른 경우: 표는 순위표 그대로, 어림 표는 둘째 칸 · 분담금은 공식/모델 추정 구분 ── */
  r = await go(Q, [['redev_pick', { region: '서울 노원구', kind: 'rb' }], ['redev_value', { zones: '상계주공5단지, 월계동신아파트' }]], '공개 자료 기준 1순위는 월계동신아파트예요.');
  t(r.msg.tbl && /아파트 재건축/.test(r.msg.tbl.cap) && r.msg.tbl2 && /투자 어림/.test(r.msg.tbl2.cap), '순위표(tbl)와 어림표(tbl2)를 따로 — 결론과 표 단지가 어긋나지 않게', [r.msg.tbl && r.msg.tbl.cap, r.msg.tbl2 && r.msg.tbl2.cap]);
  const vr = await AT.run({ id: 't', tool: 'redev_value', args: { zones: '월계동신아파트' } }, ENV);
  const wd = vr.ok && vr.value.items[0];
  /* engine #333 정정: '분담금 > 시세'만으로 숨기거나 상한을 두지 않음 — 모델 추정이라고 밝히고 왜 클 수 있는지·공식 추정 확인 안내 */
  t(wd && wd.price >= 100000 && wd.price <= 105000 && !wd.contrib.held && wd.contrib.mid > wd.price && wd.total.mid > wd.price, '월계동신: 모델 추정 분담금이 시세보다 커도 숨기지 않음', wd && { price: wd.price, contrib: wd.contrib, total: wd.total });
  const rowOf = (v, k) => (v.rows.find(x => x[0].indexOf(k) === 0) || []).slice(1).join(' | ');
  t(vr.ok && /^모델 추정 /.test(rowOf(vr.value, '분담금')) && /시세보다 큼 — 공식 조합 추정 확인/.test(rowOf(vr.value, '분담금')), '표: 공식값이 아니라 모델 추정이라고 칸에 밝힘', rowOf(vr.value, '분담금'));
  t(vr.ok && (vr.assume || []).some(x => /월계동신.*모델 추정.*시세.*보다 커요.*19%.*관리처분계획/.test(x)), '왜 클 수 있는지(세대 +19%)·공식 추정 확인 안내', vr.assume);
  t(vr.ok && !/장위지웰에스테이트/.test(rowOf(vr.value, '비교 신축')), '비교 신축에 다른 구 40㎡ 이하 소형(장위지웰에스테이트) 안 씀', rowOf(vr.value, '비교 신축'));
  const v5 = await AT.run({ id: 't', tool: 'redev_value', args: { zones: '상계주공5단지' } }, ENV);
  t(v5.ok && v5.value.items[0].price > 0 && /이상값/.test(v5.value.items[0].contrib.held || '') && /이상값 — 숫자 안 씀/.test(rowOf(v5.value, '분담금')), "상계주공5단지도 단지 실거래로 시세를 찾음(예전 '실거래 자료 없음') · 일반분양가 기준 신축이 같은 급이 아니라 분담금은 이상값(근거 불일치)", v5.value && (v5.value.items || [])[0]);
  /* 모델 추정 분담금이 시세 이상이면 반드시 그 사실을 칸에 밝힘(숨기지도, 조용히 넘기지도 않음) */
  for (const z of ['태릉우성아파트', '상계보람', '하계장미', '상계주공6단지']) { const x = await AT.run({ id: 't', tool: 'redev_value', args: { zones: z } }, ENV); const it = x.ok && x.value.items[0];
    t(!x.ok || !it.contrib || it.contrib.held || it.contrib.mid == null || it.contrib.mid < it.price || /시세보다 큼/.test(rowOf(x.value, '분담금')), `${z}: 시세 이상 모델 추정은 표시`, it && { price: it.price, contrib: it.contrib }); }

  /* ── ③ 이어 묻기 '그 단지 분담금은?' ── */
  const turns = [{ r: 'u', t: Q }, { r: 'b', t: '공개 자료 기준으로는 월계동신아파트가 1순위예요.' }];
  r = await go('그 단지 분담금은?', [['redev_value', { zones: '월계동신아파트' }]], '월계동신아파트 분담금은 공식 조합 추정이 아니라 집예보 모델 추정이에요.', turns);
  t(ran(r, 'redev_value').length === 1 && r.msg.tbl && /모델 추정/.test(JSON.stringify(r.msg.tbl.rows[1] || [])) && /공식 조합 추정 확인/.test(JSON.stringify(r.msg.tbl.rows[1] || [])), '이어 묻기: 어림 표에 모델 추정·공식 확인 표시', r.msg.tbl && r.msg.tbl.rows);
  t((r.msg.links || []).length + (r.msg.quick || []).length <= 5, '이어 묻기 단추도 5개 안', { links: r.msg.links, quick: r.msg.quick });

  /* ── ④ 다른 지역·다른 말투 ── */
  const CASES = [
    ['강남구 사업성 좋은 재건축 아파트 알려줘', '서울 강남구', /은마|개포|도곡|일원|대치|청담|압구정|역삼|논현/],
    ['송파구 재건축 투자 어디가 나아?', '서울 송파구', /가락|잠실|송파|오금|풍납|장미|한양|올림픽|삼환|대림/],
    ['양천구 목동 재건축 사업성 비교해줘', '서울 양천구', /목동|신월|신정|수정/],
    ['부산 해운대 재건축 어디가 좋아?', '부산 해운대구', /해운대|마리나|반여|재송|우동/],
    ['대구 수성구 재건축 아파트 사업성 순위', '대구 수성구', /수성|경남타운|산장|장원|가든|명문|우방/]];
  for (const [q, rg, re] of CASES) {
    r = await go(q, [['redev_pick', { region: rg, kind: 'rb' }]], '공개 자료 기준으로 정리했어요.');
    const a = ran(r, 'redev_pick')[0], hm = r.msg || {}, JS = JSON.stringify(hm);
    t(a && a[1].kind === 'rb', `${q} → kind rb`, r.seen);
    t(hm.tbl && hm.tbl.rows.length >= 3 && hm.tbl.rows.every(x => re.test(x[0])) && hm.tbl.head.indexOf('평균 대지지분(어림)') >= 0, `${q} → 그 지역 아파트 재건축 단지 비교표`, hm.tbl && hm.tbl.rows.map(x => x[0]));
    t(!/법정동|동네 빌라/.test(JS) && (!hm.tradeTables || !hm.tradeTables.length), `${q} → 빌라 안내·표 없음`, (JS.match(/.{30}(법정동|동네 빌라).{30}/) || [])[0]);
    t((hm.links || []).length + (hm.quick || []).length <= 5, `${q} → 단추 5개 안`, { l: (hm.links || []).length, q: (hm.quick || []).length });
    t(hm.tbl && hm.tbl.rows.every(x => x.length === 9 && x.every(c => typeof c === 'string' && c && !/undefined|NaN|null/.test(c))), `${q} → 빈칸·undefined 없음`, hm.tbl && hm.tbl.rows);
  }
  /* 단지 실거래로 찾은 비율(구역 이름이 지역 이름인 곳은 빼고) — 강남·송파·양천 */
  { const p = await P.run({ region: '서울 양천구', kind: 'rb', n: 6 }, ENV);
    t(p.ok && p.value.items.every(x => x.apt && x.apt.med > 0 && x.land_m2 > 50), '양천 목동 단지: 실거래·평균 대지지분 모두', p.value && p.value.items.map(x => [x.name, x.apt && x.apt.med, x.land_m2])); }
  { const p = await P.run({ region: '서울 강남구', kind: 'rb', n: 6 }, ENV);
    t(p.ok && p.value.items.filter(x => x.apt).length >= 3, '강남 상위 6곳 중 3곳 이상 단지 실거래', p.value && p.value.items.map(x => [x.name, !!x.apt])); }

  /* ── ⑤ 재개발(빌라 경로 그대로) · AI 가 kind 를 빼면 섞인 목록이라도 유형별로 ── */
  r = await go('노원구 재개발 구역 추천해줘', [['redev_pick', { region: '서울 노원구', kind: 'rd' }]], '정리했어요.');
  t(r.msg.tbl && r.msg.tbl.rows.every(x => !/월계동신|상계주공|태릉우성/.test(x[0])) && /동네 빌라 실거래/.test(r.msg.tbl.head.join(' ')), '재개발 표: 아파트 재건축 단지 없음 · 빌라 경로 그대로', r.msg.tbl && [r.msg.tbl.head, r.msg.tbl.rows.map(x => x[0])]);
  r = await go(Q, [['redev_pick', { region: '서울 노원구' }]], '정리했어요.');
  t(ran(r, 'redev_pick')[0][1].kind == null, 'AI 인자를 낱말로 바꾸지 않음(kind 없음 그대로)', r.seen);
  t(r.msg.tbl && r.msg.tbl.rows.filter(x => /월계동신|상계주공5/.test(x[0])).every(x => /^아파트 /.test(x[3])), '섞인 표에서도 재건축 단지 칸은 단지 아파트 실거래', r.msg.tbl && r.msg.tbl.rows);
  { const p = await P.run({ region: '서울 노원구' }, ENV);
    const rb = p.value.rows.filter(x => /월계동신|상계주공5/.test(x));
    t(rb.length && rb.every(x => /아파트 실거래/.test(x) && !/빌라/.test(x)), '섞인 목록에서도 재건축 단지 줄은 아파트 실거래', rb);
    t((p.tradeTables || []).every((g, i) => i < 2 || !/구역명에서 찾은 동 전체/.test(g.note || '')), '빌라 거래 표 안내 긴 글은 첫 표에만', (p.tradeTables || []).map(g => (g.note || '').slice(0, 30))); }

  /* ── ⑥ 도구 설명 ── */
  t(AT.TOOLS.redev_pick.d.length <= 600 && /kind rb 아파트 재건축/.test(AT.TOOLS.redev_pick.d) && /결론 단지 = 표 1순위/.test(AT.TOOLS.redev_pick.d), '도구 설명: rb = 아파트 재건축 단지 비교표 · 결론 = 표 1순위 · 600자 안', AT.TOOLS.redev_pick.d.length);

  /* ── ⑦ ChatGPT 12/28 18:04 HOLD(engine #333) — 다른 단지 값 붙이기·결론과 표 불일치·예산 밖 1순위 ── */
  { /* 합성 단지(실제 자료 아님) */
    const row = (dong, apt, jb, n) => ['11350', dong, apt, '74㎡대', 74, n || 10, [], '', jb, 1, [], [], null], nm = r => r.map(u => u[1] + ' ' + u[2] + ' ' + u[8]);
    const m = (U, dong, zn, lots) => nm(P.aptMatch(U, '11350', dong, zn, lots));
    t(m([row('중계동', '가상한빛', '8')], '상계동', '가상한빛아파트').length === 0 && m([row('중계동', '가상한빛', '8')], '상계동', '가상한빛아파트', ['8']).length === 0, '반례1: 공식 주소 상계동 — 중계동 같은 이름으로 넓히지 않음');
    t(m([row('상계동', '가상한빛', '3', 10), row('중계동', '가상한빛', '8', 20)], '', '가상한빛아파트').length === 0, '반례2: 동 미상·같은 이름 두 동 → 거래 많은 쪽을 고르지 않음');
    const H = [row('상계동', '가상한빛(1단지)', '10'), row('상계동', '가상한빛(2단지)', '20')];
    t(JSON.stringify(m(H, '상계동', '가상한빛(1단지)')) === '["상계동 가상한빛(1단지) 10"]', '반례3: 괄호 속 단지 번호 유지 — 1단지 한 곳', m(H, '상계동', '가상한빛(1단지)'));
    t(JSON.stringify(m(H, '상계동', '가상한빛2단지', ['20'])) === '["상계동 가상한빛(2단지) 20"]', '변형: 괄호 없는 2단지 ↔ (2단지)');
    t(m(H, '상계동', '가상한빛(1,2단지)').length === 2, '변형: 통합 구역이 이름에 적은 1·2단지만 둘 다');
    t(m(H, '상계동', '가상한빛').length === 0, '변형: 번호 없는 구역 이름 + 지번 모름 → 특정 안 함');
    t(JSON.stringify(m(H, '상계동', '가상한빛', ['20'])) === '["상계동 가상한빛(2단지) 20"]', '변형: 번호 없는 구역 이름이라도 공식 지번이 같으면 그 단지');
    t(m([row('상계동', '가상한빛', '3'), row('상계동', '가상한빛', '9')], '상계동', '가상한빛').length === 0, '변형: 같은 동 같은 이름 두 지번 → 특정 안 함');
    t(JSON.stringify(m([row('상계동', '가상한빛', '3'), row('상계동', '가상한빛', '9')], '상계동', '가상한빛', ['9'])) === '["상계동 가상한빛 9"]', '변형: 공식 지번으로 가림');
    t(m([row('상계동', '가상한빛', '999')], '상계동', '가상한빛', ['3']).length === 0, '변형: 동·이름이 같아도 번호 없는 단지의 지번이 다르면 안 붙임');
    t(m([row('상계동', '가상한빛', '산3')], '상계동', '가상한빛', ['3']).length === 0 && m([row('상계동', '가상한빛', '3-1')], '상계동', '가상한빛', ['3']).length === 0, '변형: 산 3 ≠ 3 · 3-1 ≠ 3');
    t(m([row('상계동', '가상한빛14', '329')], '상계동', '가상한빛14단지', ['331']).length === 1, '대조: 단지 번호까지 같으면 대표 지번이 달라도 인정(목동14단지 331 ↔ 329)');
    t(m([row('상계동', '가상한빛3차', '5')], '상계동', '가상한빛2차', ['5']).length === 0, '변형: 같은 지번이라도 차수가 다르면 안 붙임');
    t(m([row('중계동', '가상한빛', '8')], '', '가상한빛아파트').length === 1, '대조: 동 자료가 없고 구 안에 같은 이름이 한 곳뿐이면 그대로');
    t(P.dongOfAddr('부산광역시 해운대구 해운대해변로 141, 관리사무소동 2층') === '' && JSON.stringify(P.addrOf('재송동 1023번지 일원(재송삼익아파트)')) === '{"dong":"재송동","lots":["1023"]}' && JSON.stringify(P.addrOf('신정동 733-31 일대')) === '{"dong":"신정동","lots":["733-31"]}', '공식 주소 읽기: 도로명의 관리사무소동은 법정동 아님·지번 읽기');
    /* 전체 도구 경로: 월계동신(공식 월계동 436) + 동신 실거래 행을 중계동/월계동신아파트/999 로 바꾼 것만 */
    const one = Object.assign({}, ZI, { z: ZI.z.filter(z => z.n === '월계동신아파트') }), src = UN['11350'].filter(u => u[1] === '월계동' && u[2] === '동신');
    const envU = rows => Object.assign({}, ENV, { loadUnits: async () => rows, loadAux: async p => p === 'redev/zone/index' ? one : ENV.loadAux(p) });
    const mv = src.map(u => { const v = u.slice(); v[1] = '중계동'; v[2] = '월계동신아파트'; v[8] = '999'; return v; });
    const p1 = await P.run({ region: '서울 노원구', kind: 'rb' }, envU(mv)), it = p1.value.items[0];
    t(it.apt === null && it.biz_score === null && it.rank === null && p1.value.verdict.top === null && !/1순위/.test(p1.value.head) && !/중계동/.test(JSON.stringify([p1.value.rows, p1.tbl])), '반례4: 도구 전체 — 다른 동 거래로 시세·점수·1순위를 내지 않음', p1.value.head);
    const p2 = await P.run({ region: '서울 노원구', kind: 'rb' }, envU(src));
    t(p2.value.items[0].apt && p2.value.verdict.top === '월계동신아파트', '대조: 원래 행(월계동 436)이면 시세·순위', p2.value.head);
    for (const [n0, f] of [['동만 다름', u => { u[1] = '중계동'; }], ['지번만 다름', u => { u[8] = '999'; }]]) { const rows = src.map(u => { const v = u.slice(); f(v); return v; });
      const r1 = await AT.run({ id: 't', tool: 'redev_value', args: { zones: '월계동신아파트' } }, Object.assign({}, ENV, { loadUnits: async () => rows, findDanji: async () => ({ pick: { code: '11350', dong: rows[0][1], apt: '동신', jibun: rows[0][8] } }) }));
      t(!(r1.ok && r1.value.items[0].price > 0), `redev_value 도 같은 규칙(${n0} — 시세 안 냄)`, r1.value && r1.value.items); }
  }
  /* 결론 = 표 1순위 = 첫 단추 */
  { const C = [['redev_pick', { region: '서울 노원구', kind: 'rb' }], ['redev_value', { zones: '상계주공5단지, 월계동신아파트' }]], W = '공개 자료 기준 1순위는 월계동신아파트예요.';
    r = await go(Q, C, W, null, '공개 자료 기준 1순위는 태릉우성아파트예요. 늘어나는 세대 비율이 커요.');
    t(r.fixes.length === 1 && /순위 확인/.test(r.fixes[0]) && /태릉우성/.test(r.fixes[0]) && /1순위는 태릉우성/.test(r.msg.t) && !/월계동신/.test(r.msg.t) && /태릉우성/.test(r.msg.tbl.rows[0][0]) && /태릉우성/.test(r.msg.quick[0][1]), '반례5: 결론이 표와 다르면 AI 에 한 번 다시 쓰게 → 결론·표·첫 단추 같은 단지', [r.fixes, r.msg.t]);
    r = await go(Q, C, W);
    t(r.fixes.length === 1 && !/1순위는 월계동신|월계동신아파트예요/.test(r.msg.t) && r.msg.t.trim() && /태릉우성/.test(r.msg.tbl.rows[0][0]) && /^참고 — 위 순위와 별개/.test(r.msg.tbl2.cap), '다시 써도 다르면 그 단정은 내보내지 않음 · 다른 단지 어림 표는 참고', [r.msg.t, r.msg.tbl2 && r.msg.tbl2.cap]);
    r = await go(Q, C.slice(0, 1), '공개 자료 기준 사업성 1순위는 태릉우성아파트예요. 단계가 가장 앞선 곳은 월계동신아파트예요.');
    t(r.fixes.length === 0 && /월계동신아파트예요/.test(r.msg.t), '대조: 맞는 결론 + 다른 기준(단계)의 가장은 그대로·추가 호출 없음', [r.fixes, r.msg.t]);
    const V = (await P.run({ region: '서울 노원구', kind: 'rb' }, ENV)).value.verdict;
    for (const x of ['**1순위: 월계동신아파트**', '월계동신이 사업성에서 1순위입니다.', '사업성이 가장 좋은 곳은 상계주공 5단지예요.', '월계동신아파트를 가장 추천해요.', '1위는 상계보람이에요.', '1순위는 상계주공7단지예요.', '월계동신이 태릉우성보다 사업성이 나아 1순위예요.', '| 순위 | 단지 |\n|---|---|\n| 1 | 월계동신아파트 |\n| 2 | 태릉우성아파트 |', '1. 월계동신아파트 — 31점\n2. 태릉우성아파트 — 76점', '월계동신아파트를 먼저 볼 만해요. 사업성 1순위로 꼽을 수 있어요.', '결론은 월계동신아파트예요.']) {
      t(P.rankBad(x, V).length > 0 && !P.rankBad(P.rankStrip(x, V), V).length, `단정 불일치 잡기: ${x.slice(0, 40)}`, [P.rankBad(x, V), P.rankStrip(x, V)]); }
    for (const x of ['1순위는 태릉우성아파트예요.', '1순위 태릉우성, 2순위 월계동신, 3순위 상계주공5단지 순이에요.', '태릉우성(1순위)·월계동신(2순위) 순서예요.', '월계동신은 1순위가 아니에요.', '월계동신이 1순위일까요?', '단계로는 월계동신이 1순위예요.', '월계동신보다 태릉우성이 사업성이 가장 좋아요.', '월계동신은 시세가 가장 높아요.', '1. 태릉우성아파트\n2. 월계동신아파트', '1순위와 순위 기준은 아래 표에 있어요.', '거래가 11위인 월계동신도 있어요.', '태릉우성아파트가 월계동신을 제치고 1순위예요.', '월계동신아파트도 추천해요.'])
      t(!P.rankBad(x, V).length && P.rankStrip(x, V) === x, `맞는 글은 그대로: ${x.slice(0, 40)}`, P.rankBad(x, V)); }
  /* 예산: 안에서만 순위 · 문구·표·단추 일치 */
  { const p6 = await P.run({ region: '서울 노원구', kind: 'rb', budget: 60000, n: 5 }, ENV), V6 = p6.value.verdict;
    t(V6.top === null && !/1순위/.test(p6.value.head) && /순위를 확정할 수 없어요/.test(p6.value.head) && /상계보람/.test(p6.tbl.rows[0][0]) && p6.tbl.rows.slice(1).every(x => /예산 넘음/.test(x[1])) && !/태릉우성/.test(JSON.stringify(p6.quick)) && p6.value.items.every(x => x.rank === null), '반례6: 6억 — 예산 안 비교 자료 부족 → 순위 확정 안 함·예산 밖은 참고·단추에 예산 밖 단지 없음', [p6.value.head, p6.tbl.rows.map(x => x[0] + ' ' + x[1]), p6.quick]);
    r = await go('노원구 6억으로 재건축 아파트 추천', [['redev_pick', { region: '서울 노원구', kind: 'rb', budget: 60000 }]], '1순위는 태릉우성아파트예요.', null, '6억 안에서는 비교 자료가 부족해 순위를 정할 수 없어요. 예산을 넘지만 참고로 사업성 점수가 가장 높은 곳은 태릉우성아파트예요.');
    t(r.fixes.length === 1 && /정할 수 없어요/.test(r.msg.t) && /참고로/.test(r.msg.t), '6억: 예산 밖 1순위 단정 → 다시 쓰기, 참고 문장은 유지', r.msg.t);
    r = await go('노원구 6억으로 재건축 아파트 추천', [['redev_pick', { region: '서울 노원구', kind: 'rb', budget: 60000 }]], '상계보람을 추천해요.');
    t(!/추천해요/.test(r.msg.t) && /순위는 정하지 않았어요/.test(r.msg.t), '6억: 자료 부족 단지 추천 단정도 내보내지 않음', r.msg.t);
    for (const b of [70000, 80000, 90000, 100000, 110000]) { const p = await P.run({ region: '서울 노원구', kind: 'rb', budget: b, n: 5 }, ENV), v = p.value.verdict, top = p.value.items.find(x => x.name === v.top);
      t(top && top.fit === true && top.comparable && p.value.items[0] === top && p.tbl.rows[0][0].indexOf(v.top) > 0 && p.quick[0][0].indexOf(v.top) > 0 && p.value.head.indexOf('1순위 ' + v.top) > 0 && p.value.items.every(x => x.rank == null || x.fit === true), `예산 ${b / 10000}억: 머리말·표·첫 단추 1순위 같음(예산 안)`, [p.value.head, v]); } }

  console.log(`v2-rebuild-apt(재건축 아파트 단지 비교): ${ok} 통과 · ${bad} 실패`); if (bad) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
