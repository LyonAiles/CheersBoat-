"""Original Nautic fleet (Blender 4.x).
Run: blender -b -t 4 --python tools/ais/generate-fleet.py
Creates full and simplified local GLBs, Y up / +Z bow, waterline at origin.
"""
import bpy, bmesh, math, sys, os
from mathutils import Vector
from pathlib import Path
from math import sin,cos,pi
OUT=Path(__file__).resolve().parents[2]/'app/src/main/assets/models'
OUT.mkdir(exist_ok=True)
def reset():
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def mat(name,c):
    m=bpy.data.materials.get(name)
    if m:return m
    m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=.55
    return m
hull=mat('Coque | bleu pétrole',(.025,.11,.17))
greyhull=mat('Coque | gris',(.22,.27,.29))
red=mat('Carène',(.25,.055,.04));white=mat('Ivoire',(.82,.83,.77));glass=mat('Verre fumé',(.018,.075,.105))
dark=mat('Ardoise',(.06,.11,.13));deck=mat('Pont',(.25,.32,.31));teak=mat('Pont clair',(.45,.32,.17))
steel=mat('Acier',(.45,.50,.52));yellow=mat('Sécurité',(.85,.35,.035));navy=mat('Toit bleu',(.035,.12,.19));sail=mat('Voile',(.86,.85,.77));sail2=mat('Voile claire',(.73,.79,.78));net=mat('Filets',(.09,.24,.14))
def add(o,m):
    o.data.materials.append(m);return o
def mesh(name,verts,faces,m,closed=True,face_mats=None,materials=None):
    data=bpy.data.meshes.new(name);data.from_pydata(verts,[],faces);data.update()
    o=bpy.data.objects.new(name,data);bpy.context.scene.collection.objects.link(o)
    if materials:
        for x in materials:data.materials.append(x)
        for f,i in zip(data.polygons,face_mats):f.material_index=i
    else:add(o,m)
    if closed:
        bm=bmesh.new();bm.from_mesh(data);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(data);bm.free()
    return o
def box(name,loc,dimensions,m,bevel=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.dimensions=dimensions
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);add(o,m)
    if bevel:
        b=o.modifiers.new('Arêtes','BEVEL');b.width=bevel;b.segments=1
        bpy.ops.object.modifier_apply(modifier=b.name)
    return o
def rod(name,p1,p2,r,m,n=6):
    v=Vector(p2)-Vector(p1)
    if v.length<1e-6:return
    bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=v.length,location=(Vector(p1)+Vector(p2))/2)
    o=bpy.context.object;o.name=name;o.rotation_euler=v.to_track_quat('Z','Y').to_euler();add(o,m)
    return o
def sections(name,L,B,F,D,profile,m=hull,deckmat=deck):
    # y normalized from bow -0.5 to stern +0.5, width fraction, bow rise.
    vs=[];fs=[];ms=[]
    for y,w,r in profile:
        x=B*w/2;z=F+r*F
        vs += [(-x*.98,L*y,z),(-x,L*y,0),(-x*.79,L*y,-D*.62),(-x*.42,L*y,-D),(x*.42,L*y,-D),(x*.79,L*y,-D*.62),(x,L*y,0),(x*.98,L*y,z)]
    for i in range(len(profile)-1):
        for j in range(8):
            k=(j+1)%8;fs.append((i*8+j,(i+1)*8+j,(i+1)*8+k,i*8+k));ms.append([0,1,1,1,1,1,0,2][j])
    fs.extend([tuple(range(7,-1,-1)),tuple(range((len(profile)-1)*8,len(profile)*8))]);ms.extend([0,0])
    return mesh(name,vs,fs,None,True,ms,[m,red,deckmat])
def cabin(name,x,y,z,w,l,h,m=white,taper=.92):
    # z is base, front narrows towards upper edge.
    vs=[(x+sx*w/2,y+sy*l/2,z) for sy in (-1,1) for sx in (-1,1)]
    vs +=[(x+sx*w*taper/2,y+sy*l*taper/2,z+h) for sy in (-1,1) for sx in (-1,1)]
    return mesh(name,vs,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],m)
def rail(points,z,detail=True):
    if not detail:return
    for x,y in points:rod('Chandelier',(x,y,z),(x,y,z+.7),.027,steel)
    for (x,y),(xx,yy) in zip(points,points[1:]):
        rod('Lisse',(x,y,z+.7),(xx,yy,z+.7),.024,steel)
