import numpy as np, sys, json
from scipy.signal import lfilter, butter, sosfilt, fftconvolve, resample_poly, sosfiltfilt
from scipy.io import wavfile
SR=44100; BPM=172; S16=60/BPM/4; BAR=S16*16; BARS=84; N=int((BARS*BAR+3.5)*SR); R=np.random.default_rng(7)
D2=73.416; hz=lambda s,base=D2: base*2**(s/12)
at=lambda bar,step=0: int((bar*16+step)*S16*SR)
def bp(x,lo=None,hi=None,o=2):
    if lo and hi: s=butter(o,[lo,hi],'band',fs=SR,output='sos')
    elif lo: s=butter(o,lo,'high',fs=SR,output='sos')
    else: s=butter(o,hi,'low',fs=SR,output='sos')
    return sosfilt(s,x,axis=0)
def peak(x,f,g,q=1.):
    A=10**(g/40); w=2*np.pi*f/SR; a=np.sin(w)/(2*q); c=np.cos(w); b=[1+a*A,-2*c,1-a*A]; d=[1+a/A,-2*c,1-a/A]; return lfilter(np.array(b)/d[0],np.array(d)/d[0],x,axis=0)
def add(buf,x,i,g=1.,pan=0.):
    i=int(i); 
    if i<0: x=x[-i:]; i=0
    n=min(len(x),len(buf)-i); 
    if n<=0: return
    if buf.ndim==1: buf[i:i+n]+=x[:n]*g
    elif x.ndim==2: buf[i:i+n]+=x[:n]*g
    else: a=(pan+1)*np.pi/4; buf[i:i+n,0]+=x[:n]*g*np.cos(a)*1.414; buf[i:i+n,1]+=x[:n]*g*np.sin(a)*1.414
t_=lambda s: np.arange(int(s*SR))/SR
def fade(x,a=.002,r=.01):
    x=x.copy(); n=int(a*SR); m=min(int(r*SR),len(x)); x[:n]*=np.linspace(0,1,n); x[-m:]*=np.linspace(1,0,m); return x
# ── drums ──
def kick():
    t=t_(.34); f=46+150*np.exp(-t*42)+500*np.exp(-t*260); x=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*9.5); c=bp(R.standard_normal(len(t)),2500,9000)*np.exp(-t*420)
    return fade(np.tanh(x*2.4)*.8+c*.75,.0003,.03)
def snare(tone=196,dec=15,br=1.):
    t=t_(.36); b=(np.sin(2*np.pi*np.cumsum(tone+90*np.exp(-t*90))/SR)*np.exp(-t*23)+.6*np.sin(2*np.pi*331*t)*np.exp(-t*32)); n=bp(R.standard_normal(len(t)),1300,11000)*np.exp(-t*dec)+.8*bp(R.standard_normal(len(t)),350,1500)*np.exp(-t*26)
    return fade(np.tanh((b*.95+n*.85*br)*1.9),.0003,.05)
def metal(dur,dec,lo,fs=(263,400,421,474,587,845,1131,1573),k=.5):
    t=t_(dur); x=sum(np.sign(np.sin(2*np.pi*f*3.1*t+R.random()*6)) for f in fs)/len(fs); return fade(bp(x*k+R.standard_normal(len(t))*(1-k)*.8,lo,16500)*np.exp(-t*dec),.0005,.03)
def clank():                                      # a harvester machine: inharmonic steel with a thud under it
    t=t_(.9); x=sum(a*np.sin(2*np.pi*f*t+R.random()*6)*np.exp(-t*d) for f,a,d in ((173,1,9),(417,.8,7),(689,.7,6),(1093,.55,8),(1777,.4,11),(2741,.35,15),(4111,.2,22))); return fade(np.tanh((x+bp(R.standard_normal(len(t)),800,6000)*np.exp(-t*70)*1.2)*1.1),.0004,.1)
