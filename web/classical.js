const parity=i=>((i>>3)+i)%2
const diff=(a,b)=>Math.max(...a.map((x,i)=>Math.abs(x-b[i])))
const avg=a=>a.reduce((x,y)=>x+y,0)/a.length
const middle=rows=>[0,1,2].map(c=>median(rows.map(x=>x[c])))

// Common acquisition checks do not use occupancy predictions.
function inspect(pixels,n=settings.side){
  const tiles=[]
  let light=0,sharp=0
  for(let i=0;i<64;i++){
    const points=[],rim=[]
    for(let y=0;y<16;y++) for(let x=0;x<16;x++){
      const k=4*(Math.floor((i%8+(x+.5)/16)*n/8)+n*Math.floor(((i>>3)+(y+.5)/16)*n/8))
      const rgb=[pixels[k],pixels[k+1],pixels[k+2]]
      const v=avg(rgb)
      light+=v
      sharp+=(pixels[k+1]-pixels[k+5])**2 || 0
      if(x>2&&x<13&&y>2&&y<13) points.push(rgb)
      if(x===1||y===1||x===14||y===14) rim.push(rgb)
    }
    tiles.push({points,rim,center:middle(points)})
  }
  light/=16384; sharp/=16384
  return {tiles,light,sharp,error:light<settings.minLight||light>settings.maxLight?
    'Exposure out of range':sharp<settings.minSharp?'Image too soft':null}
}

function classical(tiles,baseline=null) {
  // Estimate each square colour from borders, independently of chess state.
  const palette=[0,1].map(p=>middle(tiles.filter((_,i)=>parity(i)===p).flatMap(t=>t.rim)))
  const contrast=diff(...palette)
  if(contrast<settings.minContrast) throw Error('Insufficient board contrast')
  const result={}
  tiles.forEach(({points,rim,center},i)=>{
    const bg=palette[parity(i)], local=middle(rim)
    const reference=diff(local,bg)<settings.fg || diff(local,center)<settings.texture ? local:bg
    const delta=diff(center,reference)
    const fg=points.filter(p=>diff(p,reference)>settings.fg).length/points.length
    const texture=avg(points.map(p=>diff(p,center)))
    const edges=points.filter((p,j)=>j%10 && diff(p,points[j-1])>settings.texture).length/90
    const off=rim.filter(p=>Math.min(...palette.map(q=>diff(p,q)))>settings.fg*1.55).length/rim.length
    const blocked=off>.74 && diff(local,bg)>settings.fg*1.6
    // A dark piece on a dark square has low absolute contrast but high relative contrast.
    const under=avg(center)+settings.texture<avg(bg) && avg(center)*1.5<avg(local) && avg(center)<avg(bg)*.7
    const relief=edges>.15 && texture>settings.texture*.8 && avg(center)<avg(bg)
    const filled=under || relief || fg>.48 && (delta>settings.fg || texture>settings.texture) ||
                 fg>.21 && edges>.065 && texture>settings.texture
    // Low-frequency shading may vary across a flat square without a piece boundary.
    const verticalEdges=points.filter((p,j)=>j>=10 && diff(p,points[j-10])>settings.texture).length/90
    const smooth=fg<settings.smoothFraction && edges<settings.smoothEdges &&
      verticalEdges<settings.smoothEdges && delta<settings.fg*.6
    const empty=!under && fg<.10 && edges<.055 && texture<settings.texture*(smooth?1:.65)
    const value=blocked?'~':filled?'#':empty?'.':'?'
    const change=baseline?avg(points.map((p,j)=>diff(p,baseline[i].points[j]))):0
    result[names[i]]={value,confidence:filled||empty?Math.min(.98,.71+Math.abs(fg-.35)*.48):0,
      changed:change>settings.change,features:{delta,fg,texture,edges,verticalEdges,off,change}}
  })
  return result
}

class Stability {
  reset(){this.last=null;this.history=[];this.since=null}
  constructor(){this.reset()}
  update(tiles,time){
    if(!Number.isFinite(time)) throw Error('Missing timestamp')
    if(this.last && (time<=this.last.time||time-this.last.time>settings.maxGap)) this.reset()
    const differences=this.last?tiles.map((t,i)=>diff(t.center,this.last.tiles[i].center)):[]
    const moving=differences.filter(x=>x>settings.motion).length
    this.last={tiles,time}
    this.history.push({time,moving})
    if(this.history.length>settings.frames) this.history.shift()
    if(moving || this.since===null) this.since=time
    return {moving,stable:this.history.length>=settings.frames && time-this.since>=settings.stableMs &&
      !this.history.slice(1).some(h=>h.moving)}
  }
}