def sidewindows(w,y,l,z,h,detail=True,count=5):
    for x in [-w/2,w/2]:
        if detail:
            for i in range(count):
                yy=y-l/2+(i+.5)*l/count;box('Fenêtre',(x,yy,z),(.028,l/count*.77,h),glass,0)
        else:box('Bande vitrée',(x,y,z),(.028,l*.92,h),glass)
def frontwindows(w,y,z,h,detail=True,count=3):
    if detail:
        for i in range(count):box('Pare-brise',((i-(count-1)/2)*w/count,y,z),(w/count*.86,.035,h),glass)
    else:box('Pare-brise',(0,y,z),(w*.92,.035,h),glass)
def radar(x,y,z,detail):
    rod('Mât',(x,y,z),(x,y,z+.85),.055,steel)
    box('Radar',(x,y,z+.60),(1.0,.15,.13),white)
    if detail:
        rod('Antenne',(x-.35,y,z),(x-.35,y,z+1.35),.017,steel)
def passenger(high):
    L,B,F,D=38,7.8,1.15,1.1
    sections('Coque passager',L,B,F,D,[(-.5,.35,.18),(-.47,.74,.10),(-.37,.96,0),(-.26,1,0),(.28,1,0),(.43,.88,.06),(.5,.52,.16)],hull)
    box('Salon vitré',(0,-.8,2.38),(6.1,24.5,2.5),white, .12 if high else 0)
    sidewindows(6.13,-.8,23,2.65,1.15,high,9)
    frontwindows(5.7,-13.07,2.65,1.1,high,5);frontwindows(5.7,11.47,2.65,1.1,high,5)
    box('Toit salon',(0,-.8,3.7),(6.5,25,.22),navy,.08 if high else 0)
    box('Passerelle',(0,-10.7,4.7),(4.9,5,1.8),white,.1 if high else 0)
    sidewindows(4.93,-10.7,4.3,4.95,.85,high,3)
    frontwindows(4.5,-13.22,4.95,.85,high,4)
    box('Toit passerelle',(0,-10.7,5.67),(5.2,5.35,.2),navy)
    radar(0,-10.4,5.8,high)
    box('Pont ouvert',(0,6.2,3.86),(5.8,8.4,.15),teak)
    for y in (3.4,6.2,9):
        box('Banquette',(0,y,4.08),(3.8,.42,.3),white)
    for sig in (-1,1):
        rail([(sig*x,y) for x,y in [(2.4,-17.5),(3.55,-13),(3.65,0),(3.55,13),(2.4,17.4)]],1.3,high)
        rail([(sig*2.9,y) for y in (1,5,10)],3.92,high)
        if high:
            rod('Bouée',(sig*3.1,4,2.1),(sig*3.16,4,2.1),.2,yellow,8)
    return L,B
def yacht(high):
    L,B,F,D=12.5,3.8,.73,.60
    sections('Coque vedette',L,B,F,D,[(-.5,.045,.58),(-.45,.32,.32),(-.33,.68,.13),(-.15,.94,0),(.12,1,0),(.37,.96,0),(.5,.83,-.06)],hull,teak)
    cabin('Cabine',0,-.45,F,2.9,4.8,1.25,white,.78)
    # Glazing follows the actual tapered cabin surfaces instead of sinking
    # inside the superstructure. Wide panels remain visible at chart scale.
    z0,z1=1.28,1.77
    def taper(z):return 1-.22*(z-F)/1.25
    for sig in (-1,1):
        for lo,hi in ([(-1.65,-.08),(.04,1.56)] if high else [(-1.65,1.56)]):
            mesh('Vitrage latéral',[(sig*(1.45*taper(z0)+.017),-.45+lo,z0),(sig*(1.45*taper(z0)+.017),-.45+hi,z0),(sig*(1.45*taper(z1)+.017),-.45+hi,z1),(sig*(1.45*taper(z1)+.017),-.45+lo,z1)],[(0,1,2,3)],glass,False)
    for lo,hi in ([(-.98,-.035),(.035,.98)] if high else [(-.98,.98)]):
        mesh('Pare-brise incliné',[(lo,-.45-2.4*taper(z0)-.018,z0),(hi,-.45-2.4*taper(z0)-.018,z0),(hi,-.45-2.4*taper(z1)-.018,z1),(lo,-.45-2.4*taper(z1)-.018,z1)],[(0,1,2,3)],glass,False)
    box('Toit rigide',(0,-.45,2.0),(2.4,3.9,.14),white,.08 if high else 0)
    box('Cockpit',(0,3.0,.83),(2.7,3.6,.15),teak)
    box('Banquette arrière',(0,4.75,1.13),(2.5,.46,.48),white,.08 if high else 0)
    for x in (-1.35,1.35):
        box('Banquette latérale',(x,3.15,1.12),(.42,2.05,.44),white)
        rail([(x*.3,-5.7),(x*.8,-4.7),(x,-3.0)],.97,high)
    box('Plateforme de bain',(0,5.85,.48),(2.9,.65,.14),teak)
    radar(0,.1,1.96,high)
    return L,B
