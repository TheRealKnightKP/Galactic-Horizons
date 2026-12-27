# eld.py [names] : what the Eldritch did to other people's ships. Takes a model (foe3d, c3d), turns its paint the colours of Franco's Shadow Comet and lets flesh grow over it. -> glb/<name>.glb
from bl import *
import bmesh, random, numpy as np, os
from mathutils import noise
D=bpy.data; F='/home/claude/foe3d/'; C='/home/claude/c3d/'; os.makedirs('glb',exist_ok=True)
P=lambda x,y,z=0.: Vector(((x/640-.5)*4,-(y/480-.5)*3,z))
def paint(im,seed,keep=0.):
    w,h=im.size; a=np.zeros(w*h*4,np.float32); im.pixels.foreach_get(a); a=a.reshape(h,w,4); c=a[...,:3]; L=c@np.array([.3,.55,.15]); mx=c.max(-1); mn=c.min(-1); sat=(mx-mn)/np.maximum(mx,.02)
    blue=(c[...,2]>c[...,0]*1.25)&(sat>.3); line=(L>.55)&(sat>.12); warm=(c[...,0]>c[...,2]*1.25)&(sat>.3)
    ma=np.array([.42,.05,.12]); ol=np.array([.40,.37,.06]); gr=np.array([.20,.16,.17]); rd=np.array([.95,.16,.06])
    o=np.where(blue[...,None],ma*(L[...,None]*1.7+.12),np.where(warm[...,None],ol*(L[...,None]*1.5+.10),gr*(L[...,None]*1.5+.05))); o=np.where(line[...,None],rd*(L[...,None]*.9),o)
    # his green lines
    import cv2; g=np.zeros((h,w),np.uint8); r=random.Random(seed)
    for _ in range(26):
        x,y=r.random()*w,r.random()*h; t=r.random()*6.3; p=[(x,y)]; cu=r.uniform(-.25,.25)
        for i in range(r.randint(8,26)): t+=cu+r.uniform(-.25,.25); x+=math.cos(t)*w*.012; y+=math.sin(t)*w*.012; p.append((x,y))
        cv2.polylines(g,[np.array(p,np.int32)],False,255,max(1,int(w*.0028)),cv2.LINE_AA)
    m=(g/255.)[...,None]; o=o*(1-m)+np.array([.34,.95,.14])*m; a[...,:3]=np.clip(o*(1-keep)+c*keep,0,1); im.pixels.foreach_set(a.ravel()); im.update()
def vmat(n,rough,emi=0):
    k=D.materials.get(n)
    if k: return k
    k=D.materials.new(n); k.use_nodes=True; t=k.node_tree; b=t.nodes['Principled BSDF']; v=t.nodes.new('ShaderNodeVertexColor'); v.layer_name='Col'; t.links.new(v.outputs['Color'],b.inputs['Base Color']); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=0; return k
def colour(o,f):
    me=o.data; a=me.color_attributes.new('Col','FLOAT_COLOR','POINT')
    for v in me.vertices: a.data[v.index].color=(*f(v.co,v.normal),1)
