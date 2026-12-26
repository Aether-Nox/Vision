const fs=require('node:fs'),crypto=require('node:crypto'),{zipSync}=require('fflate')
fs.mkdirSync('release',{recursive:true})
const results=[]
function record(path){
 const file=fs.readFileSync(path)
 results.push({path,bytes:file.length,sha256:crypto.createHash('sha256').update(file).digest('hex')})
}
for(const name of ['core','dist']){
 const files=fs.readdirSync(name,{recursive:true}).filter(f=>fs.statSync(name+'/'+f).isFile())
 const bundle=Object.fromEntries(files.map(f=>[f.replaceAll('\\','/'),fs.readFileSync(name+'/'+f)]))
 const path='release/boardline-'+(name==='core'?'core':'with-ml')+'.zip'
 fs.writeFileSync(path,zipSync(bundle,{level:6}))
 record(path)
 record('android/boardline-'+name+'.apk')
}
fs.writeFileSync('release/checksums.json',JSON.stringify(results,null,2))
console.table(results)
