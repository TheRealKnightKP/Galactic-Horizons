# The Comet in 3D. Every corner is taken from Franco's drawing (u along the ship, v across it), the drawing itself is the texture, seen from above
import numpy as np, triangle as tr, trimesh
from PIL import Image
from trimesh.visual.material import PBRMaterial
from trimesh.visual import TextureVisuals
from shapely.geometry import Polygon, Point
L,W,Y=4.0,3.0,1.55
P=lambda u,v,y:[(u-.5)*L,y*Y,(v-.5)*W]
img=Image.open('/home/claude/galactic-horizons/assets/Comet.png').convert('RGBA')
def textures():
    a=np.array(img.resize((2048,1536),Image.LANCZOS)).astype(float); al=a[...,3:]/255; rgb=a[...,:3]
    # outside the drawing: the colour of the nearest hull, so no edge shows through
    from scipy.ndimage import distance_transform_edt, gaussian_filter
    ix=distance_transform_edt(al[...,0]<.95,return_distances=False,return_indices=True); rgb=rgb[ix[0],ix[1]]
    r,g,b=rgb[...,0],rgb[...,1],rgb[...,2]; e=((b>190)&(b>r*1.3)&(g>110))|((b>150)&(r>60)&(g<70)); e|=(r>200)&(g>200)&(b>200); m=gaussian_filter(e.astype(float),1.2)[...,None]
    return Image.fromarray(rgb.astype(np.uint8)),Image.fromarray((rgb*m).clip(0,255).astype(np.uint8))
TX,EM=textures(); TA,EA=np.array(TX).astype(int),np.array(EM).astype(int)
def mat(metal=.55,rough=.42,glow=1.): return PBRMaterial(baseColorTexture=TX,emissiveTexture=EM,emissiveFactor=[glow]*3,metallicFactor=metal,roughnessFactor=rough,doubleSided=False)
def flat(c,e=None,metal=.7,rough=.4): return PBRMaterial(baseColorFactor=[*c,1.],emissiveFactor=e or [0,0,0],metallicFactor=metal,roughnessFactor=rough)
# his black lines are grooves: every patch of colour between them is a plate of its own
import cv2; from shapely.strtree import STRtree; from shapely.geometry import MultiPolygon,LineString; from shapely.validation import make_valid
def plates():
    lum=(TA*[.3,.59,.11]).sum(2); al=np.array(img.resize((2048,1536),Image.LANCZOS))[...,3]>200; m=((lum>19)&al).astype(np.uint8); m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3),np.uint8)); cs,h=cv2.findContours(m,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE); out=[]
    for i,c in enumerate(cs):
        if h[0][i][3]>=0 or cv2.contourArea(c)<420: continue
        hole=[]; j=h[0][i][2]
        while j>=0:
            if cv2.contourArea(cs[j])>420: hole.append(cv2.approxPolyDP(cs[j],2.2,True)[:,0]/[2048,1536])
            j=h[0][j][0]
        e=cv2.approxPolyDP(c,2.2,True)[:,0]/[2048,1536]
        if len(e)<3: continue
        p=make_valid(Polygon(e,[q for q in hole if len(q)>2])).buffer(-.0006)
        for q in (p.geoms if hasattr(p,'geoms') else [p]):
            if q.geom_type=='Polygon' and q.area>1e-4: out.append(q.simplify(.0009))
    return out
