const assert=require('node:assert/strict'),fs=require('node:fs')
;(async()=>{
 await require('./load.cjs')('model','fusion')
 const rows=[],ok={quality:.8,stable:true,time:1}
 const obs=(value,confidence=.94,time=1)=>({time,squares:{e4:{value,confidence}}})
 for(const [name,c,m,quality,expected] of [
  ['missing model',obs('#'),null,{},CV],
  ['CV exception',{error:'failed'},obs('P'),{},ML],
  ['conflict',obs('.'),obs('P'),{},SAFE],
  ['weak',obs('.',.1),obs('P',.2),{},SAFE],
  ['grid loss',obs('#'),obs('P'),{quality:.02},SAFE],
  ['camera motion',obs('#'),obs('P'),{stable:false},SAFE],
  ['exposure',obs('#'),obs('P'),{error:'dark'},SAFE],
  ['occlusion',obs('~'),obs('P'),{},SAFE],
  ['model load error',obs('.'),{error:'missing'}, {},CV],
  ['timeout',obs('.'),{error:'timeout'},{},CV],
  ['invalid model',obs('#'),obs('Q',NaN),{},CV],
  ['disconnect',null,null,{error:'no frame'},SAFE],
  ['stale',obs('#'),obs('.',.99,0),{},CV],
  ['correlated bad input',obs('#'),obs('P'),{quality:0},SAFE],
  ['recovery',obs('#'),obs('P'),{},BOTH]
 ]){
    const start=performance.now()
    const out=fusion(c,m,{...ok,...quality})
    assert.equal(out.mode,expected,name)
    if(name==='conflict')assert.equal(out.squares.e4.value,'!')
    const restored=fusion(obs('#'),obs('P'),ok)
    assert.equal(restored.mode,BOTH)
    rows.push({name,expected,actual:out.mode,recovered:restored.mode,ms:performance.now()-start})
 }
 for(const ch of '.pnbrqkPNBRQK')assert.equal(fusion(null,obs(ch),ok).squares.e4.value,ch)
 assert.throws(()=>probabilities([1,NaN],2))
 assert.throws(()=>probabilities([1],2))
 assert.equal(probabilities([5,1],2).label,0)
 await assert.rejects(loadModels({env:{wasm:{}}},()=>{throw Error('missing')}))
 console.log(JSON.stringify(rows,null,2))
})().catch(e=>{console.error(e);process.exitCode=1})
