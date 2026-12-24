# Galiant and Badger, made out of the blank man: python3 cast.py  ->  o/galiant.glb, o/badger.glb
import folk; from folk import *; sin,cos=math.sin,math.cos; B=lambda **k:k; rad=math.radians
CH,AZ=1.482,1.404
def body(C):
    def go(p,R,H0,hw,skin):
        k=C['k']; gal=k=='galiant'; W,Dp,LM=C['W'],C['D'],C['limb']; M=lambda n:n+'_'+k; sx=.150*C['sh']
        S=[(1.470,.066,.050,.062,.020),(1.452,.126,.060,.078,.016),(1.422,.174,.078,.090,.012),(1.355,.178,.106,.100,.006),(1.275,.168,.112,.098,.004),(1.190,.150,.100,.088,.004),(1.100,.138,.090,.080,.004),(1.030,.137,.086,.084,.004),(.960,.149,.088,.096,.004),(.890,.156,.088,.100,.004),(.830,.110,.066,.080,.004)][::-1]
        S=[(z,w*(W if z<1.3 else C['sh']),f*Dp,b*Dp,y) for z,w,f,b,y in S]; Zs=[q[0] for q in S]; at=lambda z:[float(np.interp(z,Zs,[q[i] for q in S])) for i in range(1,5)]
        def ts(z,a,off=0.): w,f,b,y=at(z); s_,c_=sin(a),cos(a); q=.80; return Vector((math.copysign(abs(s_)**q,s_)*(w+off),y-((f if c_>0 else b)+off)*math.copysign(abs(c_)**q,c_),z))
        def tw(z): t=(z-.83)/.64; return B(chest=1) if t>.60 else B(chest=.5,spine=.5) if t>.45 else B(spine=1) if t>.32 else B(spine=.5,pelvis=.5) if t>.20 else B(pelvis=1)
        N=18; rr=[[ts(z,2*pi*i/N) for i in range(N)] for z in Zs]; 
        for i in(0,1,N-1): rr[-1][i].z-=.024; 
        p.loft(rr,[tw(z) for z in Zs],M('torso'),(.5,1.5,0,1),True,True,vs=[(z-.83)/.64 for z in Zs])
        def patch(sf,wf,v0,v1,a0,a1,nv,na,off,m,uv=(0,1,0,1),lip=-.004,cut=0.):     # a plate lying on the body: its edges go down into it
            b=len(p.v); n=na+3; P_=[]
            for i in range(nv+3):
                for j in range(n):
                    e=i in(0,nv+2) or j in(0,n-1); fi=min(1,max(0,(i-1)/nv)); fj=min(1,max(0,(j-1)/na)); c=cut*(abs(fj*2-1)**2)*(1-fi); v=lerp(v0,v1,fi+c); a=lerp(a0,a1,fj); q=sf(v,a,lip if e else off); p.v.append(tuple(q)); p.w.append(wf(v)); P_.append((q,(lerp(uv[0],uv[1],fj),lerp(uv[2],uv[3],fi)),sf(v,a,.2)-sf(v,a,0)))
            o_=n+1; fl=(P_[o_+n+1][0]-P_[o_][0]).cross(P_[o_+n][0]-P_[o_+1][0]).dot(P_[o_][2])<0
            for i in range(nv+2):
                for j in range(n-1): ix=[i*n+j,i*n+j+1,(i+1)*n+j+1,(i+1)*n+j]; ix=ix[::-1] if fl else ix; p.face([b+q for q in ix],[P_[q][1] for q in ix],m,True)
        def block(c,h,w,m,uv=(0,1,0,1),tp=.86,rx=None):
            hx,hy,hz=h; r=lambda z,k_:[Vector(c)+Vector((x*hx*k_,y*hy*k_,z*hz)) for x,y in((0,-1),(.75,-1),(1,-.6),(1,.6),(.75,1),(0,1),(-.75,1),(-1,.6),(-1,-.6),(-.75,-1))]; p.loft([r(-1,tp),r(-.78,1),r(.78,1),r(1,tp)],[w]*4,m,uv,True,True,True)
        # chest plate, pack, belt
        patch(ts,tw,1.222,1.378,rad(-50),rad(50),4,6,.014,M('rig'),cut=.20)
        z0=1.300; block((0,.150,z0),(.098,.050,.120),B(chest=1),M('gear'),(0,3,0,2)); 
        for s in(-1,1): block((s*.070,.168,z0-.020),(.026,.044,.118),B(chest=1),M('gear'),(0,1,0,1)); p.loft([ell((s*.070,.168,z0-.17+.035*i),((.016,.026,.024)[i],0,0),(0,(.016,.026,.024)[i],0),8) for i in range(3)],[B(chest=1)]*3,'soleb',(0,1,0,1),True,True,True)
        bz=1.012 if gal else .985; tl=0 if gal else rad(5); rg=lambda z,o:[ts(z+(.0 if gal else .012*sin(2*pi*i/N)),2*pi*i/N,o) for i in range(N)]; p.loft([rg(bz-.024,.0),rg(bz-.022,.010),rg(bz+.022,.010),rg(bz+.024,.0)],[tw(1.0)]*4,M('belt'),(.5,1.5,0,1),False,False,True,vs=[0,.05,.95,1])
        for a in((-52,112,-128) if gal else (58,-100,130)): q=ts(bz,rad(a),.022); block(q,(.030,.024,.034),tw(1.0),M('gear'))
        # the collar
        def col(z,rx,ry,dr): return [Vector((sin(a)*rx,.022-cos(a)*ry,z+.050*(1-cos(a))/2-dr*max(0,cos(a))**6)) for a in(2*pi*i/N for i in range(N))]
        dr=0 if gal else .050; ex=0 if gal else .012; p.loft([col(1.436,.094,.088,dr*.4),col(1.470,.082+ex,.082+ex*.6,dr),col(1.480,.074+ex,.075+ex*.6,dr),col(1.440,.060,.062,dr*.5)],[B(chest=1)]*4,M('collar'),(.5,1.5,0,1),False,False,True,vs=[0,.8,1,.1])
        # arms
        X=lambda d:sx+d*C['reach']; end=.53 if gal else .275
        Q=[(-.045,.052,.048,-.034),(.015,.066,.060,-.020),(.085,.061,.060,-.009),(.180,.053,.054,0),(.255,.047,.048,0),(.285,.045,.046,0),(.320,.047,.046,0),(.390,.046,.044,0),(.480,.038,.036,0),(.535,.034,.031,0)]; Q=[(d,a*LM,b*LM,z) for d,a,b,z in Q]; Ds=[q[0] for q in Q]; aq=lambda d:[float(np.interp(d,Ds,[q[i] for q in Q])) for i in(1,2,3)]
        for s in(-1,1):
            A='.R' if s<0 else '.L'; ua,fa,ha,fg='uarm'+A,'farm'+A,'hand'+A,'fing'+A
            def aw(d): return B(chest=1) if d<-.03 else B(chest=.65,**{ua:.35}) if d<.05 else B(chest=.2,**{ua:.8}) if d<.12 else B(**{ua:1}) if d<.23 else B(**{ua:.85,fa:.15}) if d<.27 else B(**{ua:.5,fa:.5}) if d<.30 else B(**{ua:.15,fa:.85}) if d<.35 else B(**{fa:1}) if d<.53 else B(**{fa:.5,ha:.5}) if d<.56 else B(**{ha:1})
            as_=lambda d,a,off=0.:Vector((s*X(d),.010+(aq(d)[0]+off)*sin(a),AZ+aq(d)[2]+(aq(d)[1]+off)*cos(a)))
            def tube(ds,offs,m,n=8,v=None,flat=False,c=(False,False)): p.loft([[as_(d,2*pi*i/n,o) for i in range(n)] for d,o in zip(ds,offs)],[aw(d) for d in ds],m,(.5,1.5,0,1),*c,flat,vs=v)
            sl=[d for d in Ds if d<end]+[end]; tube(sl,[0]*len(sl),M('arm'),10,[1-(d+.045)/.575 for d in sl])
            uo=B(chest=.12,**{ua:.88}); patch(lambda v,a,o:as_(v,a,o),lambda v:uo,-.012,.108,rad(-74),rad(74),3,4,.016,M('pad'),uv=(0,1,1,0),lip=.002)          # shoulder plate: v runs outwards
            if gal: tube([.470,.474,.552,.556],[0,.009,.007,-.002],M('glove'),8,[.84,.86,.99,1],True); patch(as_,lambda v:B(**{fa:1}),.335,.445,rad(-44),rad(44),2,2,.013,'screen' if s>0 else M('pad'),uv=(1,0,0,1) if s>0 else (0,1,0,1))
            else: tube([.236,.240,.292,.296],[0,.010,.012,-.002],M('arm'),10,[.50,.49,.47,.46],True); tube([.26,.285,.32,.39,.48,.545,.565],[-.007,-.007,-.006,-.006,-.006,-.007,-.006],skin,8); tube([.440,.443,.528,.532],[-.006,.003,.001,-.006],'wrap' if s>0 else M('gear'),8,[0,.1,.9,1],True)
            hd=M('glove'); Hh=B(**{ha:1}); g=1.06; e=lambda d,a,b_,dz,n=6:ell((s*X(d),.010,AZ+dz),(0,s*a*g,0),(0,0,-b_*g),n); p.loft([e(.548,.029,.024,0),e(.595,.042,.019,0),e(.650,.044,.0165,-.002)],[Hh]*3,hd,(0,1,.8,.2),False,True)
            for i in range(4):
                y=.010+(-.031+i*.0207)*g; l=[.066,.078,.074,.056][i]; r=.0108; kk=lambda d,g_,dz:ell((s*X(d),y,AZ+dz),(0,s*g_,0),(0,0,-g_*1.05),4,.5); F1=B(**{fg:1}); f=hd if gal else skin
                if not gal: p.loft([kk(.640,r*1.05,-.002),kk(.668,r*1.05,-.0035)],[Hh,F1],hd,(.1,.4,.1,.3),False,True)
                p.loft([kk(.642,r*.95,-.002),kk(.650+l*.55,r*.90,-.005),kk(.650+l,r*.60,-.011)],[Hh,F1,F1],f,(.1,.4,.05,.3),False,True)
            tb=[((.585,-.024,-.004),.0140),((.625,-.056,-.010),.0122),((.662,-.070,-.014),.0082)]; p.loft([ell((s*X(d),.010+y,AZ+z),(s*q*.7,q*.7,0),(0,0,-q),5) for (d,y,z),q in tb],[Hh]*3,hd,(.1,.4,.1,.4))
        # legs, knees, boots
        lx=.086*W; prf=[(.880,.080,.090),(.800,.085,.095),(.700,.075,.087),(.560,.061,.072),(.505,.059,.070),(.450,.057,.069),(.340,.058,.070),(.260,.050,.062)][::-1]; Lz=[q[0] for q in prf]
        for s in(-1,1):
            A='.R' if s<0 else '.L'; th,sh,ft='thigh'+A,'shin'+A,'foot'+A
            def lw(z): return B(pelvis=.7,**{th:.3}) if z>.86 else B(pelvis=.25,**{th:.75}) if z>.78 else B(**{th:1}) if z>.60 else B(**{th:.85,sh:.15}) if z>.53 else B(**{th:.5,sh:.5}) if z>.48 else B(**{th:.15,sh:.85}) if z>.44 else B(**{sh:1})
            def ls(z,a,off=0.): r=[float(np.interp(z,Lz,[q[i] for q in prf]))*LM+off for i in(1,2)]; return Vector((s*(lx+.008*(1-z/.88)+r[0]*sin(a)),.008+(.006 if .1<z<.45 else 0)-r[1]*cos(a),z))
            Nl=10; tube=lambda zs,offs,m,v=None,fl=False:p.loft([[ls(z,2*pi*i/Nl,o) for i in range(Nl)] for z,o in zip(zs,offs)],[lw(z) for z in zs],m,(.5,1.5,0,1),False,False,fl,vs=v)
            tube(Lz,[0]*len(Lz),M('leg'),[(z-.26)/.62 for z in Lz]); patch(ls,lambda v:B(**{sh:.7,th:.3}) if v>.49 else B(**{sh:1}),.440,.560,rad(-46),rad(46),3,2,.013,M('pad'),lip=.0)
            sz=lambda z,o:[ls(z,2*pi*i/Nl,o) for i in range(Nl)]
            tube([.336,.332,.300,.200,.120,.060],[0,.012,.011,.006,.006,.008],M('boot'),[1,.97,.82,.5,.2,.05],True)
            if(s>0)==gal: tube([.672,.669,.641,.638],[0,.005,.005,0],'soleb',None,True); q=ls(.655,rad(92),.020); block((q.x,q.y,.655),(.024,.052,.070),B(**{th:1}),M('gear'))
            c=s*(lx+.010); z=1.12
            def sr(y,wd,h,lo=0.): return [Vector((c+a*wd*z,y*z,b_)) for a,b_ in((-.8,lo),(.8,lo),(1,lo+.026),(.92,lo+(h-lo)*.6),(.45,h),(-.45,h),(-.92,lo+(h-lo)*.6),(-1,lo+.026))]
            Y=[(.092,.032,.080,.004),(.074,.044,.110,0),(.010,.045,.112,0),(-.050,.048,.088,0),(-.112,.053,.066,0),(-.160,.048,.052,.002),(-.186,.030,.034,.008)]; b=len(p.f); p.loft([sr(*q_) for q_ in Y],[B(**{ft:1})]*7,M('boot'),(0,1,.05,.5))
            for i in range(b,len(p.f)-2):
                if (i-b)%8 in(0,1,7): p.m[i]=p.mi('soleb')
        C['hair'](p,R,H0,hw); return p,dict(fem=0,CH=CH,az=AZ,sx=sx,L=C['reach'],hipz=.86,lx=lx,ls=1)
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
CAST=dict(galiant=dict(k='galiant',W=.93,D=.94,sh=.94,limb=.94,reach=.97,face=face_g,hair=hair_g),badger=dict(k='badger',W=1.05,D=1.05,sh=1.08,limb=1.0,reach=1.0,face=face_b,hair=hair_b))
if __name__=='__main__':
    for n,C in CAST.items():
        folk.BV.clear(); folk.WHO.clear(); folk.WHO.update(k=n,face=C['face'],body=body(C)); bpy.ops.wm.read_factory_settings(use_empty=True); p,g=build(0,True,n); ao,o=make(p,g)
        for q in list(bpy.context.scene.objects): q.select_set(q in(ao,o))
        bpy.ops.export_scene.gltf(filepath=f'/home/claude/folk/o/{n}.glb',use_selection=True)
