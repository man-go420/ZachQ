const http=require('http'),fs=require('fs'),path=require('path'),{spawn,execFileSync}=require('child_process'),win=process.platform==='win32',key=require('crypto').randomUUID()
let runId='',offset=0
let exe='codex',prefix=[],version='',job,log=[],status='Idle',thread='',last='',project='',url='http://127.0.0.1:47823'
try{
if(win){
let files=execFileSync('where.exe',['codex'],{encoding:'utf8'}).trim().split(/\r?\n/)
exe=files.find(x=>/\.exe$/i.test(x))
if(!exe){let shim=files.find(x=>/\.cmd$/i.test(x));prefix=[path.join(path.dirname(shim),'node_modules/@openai/codex/bin/codex.js')];exe=process.execPath}
}
version=execFileSync(exe,[...prefix,'--version'],{encoding:'utf8'}).trim()
}catch{console.log('Codex CLI unavailable. Office only.')}
const costs=require('./costs.cjs').create()
const talk=require('./talk.cjs').create({codex:[exe,...prefix],record:costs.record,paid:()=>require('./deepseek.cjs').ready()})
const work=require('./work.cjs').create({record:costs.record,codex:[exe,...prefix],pick:name=>{const {model,effort}=talk.desk(name);return {model,effort}}})
const usage=require('./usage.cjs').create({codex:[exe,...prefix]}),jobs=require('./jobs.cjs'),models=require('./models.cjs').create({codex:[exe,...prefix]}),names=['Claude','Gemini','Codex','DeepSeek']
const sim=require('./life.js')
const clockFile=path.join(__dirname,'.zq-life.json')
let officeClock=sim.create(),clockWarning=''
try{
 const old=JSON.parse(fs.readFileSync(clockFile,'utf8'))
 if(Number.isSafeInteger(old.tick)&&old.tick>=0&&old.pairs&&Array.isArray(old.events)&&old.plans?.length===6)officeClock=old
}catch(e){if(e.code!=='ENOENT')console.warn('Starting new office routines.')}
function updateClock(){
 if(!sim.advance(officeClock,Date.now(),!!job))return
 try{
  fs.writeFileSync(clockFile+'.tmp',JSON.stringify(officeClock))
  fs.renameSync(clockFile+'.tmp',clockFile)
  clockWarning=''
 }catch{clockWarning='Office simulation is in memory only. Check folder write access.'}
}
updateClock()
setInterval(updateClock,1000).unref()
function note(s){if(s){log.push(String(s).slice(-5000));if(log.length>70){log.shift();offset=Math.max(0,offset-1)}}}
function task(d){
if(job||!version||!d.prompt?.trim())throw Error('Check connection, prompt and active job.')
const dir=fs.realpathSync(d.dir)
if(!path.isAbsolute(d.dir)||!fs.statSync(dir).isDirectory()||dir===path.parse(dir).root)throw Error('Select a project subfolder.')
if(d.model&&!/^[\w.-]+$/.test(d.model))throw Error('Invalid model ID')
let mode=d.write?'workspace-write':'read-only'
if(project!==dir||last!==mode||d.fresh){thread='';log=[]}
project=dir;last=mode
let args=[...prefix,'exec','--json','--skip-git-repo-check','--sandbox',mode]
if(d.model)args.push('-m',d.model)
if(['low','medium','high','xhigh','max'].includes(d.effort))args.push('-c','model_reasoning_effort="'+d.effort+'"')
if(thread)args.push('resume',thread)
args.push('-')
runId=require('crypto').randomUUID();offset=log.length
note('Zach › '+d.prompt);status='Working'
let p=job=spawn(exe,args,{cwd:dir,windowsHide:true,detached:!win}),buf='',err='',limit=false,failed=false,used=null,launched=Date.now()
// Codex does not say whether a continued task reports this turn or everything so far, so those count as not reported.
const resumed=args.includes('resume')
function line(l){try{let e=JSON.parse(l),i=e.item||{}
if(e.type==='thread.started')thread=e.thread_id
if(e.type==='turn.completed'&&!resumed)used=require('./costs.cjs').codexUsed(e.usage)
if(i.type==='reasoning')return
if(i.type==='agent_message'&&e.type==='item.completed')note('Codex › '+i.text)
if(i.command&&e.type==='item.started')note('Run › '+i.command)
if(i.changes)note('Files › '+i.changes.map(c=>c.path).join(', '))
if(i.type==='web_search')note('Search › '+i.query)
if(e.type==='turn.failed'||e.type==='error'){let m=e.error?.message||e.message;note(m);failed=e.type==='turn.failed';limit||=/usage limit|quota|rate limit/i.test(m)}
}catch{}}
p.stdout.setEncoding('utf8').on('data',s=>{let lines=(buf+s).split('\n');buf=lines.pop();lines.forEach(line)})
p.stderr.on('data',s=>err=(err+s).slice(-1200));p.on('error',e=>note(e.message))
p.stdin.on('error',()=>{});p.stdin.end(d.prompt)
p.on('close',code=>{line(buf);job=null
if(p.pid)costs.record({name:'Codex',kind:'task',task:runId,title:'Codex task',model:d.model,used,at:launched,ms:Date.now()-launched,outcome:status==='Stopping'?'stopped':code||failed?'failed':'done'})
if(status==='Stopping'){status='Stopped';thread='';return}
if(code||failed){note(err);status=limit||/usage limit|quota|rate limit/i.test(err)?'Coffee break':'Error';thread=''}else status='Complete'})
}
function stop(){if(!job)return
if(win)execFileSync('taskkill.exe',['/PID',String(job.pid),'/T','/F'])
else process.kill(-job.pid,'SIGTERM')
status='Stopping'}
// What one assistant is doing, across tubes, the Codex terminal here and GitHub assignments in their own windows.
async function desk({action,name,model,effort}){
 if(!names.includes(name))throw Error('Unknown assistant')
 const agent=name.toLowerCase(),stopped=[],problems=[]
 if(action==='pick')talk.pick(name,await models.check(name,{model,effort}))
 else if(action==='fire'){
  if(talk.fire(name))stopped.push('its tube reply')
  const result=work.fire(name)
  try{if(name==='Codex'&&job){stop();stopped.push('its task')}}catch{problems.push('The Codex task did not stop.')}
  const ended=await jobs.stop(agent)
  const workResult=await result
  if(workResult===true)stopped.push('its work')
  else if(workResult)problems.push(workResult)
  for(const id of ended.done)stopped.push('assignment #'+id)
  for(const id of ended.unsure)problems.push('Assignment #'+id+' may still be running. Check its window.')
 }else if(action!=='view')throw Error('Unknown operation')
 const open=await jobs.list(agent)
 if(action!=='fire')for(const id of open.unsure)problems.push('Could not check whether assignment #'+id+' is still running.')
 return {name,...talk.desk(name),task:name==='Codex'&&!!job,work:work.desk(name),assignments:open.done,stopped,problem:problems.join(' ')}
}
http.createServer(async(req,res)=>{
res.setHeader('Cache-Control','no-store')
if('http://'+req.headers.host!==url){res.writeHead(403);return res.end()}
if(req.url==='/life.js'&&req.method==='GET'){
 res.setHeader('Content-Type','application/javascript')
 return res.end(fs.readFileSync(path.join(__dirname,'life.js')))
}
if(req.url==='/dialogue.js'&&req.method==='GET'){
 res.setHeader('Content-Type','application/javascript')
 try{return res.end(fs.readFileSync(path.join(__dirname,'dialogue.js')))}
 catch{res.writeHead(404);return res.end()}
}
if(req.method==='GET'&&/^\/assets\/((office|warehouse|doors|awards|Zach(Moves|Big|Breaks)?|(Codex|Gemini|Claude|Guest[123]?|Pam|DeepSeek)(Sit)?|Elevator(Shaft|Car|Gate)|Stairwell|Cat(Tree|(Black|Tabby)(Big)?)|Tommy[12]|CoffeeMaker|Screens|code|research|plans|urgent|build|priority)\.webp|poses\.js)$/.test(req.url)){
 const file=path.join(__dirname,req.url)
 try{const meta=fs.lstatSync(file);if(!meta.isFile()||meta.size>4000000)throw Error()
 const bytes=fs.readFileSync(file);res.setHeader('Content-Type',req.url.endsWith('.js')?'application/javascript':'image/webp');res.setHeader('X-Content-Type-Options','nosniff');return res.end(bytes)}
 catch{res.writeHead(404);return res.end()}
}
if(req.url==='/'&&req.method==='GET'){res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('X-Frame-Options','DENY');return res.end(fs.readFileSync(path.join(__dirname,'index.html'),'utf8').replace('LOCAL_TOKEN',key))}
if(req.headers['x-office']!==key||req.method!=='POST'||req.headers.origin!==url){res.writeHead(403);return res.end()}
try{let raw='';req.setEncoding('utf8');for await(let s of req){raw+=s;if(raw.length>50000)throw Error('Prompt too long')}
let d=JSON.parse(raw)
if(req.url==='/relay')return res.end(JSON.stringify(await require('./relay.cjs').probe(d,[exe,...prefix])))
if(req.url==='/pam')return res.end(JSON.stringify(await require('./pam.cjs').ask(d,undefined,undefined,costs.record)))
if(req.url==='/costs')return res.end(JSON.stringify(costs.view()))
if(req.url==='/talk')return res.end(JSON.stringify(talk.handle(d)))
if(req.url==='/work')return res.end(JSON.stringify(work.handle(d)))
if(req.url==='/guest')return res.end(JSON.stringify(await talk.answerGuest(d)))
if(req.url==='/usage')return res.end(JSON.stringify(await usage.check(d.name,d.again===true)))
if(req.url==='/models')return res.end(JSON.stringify(await models.list(d.name)))
if(req.url==='/desk')return res.end(JSON.stringify(await desk(d)))
if(req.url==='/github'){const known=names.find(n=>n.toLowerCase()===d.agent);d.pick=known&&talk.desk(known);try{return res.end(JSON.stringify(await require('./team.cjs').github(d)))}catch{res.writeHead(503);return res.end('GitHub unavailable')}}
if(req.url==='/run')task(d)
if(req.url==='/stop')stop()
updateClock();res.end(JSON.stringify({officeClock,clockWarning,runId,offset,version,status,log,busy:!!job,project}))}catch(e){res.writeHead(400);res.end(e.message)}
}).listen(47823,'127.0.0.1',()=>{console.log(url,version);if(win)spawn('explorer.exe',[url])})
process.on('SIGINT',()=>{try{talk.close();work.close();require('./pam.cjs').close();stop()}finally{process.exit()}})
