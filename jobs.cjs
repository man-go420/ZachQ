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
 const mine=new RegExp(`team\\.cjs["']?\\s+run\\s+${agent}\\s+${id}(\\s|$)`,'i')
 try{return mine.test(await commandLine(pid))}catch(e){
  // ps exits with 1 when the process is gone. Anything else means we could not look.
  if(process.platform!=='win32'&&e.code===1)return false
  throw Error('Could not check which terminal sessions are running.')
 }
}
function notes(agent,folder){
 return fs.readdirSync(folder).flatMap(name=>{
  const [,who,id]=noteName.exec(name)||[]
  if(who!==agent)return []
  const file=path.join(folder,name)
  try{
   const {pid}=JSON.parse(fs.readFileSync(file,'utf8'))
   return Number.isSafeInteger(pid)&&pid>1?[{id:+id,pid,file}]:[]
  }catch{return []}
 })
}
// One session that cannot be checked or stopped never hides the others.
async function each(agent,folder,act){
 const done=[],unsure=[]
 for(const note of notes(agent,folder)){
  try{
   if(await running(agent,note.id,note.pid)){await act?.(note);done.push(note.id)}
   else fs.rmSync(note.file,{force:true})
  }catch{unsure.push(note.id)}
 }
 return {done,unsure}
}
const list=(agent,folder=__dirname)=>each(agent,folder)
async function end({pid}){
 if(process.platform==='win32')return execFile('taskkill.exe',['/PID',String(pid),'/T','/F'],{windowsHide:true,timeout:15000})
 await execFile('pkill',['-TERM','-P',String(pid)]).catch(()=>{})
 try{process.kill(pid,'SIGTERM')}catch(e){if(e.code!=='ESRCH')throw e}
}
// Each session is checked again right before it is stopped.
const stop=(agent,folder=__dirname)=>each(agent,folder,end)
module.exports={record,list,stop}
