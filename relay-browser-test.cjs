// Exercise the actual page with manual fixtures, without signing into or calling a model.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {pathToFileURL}=require('node:url'),{execFileSync}=require('node:child_process')
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zq-ui-'))
try{
 const file=path.join(tmp,'test.html')
 execFileSync(process.execPath,[path.join(__dirname,'build-standalone.cjs'),file])
 const script=`<script>
 function smoke(){
  const button=label=>Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()===label).click()
  button('Relay test')
  button('Gemini first')
  for(const expected of [';) Gemini',':) Claude',':] Codex']){
   const prompt=document.querySelector('#relayPrompt').value
   const code=prompt.match(/ZQ-[a-f0-9]{12}/)[0]
   const input=document.querySelector('#relayPaste')
   input.value=code+' RECEIVED '+expected
   button('Check pasted reply')
  }
  const messages=JSON.parse(localStorage.zq).mail
  if(!document.querySelector('#relayBox').textContent.includes('Manual assistance')||
     messages.slice(0,4).map(row=>row[0]).join()!=='Zach,Codex,Claude,Gemini')throw Error('Unexpected relay result')
  document.body.innerHTML='<p>PASS-RELAY-UI</p>'
 }
 addEventListener('load',()=>{try{smoke()}catch(e){document.body.textContent='FAIL-RELAY-UI '+e.message}})
 </script>`
 fs.appendFileSync(file,script)
 const result=execFileSync(process.env.ZQ_BROWSER||'google-chrome',['--headless','--disable-background-networking','--no-first-run','--user-data-dir='+path.join(tmp,'profile'),'--dump-dom',pathToFileURL(file).href],{encoding:'utf8',maxBuffer:16000000,timeout:40000,stdio:['ignore','pipe','pipe']})
 if(!/<body[^>]*><p>PASS-RELAY-UI<\/p>/.test(result))throw Error('Browser test failed: '+(result.match(/<body[^>]*>(.{1,140})/)||[])[1])
 console.log('Passed: Chrome rendered the office, clicked the relay controls and recorded three manual fixture replies.')
}finally{fs.rmSync(tmp,{recursive:true,force:true,maxRetries:4})}
