// Fetch only the requested assets. Check each SHA-256 before extracting or using it.
const fs=require('node:fs'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process')
const hashes=fs.readFileSync('reports/history/v3/freeze.txt','utf8').trim().split(/\r?\n/)
const models=Object.fromEntries(hashes.map(s=>s.split(' ').reverse()))
function get(url,name,hash){
 const path='assets/'+name
 if(!fs.existsSync(path)){
   execFileSync('curl',['-fsSL',url,'-o',path+'.part'])
   check(path+'.part')
   fs.renameSync(path+'.part',path)
 }else check(path)
 function check(file){
   const digest=crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
   if(!hash||digest!==hash.toLowerCase())throw Error('Unexpected checksum, preserved '+file)
 }
}
fs.mkdirSync('assets',{recursive:true})
const chess='https://files.pythonhosted.org/packages/93/09/7d04d7581ae3bb8b598017941781bceb7959dd1b13e3ebf7b6a2cd843bc9/chess-1.11.2.tar.gz'
if(!fs.existsSync('assets/chess-1.11.2/chess/__init__.py')){
 get(chess,'chess.tar.gz','a8b43e5678fdb3000695bdaa573117ad683761e5ca38e591c4826eba6d25bb39')
 execFileSync('tar',['-xzf','assets/chess.tar.gz','-C','assets','chess-1.11.2/chess','chess-1.11.2/LICENSE.txt'])
}
if(process.argv.includes('--ml')){
 for(const n of ['occupancy.onnx','pieces.onnx'])
   get('https://huggingface.co/cstr/chess-board-photo-onnx/resolve/4690fd5418ff7c405a76d1c156077ecd865ac053/board_photo_'+n,n,models[n])
}
if(process.argv.includes('--external')){
 const report=require('../reports/external-v3.json')
 const final=require('../reports/external-v4.json')
 require('../tests/external-v4.json').urls.forEach((url,i)=>get(url,'final-'+i+'.img',final.find(r=>r.id===i).hash))
 require('../tests/external.json').urls.forEach((url,i)=>get(url,'held-'+i+'.img',report.find(r=>r.id===i).hash))
}
