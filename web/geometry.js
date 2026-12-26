// Coordinates are in input pixels, clockwise from image top left.
const dist = (p,q) => Math.hypot(p[0]-q[0],p[1]-q[1])
const median = a => a.sort((x,y)=>x-y)[a.length>>1]
function ordered(points) {
  const center = [0,1].map(k=>points.reduce((a,p)=>a+p[k],0)/4)
  const angle = ([x,y])=>Math.atan2(y-center[1],x-center[0])
  points.sort((p,q)=>angle(p)-angle(q))
  const sums = points.map(([x,y])=>x+y)
  const i = sums.indexOf(Math.min(...sums))
  return points.slice(i).concat(points.slice(0,i))
}

function validQuad(q,w,h) {
  if(q.length!==4) return false
  const edges=q.map((p,i)=>dist(p,q[(i+1)%4]))
  return Math.min(...edges)>Math.max(...edges)*.37 && q.every(([x,y],i)=>{
    const [a,b]=q[(i+1)%4], [c,d]=q[(i+2)%4]
    return x>=0 && y>=0 && x<=w && y<=h && (a-x)*(d-b)-(b-y)*(c-a)>w*h*settings.minArea
  })
}

function transform(from,to) {
  const a=cv.matFromArray(4,1,cv.CV_32FC2,from.flat())
  const b=cv.matFromArray(4,1,cv.CV_32FC2,to.flat())
  try {return cv.getPerspectiveTransform(a,b)} finally {a.delete();b.delete()}
}
const box=n=>[[0,0],[n,0],[n,n],[0,n]]
function project(m,x,y){
  const z=m[6]*x+m[7]*y+m[8]
  return [(m[0]*x+m[1]*y+m[2])/z,(m[3]*x+m[4]*y+m[5])/z]
}
function warp(src,q,n){
  const dst=new cv.Mat(), m=transform(q,box(n))
  try {cv.warpPerspective(src,dst,m,new cv.Size(n,n));return dst}
  catch(e){dst.delete();throw e} finally {m.delete()}
}

// Signed transitions alternate across both axes. A plain rectangle scores zero.
function alignment(gray,q,width=.105) {
  const m=transform(box(8),q), a=m.data64F
  const data=gray.data,w=gray.cols
  function sample(x,y){
    const [u,v]=project(a,x,y)
    return data[Math.floor(v)*w+Math.floor(u)]
  }
  let xScore=0,yScore=0
  for(let i=1;i<8;i++) for(let j=0;j<8;j++) for(const t of [.18,.5,.82]){
    const sign=(i+j)%2?-1:1, k=j+t
    xScore+=sign*Math.tanh((sample(i+width,k)-sample(i-width,k))/settings.minContrast)
    yScore+=sign*Math.tanh((sample(k,i+width)-sample(k,i-width))/settings.minContrast)
  }
  m.delete()
  return Math.max(0,Math.min(Math.abs(xScore),Math.abs(yScore))/168)*Math.sign(xScore*yScore)
}

function contours(gray){
  const mask=new cv.Mat(), hierarchy=new cv.Mat(), poly=new cv.Mat()
  const quads=[]
  try {
    for(const method of ['otsu','edge','local','closed','dark']){
      if(method==='otsu') cv.threshold(gray,mask,0,255,cv.THRESH_BINARY|cv.THRESH_OTSU)
      if(method==='edge') cv.Canny(gray,mask,35,105)
      if(method==='local') cv.adaptiveThreshold(gray,mask,255,cv.ADAPTIVE_THRESH_GAUSSIAN_C,cv.THRESH_BINARY,41,5)
      if(method==='closed'||method==='dark'){
        if(method==='closed') cv.Canny(gray,mask,35,105)
        else cv.threshold(gray,mask,0,255,cv.THRESH_BINARY_INV|cv.THRESH_OTSU)
        const k=cv.Mat.ones(9,9,cv.CV_8U)
        cv.morphologyEx(mask,mask,cv.MORPH_CLOSE,k)
        k.delete()
      }
      const list=new cv.MatVector()
      cv.findContours(mask,list,hierarchy,cv.RETR_LIST,cv.CHAIN_APPROX_SIMPLE)
      for(let i=0;i<list.size();i++){
        const c=list.get(i)
        try {
          if(cv.contourArea(c)<gray.rows*gray.cols*settings.minArea) continue
          cv.approxPolyDP(c,poly,.035*cv.arcLength(c,true),true)
          if(poly.rows!==4) continue
          const q=ordered(box(1).map((_,j)=>[poly.data32S[2*j],poly.data32S[2*j+1]]))
          if(validQuad(q,gray.cols,gray.rows)) quads.push(q)
        } finally {c.delete()}
      }
      list.delete()
    }
  } finally {mask.delete();hierarchy.delete();poly.delete()}
  return quads
}