PL=plates(); TREE=STRtree(PL); print(len(PL),'plates')
class Mesh:
    def __init__(s): s.v=[];s.uv=[];s.f=[]
    def tri(s,p,t):
        n=len(s.v); s.v+=p; s.uv+=[[u,1-v] for u,v in t]; s.f.append([n,n+1,n+2])
    def solid(s,out,ins=(),seg=(),y0=0.,rim=.03,low=.55,pl=.02,lift=lambda u,v:0.):
        """a plate with a shape on top: outline points and inside points as (u,v,height). The underside is the same shape, flatter"""
        pts=list(out)+list(ins); n=len(out); S=[[i,(i+1)%n] for i in range(n)]+[list(q) for q in seg]
        T=tr.triangulate(dict(vertices=[p[:2] for p in pts],segments=S),'p')['triangles']; poly=Polygon([p[:2] for p in out]); c=poly.centroid
        assert max(max(t) for t in T)<len(pts)
        up=lambda i:P(pts[i][0],pts[i][1],y0+lift(*pts[i][:2])+pts[i][2]); dn=lambda i:P(pts[i][0],pts[i][1],y0+lift(*pts[i][:2])-(rim+(pts[i][2]-rim)*low if pts[i][2]>rim else pts[i][2]))
        for t in T:
            a,b,d=t; q=[pts[i][:2] for i in t]
            if (q[1][0]-q[0][0])*(q[2][1]-q[0][1])-(q[1][1]-q[0][1])*(q[2][0]-q[0][0])>0: a,b,d=a,d,b
            s.tri([up(a),up(b),up(d)],[pts[i][:2] for i in(a,b,d)]); s.tri([dn(a),dn(d),dn(b)],[pts[i][:2] for i in(a,d,b)])
            if pl: s.plate(up(a),up(b),up(d),*[pts[i][:2] for i in(a,b,d)],pl); s.plate(dn(a),dn(d),dn(b),*[pts[i][:2] for i in(a,d,b)],pl)
        def inn(i,j):                                 # a wall takes one clean colour: that of the panel it holds up
            u,v=(pts[i][0]+pts[j][0])/2,(pts[i][1]+pts[j][1])/2; d=max(.02,((u-c.x)**2+(v-c.y)**2)**.5)
            for k in np.arange(.012,.12,.004):
                q=(u+(c.x-u)*min(1,k/d),v+(c.y-v)*min(1,k/d)); X,Yp=int(q[0]*2047),int(q[1]*1535); w=TA[max(0,Yp-6):Yp+7,max(0,X-6):X+7].reshape(-1,3); g=EA[max(0,Yp-6):Yp+7,max(0,X-6):X+7]
                if w.sum(1).min()>75 and g.max()<12 and w.std(0).max()<9: return q
            return (.70,.20)
        area=sum(out[i][0]*out[(i+1)%n][1]-out[(i+1)%n][0]*out[i][1] for i in range(n))
        for i in range(n):
            j=(i+1)%n; a,b=(i,j) if area>0 else (j,i); A=B=inn(i,j); s.tri([up(a),up(b),dn(b)],[A,B,B]); s.tri([up(a),dn(b),dn(a)],[A,B,A])
    def plate(s,A,B,C,ta,tb,tc,d=.02):
        """raise the plates that lie on one face"""
        A,B,C=map(np.array,(A,B,C)); n=np.cross(B-A,C-A); n=n/(np.linalg.norm(n)+1e-12); M=np.array([[ta[0],tb[0],tc[0]],[ta[1],tb[1],tc[1]],[1,1,1]]); 
        if abs(np.linalg.det(M))<1e-9: return
        I=np.linalg.inv(M); at=lambda q,h:list((np.array([A,B,C]).T@(I@[q[0],q[1],1]))+n*h); face=Polygon([ta,tb,tc])
        for k in TREE.query(face):
            g=PL[k].intersection(face)
            for q in (g.geoms if hasattr(g,'geoms') else [g]):
                if q.geom_type!='Polygon' or q.area<1e-6: continue
                try: v,f=trimesh.creation.triangulate_polygon(q,engine='earcut')
                except Exception: continue
                for t in f:
                    P3=[at(v[i],d) for i in t]; o=np.dot(np.cross(np.subtract(P3[1],P3[0]),np.subtract(P3[2],P3[0])),n); t=t if o>0 else t[::-1]; s.tri([at(v[i],d) for i in t],[list(v[i]) for i in t])
                for ring in [q.exterior,*q.interiors]:
                    R=np.array(ring.coords); sgn=1 if ring.is_ccw else -1
                    for a,b in zip(R,R[1:]):
                        mid=(a+b)/2
                        if face.exterior.distance(Point(mid))<1e-6: continue       # the plate goes on over the next face
                        w=[at(a,0),at(b,0),at(b,d),at(a,d)]; nn=np.cross(np.subtract(w[1],w[0]),np.subtract(w[3],w[0])); m3=np.array(at(mid,0)); e=(b-a); inside=mid+np.array([-e[1],e[0]])*sgn*1e-3/(np.hypot(*e)+1e-9); out=m3-np.array(at(inside,0)); uv=[list(mid+(inside-mid)*4)]*3
                        if np.dot(nn,out)>0: s.tri([w[0],w[1],w[2]],uv); s.tri([w[0],w[2],w[3]],uv)
                        else: s.tri([w[0],w[2],w[1]],uv); s.tri([w[0],w[3],w[2]],uv)
    def lathe(s,prof,n=16,y0=0.,v0=.5,ph=0):
        """a round body along the ship: (u, radius) pairs"""
        for (u1,r1),(u2,r2) in zip(prof,prof[1:]):
            for k in range(n):
                a,b=(2*np.pi*(k+ph)/n,2*np.pi*(k+1+ph)/n); q=lambda u,r,t:([(u-.5)*L,y0*Y+r*np.sin(t),(v0-.5)*W+r*np.cos(t)],[u,v0+r*np.cos(t)/W*.94])
                A,B,C,D=q(u1,r1,a),q(u1,r1,b),q(u2,r2,b),q(u2,r2,a)
                if r1>1e-6: s.tri([A[0],C[0],B[0]],[A[1],C[1],B[1]])
                if r2>1e-6: s.tri([A[0],D[0],C[0]],[A[1],D[1],C[1]])
    def mirrored(s):
        m=Mesh(); 
        for f in s.f: i,j,k=f; m.tri([[s.v[q][0],s.v[q][1],-s.v[q][2]] for q in(i,k,j)],[[s.uv[q][0],s.uv[q][1]] for q in(i,k,j)])
        return m
    def add(s,o): 
        n=len(s.v); s.v+=o.v; s.uv+=o.uv; s.f+=[[i+n for i in f] for f in o.f]; return s
    def out(s,m,origin=(0,0,0)): return trimesh.Trimesh(np.array(s.v)-origin,s.f,visual=TextureVisuals(uv=np.array(s.uv),material=m),process=False)
