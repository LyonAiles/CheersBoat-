"""Orthographic transparent symbols from the bundled Nautic meshes.
Usage: python tools/ais/generate-fleet-symbols.py (numpy, Pillow).
No new geometry: the exact GLB mesh is rasterized with a depth buffer.
"""
from pathlib import Path
import json, struct, sys
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parents[2]/'app/src/main/assets/models'
MODELS={'cargo':'cargo_fluvial','passager':'passager','plaisance':'plaisance','voilier':'voilier','peche':'peche','militaire':'militaire','remorqueur':'remorqueur','service':'service','drague':'drague','catamaran':'catamaran','citerne':'citerne','pousseur':'pousseur','croisiere':'croisiere','secours':'secours','bac':'bac'}
def load(path):
    b=path.read_bytes(); n=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+n]);base=28+n
    def read(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];dtype={5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
        count=3 if a['type']=='VEC3' else 1
        return np.frombuffer(b,dtype,count=a['count']*count,offset=base+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,count)
    for m in j['meshes']:
        for p in m['primitives']:
            idx=read(p['indices']).ravel();v=read(p['attributes']['POSITION'])[idx].reshape(-1,3,3)
            normals=read(p['attributes']['NORMAL'])[idx].reshape(-1,3,3).mean(axis=1)
            c=j['materials'][p['material']]['pbrMetallicRoughness']['baseColorFactor'][:3]
            yield v,normals,np.array(c)
def render(parts,mode):
    # GLB X=port, Y=up, Z=bow. Neutral side thumbnail is screen-oriented.
    if mode=='plan': right=np.array([-1.,0,0]); up=np.array([0,0,1.]); toward=np.array([0.,1.,0])
    else:
        toward=np.array([.77,.57,.29]);toward/=np.linalg.norm(toward);right=np.array([toward[2],0,-toward[0]]);right/=np.linalg.norm(right);up=np.cross(toward,right)
    basis=np.stack([right,up,toward],axis=1)
    # Omit underwater geometry; clip waterline-crossing triangles rather than introduce red hull.
    tris=[]
    for verts,norm,c in parts:
        for v,n in zip(verts,norm):
            if np.max(v[:,1])<0:continue
            poly=[]
            for a,b in zip(v,np.roll(v,-1,axis=0)):
                if a[1]>=0:poly.append(a)
                if (a[1]>=0)!=(b[1]>=0):poly.append(a+(b-a)*(-a[1]/(b[1]-a[1])))
            if len(poly)<3:continue
            light=.48+.52*max(0.,np.dot(n,np.array([-.4,.85,.35]))/max(1e-8,np.linalg.norm(n)))
            col=tuple(np.uint8(np.clip((c*light)**(1/2.2)*255,0,255)))+(255,)
            for k in range(1,len(poly)-1):tris.append((np.array([poly[0],poly[k],poly[k+1]])@basis,col))
    xy=np.concatenate([t[:,:2] for t,c in tris]);lo=xy.min(axis=0);hi=xy.max(axis=0);span=hi-lo
    # preserve aspect ratio; supersample for small map symbols
    scale=300/max(span);dims=np.ceil(span*scale).astype(int)+8;w,h=map(int,dims)
    img=np.zeros((h,w,4),np.uint8);depth=np.full((h,w),-np.inf)
    for t,col in tris:
        q=t.copy();q[:,:2]=(q[:,:2]-lo)*scale+4;q[:,1]=h-q[:,1]
        x0,y0=np.maximum(0,np.floor(q[:,:2].min(axis=0)).astype(int));x1,y1=np.minimum([w-1,h-1],np.ceil(q[:,:2].max(axis=0)).astype(int))
        if x1<x0 or y1<y0:continue
        X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5)
        ax,ay=q[0,:2];bx,by=q[1,:2];cx,cy=q[2,:2];den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
        if abs(den)<1e-9:continue
        u=((by-cy)*(X-cx)+(cx-bx)*(Y-cy))/den;v=((cy-ay)*(X-cx)+(ax-cx)*(Y-cy))/den;z=u*q[0,2]+v*q[1,2]+(1-u-v)*q[2,2]
        d=depth[y0:y1+1,x0:x1+1];mask=(u>=-1e-6)&(v>=-1e-6)&(u+v<=1.000001)&(z>d);d[mask]=z[mask];img[y0:y1+1,x0:x1+1][mask]=col
    return Image.fromarray(img).resize((max(1,w//2),max(1,h//2)),Image.Resampling.LANCZOS)
for family,asset in MODELS.items():
    if len(sys.argv)>1 and family not in sys.argv[1:]: continue
    parts=list(load(ROOT/(asset+'.glb')))
    for mode in ('plan','profile'):
        render(parts,mode).save(ROOT/(family+'_'+mode+'.png'),optimize=True)
