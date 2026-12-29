// DeepSeek has no command line tool, so this file is one. It is the only code that reads the key.
// The key stays in Zach's user folder, outside the project. It is never printed, logged, or sent anywhere but DeepSeek.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const site='https://api.deepseek.com'
const keyFile=()=>path.join(os.homedir(),'.zachq','deepseek-key.txt')
const keyShape=/^sk-[\w-]{16,200}$/
const models=[
 {id:'deepseek-flash',label:'DeepSeek Flash',about:'Fast and cheapest',efforts:['low','high','max']},
 {id:'deepseek-v4-pro',label:'DeepSeek V4 Pro',about:'Stronger, costs about four times as much',efforts:['low','high','max']}
]
// Thinking is billed too, so each speed has its own ceiling on what one reply can cost.
const ceilings={'':1500,low:4000,high:8000,max:16000}
function readKey(file=keyFile()){
 try{const key=fs.readFileSync(file,'utf8').trim();return keyShape.test(key)?key:''}catch{return ''}
}
const ready=file=>!!readKey(file)
function saveKey(key,file=keyFile()){
 if(!keyShape.test(key))throw Error('That does not look like a DeepSeek key. It starts with sk- and has no spaces.')
 fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700})
 fs.writeFileSync(file,key+'\n',{mode:0o600});fs.chmodSync(file,0o600)
}
// Our own words only. What DeepSeek writes in an error can repeat part of the key.
function problem(status){
 return {400:'DeepSeek did not accept the request.',401:'DeepSeek did not accept the key. Run DeepSeek-key.cmd and paste it again.',402:'The DeepSeek account is out of money.',
  422:'DeepSeek did not accept the request.',429:'DeepSeek is getting too many requests. Try again in a minute.'}[status]||(status>=500?'DeepSeek is busy or down. Try again later.':'DeepSeek could not answer.')
}
async function call(route,body,{key=readKey(),request=fetch}={}){
 if(!key)throw Error('DeepSeek has no key yet. Run DeepSeek-key.cmd in the ZachQ folder.')
 let r
 // A redirect is refused, so the key cannot follow one to another site.
 try{r=await request(site+route,{method:body?'POST':'GET',redirect:'error',headers:{Authorization:'Bearer '+key,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})})}
 catch{throw Error('DeepSeek could not be reached. Check the internet connection.')}
 if(!r.ok)throw Error(problem(r.status))
 try{return await r.json()}catch{throw Error('The DeepSeek reply could not be read.')}
}
function body(prompt,model='',effort=''){
 const found=models.find(m=>m.id===(model||models[0].id))
 if(!found||effort&&!found.efforts.includes(effort))throw Error('DeepSeek does not offer that model or speed.')
 return {model:found.id,messages:[{role:'user',content:prompt}],stream:false,max_tokens:ceilings[effort],reasoning_effort:effort||'none'}
}
// Printed as one JSON line, which costs.cjs reads. A reply that was cut short still cost money, so its use is kept.
async function ask(prompt,model,effort,options){
 const r=await call('/chat/completions',body(prompt,model,effort),options),choice=r.choices?.[0]||{}
 const answer=typeof choice.message?.content==='string'?choice.message.content:''
 const error=choice.finish_reason==='length'?'The answer got too long and was cut off.':choice.finish_reason==='content_filter'?'DeepSeek would not answer this.':answer.trim()?'':'The answer was empty.'
 return {answer:error?'':answer,error,model:String(r.model||model||models[0].id),usage:r.usage||null}
}
async function balance(options){
 const r=await call('/user/balance',null,options)
 return {available:r.is_available===true,balances:(r.balance_infos||[]).map(b=>({currency:String(b.currency),total:Number(b.total_balance)})).filter(b=>/^(USD|CNY)$/.test(b.currency)&&Number.isFinite(b.total))}
}
// Shows a star for each character, so the key is not left on the screen.
function askHidden(question){
 const input=process.stdin
 if(!input.isTTY)throw Error('Open DeepSeek-key.cmd by double-clicking it.')
 process.stdout.write(question);input.setRawMode(true);input.setEncoding('utf8');input.resume()
 return new Promise((ok,fail)=>{
  let typed=''
  const end=f=>{input.setRawMode(false);input.pause();input.off('data',take);process.stdout.write('\n');f()}
  const take=s=>{
   for(const c of s.replace(/\x1b\[20[01]~/g,'')){
    if(c==='\x03')return end(()=>fail(Error('Nothing was saved.')))
    if(c==='\r'||c==='\n')return end(()=>ok(typed.trim()))
    if(c==='\b'||c==='\x7f'){if(typed){typed=typed.slice(0,-1);process.stdout.write('\b \b')}}
    else if(c>=' '){typed+=c;process.stdout.write('*')}
   }
  }
  input.on('data',take)
 })
}
async function main([action,model,effort]){
 if(action==='ask'){
  let prompt='';process.stdin.setEncoding('utf8');for await(const s of process.stdin)prompt+=s
  try{console.log(JSON.stringify(await ask(prompt,model,effort)))}catch(e){console.log(JSON.stringify({answer:'',error:e.message}));process.exitCode=1}
 }else if(action==='balance'){
  try{console.log(JSON.stringify(await balance()))}catch(e){console.log(JSON.stringify({error:e.message}));process.exitCode=1}
 }else if(action==='key'){
  try{
   const key=await askHidden('Paste your DeepSeek key, then press Enter: ')
   if(!keyShape.test(key))throw Error('That does not look like a DeepSeek key. It starts with sk- and has no spaces.')
   // Checking the balance is free.
   const {balances}=await balance({key})
   saveKey(key)
   console.log('Saved. DeepSeek is ready'+(balances.length?', with '+balances.map(b=>b.total.toFixed(2)+' '+b.currency).join(' and ')+' left':'')+'. Close the office and open Start.cmd again.')
  }catch(e){console.log(e.message);process.exitCode=1}
 }else{console.log('Use: node deepseek.cjs key');process.exitCode=1}
}
module.exports={models,ready,readKey,saveKey,ask,balance,body,problem}
if(require.main===module)main(process.argv.slice(2))