def tube(pts,r,n=8):
    m=Mesh(); p=np.array([P(*q) for q in pts]); 
    from scipy.interpolate import splprep,splev
    t,_=splprep(p.T,s=0,k=min(3,len(p)-1)); x=np.array(splev(np.linspace(0,1,26),t)).T; d=np.gradient(x,axis=0); d/=np.linalg.norm(d,axis=1)[:,None]; rings=[]
    for i in range(len(x)): a=np.cross(d[i],[0,1,0]); a/=np.linalg.norm(a); b=np.cross(a,d[i]); rings.append([x[i]+r*(np.cos(q)*a+np.sin(q)*b) for q in np.linspace(0,2*np.pi,n,endpoint=False)])
    for i in range(len(x)-1):
        for k in range(n): A,B,C,D=rings[i][k],rings[i][(k+1)%n],rings[i+1][(k+1)%n],rings[i+1][k]; m.tri([list(A),list(B),list(C)],[[0,0]]*3); m.tri([list(A),list(C),list(D)],[[0,0]]*3)
    return m

side=Mesh()
# the arm: blue nose, grey hull, a sunken bay with the light in it, the intake behind it
arm=[(.02,.39,.02),(.14,.276,.035),(.205,.293,.05),(.59,.235,.07),(.655,.30,.09),(.625,.375,.09),(.50,.435,.075),(.48,.423,.075),(.032,.42,.02)]
ai=[(.145,.315,.115),(.172,.35,.15),(.11,.418,.06),   (.189,.352,.165),(.443,.295,.175),(.455,.368,.175),(.195,.399,.165),   (.198,.358,.105),(.436,.306,.11),(.446,.361,.11),(.203,.391,.105),
    (.495,.27,.155),(.487,.35,.155),(.50,.413,.155),   (.499,.275,.235),(.492,.35,.25),(.504,.406,.235),(.625,.298,.13)]
