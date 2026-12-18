// #132 Common daily bulletin only. Never call the legacy daily sender in parallel.
// db: D1-style prepare/bind/all/run/first, single primary. Install schema once.
// resolve(ids) returns a Map of current consent-checked subscriptions keyed by
// stable opaque delivery ID (deduplicated upstream); null = explicit revocation.
// No endpoints, keys or personal message bodies are persisted in this queue.
import { sha256hexBytes, checkDaily, dailyPayloadOf, kstDay, sendOne } from './morning.js';

export const schema = [
  'CREATE TABLE IF NOT EXISTS dy_run(day TEXT PRIMARY KEY,mid TEXT NOT NULL,sha TEXT NOT NULL,snapshot TEXT NOT NULL,expected INTEGER NOT NULL,sealed INTEGER NOT NULL DEFAULT 0)',
  "CREATE TABLE IF NOT EXISTS dy_job(day TEXT NOT NULL,target TEXT NOT NULL,state TEXT DEFAULT 'ready',due INTEGER DEFAULT 0,attempt INTEGER DEFAULT 0,token TEXT,PRIMARY KEY(day,target))",
  'CREATE INDEX IF NOT EXISTS dy_due ON dy_job(day,state,due,target)',
  'CREATE INDEX IF NOT EXISTS dy_token ON dy_job(day,token)'
];

function key(id) { return typeof id === 'string' && /^[a-z0-9_-]{8,96}$/i.test(id); }
// Supply ordered SHA-256 digests of the approved audience pages (JSON arrays).
// Hashes must come from the frozen audience upstream, not from the page being staged.
export async function dailyOutbox({db,dy,pages,expected,clock=Date.now}) {
  if (!Array.isArray(pages) || !pages.every(h=>typeof h==='string' && /^[a-f0-9]{64}$/.test(h)))
    throw Error('invalid_pages');
  const approved = new Set(pages);
  const snapshot = await sha256hexBytes(JSON.stringify(pages));
  const day = kstDay(clock());
  const doc = structuredClone(dy);
  const bad = await checkDaily(doc, day);
  if (bad || !key(snapshot) || !Number.isSafeInteger(expected) || expected < 0) throw Error(bad || 'invalid_manifest');
  const msg = JSON.stringify(dailyPayloadOf(doc));
  const q = (sql,...args) => db.prepare(sql).bind(...args);
  await q('INSERT INTO dy_run(day,mid,sha,snapshot,expected) VALUES(?,?,?,?,?) ON CONFLICT(day) DO NOTHING',
    day,doc.id,doc.sha256,snapshot,expected).run();
  const run = await q('SELECT * FROM dy_run WHERE day=?',day).first();
  if (!run || run.mid!==doc.id || run.sha!==doc.sha256 || run.snapshot!==snapshot || run.expected!==expected)
    throw Error('conflicting_manifest');

  async function stage(ids) {
    if (!Array.isArray(ids) || ids.length>500 || !ids.every(key)) throw Error('invalid_targets');
    const page=JSON.stringify(ids);
    if (!approved.has(await sha256hexBytes(page))) throw Error('wrong_audience');
    // Replaying an interrupted page is safe. A sealed snapshot cannot grow.
    await q(`INSERT INTO dy_job(day,target) SELECT ?,value FROM json_each(?)
      WHERE EXISTS(SELECT 1 FROM dy_run WHERE day=? AND sealed=0)
      ON CONFLICT(day,target) DO NOTHING`,day,page,day).run();
  }
  async function seal() {
    const row = await q(`UPDATE dy_run SET sealed=1 WHERE day=? AND expected=
      (SELECT count(*) FROM dy_job WHERE day=?) RETURNING sealed`,day,day).first();
    if (!row) throw Error('incomplete_snapshot');
  }
  async function report() {
    const groups = (await q('SELECT state,count(*) AS n FROM dy_job WHERE day=? GROUP BY state',day).all()).results;
    const counts = Object.fromEntries(groups.map(x=>[x.state,x.n]));
    const sealed = !!(await q('SELECT sealed FROM dy_run WHERE day=?',day).first()).sealed;
    return {expected,sealed,counts,unaccounted:expected-groups.reduce((n,x)=>n+x.n,0),
      allAccepted:sealed && expected>0 && counts.accepted===expected};
  }

  // A lost reply cannot prove non-delivery. Never automatically replay a
  // possibly accepted push. Resolve ambiguous attempts with independent evidence.
  async function tick({resolve,env,send=sendOne,limit=20}) {
    const now = clock();
    if (kstDay(now)!==day) throw Error('expired');
    if (!Number.isInteger(limit) || limit<1 || limit>100) throw Error('limit');
    const token = crypto.randomUUID();
    await q("UPDATE dy_job SET state='unknown' WHERE day=? AND state='sending' AND due<=?",day,now).run();
    const jobs = (await q(`UPDATE dy_job SET state='sending',token=?,due=?,attempt=attempt+1
      WHERE day=? AND target IN (SELECT target FROM dy_job WHERE day=? AND state='ready' AND due<=?
      AND EXISTS (SELECT 1 FROM dy_run WHERE day=? AND sealed=1) ORDER BY due,target LIMIT ?)
      RETURNING target,attempt`,token,now+300000,day,day,now,day,limit).all()).results;
    if (!jobs.length) return 0;
    async function one({target,attempt},current) {
      const retry = () => attempt>=5 ? 'exhausted' : 'ready';
      const t = current instanceof Map ? current.get(target) : undefined;
      let state;
      if (t===null) state='revoked';
      else if (!t) state=retry();
      else if (t.id!==target || t.owner!==false || t.consent!==true) state='blocked';
      else if (kstDay(clock())!==day || clock()>=now+300000) state='expired';
      else {
        try {
          const r=await send(t,msg,env,clock());
          if (r.ok) state='accepted';
          else if (r.gone) state='gone';
          else if (r.code===429) state=retry();
          else if (r.code==='host' || (r.code>=400 && r.code<500 && r.code!==408)) state='blocked';
          else state='unknown';
        } catch { state='unknown'; }
      }
      const due=state==='ready' ? clock()+60000*2**(attempt-1) : 0;
      const row=await q(`UPDATE dy_job SET state=?,due=?,token=NULL
        WHERE day=? AND target=? AND token=? AND state='sending' RETURNING state`,state,due,day,target,token).first();
      if (!row) throw Error('unconfirmed_write');
    }
    const failures=[];
    for (let i=0;i<jobs.length;i+=5) {
      const group=jobs.slice(i,i+5);
      let current;
      try { current=await resolve(group.map(j=>j.target)); } catch { current=null; }
      const results=await Promise.allSettled(group.map(j=>one(j,current)));
      failures.push(...results.filter(r=>r.status==='rejected'));
    }
    if (failures.length) throw Error('unconfirmed_write');
    return jobs.length;
  }
  return {stage,seal,tick,report};
}
