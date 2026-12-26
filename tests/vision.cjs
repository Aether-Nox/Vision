const assert=require('node:assert/strict')
function fixture(dark=60,light=210,shift=0){
  const width=500,height=500,data=new Uint8ClampedArray(width*height*4)
  for(let y=0;y<height;y++) for(let x=0;x<width;x++){
    const u=(x-50-shift)/50,v=(y-50)/50
    let s=u>=0&&u<8&&v>=0&&v<8?((Math.floor(u)+Math.floor(v))%2?dark:light):10
    if(Math.hypot(u-4.5,v-4.5)<.33) s=250
    data.set([s,s,s,255],4*(y*width+x))
  }
  return {data,width,height}
}
;(async()=>{
 await require('./load.cjs')()
 for(const colors of [[60,180],[30,130],[85,200]]){
   const c=new Calibration(),f=fixture(...colors)
   const r=c.read(f,0)
   assert.ok(r.pixels,JSON.stringify(r.error))
   const {tiles}=inspect(r.pixels)
   const o=classical(tiles)
   assert.equal(o.e4.value,'#')
   assert.equal(o.a1.value,'.')
   assert.equal(Object.keys(o).length,64)
   for(const [turn,name] of ['e4','e5','d5','d4'].entries()){
     const mapped=new Calibration().read(f,turn)
     assert.equal(classical(inspect(mapped.pixels).tiles)[name].value,'#')
   }
   const src=cv.matFromImageData(f),out=new cv.Mat()
   const q=[[63,42],[433,78],[462,448],[32,411]]
   const m=transform([[50,50],[450,50],[450,450],[50,450]],q)
   cv.warpPerspective(src,out,m,new cv.Size(500,500))
   const guided=new Calibration().read({width:500,height:500,data:out.data},0,q)
   assert.equal(classical(inspect(guided.pixels).tiles).e4.value,'#')
   src.delete();out.delete();m.delete()
   const s=new Stability()
   assert.deepEqual([0,250,510,5200].map(t=>s.update(tiles,t).stable),[false,false,true,false])
   assert.ok(c.read(fixture(...colors,26),0).error)
   f.data.fill(0)
   assert.ok(c.read(f,0).error)
 }
 console.log('vision fixtures passed')
})().catch(e=>{console.error(e);process.exitCode=1})
