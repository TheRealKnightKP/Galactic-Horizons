# nova.py : the prototype SuperNova. Franco's Supernova (foes.py) made long, its nose split in two, and the Comet's gun between them, a lot bigger.  -> nova.blend. Nose at -X, up +Z
from bl import *
import bmesh, random
reset(); random.seed(4); D=bpy.data; col=bpy.context.scene.collection
def load(f): old=set(D.objects); bpy.ops.import_scene.gltf(filepath=f); return {o.name.split('.')[0]:o for o in D.objects if o not in old and o.type=='MESH'}
def flat(o):
    m=o.matrix_world.copy(); o.parent=None; o.data.transform(m); o.matrix_world=mathutils.Matrix()
nv=load('/home/claude/foe3d/Supernova.glb'); [flat(o) for o in nv.values()]
def fx(x):      # where it gets longer
    if x<-.5: return -.5+(x+.5)*1.42
    if x<.62: return -.5+(x+.5)*1.95
    return -.5+1.12*1.95+(x-.62)*1.28
def bm(o,f):
    b=bmesh.new(); b.from_mesh(o.data); f(b); b.to_mesh(o.data); b.free(); o.data.update()
def cut(b,co,no,inner=False,outer=False,cap=True):
    r=bmesh.ops.bisect_plane(b,geom=b.verts[:]+b.edges[:]+b.faces[:],plane_co=co,plane_no=no,clear_inner=inner,clear_outer=outer)
    e=[g for g in r['geom_cut'] if isinstance(g,bmesh.types.BMEdge)]
    if cap and (inner or outer):
        try: bmesh.ops.holes_fill(b,edges=[q for q in b.edges if q.is_boundary],sides=0)
        except Exception as x: print(x)
def dup(o,n): q=o.copy(); q.data=o.data.copy(); q.name=n; col.objects.link(q); return q
M={}
def mat(n,c,r=.4,m=.4,e=None,es=0):
    k=D.materials.new(n); k.use_nodes=True; b=k.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r; b.inputs['Metallic'].default_value=m
    if e: b.inputs['Emission Color'].default_value=(*e,1); b.inputs['Emission Strength'].default_value=es
    M[n]=k; return k
mat('blue',(.045,.052,.42)); mat('deck',(.045,.047,.055)); mat('black',(.012,.013,.018)); mat('steel',(.42,.45,.52)); mat('red',(.42,.018,.014)); mat('brass',(.55,.30,.06)); mat('line',(.18,.60,1.),e=(.2,.65,1.),es=1); mat('purple',(.36,.02,.85),e=(.5,.1,1.),es=1); mat('dark',(.028,.030,.040))
body=nv['Body']; X0=-.42; Y0=.165      # the slot for the gun: from the nose to X0, Y0 to each side
parts={}
def piece(n,f,src=body):
    q=dup(src,n); bm(q,f); parts[n]=[q]; return q
def prong(s):
    def f(b): cut(b,(X0,0,0),(1,0,0),outer=True); cut(b,(0,s*Y0,0),(0,s,0),inner=True)
    return f
def side(s,a,bx):
    def f(b): cut(b,(a,0,0),(1,0,0),inner=True); cut(b,(bx,0,0),(1,0,0),outer=True); cut(b,(0,s*.40,0),(0,s,0),inner=True)
    return f
piece('prongL',prong(1)); piece('prongR',prong(-1)); piece('sideL',side(1,X0,9)); piece('sideR',side(-1,X0,9))
def core(b): cut(b,(X0,0,0),(1,0,0),inner=True); cut(b,(0,.40,0),(0,1,0),outer=True); cut(b,(0,-.40,0),(0,1,0),inner=True)
piece('core',core)
def half(s):
    def f(b): cut(b,(0,0,0),(0,s,0),inner=True,cap=False)
    return f
def islands(o,name,test):      # take the loose pieces of a mesh that pass the test
    q=dup(o,name)
    def f(b):
        seen=set(); kill=[]
        for v in b.verts:
            if v in seen: continue
            st=[v]; isl=[]; seen.add(v)
            while st:
                u=st.pop(); isl.append(u)
                for e in u.link_edges:
                    w=e.other_vert(u)
                    if w not in seen: seen.add(w); st.append(w)
            c=sum((u.co for u in isl),Vector())/len(isl)
            if not test(c): kill+=isl
        bmesh.ops.delete(b,geom=kill,context='VERTS')
    bm(q,f); return q
