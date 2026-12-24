# Everybody in Galactic Horizons, made out of the two blank people: python3 cast.py [name ...]  ->  o/<name>.glb
import folk; from folk import *; import inspect; sin,cos=math.sin,math.cos; B=lambda **k:k; rad=math.radians
SM=[(1.470,.066,.050,.062,.020),(1.452,.126,.060,.078,.016),(1.422,.174,.078,.090,.012),(1.355,.178,.106,.100,.006),(1.275,.168,.112,.098,.004),(1.190,.150,.100,.088,.004),(1.100,.138,.090,.080,.004),(1.030,.137,.086,.084,.004),(.960,.149,.088,.096,.004),(.890,.156,.088,.100,.004),(.830,.110,.066,.080,.004)][::-1]
SF=[(1.470,.056,.046,.060,.020),(1.452,.102,.054,.072,.016),(1.422,.138,.070,.082,.012),(1.355,.142,.098,.090,.006),(1.290,.137,.106,.086,.004),(1.215,.124,.088,.078,.004),(1.120,.111,.077,.070,.004),(1.035,.121,.079,.080,.004),(.960,.139,.083,.093,.004),(.890,.147,.083,.096,.004),(.830,.104,.062,.076,.004)][::-1]      # her heights are written as his, mz() makes them hers
HX=[1.]                                     # size of the head
def finish(p,c):                            # a child has a bigger head: grow it round the joint
    k=HX[0]
    if k!=1:
        for i,(v,w) in enumerate(zip(p.v,p.w)): q=1+(k-1)*w.get('head',0); p.v[i]=tuple(Vector(c)+(Vector(v)-Vector(c))*q)
def patch(p,sf,wf,v0,v1,a0,a1,nv,na,off,m,uv=(0,1,0,1),lip=-.004,cut=0.):     # a plate lying on the body: its edges go down into it
    b=len(p.v); n=na+3; P_=[]; two=len(inspect.signature(wf).parameters)>1
    for i in range(nv+3):
        for j in range(n):
            e=i in(0,nv+2) or j in(0,n-1); fi=min(1,max(0,(i-1)/nv)); fj=min(1,max(0,(j-1)/na)); c=cut*(abs(fj*2-1)**2)*(1-fi); v=lerp(v0,v1,fi+c); a=lerp(a0,a1,fj); q=sf(v,a,lip if e else off); p.v.append(tuple(q)); p.w.append(wf(v,a) if two else wf(v)); P_.append((q,(lerp(uv[0],uv[1],fj),lerp(uv[2],uv[3],fi)),sf(v,a,.2)-sf(v,a,0)))
    o_=n+1; fl=(P_[o_+n+1][0]-P_[o_][0]).cross(P_[o_+n][0]-P_[o_+1][0]).dot(P_[o_][2])<0
    for i in range(nv+2):
        for j in range(n-1): ix=[i*n+j,i*n+j+1,(i+1)*n+j+1,(i+1)*n+j]; ix=ix[::-1] if fl else ix; p.face([b+q for q in ix],[P_[q][1] for q in ix],m,True)
def block(p,c,h,w,m,uv=(0,1,0,1),tp=.86):
    hx,hy,hz=h; r=lambda z,k_:[Vector(c)+Vector((x*hx*k_,y*hy*k_,z*hz)) for x,y in((0,-1),(.75,-1),(1,-.6),(1,.6),(.75,1),(0,1),(-.75,1),(-1,.6),(-1,-.6),(-.75,-1))]; p.loft([r(-1,tp),r(-.78,1),r(.78,1),r(1,tp)],[w]*4,m,uv,True,True,True)
def rod(p,pts,rs,w,m,n=6,uv=(0,1,0,1),flat=True,cap=True):      # a tube through points
    pts=[Vector(q) for q in pts]; R=[]
    for i,q in enumerate(pts):
        d=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized(); a=d.cross(Vector((0,0,1)) if abs(d.z)<.8 else Vector((0,1,0))).normalized(); e=d.cross(a); r=rs[i] if isinstance(rs,(list,tuple)) else rs; R.append(ell(q,a*r,e*r,n))
    p.loft(R,w if isinstance(w,list) else [w]*len(R),m,uv,cap,cap,flat)
