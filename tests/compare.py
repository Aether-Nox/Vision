import json,sys,statistics as st
from pathlib import Path
sys.path[:0]=['assets/chess-1.11.2','web']
from game import Game,position
folder=Path(sys.argv[1])
manifest=json.load(open('tests/manifest.json'))
out={}
md=['# Development windows','', 'All results here use the development recording. The intermediate frames establish stability. Each clear window is scored once on the final observation. Move replay starts from the manually labelled preceding game state.','',
    '| Mode | Grid | Occupancy | Complete occupancy | Unique correct line | Abstained moves | Obstructed windows blocked | Mean ms / frame |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |']
for mode in ['cv','ml','hybrid']:
    report=json.loads((folder/(mode+'.json')).read_text())
    rows=report['rows']
    end=rows[2::3]
    clear=[x for x in end if x['index'] is not None]
    blocked=[x for x in end if x['index'] is None]
    observed=[]
    lines=[]
    game=Game()
    game.act('setup')
    for x in clear:
        i=x['index']
        if i:
            truth=manifest['moves'][i-1]
            result=[] if x['reason'] else game.predict(x['obs'])[0]
            lines.append(dict(time=x['time'],expected=truth,proposed=result,
                correct=len(result)==1 and result[0]['moves']==[truth]))
            game.act('manual',[truth])
        state=position(game.board)
        for s,v in x['obs'].items():
            observed.append((state.get(s,'.'),v['value'],v['confidence']))
    classes={}
    for symbol in '.KQRBNPkqrbnp':
        tp=sum(t==v==symbol for t,v,_ in observed)
        p=sum(v==symbol for _,v,_ in observed)
        a=sum(t==symbol for t,_,_ in observed)
        classes[symbol]=dict(n=a,precision=tp/p if p else 0,recall=tp/a if a else 0,f1=2*tp/(a+p) if a+p else 0)
    latency=st.mean(r['elapsed'] for r in rows)
    table=[mode,sum(r['corner'] is not None for r in clear),sum(x['correct'] for x in clear),
        sum(x['correct']==64 for x in clear),sum(x['correct'] for x in lines),sum(not x['proposed'] for x in lines),
        sum(bool(x['reason']) for x in blocked),round(latency,1)]
    md.append('| '+' | '.join(str(x)+suffix for x,suffix in zip(table,['','/8','/512','/8','/7','/7','/4','']))+' |')
    out[mode]=dict(lines=lines,totals=table,meanCornerPixels=st.mean(x['corner'] for x in clear if x['corner'] is not None),
        startupMs=report['startup'],modelLoadMs=report.get('modelLoadMs'),peakMB=report['peakKB']/1024,
        gridMs=st.mean(x['detected'] for x in rows),inferenceMs=st.mean(x['inferenceMs'] for x in rows),
        fps=1000/latency,oneCorePercent=100*sum(x['cpuMs'] for x in rows)/sum(x['elapsed'] for x in rows),
        unknown=sum(v in '~!?' for _,v,_ in observed),
        classifications=classes if mode!='cv' else 'NOT MEASURED',
        macro={k:st.mean(c[k] for c in classes.values()) for k in ['precision','recall','f1']} if mode!='cv' else None,
        exactIdentityBoards=sum(all(t==v for t,v,_ in observed[i:i+64]) for i in range(0,len(observed),64)) if mode!='cv' else None)
md.extend(['','The grid column measures detections on positive examples. Occupancy counts unknown and conflicts as errors. Complete occupancy requires 64 matches. The camera ground truth does not establish physical instance identity.','',
'| Mode | Startup ms | Model load ms | Grid ms | Inference ms | FPS | Peak MiB | CPU % of one core | Corner error px |',
'| --- | --- | --- | --- | --- | --- | --- | --- | --- |'])
for k,v in out.items():
    md.append('| '+k+' | '+' | '.join(str(round(v[f],2)) if v[f] is not None else '–' for f in ['startupMs','modelLoadMs','gridMs','inferenceMs','fps','peakMB','oneCorePercent','meanCornerPixels'])+' |')
md+=['','Peak memory is the Node process high-water mark. Latency excludes decoding, chess search and UI. CPU is accumulated process time divided by wall time. See comparison.json for per-class and per-transition results.']
(folder/'comparison.json').write_text(json.dumps(out,indent=2))
(folder/'SUMMARY.md').write_text('\n'.join(md),encoding='utf8')
print('\n'.join(md))
