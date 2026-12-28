// A fixed diagnostic, never a general-purpose command endpoint.
const {execFile}=require('node:child_process')
const {promisify}=require('node:util')
const fs=require('node:fs/promises'), os=require('node:os'), path=require('node:path')
const names=['Gemini','Claude','Codex']
function request(name,code,from){
 if(!names.includes(name)||!['Zach',...names].includes(from)||from===name||typeof code!=='string'||!/^[0-9a-f]{12}$/.test(code))throw Error('Invalid relay')
 const sign={Gemini:';) Gemini',Claude:':) Claude',Codex:':] Codex'}[name]
 return 'ZachQ relay from '+from+' to '+name+'. Return exactly the line in quotes, including your name. No tools or extra text. "ZQ-'+code+' RECEIVED '+sign+'"'
}
// How hard an assistant thinks, which is what decides its speed. Empty keeps the tool's own setting.
function effortArgs(name,effort){
 if(!effort)return []
 if(!['low','high'].includes(effort))throw Error('Unknown speed')
 return name==='Codex'?['-c','model_reasoning_effort="'+effort+'"']:['--effort',effort]
}
function command(name,prompt,codex,effort=''){
 const speed=effortArgs(name,effort)
 if(name==='Claude')return ['claude',['-p','--no-session-persistence','--tools','','--output-format','text',...speed,prompt]]
 if(name==='Gemini')return ['agy',['--sandbox','--mode','plan',...(process.env.ZACHQ_GEMINI_MODEL?['--model',process.env.ZACHQ_GEMINI_MODEL]:[]),...speed,'-p',prompt]]
 // The server already located Codex, including npm installs that Windows cannot start by name.
 return [codex[0],[...codex.slice(1),'exec','--ephemeral','--skip-git-repo-check','--sandbox','read-only',...speed,'--json','-']]
}
let busy=false
async function probe(data,codex=['codex'],execute=invoke){
 const {name,code,from}=data,prompt=request(name,code,from)
 if(busy)return {error:'Another check is in progress.'}
 busy=true
 let cwd
 try{
  cwd=await fs.mkdtemp(path.join(os.tmpdir(),'zq-check-'))
  const [bin,args]=command(name,prompt,codex)
  const answer=await execute(bin,args,cwd,name==='Codex'?prompt:'')
  return {answer:answer.trim().slice(0,200)}
 }catch(e){
  const tool={Claude:'claude',Gemini:'agy',Codex:'codex'}[name]
  return {error:e.code==='ENOENT'?tool+' was not found on PATH. Use the manual option.':e.killed?'Timed out. Use the manual option.':/read-only file system/i.test(e.stderr||'')?'CLI state folder is read-only.':tool+' could not reply. Check local sign-in, model and quota.'}
 }finally{busy=false;if(cwd)await fs.rm(cwd,{recursive:true,force:true}).catch(()=>{})}
}
async function invoke(bin,args,cwd,input,{timeout=75000,started}={}){
 const task=promisify(execFile)(bin,args,{cwd,shell:false,windowsHide:true,timeout,maxBuffer:1024*1024})
 started?.(task.child)
 task.child.stdin.on('error',()=>{})
 task.child.stdin.end(input)
 const {stdout}=await task
 if(!input)return stdout
 let answer=''
 for(const line of stdout.split('\n')){
  if(!line.trim())continue
  const event=JSON.parse(line)
  if(event.type==='item.completed'&&event.item?.type==='agent_message')answer=event.item.text
 }
 return answer
}
module.exports={probe,request,command,effortArgs,invoke}