mix=lambda a,b,t: tuple(x+(y-x)*max(0,min(1,t)) for x,y in zip(a,b)); sm=lambda a,b,v: (lambda t:t*t*(3-2*t))(max(0,min(1,(v-a)/(b-a))))
GREEN,EDGE,DARK=(.055,.30,.012),(.13,.17,.62),(.008,.030,.012)
def add(o): bpy.context.scene.collection.objects.link(o) if o.name not in bpy.context.scene.collection.objects else None; return o
def flesh(balls,seed,res=.030,name='Flesh'):
    mb=D.metaballs.new('m'); mb.resolution=mb.render_resolution=res; mb.threshold=.35; ob=D.objects.new('m',mb); add(ob); r=random.Random(seed)
    for x,y,z,R in balls: e=mb.elements.new(); e.co=P(x,y,z); e.radius=R*1.65; e.stiffness=1.6
    bpy.context.view_layer.update(); me=D.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); D.objects.remove(ob); o=D.objects.new(name,me); add(o); me.materials.clear(); me.materials.append(vmat('flesh',.27)); s=Vector((seed*3.1,seed*1.7,0))
    me.calc_smooth_groups if 0 else None
    N=[v.normal.copy() for v in me.vertices]
    for v,n in zip(me.vertices,N): a=noise.noise(v.co*9+s); b=noise.noise(v.co*24+s); r_=abs(noise.noise(v.co*13+s)); v.co+=n*(a*.040+abs(b)*.022-.010-sm(.10,.0,r_)*.030)
    me.update(); [setattr(p,'use_smooth',True) for p in me.polygons]
    def f(c,n):
        a=noise.noise(c*11+s)*.5+.5; b=noise.noise(c*27+s)*.5+.5; k=mix(EDGE,GREEN,sm(.36,.50,a*.6+b*.4+max(n.z,0)*.10)); k=mix(k,(.30,.72,.05),sm(.62,.76,b)*.7); k=mix(k,DARK,sm(.50,.66,1-a)*.85); q=abs(noise.noise(c*17+s)); k=mix(k,(.20,.02,.05),sm(.07,.0,q)*.8); return mix(k,(.10,.13,.55),sm(.45,.0,n.z)*.75)
    colour(o,f); return o
def eye(x,y,z,R,look=(-.5,.1,.85),name='Eye'):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=30,radius=R,location=(0,0,0)); o=bpy.context.object; o.name=name; me=o.data; L=Vector(look).normalized(); me.materials.append(vmat('eye',.10)); [setattr(p,'use_smooth',True) for p in me.polygons]
    def f(c,n):
        u=c.normalized(); d=math.acos(max(-1,min(1,u.dot(L)))); 
        if d<.20: return (.004,.002,.002)
        if d<.50: return mix((.95,.30,.02),(.45,.01,.01),(d-.2)/.3)
        if d<.56: return (.02,.0,.0)
        v=noise.noise(u*7); return mix((.85,.72,.55),(.70,.03,.02),sm(.12,.02,abs(v))*(.4+.5*min(1,d)))
    colour(o,f); o.location=P(x,y,z); 
    # the lid around it
    bpy.ops.mesh.primitive_torus_add(major_radius=R*.96,minor_radius=R*.34,major_segments=28,minor_segments=10,location=o.location+L*R*.18); t=bpy.context.object; t.name=name+'lid'; t.rotation_euler=L.to_track_quat('Z','Y').to_euler(); t.data.materials.append(vmat('flesh',.27)); [setattr(p,'use_smooth',True) for p in t.data.polygons]; colour(t,lambda c,n: mix(GREEN,(.16,.50,.03),noise.noise(c*20)*.5+.5)); return o
def tent(pts,r,name='Tentacle',col=((.05,.24,.16),(.22,.56,.40))):
    c=D.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=1; c.bevel_resolution=3; sp=c.splines.new('NURBS'); sp.points.add(len(pts)-1); sp.use_endpoint_u=True; sp.order_u=3; sp.resolution_u=6
    for i,(p,q) in enumerate(zip(sp.points,pts)): p.co=(*P(*q),1); p.radius=r*(1-i/(len(pts)-1))**.7+.006
    ob=D.objects.new('t',c); add(ob); me=D.meshes.new_from_object(ob); D.objects.remove(ob); o=D.objects.new(name,me); add(o); me.materials.clear(); me.materials.append(vmat('tent',.30)); [setattr(p,'use_smooth',True) for p in me.polygons]; colour(o,lambda c,n: mix(col[0],col[1],sm(-.2,.9,n.z)*(.6+.4*math.sin(c.x*60+c.y*50)))); return o
