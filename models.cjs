// Asks each assistant's own command which models and speeds it offers. No prompt is sent.
const {promisify}=require('node:util'),execFile=promisify(require('node:child_process').execFile)
const {ask}=require('./usage.cjs'),{efforts,pickArgs}=require('./relay.cjs'),deepseek=require('./deepseek.cjs')
const fresh=600000
const known=list=>efforts.filter(e=>(list||[]).includes(e))
const sources={
 Claude:{
  command:()=>['claude','-p','--no-session-persistence','--tools','','--input-format','stream-json','--output-format','stream-json','--verbose'],
  open:[{type:'control_request',request_id:'models',request:{subtype:'initialize'}}],
  read(m){
   if(m.type!=='control_response'||m.response?.request_id!=='models')return
   if(m.response.subtype!=='success')throw Error('Claude could not list its models. Update the claude command.')
   return m.response.response.models.filter(x=>x.value!=='default').map(x=>({id:x.value,label:x.displayName,about:x.description,efforts:known(x.supportedEffortLevels)}))
  }
 },
 Codex:{
  command:codex=>[...codex,'app-server'],
  open:[{id:1,method:'initialize',params:{clientInfo:{name:'zachq',title:'ZachQ',version:'1'}}}],
  read(m,send){
   if(m.id===1){send({method:'initialized'});send({id:2,method:'model/list',params:{}})}
   if(m.id!==2)return
   if(m.error)throw Error('Codex could not list its models. Check its sign-in.')
   return m.result.data.filter(x=>!x.hidden).map(x=>({id:x.model,label:x.displayName,about:x.description,efforts:known(x.supportedReasoningEfforts?.map(e=>e.reasoningEffort))}))
  }
 }
}
// agy lists one row per model and speed, such as "gemini-4-neon-high<tab>Gemini Neon (High)". Group them by model.
// It also offers other makers' models, which do not belong at Gemini's desk.
function geminiModels(text){
 const found=new Map()
 for(const [,id,label] of text.matchAll(/^(gemini-[\w.-]+)\t(.+?)\r?$/gm)){
  const [,base,level]=/^(.+)-(low|medium|high|xhigh|max)$/.exec(id)||[,id,'']
  const m=found.get(base)||{id:base,label:level?label.replace(/ \([^()]*\)$/,''):label,about:'',efforts:[],needsSpeed:true}
  if(level)m.efforts.push(level)
  else m.needsSpeed=false
  found.set(base,m)
 }
 return [...found.values()].map(m=>({...m,efforts:known(m.efforts)}))
}
async function query(name,codex){
 if(name==='DeepSeek')return deepseek.models
 if(name!=='Gemini')return ask(name,sources[name],codex,45000,'its models')
 try{return geminiModels((await execFile('agy',['models'],{windowsHide:true,timeout:45000})).stdout)}
 catch(e){throw Error(e.code==='ENOENT'?'The agy command is not installed on this computer.':'Gemini could not list its models. Check the agy sign-in.')}
}
function create({codex=['codex'],read=name=>query(name,codex),now=Date.now}={}){
 const kept={},pending={}
 async function list(name){
  if(!['Claude','Gemini','Codex','DeepSeek'].includes(name))throw Error('Unknown assistant')
  if(kept[name]&&now()-kept[name].at<fresh)return kept[name].answer
  return pending[name]??=(async()=>{
   try{
    const usable=m=>{try{pickArgs(name,{model:m.id});return true}catch{return false}}
    const models=(await read(name)).filter(usable)
    if(!models.length)throw Error(name+' listed no models.')
    const answer={models,efforts:known(models.flatMap(m=>m.efforts)),error:''}
    kept[name]={at:now(),answer}
    return answer
   }catch(e){return {models:[],efforts,error:e instanceof TypeError?name+' listed its models in a form the office does not know yet.':e.message}}
   finally{delete pending[name]}
  })()
 }
 // Saves only a combination the tool offers. Without a model, the speed alone is passed on.
 async function check(name,{model='',effort=''}){
  pickArgs(name,{model,effort})
  if(!model)return {model,effort}
  const {models,error}=await list(name),found=models.find(m=>m.id===model)
  if(error)throw Error(error)
  if(!found)throw Error('That model is not on the list right now. Kick again to pick another.')
  if(effort?!found.efforts.includes(effort):found.needsSpeed)throw Error('Pick a speed that this model offers.')
  return {model,effort}
 }
 return {list,check}
}
module.exports={create,geminiModels,sources}