bm(nv['Pods'],lambda b: bmesh.ops.remove_doubles(b,verts=b.verts[:],dist=.0005))
for s,k in ((1,'L'),(-1,'R')):
    parts['pod1'+k]=[islands(nv['Pods'],'pod1'+k,lambda c,s=s: c.y*s>0 and c.x<.35)]
    parts['pod2'+k]=[islands(nv['Pods'],'pod2'+k,lambda c,s=s: c.y*s>0 and c.x>=.35 and abs(c.y)>.66)]
    parts['pod3'+k]=[islands(nv['Pods'],'pod3'+k,lambda c,s=s: c.y*s>0 and c.x>=.35 and abs(c.y)<=.66)]
    q=dup(nv['Wings'],'wing'+k); bm(q,half(s)); parts['wing'+k]=[q]
    q=dup(nv['Guns'],'guns'+k); bm(q,half(s)); parts['prong'+k].append(q)
    q=dup(nv['Intakes'],'intk'+k); bm(q,half(s)); parts['side'+k].append(q)
for n in ('Body','Pods','Wings','Guns','Intakes','Glass','Discs'): D.objects.remove(nv[n])
for l in parts.values():
    for o in l:
        for v in o.data.vertices: v.co.x=fx(v.co.x); v.co.z*=1.9 if o.name[:4] in('core','side','pron') else 1.6
X1=fx(X0)
def box(n,x,y,z,sx,sy,sz,m,rot=0,bev=.012):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z)); o=bpy.context.object; o.scale=(sx,sy,sz); o.rotation_euler=(0,0,rot); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=min(bev,sx*.3,sy*.3,sz*.3); b.segments=1; bpy.ops.object.modifier_apply(modifier='b')
    o.data.materials.append(M[m]); parts.setdefault(n,[]).append(o); return o
def cyl(n,x,y,z,r,l,m,ax='x',v=20,r2=None):
    bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r,radius2=r if r2 is None else r2,depth=l,location=(x,y,z),rotation=(0,-math.pi/2,0) if ax=='x' else (0,0,0)); o=bpy.context.object; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); o.data.materials.append(M[m]); parts.setdefault(n,[]).append(o); return o
def tube(n,pts,r,m,v=8):
    c=D.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=2; c.use_fill_caps=True; sp=c.splines.new('NURBS'); sp.points.add(len(pts)-1); sp.use_endpoint_u=True; sp.order_u=3; sp.resolution_u=4
    for p,q in zip(sp.points,pts): p.co=(*q,1)
    o=D.objects.new('t',c); col.objects.link(o); me=D.meshes.new_from_object(o); o2=D.objects.new('t',me); col.objects.link(o2); D.objects.remove(o); me.materials.append(M[m]); parts.setdefault(n,[]).append(o2)
# ── the gun ── a breech in the hull, a long sleeve, a red collar, six barrels round a middle
gz=.10; gx=X1+.1
cyl('core',gx-.02,0,gz,.21,.34,'dark',v=12); cyl('gun',gx-.95,0,gz,.150,1.6,'dark',v=16)
for i in range(7): cyl('gun',gx-.30-i*.21,0,gz,.158,.035,'line' if i%2 else 'steel',v=16)
cyl('gun',gx-1.80,0,gz,.185,.20,'red',v=16); [box('gun',gx-1.80,math.cos(a)*.165,gz+math.sin(a)*.165,.12,.05,.05,'black') for a in [i*math.pi/3 for i in range(6)]]
cyl('gun',gx-2.02,0,gz,.13,.26,'steel',v=16)
for i in range(6):
    a=i*math.pi/3+.26; y,z=math.cos(a)*.092,math.sin(a)*.092; cyl('gun',gx-2.55,y,gz+z,.036,1.0,'steel',v=10); cyl('gun',gx-3.03,y,gz+z,.046,.09,'red',v=10); cyl('gun',gx-3.08,y,gz+z,.026,.02,'line',v=10)
cyl('gun',gx-2.4,0,gz,.050,.8,'black',v=10)
for x in(-2.28,-2.66): cyl('gun',gx+x,0,gz,.142,.06,'brass',v=18)
for s in(1,-1):
    k='L' if s>0 else 'R'
    box('core',gx-.55,s*.19,gz-.02,1.0,.04,.16,'black'); [box('core',gx-.95+i*.20,s*.172,gz,.05,.03,.24,'brass') for i in range(5)]
    tube('core',[(gx+.05,s*.12,gz+.18),(gx-.25,s*.17,gz+.26),(gx-.6,s*.15,gz+.17),(gx-.8,s*.13,gz+.1)],.020,'brass'); tube('core',[(gx+.1,s*.06,gz+.20),(gx-.3,s*.08,gz+.25),(gx-.7,s*.07,gz+.17)],.016,'line')