def spike(x,y,z,L,a,up=.6,r=.03):
    bpy.ops.mesh.primitive_cone_add(vertices=8,radius1=r,radius2=.002,depth=L,location=(0,0,L/2)); o=bpy.context.object; bpy.ops.object.transform_apply(location=True); o.name='Tooth'; o.data.materials.append(vmat('tooth',.35)); d=Vector((math.cos(a),math.sin(a),up)); o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); o.location=P(x,y,z); colour(o,lambda c,n: mix((.45,.40,.10),(.92,.88,.62),c.z/L)); return o
def arms(cx,cy,z,R,n,a0,a1,L,r,seed):
    q=random.Random(seed)
    for i in range(n):
        a=a0+(a1-a0)*(i+.5)/n+q.uniform(-.12,.12); l=L*q.uniform(.75,1.25); b=q.uniform(-.9,.9); pts=[]
        for j in range(7): t=j/6; an=a+b*t*t+.35*math.sin(t*5+i); pts.append((cx+math.cos(a)*R+math.cos(an)*l*t,cy+math.sin(a)*R+math.sin(an)*l*t,z*(1-t*.6)))
        tent(pts,r*q.uniform(.8,1.2))
def ship(glb,seed,drop=(),keep=0.):
    reset(); bpy.ops.import_scene.gltf(filepath=glb); done=set()
    for o in list(D.objects):
        if any(o.name.startswith(d) for d in drop): D.objects.remove(o,do_unlink=True)
    for m in D.materials:
        if not m.node_tree: continue
        for n in m.node_tree.nodes:
            if n.type=='TEX_IMAGE' and n.image and n.image.name not in done: done.add(n.image.name); 
            if n.type=='BSDF_PRINCIPLED':
                e=n.inputs['Emission Color']
                if e.is_linked and e.links[0].from_node.type=='TEX_IMAGE': e.links[0].from_node.image and glowimg.add(e.links[0].from_node.image.name)
    for n in done:
        im=D.images[n]; paint(im,seed+len(n),keep)
glowimg=set()
def save(n): bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=f'glb/{n}.glb',export_format='GLB',export_vertex_color='ACTIVE' if 0 else 'MATERIAL',export_apply=False); print('saved',n,os.path.getsize(f'glb/{n}.glb')//1024,'KB')
S={}
def husk(): ship(F+'Falcon.glb',3); flesh([(360,150,.10,.30),(300,120,.12,.22),(430,130,.08,.26),(400,190,.10,.22),(480,170,.05,.18)],3); eye(318,118,.30,.14,(-.7,.3,.7)); arms(420,120,.08,20,5,-2.6,-.6,95,.036,5); [spike(380+i*26,92+i*3,.10,.16,1.5+i*.12) for i in range(4)]
def weeper(): ship(F+'Rouge.glb',5); flesh([(250,330,.10,.34),(190,340,.12,.24),(320,350,.08,.30),(370,300,.10,.24),(300,400,.04,.20)],7); [eye(x,y,z,r,l) for x,y,z,r,l in ((205,330,.30,.13,(-.6,-.1,.8)),(262,310,.36,.09,(-.2,.5,.9)),(290,360,.32,.10,(.1,-.6,.8)))]; arms(280,370,.05,26,7,.3,2.8,105,.036,8)
def grasper(): ship(F+'Corsair.glb',7); flesh([(170,240,.12,.36),(110,240,.10,.28),(230,190,.10,.26),(230,290,.10,.26),(300,240,.10,.24)],11); eye(140,240,.36,.17,(-.5,0,.86)); arms(120,240,.10,34,8,1.9,4.4,150,.052,12); [spike(80+abs(i)*8,240+i*17,.10,.17,3.14-i*.35,.35) for i in range(-3,4)]
def choir(): ship(F+'Bulwark.glb',9); flesh([(300,240,.16,.46),(220,200,.14,.30),(220,280,.14,.30),(390,240,.12,.34),(330,160,.10,.24),(330,320,.10,.24)],13)
def mouths(L):
    for x,y,z,R in L:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,radius=R,location=P(x,y,z)); o=bpy.context.object; o.name='Throat'; o.scale.z=.35; o.data.materials.append(vmat('throat',.5)); colour(o,lambda c,n: (.012,.0,.004))
        bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=R*.26,major_segments=30,minor_segments=10,location=P(x,y,z)+Vector((0,0,R*.12))); t=bpy.context.object; t.data.materials.append(vmat('flesh',.27)); [setattr(p,'use_smooth',True) for p in t.data.polygons]; colour(t,lambda c,n: mix((.40,.03,.06),(.62,.12,.16),noise.noise(c*20)*.5+.5))
        for i in range(12): a=i/12*6.283; s=spike(x,y,z,R*.75,a+3.1416,.30,R*.13); s.location=P(x,y,z)+Vector((math.cos(a)*R*.95,math.sin(a)*R*.95,R*.22))
