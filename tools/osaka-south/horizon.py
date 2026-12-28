"""Reduce PLATEAU outlines to a distant silhouette, not a second near town."""
import json,math,sys
from collections import defaultdict
from pathlib import Path
from survey import ROOT,footprint,position

def reduce_skyline(cache,out):
 groups=defaultdict(list)
 blocks=[]
 seen=set()
 for line in (cache/'outlines.jsonl').open():
  t=json.loads(line)
  if t[0] in seen or t[-2]>20:continue
  seen.add(t[0])
  p=position(t[1],t[2],1450)
  if p is None:continue
  s,l,heading,x,y=p
  h=t[7] or t[4]-t[3]
  if not (3210<=s<8240 and 340<=abs(l)<=1360 and h>=2.8):continue
  k=int((s-3210)//600)*2+int(l>0)
  groups[k].append(h)
  if h<24:continue
  plan=footprint(t[-1],heading)
  if not plan:continue
  _,w,d,angle=plan
  if min(w,d)<5:continue
  blocks.append([s,l,min(86,w),min(86,d),angle,h])
 rises=[]
 for k in range(18):
  hs=sorted(groups[k])
  # Broad merged groups of houses are represented by the upper part of
  # the low-rise distribution. Separate all buildings of at least 24 m.
  lower=[h for h in hs if h<24]
  rises.append([round(lower[round((len(lower)-1)*q)],1) for q in (.7,.97,.997)])
  print(k,len(hs),rises[-1],round(max(hs),1))
 blocks.sort(key=lambda r:-r[5])
 print('groups',len(groups),'buildings',sum(map(len,groups.values())),'silhouettes',len(blocks))
 data=dict(attribution='国土交通省 PLATEAU 大阪市 2025年度 建築物の外形・高さを加工 https://www.mlit.go.jp/plateau/open-data/',
           rises=rises,blocks=[[round(v,1) for v in row] for row in blocks])
 out.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('],[','],\n[')+'\n')
if __name__=='__main__':
 out=Path(sys.argv[2]) if len(sys.argv)>2 else ROOT/'src/world/field/osaka-south-horizon.json'
 reduce_skyline(Path(sys.argv[1]),out)
