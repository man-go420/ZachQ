'use strict'
const assert=require('node:assert/strict')
const {github}=require('./team.cjs')
const sha='a'.repeat(40),ok=[{name:'test',status:'COMPLETED',conclusion:'SUCCESS'}]
const base={number:4,title:'Work',state:'OPEN',isDraft:false,isCrossRepository:false,baseRefName:'main',headRefName:'ai/gemini/1',headRefOid:sha,mergeable:'MERGEABLE',statusCheckRollup:ok,reviews:[],comments:[]}
function fake(item,{fail=false,merges=true}={}){
 const calls=[],state={...item}
 const exec=async(bin,args)=>{
  assert.equal(bin,'gh');assert.equal(args[0],'pr');assert.equal(args.at(-1),'man-go420/ZachQ')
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
  reviews:[{author:{login:'z'},body:'**Changes requested, for Gemini**\r\n\r\n:) Claude\r\n',submittedAt:'2026-01-02',commit:{oid:'c'.repeat(40)}}],
  comments:[{author:{login:'z'},body:'Fixed\n\n:] Codex',createdAt:'2026-01-03'},{author:{login:'z'},body:'Early',createdAt:'2026-01-01'}]}).exec)
 assert.deepEqual(item.notes.map(x=>[x.from,x.stale]),[['z',false],['Claude',true],['Codex',false]])
 assert(item.changesRequested);assert.equal(item.agent,'gemini');assert.equal(item.checks,'passed');assert.equal(item.blocked,'')
 console.log('Passed: pull request listing, merge safety checks, exact commit matching and team notes.')
}
check().catch(e=>{console.error(e);process.exitCode=1})
