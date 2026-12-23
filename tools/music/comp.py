# shared instruments come from belt.py; this file only arranges. python3 comp.py galiant | belt | throne | shadow | end | ghost
import sys, json, numpy as np, pyloudnorm as pl
src=open('belt.py').read()
which=sys.argv[1]; TAIL=3.5
BARS_={'galiant':48,'end':14,'ghost':103}.get(which,16)
KEY={'throne':2,'shadow':-4,'badger':-2}.get(which,0); KR=2**(KEY/12)      # a song in another key is faster or slower by the same amount, so Galiant's theme can always join it (KEY in music.js)
head=src[:src.index('# two-bar breaks')].replace('BARS=84','BARS=%d'%BARS_).replace('+3.5)*SR)','+%g)*SR)'%TAIL)
head=head.replace('BPM=172','BPM=190' if which=='ghost' else 'BPM=172*KR').replace('base*2**(s/12)','base*KR*2**(s/12)'); assert KEY==0 or head.count('KR')==2
exec(head)
exec(src[src.index('BRK=['):src.index('drum=np.zeros')])
_buf=src[src.index('drum=np.zeros'):src.index('# ── strings ──')]
exec(src[src.index('_c={}'):src.index('GT=[]')])
exec(src[src.index('def saws'):src.index('MOT=[')]); MOT=[0,7,6,1,3]
exec(src[src.index('def ir('):src.index('rm=ir')]); 
from scipy.ndimage import maximum_filter1d,uniform_filter1d
rm=ir(.42,220,8500,1,.004); hall=ir(2.6,300,6500,2,.03)
TR={0:(0,3,7),-4:(-4,0,3),3:(3,7,10),-2:(-2,2,5),5:(5,8,12),7:(7,11,14),1:(1,5,8)}
tr=lambda r,k=0:(TR[r] if r in TR else TR[r-k] and tuple(x+k for x in TR[r-k]))
exec(src[src.index("MEL=[["):src.index("def leadn")])
def wet(x,h,g): return (x+g*np.stack([fftconvolve(x[:,c].astype(np.float32),h[:,c].astype(np.float32))[:N] for c in(0,1)],1)).astype(np.float32)
class Song:
    def __init__(s):
        g=globals(); exec(_buf,g); s.GT=[]; s.BN=[]; s.pad=np.zeros((N,2),np.float32); s.vox=np.zeros((N,2),np.float32); s.bells=np.zeros((N,2),np.float32); s.lead=np.zeros((N,2),np.float32); s.arp=np.zeros((N,2),np.float32); s.fx=np.zeros((N,2),np.float32); s.brass=np.zeros((N,2),np.float32); s.clean=np.zeros((N,2),np.float32)
    def riff(s,b,L,bass=True):
        s.GT.append((b,L)); 
        if bass: s.BN+=[(b,q[0],q[1],q[2],1100,1.) for q in L]
    def guitar(s,seed,det):
        x=np.zeros(N)
        for b,L in s.GT:
            for q,l,p,mu in L:
                f=hz(p)*2**(det/1200); d=l*S16*(1. if not mu else 1.35); i=at(b,q)+int(abs(np.random.default_rng(seed*1000+b*37+int(q)).normal(0,.0022))*SR)
                for iv,gg in ((0,1),(7,.8),(12,.55)): add(x,pluck(f*2**(iv/12),d,mu,seed+iv),i,gg*(.92 if mu else 1))
        x=bp(x,95); x=peak(x,850,7,.7); up=resample_poly(x,4,1); up=np.tanh(up*7+.12)-np.tanh(.12); up=np.tanh(up*2.6); y=resample_poly(up,1,4); y=bp(y,85); y=bp(y,None,5200,4); y=peak(y,115,3.5,1.1); y=peak(y,420,-4.5,.9); y=peak(y,2300,4.5,.9); return peak(y,3900,-3,3)
    def bass(s):
        x=np.zeros(N); sub=np.zeros(N)
        for b,q,l,p,cut,gg in s.BN:
            t=t_(l*S16); f=hz(p-12); w=sum((2*((f*d*t+z)%1)-1) for d,z in ((1,0),(1.006,.37),(.994,.7)))/3; w=bp(w,None,cut); e=np.minimum(1,(l*S16-t)*60)*np.exp(-t*1.2); add(x,fade(w*e),at(b,q),gg); add(sub,fade(np.sin(2*np.pi*f*t)*e,.004,.02),at(b,q),gg)
        g=resample_poly(np.tanh(resample_poly(x,4,1)*3.2),1,4); return bp(peak(g,900,4,.8),110,3800)*.42+bp(np.tanh(sub*1.4),None,140)*.8
    def padc(s,b,l,ch,cut,g):
        n=int(l*BAR*SR); t=np.arange(n)/SR; e=np.minimum(1,t/.25)*np.minimum(1,(l*BAR-t)/.2)
        for j,p in enumerate(ch): add(s.pad,bp(saws(hz(p,146.83),n,7,13,int(b)*7+j),160,cut)*e[:,None],at(b),g)
    def leadn(s,b,q,l,p,g,buf=None,cut=5200):
        n=int((l*S16+.05)*SR); t=np.arange(n)/SR; vib=1+.006*np.minimum(1,np.maximum(0,t-.14)*6)*np.sin(2*np.pi*5.7*t); f=hz(p,293.66)*vib*(1-.03*np.exp(-t*55)); o=np.zeros((n,2))
        for i,d in enumerate((-9,-3,3,9)): w=2*((np.cumsum(f*2**(d/1200))/SR+i*.23)%1)-1; a=((-1)**i*.45+1)*np.pi/4; o+=np.stack([w*np.cos(a),w*np.sin(a)],1)
        o=np.tanh(o*.9); e=np.minimum(1,t/.006)*np.minimum(1,(n/SR-t)/.05); add(s.lead if buf is None else buf,bp(o,260,cut)*e[:,None],at(b,q),g)
    def brassn(s,b,q,l,p,g):                       # wide saws through a filter that opens with the breath
        n=int((l*S16+.09)*SR); t=np.arange(n)/SR; o=np.zeros((n,2))
        for iv,gg in ((0,1),(-12,.8)):
            w=saws(hz(p+iv,293.66),n,5,8,int(b*16+q)+iv+40)*gg; lo=bp(w,None,900); hi=bp(w,900,4200); k=np.minimum(1,t/.07)*(.55+.45*np.exp(-t*3)); o+=lo+hi*k[:,None]
        e=np.minimum(1,t/.025)*np.minimum(1,(n/SR-t)/.08); add(s.brass,np.tanh(o*.8)*e[:,None],at(b,q),g)
    def cleann(s,b,q,l,p,g,pan=0):                  # a clean string, no distortion: small and close
        x=pluck(hz(p,293.66),max(.5,l*S16*1.6),False,int(b*16+q)%7+20); x=peak(bp(x,140,6000),2500,-3,1); add(s.clean,x,at(b,q)+int(R.normal(0,.004)*SR+200),g,pan)
    def arpn(s,b,q,p,g,cut):
        t=t_(.16); f=hz(p,293.66); w=np.sign(np.sin(2*np.pi*f*t)+.35)*.5+(2*((f*1.004*t)%1)-1)*.5; add(s.arp,bp(w,250,cut)*np.exp(-t*16),at(b,q),g,.55*np.sin(b*16+q))
    def riser(s,b0,b1,g):
        n=at(b1)-at(b0); t=np.linspace(0,1,n); x=R.standard_normal((n,2)); y=bp(x,None,1200)*(1-t[:,None])*.5+bp(x,1200,9000)*t[:,None]; tone=np.sin(2*np.pi*np.cumsum(110*2**(t*3))/SR)*.25; add(s.fx,(y+tone[:,None])*(t[:,None]**2.4),at(b0),g)
    def hit(s,b):                                   # the last chord of a version that ends
        add(drum,K,at(b),1.1); add(drum,SN[1],at(b),.9); crash(b,0,.5,0); crash(b,0,.45,1)
    def out(s,lv,lufs,loop=True,ending=None,auto=None):
        gl,gr=(s.guitar(3,-4),s.guitar(11,5)) if s.GT else (np.zeros(N),np.zeros(N)); gtr=np.stack([gl+.12*gr,gr+.12*gl],1); bs=s.bass(); 
        if ending is not None:
            for sd,ch in ((3,0),(11,1)):
                x=np.zeros(int(2.8*SR)); [add(x,pluck(hz(iv),2.8,False,sd+iv+50),0,g) for iv,g in ((0,1),(7,.8),(12,.55))]; y=np.tanh(peak(bp(x,95),850,7,.7)*14); y=bp(bp(y,85),None,5000,4)*np.exp(-t_(2.8)*1.3); add(gtr[:,ch],y,at(ending))
            t=t_(2.4); add(bs,np.sin(2*np.pi*hz(-12)*t)*np.exp(-t*1.8),at(ending),.8)
        d=wet(np.tanh(comp(drum,-13,3.2,.006,.08,4)*1.15),rm,.16)
        st=dict(drum=d,cym=wet(cym,hall,.12),mach=wet(mach,hall,.38),gtr=gtr,bass=np.stack([bs,bs],1),pad=wet(s.pad,hall,.3),lead=wet(delay(s.lead,3,.42,.30),hall,.22),arp=delay(s.arp,3,.45,.4),vox=wet(s.vox,hall,.6),bells=wet(delay(s.bells,6,.5,.4),hall,.7),fx=s.fx,brass=wet(s.brass,hall,.28),clean=wet(delay(s.clean,6,.4,.35),hall,.55))
        st.update(getattr(s,'ex',{}))
        duck=np.ones(N); L=int(.17*SR); env=1-.42*np.exp(-np.arange(L)/SR*17)
        for k in kicks:
            if k+L<N: duck[k:k+L]=np.minimum(duck[k:k+L],env)
        mix=np.zeros((N,2)); e=int(BARS_*BAR*SR); used={}
        for k in list(st):
            v=st.pop(k).astype(np.float32); a=v[np.abs(v).max(1)>1e-3]
            if k not in lv or len(a)<100: continue
            v=v*10**(lv[k]/20)/np.sqrt(np.mean(a**2)); dd=duck if k in('bass','pad','arp') else 1-(1-duck)*.35 if k in('gtr','vox','brass') else np.ones(N); v=v*dd[:,None]; mix+=v; used[k]=v.astype(np.float32)
        if auto: mix*= (10**(np.interp(np.arange(N)/SR/BAR,*zip(*auto))/20))[:,None]
        mix=bp(mix,28)
        if loop: y=mix[:e].copy(); y[:N-e]+=mix[e:]; reps=np.concatenate([y,y,y])
        else: reps=mix.astype(np.float32); del mix,duck,gtr,d
        reps=comp(reps,-12,2,.01,.12,2.5); m=pl.Meter(SR); g=10**((lufs-m.integrated_loudness(reps))/20); x=np.tanh(reps*g*.82)/.82; M=len(x); pk=np.abs(resample_poly(x,2,1,axis=0)).max(1)[::2][:M]; Wn=int(.004*SR); gr=uniform_filter1d(np.minimum(1,.89/maximum_filter1d(pk,Wn*2+1)),Wn); x=x*gr[:,None]
        return x,e,used
