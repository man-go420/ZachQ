'use strict'
const fs=require('node:fs'),path=require('node:path')
const labels={codex:'OpenAI Codex CLI',claude:'Claude Code',agy:'Google Antigravity CLI'}
function missing(bin){return bin+' was not found. If not installed, install '+labels[bin]+' and restart the office.'}
function resolve(bin,args=[],platform=process.platform,env=process.env){
 if(platform!=='win32'||!Object.hasOwn(labels,bin))return [bin,args]
 const file=f=>{try{return fs.statSync(f).isFile()}catch{return false}}
 const dirs=(env.PATH||env.Path||'').split(';').map(x=>x.trim().replace(/^"|"$/g,'')).filter(x=>path.isAbsolute(x))
 if(env.USERPROFILE)dirs.push(path.join(env.USERPROFILE,'.local','bin'),path.join(env.USERPROFILE,'.antigravity','antigravity','bin'))
 if(env.APPDATA)dirs.push(path.join(env.APPDATA,'npm'))
 const roots=[]
 if(env.LOCALAPPDATA)roots.push(path.join(env.LOCALAPPDATA,'Microsoft','WinGet'))
 if(env.ProgramFiles)roots.push(path.join(env.ProgramFiles,'WinGet'))
 for(const root of roots){
  const link=path.join(root,'Links',bin+'.exe')
  if(file(link))return [link,args]
  if(bin!=='codex')continue
  const base=path.join(root,'Packages')
  let names
  try{names=fs.readdirSync(base)}catch{continue}
  for(const name of names.filter(n=>/^OpenAI\.Codex_/i.test(n))){
   for(const exe of ['codex.exe','codex-'+(process.arch==='arm64'?'aarch64':'x86_64')+'-pc-windows-msvc.exe']){
    const f=path.join(base,name,exe)
    if(file(f))return [f,args]
   }
  }
 }
 for(const dir of dirs){
  const f=path.join(dir,bin+'.exe')
  if(file(f))return [f,args]
 }
 // Resolve known npm entry points without interpreting batch files or prompt text.
 const entry={codex:'@openai/codex/bin/codex.js',claude:'@anthropic-ai/claude-code/cli.js'}[bin]
 if(entry)for(const dir of dirs){
  const js=path.join(dir,'node_modules',entry)
  if(file(path.join(dir,bin+'.cmd'))&&file(js))return [process.execPath,[js,...args]]
 }
 throw Object.assign(Error(missing(bin)),{code:'ENOENT'})
}
module.exports={resolve,missing}
