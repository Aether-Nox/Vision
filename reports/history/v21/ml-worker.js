importScripts('config.js','model.js','vendor/ort.min.js')
ort.env.wasm.wasmPaths=new URL('vendor/',self.location.href).href
let model
onmessage=async({data})=>{
  try{
    settings.backend=data.backend
    model??=await loadModels(ort,async n=>{
      const response=await fetch('models/'+n+'.onnx')
      if(!response.ok) throw Error('Weights unavailable')
      return new Uint8Array(await response.arrayBuffer())
    })
    postMessage({squares:await model.predict(data.pixels),loadMs:model.loadMs})
  }catch(e){postMessage({error:e.message||'ML failed'})}
}