def cloth(name,points,m,high):
    # Slightly curved triangular cloth; no thickness, both faces rendered.
    a,b,c=[Vector(x) for x in points];n=5 if high else 1;vs=[];faces=[];idx={}
    for i in range(n+1):
        for j in range(n+1-i):
            u=i/n;v=j/n;pos=a+(b-a)*u+(c-a)*v;pos.x+=.22*sin(pi*u)*sin(pi*v);idx[i,j]=len(vs);vs.append(tuple(pos))
    for i in range(n):
        for j in range(n-i):
            faces.append((idx[i,j],idx[i+1,j],idx[i,j+1]))
            if i+j<n-1:faces.append((idx[i+1,j],idx[i+1,j+1],idx[i,j+1]))
    return mesh(name,vs,faces,m,False)
def sailing(high):
    L,B,F,D=11.5,3.55,.62,.72
    sections('Coque voilier',L,B,F,D,[(-.5,.035,.28),(-.44,.34,.15),(-.31,.72,.05),(-.08,1,0),(.16,.96,0),(.37,.78,-.03),(.5,.60,-.04)],hull,teak)
    cabin('Rouf',0,-.35,F,2.35,3.5,.55,white,.75)
    for x in (-.97,.97):box('Vitre rouf',(x,-.3,1.02),(.035,2.4,.20),glass)
    box('Cockpit',(0,3.05,.69),(2.25,2.75,.12),dark)
    for x in (-1.05,1.05):box('Assise',(x,3.1,.89),(.36,2.3,.25),teak)
    rod('Mât',(0,-1.1,.7),(0,-1.1,12.1),.055,steel,8 if high else 6)
    rod('Bôme',(0,-1.05,2.0),(.45,3.3,2.0),.047,steel)
    cloth('Grand-voile',[(0,-1.05,11.8),(0,-1.05,2.08),(.45,3.25,2.13)],sail,high)
    cloth('Foc',[(0,-1.13,10.6),(0,-5.25,.95),(-.20,-1.3,1.65)],sail2,high)
    if high:
        for x,y in [(-1.35,0),(1.35,0),(0,-5.45),(0,5.3)]:rod('Hauban',(0,-1.1,11.9),(x,y,.77),.018,steel)
        for x in (-1,1):rail([(x*.5,-4.6),(x*1.35,-1),(x*1.45,1.6),(x*.95,4.8)],.69,high)
    return L,B
def fishing(high):
    L,B,F,D=18,5.6,.95,1.45
    sections('Coque pêche',L,B,F,D,[(-.5,.07,.45),(-.44,.44,.28),(-.31,.83,.12),(-.14,1,0),(.18,1,0),(.4,.91,0),(.5,.78,.02)],hull)
    box('Cabine pêche',(0,-2.75,1.95),(4.4,5.6,2.0),white,.1 if high else 0)
    sidewindows(4.43,-2.75,4.8,2.35,.84,high,3)
    frontwindows(4.1,-5.57,2.35,.84,high,3)
    box('Toit',(0,-2.75,3.05),(4.7,5.85,.2),navy)
    radar(0,-2.7,3.16,high)
    box('Pont de travail',(0,3.2,1.07),(4.4,6.7,.18),deck)
    for x in (-2.0,2.0):
        rod('Portique',(x,5.7,1.1),(x,5.7,3.6),.10,steel)
    rod('Traverse',(-2,5.7,3.6),(2,5.7,3.6),.10,steel)
    rod('Tambour filet',(-1.6,2.6,1.7),(1.6,2.6,1.7),.55,net,8 if high else 6)
    if high:
        for x in (-1.65,1.65):rod('Flasque filet',(x-.08,2.6,1.7),(x+.08,2.6,1.7),.69,steel,8)
        for x in (-1.4,1.4):box('Caisse pêche',(x,4.3,1.4),(1.0,1.2,.6),yellow,.06)
        for x in (-1,1):rail([(x*.8,-8),(x*2.2,-4),(x*2.55,1),(x*2.3,7.5)],1.25,high)
    return L,B
