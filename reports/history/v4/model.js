// Optional cstr MobileNetV3-Small classifiers, board_photo revision 4690fd54.
const classes='bknpqrBKNPQR'
function probabilities(logits, count){
  if(logits.length!==count||!logits.every(Number.isFinite))throw Error('Invalid logits')
  const top=Math.max(...logits), exp=Array.from(logits,x=>Math.exp(x-top))
  return {label:logits.indexOf(top),score:1/exp.reduce((a,b)=>a+b)}
}

function cropBatch(pixels,indices,piece){
  const h=piece?200:100,plane=h*100,n=settings.side
  const result=new Float32Array(indices.length*3*plane)
  const mean=[.485,.456,.406],sd=[.229,.224,.225]
  indices.forEach((i,k)=>{
    const r=i>>3,c=i%8
    const extent=50+Math.ceil(Math.abs(c-(c<4?4:3))*12.5)
    for(let y=0;y<h;y++) for(let x=0;x<100;x++){
      const a=piece?(c<4?50*(c+1)-1-x:50*c+x):c*50+x-25
      const b=piece?(r+1)*50+y-200:r*50+y-25
      const valid=a>=0&&b>=0&&a<400&&b<400&&(!piece||x<extent&&y>=Math.floor(r*100/7))
      const px=4*(Math.floor(a*n/400)+Math.floor(b*n/400)*n)
      for(let j=0;j<3;j++) result[(k*3+j)*plane+y*100+x]=((valid?pixels[px+j]/255:0)-mean[j])/sd[j]
    }
  })
  return result
}

async function loadModels(ort,source){
  ort.env.wasm.numThreads=1
  const start=performance.now()
  async function open(name){
    const bytes=await source(name)
    if(settings.backend==='webgpu'&&globalThis.navigator?.gpu){
      try{return await ort.InferenceSession.create(bytes,{executionProviders:['webgpu']})}catch{}
    }
    return ort.InferenceSession.create(bytes,{executionProviders:['wasm']})
  }
  const occ=await open('occupancy'),types=await open('pieces')
  async function infer(session,pixels,indices,piece){
    const answers=[]
    for(let j=0;j<indices.length;j+=settings.batch){
      const chunk=indices.slice(j,j+settings.batch)
      const tensor=new ort.Tensor('float32',cropBatch(pixels,chunk,piece),[chunk.length,3,piece?200:100,100])
      const out=(await session.run({[session.inputNames[0]]:tensor}))[session.outputNames[0]]
      const length=piece?12:2
      if(out.data.length!==chunk.length*length) throw Error('Unexpected model output')
      chunk.forEach((_,k)=>answers.push(probabilities(out.data.subarray(k*length,(k+1)*length),length)))
      tensor.dispose();out.dispose()
    }
    return answers
  }
  return {loadMs:performance.now()-start,async predict(pixels,indices=names.map((_,i)=>i)){
    const occupied=await infer(occ,pixels,indices,false)
    const which=indices.filter((_,j)=>occupied[j].label===1 && occupied[j].score>=settings.mlMinimum)
    const identities=await infer(types,pixels,which,true)
    return Object.fromEntries(indices.map((i,j)=>{
      const o=occupied[j],p=identities[which.indexOf(i)]
      const value=o.score<settings.mlMinimum?'?':!o.label?'.':p.score<settings.mlMinimum?'#':classes[p.label]
      return [names[i],{value,confidence:value==='?'?0:value==='#'||!p?o.score:Math.min(o.score,p.score),o,p}]
    }))
  },async close(){await occ.release();await types.release()}}
}
