const fs=require('node:fs'),vm=require('node:vm')
module.exports=async (...extra)=>{
  await new Promise(r=>require('@techstark/opencv-js').then(c=>{global.cv=c;r()}))
  for(const name of ['config','geometry','lattice','classical',...extra])
    vm.runInThisContext(fs.readFileSync('web/'+name+'.js','utf8'),{filename:name+'.js'})
}