def ball(p,c,r,w,m,n=8,sq=1.,uv=(0,1,0,1)): p.loft([ell(Vector(c)+Vector((0,0,-cos(t)*r*sq)),(max(.001,sin(t))*r,0,0),(0,max(.001,sin(t))*r,0),n) for t in(.25,.8,1.57,2.34,2.9)],[w]*5,m,uv,True,True,True)
def body(C):
    def go(p,R,H0,hw,skin):
        k=C['k']; O=C.get('o',{}); fem=C.get('fem',0); W,Dp,LM=C['W'],C['D'],C['limb']; own=lambda n:n+'_'+k; M=own; q_=.86 if fem else 1; sx=(.118 if fem else .150)*C['sh']; ls_=.925 if fem else 1; ff=.92 if fem else 1; g=C.get('hand',.92 if fem else 1.06)
        mz=(lambda z:.77+(z-.83)*.922) if fem else (lambda z:z); AZ=mz(1.404); CH=1.372 if fem else 1.482; XL=.90 if fem else 1; roll=O.get('sleeve','full')!='full'
        S=[(z,w*(W if z<1.3 else C['sh']),f*Dp*(1+C.get('belly',0)*math.exp(-((z-1.10)/.13)**2)),b*Dp,y) for z,w,f,b,y in(SF if fem else SM)]; Zs=[q[0] for q in S]; at=lambda z:[float(np.interp(z,Zs,[q[i] for q in S])) for i in range(1,5)]
        def ts(z,a,off=0.): w,f,b,y=at(z); s_,c_=sin(a),cos(a); q=.80; return Vector((math.copysign(abs(s_)**q,s_)*(w+off),y-((f if c_>0 else b)+off)*math.copysign(abs(c_)**q,c_),mz(z)))
        def tw(z): t=(z-.83)/.64; return B(chest=1) if t>.60 else B(chest=.5,spine=.5) if t>.45 else B(spine=1) if t>.32 else B(spine=.5,pelvis=.5) if t>.20 else B(pelvis=1)
        N=18; rr=[[ts(z,2*pi*i/N) for i in range(N)] for z in Zs]
        for i in(0,1,N-1): rr[-1][i].z-=.024
        p.loft(rr,[tw(z) for z in Zs],M('torso'),(.5,1.5,0,1),True,True,vs=[(z-.83)/.64 for z in Zs]); ch=B(chest=1)
        if O.get('rig',1): patch(p,ts,tw,1.222,1.378,rad(-50),rad(50),4,6,.014,M('rig'),cut=.20)
        if O.get('pack',1):
            z0=mz(1.300); yb=.150*(.92 if fem else 1); block(p,(0,yb,z0),(.098*q_,.050,.120*q_),ch,M('gear'),(0,3,0,2))
            for s in(-1,1): block(p,(s*.070*q_,yb+.018,z0-.020),(.026,.044,.118*q_),ch,M('gear')); p.loft([ell((s*.070*q_,yb+.018,z0-.17*q_+.035*i),((.016,.026,.024)[i],0,0),(0,(.016,.026,.024)[i],0),8) for i in range(3)],[ch]*3,'soleb',(0,1,0,1),True,True,True)
        bz=O.get('belt',1.012)
        if bz:
            tl=O.get('slouch',0); rg=lambda z,o:[ts(z+(.012*sin(2*pi*i/N) if tl else 0),2*pi*i/N,o) for i in range(N)]; p.loft([rg(bz-.024,.0),rg(bz-.022,.010),rg(bz+.022,.010),rg(bz+.024,.0)],[tw(1.0)]*4,M('belt'),(.5,1.5,0,1),False,False,True,vs=[0,.05,.95,1])
            for a in O.get('pouch',(-52,112,-128)): q=ts(bz,rad(a),.022); block(p,q,(.030*q_,.024,.034*q_),tw(1.0),M('gear'))
        cl=O.get('collar','high')
        if cl:
            def col(z,rx,ry,dr): return [Vector((sin(a)*rx*q_,.022-cos(a)*ry*q_,mz(z)+(.050*(1-cos(a))/2-dr*max(0,cos(a))**6)*q_)) for a in(2*pi*i/N for i in range(N))]
            dr=.050 if cl=='open' else 0; ex=.012 if cl=='open' else 0; p.loft([col(1.436,.094,.088,dr*.4),col(1.470,.082+ex,.082+ex*.6,dr),col(1.480,.074+ex,.075+ex*.6,dr),col(1.440,.060,.062,dr*.5)],[ch]*4,M('collar'),(.5,1.5,0,1),False,False,True,vs=[0,.8,1,.1])
        # arms
        X=lambda d:sx+d*C['reach']*XL; end=.53 if not roll else O.get('cut',.275); so=O.get('wide',0)
        Q=[(-.045,.052,.048,-.034),(.015,.066,.060,-.020),(.085,.061,.060,-.009),(.180,.053,.054,0),(.255,.047,.048,0),(.285,.045,.046,0),(.320,.047,.046,0),(.390,.046,.044,0),(.480,.038,.036,0),(.535,.034,.031,0)]; Q=[(d,(a*LM+so*min(1,max(0,d+.05)*8))*q_,(b*LM+so*min(1,max(0,d+.05)*8))*q_,z*q_) for d,a,b,z in Q]; Ds=[q[0] for q in Q]; aq=lambda d:[float(np.interp(d,Ds,[q[i] for q in Q])) for i in(1,2,3)]
        X0={}
        for s in(-1,1):
            A='.R' if s<0 else '.L'; ua,fa,ha,fg='uarm'+A,'farm'+A,'hand'+A,'fing'+A
            def aw(d): return B(chest=1) if d<-.03 else B(chest=.65,**{ua:.35}) if d<.05 else B(chest=.2,**{ua:.8}) if d<.12 else B(**{ua:1}) if d<.23 else B(**{ua:.85,fa:.15}) if d<.27 else B(**{ua:.5,fa:.5}) if d<.30 else B(**{ua:.15,fa:.85}) if d<.35 else B(**{fa:1}) if d<.53 else B(**{fa:.5,ha:.5}) if d<.56 else B(**{ha:1})
            as_=lambda d,a,off=0.,s=s:Vector((s*X(d),.010+(aq(d)[0]+off)*sin(a),AZ+aq(d)[2]+(aq(d)[1]+off)*cos(a)))
            def tube(ds,offs,m,n=8,v=None,flat=False,c=(False,False)): p.loft([[as_(d,2*pi*i/n,o) for i in range(n)] for d,o in zip(ds,offs)],[aw(d) for d in ds],m,(.5,1.5,0,1),*c,flat,vs=v)
            sl=[d for d in Ds if d<end]+[end]; tube(sl,[0]*len(sl),M('arm'),10,[1-(d+.045)/.575 for d in sl]); tube([end-.002,end,end-.03],[0,-.003,-.012],M('arm'),10,[.06,.05,.02]) if so or roll else 0
            uo=B(chest=.12,**{ua:.88}); O.get('pads',1) and patch(p,lambda v,a,o:as_(v,a,o),lambda v:uo,-.012,.108,rad(-74),rad(74),3,4,.016,M('pad'),uv=(0,1,1,0),lip=.002)
            hk=O.get('hands','glove'); 
            if not roll and hk=='glove' and O.get('cuff',1): tube([.470,.474,.552,.556],[0,.009,.007,-.002],M('glove'),8,[.84,.86,.99,1],True)
            if k=='galiant': patch(p,as_,lambda v:B(**{fa:1}),.335,.445,rad(-44),rad(44),2,2,.013,'screen' if s>0 else M('pad'),uv=(1,0,0,1) if s>0 else (0,1,0,1))
            if roll:
                O.get('rolled',1) and tube([end-.039,end-.035,end+.017,end+.021],[0,.010,.012,-.002],M('arm'),10,[.50,.49,.47,.46],True); ds=[d for d in(.14,.20,.26,.285,.32,.39,.48,.545,.565) if d>end-.02]; tube(ds,[-.007 if d<.54 else -.0065 for d in ds],skin,8)
                O.get('wrap',0) and tube([.440,.443,.528,.532],[-.006,.003,.001,-.006],'wrap' if s>0 else M('gear'),8,[0,.1,.9,1],True)
            elif hk=='bare': tube([.50,.545,.565],[-.008,-.006,-.006],skin,8)
            hd=skin if hk=='bare' else M('glove'); hu=(0,.5,.4,0) if hk=='bare' else (0,1,.8,.2); Hh=B(**{ha:1}); e=lambda d,a,b_,dz,n=6:ell((s*X(d),.010,AZ+dz),(0,s*a*g,0),(0,0,-b_*g),n); p.loft([e(.548,.029,.024,0),e(.595,.042,.019,0),e(.650,.044,.0165,-.002)],[Hh]*3,hd,hu,False,True)
            for i in range(4):
                y=.010+(-.031+i*.0207)*g; l=[.066,.078,.074,.056][i]*g/1.06; r=.0108*g/1.06; kk=lambda d,g_,dz:ell((s*X(d),y,AZ+dz),(0,s*g_,0),(0,0,-g_*1.05),4,.5); F1=B(**{fg:1}); f=hd if hk=='glove' else skin
                if hk=='finger': p.loft([kk(.640,r*1.05,-.002),kk(.668,r*1.05,-.0035)],[Hh,F1],hd,(.1,.4,.1,.3),False,True)
                p.loft([kk(.642,r*.95,-.002),kk(.650+l*.55,r*.90,-.005),kk(.650+l,r*.60,-.011)],[Hh,F1,F1],f,(.1,.4,.05,.3),False,True)
            tb=[((.585,-.024,-.004),.0140),((.625,-.056,-.010),.0122),((.662,-.070,-.014),.0082)]; p.loft([ell((s*X(d),.010+y*g/1.06,AZ+z),(s*q*.7,q*.7,0),(0,0,-q),5) for (d,y,z),q in tb],[Hh]*3,hd,(.1,.4,.1,.4))
            X0[s]=dict(hand=lambda d,y=0.,z=0.,s=s:Vector((s*X(d),.010+y,AZ+z)),w=Hh,fw=B(**{fg:1}),as_=as_,aw=aw,uo=uo)
        # legs, knees, boots
        lx=(.078 if fem else .086)*W; lf=.92 if fem else 1; prf=[(.880,.080,.090),(.800,.085,.095),(.700,.075,.087),(.560,.061,.072),(.505,.059,.070),(.450,.057,.069),(.340,.058,.070),(.260,.050,.062)][::-1]; Lz=[q[0] for q in prf]; LL=O.get('leg',LM); short=O.get('shorts',0)
        for s in(-1,1):
            A='.R' if s<0 else '.L'; th,sh,ft='thigh'+A,'shin'+A,'foot'+A
            def lw(z): return B(pelvis=.7,**{th:.3}) if z>.86 else B(pelvis=.25,**{th:.75}) if z>.78 else B(**{th:1}) if z>.60 else B(**{th:.85,sh:.15}) if z>.53 else B(**{th:.5,sh:.5}) if z>.48 else B(**{th:.15,sh:.85}) if z>.44 else B(**{sh:1})
            def ls(z,a,off=0.): r=[(float(np.interp(z,Lz,[q[i] for q in prf]))*LL-(.010 if short and z<.555 else 0)+(.012 if short and z>=.555 else 0))*lf+off for i in(1,2)]; return Vector((s*(lx+.008*(1-z/.88)+r[0]*sin(a)),.008+(.006 if .1<z<.45 else 0)-r[1]*cos(a),z*ls_))
            Nl=10; tube=lambda zs,offs,m,v=None,fl=False:p.loft([[ls(z,2*pi*i/Nl,o) for i in range(Nl)] for z,o in zip(zs,offs)],[lw(z) for z in zs],m,(.5,1.5,0,1),False,False,fl,vs=v)
            zz=sorted(Lz+[.554,.556]) if short else Lz; tube(zz,[0]*len(zz),M('leg'),[(z-.26)/.62 for z in zz]); O.get('knees',1) and patch(p,ls,lambda v:B(**{sh:.7,th:.3}) if v>.49 else B(**{sh:1}),.440,.560,rad(-46),rad(46),3,2,.013,M('pad'),lip=.0)
            if O.get('boots','high')=='high': tube([.336,.332,.300,.200,.120,.060],[0,.012,.011,.006,.006,.008],M('boot'),[1,.97,.82,.5,.2,.05],True)
            else: tube([.30,.24,.16,.10,.060],[0,0,-.002,.002,.004] if not short else [.0,-.002,-.004,.0,.002],M('leg') if not short else M('boot'),[.08,.05,.03,.02,.01] if not short else [1,.97,.95,.9,.5],False); 
            if O.get('boots','high')=='low' and not short: tube([.150,.146,.10,.055],[0,.008,.006,.008],M('boot'),[1,.96,.6,.2],True)
            if s==O.get('thigh',0): tube([.672,.669,.641,.638],[0,.005,.005,0],'soleb',None,True); q=ls(.655,rad(92),.020); block(p,(q.x,q.y,q.z),(.024,.052*lf,.070*lf),B(**{th:1}),M('gear'))
            c=s*(lx+.010); z=1.12*lf
            def sr(y,wd,h,lo=0.): return [Vector((c+a*wd*z,y*z,b_*lf)) for a,b_ in((-.8,lo),(.8,lo),(1,lo+.026),(.92,lo+(h-lo)*.6),(.45,h),(-.45,h),(-.92,lo+(h-lo)*.6),(-1,lo+.026))]
            Y=[(.092,.032,.080,.004),(.074,.044,.110,0),(.010,.045,.112,0),(-.050,.048,.088,0),(-.112,.053,.066,0),(-.160,.048,.052,.002),(-.186,.030,.034,.008)]; b=len(p.f); p.loft([sr(*q) for q in Y],[B(**{ft:1})]*7,M('boot'),(0,1,.05,.5))
            for i in range(b,len(p.f)-2):
                if (i-b)%8 in(0,1,7): p.m[i]=p.mi('soleb')
        # what goes over it: jackets, coats, dresses. open: half of the gap at the front, in degrees
        def cs(fl): 
            def f(z,a,off=0.):
                if z>=.955: return ts(z,a,off)
                q=ts(.955,a,off); d=.955-z; o=Vector((sin(a),-cos(a),0)); return Vector((q.x,q.y,mz(z) if z>.83 else mz(.83)-(.83-z)*ls_))+o*d*fl
            return f
        def cw(z,a):
            if z>=.93: return tw(z)
            t=min(.86,(.93-z)/.30); l=.5+.5*math.copysign(min(1,abs(sin(a))*1.5),sin(a)); r=B(pelvis=1-t,**{'thigh.L':t*l,'thigh.R':t*(1-l)}); 
            if z<.45: c=min(.5,(.45-z)/.5); r={'pelvis':r['pelvis']*(1-c),'thigh.L':r['thigh.L']*(1-c),'thigh.R':r['thigh.R']*(1-c),'shin.L':c*l,'shin.R':c*(1-l)}
            return r
        for J in O.get('over',()): a=rad(J.get('open',9)); patch(p,cs(J.get('flare',.15)),cw,J['z0'],J['z1'],a,2*pi-a,J.get('n',7),18,J.get('off',.013),J['m'],uv=(1,0,0,1),lip=J.get('lip',.002))
        if O.get('dress'): f=cs(.215); zs=[.985,.93,.80,.60,.40,.20,.07]; p.loft([[f(z,2*pi*i/N,.012 if z>.95 else .016+(.010 if i%2 else 0)*(.98-z)) for i in range(N)] for z in zs]+[[f(.075,2*pi*i/N,-.03) for i in range(N)]],[[cw(z,2*pi*i/N) for i in range(N)] for z in zs]+[[cw(.07,2*pi*i/N) for i in range(N)]],M('dress'),(0,2,0,1),False,True,False,vs=[1,.94,.8,.6,.4,.18,.02,0])
        C['hair'](p,R,H0,hw)
        t=dict(ts=ts,tw=tw,cs=cs,cw=cw,mz=mz,hand=X0,H0=H0,hw=hw,R=R,AZ=AZ,q=q_,ch=ch,CH=CH,skin=skin)
        if C.get('extra'): C['extra'](p,t)
        finish(p,(0,.012,CH+.015)); return p,dict(fem=fem,CH=CH,az=AZ,sx=sx,L=C['reach']*XL,hipz=.80 if fem else .86,lx=lx,ls=ls_)
    return go