o=len(arm); side.solid(arm,ai,[(0,o),(o,o+1),(o+1,o+2),(o,2),(o,1)]+[(o+3+i,o+3+(i+1)%4) for i in range(4)]+[(o+7+i,o+7+(i+1)%4) for i in range(4)]+[(o+11,o+12),(o+12,o+13),(o+14,o+15),(o+15,o+16),(o+14,o+17),(o+16,o+17)],y0=.0,rim=.05,low=.75)
# the blue frame between arm, engine and cockpit
side.solid([(.585,.235,.06),(.645,.215,.06),(.67,.283,.09),(.78,.25,.09),(.79,.39,.09),(.713,.32,.08),(.672,.395,.09),(.65,.35,.09),(.62,.378,.08),(.655,.30,.07)],y0=.0,rim=.06)
# the engine: big flat facets, highest where the lines of the drawing meet
eng=[(.617,.187,.08),(.67,.13,.09),(.845,.16,.13),(.868,.181,.13),(.968,.222,.12),(.978,.268,.13),(.966,.338,.14),(.976,.365,.12),(.97,.398,.09),(.946,.42,.07),(.786,.386,.12),(.67,.283,.12)]
ei=[(.777,.253,.29),(.781,.20,.235),(.807,.204,.24),(.935,.258,.24)]
k=len(eng); side.solid(eng,ei,[(1,k),(11,k),(10,k),(k,7),(2,7),(k+1,k),(k+1,2),(k+2,2),(k+2,k),(3,k+3),(k+3,4),(k+3,6)],y0=.02,rim=.08,low=.7)
# the machinery nobody covered
side.solid([(.68,.395,.03),(.713,.322,.05),(.79,.388,.05),(.875,.405,.04),(.825,.445,.04),(.76,.485,.04),(.728,.478,.04)],y0=.0,rim=.03)
hull=Mesh().add(side).add(side.mirrored())
# cockpit: black glass wedge with the blue crest on its back
ck=[(.488,.432,.07),(.625,.378,.08),(.66,.358,.10),(.728,.478,.10)]; ck=ck+[(.733,.5,.10)]+[(u,1-v,y) for u,v,y in ck[::-1]]+[(.505,.5,.12)]
ci=[(.585,.5,.26),(.625,.44,.235),(.625,.56,.235),(.665,.5,.33),(.705,.5,.21)]; n=len(ck)
hull.solid(ck,ci,[(n-1,n),(n,n+3),(n+3,n+4),(2,n+3),(6,n+3),(2,n+1),(6,n+2),(n,n+1),(n,n+2)],y0=.0,rim=.06,low=.5)
# the gun: a sleeve that turns, open at the front. The six weapons live inside it
AX=.035; gun=Mesh(); gun.lathe([(.40,0),(.40,.142),(.082,.142),(.076,.165),(.082,.195),(.112,.205),(.13,.195),(.136,.172),(.152,.168),(.44,.178)],n=18,ph=.5,y0=AX)
br=Mesh(); br.lathe([(.436,.178),(.438,.196),(.462,.2),(.49,.19),(.53,.10),(.53,0)],n=18,ph=.5,y0=AX)
# clamps that hold the arms to the cannon
cl=Mesh()
for u in(.145,.31): 
    cl.solid([(u-.014,.405,.03),(u+.014,.405,.03),(u+.01,.452,.03),(u-.016,.452,.03)],y0=.0,rim=.03)
