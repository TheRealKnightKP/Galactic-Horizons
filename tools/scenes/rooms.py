# rooms.py out scale spp name... : the sets of the scenes between missions, built and lit in 3D. One unit of a scene is 1/26 m; people stand at y=0 with their feet at z=0
import bpy, math, random, sys, os, time, numpy as np, cv2
from mathutils import Vector
U=26.; PW,PH=240.,115.; D=bpy.data
def X(u): return u/U
def Z(v): return (90-v)/U       # a height on the screen (0 top, 100 bottom) at the people's distance
def reset(seed=1):
    global sc; bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; random.seed(seed); M.clear()
M={}
def mat(n,c=(.1,.12,.16),rough=.45,metal=.6,em=None,es=1.,bump=.15,scale=6.,var=.25,alpha=None):
    if n in M: return M[n]
    m=D.materials.new(n); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if em: b.inputs['Emission Color'].default_value=(*em,1); b.inputs['Emission Strength'].default_value=es
    elif var or bump:
        co=t.nodes.new('ShaderNodeTexCoord'); nz=t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=scale; nz.inputs['Detail'].default_value=6; nz.inputs['Roughness'].default_value=.65; t.links.new(co.outputs['Object'],nz.inputs['Vector']); r=t.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value=.3; r.inputs[2].default_value=.72; r.inputs[3].default_value=max(.04,rough-var*.6); r.inputs[4].default_value=min(1,rough+var*.7); t.links.new(nz.outputs[0],r.inputs[0]); t.links.new(r.outputs[0],b.inputs['Roughness'])
        mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.inputs[6].default_value=(*[v*.62 for v in c],1); mx.inputs[7].default_value=(*[min(1,v*1.18) for v in c],1); t.links.new(nz.outputs[0],mx.inputs[0]); t.links.new(mx.outputs[2],b.inputs['Base Color'])
        if bump: bp=t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.004; t.links.new(nz.outputs[0],bp.inputs['Height']); t.links.new(bp.outputs[0],b.inputs['Normal'])
    M[n]=m; return m
def add(me,m,loc=(0,0,0),rot=(0,0,0),bev=0.,seg=2):
    o=D.objects.new('o',me); o.location=loc; o.rotation_euler=rot; sc.collection.objects.link(o)
    if m: me.materials.append(m)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=seg; b.limit_method='ANGLE'
    return o
def box(x,y,z,w,d,h,m,bev=.008,rot=(0,0,0)):
    """centre x,y,z and size"""
    a,b,c=w/2,d/2,h/2; v=[(-a,-b,-c),(a,-b,-c),(a,b,-c),(-a,b,-c),(-a,-b,c),(a,-b,c),(a,b,c),(-a,b,c)]; me=D.meshes.new('b'); me.from_pydata(v,[],[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]); return add(me,m,(x,y,z),rot,min(bev,min(w,d,h)*.45) if bev else 0)
def cyl(x,y,z,r,h,m,rot=(0,0,0),n=28,r2=None,bev=0):
    r2=r if r2 is None else r2; v=[]; 
    for i in range(n): a=i/n*math.tau; v+=[(math.cos(a)*r,math.sin(a)*r,-h/2),(math.cos(a)*r2,math.sin(a)*r2,h/2)]
    f=[(2*i,2*((i+1)%n),2*((i+1)%n)+1,2*i+1) for i in range(n)]+[tuple(2*i for i in range(n))[::-1],tuple(2*i+1 for i in range(n))]; me=D.meshes.new('c'); me.from_pydata(v,[],f); o=add(me,m,(x,y,z),rot,bev)
    for p in me.polygons[:n]: p.use_smooth=True
    return o
def tube(pts,r,m,cyclic=False,smooth=True):
    c=D.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=4; s=c.splines.new('BEZIER' if smooth else 'POLY'); P=s.bezier_points if smooth else s.points; P.add(len(pts)-1)
    for i,p in enumerate(pts):
        if smooth: P[i].co=p; P[i].handle_left_type=P[i].handle_right_type='AUTO'
        else: P[i].co=(*p,1)
    s.use_cyclic_u=cyclic; o=D.objects.new('t',c); c.materials.append(m); sc.collection.objects.link(o); return o
def poly(pts,y,depth,m,bev=.01):
    """a flat shape facing the camera: pts in x,z"""
    n=len(pts); v=[(x,0,z) for x,z in pts]+[(x,depth,z) for x,z in pts]; me=D.meshes.new('p'); me.from_pydata(v,[],[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]); me.validate(); me.update(); import bmesh; b=bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b,faces=b.faces); b.to_mesh(me); b.free(); return add(me,m,(0,y,0),bev=bev)
