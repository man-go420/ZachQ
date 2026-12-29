'use strict'
const assert=require('node:assert/strict')
const {github}=require('./team.cjs')
const sha='a'.repeat(40),baseRefOid='d'.repeat(40),merged='e'.repeat(40)
const ok=['ubuntu-latest','windows-latest'].map((os,i)=>({name:'test ('+os+')',workflowName:'Office tests',status:'COMPLETED',conclusion:'SUCCESS',detailsUrl:'https://github.com/man-go420/ZachQ/actions/runs/123/job/'+(10+i)}))
const base={number:4,title:'Work',state:'OPEN',isDraft:false,isCrossRepository:false,baseRefName:'main',baseRefOid,headRefName:'ai/gemini/1',headRefOid:sha,mergeable:'MERGEABLE',statusCheckRollup:ok,reviews:[],comments:[],author:{login:'man-go420'}}
function fake(item,{fail=false,merges=true,files=null,tree=null,run={},parent=sha,after={}}={}){
 const calls=[],state={...item}
 const exec=async(bin,args)=>{
  assert.equal(bin,'gh')
  if(args[0]==='api'){
   calls.push(args);assert.equal(args.length,2)
   if(['123','1000'].some(id=>args[1]==='repos/man-go420/ZachQ/actions/runs/'+id))return {stdout:JSON.stringify({path:'.github/workflows/office.yml',head_sha:sha,event:'pull_request',conclusion:'success',...run})}
   if(args[1]==='repos/man-go420/ZachQ/git/commits/'+merged)return {stdout:JSON.stringify({parents:[{sha:baseRefOid},{sha:parent}]})}
   if(!files)throw Error('offline')
   if(args[1]==='repos/man-go420/ZachQ/git/trees/'+sha+'?recursive=1')return {stdout:JSON.stringify(tree||{tree:files.map(x=>({path:x.filename,mode:'100644'}))})}
   assert.equal(args[1],'repos/man-go420/ZachQ/compare/'+baseRefOid+'...'+sha+'?per_page=1')
   return {stdout:JSON.stringify({files})}
  }
  assert.equal(args[0],'pr');assert.equal(args.at(-1),'man-go420/ZachQ')
  calls.push(args)
  if(args[1]==='merge'){if(merges)Object.assign(state,{state:'MERGED',mergeCommit:{oid:merged},...after});if(fail)throw Error('timeout')}
  return {stdout:args[1]==='list'?JSON.stringify([state]):args[1]==='view'?JSON.stringify(state):''}
 }
 return {exec,calls,did:op=>calls.some(a=>a[1]===op)}
}
const merge=(f,commit=sha)=>github({action:'merge',number:4,sha:commit},f.exec)
async function check(){
 const good=fake(base)
 assert.deepEqual(await merge(good),{done:true})
 const args=good.calls.find(a=>a[1]==='merge')
 assert.equal(args[args.indexOf('--match-head-commit')+1],sha)
 assert(!args.includes('--admin')&&!args.includes('--auto'))
 const refused={
  draft:{isDraft:true},closed:{state:'CLOSED'},base:{baseRefName:'other'},fork:{isCrossRepository:true},
  conflict:{mergeable:'CONFLICTING'},unknown:{mergeable:'UNKNOWN'},untested:{statusCheckRollup:[]},
  failed:{statusCheckRollup:[...ok,{status:'COMPLETED',conclusion:'FAILURE'}]},
  cancelled:{statusCheckRollup:[{status:'COMPLETED',conclusion:'CANCELLED'}]},
  running:{statusCheckRollup:[...ok,{status:'IN_PROGRESS',conclusion:''}]},
  skipped:{statusCheckRollup:[{status:'COMPLETED',conclusion:'SKIPPED'}]},
  status:{statusCheckRollup:[{state:'ERROR'}]},moved:{headRefOid:'b'.repeat(40)}
 }
 for(const [name,change] of Object.entries(refused)){
  const f=fake({...base,...change}),r=await merge(f)
  assert(!r.done&&r.reason,name);assert(!f.did('merge'),name)
 }
 for(const bad of ['--admin','abc',null,{}]){const f=fake(base);await assert.rejects(merge(f,bad));assert.equal(f.calls.length,0)}
 assert.deepEqual(await merge(fake(base,{fail:true})),{done:true})
 assert.equal((await merge(fake(base,{fail:true,merges:false}))).done,false)
 for(const options of [{after:{headRefOid:merged}},{parent:merged},{after:{mergeCommit:null}},{after:{baseRefName:'other'}}]){
  assert.equal((await merge(fake(base,{fail:true,...options}))).done,false)
 }
 for(const run of [{path:'.github/workflows/other.yml'},{head_sha:merged},{event:'push'},{conclusion:'skipped'}]){
  const f=fake(base,{run});assert(!(await merge(f)).done&&!f.did('merge'))
 }
 for(const job of ok)for(const change of [null,{conclusion:'SKIPPED'},{conclusion:'NEUTRAL'},{workflowName:'Other'},{detailsUrl:job.detailsUrl.replace('123','456')}]){
  const statusCheckRollup=[...ok.filter(x=>x!==job),{state:'SUCCESS'},...(change?[{...job,...change}]:[])]
  const f=fake({...base,statusCheckRollup})
  assert((await github({action:'pulls'},f.exec)).pulls[0].blocked)
  assert(!(await merge(f)).done&&!f.did('merge'))
 }

 // A reopened pull can show two runs for one commit in any order.
 const newer=ok.map(job=>({...job,detailsUrl:job.detailsUrl.replace('123','1000')}))
 const reopened=fake({...base,statusCheckRollup:[newer[0],...ok,newer[1]]})
 assert.equal((await github({action:'pulls'},reopened.exec)).pulls[0].blocked,'')
 assert.deepEqual(await merge(reopened),{done:true})
 assert.equal(reopened.calls.filter(a=>a[1].endsWith('/runs/1000')).length,2)
 for(const change of [{conclusion:'FAILURE'},{conclusion:'SKIPPED'},{status:'IN_PROGRESS',conclusion:''}]){
  const f=fake({...base,statusCheckRollup:[...ok,newer[0],{...newer[1],...change}]})
  assert(!(await merge(f)).done&&!f.did('merge'))
 }

 // Send back only posts a comment, for the version Zach saw, and only when there is something to fix.
 const back=(f,more)=>github({action:'back',number:4,sha,fix:'conflict',...more},f.exec),said=f=>f.calls.find(a=>a[1]==='comment')?.find(a=>a.startsWith('--body='))
 const clash=fake({...base,mergeable:'CONFLICTING'})
 assert.deepEqual(await back(clash,{body:'Keep the --cats'}),{done:true})
 assert(said(clash).startsWith('--body=Sent back by Zach')&&said(clash).includes('latest main')&&said(clash).includes('Keep the --cats'))
 assert(!clash.did('merge')&&!clash.did('ready'))
 const red=fake({...base,statusCheckRollup:[{status:'COMPLETED',conclusion:'FAILURE'}]})
 assert(!(await back(red)).done&&!red.did('comment'));assert.deepEqual(await back(red,{fix:'tests'}),{done:true});assert(said(red).includes('tests fail'))
 for(const change of [{},{state:'MERGED',mergeable:'CONFLICTING'},{mergeable:'CONFLICTING',headRefOid:'b'.repeat(40)}]){
  const f=fake({...base,...change}),r=await back(f);assert(!r.done&&r.reason);assert(!f.did('comment'))
 }
 const listed=async p=>(await github({action:'pulls'},fake({...base,mergeable:'CONFLICTING',...p}).exec)).pulls[0]
 const mark=said(clash).slice(7),from=login=>[{author:{login},body:mark,createdAt:'2026-01-01'}]
 let seenBack=await listed({headRefName:'claude/project-thread-abc',comments:from('man-go420')})
 assert.equal(seenBack.fix,'conflict');assert(seenBack.sentBack);assert.equal(seenBack.listener,'thread')
 seenBack=await listed({headRefOid:'c'.repeat(40),comments:from('man-go420')});assert(!seenBack.sentBack);assert.equal(seenBack.listener,'nobody')
 assert(!(await listed({comments:from('someone')})).sentBack)
 assert.equal((await listed({mergeable:'MERGEABLE'})).fix,'')

 const draft=fake({...base,isDraft:true})
 assert.deepEqual(await github({action:'ready',number:4,sha},draft.exec),{done:true});assert(draft.did('ready')&&!draft.did('merge'))
 const body='--web $(echo test)'
 const note=fake(base);await github({action:'pull-comment',number:4,body},note.exec)
 assert(note.calls[0].includes('--body='+body))

 const {pulls:[item]}=await github({action:'pulls'},fake({...base,
  reviews:[{author:{login:'man-go420'},body:'**Changes requested, for Gemini**\r\n\r\n:) Claude\r\n',submittedAt:'2026-01-02',commit:{oid:'c'.repeat(40)}}],
  comments:[{author:{login:'man-go420'},body:'Fixed\n\n:] Codex',createdAt:'2026-01-03'},{author:{login:'man-go420'},body:'Early',createdAt:'2026-01-01'}]}).exec)
 assert.deepEqual(item.notes.map(x=>[x.from,x.stale]),[['man-go420',false],['Claude',true],['Codex',false]])
 assert(!item.changesRequested);assert.equal(item.agent,'gemini');assert.equal(item.checks,'passed');assert.equal(item.blocked,'')
 assert.equal(item.sha,sha);assert.equal(item.baseSha,baseRefOid)
 const comment=(body,createdAt,author=base.author)=>({author,body:body+'\n\n:) Claude',createdAt})
 const request=comment('**Changes requested**','2026-01-02'),approved=comment('Approved','2026-01-04')
 const footer='\n\n\n---\n_Generated by [Claude Code](https://claude.ai/code)_\n'
 const generated={...request,body:(request.body+footer).replaceAll('\n','\r\n')}
 const warned=await listed({comments:[generated]})
 assert(warned.changesRequested);assert.equal(warned.notes[0].from,'Claude')
 assert(!(await listed({comments:[generated,{...approved,body:approved.body+footer}]})).changesRequested)
 for(const body of [request.body+'\nMore text',request.body+'\nMore text'+footer,request.body+footer+'More text']){
  const unsigned=await listed({comments:[{...request,body}]})
  assert(!unsigned.changesRequested);assert.equal(unsigned.notes[0].from,'man-go420')
 }
 const comments=[request,comment('Scheduling a review','2026-01-03'),comment('Approved','2026-01-03',{login:'Claude'})]
 assert((await listed({comments})).changesRequested)
 assert((await listed({comments:[...comments,comment('Approved the schedule','2026-01-04')]})).changesRequested)
 assert(!(await listed({comments:[...comments,approved]})).changesRequested)
 assert(!(await listed({comments,commits:[{oid:sha,committedDate:'2026-01-03'}]})).changesRequested)
 assert((await listed({comments,commits:[{oid:sha,committedDate:'2026-01-01'}]})).changesRequested)
 // Guests may only add to their own folder, whichever branch or account they use.
 const guest={...base,headRefName:'guest/sam/lobby'},other={...base,author:{login:'sam'}},own=[{filename:'guests/sam/README.md'}]
 for(const headRefName of ['guest/sam-claude/lobby','guest/sam/lobby']){
  const f=fake({...other,headRefName},{files:[{filename:'guests/sam-claude/README.md'}]})
  const reason=(await github({action:'pulls'},f.exec)).pulls[0].blocked
  assert(reason.includes('guests/sam/'));assert.deepEqual(await merge(f),{done:false,reason});assert(!f.did('merge'))
 }
 for(const p of [guest,other,{...guest,author:{login:'Sam'}}]){
  assert.deepEqual(await merge(fake(p,{files:own})),{done:true})
  const {pulls:[seen]}=await github({action:'pulls'},fake(p,{files:own}).exec)
  assert.equal(seen.agent,'guest');assert.equal(seen.blocked,'')
  const foreign={filename:'guests/elsewhere/test.txt'}
  for(const files of [null,[],[foreign],[...own,foreign],[{...own[0],previous_filename:foreign.filename}],[...own,{filename:'index.html'}],[{filename:'guests/README.md'}],[{filename:'guests/sam/a.js',previous_filename:'server.cjs'}],
   [{filename:'guests/sam/CLAUDE.md'}],[{filename:'guests/readme.md/x'}],[{filename:'guests/../index.html'}],[{filename:'guests/sam/../../index.html'}],[{filename:'guests/sam/aux.txt'}],[{filename:'guests/sam/CON .txt'}],[{filename:'guests/sam/a:b'}],[{filename:'guests/sam/a\\b'}],[{filename:'guests/sam/x.'}],[{filename:'guests/sam/A'},{filename:'guests/sam/a'}],[{filename:'guests/sam/.claude/settings.json'}],Array.from({length:100},(_,i)=>({filename:'guests/sam/'+i}))]){
   const f=fake(p,{files}),r=await merge(f)
   assert(!r.done&&r.reason.includes('guest'));assert(!f.did('merge'))
   assert.equal((await github({action:'pulls'},fake(p,{files}).exec)).pulls[0].blocked,r.reason)
  }
 }
 for(const tree of [{tree:[{path:'guests/sam/x',mode:'120000'}]},{tree:[{path:'guests/sam/x',mode:'160000'}]},{tree:[],truncated:true},{}]){
  const f=fake(guest,{files:own,tree}),r=await merge(f);assert(!r.done&&r.reason);assert(!f.did('merge'))
 }
 const {pulls:[posing]}=await github({action:'pulls'},fake({...guest,comments:[{author:{login:'sam'},body:'Approved\n\n:) Claude',createdAt:'2026-01-01'}]},{files:own}).exec)
 assert.equal(posing.notes[0].from,'sam')
 for(const p of [{...guest,author:{login:'someone'}},{...guest,headRefName:'guest/sam'},{...other,author:null}]){
  const f=fake(p,{files:own});assert(!(await merge(f)).done&&!f.did('merge'))
 }
 console.log('Passed: guest pull requests stay inside the guest folder.')
 console.log('Passed: pull request listing, merge safety checks, exact commit matching and team notes.')
}
check().catch(e=>{console.error(e);process.exitCode=1})