def spike(p,R,H0,hw,m,t,th,wd,d,ln,bend=(0,0,-.2),g=.010):   # a lock standing off the head: four sides, bent once, one point
    c=hsurf(R,t,rad(th),g); u=(c-Vector((0,.012,.125))).normalized(); d=Vector(d); d=(d+u*.6).normalized(); a=d.cross(Vector((0,0,1)) if abs(d.z)<.9 else Vector((0,1,0))).normalized(); e=d.cross(a).normalized(); b=len(p.v); c=c-u*.012
    mid=c+d*ln*.55; tip=c+(d+Vector(bend)).normalized()*ln*.55+d*ln*.45
    for o,k in((c,1),(mid,.62)):
        for q in(a,e*.62,-a,-e*.62): p.v.append(tuple(H0+o+q*wd*k)); p.w.append(hw)
    p.v.append(tuple(H0+tip)); p.w.append(hw)
    for i in range(4): j=(i+1)%4; p.face([b+i,b+j,b+4+j,b+4+i],[(i*.12,.95),(i*.12+.12,.95),(i*.12+.12,.5),(i*.12,.5)],m,True); p.face([b+4+i,b+4+j,b+8],[(i*.12,.5),(i*.12+.12,.5),(i*.12+.06,.1)],m,True)
def hair_g(p,R,H0,hw):                    # it falls into his eyes, mostly to one side
    H='hair_galiant'
    def edge(th,k): a=an(th); z=10.1 if a<48 else lerp(10.1,7.0,(a-48)/14) if a<62 else 6.6 if a<78 else lerp(8.6,8.2,(a-78)/20) if a<100 else lerp(5.2,2.0,min(1,(a-100)/45)); return z+(.5 if k%2 and a<78 else .7 if k%2 and a>120 else 0)
    shell(p,R,H0,hw,edge,H,.020,puff=.008); d=rad
    for a,b,t,tp in((-70,-46,10.4,(-66,7.2)),(-54,-28,10.6,(-52,8.0)),(-34,-6,10.8,(-36,7.9)),(-14,10,10.9,(-17,7.5)),(2,26,10.9,(3,8.5)),(18,42,10.7,(29,8.6)),(34,58,10.6,(50,8.0)),(48,72,10.4,(66,7.0))): lock(p,R,H0,hw,H,d(a),d(b),t,(d(tp[0]),tp[1]),.0235)
    for t,th,w,dr,l in((11.2,150,.024,(.2,.5,.45),.060),(11.4,-160,.024,(-.35,.5,.5),.055),(11.5,20,.020,(.35,-.35,.75),.048),(9.5,178,.030,(0,.8,-.2),.050),(8.5,140,.028,(.6,.5,-.4),.050),(8.5,-140,.028,(-.6,.5,-.4),.050),(6,165,.024,(.1,.5,-1),.050),(6,-165,.024,(-.1,.5,-1),.052),(5.6,130,.022,(.4,.3,-1),.046),(5.6,-130,.022,(-.4,.3,-1),.046)): spike(p,R,H0,hw,H,t,th,w,dr,l)
