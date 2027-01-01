const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),crypto=require('node:crypto')
// Canvas and dialogue checks without subprocess, network or repository fixtures.
const officeOnly=process.env.ZQ_OFFICE_TEST_ONLY==='1'
const dialogueSource=fs.readFileSync(__dirname+'/dialogue.js','utf8')
const src=fs.readFileSync(__dirname+'/life.js','utf8')+';\n'+fs.readFileSync(__dirname+'/index.html','utf8').split('<script>')[1].split('</script>')[0]
const noop=()=>{},ctx=new Proxy({createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]||noop})
let files=new Map(),folder={name:'test',async *entries(){yield* files.entries()},async getFileHandle(name){
 let item={kind:'file',getFile:async()=>({text:async()=>item.data,size:item.data.length}),createWritable:async()=>({write:s=>item.data=s,close:noop})}
 files.set(name,item);return item}}
function office(location={},localStorage={},withDialogue=true){
 let elements={},document={querySelector:s=>elements[s]??={getContext:()=>ctx,showModal(){this.open=true},close(){this.open=false},value:''}}
 const win=vm.createContext({document,Blob,navigator:{clipboard:{writeText:async text=>win.copied=text}},location,localStorage,requestAnimationFrame:noop,setInterval:noop,crypto,folder,assert,fetch(){throw Error('Unexpected execution')}})
 const run=s=>vm.runInContext(s,win)
 if(withDialogue)run(dialogueSource)
 run(src)
 run("depot=folder;draw(100)")
 return run
}
// The catalogue is shared by the server page and the offline edition.
const catalogue=require('./dialogue.js'),names=[...require('./life.js').names,'Pam','Zach']
const unique=new Set()
function checkLine(text,key){
 assert.equal(typeof text,'string')
 assert(text.trim()&&text.length<=90&&/^[ -~]+$/.test(text),text)
 const allowed={checkin:['name'],yell:['n'],yellLate:['n','m']}[key]||[]
 assert(!/[{}]/.test(text.replace(/\{(\w+)\}/g,(token,k)=>allowed.includes(k)?'':token)),text)
 assert(!unique.has(text.trim()),text);unique.add(text.trim())
}
assert.deepEqual(Object.keys(catalogue.lines).sort(),[...names].sort())
for(const [i,name] of names.entries()){
 const common='idle coffee late morning cats'
 const assistant='bonk slap elbow kick fired tube trophy quipBusy quipPull quipReady yell yellLate'
 const extra=name==='Zach'?'hit yelledAt arrive tv waiting levelUp':'greetBoss '+(name==='Pam'?'phone checkin noted':
  assistant+' '+(i<3||name==='DeepSeek'?'reading practice gallery planning games':'hoops arcade build board'))
 const lines=catalogue.lines[name]
 assert.deepEqual(Object.keys(lines).sort(),(common+' '+extra).split(' ').sort(),name)
 for(const [key,list] of Object.entries(lines)){
  assert(Array.isArray(list)&&list.length>=2,name+' '+key)
  for(const text of list)checkLine(text,key)
 }
}
for(const script of catalogue.talks){
 assert(script.length>=2&&script.length<=5)
 assert.equal(new Set(script.map(([name])=>name)).size,2)
 for(const [name,text] of script){assert(names.includes(name),name);checkLine(text)}
}
{
 const saved={},first=office({},saved)
 // A saved talk belongs to the pair regardless of who approaches first.
 const script="[[['Claude','A'],['Codex','B']],[['Codex','C'],['Claude','D']]]"
 const intro=first("scripts.set('Claude|Codex',"+script+");exchange([team[2],team[0]])[0].text")
 const revisit=office({},saved)
 assert.notEqual(revisit("scripts.set('Claude|Codex',"+script+");exchange([team[0],team[2]])[0].text"),intro)

 const pick="drawLine('sample',['alpha','beta','gamma','delta'])"
 const a=first(pick),again=office({},saved),round=[a,again(pick),again(pick),again(pick)]
 assert.equal(new Set(round).size,4)
 assert.notEqual(again(pick),round.at(-1))
 const cycles={}
 let last=''
 for(let cycle=0;cycle<10;cycle++){
  const lines=Array.from({length:4},()=>office({},cycles)(pick))
  assert.equal(new Set(lines).size,4)
  assert.notEqual(lines[0],last);last=lines.at(-1)
 }
 first("drawLine('reorder',['single'])")
 assert.equal(office({},saved)("drawLine('reorder',['other','single'])"),'other')
 assert.equal(office({},saved)("drawLine('sample2',[])"),'')
 first("drawLine('edit',['one'])")
 assert.equal(office({},saved)("drawLine('edit',['two','one'])"),'two')
 const edit=office({},saved)
 edit("Math.random=()=>0;drawLine('changed',['old','kept']);drawLine('changed',['old','kept'])")
 assert.equal(office({},saved)("drawLine('changed',['new','kept'])"),'new')
 assert.equal(JSON.parse(saved['zqDialogue.changed']).length,2)
 const corrupt={'zqDialogue.bad':'invalid json'}
 assert.equal(office({},corrupt)("drawLine('bad',['OK'])"),'OK')
 const denied=new Proxy({},{get(o,k){if(String(k).startsWith('zqDialogue.'))throw Error('No storage');return o[k]},set(o,k,v){if(String(k).startsWith('zqDialogue.'))throw Error('No storage');o[k]=v;return true}})
 assert.equal(office({},denied)("drawLine('blocked',['OK'])"),'OK')
 const shuffle=office()
 shuffle("Math.random=()=>0.99")
 assert.equal(shuffle("drawLine('shuffle',['a','b','c'])"),'c')
 assert(!saved['zqDialogue.sample'].includes('alpha'))
 first(`{
  const list=Array.from({length:3000},(_,i)=>'Example '+i)
  assert.equal(new Set(list.map(()=>drawLine('large',list))).size,list.length)
  assert(localStorage['zqDialogue.large'].length<32000)
 }`)
 const noFile=office({}, {}, false)
 noFile("assert.equal(dialogueLine(team[0],'idle'),'');reaction(team[0],'tube','Fallback');assert.equal(team[0].line,'Fallback');draw(7000)")
 first(`{
  for(const list of [...Object.values(Dialogue.lines).flatMap(Object.values),...scripts.values()]){
   assert.equal(new Set(list.map(fingerprint)).size,list.length)
  }
  assert.equal(dialogueLine({name:'Unknown'},'idle'),'')
  assert.equal(dialogueLine(team[0],'missing'),'')
  const [a,b]=team
  Object.assign(a,{x:500,y:400,key:'chat',since:1,path:[],until:0})
  Object.assign(b,{x:900,y:400,key:'chat',since:1,path:[],until:0})
  pam.until=0;team[2].until=0;Object.assign(me,{x:10,y:10,until:0,path:[]});talks[0]=null
  const key=pairKey([a.name,b.name])
  scripts.set(key,[[[a.name,'First'],[b.name,'Reply']],[[b.name,'Second'],[a.name,'Answer']]])
  banterFrame();assert(!talks[0])
  b.x=510;b.path=[[520,400]];banterFrame();assert(!talks[0])
  b.path=[];b.level=1;banterFrame();assert(!talks[0])
  b.level=0;banterFrame()
  const start=talks[0].lines[0].text
  assert(['First','Second'].includes(start))
  assert.notEqual(exchange([b,a])[0].text,start)
  b.x=900;talkFrame(0);assert(!talks[0]);b.x=510
  a.until=b.until=0;talks[0]=null
  for(const key of ['tube','elbow','kick','fired']){
   converse(0,[{a,text:'Wait'}]);assert(a.until>t)
   reaction(b,key);assert(!talks[0]&&a.until<=t&&b.until>t&&Dialogue.lines[b.name][key].includes(b.line))
   b.until=0
  }
  t=65000;pop.open=true;zachFrame();assert(!(me.until>t))
  pop.open=false;say(a,'Busy');zachFrame();assert(!(me.until>t))
  a.until=0;zachReply('hit');zachFrame();assert(me.until>t&&Dialogue.lines.Zach.hit.includes(me.line))
  pam.next=0;pamFrame(0);assert(pam.until<=t)
  for(const key of ['hit','yelledAt','arrive']){
   zachReply(key);t+=5001;zachFrame();assert.equal(me.reply,'');assert(me.until<=t)
  }
  t=124000;zachFrame();assert(me.until<=t)
  t+=1000;zachFrame();assert(me.until>t);assert(!Dialogue.lines.Zach.arrive.includes(me.line))
 }`)
}
// Zach's idle animations. Nobody else is on his floor, so only his own lines count.
{
 const setup=`
 var fresh=(work=true)=>{
  t+=1e6;for(const a of [...team,pam]){a.level=1;a.until=0}
  talks.fill(null);court=null;ride=null;pop.open=false;menu.hidden=true;floor=0;workFacts=()=>work?[{kind:'task'}]:[{kind:'ready'}]
  Object.assign(me,{x:460,y:485,path:[],chair:null,move:null,chase:null,flip:false,until:0,line:'',nextLine:0});art.ZachBreaks={}
  cheer=null;nextTap=nextGame=workCheck=0;stopBreak();breakFrame()
 }
 var pass=ms=>{for(const end=t+ms;t<end;){t=Math.min(end,t+100);breakFrame()}},kind=()=>zachBreak?.kind,L=Dialogue.lines.Zach`
 const run=code=>{const page=office();page(setup);page(code)}
 run(`
 fresh(false);pass(59000);assert(!kind())
 // His idle remark leaves room for the saying that goes with the tap.
 fresh();pass(5000);zachFrame();assert.equal(me.line,'');zachReply('hit');zachFrame();assert(L.hit.includes(me.line))
 fresh(false);pass(5000);zachFrame();assert(me.line&&!L.waiting.includes(me.line))
 fresh();pass(19900);assert(!kind());pass(200);assert.equal(kind(),'tap');assert(L.waiting.includes(me.line)&&me.nextLine>t+50000)
 assert.equal(breakPose(me).row,1);assert.equal(breakPose(team[0]),null);me.flip=true;assert(breakPose(me).col>3)
 pass(6000);assert(!kind());pass(30000);assert(!kind())
 // The handheld still comes after a minute in one place, tap or no tap.
 pass(4500);assert.equal(kind(),'game')
 fresh(false);pass(60100);assert.equal(kind(),'game');assert.equal(me.line,'')
 const from=zachBreak.at,at=ms=>{t=from+ms;const p=breakPose(me);return p.row+':'+p.col}
 assert.equal([0,200,400,700].map(at).join(),'3:3,3:2,3:1,3:0');assert.equal(at(730),'0:0');assert.equal([20730,20950,21100,21400].map(at).join(),'3:0,3:1,3:2,3:3')
 t=from+21400;pass(200);assert(!kind());pass(119000);assert(!kind());pass(2000);assert.equal(kind(),'game')`)
 run(`
 // Everything Zach does stops it at once, and it never starts meanwhile.
 const ends={walk:()=>me.path=[[1,1]],moved:()=>me.x++,floor:()=>floor=1,chair:()=>me.chair={},move:()=>me.move={},chase:()=>me.chase={},ride:()=>ride={},dialog:()=>pop.open=true,menu:()=>menu.hidden=false,hoops:()=>court={a:me}}
 for(const [name,stop] of Object.entries(ends)){
  for(const ms of [20100,60100]){fresh(ms<60000);pass(ms);assert(kind(),name);stop();breakFrame();assert(!kind()&&!sparks,name)}
  fresh();levelUp();breakFrame();assert(kind()==='level'&&sparks);stop();breakFrame();assert(!kind()&&!sparks,name)
  if(!['moved','floor'].includes(name)){fresh();stop();pass(70000);assert(!kind(),name)}
 }
 fresh();pass(20100);walk=()=>{};strike('Claude','Kick',()=>{});assert(!kind());me.chase=null
 cv.getBoundingClientRect=()=>({left:0,top:0,width:1344,height:756});fresh();pass(20100);hit({preventDefault(){},clientX:460,clientY:485},false);assert(!kind())`)
 run(`
 // One cheer per merge, after the dialog closes, for up to a minute.
 fresh();pop.open=true;levelUp(7);pass(30000);assert(!kind());pop.open=false;breakFrame();assert.equal(kind(),'level')
 assert(L.levelUp.includes(me.line));assert.equal(breakPose(me).row,2);paintSparks();pass(2600);assert(!kind()&&!sparks)
 levelUp(7);breakFrame();assert(!kind());levelUp(8);breakFrame();assert.equal(kind(),'level')
 fresh();pop.open=true;levelUp(9);pass(61000);pop.open=false;breakFrame();assert(!kind()&&!cheer)
 fresh();officeAction(ownerId,'milestone',null,'Real one');breakFrame();assert.equal(kind(),'level')
 fresh();officeAction(ownerId,'mail','Claude','Hello');breakFrame();assert(!kind())
 // He never talks over anyone.
 for(const start of [()=>levelUp(),()=>pass(20100)]){fresh();team[0].level=0;say(team[0],'Busy',99999);start();breakFrame();assert(kind()&&me.line==='')}
 fresh();me.nextLine=t+90000;pass(20100);assert(kind()==='tap'&&me.line==='')
 // Without the sheet Zach stands as before, and a cheer is only sparks and words.
 fresh();delete art.ZachBreaks;pass(70000);assert(!kind());levelUp();breakFrame();assert(sparks);assert.equal(breakPose(me),null);workFacts=()=>[];draw(t+16);assert(sparks)`)
 console.log("Passed: Zach's foot tap, handheld and level-up start, stop and rest as they should.")
}
// Run the real bundler with an in-memory output, then execute its embedded scripts.
{
 let html=''
 const fakeFs={...fs,writeFileSync:(_file,text)=>{html=text}}
 vm.runInNewContext(fs.readFileSync(__dirname+'/build-standalone.cjs','utf8'),{
  __dirname,process:{argv:['node','build-standalone.cjs']},
  require:name=>name==='node:fs'?fakeFs:require(name)
 })
 assert(!html.includes('<script src="dialogue.js">'))
 const bundled=vm.createContext({module:{exports:{}}})
 for(const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g)){
  if(script[1].includes('const Dialogue='))vm.runInContext(script[1],bundled)
 }
 assert.equal(Object.keys(bundled.module.exports.lines).length,names.length)
 fakeFs.existsSync=file=>String(file).endsWith('dialogue.js')?false:fs.existsSync(file)
 vm.runInNewContext(fs.readFileSync(__dirname+'/build-standalone.cjs','utf8'),{
  __dirname,process:{argv:['node','build-standalone.cjs']},
  require:name=>name==='node:fs'?fakeFs:require(name)
 })
 assert(!html.includes('const Dialogue=')&&!html.includes('<script src="dialogue.js">'))
 assert(fs.readFileSync(__dirname+'/server.cjs','utf8').includes("req.url==='/dialogue.js'&&req.method==='GET'"))
}
console.log('Passed: dialogue catalogue, saved rounds, changed lists, missing data, routine pairs, interruptions and Zach timing.')
async function test(){
let boss=office(),guest=office()
boss(`for(let [n,,,,,idx] of zones[0]){let [a,b]=aisles[0][idx];walk(a,b);let dest=me.path.at(-1);assert(Math.hypot(dest[0]-a,dest[1]-b)<10);[me.x,me.y]=dest;draw(300);panel(n)}
officeAction(ownerId,'award','Codex','★');officeAction(ownerId,'milestone',null,'test')
assert.equal(JSON.parse(localStorage.zq).prizes.Codex,'★')
assert.throws(()=>officeAction('guest','award','Codex','♥'))
$('#projectName').value='TerrainForge';$('#brief').value='<script>test';createCard()
assert(!cardView().includes('<script>'))
assert.throws(()=>checkCard({...current(),id:'<img>'}))
`)
guest("role='guest'")
await boss('deliverCard()')
await guest('scanDepot()');await guest('scanDepot()')
guest("assert.equal(cards.length,1);openCard(cards[0].id);stageGuest();assert.equal(draft,'');advanceCard('accept');stageGuest();assert(draft.includes('TerrainForge'));assert.equal($('#dir').value,'')")
await guest('deliverCard()');await boss('scanDepot()')
boss("assert.equal(current().stage,'accept')")
guest("$('#reply').value='Reviewed';advanceCard('result')")
await guest('deliverCard()');await boss('scanDepot()')
boss("assert.equal(current().reply,'Reviewed');advanceCard('close')")
await boss('deliverCard()');await guest('scanDepot()')
guest("assert.equal(current().stage,'close');assert.equal(players.size,1)")
boss(`
$('#project').value='ScapeZ';$('#title').value='Prayer';$('#briefText').value='Verify the altar';addJob()
const j=jobs[0],initial=S.wins.length
assert(board().includes('Prayer'))
jobAction(j.id,'stage');assert.equal(staged,j.id);assert(draft.includes('altar'))
for(const status of ['Stopped','Error','Coffee break','Complete']){
 Object.assign(j,{phase:'Working',run:'r1'})
 state={version:'test',busy:false,runId:'r1',status,log:['Codex › reviewed']}
 reconcile();assert.equal(j.phase,status==='Complete'?'Review':'Paused')
 assert.equal(S.wins.length,initial)
}
jobAction(j.id,'approve');jobAction(j.id,'approve');assert.equal(S.wins.length,initial+1)
assert.equal(JSON.parse(localStorage.zq).jobs[0].phase,'Approved')
state.status='Coffee break';walk(80,108);let destination=me.path.at(-1)
for(let i=0;i<300;i++)renderCoder()
assert.deepEqual([coder.x,coder.y],aisles[0][1]);assert.equal(me.path.at(-1),destination)
state.busy=true;state.status='Working';state.log=['Run › git status']
for(let i=0;i<650;i++)renderCoder()
assert.deepEqual([coder.x,coder.y],aisles[0][life.desks[0]]);assert(coder.seated)
for(const name of ['Board','Task','Showroom','Meeting','Assignment','Mail','Zach','Codex','Warehouse','Projects']){
 panel(name,j.id)
 for(const m of pop.innerHTML.matchAll(/on(?:click|change|input)="([^"]+)"/g))new Function(m[1])
}
`)
console.log('Passed: board staging, stopped/error/limit handling, approvals, independent agent animation, event syntax.')
boss(`
for(const n of agents){
 openTube(n);$('#idea').value='Hello '+n;post(n)
 assert.equal(S.mail[0][0],n)
 assert.equal(inboxCount(n),1)
 assert(mailbox(n).includes('Hello '+n))
 assert(!mailbox(n).includes('Hello Zach'))
}
parcel=null;pendingTubes.length=0
for(const n of agents)deliverTube('Zach',n,'From CEO')
for(const n of agents){assert.deepEqual(parcel.points.at(-1),stops[n]);t+=5000;drawTube()}
assert.equal(parcel,null)
stageTube(S.mail.findIndex(m=>m[0]==='Codex'))
assert.equal(draft,'From CEO')
state={version:'mock',runId:'turn',busy:false,status:'Complete',log:['Codex › test reply']}
S.returnRun='turn';reconcile();reconcile()
assert.equal(inboxCount('Zach'),1);assert.equal(S.mail[0][2],'Codex')
assert.equal(JSON.parse(localStorage.zq).mail[0][1],'test reply')
`)
console.log('Passed: three desk inboxes, sequential tube routes, staging, one return per finished turn.')
console.log('Passed: office routes, rewards, ownership, input handling, duplicate delivery, offer to approval.')
for(const desk of ['Codex','Claude','Gemini']){
 files.clear()
 const sender=office(),recipient=office()
 sender(`assert(tubeView('Codex').includes('Guest ${desk}'))
 $('#idea').value='Review <sample>';prepareGuestTube('${desk}')
 assert.equal(current().tube,'${desk}');assert.throws(()=>checkCard({...current(),tube:'Other'}))`)
 recipient("role='guest';assert(!tubeView('Codex').includes('Guest Codex'))")
 await sender('deliverCard()')
 await recipient('scanDepot()');await recipient('scanDepot()')
 recipient(`assert.equal(S.mail.length,1);assert.equal(inboxCount('${desk}'),1)
 assert.deepEqual(parcel.points.at(-1),stops['${desk}'])
 assert(mailbox('${desk}').includes('Review dispatch'));assert(!mailbox('${desk}').includes('<sample>'))
 openInbox();assert.equal(active,'Inbox');assert(previews().includes('Boss'));openCard(S.mail[0][4]);assert.equal(inboxCount('${desk}'),0);stageTube(0);stageGuest();assert.equal(draft,'')
 advanceCard('accept');stageGuest()
 assert.equal(draft,'${desk}'!=='Codex'?'':'Review <sample>')`)
 if(desk!=='Codex'){
  await recipient('copyBrief()')
  recipient("assert.equal(copied,'Review <sample>')")
 }else recipient("assert($('#fresh').checked);assert(!$('#write').checked);assert.equal($('#dir').value,'')")
 recipient("$('#reply').value='Reviewed';advanceCard('result')")
 await recipient('deliverCard()')
 await sender('scanDepot()');await sender('scanDepot()')
 sender("assert.equal(inboxCount('Zach'),1);assert.equal(S.mail[0][1],'Reviewed');assert.equal(current().stage,'result')")
}
files.clear()
// The guest chooses what to share and whether the boss can stop work. Nothing leaves before that.
const lead=office(),helper=office({protocol:'http:'})
helper("role='guest';depot=folder;var asked=[],stopped=0;api=async()=>true;deskCall=async(path,d)=>{asked.push(d.name);return {name:d.name,checkedAt:5,limits:[{label:'5-hour limit',left:40,resetsAt:null}],error:'private note',account:'private'}}")
lead("$('#idea').value='Check the lobby';prepareGuestTube('Codex')")
await lead('deliverCard()');await helper('scanDepot()')
assert(!files.has('zq-guest.json'));helper("assert.equal(asked.length,0);assert(guestChoices().match(/checked>/g)===null)")
helper("S.shareUsage=true");await helper('scanDepot()');await helper('scanDepot()')
helper("assert.equal(asked.join(),'Codex,Claude,Gemini')");assert(!files.get('zq-guest.json').data.includes('private'))
await lead('scanDepot()')
lead(`assert.equal(S.guestUsage.usage[0].limits[0].left,40)
for(const bad of [{label:'x',left:101,resetsAt:null},{label:'x',left:'<img>',resetsAt:null},{label:5,left:1,resetsAt:null},{label:'x',left:1,resetsAt:-1},null])assert.throws(()=>checkedGuestUsage({...S.guestUsage,usage:[{name:'Codex',checkedAt:1,limits:[bad]}]}))
assert.throws(()=>checkedGuestUsage({...S.guestUsage,usage:[S.guestUsage.usage[0],S.guestUsage.usage[0]]}))
assert(!receiveGuestUsage(S.guestUsage))
// A guest whose clock ran fast can still correct or withdraw the numbers.
S.guestUsage.time+=3600000`)
// A failed write is not counted as shared, and asking to stop sharing survives a reload.
helper("sharedAt=0;var write=exportJSON;exportJSON=async()=>{throw Error('locked')}");await helper('scanDepot()')
helper("assert(Date.now()-sharedAt>800000);exportJSON=write")
// Calling off a brief stops only the run started from that brief, and only with the guest's permission.
helper("openCard(cards[0].id);advanceCard('accept');stageGuest();assert.equal(draftCard,cards[0].id);localTask=async a=>{if(a==='stop')stopped++};S.cardRun={id:cards[0].id,run:'r1'};state={...state,busy:true,runId:'r2'};S.bossMayStop=true;calledOff(cards[0]);state.runId='r1';S.bossMayStop=false;calledOff(cards[0]);assert.equal(stopped,0);S.bossMayStop=true")
lead("globalThis.confirm=()=>true;assert.equal(openDispatches('Guest 1').length,1);assert.equal(openDispatches('Guest 3').length,0)")
await helper('deliverCard()');await lead('scanDepot()');lead("assert.equal(cards[0].stage,'accept')")
await lead("fireGuest('Guest 1')");await helper('scanDepot()');await helper('scanDepot()')
helper("assert.equal(cards[0].stage,'withdraw');assert.equal(stopped,1);advanceCard('result');assert.equal(cards[0].stage,'withdraw')")
lead("assert.equal(openDispatches('Guest 1').length,0)")
helper("setGuestChoice('shareUsage',false);assert.equal(JSON.parse(localStorage.zq).clearUsage,true)");for(let i=0;i<5;i++)await new Promise(ok=>setTimeout(ok,5));await helper('scanDepot()')
await lead('scanDepot()');lead("assert.equal(S.guestUsage.usage.length,0)")
console.log('Passed: guest usage only with permission, calling off a brief and guarded stops.')
files.clear()
const host=office(),visitor=office()
host(`
 jobs.push({id:'local-id',project:'ZachQ',title:'Lobby',phase:'Working',urgent:true,body:'SECRET',result:'SECRET'},{project:'SECRET',title:'hidden'})
 cv.getBoundingClientRect=()=>({left:0,top:0,width:1344,height:756})
 switchFloor();cv.onclick({preventDefault(){},clientX:940,clientY:580})
 assert.equal(active,'Whiteboard')
 $('#share0').checked=true;$('#boardNote').value='Help with <art>';previewBoard()
 assert($('#boardPreview').innerHTML.includes('Lobby'))
`)
await host('publishBoard({})')
const data=files.get('zq-whiteboard.json').data
assert(!data.includes('SECRET')&&!data.includes('local-id'))
visitor("role='guest';panel('Whiteboard');assert(!pop.innerHTML.includes('previewBoard'))")
await visitor('scanDepot()')
visitor(`
 assert.equal(cards.length,0);assert.equal(jobs.length,0);assert.equal(S.mail.length,0)
 assert(pop.innerHTML.includes('Help with &lt;art&gt;'));assert(pop.innerHTML.includes('Working'))
 assert(!receiveSheet(S.guestSheet));assert(!receiveSheet({...S.guestSheet,time:1}))
 assert.throws(()=>checkedSheet({...S.guestSheet,rows:[{phase:'invalid'}]}))
 assert.equal(draft,'')
`)
const manual=office()
manual("role='guest'")
await manual("importCard({size:10,text:async()=>("+JSON.stringify(data)+")})")
manual("assert.equal(active,'Whiteboard');assert.equal(S.guestSheet.rows.length,1)")
host("$('#share0').checked=false;$('#boardNote').value='';previewBoard()")
await host('publishBoard({})');await visitor('scanDepot()')
visitor("assert(pop.innerHTML.includes('Board cleared.'))")
console.log('Passed: whiteboard click, private field exclusion, guest preview, manual import, stale updates and clearing.')
console.log('Passed: guest Codex and Claude, review, clipboard, duplicate scans, return tubes.')

}
const shared=test().catch(e=>{console.error(e);process.exitCode=1})
office()(`
assert.equal($('#tubeButton').className,'')
for(const name of mailboxes)deliverTube('Suggestions',name,'Idea <test>')
draw(800);openInbox()
assert.equal(active,'Inbox');assert.equal($('#tubeButton').textContent,'Info tube · 5')
assert.equal($('#tubeButton').className,'unread')
assert(previews().includes('&lt;test&gt;'))
cv.getBoundingClientRect=()=>({left:0,top:0,width:1344,height:756})
for(const name of mailboxes){
 const [x,y]=stops[name]
 cv.onclick({preventDefault(){},clientX:x,clientY:y-10})
 assert.equal(active,'Mail');assert(pop.innerHTML.includes(name+' inbox'))
 markTube(S.mail.findIndex(m=>m[0]===name))
}
assert.equal($('#tubeButton').className,'');assert.equal(previews(),'')
`)
office()(`
cv.getBoundingClientRect=()=>({left:0,top:0,width:672,height:378})
function clickAt(x,y){
 cv.onclick({preventDefault(){},clientX:x/2,clientY:y/2})
 for(let i=0;i<500&&me.path.length;i++)step(me,10)
 assert.equal(me.path.length,0)
}
clickAt(1150,530);assert.equal(floor,1)
clickAt(940,574);assert.equal(active,'Whiteboard')
clickAt(666,641);assert.equal(active,'Spare workbench')
for(const [x,y,n] of [[480,565,1],[720,444,2],[833,511,3]]){
 clickAt(x,y);assert.equal(active,'Guest '+n)
}
clickAt(1100,350);assert.equal(floor,0)
assert.equal(prizes.length,15)
equip('Claude',14);assert(!S.prizes.Claude)
equip('Claude',0);assert.equal(S.prizes.Claude,prizes[0])
equip('Guest 2',0);assert.equal(JSON.parse(localStorage.zq).prizes['Guest 2'],prizes[0]);assert.throws(()=>officeAction(ownerId,'award','Guest 4',''))
panel('Projects');assert(pop.innerHTML.includes('Reward Guest 3'))
for(let i=0;i<6;i++){
 parcel=null;pendingTubes.length=0;deliverTube('Zach','Codex','test',null,i);assert.equal(parcel.type,i)
}
for(let n of ['Mail','Award','Guest 1','Dispatch hub','Zach']){
 panel(n,'Codex');for(let m of pop.innerHTML.matchAll(/onclick="([^"]+)"/g))new Function(m[1])
}
`)
console.log('Passed: scaled travel, stairs, elevator, three guest areas, spare bench, awards and capsule types.')
const sim=require('./life.js')
const start=new Date(2026,0,1,8).getTime()
const live=sim.create(start),away=sim.create(start)
for(let k=0;k<=360;k++){
 sim.advance(live,start+k*sim.interval)
 assert.equal(live.plans.length,6)
 for(const floor of [0,1]){
  const rows=live.plans.slice(floor*3,floor*3+3)
  assert.equal(new Set(rows.map(r=>r.floor+'/'+r.node)).size,3)
 }
}
sim.advance(away,start+360*sim.interval)
assert.deepEqual(live,away)
assert.equal(Object.keys(live.pairs).length,6)
assert(Object.values(live.pairs).every(p=>p.visits>3&&p.wins&&p.joke))
assert.equal(sim.advance(away,start+360*sim.interval),false)
for(let k=361;k<400;k++){
 sim.advance(away,start+k*sim.interval,true)
 assert.equal(away.plans[0].key,'work')
}
office()(`
 const base=Date.now()
 heartbeat(base)
 document.hidden=true;heartbeat(base+3600000)
 document.hidden=false;heartbeat(base+3600001)
 assert(summary.unread&&summary.minutes===60&&summary.chats>0)
 panel('Studio');assert(pop.innerHTML.includes('Welcome back'));assert(!summary.unread)
 const count=world.chats;heartbeat(base+3600002);assert.equal(world.chats,count)
 for(let f=0;f<2;f++){
  floor=f
  for(let i=0;i<6;i++){
   const a=team[i]
   walk(...aisles[a.level][life.desks[i]],null,a)
   assert.deepEqual(a.path.at(-1),aisles[a.level][life.desks[i]])
  }
 }
 state={busy:true,status:'Working',version:'mock',log:[]}
 t=10000;acknowledge(coder)
 assert(coder.line.includes('Back to work'))
 t+=600
 for(let n=0;n<700;n++)animateStaff(0,4)
 assert.equal(coder.goal,life.desks[0]);assert(coder.seated);assert.equal(coder.path.length,0)
 assert(state.busy)
`)
office()(`
// Every named spot can be reached from the stairs, without leaving the floor on the way.
for(let f=0;f<2;f++)for(const [x,y] of aisles[f]){
 const a={level:f,x:aisles[f][stairs[f]][0],y:aisles[f][stairs[f]][1],path:[]}
 walk(x,y,null,a);assert.deepEqual([...a.path.at(-1)],[x,y])
 for(let last=[a.x,a.y];a.path.length;last=[a.x,a.y]){
  step(a,4);const near=closest(a.x,a.y,f);assert(Math.hypot(near.x-a.x,near.y-a.y)<6,f+' '+a.x+' '+a.y);assert(Math.hypot(a.x-last[0],a.y-last[1])<4.01)
 }
}
for(const g of ground)for(const v of g.covers)assert(v.base.length>1&&v.base.every((p,i)=>!i||p[0]>v.base[i-1][0]))
// Walls, and the glass of the boss office, are only crossed where there is a door or an opening.
const gaps=[...doors.map(d=>d.base),[[500,408],[548,440]],[[650,480],[698,510]],[[800,554],[846,580]]].map(([[a],[b]])=>[a,b]),walls=[0,2,3,4,9,11,13,17,21]
for(const [i,p] of aisles[0].entries())for(const q of aisles[0].slice(i+1)){
 const a={level:0,x:p[0],y:p[1],path:[]};walk(q[0],q[1],null,a)
 for(let last;a.path.length;step(a,3)){
  const now=walls.map(n=>{const {base}=ground[0].covers[n];return a.x>=base[0][0]&&a.x<=base.at(-1)[0]?a.y<baseline(base,a.x):null})
  if(last)now.forEach((side,n)=>{if(side!==null&&last[n]!==null&&side!==last[n])assert(gaps.some(([l,r])=>a.x>=l-3&&a.x<=r+3),'through wall '+walls[n]+' at '+a.x+' '+a.y)})
  last=now
 }
}
{
 // Each door opens for someone walking through it, stays shut for someone passing by, and closes afterwards.
 const run=(from,to)=>{const a={level:0,x:from[0],y:from[1],path:[]},most=doors.map(()=>0);let time=0;walk(...to,null,a)
  while(a.path.length){time+=16;moveDoors([a],time,16);step(a,3);doors.forEach((d,i)=>most[i]=Math.max(most[i],d.open))}
  for(let n=0;n<60;n++)moveDoors([a],time+=16,16)
  assert(doors.every(d=>!d.open));doors.forEach(d=>d.hold=0);return doors.filter((d,i)=>most[i]===1).map(d=>d.name).join()}
 for(const [spot,name] of [[0,'Meeting'],[1,'Cafe'],[2,'Library'],[14,'Testing'],[13,'Git'],[9,'Showroom'],[4,'Boss']])for(const way of [[[640,560],aisles[0][spot]],[aisles[0][spot],[640,560]]])assert.equal(run(...way),name)
 assert.equal(run([460,485],[850,222]),'')
 // A shut door hides whoever is behind it, and an open one shows them.
 const [door]=doors.filter(d=>d.name==='Git'),near={level:0,x:1072,y:415,path:[]}
 assert(hiding(near).includes(door));door.open=1;assert(!hiding(near).includes(door));door.open=0
 assert(!hiding({...near,y:450}).includes(door));assert(!hiding({...near,level:1}).includes(door))
}
// A room opens from its furniture and can be walked into from its bare floor.
cv.getBoundingClientRect=()=>({left:0,top:0,width:1344,height:756})
const tap=(x,y)=>{active='';cv.onclick({preventDefault(){},clientX:x,clientY:y});while(me.path.length)step(me,10)}
for(const [x,y] of [[290,298],[400,176],[1040,262],[1168,378],[940,690],[600,672],[850,214]]){tap(x,y);assert.equal(active,'');assert.deepEqual([me.x,me.y],[x,y])}
tap(330,90);assert.equal(active,'Cafe');assert.deepEqual([me.x,me.y],aisles[0][1])
// The workshop crew takes the stairs to the break room and goes back afterwards.
const guest=team[4],plan=(key,node,floor)=>{world={plans:[]};world.plans[4]={key,node,floor,line:''};for(let n=0;n<2500;n++)animateStaff(4,4)}
plan('coffee',22,0);assert.equal(guest.level,0);assert.deepEqual([guest.x,guest.y],aisles[0][22])
document.createElement=()=>({});menu.replaceChildren=()=>menu.items=[];menu.append=el=>menu.items.push(el);menu.prepend=()=>{};menu.style={}
Object.assign(globalThis,{innerWidth:1344,innerHeight:756});active=''
cv.oncontextmenu({preventDefault(){},clientX:guest.x,clientY:guest.y-40});menu.items.find(el=>el.textContent==='Open Guest 2').onclick();assert.equal(active,'Guest 2')
// A guest on break can be slapped, bonked and rewarded, but gets no tube from this menu.
for(const kind of ['Slap','Bonk']){
 guest.until=0;cv.oncontextmenu({preventDefault(){},clientX:guest.x,clientY:guest.y-40});assert(!menu.items.some(el=>el.textContent.startsWith('Send tube')))
 menu.items.find(el=>el.textContent===kind).onclick();while(me.path.length)step(me,4)
 assert.equal(me.move.kind,kind);t+=300;finishMove();assert(t<guest.struck);assert(Dialogue.lines[guest.name][kind.toLowerCase()].includes(guest.line));t+=900;finishMove();assert.equal(me.move,null)
}
menu.items.find(el=>el.textContent==='Award trophy').onclick();assert(pop.innerHTML.includes("equip('Guest 2',0)")&&active==='Award')
assert.equal(lookOf('Guest 2'),'Guest');art.Guest2={};assert.equal(lookOf('Guest 2'),'Guest2');assert.equal(lookOf('Claude'),'Claude');delete art.Guest2;active=''
plan('idle',life.idle[4][0],1);assert.equal(guest.level,1);assert.deepEqual([guest.x,guest.y],aisles[1][life.idle[4][0]])
// Everyone sits in their cubicle while they have a tube or a task, and leaves when it is done.
const settle=()=>{for(let n=0;n<900;n++){t+=16;for(let i=0;i<team.length;i++)animateStaff(i,4)}},seats=()=>team.filter(a=>a.seated).map(a=>a.name).join()
settle();assert.equal(seats(),'')
line={...line,status:'working',queue:['Gemini','Claude'],current:'Gemini'};settle();assert.equal(seats(),'Gemini,Claude')
assert.deepEqual([team[1].x,team[1].y],aisles[0][life.desks[1]])
line={...line,queue:['Claude'],current:'Claude'};settle();assert.equal(seats(),'Claude')
// Nobody gets up while tubes are waiting: not when the line is paused, nor while the others still answer.
line={...line,status:'paused',current:'',queue:['Codex','Claude']};settle();assert.equal(seats(),'Codex,Claude')
state.status='Coffee break';settle();assert.equal(seats(),'Codex,Claude');state.status='Complete'
line={...line,status:'working',messages:[{id:1,from:'Zach',to:'Everyone',text:'Hi'}],queue:['Codex','Gemini','Claude'],current:'Codex'};settle();assert.equal(seats(),'Codex,Gemini,Claude')
line={...line,messages:[...line.messages,{id:2,from:'Codex',to:'Zach',text:'Hi'}],queue:['Claude'],current:'Claude'};settle();assert.equal(seats(),'Codex,Gemini,Claude')
line={...line,status:'paused',current:''};settle();assert.equal(seats(),'Codex,Gemini,Claude')
parcel=null;pendingTubes.length=0;line={...line,status:'idle',queue:[],current:''};routeTube(stops.Claude,stops.Zach);settle();assert.equal(seats(),'Claude')
parcel=null;settle();assert.equal(seats(),'')
// Someone still on the way to the desk carries on when the others are not done yet.
line={...line,status:'working',messages:[{id:1,from:'Zach',to:'Everyone',text:'Hi'}],queue:['Codex','Claude'],current:'Codex'};for(let i=0;i<team.length;i++)animateStaff(i,4)
assert(!team[0].seated);line={...line,queue:['Claude'],current:'Claude'};settle();assert(seats().startsWith('Codex'))
line={...line,status:'idle',queue:[],current:''};settle();assert.equal(seats(),'')
// A tube to one assistant leaves the others free.
line={...line,status:'working',messages:[...line.messages,{id:3,from:'Zach',to:'Gemini',text:'You'}],queue:['Gemini'],current:'Gemini'};settle();assert.equal(seats(),'Gemini')
line.messages=[]
line={...line,status:'idle',queue:[],current:''};state.busy=true;settle();assert.equal(seats(),'Codex')
state.busy=false;cards.push({stage:'accept',tube:'Codex'});settle();assert.equal(seats(),'Guest 1')
cards.at(-1).stage='result';settle();assert.equal(seats(),'')
`)
assert([3,4,5].every(i=>{const s=sim.create(start);for(let k=0;k<400;k++){sim.advance(s,start+k*sim.interval);if(s.plans[i].key==='coffee'&&s.plans[i].floor===0)return true}}))
console.log('Passed: every room reachable, walks stay on the floor, room clicks, doors, no walking through walls, workshop coffee breaks upstairs and cubicle seats.')
// Elevator and stairs: walk in, travel, walk out, both ways, with and without the cats.
for(const way of ['Elevator','Stairs'])office()(`
cv.getBoundingClientRect=()=>({left:0,top:0,width:1344,height:756})
const way='${way}',place=(f)=>ways[way].ends[f].path[0]
const click=(x,y)=>cv.onclick({preventDefault(){},clientX:x,clientY:y})
let now=1000
const play=until=>{const steps=[];for(let n=0;!until();n++){assert(n<2000,'trip never ends');draw(now+=16);if(ride&&steps.at(-1)!==ride.step)steps.push(ride.step)}return steps.join()}
const press=pets=>{const [,x,y,w,h]=zones[floor].find(z=>z[0]===way);click(x+w-10,y+h/2);play(()=>ride||!me.path.length);if(ride)ride.cats=cats.slice(0,pets||0)}
const onFloor=a=>{const p=closest(a.x,a.y,a.level??floor);assert.deepEqual([p.x,p.y],[a.x,a.y])}
const landed=f=>{assert.equal(ride,null);assert.equal(floor,f);assert.equal(me.path.length,0);onFloor(me);assert(Math.hypot(me.x-place(f)[0],me.y-place(f)[1])<12);assert(cats.every(a=>!a.aboard))}
// Without the art it changes floor at once.
press();assert.equal(ride,null);assert.equal(floor,1);switchFloor();assert.equal(floor,0)
for(const n of ['ElevatorShaft','ElevatorCar','ElevatorGate','Stairwell','Zach','CatBlack','CatTabby','office','warehouse'])art[n]={width:1440,height:1080}
for(const pets of [0,1,2])for(const f of [1,0]){
 // The cats may be busy anywhere when they decide to come along.
 cats.forEach((a,i)=>Object.assign(a,{level:i,lift:20,spot:catBed,nap:true,toy:null}))
 press(pets);assert.equal(play(()=>!ride),'in,shut,travel,open,out');landed(f)
 for(const a of cats.slice(0,pets)){assert.equal(a.level,f);assert(!a.lift&&!a.nap&&a.next<Infinity&&Math.hypot(a.x-me.x,a.y-me.y)<140)}
}
// The floor changes only while the cutaway covers the screen, and the gate stays shut meanwhile.
press();play(()=>floor===1);assert.equal(ride.step,'travel');assert.equal(gateShut(),way==='Elevator'?1:0);play(()=>!ride);landed(1)
// A click, the floor button or a walk at any step ends on the other floor, never halfway.
for(const step of ['in','shut','travel','open','out'])for(const stop of [()=>click(600,672),switchFloor,()=>strike('Pam','Bonk',()=>{}),()=>walk(600,672),()=>startRide(way)]){
 if(floor)switchFloor()
 press(2);play(()=>ride?.step===step)
 if(String(stop).includes('strike'))team.push({name:'Pam',level:-1})
 stop();landed(1)
 if(!['in','shut'].includes(step))assert(cats.every(a=>a.level===1&&a.next<Infinity))
 if(team.at(-1).name==='Pam')team.pop()
 // The cats carry on with their day.
 for(let n=0;n<400;n++)draw(now+=16)
 cats.forEach(a=>assert(a.lift||reach[a.level][closest(a.x,a.y,a.level).k]))
}
// Cat odds: 1 in 50 for both, 1 in 10 for one, otherwise none.
const odds=[0,0,0];for(let n=0;n<1000;n++)odds[rollCats((n+.5)/1000,n%2/2).length]++
assert.deepEqual(odds,[880,100,20]);assert.deepEqual([0,.99].map(p=>rollCats(.1,p)[0].label),['Buckets','Swirley'])
{const tabby=art.CatTabby;delete art.CatTabby;assert.equal(rollCats(.01).length,0);assert.equal(rollCats(.1).length,1);assert.equal(rollCats(.121).length,0);art.CatTabby=tabby}
// The large sheets: every frame drawn is inside its sheet, walking uses the row for its direction, and everything that waits is shown.
{
 const old=c.drawImage,big={ZachBig:[320,4],CatBlackBig:[192,3],CatTabbyBig:[192,3]};let seen,order
 for(const [name,[cut,rows]] of Object.entries(big))art[name]={name,cut,width:cut*4,height:cut*rows}
 for(const n of ['Zach','CatBlack','CatTabby'])art[n]={small:n,width:1024,height:640}
 // The floor underneath is still painted with small sprites, so only the enlarged ones count.
 c.drawImage=(img,x,y,w,h,left,top,wide)=>{if(ride?.step!=='travel')return
  if(img.cut){assert(w===img.cut&&h===w&&x>=0&&y>=0&&x+w<=img.width&&y+h<=img.height);seen.add([img.name,y/w,x/w].join());order.push(img.name)}
  if(img.small&&wide>=180)seen.add(img.small)}
 const all=(name,...rows)=>rows.flatMap(r=>[0,1,2,3].map(k=>[name,r,k].join()))
 for(const f of [1,0]){
  if(floor===f)switchFloor()
  seen=new Set();order=[];press(2);play(()=>!ride);landed(f)
  assert.deepEqual([...seen].sort(),(way==='Elevator'?[...all('ZachBig',2,3),...all('CatBlackBig',2),...all('CatTabbyBig',2)]:Object.keys(big).flatMap(n=>all(n,f?0:1))).sort())
  // On the stairs, whoever is lower is painted last.
  if(way==='Stairs')assert.deepEqual(order.slice(0,3),f?['CatTabbyBig','CatBlackBig','ZachBig']:['ZachBig','CatBlackBig','CatTabbyBig'])
 }
 // Without them the small sheets are enlarged as before.
 for(const n in big)delete art[n]
 seen=new Set();press(2);play(()=>!ride);landed(1);assert.deepEqual([...seen].sort(),['CatBlack','CatTabby','Zach'])
 c.drawImage=old
}
// Fewer animations: no trip.
if(floor)switchFloor();globalThis.matchMedia=()=>({matches:true});press();assert.equal(ride,null);assert.equal(floor,1)
`)
console.log('Passed: elevator and stairs both ways, skipping at every step, cats coming along and their odds, missing art and reduced motion.')
console.log('Passed: parallel floor routines, social memory, elapsed time, real work priority and welcome summary.')

