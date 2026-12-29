'use strict'
const assert=require('node:assert/strict')
const {github,spec,adapter,pickOptions,readPick}=require('./team.cjs')
async function check(){
 const calls=[]
 const exec=async (bin,args)=>{
  assert.equal(bin,'gh')
  assert.equal(args.at(-1),'man-go420/ZachQ')
  calls.push(args)
  const comments=Array.from({length:15},(_,i)=>({author:{login:'test'},body:String(i)}))
  return {stdout:args[1]==='view'?JSON.stringify({number:8,title:'Example',comments}):'https://github.com/man-go420/ZachQ/issues/8\n'}
 }
 const body='--web & text $(echo test)\nsecond line'
 assert.deepEqual(await github({action:'create',agent:'claude',title:'Plan',body},exec),{number:8})
 assert(calls[0].includes('[claude] Plan'))
 assert(calls[0].includes('--body='+body))
 await github({action:'comment',number:8,body},exec)
 assert(calls[1].includes('--body='+body))
 const result=await github({action:'view',number:8},exec)
 assert.equal(result.comments.length,12)
 assert.equal(result.comments[0].body,'3')
 for(const agent of ['../x','--help','bad name','x;quit','a'.repeat(32),null]){
  assert.throws(()=>spec(agent,1))
  await assert.rejects(github({action:'create',agent,title:'test',body},exec))
 }
 for(const number of ['1;exit',-1,0,'--help',{},[1]])await assert.rejects(github({action:'view',number},exec))
 assert.equal(calls.length,3)
 assert.equal(spec('future-2',11).branch,'ai/future-2/11')
 assert.deepEqual(adapter('gemini'),['agy','--sandbox','-i'])
 for(const pick of [{model:'opus',effort:'high'},{model:'',effort:'low'},{model:'',effort:''}])assert.deepEqual(readPick(pickOptions(pick)),pick)
 assert.deepEqual(pickOptions({model:'opus',effort:'',tube:'waiting'}),['--model=opus']);assert.deepEqual(pickOptions(undefined),[])
 console.log('Passed: issue posts, thread history, adapter choices, input validation and branch paths.')
}
check().catch(e=>{console.error(e);process.exitCode=1})

{
 const fs=require('node:fs'),path=require('node:path'),{resolve}=require('./tools.cjs')
 const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'zq lookup '))
 const touch=name=>{const f=path.join(root,name);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,'');return f}
 const args=['a & b | "hello" %PATH%'],lookup=b=>resolve(b,args,'win32',{PATH:root,LOCALAPPDATA:root})
 try{
  assert.throws(()=>lookup('agy'),/install Google Antigravity/)
  assert.deepEqual(lookup('/custom/provider'),['/custom/provider',args])
  for(const [name,entry] of [['codex','@openai/codex/bin/codex.js'],['claude','@anthropic-ai/claude-code/cli.js']]){
   touch(name+'.cmd')
   assert.throws(()=>lookup(name),/not installed/)
   const js=touch('node_modules/'+entry)
   assert.deepEqual(lookup(name),[process.execPath,[js,...args]])
   const exe=touch(name+'.exe')
   assert.deepEqual(lookup(name),[exe,args])
  }
  const agy=touch('agy.exe')
  assert.deepEqual(lookup('agy'),[agy,args])
  const pkg=touch('Microsoft/WinGet/Packages/OpenAI.Codex_example/codex.exe')
  assert.deepEqual(lookup('codex'),[pkg,args])
 }finally{fs.rmSync(root,{recursive:true,force:true})}
}
