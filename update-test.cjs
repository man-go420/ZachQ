// Updates throwaway clones from a throwaway origin. Nothing here reaches GitHub.
const assert=require('node:assert/strict'),fs=require('node:fs'),net=require('node:net'),os=require('node:os'),path=require('node:path')
const {execFileSync}=require('node:child_process')
const {update,alreadyOpen}=require('./update.cjs')
const dir=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'zq-update-test-')))
const at=name=>path.join(dir,name)
const git=(where,...args)=>execFileSync('git',['-c','user.name=Test','-c','user.email=test@example.invalid','-c','commit.gpgsign=false','-c','core.autocrlf=false',...args],{cwd:where,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
const write=(where,text)=>fs.writeFileSync(path.join(where,'office.txt'),text)
const read=where=>fs.readFileSync(path.join(where,'office.txt'),'utf8')
;(async()=>{
 fs.mkdirSync(at('origin'));git(at('origin'),'init','-q','-b','main')
 fs.writeFileSync(at('origin/.gitignore'),'.zq*\n')
 write(at('origin'),'one');git(at('origin'),'add','.');git(at('origin'),'commit','-qm','One')
 for(const name of ['pc','edited','ahead','branch'])git(dir,'clone','-q','-c','core.autocrlf=false',at('origin'),name)
 assert.equal(update(at('pc')),'The office is up to date.')

 git(at('origin'),'checkout','-qb','work');write(at('origin'),'two');git(at('origin'),'commit','-qam','Two')
 git(at('origin'),'checkout','-q','main');git(at('origin'),'merge','-q','--no-ff','work','-m','Merge pull request #5 from x/work','-m','Add tubes \u001b[31m\n\nMore')
 fs.writeFileSync(path.join(at('pc'),'.zq-life.json'),'saved')
 assert.equal(update(at('pc')),'The office was updated.\n - Add tubes [31m');assert.equal(read(at('pc')),'two')
 assert.equal(fs.readFileSync(path.join(at('pc'),'.zq-life.json'),'utf8'),'saved')

 // A newly tracked save must block the entire update, including unrelated changes.
 const before=git(at('pc'),'rev-parse','HEAD')
 git(at('pc'),'check-ignore','.zq-life.json')
 write(at('origin'),'three');fs.writeFileSync(at('origin/.zq-life.json'),'incoming')
 git(at('origin'),'add','-f','.zq-life.json');git(at('origin'),'commit','-qam','Include a save by mistake')
 const message=update(at('pc'))
 assert.equal(fs.readFileSync(at('pc/.zq-life.json'),'utf8'),'saved')
 assert.equal(read(at('pc')),'two')
 assert.equal(git(at('pc'),'rev-parse','HEAD'),before)
 assert.equal(git(at('pc'),'status','--porcelain'),'')
 assert.match(message,/replace a local file/)

 // Zach's own edits, commits and branches are left exactly as they were.
 write(at('edited'),'mine');assert.match(update(at('edited')),/changed by hand/);assert.equal(read(at('edited')),'mine')
 write(at('ahead'),'mine');git(at('ahead'),'commit','-qam','Mine');assert.match(update(at('ahead')),/nothing was changed/);assert.equal(read(at('ahead')),'mine')
 git(at('branch'),'checkout','-qb','other');assert.match(update(at('branch')),/not on main/);assert.equal(read(at('branch')),'one')
 // A download without its own history must not update a clone that happens to surround it.
 fs.mkdirSync(at('pc/copy'));assert.match(update(at('pc/copy')),/not a Git clone/)
 git(at('pc'),'remote','set-url','origin',at('gone'));assert.match(update(at('pc')),/Could not reach GitHub/)

 const server=net.createServer().listen(0,'127.0.0.1');await new Promise(ok=>server.once('listening',ok))
 const {port}=server.address();assert.equal(await alreadyOpen(port),true)
 await new Promise(ok=>server.close(ok));assert.equal(await alreadyOpen(port),false)
 console.log('Passed: updating a clean copy, keeping local work, offline launch and an office that is already open.')
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:4}))