function locate(gray,manual){
  let best={quality:0}
  const candidates=manual?[manual]:[...contours(gray),box(1).map(([x,y])=>[x*(gray.cols-1),y*(gray.rows-1)])]
  for(const outer of candidates.slice(0,24)){
    if(!validQuad(outer,gray.cols,gray.rows)) continue
    const m=transform(box(1),outer)
    for(let i=0;i<=(manual?0:24);i++){
      const d=i*.005
      const q=box(1).map(([x,y])=>project(m.data64F,d+x*(1-2*d),d+y*(1-2*d)))
      const quality=alignment(gray,q)
      if(quality>best.quality) best={q,quality}
    }
    m.delete()
  }
  if(!manual && best.quality<settings.minGrid){
    for(const q of lattice(gray)){
      const quality=alignment(gray,q)
      if(quality>best.quality) best={q,quality}
    }
  }
  if(!manual && best.quality>=settings.minGrid){
    let q=best.q,score=alignment(gray,q,.045)
    for(const step of [.08,.04,.02]){
      const d=dist(q[0],q[1])*step/8
      for(let k=0;k<8;k++)for(const sign of [-1,1]){
        const test=q.map(p=>p.slice())
        test[k>>1][k%2]+=sign*d
        if(!validQuad(test,gray.cols,gray.rows))continue
        const value=alignment(gray,test,.045)
        if(value>score){q=test;score=value}
      }
    }
    const quality=alignment(gray,q)
    if(quality>=settings.minGrid)best={q,quality}
  }
  return best
}

class Calibration {
  constructor(){this.count=0;this.reset()}
  reset(){this.q=null;this.manual=null}
  read(frame,turn,manual){
    const src=cv.matFromImageData(frame), gray=new cv.Mat()
    try {
      cv.cvtColor(src,gray,cv.COLOR_RGBA2GRAY)
      cv.GaussianBlur(gray,gray,new cv.Size(3,3),0)
      const last=this.q
      if(manual) this.manual=manual
      let result=last && !manual?{quality:alignment(gray,last),q:last}:{quality:0}
      if(result.quality<settings.minGrid || !(this.count++%8)){
        const fresh=locate(gray,this.manual)
        if(fresh.quality>=result.quality) result=fresh

      }
      const {q,quality}=result
      if(!q || quality<settings.minGrid){
        this.q=null
        return {error:'Grid lost • check corners or uncover board',quality}
      }
      const drift=last?Math.max(...last.map((p,i)=>dist(p,q[i])))*8/dist(q[0],q[1]):0
      if(!last || drift>settings.drift) this.q=q
      if(drift>settings.drift) return {error:'Camera moved • stabilizing',q,quality,drift}
      const oriented=box(1).map((_,i)=>this.q[(i+turn)%4])
      const mat=warp(src,oriented,settings.side)
      try {
        const pixels=new Uint8ClampedArray(mat.data)
        return {pixels,quality,q:this.q,drift}
      } finally {mat.delete()}
    } finally {src.delete();gray.delete()}
  }
}
