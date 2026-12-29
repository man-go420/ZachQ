// DeepSeek with a stand-in server. Nothing is sent to the real one and no money is spent.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {spawnSync}=require('node:child_process')
const ds=require('./deepseek.cjs'),{readReply,price}=require('./costs.cjs'),{command,pickArgs}=require('./relay.cjs'),talk=require('./talk.cjs')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zq-deepseek-test-')),key='sk-'+'a1'.repeat(16)
;(async()=>{
 // The key lives in one file and has to look like a key.
 const file=path.join(dir,'.zachq','deepseek-key.txt')
 assert.equal(ds.ready(file),false)
 for(const bad of ['','hello','sk-short','sk-has a space in the middle of it'])assert.throws(()=>ds.saveKey(bad,file),/does not look like/)
 ds.saveKey(key,file);assert.equal(ds.readKey(file),key)
 if(process.platform!=='win32')assert.equal(fs.statSync(file).mode&0o777,0o600)

 const sent=[],reply=(status,data)=>async(url,o)=>{sent.push({url,...o});return {ok:status===200,status,json:async()=>data}}
 const usage={prompt_tokens:100,completion_tokens:20,prompt_cache_hit_tokens:60,prompt_cache_miss_tokens:40}
 const good={model:'deepseek-flash',choices:[{finish_reason:'stop',message:{content:'To: Zach\nHi'}}],usage}
 const r=await ds.ask('Hello','','',{key,request:reply(200,good)})
 assert.equal(sent[0].url,'https://api.deepseek.com/chat/completions');assert.equal(sent[0].redirect,'error')
 const body=JSON.parse(sent[0].body);assert.equal(body.reasoning_effort,'none');assert(body.max_tokens<=1500);assert(!sent[0].body.includes(key))
 assert.throws(()=>ds.body('x','other-model'));assert.throws(()=>ds.body('x','','medium'))
 // The cost page gets the tokens split the way DeepSeek bills them.
 const read=readReply('DeepSeek',JSON.stringify(r));assert.equal(read.answer,'To: Zach\nHi')
 assert.deepEqual(read.used,{model:'deepseek-flash',tokens:{input:40,cached:60,write:0,output:20}})
 assert.equal(price('deepseek-flash',read.used.tokens,Date.UTC(2026,11,27)).basis,'calculated')
 // A reply that was cut off is a failure that still cost something.
 const cut=readReply('DeepSeek',JSON.stringify(await ds.ask('x','','',{key,request:reply(200,{...good,choices:[{finish_reason:'length',message:{content:'Half'}}]})})))
 assert.equal(cut.answer,'');assert.match(cut.error,/cut off/);assert.equal(cut.used.tokens.output,20)
 // Problems are told in our own words, because DeepSeek's can repeat part of the key.
 for(const [status,text] of [[401,/did not accept the key/],[402,/out of money/],[429,/too many/],[503,/busy/]])
  await assert.rejects(ds.ask('x','','',{key,request:reply(status,{error:{message:'Bad key '+key}})}),e=>text.test(e.message)&&!e.message.includes(key))
 await assert.rejects(ds.ask('x','','',{key,request:async()=>{throw Error(key)}}),e=>/could not be reached/.test(e.message)&&!e.message.includes(key))
 await assert.rejects(ds.ask('x','','',{key:''}),/no key yet/)
 assert.deepEqual(await ds.balance({key,request:reply(200,{is_available:true,balance_infos:[{currency:'USD',total_balance:'4.20'}]})}),{available:true,balances:[{currency:'USD',total:4.2}]})

 // Neither the message nor the key is on the command line, where other programs could see it.
 const [bin,args]=command('DeepSeek','secret words',['codex'],{model:'deepseek-v4-pro',effort:'high'})
 assert.equal(bin,process.execPath);assert.deepEqual(args.slice(1),['ask','deepseek-v4-pro','high']);assert(!args.join(' ').includes('secret'))
 assert.throws(()=>pickArgs('DeepSeek',{model:'gpt-6-luna'}))
 // The real program without a key, in an empty home folder.
 const env={...process.env,HOME:path.join(dir,'empty'),USERPROFILE:path.join(dir,'empty')}
 const none=spawnSync(bin,args,{input:'Hi',encoding:'utf8',env});assert.equal(none.status,1);assert.match(JSON.parse(none.stdout).error,/no key yet/)

 // In the tubes, DeepSeek joins only when it has a key, and is never reached otherwise.
 let n=0
 const office=(paid,answers)=>{
  const calls=[],runs=[]
  const t=talk.create({file:path.join(dir,'talk'+n+++'.json'),paid:()=>paid,record:d=>runs.push(d),execute:async(bin,args,cwd,input,o)=>{
   calls.push({name:o.name,input,text:input||args.at(-1)});o.started({exitCode:0})
   const a=answers[o.name]?.shift()??'To: Zach\nOk';if(a instanceof Error)throw a
   if(o.name==='DeepSeek')o.used({model:'deepseek-flash',tokens:{input:1,output:1}})
   return a
  }})
  return {t,calls,runs}
 }
 const settle=async t=>{for(let i=0;i<600;i++){const v=t.handle({action:'view'});if(v.status!=='working')return v;await new Promise(ok=>setTimeout(ok,5))}throw Error('Still working')}
 const off=office(false,{Claude:['To: DeepSeek\nHello?']})
 assert.throws(()=>off.t.handle({action:'send',to:'DeepSeek',text:'Hi',limit:3}),/no key yet/)
 off.t.handle({action:'send',to:'Everyone',text:'Hi',limit:6});const v=await settle(off.t)
 assert.deepEqual(off.calls.map(c=>c.name),['Claude','Gemini','Codex']);assert.equal(v.messages[1].to,'Zach');assert(!off.calls[0].text.includes('DeepSeek'))
 const on=office(true,{Claude:['To: DeepSeek\nYour view?'],DeepSeek:['To: Claude\nLooks fine.']})
 on.t.handle({action:'send',to:'Claude',text:'Ask DeepSeek',limit:6})
 assert.equal((await settle(on.t)).messages.map(m=>m.from+'>'+m.to).join(' '),'Zach>Claude Claude>DeepSeek DeepSeek>Claude Claude>Zach')
 assert.equal(on.calls[1].name,'DeepSeek');assert(on.calls[1].input.includes('Your view?'));assert.equal(on.runs[1].used.model,'deepseek-flash')
 const broke=office(true,{DeepSeek:[Object.assign(Error(),{stdout:'The DeepSeek account is out of money.'}),Object.assign(Error(),{stdout:'odd {"x":1} '+key})]})
 for(const text of [/out of money/,/could not answer/]){broke.t.handle({action:'send',to:'DeepSeek',text:'Hi',limit:3});const last=(await settle(broke.t)).messages.at(-1).text;assert.match(last,text);assert(!last.includes(key))}
 await assert.rejects(on.t.answerGuest({name:'DeepSeek',text:'Spend money'}),/Unknown guest/)
 console.log('Passed: DeepSeek key storage, requests, costs, problems and tubes, with nothing sent.')
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:4}))