def save(name,x,e=None,kb=160,title=None):
    import subprocess
    if e is not None: P=int(.5*SR); x=x[e-P:2*e+P]       # half a second of run-in and run-out round the loop: encoders blur the ends, the game loops inside them
    wavfile.write('t.wav',SR,(np.clip(x,-1,1)*32767).astype(np.int16)); subprocess.run(['ffmpeg','-v','error','-y','-i','t.wav','-c:a','libmp3lame','-b:a','%dk'%kb]+(['-metadata','title='+title,'-metadata','album=Galactic Horizons'] if title else [])+[name],check=True); print(name,'%.2fs'%(len(x)/SR),'LUFS %.1f'%pl.Meter(SR).integrated_loudness(x),'peak %.2f'%np.abs(x).max())
def third(p,maj): sc=[0,2,4,5,7,9,11] if maj else [0,2,3,5,7,8,10]; o,m=divmod(p,12); j=min(range(7),key=lambda q:abs(sc[q]-m)); return sc[(j+2)%7]+12*(o+(j+2)//7)
CLIFT=[0,-4,3,-2,0,-4,5,7]
MELB=[[(0,2,0),(2,2,3),(4,4,7),(8,4,5),(12,4,3)],[(0,6,2),(6,2,5),(8,8,10)],[(0,4,12),(4,4,10),(8,4,8),(12,4,7)],[(0,12,5),(12,4,7)],[(0,4,7),(4,4,10),(8,8,15)],[(0,6,14),(6,2,12),(8,8,10)],[(0,4,8),(4,4,12),(8,4,8),(12,4,5)],[(0,8,7),(8,4,14),(12,4,11)]]
CHB=[0,-2,-4,-2,3,-2,5,7]
def gallop(r): return [(0,3,r,False)]+[(q,1,r,True) for q in (4,6,7)]+[(8,2,r,False)]+[(q,1,r,True) for q in (10,11,12,14,15)]

def galiant(ending=False):
    s=Song(); up=2                                 # the last third is a tone higher: he has grown
    # 1. he arrives (0-16): the whole tune, twice
    for b in range(16): s.riff(b,riffC(CLIFT[b%8])); s.padc(b,1,TR[CLIFT[b%8]],3600,.13)
    for b0,h in ((0,0),(8,1)):
        for i,bar in enumerate(MEL):
            for q,l,p in bar: 
                s.leadn(b0+i,q,l,p,.30)
                if h: s.leadn(b0+i,q,l,third(p,i==7),.17); 
                if h and l>=6: s.brassn(b0+i,q,l,p-12,.2)
    for i,b in enumerate(range(0,16,2)): beat(b,BRK[[1,0,1,2][i%4]],1,1,2,fill=i in(3,7))
    # 2. the academy (16-24): gallop, brass asks, the lead answers
    for b in range(16,24): r=CHB[b-16]; s.riff(b,gallop(r)); s.padc(b,1,TR[r],2600,.10)
    for i,bar in enumerate(MELB):
        for q,l,p in bar: (s.brassn(16+i,q,l,p,.34) if i%4<2 else (s.leadn(16+i,q,l,p,.28),s.brassn(16+i,q,l,p-12,.16)))
    for i,b in enumerate(range(16,24,2)): beat(b,[BRK[0],DBL][i%2],1,1,1,fill=i==3)
    # 3. the quiet boy (24-32): one clean string, the first half of the tune, late and unsure
    for i in range(8):
        b=24+i; r=[0,-4,3,-2,0,-4,5,7][i]; s.padc(b,1,TR[r],700+260*i,.15)
        if i<4 or i>=4:
            for q,l,p in MEL[i]: s.cleann(b,q+(.35 if i<4 else 0),l,p,.5,-.15 if i%2 else .15)
        for q in range(0,16,4 if i<4 else 2): s.cleann(b,q,2,TR[r][(q//2)%3]-(0 if i<4 else 0),.13,.5)
        if i>=2: s.BN.append((b,0,15,r,300+90*i,.7))
        if i>=4: 
            for q in (0,8): add(drum,K,at(b,q),.55+.1*(i-4)); kicks.append(at(b,q))
            for q in ((4,12) if i<6 else range(0,16,2) if i==6 else np.arange(0,16,1)): add(drum,SN[int(q)%4],at(b,q),(.35 if i<6 else .28+.03*q))
    for q,l,p in MEL[7]: s.brassn(31,q,l,p-12,.25)
    s.riser(28,32,.32)
    # 4. the hero (32-48): a tone up, everybody in
    for b in range(32,48): r=CLIFT[b%8]; r_=r+up; s.riff(b,riffC(r_) if b!=47 else [(0,3,9,False),(3,3,9,False),(6,2,9,False),(8,4,7,False),(12,4,7,False)]); s.padc(b,1,[x+up for x in TR[r]] if b!=47 else TR[7],4200,.13)
    for b0 in (32,40):
        for i,bar in enumerate(MEL):
            if b0+i==47: bar=[(0,8,7+0),(8,8,9)]            # A major: the door back to the start
            for q,l,p in bar:
                k=up if b0+i!=47 else 0; s.leadn(b0+i,q,l,p+k,.30); s.leadn(b0+i,q,l,third(p,i==7)+k,.18); s.brassn(b0+i,q,l,p+k-12,.24)
                if b0==40 and l>=4: s.leadn(b0+i,q,l,p+k+12,.09)
    for b in range(40,48):
        r=CLIFT[b%8]
        for q in range(16): c=[x+up for x in TR[r]] if b!=47 else TR[7]; s.arpn(b,q,c[[0,2,1,2][q%4]]+(12 if q%8>3 else 0),.12,5200)
    for i in range(4): 
        for p in [x+up for x in TR[CLIFT[2*i]]]: add(s.vox,choir(p,2*BAR,60+i*3+p,.8),at(40+2*i),.13)
    for i,b in enumerate(range(32,48,2)): beat(b,[BRK[1],DBL,BRK[2],DBL][i%4],1,1,2,fill=i in(3,7))
    for b in (0,8,16,32,40): crash(b,0,.4,0); crash(b,0,.34,1)
    for b in (4,12,20,36,44): crash(b,0,.3,1)
    lv=dict(drum=-15.8,cym=-26,gtr=-17,bass=-20.4,pad=-27.5,lead=-18.8,arp=-31,vox=-28,fx=-31,brass=-21,clean=-19)
    au=[(0,0),(23.95,0),(24,-.8),(28,-.3),(31.9,0),(32,.3),(60,.3)]
    if ending: s.hit(48); x,e,u=s.out(lv,-11.5,False,48,au); save('Galiants_Theme.mp3',x,None,256,"Galiant's Theme"); return x,u
    x,e,u=s.out(lv,-11.8,True,None,au); save('galiant.mp3',x,e); np.save('galiant.npy',x[e:2*e].astype(np.float32)); return x,u

def belt():
    # calm: pads, the far bells with the hidden notes, a breath of arp
    s=Song()
    for b in range(16): s.padc(b,1,TR[CH[b%4]],900,.16)
    for b,p in zip(range(16),[0,None,7,None,6,None,1,None,3,None,None,0,7,6,1,3]):
        if p is not None: add(s.bells,bell(p),at(b),.2,.35 if b%2 else -.35)
    for b in range(16):
        for q in range(0,16,4): c=TR[CH[b%4]]; s.arpn(b,q,c[(q//4)%3],.10,1100)
    s.BN+= [(b,0,15.5,CH[b%4],240,.6) for b in range(8,16)]
    x,e,_=s.out(dict(pad=-20,bells=-24,arp=-33,bass=-25),-19.5); save('belt_calm.mp3',x,e,128)
    # fight: the break, a moving bass, the arp awake
    s=Song()
    for b in range(16):
        r=CH[b%4]; s.padc(b,1,TR[r],1500,.12)
        for q,l in ((0,2),(3,1),(4,2),(7,1),(8,2),(10,2),(13,1),(14,2)): s.BN.append((b,q,l,r+(12 if q in(7,13) else 0),1000,1.))
        for q in range(16): c=TR[r]; s.arpn(b,q,c[[0,1,2,1][q%4]]+(12 if q%8>3 else 0),.15,2600)
    for i,b in enumerate(range(0,16,2)): beat(b,BRK[[0,1,0,2][i%4]],1,1,1,fill=i in(3,7))
    crash(0,0,.35,0)
    x,e,_=s.out(dict(drum=-15.5,cym=-27,bass=-19,pad=-27,arp=-27),-13.5); save('belt_fight.mp3',x,e)
    # heavy: the riff
    s=Song()
    for b in range(0,16,2): s.riff(b,riffA() if (b//2)%4!=3 else riffH()); machine(b,[(12,1.5),(28,1)],.26)
    for i,b in enumerate(range(0,16,2)): beat(b,BRK[[0,1,0,2][i%4]],1,1,1,fill=i in(3,7))
    for b in (0,8): crash(b,0,.4,0); crash(b,0,.34,1)
    x,e,_=s.out(dict(drum=-15.8,cym=-26,mach=-25,gtr=-16.6,bass=-20.4),-12); save('belt_heavy.mp3',x,e)
    # boss: goes ON TOP of heavy. The choir sings the hidden notes, the machines join in
    s=Song()
    for i,b in enumerate((0,3,6,9,12)):
        l=3 if i<4 else 4
        for p,g in ((MOT[i]-12,1),(MOT[i],.8)): add(s.vox,choir(p,l*BAR+.2,300+i*5+p,.9),at(b),g*.5)
        add(s.bells,bell(MOT[i]),at(b),.22,.3)
    for b in range(16): machine(b,[(0,.84),(6,1.5),(11,1.19)],.4)
    for b in range(16):
        for q in range(0,16,2 if b%4!=3 else 1): add(drum,K,at(b,q),.35)
    x,e,_=s.out(dict(vox=-20,bells=-27,mach=-23,drum=-26),-18.5); save('belt_boss.mp3',x,e)
    # last: the chorus chords, wide open, no tune on top: that belongs to Galiant
    s=Song()
    for b in range(16):
        r=CH[b%8]; s.riff(b,riffC(r)); s.padc(b,1,TR[r],3600,.13)
        for q in range(16): c=TR[r]; s.arpn(b,q,c[[0,2,1,2][q%4]]+(12 if q%8>3 else 0),.12,5200)
    for i in range(8):
        for p in TR[CH[i]][:2]: add(s.vox,choir(p,BAR*2+.1,500+i*3+p,.8),at(i*2) if False else at(i),.10); add(s.vox,choir(p,BAR+.1,600+i*3+p,.8),at(i+8),.10)
    for i,b in enumerate(range(0,16,2)): beat(b,[BRK[1],DBL,BRK[2],DBL][i%4],1,1,2,fill=i in(3,7))
    for b in (0,8): crash(b,0,.4,0); crash(b,0,.34,1)
    x,e,_=s.out(dict(drum=-15.6,cym=-26,gtr=-16.8,bass=-20.4,pad=-26,arp=-29,vox=-26),-11.8); save('belt_last.mp3',x,e)
# ── BONE THRONE ── the chase. Galiant asks with the first half of his tune and Badger answers with the second. By the end nobody answers
Q,ANS=MEL[:4],MEL[4:]
def throne():
    # calm: two friends, two clean strings, one on each side. First in turns, then together
    s=Song()
    for b in range(16): s.padc(b,1,TR[CLIFT[b%8]],1300,.14); s.BN.append((b,0,14,CLIFT[b%8],380,.7))
    for i in range(16):
        him=i%8<4; notes=MEL[i%8]
        for q,l,p in notes:
            s.cleann(i,q,l,p,.5,-.5 if him else .5)
            if i>=8: s.cleann(i,q,l,third(p,i%8==7),.32,.5 if him else -.5)
    for b in range(16):
        for q in range(0,16,2): s.cleann(b,q,2,TR[CLIFT[b%8]][(q//2)%3]-12,.11,.2)
        for q in range(0,16,4): add(cym,HH[q//4%6],at(b,q+2),.2,.3)
        if b>=8: add(drum,K,at(b),.5); add(drum,GH[b%4],at(b,8),.5)
    x,e,_=s.out(dict(clean=-17,pad=-25,bass=-24,cym=-34,drum=-27),-17); save('throne_calm.mp3',x,e,128)
    # fight: quick and light
    s=Song()
    for b in range(16):
        r=CLIFT[b%8]; s.padc(b,1,TR[r],1700,.12)
        for q,l in ((0,1),(2,1),(3,2),(6,1),(8,1),(10,2),(12,1),(14,1)): s.BN.append((b,q,l,r+(12 if q in(6,14) else 0),1100,1.))
        for q in range(16): c=TR[r]; s.arpn(b,q,c[[0,2,1,2][q%4]]+(12 if q%8>3 else 0),.15,3000)
    for i,b in enumerate(range(0,16,2)): beat(b,BRK[[1,2,1,0][i%4]],1,1,1,fill=i in(3,7))
    crash(0,0,.35,0)
    x,e,_=s.out(dict(drum=-15.5,cym=-27,bass=-19,pad=-27,arp=-26),-13.5); save('throne_fight.mp3',x,e)
    # heavy: it is behind you. A gallop that never stops, its steps on every bar, an alarm
    s=Song(); RT=[0,0,1,0,0,0,3,1]
    for b in range(16):
        r=RT[b%8]; s.riff(b,gallop(r)); machine(b,[(0,.5)],.5)
        if b%2: machine(b,[(12,1.5),(14,1.68)],.24)
        for q in range(16): s.arpn(b,q,[12,12,13,12][(q//2)%4] if b%4==3 else [0,12,7,12][q%4]+(r if b%8 in(2,6,7) else 0),.14,3600)
        if b%8 in(6,7): s.brassn(b,0,14,r-12,.3)
    for i,b in enumerate(range(0,16,2)): beat(b,[DBL,BRK[1]][i%2],1,1,1,fill=i in(3,7))
    for b in (0,8): crash(b,0,.4,0); crash(b,0,.34,1)
    x,e,_=s.out(dict(drum=-15.6,cym=-26,mach=-23,gtr=-16.8,bass=-20.4,arp=-28,brass=-25),-12); save('throne_heavy.mp3',x,e)
    # boss: holding the line. Goes on top of heavy: a horn as big as a ship, and people singing
    s=Song()
    for b in range(0,16,4): s.brassn(b,0,24,-12,.45); s.brassn(b+2,0,14,[-11,-9,-11,-5][b//4],.45); add(s.bells,bell([0,7,6,3][b//4]),at(b),.22,.3)
    for i in range(8):
        for p in TR[[0,1,0,3][i%4]]: add(s.vox,choir(p,2*BAR+.1,700+i*3+p,.8),at(2*i),.12)
    for b in range(16):
        for q in (0,3,6,8,11,14): add(drum,K,at(b,q),.4)
    x,e,_=s.out(dict(vox=-20,bells=-28,brass=-20,drum=-26),-18); save('throne_boss.mp3',x,e)
    # last: running for the gate. The brass asks, twice, and where the answer should be there is only the machine
    s=Song()
    for b in range(16):
        r=CLIFT[b%8]; s.riff(b,riffC(r) if b%2 else gallop(r)); s.padc(b,1,TR[r],3400,.13)
        for q in range(16): c=TR[r]; s.arpn(b,q,c[[0,2,1,2][q%4]]+(12 if q%8>3 else 0),.12,4600)
        if b%8>=4: machine(b,[(0,.5),(6,1.5),(11,1.19)],.42)
    for b0 in (0,8):
        for i,bar in enumerate(Q):
            for q,l,p in bar: s.brassn(b0+i,q,l,p,.34); s.leadn(b0+i,q,l,p,.17)
    for i,b in enumerate(range(0,16,2)): beat(b,[DBL,BRK[2],DBL,BRK[1]][i%4],1,1,2,fill=i in(3,7))
    for b in (0,8): crash(b,0,.4,0); crash(b,0,.34,1)
    x,e,_=s.out(dict(drum=-15.6,cym=-26,mach=-24,gtr=-17,bass=-20.4,pad=-26,arp=-30,brass=-19.5,lead=-24),-11.8); save('throne_last.mp3',x,e)
    # scene: the argument. His half of the tune at half speed, alone. Badger starts to answer once, an octave down, and stops
    s=Song()
    for i,bar in enumerate(Q):
        for q,l,p in bar: w=(i*16+q)*2; s.cleann(w//16,w%16,l*2,p,.5,-.2)
    for b in range(0,16,2): s.padc(b,2,TR[[0,-4,3,-2,0,-4,5,0][b//2]],620,.15)
    for q,l,p in ANS[0][:3]: w=11*16+q*2; s.cleann(w//16,w%16,l*2,p-12,.34,.55)
    s.BN+=[(b,0,15,[0,-4,3,-2,0,-4,5,0][b//2],230,.6) for b in range(0,16,2)]
    x,e,_=s.out(dict(clean=-18,pad=-24,bass=-27),-19.5); save('throne_scene.mp3',x,e,128)

# ── LONG SHADOW ── the Dominion. Half the speed, twice the weight, and D A Ab Eb F everywhere
def shadow():
    HT=("X.....X...X.....X..X......X.X...","........X...o...........X..o.o..")
    HT2=("X.X...X...X..XX.X..X..X...X.X.XX","........X...o..o........X..o..oo")
    def djent(end=False):
        m=lambda q:(q,1,0,True); L=[m(0),m(1),m(3),(4,2,1,False),m(7),m(8),m(10),(11,3,0,False),m(16),m(17),m(19),(20,2,6,False),m(23)]
        return L+([(24,4,7,False),(28,4,1,False)] if end else [m(24),m(26),(27,2,3,False),(29,3,1,False)])
    # calm: something enormous, far away
    s=Song()
    for b in range(0,16,2): s.padc(b,2,[(0,3,7),(0,3,6),(1,5,8),(0,3,7)][b//2%4],560,.18); s.BN.append((b,0,30,[0,0,1,0][b//2%4],210,.8))
    for i,b in enumerate((0,3,6,9,12)): add(s.bells,bell(MOT[i]),at(b),.24,.3*(-1)**i); add(s.vox,choir(MOT[i]-12,2.6*BAR,820+i,.6),at(b),.1)
    for b in (5,13): machine(b,[(8,.5)],.2)
    x,e,_=s.out(dict(pad=-19,bells=-24,bass=-23,vox=-27,mach=-32),-19); save('shadow_calm.mp3',x,e,128)
    # fight: half time, a bass that growls
    s=Song()
    for b in range(16):
        r=[0,0,1,0,0,0,3,1][b%8]; s.padc(b,1,TR[r] if r in TR else TR[0],900,.12)
        for q,l in ((0,3),(4,1),(6,2),(10,2),(13,1),(14,2)): s.BN.append((b,q,l,r+(12 if q==13 else 0),1300,1.))
        for q in (2,5,7,10,13,15): s.arpn(b,q,[0,3,7,6][(q+b)%4],.15,1700)
    for i,b in enumerate(range(0,16,2)): beat(b,[HT,HT2][i%2],1.05,1.1,1,fill=i==7)
    crash(0,0,.38,0); crash(8,0,.3,1)
    x,e,_=s.out(dict(drum=-15.2,cym=-27,bass=-18.4,pad=-27,arp=-29),-13.5); save('shadow_fight.mp3',x,e)
    # heavy: the wall
    s=Song()
    for b in range(0,16,2): s.riff(b,djent(b%8==6)); machine(b,[(8,.75),(24,.6)],.34)
    for i,b in enumerate(range(0,16,2)): beat(b,[HT2,HT,HT2,HT2][i%4],1.1,1.15,2,fill=i in(3,7))
    for b in (0,4,8,12): crash(b,0,.4,b//4%2)
    x,e,_=s.out(dict(drum=-15.4,cym=-25.5,mach=-24,gtr=-16.2,bass=-19.6),-11.8); save('shadow_heavy.mp3',x,e)
    # boss: on top of heavy. The choir sings the five notes, horns under it
    s=Song()
    for i,b in enumerate((0,3,6,9,12)):
        l=3 if i<4 else 4
        for p,g in ((MOT[i]-12,1),(MOT[i],.8)): add(s.vox,choir(p,l*BAR+.2,300+i*5+p,.9),at(b),g*.5)
        s.brassn(b,0,l*16-6,MOT[i]-12,.4); add(s.bells,bell(MOT[i]),at(b),.24,.3)
    for b in range(16): machine(b,[(0,.84),(6,1.5),(11,1.19)],.4)
    x,e,_=s.out(dict(vox=-19.5,bells=-27,brass=-22,mach=-24),-18); save('shadow_boss.mp3',x,e)
    # last: it is breaking, and everything doubles its speed
    s=Song()
    for b in range(0,16,2): s.riff(b,riffA() if b%8!=6 else riffH())
    for b in range(16):
        for q in range(16): s.arpn(b,q,TR[0 if b%8<6 else 1][[0,2,1,2][q%4]]+(12 if q%8>3 else 0),.12,5200)
    for i in range(5):
        l=(3 if i<4 else 4); b=3*i
        for k in range(l*2): s.leadn(b+k//2,8*(k%2),7,MOT[i]+(0 if k%2 else 12),.24)
        for p in (MOT[i]-12,MOT[i]): add(s.vox,choir(p,l*BAR+.2,350+i*5+p,.9),at(b),.3)
    for i,b in enumerate(range(0,16,2)): beat(b,[DBL,BRK[1],DBL,BRK[2]][i%4],1.05,1.1,2,fill=i in(3,7))
    for b in (0,4,8,12): crash(b,0,.4,b//4%2)
    x,e,_=s.out(dict(drum=-15.4,cym=-25.5,gtr=-16.6,bass=-20,arp=-30,lead=-22,vox=-25),-11.6); save('shadow_last.mp3',x,e)
# ── THE END OF ACT ONE ── timed to the last shot (rooms.js, galaxy): seconds, not bars. His half of the tune, slow, and it grows with the picture.
# Badger's half never comes. Eight suns go out from 10.4 s on, and each one takes something away. At 15.2 s two of the five hidden notes, very far away
def end():
    s=Song(); X=lambda sec: (int(sec/S16)//16, (sec/S16)%16); L=lambda sec: sec/S16; SUNS=[10.4+i*.55 for i in range(8)]
    # the tune at a third of its speed, first one string, then a second, then horns
    k=2.35; i0=.9; notes=[(i*16+q,l,p) for i,bar in enumerate(Q) for q,l,p in bar]; tm=lambda st: i0+st*S16*k
    for st,l,p in notes:
        a=tm(st); b,q=X(a); g=min(1,.55+a/14); s.cleann(b,q,l*k,p,.5*g,-.18)
        if a>4.6: s.cleann(b,q,l*k,p-12,.30,.2)
        if a>6.4: s.brassn(b,q,l*k*.96,p-12,.16+.03*(a-6.4))
        if a>8.2: s.leadn(b,q,l*k*.96,p,.09+.02*(a-8.2),None,2600)
    for j,(r,sec) in enumerate(zip([0,-4,3,-2],[0,4.05,7.3,10.35])):          # the chords under it, opening
        b,q=X(sec); d=[4.3,3.5,3.3,2.3][j]; n=int(d*SR); t=np.arange(n)/SR; e=np.minimum(1,t/1.1)*np.minimum(1,(d-t)/.5)
        for z,p in enumerate(TR[r]): add(s.pad,bp(saws(hz(p,146.83),n,7,13,j*7+z),130,[520,900,1700,2600][j])*e[:,None],at(b,q),.15)
        s.BN.append((b,q,L(d)-1,r,[190,240,330,420][j],.7))
        if j>=2:
            for p in TR[r]: add(s.vox,choir(p,d+.3,900+j*9+p,.8),at(b,q),.16)
    # the title: everything at once, D and A and nothing in between, and it hangs there
    b,q=X(12.4); add(drum,K,at(b,q),1.); crash(b,q,.5,0); crash(b,q,.34,1)
    for p in (0,7,12): s.brassn(b,q,L(2.2),p-12,.3); add(s.vox,choir(p,3.2,970+p,.9),at(b,q),.2)
    s.BN.append((b,q,L(2.6),0,320,.9))
    # the suns: a low bell and a thud each, one semitone lower every time
    for i,sec in enumerate(SUNS):
        b,q=X(sec); add(s.bells,bell(-10-i,2.2),at(b,q),.20*(1-.05*i),.7-.17*i); add(drum,K,at(b,q),.42)
    # and somebody else
    for sec,p in ((15.2,7),(15.75,6)): b,q=X(sec); add(s.bells,bell(p+12,3.4),at(b,q),.34,.1); add(s.bells,bell(p,3.4),at(b,q),.12,-.1)
    au=[(0,-11),(5/BAR,-7),(9/BAR,-3),(12.3/BAR,-.5),(12.45/BAR,2.5),(14.6/BAR,-3),(15.1/BAR,-3),(20,-3)]
    x,e,u=s.out(dict(clean=-18.5,pad=-23,bass=-23,brass=-21,lead=-27,vox=-25,bells=-24,drum=-25,cym=-28),-16.5,False,None,au)
    f=int(19.6*SR); x=x[:f]*np.minimum(1,(f-np.arange(f))/SR/1.6)[:,None]; save('act_end.mp3',x,None,128); return x,u
# ── THE ASCENDANT ── the chase (Act 3). The five hidden notes, D A Ab Eb F, come out of hiding. First the way you have always heard them, far bells and a low choir.
# Then it sees you, and high strings slide from each note into the next: up a scream, and then it sags. Under that five notes run against sixteen steps, so it never settles.
# The chimes are its voice: they answer the strings, and they gather faster and faster before every charged shot. The key climbs a semitone at a time from D to the D above, and that last step is Badger.
# 0 it is there | 8 one shot | 12 it turns | 20 run | 36 it climbs | 52 it hit you | 60 run | 76 no way out | 92 Badger
# a singing voice with no words, made harmonic by harmonic: how loud each one is comes from the shape of the mouth. V: the five resonances (Hz, width, dB) of a vowel
V={'a':((800,90,0),(1150,100,-5),(2900,140,-17),(3900,160,-20),(4950,200,-40)),'o':((450,60,0),(800,90,-9),(2830,130,-19),(3800,150,-22),(4950,200,-44)),'u':((330,60,0),(700,80,-15),(2700,170,-30),(3800,190,-36),(4950,200,-55)),'i':((300,60,0),(2100,110,-13),(2950,140,-16),(3900,160,-24),(4950,200,-44)),
   'A':((620,80,0),(1040,90,-6),(2250,140,-9),(2500,150,-10),(2900,170,-19)),'O':((400,60,0),(750,80,-10),(2400,130,-18),(2650,140,-20),(2950,160,-32))}
def voice(pch,vow,seed,air=.05,tilt=1.0):          # pch: semitones over D4 per sample. vow: [(0..1, vowel), ...]
    r=np.random.default_rng(seed); n=len(pch); H=64; m=n//H+2; ti=np.arange(m)*H; f=293.66*2**(pch/12)*2**(np.interp(np.arange(n),np.arange(0,n+4000,2000),np.cumsum(r.normal(0,2.2,len(np.arange(0,n+4000,2000))))*.35)/1200)
    fc=np.interp(ti,np.arange(n),f); u=ti/n; W=[np.interp(u,[a for a,_ in vow],[float(j==k) for j in range(len(vow))]) for k in range(len(vow))]
    def env(x):
        o=0
        for w,(_,v) in zip(W,vow):
            e=0
            for q,(F,bw,db) in enumerate(V[v]): F_=np.maximum(F,fc*1.02) if q==0 else F; e=e+10**(db/20)/np.sqrt(1+((x-F_)/(bw*1.3))**2)      # high notes: a singer opens the mouth until the first resonance is on the note
            o=o+w*e
        return o
    ph=2*np.pi*np.cumsum(f)/SR; y=np.zeros(n); K=int(min(60,9500/fc.min()))
    for k in range(1,K+1):
        a=env(k*fc)*k**-tilt*(k*fc<10500)*(1+.05*np.sin(2*np.pi*(3+r.random()*3)*ti/SR+k)); y+=np.interp(np.arange(n),ti,a)*np.sin(k*ph+r.random()*6)
    z=r.standard_normal(n); b=sum(10**(db/20)*bp(z,F*.85,F*1.15) for F,bw,db in V[vow[-1][1]][:4]); return y+air*b*3
def whisper(dur,seed):                             # nobody is saying anything. It only sounds like it
    r=np.random.default_rng(seed); n=int(dur*SR); o=np.zeros(n); x=0
    while x<n: l=int(r.uniform(.07,.24)*SR); v=V[r.choice(list('aoui'))]; z=r.standard_normal(l); y=sum(10**(db/40)*bp(z,F*.8,F*1.2) for F,_,db in v[:4])+.25*bp(z,5000,9000)*(r.random()<.4); y*=np.sin(np.pi*np.linspace(0,1,l))**.7*r.uniform(.4,1); k=min(l,n-x); o[x:x+k]+=y[:k]; x+=int(l*r.uniform(.75,1.2))+int(SR*.12*(r.random()<.16))
    return o*np.sin(np.pi*np.linspace(0,1,n))**.5
def ghost():
    s=Song(); cry=np.zeros((N,2),np.float32); spic=np.zeros((N,2),np.float32); sir=np.zeros((N,2),np.float32); tk=np.zeros((N,2),np.float32); boom=np.zeros((N,2),np.float32); far=np.zeros((N,2),np.float32); chm=np.zeros((N,2),np.float32); thr=np.zeros((N,2),np.float32); g5=lambda i:MOT[i%5]+12*(i//5)
    def slide(b,q,l,p0,p1,g,trem=0,wide=20,late=.38):   # a section of high strings bowing too hard: from one note into the next
        n=int((l*S16+.12)*SR); t=np.arange(n)/SR; T=l*S16; r=np.random.default_rng(int(b*16+q)*7+p0); u=np.clip((t/T-late)/(.86-late),0,1); u=u*u*(3-2*u); o=np.zeros((n,2))
        for i in range(14):
            lag=r.uniform(-.05,.05); uu=np.clip(u+lag*(u>0)*(u<1),0,1); vib=.22*np.sin(2*np.pi*(6.3+r.uniform(-.6,.6))*t+r.random()*6)*np.minimum(1,t*4); pch=p0+(p1-p0)*uu+vib+r.uniform(-wide,wide)/100+(12 if i%4==3 else 0)+(1 if i==6 else 0)
            w=2*((np.cumsum(hz(pch,587.33))/SR+r.random())%1)-1; a=(r.uniform(-.95,.95)+1)*np.pi/4; o+=np.stack([w*np.cos(a),w*np.sin(a)],1)*(.55 if i%4==3 else 1)
        o=o/3.7+bp(r.standard_normal((n,2)),2500,8000)*.10; o=np.tanh(o*1.5); o=peak(peak(bp(o,520,9000),2900,6,1.1),1300,-3,.8)
        e=np.minimum(1,t/.03)*(.45+.55*np.minimum(1,t/T)**1.4)*np.minimum(1,np.maximum(0,(n/SR-t))/.10)
        if trem: e=e*(.55+.45*np.abs(np.sin(np.pi*trem*t)))
        add(cry,o*e[:,None],at(b,q),g)
    ACC=(0,3,6,8,11,14); sop=np.zeros((N,2),np.float32); cho=np.zeros((N,2),np.float32); wsp=np.zeros((N,2),np.float32)
    def sing(b,q,l,p0,p1,g,vow=((0,'u'),(.3,'o'),(1,'a')),pan=0,seed=1,late=.34,air=.05,buf=None):      # one singer, from one note into the next
        n=int((l*S16+.14)*SR); t=np.arange(n)/SR; T=l*S16; u=np.clip((t/T-late)/.42,0,1); u=u*u*(3-2*u); vb=np.minimum(1,np.maximum(0,t-.22)*2.6)*.42*np.sin(2*np.pi*(5.5+.25*np.sin(t*2))*t+seed); x=voice(p0+(p1-p0)*u-1.3*np.exp(-t*15)+vb,vow,seed+int(b*16+q),air); e=np.minimum(1,t/.07)*(.6+.4*np.sin(np.pi*np.minimum(1,t/T))**.8)*np.minimum(1,np.maximum(0,n/SR-t)/.14); add(sop if buf is None else buf,x*e,at(b,q),g,pan)
    def aria(b,g,k=1.,tr=0,**kw):
        for st,l,i in ((0,20,0),(20,12,1),(32,14,2),(46,18,3)): x=st*k; sing(b+int(x)//16,x%16,l*k,MOT[i]+tr,MOT[i+1]+tr,g,seed=3+i,**kw)
    _h={}
    def hah(b,q,ps,g,l=1.7,v='A',M=5):                  # a crowd that hits the note and lets go
        for j,p in enumerate(ps):
            for m in range(M):
                key=(p,m,l,v)
                if key not in _h: n=int(l*S16*SR); t=np.arange(n)/SR; z=np.random.default_rng(m*31+p+99); _h[key]=voice(np.full(n,p+z.uniform(-.16,.16))-2.2*np.exp(-t*38),((0,v),(1,v)),m*17+p+200,.16,.85)*np.minimum(1,t/.008)*np.exp(-t*3)*np.minimum(1,(n/SR-t)/.05)
                add(cho,_h[key],at(b,q)+int(abs(R.normal(0,.009))*SR),g*(1 if j<2 else .7),(m/(M-1)-.5)*1.7)
    def crowd(b,l,ps,g,v0='O',v1='A'):                  # and a crowd that holds it
        for j,p in enumerate(ps):
            for m in range(5):
                n=int((l*BAR+.2)*SR); t=np.arange(n)/SR; z=np.random.default_rng(m*7+p+int(b)); x=voice(p+z.uniform(-.13,.13)+.16*np.sin(2*np.pi*z.uniform(4.6,5.8)*t+z.random()*6)*np.minimum(1,t),((0,v0),(.6,v1),(1,v1)),m*13+p+int(b*3)+400,.07,.95); add(cho,x*np.minimum(1,t/.3)*np.minimum(1,(n/SR-t)/.3),at(b),g*(1 if j<2 else .75),(m/4-.5)*1.8)
    def inhale(b,q,secs,g): n=int(secs*SR); u=np.linspace(0,1,n); z=R.standard_normal(n); add(wsp,(bp(z,700,1900)+.7*bp(z,2300,4200))*u**2.4*np.minimum(1,(1-u)*30),at(b,q)-0,g)
    # who sings: she is alone, close, and in no hurry. The crowd is not
    for b,l,pn,sd in ((1,4,-.8,1),(3.6,3.6,.85,2),(11,1.8,-.7,3),(53,4,.8,4),(56,3.6,-.8,5)): add(wsp,whisper(l*BAR,sd),at(b),.5,pn)
    sing(3,0,46,0,7,.42,((0,'u'),(.5,'o'),(1,'o')),-.25,late=.4,air=.12); sing(6,0,30,7,6,.5,((0,'o'),(1,'a')),-.2)
    inhale(7,1,1.0,1.); inhale(11,0,1.2,.9); inhale(51,1,1.0,1.); inhale(91,1,1.0,1.)
    aria(12,.55,1,0); aria(16,.62,1,0); aria(24,.8,1,0); aria(32,.85,1,0)
    for b in range(28,36): [hah(b,q,(-24,-12),.30) for q in ((0,11) if b<32 else (0,3,11))]
    for b in range(36,52):
        k=(b-36)//4; [hah(b,q,(k-24,k-12,k-5),.34 if q else .46) for q in ((0,6,11) if b<44 else ACC)]
        if b%4==3: hah(b,12,(k-11,k+1),.5,3.4)
    aria(40,.62,1,1); aria(48,.75,1,3)
    aria(53,.62,1.7,0,vow=((0,'u'),(.5,'o'),(1,'o')),pan=.15,air=.14)        # you cannot hear anything else. It is almost kind
    for j in range(4):
        k=4+j; b=60+4*j; crowd(b,4,(k-12,k-5,k-6,k),.13+.02*j); [hah(b+c,q,(k-24,k-12),.42) for c in range(4) for q in (0,3,11)]
        if j%2: aria(b,.72,1,k)
    for b in range(76,92): k=4+(b-60)//4; [hah(b,q,(k-24,k-12,k-5,k),.40 if q%8 else .55) for q in (ACC if b<84 else (0,2,4,6,8,10,12,14))]
    for j in range(3): k=8+j; crowd(76+4*j,4,(k-12,k-6,k),.17+.03*j)
    aria(76,.62,1,8); aria(80,.66,1,9); aria(84,.72,1,10); sing(88,0,60,11,23,.72,((0,'o'),(.4,'a'),(1,'a')),0,late=.2)      # she goes up the whole octave, and is cut off
    _b={}
    def ch(t0,p,g,pan=0,d=1.7):                         # one chime: the far bell, close, with a glass octave on top. t0 in steps
        if (p,d) not in _b: x=bell(p,d); y=bell(p+12,d)*np.exp(-t_(d)*2.2); _b[(p,d)]=x+.5*y
        add(chm,_b[(p,d)],int(t0*S16*SR),g,pan)
    def cue(b,q,tr,step,g,up=0): [ch(b*16+q+i*step,MOT[i]+tr+up,g*(1 if i in(0,1) else .85),.7*(-1)**i) for i in range(5)]      # all five, quick: it has seen you
    def loop(b0,b1,step,tr,g0,g1,up=12):                # the five notes round and round, never in step with the drums
        n=int((b1-b0)*16/step)
        for i in range(n): x=b0*16+i*step; b=int(x//16); ch(x,MOT[i%5]+tr(b)+up,g0+(g1-g0)*i/n,.8*np.sin(i*1.3),.9)
    def gather(b0,b1,tr,g):                             # faster and faster: a charged shot is coming
        x=b0*16.; i=0; e=b1*16-2
        while x<e: u=(x-b0*16)/(e-b0*16); ch(x,MOT[i%5]+tr+12*int(u*2.4),g*(.45+.55*u),.8*(-1)**i,.8); x+=4*(1-u)**1.3+.5; i+=1
    def ther(b,q,l,p0,p1,g):                            # the voice of every flying saucer
        n=int((l*S16+.1)*SR); t=np.arange(n)/SR; T=l*S16; u=np.clip((t/T-.3)/.5,0,1); u=u*u*(3-2*u); pch=p0+(p1-p0)*u+.34*np.minimum(1,t*2.5)*np.sin(2*np.pi*5.4*t); w=2*np.pi*np.cumsum(hz(pch,587.33))/SR; x=np.sin(w)+.22*np.sin(2*w)+.07*np.sin(3*w); e=np.minimum(1,t/.09)*np.minimum(1,np.maximum(0,n/SR-t)/.1); add(thr,np.stack([x*.8,x],1)*e[:,None],at(b,q),g)
    def ufo(b,g,k=1.,tr=0):
        for st,l,i in ((0,20,0),(20,12,1),(32,14,2),(46,18,3)): x=st*k; ther(b+int(x)//16,x%16,l*k,MOT[i]+tr,MOT[i+1]+tr,g)
    def theme(b,g,k=1.,tr=0,trem=0):                    # four slides over four bars (k=1): D>A, A>Ab, Ab>Eb, Eb>F
        for st,l,i in ((0,20,0),(20,12,1),(32,14,2),(46,18,3)): x=st*k; slide(b+int(x)//16,x%16,l*k,MOT[i]+tr,MOT[i+1]+tr,g,trem)
    def sp(b,q,p,g,cut=2200,l=.9):                      # low strings, short and hard
        n=int(l*S16*SR*1.5); t=np.arange(n)/SR; x=saws(hz(p),n,6,16,int(b*16+q)%9)+.6*saws(hz(p+12),n,4,12,int(b*16+q)%7+20); x=bp(x,70,cut)+bp(np.random.default_rng(int(b*16+q)).standard_normal((n,2)),900,4500)*np.exp(-t*90)[:,None]*.35; add(spic,np.tanh(x*1.3)*(np.exp(-t*13)*np.minimum(1,t/.003)*np.minimum(1,(n/SR-t)/.01))[:,None],at(b,q),g)
    ACC=(0,3,6,8,11,14)                                 # 3+3+2+3+3+2
    def run(b,tr=0,g=1.,cut=2200,five=True):
        for q in range(16): i=b*16+q; sp(b,q,(MOT[i%5]+tr if q in ACC and five else tr),g*(1. if q in ACC else .5),cut)
    def siren(b0,b1,p0,p1,g):                           # it only ever goes up: octaves that fade in below and out above
        n=at(b1)-at(b0); u=np.linspace(0,1,n); o=np.zeros((n,2))
        for k in range(5):
            x=(k+u*(p1-p0)/12)%5; am=np.exp(-((x-2.4)/1.05)**2); pch=12*(x-2.4)+p0
            for d,a in ((-.09,.25),(.09,1.3)): w=np.sin(2*np.pi*np.cumsum(hz(pch+d,523.25))/SR); w=np.tanh(w*2.2); o+=np.stack([w*np.cos(a),w*np.sin(a)],1)*am[:,None]
        add(sir,bp(o,200,6000)*(.12+.88*u[:,None]**1.7),at(b0),g)
    def taiko(b,q,g,f=58):
        t=t_(1.1); x=np.sin(2*np.pi*np.cumsum(f+70*np.exp(-t*30))/SR)*np.exp(-t*4.6)+bp(R.standard_normal(len(t)),150,1400)*np.exp(-t*38)*.7; add(tk,fade(np.tanh(x*1.8),.0005,.1),at(b,q),g); kicks.append(at(b,q))
    def shot(b,q,g):                                    # one charged shot. That was a Dominion
        t=t_(5.5); r=np.random.default_rng(5); x=np.stack([bp(r.standard_normal(len(t)),30,900)*np.exp(-t*1.05)+bp(r.standard_normal(len(t)),900,9000)*np.exp(-t*5) for _ in(0,1)],1); sub=np.sin(2*np.pi*np.cumsum(24+90*np.exp(-t*3.2))/SR)*np.exp(-t*.9); add(boom,np.tanh((x*.9+sub[:,None]*1.5)*1.8),at(b,q),g)
        lo=np.interp(np.arange(0,len(CL)-1,.42),np.arange(len(CL)),CL); add(boom,lo,at(b,q),g*.5,-.3); crash(b,q,.6,0); crash(b,q,.5,1)
    def charge(b0,q0,secs,g):                           # light going in instead of out
        n=int(secs*SR); u=np.linspace(0,1,n); f=180*2**(4.3*u**1.6); w=np.sin(2*np.pi*np.cumsum(f)/SR+2.6*u*np.sin(2*np.pi*np.cumsum(f*1.618)/SR)); w=w*(.6+.4*np.sign(np.sin(2*np.pi*np.cumsum(6+34*u**2)/SR))); x=bp(R.standard_normal((n,2)),800,9000); add(boom,(w[:,None]*.5+x*.35)*(u**2.2)[:,None],at(b0,q0),g)
    def ring(b,l,g):                                    # your ears after it
        n=int(l*BAR*SR); t=np.arange(n)/SR; x=(np.sin(2*np.pi*3729*t)+.7*np.sin(2*np.pi*3951*t))*np.exp(-t*3/(l*BAR)); add(far,np.stack([x,np.roll(x,40)],1)*np.minimum(1,t/.02)[:,None],at(b),g)
    def drone(b,l,ch,cut,g): 
        n=int(l*BAR*SR); t=np.arange(n)/SR; e=np.minimum(1,t/1.2)*np.minimum(1,(l*BAR-t)/.6)
        for j,p in enumerate(ch): add(s.pad,bp(saws(hz(p,146.83),n,7,17,int(b)*7+j),60,cut)*(e*(.8+.2*np.sin(2*np.pi*.31*t+j)))[:,None],at(b),g)
    def beatp(b,g,far_=1.): taiko(b,0,g,46); taiko(b,3,g*.6,46)      # your own heart
    # 0. it is there. You know these notes
    drone(0,8,(-12,-11,-6),420,.2); s.BN.append((0,0,126,-12,150,.8))
    for i,b in enumerate((0,1.5,3,4.5,6)): add(s.bells,bell(MOT[i]),at(b),.3,.4*(-1)**i); add(s.vox,choir(MOT[i]-12,2*BAR,820+i,.6),at(b),.12+.03*i)
    for i,b in enumerate((.75,2.25,3.75,5.25)): ch(b*16,MOT[i]+12,.10+.03*i,.6*(-1)**(i+1),2.6)
    gather(6,8,0,.34); charge(6,4,1.75*BAR-S16*2,.9)
    # 8. one shot. Then nothing
    shot(8,0,1.); ring(8.2,3.6,.3); beatp(10,.45); beatp(11,.6); slide(11,4,12,0,1,.10); cue(10,8,0,3,.30)
    # 12. it turns to you
    theme(12,.5); theme(16,.62); ufo(12,.34); ufo(16,.42); cue(12,0,12,1,.5); cue(15,0,0,2,.42,12); cue(19,0,0,2,.5,12)
    for b in range(12,20):
        run(b,0,.35+.08*(b-12),600+190*(b-12),b>=16)
        for q in ((0,6,11) if b<16 else (0,3,6,8,11,14)): taiko(b,q,.75 if q==0 else .5)
        s.BN.append((b,0,15,0,200+50*(b-12),.8))
    s.riser(17,20,.34); add(drum,SN[1],at(19,8),.7); [add(drum,SN[q%4],at(19,q),.45+.05*(q-10)) for q in range(10,16)]
    # 20. run
    RT=[0,0,1,0,0,0,-1,1]
    for b in range(20,36):
        r=RT[(b-20)%8]; run(b,r,1.,2600)
        for q,l in ((0,2),(3,2),(6,1),(8,2),(11,2),(14,1)): s.BN.append((b,q,l,r,1000,1.))
        for q in range(16): s.arpn(b,q,g5((b*16+q)%10)+r,.13,2400)
        taiko(b,0,.7); taiko(b,11,.4)
        if b%4==3: s.brassn(b,0,6,r-12,.34); s.brassn(b,6,10,r-11,.38)
    theme(20,.62); theme(24,.62); theme(28,.7,.5); theme(30,.7,.5); theme(32,.75,1,0,13)
    for b in (20,23,27,29,31,33,35): cue(b,2 if b>20 else 0,0,2 if b<28 else 1,.85,12)
    loop(28,36,3,lambda b:0,.30,.5)
    for i,b in enumerate(range(20,36,2)): beat(b,BRK[[0,1,2,1][i%4]],1,1,1,fill=i in(3,7))
    # 36. it climbs, a semitone every four bars, and the choir is not hiding anymore
    for b in range(36,52):
        r=(b-36)//4; run(b,r,1.,3200)
        for q,l in ((0,2),(3,2),(6,1),(8,2),(11,2),(14,1)): s.BN.append((b,q,l,r,1200,1.))
        for q in ACC: s.brassn(b,q,1.5,r-12,.22 if q else .34)
        for q in (0,6,11): taiko(b,q,.8 if q==0 else .5)
        if b%2: machine(b,[(6,1.5),(14,1.19)],.3)
    for i in range(5):
        l=3 if i<4 else 4; b=36+3*i
        for p,g in ((MOT[i]-12,1),(MOT[i],.8),(MOT[i]-24,.7)): add(s.vox,choir(p+(b-36)//4,l*BAR+.2,300+i*5+p,1.),at(b),g*.5)
    for j in range(4): theme(36+4*j,.62+.05*j,1,j,13 if j>1 else 0)
    siren(36,44,0,12,.4); siren(44,52,0,17,.6); [theme(44+4*j,.30+.1*j,1,14+j) for j in range(2)]; ufo(40,.34,1,13); ufo(48,.44,1,15)
    loop(36,50,2,lambda b:min(3,(b-36)//4),.36,.52); [cue(b,0,(b-36)//4,1,.6,24) for b in (36,40,44,48)]; gather(50,52,3,.6)
    for i,b in enumerate(range(36,52,2)): beat(b,[BRK[1],DBL,BRK[2],DBL][i%4],1,1,2,fill=i in(3,7))
    charge(50,8,1.5*BAR-S16,.8)
    # 52. it hit you. You are spinning and you cannot hear
    shot(52,0,.9); ring(52.1,6.5,.5); drone(53,7,(-12,-11),260,.2)
    for b in range(53,60): beatp(b,.5+.06*(b-53))
    for i,b in enumerate((53.5,54.75,56,57.25,58.5)): add(s.bells,bell(MOT[i]),at(b),.26,.6*(-1)**i); add(s.bells,bell(MOT[i]-.35),at(b+.03),.16,-.6*(-1)**i)
    for b in range(57,60): run(b,0,.12+.16*(b-57),500+500*(b-57))
    slide(56,0,62,0,7,.55,13,45,.1); s.riser(57,60,.4); charge(58,0,2*BAR-S16*2,.4)
    ufo(54,.30,1.4,0); cue(59,6,4,2,.5,12)
    # 60. run. The riff has had these notes in its accents since the Broken Belt. From here every four bars are higher than the last: 4 5 6 7 ... 11
    up=lambda L,k:[(q,l,p+k,mu) for q,l,p,mu in L]; KK=lambda b:4+(b-60)//4
    for b in range(60,92,2):
        k=KK(b); s.riff(b,up(riffA() if b%8!=2 or b>=76 else riffH(),k if k<8 else k-12))
        for c in (b,b+1): run(c,k,.8,3000+60*(b-60)); [taiko(c,q,.7 if q==0 else .4) for q in ((0,11) if b<76 else (0,6,11))]
    for j in range(4): k=4+j; theme(60+4*j,.72,1,k,13 if j%2 else 0); theme(60+4*j,.3,1,k-12); theme(60+4*j,.20+.05*j,1,k+12)
    ufo(64,.36,1,17); ufo(72,.44,1,19)
    for i in range(5):
        l=3 if i<4 else 4; b=60+3*i
        for p,gg in ((MOT[i]-12,1),(MOT[i],.8)): add(s.vox,choir(p+KK(b),l*BAR+.2,360+i*5+p,1.),at(b),gg*.4)
    for i,b in enumerate(range(60,76,2)): beat(b,[DBL,BRK[1],DBL,BRK[2]][i%4],1.05,1.05,2,fill=i in(3,7))
    loop(60,76,2,KK,.30,.46); [cue(b,0,KK(b),1,.66,24) for b in (60,64,68,72)]
    # 76. no way out: double speed, then double again, and the strings leave the ground
    for j in range(6): k=KK(76+2*j); theme(76+2*j,.8,.5,k,13); theme(76+2*j,.34,.5,k-12); theme(76+2*j,.30+.05*j,.5,k+12,13)
    for j in range(4): theme(88+j,.9,.25,11 if j<3 else 12); theme(88+j,.5,.25,23 if j<3 else 24)
    ufo(76,.5,2,20); ufo(84,.5,1,22); ther(88,0,60,14,35,.55)
    for b in range(76,92):
        for q in range(16): s.arpn(b,q,g5((b*16+q)%10)+KK(b),.15,5200)
        for q in range(0,16,4): s.brassn(b,q,3,MOT[(b*4+q//4)%5]-12+KK(b),.32)
    for i in range(4):
        for p in (0,7,6): add(s.vox,choir(p+KK(76+4*i),4*BAR+.2,700+i*7+p,1.),at(76+4*i),.24+.05*i)
    siren(68,80,0,24,.6); siren(80,92,0,31,1.); loop(76,88,1,KK,.26,.40); loop(88,92,1,KK,.38,.46,24); [cue(b,0,KK(b),1,.7,24) for b in (76,80,84,88)]
    for i,b in enumerate(range(76,92,2)): beat(b,DBL,1.1,1.1,2,fill=i%2==1)
    s.riser(86,92,.4); charge(90,0,2*BAR-S16*3,.9)
    # 92. the twelfth semitone is home, and it is not the Ascendant who gets there. Badger's half of the tune, bent out of shape, at half speed
    X=92; crash(X,4,.6,0); crash(X,4,.5,1); W=lambda st:(X+int(st+4)//16,(st+4)%16)
    warp=np.zeros((N,2),np.float32)
    for i,bar in enumerate(ANS):
        for q,l,p in bar:
            b,qq=W((i*16+q)*2); s.leadn(b,qq,l*2,p,.34,warp); s.leadn(b,qq,l*2,p-12,.24,warp); s.brassn(b,qq,l*2,p-12,.34)
    j=np.arange(N); w=j+SR*.0022*np.sin(2*np.pi*.9*j/SR)+SR*.0005*np.sin(2*np.pi*7.3*j/SR); warp=np.stack([np.interp(w,j,warp[:,c]) for c in(0,1)],1); s.lead+=np.tanh(warp*2.2)*.6
    for i,rr in enumerate([0,-4,5,7]):
        for z in (0,1):
            b=X+2*i+z; L=[(0,6,rr,False),(6,3,rr,True),(8,6,rr,False),(14,2,rr,False)]; L=[(4,4,rr,False)]+L[2:] if (i==0 and z==0) else L; s.riff(b,L); s.padc(b,1,TR[rr],3000,.13)
        beat(X+2*i,("....X...X.....X.X.......X...X...","............X...........X...X.oX") if i==0 else ("X.....X...X...X.X..X....X.X.....","........X......o........X...o.oo"),1.05,1.1,2,fill=i==3)
    for i,b in enumerate((93,95,97)): add(s.vox,choir(MOT[i]-12,2.4*BAR,880+i,.7),at(b),.2-.05*i); cue(b,8,0,2,.34-.1*i,12)      # its voice between his notes, further away every time
    s.hit(100); ch(100*16+8,19,.42,-.3,3.4); ch(101*16+2,18,.42,.3,3.8)
    for b in (20,28,36,44,60,68,76,84,88): crash(b,0,.42,0); crash(b,0,.36,1)
    s.ex=dict(cry=wet(delay(cry,3,.35,.18),hall,.34),spic=wet(spic,rm,.25),sop=wet(delay(sop,6,.4,.22),hall,.5),cho=wet(cho,hall,.32),wsp=wet(wsp,hall,.35),sir=wet(sir,hall,.4),tk=wet(tk,hall,.3),boom=wet(boom,hall,.45),far=far,chm=wet(delay(chm,3,.45,.42),hall,.5),thr=wet(delay(thr,6,.4,.25),hall,.55))
    lv=dict(drum=-16.4,cym=-27,mach=-26,gtr=-17.4,bass=-21,pad=-25,arp=-30.5,vox=-23,bells=-23.5,fx=-30,brass=-22.5,lead=-20.5,cry=-20.8,spic=-20.5,sir=-25,tk=-21,boom=-17,far=-33,chm=-20.5,thr=-26.5,sop=-18.5,cho=-19.5,wsp=-29)
    au=[(0,-11),(6,-7),(7.95,-5),(8,5),(9,3),(9.8,-5),(12,-5),(19.9,-2.5),(20,-2.2),(35.9,-1.6),(36,-1.2),(51.9,0),(52,3.5),(53.2,-4),(57,-4),(59.9,-1.6),(60,-.4),(75.9,.3),(76,.5),(91.7,1.3),(92,2.8),(110,2.8)]
    x,e,u=s.out(lv,-11.8,False,100,au); f=int((102.2*BAR+2.2)*SR); x=x[:f]*np.minimum(1,(len(x[:f])-np.arange(len(x[:f])))/SR/1.5)[:,None]; save('ascendant.mp3',x,None,256,'The Ascendant (chase)'); return x,u
# ── SHADOW BADGER ── (Act 2, l15) five loops. The half of the tune that never got an answer, played by what is left of him: bent, sung, and always a little late.
# When you fly at S, Galiant's own theme comes in on the same chords, and for once both halves are there
def badger():
    G=['a','o','u']
    def bend(x,d=.0024,f=.8,k=.0006,f2=6.7): j=np.arange(N); w=j+SR*d*np.sin(2*np.pi*f*j/SR)+SR*k*np.sin(2*np.pi*f2*j/SR); return np.stack([np.interp(w,j,x[:,c]) for c in(0,1)],1)
    def his(s,b0,k,g,low=0,late=0,buf=None):
        o=np.zeros((N,2)) if buf is None else buf
        for i,bar in enumerate(ANS):
            for q,l,p in bar: x=(i*16+q)*k+late; s.leadn(b0+int(x)//16,x%16,l*k,p+low,g,o,3400)
        return o
    def sings(buf,b0,k,g,low=-12,seed=1):              # a man who is almost still there
        for i,bar in enumerate(ANS):
            for q,l,p in bar:
                x=(i*16+q)*k; n=int((l*k*S16+.12)*SR); t=np.arange(n)/SR; vb=.3*np.minimum(1,np.maximum(0,t-.2)*3)*np.sin(2*np.pi*5.1*t); y=voice(KEY+p+low-1.6*np.exp(-t*12)+vb+.25*np.sin(2*np.pi*.7*t+i),((0,'O'),(.5,'A'),(1,'O')),seed+i*9+q,.1); add(buf,y*np.minimum(1,t/.06)*np.minimum(1,(n/SR-t)/.1),at(b0+int(x)//16,x%16),g)
    # calm: one string, his, and the room around it is breathing
    s=Song(); w=np.zeros((N,2))
    for b in range(0,16,2): s.padc(b,2,TR[CLIFT[b//2%8]],520,.17); s.BN.append((b,0,30,CLIFT[b//2%8],210,.7))
    for i,bar in enumerate(ANS):
        for q,l,p in bar: x=(i*16+q)*4; s.cleann(int(x)//16,x%16,l*4,p-12,.5,.3)
    for b,l,pn,sd in ((0,5,-.8,11),(6,4,.8,12),(11,4.5,-.6,13)): add(w,whisper(l*BAR,sd),at(b),.5,pn)
    s.ex=dict(wsp=wet(w,hall,.4)); s.clean=bend(s.clean,.003,.5); x,e,_=s.out(dict(clean=-18,pad=-22,bass=-25,wsp=-31),-19); save('badger_calm.mp3',x,e,128)
    # fight: he is fast, and he drags
    s=Song()
    for b in range(16):
        r=CLIFT[b%8]; s.padc(b,1,TR[r],1100,.12)
        for q,l in ((0,2),(3,1),(5,2),(8,1),(10,2),(13,1),(14,2)): s.BN.append((b,q,l,r+(12 if q in(5,13) else 0),1100,1.))
        for q in range(0,16,2): s.arpn(b,q,TR[r][(q//2)%3]+(12 if q%8>3 else 0),.15,2000)
    s.lead=bend(his(s,4,1,.2,-12,1)+his(s,12,1,.2,-12,1))
    for i,b in enumerate(range(0,16,2)): beat(b,BRK[[1,2,0,2][i%4]],1,1,1,fill=i in(3,7))
    crash(0,0,.35,0); x,e,_=s.out(dict(drum=-15.5,cym=-27,bass=-19,pad=-27,arp=-29,lead=-24),-13.5); save('badger_fight.mp3',x,e)
    # heavy: Galiant's chords, but the riff leans on the wrong beat
    s=Song()
    lean=lambda r:[(0,2,r,False),(2,1,r,True),(3,3,r+1 if r in(0,7) else r,False),(6,1,r,True),(7,3,r,False),(10,1,r,True),(11,1,r,True),(12,2,r,False),(14,1,r,True),(15,1,r,True)]
    for b in range(16): r=CLIFT[b%8]; s.riff(b,lean(r)); s.padc(b,1,TR[r],1500,.1)
    for i,b in enumerate(range(0,16,2)): beat(b,BRK[[0,2,1,2][i%4]],1,1,1,fill=i in(3,7))
    for b in (0,8): crash(b,0,.4,0); crash(b,0,.34,1)
    s.lead=bend(his(s,4,1,.22,0)+his(s,12,1,.22,0)); x,e,_=s.out(dict(drum=-15.8,cym=-26,gtr=-16.8,bass=-20.4,pad=-28,lead=-22),-12); save('badger_heavy.mp3',x,e)
    # boss: on top of heavy. He sings it, at half speed, and a crowd that is not him sings along
    s=Song(); v=np.zeros((N,2)); sings(v,0,2,.5); sings(v,8,2,.5); sings(v,8,2,.22,0,40)
    for i in range(8):
        for p in TR[CLIFT[i]][:2]: add(s.vox,choir(p-12,2*BAR+.1,740+i*3+p,.9),at(2*i),.13)
    for b in range(16): machine(b,[(3,.84),(11,1.19)],.3)
    s.ex=dict(sing=wet(delay(bend(v),6,.35,.25),hall,.5)); x,e,_=s.out(dict(sing=-17.5,vox=-21,mach=-27),-17.5); save('badger_boss.mp3',x,e)
    # last: both hands on it. The tune at full speed, twice, and he sings over it
    s=Song(); v=np.zeros((N,2)); sings(v,0,2,.5); sings(v,8,2,.55); sings(v,8,2,.3,0,40)
    for b in range(16):
        r=CLIFT[b%8]; s.riff(b,riffC(r) if b%2 else lean(r)); s.padc(b,1,TR[r],3000,.13)
        for q in range(16): s.arpn(b,q,TR[r][[0,2,1,2][q%4]]+(12 if q%8>3 else 0),.12,4600)
    s.lead=bend(his(s,0,1,.26)+his(s,4,1,.26,12)+his(s,8,1,.28)+his(s,12,1,.28,12),.0018)
    for i,b in enumerate(range(0,16,2)): beat(b,[DBL,BRK[2],DBL,BRK[1]][i%4],1.05,1.05,2,fill=i in(3,7))
    for b in (0,4,8,12): crash(b,0,.4,b//4%2)
    s.ex=dict(sing=wet(delay(bend(v),6,.35,.25),hall,.5)); x,e,_=s.out(dict(drum=-15.6,cym=-26,gtr=-17,bass=-20.4,pad=-27,arp=-31,lead=-21,sing=-20),-11.8); save('badger_last.mp3',x,e)
def look(x,secs):
    m=pl.Meter(SR)
    for n,a,b in secs:
        y=x[at(a):at(b)]; F=np.abs(np.fft.rfft(y.mean(1)))**2; f=np.fft.rfftfreq(len(y),1/SR); T=F.sum(); print('%-8s %6.1f LUFS crest %.1f |'%(n,m.integrated_loudness(y),20*np.log10(np.abs(y).max()/np.sqrt(np.mean(y**2)))),' '.join('%5.1f'%(10*np.log10(F[(f>=l)&(f<h)].sum()/T+1e-9)) for l,h in [(20,60),(60,150),(150,400),(400,1200),(1200,4000),(4000,9000),(9000,18000)]))
if which=='galiant':
    SEC=[('arrive',0,8),('arrive2',8,16),('academy',16,24),('quiet',24,28),('build',28,32),('hero',32,40),('hero2',40,48)]
    x,u=galiant(True); look(x,SEC)
    for k,v in u.items(): print(k,' '.join('%.0f'%(20*np.log10(np.sqrt(np.mean(v[at(a):at(b)]**2))+1e-6)) for _,a,b in SEC))
    R=np.random.default_rng(7); galiant(False)
elif which=='throne': throne()
elif which=='shadow': shadow()
elif which=='ghost':
    SEC=[('there',0,8),('shot',8,12),('turns',12,20),('run',20,36),('climbs',36,52),('hit',52,60),('run2',60,76),('nowayout',76,84),('top',84,92),('badger',92,100)]; x,u=ghost(); look(x,SEC)
    for k,v in u.items(): print('%-6s'%k,' '.join('%4.0f'%(20*np.log10(np.sqrt(np.mean(v[at(a):at(b)]**2))+1e-6)) for _,a,b in SEC))
    np.savez('ghost_stems.npz',**{k:v.astype(np.float32) for k,v in u.items()})
elif which=='end':
    x,u=end(); o=[]
    for a in np.arange(0,19.5,.75):
        y=x[int(a*SR):int((a+.75)*SR)]; o.append('%4.1fs %5.1f dB  '%(a,20*np.log10(np.sqrt(np.mean(y**2))+1e-6))+' '.join('%s%.0f'%(k[:3],20*np.log10(np.sqrt(np.mean(v[int(a*SR):int((a+.75)*SR)]**2))+1e-6)) for k,v in u.items()))
    print('\n'.join(o))
elif which=='badger': badger()
else: belt()
