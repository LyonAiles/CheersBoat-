"""Pre-render the project's existing 3D sailboat for the welcome.
No WebGL, extra renderer, or network access on the user's device.
Usage: python tools/ui/render-welcome-sailboat.py (numpy + Pillow).
"""
from pathlib import Path
import json, math, struct
import numpy as np
from PIL import Image, ImageDraw

ROOT=Path(__file__).resolve().parents[2]
ASSETS=ROOT/'app/src/main/assets/models'
raw=(ASSETS/'voilier.glb').read_bytes()
length,kind=struct.unpack_from('<II',raw,12)
assert kind==0x4e4f534a
gltf=json.loads(raw[20:20+length])
blob=raw[28+length:]
def accessor(i):
    a=gltf['accessors'][i];v=gltf['bufferViews'][a['bufferView']]
    dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']]
    components={'VEC3':3,'SCALAR':1}[a['type']]
    start=v.get('byteOffset',0)+a.get('byteOffset',0)
    return np.frombuffer(blob,dtype=dtype,count=a['count']*components,offset=start).reshape(-1,components)

triangles=[];normals=[];colors=[]
for primitive in gltf['meshes'][0]['primitives']:
    pos=accessor(primitive['attributes']['POSITION'])
    ix=accessor(primitive['indices']).reshape(-1,3)
    triangles.extend(pos[ix])
    normals.extend(accessor(primitive['attributes']['NORMAL'])[ix].mean(axis=1))
    mat=gltf['materials'][primitive['material']]['pbrMetallicRoughness']['baseColorFactor'][:3]
    colors.extend([mat]*len(ix))
verts=np.array(triangles,dtype=float); normals=np.array(normals); colors=np.array(colors)
# Use the model's real proportions, fixed scale and transparent background.
verts-=np.array([0,5.55,0])
size=180;ss=2;scale=size*ss/17.2
def unit(vec):return vec/np.linalg.norm(vec)
frames=[]
for i in range(32):
    phase=2*math.pi*i/32
    yaw=math.radians(72+30*math.sin(phase))
    roll=math.radians(3*math.sin(phase+0.6))
    c,s=math.cos(roll),math.sin(roll)
    rotation=np.array([[c,-s,0],[s,c,0],[0,0,1]])
    v=verts@rotation.T
    view=unit(np.array([math.sin(yaw),.34,math.cos(yaw)]))
    right=unit(np.cross(np.array([0,1,0]),view))
    up=np.cross(view,right)
    xy=np.stack([(v@right)*scale+size*ss/2,-(v@up)*scale+size*ss/2],axis=-1)
    depth=(v@view).mean(axis=1)
    light=unit(view*.78+np.array([-.35,.75,.2]))
    facing=np.abs((normals@rotation.T)@light)
    linear=np.clip(colors*(.48+.65*facing[:,None]),0,1)
    srgb=np.where(linear<=.0031308,12.92*linear,1.055*linear**(1/2.4)-.055)
    rgb=np.round(srgb*255).astype('uint8')
    im=Image.new('RGBA',(size*ss,size*ss));draw=ImageDraw.Draw(im)
    for k in np.argsort(depth):
        draw.polygon([tuple(pt) for pt in xy[k]],fill=(*rgb[k],255))
    frames.append(im.resize((size,size),Image.Resampling.LANCZOS))
target=ASSETS/'voilier_welcome.webp'
frames[0].save(target,save_all=True,append_images=frames[1:],duration=120,loop=0,quality=83,method=4)
print(f'{target.name}: {target.stat().st_size} bytes, {len(frames)} frames')
