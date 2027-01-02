/* 시험용: 조건이 맞지 않아 돌려준 호출(cond_src·cond_miss·cond_dir·region_miss)을 안내대로 고쳐 다시 부르는 가짜 AI. 안내에 적힌 것만 함 —
   fields 는 빼고 set 은 넣음(null 이면 뺌). 그 밖은 시험이 준 대본(post) 그대로. post: obey(원래 post) */
'use strict';
module.exports = post => { const calls = new Map(), done = new Set(); let n = 0;
  const keep = r => { (r && r.calls || []).forEach(c => { let a = c.args; if (!a) { try { a = JSON.parse(c.arguments || '{}'); } catch (e) { a = {}; } } calls.set(c.call_id, { name: c.name, args: a }); done.delete(c.call_id); }); return r; };
  return async b => { const again = []; (b && b.items || []).forEach(i => { if (!i || i.type !== 'function_call_output' || done.has(i.call_id)) return; done.add(i.call_id); let o = null; try { o = JSON.parse(i.output); } catch (e) { o = null; }
      const c = calls.get(i.call_id), v = (o && o.value) || {}; if (!c || !o || !/^(cond_src|cond_miss|cond_dir|region_miss)$/.test(String(o.why || ''))) return; const a = Object.assign({}, c.args); (v.fields || []).forEach(k => { delete a[k]; }); Object.entries(v.set || {}).forEach(([k, x]) => { if (x == null) delete a[k]; else a[k] = x; });
      if (JSON.stringify(a) !== JSON.stringify(c.args)) again.push({ call_id: 'obey' + (++n), name: c.name, arguments: JSON.stringify(a) }); });
    if (again.length) return keep({ ok: true, live: true, tier: 'luna', model: 'x', won: 0, step: 'tool', items: [{ role: 'user', content: 'u' }], calls: again });
    return keep(await post(b)); }; };
/** 이 시험의 상담 연결(llm-gateway)에 모두 씌움 */
module.exports.wire = LLM => { const c0 = LLM.create; LLM.create = o => c0(o && typeof o.post === 'function' ? Object.assign({}, o, { post: module.exports(o.post) }) : o); return LLM; };
