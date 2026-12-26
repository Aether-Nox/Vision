const fs=require('node:fs'),{unzipSync}=require('fflate'),assert=require('node:assert/strict')
for(const dir of ['core','dist']){
 const apk=unzipSync(fs.readFileSync('android/boardline-'+dir+'.apk'))
 const zip=unzipSync(fs.readFileSync('release/boardline-'+(dir==='core'?'core':'with-ml')+'.zip'))
 for(const file of fs.readdirSync('web').filter(n=>!n.startsWith('_'))){
   const src=fs.readFileSync('web/'+file)
   assert(src.equals(apk['assets/'+file])&&src.equals(zip[file])&&src.equals(fs.readFileSync(dir+'/'+file)),file)
 }
 const weights=Object.keys(apk).filter(n=>n.endsWith('.onnx'))
 assert.equal(weights.length,dir==='core'?0:2)
 console.log(dir,'all shared UI, workers, rules, vision and configuration files identical',weights)
}
