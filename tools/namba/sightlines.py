"""Check the tower in front of the gardens in the actual moving PC view.

Use the same projection.json as the photograph survey. Test the three
building shells, not foliage, terrain, windows or depth-buffer coverage.
"""
import argparse,hashlib,json,math
from pathlib import Path
import numpy as np
from projection import pixel,camera_vector
from verify import gltf

def distance(eye,ray,triangles):
    # Two-sided ray / triangle test. Vectorise over the entire shell.
    a,b,c=triangles.transpose(1,0,2)
    e1,e2=b-a,c-a
    h=np.cross(ray,e2)
    det=np.sum(e1*h,axis=1)
    valid=np.abs(det)>1e-10
    det[~valid]=1
    s=eye-a
    u=np.sum(s*h,axis=1)/det
    q=np.cross(s,e1)
    v=(q@ray)/det
    t=np.sum(e2*q,axis=1)/det
    samples=t[valid&(u>=0)&(v>=0)&(u+v<=1)&(t>0)]
    return round(float(samples.min()),3) if samples.size else None

def shells_for(survey):
    # Full and lite share byte-identical Shell_NM geometry (verify.py).
    meshes=gltf('namba-city-lite')
    shells={}
    for name in ('Centara','Parks','ParkTower'):
        key='Shell_NM_'+name
        m,=survey['parts'][key]
        t=np.array(m).reshape(4,4).T
        verts=np.array(meshes[key]['POSITION'])@t[:3,:3].T+t[:3,3]
        shells[name]=verts[np.array(meshes[key]['index']).reshape(-1,3)]
    return shells

def check(root,survey,shells,case,view):
    folder=root/('pc-'+case)
    doc=json.loads((folder/'stats.json').read_text())
    meta=doc['meta']
    assert meta['case']==case and meta['env']['weather']=='clear'
    assert not doc['errors'] and meta['end']['state']=='result'
    assert (meta['route'],meta['service'],meta['train'])==('namba-izumisano','southern','0509')
    assert ['namba-city.glb.gz',200] in meta['assets']
    comparison=json.loads((folder/'comparison.json').read_text())
    pair,=[s for s in comparison['pairs'] if s['name']==view]
    sha=hashlib.sha256((folder/(view+'.png')).read_bytes()).hexdigest()
    assert pair['hashes'][1]==sha and comparison['moving']
    pose,=[s for s in doc['stats'] if s['name']==view]
    assert all(pair[k]==pose[k] for k in ('eye','direction','clock','px','mode'))
    assert pair['train']==pose['s']
    assert pose['mode']==pose['realMode']==3 and not pose.get('shift') and not pose.get('meters')
    assert abs(pose['s']-(605 if view=='parks' else 678))<1 and not pose['lost']
    # Moving perspective views omit the orthographic scale field.
    pose=dict(pose,meters=None)
    w,h=pose['px']
    assert (w,h)==(1100,650) and (survey['id'],survey['service'])==(meta['route'],meta['service'])
    # Check the assembly and transform against the browser's own projection.
    x,y,z=pose['targets']['パークス']
    assert max(abs(x),abs(y),abs(z))<=1
    assert math.dist(pixel(pose,survey['marks']['パークス']),((1+x)*w/2,(1-y)*h/2))<.2
    eye=np.array(pose['eye'])
    axes=np.array([camera_vector(pose,eye+unit) for unit in np.eye(3)])
    assert np.linalg.norm(-axes[:,2]-pose['direction'])<.00005
    traces=[]
    for fraction in (.08,.20,.32):
        ray=axes@[(fraction-.5)*2*w/h*math.tan(math.radians(pose['fov']/2)),0,-1]
        ray/=np.linalg.norm(ray)
        assert math.dist(pixel(pose,eye+ray*100),(fraction*w,.5*h))<.001
        d={name:distance(eye,ray,mesh)for name,mesh in shells.items()}
        assert d['ParkTower'] is None and d['Parks'],d
        if view=='parks':
            assert d['Centara'] is None,d
        else:
            assert d['Centara'] and 0<d['Centara']<d['Parks'],d
        traces.append(dict(u=fraction,v=.5,metres=d))
    return dict(case=case,view=view,sha256=sha,
                eye=pose['eye'],s=pose['s'],rays=traces)

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('folder',type=Path)
    ap.add_argument('survey',type=Path)
    args=ap.parse_args()
    survey=json.loads(args.survey.read_text())
    shells=shells_for(survey)
    result=[check(args.folder,survey,shells,case,view) for case,view in
            [('down','parks'),('down','gardens'),('downentry','gardens')]]
    out=json.dumps(result,indent=2,allow_nan=False)
    args.survey.with_name('sightlines.json').write_text(out+'\n')
    print(out)