def hair_b(p,R,H0,hw):                    # it stands up, and has two white streaks from the forehead to the neck
    K='hair_badger'; W_='streak'; lock_b(p,R,H0,hw)
    def edge(th,k): a=an(th); z=(9.75 if a>12 else 10.0) if a<52 else lerp(9.7,8.0,(a-52)/12) if a<64 else 7.6 if a<78 else lerp(9.4,9.2,(a-78)/20) if a<100 else lerp(6.0,3.0,min(1,(a-100)/45)); return z+(.35 if k%2 and a>110 else 0)
    shell(p,R,H0,hw,edge,lambda th,v:W_ if 18<an(th)<44 and v<.86 or 143<an(th)<162 else K,.016,puff=.006)
    for t,th,w,dr,l,m in((10.1,2,.030,(.15,-.75,.62),.080,K),(10.0,-15,.024,(-.3,-.8,.30),.060,K),(10.1,17,.022,(.35,-.8,.25),.052,K),(10.1,32,.028,(.40,-.65,.68),.086,W_),(10.1,-32,.028,(-.45,-.65,.62),.080,W_),(9.9,55,.028,(.8,-.45,.30),.064,K),(9.9,-55,.028,(-.8,-.45,.30),.066,K),(9.0,68,.020,(.7,-.5,-.35),.040,K),(9.0,-68,.020,(-.7,-.5,-.35),.040,K),
        (10.9,14,.030,(.2,-.4,.9),.086,K),(10.9,-16,.030,(-.25,-.4,.9),.080,K),
        (11.6,0,.032,(.05,-.05,1),.076,K),(11.4,40,.028,(.45,0,.9),.080,W_),(11.4,-40,.028,(-.45,0,.9),.074,W_),(11.2,85,.030,(.85,.1,.55),.074,K),(11.2,-85,.030,(-.85,.1,.55),.076,K),(11.5,180,.034,(0,.55,.85),.086,K),(11.3,150,.028,(.35,.6,.75),.080,W_),(11.3,-150,.028,(-.35,.6,.75),.084,W_),
        (9.6,90,.026,(1,.2,.1),.050,K),(9.6,-90,.026,(-1,.2,.1),.052,K),(9.6,120,.030,(.8,.6,.2),.066,K),(9.6,-120,.030,(-.8,.6,.2),.064,K),(9.4,180,.032,(0,1,.2),.074,K),(9.3,152,.027,(.4,.9,.15),.070,W_),(9.3,-152,.027,(-.4,.9,.15),.072,W_),(7.2,180,.028,(0,1,-.35),.056,K),(7.2,150,.025,(.4,.8,-.35),.056,W_),(7.2,-150,.025,(-.4,.8,-.35),.056,W_),(7.0,122,.026,(.8,.5,-.3),.046,K),(7.0,-122,.026,(-.8,.5,-.3),.048,K),(5.0,165,.022,(.1,.6,-.9),.040,K),(5.0,-165,.022,(-.1,.6,-.9),.040,K)): spike(p,R,H0,hw,m,t,th,w,dr,l)
def lock_b(p,R,H0,hw): d=rad; [lock(p,R,H0,hw,'hair_badger',d(a),d(b),t,(d(q),u),.018) for a,b,t,q,u in((-24,-6,10.2,-20,9.15),(4,18,10.2,15,9.45))]
def face_g(q,i,j): low=1-min(1,max(0,q[2]-20)/75); q[0]*=.975-.03*low
def face_b(q,i,j): low=1-min(1,max(0,q[2]-15)/90); fr=j<6; q[0]*=1.02+.075*low*fr; q[1]-=1.5*low if j<3 and i>0 else 0

# ---------------------------------------------------------------- hair, hats and things for the others
def hs(z,th,off=0.):                        # a point on the face: z in mm up from the chin, th from the front
    k=HS*(.955 if FEM[0] else 1)/1000; d=Vector((sin(th),-cos(th),0)); o=Vector((0,.004,z*k)); q=tree(FEM[0]).ray_cast(o+d*.3,-d)[0]; return (q or o+d*.05)+d*off
def bun(p,H0,hw,m,c,r): ball(p,H0+Vector(c),r,hw,m,8,.9,(0,2,0,1)); [spike0(p,H0+Vector(c),hw,m,Vector((cos(a),.3,sin(a))),r*.95,r*.4,r*.55) for a in(.4,1.9,3.6,5.2)]
def spike0(p,c,hw,m,d,o,wd,ln):
    d=d.normalized(); a=d.cross(Vector((0,0,1)) if abs(d.z)<.9 else Vector((0,1,0))).normalized(); e=d.cross(a); b=len(p.v); c=c+d*o*.7
    for q in(a,e*.6,-a,-e*.6): p.v.append(tuple(c+q*wd)); p.w.append(hw)
    p.v.append(tuple(c+d*ln)); p.w.append(hw)
    for i in range(4): p.face([b+i,b+(i+1)%4,b+4],[(i*.12,.9),(i*.12+.12,.9),(i*.12+.06,.1)],m,True)
def fringe(p,R,H0,hw,m,L,g=.0225): [lock(p,R,H0,hw,m,rad(a),rad(b),t,(rad(q),u),g) for a,b,t,q,u in L]
def hair_tova(p,R,H0,hw):                   # a short red mess that goes everywhere
    H='hair_tova'
    def edge(th,k): a=an(th); return 10.0+.4*(k%2) if a<44 else lerp(10.3,6.6,(a-44)/16) if a<60 else 5.6
    def drop(th,k): a=an(th); return 0 if a<44 else lerp(.0,.050,(a-44)/20) if a<64 else .052+(.018 if k%2 else 0)
    shell(p,R,H0,hw,edge,H,.022,drop,puff=.010); fringe(p,R,H0,hw,H,((-60,-34,10.6,-62,8.3),(-40,-12,10.8,-40,8.9),(-20,6,10.9,-24,9.2),(-2,22,10.9,8,9.35),(16,42,10.7,36,8.9),(36,60,10.6,56,8.2)),.026)
    for t,th,w,dr,l in((4.6,75,.028,(1,-.2,-.5),.060),(4.6,-75,.028,(-1,-.2,-.5),.064),(4.2,105,.030,(1,.4,-.4),.064),(4.2,-105,.030,(-1,.4,-.4),.060),(4.0,140,.030,(.7,.9,-.4),.062),(4.0,-140,.030,(-.7,.9,-.4),.066),(4.0,178,.032,(0,1,-.5),.064),(7.5,120,.030,(1,.6,.1),.056),(7.5,-120,.030,(-1,.6,.1),.052),(8.5,175,.032,(.1,1,.2),.056),(11.3,30,.024,(.5,-.2,.9),.058),(11.5,-50,.024,(-.7,0,.7),.052),(11.4,170,.026,(-.2,.7,.8),.058)): spike(p,R,H0,hw,H,t,th,w,dr,l)
