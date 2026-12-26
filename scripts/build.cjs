const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {zipSync}=require('fflate')
const target=process.argv.includes('--core')?'core':'dist'
const copy=(from,to)=>fs.copyFileSync(from,target+'/'+to)
fs.mkdirSync(target+'/vendor',{recursive:true})
for(const file of fs.readdirSync('web')) if(!file.startsWith('__')) copy('web/'+file,file)
for(const file of ['pyodide.js','pyodide.asm.js','pyodide.asm.wasm','pyodide-lock.json','python_stdlib.zip'])
 copy('node_modules/pyodide/'+file,'vendor/'+file)
copy('node_modules/@techstark/opencv-js/dist/opencv.js','vendor/opencv.js')
for(const ext of ['js','wasm'])copy('node_modules/stockfish/src/stockfish-17.1-lite-single-03e3232.'+ext,'vendor/fish.'+ext)
copy('node_modules/stockfish/Copying.txt','vendor/stockfish-license.txt')
copy('assets/chess-1.11.2/LICENSE.txt','vendor/chess-license.txt')
const chess='assets/chess-1.11.2/chess/'
fs.writeFileSync(target+'/chess.zip',zipSync(Object.fromEntries(fs.readdirSync(chess).filter(n=>n.endsWith('.py')).map(n=>['chess/'+n,fs.readFileSync(chess+n)]))))
if(target!=='core'){
  for(const f of ['ort.min.js','ort-wasm-simd-threaded.jsep.mjs','ort-wasm-simd-threaded.jsep.wasm'])
    copy('node_modules/onnxruntime-web/dist/'+f,'vendor/'+f)
  fs.mkdirSync(target+'/models',{recursive:true})
  for(const f of ['occupancy','pieces'])if(fs.existsSync('assets/'+f+'.onnx'))copy('assets/'+f+'.onnx','models/'+f+'.onnx')
}
const files=fs.readdirSync(target,{recursive:true}).map(f=>f.replaceAll('\\','/')).filter(f=>fs.statSync(target+'/'+f).isFile()&&f!=='sw.js')
const hash=crypto.createHash('sha256')
for(const f of files)hash.update(fs.readFileSync(target+'/'+f))
const version=hash.digest('hex').slice(0,12)
const optional=f=>f.startsWith('models/')||f.startsWith('vendor/ort')
fs.writeFileSync(target+'/sw.js',`
const key='boardline-${version}',assets=${JSON.stringify(files.filter(f=>!optional(f)))}
self.oninstall=e=>e.waitUntil(caches.open(key).then(cache=>cache.addAll(assets)))
self.onactivate=e=>e.waitUntil(Promise.all([clients.claim(),caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('boardline-')&&k!==key).map(k=>caches.delete(k))))]))
self.onfetch=e=>{
 const url=new URL(e.request.url)
 if(url.origin!==location.origin||url.pathname.endsWith('.mp4'))return
 const name=url.pathname.endsWith('/')?'index.html':url.pathname.split('/').pop()
 e.respondWith(caches.open(key).then(async cache=>{
   const request=url.pathname.endsWith('/')?name:e.request
   const hit=await cache.match(request)
   if(hit)return hit
   const response=await fetch(e.request)
   if(response.ok&&(/\\.onnx$/.test(name)||name.startsWith('ort')))await cache.put(request,response.clone())
   return response
 }))
}
`)
console.log(target,version,files.reduce((n,f)=>n+fs.statSync(target+'/'+f).size,0),'bytes')
