// Faults are injected exclusively into disposable test requests.
process.env.PORT='49165'
process.argv.push('--sample')
const server=require('../scripts/server.cjs')
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true})
 try{
 const modes=[
   ['missing weights',"postMessage({error:'Weights unavailable'})",'CLASSICAL_CV_FALLBACK'],
   ['timeout','void 0','CLASSICAL_CV_FALLBACK'],
   ['invalid',"postMessage({squares:{a8:{value:'K',confidence:NaN}}})",'CLASSICAL_CV_FALLBACK'],
   ['out of memory',"throw new RangeError('simulated allocation failure')",'CLASSICAL_CV_FALLBACK'],
   ['CV fault',"postMessage({squares:{a8:{value:'r',confidence:.95}}})",'ML_ASSISTED'],
   ['both fail',"postMessage({error:'unavailable'})",'SAFE_RECOVERY'],
   ['conflict',"postMessage({squares:{e4:{value:'P',confidence:.99}}})",'SAFE_RECOVERY']
 ]
 const results=[]
 for(const [fault,body,expected] of modes){
  const page=await browser.newPage({serviceWorkers:'block'})
  try{
   // Use a Blob to ensure the nested worker receives the intended fault.
   await page.route('**/recognition.js',async r=>{
     const response=await r.fetch()
     let script=await response.text()
     const injected=JSON.stringify('onmessage=()=>{'+body+'}')
     script=script.replace("new Worker('ml-worker.js')","new Worker(URL.createObjectURL(new Blob(["+injected+"],{type:'text/javascript'})))")
     script+='\nsettings.modelTimeout=1100;'
     if(['both fail','CV fault'].includes(fault))script=script.replace('c.squares=classical(tiles,baseline)',"if(engine==='hybrid')throw Error('injected CV failure');c.squares=classical(tiles,baseline)")
     await r.fulfill({response,body:script})
   })
   await page.goto('http://127.0.0.1:49165/')
   await page.waitForFunction(()=>document.querySelector('#storage').textContent.startsWith('Saved'))
   await page.click('#standard')
   await page.waitForFunction(()=>confirmed.fen)
   const before=await page.evaluate(()=>confirmed.fen)
   await page.selectOption('#turn','1')
   await page.click('#debug');await page.selectOption('#engine','hybrid');await page.click('#diagnostics [data-close]')
   await page.click('#sample');await page.waitForFunction(()=>reading?.pixels)
   await page.click('#play')
   await page.waitForFunction(()=>reading?.stable&&reading.m?.error!=='Waiting for stable frame',null,{timeout:9000})
   const state=await page.evaluate(()=>({mode:reading.mode,reason:reading.reason,mlError:reading.m.error,confirmed:confirmed.fen}))
   if(fault!=='timeout')assert.notEqual(state.mlError,'ML timeout')
   assert.equal(state.mode,expected);assert.equal(state.confirmed,before)
   console.log('observed',fault,state.mode)
   const t=performance.now()
   await page.click('#debug');await page.selectOption('#engine','cv');await page.click('#diagnostics [data-close]')
   await page.waitForFunction(()=>reading?.stable&&reading.mode==='CLASSICAL_CV_FALLBACK',null,{timeout:9000})
   assert.equal(await page.evaluate(()=>confirmed.fen),before)
   results.push({fault,...state,manualSwitchRecoveryMs:performance.now()-t})
   console.log(JSON.stringify(results.at(-1)))
  }catch(e){console.error(fault,e.message);process.exitCode=1}finally{await page.close()}
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