K=kick(); SN=[snare(196+R.uniform(-4,4)) for _ in range(4)]; GH=[snare(214,30,.55)*np.exp(-t_(.36)*14) for _ in range(4)]; HH=[metal(.09,62,7000) for _ in range(6)]; OH=metal(.42,9,6500); RD=metal(.9,5,5200,k=.75); CR=[metal(2.6,1.7,3600,k=.3) for _ in range(2)]; CL=clank()
# two-bar breaks, 32 steps. X loud, o ghost
BRK=[("X.X.......XX....X.X.......X..X..","....X..o.o..X..o....X..o.oo.X..X"),("X.X...X...XX....X..X..X...X.X...","....X..o.o..X..o.o..X..o.o..X.oX"),("X.....X..X.X..X.X.X...X...XX....","....X.oo.o..X..o....X..o.X.oX.XX")]
DBL=("X.XXX.XXX.XXX.XXX.XXX.XXX.XXXXXX","....X.......X.......X.......X.XX")
drum=np.zeros((N,2)); mach=np.zeros((N,2)); cym=np.zeros((N,2)); kicks=[]
def hum(): return int(R.normal(0,.0016)*SR)
def beat(bar,pat,kg=1.,sg=1.,hat=1,sw=.09,fill=False,filt=None):
    b=np.zeros((int(BAR*2.4*SR),2)) ; k,s=pat
    for i in range(32):
        off=int((i+(sw if i%2 else 0))*S16*SR)+max(0,hum()); v=R.uniform(.9,1.05)
        if fill and i>=24: continue
        if k[i]=='X': add(b,K,off,1.05*kg*v); kicks.append(at(bar)+off) if filt is None else None
        if s[i]=='X': add(b,SN[i%4],off,.86*sg*v)
        if s[i]=='o': add(b,GH[i%4],off,.5*sg*v,.12)
        if hat==1 and (i%2==0 or R.random()<.35): add(b,OH if i%16==14 else HH[i%6],off,(.34 if i%4==0 else .24)*v*(.6 if i%2 else 1),.32)
        if hat==2 and i%2==0: add(b,RD,off,(.30 if i%4==0 else .2)*v,-.35)
    if fill:                                       # a chopped, climbing snare: the breakbeat signature
        for j,(st,p) in enumerate([(24,1),(25,1),(26,1.12),(27,1.12),(28,1.26),(28.5,1.26),(29,1.41),(29.5,1.41),(30,1.59),(30.5,1.59),(31,1.78),(31.33,1.78),(31.66,2)]):
            x=SN[j%4]; idx=np.arange(0,len(x)-1,p); add(b,np.interp(idx,np.arange(len(x)),x)*np.exp(-np.arange(len(idx))/SR*9),int(st*S16*SR),.62+.02*j,(-1)**j*.3)
        add(b,K,int(24*S16*SR),1.); add(b,K,int(30*S16*SR),.9)
    if filt: b=bp(b,filt[0],filt[1])
    add(drum,b,at(bar))
