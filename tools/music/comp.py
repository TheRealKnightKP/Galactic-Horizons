# shared instruments come from belt.py; this file only arranges. python3 comp.py galiant | belt | machines
import sys, json, numpy as np, pyloudnorm as pl
src=open('belt.py').read()
which=sys.argv[1]; TAIL=3.5
BARS_={'galiant':48,'belt':16,'machines':16}[which]
head=src[:src.index('# two-bar breaks')].replace('BARS=84','BARS=%d'%BARS_).replace('+3.5)*SR)','+%g)*SR)'%TAIL)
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
class Song:
    def __init__(s):
        g=globals(); exec(_buf,g); s.GT=[]; s.BN=[]; s.pad=np.zeros((N,2)); s.vox=np.zeros((N,2)); s.bells=np.zeros((N,2)); s.lead=np.zeros((N,2)); s.arp=np.zeros((N,2)); s.fx=np.zeros((N,2)); s.brass=np.zeros((N,2)); s.clean=np.zeros((N,2))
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
        duck=np.ones(N); L=int(.17*SR); env=1-.42*np.exp(-np.arange(L)/SR*17)
        for k in kicks:
            if k+L<N: duck[k:k+L]=np.minimum(duck[k:k+L],env)
        mix=np.zeros((N,2)); e=int(BARS_*BAR*SR); used={}
        for k,v in st.items():
            a=v[np.abs(v).max(1)>1e-3]
            if k not in lv or len(a)<100: continue
            v=v*10**(lv[k]/20)/np.sqrt(np.mean(a**2)); dd=duck if k in('bass','pad','arp') else 1-(1-duck)*.35 if k in('gtr','vox','brass') else np.ones(N); v=v*dd[:,None]; mix+=v; used[k]=v
        if auto: mix*= (10**(np.interp(np.arange(N)/SR/BAR,*zip(*auto))/20))[:,None]
        mix=bp(mix,28)
        if loop: y=mix[:e].copy(); y[:N-e]+=mix[e:]; reps=np.concatenate([y,y,y])
        else: reps=mix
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
def machines():
    # the Harvesters' layer. Eight bars of a factory far away, then eight where it takes over: hammers, a press on the one, chains in the gaps
    s=Song()
    for b in range(8): machine(b,[(0,.84),(11,1.19)] if b%2==0 else [(6,1.5)],.26)
    for b in range(8,16):
        machine(b,[(0,.75),(3,1.5),(6,1.19),(8,.84),(11,1.5),(14,1.19)],.55); machine(b,[(0,.5)],.6)
        if b%2: machine(b,[(12,1.5),(13,1.68),(15,1.5)],.34)
        if b%4==3: machine(b,[(q,1.19+.09*(q-8)) for q in range(8,16)],.36)
        for q in (0,6,8,14): add(drum,K,at(b,q),.6)
        add(drum,SN[b%4],at(b,8),.35)
        s.BN+=[(b,0,3,0,420,.9),(b,6,2,0,420,.8),(b,8,3,0,420,.9),(b,14,2,0,420,.8)]
    s.riser(7,8,.12)
    x,e,_=s.out(dict(mach=-15,drum=-24,bass=-27,fx=-34),-16); save('belt_machines.mp3',x,e); y=x[e:2*e]
    for n,a,b in (('far',0,8),('section',8,16)): print(n,'%.1f dB'%(20*np.log10(np.sqrt(np.mean(y[at(a):at(b)]**2)))),'peak %.2f'%np.abs(y[at(a):at(b)]).max())
def look(x,secs):
    m=pl.Meter(SR)
    for n,a,b in secs:
        y=x[at(a):at(b)]; F=np.abs(np.fft.rfft(y.mean(1)))**2; f=np.fft.rfftfreq(len(y),1/SR); T=F.sum(); print('%-8s %6.1f LUFS crest %.1f |'%(n,m.integrated_loudness(y),20*np.log10(np.abs(y).max()/np.sqrt(np.mean(y**2)))),' '.join('%5.1f'%(10*np.log10(F[(f>=l)&(f<h)].sum()/T+1e-9)) for l,h in [(20,60),(60,150),(150,400),(400,1200),(1200,4000),(4000,9000),(9000,18000)]))
if which=='galiant':
    SEC=[('arrive',0,8),('arrive2',8,16),('academy',16,24),('quiet',24,28),('build',28,32),('hero',32,40),('hero2',40,48)]
    x,u=galiant(True); look(x,SEC)
    for k,v in u.items(): print(k,' '.join('%.0f'%(20*np.log10(np.sqrt(np.mean(v[at(a):at(b)]**2))+1e-6)) for _,a,b in SEC))
    R=np.random.default_rng(7); galiant(False)
elif which=='machines': machines()
else: belt()
