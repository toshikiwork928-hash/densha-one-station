"""Check both shipped GLBs and the exported plant roots. Python 3, no extras."""
import gzip,json,math,struct
from pathlib import Path
from collections import defaultdict
from hashlib import sha256
root=Path(__file__).resolve().parents[2]
assets=root/'src/world/field'
def gltf(stem):
    file=assets/(stem+'.glb.gz')
    raw=gzip.decompress(file.read_bytes())
    local=root/'tools/namba'/(stem+'.glb')
    if local.exists():assert local.read_bytes()==raw,local
    magic,version,size,docsize=struct.unpack_from('<4sIII',raw)
    assert magic==b'glTF' and version==2 and size==len(raw)
    model=json.loads(raw[20:20+docsize])
    assert not model.get('images') and model['materials'][0]['name']=='Harbour_Atlas'
    assert all('matrix' not in n and 'translation' not in n for n in model['nodes'])
    def attribute(i):
        a=model['accessors'][i];view=model['bufferViews'][a['bufferView']]
        n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
        fmt='<'+str(n)+{5121:'B',5123:'H',5125:'I',5126:'f'}[a['componentType']]
        start=28+docsize+view.get('byteOffset',0)+a.get('byteOffset',0)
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
        'Crown','Capital','Apron','Cooler','PlantEnd','Arena','Swiss','SkyO','Nankai','Junction','EbisuGate','Hiroba','Approach',
        'Concourse','Russet','Pearl','Lantern','Lawn','Shikitsu','Grounds','Display','Hanazono','Median','Inns','Airin',
        'WestSquare','SouthCourt','Sankaku','ColourWall','HanazonoWest','EastRow',
        'TileSite','Round','Elbow','Alley','Diagonal','Honmachi','RedRoof','AvenueSpan','CrossFrame','JRBank','Nipponbashi'))
    bad=checkParts(full)
    roots=treeContact(full)
    print('triangle issues',len(bad),bad[:6],'root issues',len(roots),roots[:6])
    assert not bad and not roots
