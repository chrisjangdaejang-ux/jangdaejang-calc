/* 내 비서 데이터 도구 — 청약 예정·진행 공고(cy_notices)와 비교군 당첨 결과(cy_nearby)
   engine #333 처분 C · #489 · calc #544(12/23 대표 '대전 청약 예정인 곳 어디이고 예상 커트라인은?' — 집예보 공고 자료(data/chungyak/notices.json)에
   대전도안 라온프라이빗이 있는데 '새 민간분양 일정은 확인되지 않았어요'로 답함. 원인: 공고 도구(presale_notice)가 자유 문장을 단어 규칙으로 다시 읽어
   단지 이름이 없고 '언제·일정' 말이 없으면 nomatch — 지역·예정 질의를 받을 길이 없었음).
   여기서는 문장을 해석하지 않음: 외부 AI 가 질문을 이해해 region(시·도 약칭·정식·시·군·구)·status·name 인자로 부르고, 이 도구는 공고 자료를 그대로 찾아 돌려줌.
     cy_notices: 진행·예정 공고(접수 전·접수 중·발표 전) — 일정·주택형(전용·일반 세대·분양가)·엔진이 미리 계산한 같은 시·군·구 과거 가점 범위(cut)
     cy_nearby : 그 공고(또는 지역·면적)의 비교군 — 청약홈 공식 당첨 결과(data/chungyak/scores/sN.json, 모집공고일 engine #486)
       기본 비교 기준(ChatGPT #489 기준이 올라오기 전): 같은 시·군·구 · 최근 3년 · 같은 면적 ±15㎡ · 해당지역 1순위 가점제. 같은 시·군·구가 3곳 미만이면 같은 시·도로 넓히고 기준에 적음.
       위치(3km) 좌표는 당첨 결과 자료에 없어 쓰지 않음 — 기준 줄에 밝힘. 민영·국민 구분도 결과 자료에 없어 공고 쪽 종류만 적음.
   숫자는 자료 값 그대로(새로 계산하는 것은 묶음 최저·최고·평균뿐). 브라우저 window.JDJ_CYNOTICE, node require. 시험: node tools/cy-notices-test.js */
