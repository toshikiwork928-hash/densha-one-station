"""Offline Blender 4.3 material sources, no imagery or web access.
Each object is a four metre square swatch. Geometry and land use are
supplied by the surveyed corridor, never inferred by this script.
"""
from pathlib import Path
import bpy
import numpy as np

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
root = Path(__file__).resolve().parent
N = 256
y, x = np.mgrid[:N, :N] / N


def noise(count, seed):
    # Periodic value noise. Avoid an etched line at tile boundaries.
    v = np.random.default_rng(seed).normal(0, 1, (count, count))
    xx, yy = count*x, count*y
    i, j = xx.astype(int), yy.astype(int)
    u, w = xx-i, yy-j
    u, w = u*u*(3-2*u), w*w*(3-2*w)
    return ((1-w)*(v[j, i]*(1-u)+v[j, (i+1)%count]*u)
            + w*(v[(j+1)%count, i]*(1-u)+v[(j+1)%count, (i+1)%count]*u))


def mortar(x, y, w, h, stagger=.5):
    u = (x*w+stagger*(y*h//1))%1
    v = (y*h)%1
    return np.clip(1-np.minimum(np.minimum(u, 1-u)/w, np.minimum(v, 1-v)/h)*160, 0, 1)


def rubble(count, seed):
    # Nearest two points on a jittered periodic lattice.
    u, v = x*count, y*count
    i, j = u.astype(int), v.astype(int)
    a, b, tint = np.random.default_rng(seed).uniform(.12,.88,(3,count,count))
    first = np.full_like(x, 9.)
    second = first.copy()
    color = np.zeros_like(x)
    for xx in [-1,0,1]:
        for yy in [-1,0,1]:
            ii, jj = (i+xx)%count, (j+yy)%count
            d = (u-i-xx-a[jj,ii])**2+(v-j-yy-b[jj,ii])**2
            second = np.minimum(second,np.maximum(d,first))
            color = np.where(d<first,tint[jj,ii]-.5,color)
            first = np.minimum(first,d)
    return np.clip((second-first)*3,0,1),color


def image(name, pixels, data):
    result = bpy.data.images.new(name,width=N,height=N,alpha=False)
    result.colorspace_settings.name = 'Non-Color' if data else 'sRGB'
    rgba = np.ones((N,N,4),dtype=np.float32)
    rgba[:,:,:3] = np.clip(pixels,0,1)
    result.pixels.foreach_set(rgba.ravel())
    result.update()
    result.pack()
    return result


def swatch(index, name, base):
    dust = noise(256,200+index)
    broad = noise(4,15+index)
    middle = noise(24,80+index)
    stain = .11*broad+.085*middle
    hue = np.zeros_like(x)
    if name == 'Paving':
        gap = mortar(x,y,10,20)
        height = .002*dust-.009*gap
        shade = 1+.053*dust+stain*.48-.24*gap
    elif name == 'Courtyard':
        gap = mortar(x,y,2,3,0)
        height = .0013*dust+.002*middle-.008*gap
        shade = 1+.045*dust+stain*.7-.34*gap
    elif name == 'GrassSoil':
        hue = np.clip(.48*broad+.28*middle,-.55,.7)
        height = .004*dust+.008*middle+.013*hue
        shade = .92+.093*dust+stain
    elif name == 'Riprap':
        core,tint = rubble(13,113)
        height = .006*dust+.041*core+.016*tint
        shade = .61+.39*core+.24*tint+.048*dust+stain*.55
    elif name == 'MarineConcrete':
        gap = mortar(x+.003*middle,y,3,2,0)
        height = .002*dust+.001*middle-.014*gap
        shade = .96+.043*dust+stain*.6-.25*gap+.07*np.maximum(0,middle)
    else:
        core,tint = rubble(38,501)
        height = .007*dust+.014*core+.019*middle
        hue = np.clip(.34*broad-.23*middle,-.55,.6)
        shade = .78+.16*core+.17*tint+.089*dust+stain
    color = shade[:,:,None]*(np.array(base)/255)+hue[:,:,None]*np.array([-.083,.057,-.055])
    normal = np.stack([(np.roll(height,1,axis=i)-np.roll(height,-1,axis=i))*N/8 for i in (1,0)]
                      +[np.ones_like(x)],axis=-1)
    normal = .5+.5*normal/np.linalg.norm(normal,axis=-1,keepdims=True)
    material = bpy.data.materials.new(name)
    material.use_nodes=True
    tree = material.node_tree
    bs = tree.nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value=.86
    diffuse = tree.nodes.new('ShaderNodeTexImage')
    diffuse.image = image(name+'_color',color,False)
    diffuse.location=(-760,300)
    tree.links.new(diffuse.outputs[0],bs.inputs['Base Color'])
    detail = tree.nodes.new('ShaderNodeTexImage')
    detail.image = image(name+'_normal',normal,True)
    detail.location=(-760,-50)
    transform = tree.nodes.new('ShaderNodeNormalMap')
    transform.location=(-400,-50)
    tree.links.new(detail.outputs[0],transform.inputs['Color'])
    tree.links.new(transform.outputs[0],bs.inputs['Normal'])
    bpy.ops.mesh.primitive_plane_add(size=4,location=(4.3*(index%3),-4.3*(index//3),0))
    obj = bpy.context.object
    obj.name=name
    obj.data.materials.append(material)
    return tree,bs


swatches = [
    ('Paving',(156,149,137)), ('Courtyard',(166,161,148)),
    ('GrassSoil',(132,127,84)), ('Riprap',(123,124,120)),
    ('MarineConcrete',(168,166,153)), ('Woodland',(101,90,70))
]
materials=[swatch(i,*args) for i,args in enumerate(swatches)]
bpy.ops.wm.save_as_mainfile(filepath=str(root/'surface-library.blend'),compress=True)
for level in ['full','lite']:
    if level=='lite':
        for tree,bs in materials:
            tree.links.remove(bs.inputs['Normal'].links[0])
    bpy.ops.export_scene.gltf(filepath=str(root/(level+'.glb')),export_format='GLB',
                               export_yup=True,export_animations=False)
