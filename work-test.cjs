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
   }
   if(args[1]==='publish'){assert.equal(execFileSync('git',['-C',folder,'status','--porcelain'],{encoding:'utf8'}),'');return {stdout:'https://github.com/man-go420/ZachQ/pull/77\n'}}
   return {stdout:''}
  }
  assert.equal(bin,'git');calls.push('git '+args.find(x=>['config','status','add','commit'].includes(x)))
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
 for(const u of ['"','\\','\\"'])assert(prompt('Claude',1,u.repeat(3500/u.length)).replace(/(\\*)"/g,'$1$1\\"').length<32000)

 // One tube becomes an issue, a commit on its own branch and a draft pull request. Private files stay out.
 const ok=desk(cwd=>{fs.writeFileSync(path.join(cwd,'cat.txt'),'meow');fs.writeFileSync(path.join(cwd,'.env'),'secret');return 'I added a cat.'},{pick:()=>({effort:'high'})})
 ok.work.handle({action:'start',to:'Gemini',text:'Add a cat\nBlack one'})
 assert.equal(ok.work.desk('Gemini').phase,'starting');assert.throws(()=>ok.work.handle({action:'start',to:'Gemini',text:'More'}),/already working/)
 await ended(ok);let v=ok.work.handle({action:'view'})
 assert.equal(v.jobs[0].phase,'done');assert.equal(v.jobs[0].title,'Add a cat');assert.match(v.events[0].text,/I added a cat[^]*#77/);assert.equal(ok.work.desk('Gemini'),null)
 const files=execFileSync('git',['-C',ok.folder,'show','--stat','--format=%B'],{encoding:'utf8'})
 assert(files.includes('cat.txt')&&files.includes(';) Gemini')&&!files.includes('.env'))
 assert(ok.comment().some(x=>x.includes('I added a cat.')&&x.endsWith(';) Gemini')))
 assert(!ok.calls.some(c=>/merge|ready/.test(c)))

 // No changes means no pull request. A change to the automatic tests is held back.
 const none=desk(()=>'I need artwork.');none.work.handle({action:'start',to:'Claude',text:'Draw'});await ended(none)
 assert(!none.calls.includes('publish'));assert.match(none.work.handle({action:'view'}).events[0].text,/need artwork[^]*no files changed/)
 const ci=desk(cwd=>{fs.mkdirSync(path.join(cwd,'.github'));fs.writeFileSync(path.join(cwd,'.github','x.yml'),'x');return 'Done'})
 ci.work.handle({action:'start',to:'Codex',text:'Tests'});await ended(ci);v=ci.work.handle({action:'view'})
 assert.equal(v.jobs[0].phase,'failed');assert.match(v.events[0].text,/\.github/);assert(!ci.calls.includes('publish')&&!ci.calls.includes('git commit'))

 // A failure is explained without showing raw output.
 const bad=desk(()=>{throw Object.assign(Error('x'),{stderr:'private usage limit'})});bad.work.handle({action:'start',to:'Codex',text:'Go'});await ended(bad)
 v=bad.work.handle({action:'view'});assert.match(v.events[0].text,/out of usage/);assert(!v.events[0].text.includes('private'))

 // Fire ends a real process, and nothing is published afterwards.
 const stub=path.join(dir,'codex.js'),pidFile=path.join(dir,'pid')
 fs.writeFileSync(stub,'require("fs").writeFileSync('+JSON.stringify(pidFile)+',String(process.pid));setInterval(()=>{},1000)')
 const slow=desk(null,{codex:[process.execPath,stub],execute:launch});slow.work.handle({action:'start',to:'Codex',text:'Wait'})
 await until(()=>fs.existsSync(pidFile)&&fs.readFileSync(pidFile,'utf8'));const pid=+fs.readFileSync(pidFile,'utf8')
 assert.equal(slow.work.fire('Claude'),false);assert.equal(slow.work.fire('Codex'),true)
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
 console.log('Passed: work tubes, own copy, draft pull request, private files, no changes, failures, fire and restart.')
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:4}))