# ── on the deck ── turrets, hatches for the missiles, a tower, the hangar
def turret(n,x,y,z,k):
    cyl(n,x,y,z,.085*k,.05*k,'dark','z',12); box(n,x,y,z+.055*k,.13*k,.11*k,.07*k,'blue'); [cyl(n,x-.13*k,y+e*.028*k,z+.06*k,.012*k,.18*k,'steel',v=8) for e in(-1,1)]; box(n,x+.02*k,y,z+.095*k,.05*k,.04*k,.012*k,'line',bev=0)
top=lambda x: .43 if x<1.2 else .40
for x in(.35,1.02): [turret('core',x,s*.17,.44,1.35) for s in(-1,1)]
for s,k in((1,'L'),(-1,'R')):
    turret('side'+k,-.05,s*.53,.42,1.15); turret('side'+k,1.65,s*.50,.36,1.15)
    for i in range(5):
        for j in range(2): box('side'+k,.24+i*.155,s*(.47+j*.105),.445,.12,.085,.03,'dark'); box('side'+k,.24+i*.155,s*(.47+j*.105),.463,.05,.035,.01,'red',bev=0)
    [box('core',.1+i*.26,s*.33,.455,.18,.03,.02,'line' if i%3==0 else 'steel',bev=.004) for i in range(8)]
box('core',.68,0,.50,.42,.16,.14,'blue'); box('core',.62,0,.60,.24,.11,.09,'dark'); box('core',.50,0,.60,.02,.085,.035,'line',bev=0); box('core',.70,0,.67,.10,.03,.05,'steel'); cyl('core',.72,0,.76,.006,.18,'steel','z',6)
box('core',1.38,0,.425,.52,.30,.05,'black',bev=.006); box('core',1.38,0,.445,.48,.018,.02,'line',bev=0); [box('core',1.38+e*.27,0,.45,.03,.34,.06,'brass') for e in(-1,1)]
for i in range(26):
    x=random.uniform(-.2,1.9); y=random.choice((-1,1))*random.uniform(.05,.30)
    if abs(x-.68)<.3 or abs(x-1.38)<.32: continue
    box('core',x,y,.445,random.uniform(.03,.12),random.uniform(.02,.07),random.uniform(.03,.07),random.choice(('deck','dark','steel')),bev=.004)
# ── the drive ── two big engines and the crystal
xe=max(v.co.x for o in parts['core'] for v in o.data.vertices)
for s in(1,-1): cyl('tail',xe-.36,s*.20,.12,.15,.42,'dark',v=16,r2=.12); cyl('tail',xe-.12,s*.20,.12,.135,.08,'steel',v=16); cyl('tail',xe-.075,s*.20,.12,.10,.02,'line',v=16); tube('tail',[(xe-.8,s*.1,.40),(xe-.62,s*.22,.46),(xe-.45,s*.16,.40),(xe-.3,s*.22,.28)],.026,'brass')
def tail(b): cut(b,(xe-.62,0,0),(1,0,0),inner=True)
def notail(b): cut(b,(xe-.62,0,0),(1,0,0),outer=True)
q=dup(parts['core'][0],'tailb'); bm(q,tail); parts['tail'].insert(0,q); bm(parts['core'][0],notail)
# struts between the hull and the pods
def mid(l): P=[v.co for o in l for v in o.data.vertices]; return Vector((sum(p.x for p in P)/len(P),sum(p.y for p in P)/len(P),sum(p.z for p in P)/len(P)))
for s,k in((1,'L'),(-1,'R')):
    a=mid(parts['pod1'+k]); [box('pod1'+k,a.x+e,s*.74,.12,.09,.46,.06,'dark') for e in(-.25,.2)]; a=mid(parts['pod2'+k]); box('pod2'+k,a.x-.2,s*.72,.09,.09,.34,.05,'dark'); a=mid(parts['pod3'+k]); box('pod3'+k,a.x-.2,s*.46,.09,.10,.24,.06,'dark')
for n,l in parts.items():
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in l]; bpy.context.view_layer.objects.active=l[0]
    if len(l)>1: bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active; o.name=n; b=[v.co for v in o.data.vertices]; print(n,len(o.data.polygons),[round(min(p[i] for p in b),2) for i in range(3)],[round(max(p[i] for p in b),2) for i in range(3)])
for o in list(D.objects):
    if o.name not in parts: D.objects.remove(o)
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/act3/nova.blend')
sun((.6,.5,0),4); sun((-.8,-.3,0),1.5,(.6,.7,1)); cam((-.4,0,10),(-.4,0,0),7.6); out('/tmp/t0.png',1500,760,12); cam((-7.,-5.2,4.2),(-.5,0,0),lens=62); out('/tmp/t1.png',1500,900,12)