def choir2(): choir(); mouths([(300,240,.44,.24),(222,200,.33,.12),(222,280,.33,.12),(392,240,.35,.13)]); [eye(x,y,.30,.08,(.0,.0,1)) for x,y in ((330,158),(330,322))]; arms(300,240,.05,95,10,.4,5.9,90,.040,14)
def carrier(): ship(F+'Prometheus.glb',11); flesh([(420,150,.10,.34),(500,130,.08,.30),(350,190,.12,.24),(560,170,.05,.22),(440,330,.10,.26),(520,350,.06,.24)],17); [eye(x,y,z,r,l) for x,y,z,r,l in ((405,140,.36,.13,(-.4,.3,.86)),(470,120,.32,.09,(0,.6,.8)),(440,330,.32,.11,(-.2,-.5,.84)))]; mouths([(520,150,.28,.11)]); arms(470,130,.05,50,8,-2.7,-.4,120,.034,18); arms(490,350,.05,40,6,.5,2.6,110,.032,19)
def shadow(): ship(C+'Badger.glb',13,keep=.0); flesh([(160,316,.12,.36),(105,322,.12,.28),(215,322,.12,.32),(262,314,.10,.26),(70,300,.12,.20),(150,350,.08,.22)],19); eye(66,300,.27,.17,(-.62,.1,.78)); [tent([(180+i*16,356,.08),(172+i*12,384,.06),(190+i*9-18*i,408,.05),(150+i*4-10*i,440,.03),(120+i*16-8,462,.0)],.045) for i in range(3)]; tent([(300,300,.2),(380,280,.26),(450,300,.2),(540,250,.2)],.022,col=((.05,.5,.02),(.35,.95,.12))); tent([(280,310,.2),(330,240,.34),(420,190,.24),(500,150,.12)],.018,col=((.05,.5,.02),(.35,.95,.12)))
def leech():
    reset(); flesh([(150,240,.08,.40),(230,240,.12,.44),(310,240,.10,.38),(385,240,.07,.29),(450,240,.05,.20),(120,205,.05,.20),(120,275,.05,.20)],23,.036); mouths([(92,240,.16,.34)]); [eye(x,y,.40,R,l) for x,y,R,l in ((190,190,.12,(-.4,.5,.8)),(200,290,.15,(-.4,-.5,.8)),(262,215,.08,(0,.3,.9)))]; arms(455,240,.05,14,5,-.7,.7,170,.075,24); [arms(220+i*55,240,.05,52-i*8,2,s*1.2,s*1.9,95,.045,30+i) for i in range(3) for s in(-1,1)]; [spike(180+i*50,240,.44-.05*i,.26-.03*i,.2,.9,.06) for i in range(5)]
