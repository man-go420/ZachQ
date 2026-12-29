// Usage and costs with stand-ins. No assistant is started and no price is looked up.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {promisify}=require('node:util'),{execFile,execFileSync}=require('node:child_process')
const costs=require('./costs.cjs'),talk=require('./talk.cjs'),work=require('./work.cjs'),pam=require('./pam.cjs'),team=require('./team.cjs'),{invoke}=require('./relay.cjs')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zq-costs-test-'))
async function until(ready){for(let i=0;i<800;i++){if(ready())return;await new Promise(ok=>setTimeout(ok,10))}throw Error('Timed out')}
const near=(a,b)=>assert(Math.abs(a-b)<1e-9,a+' is not '+b)
// The shape that claude printed on 2026-12-29, with numbers filled in from its documentation.
const claudeSays=(result,more={})=>JSON.stringify({type:'result',subtype:'success',is_error:false,result,total_cost_usd:.12,usage:{input_tokens:1,output_tokens:1},
 modelUsage:{'claude-helper':{inputTokens:5,outputTokens:5,cacheReadInputTokens:0,cacheCreationInputTokens:0,costUSD:.01},'claude-main':{inputTokens:10,outputTokens:20,cacheReadInputTokens:300,cacheCreationInputTokens:40,costUSD:.11}},...more})