def text(s,x,y,z,size,m,al='CENTER',rot=(math.pi/2,0,0),ex=.004):
    c=D.curves.new('x','FONT'); c.body=s; c.size=size; c.align_x=al; c.extrude=ex; o=D.objects.new('x',c); o.location=(x,y,z); o.rotation_euler=rot; c.materials.append(m); sc.collection.objects.link(o); return o
def area(loc,to,size,e,col=(1,1,1),sy=None,spread=None):
    l=D.lights.new('a','AREA'); l.energy=e; l.color=col; l.size=size
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    if spread: l.spread=math.radians(spread)
    o=D.objects.new('a',l); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; sc.collection.objects.link(o); return o
def spot(loc,to,e,col=(1,1,1),ang=45,blend=.6,r=.05):
    l=D.lights.new('s','SPOT'); l.energy=e; l.color=col; l.spot_size=math.radians(ang); l.spot_blend=blend; l.shadow_soft_size=r; o=D.objects.new('s',l); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o)
def point(loc,e,col=(1,1,1),r=.05): l=D.lights.new('p','POINT'); l.energy=e; l.color=col; l.shadow_soft_size=r; o=D.objects.new('p',l); o.location=loc; sc.collection.objects.link(o)
def world(c,s=1.): w=D.worlds.new('w'); sc.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(*c,1); b.inputs[1].default_value=s
def glowm(n,c,s): return mat(n,em=c,es=s)
def wall(x0,x1,z0,z1,y,ms,cell=.9,dep=.05,vent=.18,holes=(),lamp=None,seed=0):
    """a wall of plates of different sizes, some of them vents. holes: x0,x1,z0,z1 left open"""
    R=random.Random(seed*77+int(x0*10)+5); 
    def split(a,b,c,d):
        w,h=b-a,d-c; big=max(w,h)
        for q in holes:
            if a>=q[0]-1e-3 and b<=q[1]+1e-3 and c>=q[2]-1e-3 and d<=q[3]+1e-3: return
        cut=None
        for q in holes:
            if a<q[1]-1e-3 and b>q[0]+1e-3 and c<q[3]-1e-3 and d>q[2]+1e-3:
                for v in q[:2]:
                    if a+1e-3<v<b-1e-3: cut=('x',v); break
                if not cut:
                    for v in q[2:]:
                        if c+1e-3<v<d-1e-3: cut=('z',v); break
        if not cut and big>cell*(1+R.random()*.8): cut=('x',a+w*R.choice([.5,.34,.66])) if w>h*1.1 else ('z',c+h*R.choice([.5,.36,.62]))
        if cut:
            if cut[0]=='x': split(a,cut[1],c,d); split(cut[1],b,c,d)
            else: split(a,b,c,cut[1]); split(a,b,cut[1],d)
            return
        g=.008; k=R.random(); o=R.choice([0,0,dep*.5,dep]); m=R.choice(ms); box((a+b)/2,y+.1-o,(c+d)/2,w-g*2,.2,h-g*2,m,.012)
        if k<vent and w>.25 and h>.2:
            n=int((h-.1)/.045)
            for i in range(n): box((a+b)/2,y-.012-o,c+.07+i*.045,w-.12,.05,.016,M.get('dark') or ms[0],.003,(.5,0,0))
        elif k<vent+.22 and w>.3 and h>.3:
            for sx in(-1,1):
                for sz in(-1,1): cyl((a+b)/2+sx*(w/2-.05),y-.004-o,(c+d)/2+sz*(h/2-.05),.010,.012,M.get('steel') or ms[0],(math.pi/2,0,0),10)
        elif lamp and k>1-lamp[1]: box((a+b)/2,y-.006-o,d-.06,min(.16,w*.4),.012,.022,lamp[0],0)
    split(x0,x1,z0,z1)