cl.add(cl.mirrored())
# the Alcubierre drive: a crystal
dr=Mesh(); dr.solid([(.728,.5,.01),(.80,.458,.02),(.848,.428,.02),(.97,.5,.005),(.848,.572,.02),(.80,.542,.02)],[(.80,.5,.13),(.86,.5,.16)],[(0,6),(6,7),(7,3),(7,2),(7,4),(6,1),(6,5)],y0=.02,rim=.02,low=1.)
# wings: thin blades, tips up. They turn around the front of the arm, so they are their own pieces
lift=lambda u,v:.34*max(0,.30-v)
wg=Mesh(); wo=[(.145,.312,.012),(.205,.291,.014),(.966,.005,.006),(.868,.181,.018),(.80,.20,.03),(.66,.235,.03),(.585,.24,.03),(.40,.285,.03)]; wg.solid(wo,[(.62,.17,.042),(.84,.10,.034)],[(1,8),(8,9),(9,2),(9,3)],pl=.01,y0=.0,rim=.008,low=.8,lift=lift)
piv=np.array(P(.32,.262,0))
# the root of the wing reaches under the hull, so spreading it never shows a gap
rt=Mesh(); rt.solid([(.34,.278,.010),(.585,.242,.012),(.80,.205,.012),(.80,.29,.012),(.60,.33,.012),(.36,.34,.010)],y0=.0,rim=.008,low=.8,pl=0,lift=lift); rt.uv=[[.70,1-.075]]*len(rt.uv); wg.add(rt)
# nozzles
def noz(v):
    a=Mesh(); a.lathe([(.93,0),(.95,.12),(.985,.135),(.99,.115),(.965,.085),(.965,0)],n=10,ph=.5,y0=.05,v0=v); return a
fire=Mesh(); 
for v in(.30,.70): fire.lathe([(.9655,.084),(.9665,0)],n=10,ph=.5,y0=.05,v0=v)
nz=noz(.30).add(noz(.70))
pp=Mesh()
for pts in ([(.70,.345,.06),(.685,.365,.10),(.735,.418,.12),(.785,.395,.07)],[(.715,.45,.05),(.735,.462,.09),(.752,.44,.09),(.80,.42,.05)]): t=tube(pts,.022); pp.add(t).add(t.mirrored())
import sys
if 'badger' in sys.argv: TX.paste(Image.open('badger_tex.png'))      # same ship, same plates, his paint
sc=trimesh.Scene()
def put(name,m,mt,o=(0,0,0)): sc.add_geometry(m.out(mt,o),node_name=name,geom_name=name,transform=trimesh.transformations.translation_matrix(o)); print('%-10s %5d triangles'%(name,len(m.f)))
put('Hull',hull,mat()); put('Sleeve',gun,mat(.8,.3)); put('Breech',br,mat(.8,.35)); put('Clamps',cl,flat((.05,.05,.06))); put('Drive',dr,mat(.2,.15,1.6 if 0 else 1.)); put('WingTop',wg,mat(.5,.38),piv); put('WingBottom',wg.mirrored(),mat(.5,.38),piv*[1,1,-1]); put('Pipes',pp,flat((.45,.19,.04),metal=.9,rough=.35)); 
for g in sc.geometry.values():
    f=g.face_normals; 
# ── the rest is plain shapes. x runs backwards along the ship, the muzzle is at MX
from trimesh import creation as cr; Tm=trimesh.transformations; MX=(.076-.5)*L; GY=AX*Y
STEEL=lambda:flat((.24,.26,.31),metal=.95,rough=.28); DARK=lambda:flat((.07,.075,.09),metal=.9,rough=.45); BRASS=lambda:flat((.55,.27,.08),metal=1.,rough=.3); GLOW=lambda c:flat([q*.25 for q in c],list(c),metal=0.,rough=.6)
def move(m,x=0,y=0,z=0,rx=0,ry=0,rz=0): m=m.copy(); m.apply_transform(Tm.euler_matrix(rx,ry,rz)); m.apply_translation([x,y,z]); return m
def cyl(r,x0,x1,n=20,y=0,z=0,r2=None):
    if r2 is None: m=cr.cylinder(r,abs(x1-x0),sections=n); return move(m,(x0+x1)/2,y,z,ry=np.pi/2)
    m=trimesh.creation.revolve([[0,0],[r,0],[r2,abs(x1-x0)],[0,abs(x1-x0)]],sections=n); return move(m,x0,y,z,ry=np.pi/2 if x1>x0 else -np.pi/2)
