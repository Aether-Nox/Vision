process.env.PORT=process.env.TEST_PORT||'49164'
process.argv.push('--sample')
const server=require('../scripts/server.cjs')
const {chromium}=require('playwright-core'),manifest=require('./manifest.json')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true})
 try{
 const page=await browser.newPage()
 page.on('pageerror',e=>console.error(e.message))
 await page.goto('http://127.0.0.1:'+process.env.PORT+'/')
 await page.waitForFunction(()=>document.querySelector('#storage').textContent.startsWith('Saved'))
 await page.click('#standard');await page.selectOption('#turn',String(manifest.turn))
 await page.click('#sample')
 await page.waitForFunction(()=>reading?.pixels)
 await page.click('#play')
 let accepted=0
 const start=Date.now()
 while(Date.now()-start<135000){
   const info=await page.evaluate(()=>({at:video.currentTime,ended:video.ended,proposed:[...document.querySelectorAll('#lines button')].map(b=>b.textContent),reason:$('review').textContent}))
   if(!info.proposed.length&&Math.floor(info.at)%3===0&&Math.abs(info.at-Math.floor(info.at))<.31)
     console.log(info.at,info.reason,await page.evaluate(()=>Object.values(reading?.squares||{}).map(v=>v.value).join('')))
   if(info.proposed.length){
      console.log(JSON.stringify(info))
      const line=info.proposed[0].replace('Confirm ','').split(' · ')
      if(info.proposed.length!==1||line.join()!=manifest.moves.slice(accepted,accepted+line.length).join()){console.log('Unexpected line, left pending');break}
      await page.click('#lines button');accepted+=line.length
      await page.waitForFunction(()=>!frozen)
      if(accepted===manifest.moves.length)break
      await page.click('#play')
   }
   if(info.ended)break
   await page.waitForTimeout(300)
 }
 console.log('matched',accepted,'of',manifest.moves.length)
 console.log(await page.evaluate(()=>[$('fen').textContent,$('review').textContent,logs.filter(l=>l.event==='search').slice(-6)]))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
