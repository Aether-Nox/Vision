'use strict'
const $=id=>document.getElementById(id)
const video=$('video'),photo=$('photo'),flat=$('flat'),overlay=$('overlay')
const input=document.createElement('canvas'),ctx=input.getContext('2d',{willReadFrequently:true})
const fish=new Analysis(),rules=new Worker('rules.js')
const letters='KQRBNPkqrbnp',glyphs='♚♛♜♝♞♟♚♛♜♝♞♟'
const squares=Array.from({length:64},(_,i)=>'abcdefgh'[i%8]+(8-(i>>3)))
const initial='rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR'
let serial=0,requests=new Map(),confirmed={pieces:{},events:[]},vision,source,stream,url,epoch=0,busy=false
let prediction=false,reading,chosen,marks=null,manual=null,frozen=false,fixes={},watchdog,lastSearch='',lastMode=''
const logs=[]
function note(text=''){$('message').hidden=!text;$('message').textContent=text}
function log(event,data){logs.push({at:Date.now(),event,data});if(logs.length>120)logs.shift()}
function status(title,hint='',signal=''){
  $('review').textContent=title;$('hint').textContent=hint;$('signal').className='dot '+signal
}
function request(action,value){
  return new Promise((resolve,reject)=>{
    const id=++serial
    requests.set(id,{resolve,reject})
    const {depth,nodes,budget,minimum,maxMissed}=settings
    rules.postMessage({id,action,value,limits:{depth:Math.min(depth,maxMissed+1),nodes,budget,minimum}})
  })
}
rules.onmessage=({data})=>{
  const handler=requests.get(data.id)
  if(data.error)handler.reject(Error(data.error))
  else handler.resolve(data)
  requests.delete(data.id)
}
rules.onerror=e=>{console.error('Rules worker',e.message,e.filename);note('Rules worker failed. '+(e.message||'Reload to retry.'))}
function save(game){
  confirmed=game
  try{
    const value=JSON.stringify(game.events)
    if(globalThis.BoardlineEvents){
      if(!BoardlineEvents.write(value))throw Error('Native storage unavailable')
    }else localStorage.setItem('boardline.game',value)
    $('storage').textContent='Saved on this device'
  }
  catch{$('storage').textContent='Storage unavailable';note('Storage unavailable. Export history before closing.')}
  $('fenBox').hidden=!game.fen;$('setupHint').hidden=!!game.fen
  $('fen').textContent=game.fen||'';$('pgn').textContent=game.pgn
  $('moves').textContent=game.moves?.length?game.pgn.split('\n\n').pop():'No confirmed moves'
  $('analyze').disabled=!game.fen;$('undo').disabled=!game.moves?.length
  paint()
}
function paint(){
  $('position').classList.toggle('active',!prediction);$('prediction').classList.toggle('active',prediction)
  $('heading').textContent=prediction?'Visual prediction':confirmed.fen?'Confirmed position':'Setup preview'
  $('side').textContent=prediction?'Unconfirmed':confirmed.fen?(confirmed.fen.split(' ')[1]==='w'?'White':'Black')+' to move':'Unconfirmed'
  $('legend').hidden=!prediction
  const grid=$('grid')
  squares.forEach((s,i)=>{
    let cell=grid.children[i]
    if(!cell){
      cell=document.createElement('button')
      cell.onclick=()=>edit(s)
      grid.append(cell)
    }
    const r=fixes[s]||reading?.squares?.[s]
    const v=prediction?r?.value||'?':confirmed.fen?confirmed.pieces[s]||'.':initial[i]
    const symbol=letters.includes(v)?glyphs[letters.indexOf(v)]:({'.':'','#':'●','~':'×','?':'?','!':'!'})[v]
    cell.className=[(i+(i>>3))%2?'dark':'',/[A-Z]/.test(v)?'white':'','?!~#'.includes(v)?'observed':'',
      '?~'.includes(v)?'uncertain':v==='!'?'conflict':'',prediction&&fixes[s]?'marked':''].join(' ')
    cell.title=s+' '+v+(prediction&&r?' · '+Math.round(r.confidence*100)+'%':'')
    cell.setAttribute('aria-label',cell.title)
    if(cell.dataset.v===v)return
    cell.dataset.v=v;cell.textContent=symbol
    for(const [show,text,cl] of [[i%8===0,s[1],'rank'],[i>=56,s[0],'file']]){
      if(show){const span=document.createElement('small');span.className=cl;span.textContent=text;cell.append(span)}
    }
  })
}
function expire(){
  $('lines').replaceChildren();$('reject').hidden=true;lastSearch=''
  request('expire').catch(e=>note(e.message))
}
function reset(){
  epoch++;busy=false;clearTimeout(watchdog);frozen=false;fixes={};reading=null
  manual=marks=null;expire();vision?.postMessage({action:'reset'})
  $('quality').textContent='Grid pending';flat.hidden=true;overlay.hidden=true;$('rectify').textContent='Rectified view'
  if(source)status('Calibrating','Keep the board still and fully visible.')
  paint()
}
async function act(action,value){
  try{
    const game=await request(action,value)
    note()
    fish.cancel();$('pv').textContent='';$('analyze').textContent='Analyze position'
    if(action==='setup'||action==='undo'||action==='manual')reset()
    else {
      epoch++;busy=false;clearTimeout(watchdog);frozen=false;fixes={};expire()
      vision?.postMessage({action:action==='confirm'?'reference':'clear'})
    }
    save(game)
    $('options').close()
    status(action==='reject'?'Suggestion rejected':'Position confirmed',source?'Waiting for a stable board.':'Choose an input to start.','ready')
    if(source==='camera')video.play()
    if(source==='photo')sampleFrame()
  }catch(e){note(e.message);$('options').close()}
}
function edit(s){
  if(!prediction){prediction=true;paint()}
  if(!$('turn').value){note('Choose White’s side first.');return}
  if(!reading?.squares){note('Wait for a calibrated board before correcting observations.');return}
  chosen=s;frozen=true;video.pause()
  if(busy){epoch++;busy=false;clearTimeout(watchdog)}
  const v=fixes[s]||reading.squares[s]
  $('squareName').textContent='Observation · '+s
  $('reading').textContent='CV '+format(reading.c?.squares?.[s])+' · ML '+format(reading.m?.squares?.[s])
  $('choice').value=v.value==='!'?'?':v.value
  $('correction').showModal()
}
function format(v){return v?v.value+' '+Math.round(v.confidence*100)+'%':'—'}
for(const [i,v] of Array.from('.?#~'+letters).entries()){
  const title=['Empty','Unknown','Occupied','Occluded'][i]||((i<10?'White ':'Black ')+['king','queen','rook','bishop','knight','pawn'][(i-4)%6])
  $('choice').add(new Option(title,v))
}
$('correct').onclick=async()=>{
  if(!confirmed.fen){$('correction').close();note('Confirm the initial position first.');return}
  const value=$('choice').value
  expire()
  fixes[chosen]={value,confidence:1,source:'manual'}
  save(await request('correct',{square:chosen,value,time:reading.time}))
  $('correction').close();paint();lastSearch='';await evaluate(true)
}
$('correction').onclose=()=>{if(!Object.keys(fixes).length&&!$('lines').children.length)frozen=false}
async function evaluate(corrected=false){
  const obs={...reading.squares,...fixes}
  if(!reading.stable||Object.values(obs).some(v=>'~!'.includes(v.value))){
    status('Review observation','Clear conflicts and obstructions, then retry on a stable board.')
    return
  }
  if(!confirmed.fen){status('Confirm the setup','Choose the standard start or enter a FEN.');return}
  const signature=Object.values(obs).map(x=>x.value+(x.changed?'*':'')).join('')
  if(signature===lastSearch)return
  lastSearch=signature
  const id=epoch
  const {lines,reason}=await request('predict',obs)
  if(id!==epoch)return
  log('search',{reason,lines})
  $('lines').replaceChildren()
  if(!lines.length){
    status(reason,corrected?'Correct another square or recalibrate.':'Listening for a supported move.','ready')
    if(!corrected&&!Object.values(obs).some(v=>v.value==='?')&&squares.every(s=>{
      const v=obs[s].value,p=confirmed.pieces[s]
      return p?v===p||v==='#':v==='.'
    }))vision?.postMessage({action:'reference'})
    return
  }
  frozen=true;video.pause();$('reject').hidden=false
  status(reason,'Check the physical board before confirming.','review')
  for(const line of lines){
    const button=document.createElement('button')
    button.textContent='Confirm '+line.moves.join(' · ')
    button.className='primary wide';button.title=line.fen
    button.onclick=()=>{if(epoch===id)act('confirm',line.moves)}
    const details=document.createElement('details'),summary=document.createElement('summary'),fen=document.createElement('pre')
    summary.textContent='Candidate · '+line.unresolved+' uncertain';fen.textContent=line.fen
    details.append(summary,fen);$('lines').append(button,details)
  }
}
function stop(){
  source=null;video.pause()
  stream?.getTracks().forEach(t=>t.stop());stream=null
  video.srcObject=null;video.removeAttribute('src')
  if(url)URL.revokeObjectURL(url)
  url=null;reset()
  $('camera').textContent='Use camera';$('source').textContent='No source'
  $('intro').hidden=false;video.hidden=photo.hidden=$('timeline').hidden=true
}
function select(kind){
  source=kind;$('source').textContent=kind==='photo'?'Image':kind==='camera'?'Live':'Video'
  $('intro').hidden=true;photo.hidden=kind!=='photo';video.hidden=kind==='photo'
  $('timeline').hidden=kind!=='video';note();reset();sampleFrame()
}
$('camera').onclick=async()=>{
  const active=!!stream;stop()
  if(active)return
  try{
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})
    stream.getVideoTracks()[0].onended=()=>{stop();note('Camera disconnected. Reconnect and select Use camera.')}
    video.srcObject=stream;await video.play();select('camera');$('camera').textContent='Stop camera'
  }catch(e){stop();note('Camera unavailable. Check permission or open a file. '+e.message)}
}
function loadFile(file){
  stop()
  url=typeof file==='string'?file:URL.createObjectURL(file)
  if(file.type?.startsWith('image/')){photo.onload=()=>select('photo');photo.src=url}
  else {video.onloadeddata=()=>{if(!stream)select('video')};video.src=url}
}
$('upload').onclick=()=>$('file').click()
$('file').onchange=e=>{if(e.target.files[0])loadFile(e.target.files[0]);e.target.value=''}
video.onerror=photo.onerror=()=>{stop();note('Unable to decode this file. Try a different image or video.')}
$('sample').onclick=()=>loadFile('example.mp4')
if(location.search!=='?apk'&&navigator.onLine)fetch('example.mp4',{method:'HEAD'}).then(r=>{$('sample').hidden=!r.ok}).catch(()=>{})
$('play').onclick=()=>{if(frozen){note('Resolve the pending review or recalibrate to resume.');return}video.paused?video.play():video.pause()}
video.onplay=()=>$('play').textContent='Pause'
video.onpause=()=>$('play').textContent='Play'
video.ontimeupdate=()=>{
 if(source!=='video')return
 $('seek').max=video.duration;$('seek').value=video.currentTime
 $('duration').textContent=video.currentTime.toFixed(1)+'s'
}
$('seek').oninput=()=>{video.pause();reset();video.currentTime=+$('seek').value}
video.onseeked=()=>sampleFrame()
function draw(q){
  overlay.hidden=false;overlay.width=input.width;overlay.height=input.height
  const g=overlay.getContext('2d')
  if(!q?.length)return
  g.lineWidth=input.width/160;g.strokeStyle=g.fillStyle='#56edb0';g.beginPath()
  q.forEach(([x,y])=>g.lineTo(x,y))
  if(q.length===4)g.closePath()
  g.stroke();q.forEach(([x,y])=>g.fillRect(x-4,y-4,8,8))
}
$('corners').onclick=()=>{
  if(!source||!input.width)return note('Open a source first.')
  video.pause();reset();marks=[];draw()
  note('Tap the playing area clockwise from the top left. Exclude the border.')
}
overlay.onclick=e=>{
  if(!marks)return
  const rect=overlay.getBoundingClientRect(),scale=Math.min(rect.width/input.width,rect.height/input.height)
  const x=(e.clientX-rect.left-rect.width/2)/scale+input.width/2,y=(e.clientY-rect.top-rect.height/2)/scale+input.height/2
  if(x<0||y<0||x>=input.width||y>=input.height)return
  marks.push([x,y]);draw(marks)
  if(marks.length===4){manual=marks;marks=null;note();if(source==='camera')video.play();sampleFrame()}
}
function startWorker(){
  vision=new Worker('recognition.js')
  vision.onerror=()=>fail('Recognition worker stopped. Recalibrate to retry.')
  vision.onmessage=async({data:r})=>{
    if(r.id!==epoch)return
    clearTimeout(watchdog)
    try{
      reading=r;draw(r.q)
      if(r.pixels){
        flat.width=flat.height=settings.side
        flat.getContext('2d').putImageData(new ImageData(r.pixels,settings.side),0,0)
      }else flat.hidden=true
      $('quality').textContent=r.q&&r.pixels?'Grid '+Math.round(r.quality*100)+'%':'Grid pending'
      $('mode').textContent=r.mode.replaceAll('_',' ')
      $('health').textContent='CV '+(r.c?.error|| (r.c?'ready':'waiting'))+' · ML '+(r.m?.error||(r.m?'ready':'waiting'))
      const {pixels,...data}=r
      $('detail').textContent=JSON.stringify(data,null,2)
      if(lastMode!==r.mode||r.stable||r.reason){log('observation',data);lastMode=r.mode}
      if(prediction&&$('turn').value)paint()
      if(!$('turn').value){reading.squares=null;paint();status('Choose White’s side','Set the orientation before interpreting squares.');return}
      if(r.reason){
        lastSearch=''
        status(source==='photo'&&r.squares?'Still observation':r.reason,source==='photo'?'Inspect the prediction. Enter a move manually for a single image.':'Confirmed position unchanged.')
      }else await evaluate()
    }catch(e){note(e.message)}finally{if(r.id===epoch)busy=false}
  }
}
function fail(reason){
  vision?.terminate();vision=null;reset();status('Recovery required',reason);note(reason)
}
function sampleFrame(attempt=0){
  if(!source||busy||marks||frozen)return
  const still=source==='photo',target=still?photo:video
  const w=still?photo.naturalWidth:video.videoWidth,h=still?photo.naturalHeight:video.videoHeight
  if(!w||!h||!still&&(video.seeking||video.readyState<2))return
  const scale=Math.min(1,settings.maxInput/Math.max(w,h))
  input.width=Math.round(w*scale);input.height=Math.round(h*scale)
  ctx.drawImage(target,0,0,input.width,input.height)
  const frame=ctx.getImageData(0,0,input.width,input.height)
  if(!still&&frame.data[3]===0){
    if(attempt<8){const id=epoch;setTimeout(()=>{if(id===epoch)sampleFrame(attempt+1)},125)}
    else status('No decoded frame','Play or seek to retry.')
    return
  }
  if(!vision)startWorker()
  busy=true
  vision.postMessage({id:epoch,frame,time:still?performance.now():video.currentTime*1000,
    turn:+$('turn').value,manual,engine:$('engine').value,backend:$('backend').value,still},[frame.data.buffer])
  manual=null
  watchdog=setTimeout(()=>fail('Frame timed out. Retry with classical CV.'),20000)
}
setInterval(()=>{if(source&&source!=='photo'&&!video.paused)sampleFrame()},settings.interval)
function retry(){note();reset();if(source==='camera')video.play();sampleFrame()}
$('turn').onchange=$('engine').onchange=$('backend').onchange=$('retry').onclick=retry
$('rectify').onclick=()=>{
 if(!reading?.pixels)return note('Wait for a valid grid.')
 flat.hidden=!flat.hidden;$('rectify').textContent=flat.hidden?'Rectified view':'Original view'
}
$('position').onclick=()=>{prediction=false;paint()}
$('prediction').onclick=()=>{prediction=true;paint()}
$('setup').onclick=()=>{$('custom').value=confirmed.fen||'';$('options').showModal()}
$('debug').onclick=()=>$('diagnostics').showModal()
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close()
$('apply').onclick=()=>{if($('custom').value.trim())act('setup',$('custom').value.trim())}
$('newGame').onclick=$('standard').onclick=()=>act('setup')
$('undo').onclick=()=>act('undo')
$('reject').onclick=()=>act('reject',reading?.time)
$('manual').onsubmit=e=>{e.preventDefault();act('manual',[$('uci').value]);$('uci').value=''}
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(confirmed.fen);note('Confirmed FEN copied.')}catch{note('Select and copy the FEN below the board.')}}
$('log').onclick=()=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify({confirmed,logs})],{type:'application/json'}))
 a.download='boardline.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
$('analyze').onclick=()=>{
 if(fish.worker){fish.cancel();$('analyze').textContent='Analyze position';return}
 if(!$('depth').reportValidity()||!$('seconds').reportValidity())return
 fish.run(confirmed,text=>{$('pv').textContent=text
   $('analyze').textContent=/^(Best|Stockfish unavailable)/.test(text)?'Analyze position':'Stop analysis'
 },+$('depth').value,+$('seconds').value*1000)
}
paint()
let events=[]
try{events=JSON.parse(globalThis.BoardlineEvents?.read()||localStorage.getItem('boardline.game')||'[]')}catch{note('Local storage is unavailable.')}
request('restore',events).then(save).catch(e=>note('Restore failed. '+e.message))
if('serviceWorker' in navigator&&location.search!=='?apk')navigator.serviceWorker.register('sw.js').catch(()=>note('Offline cache unavailable.'))
