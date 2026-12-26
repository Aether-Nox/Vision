importScripts('config.js','geometry.js','lattice.js','classical.js','fusion.js')
let mlWorker,failedAt=-Infinity,why='',cached,baseline,lastTiles,lastQuality
let calibration=new Calibration(),temporal=new Stability(),history=new Consensus()
let cvReady=new Promise((resolve,reject)=>{
  try{
    importScripts('vendor/opencv.js')
    cv.then(runtime=>{globalThis.cv=runtime;resolve()})
  }catch(e){reject(e)}
})
function unload(){
  mlWorker?.terminate()
  mlWorker=cached=null
}
function infer(pixels,backend){
  if(performance.now()-failedAt<settings.retry)return Promise.resolve({error:why})
  return new Promise(resolve=>{
    function done(result){
      clearTimeout(timer)
      if(result.error){failedAt=performance.now();why=result.error;unload()}
      resolve(result)
    }
    const timer=setTimeout(()=>done({error:'ML timeout'}),settings.modelTimeout)
    try{
      mlWorker??=new Worker('ml-worker.js')
      mlWorker.onmessage=e=>done(e.data)
      mlWorker.onerror=e=>{e.preventDefault();done({error:'ML worker unavailable'})}
      mlWorker.postMessage({pixels,backend})
    }catch(e){done({error:e.message})}
  })
}
function invalidate(){
  temporal.reset();history=new Consensus();cached=null;lastTiles=null
}
function reset(){
  invalidate();calibration.reset();baseline=null;lastQuality=null;unload();failedAt=-Infinity
}
function same(a,b){return a?.length===b.length&&a.every((v,i)=>b[i]===v)}
async function analyze({frame,time,turn,manual,engine,backend,still}){
  await cvReady
  const started=performance.now()
  const {q,quality,drift,pixels,error}=calibration.read(frame,turn,manual)
  if(error){
    invalidate();baseline=null
    return {time,q,quality,drift,mode:SAFE,reason:error}
  }
  const {tiles,light,sharp,error:exposure}=inspect(pixels)
  const step=temporal.update(tiles,time)
  if(exposure||step.moving>settings.maxMoving||lastQuality&&Math.abs(light-lastQuality)>settings.change){
    invalidate();lastQuality=light
    return {time,q,pixels,quality,light,sharp,mode:SAFE,reason:exposure||'Scene changed • waiting'}
  }
  lastQuality=light
  lastTiles=tiles
  const meta={time,q,quality,drift,light,sharp,...step}
  const c={source:'cv',time,error:'Disabled'},m={source:'ml',time,error:'Disabled'}
  if(engine!=='ml'){
    try{c.squares=classical(tiles,baseline);c.error=null}
    catch(e){c.error=e.message||'CV failed'}
  }
  if(engine!=='cv'){
    m.error='Waiting for stable frame'
    if(still||step.stable){
      const duplicate=cached&&same(cached.pixels,pixels)&&time>=cached.time&&time-cached.time<settings.freshness
      const output=duplicate?cached.output:await infer(pixels,backend)
      if(!duplicate&&!output.error)cached={pixels,time,output}
      Object.assign(m,{error:null,...output,measured:duplicate?cached.time:time})
    }
  }
  const result=fusion(c,m,meta)
  // ML is event driven. Compare stable predictions across inference frames.
  if(engine==='cv'||step.stable){
    const consensus=history.push(result.squares)
    if(step.stable) result.squares=consensus
  }else history=new Consensus()
  if(result.blocked)invalidate()
  if(performance.now()-started>settings.freshness){
    invalidate();return {time,mode:SAFE,reason:'Frame expired'}
  }
  return {...meta,pixels,...result,c,m,elapsed:performance.now()-started}
}

let pending=Promise.resolve()
onmessage=({data})=>{
  pending=pending.then(async()=>{
    if(data.action==='reset'){reset();return}
    if(data.action==='reference'){baseline=lastTiles;invalidate();return}
    if(data.action==='clear'){baseline=null;invalidate();return}
    const result=await analyze(data)
    postMessage({id:data.id,...result},result.pixels?[result.pixels.buffer]:[])
  }).catch(e=>{
    reset();postMessage({id:data.id,mode:SAFE,reason:e.message||'Vision unavailable'})
  })
}
