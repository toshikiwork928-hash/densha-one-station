"""Check both shipped GLBs and the exported plant roots. Python 3, no extras."""
import gzip,json,math,struct
from pathlib import Path
from collections import defaultdict
from hashlib import sha256
root=Path(__file__).resolve().parents[2]
assets=root/'src/world/field'
def document(stem):
    file=assets/(stem+'.glb.gz')
    raw=gzip.decompress(file.read_bytes())
    local=root/'tools/namba'/(stem+'.glb')
    if local.exists():assert local.read_bytes()==raw,local
    magic,version,size,docsize=struct.unpack_from('<4sIII',raw)
    assert magic==b'glTF' and version==2 and size==len(raw)
    model=json.loads(raw[20:20+docsize])
    assert not model.get('images') and model['materials'][0]['name']=='Harbour_Atlas'
    assert all('matrix' not in n and 'translation' not in n for n in model['nodes'])
    return file,raw,model,28+docsize

def gltf(stem):
    file,raw,model,offset=document(stem)
    def attribute(i):
        a=model['accessors'][i];view=model['bufferViews'][a['bufferView']]
        n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
        fmt='<'+str(n)+{5121:'B',5123:'H',5125:'I',5126:'f'}[a['componentType']]
        start=offset+view.get('byteOffset',0)+a.get('byteOffset',0)
        stride=view.get('byteStride',struct.calcsize(fmt))
        return [struct.unpack_from(fmt,raw,start+stride*j) for j in range(a['count'])]
    out={}
    for m in model['meshes']:
        prim,=m['primitives']
        values={k:attribute(v) for k,v in prim['attributes'].items()}
        assert set(values)=={'POSITION','NORMAL','TEXCOORD_0','COLOR_0'}
        values['index']=[v[0] for v in attribute(prim['indices'])]
        out[m['name']]=values
    print(stem,file.stat().st_size,'bytes',len(out),'parts',
          sum(len(v['index'])//3 for v in out.values()),'triangles',sha256(raw).hexdigest())
    return out

def triangles(mesh):
    x=mesh['POSITION'];ii=mesh['index']
    for k in range(0,len(ii),3):
        yield tuple(x[j] for j in ii[k:k+3])

def normal(a,b,c):
    u,v,w=(i-j for i,j in zip(b,a));x,y,z=(i-j for i,j in zip(c,a))
    return v*z-w*y,w*x-u*z,u*y-v*x

def checkParts(parts):
    bad=[]
    for name,m in parts.items():
        p=m['POSITION'];ns=m['NORMAL']
        assert len(ns)==len(m['TEXCOORD_0'])==len(m['COLOR_0'])==len(p)
        assert all(0<u<1 and 0<v<1 for u,v in m['TEXCOORD_0'])
        assert all(math.isfinite(c) for pt in p for c in pt),name
        assert len(set(m['COLOR_0']))>1,name
        unique=set()
        for t,abc in enumerate(triangles(m)):
            tri=tuple(sorted(abc))
            n=normal(*abc)
            a=math.hypot(*n)
            if tri in unique:bad.append((name,t,'repeated',tri))
            if a<1e-8:bad.append((name,t,'zero-area',tri))
            else:
                for idx in m['index'][3*t:3*t+3]:
                    if abs(math.hypot(*ns[idx])-1)>.0002 or sum(i*j for i,j in zip(n,ns[idx]))<=0:
                        bad.append((name,t,'normal',tri));break
            unique.add(tri)
    return bad

def silhouettes(parts):
    # Horizontal sections through the walkable top only. Check assembled
    # export coordinates in metres, not the control points in Blender.
    for name,base in [('Nose',8.98),('West',6.19),('East',6.19)]:
        flat=[t for t in triangles(parts['Shell_NM_'+name])
              if all(abs(p[1]-1.51)<.001 for p in t)and normal(*t)[1]>0]
        spans=[]
        for z in (.137,3.71,8.85,11.47,15.31,18.21):
            chunks=[]
            for tri in flat:
                xs=[]
                for (x,_,a),(v,_,b) in zip(tri,tri[1:]+tri[:1]):
                    if min(a,b)<z<max(a,b):xs.append(x+(v-x)*(z-a)/(b-a))
                if xs:chunks.append((min(xs),max(xs)))
            chunks.sort()
            lo,hi=chunks[0]
            for left,right in chunks[1:]:
                assert abs(left-hi)<.002,(name,z,left,hi)
                hi=right
            spans.append((lo,hi))
        widths=[b-a for a,b in spans]
        assert abs(widths[0]-base)<.05 and widths[0]-widths[-1]>2.6,(name,widths)
        assert all(a>b for a,b in zip(widths,widths[1:])),(name,widths)
        if name=='Nose':
            # The west edge recedes much faster than the boarding edge.
            assert spans[-1][0]-spans[0][0]>4 and spans[0][1]-spans[-1][1]<.7
        print(name,'floor widths (m)',[round(q,3)for q in widths])
    # Intersections of an upward or horizontal ray with a single part.
    def hits(name,i,u,v):
        axes=(i,(i+1)%3,(i+2)%3)
        for t in triangles(parts['Shell_NM_'+name]):
            (h,x,y),(g,a,b),(k,c,d)=[[row[j] for j in axes]for row in t]
            a-=x;b-=y;c-=x;d-=y
            det=a*d-b*c
            if abs(det)<1e-10:continue
            l=((u-x)*d-(v-y)*c)/det
            r=((v-y)*a-(u-x)*b)/det
            if min(l,r,1-l-r)>1e-6:yield h+l*(g-h)+r*(k-h)
    for x in [-2.38,-1.59,-.68,.68,1.59,2.38]:
        for z in [.371,-.811,3.312]:
            heights=[q for q in hits('Cover',1,z,x) if abs(q-5.18-.133*abs(x))<.07]
            assert len(heights)==1 and abs(heights[0]-5.18-.133*abs(x))<.002,(x,z,heights)
    # The weather face must be the same surface in the distance and at
    # close range. No second battens intersecting it at grazing angles.
    assert all(y<5.18+.133*abs(x)-.04 for x,y,z in parts['Detail_NM_Cover']['POSITION'])
    for i in range(12):
        assert not list(hits('Brace',0,9.054,-4.442-i)),i
        assert len(list(hits('Brace',0,9.074,-4.759-i)))==2,i
    # At each end of all four diagonal rails, the mounting block should
    # surround both outer lips. A narrower block used to leave alternating
    # exposed triangles at the weld in the distant station overview.
    margins=[]
    for sign in (-1,1):
        for x in (.034,.089,.141,3.717,3.769,3.824):
            y=8.68-1.77*x/3.858
            depth=list(hits('Knee',2,x*sign,y))
            for end in (-1,1):
                planes=sorted(end*z for z in depth if end*z>0)
                assert len(planes)>=3 and abs(planes[-2]-.2415)<.002,(x,sign,end,depth)
                margins.append(planes[-1]-planes[-2])
    assert min(margins)>.03,min(margins)
    print('knee plate sections',len(margins),'minimum lip clearance (m)',round(min(margins),4))
    # A roof above the platform, a through notch next to the fans.
    # After the glTF conversion positive local Z faces Shin-Imamiya.
    cut=-32.86
    for x in [-47.42,-38.81,cut-.57,cut+.57,-15.39,.43,24.7,47.45]:
        for z in [-85.17,-34.31,9.17,28.89,31.06,53.58,87.14]:
            levels=list(hits('RoofLot',1,z,x))
            if z>30 and x<cut:
                assert not levels,(x,z,levels)
            else:
                assert sum(abs(h-9.965)<.002 for h in levels)==1,(x,z,levels)
    print('cover surface rays',18,'brace openings',12,'roof rays',56)

def treeContact(parts):
    failed=[]
    for name,roots in json.loads((assets/'namba-garden.json').read_text()).items():
        grid=defaultdict(list)
        for t in triangles(parts['Shell_NM_'+name]):
            if normal(*t)[1]<=0:continue
            x,_,z=zip(*t)
            for i in range(math.floor(min(x)/5),math.floor(max(x)/5)+1):
                for j in range(math.floor(min(z)/5),math.floor(max(z)/5)+1):
                    grid[(i,j)].append(t)
        def levels(x,z):
            for (x0,y0,z0),(x1,y1,z1),(x2,y2,z2) in grid[math.floor(x/5),math.floor(z/5)]:
                det=(x1-x0)*(z2-z0)-(x2-x0)*(z1-z0)
                f=((x-x0)*(z2-z0)-(z-z0)*(x2-x0))/det
                g=((x1-x0)*(z-z0)-(z1-z0)*(x-x0))/det
                if min(f,g,1-f-g)<-1e-5:continue
                yield y0+(y1-y0)*f+(y2-y0)*g
        for x,y,z,h,r,kind in roots:
            assert kind in ['Tree','Spire','Bush'] and h>0 and r>0
            # A surface at the root alone is insufficient: a planter may
            # sit under a canopy, or a second bed may bury the trunk.
            skin=list(levels(x,-y))
            if not any(abs(v-z)<.031 for v in skin):failed.append((name,x,y,z,'unseated'))
            if any(z+.05<v<=z+h+.31 for v in skin):failed.append((name,x,y,z,'covered'))
        print(name,len(roots),'plant roots')
    return failed

if __name__=='__main__':
    full=gltf('namba-city')
    low=gltf('namba-city-lite')
    assert low=={k:v for k,v in full.items() if k.startswith('Shell_')}
    assert all(k.startswith(('Shell_NM_','Detail_NM_')) for k in full)
    assert all('Shell_NM_'+name in low for name in ('Nose','West','East','Portal',
               'Parks','ParkTower','Residence','Cover','Glazing','Knee','Arm','Post',
        'Crown','Capital','Apron','Brace','Cooler','Pipeway','Hood','RoofLot','PlantEnd','Arena','Swiss','SkyO','Nankai','Junction','EbisuGate','Hiroba','Approach',
        'Concourse','Russet','Pearl','Lantern','Lawn','Shikitsu','Grounds','Display','Hanazono','Median','Inns','Airin',
        'WestSquare','SouthCourt','Sankaku','ColourWall','HanazonoWest','EastRow',
        'Toho','Seika','Kabuki','Nansan','WestWing','NansanShops','NankaiArcade','Rakuza',
        'CityPassage','CityFront','NambanakaEast',
        'TileSite','Round','Elbow','Alley','Diagonal','Honmachi','RedRoof','AvenueSpan','CrossFrame','JRBank','Nipponbashi'))
    silhouettes(full)
    from access_test import driveTest
    driveTest(full,triangles)
    bad=checkParts(full)
    roots=treeContact(full)
    print('triangle issues',len(bad),bad[:6],'root issues',len(roots),roots[:6])
    assert not bad and not roots
