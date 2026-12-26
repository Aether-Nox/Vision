const fs=require('node:fs'),os=require('node:os'),{spawnSync}=require('node:child_process')
const m=require('../tests/manifest.json')
const hash=require('node:crypto').createHash('sha256').update(fs.readFileSync(m.source)).digest('hex')
if(hash!==m.hash)throw Error('Wrong recording')
function run(cmd,args){
 const p=spawnSync(cmd,args,{maxBuffer:32e6})
 if(p.status!==0) throw Error(p.error||p.stderr.toString())
 return p.stdout
}
const labels=run('python',['tests/labels.py']).toString().trim().split(/\r?\n/).map(JSON.parse)
function frame(t){
 const path='assets/bench-'+t+'.rgba'
 if(fs.existsSync(path))return {data:fs.readFileSync(path),width:m.width,height:m.height}
 const data=run(process.env.FFMPEG||'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe',
 ['-loglevel','error','-ss',String(t),'-i',m.source,'-frames:v','1','-pix_fmt','rgba','-f','rawvideo','-'])
 fs.writeFileSync(path,data)
 return {data,width:m.width,height:m.height}
}
async function benchmark(mode){
 const start=performance.now()
 await require('../tests/load.cjs')('model','fusion')
 const model=mode==='cv'?null:await loadModels(require('onnxruntime-web'),n=>fs.readFileSync('assets/'+n+'.onnx'))
 const startup=performance.now()-start
 const rows=[]
 for(const [t,index] of m.samples){
   const cal=new Calibration(), temporal=new Stability(), consensus=new Consensus()
   for(const offset of [-.5,-.25,0]){
     const f=frame(t+offset),cpu=process.cpuUsage(),ts=performance.now()
     const r=cal.read(f,m.turn), detected=performance.now()-ts
     let reason=r.error, obs={}, stable=false, raw={}, inferenceMs=0, active=SAFE
     if(!reason){
       const info=inspect(r.pixels)
       reason=info.error
       stable=temporal.update(info.tiles,(t+offset)*1000).stable
       if(!reason){
         const time=t+offset
         if(mode!=='ml')raw.cv={time,squares:classical(info.tiles)}
         if(model){
           const ts=performance.now()
           raw.ml={time,squares:await model.predict(r.pixels)}
           inferenceMs=performance.now()-ts
         }
         const output=fusion(raw.cv,raw.ml,{stable,time,quality:r.quality})
         active=output.mode
         reason=output.reason
         obs=consensus.push(output.squares)
       }
     }
     const elapsed=performance.now()-ts, usage=process.cpuUsage(cpu)
     const values=names.map(s=>obs[s]?.value||'?')
     const correct=index===null?null:names.filter((s,i)=>(values[i]===(labels[index][s]?'#':'.')||values[i]===labels[index][s])).length
     const corner=r.q?avg(m.corners.map((p,i)=>dist(p,r.q[i]))):null
     const row={obs,raw,active,inferenceMs,time:t+offset,index,reason,corner,correct,stable,detected,elapsed,cpuMs:(usage.user+usage.system)/1000,values:values.join(''),blocked:values.includes('~')}
     rows.push(row)
     if(!offset)console.log(t,index,reason||'',stable,corner?.toFixed(1),correct,values.join(''))
   }
 }
 const folder=process.env.REPORT_DIR||'reports/runs/'+Date.now()
 fs.mkdirSync(folder,{recursive:true})
 fs.writeFileSync(folder+'/'+mode+'.json',JSON.stringify({mode,hash,host:os.cpus()[0].model,node:process.version,settings,modelLoadMs:model?.loadMs,startup,peakKB:process.resourceUsage().maxRSS,rows},null,2))
}
benchmark(process.argv[2]||'cv').catch(e=>{console.error(e);process.exitCode=1})
