# Blank people: a man and a woman, low-poly, with a skeleton. Clothes, hair and face are separate textures and pieces, so anybody can be made out of them
import bpy, math, sys; import numpy as np; from mathutils import Vector, Matrix, Euler; D=bpy.data; T='/home/claude/folk/t/'; pi=math.pi
def lerp(a,b,t): return a+(b-a)*t
def mat(n,tint=None):
    if n in D.materials: return D.materials[n]
    m=D.materials.new(n); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.85; b.inputs['Specular IOR Level'].default_value=.12; i=t.nodes.new('ShaderNodeTexImage'); i.image=D.images.load(T+n+'.png'); i.interpolation='Closest'; i.extension='REPEAT'; t.links.new(i.outputs[0],b.inputs['Base Color']); return m
class P:                                  # one person: everything goes in one mesh
    def __init__(s,n): s.n=n; s.v=[]; s.f=[]; s.uv=[]; s.m=[]; s.w=[]; s.fl=[]; s.mats=[]
    def mi(s,n):
        if n not in s.mats: s.mats.append(n)
        return s.mats.index(n)
    def face(s,ix,uv,m,flat=False): s.f.append(ix); s.uv+=uv; s.m.append(s.mi(m)); s.fl.append(flat)
    def loft(s,rings,ws,m,uvr=(0,1,0,1),cap0=True,cap1=True,flat=False,vs=None,flip=False):
        N=len(rings[0]); b=len(s.v); R=len(rings)
        for r,w in zip(rings,ws):
            for k in range(N): s.v.append(tuple(r[k])); s.w.append(w[k] if isinstance(w,list) else w)
        L=[0]
        for i in range(1,R): L.append(L[-1]+(Vector(np.mean(rings[i],0))-Vector(np.mean(rings[i-1],0))).length+1e-6)
        ax=[Vector(np.mean(r,0)) for r in rings]; i=max(range(R-1),key=lambda i:L[i+1]-L[i]); d=0
        for k in range(N): A_,B_,C_=rings[i][k],rings[i][(k+1)%N],rings[i+1][(k+1)%N]; d+=(B_-A_).cross(C_-A_).dot((A_+C_)/2-(ax[i]+ax[i+1])/2)
        flip=d<0                                                          # which way round it was given does not matter: outside is outside
        vs=vs or [q/L[-1] for q in L]; u0,u1,v0,v1=uvr; U=lambda k:lerp(u0,u1,k/N); V=lambda i:lerp(v0,v1,vs[i])
        for i in range(R-1):
            for k in range(N):
                j=(k+1)%N; q=[b+i*N+k,b+i*N+j,b+(i+1)*N+j,b+(i+1)*N+k]; t=[(U(k),V(i)),(U(k+1),V(i)),(U(k+1),V(i+1)),(U(k),V(i+1))]
                if flip: q.reverse(); t.reverse()
                s.face(q,t,m,flat)
        for on,i,rev in((cap0,0,True),(cap1,R-1,False)):
            if on: ix=list(range(b+i*N,b+i*N+N)); t=[(U(k),V(i)) for k in range(N)]; (ix.reverse(),t.reverse()) if rev!=flip else 0; s.face(ix,t,m,flat)
def ell(c,ax,ay,N=8,ph=0,sq=1.):          # a ring: ax, ay are vectors
    o=[]
    for k in range(N): a=2*pi*(k+ph)/N; C,S=math.sin(a),-math.cos(a); C=math.copysign(abs(C)**sq,C); S=math.copysign(abs(S)**sq,S); o.append(Vector(c)+Vector(ax)*C+Vector(ay)*S)
    return o
def head(fem):                             # rows from under the chin to the crown: height in front, height behind, half width, front, back
    R=[(.006,.050,.021,-.074,.012),(.010,.062,.034,-.086,.040),(.027,.078,.049,-.086,.064),(.040,.088,.056,-.083,.077),(.052,.096,.061,-.088,.085),(.064,.104,.065,-.087,.091),(.078,.114,.068,-.090,.096),(.098,.128,.071,-.088,.101),(.116,.140,.0725,-.082,.104),(.134,.152,.0735,-.090,.105),(.165,.176,.0730,-.088,.103),(.200,.203,.0635,-.069,.088),(.226,.226,.040,-.036,.055)]
    if fem: R=[(a,b,c*(.90 if i<6 else .955),d*.97 if i>2 else d*.94,e*.96) for i,(a,b,c,d,e) in enumerate(R)]
    return R