(function (root) {
  'use strict';
  const SIDO = [['서울', '서울특별시'], ['부산', '부산광역시'], ['대구', '대구광역시'], ['인천', '인천광역시'], ['광주', '전남광주통합특별시'], ['전남', '전남광주통합특별시'], ['대전', '대전광역시'], ['울산', '울산광역시'], ['세종', '세종특별자치시'],
    ['경기', '경기도'], ['강원', '강원특별자치도'], ['충북', '충청북도'], ['충남', '충청남도'], ['전북', '전북특별자치도'], ['경북', '경상북도'], ['경남', '경상남도'], ['제주', '제주특별자치도']];
  const LONG = { 충청북: '충청북도', 충청남: '충청남도', 전라북: '전북특별자치도', 전라남: '전남광주통합특별시', 경상북: '경상북도', 경상남: '경상남도' };
  const nz = s => String(s || '').replace(/\s+/g, '');
  const d8 = s => String(s || '').replace(/\D/g, '').slice(0, 8);
  const dot = s => { s = d8(s); return s.length === 8 ? `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}` : (s.length >= 6 ? `${s.slice(0, 4)}.${s.slice(4, 6)}` : ''); };   // YYYY.MM.DD(0 붙임 — 공용 dot8 과 같게)
  const ko = s => { s = d8(s); return s.length === 8 ? `${s.slice(0, 4)}년 ${+s.slice(4, 6)}월 ${+s.slice(6, 8)}일` : (s.length >= 6 ? `${s.slice(0, 4)}년 ${+s.slice(4, 6)}월` : ''); };
  const span = a => Array.isArray(a) && d8(a[0]) ? (d8(a[1]) && d8(a[1]) !== d8(a[0]) ? `${dot(a[0])}~${dot(a[1]).replace(/^\d{4}\./, '')}` : dot(a[0])) : '';
  const won = v => { v = Math.round(+v || 0); if (!v) return ''; const e = Math.floor(v / 10000), m = v % 10000; return e ? `${e}억${m ? ' ' + m.toLocaleString('ko-KR') + '만' : ''} 원` : `${m.toLocaleString('ko-KR')}만 원`; };
  const short = sd => { const h = SIDO.find(x => x[1] === sd); return h ? h[0] : String(sd || '').replace(/(특별자치시|특별자치도|특별시|광역시|통합특별시|도)$/, ''); };
  const BAND = { 0: '60㎡ 이하', 1: '60~85㎡', 2: '85㎡ 초과' };
  const bandOf = a => (+a <= 60 ? 0 : +a <= 85 ? 1 : 2);

  /** 지역 글(약칭·정식·시·군·구·'시도 시군구') → { sido, gu } | null. 공고 행(sd·g)과 시·군·구 목록(ix.sgg)으로만 판정 */
  function regionOf(region, rows, ix) {
    const t = String(region || '').trim(); if (!t) return null;
    const f = nz(t);
    let sido = '';
    for (const [s, full] of SIDO) if (f.indexOf(nz(full)) >= 0) { sido = full; break; }
    if (/경기\s*도?\s*광주/.test(t)) sido = '경기도';   // '경기 광주'는 경기도 광주시(전남광주 아님)
    if (!sido) for (const k of Object.keys(LONG)) if (f.indexOf(k) >= 0) { sido = LONG[k]; break; }
    if (!sido) for (const [s, full] of SIDO) if (f.indexOf(s) === 0 || new RegExp('(^|\\s)' + s).test(t)) { sido = full; break; }
    /* 시·군·구: 공고 행의 g(예 '서구'·'화성시 병점구')나 시·군·구 목록 이름이 글에 있으면 */
    const gus = new Set(); (rows || []).forEach(r => { if (r && r.g) { gus.add(String(r.g)); String(r.g).split(' ').forEach(x => gus.add(x)); } });
    if (ix && ix.sgg) Object.values(ix.sgg).forEach(s => { if (s && s.name) { gus.add(String(s.name)); String(s.name).split(' ').forEach(x => gus.add(x)); } });
    const rest = sido ? t.replace(new RegExp('^\\s*(' + SIDO.filter(x => x[1] === sido).map(x => x[0]).concat([sido]).join('|') + ')\\S*\\s*'), '') : t;
    let gu = '';
    [...gus].filter(g => /[시군구]$/.test(g) && g.length >= 2).sort((a, b) => b.length - a.length).some(g => { if (nz(rest).indexOf(nz(g)) >= 0 || (!sido && nz(t).indexOf(nz(g)) >= 0)) { gu = g; return true; } return false; });
    /* '청주'·'전주'처럼 시·군 끝말 없이(12/24 v2 매트릭스 — '청주 청약 예정'이 need region): 낱말 그대로 같은 이름의 시·군 */
    if (!gu) [...gus].filter(g => /[시군]$/.test(g) && g.length >= 3).sort((a, b) => b.length - a.length).some(g => { const b = g.slice(0, -1); if (/^(중|동|서|남|북)$/.test(b)) return false; if (new RegExp('(^|\\s)' + b + '(?=$|\\s|에서|에|의|쪽|지역)').test(rest)) { gu = g; return true; } return false; });
    if (!gu) { const w = String(rest).split(/\s+/).find(x => /^[가-힣]{1,6}[시군구]$/.test(x) && !/^(서울|부산|대구|인천|광주|대전|울산|세종)(특별|광역|특별자치)?시$/.test(x) && !SIDO.some(y => x.indexOf(y[0]) === 0 && /시$/.test(x) && x.length <= 3)); if (w) gu = w; }   // 공고·목록에 없는 시·군·구도 그대로(그 지역 공고 없음으로)
    if (!sido && gu) {   // 시·도 없이 시·군·구만('서구'는 부산·대구·인천·광주·대전에 다 있음) — 한 시·도에만 있을 때만 정하고, 여럿이면 되물음
      const sds = new Set(); (rows || []).forEach(r => { if (r && r.g && (r.g === gu || String(r.g).split(' ').indexOf(gu) >= 0)) sds.add(r.sd); });
      if (ix && ix.sgg) Object.values(ix.sgg).forEach(x => { if (x && x.name && x.sido && (x.name === gu || String(x.name).split(' ').indexOf(gu) >= 0)) sds.add(x.sido); });
      if (sds.size > 1) return { sido: '', gu, amb: [...sds] };
      if (sds.size === 1) sido = [...sds][0]; }
    if (!sido && !gu) return null;
    return { sido, gu };
  }
  const inRegion = (r, R) => r && (!R.sido || r.sd === R.sido) && (!R.gu || r.g === R.gu || String(r.g || '').split(' ').indexOf(R.gu) >= 0);

  /** 공고 단계 — today(YYYYMMDD) */
  function phase(r, today) {
    const T = d8(today), s0 = d8((r.sp && r.sp[0]) || (r.r1 && r.r1[0]) || (r.rc && r.rc[0])), e0 = d8((r.rc && r.rc[1]) || (r.r1 && r.r1[1])), pw = d8(r.pw);
    if (s0 && T < s0) return { k: 'before', t: '접수 전' };
    if (e0 && T <= e0) return { k: 'open', t: '접수 중' };
    if (pw && T < pw) return { k: 'wait', t: '발표 전' };
    return { k: 'done', t: '발표 끝' };
  }
  const tyLine = r => (r.ty || []).filter(x => x && +x[1] > 0).map(x => `전용 ${Math.round(+x[1])}㎡ 일반 ${+x[2] || 0}세대${+x[4] > 0 ? ` · 분양가 최고 ${won(x[4])}` : ''}`);
  const cutLine = r => (r.cut || []).filter(c => c && c.lo != null).map(c => `${c.scope || '같은 시·군·구'} ${BAND[c.band] || ''} 과거 당첨 가점 ${c.lo}~${c.hi}점(평균 ${c.avg}점, ${c.nCx || 0}개 단지, ${ko(c.from)}~${ko(c.to)})`);

  /** cy_notices(a, J 공고 자료, today, ix) */
  function notices(a, J, today, ix) {
    const rows = J && Array.isArray(J.rows) ? J.rows : [];
    if (!rows.length) return { ok: false, why: 'nodata' };
    const T = d8(today), status = a.status === 'all' ? 'all' : a.status === 'open' ? 'open' : 'upcoming';
    const R = a.region ? regionOf(a.region, rows, ix) : null;
    if (a.region && !R) return { ok: false, why: 'need', need: ['region'], ask: { t: '어느 지역(시·도나 시·군·구)의 청약 공고를 볼까요?' } };
    if (R && R.amb) return { ok: false, why: 'need', need: ['region'], ask: { t: `${R.gu}는 ${R.amb.map(short).join('·')}에 있어요. 어느 시·도의 ${R.gu}인가요?` } };
    const nm = nz(a.name);
    let L = rows.filter(r => r && r.n && (!R || inRegion(r, R)) && (!nm || nz(r.n).indexOf(nm) >= 0 || nm.indexOf(nz(r.n).slice(0, 6)) >= 0));
    L = L.map(r => ({ r, ph: phase(r, T) })).filter(x => status === 'all' || (status === 'open' ? x.ph.k === 'open' : x.ph.k !== 'done'));
    const key = x => d8((x.r.sp && x.r.sp[0]) || (x.r.r1 && x.r.r1[0]) || (x.r.rc && x.r.rc[0]) || x.r.pb);
    L.sort((x, y) => key(x).localeCompare(key(y)));
    const where = R ? [R.sido ? short(R.sido) : '', R.gu].filter(Boolean).join(' ') : '전국';
    const upd = J.updated || '';
    if (!L.length) {
      /* 그 지역에 없으면 가까운 다른 지역 예정 공고를 대신 지어내지 않음 — 전국 예정 공고 수만 알려 줌 */
      const nat = rows.filter(r => r && phase(r, T).k !== 'done').length;
      return { ok: true, value: { head: `${where}에는 지금 청약홈 공고 중 접수 전·접수 중·발표 전인 단지가 없어요(집예보 공고 자료 ${upd} 갱신 기준)`, n: 0, national_upcoming: nat,
        notes: ['청약홈에 모집공고가 올라온 단지만이에요. 공고 전 분양 예정(사업 승인·착공 단계)은 이 자료에 없어요.'] },
        basis: [`청약홈 입주자모집공고(집예보 자료 ${upd})`], asOf: [`청약홈 공고 ${upd} 갱신`], src: [{ t: '청약홈 입주자모집공고(한국부동산원)', url: 'https://www.applyhome.co.kr/' }] };
    }
    const items = L.slice(0, 15).map(({ r, ph }) => ({ no: r.no, name: r.n, sido: r.sd, gu: r.g, addr: String(r.ad || '').replace(/\s*\d[\d-]*\s*(번지)?.*$/, ''), kind: r.k, hh: r.hh, phase: ph.t,
      pb: ko(r.pb), special: span(r.sp), first: span(r.r1), receipt: span(r.rc), winners: ko(r.pw), contract: span(r.ct), move_in: ko(r.mv), types: tyLine(r), past_cut: cutLine(r), url: r.u || '',
      areas: (r.ty || []).map(x => +x[1]).filter(x => x > 0) }));
    const rowsTxt = items.map(x => `${short(x.sido)} ${x.gu} ${x.name}(${x.kind || ''}, ${x.hh ? x.hh + '세대' : ''}) — ${x.phase} · 모집공고 ${x.pb}${x.special ? ` · 특별공급 ${x.special}` : ''}${x.first ? ` · 1순위 ${x.first}` : ''}${x.winners ? ` · 당첨자 발표 ${x.winners}` : ''}${x.move_in ? ` · 입주 ${x.move_in} 예정` : ''}${x.types.length ? ' · ' + x.types.join(', ') : ''}${x.past_cut.length ? ' · 참고(엔진 집계) ' + x.past_cut.join(', ') : ''}`);
    /* 단계별 수(독립 검증 12/25 06:33 CEO-CEO#1: 표에 '발표 전' 단지가 있는데 본문은 '진행 중인 공고가 없다'고 단정) — 신청 가능(접수 중)·접수 전·접수 끝·발표 전을 나눠 그대로 */
    const cnt = { open: L.filter(x => x.ph.k === 'open').length, before: L.filter(x => x.ph.k === 'before').length, wait: L.filter(x => x.ph.k === 'wait').length };
    const phase_note = `지금 신청할 수 있는(접수 중) 곳 ${cnt.open}곳 · 접수 전 ${cnt.before}곳 · 접수가 끝나고 당첨자 발표만 남은 곳 ${cnt.wait}곳 — 단계는 이 수 그대로 말하고, 표에 있는 단지를 '없다'고 하지 마세요`;
    return { ok: true, value: { head: `${where} 청약 ${status === 'open' ? '접수 중' : '진행·예정'} 공고 ${L.length}곳(접수 시작 빠른 순, 청약홈 공고 ${upd} 갱신)`, n: L.length, counts: cnt, phase_note, items, rows: rowsTxt, sort_basis: '접수 시작 빠른 순',
        notes: ['당첨 가점 예상은 같은 지역 지난 결과로 가늠만 할 수 있어요 — cy_nearby(공고 번호 no)로 비교 단지의 실제 당첨 가점·경쟁률을 함께 보여 주세요.', '청약홈에 공고가 올라온 단지만이에요(공고 전 분양 예정은 없음).'] },
      basis: [`청약홈 입주자모집공고(집예보 자료 ${upd}) — ${where}, 접수 시작 빠른 순`], asOf: [`청약홈 공고 ${upd} 갱신`],
      src: [{ t: '청약홈 입주자모집공고(한국부동산원)', url: 'https://www.applyhome.co.kr/' }],
      links: items.filter(x => x.url).slice(0, 2).map(x => ({ t: `${x.name} 공고 원문`, href: x.url, ext: 1 })).concat([{ t: '분양·청약 일정 모두 보기', href: 'bunyang/' }]),
      places: items.map(x => ({ k: 'cy', id: x.no, n: x.name, gu: x.gu, d: '' })),
      tbl: { cap: `${where} 청약 진행·예정 공고 — 접수 시작 빠른 순 ${items.length}곳(청약홈 ${upd} 갱신)`, sort_basis: '접수 시작 빠른 순', head: ['단지', '단계', '1순위 접수', '당첨자 발표', '주택형(전용)', '분양가(최고)'],
        rows: items.map(x => [`${x.gu} ${x.name}`, x.phase, x.first || x.receipt || '-', x.winners ? dot(d8(L.find(l => l.r.no === x.no).r.pw)) : '-', x.areas.length ? x.areas.map(a2 => Math.round(a2)).filter((v, i, s) => s.indexOf(v) === i).join('·') + '㎡' : '-',
          (() => { const r = L.find(l => l.r.no === x.no).r, p = (r.ty || []).map(t => +t[4]).filter(v => v > 0); return p.length ? won(Math.max(...p)) : '-'; })()]) } };
  }

  /** cy_nearby(a, J 공고, S 당첨 결과 문서(rows), today) — a: { no | name | region, area } */
  function nearby(a, J, S, today, ix, sidoOf) {
    const nrows = J && Array.isArray(J.rows) ? J.rows : [];
    const nm = nz(a.name), tgt = nrows.find(r => r && ((a.no && String(r.no) === String(a.no)) || (nm && (nz(r.n).indexOf(nm) >= 0 || nm.indexOf(nz(r.n)) >= 0))));
    const R = tgt ? { sido: tgt.sd, gu: tgt.g } : regionOf(a.region, nrows, ix);
    if (!R || !R.sido) return { ok: false, why: 'need', need: ['region'], ask: { t: R && R.amb ? `${R.gu}는 ${R.amb.map(short).join('·')}에 있어요. 어느 시·도의 ${R.gu}인가요?` : '어느 단지(또는 시·군·구) 주변의 지난 청약 결과를 볼까요?' } };
    const rows0 = S && Array.isArray(S.rows) ? S.rows : null;
    if (!rows0) return { ok: false, why: 'nodata', value: { head: `${short(R.sido)} 당첨 가점 자료를 불러오지 못했어요` } };
    const areas = tgt ? (tgt.ty || []).map(x => +x[1]).filter(x => x > 0) : (+a.area > 0 ? [+a.area] : []);
    const T = d8(today), from = String(+T.slice(0, 4) - 3) + T.slice(4, 8);
    const gu = String(R.gu || ''), guLast = gu.split(' ').pop(), guFirst = gu.split(' ')[0];
    const okArea = r => !areas.length || areas.some(x => Math.abs(+r[3] - x) <= 15);
    const base = rows0.filter(r => r && r[5] === 'h' && +r[6] > 0 && okArea(r) && (d8(r[11]) || String(r[2]) + '01') >= from && String(r[10] || '') !== String(tgt ? tgt.no : ''));
    const sameGu = gu ? base.filter(r => { const g = String(r[0] || ''); return g === gu || g === guLast || g.indexOf(guFirst) === 0 && guFirst.length >= 2 && /[시군]$/.test(guFirst); }) : [];
    const exact = sameGu.every(r => { const g = String(r[0] || ''); return g === gu || g === guLast; });
    let use = sameGu, scope = gu ? (exact ? `같은 시·군·구(${gu})` : `같은 시(${guFirst})`) : `${short(R.sido)} 전체`;   // '성남시 분당구'에 수정구 단지가 섞이면 '같은 시(성남시)'로(이름표와 내용이 다르던 것)
    const cxN = rs => new Set(rs.map(r => r[10] || r[1])).size;
    if (cxN(use) < 3) { use = base; scope = gu ? `같은 시·군·구(${gu}) 결과가 ${cxN(sameGu)}곳뿐이라 ${short(R.sido)} 전체` : `${short(R.sido)} 전체`; }
    if (!use.length) return { ok: true, value: { head: `${scope}에서 최근 3년 비슷한 면적(±15㎡)의 해당지역 가점제 당첨 결과가 없어요`, n: 0 }, basis: [`비교 기준: ${scope} · 최근 3년 · 전용 ±15㎡ · 해당지역 1순위 가점제`], src: [{ t: '청약홈 청약접수 경쟁률·당첨가점(한국부동산원)', url: 'https://www.applyhome.co.kr/' }] };
    const G = new Map();
    /* 단지·전용면적별로 따로(독립 검증 12/24: 단지의 모든 면적을 한 줄로 묶어 최저·최고·경쟁률이 서로 다른 주택형에서 나와 한 면적의 커트라인처럼 보이던 것) */
    use.forEach(r => { const k = (r[10] || r[1]) + '|' + Math.round(+r[3]); let g = G.get(k); if (!g) G.set(k, g = { gu: r[0], name: r[1], pb: d8(r[11]) || String(r[2]), ar: new Set(), lo: 99, hi: 0, av: [], rt: [] });
      g.ar.add(Math.round(+r[3])); g.lo = Math.min(g.lo, +r[6]); g.hi = Math.max(g.hi, +r[8] || +r[6]); if (+r[7] > 0) g.av.push(+r[7]); if (+r[9] > 0) g.rt.push(+r[9]); });
    /* 면적을 모르면(공고 대상·면적 없이 지역만) 단지마다 전용 84㎡에 가장 가까운 주택형 한 줄 — 단지를 더 많이 보이고 면적을 섞지 않음 */
    if (!areas.length) { const best = new Map(); for (const [k, g] of G) { const key = k.split('|')[0], a0 = [...g.ar][0], b = best.get(key); if (!b || Math.abs(a0 - 84) < Math.abs([...b[1].ar][0] - 84)) best.set(key, [k, g]); } for (const k of [...G.keys()]) if (![...best.values()].some(v => v[0] === k)) G.delete(k); }
    const cx = [...G.values()].map(g => ({ gu: g.gu, name: g.name, pb: g.pb, areas: [...g.ar].sort((x, y) => x - y), lo: g.lo, hi: g.hi, avg: g.av.length ? Math.round(g.av.reduce((x, y) => x + y, 0) / g.av.length * 10) / 10 : null, rate: g.rt.length ? Math.round(Math.max(...g.rt) * 10) / 10 : null }))
      .sort((x, y) => String(y.pb).localeCompare(String(x.pb)) || x.areas[0] - y.areas[0]).slice(0, 10);
    const los = cx.map(c => c.lo).sort((x, y) => x - y), mid = los.length ? los[Math.floor((los.length - 1) / 2)] : null;
    const basis = `비교 기준: ${scope} · 최근 3년(${ko(from)}~) · ${areas.length ? `전용 ${areas.map(Math.round).filter((v, i, s) => s.indexOf(v) === i).join('·')}㎡ ±15㎡` : '단지마다 전용 84㎡에 가장 가까운 주택형(면적을 말하지 않음)'} · 해당지역 1순위 가점제 당첨 결과(위치 좌표·민영/국민 구분은 결과 자료에 없어 쓰지 않음)`;
    return { ok: true, value: { head: `${tgt ? tgt.n + ' ' : ''}비교 주택형 ${cx.length}개(${new Set(cx.map(c => c.name)).size}개 단지, ${scope}) — 주택형별 최저 당첨 가점 ${los[0]}~${los[los.length - 1]}점, 가운데 ${mid}점(일반공급 해당지역 1순위 가점제)`, target: tgt ? { no: tgt.no, name: tgt.n } : null, scope, n: cx.length, items: cx,
        rows: cx.map(c => `${c.gu} ${c.name} (${ko(c.pb)} 모집공고) — 전용 ${c.areas.join('·')}㎡ · 당첨 가점 최저 ${c.lo}점${c.avg != null ? ` · 평균 ${c.avg}점` : ''} · 최고 ${c.hi}점${c.rate != null ? ` · 최고 경쟁률 ${c.rate}대 1` : ''}`),
        sort_basis: '최근 모집공고 순', notes: ['지난 결과라 이번 공고의 당첨선을 보장하지 않아요 — 분양가·입지·세대수·경쟁률에 따라 달라져요.', '특별공급·추첨제 당첨자는 가점과 관계없어 넣지 않았어요.'] },
      basis: [basis], asOf: [`청약홈 공개 당첨 결과(집예보 집계)`], src: [{ t: '청약홈 청약접수 경쟁률·당첨가점(한국부동산원)', url: 'https://www.applyhome.co.kr/' }],
      places: cx.map(c => ({ k: 'cy', past: 1, n: c.name, gu: c.gu, d: '' })),
      tbl: { cap: `${tgt ? tgt.n + ' ' : ''}주변 지난 청약 결과(일반공급 가점제 · 주택형별, 특별공급 제외) — 최근 모집공고 순 · ${basis.replace(/^비교 기준: /, '')}`, sort_basis: '최근 모집공고 순', head: ['단지', '모집공고일', '전용', '당첨 가점(최저·평균·최고)', '경쟁률'],
        rows: cx.map(c => [`${c.gu} ${c.name}`, dot(c.pb), `${c.areas.join('·')}㎡`, `${c.lo}·${c.avg != null ? c.avg : '-'}·${c.hi}점`, c.rate != null ? `${c.rate}:1` : '-']) } };
  }

  /* 시·도 → 행정 코드 앞 두 자리(건축HUB 신축 현장 g) */
  const SD_CODE = { 서울특별시: ['11'], 부산광역시: ['26'], 대구광역시: ['27'], 인천광역시: ['28'], 전남광주통합특별시: ['29', '46'], 대전광역시: ['30'], 울산광역시: ['31'], 세종특별자치시: ['36'], 경기도: ['41'], 강원특별자치도: ['42', '51'], 충청북도: ['43'], 충청남도: ['44'], 전북특별자치도: ['45', '52'], 경상북도: ['47'], 경상남도: ['48'], 제주특별자치도: ['50'] };
  /** 청약홈 밖 자료: LH 분양 공고(접수 전·중·발표 전) · 건축HUB 공동주택 허가·착공(분양 후보 — 확정 아님) */
  function extras(R, LH, NB, today) {
    const T = d8(today), out = { lh: [], cand: [] };
    if (!R || !R.sido) return out;
    (LH && Array.isArray(LH.rows) ? LH.rows : []).forEach(r => { if (!r || r.sd !== R.sido || !/(분양|신혼희망)/.test(String(r.kind || '')) || (R.gu && r.g && r.g !== R.gu && String(r.g).split(' ').indexOf(R.gu) < 0)) return;
      const e = d8((r.rc && r.rc[1]) || r.pw); if (e && e < T) return;
      out.lh.push({ name: r.n, gu: r.g || '', kind: r.kind, pb: ko(r.pb), receipt: span(r.rc), winners: ko(r.pw), hh: r.hh || null, url: r.u || '' }); });
    const pre = SD_CODE[R.sido] || [];
    (NB && Array.isArray(NB.rows) ? NB.rows : []).forEach(r => { if (!r || r.k !== 'gong' || !/^(permit|build)$/.test(r.st) || !(+r.u >= 100) || !pre.some(c => String(r.g || '').indexOf(c) === 0) || (R.gu && String(r.dn || '').indexOf(R.gu) < 0)) return;
      out.cand.push({ place: r.dn, stage: r.st === 'permit' ? '착공 전(허가)' : '공사 중', units: +r.u, permit: r.pm ? ko(r.pm) : '', start: r.rs ? ko(r.rs) : '' }); });
    out.cand.sort((x, y) => y.units - x.units); out.cand = out.cand.slice(0, 5); out.lh = out.lh.slice(0, 5);
    return out;
  }
  /** 자료 읽기 — E.loadAux('chungyak/notices')·('chungyak/index')·('chungyak/scores/sN')·('lh/notices')·('newbuild') */
  async function runNotices(a, E) {
    const load = p => Promise.resolve(E && E.loadAux ? E.loadAux(p) : null).catch(() => null);
    const [J, LH, NB, RT] = await Promise.all([load('chungyak/notices'), load('lh/notices'), load('newbuild'), load('chungyak/rates')]); if (!J) return { ok: false, why: 'nodata' };
    const ix = E.ix || (E.ixP ? await Promise.resolve(E.ixP()).catch(() => null) : null);
    let o = notices(a || {}, J, E.today || '', ix);
    /* 시·군·구에 진행·예정 공고가 없으면 같은 시·도의 실제 공고를 '대신 보는 것'으로 밝히고 보여 줌(대표 12/23 22:42 '성남 분당 어떤 청약?' — 분당구 0곳이라 예정 단지가 하나도 안 나옴). 지어내지 않음: 청약홈 공고 자료 그대로 */
    if (o.ok && o.value && o.value.n === 0 && a && a.region) {
      const R0 = regionOf(a.region, J.rows, ix);
      if (R0 && R0.gu && R0.sido) { const w = notices(Object.assign({}, a, { region: short(R0.sido) }), J, E.today || '', ix);
        if (w.ok && w.value && w.value.n > 0) { const head0 = o.value.head; o = w; o.value.head = `${head0} — 대신 같은 시·도(${short(R0.sido)}) ${w.value.head.replace(/^\S+\s*/, '')}`; o.value.fallback = `${short(R0.sido)} ${R0.gu}에는 진행·예정 공고가 없어 ${short(R0.sido)} 전체를 보여 줌`;
          if (o.tbl) o.tbl.cap = `${R0.gu}에는 없음 → ${o.tbl.cap}`; o.basis = [`${R0.gu}에는 진행·예정 공고가 없어 ${short(R0.sido)} 전체 공고를 보여 줌`].concat(o.basis || []); } }
    }
    if (o.ok && a && a.region) {
      const R = regionOf(a.region, J.rows, ix), x = extras(R, LH, NB, E.today || '');
      if (x.lh.length) { o.value.lh = x.lh; o.value.rows = (o.value.rows || []).concat(x.lh.map(l => `LH ${l.kind} ${l.gu ? l.gu + ' ' : ''}${l.name} — 접수 ${l.receipt || '-'}${l.winners ? ` · 발표 ${l.winners}` : ''}${l.hh ? ` · ${l.hh}세대` : ''}`)); if (LH.at) o.asOf = (o.asOf || []).concat([`LH 청약플러스 공고 ${LH.at}`]); o.src = (o.src || []).concat([{ t: 'LH 청약플러스', url: 'https://apply.lh.or.kr/' }]);
        /* LH 공고도 표에(1/2 전국 누르기: 경북은 청약홈 공고가 없고 LH 공고만 있어, 글로는 말하면서 표가 없던 것) */
        const dd = s => s || '-', lr = x.lh.map(l => [`${l.gu ? l.gu + ' ' : ''}${l.name}`, `LH ${l.kind}`, dd(l.receipt), dd(l.winners), '-', '-']), lp = x.lh.map(l => ({ k: 'cy', lh: 1, n: l.name, gu: l.gu, d: '' }));
        if (o.tbl && Array.isArray(o.tbl.rows)) { o.tbl.rows = o.tbl.rows.concat(lr); o.tbl.cap += ` · LH 공고 ${lr.length}곳`; o.places = (o.places || []).concat(lp); }
        else { o.tbl = { cap: `${short(R.sido)}${R.gu ? ' ' + R.gu : ''} LH 분양 공고 ${lr.length}곳(LH 청약플러스${LH.at ? ' ' + LH.at : ''})`, sort_basis: '공고 순', head: ['단지', '단계', '접수', '당첨자 발표', '주택형(전용)', '분양가(최고)'], rows: lr }; o.places = lp; }
        o.links = (o.links || []).concat(x.lh.filter(l => /^https:\/\/apply\.lh\.or\.kr\//.test(l.url)).slice(0, 2).map(l => ({ t: `${String(l.name).replace(/\s*공고$/, '')} 공고 원문`, href: l.url, ext: 1 }))); }
      if (x.cand.length) { o.value.candidates = x.cand; o.value.candidates_note = '분양 후보(확정 아님): 건축HUB 공동주택 허가·착공 기록이에요. 분양 여부·시기·분양가는 이 자료로 알 수 없어요 — 공고 전이라 청약 일정이 아니에요.';
        o.basis = (o.basis || []).concat([`분양 후보는 국토교통부 건축HUB 건축인허가(${NB.asof || ''}) 공동주택 100세대 이상 착공 전·공사 중 현장`]); }
    }
    /* 1순위 평균 경쟁률(공개 chungyak/rates.json — 청약 공고 목록 화면과 같은 함수 assets/cy-rate.js): 1순위 접수가 끝난 공고만 값이 있음 */
    const CR = root.JDJ_CYRATE || (typeof require === 'function' ? (() => { try { return require('./cy-rate.js'); } catch (e) { return null; } })() : null);
    if (o.ok && o.value && Array.isArray(o.value.items) && CR && RT) {
      let k = 0;
      o.value.items.forEach((x, i) => { const r = CR.rateOf(RT, x.no); if (!r) return; x.rate1 = CR.text(r); k++; if (Array.isArray(o.value.rows) && typeof o.value.rows[i] === 'string') o.value.rows[i] += ` · ${CR.short(r)}`; });
      if (k) { o.basis = (o.basis || []).concat([`1순위 평균 경쟁률: ${RT.how || '1순위 접수 건수 합 ÷ 일반공급 세대수'}(${CR.SRC.t}, 최근 ${RT.updated || ''} 갱신) — 1순위 접수가 끝난 ${k}곳`]); o.src = (o.src || []).concat([CR.SRC]); }
    }
    return o;
  }
  async function runNearby(a, E) {
    const load = p => Promise.resolve(E && E.loadAux ? E.loadAux(p) : null).catch(() => null);
    const [J, CI] = await Promise.all([load('chungyak/notices'), load('chungyak/index')]);
    const ix = E.ix || (E.ixP ? await Promise.resolve(E.ixP()).catch(() => null) : null);
    const nrows = J && Array.isArray(J.rows) ? J.rows : [];
    const nm = nz(a && a.name), tgt = nrows.find(r => r && ((a.no && String(r.no) === String(a.no)) || (nm && (nz(r.n).indexOf(nm) >= 0 || nm.indexOf(nz(r.n)) >= 0))));
    const R = tgt ? { sido: tgt.sd } : regionOf(a && a.region, nrows, ix);
    const list = CI && CI.scores && Array.isArray(CI.scores.sido) ? CI.scores.sido : [];
    const f = R && R.sido ? (list.find(s => s.n === R.sido) || {}).f : '';
    const S = f ? await load('chungyak/scores/' + f) : null;
    return nearby(a || {}, J, S, E.today || '', ix);
  }

  const API = { regionOf, phase, notices, nearby, extras, runNotices, runNearby, short };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.JDJ_CYNOTICE = API;
})(typeof window !== 'undefined' ? window : globalThis);
