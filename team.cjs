const {execFile,execFileSync}=require('node:child_process')
const {promisify}=require('node:util')
const repo='man-go420/ZachQ',remote='https://github.com/'+repo+'.git'
const path=require('node:path'),fs=require('node:fs')
const run=(bin,...args)=>execFileSync(bin,args,{encoding:'utf8',cwd:__dirname}).trim()
const gh=(...args)=>run('gh',...args)
const git=(...args)=>run('git',...args)
const auth=['-c','credential.helper=','-c','credential.helper=!gh auth git-credential']
async function board(exec=promisify(execFile)){
 const list=async kind=>JSON.parse((await exec('gh',[kind,'list','--repo',repo,'--state','open','--limit','30','--json',kind==='pr'?'number,title,headRefName':'number,title'],{timeout:12000,windowsHide:true})).stdout)
 const [issues,pulls]=await Promise.all([list('issue'),list('pr')])
 return {issues,pulls}
}
function workspace(agent,number){
 if(!/^[a-z][a-z0-9-]{0,30}$/.test(agent||'')||!/^\d{1,9}$/.test(number||'')||+number<1)throw Error('Example: node team.cjs work gemini 12')
 if(git('remote','get-url','origin')!==remote)throw Error('Clone the repository over HTTPS first.')
 git(...auth,'fetch','origin','main')
 const dir=path.resolve(__dirname,'../ZachQ-'+agent+'-'+number)
 git('worktree','add','-b','ai/'+agent+'/'+number,dir,'origin/main')
 console.log('Open this folder in your assistant:',dir)
}
module.exports={board}
if(require.main===module){
 try{
  if(process.argv[2]==='work')workspace(...process.argv.slice(3))
  else throw Error('Use work <agent> <issue>')
 }catch(e){console.error(e.message);process.exitCode=1}
}