FACE=[[(0,-76,1),(9,-75,1),(17,-69,5),(29,-52,13),(46,-25,28),(62,5,50)],            # edge of the jaw
 [(0,-82,13),(10,-80,14),(21,-73,16),(36,-57,24),(53,-30,38),(67,2,60)],               # chin
 [(0,-79,25),(11,-78,26),(26,-72,28),(45,-57,35),(60,-32,48),(68,-1,66)],               # under the lip
 [(0,-87,36),(11,-84,36),(27,-76,38),(51,-59,44),(64,-34,57),(70,-2,76)],               # mouth
 [(0,-90,53),(11,-86,53),(30,-80,54),(56,-62,58),(68,-36,70),(72,-3,87)],               # under the nose
 [(0,-105,60),(10,-90,60),(30,-82,65),(59,-63,71),(70,-37,82),(73,-3,97)],              # its tip, the cheeks
 [(0,-96,82),(8,-86,82),(31,-78,85),(58,-64,89),(70,-38,96),(74,-3,107)],               # its back
 [(0,-88,101),(14,-79,101),(36,-76,102),(57,-64,103),(70,-39,108),(74,-3,117)],         # eyes
 [(0,-91,120),(15,-90,121),(36,-86,122),(58,-70,121),(70,-41,122),(75,-3,127)],         # brows
 [(0,-89,150),(16,-88,150),(37,-82,150),(57,-66,150),(70,-39,150),(75,-2,150)],
 [(0,-73,187),(15,-72,187),(33,-66,186),(50,-52,184),(62,-29,182),(67,1,182)],
 [(0,-43,213),(10,-42,213),(21,-37,212),(33,-27,210),(41,-13,208),(45,5,207)]]
BACK0=[(56,30,58),(43,54,62),(22,69,64),(0,73,64)]; BACKJ=[(75,37,150),(61,71,150),(33,93,150),(0,99,150)]; BACKK=[(65,34,184),(51,62,186),(27,80,187),(0,84,187)]; BACKL=[(42,24,208),(32,42,210),(16,52,212),(0,55,213)]
def headgrid(fem):
    G=[]
    for i,r in enumerate(FACE):
        if i<=9: t=i/9; bk=[(lerp(a[0],b[0],t**.55),lerp(a[1],b[1],t**.6),lerp(a[2],b[2],t)) for a,b in zip(BACK0,BACKJ)]
        else: bk=BACKK if i==10 else BACKL
        G.append([list(q) for q in list(r)+list(bk)])
    G.insert(0,[[0,-26,13],[8,-26,14],[17,-24,17],[27,-18,23],[38,-3,35],[46,15,50],[42,32,60],[32,46,64],[17,56,66],[0,60,66]])      # the soft part under the chin, up to the neck
    if fem:
        for i,r in enumerate(G):
            for j,q in enumerate(r):
                low=1-min(1,max(0,q[2]-20)/75); fr=1 if j<6 else .4; q[0]*=.935-.085*low*fr; q[1]=q[1]*.96+(3 if j<4 and i in(1,2) else 0); q[2]*=.955
        G[6][0][1]+=5; G[7][0][1]+=4; G[8][0][1]+=1
    if WHO.get('face'): [[WHO['face'](q,i,j) for j,q in enumerate(r)] for i,r in enumerate(G)]
    return [[Vector(q)*HS/1000 for q in r] for r in G]
HS=1.05; BV={}; WHO={}                 # WHO: what makes a character out of the blank one (cast.py)
def ring(r): return r+[Vector((-q.x,q.y,q.z)) for q in r[-2:0:-1]]
def tree(fem):
    if fem not in BV:
        from mathutils.bvhtree import BVHTree; G=[ring(r) for r in headgrid(fem)]; n=len(G[0]); v=[q for r in G for q in r]+[Vector((0,.004,.224))*HS]; f=[(i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k) for i in range(len(G)-1) for k in range(n)]+[((len(G)-1)*n+k,(len(G)-1)*n+(k+1)%n,len(v)-1) for k in range(n)]; BV[fem]=BVHTree.FromPolygons(v,f)
    return BV[fem]