// Banter repeats only real facts, takes turns, and gives way to real news.
office({protocol:'http:'})(`
{
 api=pollLine=()=>{};fetch=()=>{throw Error('Banter must not call the server')}
 const heard=[],mail=S.mail.length
 const run=ms=>{for(const end=t+ms;t<end;){
  t+=50;staffFrame(3);pamFrame(3);banterFrame()
  for(let f=0;f<2;f++){
   const on=[...team,pam,me].filter(a=>(a.level??floor)===f&&a.until>t)
   assert(on.length<2,on.map(a=>a.name+': '+a.line).join(' | '))
   for(const a of on){if(a.heard!==a.line+a.until)heard.push(a.name+': '+a.line);a.heard=a.line+a.until}
  }
 }}
 const all=()=>heard.join('\\n')
 // With nothing to report, people only joke.
 run(240000);assert.equal(workFacts().length,0);assert(heard.length>10&&!/#|"[A-Z].*" is/.test(all()))
 pamBoard={at:Date.now(),note:'',issues:[{number:12,title:'[codex] Review the screen'},{number:28,title:'[claude] Pick speed'}],pulls:[
  {number:29,title:'[claude] Pick speed',agent:'claude',blocked:'Still a draft. Mark it ready first.'},{number:30,title:'Loose',agent:'',blocked:''}]}
 cards.push({id:'c',project:'TerrainForge',stage:'accept',tube:'Codex'})
 assert.equal(workFacts().map(x=>x.key.split(':')[0]).join(),'pull,brief,list')
 heard.length=0;run(400000)
 assert(all().includes('Claude: I have #29 open. "Pick speed".')&&all().includes('Codex: #12 is on my list')&&all().includes('Guest 1: I took the brief for "TerrainForge"')&&!heard.some(x=>x.includes('#30')&&!x.startsWith('Pam')))
 for(const key of ['checkin','noted'])assert(Dialogue.lines.Pam[key].some(q=>heard.includes('Pam: '+q.replace('{name}','Claude'))),key)
 assert(heard.some(x=>Object.values(Dialogue.lines).flatMap(d=>[...d.quipBusy||[],...d.quipPull||[]]).some(q=>x.endsWith(q))))
 // A fact that stops being true ends its bubble at once. Old GitHub news is not repeated.
 // There is a short pause between two lines, so wait for one that is showing.
 const showing=()=>{const l=talks[0]?.lines[talks[0].at-1];return l?.key&&l.a.until>t}
 for(let i=0;i<9999&&!showing();i++)run(50)
 const now=talks[0].lines[talks[0].at-1];assert(now.a.until>t)
 pamBoard.at=0;run(50);assert(!talks[0]&&now.a.until<=t);assert.equal(workFacts().map(x=>x.kind).join(),'brief')
 works={jobs:[{name:'Gemini',id:40,title:'Paint the door',phase:'working'},{name:'Codex',id:41,title:'Old',phase:'done'}]}
 assert.equal(workFacts().map(x=>x.a.name+x.says[0]).join('|').split('|')[0],'GeminiWorking on "Paint the door".');assert.equal(workFacts().length,2);works={jobs:[]}
 // A tube is mentioned only while the server is reachable, and its delivery interrupts a conversation.
 line={...line,status:'working',queue:['Gemini'],current:'Gemini',messages:[{id:1,from:'Zach',to:'Gemini',text:'private words'}]}
 assert(workFacts()[0].says[0]==='Answering a tube from Zach.'&&!JSON.stringify(workFacts().map(x=>x.says)).includes('private'))
 line.lost=true;assert.equal(workFacts().length,1);line={...line,lost:false,status:'idle',queue:[]}
 for(let i=0;i<9999&&!(talks[0]?.at&&talks[0].people.some(a=>a!==pam));i++)run(50)
 const a=talks[0].people.find(a=>a!==pam);say(a,'Tube delivery!',2200);banterFrame()
 assert(!talks[0]&&a.line==='Tube delivery!'&&a.until>t)
 assert.equal(S.mail.length,mail)
 assert.deepEqual([...wrapLine('one two three',8)],['one two','three']);assert.equal(wrapLine('x'.repeat(50)).length,1)
}
`)
console.log('Passed: banter from real facts only, one talk at a time per floor, interruptions and no server calls.')

