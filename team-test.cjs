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