FEM=[0]
def hsurf(R,t,th,grow=0.):                 # a point on the head, for the hair. t: row of the old head, th: angle from the front
    i=min(len(R)-2,max(0,int(t))); f=t-i; a,b,*_=[lerp(p,q,f) for p,q in zip(R[i],R[i+1])]; z=lerp(a,b,(1-math.cos(th))/2); z=float(np.interp(z,[0,.1165,.150,.226],[0,.102,.138,.211]))*HS*(.955 if FEM[0] else 1); d=Vector((math.sin(th),-math.cos(th),0)); o=Vector((0,.004,z)); q=tree(FEM[0]).ray_cast(o+d*.3,-d)[0]
    q=q if q else o+d*.04; return q+d*grow+Vector((0,0,grow*max(0,(t-8)/4)))
def uvh(q,fem): k=HS*(.955 if fem else 1); x,y,z=abs(q.x)*1000/HS/(.935 if fem else 1),q.y*1000/HS,q.z*1000/k; u=min(139,x+.95*max(0,y+64)); return math.copysign(u,q.x)/280+.5, max(.002,min(.998,z/224))
def build(fem,hair=True,name=None):
    p=P(name or('woman' if fem else 'man')); K=WHO.get('k') or('f' if fem else 'm'); skin='skin_'+K; B=lambda **k:k
    CH=1.372 if fem else 1.482; H0=Vector((0,-.012,CH)); R=head(fem); N=16
    # head
    FEM[0]=fem; hw=B(head=1); G=headgrid(fem); GR=[ring(r) for r in G]; n=len(GR[0]); b=len(p.v); FM='face_'+K
    for r in GR:
        for q in r: p.v.append(tuple(H0+q)); p.w.append(hw)
    top=Vector((0,.004,.224))*HS*(.955 if fem else 1); p.v.append(tuple(H0+top)); p.w.append(hw); ap=len(p.v)-1
    def fc(qs,ix): 
        neg=sum(q.x for q in qs)<0; o=[]
        for q in qs:
            u,v=uvh(q,fem)
            if abs(q.x)<1e-6 and q.y>0: u=.003 if neg else .997
            o.append((u,v))
        p.face(ix,o,FM)
    for i in range(len(GR)-1):
        for k in range(n):
            j=(k+1)%n; ix=[b+i*n+k,b+i*n+j,b+(i+1)*n+j,b+(i+1)*n+k]; qs=[GR[i][k],GR[i][j],GR[i+1][j],GR[i+1][k]]
            if 5<=i<=7 and (k==0 or j==0):                     # the nose: ridges stay sharp where the light breaks
                if k==0: fc([qs[0],qs[1],qs[2]],[ix[0],ix[1],ix[2]]); fc([qs[0],qs[2],qs[3]],[ix[0],ix[2],ix[3]])
                else: fc([qs[0],qs[1],qs[3]],[ix[0],ix[1],ix[3]]); fc([qs[1],qs[2],qs[3]],[ix[1],ix[2],ix[3]])
            else: fc(qs,ix)
    L_=len(GR)-1
    for k in range(n): fc([GR[L_][k],GR[L_][(k+1)%n],top],[b+L_*n+k,b+L_*n+(k+1)%n,ap])
    for s_ in(() if fem and hair else (-1,1)):                 # ears: a rim that stands off at the back, and a hollow
        E=[(-5,63),(-9,84),(-8,104),(1,117),(13,117),(20,104),(16,82),(6,66)]; out=[3,5,6,10,14,15,11,6]; f_=HS/1000*(.95 if fem else 1); x0=73 if not fem else 71; e=len(p.v)
        for (y,z),o in zip(E,out): p.v.append(tuple(H0+Vector((s_*(x0+o),y,z))*f_)); p.w.append(hw)
        for (y,z),o in zip(E,out): p.v.append(tuple(H0+Vector((s_*(x0+o*.35),lerp(y,3,.42),lerp(z,92,.40)))*f_)); p.w.append(hw)
        for (y,z),o in zip(E,out): p.v.append(tuple(H0+Vector((s_*(x0-6),lerp(y,3,.25),lerp(z,90,.15)))*f_)); p.w.append(hw)
        fl=s_<0
        def ff(ix,sh): ix=list(ix); (ix.reverse() if fl else 0); p.face(ix,[(sh,.1+.05*i) for i in range(len(ix))],skin,True)
        for i in range(8): j=(i+1)%8; ff((e+i,e+8+i,e+8+j,e+j),.3); ff((e+16+i,e+i,e+j,e+16+j),.6)
        ff([e+8+i for i in range(8)][::-1],.4)
    # neck
    n=.80 if fem else 1; bot=CH-.075; p.loft([ell((0,.022,bot),(.066*n,0,0),(0,.060*n,0)),ell((0,.018,CH-.030),(.054*n,0,0),(0,.054*n,0)),ell((0,.018,CH+.03),(.051*n,0,0),(0,.054*n,0)),ell((0,.030,CH+.10),(.050*n,0,0),(0,.050*n,0))],[B(chest=1),B(neck=1),B(neck=.5,head=.5),hw],skin,(0,1,0,.6),False,False)
    if WHO.get('body'): return WHO['body'](p,R,H0,hw,skin)
    # shirt
    if fem: S=[(1.350,.060,.050,.062),(1.338,.108,.054,.070),(1.312,.146,.068,.078),(1.255,.146,.100,.084),(1.195,.140,.116,.080),(1.135,.128,.098,.074),(1.050,.117,.084,.072),(.940,.138,.094,.094),(.795,.166,.106,.118)]; ys=[.02,.016,.012,.006,.004,.004,.004,.006,.006]
    else: S=[(1.462,.072,.056,.068),(1.448,.132,.062,.080),(1.420,.182,.078,.090),(1.355,.184,.106,.098),(1.275,.176,.116,.098),(1.190,.163,.108,.092),(1.090,.155,.100,.088),(.970,.163,.105,.102),(.850,.172,.110,.116)]; ys=[.02,.016,.012,.006,.004,.004,.004,.004,.004]
    def oval(z,w,f,k,y,N=14,sq=.80):
        o=[]
        for i in range(N): a=2*pi*i/N; s_,c_=math.sin(a),math.cos(a); o.append(Vector((math.copysign(abs(s_)**sq,s_)*w,y-(f if c_>0 else k)*math.copysign(abs(c_)**sq,c_),z)))
        return o
    zt,zb=S[0][0],S[-1][0]
    def tw(z): t=(z-zb)/(zt-zb); return B(chest=1) if t>.62 else B(chest=.5,spine=.5) if t>.45 else B(spine=1) if t>.30 else B(spine=.5,pelvis=.5) if t>.12 else B(pelvis=1)
    S.reverse(); ys.reverse(); rr=[oval(z,w,f,k,y) for (z,w,f,k),y in zip(S,ys)]; low=[oval(S[0][0]+.004,S[0][1]*.93,S[0][2]*.90,S[0][3]*.90,ys[0])]; rr[-1][0].z-=.030; rr[-1][1].z-=.018; rr[-1][-1].z-=.018; p.loft(low+rr,[tw(zb)]+[tw(z) for z,*_ in S],'shirt',(0,2,0,1),True,True)
    # arms, straight out. Sleeves belong to the shirt
    az=1.298 if fem else 1.404; sx=.118 if fem else .150; q=.80 if fem else 1; L=.90 if fem else 1
    X=lambda d:sx+d*L
    for s in(-1,1):
        A='.R' if s<0 else '.L'; rg=lambda d,a,b_,dz=0,N=8,y=.010:ell((s*X(d),y,az+dz),(0,s*a,0),(0,0,-b_),N)
        ua,fa,ha='uarm'+A,'farm'+A,'hand'+A; W1=B(chest=.65,**{ua:.35}); W2=B(chest=.25,**{ua:.75}); U=B(**{ua:1}); E=B(**{ua:.5,fa:.5}); F_=B(**{fa:1}); G=B(**{fa:.5,ha:.5}); Hh=B(**{ha:1})
        sl=1 if not fem else .86; p.loft([rg(-.045,.070*sl,.050*sl,-.036),rg(.015,.077*sl,.064*sl,-.022),rg(.085,.071*sl,.066*sl,-.009),rg(.205,.067*sl,.064*sl),rg(.200,.055*sl,.052*sl)],[B(chest=1),W1,W2,U,U],'shirt',(0,1,1,.35),False,True)
        p.loft([rg(.15,.050*q,.048*q),rg(.255,.044*q,.044*q),rg(.285,.041*q,.041*q),rg(.315,.043*q,.040*q),rg(.375,.043*q,.040*q),rg(.470,.034*q,.031*q),rg(.545,.027*q,.023*q),rg(.565,.028*q,.021*q)],[U,B(**{ua:.85,fa:.15}),E,B(**{ua:.15,fa:.85}),F_,F_,G,Hh],skin,(0,1,0,1),False,False)
        hq=.88 if fem else 1; p.loft([rg(.560,.028*q,.021*q,0,6),rg(.595,.041*hq,.017*hq,0,6),rg(.650,.043*hq,.0145*hq,-.002,6)],[Hh]*3,skin,(0,.5,0,.4),False,True)
        for i in range(4):
            y=.010+s*0+(-.031+i*.0207)*hq; l=[.066,.078,.074,.056][i]*hq; r=.0098*hq; k=lambda d,g,dz:ell((s*X(d),y,az+dz),(0,s*g,0),(0,0,-g*1.05),4,.5); fg='fing'+A; p.loft([k(.642,r,-.002),k(.650+l*.55,r*.95,-.005),k(.650+l,r*.62,-.011)],[Hh,B(**{fg:1}),B(**{fg:1})],skin,(.5,.8,.1*i,.1*i+.3),False,True)
        tb=[((.585,-.024,-.004),.013),((.625,-.056,-.010),.0115),((.662,-.070,-.014),.008)]; p.loft([ell((s*X(d),.010+y*hq,az+z),(s*g*.7,g*.7,0),(0,0,-g),5) for (d,y,z),g in tb],[Hh]*3,skin,(.6,.8,0,.3),True,True,flip=s<0 and False)
    # trousers
    hipz=.80 if fem else .86; lx=.078 if fem else .086
    pz=(.90,.85,.775) if fem else (.93,.86,.80); pr=[(.128,.070,.078),(.130,.066,.080),(.085,.040,.055)] if fem else [(.148,.080,.086),(.140,.072,.086),(.095,.045,.060)]
    p.loft([oval(z-.0,w,f,k,.006,12) for z,(w,f,k) in list(zip(pz,pr))[::-1]],[B(pelvis=1)]*3,'pants',(0,2,.75,1),True,True)
    ls=.925 if fem else 1; prf=[(.880,.076,.088),(.800,.086,.098),(.700,.076,.090),(.560,.066,.077),(.505,.062,.073),(.450,.060,.072),(.300,.061,.074),(.150,.064,.077),(.045,.070,.084)]
    for s in(-1,1):
        A='.R' if s<0 else '.L'; th,sh,ft='thigh'+A,'shin'+A,'foot'+A; w=[B(pelvis=.7,**{th:.3}),B(pelvis=.25,**{th:.75}),B(**{th:1}),B(**{th:.85,sh:.15}),B(**{th:.5,sh:.5}),B(**{th:.15,sh:.85})]+[B(**{sh:1})]*3
        rs=[ell((s*(lx+(.004 if fem else .008)*(1-z/.88)),.008+(.006 if .1<z<.45 else 0),z*ls),(a*(.92 if fem else 1),0,0),(0,b_*(.92 if fem else 1),0),8,.5) for z,a,b_ in prf]; rs.reverse(); w.reverse(); ins=[Vector((s*lx+ (v.x-s*lx)*.8,v.y*.8,v.z+.004)) for v in rs[0]]; p.loft([ins]+rs,[w[0]]+w,'pants',(0,1,0,.95),True,False)
        # shoes: from the heel to the toe
        z=.9 if fem else 1; c=s*(lx+.008)
        def sr(y,wd,h,lo=0.): return [Vector((c+a*wd*z,y*z,b_)) for a,b_ in((-.8,lo),(.8,lo),(1,lo+.022),(.92,lo+(h-lo)*.6),(.45,h),(-.45,h),(-.92,lo+(h-lo)*.6),(-1,lo+.022))]
        z*=1.08; Y=[(.092,.030,.074,.004),(.074,.042,.098,0),(.010,.043,.100,0),(-.050,.046,.080,0),(-.112,.051,.056,0),(-.160,.046,.044,.002),(-.186,.028,.030,.008)]; fw=[B(**{ft:1})]*7; b=len(p.f); p.loft([sr(*q_) for q_ in Y],fw,'shoe',(0,1,0,1))
        for i in range(b,len(p.f)-2):
            if (i-b)%8 in(0,1,7): p.m[i]=p.mi('sole')
    if hair: (hair_f if fem else hair_m)(p,R,H0,hw)
    return p,dict(fem=fem,CH=CH,az=az,sx=sx,L=L,hipz=hipz,lx=lx,ls=ls)