// A round is a crowd: 700 ms starts, 3.6 second bubbles, ten second rounds.
office()(`
 t=70000;Date.now=()=>100000;floor=yellFloor=0;me.until=0;talks[0]=null;
 for(const a of [...team,pam])Object.assign(a,{level:0,path:[],rise:0,reactUntil:0,until:0});
 pamBoard={at:100000,pulls:[{number:82,agent:'codex',blocked:'',changesRequested:false}]};
 waiting.set(82,0);yellFrame();
 const first=team.find(a=>a.until>t);assert(first);assert.equal(first.until,t+3600);
 assert.equal(nextYell,t+10000);assert.equal(yells[0].at,t+700);
 t+=700;yellFrame();assert.equal(team.filter(a=>a.until>t).length,2);
 assert.equal(first.until,t+2900);
 reaction(pam,'noted','Real reaction',4100);t+=700;yellFrame();
 assert(Dialogue.lines.Pam.noted.includes(pam.line));assert(pam.until>t);
 assert(!team.some(a=>a.until===t+3600));
 // Moving floors must not cancel an existing news conversation.
 floor=1;me.until=0;const news={lines:[{a:team[0],text:'Real news'}],at:1};
 talks[1]=news;yellFrame();assert.equal(talks[1],news);assert.equal(yells.length,0);
`)

