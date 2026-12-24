# relief.py out_dir name... : a drawing becomes a lit relief. His outline, his panels, his colours: every patch between two black lines is a plate with a bevel, the lines are grooves
import bpy, numpy as np, cv2, sys, os, math
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as gf, label
A='/home/claude/galactic-horizons/assets/'
def srgb2lin(c): return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def load(name):
    im=cv2.imread(name if '/' in name else A+name,cv2.IMREAD_UNCHANGED); h,w=im.shape[:2]
    if im.shape[2]==3: im=np.dstack([im,np.full((h,w),255,np.uint8)])
    return im[...,[2,1,0,3]].astype(np.float32)/255
def bake(name,out,samples=int(os.environ.get('SPP','32')),S=2,belly=1.,bone=None,grit=1.):
    src=load(name); H0,W0=src.shape[:2]; W,H=W0*S,H0*S; pad=int(W*.02)
    big=cv2.resize(np.dstack([src[...,:3]*src[...,3:],src[...,3:]]),(W,H),interpolation=cv2.INTER_CUBIC); al=np.clip(big[...,3],0,1); rgb=np.clip(big[...,:3]/np.maximum(al,1e-3)[...,None],0,1)
    lum=(rgb*[.3,.59,.11]).sum(2)*255; solid=al>.5; ink=solid&(lum<17)
    # thin black = line (groove); black that is wide = a black panel
    dline=edt(ink); thick=cv2.dilate((dline>W*.0052).astype(np.uint8),np.ones((int(W*.0105)|1,)*2,np.uint8))>0; line=ink&~thick; panel=solid&~line
    # colour without lines: nearest plate
    ix=edt(~panel,return_distances=False,return_indices=True); col=rgb[ix[0],ix[1]]
    mx,mn=rgb.max(2),rgb.min(2); sat=np.where(mx>0,(mx-mn)/np.maximum(mx,1e-3),0); r,g,b=[rgb[...,i]*255 for i in range(3)]
    em=np.where((sat>.4)&(lum>118)&~((r>215)&(g<165)),np.minimum(1,(lum-118)/50)*np.minimum(1,(sat-.4)/.2),0); em=np.where((b>170)&(r>75)&(g<80),np.maximum(em,.9),em); em=np.where((b>190)&(b>r*1.35)&(lum>95),np.maximum(em,.75),em); em=np.where((r>190)&(g<60)&(b<60),np.maximum(em,.5),em); em*=panel; thin=edt(em>.3); wide=cv2.dilate((thin>W*.012).astype(np.uint8),np.ones((int(W*.024)|1,)*2,np.uint8))>0; veins=(em>.3)&~wide   # veins glow, big coloured fields are paint
    lab,n=label(panel); rng=np.random.RandomState(abs(hash(name))%9999 if False else sum(map(ord,name)))
    hts=rng.uniform(-1,1,n+1).astype(np.float32); area=np.bincount(lab.ravel(),minlength=n+1); hts[area>W*H*.02]*=.5
    dp=edt(panel); do=edt(solid); B=W*.0085; bev=np.sqrt(np.clip(1-(1-np.clip(dp/B,0,1))**2,0,1)); R=H*.20*belly; bel=np.sqrt(np.clip(1-(1-np.clip(do/R,0,1))**2,0,1))
    nz=cv2.resize(rng.rand(H//3+1,W//3+1).astype(np.float32),(W,H),interpolation=cv2.INTER_CUBIC); nz2=cv2.resize(rng.rand(H//40+1,W//40+1).astype(np.float32),(W,H),interpolation=cv2.INTER_CUBIC)
    # every plate is swollen by itself: how fat depends on how wide it is, so a pod is a pod and a wing is a wing
    pm=np.zeros(n+1,np.float32); np.maximum.at(pm,lab.ravel(),dp.ravel().astype(np.float32)); pm[0]=1; q=np.clip(dp/(pm[lab]*.92),0,1); own=np.sqrt(np.clip(1-(1-q)**2,0,1))*pm[lab]**.82*1.05
    dv=edt(~veins); core=np.where(veins,np.clip(.35+thin/(W*.0016),0,1),np.exp(-(dv/(W*.0008))**2)*.4); char=np.exp(-(dv/(W*.0042))**2)*np.clip(1.25-gf(veins.astype(float),W*.02)*2.2,.25,1)
    z=bel*H*.060*belly+bev*W*.0075+own*.9+hts[lab]*W*.0035*bev; z=z-char*W*.0030; z=gf(z,1.0)
    # fine lines on the plates: every plate gets seams of its own, and rivets near them
    cell=int(W*.058); yy,xx=np.mgrid[0:H,0:W]; off=(rng.rand(n+1)*cell).astype(int); vert=rng.rand(n+1)>.5; t=np.where(vert[lab],xx,yy)+off[lab]; seam=(t%cell<max(1,S*.75))&(dp>B*1.4)&(area[lab]>W*H*.006); o=np.where(vert[lab],yy,xx)+off[lab]; seam|=((o%(cell*2.6)).astype(int)<max(1,S*.75))&(dp>B*1.4)&(area[lab]>W*H*.012); seam&=~wide
    if grit>0: z=z-seam*W*.0011*grit+(nz-.5)*W*.0003*grit
    # paint: a little uneven, darker in the grooves, worn to metal on the edges
    c=srgb2lin(np.clip(col,0,1)); edge=np.exp(-((dp-B*.5)/(B*.3))**2)*np.clip((nz2-.45)*3,0,1); warm=(col[...,0]>col[...,2]*1.6)[...,None]; c=np.where(warm,c**1.30*.92,c**1.10)*(0.74+.40*nz2)[...,None]*(0.97+.06*nz)[...,None]
    dark=lum[ix[0],ix[1]]<60; c=np.where(dark[...,None],c*1.25+.006,c); metal=np.array([.42,.45,.52]); c=c*(1-edge[...,None]*.22*grit)+metal*edge[...,None]*.22*grit; c=np.where(seam[...,None],c*(1-.55*min(1,grit)),c); c=np.where(line[...,None],np.minimum(c*.10,.02),c)
    c=np.where((char>.03)[...,None]&~wide[...,None],c*(1-.62*char)[...,None],c); rough=np.clip(.30+.22*nz2-.12*edge+np.where(dark,-.06,0),.22,.8); met=np.where(dark,.85,.55)
    if bone is not None:
        bn=(r>200)&(g>165)&(b>110)&(b<215)&~wide|((sat<.42)&(lum>150)&(r>b*1.1)); bn=gf(bn.astype(float),2)[ix[0],ix[1]]>.5; met=np.where(bn,0,met); rough=np.where(bn,.55,rough); z=z+gf(np.where(bn,bev*W*.004,0),2)
    hot=srgb2lin(rgb[edt(~veins,return_distances=False,return_indices=True)[0],edt(~veins,return_distances=False,return_indices=True)[1]]) if veins.any() else srgb2lin(rgb); E=hot*(core[...,None]**1*np.array([.80,.52,.42])+char[...,None]**2*np.array([.16,.035,.01])*(hot[...,:1]>.5))+np.where(wide[...,None],srgb2lin(rgb)*em[...,None]*.10,0); E*=panel[...,None]
    return build(name,out,W,H,z,solid,al,c,rough,met,E,samples,char,wide,em)
def img(n,a,cs='Non-Color'):
    h,w=a.shape[:2]; i=bpy.data.images.new(n,w,h,alpha=False,float_buffer=True); i.colorspace_settings.name=cs; q=np.ones((h,w,4),np.float32); q[...,:3]=a if a.ndim==3 else a[...,None]; i.pixels.foreach_set(q[::-1].ravel()); i.pack() if False else None; return i
def build(name,out,W,H,z,solid,al,c,rough,met,E,samples,char,wide,em):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; asp=W/H; st=2; gx,gy=W//st+1,H//st+1
    ys=np.minimum(np.arange(gy)*st,H-1); xs=np.minimum(np.arange(gx)*st,W-1); zz=z[np.ix_(ys,xs)]/W*asp; so=cv2.dilate(solid.astype(np.uint8),np.ones((5,5)))[np.ix_(ys,xs)]>0
    X,Y=np.meshgrid(xs/W*asp,1-ys/H); v=np.stack([X,Y,np.where(so,zz,0)],-1).reshape(-1,3).astype(np.float32); idx=np.arange(gx*gy).reshape(gy,gx); q=np.stack([idx[1:,:-1],idx[1:,1:],idx[:-1,1:],idx[:-1,:-1]],-1).reshape(-1,4); keep=so.ravel()[q].any(1); q=q[keep]
    me=bpy.data.meshes.new('m'); me.vertices.add(len(v)); me.vertices.foreach_set('co',v.ravel()); me.loops.add(len(q)*4); me.loops.foreach_set('vertex_index',q.ravel().astype(np.int32)); me.polygons.add(len(q)); me.polygons.foreach_set('loop_start',np.arange(0,len(q)*4,4,dtype=np.int32)); uv=me.uv_layers.new(name='u'); me.update(calc_edges=True); vv=v[q.ravel()]; uv.data.foreach_set('uv',np.stack([vv[:,0]/asp,vv[:,1]],-1).ravel()); me.polygons.foreach_set('use_smooth',np.ones(len(q),bool)); ob=bpy.data.objects.new('o',me); sc.collection.objects.link(ob)
    m=bpy.data.materials.new('p'); m.use_nodes=True; nt=m.node_tree; bs=nt.nodes['Principled BSDF']; tex=lambda i,cs='Non-Color':(lambda t:(setattr(t,'image',i),t)[1])(nt.nodes.new('ShaderNodeTexImage'))
    for sock,a in(('Base Color',c),('Roughness',rough),('Metallic',met),('Emission Color',E)): nt.links.new(tex(img(sock,a)).outputs[0],bs.inputs[sock])
    bs.inputs['Emission Strength'].default_value=1.; me.materials.append(m)
    # soft light from everywhere above, one big window ahead and to the left, a thin cold one behind: no hard direction, the game adds the sun
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; n=w.node_tree; bg=n.nodes['Background']; tc=n.nodes.new('ShaderNodeTexCoord'); sp=n.nodes.new('ShaderNodeSeparateXYZ'); ra=n.nodes.new('ShaderNodeValToRGB'); n.links.new(tc.outputs['Generated'],sp.inputs[0]); n.links.new(sp.outputs[2],ra.inputs[0]); cr=ra.color_ramp; cr.elements[0].position=.0; cr.elements[0].color=(.03,.035,.05,1); cr.elements[1].position=1.; cr.elements[1].color=(1.0,.98,.94,1); e=cr.elements.new(.55); e.color=(.16,.18,.23,1); n.links.new(ra.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=1.35
    def area(loc,size,en,col):
        l=bpy.data.lights.new('a','AREA'); l.size=size; l.energy=en; l.color=col; o=bpy.data.objects.new('a',l); o.location=loc; sc.collection.objects.link(o); from mathutils import Vector; o.rotation_euler=(Vector((asp/2,.5,0))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    area((asp*.15,1.25,1.5),.7,34,(1,.95,.88)); area((asp*1.05,-.25,.9),.6,16,(.62,.75,1))
    cd=bpy.data.cameras.new('c'); cd.type='ORTHO'; cd.ortho_scale=max(asp,1); co=bpy.data.objects.new('c',cd); co.location=(asp/2,.5,4); sc.collection.objects.link(co); sc.camera=co
    r=sc.render; r.engine='CYCLES'; r.resolution_x,r.resolution_y=W,H; r.film_transparent=True; sc.cycles.samples=samples; sc.cycles.use_denoising=True; sc.cycles.max_bounces=4; sc.cycles.use_adaptive_sampling=True; sc.cycles.adaptive_threshold=.03; r.threads_mode='FIXED'; r.threads=2; sc.view_settings.view_transform='AgX' if False else 'Standard'; sc.view_settings.look='None'; r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA'; p=f'/tmp/rl_{os.path.basename(name)}.png'; r.filepath=p; bpy.ops.render.render(write_still=True)
    a=cv2.imread(p,cv2.IMREAD_UNCHANGED).astype(np.float32); a[...,3]=al*255
    gl=a[...,:3]*np.clip((a[...,:3].max(2,keepdims=True)-150)/105,0,1)*np.clip(char*1.2+wide*em*.12,0,1)[...,None]; a[...,:3]+=(gf(gl,(W*.003,W*.003,0))*.28+gf(gl,(W*.011,W*.011,0))*.22); # his own edge, to the pixel
    pre=a.copy(); pre[...,:3]*=a[...,3:]/255; k=cv2.resize(pre,(W//S_OUT,H//S_OUT),interpolation=cv2.INTER_AREA); k[...,:3]=k[...,:3]/np.maximum(k[...,3:]/255,1e-3); o=np.clip(k,0,255).astype(np.uint8); fn=os.path.join(out,os.path.splitext(os.path.basename(name))[0]+'.png'); cv2.imwrite(fn,o); return fn
S_OUT=2
if __name__=='__main__':
    import time
    for n in sys.argv[2:]: t=time.time(); f=bake(n,sys.argv[1],bone=1 if any(k in n for k in('Dread','Prom','EnemyDom')) else None); print(n,round(time.time()-t,1),f,flush=True)
