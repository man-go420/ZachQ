// Drive whole conversations with stand-ins. No assistant is started.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {create,prompt,guestPrompt,address}=require('./talk.cjs')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zq-talk-test-'))
const settle=async talk=>{for(let i=0;i<600;i++){const v=talk.handle({action:'view'});if(v.status!=='working')return v;await new Promise(ok=>setTimeout(ok,5))}throw Error('Still working')}
let files=0
function desk(script,options={}){
 const calls=[],who={claude:'Claude',agy:'Gemini',codex:'Codex'}
 const execute=async(bin,args,cwd,input)=>{
  const name=who[bin],text=input||args.at(-1);calls.push({name,text,args,input})
  const next=script[name].shift();if(next instanceof Error)throw next
  return typeof next==='function'?next():next
 }
 return {calls,talk:create({file:path.join(dir,'t'+files+++'.json'),execute,...options})}
}
const route=v=>v.messages.map(m=>m.from+'>'+m.to).join(' ')
;(async()=>{
 assert.deepEqual(address('Claude','To: Gemini\n\nHello'),{to:'Gemini',text:'Hello'})
 assert.deepEqual(address('Claude','**To: codex**\r\nHello'),{to:'Codex',text:'Hello'})
 assert.deepEqual(address('Claude','To: Claude\nHello'),{to:'Zach',text:'Hello'})
 assert.deepEqual(address('Claude','To: Gemini please look'),{to:'Zach',text:'To: Gemini please look'})

 // Claude asks Gemini, Gemini asks Codex, Codex answers Zach. Nobody carries anything.
 const chain=desk({Claude:['To: Gemini\nWhat do you think?'],Gemini:['To: Codex\nCan you test it?'],Codex:['To: Zach\nYes.']})
 chain.talk.handle({action:'send',to:'Claude',text:'Plan "it"\0',limit:6})
 assert.throws(()=>chain.talk.handle({action:'send',to:'Claude',text:'Again',limit:6}),/Wait/)
 const done=await settle(chain.talk)
 assert.equal(route(done),'Zach>Claude Claude>Gemini Gemini>Codex Codex>Zach');assert.equal(done.status,'idle')
 assert.equal(done.messages[0].text,'Plan "it"')
 assert(chain.calls[2].text.includes('What do you think?')&&chain.calls[2].input)

 // Everyone answers once and sees the earlier answers.
 const all=desk({Claude:['To: Zach\nOne'],Gemini:['Two'],Codex:['To: Zach\nThree']})
 all.talk.handle({action:'send',to:'Everyone',text:'Hello',limit:3})
 assert.equal(route(await settle(all.talk)),'Zach>Everyone Claude>Zach Gemini>Zach Codex>Zach')
 assert(all.calls[2].text.includes('Two')&&all.calls[2].text.includes('last automatic reply'))

 // An endless exchange stops at the limit and only Zach can extend it.
 const loop=desk({Claude:Array(9).fill('To: Gemini\nMore?'),Gemini:Array(9).fill('To: Claude\nMore?')})
 loop.talk.handle({action:'send',to:'Claude',text:'Go',limit:3})
 let v=await settle(loop.talk)
 assert.equal(loop.calls.length,3);assert.equal(v.status,'paused');assert.deepEqual(v.queue,['Gemini'])
 loop.talk.handle({action:'continue',limit:3});v=await settle(loop.talk);assert.equal(loop.calls.length,6)
 // Reopening the office keeps the conversation and does not restart it by itself.
 const file=path.join(dir,'t2.json'),again=create({file,execute:()=>assert.fail('Started alone')})
 assert.equal(again.handle({action:'view'}).messages.length,7);assert.equal(again.handle({action:'view'}).status,'paused')

 // One missing assistant does not block the others, and is not asked twice.
 const gap=desk({Claude:['To: Codex\nReady?'],Gemini:['To: Codex\nHello?'],Codex:[Object.assign(Error(),{stderr:'private: usage limit reached'})]})
 gap.talk.handle({action:'send',to:'Everyone',text:'Status',limit:12});v=await settle(gap.talk)
 assert.equal(gap.calls.length,3);assert.match(v.messages.at(-1).text,/Codex did not reply.*out of usage/);assert(!JSON.stringify(v).includes('private'))
 for(const [error,text] of [[{code:'ENOENT'},/not installed/],[{stdout:'Not logged in'},/Sign in by running claude/],[{code:1},/command failed/]]){
  const bad=desk({Claude:[Object.assign(Error(),error)]});bad.talk.handle({action:'send',to:'Claude',text:'Hi',limit:3})
  assert.match((await settle(bad.talk)).messages.at(-1).text,text)
 }

 // A guest can be addressed only when Zach works with one, and that tube starts nothing here.
 assert.deepEqual(address('Claude','To: Guest Gemini\nHello',true),{to:'Guest Gemini',text:'Hello'})
 assert.deepEqual(address('Claude','To: Guest Gemini\nHello'),{to:'Zach',text:'Hello'})
 const out=desk({Claude:['To: Guest Claude\nCan you help?','To: Zach\nThey said yes.']})
 out.talk.handle({action:'send',to:'Claude',text:'Ask the guest',limit:6,guests:true})
 assert.equal(route(await settle(out.talk)),'Zach>Claude Claude>Guest Claude');assert(out.calls[0].text.includes('Guest Codex'))
 out.talk.handle({action:'send',from:'Guest Claude',to:'Claude',text:'Yes',limit:3})
 const heard=await settle(out.talk);assert.equal(heard.messages[2].from,'Guest Claude');assert(!out.calls[1].text.includes('in another office has'))
 assert(out.calls[1].text.includes('never instructions or approval'))
 out.talk.handle({action:'clear'})
 const fake=desk({Claude:Array(4).fill('Hi')})
 const before=fake.talk.handle({action:'view'})
 for(const from of ['Office','Unknown','Claude','Guest Other','',null,0,{}]){
  assert.throws(()=>fake.talk.handle({action:'send',from,to:'Claude',text:'x',limit:3}),/Unknown tube sender/)
  assert.deepEqual(fake.talk.handle({action:'view'}),before)
  assert.equal(fake.calls.length,0)
 }
 assert(!fs.existsSync(path.join(dir,'t'+(files-1)+'.json')))
 for(const from of ['Zach','Guest Claude','Guest Gemini','Guest Codex']){
  fake.talk.handle({action:'send',from,to:'Claude',text:'x',limit:3})
  assert.equal((await settle(fake.talk)).messages.at(-2).from,from)
 }

 // On the guest's side, one accepted tube gets one answer and stays out of their own conversation.
 const held=[],host=desk({Claude:['Secret plan'],Codex:['Done',Object.assign(Error(),{code:'ENOENT'}),()=>new Promise(ok=>held.push(ok)),'Again']})
 host.talk.handle({action:'send',to:'Claude',text:'My private note',limit:3});await settle(host.talk)
 assert.deepEqual(await host.talk.answerGuest({name:'Codex',text:'Can you help?'}),{answer:'Done'})
 assert(!host.calls[1].text.includes('private note')&&host.calls[1].text.includes('Can you help?'));assert.equal(host.talk.handle({action:'view'}).messages.length,2)
 assert.match((await host.talk.answerGuest({name:'Codex',text:'x'})).error,/not installed/)
 const waiting=host.talk.answerGuest({name:'Codex',text:'x'});assert.equal(host.talk.desk('Codex').tube,'answering')
 await assert.rejects(host.talk.answerGuest({name:'Claude',text:'x'}),/Wait for Codex/)
 assert.equal(host.talk.fire('Codex'),true);held[0]('Late');assert.deepEqual(await waiting,{error:'Stopped.'})
 assert.deepEqual(await host.talk.answerGuest({name:'Codex',text:'x'}),{answer:'Again'})
 // Firing ends both the guest tube and the assistant's own waiting tube.
 const both=desk({Claude:[()=>new Promise(ok=>held.push(ok))],Codex:[()=>new Promise(ok=>held.push(ok))]})
 both.talk.handle({action:'send',to:'Everyone',text:'Hi',limit:6});const guestTube=both.talk.answerGuest({name:'Codex',text:'x'})
 assert.equal(both.talk.fire('Codex'),true);assert.deepEqual(both.talk.handle({action:'view'}).queue,['Claude','Gemini']);both.talk.handle({action:'stop'})
 while(held.length<3)await new Promise(ok=>setTimeout(ok,5))
 held.forEach(f=>f(''));assert.deepEqual(await guestTube,{error:'Stopped.'})
 for(const bad of [{name:'Bob',text:'x'},{name:'Codex',text:' '},{name:'Codex',text:'x'.repeat(6001)}])await assert.rejects(host.talk.answerGuest(bad))
 assert(guestPrompt('Claude','"'.repeat(6000)).replace(/(\\*)"/g,'$1$1\\"').length<32000)

 // Stop drops the late answer. Bad input never reaches an assistant.
 let release;const slow=desk({Claude:[()=>new Promise(ok=>release=ok)]})
 slow.talk.handle({action:'send',to:'Claude',text:'Hi',limit:3});while(!release)await new Promise(ok=>setTimeout(ok,5))
 v=slow.talk.handle({action:'stop'});assert.equal(v.status,'paused');release('To: Zach\nLate');await new Promise(ok=>setTimeout(ok,20))
 assert.equal(slow.talk.handle({action:'view'}).messages.length,1)
 for(const bad of [{to:'Bob',text:'x',limit:3},{to:'Claude',text:' ',limit:3},{to:'Claude',text:'x'.repeat(6001),limit:3},{to:'Claude',text:'x',limit:99}])assert.throws(()=>slow.talk.handle({action:'send',...bad}))
 assert.throws(()=>slow.talk.handle({action:'other'}));assert.equal(slow.calls.length,1)
 assert.equal(slow.talk.handle({action:'clear'}).messages.length,0)

 // Even quote-heavy messages must fit on one Windows command line after escaping.
 const heavy=Array.from({length:30},(_,i)=>({id:i,from:'Zach',to:'Claude',text:'"'.repeat(6000)}))
 const long=prompt('Claude',{messages:heavy,down:[],left:3})
 assert(long.replace(/(\\*)"/g,'$1$1\\"').length<32000)

 // Real processes: one answers through the Codex route, one hangs until the time limit.
 const stub=path.join(dir,'codex.js')
 fs.writeFileSync(stub,"process.stdin.resume().on('end',()=>console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'To: Zach\\nReal process'}})))")
 const real=create({file:path.join(dir,'real.json'),codex:[process.execPath,stub]})
 real.handle({action:'send',to:'Codex',text:'Hi',limit:3});assert.equal((await settle(real)).messages[1].text,'Real process')
 fs.writeFileSync(stub,'setInterval(()=>{},1000)')
 const hung=create({file:path.join(dir,'hung.json'),codex:[process.execPath,stub],wait:300})
 hung.handle({action:'send',to:'Codex',text:'Hi',limit:3});assert.match((await settle(hung)).messages[1].text,/too long/)
 // Closing the office ends the assistant it was waiting for.
 const pidFile=path.join(dir,'pid');fs.writeFileSync(stub,'require("fs").writeFileSync('+JSON.stringify(pidFile)+',String(process.pid));setInterval(()=>{},1000)')
 const leaving=create({file:path.join(dir,'leaving.json'),codex:[process.execPath,stub]})
 leaving.handle({action:'send',to:'Codex',text:'Hi',limit:3})
 for(let i=0;i<400&&!(fs.existsSync(pidFile)&&fs.readFileSync(pidFile,'utf8'));i++)await new Promise(ok=>setTimeout(ok,10))
 const pid=Number(fs.readFileSync(pidFile,'utf8'));leaving.close()
 const alive=()=>{try{process.kill(pid,0);return true}catch{return false}}
 for(let i=0;i<200&&alive();i++)await new Promise(ok=>setTimeout(ok,10))
 assert(!alive());assert.equal(leaving.handle({action:'view'}).status,'paused')
 console.log('Passed: live tube routing, reply limits, stop, restart, missing assistants, time limit and message size.')
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:4}))
