"""Compare all reported road probes on the normal title routes, mapped to the selected range."""
import json,subprocess,sys,os
from pathlib import Path
base,here=Path(sys.argv[1]).resolve(),Path.cwd()
ids=['airport','airport-up','izumisano-wakayamako','izumisano-wakayamako-up']
def run(root):
 src=(root/'scripts/verify-road-scene.ts').read_text()
 src=src.replace('holes.slice(0, 3)','holes').replace('blocks.slice(0, 5)','blocks')
 # Add nearest physical track stationing for each row after testing, without changing classification.
 start='    console.log(JSON.stringify({ id, crossings:'
 assert start in src
 src=src.replace(start,"""
    const range=route.stations.filter(st=>id.startsWith('airport')||['紀ノ川','和歌山市'].includes(st.name));
    const from=range[0].platform.from,to=range.at(-1).platform.to;
    for(const row of [...holes,...blocks]) {
      const p=row.point??row;
      let dist=Infinity,at=0;
      for(let s=0;s<track.length;s+=4) {
        const t=track.trackAt(s),d=(p.x-t.x)**2+(p.z-t.z)**2;
        if(d<dist){dist=d;at=s}
      }
      Object.assign(row,{s:at,nearest:Math.round(Math.sqrt(dist)),inside:at>=from&&at<=to});
    }
    console.log(JSON.stringify({ id, from,to, crossings:""")
 out=root/'node_modules/.cache'/('road-through-'+str(os.getpid())+'.mjs')
 subprocess.run([str(root/'node_modules/.bin/esbuild'),'--bundle','--platform=node','--format=esm','--external:three','--loader:.css=empty','--sourcefile=through.ts','--loader=ts','--outfile='+str(out)],cwd=root/'scripts',text=True,input=src,check=True)
 text=subprocess.check_output(['node',str(out),*ids],cwd=root,text=True)
 return {r['id']:r for r in (json.loads(line) for line in text.splitlines() if line.startswith('{"id"'))}
new=run(here)
prior=run(base)
assert list(new)==ids and list(prior)==ids
for id in ids:
 row=new[id]
 print(id,'identical',row==prior[id],row['from'],row['to'],flush=True)
 for k in ('firstHoles','firstBlocks'):
  probes=[q for q in row[k] if q['inside']]
  print(k,len(probes),'nearest',min([q['nearest'] for q in probes],default=None),'new',sum(q not in prior[id][k] for q in probes))
Path(sys.argv[2]).write_text(json.dumps(new,ensure_ascii=False))
assert new==prior
