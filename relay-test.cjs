// Exercise the local command route with stand-ins. No assistant is started.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {probe,request}=require('./relay.cjs')
const code='0123456789ab'
const reply=name=>'ZQ-'+code+' RECEIVED '+{Claude:':) Claude',Gemini:';) Gemini',Codex:':] Codex'}[name]
;(async()=>{
 const calls=[]
 const fake=async(bin,args,cwd,input)=>{assert(fs.existsSync(cwd));calls.push({bin,args,cwd,input});return ' '+(input||args.at(-1)).match(/"(.*)"/)[1]+' \n'}
 for(const name of ['Claude','Gemini','Codex'])assert.deepEqual(await probe({name,code,from:'Zach'},['node.exe','codex.js'],fake),{answer:reply(name)})
 assert.deepEqual(calls.map(c=>c.bin),['claude','agy','node.exe'])
 assert.deepEqual(calls[2].args.slice(0,2),['codex.js','exec'])
 // Codex reads its prompt from stdin. The others take it as the last argument.
 assert.deepEqual(calls.map(c=>c.input),['','',request('Codex',code,'Zach')])
 assert.equal(calls[0].args.at(-1),request('Claude',code,'Zach'))
 assert.equal(calls[1].args.at(-1),request('Gemini',code,'Zach'))
 for(const c of calls)assert(!fs.existsSync(c.cwd))

 const fail=e=>async()=>{throw Object.assign(Error('private detail'),e)}
 const claude={name:'Claude',code,from:'Zach'}
 // Check the complete reply, including text beyond the old 200-character cutoff.
 for(const name of ['Claude','Gemini','Codex'])for(const answer of [reply(name)+' extra',reply(name)+'\nExtra',reply(name)+' '.repeat(200)+'extra',reply(name).replace(code,'aaaaaaaaaaaa'),reply('Claude'===name?'Codex':'Claude'),'']){
  assert.deepEqual(await probe({name,code,from:'Zach'},undefined,async()=>answer),{error:'Unexpected relay reply.'})
 }
 assert.match((await probe(claude,undefined,fail({code:'ENOENT'}))).error,/claude was not found/)
 assert.match((await probe(claude,undefined,fail({killed:true}))).error,/Timed out/)
 const other=(await probe(claude,undefined,fail({code:1}))).error
 assert.match(other,/sign-in, model and quota/);assert(!other.includes('private'))

 let release
 const first=probe(claude,undefined,()=>new Promise(ok=>release=ok))
 assert.match((await probe(claude,undefined,fake)).error,/in progress/)
 while(!release)await new Promise(ok=>setTimeout(ok,5))
 release(reply('Claude'));assert.deepEqual(await first,{answer:reply('Claude')})
 await assert.rejects(probe({name:'Other',code,from:'Zach'},undefined,fake),/Invalid relay/)
 assert.deepEqual(await probe(claude,undefined,fake),{answer:reply('Claude')})

 // Run a real child process through the Codex route and read its event stream.
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zq-relay-'))
 try{
  const stub=path.join(dir,'codex.js')
  fs.writeFileSync(stub,"let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{console.log(JSON.stringify({type:'thread.started'}));console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:s.match(/\"(.*)\"/)[1]}}))})")
  assert.deepEqual(await probe({name:'Codex',code,from:'Claude'},[process.execPath,stub]),{answer:'ZQ-'+code+' RECEIVED :] Codex'})
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
 console.log('Passed: local reply checks, Codex launch path, failures, one at a time and cleanup.')
})().catch(e=>{console.error(e);process.exitCode=1})