def hair_rin(p,R,H0,hw):                    # not one hair out of place
    H='hair_rin'
    def edge(th,k): a=an(th); return 10.3 if a<48 else lerp(10.3,7.6,(a-48)/14) if a<62 else 7.4 if a<80 else 8.4 if a<100 else lerp(6.0,3.6,min(1,(a-100)/45))
    shell(p,R,H0,hw,edge,H,.013,puff=.004); fringe(p,R,H0,hw,H,((-44,-18,10.8,-46,8.7),(-26,-2,10.9,-30,9.0),(2,20,10.9,16,9.3),(14,34,10.8,32,9.0),(28,50,10.7,50,8.6)),.019)
    for s in(-1,1): q=[H0+hs(z,rad(s*r),o) for z,r,o in((128,66,.010),(96,72,.010),(50,70,.014),(14,62,.022))]; rod(p,q,[.013,.012,.010,.002],hw,H,4)
    c=H0+Vector((0,.100,.228)); ball(p,c,.026,hw,H,8); rod(p,[c+Vector((0,.010,.004)),c+Vector((0,.030,.008))],[.021,.021],hw,'collar_rin',8,(0,1,.4,.6)); q=[c+Vector(v) for v in((0,.022,.006),(0,.062,.004),(0,.088,-.050),(.004,.088,-.130),(-.004,.074,-.210),(.004,.066,-.285),(0,.070,-.330))]; rod(p,q,[.017,.028,.034,.034,.029,.020,.002],[hw,hw,hw,B(head=.8,neck=.2),B(head=.6,chest=.4),B(head=.4,chest=.6),B(head=.3,chest=.7)],H,8,(0,2,1,0))
def curls(p,R,H0,hw,m,rows,r,seed,g):
    rn=np.random.RandomState(seed)
    for t,a0,a1,n in rows:
        for i in range(n): th=rad(lerp(a0,a1,(i+.5)/n)+rn.uniform(-5,5)); c=hsurf(R,min(11.9,t+rn.uniform(-.15,.15)),th,g); ball(p,H0+c,r*rn.uniform(.85,1.2),hw,m,5,.85,(rn.rand(),rn.rand()+.6,.2,1))
def hair_milo(p,R,H0,hw):                   # curls
    H='hair_milo'
    def edge(th,k): a=an(th); return 10.2 if a<50 else lerp(10.2,8.0,(a-50)/14) if a<64 else 8.0 if a<78 else 9.2 if a<100 else lerp(6.4,3.6,min(1,(a-100)/45))
    shell(p,R,H0,hw,edge,H,.012,puff=.012); curls(p,R,H0,hw,H,((10.1,-58,58,7),(10.9,-80,80,7),(11.5,-180,180,7),(10.4,95,265,7),(9.0,100,260,7),(7.4,108,252,6),(5.6,115,245,5)),.027,3,.012); ball(p,H0+Vector((0,.01,.236)),.044,hw,H,7)
def hair_osk(p,R,H0,hw):                    # short, and flat on top: he used a ruler
    H='hair_osk'
    def edge(th,k): a=an(th); return 10.4 if a<56 else lerp(10.4,8.2,(a-56)/8) if a<64 else 8.0 if a<80 else 9.2 if a<100 else lerp(6.6,4.2,min(1,(a-100)/40))
    shell(p,R,H0,hw,edge,H,.007,puff=.002); z=H0.z; n=14; r=lambda h,x,yf,yb:[Vector((sin(a)*x,(H0.y+.010)-(yf if cos(a)>0 else yb)*math.copysign(abs(cos(a))**.8,cos(a)),z+h)) for a in(2*pi*i/n for i in range(n))]; p.loft([r(.178,.076,.090,.094),r(.215,.076,.090,.092),r(.250,.079,.093,.090),r(.260,.072,.086,.082)],[hw]*4,H,(0,3,0,1),False,True,True)
def cap(p,H0,hw,k,s=1.):                    # a peaked cap
    n=16; r=lambda z,x,y,tl:[H0+Vector((sin(a)*x*s,.006-cos(a)*y*s,(z+tl*cos(a))*s)) for a in(2*pi*i/n for i in range(n))]; p.loft([r(.158,.080,.092,.004),r(.156,.090,.104,.004),r(.190,.093,.107,.006),r(.200,.096,.110,.008),r(.240,.124,.134,.020),r(.254,.120,.130,.020),r(.262,.070,.080,.012)],[hw]*7,'cap_'+k,(.5,1.5,0,1),False,True,True,vs=[0,.04,.40,.44,.75,.85,1])
    def v(q,a,o): return H0+Vector((sin(a)*(.092+q*.72)*s,(.006-cos(a)*(.102+q))*s,(.164-q*.55-(1-cos(a))*.012+o)*s))
    patch(p,v,lambda q:hw,0,.056,rad(-58),rad(58),2,8,.003,'visor_'+k,uv=(0,1,1,0),lip=-.002)
def side(k,g,low=3.0): return lambda p,R,H0,hw:shell(p,R,H0,hw,lambda th,j:(lambda a:10.6 if a<54 else lerp(10.6,7.4,(a-54)/10) if a<64 else 7.0 if a<80 else 9.0 if a<100 else lerp(6.4,low,min(1,(a-100)/40)))(an(th)),'hair_'+k,g,puff=.0)
def hair_instructor(p,R,H0,hw): side('instructor',.009)(p,R,H0,hw); cap(p,H0,hw,'instructor')
def hair_command(p,R,H0,hw): side('command',.012,2.6)(p,R,H0,hw); cap(p,H0,hw,'command',.965); bun(p,H0,hw,'hair_command',(0,.122,.070),.037)
def hair_marigold(p,R,H0,hw):
    H='hair_marigold'
    def edge(th,k): a=an(th); return 10.2 if a<46 else lerp(10.2,6.8,(a-46)/16) if a<62 else 6.4+.3*(k%2) if a<100 else lerp(6.0,3.0,min(1,(a-100)/45))
    shell(p,R,H0,hw,edge,H,.019,puff=.010); bun(p,H0,hw,H,(.004,.085,.262),.050); fringe(p,R,H0,hw,H,((-52,-26,10.6,-60,8.0),(-34,-8,10.8,-44,8.6),(20,44,10.7,52,8.3),(38,60,10.6,62,7.4)),.024)
    n=24; r=lambda t0,g:[H0+hsurf(R,t0+(.0 if an(2*pi*i/n)<90 else -(an(2*pi*i/n)-90)/90*2.3),2*pi*i/n,g) for i in range(n)]; p.loft([r(10.35,.020),r(10.40,.031),r(10.95,.034),r(11.02,.022)],[hw]*4,'scarf',(0,5,0,1),False,False,True)
def hair_kid(p,R,H0,hw):
    H='hair_kid'
    def edge(th,k): a=an(th); return 10.0+.4*(k%2) if a<50 else lerp(10.0,7.0,(a-50)/14) if a<64 else 6.8 if a<78 else 8.4 if a<100 else lerp(5.4,2.6,min(1,(a-100)/45))
    shell(p,R,H0,hw,edge,H,.020,puff=.009); fringe(p,R,H0,hw,H,((-62,-36,10.5,-54,8.6),(-42,-16,10.7,-26,9.2),(-20,4,10.8,-14,9.0),(0,22,10.8,16,9.3),(16,42,10.7,24,8.9),(36,60,10.5,54,8.7)),.024)
    for t,th,w,dr,l in((11.6,150,.022,(.3,.3,1),.078),(11.5,-165,.022,(-.5,.3,.9),.062),(10.6,95,.026,(1,.1,.3),.052),(10.4,-100,.026,(-1,.2,.3),.056),(9,175,.030,(0,1,.1),.052),(6,140,.026,(.6,.7,-.5),.046),(6,-140,.026,(-.6,.7,-.5),.046)): spike(p,R,H0,hw,H,t,th,w,dr,l)
