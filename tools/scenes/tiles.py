# tiles.py out px spp steel|bone : the floors and walls of the inside levels, seen from straight above. 16 tiles of 1.6 m (8 floors, 8 wall tops), light from the upper left
import sys, os, math, random, time, bpy, rooms
from rooms import *
D=bpy.data; P=2.0; h=.8
def at(n): return (n%4)*P,-(n//4)*P
class T:
    def __init__(s,n,z=0): s.x,s.y=at(n); s.z=z
    def b(s,x,y,z,w,d,t,m,bev=.012,r=0): return box(s.x+x,s.y+y,s.z+z,w,d,t,m,bev,(0,0,r))
    def c(s,x,y,z,r,t,m,**k): return cyl(s.x+x,s.y+y,s.z+z,r,t,m,**k)
    def t(s,pts,r,m,sm=False): return tube([(s.x+a,s.y+b,s.z+c) for a,b,c in pts],r,m,smooth=sm)
def plates(t,xs,ys,m,gap=.018,z=0,bolt=True):
    """cut the tile at these lines"""
    X_=[-h]+xs+[h]; Y_=[-h]+ys+[h]
    for i in range(len(X_)-1):
        for j in range(len(Y_)-1):
            w=X_[i+1]-X_[i]-gap; d=Y_[j+1]-Y_[j]-gap; cx=(X_[i]+X_[i+1])/2; cy=(Y_[j]+Y_[j+1])/2; mm=random.choice(m) if isinstance(m,list) else m; t.b(cx,cy,z-.02+random.random()*.004,w,d,.05,mm,.010)
            if bolt: [t.c(cx+a*(w/2-.055),cy+b*(d/2-.055),z+.008,.014,.012,M['steel'],n=8) for a in(-1,1) for b in(-1,1)]
def worn(names,k=.55):
    for n in names:
        t=M[n].node_tree; b=t.nodes['Principled BSDF']; N=t.nodes.new; L=t.links.new; bv=N('ShaderNodeBevel'); bv.inputs[0].default_value=.012; bv.samples=6; g=N('ShaderNodeNewGeometry'); d=N('ShaderNodeVectorMath'); d.operation='DOT_PRODUCT'; L(bv.outputs[0],d.inputs[0]); L(g.outputs['Normal'],d.inputs[1]); r=N('ShaderNodeMapRange'); r.inputs[1].default_value=.995; r.inputs[2].default_value=.90; L(d.outputs['Value'],r.inputs[0]); nz=N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=9; L(g.outputs['Position'],nz.inputs['Vector']); q=N('ShaderNodeMapRange'); q.inputs[1].default_value=.42; q.inputs[2].default_value=.60; L(nz.outputs[0],q.inputs[0]); mu=N('ShaderNodeMath'); mu.operation='MULTIPLY'; L(r.outputs[0],mu.inputs[0]); L(q.outputs[0],mu.inputs[1]); old=b.inputs['Base Color'].links[0].from_socket; mx=N('ShaderNodeMix'); mx.data_type='RGBA'; L(mu.outputs[0],mx.inputs[0]); L(old,mx.inputs[6]); mx.inputs[7].default_value=(k*.86,k*.94,k*1.05,1); L(mx.outputs[2],b.inputs['Base Color'])
def steel():
    M['f1']=mat('f1',(.070,.092,.135),.42,.55,scale=3.2,var=.35,bump=.35); mat('f2',(.082,.106,.152),.38,.55,scale=2.6,var=.35,bump=.35); mat('f3',(.058,.077,.115),.46,.55,scale=4,var=.35,bump=.35); mat('t1',(.150,.185,.250),.36,.6,scale=3.,var=.3,bump=.3); mat('t2',(.120,.150,.210),.40,.6,scale=3.,var=.3,bump=.3); mat('deep',(.012,.016,.026),.6,.2); mat('rub',(.02,.024,.032),.7,.0); mat('haz',(.60,.36,.04),.5,.0,scale=9); mat('cu',(.45,.20,.08),.35,1.)
    worn(['f1','f2','f3','t1','t2']); F=[M['f1'],M['f2'],M['f3']]; 
    for n in range(8): t=T(n); t.b(0,0,-.16,1.6,1.6,.06,M['deep'],0)
    t=T(0); plates(t,[],[],M['f1']); t.b(0,0,.0,1.0,1.0,.03,M['f2'],.02); [t.b(a*.62,0,.012,.05,.7,.02,M['f3'],.006) for a in(-1,1)]
    t=T(1); plates(t,[0],[0],F)
    t=T(2); plates(t,[-.35],[.2],F); t.b(.23,-.32,.018,.62,.28,.03,M['f3'],.01); [t.b(.23+k*.12-.24,-.32,.036,.05,.2,.012,M['steel'],.004) for k in range(5)]
    t=T(3); t.b(0,.69,-.02,1.584,.20,.05,M['f2']); t.b(0,-.69,-.02,1.584,.20,.05,M['f2']); t.b(-.73,0,-.02,.12,1.16,.05,M['f1']); t.b(.73,0,-.02,.12,1.16,.05,M['f1']); [t.b(-.62+i*.0775,0,-.012,.018,1.16,.035,M['steel'],.004) for i in range(17)]; [t.b(0,-.45+i*.3,-.03,1.34,.022,.03,M['steel'],.004) for i in range(4)]; t.t([(-.62,-.18,-.10),(.62,-.18,-.10)],.045,M['rub']); t.t([(-.62,.12,-.10),(.62,.12,-.10)],.03,M['cu']); t.b(0,.34,-.115,1.2,.03,.01,M['blue'],0)
    t=T(4); plates(t,[],[-.16,.16],[M['f1'],M['f2'],M['f1']]); t.b(0,0,.004,1.6,.20,.02,M['deep'],0); [t.t([(-h,y,.012),(h,y,.012)],.020,M[m]) for y,m in((-.055,'rub'),(.0,'cu'),(.055,'rub'))]; [t.b(-.6+i*.4,0,.026,.07,.26,.03,M['steel'],.008) for i in range(4)]; t.b(0,.27,.010,1.6,.018,.012,M['warm'],0)
    t=T(5); plates(t,[],[],M['f3'],bolt=False); t.c(0,0,.004,.60,.05,M['f2'],n=48,bev=.012); t.c(0,0,.02,.47,.05,M['f1'],n=48,bev=.012); t.c(0,0,.03,.15,.06,M['steel'],n=24,bev=.01); [t.b(math.cos(a)*.31,math.sin(a)*.31,.05,.26,.05,.03,M['f3'],.01,a) for a in[i*math.tau/6+.26 for i in range(6)]]; [t.c(math.cos(a)*.535,math.sin(a)*.535,.034,.018,.02,M['steel'],n=8) for a in[i*math.tau/12 for i in range(12)]]; [t.b(a*.66,b*.66,.012,.18,.18,.02,M['f2'],.006,.785) for a in(-1,1) for b in(-1,1)]
    t=T(6); plates(t,[],[0],[M['f1'],M['f3']]); 
    for i in range(13): t.b(-.72+i*.12,.0,.0085,.05,.16,.002,M['haz'],0,.5)
    t.b(-.5,.42,.014,.36,.36,.03,M['f2'],.02); t.b(-.5,.42,.034,.22,.03,.02,M['steel'],.006)
    t=T(7); plates(t,[-.5,.5],[],[M['f1'],M['f2'],M['f1']]); t.b(0,0,.010,.84,1.2,.02,M['deep'],0); [t.b(0,-.51+i*.113,.026,.80,.055,.045,M['f3'],.01) for i in range(10)]; t.b(0,.0,.014,.03,1.1,.012,M['bluelo'],0)
    # wall tops: higher, brighter, busier
    for n in range(8,16): t=T(n,.35); t.b(0,0,-.12,1.59,1.59,.24,M['t2'],.03); [t.b(a*.745,0,.012,.08,1.44,.04,M['t1'],.012) for a in(-1,1)]; [t.b(0,a*.745,.012,1.58,.08,.04,M['t1'],.012) for a in(-1,1)]
    t=T(8,.35); t.b(0,0,.02,1.18,1.18,.05,M['t1'],.03); t.b(-.3,.3,.05,.34,.34,.04,M['t2'],.02); t.b(.28,-.2,.05,.5,.12,.03,M['t2'],.01); [t.c(a*.5,b*.5,.05,.022,.03,M['steel'],n=8) for a in(-1,1) for b in(-1,1)]
    t=T(9,.35); t.b(0,0,.02,1.3,1.3,.06,M['t1'],.03); t.c(0,0,.045,.54,.03,M['deep'],n=48); t.c(0,0,.05,.12,.09,M['steel'],n=24,bev=.01)
    for i in range(7): a=i*math.tau/7; o=t.b(math.cos(a)*.30,math.sin(a)*.30,.055,.38,.13,.015,M['t2'],.004,a); o.rotation_euler=(.35,0,a)
    [t.b(0,-.4+i*.2,.095,1.06,.014,.014,M['steel'],0) for i in range(5)]; tube([(t.x+math.cos(i/40*math.tau)*.55,t.y+math.sin(i/40*math.tau)*.55,t.z+.07) for i in range(40)],.03,M['steel'],cyclic=True)
    t=T(10,.35); [t.t([(-h,y,.07),(h,y,.07)],r,M[m]) for y,r,m in((.42,.105,'t1'),(.12,.06,'cu'),(-.08,.06,'t1'),(-.42,.125,'t2'))]; [t.b(x,y,.09,.09,r*2.5,.15,M['steel'],.02) for y,r in((.42,.105),(-.42,.125)) for x in(-.45,.45)]
    t=T(11,.35); t.b(0,0,.02,1.2,1.2,.05,M['t2'],.03); t.b(0,0,.05,.70,.34,.08,M['t1'],.03); t.b(0,0,.095,.52,.17,.02,M['warm'],.0); [t.b(a*.5,b*.44,.05,.12,.12,.06,M['t1'],.015) for a in(-1,1) for b in(-1,1)]
    t=T(12,.35)
    for i in range(6):
        for j in range(6):
            if random.random()<.86: w=random.uniform(.12,.21); d=random.uniform(.12,.21); z=random.uniform(.03,.17); t.b(-.55+i*.22+random.uniform(-.02,.02),-.55+j*.22,z/2,w,d,z,random.choice([M['t1'],M['t2'],M['t1'],M['f2'],M['steel']]),.012)
    t=T(13,.35); t.c(0,0,.05,.50,.10,M['t1'],n=48,bev=.03); t.c(0,0,.12,.36,.06,M['t2'],n=48,bev=.02); t.c(0,0,.17,.10,.06,M['redl'],n=20); [t.b(math.cos(a)*.56,math.sin(a)*.56,.04,.30,.09,.07,M['steel'],.015,a) for a in(.785,2.356,3.927,5.498)]
    t=T(14,.35); [t.b(0,-.5+i*.143,.05,1.14,.075,.09,M['t1'],.016).__setattr__('rotation_euler',(.42,0,0)) for i in range(8)]
    t=T(15,.35); t.b(-.3,0,.05,.5,1.2,.10,M['t1'],.03); t.b(.32,.32,.04,.5,.5,.08,M['t2'],.03); t.b(.32,-.32,.03,.5,.5,.05,M['deep'],.0); [t.b(.14+i*.09,-.32,.05,.03,.46,.04,M['steel'],.004) for i in range(5)]; [t.b(-.3,-.45+i*.18,.105,.36,.03,.012,M['bluelo'] if i%3==1 else M['f3'],0) for i in range(6)]
def organic(n,c1,c2,c3,sc_,rough,dist,em=None):
    m=D.materials.new(n); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']; L=t.links.new; N=t.nodes.new; co=N('ShaderNodeTexCoord'); g=N('ShaderNodeNewGeometry'); nz=N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=sc_; nz.inputs['Detail'].default_value=9; nz.inputs['Roughness'].default_value=.62; nz.inputs['Distortion'].default_value=.7; L(g.outputs['Position'],nz.inputs['Vector']); cr=N('ShaderNodeValToRGB'); e=cr.color_ramp.elements; e[0].position=.34; e[0].color=(*c1,1); e[1].position=.68; e[1].color=(*c3,1); q=cr.color_ramp.elements.new(.5); q.color=(*c2,1); L(nz.outputs[0],cr.inputs[0]); L(cr.outputs[0],b.inputs['Base Color'])
    v=N('ShaderNodeTexVoronoi'); v.feature='DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value=sc_*1.4; L(nz.outputs[1],v.inputs['Vector']) if em else L(g.outputs['Position'],v.inputs['Vector']); mr=N('ShaderNodeMapRange'); mr.inputs[1].default_value=0; mr.inputs[2].default_value=.06; L(v.outputs[0],mr.inputs[0]); ad=N('ShaderNodeMath'); ad.operation='MULTIPLY_ADD'; ad.inputs[1].default_value=.35; L(mr.outputs[0],ad.inputs[0]); L(nz.outputs[0],ad.inputs[2]); bp=N('ShaderNodeBump'); bp.inputs['Strength'].default_value=.8; bp.inputs['Distance'].default_value=dist; L(ad.outputs[0],bp.inputs['Height']); L(bp.outputs[0],b.inputs['Normal']); b.inputs['Roughness'].default_value=rough
    if em: s=N('ShaderNodeMapRange'); s.inputs[1].default_value=.05; s.inputs[2].default_value=.0; s.inputs[3].default_value=0; s.inputs[4].default_value=em; L(v.outputs[0],s.inputs[0]); L(s.outputs[0],b.inputs['Emission Strength']); b.inputs['Emission Color'].default_value=(1,.28,.05,1)
    M[n]=m; return m
def bone():
    organic('meat',(.030,.010,.008),(.075,.022,.015),(.13,.045,.028),2.2,.42,.012); organic('meat2',(.022,.009,.007),(.055,.018,.013),(.10,.034,.022),3,.40,.012); organic('bone',(.20,.13,.075),(.42,.31,.20),(.62,.50,.36),2.4,.5,.02); organic('bone2',(.14,.09,.05),(.30,.21,.13),(.47,.36,.25),3.4,.55,.02); mat('brass',(.62,.36,.10),.30,1.,scale=5,var=.35,bump=.4); mat('iron',(.10,.07,.055),.45,.8,scale=5,var=.35,bump=.4); mat('deep',(.010,.005,.004),.6,.1); glowm('lava',(1.,.19,.028),2.3); glowm('lavalo',(1.,.13,.016),1.0)
    def fibers(t,k,m='meat',r=.06):
        for i in range(k):
            x=-h+(i+.5)*1.6/k; w=random.uniform(.7,1.35)*r; t.t([(x,-h-.02,-w*.35),(x+random.uniform(-.03,.03),-.3,-w*.3+random.uniform(-.01,.02)),(x+random.uniform(-.03,.03),.3,-w*.3+random.uniform(-.01,.02)),(x,h+.02,-w*.35)],w,M[random.choice([m,'meat2',m])],True)
    for n in range(8): t=T(n); t.b(0,0,-.16,1.6,1.6,.06,M['deep'],0)
    t=T(0); fibers(t,24,r=.045)
    t=T(1); fibers(t,24,r=.045); [t.t([(-h-.02,y,.03),(-.4,y+.04,.075),(.0,y+.05,.085),(.4,y+.04,.075),(h+.02,y,.03)],.062,M['bone2'],True) for y in(-.4,.4)]
    t=T(2); fibers(t,22,r=.05); [t.t([(-.6+random.uniform(-.1,.1),-h,.0),(random.uniform(-.4,.4),-.2,.03),(random.uniform(-.5,.5),.25,.03),(random.uniform(-.5,.5),h,.0)],.026,M['lavalo'],True) for _ in range(3)]
    t=T(3); [t.b(0,s*.62,-.01,1.59,.35,.06,M['iron'],.02) for s in(-1,1)]; [t.b(-.7+i*.127,0,-.015,.03,.92,.05,M['brass'],.008) for i in range(12)]; t.b(0,0,-.12,1.5,.9,.01,M['lavalo'],0); [t.c(-.65+i*.26,s*.62,.03,.028,.03,M['brass'],n=10) for i in range(6) for s in(-1,1)]
    t=T(4); fibers(t,24,r=.045); t.b(0,0,.05,1.6,.26,.06,M['brass'],.02); [t.c(-.6+i*.3,0,.09,.034,.03,M['iron'],n=10) for i in range(5)]; [t.b(0,s*.16,.05,1.6,.05,.09,M['iron'],.012) for s in(-1,1)]
    t=T(5); fibers(t,24,r=.045); t.c(0,0,.02,.58,.08,M['iron'],n=48,bev=.02); tube([(t.x+math.cos(i/40*math.tau)*.50,t.y+math.sin(i/40*math.tau)*.50,.07) for i in range(40)],.05,M['brass'],cyclic=True); t.c(0,0,.055,.42,.02,M['lava'],n=48); [t.b(math.cos(a)*.24,math.sin(a)*.24,.075,.46,.045,.04,M['iron'],.01,a) for a in[i*math.tau/8 for i in range(8)]]; t.c(0,0,.09,.12,.06,M['brass'],n=20,bev=.02)
    t=T(6); fibers(t,24,r=.045)
    for i in range(5): y=-.64+i*.32; t.c(0,y,.03,.15,.10,M['bone'],n=14,r2=.11,bev=.02); [t.t([(s*.08,y,.05),(s*.34,y+.05,.07),(s*.62,y-.03,.02)],.034,M['bone2'],True) for s in(-1,1)]
    t=T(7); fibers(t,22,'meat2',r=.05); [t.c(random.uniform(-.6,.6),random.uniform(-.6,.6),.0,random.uniform(.05,.12),.10,M['meat'],r2=.03,n=14,bev=.01) for _ in range(9)]; [t.c(x,y,.055,.035,.02,M['lava'],n=12) for x,y in((-.3,.35),(.42,-.1),(-.1,-.45))]
    for n in range(8,16): t=T(n,.35); t.b(0,0,-.12,1.59,1.59,.24,M['bone2'],.05)
    def slabs(t,k,m=('bone','bone2')):
        y=-h
        for i in range(k): d=1.6/k; o=t.b(random.uniform(-.01,.01),y+d/2,.02+random.uniform(0,.03),1.57,d-.03,.10,M[random.choice(m)],.035,random.uniform(-.02,.02)); y+=d
    t=T(8,.35); slabs(t,4); [t.c(s*.7,-.6+i*.4,.08,.03,.03,M['brass'],n=10) for i in range(4) for s in(-1,1)]
    t=T(9,.35); slabs(t,3); tube([(t.x+math.cos(i/40*math.tau)*.45,t.y+math.sin(i/40*math.tau)*.45,t.z+.10) for i in range(40)],.09,M['brass'],cyclic=True); t.c(0,0,.08,.38,.03,M['deep'],n=40); t.c(0,0,.10,.20,.03,M['lava'],n=30); [t.b(math.cos(a)*.3,math.sin(a)*.3,.12,.3,.04,.04,M['iron'],.01,a) for a in[i*math.tau/6 for i in range(6)]]
    t=T(10,.35); slabs(t,2); [t.t([(-.62+i*.31,-.68,.05),(-.5+i*.31,-.2,.22),(-.55+i*.31,.3,.18),(-.72+i*.31,.7,.04)],.065,M['bone'],True) for i in range(5)]
    t=T(11,.35); slabs(t,4); 
    for i in range(2): me=t.c(0,(-.3,.3)[i],.09,.30,.10,M['iron'],n=32,r2=.24,bev=.02); me.scale=(1.5,.55,1); e=t.c(0,(-.3,.3)[i],.15,.20,.03,M['lava'],n=32); e.scale=(1.6,.5,1)
    t=T(12,.35); slabs(t,5); [t.c(random.uniform(-.62,.62),random.uniform(-.62,.62),.20,.07,.34,M['bone'],n=12,r2=.004,rot=(random.uniform(-.5,.5),random.uniform(-.5,.5),0)) for _ in range(11)]
    t=T(13,.35); slabs(t,3); s=t.c(0,.06,.12,.36,.20,M['bone'],n=28,r2=.22,bev=.05); [t.c(a*.15,.10,.22,.09,.05,M['deep'],n=18) for a in(-1,1)]; t.b(0,-.12,.21,.05,.12,.05,M['deep'],.01); [t.b(-.15+i*.075,-.33,.12,.055,.14,.08,M['bone'],.015) for i in range(5)]
    t=T(14,.35); [t.b(0,-.6+i*.4,.05,1.54,.30,.10,M['iron'],.03) for i in range(4)]; [t.b(x,0,.11,.12,1.52,.05,M['brass'],.02) for x in(-.5,.5)]; [t.c(x,-.6+i*.4,.145,.035,.03,M['iron'],n=10) for x in(-.5,.5) for i in range(4)]
    t=T(15,.35); slabs(t,3); [t.t([(-h,-.5+random.uniform(-.1,.1)+i*.35,.05),(-.3,-.4+i*.35,.13),(.3,-.55+i*.35,.13),(h,-.45+i*.35,.05)],.05,M['meat'],True) for i in range(4)]; t.t([(-h,.1,.08),(0,-.05,.15),(h,.05,.08)],.03,M['lava'],True)
def shoot(name,out,px,spp):
    sc=rooms.sc; cd=D.cameras.new('c'); cd.type='ORTHO'; cd.ortho_scale=8; co=D.objects.new('c',cd); co.location=(3,-3,6); sc.collection.objects.link(co); sc.camera=co; r=sc.render; r.engine='CYCLES'; r.resolution_x=r.resolution_y=int(px*8/1.6); c=sc.cycles; c.samples=spp; c.use_denoising=True; c.max_bounces=5; c.use_adaptive_sampling=True; c.adaptive_threshold=.04; c.sample_clamp_indirect=4; r.threads_mode='FIXED'; r.threads=2; sc.view_settings.view_transform='Standard'; r.image_settings.file_format='PNG'; r.filepath=f'/tmp/tiles_{name}.png'; bpy.ops.render.render(write_still=True)
    from PIL import Image; im=Image.open(f'/tmp/tiles_{name}.png').convert('RGB'); s=px; A=Image.new('RGB',(s*4,s*4)); q=s/1.6
    for n in range(16): x,y=at(n); cx=(x+1)*q; cy=(1-y)*q; A.paste(im.crop((round(cx-s/2),round(cy-s/2),round(cx-s/2)+s,round(cy-s/2)+s)),((n%4)*s,(n//4)*s))
    import numpy as np; a=np.asarray(A).astype(np.float32)/255; a=np.clip(a*1.06,0,1); a=a*.55+(a*a*(3-2*a))*.45; a[:2*s]*=.82; A=Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)); os.makedirs(out,exist_ok=True); A.save(f'{out}/tiles_{name}.webp',quality=84,method=6)
if __name__=='__main__':
    out,px,spp=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); import sets
    for n in sys.argv[4:]:
        t0=time.time(); reset(5); sets.base(); globals()[n](); world((.30,.42,.65) if n=='steel' else (.62,.40,.28),.26)
        l=D.lights.new('sun','SUN'); l.energy=4.2; l.color=(.92,.96,1.) if n=='steel' else (1.,.86,.68); l.angle=.06; o=D.objects.new('sun',l); o.rotation_euler=Vector((-.62,.66,.62)).to_track_quat('Z','Y').to_euler(); rooms.sc.collection.objects.link(o)
        shoot(n,out,px,spp); print(n,round(time.time()-t0),flush=True)