def shell(p,R,H0,hw,edge,m,grow,drop=None,n=28,rows=6,puff=.0):      # hair: a shell from a ragged edge up to the crown. edge(th): row it starts at. drop(th): how far it hangs below that
    b=len(p.v); top=12.; G=[]
    for r in range(rows+1+(3 if drop else 0)):
        for k in range(n):
            th=2*pi*k/n; e=edge(th,k); d=drop(th,k) if drop else 0
            if drop and r<3: v=hsurf(R,e,th,grow+.004+(.008 if d>.02 else -.013)*(1-r/3)); v=v+Vector((0,0,-d*(1-r/3))); v.x*=1.0+.05*math.sin(pi*r/3)
            else: t=(r-(3 if drop else 0))/rows; v=hsurf(R,lerp(e,top,t**.85),th,(grow+.004 if drop else grow*(.55+.45*min(1,t*3)))+puff*math.sin(pi*t)+.004*((k*7+r*5)%3-1))
            v=v+Vector((0,0,.016*max(0,(r-(3 if drop else 0))/rows-.35))); p.v.append(tuple(H0+v)); p.w.append(hw)
    Rn=rows+1+(3 if drop else 0)
    for r in range(Rn-1):
        for k in range(n): j=(k+1)%n; p.face([b+r*n+k,b+r*n+j,b+(r+1)*n+j,b+(r+1)*n+k],[(k/n*3,r/(Rn-1)),((k+1)/n*3,r/(Rn-1)),((k+1)/n*3,(r+1)/(Rn-1)),(k/n*3,(r+1)/(Rn-1))],m(2*pi*(k+.5)/n,r/(Rn-1)) if callable(m) else m,True)
    p.v.append(tuple(H0+Vector((0,.012,.2385*HS*(.965 if FEM[0] else 1)+grow*.5)))); p.w.append(hw); t=len(p.v)-1
    for k in range(n): p.face([b+(Rn-1)*n+k,b+(Rn-1)*n+(k+1)%n,t],[(k/n*3,.95),((k+1)/n*3,.95),((k+.5)/n*3,1)],m(2*pi*(k+.5)/n,1) if callable(m) else m,True)
