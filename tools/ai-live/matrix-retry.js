'use strict';
// 실제 시험의 사용자 발화만 재생한다. 답변은 매번 새로 생성하고 검증한다.
// 보관된 생성 조건으로 원문이 복원되지 않으면 대체 질문을 통과로 기록하지 않는다.
const crypto = require('crypto');
const MX = require('./matrix');
const initial = require('./matrix-initial.json');
const digest = c => crypto.createHash('sha256').update(JSON.stringify(c.map(x => x.t))).digest('hex');

function restore(item) {
  const {c} = item, [seed, index] = c.seed.split('#');
  const ts = MX.buildConv(c, seed, +index);
  const turns = ts.map((x,i) => ({
    ...x, i, sid: 'RE-' + item.run + '-' + item.sid, mxc: c, checks: [], tools: [],
    first: i === 0, log: i ? null : [], n: ts.length,
    expect: [c.label, x.mx.type, c.ax.deal, c.ax.price, c.ax.intent, x.fu].join(' · ')
  }));
  const d = digest(turns);
  if (ts.length !== item.n || !(d === item.digest || masked(item.digest, d))) throw Error('재생 원문 불일치 ' + item.sid);
  if (d !== item.digest) item.digest = d;   // 1/2: 기록부 저장 때 개인정보 가림이 지문 속 19자리 숫자를 '○'로 바꾼 것 — 같은 대화임이 확인되면 지문을 되살림
  return turns;
}
/* 가려진 지문('○' = 19자리 숫자) 이 실제 지문과 같은 자리·같은 글자인지(1/1 run 53084413742 MX012 — 64자가 46자로 줄어 시험 전체가 멈춤) */
function masked(saved, real) {
  const s = String(saved || '');
  if (!s.includes('○') || !/^[0-9a-f○]+$/.test(s)) return false;
  return new RegExp('^' + s.split('○').join('\\d{19}') + '$').test(real);
}

function plan(n, seed, ledger) {
  const prior = ledger.recheck || { pending: initial, review: [] };
  const pending = prior.pending.slice(), review = prior.review.slice();
  const limit = Math.ceil(n * 0.8);
  /* 1/2: 한 건이 복원되지 않아도 시험 전체를 멈추지 않음 — 그 건은 broken 으로 따로 남기고(통과로 치지 않음) 나머지는 그대로 */
  const selected = [], tests = [], broken = [];
  /* 전에 뺀 broken 중 지금 복원되는 건(도구를 고친 뒤 등)은 재시험 맨 앞으로 되돌림 — 그 전에는 해결·통과로 세지 않음(ChatGPT 1/2) */
  for (const b of prior.broken || []) {
    const { broken: why, ...it } = b;
    try { restore(it); pending.unshift(it); } catch (e) { broken.push(b); }
  }
  let taken = 0;
  for (const it of pending) {
    if (selected.length === limit) break;
    taken++;
    try { tests.push(restore(it)); selected.push(it); }
    catch (e) { if (!/^재생 원문 불일치/.test(e.message)) throw e; broken.push({ ...it, broken: e.message }); }
  }
  const seen = new Set([...pending,...review].map(x => x.digest));
  for (const c of MX.makeConvs(n,seed,ledger)) {
    if (tests.length === n) break;
    if (!seen.has(digest(c))) { tests.push(c); seen.add(digest(c)); }
  }
  return {pending,review,selected,tests,broken,taken};
}

function settle(plan, rows, run, web) {
  const groups = new Map();
  for (const r of rows) {
    if (!groups.has(r.sid)) groups.set(r.sid, []);
    groups.get(r.sid).push(r);
  }
  const pending = plan.pending.slice(plan.taken == null ? plan.selected.length : plan.taken), review = plan.review.slice(), broken = (plan.broken || []).slice();
  const failed = [], held = [], interrupted = [];
  const stat = { replay:0, fresh:0, replayCandidate:0, freshCandidate:0, incomplete:0, missingJudge:0, missingBase:0 };
  plan.tests.forEach((c,i) => {
    const repeat = i < plan.selected.length;
    const item = plan.selected[i] || {run:String(run).replace(/[^0-9]/g,''),sid:c[0].sid,c:c[0].mxc,digest:digest(c),n:c.length};
    const a = groups.get(c[0].sid) || [];
    const complete = a.length === c.length && a.every((r,k)=>r.i===k && r.q===c[k].t);
    if (!complete) {
      stat.incomplete++;
      interrupted.push(item);
      for(const r of a) { r.ok=false; if (!r.fails.includes('조합: 대화 미완료')) r.fails.push('조합: 대화 미완료'); }
      return;
    }
    stat[repeat?'replay':'fresh']++;
    const next = {...item, tries:(item.tries||0)+1, lastRun:run};
    stat.missingJudge += a.filter(r=>!r.judge).length;
    stat.missingBase += a.filter(r=>!r.base).length;
    if (a.some(r=>!r.ok || !r.live || !String(r.text||'').trim() || r.base?.w==='B')) {
      failed.push({...next,failed:true}); return;
    }
    // 일반 비교만 통과해도 의미 채점과 답변 전체를 확인할 때까지 보류.
    if (!web || a.some(r=> !['A','tie'].includes(r.base?.w) || !r.judge ||
      ['i','c','n','e'].some(k=>r.judge[k]!==2) || r.judge.w || r.judge.p || r.judge.m)) {
      held.push(next); return;
    }
    stat[repeat?'replayCandidate':'freshCandidate']++;
    review.push(next); // 독립 검토 전에는 해결로 닫지 않음
  });
  return {pending:[...interrupted,...pending,...failed,...held], review, broken, stat};
}

function note(q) {
  const s=q.stat;
  return '동일 대화 재시험 '+s.replay+'건(검토 후보 '+s.replayCandidate+') · 신규 '+s.fresh+'건(검토 후보 '+s.freshCandidate+') · 미완료 '+s.incomplete+'건 · 재시험 대기 '+q.pending.length+'건 · 독립 검토 대기 '+q.review.length+'건'+(q.broken&&q.broken.length?' · 복원 안 돼 뺀 대화 '+q.broken.length+'건(통과 아님)':'')+' · 완료 대화 중 의미 채점 누락 '+s.missingJudge+'턴, 일반 비교 누락 '+s.missingBase+'턴. 최종 해결 판정은 별도.';
}
module.exports={plan,settle,note,restore,digest,masked};