def nest(open_=0):
    reset(); n=10; ring=[i/n*6.283 for i in range(n)]; B=[(320+math.cos(a)*128,240+math.sin(a)*128,.10+.06*math.sin(a*3+1),.33+.05*math.sin(a*5)) for a in ring]+[(320+math.cos(a)*70,240+math.sin(a)*70,-.05,.30) for a in ring[::2]]+[(320+math.cos(a+.3)*185,240+math.sin(a+.3)*185,-.08,.16+.05*math.sin(a*4)) for a in ring]
    flesh(B,29,.042); r=.46 if open_ else .30; mouths([(320,240,.16,r)]); arms(320,240,.0,175,13,0,6.283,70,.075,31); [eye(320+math.cos(a)*128,240+math.sin(a)*128,.40,.11+.03*(i%3),(math.cos(a)*.3,-math.sin(a)*.3,.9)) for i,a in enumerate([.4,1.7,2.6,3.9,5.1])]; [spike(320+math.cos(a)*92,240+math.sin(a)*92,.30,.42,-a+3.1416*(0 if open_ else 1),1.0,.055) for a in [i/12*6.283+.2 for i in range(12)]]
    if open_:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=20,radius=.27,location=P(320,240,.24)); o=bpy.context.object; o.name='Heart'; o.data.materials.append(vmat('heart',.2)); [setattr(p,'use_smooth',True) for p in o.data.polygons]; colour(o,lambda c,n: mix((1.,.30,.05),(.75,.95,.15),noise.noise(c*9)*.5+.5))
def knot():
    reset(); flesh([(320+math.cos(a)*105,240+math.sin(a)*105,.02+.05*math.sin(a*3),.40+.06*math.sin(a*5+1)) for a in [i/9*6.283 for i in range(9)]],41,.04); eye(320,240,.22,.62,(-.10,.10,.98)); [spike(320+math.cos(a)*165,240+math.sin(a)*165,.16,.36,-a,.7,.055) for a in [i/9*6.283+.35 for i in range(9)]]; arms(320,240,.0,150,8,0,6.283,70,.07,43)
def rootp(open_):
    reset(); n=16; R=[i/n*6.283 for i in range(n)]
    B=[(320+math.cos(a)*165,240+math.sin(a)*165,.02+.06*math.sin(a*3),.36+.06*math.sin(a*5+1)) for a in R]+[(320+math.cos(a+.2)*215,240+math.sin(a+.2)*200,-.10,.24+.06*math.sin(a*4)) for a in R]
    if not open_: B+=[(320+x,240+y,.36-abs(y)*.0011-abs(x)*.0011,.34) for x in (-95,-32,32,95) for y in (-72,72)]+[(320+x,240+y,.22,.26) for x in (-130,130) for y in (-34,34)]
    flesh(B,53 if open_ else 57,.05)
    if open_: eye(320,240,.10,.86,(-.06,.06,.99))
    else: mouths([(320,240,.30,.02)]); [spike(320+x,240+s*16,.62,.30,s*1.57+3.14159,.35,.045) for x in range(-120,121,30) for s in (-1,1)]
    [eye(320+math.cos(a)*172,240+math.sin(a)*172,.36,.12+.04*(i%3),(math.cos(a)*.3,-math.sin(a)*.3,.9)) for i,a in enumerate([.3,1.1,2.2,2.9,3.8,4.9,5.7])]; arms(320,240,.0,200,22,0,6.283,95,.10,59); [spike(320+math.cos(a)*140,240+math.sin(a)*140,.34,.40,-a+(0 if open_ else 3.14159),.9,.06) for a in [i/18*6.283 for i in range(18)]]
    for o in bpy.context.scene.objects: o.scale*=.86; o.location*=.86
A=dict(Husk=husk,Weeper=weeper,Grasper=grasper,Choir=choir2,Carrier=carrier,Shadow=shadow,Leech=leech,Nest=nest,NestOpen=lambda:nest(1),Knot=knot,Root=lambda:rootp(0),RootOpen=lambda:rootp(1))
if __name__=='__main__':
    for n in sys.argv[1:] or A: glowimg.clear(); A[n](); save(n)
