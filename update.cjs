// Start.cmd runs this before the office opens. It brings in what Zach merged, and never stops the office from opening.
const {execFileSync,spawn}=require('node:child_process')
const net=require('node:net'),path=require('node:path')
const port=47823
// Signs in through GitHub CLI only, so no password window can appear and hold up the launch.
const auth=['-c','credential.helper=','-c','credential.helper=!gh auth git-credential']
function update(dir=__dirname){
 const git=(...args)=>execFileSync('git',args,{cwd:dir,encoding:'utf8',timeout:30000,windowsHide:true,stdio:['ignore','pipe','pipe'],env:{...process.env,GIT_TERMINAL_PROMPT:'0'}}).trim()
 try{
  if(path.relative(dir,git('rev-parse','--show-toplevel')))return 'This copy is not a Git clone, so it cannot update itself.'
 }catch(e){return e.code==='ENOENT'?'Git is not installed, so the office cannot update itself.':'This copy is not a Git clone, so it cannot update itself.'}
 try{
  if(git('branch','--show-current')!=='main')return 'Not updated, because this folder is not on main.'
  if(git('status','--porcelain','--untracked-files=no'))return 'Not updated, because files in this folder were changed by hand.'
 }catch{return 'Not updated, because Git could not read this folder.'}
 try{git(...auth,'fetch','--quiet','origin','main')}
 catch{return 'Could not reach GitHub, so this is the version you already had.'}
 try{
  const before=git('rev-parse','HEAD')
  if(git('rev-list','--count','HEAD..FETCH_HEAD')==='0')return 'The office is up to date.'
  git('merge','--quiet','--ff-only','FETCH_HEAD')
  // GitHub puts the pull request title on the first line under its own heading.
  const titles=git('log','--first-parent','--merges','--format=%b%x00',before+'..HEAD').split('\0').map(b=>b.trim().split('\n')[0]).filter(Boolean)
  return ['The office was updated.',...titles.map(t=>' - '+t.replace(/[^\x20-\x7e]/g,''))].join('\n')
 }catch{return 'The update did not fit this copy, so nothing was changed. Ask Claude for help.'}
}
// Changing files under a running office would mix the old and new versions.
function alreadyOpen(at=port){
 return new Promise(ok=>{
  const s=net.connect({port:at,host:'127.0.0.1'}).setTimeout(2000)
  const done=open=>{s.destroy();ok(open)}
  s.on('connect',()=>done(true)).on('error',()=>done(false)).on('timeout',()=>done(false))
 })
}
module.exports={update,alreadyOpen}
if(require.main===module)alreadyOpen().then(open=>{
 if(!open)return console.log(update())
 console.log('The office is already open in another window. To update it, close that window and open Start.cmd again.')
 if(process.platform==='win32')spawn('explorer.exe',['http://127.0.0.1:'+port],{detached:true,stdio:'ignore'}).unref()
 process.exitCode=1
})
