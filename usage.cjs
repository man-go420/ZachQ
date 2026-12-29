// Asks each assistant's own command how much of its plan is left. No prompt is sent, so asking uses none of it.
// The commands use their existing sign-in. This file never reads keys or sign-in files.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {spawn}=require('node:child_process')
const {endProcess}=require('./talk.cjs')
const fresh=180000
const left=used=>Math.max(0,Math.min(100,Math.round((100-used)*10)/10))
const when=v=>{const t=typeof v==='number'?v*1000:Date.parse(v);return Number.isFinite(t)?t:null}
function span(minutes){
 if(minutes===10080)return 'Weekly limit'
 if(minutes===1440)return 'Daily limit'
 return minutes%60?minutes+'-minute limit':minutes/60+'-hour limit'
}
function claudeLimits(reply){
 if(!reply.rate_limits_available)throw Error('This Claude sign-in has no plan limits to report.')
 const r=reply.rate_limits||{}
 const rows=[['5-hour limit',r.five_hour],['Weekly limit',r.seven_day],['Weekly Opus limit',r.seven_day_opus],['Weekly Sonnet limit',r.seven_day_sonnet],
  ...(r.model_scoped||[]).map(m=>['Weekly '+m.display_name+' limit',m])]
 return rows.filter(([,w])=>Number.isFinite(w?.utilization)).map(([label,w])=>({label,left:left(w.utilization),resetsAt:when(w.resets_at)}))
}
function codexLimits(reply){
 const groups=Object.values(reply.rateLimitsByLimitId||{}).filter(Boolean)
 return (groups.length?groups:[reply.rateLimits]).flatMap(g=>[g?.primary,g?.secondary].filter(w=>Number.isFinite(w?.usedPercent)).map(w=>({
  label:(g.limitName?g.limitName+' · ':'')+(w.windowDurationMins?span(w.windowDurationMins):'Limit'),left:left(w.usedPercent),resetsAt:w.resetsAt?when(w.resetsAt):null
 })))
}
function geminiLimits(data){
 // The same plan can also cover other makers' models, which Gemini's desk does not use.
 return (data?.groups||[]).flatMap(g=>g.buckets||[]).filter(b=>/^gemini-/.test(b.id)&&Number.isFinite(b.remaining_fraction)).map(b=>({
  label:{weekly:'Weekly limit','5h':'5-hour limit'}[b.window]||String(b.name).replace(/ Remaining$/,''),left:left(100-b.remaining_fraction*100),resetsAt:b.reset_time?when(b.reset_time):null
 }))
}
// Each entry writes its opening lines, then reads JSON lines until one of them is the answer.
const sources={
 Claude:{
  command:()=>['claude','-p','--no-session-persistence','--tools','','--input-format','stream-json','--output-format','stream-json','--verbose'],
  open:[{type:'control_request',request_id:'usage',request:{subtype:'get_usage',skip_behaviors:true}}],
  read(m){
   if(m.type!=='control_response'||m.response?.request_id!=='usage')return
   if(m.response.subtype!=='success')throw Error('Claude could not report its usage. Update the claude command.')
   return claudeLimits(m.response.response)
  }
 },
 Gemini:{
  command:()=>['agy','usage','--json'],
  open:[],
  read(m){
   if(m.status&&m.status!=='SUCCESS')throw Error('Gemini could not report its usage. Check the agy sign-in.')
   if(m.command?.name==='usage')return geminiLimits(m.command.data)
  }
 },
 // Pay per use, so there is money left instead of a plan. Asking is free.
 DeepSeek:{
  command:()=>[process.execPath,require.resolve('./deepseek.cjs'),'balance'],
  open:[],
  read(m){
   if(m.error)throw Error(m.error)
   if(m.balances)return m.balances.map(b=>({label:'Money left',money:b.total,currency:b.currency,resetsAt:null}))
  }
 },
 Codex:{
  command:codex=>[...codex,'app-server'],
  open:[{id:1,method:'initialize',params:{clientInfo:{name:'zachq',title:'ZachQ',version:'1'}}}],
  read(m,send){
   if(m.id===1){send({method:'initialized'});send({id:2,method:'account/rateLimits/read',params:{excludeResetCreditDetails:true}})}
   if(m.id!==2)return
   if(m.error)throw Error(/authenticat/i.test(m.error.message)?'Sign in by running codex in a terminal, then try again.':'Codex could not report its usage. Update the codex command.')
   return codexLimits(m.result)
  }
 }
}
// Starts a command that answers in JSON lines, and ends it as soon as it has.
function ask(name,{command,open,read},codex,wait=45000,subject='its usage'){
 const [bin,...args]=command(codex)
 const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'zq-usage-'))
 return new Promise((ok,fail)=>{
  const child=spawn(bin,args,{cwd,shell:false,windowsHide:true})
  let buf='',over=false
  const finish=(e,value)=>{
   if(over)return
   over=true;clearTimeout(timer)
   if(child.pid&&child.exitCode===null)endProcess(child)
   e?fail(e):ok(value)
  }
  const timer=setTimeout(()=>finish(Error(name+' took too long to report '+subject+'.')),wait)
  const send=m=>child.stdin.write(JSON.stringify(m)+'\n')
  child.on('error',e=>finish(Error(e.code==='ENOENT'?`The ${bin} command is not installed on this computer.`:`The ${bin} command could not start.`)))
  child.on('close',()=>{buf+='\n';take('');finish(Error(name+' did not report '+subject+'. Check its sign-in.'));fs.rm(cwd,{recursive:true,force:true,maxRetries:3},()=>{})})
  child.stdin.on('error',()=>{});child.stderr.resume()
  child.stdout.setEncoding('utf8').on('data',take)
  function take(s){
   const lines=(buf+s).split('\n');buf=lines.pop()
   for(const l of lines){
    if(over)return
    let m;try{m=JSON.parse(l)}catch{continue}
    try{const found=read(m,send);if(found)finish(null,found)}catch(e){finish(e)}
   }
  }
  open.forEach(send)
  if(!open.length)child.stdin.end()
 })
}
function create({codex=['codex'],query=(name)=>ask(name,sources[name],codex),now=Date.now}={}){
 const known={},pending={}
 // A failed check keeps the last real numbers with their own time, next to the reason.
 async function check(name,again=false){
  if(!Object.hasOwn(sources,name))throw Error('Unknown assistant')
  const old=known[name]
  if(!again&&old&&!old.error&&now()-old.checkedAt<fresh)return old
  return pending[name]??=(async()=>{
   try{
    const limits=await query(name)
    known[name]={name,checkedAt:now(),limits,error:limits.length?'':name+' reported no limits.'}
   }catch(e){known[name]={name,checkedAt:old?.checkedAt||0,limits:old?.limits||[],error:e.message}}
   finally{delete pending[name]}
   return known[name]
  })()
 }
 return {check}
}
module.exports={create,ask,sources,claudeLimits,codexLimits,geminiLimits}