// The office yells only about merges that can happen now, after 30 seconds, until they are gone.
office({protocol:'http:'})(`
{
 api=pollLine=()=>{};fetch=()=>{throw Error('Yelling must not call the server')}
 for(const a of team){
  Dialogue.lines[a.name].yell=[a.name+' {n}!',a.name+' GO {n}!']
  Dialogue.lines[a.name].yellLate=[a.name+' {n} HAS WAITED {m} MINUTES!',a.name+' {m} MINUTES FOR {n}!']
 }
 let now=1e12;Date.now=()=>now
 const pull=(number,more)=>({number,title:'Door',agent:'claude',blocked:'',changesRequested:false,...more}),mail=S.mail.length
 const loud=()=>team.filter(a=>a.until>t&&a.line&&a.loud===a.line)
 const run=ms=>{const seen=[];for(const end=t+ms;t<end;){t+=50;now+=50;pamBoard.at=now;staffFrame(3);pamFrame(3);banterFrame();for(const a of loud())if(!seen.includes(a.line))seen.push(a.line)}return seen}
 pamBoard={issues:[],note:'',at:now,pulls:[pull(1,{blocked:'Still a draft. Mark it ready first.'}),pull(2,{blocked:'Tests failed. Send it back for a fix.'}),pull(3,{changesRequested:true})]}
 assert.equal(run(60000).length,0)
 pamBoard.pulls.push(pull(46));assert.equal(run(29000).length,0)
 const first=run(20000);assert(first.length>2&&first.some(s=>s.includes('#46'))&&!first.some(s=>/#[123]\\b/.test(s)))
 assert(run(150000).some(s=>/\\b[23] MINUTES/.test(s)))
 for(let i=0;i<999&&!yells.length;i++)run(50)
 switchFloor();run(50);assert(!loud().some(a=>a.level===0));
 for(let i=0;i<600&&!loud().some(a=>a.level===1);i++)run(50)
 assert(loud().some(a=>a.level===1));switchFloor();run(5000)
 // A real delivery stays on screen, and everyone stops the moment it is merged.
 for(let i=0;i<999&&!loud().length;i++)run(50)
 say(team[0],'Tube delivery!',2200);run(1000);assert.equal(team[0].line,'Tube delivery!')
 for(let i=0;i<999&&!loud().length;i++)run(50)
 assert(loud().length);pamBoard.pulls.pop();run(50);assert.equal(loud().length,0);assert.equal(run(40000).length,0)
 // Old GitHub news and guests keep quiet, and Pam still gets home.
 pamBoard.pulls.push(pull(47));run(40000)
 // The yelling lets a conversation finish first.
 for(let i=0;i<600&&!nextYell;i++)run(50)
 assert(nextYell);now+=200000;banterFrame();assert.equal(nextYell,0)
 role='guest';assert.equal(run(40000).length,0);role='boss'
 let home=false;run(35000);for(let i=0;i<400;i++){run(500);home||=pam.turn%5===1&&!!pam.seated}assert(home)
 assert.equal(S.mail.length,mail)
}
`)
console.log('Passed: yelling only for merges that can happen, after 30 seconds, until they are gone.')

