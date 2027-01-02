'use strict';
// GitHub Actions only. Both agents register a dedicated [배포차단] issue in calc.
// A closed ticket alone cannot unblock production. No code from ticket text runs.
const {execFileSync}=require('node:child_process');
const marker=/^\s*\[배포차단\]/;
async function check({list,proof,files}) {
  const tickets=await list('/issues?state=all&sort=created&direction=asc');
  if(!tickets.some(x=>x.number===341&&!x.pull_request)) throw Error('missing blocker registry #341');
  const blockers=tickets.filter(t=>!t.pull_request && (t.number===341||marker.test(t.title)||t.labels?.some(l=>l.name==='deploy-blocker')));
  for(const t of blockers) {
    const n=t.number;
    if(!Number.isSafeInteger(n)||n<1||t.state!=='closed'||!Date.parse(t.closed_at)) throw Error('open blocker #'+n);
    const notes=await list('/issues/'+n+'/comments?sort=created&direction=asc');
    const record=notes.filter(c=>['OWNER','MEMBER','COLLABORATOR'].includes(c.author_association)&&
      /^\/retest-pass [0-9a-f]{40}$/.test(c.body.trim()) && Date.parse(c.created_at)>=Date.parse(t.created_at) &&
      Date.parse(c.updated_at)<=Date.parse(t.closed_at)).at(-1);
    if(!record) throw Error('no verified retest #'+n);
    const sha=record.body.trim().split(' ')[1];
    const file='tools/critical-'+n+'-test.js';
    if(!files(file,sha,t.created_at)||!await proof(sha,t.created_at,record.created_at)) throw Error('invalid proof #'+n);
  }
  return blockers.length;
}
async function main() {
  const {GH_TOKEN,GITHUB_REPOSITORY:repo,GITHUB_SHA:head}=process.env;
  if(!GH_TOKEN||!repo||!head) throw Error('missing release context');
  async function get(path) {
    const r=await fetch('https://api.github.com/repos/'+repo+path,{headers:{Authorization:'Bearer '+GH_TOKEN,
      Accept:'application/vnd.github+json'},redirect:'error',signal:AbortSignal.timeout(15000)});
    if(!r.ok) throw Error('blocker API '+r.status);
    return r.json();
  }
  async function list(path) {
    const rows=[];
    for(let i=1;i<=100;i++){
      const a=await get(path+'&per_page=100&page='+i);
      if(!Array.isArray(a))throw Error('invalid page');
      rows.push(...a);
      if(a.length<100)return rows;
    }
    throw Error('incomplete blocker list');
  }
  const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
  function files(file,sha,created){
    git('merge-base','--is-ancestor',sha,head);
    const test=git('show',sha+':'+file);
    return !!test && test===git('show',head+':'+file) &&
      Number(git('show','-s','--format=%ct',sha))*1000>=Date.parse(created);
  }
  async function proof(sha,opened,signed){
    const data=await get('/actions/workflows/pr-test.yml/runs?head_sha='+sha+'&per_page=100');
    return data.workflow_runs.some(r=>r.head_sha===sha && r.event==='pull_request' && r.conclusion==='success' &&
      r.head_repository?.full_name===repo && Date.parse(r.created_at)>=Date.parse(opened) && Date.parse(r.updated_at)<=Date.parse(signed));
  }
  const n=await check({list,proof,files});
  console.log('release gate: '+n+' resolved, no unresolved blockers');
}
module.exports={check};
if(require.main===module)main().catch(e=>{console.error('::error::배포 차단 '+e.message);process.exitCode=1});
