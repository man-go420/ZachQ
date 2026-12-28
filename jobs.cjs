// Terminal sessions started by `node team.cjs run`. Each leaves a note so the office can show and stop it.
const fs=require('node:fs'),path=require('node:path'),{promisify}=require('node:util')
const execFile=promisify(require('node:child_process').execFile)
const noteName=/^\.zq-job-([a-z][a-z0-9-]{0,30})-([1-9][0-9]{0,8})\.json$/
function record(agent,id,folder=__dirname){
 const file=path.join(folder,`.zq-job-${agent}-${id}.json`)
 fs.writeFileSync(file,JSON.stringify({pid:process.pid,startedAt:Date.now()}))
 return ()=>fs.rmSync(file,{force:true})
}
async function commandLine(pid){
 const [bin,args]=process.platform==='win32'
  ?['powershell.exe',['-NoProfile','-NonInteractive','-Command',`(Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}').CommandLine`]]
  :['ps',['-o','args=','-p',String(pid)]]
 return (await execFile(bin,args,{windowsHide:true,timeout:15000})).stdout
}
// Computers reuse process numbers, so an old note alone must never decide what gets stopped.
async function running(agent,id,pid){
 const mine=new RegExp(`team\\.cjs"?\\s+run\\s+${agent}\\s+${id}(\\s|$)`)
 try{return mine.test(await commandLine(pid))}catch(e){
  // ps exits with 1 when the process is gone. Anything else means we could not look.
  if(process.platform!=='win32'&&e.code===1)return false
  throw Error('Could not check which terminal sessions are running.')
 }
}
async function list(agent,folder=__dirname){
 const found=[]
 for(const name of fs.readdirSync(folder)){
  const [,who,id]=noteName.exec(name)||[]
  if(who!==agent)continue
  const file=path.join(folder,name)
  let note
  try{note=JSON.parse(fs.readFileSync(file,'utf8'))}catch{continue}
  if(!Number.isSafeInteger(note.pid)||note.pid<2)continue
  if(await running(agent,id,note.pid))found.push({id:+id,pid:note.pid,startedAt:note.startedAt})
  else fs.rmSync(file,{force:true})
 }
 return found
}
async function stop(agent,folder=__dirname){
 const jobs=await list(agent,folder)
 for(const {pid} of jobs){
  if(process.platform==='win32')await execFile('taskkill.exe',['/PID',String(pid),'/T','/F'],{windowsHide:true,timeout:15000})
  else{
   await execFile('pkill',['-TERM','-P',String(pid)]).catch(()=>{})
   try{process.kill(pid,'SIGTERM')}catch(e){if(e.code!=='ESRCH')throw e}
  }
 }
 return jobs.map(j=>j.id)
}
module.exports={record,list,stop}
