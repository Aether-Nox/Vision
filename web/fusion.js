/** @typedef {{value:string, confidence:number, changed?:boolean}} Reading
 * @typedef {{time:number, source:string, squares:Record<string,Reading>, error?:string}} Observation
 * @typedef {{moves:string[], fen:string, score:number, unresolved:number}} Candidate
 */
const SAFE='SAFE_RECOVERY',CV='CLASSICAL_CV_FALLBACK',ML='ML_ASSISTED',BOTH='FULL_HYBRID'
function valid(v){
  return v&&typeof v.value==='string'&&/^[.#?~pnbrqkPNBRQK]$/.test(v.value)&&
    Number.isFinite(v.confidence)&&v.confidence>=0&&v.confidence<=1
}
function fusion(cvObs,mlObs,meta){
  const {time,stable,quality,error}=meta
  const bad=error||!Number.isFinite(quality)||quality<settings.minGrid
  const conflicts=[],squares={}
  function read(obs,name){
    const v=obs?.squares?.[name]
    if(bad||obs?.error||obs?.time!==time||!valid(v))return null
    return v.value==='~'||v.value!=='?'&&v.confidence>=settings.minimum?v:null
  }
  let cvUsed=0,mlUsed=0,blocked=0
  for(const name of names){
    const c=read(cvObs,name),m=read(mlObs,name)
    if(c)cvUsed++
    if(m)mlUsed++
    let v=m||c||{value:'?',confidence:0}
    if(c?.value==='~'||m?.value==='~'){
      v={value:'~',confidence:0};blocked++
    }else if(c&&m){
      if((c.value==='.')!==(m.value==='.') || c.value!=='#'&&m.value!=='#'&&c.value!==m.value){
        conflicts.push(name)
        v={value:'!',confidence:0}
      }else v={value:m.value==='#'?c.value:m.value,confidence:Math.min(c.confidence,m.confidence)}
    }
    squares[name]={value:v.value,confidence:v.confidence,changed:!!c?.changed,
      source:c&&m?'both':c?'cv':m?'ml':'none'}
  }
  const reason=bad||(blocked>settings.occlusionLimit?'Board obstructed':conflicts.length?'Engines disagree':
    !cvUsed&&!mlUsed?'No reliable evidence':!stable?'Waiting for stability':null)
  return {mode:reason?SAFE:cvUsed&&mlUsed?BOTH:cvUsed?CV:ML,reason,conflicts,blocked,squares}
}

// Only retain a measurement across a window when it was consistent throughout.
class Consensus{
  constructor(){this.rows=[]}
  push(row){
    this.rows.push(row)
    if(this.rows.length>settings.frames)this.rows.shift()
    return Object.fromEntries(names.map(name=>{
      const v=row[name],seq=this.rows.map(r=>r[name])
      const consistent=seq.every(x=>x.value===v.value)
      return [name,consistent?{...v,confidence:Math.min(...seq.map(x=>x.confidence)),
        changed:seq.every(x=>x.changed)}:{value:'?',confidence:0}]
    }))
  }
}
