const fs=require('node:fs'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process')
const legacy=process.env.DATASET==='v3'
const manifest=require(legacy?'./external.json':'./external-v4.json'),manual=require(legacy?'./annotations.json':'./annotations-v4.json')
function hash(file){return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').toUpperCase()}
function frame(i){
 const file=(legacy?'assets/held-':'assets/final-')+i+'.img'
 const out=execFileSync(process.env.FFMPEG||'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe',['-loglevel','error','-i',file,
 '-vf',"scale='min(960,iw)':'min(960,ih)':force_original_aspect_ratio=decrease",'-frames:v','1','-pix_fmt','rgb24','-f','image2pipe','-vcodec','ppm','-'],{maxBuffer:6000000})
 const parts=out.subarray(0,100).toString('latin1').match(/^P6\s+(\d+) (\d+)\s+255\s/)
 const width=+parts[1],height=+parts[2],data=new Uint8ClampedArray(width*height*4)
 for(let i=0;i<data.length/4;i++){
   const p=parts[0].length+3*i
   data.set([out[p],out[p+1],out[p+2],255],4*i)
 }
 return {width,height,data,hash:hash(file)}
}
;(async()=>{
 for(const line of fs.readFileSync('reports/history/v41/freeze.txt','utf8').trim().split(/\r?\n/)){
   const [expected,name]=line.split(' ')
   if(hash((name.endsWith('.onnx')?'assets/':'web/')+name)!==expected)throw Error('Freeze mismatch '+name)
 }
 await require('./load.cjs')('model','fusion')
 const model=await loadModels(require('onnxruntime-web'),n=>fs.readFileSync('assets/'+n+'.onnx'))
 const report=[]
 for(const ref of manual){
   const f=frame(ref.id)
   const label=ref.labels?.join('')
   const corners=ref.corners?.map(([x,y])=>[x*f.width/ref.size[0],y*f.height/ref.size[1]])
   for(const guided of corners?[false,true]:[false]){
     const r=new Calibration().read(f,ref.turn,guided?corners:null)
     const row={id:ref.id,url:manifest.urls[ref.id],hash:f.hash,guided,size:[f.width,f.height],q:r.q,quality:r.quality,reason:r.error}
     report.push(row)
     if(r.q&&corners)row.cornerError=Math.min(...corners.map((_,k)=>avg(r.q.map((pt,j)=>dist(pt,corners[(j+k)%4])))))
     if(r.pixels){
       const info=inspect(r.pixels)
       if(info.error)row.reason=info.error
       else{
         let c,m
         try{c={time:0,squares:classical(info.tiles)}}catch(e){row.cvError=e.message}
         try{m={time:0,squares:await model.predict(r.pixels)}}catch(e){row.mlError=e.message}
         row.raw={c,m}
         for(const mode of ['cv','ml','hybrid']){
           const result=fusion(mode==='ml'?null:c,mode==='cv'?null:m,{time:0,stable:false,quality:r.quality})
           const values=names.map(s=>result.squares[s].value).join('')
           row[mode]={values,mode:result.mode,conflicts:result.conflicts,blocked:result.blocked}
           if(label){
             let correct=0,known=0,abstain=0,exact=0
             for(let j=0;j<64;j++){
               if(label[j]==='?')continue
               known++
               if('?!~'.includes(values[j])){abstain++;continue}
               if((label[j]==='.')===(values[j]==='.'))correct++
               if(label[j]===values[j])exact++
             }
             Object.assign(row[mode],{correct,known,abstain,exact:legacy&&ref.id===0&&mode!=='cv'?exact:null})
           }
         }
       }
     }
     console.log(row.id,guided?'manual':'auto',row.reason||'grid',row.cornerError,row.cv?.correct,row.ml?.correct,row.hybrid?.correct)
   }
 }
 fs.writeFileSync(process.argv[2]||'reports/external-'+Date.now()+'.json',JSON.stringify(report,null,2))
})().catch(e=>{console.error(e);process.exitCode=1})
