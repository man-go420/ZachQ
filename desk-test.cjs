// Usage, elbow and fire with stand-ins. No assistant is started.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {spawn}=require('node:child_process')
const usage=require('./usage.cjs'),talk=require('./talk.cjs'),jobs=require('./jobs.cjs'),models=require('./models.cjs'),{command}=require('./relay.cjs')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zq-desk-test-'))
const pause=ms=>new Promise(ok=>setTimeout(ok,ms))
async function until(ready){for(let i=0;i<600;i++){if(await ready())return;await pause(10)}throw Error('Timed out')}
;(async()=>{
 // Shapes as the real commands returned them on 2026-12-28, with private fields left out.
 assert.deepEqual(usage.claudeLimits({rate_limits_available:true,rate_limits:{five_hour:{utilization:12,resets_at:'2026-12-28T22:30:00+00:00'},seven_day:{utilization:2,resets_at:null},seven_day_opus:null,model_scoped:[]}}),
  [{label:'5-hour limit',left:88,resetsAt:Date.UTC(2026,11,28,22,30)},{label:'Weekly limit',left:98,resetsAt:null}])
 assert.throws(()=>usage.claudeLimits({rate_limits_available:false,rate_limits:null}),/no plan limits/)
 const bucket={limitName:null,primary:{usedPercent:98,windowDurationMins:300,resetsAt:1798496123},secondary:{usedPercent:45,windowDurationMins:10080,resetsAt:1799021422}}
 const codex=[{label:'5-hour limit',left:2,resetsAt:1798496123000},{label:'Weekly limit',left:55,resetsAt:1799021422000}]
 assert.deepEqual(usage.codexLimits({rateLimits:bucket,rateLimitsByLimitId:{codex:bucket}}),codex)
 assert.deepEqual(usage.codexLimits({rateLimits:bucket,rateLimitsByLimitId:null}),codex)
 assert.deepEqual(usage.geminiLimits({groups:[{buckets:[{id:'gemini-5h',window:'5h',remaining_fraction:.9881,reset_time:'2026-12-29T00:07:05Z'}]},{buckets:[{id:'3p-5h',window:'5h',remaining_fraction:1}]}]}),
  [{label:'5-hour limit',left:98.8,resetsAt:Date.UTC(2026,11,29,0,7,5)}])

 // Answers are kept for a short time. A failure keeps the last real numbers with their own time.
 let time=1000,asked=0,next=[{label:'Weekly limit',left:50,resetsAt:null}]
 const cache=usage.create({now:()=>time,query:async()=>{asked++;if(next instanceof Error)throw next;return next}})
 const [one,two]=await Promise.all([cache.check('Claude'),cache.check('Claude')]);assert.equal(one,two);assert.equal(asked,1)
 await cache.check('Claude');assert.equal(asked,1)
 time=500000;next=Error('No answer');assert.deepEqual(await cache.check('Claude'),{name:'Claude',checkedAt:1000,limits:one.limits,error:'No answer'})
 next=[];assert.match((await cache.check('Claude')).error,/no limits/);assert.equal(asked,3)
 await assert.rejects(cache.check('constructor'),/Unknown/)

 // A real process speaks the Codex protocol. Its account id never leaves usage.cjs.
 const stub=path.join(dir,'codex.js')
 fs.writeFileSync(stub,`require('readline').createInterface({input:process.stdin}).on('line',l=>{const m=JSON.parse(l);if(m.id===1)console.log('noise\\n{"id":1,"result":{}}');if(m.id===2)console.log(JSON.stringify({id:2,result:{accountId:'private',rateLimits:${JSON.stringify(bucket)}}}))});setInterval(()=>{},1000)`)
 const real=await usage.create({codex:[process.execPath,stub]}).check('Codex')
 assert.deepEqual(real.limits,codex);assert.equal(real.error,'');assert(!JSON.stringify(real).includes('private'))
 assert.match((await usage.create({codex:[path.join(dir,'missing')]}).check('Codex')).error,/not installed/)
 fs.writeFileSync(stub,'');assert.match((await usage.create({codex:[process.execPath,stub]}).check('Codex')).error,/did not report/)

 // The chosen speed reaches each command, stays saved and never displaces the prompt.
 assert.deepEqual(command('Claude','Hi',[],{effort:'low'})[1].slice(-3),['--effort','low','Hi'])
 assert.deepEqual(command('Gemini','Hi',[],{effort:'high'})[1].slice(-4),['--effort','high','-p','Hi'])
 assert(command('Codex','Hi',['codex'],{effort:'low'})[1].includes('model_reasoning_effort="low"'));assert(!command('Claude','Hi',[])[1].includes('--effort'))
 assert.throws(()=>command('Claude','Hi',[],{effort:'low; exit'}))
 for(const model of ['--help','a;b','a"b','x'.repeat(90),5])assert.throws(()=>command('Claude','Hi',[],{model}))
 assert.deepEqual(command('Claude','Hi',[],{model:'opus',effort:'max'})[1].slice(-5),['--model','opus','--effort','max','Hi'])
 assert.deepEqual(command('Gemini','Hi',[],{model:'gemini-4-neon',effort:'low'})[1].slice(-4),['--model','gemini-4-neon-low','-p','Hi'])
 assert.deepEqual(command('Codex','Hi',['codex'],{model:'gpt-6-sol'})[1].slice(-4),['-m','gpt-6-sol','--json','-'])

 // Lists as the real commands returned them on 2026-12-28.
 const neon=models.geminiModels('Fetching available models...\r\ngemini-4-neon-high\tGemini Neon (High)\r\ngemini-4-neon-low\tGemini Neon (Low)\r\ngemini-pro-orchestrator\tOrchestrator (Carbon)\r\nclaude-opus-5-5-low\tClaude Opus 5.5 (Low)\r\n')
 assert.deepEqual(neon,[{id:'gemini-4-neon',label:'Gemini Neon',about:'',efforts:['low','high'],needsSpeed:true},{id:'gemini-pro-orchestrator',label:'Orchestrator (Carbon)',about:'',efforts:[],needsSpeed:false}])
 assert.deepEqual(models.sources.Codex.read({id:2,result:{data:[{model:'gpt-6-sol',displayName:'GPT-6-Sol',description:'x',hidden:false,supportedReasoningEfforts:[{reasoningEffort:'low'},{reasoningEffort:'ultra'}]},{model:'old',hidden:true}]}}),[{id:'gpt-6-sol',label:'GPT-6-Sol',about:'x',efforts:['low']}])
 assert.deepEqual(models.sources.Claude.read({type:'control_response',response:{request_id:'models',subtype:'success',response:{models:[{value:'default'},{value:'claude-haiku-4-5',displayName:'Haiku 4.5',description:'y'}]}}}),[{id:'claude-haiku-4-5',label:'Haiku 4.5',about:'y',efforts:[]}])
 assert.equal(models.geminiModels('gemini-x-low\tX (Low)\ngemini-x\tX\n')[0].needsSpeed,false);assert.deepEqual(models.sources.Codex.read({id:2,result:{data:[{model:'plain',displayName:'Plain',description:''}]}})[0].efforts,[])
 let reads=0,answer=neon
 const shop=models.create({read:async()=>{reads++;if(answer instanceof Error)throw answer;return answer}})
 assert.deepEqual(await shop.check('Gemini',{model:'gemini-4-neon',effort:'low'}),{model:'gemini-4-neon',effort:'low'})
 for(const bad of [{model:'gemini-4-neon'},{model:'gemini-4-neon',effort:'max'},{model:'gemini-pro-orchestrator',effort:'low'},{model:'other'},{model:'other',effort:'low'}])await assert.rejects(shop.check('Gemini',bad))
 assert.equal(reads,1);await Promise.all([shop.list('Codex'),shop.list('Codex')]);assert.equal(reads,2);answer=Error('No list');assert.equal((await shop.list('Claude')).error,'No list')
 assert.match((await models.create({read:async()=>{throw TypeError('x of undefined')}}).list('Codex')).error,/does not know yet/)
 assert.deepEqual(await shop.check('Claude',{effort:'high'}),{model:'',effort:'high'});await assert.rejects(shop.check('Claude',{model:'opus'}),/No list/)
 const file=path.join(dir,'talk.json'),calls=[]
 const quick=talk.create({file,execute:async(bin,args)=>{calls.push(args);return 'Hi'}})
 quick.pick('Claude',{model:'opus',effort:'low'});assert.equal(quick.desk('Claude').effort,'low')
 quick.handle({action:'send',to:'Claude',text:'Hi',limit:3});await until(()=>quick.handle({action:'view'}).status==='idle')
 assert(calls[0].includes('low')&&calls[0].includes('opus'));assert.equal(talk.create({file}).desk('Claude').model,'opus')
 quick.pick('Claude',{});assert.deepEqual(quick.desk('Claude'),{model:'',effort:'',tube:''});assert.throws(()=>quick.pick('Claude',{effort:'warp'}))
 // A speed saved before models could be picked is kept.
 fs.writeFileSync(file,JSON.stringify({seq:0,messages:[],queue:[],effort:{Claude:'high',Gemini:'bad'}}));const older=talk.create({file});assert.equal(older.desk('Claude').effort,'high');assert.equal(older.desk('Gemini').effort,'')

 // Firing one assistant ends its process and drops its answer, while the next one still replies.
 fs.writeFileSync(stub,"setTimeout(()=>console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'Too late'}})),60000)")
 const invoke=require('./relay.cjs').invoke
 const crew=talk.create({file:path.join(dir,'crew.json'),codex:[process.execPath,stub],execute:(bin,args,cwd,input,o)=>bin===process.execPath?invoke(bin,args,cwd,input,o):Promise.resolve(bin==='agy'?'To: Codex\nReady?':'Hello')})
 crew.handle({action:'send',to:'Everyone',text:'Status',limit:12})
 await until(()=>crew.desk('Codex').tube==='answering');assert.equal(crew.fire('Claude'),false);assert.equal(crew.fire('Codex'),true)
 await until(()=>crew.handle({action:'view'}).status==='idle')
 const view=crew.handle({action:'view'});assert.match(view.messages.at(-1).text,/Codex did not reply. You fired it/);assert(!JSON.stringify(view).includes('Too late'))

 // Only a live process that really is this assignment can be stopped.
 const work=path.join(dir,'team.cjs')
 fs.writeFileSync(work,`require(${JSON.stringify(path.join(__dirname,'jobs.cjs'))}).record(process.argv[3],process.argv[4],__dirname);setInterval(()=>{},1000)`)
 const worker=spawn(process.execPath,[work,'run','claude','12','low'],{stdio:'ignore'}),ended=new Promise(ok=>worker.on('exit',ok))
 const other=path.join(dir,'.zq-job-claude-7.json');fs.writeFileSync(other,JSON.stringify({pid:process.pid,startedAt:1}))
 await until(()=>fs.existsSync(path.join(dir,'.zq-job-claude-12.json')))
 let found;await until(async()=>(found=await jobs.list('claude',dir)).done.length)
 assert.deepEqual(found,{done:[12],unsure:[]});assert(!fs.existsSync(other));assert.deepEqual(await jobs.list('codex',dir),{done:[],unsure:[]})
 assert.deepEqual(await jobs.stop('claude',dir),{done:[12],unsure:[]});await ended
 await until(async()=>!(await jobs.list('claude',dir)).done.length)
 console.log('Passed: usage readings, saved numbers, assistant speed, firing one assistant and stopping only its own session.')
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:4}))
