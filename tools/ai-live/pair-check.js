'use strict';
// #458. Save the two texts even if the judge abstains. A rejected vote is
// never converted to a vote for the other model. State belongs to one dialog.
const compact = s => String(s || '').normalize('NFC').replace(/[\s*]/g, '');
const regions = '서울 부산 대구 인천 광주 대전 울산 세종 경기 강원 충북 충남 전북 전남 경북 경남 제주'.split(' ');
const full = '서울특별시 부산광역시 대구광역시 인천광역시 광주광역시 대전광역시 울산광역시 세종특별자치시 경기도 강원특별자치도 충청북도 충청남도 전북특별자치도 전라남도 경상북도 경상남도 제주특별자치도'.split(' ');

// J450 has 17 province-wide searches for homes, never city-only or apartment-only.
const aliases = { '세종':['세종시'], '강원':['강원도'], '전북':['전라북도'], '제주':['제주도'] };
function unpack(r) {
  if (typeof r !== 'string') return r;
  try { return JSON.parse(r); } catch (_) { return null; }
}
// Keep original model arguments for diagnosis. Accept a corrected scope only
// with the executed query, complete per-type counts and district evidence.
function mixedIssue(scope, r, names, cap, answer) {
  const typeNames = {apt:/아파트/,villa:/빌라|연립|다세대/,offi:/오피스텔/,house:/단독|다가구/};
  const expected = {광주:'12210,12240,12270,12300,12330',제주:'50110,50130'}[names[0]];
  const head = String(r.value?.head||'').trim();
  if (!names.includes(scope.region) || !head.startsWith(scope.region+' 전세 ') ||
      !Number.isInteger(scope.districts) || scope.districts<=0 ||
      (expected && (scope.checkedCodes!==expected || scope.districts!==expected.split(',').length)))
    return '실제 조회 지역 범위 확인 필요';
  if (scope.max!==cap) return '실제 전세 상한 불일치';
  if (scope.complete!==true || !Object.keys(typeNames).every(k=>scope.missing?.[k]===0 &&
      Number.isInteger(scope.counts?.[k]) && scope.counts[k]>=0)) return '주택 유형별 자료 누락 또는 일부 조회';
  const {apt,villa,offi}=scope.counts;
  if (r.value.total!==apt+villa+offi || r.ok!==(r.value.total>0)) return '개별 후보와 동별 통계 합계 확인 필요';
  if ((names[0]==='광주' && /경기(?:도)?\s*광주/.test(answer)) ||
      (names[0]==='제주' && /제주시\s*(?:안|내|만|기준)/.test(answer))) return '최종 답변의 지역 범위 확인 필요';
  // A promise to look up villas later is not evidence of a comparison.
  const supported = new Set();
  const parts = String(answer||'').replace(/(\d),(?=\d{3})/g,'$1').split(/(?=아파트|빌라|연립|다세대|오피스텔|단독|다가구)|[\n。!?]/);
  for (const part of parts) {
    for (const k of ['apt','villa','offi']) {
      if (!typeNames[k].test(part)) continue;
      const count = /(?:^|[^\d])([\d]+)\s*(?:곳|개\s*(?:단지|건물))/.exec(part);
      if (count && +count[1]!==scope.counts[k]) return '최종 답변의 유형별 후보 수 확인 필요';
      if (count || (scope.counts[k]>0 && /\d\s*(?:억|만\s*원|㎡)/.test(part))) supported.add(k);
    }
  }
  if (supported.size<2) return '최종 답변의 주택 유형 비교 확인 필요';
  return '';
}
function rentIssue(x, res, answer) {
  if (!/^J450-/.test(x.sid)) return '';
  const [, district, start] = x.sid.split('-');
  const j = Number(district) - 1, region = regions[j];
  const cap = 10000 * (x.i ? [1,3,5,1][x.i] : Number(start));
  const calls = (res || []).filter(z => z.tool === 'budget_search');
  if (!calls.length) return '전세 후보 조회 근거 없음';
  const types = new Set();
  for (const z of calls) {
    const a = z.args || {}, r = unpack(z.r);
    const names = [region, full[j], ...(aliases[region] || [])], scope=r?.value?.rentScope;
    if (!region || (!names.includes(a.region) && !(scope && (
      (region==='광주' && /^(?:경기(?:도)?\s*)?광주시$/.test(a.region)) ||
      (region==='제주' && /^(?:제주(?:도|특별자치도)?\s*)?제주시$/.test(a.region))
    )))) return '조회 지역 확인 필요';
    const head = String(r && r.value && r.value.head || '').trim();
    if ((region === '광주' && /^(경기(도)?\s*)?광주시(?:\s|$)/.test(head)) ||
        (region === '제주' && /^(제주(도|특별자치도)?\s*)?(제주시|서귀포시)(?:\s|$)/.test(head))) return '지역 전체와 실제 조회 범위 불일치';
    if (a.deal !== 'jeonse' || +a.rent_max > 0) return '전세 조건 불일치';
    const caps = [a.max,a.deposit_max].filter(v => v != null && v !== '');
    if (!cap || !caps.length || caps.some(v => +v !== cap)) return '보증금 상한 불일치';
    if (!r || (r.ok !== true && !(r.ok === false && r.why === 'nomatch'))) return '전세 자료 확인 실패';
    if (scope) {
      const issue=mixedIssue(scope,r,names,cap,answer);
      if (issue) return issue;
      Object.keys(scope.counts).forEach(k=>types.add(k));
    } else if (['apt','villa','offi','house'].includes(a.kind || 'apt')) types.add(a.kind || 'apt');
  }
  // A broad search confined to one housing class needs human review. This is
  // neither a loss against the other answer nor proof that the price is wrong.
  return types.size < 2 ? '주택 유형별 비교 확인 필요' : '';
}