def patrol(high):
    L,B,F,D=38,7.3,1.65,1.4
    sections('Coque patrouilleur',L,B,F,D,[(-.5,.045,.46),(-.44,.35,.24),(-.32,.72,.10),(-.15,.97,0),(.12,1,0),(.38,.88,0),(.5,.68,0)],greyhull,greyhull)
    cabin('Superstructure',0,-2.6,F,5.5,13,2.5,steel,.8)
    box('Passerelle vitrée',(0,-4.5,3.97),(4.4,4.5,.72),glass,.09 if high else 0)
    box('Toit passerelle',(0,-4.5,4.5),(4.65,4.8,.22),steel)
    cabin('Mât de navigation',0,-.1,4.2,1.2,1.4,2.8,greyhull,.38)
    radar(0,-.1,7.0,high)
    box('Pont arrière',(0,9.5,1.78),(5.5,9.6,.16),deck)
    if high:
        for x in (-1,1):rail([(x*1.1,-17),(x*2.9,-11),(x*3.3,0),(x*3.0,12),(x*2.4,17)],1.85,True)
        for x in (-2.1,2.1):box('Coffre de pont',(x,10,2.1),(1.2,2,.52),steel,.05)
    return L,B
def tug(high):
    L,B,F,D=30,10,1.55,2.4
    sections('Coque remorqueur',L,B,F,D,[(-.5,.20,.22),(-.48,.53,.17),(-.44,.75,.10),(-.36,.91,.05),(-.22,.99,0),(.15,1,0),(.32,.94,0),(.42,.79,.02),(.48,.54,.04),(.5,.20,.06)],hull)
    box('Pont de travail',(0,6.1,1.68),(7.7,12.1,.20),deck)
    cabin('Bloc machine',0,-2.8,F,7.3,9.3,2.1,white,.94)
    cabin('Timonerie',0,-4.1,3.55,6.0,5.6,2.05,white,.88)
    box('Bande vitrée passerelle',(0,-4.1,4.87),(5.45,5.07,.75),glass,.20 if high else 0)
    box('Toit passerelle',(0,-4.1,5.73),(6.1,5.7,.3),navy,.13 if high else 0)
    radar(0,-4.1,5.92,high)
    for x in (-2.5,2.5):
        box('Cheminée',(x,1.2,3.2),(1.05,1.25,2.5),yellow,.10 if high else 0)
        box('Chapeau cheminée',(x,1.2,4.48),(1.12,1.3,.28),dark)
    rod('Treuil de remorquage',(-2.2,5,2.22),(2.2,5,2.22),.7,steel,10 if high else 6)
    for x in (-2.2,2.2):
        rod('Flasque treuil',(x-.12,5,2.22),(x+.12,5,2.22),.95,dark,10 if high else 6)
    # Large rubber bow bumper and side fenders are distinctive at chart scale.
    for x,y in [(-1.6,-14),(0,-14.75),(1.6,-14),(-3.9,-11.4),(3.9,-11.4)]:
        box('Défense proue',(x,y,1.13),(1.5,.78,1.4),dark,.22 if high else 0)
    for sig in (-1,1):
        for y in (-7.2,-2.5,2.2,7):
            box('Défense latérale',(sig*4.74,y,1.05),(.48,1.55,.9),dark,.13 if high else 0)
        if high:
            rail([(sig*x,y) for x,y in [(2.4,-12),(4.2,-8),(4.5,0),(4.2,9),(2.9,13)]],1.7)
            for y in (-10,12):
                rod('Bollard',(sig*2.9,y,1.65),(sig*2.9,y,2.15),.19,steel,8)
    return L,B
def service(high):
    L,B,F,D=12,4,0.9,.65
    sections('Coque service',L,B,F,D,[(-.5,.15,.65),(-.38,.75,.20),(-.18,1,0),(.32,1,0),(.5,.78,.08)],hull)
    cabin('Timonerie',0,-.8,F,2.7,3.8,1.8,white,.84)
    box('Vitrage',(0,-.8,2.15),(2.38,3.2,.60),glass,.09 if high else 0)
    box('Toit',(0,-.8,2.75),(2.85,3.95,.16),yellow)
    radar(0,-.8,2.9,high)
    for x in (-1.35,1.35):box('Défense',(x,2.8,1),(.35,2.7,.3),dark,.07 if high else 0)
    return L,B
