from pathlib import Path
import hashlib,re,urllib.request,concurrent.futures,os
root=Path(os.environ.get('QA_CACHE','out/cc0'))
root.mkdir(parents=True,exist_ok=True)
s=Path('src/world/assets.ts').read_text()
city,quat=re.findall("const (?:KENNEY|QUAT) = '([^']+)'",s)
urls=[city+'city-kit-commercial/Models/GLB%20format/'+n+'.glb' for n in ['building-'+c for c in 'abcdefgh']+['building-skyscraper-'+c for c in 'abcde']+['low-detail-building-'+c for c in 'abcdefghijklm']]
urls+=[quat+('buildings_pack_3/' if 'Story' in n else 'nature_pack/')+n+'.glb' for n in re.findall("'([a-zA-Z0-9_]*(?:Story|Tree|Bush)[a-zA-Z0-9_]+)'",s[:s.index('export type AssetKey')])]
urls.append(city+'city-kit-commercial/Models/GLB%20format/Textures/colormap.png')
def fetch(url):
 f=root/(hashlib.sha256(url.encode()).hexdigest()+Path(url).suffix)
 if not f.exists():
  a=urllib.request.urlopen(url,timeout=30);b=a.read()
  if b[:4]==(b'glTF' if f.suffix=='.glb' else b'\x89PNG'):f.write_bytes(b)
  else:raise ValueError('Unexpected asset format '+url)
print(len(urls))
with concurrent.futures.ThreadPoolExecutor(5) as pool:list(pool.map(fetch,urls))