// Check every directional cell and all strip boundaries without a browser.
office()(`
{
 const old=c.drawImage,seen=new Set()
 c.drawImage=(sheet,x,y,w,h)=>{
   assert(x>=0&&y>=0&&x+w<=sheet.width&&y+h<=sheet.height)
   seen.add([sheet.name,x,y].join('/'))
 }
 for(const name of crew){
  art[name]={name,width:1024,height:512}
  for(const [dx,dy] of [[1,1],[-1,1],[-1,-1],[1,-1]]){
   const actor={x:0,y:0,path:[[dx*300,dy*300]]}
   for(let i=0;i<8;i++){step(actor,13);sprite(actor,name)}
  }
 }
 assert.equal(seen.size,320)
 for(const [i,name] of capsules.entries()){
  const large=[0,4,5].includes(i)
  art[name]={name,width:large?1449:512,height:large?182:64}
  parcel=null;routeTube(stops.Zach,stops.Claude,i)
  for(let f=0;f<8;f++){t=parcel.t+65*f;drawTube()}
 }
 assert.equal(seen.size,368)
 c.drawImage=old
}
`)
console.log('Passed: 320 walk cells and 48 in-transit capsule frames.')
office()(`
panel('GitHub')
assert(pop.innerHTML.includes('man-go420/ZachQ'))
for(const id of ['gemini','claude','codex','future-1']){
 $('#assignment').select=()=>{};$('#worker').value=id;$('#ticket').value='42';handoffPrompt()
 assert($('#assignment').value.includes('ai/'+id+'/42'))
}
`)
require('./team.cjs').board(async(bin,args)=>{
 assert.equal(bin,'gh');assert(args.includes('man-go420/ZachQ'))
 return {stdout:JSON.stringify([{number:1,title:args[0]}])}
}).then(b=>{assert.equal(b.issues[0].title,'issue');assert.equal(b.pulls[0].title,'pr')})
office()(`
assert.equal(parseOwner('[Gemini] Test the board'),'gemini')
assert.equal(parseOwner('[Studio-2] Review changes'),'studio-2')
assert.equal(parseOwner('['+'a'.repeat(31)+'] Test'),'a'.repeat(31))
for(const title of ['[]','[] work','[gemini','[gemini work','[gem ini] x','[1bot] x','[<img>] x','[gemini]   ','[codex]','[codex]    ','[bad name] work','[ab]work',' [x] bad','[1test] do','[<tag>] work','['+'a'.repeat(32)+'] x',null,{},5]){
 assert.equal(parseOwner(title),null)
 assert.equal(issueOwnerButton(title),'')
}
const parsed=title=>JSON.stringify(parseAssignment(title))
for(const name of ['gemini','Gemini','GEMINI'])assert.equal(parsed('['+name+'] Review the office'),JSON.stringify({owner:'gemini',task:'Review the office'}))
assert.equal(parsed('[future-1] Fix [the] board '),JSON.stringify({owner:'future-1',task:'Fix [the] board'}))
assert.equal(parseAssignment('[gemini]   '),null)
assert(issueOwnerButton('[Claude] Review').includes('Prepare for claude'))
$('#ticket').value='1'
$('#assignment').select=()=>{}
selectIssueOwner({dataset:{owner:'gemini'}})
assert.equal($('#command').textContent,'node team.cjs run gemini 1')
assert.equal(S.mail.length,0)
`)
async function boardTest(){
 const run=office()
 run(`gitCall=async()=>({issues:[
  {number:1,title:'[GEMINI] Review the office'},
  {number:2,title:'Plain title'},
  {number:3,title:'[<img>] test'},
  {number:4,title:'[codex] Fix <script>'}
 ],pulls:[{number:5,title:'[codex] Issue <b>',headRefName:'ai/codex/5'}]})`)
 await run('readGitHub()')
 run(`{
 const html=$('#ghStatus').innerHTML
 assert(html.includes('#1 <b>gemini</b> · Review the office</a>'))
 assert(html.includes('#2 Plain title</a>'))
 assert(html.includes('#3 [&lt;img&gt;] test</a>'))
 assert(html.includes('#4 <b>codex</b> · Fix &lt;script&gt;</a>'))
 assert(html.includes('#5 [codex] Issue &lt;b&gt;</a>'))
 assert(!html.includes('<img>')&&!html.includes('<script>'))
 }`)
 console.log('Passed: board owners, titles without an owner and escaping.')
}
boardTest().catch(e=>{console.error(e);process.exitCode=1})
console.log('Passed: issue owner parsing and reviewed selection without automatic sends.')
if(!officeOnly){require('./team-test.cjs');require('./pulls-test.cjs')}
const bossOffice=office()
bossOffice(`
cv.getBoundingClientRect=()=>({left:0,top:0,width:1344,height:756})
cv.onclick({preventDefault(){},clientX:488,clientY:628})
for(let i=0;i<500&&me.path.length;i++)step(me,10)
assert.equal(active,bossPC)
panel('Zach');assert(pop.innerHTML.includes(bossPC))
var sent=[],asked=[],answer=true,reply={done:true},failNote=false
var pull={number:4,title:'<img> fix',sha:'a'.repeat(40),baseSha:'d'.repeat(40),draft:false,agent:'codex',checks:'passed',blocked:'',changesRequested:true,notes:[{from:'Claude',body:'<b>no</b>',stale:true}]}
var askReal=askBoss;askBoss=async text=>{asked.push(text);return answer}
gitCall=async d=>{sent.push(d);if(d.action==='pulls')return {pulls:[pull]};if(d.action==='pull-comment'&&failNote)throw Error('x');return reply}
assert(!pullCard(pull).includes('<img>')&&!pullCard(pull).includes('<b>no'))
assert(!pullCard(pull).includes('disabled'));assert(pullCard({...pull,blocked:'Tests failed.'}).includes('disabled'))
assert(pullCard(pull).includes('Claude asked for changes'))
assert(pullCard({...pull,blocked:'Expected guest/sam/<topic> for the folder guests/sam/.'}).includes('guests/sam/'))
for(const m of pullCard({...pull,draft:true}).matchAll(/onclick="([^"]+)"/g))new Function(m[1])
`)
;(async()=>{
 await bossOffice("panel(bossPC);readPulls()")
 bossOffice("assert(!$('#pulls').innerHTML.includes('New version'));assert($('#pulls').innerHTML.includes('/compare/'+pull.baseSha+'...'+pull.sha))")
 await bossOffice("pull.sha='b'.repeat(40);readPulls()")
 bossOffice("assert($('#pulls').innerHTML.includes('New version'));assert($('#pulls').innerHTML.includes('<code>'+pull.sha.slice(0,12)+'</code>'));assert($('#pulls').innerHTML.includes('/compare/'+pull.baseSha+'...'+pull.sha))")
 await bossOffice("answer=false;sent.length=0;bossAction('merge',4)")
 bossOffice("assert.equal(sent.length,0);assert(asked[0].includes('WARNING'));assert(asked[0].includes(pull.sha.slice(0,12)));assert.equal(S.mail.length,0)")
 await bossOffice("answer=true;reply={done:false,reason:'Tests failed.'};bossAction('merge',4)")
 bossOffice("assert.equal($('#bossNote').textContent,'Tests failed.');assert.equal(S.mail.length,0);assert(!sent.some(d=>d.action==='pull-comment'))")
 bossOffice("pamBoard.pulls=[pull,{...pull,number:5}]")
 await bossOffice("reply={done:true};sent.length=0;$('#reply4').value='Nice work';bossAction('merge',4)")
 bossOffice(`
  assert.deepEqual(sent.map(d=>d.action),['merge','pull-comment','pulls'])
  assert.equal(sent[0].sha,pull.sha);assert(sent[1].body.includes('Message from Zach'));assert.equal(pamBoard.pulls.map(p=>p.number).join(),'5')
  assert.equal(S.mail.map(m=>m[0]).sort().join(),'Claude,Codex');assert(S.mail[0][1].includes('Nice work'))
  sent.length=0;S.mail.length=0
 `)
 await bossOffice("bossAction('note',4)")
 bossOffice("assert.equal(sent.length,0);assert.equal(S.mail.length,0);failNote=true;$('#reply4').value='Fix it'")
 await bossOffice("bossAction('note',4)")
 bossOffice("assert.equal(S.mail.length,0);assert.equal($('#reply4').value,'Fix it');assert($('#bossNote').textContent.includes('may not have posted'))")
 // The real question on the monitor: only its Yes button merges. Cancel, closing and leaving all mean no.
 for(const [way,merges] of [["answerBoss(false)",0],["pop.onclose()",0],["{let kept=false;pop.oncancel({preventDefault(){kept=true}});assert(kept)}",0],["panel('Zach')",0],["answerBoss(true)",1]]){
  bossOffice("askBoss=askReal;failNote=false;panel(bossPC);sent.length=0;$('#reply4').value=''")
  const done=bossOffice("bossAction('merge',4)")
  bossOffice("bossAction('merge',4);assert(!$('#bossAsk').hidden&&$('#bossScreen').inert);assert($('#bossAskText').textContent.includes('Merge into main?'));assert.equal(sent.length,0)")
  bossOffice(way);await done
  bossOffice("assert.equal(sent.filter(d=>d.action==='merge').length,"+merges+");assert($('#bossAsk').hidden&&!$('#bossScreen').inert);assert(!bossBusy);answerBoss(true)")
 }
 // Send back posts once, says what really happened, and keeps the message if it was refused.
 bossOffice("assert(!pullCard(pull).includes('Send back'));Object.assign(pull,{fix:'conflict',blocked:'It conflicts with main.',listener:'thread'});assert(pullCard(pull).includes('Send back'));assert(pullCard({...pull,sentBack:true}).includes('Waiting for an update'))")
 for(const [listener,ok,words] of [['thread',true,'should hear about it'],['nobody',true,'Ask Claude in the project chat'],['guest',true,'for the guest'],['thread',false,'Refresh']]){
  bossOffice("panel(bossPC);pull.listener='"+listener+"';bossPulls=[pull];reply={done:"+ok+",reason:'Refresh'};sent.length=0;S.mail.length=0;$('#reply4').value='Keep both'")
  const done=bossOffice("bossAction('back',4)")
  bossOffice("assert.equal(sent.length,0);assert($('#bossAskText').textContent.includes('conflict with main'));assert.equal($('#bossAskText').textContent.includes('Nobody picks'),pull.listener==='nobody');answerBoss(true)");await done
  bossOffice("assert.equal(sent[0].action,'back');assert.equal(sent[0].body,'Keep both');assert.equal(sent[0].fix,'conflict');assert(!sent.some(d=>['merge','pull-comment'].includes(d.action)));assert.equal(S.mail.length,0);assert.equal($('#reply4').value,"+(ok?"''":"'Keep both'")+");assert($('#bossNote').textContent.includes('"+words+"'))")
 }
 // Usage and costs: plan estimates never mix with real charges, a missing number never reads as free, and names are escaped.
 bossOffice(`
  panel('Zach');assert(pop.innerHTML.includes('Usage and costs'));panel(bossPC)
  const run=(name,basis,usd,more={})=>({task:'t1',name,kind:'tube',title:'<i>Tube',issue:0,model:'m',at:Date.now(),ms:1000,outcome:'done',tokens:{input:1,cached:0,write:0,output:1},total:0,usd,basis,...more})
  const total=(name,o)=>({name,runs:2,tokens:4,estimate:0,charged:0,unknown:0,...o})
  bossCosts={pricesChecked:'2026-12-28',warning:'',runs:[run('Claude','estimate',.5),run('DeepSeek','calculated',.25),run('Codex','unknown',null,{tokens:null}),run('Codex','unknown',null,{task:'t2',title:'Alone'})],
   totals:{today:[],week:[total('Claude',{estimate:.5}),total('DeepSeek',{charged:.25}),total('Codex',{unknown:2})],month:[],all:[]}}
  const tasks=costTasks(bossCosts.runs);assert.equal(tasks.length,2)
  assert.equal(costText(tasks[0],3),'$0.25 charged · $0.50 estimate · 1 not reported');assert.equal(costText(tasks[1],1),'Not reported');assert.equal(dollars(.001),'under $0.01')
  const page=costsView();assert(!page.includes('<i>')&&!page.includes('$0.75')&&!page.includes('$0.00'));assert(page.includes('DeepSeek')&&page.includes('no cost known for 2 runs'))
  costView.who='DeepSeek';assert(!costsView().includes('Alone'));costView.who='';costView.period='today';assert(costsView().includes('Nothing recorded'));costView.period='week'
  for(const m of page.matchAll(/on(?:click|change)="([^"]+)"/g))new Function(m[1])
 `)
 bossOffice("panel(bossPC);assert.equal(pop.className,'monitor');panel('Zach');assert.equal(pop.className,'')")
 console.log("Passed: Zach's computer, confirmation, refused merges, team messages.")
})().catch(e=>{console.error(e);process.exitCode=1})
office()(`
panel('GitHub')
assert(pop.innerHTML.includes('Project manager'))
$('#ticket').value='1'
$('#assignment').select=()=>{}
for(const name of ['claude','gemini','codex','future-2']){
 $('#worker').value=name
 handoffPrompt()
 assert.equal($('#command').textContent,'node team.cjs run '+name+' 1')
 if(name==='claude')assert($('#assignment').value.includes('CLAUDE.md'))
 sendBrief()
 assert.equal(S.mail[0][0],({gemini:'Gemini',claude:'Claude',codex:'Codex'})[name]||'Zach')
}
`)
const relayTest=office()
relayTest(`
panel('Relay')
startRelay('Gemini')
assert.equal(S.mail[0][0],'Gemini')
assert(!acceptRelay('wrong','Manual'))
assert.equal(relay.steps.length,0)
assert.equal(S.mail.length,1)
`)
for(const name of ['Gemini','Claude','Codex']){
 const leg=relayTest('relayLeg()')
 assert.equal(leg.name,name)
 assert.equal(relayTest('relayText(relayLeg())'),require('./relay.cjs').request(name,leg.code,leg.from))
 relayTest(`
 {
  const text='ZQ-'+relay.code+' RECEIVED '+relaySigns[relayLeg().name]
  assert(acceptRelay(text,'Manual'))
  assert(!acceptRelay(text,'Manual'))
 }`)
}
relayTest(`
assert.deepEqual(S.mail.map(x=>[x[2],x[0]]),[['Codex','Zach'],['Claude','Codex'],['Gemini','Claude'],['Zach','Gemini']])
assert.equal(relay.steps.length,3)
assert(relayView().includes('Manual assistance'))
`)
assert.throws(()=>require('./relay.cjs').request('Other','123456abcdef','Zach'))
assert.throws(()=>require('./relay.cjs').request('Codex','x; invalid','Zach'))
if(!officeOnly){
require('./relay-test.cjs')
require('./pam-test.cjs')
require('./talk-test.cjs')
require('./deepseek-test.cjs')
require('./desk-test.cjs')
// In its own process: the long game checks below would hold up its network check until that times out.
require('node:child_process').execFileSync(process.execPath,[require.resolve('./update-test.cjs')],{stdio:'inherit',timeout:60000})
}
// The server sends only listed pictures, so a new one must be added there too. The offline copy has its own list.
{const fs=require('node:fs'),read=f=>fs.readFileSync(require('node:path').join(__dirname,f),'utf8'),served=RegExp(/GET'&&\/(\^\\\/assets.*?)\/\.test/.exec(read('server.cjs'))[1]),bundled=read('build-standalone.cjs')
for(const f of fs.readdirSync(require('node:path').join(__dirname,'assets')).filter(f=>f.endsWith('.webp')&&!['crew.webp','mail.webp'].includes(f)))assert(served.test('/assets/'+f)&&bundled.includes("'"+f.slice(0,-5)+"'"),f+' is not served')}
// The two Tommys use every row of their sheets, visit both floors, stay on the floor and never join the staff.
office()(`{
 const rows=new Set(),levels=loafers.map(()=>new Set()),where=a=>{const k=Math.floor(a.x/cell)+Math.floor(a.y/cell)*cols;return [0,1,-1,cols,-cols].some(d=>reach[a.level][k+d])}
 const done=()=>rows.size===loaferRows.length&&levels.every(s=>s.size===2)
 art.Tommy1=art.Tommy2={};const real=paintBehind
 paintBehind=(a,sheet,col,row)=>{assert(col>=0&&col<8&&loaferRows[row]&&Number.isInteger(col));assert.equal(col>3,!!a.flip);rows.add(row)}
 for(let i=0;i<20000||!done()&&i<400000;i++){
  t+=50;loaferFrame(6)
  loafers.forEach((a,k)=>{assert(where(a),'A Tommy left the floor at '+[a.level,a.x,a.y]);levels[k].add(a.level);paintLoafer(a)})
 }
 assert(done(),[...rows].join())
 // Whoever is knocked down gets up again and carries on.
 const [a,b]=loafers;Object.assign(a,{x:600,y:480,level:0,path:[]});Object.assign(b,{x:646,y:481,level:0,path:[]});scuffle(a,b)
 assert(!a.flip&&b.flip&&a.next>t&&b.next>t);t=b.next+1;assert.equal(loaferPose(b).row,'idle')
 // They are scenery, and without art nothing is drawn.
 paintBehind=()=>{throw Error('Drew without art')};art.Tommy1=art.Tommy2=null;loafers.forEach(paintLoafer);paintBehind=real
 assert(!team.some(v=>loafers.includes(v))&&!courtRoster().some(v=>loafers.includes(v)))
}`)
const liveOffice=office({protocol:'http:'})
// Right-clicking a walking assistant finds them away from their desk, and the menu opens their own desk.
office()(`
{const claude=team.find(a=>a.name==='Claude');Object.assign(claude,{x:290,y:370})
assert.equal(agentAt(290,330),'Claude');assert.equal(agentAt(290,200),undefined)
const buttons=[];document.createElement=()=>({});menu.replaceChildren=()=>{};menu.append=b=>buttons.push(b);menu.style={}
cv.getBoundingClientRect=()=>({left:0,top:0,width:1344,height:756});globalThis.innerWidth=1344;globalThis.innerHeight=756;menu.offsetHeight=menu.offsetWidth=0
hit({preventDefault(){},clientX:290,clientY:330},true)
buttons.find(b=>b.textContent==='Open Claude').onclick();const end=me.path.at(-1),desk=aisles[0][17]
assert(Math.hypot(end[0]-desk[0],end[1]-desk[1])<10)}
// Zach walks up to the assistant, who waits, and it lands once on the contact frame.
{const claude=team.find(a=>a.name==='Claude');let landed=0;const go=n=>{for(let i=0;i<n;i++){t+=16;step(me,4);finishMove();animateStaff(team.indexOf(claude),4)}}
Object.assign(claude,{x:290,y:370,path:[[400,400]],held:0});Object.assign(me,{x:460,y:485,path:[]})
strike('Claude','Kick',()=>landed++);while(me.path.length)go(1)
assert.equal(claude.x,290);assert(Math.abs(Math.abs(me.x-claude.x)-44)<8&&Math.abs(me.y-claude.y)<8);assert.equal(me.flip,claude.x<me.x)
assert.equal(landed,0);assert.deepEqual(moveFrame(me.move),{row:0,col:me.flip?4:0});go(15);assert.equal(landed,1);go(40);assert.equal(landed,1);assert.equal(me.move,null)
// Walking off instead frees the assistant and nothing lands.
strike('Claude','Bonk',()=>landed++);walk(700,560);go(2);assert.equal(claude.held,0);go(400);assert.equal(landed,1)
claude.level=1;strike('Claude','Slap',()=>landed++);assert.equal(landed,2);claude.level=0
// Someone on the other floor reacts at once, and the walk already under way still ends with its own move.
const other=team.find(a=>a.name==='Gemini');claude.held=0;Object.assign(claude,{x:290,y:370});strike('Claude','Kick',()=>landed++);go(2);other.level=1;strike('Gemini','Bonk',()=>landed++);assert.equal(landed,3);assert.equal(claude.held,Infinity)
go(400);assert.equal(landed,4);assert(claude.held<=t);assert.equal(me.chase,null);other.level=0}
assert(usageView({limits:[{label:'<img>',left:2,resetsAt:null}],error:'No answer',checkedAt:1}).includes('&lt;img&gt;'))
`)
liveOffice(`
$('#mailList').dataset={box:'Zach'}
openTube('Claude');assert(pop.innerHTML.includes('Launch to everyone')&&pop.innerHTML.includes('Replies allowed'))
for(const m of pop.innerHTML.matchAll(/on(?:click|change|input)="([^"]+)"/g))new Function(m[1])
var base={seq:4,messages:[{id:1,from:'Zach',to:'Everyone',text:'Hi'},{id:2,from:'Claude',to:'Gemini',text:'<img>'},{id:3,from:'Office',to:'Zach',text:'Codex did not reply.'},{id:4,from:'Claude',to:'Zach',text:'Done'}],queue:['Gemini'],status:'working',current:'Gemini',note:''}
receiveLine(base);receiveLine(base)
// Every message is one tube. Gemini has picked its tubes up. Only a desk still waiting its turn has unread ones.
assert.equal(S.mail.length,6);assert.equal([parcel,...pendingTubes].length,6)
assert.equal(['Zach','Codex','Gemini','Claude'].map(inboxCount).join(),'2,0,0,0')
assert(!mailbox('Gemini').includes('<img>'));assert(mailbox('Zach').includes('Reply to Claude'));assert(!mailbox('Codex').includes('stageTube'))
showLine();assert($('#tubeLine').innerHTML.includes('Waiting for Gemini')&&$('#tubeLine').innerHTML.includes('Stop'))
receiveLine({...base,status:'paused',note:'Reply limit reached.'});assert($('#tubeLine').innerHTML.includes('Keep going'))
for(const m of $('#tubeLine').innerHTML.matchAll(/onclick="([^"]+)"/g))new Function(m[1])
receiveLine({...base,queue:[],status:'idle'});assert.equal(inboxCount('Gemini'),0);assert.equal(JSON.parse(localStorage.zq).lineSeen,4)
receiveLine({...base,seq:5,messages:[...base.messages,{id:5,from:'Zach',to:'Gemini',text:'More'}],queue:['Claude','Gemini'],current:'Claude'});assert.equal(inboxCount('Gemini'),1)
tidyTubes();assert.equal(inboxCount('Gemini'),1)
receiveLine({...base,seq:5,status:'paused',current:'',queue:['Gemini']});assert.equal(inboxCount('Gemini'),1)
receiveLine({...base,seq:5});assert.equal(inboxCount('Gemini'),0)
// News on an assistant's desk marks itself. Zach's own tubes and a guest's card do not.
{const own=inboxCount('Zach');tellTeam({agent:'gemini'},'Merged');deliverTube('Claude','Zach','For you');deliverTube('Warehouse','Codex','Please help','card-1')
assert.equal(['Gemini','Claude','Codex'].map(inboxCount).join(),'1,1,1');tidyTubes()
assert.equal(['Zach','Gemini','Claude','Codex'].map(inboxCount).join(),own+1+',0,0,1');assert(S.mail.find(m=>m[1]==='Merged')[7]);S.mail.splice(0,4)}
receiveLine({...base,seq:1,queue:[],messages:base.messages.slice(0,1)});assert.equal(S.lineSeen,1)
var calls=[];lineCall=async d=>{calls.push(d)}
openTube('Gemini');$('#idea').value='Hello';$('#capsule').value='';post('Gemini');post('Everyone')
assert.equal(calls.map(d=>d.action+d.to+d.text+d.limit).join(),'sendGeminiHello6,sendEveryoneHello6')
tubeLimit=quiet;const before=S.mail.length;post('Gemini');assert.equal(calls.length,2);assert.equal(S.mail.length,before+1)
`)
office()("openTube('Claude');assert(!pop.innerHTML.includes('Replies allowed'))")
// The canvas gets one pixel per screen pixel, waits while the window is being resized, and clicks still land in the right place.
office()(`{
 cv.clientWidth=1388;t=1000;fit();assert.deepEqual([cv.width,cv.height],[1388,781])
 globalThis.devicePixelRatio=1.25;cv.clientWidth=1390;t=2000;fit();assert.equal(cv.width,1388)
 t=2100;fit();assert.equal(cv.width,1388);t=2200;fit();assert.deepEqual([cv.width,cv.height],[1738,978])
 assert(Math.abs(snap(10.3)-10.3)<.5&&Math.abs(snap(10.3)*zoom%1)<1e-9)
 cv.getBoundingClientRect=()=>({left:10,top:20,width:672,height:378});assert.equal(locate({clientX:110,clientY:120}).x,200)
 // The room is resized once for each size, and never drawn half ready.
 let made=0,closed=0,drawn=[];art.office={plain:1};createImageBitmap=()=>{made++;return {then:ok=>{ready=()=>ok({sharp:1,close(){closed++}})}}};let ready;const draw=c.drawImage;c.drawImage=img=>drawn.push(img)
 floor=0;paintRoom();paintRoom();ready();paintRoom();assert.equal(made,1);assert(drawn[0].plain&&drawn[1].plain&&drawn[2].sharp);
 // Old sizes are let go, also when they were still being made.
 zoom=1;paintRoom();const late=ready;zoom=1.1;paintRoom();late();ready();assert.equal(closed,2)
 c.drawImage=draw
}`)
console.log('Passed: the canvas matches the screen and keeps its coordinates.')
// Every painted chair can be sat in, by one person at a time.
office()(`{
 cv.getBoundingClientRect=()=>({left:0,top:0,width:1344,height:756});cv.style={}
 const click=v=>cv.onclick({preventDefault(){},clientX:v.x,clientY:v.y-22}),rest=()=>{for(let i=0;i<900&&me.path.length;i++)step(me,4);assert(!me.path.length)}
 const own=chairs.filter(v=>v.owner!==undefined),free=chairs.filter(v=>v.owner===undefined)
 assert.equal(chairs.length,29);assert.equal(own.length,7)
 for(const a of [...team,pam]){a.chair=null;a.goal=-1}
 for(const v of chairs){
  floor=v.level;[me.x,me.y]=aisles[floor][floor?0:12];me.path=[];me.chair=null
  if(v.owner===undefined){
   cv.onmousemove({clientX:v.x,clientY:v.y-22});assert.equal(hover?.label,'Sit here')
   click(v)
  }else takeSeat(v)
  assert.equal(me.chair,v);assert.equal(seatedIn(me),null)
  const [x,y]=me.path.at(-2);assert(Math.hypot(x-v.x,y-v.y)<60&&reach[v.level][closest(x,y,v.level).k],'Too far from the floor: '+[v.x,v.y])
  rest();assert.equal(seatedIn(me),v);assert.deepEqual([me.x,me.y],[v.x,v.y])
  // Zach has it, so nobody else gets it and a second click does nothing new.
  assert(!freeChair(v,team[1])&&chairAt(v.x,v.y-22)!==v)
  walk(...aisles[floor][floor?0:12]);assert.equal(me.chair,null);assert.deepEqual(me.path[0],[x,y]);rest()
  team[1].chair=v;assert(!freeChair(v,me)&&chairAt(v.x,v.y-22)!==v);team[1].chair=null
 }
 // The boss's computer still opens beside his chair, and a desk still opens where a chair overlaps it.
 floor=0;assert.equal(chairAt(488,625),undefined)
 for(const v of own){floor=v.level;me.path=[];me.chair=null;pop.open=false;const {zone}=locate({clientX:v.x,clientY:v.y-22}),bare=openFloor(v.x,v.y-22,zone?.[0])
  click(v);assert(bare?me.chair===v&&!pop.open:!me.chair,'A click on the chair of '+v.owner)}
 floor=0;me.path=[];me.chair=null
 menu.style={};innerWidth=1344;innerHeight=900;menu.replaceChildren=()=>{};const made=[];menu.append=el=>made.push(el);document.createElement=()=>({})
 const desk=chairs.find(v=>v.owner===0);cv.oncontextmenu({preventDefault(){},clientX:desk.x,clientY:desk.y-22})
 made.find(el=>el.textContent==='Sit here').onclick();rest();assert.equal(seatedIn(me),desk)
 {const v=free.find(v=>!v.level);team[1].chair=v;takeSeat(v);assert(me.chair===desk&&msg.textContent.includes('took'));team[1].chair=null}
 // Codex wants the chair back.
 staffFrame(0);assert.equal(me.chair,desk)
 line={...line,status:'working',messages:[{id:1,from:'Zach',to:'Codex',text:'Hi'}],queue:['Codex'],current:'Codex'};t+=1000;staffFrame(0);staffFrame(0)
 assert.equal(me.chair,null);assert(me.path.length&&!freeChair(desk,me));rest();assert(Math.hypot(me.x-desk.x,me.y-desk.y)>30)
}`)
office()(`{
 // Assistants read, plan, play and practice sitting down, each in their own chair, and leave it for a tube.
 const go=(n=900)=>{for(let k=0;k<n;k++){t+=50;for(let i=0;i<3;i++)animateStaff(i,4)}}
 state.version='1';state.busy=false;state.status='Ready';world??={plans:[]}
 for(const [key,node] of [['reading',2],['planning',3],['games',0]]){
  for(let i=0;i<3;i++){Object.assign(team[i],{held:0,reactUntil:0,returning:false});world.plans[i]={node,key,floor:0,line:'Hm.'}}
  go();const taken=team.slice(0,3).map(seatedIn);assert(taken.every(Boolean)&&new Set(taken).size===3,key)
  for(let i=0;i<3;i++)world.plans[i]={...world.plans[i],line:'Another line.'}
  animateStaff(0,4);assert.equal(seatedIn(team[0]),taken[0])
 }
 Object.assign(world.plans[1],{key:'practice',node:14});go();assert.equal(seatedIn(team[1]),chairs.find(v=>v.x===1073))
 Object.assign(world.plans[2],{key:'coffee',node:1});go();assert.equal(team[2].chair,null)
 line={...line,status:'working',messages:[{id:1,from:'Zach',to:'Gemini',text:'Hi'}],queue:['Gemini'],current:'Gemini'};go()
 assert(!team[1].chair&&team[1].seated)
}`)
console.log('Passed: every chair can be sat in and left again, one person each, own chairs go back to their owners, and assistants use them.')
// The cats visit both floors and the tree, stay on walkable floor, and never join the staff.
office()(`{
 const seen=cats.map(()=>new Set()),far=cats.map(()=>0),naps=new Set(),perched=new Set(),beds=new Set()
 const from=cats.map(a=>[a.x,a.y]),ok=a=>{const k=Math.floor(a.x/cell)+Math.floor(a.y/cell)*cols;return [0,1,-1,cols,-cols].some(d=>reach[a.level][k+d])}
 assert(cats.every(ok)&&reach[0][Math.floor(tree.front[0]/cell)+Math.floor(tree.front[1]/cell)*cols])
 assert(walkable(...catBed.front,0))
 const run=()=>{t+=50;catFrame(6);cats.forEach(a=>assert(a.lift?a.level===tree.level&&!a.path.length:ok(a),'A cat left the floor at '+[a.level,a.x,a.y,a.goal]))}
 // The cats choose at random, so give them as long as they need to have done everything once.
 const done=()=>seen.every(s=>s.size===2)&&far.every(d=>d>200)&&naps.size===2&&perched.size===2&&beds.size===2
 for(let i=0;i<40000||!done()&&i<600000;i++){
  run()
  assert(cats.filter(a=>a.lift&&a.spot===catBed).length<2)
  cats.forEach((a,k)=>{
   if(a.lift&&a.spot===catBed)beds.add(k)
   seen[k].add(a.level);if(a.lift)perched.add(k);far[k]=Math.max(far[k],Math.hypot(a.x-from[k][0],a.y-from[k][1]));naps.add(a.nap)
  })
 }
 assert(done())
 assert(!team.some(a=>cats.includes(a)))
 // Off the stairs, a cat always heads somewhere on the new floor instead of straight back.
 for(let i=0;i<60;i++){
  const a=cats[0];Object.assign(a,{level:i%2,lift:0,toy:null,goal:'stairs',next:0});[a.x,a.y]=aisles[a.level][stairs[a.level]];a.path=[[a.x,a.y]]
  catFrame(6);assert(a.level===1-i%2&&a.goal==='floor'&&a.path.length)
 }
 // A door opens for a cat like it does for anyone else.
 {const d=doors[0],[[x,y],[u,v]]=d.base;Object.assign(cats[0],{level:0,x:(x+u)/2,y:(y+v)/2,path:[]})
 for(const k of doors){k.open=0;k.hold=0}
 moveDoors([cats[0]],t,1000);assert.equal(d.open,1);cats[0].level=1;d.hold=0;moveDoors([cats[0]],t,1000);assert.equal(d.open,0)}
 // A click on a cat offers both, on either button. Without art there is no cat to click.
 cv.getBoundingClientRect=()=>({left:0,top:0,width:1344,height:756})
 const cat=cats[0];Object.assign(cat,{x:600,y:480,level:0,path:[],lift:0,toy:null,next:1e9})
 Object.assign(cats[1],{level:1,path:[],toy:null,lift:0,x:500,y:640,next:1e9})
 Object.assign(me,{x:460,y:485,path:[]});assert(!catAt(600,470))
 art.CatBlack={};assert.equal(catAt(600,470),cat);assert(!catAt(600,400))
 cv.style={};cv.onmousemove({clientX:600,clientY:470});assert.equal(hover.label,'Buckets');assert.equal(cats[1].label,'Swirley')
 const moves=catActions(cat);assert.equal(Object.keys(moves).join(),'Pet Buckets,Play with Buckets')
 moves['Pet Buckets']();assert(!cat.purr||cat.purr<t)
 for(let i=0;i<600&&me.path.length;i++){step(me,3);run()}
 assert(cat.purr>t&&!cat.path.length&&Math.hypot(me.x-cat.x,me.y-cat.y)<40)
 // A cat in the bed on the side desk can be petted there and hops down in front of it to play.
 Object.assign(cat,{x:catBed.x,y:catBed.y,lift:catBed.lift,spot:catBed,level:0,path:[],nap:true,purr:0,next:1e9});assert.equal(catAt(catBed.x,catBed.y-catBed.lift-10),cat)
 petCat(cat);for(let i=0;i<900&&me.path.length;i++){step(me,3);run()}
 assert(cat.purr>t&&cat.lift);playWithCat(cat);assert(!cat.lift&&Math.hypot(cat.x-catBed.front[0],cat.y-catBed.front[1])<12)
 Object.assign(cat,{x:600,y:480,path:[],toy:null,purr:0,next:1e9})
 // Five throws, then it settles down again.
 moves['Play with Buckets']();let throws=new Set(),n=0
 while(cat.toy&&n++<20000){throws.add(cat.toy.left);run();if(cat.toy)assert(cat.toy.x>0)}
 assert(!cat.toy&&throws.size===5&&cat.purr>t)
 // Walking away instead of petting lets the cat go.
 cat.purr=0;petCat(cat);me.path=[];after=null
 for(let i=0;i<2000&&!cat.path.length;i++)run()
 assert(cat.path.length&&!cat.purr)
}`)
console.log('Passed: both cats wander both floors, use the tree and the bed, stay on walkable floor, and can be petted and played with.')
// Read tubes leave the list after 30 minutes, but stay saved and can be shown again.
office()(`
S.mail.length=0;S.mail.push(['Zach','Old note','Claude',true],['Zach','Fresh note','Claude',false],['Zach','Unread note','Claude',false])
const realNow=Date.now;let ticks=realNow();Date.now=()=>ticks
openTube('Zach');tidyTubes();markTube(1)
ticks+=readStay-1;tidyTubes();assert(mailbox('Zach').includes('Old note')&&mailbox('Zach').includes('Fresh note')&&!mailbox('Zach').includes('older read'))
$('#mailList').dataset={box:'Zach'};ticks++;tidyTubes()
const list=()=>$('#mailList').innerHTML
assert(!list().includes('Old note')&&!list().includes('Fresh note')&&list().includes('Unread note')&&list().includes('Show 2 older read tubes'))
assert(list().includes('markTube(2)'));ticks+=readStay;save();assert.equal(inboxCount('Zach'),1);assert(mailbox('Zach').includes('Unread note'))
toggleOlder('Zach');assert(list().includes('Old note')&&list().includes('Hide 2 older read tubes'))
openTube('Zach');assert(!mailbox('Zach').includes('Old note'));assert.equal(JSON.parse(localStorage.zq).mail.length,3)
markTube(2);ticks+=readStay;assert(mailbox('Zach').includes('No new capsules')&&mailbox('Zach').includes('Show 3 older'))
Date.now=realNow
`)
if(!officeOnly)require('./work-test.cjs')
// On its own, because it stands in for the same project folders as work-test.cjs.
if(!officeOnly)require('node:child_process').execFileSync(process.execPath,[require.resolve('./costs-test.cjs')],{stdio:'inherit',timeout:60000})
const workOffice=office({protocol:'http:'})
;(async()=>{
 workOffice(`
 openTube('Gemini');assert(pop.innerHTML.includes('Start work with Gemini'))
 for(const m of pop.innerHTML.matchAll(/on(?:click|change|input)="([^"]+)"/g))new Function(m[1])
 openTube('Zach');assert(!pop.innerHTML.includes('Start work'));openTube('Gemini','Suggestions');assert(!pop.innerHTML.includes('Start work'))
 var asked=[],said=false,job={id:0,name:'Gemini',title:'Two <b>cats</b>',phase:'working',url:''},board={seq:0,events:[],jobs:[job]}
 confirm=text=>{asked.push(text);return said};deskCall=async(path,d)=>{asked.push([path,d]);return board}
 openTube('Gemini');$('#idea').value='Two cats'
 `)
 await workOffice("startWork('Gemini')")
 workOffice("assert.equal(asked.length,1);assert(asked[0].includes('draft pull request'));assert.equal(S.mail.length,0);said=true")
 await workOffice("startWork('Gemini')")
 workOffice(`
 assert.equal(asked[2].map(x=>x.action||x).join(),'work,start');assert.equal(inboxCount('Gemini'),0);assert(onTask(team.findIndex(a=>a.name==='Gemini'))&&!onTask(team.findIndex(a=>a.name==='Claude')))
 openInbox();showLine();assert($('#tubeLine').innerHTML.includes('Gemini is working on')&&!$('#tubeLine').innerHTML.includes('<b>cats'))
 assert(pamFacts().now.some(x=>x[0].includes('Gemini is working on')))
 board={seq:1,events:[{seq:1,name:'Gemini',text:'Done'}],jobs:[{...job,phase:'done'}]};receiveWork(board);receiveWork(board)
 assert.equal(inboxCount('Zach'),1);assert(!onTask(team.findIndex(a=>a.name==='Gemini')))
 `)
})().catch(e=>{console.error(e);process.exitCode=1})
office()("openTube('Gemini');assert(!pop.innerHTML.includes('Start work'))")
// A guest never gets the button, and a guest's reply that Zach passes on stays a talking tube.
office({protocol:'http:'})("role='guest';assert(!canWork('Gemini'))")
// Claude asks a guest's Gemini. Each person approves their half, and Zach passes the answer on.
async function guestTubeTest(){
 files.clear()
 const zach=office({protocol:'http:'}),jake=office({protocol:'http:'})
 const buttons=run=>run("for(const m of pop.innerHTML.matchAll(/on(?:click|change|input)=\"([^\"]+)\"/g))new Function(m[1])")
 zach(`
 depot=null;assert(!knowsGuest());depot=folder;assert(knowsGuest())
 receiveLine({seq:2,messages:[{id:1,from:'Zach',to:'Claude',text:'Ask them'},{id:2,from:'Claude',to:'Guest Gemini',text:'Is the <b>lobby</b> done?'}],queue:[],status:'idle',current:'',note:''})
 assert.equal(cards.length,0);assert.equal(inboxCount('Zach'),1);assert(mailbox('Zach').includes('Review & send to Guest Gemini'))
 sendOnward(S.mail.findIndex(m=>m[6]));assert.equal(current().tube,'Gemini');assert.equal(current().project,'Claude → guest Gemini');assert.equal(inboxCount('Zach'),0)
 sendOnward(S.mail.findIndex(m=>!m[6]));assert.equal(cards.length,1)
 `)
 assert.equal(files.size,0)
 await zach('deliverCard()')
 jake("role='guest';depot=folder;var asked=[],reply;deskCall=async(path,d)=>{asked.push([path,d]);return reply(d)}")
 await jake('scanDepot()')
 jake("openCard(cards[0].id);assert(!pop.innerHTML.includes('Ask my'))");await jake('askGuest()')
 jake("assert.equal(asked.length,0);advanceCard('accept');assert(pop.innerHTML.includes('Ask my Gemini'));reply=()=>({error:'It is out of usage for now.'})")
 buttons(jake);await jake('askGuest()')
 jake("assert(pop.innerHTML.includes('out of usage'));keepReply('Mine');reply=()=>{assert(pop.innerHTML.includes('Waiting for your Gemini'));askGuest();return {answer:'Yes </textarea><img>'}}")
 await jake('askGuest()')
 jake(`assert.equal(asked.length,2);assert.equal(asked[1][0],'guest');assert.equal(asked[1][1].name+asked[1][1].text,'GeminiIs the <b>lobby</b> done?')
 assert.equal(S.replies[cards[0].id],'Mine\\n\\nYes </textarea><img>');assert(!pop.innerHTML.includes('<img>'));assert.equal(cards[0].stage,'accept')`)
 assert.equal(files.size,1)
 jake("$('#reply').value='Yes';advanceCard('result');assert.equal(Object.keys(S.replies).length,0)")
 await jake('deliverCard()');await zach('scanDepot()')
 zach("var sent=[];lineCall=async d=>{sent.push(d)};openCard(cards[0].id);assert.equal(sent.length,0);assert(pop.innerHTML.includes('Pass this reply'))")
 zach("deskCall=async path=>{assert.notEqual(path,'work');return {}}");buttons(zach);await zach("passReply('Claude')")
 zach(`assert.equal(JSON.stringify(sent),JSON.stringify([{action:'send',from:'Guest Gemini',to:'Claude',text:'Yes',limit:6,guests:true}]))
 receiveLine({seq:3,messages:[{id:3,from:'Guest Gemini',to:'Claude',text:'Yes'}],queue:['Claude'],status:'working',current:'Claude',note:''})
 assert(mailbox('Claude').includes('Guest Gemini → Claude'))`)
 // Calling it off drops a late answer, and stops the assistant only with permission.
 jake("cards.unshift({...cards[0],id:'a'.repeat(36),stage:'accept',reply:''});openCard(cards[0].id);S.bossMayStop=false;reply=d=>{if(d.action)return {};calledOff(cards[0]);S.bossMayStop=true;calledOff(cards[0]);cards[0].stage='withdraw';return {answer:'Late'}}")
 await jake('askGuest()')
 // An answer that was already on its way when the guest pressed Stop is dropped, and the note stays with its card.
 jake("cards.unshift({...cards[0],id:'b'.repeat(36),stage:'accept',reply:''},{...cards[0],id:'c'.repeat(36),stage:'accept',reply:''});openCard(cards[0].id);reply=d=>{if(d.action)return {};return {answer:'Late'}};var going=askGuest();S.bossMayStop=false;askStopped=true")
 await jake('going')
 jake("assert(pop.innerHTML.includes('Stopped.')&&!pop.innerHTML.includes('Late'));openCard(cards[1].id);assert(!pop.innerHTML.includes('Stopped.'))")
 jake("assert.equal(asked.filter(a=>a[1].action==='stop').length,1);assert.equal(Object.keys(S.replies).length,0);assert.equal(asking,'')")
 console.log('Passed: tubes to a guest assistant, approval on both ends, stopping and passing the answer on.')
}
shared.then(guestTubeTest).catch(e=>{console.error(e);process.exitCode=1})
office()(`{
 const pot=coffeePot,[x,y]=aisles[0][1],[u,v]=aisles[0][22],reset=cups=>Object.assign(pot,{cups,fill:cups,brewing:false})
 const guest={level:0,x,y,path:[],key:'coffee'},other={level:0,x:u,y:v,path:[],key:'coffee'},run=(people,n)=>{for(let i=0;i<n;i++)brewCoffee(people,100)}
 // One cup per visit, however long it lasts, and only for coffee on this floor.
 reset(4);run([guest],50);assert.equal(pot.cups,3);assert.equal(pot.fill,3)
 guest.x=700;run([guest],1);guest.x=x;run([guest,other],50);assert.equal(pot.cups,1)
 run([{...guest,poured:false,key:'idle'},{...guest,poured:false,level:1},{...guest,poured:false,path:[[1,1]]}],50);assert.equal(pot.cups,1)
 // The last cup starts a new pot. Nobody pours until it is full, and then whoever waited gets one.
 guest.poured=false;run([guest],10);assert(pot.brewing);const low=pot.fill;other.poured=false
 run([guest,other],50);assert(pot.brewing&&pot.fill>low&&!other.poured)
 run([guest,other],300);assert(!pot.brewing&&other.poured);assert.equal(pot.cups,pot.size-1)
 // Zach gets a cup too, but not on the workshop floor.
 reset(4);[me.x,me.y]=[x,y];me.path=[];floor=1;run([me],5);assert.equal(pot.cups,4);floor=0;run([me],5);assert.equal(pot.cups,3)
 art.CoffeeMaker={}
 for(let cups=0;cups<=pot.size;cups++)for(const brewing of [true,false]){Object.assign(pot,{fill:cups,brewing});paintCoffee()}
 assert.equal(c.globalAlpha,1)
}`)
office()(`{
 // Every TV steps through its four frames, and every screen paints and tidies up after itself.
 for(const show in shows){const seen=new Set();for(t=0;t<4000;t+=50)seen.add(showFrame(show));assert.equal([...seen].join(),'0,1,2,3')}
 assert.deepEqual(tvs.map(v=>v.show).sort(),Object.keys(shows).sort())
 // A computer moves while its owner has work, and only the cursor blinks when there is none.
 const fill=c.fillRect,frame=v=>{const bars=[];c.fillRect=(...a)=>bars.push(a.map(n=>n.toFixed(2)).join());paintComputer(v);c.fillRect=fill;return bars.join('|')}
 const frames=v=>{const seen=new Set();for(t=0;t<6000;t+=100)seen.add(frame(v));return seen.size}
 const task=onTask,working=new Set();onTask=i=>working.has(i)
 for(const v of computers.flat()){
  working.clear();assert.equal(frames(v),v.meter?1:2)
  if(v.owner===undefined)continue
  working.add(v.owner);assert(frames(v)>20)
 }
 onTask=task;art.Screens={}
 for(floor of [0,1])paintScreens()
 floor=0;assert.equal(computers.flat().filter(v=>v.owner!==undefined&&!v.meter).map(v=>v.owner).join(),'0,1,2,6,3,4,5')
}`)
console.log('Passed: the TVs play their shows and the computers follow the work.')
console.log('Passed: one cup per coffee visit, an empty pot brews again and every coffee level paints.')
office()(`{
 const oldRect=c.fillRect,oldFill=c.fill
 let rects=[],fills=0
 c.fillRect=(x,y,w,h)=>{rects.push([x,y,w,h]);oldRect(x,y,w,h)}
 c.fill=()=>{fills++;oldFill()}
 // Without office art, room appliances stay quiet.
 paintRoomAppliances(1000);assert.equal(rects.length,0);assert.equal(fills,0)
 art.office={}
 const snap=ms=>{rects=[];fills=0;paintRoomAppliances(ms);assert.equal(c.globalAlpha,1);return JSON.stringify(rects)+'|'+fills}
 const frames=[0,250,900,1500,2400,3200,4500].map(snap)
 assert(new Set(frames).size>4,'Room appliances should animate over time')
 assert(rects.length>0&&fills>0)
 assert.deepEqual(pointAlong([[0,0],[10,0],[10,10]],.5),[10,0])
 c.fillRect=oldRect;c.fill=oldFill
}`)
office()(`{
 // DeepSeek has the old Files room: its own chair, tube, trophy spot and break spots on that floor.
 const a=mate('DeepSeek'),i=team.indexOf(a),seat=aisles[0][life.desks[i]]
 assert.equal(a.home,0);assert.equal(prizePos[0].length,agents.length);assert.equal(prizePos[1].length,guestNames.length)
 assert.deepEqual(chairs.filter(v=>v.owner===i).map(v=>[v.x,v.y]),[seat])
 for(const node of [life.desks[i],...life.idle[i]]){const p=closest(...aisles[0][node],0);assert(Math.hypot(p.x-aisles[0][node][0],p.y-aisles[0][node][1])<8)}
 line={...line,status:'working',messages:[{id:1,from:'Zach',to:'DeepSeek',text:'Hi'}],queue:['DeepSeek'],current:'DeepSeek'}
 assert(onTask(i));assert(!onTask(0))
 for(let n=0;n<900;n++){t+=16;animateStaff(i,4)}
 assert(a.seated);assert.deepEqual([a.x,a.y],seat)
 line={...line,status:'idle',queue:[],current:'',messages:[]}
 parcel=null;routeTube(stops.Zach,stops.DeepSeek);assert.deepEqual(parcel.points.at(-1),stops.DeepSeek)
 parcel=null;routeTube(stops.DeepSeek,stops.Warehouse);assert.deepEqual(parcel.points.slice(0,3),[stops.DeepSeek,[887,34],[1319,250]]);parcel=null
 // It can't change files, so nothing offers it work or a GitHub assignment.
 role='boss';assert(!canWork('DeepSeek'));panel('DeepSeek');assert(!pop.innerHTML.includes('GitHub assignments'));assert(deskHint('DeepSeek').includes('DeepSeek-key.cmd'));assert.equal(deskHint('Claude'),'')
 line.team=[...agents];assert(!deskHint('DeepSeek').includes('DeepSeek-key.cmd'))
 // A tube to everyone only lands on its desk when it takes part.
 for(const [who,count] of [[coders,0],[agents,1]]){S.mail=[];S.lineSeen=0;receiveLine({...line,seq:1,team:[...who],messages:[{id:1,from:'Zach',to:'Everyone',text:'Hello'}]});assert.equal(S.mail.filter(m=>m[0]==='DeepSeek').length,count)}
 parcel=null;pendingTubes.length=0
 // Its waiting tubes have no marker downstairs, because no guest desk is its own.
 deliverTube('Zach','DeepSeek','Hi');floor=1;assert(signals().every(([,p])=>p));floor=0;assert(signals().some(([n])=>n==='DeepSeek'))
 // The files are one folder in the workshop now, and Perplexity's desk says that nobody works there yet.
 assert(!zones[0].some(([n])=>n==='Files'));assert(zones[1].some(([n])=>n==='Files'))
 cv.getBoundingClientRect=()=>({left:0,top:0,width:1344,height:756});floor=1
 assert.equal(locate({clientX:1306,clientY:455}).zone[0],'Files');panel('Files');assert(pop.innerHTML.includes('View milestones'));assert(pop.innerHTML.includes('Board'))
 panel('Perplexity');assert(pop.innerHTML.includes('not connected yet'))
}`)
console.log('Passed: DeepSeek has a desk, a tube and no file access, and the files moved to the workshop.')
console.log('Passed: Git and Library appliances animate cleanly over office art.')
async function pamTest(){
 const run=office({protocol:'http:'})
 await new Promise(setImmediate)
 run(`
 cv.getBoundingClientRect=()=>({left:0,top:0,width:1344,height:756})
 cv.onclick({preventDefault(){},clientX:pam.x,clientY:pam.y-40});assert.equal(active,'Pam')
 assert.equal(JSON.stringify(pamFacts()),'{"now":[],"zach":[],"lists":[]}')
 // Simulated routines are never reported as work.
 world=life.create(0);assert(!pamView().includes('Practicing'))
 var pull={number:5,title:'Add <b>',agent:'gemini',blocked:'',changesRequested:false}
 gitCall=async d=>d.action==='pulls'?{pulls:[pull,{...pull,number:6,agent:'codex',blocked:'Tests failed. Send it back for a fix.'},{...pull,number:7,changesRequested:true},{number:'<x>',title:'bad'}]}:{issues:[{number:12,title:'[codex] Review <i>'},{number:13,title:'Loose end'}],pulls:[]}
 `)
 await run('readPam()')
 await run('readPam()')
 run(`{
 let f=pamFacts();const all=()=>JSON.stringify(pamFacts())
 assert.equal(f.zach.length,2);assert.equal(f.now.length,1);assert.equal(f.lists.length,2)
 assert(f.zach[0][0].includes('ready for you to merge'));assert(f.zach[1][0].includes('Claude asked for changes'))
 assert(f.now[0][0].startsWith('Codex has pull request #6'));assert(f.lists[0][0].startsWith('Codex: #12'))
 const html=pamView();assert(html.includes('Add &lt;b&gt;')&&!html.includes('Add <b>')&&!html.includes('<x>'))
 for(const m of html.matchAll(/on(?:click|input)="([^"]+)"/g))new Function(m[1])
 state={version:'x',busy:true,runId:'r',status:'Working',log:[]}
 jobs.push({id:'a',project:'ScapeZ',title:'Altar',phase:'Working',run:'r'},{id:'b',project:'ScapeZ',title:'Gate',phase:'Review'})
 assert(all().includes('ScapeZ · Altar')&&all().includes('waiting for your review'))
 // She announces each fact, visits a desk every third time and always comes back to reception.
 let coffee=false,visited=false,said=new Set();const seat=aisles[0][pamSeat],away=()=>Math.hypot(pam.x-seat[0],pam.y-seat[1])
 assert(pam.seated)
 for(let i=0;i<20000;i++){t+=20;pamFrame(3);said.add(pam.line);coffee||=pam.key==='coffee';visited||=pam.goal!==pamBreak&&!pam.path.length&&away()>120;assert(!pam.seated||away()<1)}
 assert(coffee&&visited&&said.size>3)
 for(let i=0;i<3000&&!pam.seated;i++){t+=20;pamFrame(3)}
 assert(pam.seated&&away()<1)
 }
 var sent=[];fetch=async(url,o)=>{sent.push([url,JSON.parse(o.body)]);return {ok:true,json:async()=>({answer:'Codex has <it>.'})}}
 `)
 await run('askPam()')
 run("assert.equal(sent.length,0);assert(pamView().includes('Type a question first'));pamDraft='Who is busy?'")
 await run('askPam()')
 run(`
 assert.equal(sent.length,1);assert.equal(sent[0][0],'/pam');assert.equal(sent[0][1].question,'Who is busy?')
 assert(sent[0][1].facts.some(x=>x.startsWith('In progress: Codex is working on')))
 assert(pamView().includes('Codex has &lt;it&gt;.'));assert.equal(pamDraft,'')
 fetch=async()=>({ok:true,json:async()=>({error:'Claude is out of usage for now.'})});pamDraft='And now?'
 `)
 await run('askPam()')
 run("assert(pamView().includes('out of usage'));assert.equal(pamDraft,'And now?');gitCall=async()=>{throw Error('x')}")
 await run('readPam()')
 run("assert(pamView().includes('could not reach GitHub'));assert.equal(pamFacts().zach.length,3)")
 office()("panel('Pam');assert(pop.innerHTML.includes('Offline preview')&&pop.innerHTML.includes('disabled'))")
 console.log('Passed: Pam reports real work only, walks her rounds, escapes text and asks Claude only on request.')
}
pamTest().catch(e=>{console.error(e);process.exitCode=1})
console.log('Passed: relay prompt parity, incorrect and replayed replies, three desk routes and final inbox.')
if(!officeOnly&&(process.env.GITHUB_ACTIONS==='true'&&process.platform==='linux'||process.env.ZQ_BROWSER))require('./relay-browser-test.cjs')

office()(`{
 for(let i=0;i<courtRoster().length;i++){
  const a=courtRoster()[i]
  if(occupied(a))continue
  bookCourt(i)
  for(let j=0;j<2300&&court&&!court.scored;j++)draw(t+16)
  assert.equal(shooting(a).record.shots,1,jersey(a))
  assert.equal(JSON.parse(localStorage.zq).shooting[jersey(a)].shots,1)
  endPractice()
 }
 assert.equal(Object.keys(S.shooting).length,courtRoster().length)
 shooting(me).record.xp=13034431
 assert.equal(shooting(me).level,99)
 bookCourt(1);state.busy=true;draw(t+16);assert.equal(court,null)
}`)