def frame(hx0,hx1,hz0,hz1,y,m,t=.14,d=.35,cham=0.):
    if cham: 
        o=[(hx0-t,hz0-t),(hx1+t,hz0-t),(hx1+t,hz1-cham),(hx1-cham+t*.4,hz1+t),(hx0+cham-t*.4,hz1+t),(hx0-t,hz1-cham)]; i=[(hx0,hz0),(hx1,hz0),(hx1,hz1-cham),(hx1-cham,hz1),(hx0+cham,hz1),(hx0,hz1-cham)]
        for k in range(6): j=(k+1)%6; poly([o[k],o[j],i[j],i[k]],y,d,m,.012)
        for a in(-1,1): e=hx1 if a>0 else hx0; poly([(e+a*(t+.05),hz1+t+.05),(e+a*(t+.05),hz1-cham),(e-a*(cham-t*.4),hz1+t+.05)],y+d*.5,.12,m,0)
    else:
        box((hx0+hx1)/2,y+d/2,hz1+t/2,hx1-hx0+t*2,d,t,m,.02); box((hx0+hx1)/2,y+d/2,hz0-t/2,hx1-hx0+t*2,d,t,m,.02); box(hx0-t/2,y+d/2,(hz0+hz1)/2,t,d,hz1-hz0,m,.02); box(hx1+t/2,y+d/2,(hz0+hz1)/2,t,d,hz1-hz0,m,.02)
def crate(x,y,z,w,h,d,m,m2,rot=0): box(x,y,z+h/2,w,d,h,m,.02,(0,0,rot)); [box(x,y,z+h*k,w*1.02,d*1.02,.03,m2,.005,(0,0,rot)) for k in(.12,.88)]
def render(name,out,scale,spp,mist=(.05,.08,.14),mk=.35,near=9.,far=24.,back=9.,bloom=.35,expo=1.,cz=50.,tint=None,alpha=True):
    cd=D.cameras.new('c'); co=D.objects.new('c',cd); co.location=(0,-back,(90-cz)/U); co.rotation_euler=(math.pi/2,0,0); sc.collection.objects.link(co); sc.camera=co; cd.sensor_fit='HORIZONTAL'; cd.angle=2*math.atan(PW/U/2/back); cd.clip_end=400
    r=sc.render; r.engine='CYCLES'; W,H=int(PW*scale),int(PH*scale); r.resolution_x,r.resolution_y=W,H; r.film_transparent=alpha; c=sc.cycles; c.samples=spp; c.use_denoising=True; c.max_bounces=5; c.diffuse_bounces=3; c.glossy_bounces=3; c.caustics_reflective=c.caustics_refractive=False; c.use_adaptive_sampling=True; c.adaptive_threshold=.04; c.sample_clamp_indirect=4; r.threads_mode='FIXED'; r.threads=2
    vl=sc.view_layers[0]; vl.use_pass_z=True; sc.view_settings.view_transform='Standard'; r.image_settings.media_type='MULTI_LAYER_IMAGE'; r.image_settings.file_format='OPEN_EXR_MULTILAYER'; r.image_settings.color_mode='RGBA'; r.image_settings.color_depth='32'; p=f'/tmp/room_{name}.exr'; r.filepath=p; bpy.ops.render.render(write_still=True)
    post(name,out,p,W,H,mist,mk,near,far,bloom,expo,tint)
def post(name,out,p,W,H,mist,mk,near,far,bloom,expo,tint):
    import OpenEXR; f=OpenEXR.File(p,separate_channels=True); ch={k:v for p_ in f.parts for k,v in p_.channels.items()}; k=list(ch.keys()); g=lambda s:next(ch[q].pixels for q in k if q.endswith(s)); rgb=np.stack([g('Combined.R'),g('Combined.G'),g('Combined.B')],-1).astype(np.float32); al=np.clip(g('Combined.A').astype(np.float32),0,1); z=g('Depth.Z' if any('Depth.Z' in q for q in k) else '.Z').astype(np.float32)
    m=np.clip((z-near)/(far-near),0,1)**.8*mk; m=np.where(z>1e4,mk,m); rgb=rgb*(1-m[...,None])+np.array(mist)*m[...,None]*al[...,None]; rgb*=expo
    s=W/2400; lum=rgb.max(2,keepdims=True); br=rgb*np.clip((lum-.75)/1.2,0,1); br=np.minimum(br,5); bl=sum(cv2.GaussianBlur(br,(0,0),q*s)*w for q,w in((6,.45),(22,.32),(70,.23))); a2=np.clip(al+bl.max(2)*bloom*.5,0,1); rgb=rgb+bl*bloom
    if tint is not None: rgb*=np.array(tint)
    x=np.maximum(rgb,0); t=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); t=np.clip(t,0,1)**(1/2.2); g=np.random.RandomState(3).normal(0,.006,t.shape[:2])[...,None]; t=np.clip(t+g,0,1); im=(np.dstack([t[...,::-1],al])*255+.5).astype(np.uint8); cv2.imwrite(f'{out}/{name}.png',im); print('saved',name,W,H,flush=True)