def lock(p,R,H0,hw,m,th0,th1,t0,tip,grow):   # one pointed lock on the forehead
    a=[hsurf(R,t0,th0,grow),hsurf(R,t0,th1,grow),hsurf(R,t0+.3,(th0+th1)/2,grow+.010)]; b=len(p.v); e=hsurf(R,tip[1],tip[0],grow*.75+.002)
    mid=[lerp(q,e,.5)+Vector((0,-.005,0)) for q in a]; mid=[Vector(np.mean(mid,0))+(q-Vector(np.mean(mid,0)))*1.35 for q in mid]
    for q in a+mid+[e]: p.v.append(tuple(H0+q)); p.w.append(hw)
    for i,j in((0,2),(2,1),(1,0)): p.face([b+i,b+3+i,b+3+j,b+j],[(i*.1,.75),(i*.1,.4),(j*.1+.1,.4),(j*.1+.1,.75)],m,True); p.face([b+3+i,b+6,b+3+j],[(i*.1,.4),(.1,.05),(j*.1+.1,.4)],m,True)
an=lambda th:abs(math.degrees(math.atan2(math.sin(th),math.cos(th))))
def hair_m(p,R,H0,hw):
    def edge(th,k): a=an(th); z=10.1 if a<48 else lerp(10.1,7.6,(a-48)/14) if a<62 else 7.4 if a<76 else lerp(9.4,9.2,(a-76)/20) if a<100 else lerp(6.0,2.7,min(1,(a-100)/45)); return z+(.35 if k%2 and a<62 else .45 if k%2 and a>120 else 0)
    shell(p,R,H0,hw,edge,'hair_m',.017,puff=.005); d=math.radians
    for a,b,t,tp in((-62,-38,10.4,(-50,8.9)),(-42,-18,10.5,(-31,9.05)),(-22,2,10.6,(-15,8.95)),(-3,20,10.6,(6,9.3)),(15,40,10.5,(25,8.9)),(36,62,10.4,(47,9.0))): lock(p,R,H0,hw,'hair_m',d(a),d(b),t,(d(tp[0]),tp[1]),.0195)