def dredger(high):
    L,B,F,D=36,14,1.6,1.7
    sections('Coque de travail',L,B,F,D,[(-.5,.64,.12),(-.43,.95,.05),(-.3,1,0),(.34,1,0),(.48,.94,.06),(.5,.76,.1)],hull)
    cabin('Bloc arrière',0,10,F,10,9,2.2,white)
    cabin('Passerelle',0,10,3.8,7.3,5,1.9,white)
    box('Vitrage',(0,10,5.1),(6.75,4.6,.68),glass)
    radar(0,10,5.8,high)
    for x in (-4.2,4.2):
        box('Équipement de travail',(x,-6,2.5),(2.6,9,1.7),steel,.1 if high else 0)
        rod('Conduite',(x,-14,2),(x,4,2),.38,yellow,8 if high else 5)
    box('Pont central',(0,-5,1.7),(4.5,20,.18),deck)
    return L,B
def catamaran(high):
    L,B,F,D=26,10,1.3,1.3
    for x in (-3.5,3.5):
        o=sections('Demi-coque',L,3,F,D,[(-.5,.04,.65),(-.43,.48,.3),(-.28,.94,.07),(.3,1,0),(.5,.72,0)],hull)
        o.location.x=x
    box('Pont de liaison',(0,0,1.65),(8.2,21,.65),deck)
    cabin('Timonerie',0,-3.3,2,7.5,8,2.1,white,.9)
    box('Vitrage',(0,-3.3,3.48),(6.85,7.3,.7),glass)
    box('Toit',(0,-3.3,4.2),(7.7,8.2,.22),white)
    radar(0,-3,4.35,high)
    for x in (-3.4,3.4):box('Défense proue',(x,-12.1,1.35),(1.4,1.1,1.1),dark,.12 if high else 0)
    return L,B
def tanker(high):
    L,B,F,D=100,11.4,1.35,2.3
    sections('Coque citerne',L,B,F,D,[(-.5,.04,.5),(-.46,.65,.14),(-.37,.96,0),(.35,1,0),(.46,.86,.10),(.5,.42,.15)],hull)
    box('Pont citernes',(0,-8,1.50),(8.6,64,.25),deck)
    for x in (-2.8,2.8):
        rod('Collecteur',(x,-40,1.9),(x,24,1.9),.24,yellow,8 if high else 5)
    for y in (-32,-18,-4,10,24):
        for x in (-2,2):box('Trappe cuve',(x,y,1.86),(2.0,1.8,.58),steel,.1 if high else 0)
    cabin('Logement arrière',0,36,F,8.5,17,2.8,white)
    cabin('Passerelle',0,32,4.15,7,5.5,1.8,white)
    box('Vitrage',(0,32,5.36),(6.5,5,.65),glass)
    radar(0,32,6,high)
    return L,B
def pusher(high):
    L,B,F,D=18,8.2,1.1,1.4
    sections('Coque pousseur',L,B,F,D,[(-.5,.96,.08),(-.42,1,0),(.25,1,0),(.42,.91,.05),(.5,.65,.12)],hull)
    for x in (-2.9,2.9):box('Montant de poussée',(x,-8.65,2.0),(1.2,.7,2.0),dark,.1 if high else 0)
    cabin('Machine',0,3,F,6.6,6.8,2.1,white)
    box('Mât de passerelle',(0,2.6,3.8),(1.7,1.8,2.8),steel)
    cabin('Timonerie haute',0,2.6,5.2,4.8,3.9,1.9,white,.90)
    box('Vitrage',(0,2.6,6.5),(4.43,3.55,.65),glass)
    radar(0,2.6,7.2,high)
    return L,B
def cruise(high):
    L,B,F,D=110,11.4,1.25,1.5
    sections('Coque croisière',L,B,F,D,[(-.5,.32,.3),(-.46,.75,.1),(-.37,1,0),(.33,1,0),(.47,.89,.06),(.5,.64,.1)],hull)
    for z in (2.65,5.0):
        box('Pont cabines',(0,1,z),(9.7,91,2.2),white,.1 if high else 0)
        sidewindows(9.73,1,88,z+.12,1.05,high,18)
    box('Pont soleil',(0,1,6.32),(10.1,91,.26),deck)
    cabin('Passerelle',0,-43,6.45,7.5,5,1.75,white)
    box('Vitrage',(0,-43,7.6),(6.9,4.6,.6),glass)
    radar(0,-43,8.2,high)
    box('Auvent',(0,12,8.42),(8,29,.2),white)
    for x in (-3.4,3.4):box('Montants auvent',(x,12,7.45),(.18,25,.2),steel)
    return L,B
