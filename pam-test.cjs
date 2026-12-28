'use strict'
const assert=require('node:assert/strict')
const {ask}=require('./pam.cjs')
const base={question:'What is going on?',facts:['Codex is working on "Fix".'],past:[]}
async function check(){
 let seen
 const good=await ask({...base,past:[{question:'a',answer:'b'}]},async(bin,args,cwd,input)=>{seen={bin,args,input};return ' All quiet.\n'})
 assert.deepEqual(good,{answer:'All quiet.'})
 assert.equal(seen.bin,'claude');assert.equal(seen.input,'')
 assert.equal(seen.args[seen.args.indexOf('--tools')+1],'')
 for(const part of ['What is going on?','Codex is working on','"answer":"b"'])assert(seen.args.at(-1).includes(part))
 for(const bad of [{question:' '},{question:'x'.repeat(1001)},{facts:'no'},{facts:[1]},{past:[{}]},{past:[null]}])
  await assert.rejects(ask({...base,...bad},()=>assert.fail('Nothing may start')))
 // Windows caps a command line at 32,767 characters.
 const long='x'.repeat(9000)
 await ask({question:'q'.repeat(1000),facts:Array(99).fill(long),past:Array(9).fill({question:long,answer:long})},async(bin,args)=>{assert(args.join(' ').length<32000);return 'ok'})
 await ask({question:'"'.repeat(1000),facts:['First',...Array(99).fill('\\"'.repeat(150))],past:Array(3).fill({question:'"'.repeat(1000),answer:'\\'.repeat(3000)})},async(bin,args)=>{
  const text=args.at(-1);assert(text.replace(/["\\]/g,'xx').length<=28000);assert(text.includes('First'));return 'ok'
 })
 const fail=e=>ask(base,async()=>{throw Object.assign(Error('x'),e)})
 assert((await fail({code:'ENOENT'})).error.includes('not installed'))
 // A command that hangs is ended for real.
 const hung=await ask(base,(bin,args,cwd,input,{started})=>new Promise((ok,no)=>{
  const c=require('node:child_process').spawn(process.execPath,['-e','setTimeout(()=>{},60000)'],{cwd})
  c.on('exit',()=>no(Error('ended')));started(c)
 }),200)
 assert(hung.error.includes('too long'))
 assert((await fail({stderr:'usage limit reached'})).error.includes('out of usage'))
 assert((await ask(base,async()=>' ')).error.includes('empty'))
 let finish
 const slow=ask(base,()=>new Promise(r=>finish=r))
 assert((await ask(base,()=>assert.fail('One at a time'))).error.includes('last question'))
 finish('Done');assert.deepEqual(await slow,{answer:'Done'})
 console.log('Passed: Pam asks Claude without tools, one question at a time, with clear failures.')
}
check().catch(e=>{console.error(e);process.exitCode=1})
