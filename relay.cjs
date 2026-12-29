// A fixed diagnostic, never a general-purpose command endpoint.
const {execFile}=require('node:child_process')
const {promisify}=require('node:util')
const fs=require('node:fs/promises'), os=require('node:os'), path=require('node:path')
const {readReply,codexUsed}=require('./costs.cjs'),deepseek=require('./deepseek.cjs')
const names=['Gemini','Claude','Codex']
function request(name,code,from){
 if(!names.includes(name)||!['Zach',...names].includes(from)||from===name||typeof code!=='string'||!/^[0-9a-f]{12}$/.test(code))throw Error('Invalid relay')
 const sign={Gemini:';) Gemini',Claude:':) Claude',Codex:':] Codex'}[name]
 return 'ZachQ relay from '+from+' to '+name+'. Return exactly the line in quotes, including your name. No tools or extra text. "ZQ-'+code+' RECEIVED '+sign+'"'
}
const efforts=['low','medium','high','xhigh','max']
// The model and speed Zach picked. An empty choice keeps the tool's own setting.
function pickArgs(name,{model='',effort=''}={}){
 if(typeof model!=='string'||model&&!/^[A-Za-z0-9][\w .:()\[\]-]{0,79}$/.test(model))throw Error('Unknown model')
 if(effort&&!efforts.includes(effort))throw Error('Unknown speed')
 if(name==='DeepSeek'){deepseek.body('',model,effort);return [model,effort]}
 // agy names a speed as the end of the model, such as gemini-4-neon-high.
 if(name==='Gemini'&&model)return ['--model',effort?model+'-'+effort:model]
 const codex=name==='Codex'
 return [...(model?[codex?'-m':'--model',model]:[]),...(effort?codex?['-c','model_reasoning_effort="'+effort+'"']:['--effort',effort]:[])]
}
function command(name,prompt,codex,pick={}){
 // A model picked in the office wins over the one set for the whole computer.
 const own=name==='Gemini'&&!pick.model&&process.env.ZACHQ_GEMINI_MODEL
 const picked=[...(own?['--model',own]:[]),...pickArgs(name,pick)]
 if(name==='Claude')return ['claude',['-p','--no-session-persistence','--tools','','--output-format','json',...picked,prompt]]
 if(name==='Gemini')return ['agy',['--sandbox','--mode','plan','--output-format','json',...picked,'-p',prompt]]
 // The prompt goes in through stdin and the key is read inside, so neither shows in the list of running programs.
 if(name==='DeepSeek')return [process.execPath,[require.resolve('./deepseek.cjs'),'ask',...picked]]
 // The server already located Codex, including npm installs that Windows cannot start by name.
 return [codex[0],[...codex.slice(1),'exec','--ephemeral','--skip-git-repo-check','--sandbox','read-only',...picked,'--json','-']]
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
  const answer=await execute(bin,args,cwd,name==='Codex'?prompt:'',{name})
  const expected='ZQ-'+code+' RECEIVED '+{Gemini:';) Gemini',Claude:':) Claude',Codex:':] Codex'}[name]
  if(typeof answer!=='string'||answer.trim()!==expected)return {error:'Unexpected relay reply.'}
  return {answer:expected}
 }catch(e){
  const tool={Claude:'claude',Gemini:'agy',Codex:'codex'}[name]
  return {error:e.code==='ENOENT'?tool+' was not found on PATH. Use the manual option.':e.killed?'Timed out. Use the manual option.':/read-only file system/i.test(e.stderr||'')?'CLI state folder is read-only.':tool+' could not reply. Check local sign-in, model and quota.'}
 }finally{busy=false;if(cwd)await fs.rm(cwd,{recursive:true,force:true}).catch(()=>{})}
}
// Returns the words only. What the run used goes to used(), also when it failed.
async function invoke(bin,args,cwd,input,{timeout=75000,started,name,used}={}){
 const task=promisify(execFile)(bin,args,{cwd,shell:false,windowsHide:true,timeout,maxBuffer:1024*1024})
 started?.(task.child)
 task.child.stdin.on('error',()=>{})
 task.child.stdin.end(input)
 const json=['Claude','Gemini','DeepSeek'].includes(name)
 let stdout
 try{({stdout}=await task)}catch(e){
  if(json){
   const reply=readReply(name,e.stdout)
   used?.(reply.used)
   // Only the error itself, because the rest of the JSON has words like model and usage in it.
   e.stdout=reply.error||reply.answer
  }else if(input)for(const line of String(e.stdout||'').split('\n'))noteUse(line,used)
  throw e
 }
 if(json){
  const reply=readReply(name,stdout)
  used?.(reply.used)
  if(reply.error)throw Object.assign(Error('The assistant reported an error.'),{stdout:reply.error,stderr:''})
  return reply.answer
 }
 if(!input)return stdout
 let answer=''
 for(const line of stdout.split('\n')){
  if(!line.trim())continue
  const event=JSON.parse(line)
  if(event.type==='item.completed'&&event.item?.type==='agent_message')answer=event.item.text
  if(event.type==='turn.completed')used?.(codexUsed(event.usage))
 }
 return answer
}
function noteUse(line,used){
 try{const event=JSON.parse(line);if(event.type==='turn.completed')used?.(codexUsed(event.usage))}catch{}
}
module.exports={probe,request,command,efforts,pickArgs,invoke}
