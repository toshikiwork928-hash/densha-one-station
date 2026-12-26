# Instrument the normal CPU test without modifying its actual tolerance or pass condition.
from pathlib import Path
s=Path('scripts/verify-road-scene.ts').read_text()
s=s.replace('reserved.push({ path:',"""reserved.push({ source: (points[0] as any).radius ? 'deck' : 'street',
    path:""").replace('for (const { path, width, label } of spans)', 'for (const { path, width, label, source } of spans as any[])')
s=s.replace('else holes.push(p);','''else {
            holes.push(p);
            const vertical=road.at(p,100);
            let nearby=0;
            for(const d of [.1,.25,.5,1,2,4]) {
              if(Array.from({length:12},(_,k)=>road.at({...p,x:p.x+d*Math.cos(k*Math.PI/6),z:p.z+d*Math.sin(k*Math.PI/6)},.45)).some(y=>y!==undefined)){nearby=d;break}
            }
            console.error(JSON.stringify({id,p,source,width,n:path.length,a:path[0],b:path.at(-1),dy:vertical===undefined?null:vertical-p.y,nearby}));
          }''')
s=s.replace('holes.slice(0, 3)','holes').replace('blocks.slice(0, 5)','blocks')
print(s)
