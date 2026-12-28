'use strict'
const assert=require('node:assert/strict')
const {github}=require('./team.cjs')
const sha='a'.repeat(40),ok=[{name:'test',status:'COMPLETED',conclusion:'SUCCESS'}]
const base={number:4,title:'Work',state:'OPEN',isDraft:false,isCrossRepository:false,baseRefName:'main',headRefName:'ai/gemini/1',headRefOid:sha,mergeable:'MERGEABLE',statusCheckRollup:ok,reviews:[],comments:[],author:{login:'man-go420'}}
function fake(item,{fail=false,merges=true,files=null,tree=null}={}){
 const calls=[],state={...item}
 const exec=async(bin,args)=>{
  assert.equal(bin,'gh')
  if(args[0]==='api'){
   calls.push(args);assert.equal(args.length,2)
   if(!files)throw Error('offline')
   if(args[1]==='repos/man-go420/ZachQ/git/trees/'+sha+'?recursive=1')return {stdout:JSON.stringify(tree||{tree:files.map(x=>({path:x.filename,mode:'100644'}))})}
   assert.equal(args[1],'repos/man-go420/ZachQ/pulls/4/files?per_page=100')
   return {stdout:JSON.stringify(files)}
  }
  assert.equal(args[0],'pr');assert.equal(args.at(-1),'man-go420/ZachQ')
  calls.push(args)
  if(args[1]==='merge'){if(merges)state.state='MERGED';if(fail)throw Error('timeout')}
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

 const draft=fake({...base,isDraft:true})
 assert.deepEqual(await github({action:'ready',number:4,sha},draft.exec),{done:true});assert(draft.did('ready')&&!draft.did('merge'))
 const body='--web $(echo test)'
 const note=fake(base);await github({action:'pull-comment',number:4,body},note.exec)
 assert(note.calls[0].includes('--body='+body))

 const {pulls:[item]}=await github({action:'pulls'},fake({...base,
  reviews:[{author:{login:'man-go420'},body:'**Changes requested, for Gemini**\r\n\r\n:) Claude\r\n',submittedAt:'2026-01-02',commit:{oid:'c'.repeat(40)}}],
  comments:[{author:{login:'man-go420'},body:'Fixed\n\n:] Codex',createdAt:'2026-01-03'},{author:{login:'man-go420'},body:'Early',createdAt:'2026-01-01'}]}).exec)
 assert.deepEqual(item.notes.map(x=>[x.from,x.stale]),[['man-go420',false],['Claude',true],['Codex',false]])
 assert(item.changesRequested);assert.equal(item.agent,'gemini');assert.equal(item.checks,'passed');assert.equal(item.blocked,'')
 // Guests may only add to their own folder, whichever branch or account they use.
 const guest={...base,headRefName:'guest/sam/lobby'},other={...base,author:{login:'sam'}},own=[{filename:'guests/sam/README.md'}]
 for(const p of [guest,other]){
  assert.deepEqual(await merge(fake(p,{files:own})),{done:true})
  const {pulls:[seen]}=await github({action:'pulls'},fake(p,{files:own}).exec)
  assert.equal(seen.agent,'guest');assert.equal(seen.blocked,'')
  for(const files of [null,[...own,{filename:'index.html'}],[{filename:'guests/README.md'}],[{filename:'guests/sam/a.js',previous_filename:'server.cjs'}],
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
 assert(!good.calls.some(a=>a[0]==='api'))
 console.log('Passed: guest pull requests stay inside the guest folder.')
 console.log('Passed: pull request listing, merge safety checks, exact commit matching and team notes.')
}
check().catch(e=>{console.error(e);process.exitCode=1})