def hair_gran(p,R,H0,hw):
    H='hair_gran'
    def edge(th,k): a=an(th); return 10.4 if a<46 else lerp(10.4,7.6,(a-46)/16) if a<62 else 7.0 if a<100 else lerp(6.0,3.0,min(1,(a-100)/45))
    shell(p,R,H0,hw,edge,H,.022,puff=.010); bun(p,H0,hw,H,(0,.062,.268),.044); rod(p,[H0+Vector((-.066,.052,.285)),H0+Vector((.066,.072,.262))],.0035,hw,'frame_gold',5); fringe(p,R,H0,hw,H,((-40,-6,10.9,-52,8.9),(2,40,10.9,54,8.8)),.024)
def hair_dock(p,R,H0,hw):                   # what is left of it is under the bandana. The rest went to his chin
    side('dock',.012,2.4)(p,R,H0,hw); H='hair_dock'; n=24; f=lambda th:(lambda a:9.9 if a<60 else lerp(9.9,8.6,min(1,(a-60)/60)))(an(th)); shell(p,R,H0,hw,lambda th,k:f(th),'bandana',.018,puff=.004)
    for d in((.45,.8,-.45),(-.35,.8,-.75)): c=H0+Vector((0,.112,.118)); rod(p,[c,c+Vector(d)*.05,c+Vector(d)*.105],[.012,.020,.004],hw,'bandana',4)
    patch(p,lambda z,a,o:H0+hs(z,a,o),lambda z:hw,3,29,rad(-64),rad(64),3,10,.015,H,uv=(0,3,.2,.9),lip=-.004)
    for s in(-1,1): patch(p,lambda z,a,o:H0+hs(z,a,o),lambda z:hw,20,84,rad(s*58),rad(s*80),4,2,.011,H,uv=(0,.6,.1,.9),lip=-.003); patch(p,lambda z,a,o:H0+hs(z,a,o),lambda z:hw,41.5,49,rad(s*1),rad(s*27),1,3,.009,H,uv=(0,.6,.5,.9),lip=-.002)
    for a,l,w in((-52,.034,.020),(-34,.044,.022),(-14,.056,.024),(6,.060,.024),(26,.048,.022),(46,.036,.020)): q=hs(10,rad(a),.004); spike0(p,H0+q,hw,H,Vector((sin(rad(a))*.45,-.35,-1)),0,w,l)
def glasses(p,t,m,z=101.,r=.0215,half=False,dn=0.):
    H0,hw=t['H0'],t['hw']; k=HS*(.955 if FEM[0] else 1)/1000; y=-.104*(.98 if FEM[0] else 1)
    for s in(-1,1):
        c=H0+Vector((s*.0385,y,(z-dn)*k)); n=10; A=[2*pi*i/n for i in range(n)]; ro=lambda q,dy:[c+Vector((cos(a)*r*q*1.12,dy+abs(cos(a))*0+max(0,s*cos(a))*.010,(sin(a) if not(half and sin(a)>.2) else .2)*r*q*(1 if not half else .95))) for a in A]; L=[ro(1.0,0),ro(1.13,-.002),ro(1.13,.004),ro(1.0,.004)]; p.loft([[L[i][j] for i in range(4)] for j in list(range(n))+[0]],[hw]*(n+1),m,(0,1,0,1),False,False,True)
        e=c+Vector((s*r*1.15,.010,.003)); rod(p,[e,H0+Vector((s*.078,-.030,(z+4)*k)),H0+Vector((s*.082,.010,(z+5)*k))],.0022,hw,m,4)
    rod(p,[H0+Vector((-.016,y-.001,(z-dn+2)*k)),H0+Vector((.016,y-.001,(z-dn+2)*k))],.0022,hw,m,4)
# things they carry. In the hand: x goes to the fingertips, the palm looks down (-z)
def x_tova(p,t):                            # the sleeves of her suit, tied in front
    ts,tw,cw,mz=t['ts'],t['tw'],t['cw'],t['mz']; n=18; rg=lambda z,o:[ts(z+.010*sin(2*pi*i/n*3),2*pi*i/n,o+(.006 if i%2 else 0)) for i in range(n)]; p.loft([rg(.985,.004),rg(.995,.022),rg(1.035,.024),rg(1.060,.006)],[tw(1.0)]*4,'tied_tova',(0,4,0,1),False,False,True)
    c=ts(1.01,0,.030); ball(p,c,.026,tw(.96),'tied_tova',7)
    for s,l in((-1,.20),(1,.235)): rod(p,[c,c+Vector((s*.030,-.012,-.040)),c+Vector((s*.052,-.004,-.120)),c+Vector((s*.060,.012,-l))],[.016,.026,.030,.027],[tw(.96),cw(.90,s*.8),cw(.84,s*.9),cw(.76,s*.9)],'tied_tova',7,(0,1,1,0))
def x_rin(p,t):                             # three cards. There should be two
    if '-g' in sys.argv: return
    h=t['hand'][-1]
    for i,a in enumerate((-20,2,24)):
        c=h['hand'](.768,-.006*i+.004,-.022-.0025*i); u=Vector((-cos(rad(a)),-sin(rad(a)),0)); v=Vector((sin(rad(a)),-cos(rad(a)),0)); b=len(p.v)
        for z in(0,-.0016):
            for x,y in((-1,-1),(1,-1),(1,1),(-1,1)): p.v.append(tuple(c+u*x*.040+v*y*.028+Vector((0,0,z)))); p.w.append(h['w'])
        p.face([b,b+1,b+2,b+3],[(0,0),(0,1),(1,1),(1,0)],'card',True); p.face([b+7,b+6,b+5,b+4],[(1,0),(1,1),(0,1),(0,0)],'card',True)
def x_milo(p,t):                            # goggles, up on his curls
    H0,hw,R=t['H0'],t['hw'],t['R']; n=20; r=lambda o,d:[H0+hsurf(R,10.55+d-(0 if an(2*pi*i/n)<80 else (an(2*pi*i/n)-80)/100*1.8),2*pi*i/n,o) for i in range(n)]; p.loft([r(.030,-.16),r(.036,-.14),r(.036,.14),r(.030,.16)],[hw]*4,'strap',(0,4,0,1),False,False,True); patch(p,lambda v,a,o:H0+hsurf(R,v,a,.030+o),lambda v:hw,10.15,11.05,rad(-34),rad(34),2,6,.022,'goggle',lip=.0)
    q=t['cs'](.1); n=18; ch=t['ch']; col=lambda z,rx,ry,dr:[Vector((sin(a)*rx,.022-cos(a)*ry,z+.045*(1-cos(a))/2-dr*max(0,cos(a))**6)) for a in(2*pi*i/n for i in range(n))]; p.loft([col(1.430,.112,.104,.02),col(1.462,.106,.098,.055),col(1.470,.096,.090,.055),col(1.430,.080,.080,.03)],[ch]*4,'collar_badger',(.5,1.5,0,1),False,False,True,vs=[0,.8,1,.1])
