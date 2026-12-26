class Analysis {
  cancel(){
    clearTimeout(this.timeout)
    this.worker?.terminate()
    this.worker=null
  }
  run(confirmed,show,depth,ms){
    this.cancel()
    if(!confirmed.fen)return
    const w=this.worker=new Worker('vendor/fish.js')
    const send=s=>w.postMessage(s), lines={}
    show('Starting Stockfish…')
    const fail=()=>{this.cancel();show('Stockfish unavailable. The game is saved locally.')}
    this.timeout=setTimeout(fail,ms+15000)
    w.onerror=fail
    w.onmessage=({data})=>{
      if(this.worker!==w)return
      if(data==='uciok'){
        send('setoption name MultiPV value '+settings.multiPV)
        send('isready')
      }
      if(data==='readyok'){
        send('position fen '+confirmed.fen)
        send('go depth '+depth+' movetime '+ms)
      }
      const match=data.match(/multipv (\d+) score (cp|mate) (-?\d+).* pv (.*)/)
      if(match){
        const [,id,kind,score,pv]=match
        lines[id]=(kind==='cp'?(score/100).toFixed(2):'Mate '+score)+'   '+pv.split(' ').slice(0,6).join(' ')
        show(Object.values(lines).join('\n'))
      }
      if(data.startsWith('bestmove')){
        show('Best move  '+data.split(' ')[1]+'\n'+Object.values(lines).join('\n'))
        this.cancel()
      }
    }
    send('uci')
  }
}
