importScripts('vendor/pyodide.js')
const ready=(async()=>{
  const py=await loadPyodide({indexURL:new URL('vendor/',location.href).href})
  const response=await fetch('chess.zip')
  if(!response.ok) throw Error('Rules library unavailable')
  py.unpackArchive(await response.arrayBuffer(),'zip')
  py.runPython(await (await fetch('game.py')).text())
  return py.globals.get('dispatch')
})()
onmessage=async({data})=>{
  try{postMessage({id:data.id,...JSON.parse((await ready)(JSON.stringify(data)))})}
  catch(e){postMessage({id:data.id,error:e.message.split('\n').filter(Boolean).pop()})}
}