def ring(R,r,x,w,n=28): return move(cr.annulus(R-r,R,w,sections=n),x,ry=np.pi/2)
def box(a,b,c,**k): return move(cr.box((a,b,c)),**k)
def add(name,parts,material,o=(0,0,0)):
    m=trimesh.util.concatenate([p for p in parts]); m.unmerge_vertices(); m.visual=TextureVisuals(uv=np.zeros((len(m.vertices),2)),material=material); sc.add_geometry(m,node_name=name,geom_name=name,transform=Tm.translation_matrix(o)); print('%-10s %5d triangles'%(name,len(m.faces)))
def around(m,n,ph=0): return [move(m,rx=2*np.pi*i/n+ph) for i in range(n)]
G=(MX,GY,0)
# 1 precision: a rail gun, two long rails and a line of light between them
add('T1_steel',[box(1.05,.045,.06,x=.1,y=s_*.062) for s_ in(1,-1)]+[box(.10,.02,.09,x=-.37,y=s_*.09) for s_ in(1,-1)],STEEL(),G); add('T1_dark',[ring(.115,.03,x,.045) for x in(-.28,-.10,.08,.26,.44)],DARK(),G); add('T1_glow',[cyl(.02,-.36,.6,10)]+[box(.8,.012,.02,x=.06,y=s_*.036) for s_ in(1,-1)],GLOW((.35,.85,1.)),G)
# 2 burst: short and fat, with a brake at the mouth
b2=[ring(.128,.034,-.02,.42),ring(.138,.05,-.27,.05),ring(.138,.05,-.17,.05)]+around(box(.11,.03,.035,x=-.22,y=.118),6); add('T2_steel',b2,STEEL(),G); add('T2_dark',[ring(.133,.02,.12,.06),ring(.133,.02,.24,.06),cyl(.09,.25,.4,16)],DARK(),G); add('T2_glow',[cyl(.084,.10,.13,18)],GLOW((1.,.55,.15)),G)
# 3 missile: one real missile, held by an open launcher. It is a piece of its own, because it leaves
fin=lambda x,l,h:[box(l,h,.012,x=x,y=.062+h/2,rz=.0)]
add('T3_dark',[ring(.142,.02,x,.05,24) for x in(-.17,.02,.24)]+around(box(.52,.022,.05,x=.05,y=.128),3,np.pi/3)+[cyl(.12,.36,.42,20)],DARK(),G); add('T3_steel',around(box(.10,.03,.075,x=-.21,y=.128),3,np.pi/3)+[ring(.146,.008,-.17,.02,24)],STEEL(),G); add('T3_glow',around(box(.30,.008,.014,x=.05,y=.142),3,np.pi/3),GLOW((1.,.35,.15)),G)
MO=(MX-.02,GY,0)
add('T3m_steel',[cyl(.066,-.26,.30,20)]+[q for f in fin(.24,.12,.05) for q in around(f,4,np.pi/4)]+[q for f in fin(-.17,.07,.03) for q in around(f,4,np.pi/4)],flat((.66,.69,.75),metal=.55,rough=.35),MO)
add('T3m_glow',[cyl(.066,-.26,-.40,20,r2=.036),cyl(.036,-.40,-.45,20,r2=.0),ring(.0685,.01,-.10,.045,24)],flat((.78,.07,.05),[.25,.015,.01],metal=.3,rough=.35),MO); add('T3m_dark',[ring(.0685,.01,-.235,.02,24),ring(.0685,.01,.10,.02,24),cyl(.045,.30,.335,16)],DARK(),MO)
# 4 utility: a gatling. It never stops turning while you fire
add('T4_steel',around(cyl(.025,-.36,.4,10,y=.083),6),STEEL(),G); add('T4_dark',[cyl(.118,x,x+.045,20) for x in(-.27,-.02,.24)]+[cyl(.035,-.33,.4,10)],DARK(),G); add('T4_glow',around(cyl(.027,-.375,-.355,10,y=.083),6),GLOW((.45,1.,.4)),G)
# 5 beacon: three claws around a star
cl5=[]
for q in around(trimesh.util.concatenate([box(.26,.028,.04,x=.02,y=.10,rz=.12),box(.20,.024,.036,x=-.19,y=.105,rz=-.28),box(.10,.02,.03,x=-.32,y=.055,rz=-.95)]),3): cl5.append(q)
add('T5_steel',cl5,STEEL(),G); add('T5_dark',[cyl(.12,.10,.2,18),cyl(.06,.02,.1,14)],DARK(),G); add('T5_glow',[move(cr.icosphere(2,.062),x=-.16),cyl(.014,-.16,.04,8)],GLOW((.75,.35,1.)),G)
# 6 ripsaw: the disc lies flat, so you see it from above
import shapely.geometry as sg
an=np.linspace(0,2*np.pi,24,endpoint=False); tooth=[]
for i,a in enumerate(an): tooth+=[(.20*np.cos(a),.20*np.sin(a)),(.262*np.cos(a+.2),.262*np.sin(a+.2)),(.205*np.cos(a+.225),.205*np.sin(a+.225))]
disc=sg.Polygon(tooth).difference(sg.Point(0,0).buffer(.05)); 
for a in np.linspace(0,2*np.pi,6,endpoint=False): disc=disc.difference(sg.Point(.125*np.cos(a),.125*np.sin(a)).buffer(.032))
blade=move(cr.extrude_polygon(disc,.02),y=.01,rx=np.pi/2); SO=(MX-.26,GY,0)
add('T6b_steel',[blade],flat((.62,.65,.72),metal=1.,rough=.18),SO); add('T6b_glow',[move(cr.annulus(.052,.075,.026,sections=24),rx=np.pi/2)],GLOW((1.,.3,.6)),SO)
add('T6_dark',[box(.62,.03,.07,x=.0,y=s_*.045) for s_ in(1,-1)]+[box(.06,.12,.075,x=.28)],DARK(),G); add('T6_glow',[move(cr.cylinder(.034,.13,sections=16),x=-.26,rx=np.pi/2)],GLOW((1.,.3,.6)),G)
# ── engines ── a turbine in each, eight petals that open, slats down the side
for nm,z in(('Top',(.30-.5)*W),('Bottom',(.70-.5)*W)):
    X=(.965-.5)*L; o=(X,.05*Y,z); add('Fan'+nm,[move(box(.05,.075,.018,y=.052,rx=0),0) if 0 else q for q in around(box(.03,.08,.03,y=.052,rz=.6),9)]+[cyl(.026,-.03,.04,12)],STEEL(),o); add('Core'+nm,[cyl(.098,-.035,-.02,22)],GLOW((.35,.65,1.)),o); add('Ring'+nm,[ring(.135,.028,.0,.09,24),ring(.142,.012,.03,.02,24)],DARK(),o)
    for i in range(8):
        a=2*np.pi*(i+.5)/8; hinge=(X+.045,.05*Y+.122*np.cos(a),z+.122*np.sin(a)); add('Petal%s%d'%(nm,i),[move(box(.12,.014,.088,x=.06),rx=a),move(box(.05,.02,.03,x=.02,y=.008),rx=a)],STEEL(),hinge)
sl=[]; 
for sg_ in(1,-1):
    for i in range(6):
        u=.69+i*.021; v=.13+(u-.67)/.175*.03; p=P(u,v-.004,.02); sl.append(box(.022,.10,.03,x=p[0],y=p[1],z=sg_*p[2],ry=-.13*sg_))
add('Slats',sl,DARK()); add('Brass',[trimesh.util.concatenate([box(.05,.05,.02,x=(u-.5)*L,y=.0,z=s_*(.415-.5)*W) for u in np.arange(.17,.46,.045) for s_ in(1,-1)])],BRASS())
sc.export('Badger.glb' if 'badger' in sys.argv else 'Comet.glb'); import os; print(os.path.getsize('Comet.glb')//1024,'KB', sc.extents.round(2))
