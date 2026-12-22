# shared by the ships: plates cut from the drawing, solids, tubes, small mechanical parts
import numpy as np, triangle as tr, trimesh
from PIL import Image
from trimesh.visual.material import PBRMaterial
from trimesh.visual import TextureVisuals
from shapely.geometry import Polygon, Point
L,W,Y=4.0,3.0,1.55
P=lambda u,v,y:[(u-.5)*L,y*Y,(v-.5)*W]
img=None; GLOWS=lambda r,g,b:False
def textures():
    a=np.array(img.resize((2048,1536),Image.LANCZOS)).astype(float); al=a[...,3:]/255; rgb=a[...,:3]
    # outside the drawing: the colour of the nearest hull, so no edge shows through
    from scipy.ndimage import distance_transform_edt, gaussian_filter
    ix=distance_transform_edt(al[...,0]<.95,return_distances=False,return_indices=True); rgb=rgb[ix[0],ix[1]]
    r,g,b=rgb[...,0],rgb[...,1],rgb[...,2]; e=((b>190)&(b>r*1.3)&(g>110))|((b>150)&(r>60)&(g<70)); e|=(r>200)&(g>200)&(b>200); e|=GLOWS(r,g,b); m=gaussian_filter(e.astype(float),1.2)[...,None]
    return Image.fromarray(rgb.astype(np.uint8)),Image.fromarray((rgb*m).clip(0,255).astype(np.uint8))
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
def use(im,glows=None):
    global img,TX,EM,TA,EA,PL,TREE,GLOWS
    img=im; GLOWS=glows or GLOWS; TX,EM=textures(); TA,EA=np.array(TX).astype(int),np.array(EM).astype(int); PL=plates(); TREE=STRtree(PL); print(len(PL),'plates')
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
        for f in s.f: i,j,k=f; m.tri([[s.v[q][0],s.v[q][1],-s.v[q][2]] for q in(i,k,j)],[[s.uv[q][0],1-s.uv[q][1]] for q in(i,k,j)])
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

sc=trimesh.Scene()
def put(name,m,mt,o=(0,0,0)): sc.add_geometry(m.out(mt,o),node_name=name,geom_name=name,transform=trimesh.transformations.translation_matrix(o)); print('%-10s %5d triangles'%(name,len(m.f)))
from trimesh import creation as cr; Tm=trimesh.transformations
STEEL=lambda:flat((.15,.165,.20),metal=.95,rough=.32); DARK=lambda:flat((.045,.05,.06),metal=.85,rough=.5); BRASS=lambda:flat((.55,.27,.08),metal=1.,rough=.3); GLOW=lambda c:flat([q*.25 for q in c],list(c),metal=0.,rough=.6)
def move(m,x=0,y=0,z=0,rx=0,ry=0,rz=0): m=m.copy(); m.apply_transform(Tm.euler_matrix(rx,ry,rz)); m.apply_translation([x,y,z]); return m
def cyl(r,x0,x1,n=20,y=0,z=0,r2=None):
    if r2 is None: m=cr.cylinder(r,abs(x1-x0),sections=n); return move(m,(x0+x1)/2,y,z,ry=np.pi/2)
    m=trimesh.creation.revolve([[0,0],[r,0],[r2,abs(x1-x0)],[0,abs(x1-x0)]],sections=n); return move(m,x0,y,z,ry=np.pi/2 if x1>x0 else -np.pi/2)
def ring(R,r,x,w,n=28): return move(cr.annulus(R-r,R,w,sections=n),x,ry=np.pi/2)
def box(a,b,c,**k): return move(cr.box((a,b,c)),**k)
def add(name,parts,material,o=(0,0,0)):
    m=trimesh.util.concatenate([p for p in parts]); m.unmerge_vertices(); m.visual=TextureVisuals(uv=np.zeros((len(m.vertices),2)),material=material); sc.add_geometry(m,node_name=name,geom_name=name,transform=Tm.translation_matrix(o)); print('%-10s %5d triangles'%(name,len(m.faces)))
def around(m,n,ph=0): return [move(m,rx=2*np.pi*i/n+ph) for i in range(n)]