def hair_f(p,R,H0,hw):
    def edge(th,k): a=an(th); return 10.0+.4*(k%2) if a<44 else lerp(10.3,6.2,(a-44)/16) if a<60 else 5.2
    def drop(th,k): a=an(th); return 0 if a<44 else lerp(.0,.075,(a-44)/20)+(.022 if k%2 else 0) if a<64 else .085+(.022 if k%2 else 0)+.012*min(1,(a-64)/60)
    shell(p,R,H0,hw,edge,'hair_f',.018,drop,puff=.005); d=math.radians
    for a,b,t,tp in((-58,-34,10.6,(-47,8.4)),(-38,-14,10.7,(-27,8.8)),(-18,6,10.8,(-9,9.15)),(2,24,10.8,(13,9.2)),(18,40,10.7,(29,9.0)),(34,58,10.6,(47,8.4))): lock(p,R,H0,hw,'hair_f',d(a),d(b),t+.1,(d(tp[0]),tp[1]),.0235)
def make(p,g,loc=(0,0,0),yaw=0,pose=None,scale=1):
    me=D.meshes.new(p.n); me.from_pydata(p.v,[],p.f); 
    for n in p.mats: me.materials.append(mat(n))
    uv=me.uv_layers.new(name='uv'); 
    for l,q in zip(uv.data,p.uv): l.uv=q
    for f,m,fl in zip(me.polygons,p.m,p.fl): f.material_index=m; f.use_smooth=not fl
    me.validate(); o=D.objects.new(p.n,me); sc=bpy.context.scene; sc.collection.objects.link(o)
    ad=D.armatures.new(p.n+'_rig'); ao=D.objects.new(p.n+'_rig',ad); sc.collection.objects.link(ao); bpy.context.view_layer.objects.active=ao; ao.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); CH,az,sx,L,hz,lx,ls=[g[k] for k in('CH','az','sx','L','hipz','lx','ls')]
    def bone(n,a,b,par=None): e=ad.edit_bones.new(n); e.head=a; e.tail=b; e.roll=0; e.parent=ad.edit_bones[par] if par else None
    bone('pelvis',(0,.01,hz+.06),(0,.01,hz+.17)); bone('spine',(0,.01,hz+.17),(0,.01,hz+.35),'pelvis'); bone('chest',(0,.01,hz+.35),(0,.02,CH-.09),'spine'); bone('neck',(0,.02,CH-.09),(0,.012,CH+.015),'chest'); bone('head',(0,.012,CH+.015),(0,.012,CH+.24),'neck')
    for s,A in((-1,'.R'),(1,'.L')):
        x=lambda d:s*(sx+d*L); bone('uarm'+A,(x(.02),.01,az),(x(.285),.01,az),'chest'); bone('farm'+A,(x(.285),.01,az),(x(.555),.01,az),'uarm'+A); bone('hand'+A,(x(.555),.01,az),(x(.645),.01,az),'farm'+A); bone('fing'+A,(x(.645),.01,az),(x(.72),.01,az),'hand'+A)
        bone('thigh'+A,(s*lx,.008,hz),(s*lx,.004,.505*ls),'pelvis'); bone('shin'+A,(s*lx,.004,.505*ls),(s*lx,.012,.085),'thigh'+A); bone('foot'+A,(s*lx,.012,.085),(s*lx,-.12,.03),'shin'+A)
    bpy.ops.object.mode_set(mode='OBJECT')
    vg={b.name:o.vertex_groups.new(name=b.name) for b in ad.bones}
    for i,w in enumerate(p.w):
        for k,q in w.items(): vg[k].add([i],q,'REPLACE')
    o.parent=ao; m=o.modifiers.new('rig','ARMATURE'); m.object=ao
    ao.location=loc; ao.rotation_euler=(0,0,yaw); ao.scale=(scale,)*3
    for n,e in (pose or {}).items():       # turns in degrees around the axes of the person: x nods forward, y tilts, z turns
        b=ao.pose.bones[n]; r=b.bone.matrix_local.to_3x3(); q=Euler([math.radians(v) for v in e],'XYZ').to_matrix(); b.rotation_mode='QUATERNION'; b.rotation_quaternion=(r.inverted()@q@r).to_quaternion()
    print(p.n,len(p.v),'points',sum(len(f)-2 for f in p.f),'triangles'); return ao,o
