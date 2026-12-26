const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const root=path.resolve(process.argv.includes('--core')?'core':'dist')
const types={js:'text/javascript',mjs:'text/javascript',css:'text/css',html:'text/html',json:'application/json',wasm:'application/wasm',mp4:'video/mp4',svg:'image/svg+xml'}
function serve(req,res){
 const name=new URL(req.url,'http://localhost').pathname
 const sample=name==='/example.mp4'&&process.argv.includes('--sample')
 const f=sample?'test-assets/acceptance-video.mp4':path.resolve(root,'.'+(name==='/'?'/index.html':name))
 if((!sample&&!f.startsWith(root+path.sep))||!fs.statSync(f,{throwIfNoEntry:false})?.isFile()){res.writeHead(404);res.end();return}
 const size=fs.statSync(f).size
 const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
 const start=range?+range[1]:0,end=range?.[2]?Math.min(+range[2],size-1):size-1
 if(start>end){res.writeHead(416);return res.end()}
 res.writeHead(range?206:200,{'Content-Type':types[f.split('.').pop()]||'application/octet-stream','Accept-Ranges':'bytes',
 'Content-Length':end-start+1,'Cache-Control':'no-cache',...(range?{'Content-Range':'bytes '+start+'-'+end+'/'+size}:{})})
 if(req.method==='HEAD')return res.end()
 fs.createReadStream(f,{start,end}).pipe(res)
}
const port=Number(process.env.PORT||4173)
module.exports=http.createServer((req,res)=>{try{serve(req,res)}catch{res.writeHead(400);res.end()}}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port))
