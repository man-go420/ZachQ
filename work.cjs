// Real work from a tube. Zach presses Start work, and one assistant changes files in its own copy of the project.
// The office commits the result and opens a draft pull request. Only Zach merges.
const fs=require('node:fs'),path=require('node:path'),{promisify}=require('node:util')
const {spawn,execFile}=require('node:child_process')
const {pickArgs}=require('./relay.cjs'),{reason,endProcess}=require('./talk.cjs'),team=require('./team.cjs')
const names=['Claude','Gemini','Codex'],signs={Claude:':) Claude',Gemini:';) Gemini',Codex:':] Codex'}
const maxText=3500,maxAnswer=3000,maxKept=20,maxWait=30*60000
const clean=s=>s.replace(/\r\n?/g,'\n').replace(/[\0-\x08\x0b-\x1f\x7f]/g,'').trim()
const active=['starting','working','publishing']

// Files may change inside the assistant's own copy only. Claude and Gemini get no commands, Codex keeps its sandbox.
function command(name,text,codex,pick={}){
 const own=name==='Gemini'&&!pick.model&&process.env.ZACHQ_GEMINI_MODEL
 const picked=[...(own?['--model',own]:[]),...pickArgs(name,pick)]
 if(name==='Claude')return ['claude',['-p','--no-session-persistence','--restricted','--strict-mcp-config','--permission-mode','acceptEdits','--tools','Read,Edit,Write,Glob,Grep',...picked,'--output-format','text',text]]
 if(name==='Gemini')return ['agy',['--sandbox','--mode','accept-edits',...picked,'-p',text]]
 return [codex[0],[...codex.slice(1),'exec','--ephemeral','--skip-git-repo-check','--sandbox','workspace-write',...picked,'--json','-']]
}
function prompt(name,id,text){
 const commands=name==='Gemini'?'Never run terminal commands, not even to list or search files: they are refused here and end your work. Use only your file reading, searching and editing tools.':'You may not be able to run commands.'
 return `You are ${name}, working for Zach on ZachQ. Zach started this work from the office. You are in your own copy of the project, on a branch for issue #${id}.
Read AGENTS.md first, then make the change below with a small, focused edit. Add or update a check in the existing test files when it makes sense. Zach asked you to build this yourself, whatever your usual role is.
Change files in this folder only. Do not commit, push or open anything on GitHub, because the office does that after you finish. Leave .github alone. ${commands} GitHub runs the tests afterwards.
If you cannot do it, for example because it needs artwork you cannot make, change nothing and say what is missing.
End with a message to Zach in plain words, under 200 words: what you changed, and what you could not check. Never claim a test you did not run.
Zach's request: ${JSON.stringify(text)}`
}
// Collects the final message. Long jobs print a lot, so only the end is kept.
function launch(bin,args,cwd,input,{started,empty}){
 return new Promise((ok,fail)=>{
  const child=spawn(bin,args,{cwd,shell:false,windowsHide:true})
  let out='',err='',last='',buffer=''
  const line=l=>{try{
   const e=JSON.parse(l)
   if(e.type==='item.completed'&&e.item?.type==='agent_message')last=e.item.text
   if(e.type==='turn.failed'||e.type==='error')err+=e.error?.message||e.message||''
  }catch{}}
  child.stdout.setEncoding('utf8').on('data',s=>{
   if(!input)return out=(out+s).slice(-200000)
   const lines=(buffer+s).split('\n');buffer=lines.pop();lines.forEach(line)
  })
  child.stderr.setEncoding('utf8').on('data',s=>err=(err+s).slice(-4000))
  child.stdin.on('error',()=>{});child.stdin.end(input)
  child.on('error',fail)
  child.on('close',code=>{
   line(buffer)
   if(code)return fail(Object.assign(Error('Stopped'),{code,stderr:err,stdout:out.slice(-4000)}))
   const answer=input&&typeof last==='string'?last:out
   if(!clean(answer))empty?.(err)
   ok(answer)
  })
  started(child)
 })
}
function create({codex=['codex'],pick=()=>({}),file=path.join(__dirname,'.zq-work.json'),exec=promisify(execFile),execute=launch,wait=maxWait}={}){
 let state={seq:0,jobs:[],events:[]},turn=Promise.resolve()
 const live=new Map()
 try{
  const old=JSON.parse(fs.readFileSync(file,'utf8'))
  if(!Number.isSafeInteger(old.seq)||!Array.isArray(old.jobs)||!Array.isArray(old.events))throw Error('Unreadable work list')
  state={seq:old.seq,jobs:old.jobs,events:old.events}
  for(const job of state.jobs)if(active.includes(job.phase)){
   const sending=job.phase==='publishing'
   job.phase='stopped'
   tell(job,'The office closed before I finished'+(job.id?' issue #'+job.id:'')+'. '+(sending?'I was sending the changes, so check GitHub for a draft pull request before you start this again.':'No pull request was opened. Start the work again if you still want it.'))
  }
 }catch(e){if(e.code!=='ENOENT')console.warn('Starting a new work list.')}

 function save(){
  try{fs.writeFileSync(file+'.tmp',JSON.stringify(state));fs.renameSync(file+'.tmp',file)}
  catch{console.warn('The work list is in memory only. Check folder write access.')}
 }
 function tell(job,text){
  state.events=[...state.events,{seq:++state.seq,name:job.name,text}].slice(-maxKept)
  save()
 }
 function phase(job,next){job.phase=next;save()}
 const view=()=>({seq:state.seq,events:state.events,jobs:state.jobs.map(({id,name,title,phase,url})=>({id,name,title,phase,url}))})
 const current=name=>state.jobs.find(j=>j.name===name&&active.includes(j.phase))
 // Two assistants can work at once, but Git changes to the shared history take turns.
 function alone(step){
  const result=turn.then(step)
  turn=result.catch(()=>{})
  return result
 }
 const helper=(op,job)=>exec(process.execPath,[path.join(__dirname,'team.cjs'),op,job.name.toLowerCase(),String(job.id)],{cwd:__dirname,windowsHide:true,timeout:180000})
 const git=async(job,...args)=>(await exec('git',['-C',job.dir,...args],{windowsHide:true,timeout:60000,maxBuffer:16*1024*1024})).stdout

 async function identity(job){
  try{if((await git(job,'config','user.email')).trim())return []}catch{}
  // Without a Git name on this computer, use the private address GitHub gives the signed-in account.
  const me=JSON.parse((await exec('gh',['api','user'],{windowsHide:true,timeout:25000})).stdout)
  return ['-c','user.name='+me.login,'-c','user.email='+me.id+'+'+me.login+'@users.noreply.github.com']
 }
 async function publish(job,answer){
  await helper('work',job)
  // Renames would list two names per entry, so ask for them as a removal and an addition.
  const changed=(await git(job,'status','--porcelain','-z','--no-renames','--untracked-files=all')).split('\0').filter(Boolean).map(x=>x.slice(3))
  if(!changed.length)return ''
  if(changed.some(f=>/^\.github\//i.test(f)))throw Error('It changed the automatic tests in .github, which only you should do.')
  await git(job,'add','-A')
  await git(job,...await identity(job),'commit','-m','Issue #'+job.id+': '+job.title+'\n\nStarted by Zach from an office tube. Not reviewed yet.\n\n'+signs[job.name])
  const url=/https:\/\/github\.com\/\S+\/pull\/\d+/.exec((await helper('publish',job)).stdout)?.[0]
  if(!url)throw Error('Check GitHub to see whether the pull request was opened.')
  job.url=url
  // The pull request is already open, so a lost note must not look like a failure.
  await team.github({action:'pull-comment',number:url.split('/').at(-1),body:answer+'\n\n'+signs[job.name]},exec).catch(()=>{})
  return url
 }
 async function run(job,text){
  const mine={child:null,stopped:false};live.set(job,mine)
  let timer,timedOut=false
  const left=()=>job.dir&&fs.existsSync(job.dir)?' Its files are still in '+job.dir+'.':''
  try{
   const issue=await team.github({action:'create',agent:job.name.toLowerCase(),title:job.title,body:text+'\n\n_Started by Zach from an office tube._'},exec)
   job.id=issue.number;job.dir=team.spec(job.name.toLowerCase(),job.id).dir;save()
   if(!mine.stopped)await alone(()=>helper('work',job))
   if(mine.stopped)return
   phase(job,'working')
   const words=prompt(job.name,job.id,text),[bin,args]=command(job.name,words,codex,job.pick)
   let answer,why=''
   try{
    answer=clean(await execute(bin,args,job.dir,job.name==='Codex'?words:'',{empty(stderr){
     if(/["']?command["']? permission.*(?:auto-denied|refused|cannot prompt)/i.test(stderr))
      why='I tried to run a terminal command, but it was refused because nobody could approve it here.'
     else if(stderr.trim())why=reason(job.name,{stderr})
    },started(c){
     mine.child=c
     timer=setTimeout(()=>{timedOut=true;endProcess(c)},wait)
    }})).slice(0,maxAnswer)
   }catch(e){
    if(!mine.stopped)throw Error(reason(job.name,Object.assign(e,{timedOut})))
   }finally{clearTimeout(timer);mine.child=null}
   if(mine.stopped)return
   phase(job,'publishing')
   const summary=answer||'No summary came back.'+(why?' '+why:'')
   const url=await alone(()=>publish(job,summary))
   if(!answer&&!url)throw Error('No answer came back and no files changed.'+(why?' '+why:''))
   job.phase='done'
   tell(job,summary+'\n\n'+(url?'Office note: draft pull request #'+url.split('/').at(-1)+' is open. Look at it on Zach’s computer.':'Office note: no files changed, so there is no pull request. Issue #'+job.id+' is still open.'))
  }catch(e){
   if(mine.stopped)return
   job.phase='failed'
   const known=e.stderr===undefined&&e.message
   tell(job,'I could not finish'+(job.id?' issue #'+job.id:' this')+'. '+(known||'A GitHub or Git step failed. Check that GitHub is signed in and reachable.')+left())
  }finally{live.delete(job)}
 }
 function start(d){
  const text=typeof d.text==='string'?clean(d.text):''
  if(!names.includes(d.to))throw Error('Choose one assistant for the work.')
  if(!text||text.length>maxText)throw Error('Describe the work in up to '+maxText+' characters.')
  if(current(d.to))throw Error(d.to+' is already working on something. Wait, or fire it first.')
  const first=text.split('\n')[0].trim()
  const job={id:0,name:d.to,title:first.length>80?first.slice(0,77).trimEnd()+'…':first,phase:'starting',url:'',dir:'',pick:pick(d.to)}
  state.jobs=[...state.jobs,job].slice(-maxKept);save()
  run(job,text)
 }
 // Publishing takes seconds and may already be on GitHub, so it is never cut off halfway.
 function fire(name,leaving){
  const job=current(name),mine=live.get(job)
  if(!mine||job.phase==='publishing')return false
  mine.stopped=true
  if(mine.child)endProcess(mine.child,leaving)
  job.phase='stopped'
  tell(job,'You stopped me'+(job.id?' on issue #'+job.id:'')+'. No pull request was opened.'+(job.dir?' Anything I changed is in '+job.dir+'.':''))
  return true
 }
 function desk(name){
  const job=current(name)
  return job?{id:job.id,phase:job.phase,title:job.title}:null
 }
 function handle(d){
  if(d.action==='start')start(d)
  else if(d.action!=='view')throw Error('Unknown operation')
  return view()
 }
 return {handle,fire,desk,close(){for(const name of names)fire(name,true)}}
}
module.exports={create,command,prompt,launch}