def crash(bar,st=0,g=.42,p=0): add(cym,CR[p],at(bar,st),g,-.4 if p else .4)
def machine(bar,steps,g=.6):
    for s,p in steps: add(mach,CL[::1] if p==0 else np.interp(np.arange(0,len(CL)-1,p),np.arange(len(CL)),CL),at(bar,s),g,.25*(-1)**(s//4))
# ── strings ──
_c={}
def pluck(f,dur,mute,seed):
    k=(round(f,2),round(dur,3),mute,seed)
    if k in _c: return _c[k]
    r=np.random.default_rng(seed*97+int(f*10)); n=int(dur*SR); P=SR/f; M=int(P-.5); fr=P-.5-M; ex=np.zeros(n); e=r.uniform(-1,1,M+1); e=lfilter([1],[1,-.35 if not mute else -.62],e); pp=max(2,int(M*.13)); e2=e.copy(); e2[pp:]-=e[:-pp]*.9; ex[:len(e2)]=e2[:n]
    g=.9965 if not mute else .955; s=.5 if not mute else .42; a=np.zeros(M+4); a[0]=1; c=(1-fr); a[M]-=g*(1-s)*c; a[M+1]-=g*((1-s)*fr+s*c); a[M+2]-=g*s*fr
    x=lfilter([1],a,ex); x=fade(x/np.max(np.abs(x)+1e-9),.0004,.006); _c[k]=x; return x
def riffA():  # the hidden tune is in the accents: 0 7 6 1 3
    m=lambda s:(s,1,0,True); return [m(0),m(2),m(3),(4,2,7,False),m(6),m(7),m(8),(10,2,6,False),m(12),m(13),(14,2,1,False),m(16),m(17),m(19),m(20),(22,2,3,False),(24,2,1,False),m(26),m(27),(28,4,0,False)]
def riffC(r):
    return [(0,3,r,False),(3,3,r,False),(6,2,r,False)]+[(s,1,r,True) for s in (8,10,11,12,14,15)]
def riffH(): m=lambda s:(s,1,0,True); return [(0,4,0,False),m(4),m(6),m(7),(8,4,1,False),m(12),m(14),(16,4,-2,False),m(20),m(22),m(23),(24,3,3,False),(27,3,1,False),(30,2,0,False)]
CH=[0,-4,3,-2,0,-4,5,7]
GT=[]                                             # (bar, notes)
for b in range(16,32,2): GT.append((b,riffA() if (b//2)%4!=3 else riffH()))
for b in list(range(32,48))+list(range(60,76)): GT.append((b,riffC(CH[(b-32)%8] if b<48 else CH[(b-60)%8])))
for b in range(76,84,2): GT.append((b,riffA() if b!=82 else riffH()))
for b in (14,): GT.append((b,[(24,8,0,False)]))
def guitar(seed,det):
    x=np.zeros(N); 
    for b,L in GT:
        for s,l,p,mu in L:
            f=hz(p)*2**(det/1200); d=l*S16*(1.0 if not mu else 1.35); v=1. if not mu else .92; i=at(b,s)+int(abs(np.random.default_rng(seed*1000+b*37+int(s)).normal(0,.0022))*SR)
            for iv,g in ((0,1),(7,.8),(12,.55)): add(x,pluck(f*2**(iv/12),d,mu,seed+iv),i,g*v)
    x=bp(x,95); x=peak(x,850,7,.7); up=resample_poly(x,4,1); up=np.tanh(up*7+.12)-np.tanh(.12); up=np.tanh(up*2.6); y=resample_poly(up,1,4)
    y=bp(y,85); y=bp(y,None,5200,4); y=peak(y,115,3.5,1.1); y=peak(y,420,-4.5,.9); y=peak(y,2300,4.5,.9); y=peak(y,3900,-3,3); return y
gl,gr=guitar(3,-4),guitar(11,5); gtr=np.stack([gl+.12*gr,gr+.12*gl],1)
# ── bass ── growl over a clean sub
def bass():
    x=np.zeros(N); sub=np.zeros(N)
    def note(b,s,l,p,cut=900,g=1.):
        t=t_(l*S16); f=hz(p-12); w=sum((2*((f*d*t+q)%1)-1) for d,q in ((1,0),(1.006,.37),(.994,.7)))/3; w=bp(w,None,cut); e=np.minimum(1,(l*S16-t)*60)*np.exp(-t*1.2); add(x,fade(w*e),at(b,s),g); add(sub,fade(np.sin(2*np.pi*f*t)*e,.004,.02),at(b,s),g)
    for b in range(4,8): note(b,0,16,CH[b%4],260,.7)
    for b in range(8,16):
        r=[0,0,1,0,0,0,3,1][b-8]
        for s in ((0,2),(3,1),(4,2),(7,1),(8,2),(10,2),(13,1),(14,2)): note(b,s[0],s[1],r+(12 if s[0] in(7,13) else 0),700+500*((b-8)/8))
    for b,L in GT:
        if b==14: continue
        for s,l,p,mu in L: note(b,s,l,p,1100)
    for b in range(48,56): note(b,0,15,[0,0,1,1,-2,-2,-4,-1][b-48],420+60*(b-48),.9)
    for b in range(56,60):
        for s in range(0,16,2): note(b,s,1.6,[0,1,3,6][b-56],500+250*(b-56),.9)
    g=resample_poly(np.tanh(resample_poly(x,4,1)*3.2),1,4); return bp(peak(g,900,4,.8),110,3800)*.42+bp(np.tanh(sub*1.4),None,140)*.8
bs=bass()
# ── voices ──
def saws(f,n,k=7,sp=11,seed=0):
    r=np.random.default_rng(seed); t=np.arange(n)/SR; o=np.zeros((n,2))
    for i in range(k):
        d=(i-(k-1)/2)/((k-1)/2); ph=r.random(); w=2*((f*2**(d*sp/1200)*t+ph)%1)-1; a=(d*.8+1)*np.pi/4; o+=np.stack([w*np.cos(a),w*np.sin(a)],1)
    return o/k**.5
def choir(p,dur,seed,dark=1.):                       # a wrong-sounding choir: vowel filters on slow drifting saws
    n=int(dur*SR); t=np.arange(n)/SR; r=np.random.default_rng(seed); o=np.zeros((n,2))
    for i in range(6):
        vib=1+.0045*np.sin(2*np.pi*(4.6+r.random())*t+r.random()*6)+.003*np.sin(2*np.pi*.23*t+i); w=2*((np.cumsum(hz(p,293.66)*2**(r.uniform(-14,14)/1200)*vib)/SR+r.random())%1)-1; a=(r.uniform(-.9,.9)+1)*np.pi/4; o+=np.stack([w*np.cos(a),w*np.sin(a)],1)
    v=sum(g*bp(o,f*.88,f*1.14) for f,g in ((560,1),(860,.75),(2450,.28*dark),(3300,.12*dark)))+.1*bp(o,None,400); e=np.minimum(1,t/.35)*np.minimum(1,(dur-t)/.5); return v*e[:,None]
def bell(p,dur=2.6):
    t=t_(dur); f=hz(p,587.33); return fade(np.sin(2*np.pi*f*t+2.2*np.exp(-t*3)*np.sin(2*np.pi*f*3.51*t))*np.exp(-t*1.7)+.3*np.sin(2*np.pi*f*2.003*t)*np.exp(-t*3.5),.002,.2)
MOT=[0,7,6,1,3]; pad=np.zeros((N,2)); vox=np.zeros((N,2)); bells=np.zeros((N,2)); lead=np.zeros((N,2)); arp=np.zeros((N,2)); fxb=np.zeros((N,2))
TR={0:(0,3,7),-4:(-4,0,3),3:(3,7,10),-2:(-2,2,5),5:(5,8,12),7:(7,11,14),1:(1,5,8)}
def padc(b,l,r,cut,g):
    n=int(l*BAR*SR); t=np.arange(n)/SR; e=np.minimum(1,t/.25)*np.minimum(1,(l*BAR-t)/.2)
    for j,p in enumerate(TR[r]): add(pad,bp(saws(hz(p,146.83),n,7,13,b*7+j),160,cut)*e[:,None],at(b),g)
for b in range(0,16): padc(b,1,CH[b%4],700+110*b,.16)
for b in list(range(32,48))+list(range(60,76)): padc(b,1,CH[(b-32)%8] if b<48 else CH[(b-60)%8],3600,.13)
for b,p in zip(range(1,16),[0,None,7,None,6,None,1,None,3,None,0,7,6,1,3]):    # far away, one note at a time
    if p is not None: add(bells,bell(p),at(b),.20,.35 if b%2 else -.35)
for i,(b,p) in enumerate(zip((48,49.5,51,52.5,54),MOT)):                       # the only place you hear it plainly
    l=1.5 if i<4 else 2
    for q,g in ((p-12,1),(p,.8),(p-24,.7)): add(vox,choir(q,l*BAR+.25,i*5+q+90),at(0,b*16),g*.5)
    add(bells,bell(p),at(0,b*16),.22,.3)
for i,b in enumerate(range(60,76,3)):
    if i<5: add(vox,choir(MOT[i],3*BAR,40+i,.7),at(b),.17)                       # and again buried under the last chorus
MEL=[[(0,6,7),(6,2,3),(8,4,5),(12,4,7)],[(0,6,8),(6,2,7),(8,8,3)],[(0,6,10),(6,2,7),(8,4,5),(12,4,3)],[(0,8,5),(8,8,2)],[(0,6,7),(6,2,12),(8,4,10),(12,4,7)],[(0,6,8),(6,2,10),(8,8,12)],[(0,4,8),(4,4,7),(8,4,5),(12,4,8)],[(0,8,7),(8,8,11)]]
def leadn(b,s,l,p,g,sd):
    n=int((l*S16+.05)*SR); t=np.arange(n)/SR; vib=1+.006*np.minimum(1,np.maximum(0,t-.14)*6)*np.sin(2*np.pi*5.7*t); f=hz(p,293.66)*vib*(1-.03*np.exp(-t*55)); o=np.zeros((n,2))
    for i,d in enumerate((-9,-3,3,9)): w=2*((np.cumsum(f*2**(d/1200))/SR+i*.23)%1)-1; a=((-1)**i*.45+1)*np.pi/4; o+=np.stack([w*np.cos(a),w*np.sin(a)],1)
    o=np.tanh(o*.9); e=np.minimum(1,t/.006)*np.minimum(1,(n/SR-t)/.05); add(lead,bp(o,260,5200)*e[:,None],at(b,s),g)
for b0,h in ((32,0),(40,0),(60,1),(68,1)):
    for i,bar in enumerate(MEL):
        for s,l,p in bar:
            leadn(b0+i,s,l,p,.30,0)
            if h:                                      # a third above, inside the key
                sc=[0,2,3,5,7,8,10] if i!=7 else [0,2,4,5,7,9,11]; o_,m=divmod(p,12); j=min(range(7),key=lambda q:abs(sc[q]-m)); leadn(b0+i,s,l,sc[(j+2)%7]+12*(o_+(j+2)//7),.17,1)
def arpn(b,s,p,g,cut):
    t=t_(.16); f=hz(p,293.66); w=np.sign(np.sin(2*np.pi*f*t)+.35)*.5+(2*((f*1.004*t)%1)-1)*.5; add(arp,bp(w,250,cut)*np.exp(-t*16),at(b,s),g,.55*np.sin(b*16+s))
for b in range(6,16):
    for s in range(16): c=TR[CH[b%4]]; arpn(b,s,c[[0,1,2,1][s%4]]+(12 if s%8>3 else 0),.17*(min(1,(b-5)/4)),900+350*(b-6))
for b in range(60,76):
    for s in range(16): c=TR[CH[(b-60)%8]]; arpn(b,s,c[[0,2,1,2][s%4]]+(12 if s%8>3 else 0),.11,5200)
# ── arrange drums ──
for b in range(4,8,2): beat(b,BRK[0],.8,.8,1,filt=(300+0*b,1200+500*(b-4)))
for i,b in enumerate(range(8,16,2)): beat(b,BRK[i%2],.95,.92,1,fill=b==14)
for i,b in enumerate(range(16,32,2)): beat(b,BRK[[0,1,0,2][i%4]],1,1,1,fill=i in(3,7))
for i,b in enumerate(range(32,48,2)): beat(b,BRK[[1,0,1,2][i%4]],1,1,2,fill=i in(3,7))
for i,b in enumerate(range(48,56)):
    add(drum,K,at(b),1.05); add(drum,K,at(b,6),.8); add(drum,SN[0],at(b,8),.95); kicks.append(at(b)); machine(b,[(0,0),(6,1.5),(8,.75),(11,1.19),(14,1.5)],.42)
    if b%2: add(drum,GH[1],at(b,13),.5); add(drum,GH[2],at(b,15),.5)
for b in range(56,60):
    d=[4,4,2,1][b-56]
    for s in np.arange(0,16,d): add(drum,SN[int(s)%4],at(b,s),.35+.5*((b-56)*16+s)/64)
    for s in range(0,16,4): add(drum,K,at(b,s),.95); kicks.append(at(b,s))
    machine(b,[(0,0),(8,.84)],.3)
for i,b in enumerate(range(60,76,2)): beat(b,[BRK[1],DBL,BRK[2],DBL][i%4],1,1,2,fill=i in(3,7))
for i,b in enumerate(range(76,84,2)): beat(b,BRK[[0,1,2,0][i]],1,1,1,fill=i==3)
for b in range(16,32,2): machine(b,[(12,1.5),(28,1)],.26)
for b in range(76,84): machine(b,[(4,.75),(12,1.12)],.3)
for b in (8,16,24,32,40,48,60,68,76): crash(b,0,.4,0); crash(b,0,.34,1)
for b in (36,44,64,72): crash(b,0,.3,1)
def riser(b0,b1,g):
    n=at(b1)-at(b0); t=np.linspace(0,1,n); x=R.standard_normal((n,2)); y=np.zeros((n,2)); B=2048
    lo=bp(x,None,1200); hi=bp(x,1200,9000); y=lo*(1-t[:,None])*.5+hi*t[:,None]; tone=np.sin(2*np.pi*np.cumsum(110*2**(t*3))/SR)*.25; add(fxb,(y+tone[:,None])*(t[:,None]**2.4),at(b0),g)
riser(12,16,.30); riser(28,32,.2); riser(56,60,.42)
def rev(b,g=.5): x=CR[0][::-1]; add(fxb,x,at(b)-len(x),g)
for b in (8,16,32,48,60,76): rev(b,.4)
# final hit
add(drum,K,at(84),1.1); add(drum,SN[1],at(84),.9); crash(84,0,.5,0); crash(84,0,.45,1)
for sd,ch in ((3,0),(11,1)):
    x=np.zeros(int(2.6*SR)); [add(x,pluck(hz(iv),2.6,False,sd+iv+50),0,g) for iv,g in ((0,1),(7,.8),(12,.55))]; y=np.tanh(peak(bp(x,95),850,7,.7)*14); y=bp(bp(y,85),None,5000,4)*np.exp(-t_(2.6)*1.3); gtr[at(84):at(84)+len(y),ch]+=y
t=t_(2.4); add(bs,np.sin(2*np.pi*hz(-12)*t)*np.exp(-t*1.8),at(84),.8)
# ── rooms ──
def ir(sec,lo,hi,seed,pre=.012):
    r=np.random.default_rng(seed); n=int(sec*SR); t=np.arange(n)/SR; x=bp(r.standard_normal((n,2)),lo,hi)*np.exp(-t*6.9/sec)[:,None]; x=np.concatenate([np.zeros((int(pre*SR),2)),x]); return x/np.sqrt((x**2).sum(0)).max()
def wet(x,h,g): return x+g*np.stack([fftconvolve(x[:,c],h[:,c])[:N] for c in(0,1)],1)
def delay(x,st,fb,g):
    d=int(st*S16*SR); o=np.zeros_like(x); 
    for k in range(1,6): o[d*k:]+=(x[:N-d*k] if k%2 else x[:N-d*k,::-1])*fb**(k-1)
    return x+g*bp(o,300,4500)
def comp(x,th,ratio,at_=.004,rl=.09,mk=0):
    e=np.abs(x).max(1); from scipy.ndimage import maximum_filter1d; e=maximum_filter1d(e,int(at_*SR)); e=lfilter([1-np.exp(-1/(rl*SR))],[1,-np.exp(-1/(rl*SR))],e); db=20*np.log10(e+1e-6); g=np.minimum(0,(th-db)*(1-1/ratio)); return x*(10**((g+mk)/20))[:,None]
rm=ir(.42,220,8500,1,.004); hall=ir(2.6,300,6500,2,.03)
drum=wet(np.tanh(comp(drum,-13,3.2,.006,.08,4)*1.15),rm,.16); cym=wet(cym,hall,.12); mach=wet(mach,hall,.38)
lead=wet(delay(lead,3,.42,.30),hall,.22); vox=wet(vox,hall,.6); bells=wet(delay(bells,6,.5,.4),hall,.7); pad=wet(pad,hall,.3); arp=delay(arp,3,.45,.4)
duck=np.ones(N); L=int(.17*SR); env=1-.42*np.exp(-np.arange(L)/SR*17)
for k in kicks:
    if k+L<N: duck[k:k+L]=np.minimum(duck[k:k+L],env)
rms=lambda x:np.sqrt(np.mean(x[np.abs(x).max(1)>1e-3]**2)) if x.ndim==2 else np.sqrt(np.mean(x[np.abs(x)>1e-3]**2))
lv=dict(drum=-15.8,cym=-26,mach=-23,gtr=-16.6,bass=-20.4,pad=-28,lead=-19.8,arp=-31,vox=-24.3,bells=-28,fx=-31)
B=np.stack([bs,bs],1); st=dict(drum=drum,cym=cym,mach=mach,gtr=gtr,bass=B,pad=pad,lead=lead,arp=arp,vox=vox,bells=bells,fx=fxb)
lv.update(json.loads(sys.argv[1]) if len(sys.argv)>1 else {})
for k in st:
    st[k]=st[k]*10**(lv[k]/20)/rms(st[k])
    if k in('bass','pad','arp','gtr','vox'): d=duck if k in('bass','pad','arp') else 1-(1-duck)*.35; st[k]=st[k]*d[:,None]
mix=sum(st.values()); mix=bp(mix,28); mix=comp(mix,-12,2,.01,.12,2.5)
# loudness: soft clip, then a look-ahead limiter
P=[(0,0),(47.9,0),(48,-2.6),(56,-3),(59.9,-1),(60,.4),(84,.4),(90,.4)]; mix=mix*(10**(np.interp(np.arange(N)/SR/BAR,*zip(*P))/20))[:,None]
import pyloudnorm as pl
from scipy.ndimage import maximum_filter1d,uniform_filter1d
m=pl.Meter(SR); g=10**((-11.5-m.integrated_loudness(mix))/20); x=np.tanh(mix*g*.82)/.82; pk=np.abs(resample_poly(x,2,1,axis=0)).max(1)[::2][:N]; W=int(.004*SR); gr=np.minimum(1,.89/maximum_filter1d(pk,W*2+1)); gr=uniform_filter1d(np.minimum(gr,1),W); x=x*gr[:,None]
wavfile.write('belt.wav',SR,(np.clip(x,-1,1)*32767).astype(np.int16)); print('LUFS %.1f peak %.2f len %.1f'%(m.integrated_loudness(x),np.abs(x).max(),N/SR))
sec=[('intro',0,8),('build',8,16),('riff',16,32),('chorus',32,48),('break',48,56),('rise',56,60),('chorus2',60,76),('outro',76,84)]
for n,a,b in sec:
    y=x[at(a):at(b)]; F=np.abs(np.fft.rfft(y.mean(1)))**2; f=np.fft.rfftfreq(len(y),1/SR); T=F.sum(); bands=[(20,60),(60,150),(150,400),(400,1200),(1200,4000),(4000,9000),(9000,18000)]
    mono=np.mean((y.mean(1))**2)/np.mean(y**2); print('%-8s %6.1f LUFS crest %.1f mono %.2f | '%(n,m.integrated_loudness(y),20*np.log10(np.abs(y).max()/np.sqrt(np.mean(y**2))),mono)+' '.join('%5.1f'%(10*np.log10(F[(f>=l)&(f<h)].sum()/T+1e-9)) for l,h in bands),'| stems '+' '.join('%s%.0f'%(k[:4],20*np.log10(np.sqrt(np.mean(v[at(a):at(b)]**2))+1e-6)) for k,v in st.items()))
np.savez('stems.npz',**{k:v.astype(np.float32) for k,v in st.items()})
