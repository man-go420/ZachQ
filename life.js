// Shared clock for the local service and standalone browser. No task or network access.
const LivingOffice=(()=>{
 const interval=30000
 // The clock plans the first six. DeepSeek came later and only drifts between its own two spots.
 const names=['Codex','Gemini','Claude','Guest 1','Guest 2','Guest 3','DeepSeek']
 const home=i=>i<6?Math.floor(i/3):0
 // Cubicle seats, and the spots each one drifts between when there is nothing to do.
 const desks=[24,25,26,19,20,21,33]
 const idle=[[27,28],[29,30],[31,32],[22,23],[24,25],[26,27],[34,35]]
 const actions={
  desk:['At the desk','One more pass.'],idle:['Stretching their legs','Nothing on my desk.'],coffee:['Coffee break','Is this pot from yesterday?'],
  reading:['Reading the docs','Found the missing page.'],practice:['Practicing tests','Trying a smaller example.'],
  gallery:['Visiting the showroom','Look at that suspension!'],planning:['Sketching ideas','What if we moved this?'],
  games:['Playing a puzzle','One move left.'],arcade:['Playing the arcade','My last quarter. Probably.'],
  hoops:['Shooting hoops','Off the glass!'],build:['Practicing builds','Green lights all the way.'],
  board:['Checking the whiteboard','I see the next step.'],chat:['Catching up',''],work:['On assignment','Got it!']
 }
 const preferences=[
  ['practice','reading','coffee','games','gallery','planning'],
  ['gallery','planning','games','coffee','reading','practice'],
  ['reading','planning','coffee','gallery','practice','games'],
  ['hoops','arcade','build','board','coffee'],
  ['build','board','coffee','arcade','hoops'],
  ['arcade','hoops','coffee','build','board']
 ]
 const stations=[{practice:14,reading:2,coffee:1,games:0,gallery:10,planning:3},
                 {hoops:16,arcade:17,build:18,board:12,coffee:[22,0]}]
 const jokes=['the haunted printer','the bottomless mug','the forbidden tab','the forklift license','the mystery pallet','the last quarter']
 function create(now=Date.now()){
  return {tick:Math.floor(now/interval)-1,plans:[],pairs:{},events:[],breaks:0,chats:0,practice:0}
 }
 // A place is a spot on the person's own floor, or a spot and the floor it is on.
 function assign(s,i,key,place,line=actions[key][1]){
  const [node,floor=Math.floor(i/3)]=[place].flat()
  s.plans[i]={key,node,floor,line}
 }
 function remember(s,text){
  s.events.unshift({at:s.tick*interval,text})
  s.events.length=Math.min(s.events.length,18)
 }
 function meet(s,f,n,busy){
  const [a,b]=[[0,1],[1,2],[0,2]][n%3].map(i=>i+3*f)
  if(a===0&&busy)return
  const key=a+'-'+b,p=s.pairs[key]??={a,b,visits:0,wins:0,joke:jokes[n%3+3*f]}
  p.visits++;s.chats++
  const match=p.visits%3===0
  if(match)p.wins++
  const topic=match?(f?'arcade':'puzzle'):p.joke
  const first=match?'Best of three?':p.visits===1?'Heard about '+topic+'?':'Remember '+topic+'?'
  const second=match?'Rematch number '+p.wins+'!':p.visits===1?'That stays between us.':'Still makes me laugh.'
  const [u,v]=f?[7,6]:[6,7]
  assign(s,a,'chat',u,first);assign(s,b,'chat',v,second)
  remember(s,names[a]+' and '+names[b]+(match?' played a '+topic+' rematch.':' shared a joke about '+topic+'.'))
 }
 function advance(s,now=Date.now(),busy=false){
  const until=Math.floor(now/interval)
  if(s.tick===until)return false
  // A rolled-back system clock must not strand the simulation in the future.
  if(until<s.tick)s.tick=until-1
  s.tick=Math.max(s.tick,until-7*86400000/interval)
  while(s.tick<until){
   const k=++s.tick,h=new Date(k*interval).getHours(),used=[new Set(),new Set()]
   for(let i=0;i<6;i++)i===0&&busy?assign(s,i,'work',desks[i]):assign(s,i,'idle',idle[i][Math.floor((k+i)/3)%2])
   for(let f=0;f<2;f++){
    if(k%4===f*2)meet(s,f,Math.floor(k/4),busy)
    for(let i=f*3;i<f*3+3;i++)if(s.plans[i].key==='chat')used[f].add(s.plans[i].node)
    for(let j=0;j<3;j++){
     const i=f*3+(k+j)%3
     if(s.plans[i].key!=='idle'||(k+i)%5===0)continue
     const pref=preferences[i],pick=(k+2*i+Math.floor(k/5))%(pref.length+2)
     let key=pick>=pref.length?pref[0]:pref[pick]
     if((h===8||h===15)&&j===0)key='coffee'
     if((h===12||h===20)&&j===1)key=f?'hoops':'games'
     if((h<6||h>=22)&&j===2)key=f?'arcade':'reading'
     const place=stations[f][key]
     if(used[f].has(place))continue
     used[f].add(place);assign(s,i,key,place)
     if(['reading','practice','planning','build'].includes(key))s.practice++
     else s.breaks++
    }
   }
   if(k%4===1||k%4===3){
    const i=s.plans.findIndex((p,i)=>Math.floor(i/3)===(k%4===1?0:1)&&p.key!=='idle'&&p.key!=='work')
    if(i>=0)remember(s,names[i]+' · '+actions[s.plans[i].key][0])
   }
  }
  return true
 }
 return {names,home,desks,idle,actions,interval,create,advance}
})()
if(typeof module!=='undefined')module.exports=LivingOffice