def rescue(high):
    L,B,F,D=9,3.4,.75,.5
    sections('Coque secours',L,B,F,D,[(-.5,.12,.65),(-.38,.73,.18),(-.2,.98,0),(.26,1,0),(.5,.75,.05)],hull)
    for x in (-1.35,1.35):
        rod('Boudin',(x,-2.8,.65),(x,3.7,.65),.34,yellow,10 if high else 6)
    cabin('Cabine secours',0,-.8,F,2,2.8,1.35,white,.84)
    box('Vitrage',(0,-.8,1.65),(1.7,2.4,.48),glass)
    box('Toit secours',(0,-.8,2.15),(2.05,2.9,.18),yellow)
    radar(0,-.8,2.3,high)
    return L,B
def ferry(high):
    L,B,F,D=65,13,1.1,1.5
    sections('Coque bac double proue',L,B,F,D,[(-.5,.76,.10),(-.42,1,0),(.42,1,0),(.5,.76,.10)],hull)
    box('Tablier roulant',(0,0,1.25),(10.2,57,.22),deck)
    for y in (-30,30):box('Rampe',(0,y,1.18),(9,5,.24),steel)
    for x in (-5.15,5.15):box('Bastingage',(x,0,1.7),(.2,52,.95),white)
    cabin('Timonerie latérale',4.2,0,1.5,3.8,12,2.4,white)
    box('Vitrage',(4.2,0,3.3),(3.45,11.3,.8),glass)
    radar(4.2,0,4.0,high)
    for y in (-15,15):
        for x in (-3.5,3.5):box('Marquage pont',(x,y,1.43),(.12,12,.02),yellow)
    return L,B
def cargo_low(high=False):
    L,B,F,D=85,9.5,1.15,2.2
    sections('Coque commerce',L,B,F,D,[(-.5,.025,.62),(-.475,.43,.3),(-.43,.85,.08),(-.32,1,0),(.32,1,0),(.44,.91,.15),(.5,.52,.25)],hull)
    for y in (-17.25,7.1):
        box('Hiloire',(0,y,1.65),(7.5,23.5,.95),hull)
        cabin('Panneau de cale',0,y,2.12,7.4,23.1,.46,dark,.90)
    box('Logement arrière',(0,30.7,2.55),(7.5,15,2.8),white)
    sidewindows(7.53,30.7,13,2.95,.8,False)
    box('Toit logement',(0,30.7,4.03),(7.76,15.2,.19),navy)
    box('Passerelle',(0,27.3,5.63),(6.8,5.2,1.75),white)
    sidewindows(6.83,27.3,4.6,5.81,1.02,False)
    frontwindows(6.4,24.68,5.81,1.02,False)
    box('Casquette',(0,27.3,6.6),(7.29,5.72,.22),navy)
    radar(0,27.65,6.72,False)
    return L,B
def export(name,L,B):
    bpy.ops.object.select_all(action='SELECT');bpy.context.view_layer.objects.active=next(o for o in bpy.context.selected_objects if o.type=='MESH')
    bpy.ops.object.join();o=bpy.context.object;o.name=name
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    o['longueur_m']=L;o['largeur_m']=B
    o.data.calc_loop_triangles();print('NAUTIC_MODEL',name,len(o.data.loop_triangles))
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),export_format='GLB',export_extras=True,export_yup=True,export_animations=False)
for name,fn in [('passager',passenger),('plaisance',yacht),('voilier',sailing),('peche',fishing),('militaire',patrol),('remorqueur',tug),('service',service),('drague',dredger),('catamaran',catamaran),('citerne',tanker),('pousseur',pusher),('croisiere',cruise),('secours',rescue),('bac',ferry),('cargo',cargo_low)]:
    if '--' in sys.argv and name not in sys.argv[sys.argv.index('--')+1:]:continue
    for high in ([False] if name=='cargo' else [True,False]):
        reset();L,B=fn(high);export(name+('' if high else '_lod'),L,B)