def x_osk(p,t): glasses(p,t,'frame')
def coatbits(k,mou):
    def f(p,t):
        for s in(-1,1): h=t['hand'][s]; patch(p,h['as_'],lambda v:h['uo'],-.030,.066,rad(-40),rad(40),2,3,.013,'epau_'+k,uv=(0,1,0,1),lip=.001)
        if mou:
            H0,hw=t['H0'],t['hw']
            for s in(-1,1): patch(p,lambda z,a,o:H0+hs(z,a,o),lambda z:hw,42,50,rad(s*1),rad(s*24),1,3,.0085,'hair_'+k,uv=(0,.5,.6,.95),lip=-.002); q=H0+hs(44,rad(s*22),.004); spike0(p,q,hw,'hair_'+k,Vector((s*1,-.1,-.35)),0,.007,.020)
        else: H0,hw=t['H0'],t['hw']; k_=HS*.955; c=H0+Vector((.074*k_,.006,.094*k_)); ball(p,c,.013,hw,'visor_'+k,6); rod(p,[c,c+Vector((.002,-.045,-.022)),c+Vector((-.016,-.082,-.040))],[.003,.0025,.004],hw,'visor_'+k,4)      # she is always on the radio
    return f
def x_marigold(p,t):                        # soup
    if '-g' in sys.argv: return             # in the scenes their hands are for talking
    h=t['hand'][1]; w=h['w']; c=h['hand'](.640,.0,-.030); r=lambda z,q:ell(c+Vector((0,0,-z)),(q,0,0),(0,q,0),12); p.loft([r(0,.034),r(.004,.048),r(.030,.076),r(.052,.084),r(.053,.078),r(.040,.072)],[w]*6,'bowl',(0,2,0,1),True,False,True); p.loft([r(.039,.074),r(.0391,.001)],[w]*2,'soup',(0,1,0,1),False,True,True); rod(p,[c+Vector((.02,.02,-.036)),c+Vector((-.03,.075,-.085)),c+Vector((-.045,.100,-.105))],[.005,.004,.006],w,'steel',5)
def x_kid(p,t):                             # a hood, and a wooden Comet
    n=16; ch=t['ch']; col=lambda z,rx,ry,b,dr=0:[Vector((sin(a)*rx,.026-(ry if cos(a)>0 else ry+b)*cos(a),z+.030*(1-cos(a))/2-dr*max(0,cos(a))**6)) for a in(2*pi*i/n for i in range(n))]; p.loft([col(1.405,.126,.098,.04),col(1.445,.128,.100,.085),col(1.478,.108,.092,.070,.02),col(1.470,.086,.080,.02,.02),col(1.430,.070,.070,0)],[ch]*5,'hood_kid',(0,2,0,1),False,False,True)
    h=t['hand'][-1]; w=h['w']; K_=1.55; c=h['hand'](.690,0,-.050); a=Vector((-1,0,0))*K_; L=Vector((0,-1,0))*K_; rod(p,[c-a*.085,c-a*.06,c+a*.03,c+a*.105],[.020,.030,.026,.004],w,'toy',6)
    for s in(-1,1): b=len(p.v); q=[c+a*.045+L*s*.012,c-a*.060+L*s*.012,c-a*.105+L*s*.098,c-a*.050+L*s*.075]; [(p.v.append(tuple(v+Vector((0,0,z)))),p.w.append(w)) for z in(.007,-.007) for v in q]; F=[[0,1,2,3],[7,6,5,4]]+[[i,i+4,(i+1)%4+4,(i+1)%4] for i in range(4)]; [p.face([b+i for i in (f if s>0 else f[::-1])],[(.2,.3),(.8,.3),(.8,.7),(.2,.7)],'toy',True) for f in F]
def x_gran(p,t):                            # her shawl and her lamp
    ts,tw,ch=t['ts'],t['tw'],t['ch']; n=18
    def r(z,o,dz,fr): return [ts(z+dz*(.5+.5*cos(a))**2*fr,a,o)+Vector((sin(a)*.016,0,0)) for a in(2*pi*i/n for i in range(n))]
    p.loft([r(1.462,.004,0,1),r(1.450,.012,-.01,1),r(1.405,.020,-.02,1),r(1.330,.020,-.07,1),r(1.235,.026,-.15,1),r(1.230,.016,-.15,1)],[ch]*6,'shawl',(0,3,0,1),False,False,False,vs=[1,.92,.7,.4,.03,0]); c=ts(1.39,0,.030); block(p,c,(.014,.008,.014),ch,'frame_gold')
    glasses(p,t,'frame_gold',94.,.0175,True,3.)
    if '-g' in sys.argv: return
    h=t['hand'][-1]; w=h['w']; o=h['hand'](.690,0,-.020); s=Vector((-1,0,0)); q=lambda d,r_,k_=6:ell(o+s*d,(0,r_,0),(0,0,r_),k_); rod(p,[o+Vector((0,-.034,0))+s*.045,o+Vector((0,-.026,0)),o+Vector((0,.026,0)),o+Vector((0,.034,0))+s*.045],.0035,w,'iron',4); p.loft([q(.030,.010),q(.050,.046),q(.062,.048),q(.064,.038)],[w]*4,'iron',(0,1,0,1),True,True,True); p.loft([q(.064,.030),q(.090,.037),q(.125,.037),q(.146,.030)],[w]*4,'lampglow',(0,1,0,1),True,True,True); p.loft([q(.146,.040),q(.150,.050),q(.168,.050),q(.172,.040)],[w]*4,'iron',(0,1,0,1),True,True,True)
    for i in range(4): a=pi/2*i+.78; d=Vector((0,cos(a)*.042,sin(a)*.042)); rod(p,[o+s*.060+d,o+s*.150+d],.003,w,'iron',4)
def x_dock(p,t):                            # a spanner as long as his arm
    h=t['hand'][-1]; w=h['w']; o=h['hand'](.655,0,-.028); d=Vector((-.93,-.36,0)).normalized(); e=Vector((.36,-.93,0)).normalized(); rod(p,[o-d*.09,o+d*.05,o+d*.25],[.013,.011,.014],w,'steel',6)
    for s in(-1,1): rod(p,[o+d*.24,o+d*.275+e*s*.030,o+d*.325+e*s*.028],[.014,.016,.008],w,'steel',5)
    rod(p,[o-d*.085,o-d*.115],[.024,.022],w,'steel',8)
lowf=lambda q,n:1-min(1,max(0,q[2]-15)/n)
def F(w=1.,jaw=0.,chin=0.,nose=0.,cheek=0.):
    def f(q,i,j):
        l=lowf(q,80); q[0]*=w+jaw*l+cheek*math.exp(-((q[2]-60)/22)**2)*(j<6); q[2]+=chin*l**3*(j<6)
        if 5<=i<=7 and j==0: q[1]-=nose
        if i==6 and j==1: q[0]*=1+nose*.05
    return f
