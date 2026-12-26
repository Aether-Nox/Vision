const {execFileSync}=require('node:child_process')
const folder='reports/runs/'+Date.now()
process.env.REPORT_DIR=folder
for(const mode of ['cv','ml','hybrid'])
  execFileSync(process.execPath,['scripts/bench.cjs',mode],{stdio:'inherit'})
execFileSync('python',['tests/compare.py',folder],{stdio:'inherit'})
console.log('Results in',folder)