def shot(out,w,h,cam,to,ortho=None,lens=70,spp=24,bg=(.012,.013,.015)):
    sc=bpy.context.scene; c=D.cameras.new('c'); o=D.objects.new('c',c); sc.collection.objects.link(o); o.location=cam; o.rotation_euler=(Vector(to)-Vector(cam)).to_track_quat('-Z','Y').to_euler(); sc.camera=o
    if ortho: c.type='ORTHO'; c.ortho_scale=ortho
    else: c.lens=lens
    r=sc.render; r.engine='CYCLES'; r.resolution_x,r.resolution_y=w,h; r.film_transparent=False; sc.cycles.samples=spp; sc.cycles.use_denoising=True; sc.cycles.max_bounces=3; sc.view_settings.view_transform='Standard'; r.image_settings.file_format='PNG'; r.filepath=out; bpy.ops.render.render(write_still=True)
def studio():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; w=D.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.42,.44,.5,1); w.node_tree.nodes['Background'].inputs[1].default_value=.75
    lp=w.node_tree.nodes.new('ShaderNodeLightPath'); mx=w.node_tree.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.inputs[6].default_value=(.42,.44,.5,1); mx.inputs[7].default_value=(.017,.018,.021,1); w.node_tree.links.new(lp.outputs['Is Camera Ray'],mx.inputs[0]); w.node_tree.links.new(mx.outputs[2],w.node_tree.nodes['Background'].inputs[0])
    for loc,e in(((-2,-4,4),2.2),((3,-3,2),.7)): l=D.lights.new('s','SUN'); l.energy=e; l.angle=.3; o=D.objects.new('s',l); o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o)
if __name__=='__main__':
    from PIL import Image; import os; O='/home/claude/folk/o/'; os.makedirs(O,exist_ok=True); test=len(sys.argv)>1 and sys.argv[1]=='q'; F=1 if not test else .6
    for fem in(0,1):
        for hr in(1,0):
            if hr==0 and test: continue
            glb=not test and hr
            studio(); p,g=build(fem,hr); ao,o=make(p,g); k='mf'[fem]+str(hr); c=g['CH']+.115; f=lambda v:int(v*F)
            if hr: 
                for i,(x,y) in enumerate(((0,-6),(0,6),(-6,0),(-3.4,-5))): shot(O+k+f'_b{i}.png',f(900) if i<2 else f(520),f(900),(x,y,.92),(0,0,.90),1.95)
            if glb:
                for q in list(bpy.context.scene.objects):
                    q.select_set(q in(ao,o))
                bpy.ops.export_scene.gltf(filepath=O+('blank_woman' if fem else 'blank_man')+'.glb',use_selection=True)
            for i,(x,y) in enumerate(((0,-3),(-3,0),(0,3),(-1.7,-2.5))): shot(O+k+f'_h{i}.png',f(440),f(440),(x,y,c),(0,0,c),.44)