mk=lambda k,**a:dict(dict(k=k,fem=0,W=1.,D=1.,sh=1.,limb=1.,reach=1.),**a)
NS=dict(rig=0,pack=0,pads=0,knees=0,pouch=())
CAST=dict(
 galiant=mk('galiant',W=.93,D=.94,sh=.94,limb=.94,reach=.97,face=face_g,hair=hair_g,o=dict(thigh=1)),
 badger=mk('badger',W=1.05,D=1.05,sh=1.08,face=face_b,hair=hair_b,o=dict(collar='open',sleeve='roll',hands='finger',wrap=1,belt=.985,slouch=1,pouch=(58,-100,130),thigh=-1)),
 tova=mk('tova',fem=1,face=F(1.0,-.01),hair=hair_tova,extra=x_tova,o=dict(NS,belt=0,collar=0,sleeve='short',cut=.155,rolled=0,hands='finger',knees=1)),
 rin=mk('rin',fem=1,W=.97,sh=.97,limb=.95,face=F(.975,-.03),hair=hair_rin,extra=x_rin,o=dict(rig=0,pack=1,pouch=(-60,115),knees=1,thigh=1)),
 milo=mk('milo',W=.94,D=.96,sh=.96,limb=.98,reach=.96,face=F(1.01,.01,5,-2,.03),hair=hair_milo,extra=x_milo,o=dict(NS,belt=0,collar='high',wide=.011,cuff=0,knees=1,leg=.94,over=[dict(z0=.965,z1=1.435,open=17,off=.030,flare=.1,m='jacket_milo',lip=.010)])),
 osk=mk('osk',W=.97,D=.97,sh=1.0,limb=.95,reach=1.03,face=F(.985,.02,0,1.5),hair=hair_osk,extra=x_osk,o=dict(pouch=(-52,-84,52,84),thigh=-1)),
 instructor=mk('instructor',W=1.04,D=1.06,sh=1.03,limb=1.02,belly=.14,face=F(1.03,.05,0,4),hair=hair_instructor,extra=coatbits('instructor',1),o=dict(NS,belt=0,collar='high',cuff=0,wide=.004,over=[dict(z0=.46,z1=1.440,open=5,off=.016,flare=.17,n=10,m='coat_instructor')])),
 command=mk('command',fem=1,W=1.0,sh=1.06,limb=.98,face=F(.965,.01,0,2),hair=hair_command,extra=coatbits('command',0),o=dict(NS,belt=0,collar='high',cuff=0,wide=.003,over=[dict(z0=.40,z1=1.440,open=5,off=.015,flare=.20,n=10,m='coat_command')])),
 marigold=mk('marigold',fem=1,W=1.10,D=1.10,sh=1.05,limb=1.08,belly=.10,face=F(1.02,.035,0,1.5,.02),hair=hair_marigold,extra=x_marigold,o=dict(NS,belt=0,collar='high',sleeve='roll',cut=.30,hands='bare',boots='high',over=[dict(z0=.985,z1=1.430,open=24,off=.020,flare=.2,m='jacket_marigold',lip=.006)])),
 kid=mk('kid',W=.90,D=1.0,sh=.80,limb=.94,reach=.84,hand=1.10,head=1.50,face=F(1.03,.03,9,-6,.05),hair=hair_kid,extra=x_kid,o=dict(NS,belt=0,collar=0,wide=.012,cuff=0,hands='bare',shorts=1,boots='low',leg=.92,over=[dict(z0=.90,z1=1.10,open=-1,off=.018,flare=.10,n=3,m='hood_kid',lip=.004)])),
 gran=mk('gran',fem=1,W=1.08,D=1.12,sh=.94,limb=1.0,belly=.12,face=F(1.0,.05,0,4,-.01),hair=hair_gran,extra=x_gran,o=dict(NS,belt=0,collar='high',hands='bare',boots='low',dress=1)),
 dock=mk('dock',W=1.24,D=1.24,sh=1.16,limb=1.20,belly=.28,hand=1.22,face=F(1.05,.10,0,5),hair=hair_dock,extra=x_dock,o=dict(NS,belt=0,collar='open',sleeve='roll',cut=.20,hands='glove',boots='high',knees=1,leg=1.12)))
# the two of them at eight, and people without a name: three grown ups and a child, whose clothes change colour in the game (folk.js)
def x_hood(k): return lambda p,t:hoodof(p,t,'hood_'+k)
def hoodof(p,t,m):
    n=16; ch=t['ch']; col=lambda z,rx,ry,b,dr=0:[Vector((sin(a)*rx,.026-(ry if cos(a)>0 else ry+b)*cos(a),z+.030*(1-cos(a))/2-dr*max(0,cos(a))**6)) for a in(2*pi*i/n for i in range(n))]; p.loft([col(1.405,.126,.098,.04),col(1.445,.128,.100,.085),col(1.478,.108,.092,.070,.02),col(1.470,.086,.080,.02,.02),col(1.430,.070,.070,0)],[ch]*5,m,(0,2,0,1),False,False,True)
def hair_bk(p,R,H0,hw): hair_b(p,R,H0,hw)
def kidof(k,hair,**a): return mk(k,**dict(dict(W=.90,D=1.0,sh=.80,limb=.94,reach=.84,hand=1.10,head=1.50,face=F(1.02,.03,9,-6,.05),hair=hair,extra=x_hood(k),o=dict(NS,belt=0,collar=0,wide=.012,cuff=0,hands='bare',shorts=1,boots='low',leg=.92,over=[dict(z0=.90,z1=1.10,open=-1,off=.018,flare=.10,n=3,m='hood_'+k,lip=.004)])),**a))
def sw(f,a,b): 
    def g(p,R,H0,hw): f(p,R,H0,hw); p.mats=[b if m==a else m for m in p.mats]
    return g
def hair_folkm(p,R,H0,hw): H='hair_folkm'; side('folkm',.012,2.8)(p,R,H0,hw); fringe(p,R,H0,hw,H,((-58,-30,10.8,-40,9.7),(-34,-6,11,-14,9.8),(-10,16,11,10,9.8),(12,38,11,32,9.7),(32,58,10.8,52,9.6)),.020)
def hair_folko(p,R,H0,hw): H='hair_folko'; side('folko',.010,2.6)(p,R,H0,hw); patch(p,lambda z,a,o:H0+hs(z,a,o),lambda z:hw,3,29,rad(-64),rad(64),3,10,.010,H,uv=(0,3,.2,.9),lip=-.004); [patch(p,lambda z,a,o:H0+hs(z,a,o),lambda z:hw,41.5,49,rad(s*1),rad(s*27),1,3,.009,H,uv=(0,.6,.5,.9),lip=-.002) for s in(-1,1)]
JK=lambda k,**a:[dict(dict(z0=.93,z1=1.435,open=14,off=.020,flare=.12,m='jacket_'+k,lip=.006),**a)]
CAST.update(galiant_kid=kidof('galiant_kid',hair_g),badger_kid=kidof('badger_kid',hair_b,W=.94,limb=1.0),
 folkm=mk('folkm',W=1.0,face=F(1.02,.03,0,1),hair=hair_folkm,o=dict(NS,belt=0,collar='open',wide=.006,cuff=0,hands='bare',over=JK('folkm'))),
 folkw=mk('folkw',fem=1,W=1.02,face=F(1.0,.0,0,0),hair=sw(hair_f,'hair_f','hair_folkw'),o=dict(NS,belt=0,collar='high',wide=.006,cuff=0,hands='bare',over=JK('folkw',z0=.62,flare=.18,n=8))),
 folko=mk('folko',W=1.08,D=1.12,belly=.18,face=F(1.02,.06,0,4),hair=hair_folko,o=dict(NS,belt=0,collar='open',wide=.005,cuff=0,hands='bare',over=JK('folko',z0=.80,n=7))),
 folkk=kidof('folkk',sw(hair_tova,'hair_tova','hair_folkk')))
if __name__=='__main__':
    G_='-g' in sys.argv                     # -g: for the game. Nobody wears their pack indoors
    for n in [a for a in sys.argv[1:] if a!='-g'] or CAST:
        C=CAST[n]; G_ and C.setdefault('o',{}).update(pack=0); fem=C['fem']; HX[0]=C.get('head',1.); folk.BV.clear(); folk.WHO.clear(); folk.WHO.update(k=n,face=C['face'],body=body(C)); bpy.ops.wm.read_factory_settings(use_empty=True); p,g=build(fem,True,n); ao,o=make(p,g)
        for q in list(bpy.context.scene.objects): q.select_set(q in(ao,o))
        bpy.ops.export_scene.gltf(filepath=f"/home/claude/folk/o/{'g_' if G_ else ''}{n}.glb",use_selection=True)
