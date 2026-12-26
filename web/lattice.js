// Find alternating junctions, then fit a repeated interior lattice even with no visible frame.
function lattice(gray){
  const corners=new cv.Mat(), w=gray.cols,h=gray.rows
  const radius=Math.max(3,Math.floor(Math.min(w,h)/90))
  const pts=[]
  try{
    cv.goodFeaturesToTrack(gray,corners,800,.009,radius*1.5)
    for(let i=0;i<corners.rows;i++){
      const x=corners.data32F[2*i],y=corners.data32F[2*i+1]
      if(Math.min(x,y,w-x,h-y)<2*radius)continue
      let best=0
      for(let a=0;a<4;a++){
        const sample=Array.from({length:4},(_,j)=>{
          const t=Math.PI*(a/8+j/2)
          return gray.data[Math.round(y+Math.sin(t)*radius*1.4)*w+Math.round(x+Math.cos(t)*radius*1.4)]
        })
        const [p,q,r,s]=sample
        best=Math.max(best,Math.abs(p+r-q-s)/2-Math.abs(p-r)-Math.abs(q-s))
      }
      if(best>settings.minContrast) pts.push([x,y,best])
    }
  } finally {corners.delete()}
  const points=pts.sort((a,b)=>b[2]-a[2]).slice(0,95)
  const fits=[]
  for(const [x,y] of points){
    for(const [u,v] of points){
      const a=u-x,b=v-y,d=a*a+b*b
      if(a<Math.abs(b)||d<w*h*settings.minArea/64||d>Math.min(w,h)**2/45) continue
      const cells=[]
      for(const [X,Y] of points){
        const f=((X-x)*a+(Y-y)*b)/d,r=((Y-y)*a-(X-x)*b)/d
        const i=Math.round(f),j=Math.round(r)
        if(Math.abs(i)<=6&&Math.abs(j)<=6&&Math.hypot(i-f,j-r)<.18)
          cells.push([i,j,X,Y])
      }
      if(cells.length>=7) fits.push(cells)
    }
  }
  const boards=[]
  for(const cells of fits.sort((a,b)=>b.length-a.length).slice(0,6)){
    const data=k=>cells.map(c=>c[k])
    const left=median(data(0))-4,top=median(data(1))-4
    const src=cv.matFromArray(cells.length,1,cv.CV_32FC2,cells.flatMap(c=>c.slice(0,2)))
    const dst=cv.matFromArray(cells.length,1,cv.CV_32FC2,cells.flatMap(c=>c.slice(2)))
    const m=cv.findHomography(src,dst,cv.RANSAC,3)
    try {
      if(!m.rows)continue
      for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
        const q=box(8).map(([x,y])=>project(m.data64F,left+i+x,top+j+y))
        if(validQuad(q,w,h)) boards.push(q)
      }
    } finally {src.delete();dst.delete();m.delete()}
  }
  return boards
}