// Only use a displayed list. Discard ambiguous labels and unparsed bullets
// instead of changing the indices by silently skipping a candidate.
function candidates(text) {
  const names = [];
  for (const line of String(text || '').split('\n')) {
    const m = /^\s*(?:[-•*]|(\d+)[.)])\s+(.+)/.exec(line.replace(/\*\*/g,''));
    if (!m) continue;
    if (m[1] && Number(m[1]) !== names.length + 1) return [];
    const parts = m[2].split(/\s+[·—–]\s+|\s*:\s*(?=전용|보증금|전세|월세)/);
    if (parts.length < 2 || !/전용|㎡|보증금|전세|월세/.test(m[2])) return [];
    const label = parts[0].trim();
    if (label.length < 2 || label.length > 50 || /^(면적|가격|월세|전세|보증금|전세금|위치|주차|관리비)$/.test(label)) return [];
    names.push(label);
  }
  return names.length >= 2 && new Set(names.map(compact)).size === names.length ? names : [];
}

function orderIssue(q, history, text) {
  const ranks = new Set();
  for (const m of String(q).matchAll(/(?:첫|두|세|네|다섯)\s*번[째재]|(?<!\d)([1-9])\s*번(?:째)?/g)) {
    ranks.add(m[1] ? Number(m[1]) : ['첫','두','세','네','다'].indexOf(m[0][0])+1);
  }
  if (ranks.size < 2) return '';
  const prev = [...history].reverse().find(h => h.r === 'b' && !h.k);
  const labels = candidates(prev && prev.t);
  if (Math.max(...ranks) > labels.length) return '직전 후보 순번 확인 필요';
  const found = new Set();
  const answer = compact(text);
  labels.forEach((s, j) => {
    const key = /[동리면읍]$/.test(s) ? s.split(/\s+/).pop() : s;
    if (labels.some((v,i) => i !== j && compact(v).includes(compact(key)))) return;
    if (answer.includes(compact(key))) found.add(j+1);
  });
  for (const m of String(text || '').matchAll(/(첫|두|세|네|다섯)\s*번째|(?<!\d)([1-9])\s*번(?:째)?/g)) {
    const i = m[2] ? Number(m[2]) : ['첫','두','세','네','다섯'].indexOf(m[1])+1;
    const tail = compact(text.slice(m.index+m[0].length)).replace(/^(은|는|이|가)?[(（:：]?/,'');
    if (labels.some((s,j) => j+1!==i && tail.startsWith(compact(s)))) return '답변의 순번과 후보명이 다름';
  }
  if ([...found].some(i => !ranks.has(i))) return '요청 외 후보 등장, 비교 대상 재검토';
  if ([...ranks].some(i => !found.has(i))) return '요청 순번의 후보명 확인 불가';
  return '';
}

function dialog() {
  const ours = [], other = [];
  let gap = false;
  return {
    ours, other,
    record(x, ans, vote, fails) {
      const raw = vote || {}, text = String(ans.text || ''), base = String(raw.base || '');
      const live = !!ans.live && !!text.trim(), paired = live && !!base.trim();
      const reason = raw.incomplete && base.trim() ? '일반 AI 답변 미완성' : !live ? '집예보 실제 답변 누락' : !base.trim() ? '일반 AI 답변 누락' :
        gap ? '앞 대화 답변 누락' : rentIssue(x, ans.res, text) ||
        orderIssue(x.t, ours, text) || orderIssue(x.t, other, base) ||
        (!['A','B','tie'].includes(raw.win) ? '비교 판정 누락' : '') ||
        (fails.length && raw.win !== 'B' ? '기본 검사 실패와 비교 판정 충돌' : '');
      gap = gap || !paired || !!raw.incomplete;
      const user = {r:'u', t:x.t};
      ours.push(user, {r:'b', t:text});
      other.push(user, {r:'b', t:base});
      if (reason) fails.push('채점: ' + reason);
      if (!reason && raw.win === 'B') fails.push('채점: 일반 AI보다 못함' +
        (raw.miss && raw.miss.length ? ' — 빠진 것: ' + raw.miss.join(' / ') : ''));
      return {w:reason ? null : raw.win, raw:raw.win || null, review:reason || undefined,
        text:base, q:x.t, why:raw.why || '', miss:raw.miss, plus:raw.plus, paired};
    }
  };
}

function totals(rows, planned) {
  const scores = {A:0,B:0,tie:0};
  let paired = 0;
  for (const r of rows) {
    if (r.base && r.base.paired) {
      paired++;
      if (Object.hasOwn(scores,r.base.w)) scores[r.base.w]++;
    }
  }
  const n = scores.A + scores.B + scores.tie;
  return {planned, paired, n, ours:scores.A, base:scores.B, tie:scores.tie,
    review:paired-n, missing:rows.length-paired, notRun:Math.max(0,planned-rows.length)};
}
module.exports = { dialog, totals, orderIssue, rentIssue, mixedIssue };
