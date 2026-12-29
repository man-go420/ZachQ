// What each assistant used, run by run. Kept on this computer only, without prompts, replies, keys or folder paths.
const fs=require('node:fs'),path=require('node:path')
const maxRuns=1000,ranges={today:1,week:7,month:30,all:Infinity}
const kinds=['tube','guest','work','pam','task'],outcomes=['done','failed','stopped','timeout']
// billed: the provider's reply gave the charge. calculated: pay per use, worked out from published prices.
// estimate: covered by a plan, so this is only what the same tokens cost at list prices. unknown: not reported.
const bases=['billed','calculated','estimate','unknown']
const parts=['input','cached','write','output']

// List prices in dollars per million tokens. An unlisted model is never guessed.
// OpenAI charges more for single requests above 272,000 tokens. The office only sees totals, so it uses the normal price.
const pricesChecked='2026-12-28'
const halfUntil2027=at=>at<Date.UTC(2027,0,1)?.5:1
// DeepSeek doubles its prices on weekdays from 01:00 to 04:00 and 06:00 to 10:00 UTC. Chinese holidays are not known here.
function deepSeekPeak(at){
 const d=new Date(at),h=d.getUTCHours()
 return d.getUTCDay()%6&&(h>=1&&h<4||h>=6&&h<10)?2:1
}
const prices={
 // https://developers.openai.com/docs/pricing
 'gpt-6.3-astra':{input:8,cached:.4,write:10,output:40},
 'gpt-6.2-sol':{input:2,cached:.1,write:2.5,output:10},
 'gpt-6.1-terra':{input:1,cached:.05,write:1.25,output:5},
 'gpt-6-luna':{input:.1,cached:.01,write:.125,output:.5},
 // https://aistudio.google.com/docs/pricing
 'gemini-4-carbon':{input:4,cached:.2,output:20},
 'gemini-4-neon':{input:3,cached:.15,output:15},
 'gemini-4-hydrogen':{input:1.5,cached:.075,output:7.5},
 'gemini-helium':{input:1.5,cached:.075,output:7.5},
 'gemini-3.8-flash':{input:1.5,cached:.15,output:7.5,factor:halfUntil2027},
 'gemini-3.6-flash':{input:1.5,cached:.15,output:7.5,factor:halfUntil2027},
 // https://api-docs.deepseek.com/quick_start/pricing
 'deepseek-flash':{input:.15,cached:.003,output:.6,factor:deepSeekPeak,payPerUse:true},
 'deepseek-v4-pro':{input:.66,cached:.022,output:1.98,factor:deepSeekPeak,payPerUse:true}
}
function price(model,tokens,at,table=prices){
 // agy names a speed as the end of the model, such as gemini-4-neon-high.
 const name=[model,String(model).replace(/-(low|medium|high|xhigh|max)$/,'')].find(n=>Object.hasOwn(table,n))
 if(!name||!tokens)return {usd:null,basis:'unknown'}
 const row=table[name],sum=parts.reduce((n,k)=>n+tokens[k]*(row[k]??row.input),0)
 return {usd:sum*(row.factor?.(at)??1)/1e6,basis:row.payPerUse?'calculated':'estimate'}
}

