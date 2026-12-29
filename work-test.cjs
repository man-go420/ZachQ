// Real work from tubes, with stand-ins for the assistants and GitHub. Git runs for real in a temporary folder.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {promisify}=require('node:util'),{execFile,execFileSync}=require('node:child_process')
const {create,command,prompt,launch}=require('./work.cjs'),team=require('./team.cjs'),real=promisify(execFile)
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zq-work-test-')),pause=ms=>new Promise(ok=>setTimeout(ok,ms))
async function until(ready){for(let i=0;i<800;i++){if(ready())return;await pause(10)}throw Error('Timed out')}
let number=900,made=0
function desk(answer,options={}){
 const calls=[],folder=path.join(dir,'copy'+made++),file=path.join(dir,'w'+made+'.json')
 // The project copy is moved into the temporary folder, so the test never touches real worktrees.
 const spec=team.spec;let last
 const exec=async(bin,args,opt)=>{
  if(bin==='gh'){
   calls.push(['gh',...args.slice(0,2)].join(' '))
   if(args[0]==='api')return {stdout:'{"login":"tester","id":7}'}
   if(args[1]==='create'){assert(args.some(x=>x.startsWith('--body=')));return {stdout:'https://github.com/man-go420/ZachQ/issues/'+(++number)+'\n'}}
   last=args;return {stdout:''}
  }
  if(bin===process.execPath){
   calls.push(args[1]);assert.match(args[0],/team\.cjs$/)
   if(args[1]==='work'&&!fs.existsSync(folder)){
    fs.mkdirSync(folder);execFileSync('git',['init','-q',folder]);fs.writeFileSync(path.join(folder,'old.txt'),'old');fs.writeFileSync(path.join(folder,'.gitignore'),'.env*\n')
    execFileSync('git',['-C',folder,'add','-A']);execFileSync('git',['-C',folder,'-c','user.name=t','-c','user.email=t@t','commit','-qm','start'])
    options.prepare?.(folder)
   }
   if(args[1]==='publish'){assert.equal(execFileSync('git',['-C',folder,'status','--porcelain'],{encoding:'utf8'}),'');return {stdout:'https://github.com/man-go420/ZachQ/pull/77\n'}}
   return {stdout:''}
  }
  assert.equal(bin,'git');calls.push('git '+args.find(x=>['config','status','add','commit'].includes(x)))
  if(args.includes('diff'))await options.beforeDiff?.(folder)
  return real(bin,args,opt)
 }
 const execute=options.execute||(async(bin,args,cwd,input,hooks)=>{calls.push(bin);return answer(cwd)})
 team.spec=(...a)=>({...spec(...a),dir:folder})
 const {execute:_,...rest}=options
 return {calls,folder,file,work:create({file,exec,execute,...rest}),comment:()=>last}
}
const ended=d=>until(()=>d.work.handle({action:'view'}).jobs.every(j=>['done','failed','stopped'].includes(j.phase)))
;(async()=>{
 // Edits stay in the assistant's own copy: no assistant gets unlimited permission or a shell from the office.
 for(const name of ['Claude','Gemini','Codex']){
  const all=command(name,'Do it',['codex'],{model:'',effort:'low'})[1].join(' ')
  assert(!/dangerously|bypass|full-access|Bash/.test(all));assert(all.includes('low'))
 }
 assert(command('Claude','x',[])[1].includes('--restricted'));assert.equal(command('Codex','x',['codex'])[1].at(-1),'-')
 assert.deepEqual(command('Gemini','Do it',[])[1].slice(-2),['-p','Do it'])
 assert(prompt('Gemini',1,'Go').includes('Never run terminal commands, not even to list or search files: they are refused here and end your work. Use only your file reading, searching and editing tools.'))
 assert(!prompt('Codex',1,'Go').includes('Never run terminal commands'))
 for(const u of ['"','\\','\\"'])assert(prompt('Claude',1,u.repeat(3500/u.length)).replace(/(\\*)"/g,'$1$1\\"').length<32000)

 // One tube becomes an issue, a commit on its own branch and a draft pull request. Private files stay out.
 const ok=desk(cwd=>{fs.writeFileSync(path.join(cwd,'cat.txt'),'meow');fs.writeFileSync(path.join(cwd,'.env'),'secret');return 'I added a cat.'},{pick:()=>({effort:'high'})})
 ok.work.handle({action:'start',to:'Gemini',text:'Add a cat\nBlack one'})
 assert.equal(ok.work.desk('Gemini').phase,'starting');assert.throws(()=>ok.work.handle({action:'start',to:'Gemini',text:'More'}),/already working/)
 await ended(ok);let v=ok.work.handle({action:'view'})
 assert.equal(v.jobs[0].phase,'done');assert.equal(v.jobs[0].title,'Add a cat');assert.match(v.events[0].text,/I added a cat[^]*#77/);assert.equal(ok.work.desk('Gemini'),null)
 const files=execFileSync('git',['-C',ok.folder,'show','--stat','--format=%B'],{encoding:'utf8'})
 assert(files.includes('cat.txt')&&files.includes(';) Gemini')&&!files.includes('.env'))
 assert.match(v.events[0].text,/Files sent: "cat.txt"$/)
 assert(ok.comment().some(x=>x.includes('I added a cat.')&&x.endsWith(';) Gemini')))
 assert(!ok.calls.some(c=>/merge|ready/.test(c)))

 // Exit zero alone is not a success. Exercise both plain text and Codex's JSON stream.
 const denied='private: no output produced — a tool required the "command" permission that headless mode cannot prompt for, so it was auto-denied.'
 for(const to of ['Claude','Gemini','Codex']){
  async function trial(answer,stderr,edit,phase,message){
   const d=desk(null,{execute:(bin,args,cwd,input,hooks)=>{
    if(edit)fs.writeFileSync(path.join(cwd,'old.txt'),'new')
    const output=input?JSON.stringify({type:'item.completed',item:{type:'agent_message',text:answer}}):answer
    return launch(process.execPath,['-e',`process.stdin.resume();process.stdout.write(${JSON.stringify(output)});process.stderr.write(${JSON.stringify(stderr)})`],cwd,input,hooks)
   }})
   d.work.handle({action:'start',to,text:'Draw'});await ended(d)
   const {jobs,events}=d.work.handle({action:'view'})
   assert.equal(jobs[0].phase,phase);assert.equal(d.calls.includes('publish'),edit)
   assert.match(events[0].text,message);assert.doesNotMatch(events[0].text,/I finished/)
   assert.doesNotMatch(fs.readFileSync(d.file,'utf8'),/private|auto-denied/)
   if(edit){
    assert.match(d.comment().join(' '),/No summary came back/)
    assert.doesNotMatch(d.comment().join(' '),/private|auto-denied/)
   }
  }
  await trial('',denied,false,'failed',/no files changed[^]*terminal command[^]*refused/)
  await trial('  ','',false,'failed',/No answer came back and no files changed/)
  await trial('',denied,true,'done',/No summary came back[^]*draft pull request #77/)
  await trial('I need artwork.','private warning',false,'done',/need artwork[^]*no files changed/)
 }
 // A change to the automatic tests is held back.
 const ci=desk(cwd=>{fs.mkdirSync(path.join(cwd,'.github'));fs.writeFileSync(path.join(cwd,'.github','x.yml'),'x');return 'Done'})
 ci.work.handle({action:'start',to:'Codex',text:'Tests'});await ended(ci);v=ci.work.handle({action:'view'})
 assert.equal(v.jobs[0].phase,'failed');assert.match(v.events[0].text,/\.github/);assert(!ci.calls.includes('publish')&&!ci.calls.includes('git commit'))

 const start={action:'start',to:'Claude',text:'Go'}
 const view=d=>d.work.handle({action:'view'})
 function withheld(d){
  assert(!d.calls.includes('git commit')&&!d.calls.includes('publish')&&!d.comment())
 }
 for(const name of ['old.txt','extra.txt','.env']){
  const dirty=desk(()=>assert.fail('Ran in a dirty copy'),{prepare:cwd=>fs.writeFileSync(path.join(cwd,name),'leftover')})
  dirty.work.handle(start);await ended(dirty)
  assert.match(view(dirty).events[0].text,/not clean/);withheld(dirty)
 }
 const existing=desk(()=>assert.fail('Reused an existing copy'))
 fs.mkdirSync(existing.folder)
 existing.work.handle(start);await ended(existing)
 assert.match(view(existing).events[0].text,/fresh copy/);withheld(existing)
 // Fire can still cancel while Git checks the staged list.
 let stoppingCheck
 const checking=desk(cwd=>{fs.writeFileSync(path.join(cwd,'old.txt'),'changed');return 'Done'},{
  beforeDiff(){stoppingCheck=checking.work.fire('Claude')}
 })
 checking.work.handle(start);await ended(checking)
 assert.equal(await stoppingCheck,true);withheld(checking)
 // Catch private names even when they enter the index after git add.
 for(const name of ['server.KEY','credentials.json','id_ed25519','.env.local']){
  const held=desk(cwd=>{fs.writeFileSync(path.join(cwd,'ok.txt'),'ok');return 'Done'},{beforeDiff(cwd){
   fs.writeFileSync(path.join(cwd,name),'fixture')
   execFileSync('git',['-C',cwd,'add','-f','--',name])
  }})
  held.work.handle(start);await ended(held)
  assert.match(view(held).events[0].text,/private/);withheld(held)
 }
 // Even a successful exit after cancellation cannot send files or a partial answer.
 for(const timeout of [true,false]){
  let finish,requested=false
  const held=desk(null,{wait:timeout?10:60000,stop(){requested=true;return false},
   execute(bin,args,cwd,input,{started}){
    fs.writeFileSync(path.join(cwd,'old.txt'),'partial')
    started({});return new Promise(resolve=>{finish=resolve})
   }})
  held.work.handle(start);await until(()=>finish)
  if(!timeout)assert.match(await held.work.fire('Claude'),/could not confirm/)
  await until(()=>requested&&view(held).events.length)
  assert.match(view(held).events[0].text,/blocked/)
  assert.equal(held.work.desk('Claude').phase,'working')
  assert.throws(()=>held.work.handle(start),/already working/)
  finish('partial answer');await ended(held)
  assert.equal(view(held).jobs[0].phase,timeout?'failed':'stopped')
  assert.equal(held.work.desk('Claude'),null)
  assert(!JSON.stringify(view(held)).includes('partial answer'));withheld(held)
 }
 const signal=desk(null,{execute(bin,args,cwd,input,hooks){
  fs.writeFileSync(path.join(cwd,'old.txt'),'partial')
  return launch(process.execPath,['-e',"process.stdout.write('partial',()=>process.kill(process.pid,'SIGTERM'))"],cwd,input,hooks)
 }})
 signal.work.handle(start);await ended(signal)
 assert.equal(view(signal).jobs[0].phase,'failed');withheld(signal)
 // A failure is explained without showing raw output.
 const bad=desk(()=>{throw Object.assign(Error('x'),{stderr:'private usage limit'})});bad.work.handle({action:'start',to:'Codex',text:'Go'});await ended(bad)
 v=bad.work.handle({action:'view'});assert.match(v.events[0].text,/out of usage/);assert(!v.events[0].text.includes('private'))

 // Fire ends a real process, and nothing is published afterwards.
 const stub=path.join(dir,'codex.js'),pidFile=path.join(dir,'pid')
 fs.writeFileSync(stub,'require("fs").writeFileSync('+JSON.stringify(pidFile)+',String(process.pid));setInterval(()=>{},1000)')
 const slow=desk(null,{codex:[process.execPath,stub],execute:launch});slow.work.handle({action:'start',to:'Codex',text:'Wait'})
 await until(()=>fs.existsSync(pidFile)&&fs.readFileSync(pidFile,'utf8'));const pid=+fs.readFileSync(pidFile,'utf8')
 assert.equal(slow.work.fire('Claude'),false)
 const stopping=slow.work.fire('Codex')
 assert.equal(slow.work.desk('Codex').phase,'working')
 assert.equal(await stopping,true)
 await until(()=>{try{process.kill(pid,0);return false}catch{return true}});await pause(50)
 v=slow.work.handle({action:'view'});assert.equal(v.jobs[0].phase,'stopped');assert.equal(v.events.length,1);assert(!slow.calls.includes('publish'))

 // A real process reports its last message. Closing the office midway is reported after a restart.
 fs.writeFileSync(stub,"process.stdin.resume().on('end',()=>{for(const text of ['Looking','Finished'])console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text}}))})")
 assert.equal(await launch(process.execPath,[stub],dir,'go',{started(){}}),'Finished')
 const saved=JSON.parse(fs.readFileSync(slow.file,'utf8'));saved.jobs[0].phase='working';fs.writeFileSync(slow.file,JSON.stringify(saved))
 v=create({file:slow.file,execute:()=>assert.fail('Started alone')}).handle({action:'view'});assert.equal(v.jobs[0].phase,'stopped');assert.match(v.events.at(-1).text,/office closed/)
 saved.jobs[0].phase='publishing';fs.writeFileSync(slow.file,JSON.stringify(saved))
 assert.match(create({file:slow.file}).handle({action:'view'}).events.at(-1).text,/check GitHub/)
 for(const d of [{to:'Everyone',text:'x'},{to:'Codex',text:' '},{to:'Codex',text:'x'.repeat(3501)}])assert.throws(()=>slow.work.handle({action:'start',...d}))
 console.log('Passed: work tubes, clean copy, staged files, draft pull request, failures, signals, timeout, fire and restart.')
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:4}))