// The shape in the agy documentation.
const geminiSays=(response,usage={input_tokens:100,output_tokens:50,thinking_tokens:10,cache_read_tokens:40,total_tokens:160},more={})=>JSON.stringify({conversation_id:'x',status:'SUCCESS',response,usage,...more})
const codexSays=text=>[{type:'thread.started'},{type:'item.completed',item:{type:'agent_message',text}},{type:'turn.completed',usage:{input_tokens:1000,cached_input_tokens:600,output_tokens:70,reasoning_output_tokens:20}}].map(e=>JSON.stringify(e)).join('\n')
const codexTokens={input:400,cached:600,write:0,output:70}
;(async()=>{
 // Claude's helpers count too, and its own estimate is used.
 const c=costs.readReply('Claude',claudeSays('Hi'))
 assert.deepEqual(c,{answer:'Hi',error:'',used:{model:'claude-main',tokens:{input:15,cached:300,write:40,output:25},usd:.12,basis:'estimate'}})
 assert.equal(costs.readReply('Claude',claudeSays('Hi',{modelUsage:{x:{inputTokens:1,costBasis:'unknown'}}})).used.usd,undefined)
 const refusedReply=costs.readReply('Claude',claudeSays('Not logged in',{is_error:true,modelUsage:{},total_cost_usd:0}))
 assert.deepEqual(refusedReply,{answer:'',error:'Not logged in',used:null})
 // The total decides whether thinking and cached tokens were already counted.
 const g=u=>costs.readReply('Gemini',geminiSays('Hi',u)).used
 assert.deepEqual(g(),{tokens:{input:60,cached:40,write:0,output:60}})
 assert.deepEqual(g({input_tokens:100,output_tokens:50,thinking_tokens:10,cache_read_tokens:40,total_tokens:150}),{tokens:{input:60,cached:40,write:0,output:50}})
 assert.deepEqual(g({input_tokens:100,output_tokens:50,thinking_tokens:10,cache_read_tokens:40,total_tokens:200}),{tokens:{input:100,cached:40,write:0,output:60}})
 assert.deepEqual(g({input_tokens:100,output_tokens:50,total_tokens:999}),{total:999});assert.equal(g(null),null)
 assert.equal(costs.readReply('Gemini',geminiSays('',{},{status:'ERROR',error:'Quota'})).error,'Quota')
 assert.deepEqual(costs.codexUsed({input_tokens:1000,cached_input_tokens:600,output_tokens:70}),{tokens:codexTokens})
 // Broken JSON is a failure and never an answer. Plain words still are one.
 assert.match(costs.readReply('Claude','{"type":"res').error,/could not be read/)
 assert.equal(costs.readReply('Gemini','Plain words').answer,'Plain words')

 // Prices.
 const million={input:1e6,cached:1e6,write:0,output:1e6}
 near(costs.price('gemini-4-neon-high',million,0).usd,18.15);assert.equal(costs.price('gemini-4-neon-high',million,0).basis,'estimate')
 near(costs.price('deepseek-flash',million,Date.UTC(2026,11,29,12)).usd,.753);near(costs.price('deepseek-flash',million,Date.UTC(2026,11,29,2)).usd,1.506)
 near(costs.price('deepseek-flash',million,Date.UTC(2026,11,27,2)).usd,.753);assert.equal(costs.price('deepseek-flash',million,0).basis,'calculated')
 near(costs.price('gemini-3.8-flash',million,Date.UTC(2026,11,31)).usd*2,costs.price('gemini-3.8-flash',million,Date.UTC(2027,0,1)).usd)
 for(const model of ['','gpt-9','constructor'])assert.deepEqual(costs.price(model,million,0),{usd:null,basis:'unknown'})

 // Real charges, estimates and missing numbers stay apart. A new assistant only needs a price row or its own charge.
 const file=path.join(dir,'costs.json'),noon=new Date(2026,11,28,12).getTime(),daysAgo=n=>new Date(2026,11,28-n,12).getTime()
 const book=costs.create({file,now:()=>noon,table:{'newbie-1':{input:2,output:4,payPerUse:true}}})
 assert(book.record({name:'Newbie',model:'newbie-1',at:noon,used:{tokens:{input:1e6,output:1e6}}}))
 assert(book.record({name:'Perplexity',at:daysAgo(6),used:{usd:.5,basis:'billed',tokens:{input:10,output:10}}}))
 assert(book.record({name:'Claude',at:daysAgo(7),used:c.used}));assert(book.record({name:'Claude',at:daysAgo(40),outcome:'stopped'}))
 for(const bad of [{name:'__proto__'},{name:'<b>'},{},null])assert.equal(book.record(bad),false)
 let v=book.view();const row=(range,name)=>v.totals[range].find(t=>t.name===name)
 assert.deepEqual(v.totals.today.map(t=>t.name),['Newbie']);assert.equal(row('today','Newbie').charged,6);assert.equal(row('today','Newbie').estimate,0)
 assert.deepEqual(v.totals.week.map(t=>t.name),['Newbie','Perplexity']);assert.equal(row('week','Perplexity').charged,.5)
 assert.equal(row('month','Claude').estimate,.12);assert.equal(row('month','Claude').charged,0);assert.equal(row('month','Claude').unknown,0)
 assert.deepEqual([row('all','Claude').runs,row('all','Claude').unknown],[2,1]);assert.equal(v.runs[0].usd,null)
 // Totals outlive the list of runs, and everything survives a restart.
 for(let i=0;i<1001;i++)book.record({name:'Newbie',model:'newbie-1',at:noon,used:{tokens:{input:0,output:1}}})
 v=costs.create({file,now:()=>noon}).view();assert.equal(v.runs.length,1000);assert.equal(row('all','Newbie').runs,1002);assert.equal(v.warning,'')
 // A damaged record is set aside. An unwritable one stays in memory. Neither stops anything.
 fs.writeFileSync(file,'{"runs":[{}],"days":{}}');const fresh=costs.create({file});assert.match(fresh.view().warning,/could not be read/)
 assert(fs.existsSync(path.join(dir,'costs-damaged.json')));assert(fresh.record({name:'Claude'}));assert.equal(costs.create({file}).view().runs.length,1)
 const stuck=costs.create({file:path.join(dir,'missing','x.json')});assert(stuck.record({name:'Claude'}));assert.match(stuck.view().warning,/memory only/);assert.equal(stuck.view().runs.length,1)

 // Every route leaves one entry per run, through real processes that print what the tools print.
 const printer=path.join(dir,'say.js'),codex=[process.execPath,printer]
 fs.writeFileSync(printer,"process.stdin.resume().on('end',()=>{console.log(process.env.ZQ_SAY||'');process.exitCode=+process.env.ZQ_EXIT||0})")
 const says={claude:claudeSays('To: Gemini\nPrivate plan'),agy:geminiSays('To: Codex\nPrivate thought')}
 // execFile with a stand-in for the command, so the real reading code runs.
 const run=(bin,args,cwd,input,o)=>{process.env.ZQ_SAY=bin===process.execPath?codexSays('To: Zach\nPrivate answer'):says[bin];return invoke(process.execPath,[printer],cwd,input,o)}
 const ledger=path.join(dir,'routes.json'),all=costs.create({file:ledger}),talkFile=path.join(dir,'talk.json')
 const office=talk.create({file:talkFile,codex,execute:run,record:all.record})
 const idle=()=>until(()=>office.handle({action:'view'}).status!=='working')
 office.pick('Gemini',{model:'gemini-4-neon',effort:'low'})
 office.handle({action:'send',to:'Claude',text:'Private question',limit:6});await idle()
 assert.deepEqual(office.handle({action:'view'}).messages.map(m=>m.text),['Private question','Private plan','Private thought','Private answer'])
 let runs=all.view().runs.reverse()
 assert.deepEqual(runs.map(r=>[r.name,r.kind,r.title,r.basis,r.outcome]),[['Claude','tube','Tube to Claude','estimate','done'],['Gemini','tube','Tube to Claude','estimate','done'],['Codex','tube','Tube to Claude','unknown','done']])
 assert.equal(new Set(runs.map(r=>r.task)).size,1);assert(runs[0].task);assert.deepEqual(runs[2].tokens,codexTokens);assert.equal(runs[1].model,'gemini-4-neon')
 // A failure is explained from its own words, not from field names such as modelUsage, and still counts what it used.
 says.claude=claudeSays('Something broke',{is_error:true});process.env.ZQ_EXIT='1'
 office.handle({action:'send',to:'Claude',text:'Again',limit:3});await idle()
 assert.match(office.handle({action:'view'}).messages.at(-1).text,/The claude command failed/)
 says.claude=claudeSays('Usage limit reached',{is_error:true});process.env.ZQ_EXIT='0'
 office.handle({action:'send',to:'Claude',text:'Again',limit:3});await idle()
 assert.match(office.handle({action:'view'}).messages.at(-1).text,/out of usage/)
 assert.deepEqual(all.view().runs.slice(0,2).map(r=>[r.outcome,r.usd]),[['failed',.12],['failed',.12]])
 says.claude=claudeSays('All quiet.')
 assert.deepEqual(await office.answerGuest({name:'Claude',text:'Private request'}),{answer:'All quiet.'})
 assert.deepEqual(await pam.ask({question:'Private?',facts:[],past:[]},run,5000,all.record),{answer:'All quiet.'})
 assert.deepEqual(all.view().runs.slice(0,2).map(r=>[r.kind,r.name,r.usd]),[['pam','Claude',.12],['guest','Claude',.12]])
 // Fired before it answered: the numbers are missing, which is not the same as free. A missing tool is no run at all.
 const before=all.view().runs.length
 fs.writeFileSync(printer,'setInterval(()=>{},1000)')
 office.handle({action:'send',to:'Codex',text:'Wait',limit:3});await until(()=>office.desk('Codex').tube==='answering');office.fire('Codex');await idle()
 assert.deepEqual([all.view().runs[0].outcome,all.view().runs[0].basis,all.view().runs[0].usd],['stopped','unknown',null])
 const none=talk.create({file:path.join(dir,'none.json'),codex:[path.join(dir,'none')],record:all.record})
 none.handle({action:'send',to:'Codex',text:'x',limit:3});await until(()=>none.handle({action:'view'}).status==='idle');assert.equal(all.view().runs.length,before+1)
 const slow=talk.create({file:path.join(dir,'slow.json'),codex,wait:200,record:all.record})
 slow.handle({action:'send',to:'Codex',text:'x',limit:3});await until(()=>slow.handle({action:'view'}).status==='idle');assert.equal(all.view().runs[0].outcome,'timeout')

 // Start work: the job reads the same, and its issue number is kept.
 fs.writeFileSync(printer,"process.stdout.write(process.env.ZQ_SAY)")
 const real=promisify(execFile),spec=team.spec;let copy=0,folder
 const exec=async(bin,args,opt)=>{
  if(bin==='gh')return {stdout:args[0]==='api'?'{"login":"t","id":7}':'https://github.com/man-go420/ZachQ/issues/'+(40+copy)+'\n'}
  if(bin!==process.execPath)return real(bin,args,opt)
  if(args[1]==='work'&&!fs.existsSync(folder)){
   execFileSync('git',['init','-q',folder]);fs.writeFileSync(path.join(folder,'a.txt'),'a')
   execFileSync('git',['-C',folder,'add','-A']);execFileSync('git',['-C',folder,'-c','user.name=t','-c','user.email=t@t','commit','-qm','start'])
  }
  return {stdout:''}
 }
 for(const [to,text,phase,basis,message] of [
  ['Claude',claudeSays('Nothing to change.'),'done','estimate',/Nothing to change/],['Gemini',geminiSays('Nothing to change.'),'done','unknown',/Nothing to change/],['Codex',codexSays('Nothing to change.'),'done','unknown',/Nothing to change/],
  ['Claude',claudeSays('Odd trouble',{is_error:true}),'failed','estimate',/The claude command failed/],
  ['Gemini',geminiSays('',undefined,{error:'a tool required the "command" permission that headless mode cannot prompt for, so it was auto-denied.'}),'failed','unknown',/tried to run a terminal command/]]){
  folder=path.join(dir,'copy'+copy++);team.spec=(...a)=>({...spec(...a),dir:folder})
  const jobs=work.create({file:path.join(dir,'work'+copy+'.json'),exec,record:all.record,execute:(bin,args,cwd,input,o)=>{process.env.ZQ_SAY=text;return work.launch(process.execPath,[printer],cwd,input,o)}})
  jobs.handle({action:'start',to,text:'Fix the door\nPrivate details'});await until(()=>['done','failed'].includes(jobs.handle({action:'view'}).jobs[0].phase))
  const {jobs:[job],events}=jobs.handle({action:'view'}),run=all.view().runs[0]
  assert.equal(job.phase,phase);assert.match(events[0].text,message)
  assert.deepEqual([run.name,run.kind,run.title,run.issue,run.basis,run.outcome],[to,'work','Fix the door',job.id,basis,phase]);assert(run.tokens)
 }
 team.spec=spec
 // Nothing private and no folder path reaches the record.
 const kept=fs.readFileSync(ledger,'utf8')
 for(const word of ['Private','quiet','Nothing to change',dir,os.tmpdir(),'conversation_id','session'])assert(!kept.includes(word),word+' was kept')
 console.log('Passed: cost readings, prices, charges apart from estimates, every route recorded, damaged and unwritable records, nothing private kept.')
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{delete process.env.ZQ_SAY;delete process.env.ZQ_EXIT;fs.rmSync(dir,{recursive:true,force:true,maxRetries:4})})