const count=n=>Number.isSafeInteger(n)&&n>=0?n:0
const money=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0
function tokensOf(t){
 const found=t&&Object.fromEntries(parts.map(k=>[k,count(t[k])]))
 return found&&parts.some(k=>found[k])?found:null
}
// Claude's own estimate covers its helpers too, which its plain usage field leaves out.
function claudeUsed(r){
 const models=Object.entries(r.modelUsage||{}),sum=k=>models.reduce((n,[,m])=>n+count(m[k]),0)
 const tokens=tokensOf({input:sum('inputTokens'),cached:sum('cacheReadInputTokens'),write:sum('cacheCreationInputTokens'),output:sum('outputTokens')})
 if(!tokens)return null
 const main=models.sort((a,b)=>(b[1].costUSD||0)-(a[1].costUSD||0))[0][0]
 const known=money(r.total_cost_usd)&&r.total_cost_usd>0&&!models.some(([,m])=>m.costBasis==='unknown')
 return {model:main,tokens,...(known?{usd:r.total_cost_usd,basis:'estimate'}:{})}
}
// The total shows whether thinking and cached tokens are already inside the other two numbers.
function geminiUsed(u){
 if(!u)return null
 const [input,output,thinking,cached,total]=['input_tokens','output_tokens','thinking_tokens','cache_read_tokens','total_tokens'].map(k=>count(u[k]))
 const apart=[[0,0],[thinking,0],[0,cached],[thinking,cached]].find(([t,c])=>input+output+t+c===total)
 if(!apart)return total?{total}:null
 const tokens=tokensOf({input:apart[1]?input:Math.max(0,input-cached),cached,output:output+apart[0]})
 return tokens&&{tokens}
}
function codexUsed(u){
 if(!u)return null
 const cached=count(u.cached_input_tokens),write=count(u.cache_write_input_tokens)
 const tokens=tokensOf({input:Math.max(0,count(u.input_tokens)-cached-write),cached,write,output:count(u.output_tokens)})
 return tokens&&{tokens}
}
function deepSeekUsed(r){
 const u=r.usage
 if(!u)return null
 const cached=count(u.prompt_cache_hit_tokens),input=u.prompt_cache_miss_tokens===undefined?Math.max(0,count(u.prompt_tokens)-cached):count(u.prompt_cache_miss_tokens)
 const tokens=tokensOf({input,cached,output:count(u.completion_tokens)})
 return tokens&&{model:short(r.model,80),tokens}
}
// Reads the JSON that claude, agy and deepseek.cjs print. Plain text still counts as an answer, but its use is then not reported.
function readReply(name,stdout){
 const raw=String(stdout||'').trim()
 let r
 try{r=JSON.parse(raw);if(Array.isArray(r))r=r.filter(m=>m?.type==='result').at(-1)}catch{}
 if(!r||typeof r!=='object')return /^[{[]/.test(raw)?{answer:'',error:'The reply could not be read.',used:null}:{answer:raw,error:'',used:null,plain:true}
 if(name==='DeepSeek')return {answer:typeof r.answer==='string'?r.answer:'',error:typeof r.error==='string'?r.error:'',used:deepSeekUsed(r)}
 const claude=name==='Claude',text=claude?r.result:r.response
 const answer=typeof text==='string'?text:''
 const failed=claude?r.is_error===true:!!r.error||/error|fail/i.test(r.status||'')
 const why=claude?answer||String(r.subtype||''):typeof r.error==='string'?r.error:JSON.stringify(r.error||r.status||'')
 return {answer:failed?'':answer,error:failed?why||'Failed':'',used:claude?claudeUsed(r):geminiUsed(r.usage)}
}

const day=at=>{const d=new Date(at);return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('-')}
const short=(s,max)=>typeof s==='string'?s.replace(/[\0-\x1f\x7f]+/g,' ').trim().slice(0,max):''
const total=run=>run.tokens?parts.reduce((n,k)=>n+run.tokens[k],0):run.total||0

function create({file=path.join(__dirname,'.zq-costs.json'),now=Date.now,table=prices}={}){
 // Daily totals are kept for good. The runs themselves are only kept for the list of tasks.
 let state={runs:[],days:{}},earlier='',unsaved=false
 try{
  const old=JSON.parse(fs.readFileSync(file,'utf8'))
  const sound=Array.isArray(old.runs)&&old.runs.every(r=>r&&typeof r.name==='string'&&Number.isFinite(r.at)&&bases.includes(r.basis))
   &&old.days&&Object.values(old.days).every(d=>d&&Object.values(d).every(t=>t&&bases.every(b=>money(t[b]?.runs)&&money(t[b].usd)&&money(t[b].tokens))))
  if(!sound)throw Error('Unreadable cost record')
  state={runs:old.runs,days:old.days}
 }catch(e){
  if(e.code!=='ENOENT'){
   earlier='The earlier record could not be read, so this one starts again.'
   // Set it aside rather than write over it.
   try{fs.renameSync(file,file.replace(/(\.json)?$/,'-damaged.json'))}catch{}
  }
 }
 function save(){
  try{fs.writeFileSync(file+'.tmp',JSON.stringify(state));fs.renameSync(file+'.tmp',file);unsaved=false}
  catch{unsaved=true}
 }
 // Never throws, so keeping the books cannot stop an assistant.
 function record(d){
  try{
   const name=short(d.name,30),used=d.used||{},at=Number.isFinite(d.at)?d.at:now()
   if(!/^[A-Z][\w .-]*$/.test(name))return false
   const model=short(used.model||d.model,80),tokens=tokensOf(used.tokens)
   const known=money(used.usd)&&['billed','calculated','estimate'].includes(used.basis)
   const cost=known?{usd:used.usd,basis:used.basis}:price(model,tokens,at,table)
   const run={task:short(d.task,60),name,kind:kinds.includes(d.kind)?d.kind:'task',title:short(d.title,100),issue:count(d.issue),model,at,
    ms:Math.round(money(d.ms)?d.ms:0),outcome:outcomes.includes(d.outcome)?d.outcome:'done',tokens,total:tokens?0:count(used.total),...cost}
   state.runs.push(run)
   state.runs=state.runs.slice(-maxRuns)
   const row=(state.days[day(at)]??={})[name]??=Object.fromEntries(bases.map(b=>[b,{runs:0,usd:0,tokens:0}]))
   row[run.basis].runs++;row[run.basis].usd+=run.usd||0;row[run.basis].tokens+=total(run)
   save()
   return true
  }catch{return false}
 }
 // Real charges and plan estimates stay in separate columns.
 function totals(days){
  const start=new Date(now()),sums={}
  start.setHours(0,0,0,0)
  if(Number.isFinite(days))start.setDate(start.getDate()-days+1)
  for(const [date,names] of Object.entries(state.days)){
   if(Number.isFinite(days)&&date<day(start))continue
   for(const [name,row] of Object.entries(names)){
    const sum=sums[name]??={name,runs:0,tokens:0,estimate:0,charged:0,unknown:0}
    for(const b of bases){sum.runs+=row[b].runs;sum.tokens+=row[b].tokens}
    sum.estimate+=row.estimate.usd;sum.charged+=row.billed.usd+row.calculated.usd;sum.unknown+=row.unknown.runs
   }
  }
  return Object.values(sums).sort((a,b)=>a.name.localeCompare(b.name))
 }
 function view(){
  return {runs:[...state.runs].reverse(),totals:Object.fromEntries(Object.entries(ranges).map(([k,days])=>[k,totals(days)])),pricesChecked,warning:unsaved?'These numbers are in memory only. Check folder write access.':earlier}
 }
 return {record,view}
}
module.exports={create,price,readReply,codexUsed}
