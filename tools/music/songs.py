# songs.py <name> [stem...] : a song of its own for the missions that did not have one (V1.37). Same instruments, tempo rule and five loops as comp.py (calm, fight, heavy, boss on top of heavy, last)
#   tide     Red Tide       a factory: four on the floor, and the machines play the tune
#   reef     Glass Reef     glass bells, and the only bright one
#   sky      Low Sky        everything in three: a storm on horseback
#   hall     The Long Hall  a clock, a door, and a riff that counts to three while the drums count to four
#   lantern  Lantern        people to save: strings that never stop running
#   call     Last Call      his beacon is the rhythm. Badger's half of the tune, and nobody asks first
#   dark     The Dark Sun   a heart, and something breathing
#   venge    Made of Two    for the first time both halves of the tune at once
#   road     The Bone Road  a caravan of bones
#   fleet    The Sun Eater  everybody
#   throat   The Throat     an organ as big as a sun
#   rain     Under the Clouds   the Eldritch have guitars. They found them somewhere, and they play them low
#   both     Both of Them   two bars of machine, two bars of monster, and at the end nobody waits for his turn
#   dawn     Ahead of the Dawn   a sprint. The light is behind you
#   sun      The Sun Looked Back   everything that was hidden in the other songs, out loud, and Galiant's tune on top of it. Six loops: the last one is for running away
#   film     between missions: "brief" (orders) and "grief" (what is left)
import sys, numpy as np
which=sys.argv[1]; only=sys.argv[2:]
KEYS={'tide':-1,'reef':1,'sky':-2,'hall':-3,'lantern':-2,'call':-5,'dark':-6,'venge':3,'road':-4,'fleet':-1,'throat':-5,'film':2,'rain':-5,'both':-3,'dawn':1,'sun':3}
_s=open('comp.py').read(); _s=_s[:_s.index("if which=='galiant':")].replace("KEY={'throne':2,'shadow':-4,'badger':-2}.get(which,0)","KEY=KEYS[which]"); exec(_s)
OUT='out/'; import os; os.makedirs(OUT,exist_ok=True)
def done(stem,s,lv,lufs,kb=112):
    x,e,_=s.out(lv,lufs); save(OUT+which+'_'+stem+'.mp3',x,e,kb)
want=lambda st: not only or st in only
# ── more instruments ──
def buf(): return np.zeros((N,2),np.float32)
def glass(p,dur=1.1,h=3.0):
    t=t_(dur); f=hz(p,587.33); return fade(np.sin(2*np.pi*f*t+1.5*np.exp(-t*9)*np.sin(2*np.pi*f*h*t))*np.exp(-t*4.2)+.35*np.sin(2*np.pi*f*2.76*t)*np.exp(-t*8)+.12*np.sin(2*np.pi*f*5.4*t)*np.exp(-t*16),.001,.1)
def taiko(f0=62,dec=7.):
    t=t_(.9); return fade(np.tanh((np.sin(2*np.pi*np.cumsum(f0+70*np.exp(-t*30))/SR)*np.exp(-t*dec)+bp(R.standard_normal(len(t)),120,900)*np.exp(-t*38)*.7)*1.7),.0005,.1)
def tom(f0): 
    t=t_(.5); return fade(np.tanh((np.sin(2*np.pi*np.cumsum(f0+f0*.7*np.exp(-t*26))/SR)*np.exp(-t*9)+bp(R.standard_normal(len(t)),300,3000)*np.exp(-t*60)*.5)*1.5),.0004,.05)
TK=[taiko(),taiko(74,9),taiko(52,6)]; TM=[tom(f) for f in (92,118,150)]
def strs(b,s0,l,p,g,cut=3200,at_=.09,trem=0,out=None,seed=0):          # a section of strings. l in steps
    n=int((l*S16+.18)*SR); t=np.arange(n)/SR; o=np.zeros((n,2)); r=np.random.default_rng(abs(int(b*16+s0)*3+int(p)+seed))
    for i in range(8):
        vib=1+.0035*np.sin(2*np.pi*(5.2+r.random())*t+r.random()*6)*np.minimum(1,t*3); w=2*((np.cumsum(hz(p,293.66)*2**(r.uniform(-9,9)/1200)*vib)/SR+r.random())%1)-1; a=(r.uniform(-.9,.9)+1)*np.pi/4; o+=np.stack([w*np.cos(a),w*np.sin(a)],1)
    e=np.minimum(1,t/at_)*np.minimum(1,np.maximum(0,n/SR-t)/.16); 
    if trem: e=e*(.5+.5*np.abs(np.sin(np.pi*trem*t)))
    add(out,bp(o/2.8,190,cut)*e[:,None],at(b,s0),g)
def spicc(b,s0,p,g,out,cut=3600): 
    n=int(.17*SR); t=np.arange(n)/SR; w=saws(hz(p,293.66),n,5,9,abs(int(b*16+s0)+int(p))); add(out,bp(w,200,cut)*(np.minimum(1,t/.006)*np.exp(-t*17))[:,None],at(b,s0),g)
def organ(b,s0,l,ps,g,out,bright=1.,hard=False):
    n=int((l*S16+(.05 if hard else .35))*SR); t=np.arange(n)/SR; o=np.zeros((n,2)); r=np.random.default_rng(abs(int(b*16+s0)))
    for p in ps:
        f=hz(p,146.83)
        for k,a in ((.5,.75),(1,1),(1.5,.35),(2,.75),(3,.42*bright),(4,.5*bright),(6,.22*bright),(8,.28*bright)):
            for c,sg in ((0,-1),(1,1)): o[:,c]+=a*np.sin(2*np.pi*f*k*(1+sg*.0009)*t+r.random()*6)
    chiff=bp(r.standard_normal((n,2)),700,4500)*np.exp(-t*28)[:,None]*.8; e=np.minimum(1,t/.012)*np.minimum(1,np.maximum(0,n/SR-t)/(.04 if hard else .3)); add(out,np.tanh((o/len(ps)**.7+chiff)*.55)*e[:,None],at(b,s0),g)
def beep(b,s0,g,out,p=19,l=.09):
    t=t_(l+.02); add(out,fade(np.sin(2*np.pi*hz(p,293.66)*t)*.8+np.sin(2*np.pi*hz(p,293.66)*2*t)*.15,.004,.012),at(b,s0),g,.1)
def heart(b,s0,g): add(drum,TK[2],at(b,s0),g); add(drum,TK[2],at(b,s0+2.6),g*.62); kicks.append(at(b,s0))
def wind(seed,lo,hi,rate,g):
    r=np.random.default_rng(seed); E=int(BARS_*BAR*SR); x=r.standard_normal((N,2)); a=bp(x,lo,hi); t=np.arange(N)/SR; T=BARS_*BAR; e=.5+.5*np.sin(2*np.pi*rate*t/T*1+seed)*np.sin(2*np.pi*(rate+2)*t/T); a=a*(.25+e**2)[:,None]; m=int(.5*SR); a[E-m:]*=0; return (a*g).astype(np.float32)
def loopwind(seed,lo,hi,rate,g):                                    # comes out where it went in
    E=int(BARS_*BAR*SR); x=np.random.default_rng(seed).standard_normal((E,2)); F=np.fft.rfft(x,axis=0); f=np.fft.rfftfreq(E,1/SR); F*=(np.exp(-((np.log(f+1)-np.log((lo*hi)**.5))/np.log(hi/lo)*2)**2))[:,None]; a=np.fft.irfft(F,E,axis=0); a/=np.abs(a).max(); t=np.arange(E)/E; e=.5+.5*np.sin(2*np.pi*rate*t+seed)*np.sin(2*np.pi*(rate+2)*t+1); o=buf(); o[:E]=a*(.2+.8*e**2)[:,None]*g; return o
def drums(bars,pats,**k):
    for i,b in enumerate(range(0,bars,2)): beat(b,pats[i%len(pats)],k.get('kg',1),k.get('sg',1),k.get('hat',1),fill=i in k.get('fill',(3,7)))
def crashes(bs,g=.38):
    for i,b in enumerate(bs): crash(b,0,g,i%2)
def arps(s,ch,g,cut,pat=(0,2,1,2),every=1,up=True):
    for b in range(16):
        c=ch(b)
        for q in range(0,16,every): s.arpn(b,q,c[pat[(q//every)%len(pat)]%len(c)]+(12 if up and q%8>3 else 0),g,cut)
MIN=lambda r: (r,r+3,r+7); MAJ=lambda r: (r,r+4,r+7)
FLOOR=("X...X...X...X...X...X...X...X...","....X.......X.......X.......X..."); PUNK=("X..XX.X.X..XX.X.X..XX.X.X..XX.XX","....X.......X.......X.......X.X."); HALF=("X.....X...X.....X..X......X.X...","........X...o...........X..o.o..")

def tide():
    RT=[0,0,0,1,0,0,6,1]
    if want('calm'):
        s=Song()
        for b in range(16):
            for q in (0,4,8,12): s.BN.append((b,q,2,0,300,.7))
            for q in (2,6,10,14): add(cym,HH[q//2%6],at(b,q),.25,.5*(-1)**(q//4))
        for b in range(0,16,2): s.padc(b,2,(0,1,7) if b%8<6 else (-1,0,6),520,.15); machine(b,[(3,1.5),(6,.75),(11,1.19)],.3); machine(b+1,[(0,.5),(10,1.68)],.24)
        done('calm',s,dict(pad=-22,bass=-23,mach=-25,cym=-33),-19)
    if want('fight'):
        s=Song()
        for b in range(16):
            r=RT[b%8]
            for q in range(16): s.BN.append((b,q,.8,r+(12 if q in (2,7,10,15) else 1 if q==5 and b%2 else 0),900+300*(q%4==2),1.))
            for q in range(0,16,2): add(cym,OH if q%4==2 else HH[q%6],at(b,q),.34 if q%4==2 else .2,.3)
            s.padc(b,1,(r,r+7,r+13),900,.1)
        drums(16,[FLOOR],hat=0,kg=1.05); 
        for b in range(0,16,2): machine(b,[(6,1.5),(14,1.19),(22,.75),(27,1.68)],.4)
        crashes((0,8)); done('fight',s,dict(drum=-15.3,cym=-27,bass=-18.5,mach=-23,pad=-29),-13.5)
    A=[(0,1,0,True),(1,1,0,True),(3,1,0,True),(5,1,1,False),(6,2,0,False),(9,1,0,True),(10,1,0,True),(12,1,3,False),(14,2,1,False)]; B=[(0,1,0,True),(1,1,0,True),(3,1,0,True),(5,1,1,False),(6,2,0,False),(8,3,6,False),(11,2,3,False),(13,3,1,False)]
    if want('heavy'):
        s=Song()
        for b in range(16): s.riff(b,B if b%4==3 else A); machine(b,[(6,1.5),(14,1.19)] if b%2 else [(4,.75),(12,.84)],.42)
        drums(16,[FLOOR,("X...X...X...X...X...X...X.X.XXXX",FLOOR[1])],hat=1,kg=1.05); crashes((0,4,8,12)); done('heavy',s,dict(drum=-15.4,cym=-26,mach=-22.5,gtr=-16.4,bass=-19.8),-11.8)
    if want('boss'):
        s=Song()
        for b in range(0,16,2): s.brassn(b,0,14,-12,.42); s.brassn(b+1,0,14,-11 if b%4==0 else -9,.42)
        for b in range(16):
            machine(b,[(q,[1.5,1.19,.84,1.68][q//4]) for q in (0,4,8,12)],.4)
            for q in range(0,16,2): s.arpn(b,q,[12,13][(q//4)%2],.2,2400)
        done('boss',s,dict(brass=-19.5,mach=-22,arp=-26),-18)
    if want('last'):
        s=Song()
        for b in range(16): s.riff(b,[(q,1,[0,0,1,0,0,3,1,0][(b*2+q//8)%8],q%4!=0) for q in range(16)]); machine(b,[(2,1.5),(6,1.19),(10,1.68),(14,.75)],.36)
        arps(s,lambda b:(0,1,6) if b%4==3 else (0,3,7),.13,5200); drums(16,[("X.X.X.X.X.X.X.X.X.X.X.X.X.X.X.XX",FLOOR[1])],hat=2,kg=1.05); crashes(range(0,16,4)); done('last',s,dict(drum=-15.3,cym=-25.5,mach=-24,gtr=-16.6,bass=-20,arp=-28),-11.6)

def reef():
    CH_=[(0,3,7),(5,9,12),(-2,2,5),(0,3,7),(3,7,10),(5,9,12),(-4,0,3),(-2,2,5)]; ROOT=[0,5,-2,0,3,5,-4,-2]; ch=lambda b: CH_[b%8]
    TUNE=[[(0,3,12),(3,3,14),(6,2,15),(8,6,14),(14,2,10)],[(0,8,12),(8,4,9),(12,4,10)],[(0,3,10),(3,3,12),(6,2,14),(8,8,17)],[(0,12,15),(12,4,14)],[(0,3,15),(3,3,17),(6,2,19),(8,6,17),(14,2,15)],[(0,8,14),(8,8,12)],[(0,4,12),(4,4,15),(8,4,14),(12,4,12)],[(0,8,14),(8,8,10)]]
    def shine(g,every,oct=0,wide=.8): 
        o=buf()
        for b in range(16):
            c=ch(b); seq=[c[0],c[2],c[1]+12,c[2]+12,c[0]+12,c[1]+12,c[2],c[1]]
            for q in range(0,16,every): add(o,glass(seq[(q//every+b)%8]+oct-12,1.0,3.0 if q%4 else 2.0),at(b,q),g*(1 if q%4==0 else .7),wide*np.sin(b*5+q*2.1))
        return wet(delay(o,3,.5,.45),hall,.5)
    if want('calm'):
        s=Song()
        for b in range(16): s.padc(b,1,ch(b),1100,.14); s.BN.append((b,0,14,ROOT[b%8],260,.7))
        s.ex=dict(glass=shine(.5,4)); done('calm',s,dict(glass=-20,pad=-22,bass=-24),-18.5)
    if want('fight'):
        s=Song()
        for b in range(16):
            r=ROOT[b%8]; s.padc(b,1,ch(b),1700,.12)
            for q,l in ((0,3),(3,2),(6,2),(8,3),(11,2),(14,2)): s.BN.append((b,q,l,r+(7 if q in(6,14) else 0),850,1.))
        s.ex=dict(glass=shine(.5,2)); drums(16,[BRK[0],BRK[2]],kg=.95,sg=.9); crashes((0,8),.3); done('fight',s,dict(drum=-16,cym=-27,bass=-19.5,pad=-26,glass=-20.5),-13.5)
    if want('heavy'):
        s=Song()
        for b in range(16):
            r=ROOT[b%8]; s.riff(b,riffC(r) if b%4!=3 else [(0,4,r,False),(4,4,r,False),(8,2,r,False),(10,2,r+2,False),(12,4,r+3,False)])
        s.ex=dict(glass=shine(.5,1,12)); drums(16,[BRK[1],BRK[0],BRK[1],BRK[2]],hat=2); crashes((0,4,8,12)); done('heavy',s,dict(drum=-15.8,cym=-26,gtr=-16.9,bass=-20.4,glass=-22.5),-11.9)
    if want('boss'):
        s=Song(); o=buf()
        for b in range(16):
            for p in ch(b)[1:]: add(s.vox,choir(p+12,BAR+.15,900+b*3+p,1.1),at(b),.13)
            s.brassn(b,0,14,ROOT[b%8]-12,.3)
            for q in (0,6,12): add(o,glass(ch(b)[(q//6)%3]+12,1.6,3.5),at(b,q),.4,.4*(-1)**(q//6))
        s.ex=dict(glass=wet(o,hall,.6)); done('boss',s,dict(vox=-20,brass=-23,glass=-23),-18)
    if want('last'):
        s=Song()
        for b in range(16): s.riff(b,gallop(ROOT[b%8])); s.padc(b,1,ch(b),3600,.13)
        for b0 in (0,8):
            for i,bar in enumerate(TUNE):
                for q,l,p in bar: s.leadn(b0+i,q,l,p,.28); s.leadn(b0+i,q,l,p-12 if not b0 else p-5 if (p-5)%12 in (0,2,3,5,7,9,10) else p-4,.15)
        s.ex=dict(glass=shine(.5,1,12)); drums(16,[DBL,BRK[1],DBL,BRK[2]],hat=2); crashes(range(0,16,4)); done('last',s,dict(drum=-15.7,cym=-26,gtr=-17.2,bass=-20.4,pad=-27,lead=-19.8,glass=-24.5),-11.7)

def sky():
    T3=16/12.; ROOT=[0,0,-4,-2,0,3,5,-2]; ch=lambda b: TR[ROOT[b%8]] if ROOT[b%8]!=5 else (5,8,12)
    def tb(b,k,sn,h=1,g=1.,big=None):
        for i,c in enumerate(k):
            if c=='X': add(drum,K,at(b,i*T3),1.05*g); kicks.append(at(b,i*T3))
        for i,c in enumerate(sn):
            if c=='X': add(drum,SN[i%4],at(b,i*T3),.88*g)
            if c=='o': add(drum,GH[i%4],at(b,i*T3),.45*g)
        if h:
            for i in range(12): add(cym,RD if h==2 and i%3==0 else HH[i%6],at(b,i*T3),(.34 if i%3==0 else .18),.3)
        for i,c in enumerate(big or ''):
            if c in '012': add(drum,TK[int(c)],at(b,i*T3),.7*g,(-.4,.4,0)[int(c)])
    TUNE=[[(0,3,0),(3,2,7),(5,1,5),(6,6,7)],[(0,3,8),(3,3,7),(6,6,3)],[(0,3,8),(3,2,10),(5,1,8),(6,6,12)],[(0,3,10),(3,3,8),(6,6,10)],[(0,3,12),(3,2,15),(5,1,14),(6,6,12)],[(0,3,10),(3,3,7),(6,6,15)],[(0,2,14),(2,1,12),(3,3,8),(6,3,12),(9,3,14)],[(0,6,10),(6,6,14)]]
    if want('calm'):
        s=Song()
        for b in range(16):
            s.padc(b,1,ch(b),800,.15)
            for i in (0,4,6,10): s.cleann(b,i*T3,3,ch(b)[(i//2)%3]-12,.2,.4*(-1)**i)
            if b%2==0: tb(b,'','',0,.5,'2.....0..1..')
        s.ex=dict(wind=loopwind(5,300,1800,3,1)); done('calm',s,dict(pad=-21,clean=-24,wind=-24,drum=-26),-18.5)
    if want('fight'):
        s=Song()
        for b in range(16):
            r=ROOT[b%8]; s.padc(b,1,ch(b),1500,.12); tb(b,'X..X.XX..X..' if b%2==0 else 'X..X.XX.XX.X','...X.....X..' if b%4!=3 else '...X..o..XoX',1,1,'0.....1.....' if b%2 else '')
            for i in (0,2,3,5,6,8,9,11): s.BN.append((b,i*T3,T3*.9,r+(12 if i in(5,11) else 0),950,1.))
            for i in range(12): s.arpn(b,i*T3,ch(b)[(0,1,2)[i%3]]+(12 if i>5 else 0),.13,2400)
        s.ex=dict(wind=loopwind(5,400,2600,3,1)); crashes((0,8)); done('fight',s,dict(drum=-15.4,cym=-28,bass=-19,pad=-27,arp=-28,wind=-28),-13.5)
    gal=lambda r:[(0,T3*2,r,False)]+[(i*T3,T3*.9,r,True) for i in (2,3,4,5)]+[(6*T3,T3*2,r,False)]+[(i*T3,T3*.9,r,True) for i in (8,9)]+[(10*T3,T3,r+3 if r==0 else r,False),(11*T3,T3,r,False)]
    if want('heavy'):
        s=Song()
        for b in range(16): s.riff(b,gal(ROOT[b%8])); tb(b,'X.XX.XX.XX.X','...X.....X..' if b%4!=3 else '...X..XoXXXX',2,1,'0..1..0..1..')
        crashes((0,4,8,12)); done('heavy',s,dict(drum=-15.2,cym=-26.5,gtr=-16.6,bass=-20),-11.8)
    if want('boss'):
        s=Song(); o=buf()
        for b in range(0,16,2): s.brassn(b,0,30,ROOT[b%8]-12,.42); s.brassn(b+1,8,7,[-5,-4,-2,2][b//4],.3)
        for b in range(16):
            tb(b,'','',0,1.,'2..0..1.0.1.')
            for i in range(12): strs(b,i*T3,T3*.8,ch(b)[(i//3)%3]+12,.15,4200,.01,0,o)
        s.ex=dict(str=wet(o,hall,.35)); done('boss',s,dict(brass=-20,drum=-20,str=-22),-18)
    if want('last'):
        s=Song()
        for b in range(16): s.riff(b,gal(ROOT[b%8]) if b%2 else [(0,4,ROOT[b%8],False),(4,4,ROOT[b%8],False),(8,4,ROOT[b%8],False),(12,4,ROOT[b%8],False)]); s.padc(b,1,ch(b),3400,.13); tb(b,'XXXXXXXXXXXX' if b%4==3 else 'X.XX.XX.XX.X','...X.....X..' if b%8!=7 else 'X.XX.XXXXXXX',2,1,'0..1..0..1..')
        for b0 in (0,8):
            for i,bar in enumerate(TUNE):
                for q,l,p in bar: s.leadn(b0+i,q*T3,l*T3,p,.28); s.brassn(b0+i,q*T3,l*T3,p-12,.24)
                if b0:
                    for q,l,p in bar: s.leadn(b0+i,q*T3,l*T3,third(p,False),.16)
        crashes(range(0,16,4)); done('last',s,dict(drum=-15.3,cym=-26,gtr=-17,bass=-20.2,pad=-27,lead=-20,brass=-21.5),-11.7)

def hall_():
    SEQ=[0,0,3,0,0,1,0,0,6,0,3]           # one every three steps
    three=lambda b0: [((i*3),3 if SEQ[i] else 2,SEQ[i],SEQ[i]==0) for i in range(11) if i*3<32]
    def clock(g,b): 
        for q in range(0,16,4): add(cym,HH[0 if q%8 else 3],at(b,q),g*(1. if q%8==0 else .7),-.3 if q%8 else .3)
    def door(b,g): x=np.interp(np.arange(0,len(CL)-1,.42),np.arange(len(CL)),CL); add(mach,x,at(b),g,0); add(drum,TK[2],at(b),g)
    if want('calm'):
        s=Song()
        for b in range(16):
            clock(.5,b); s.BN.append((b,0,3,0,300,.8)); s.BN.append((b,6,2,0,300,.5)); s.BN.append((b,12,3,1 if b%4==3 else 0,300,.6))
        for b in range(0,16,4): s.padc(b,4,[(0,6,7),(0,3,6),(-1,0,6),(0,1,7)][b//4],420,.16); door(b+2,.6)
        done('calm',s,dict(pad=-23,bass=-22,cym=-29,mach=-24,drum=-26),-19)
    if want('fight'):
        s=Song()
        for b in range(0,16,2):
            for i in range(11):
                if i*3<32: s.BN.append((b,i*3,2.4,SEQ[i],1000,1.))
            for q in range(0,32,3): s.arpn(b,q,[0,7,6,12][(q//3)%4],.15,1900)
        for b in range(16): clock(.6,b)
        drums(16,[("X..X..X..X..X..X..X..X..X..X..X.","....X.......X..o....X.......X.o.")],hat=1); crashes((0,8),.3); done('fight',s,dict(drum=-15.6,cym=-26.5,bass=-18.6,arp=-28),-13.5)
    if want('heavy'):
        s=Song()
        for b in range(0,16,2):
            if b%8==6: s.riff(b,[(0,2,0,False),(3,2,0,False),(6,2,0,False),(16,2,6,False),(19,2,3,False),(22,2,1,False),(25,1,0,True),(26,1,0,True),(28,4,1,False)]); door(b,.7)
            else: s.riff(b,three(b))
        drums(16,[("X..X..X..X..X..X..X..X..X..X..X.","........X...............X......."),BRK[1]],hat=2); [door(b,.6) for b in (0,8)]; crashes((0,8)); done('heavy',s,dict(drum=-15.5,cym=-26,mach=-24,gtr=-16.2,bass=-19.6),-11.8)
    if want('boss'):
        s=Song()
        for b in range(0,16,4):
            door(b,.8); door(b+2,.5)
            for p in [(0,1,6),(0,3,6),(-1,0,6),(0,1,7)][b//4]: add(s.vox,choir(p,4*BAR,870+b*3+p,.9),at(b),.2)
        for b in range(16):
            for q in range(0,16,3): s.brassn(b,q,1.4,-12+(1 if q==9 else 0),.4)
        done('boss',s,dict(vox=-20,mach=-23,brass=-22,drum=-24),-18)
    if want('last'):
        s=Song()
        for b in range(0,16,2): s.riff(b,three(b)+[(q,1,0,True) for q in range(32) if q%3==1]); 
        for b in range(16):
            for q in range(16): s.arpn(b,q,[0,6,7,6][(q+b*16)%3]+12*((q//3)%2),.13,5000)
            if b%2==0: s.leadn(b,0,22,[12,15,18,13][b//2%4],.22); s.leadn(b+1,8,7,[13,12,15,12][b//2%4],.22)
        drums(16,[DBL,BRK[2]],hat=2); crashes(range(0,16,4)); done('last',s,dict(drum=-15.5,cym=-26,gtr=-16.6,bass=-20,arp=-29,lead=-22),-11.7)

def lantern():
    ROOT=[0,-4,3,-2]*2+[5,-4,3,7]*2; ch=lambda b: TR[ROOT[b%16]]
    HOPE=[[(0,4,7),(4,4,8),(8,8,10)],[(0,6,8),(6,2,7),(8,8,3)],[(0,4,7),(4,4,10),(8,8,12)],[(0,6,14),(6,2,12),(8,8,10)],[(0,4,7),(4,4,8),(8,8,10)],[(0,6,12),(6,2,10),(8,8,8)],[(0,4,7),(4,4,10),(8,8,15)],[(0,12,14),(12,4,10)],[(0,6,12),(6,2,8),(8,8,12)],[(0,6,12),(6,2,15),(8,8,12)],[(0,4,15),(4,4,14),(8,8,10)],[(0,8,11),(8,8,14)],[(0,6,12),(6,2,8),(8,8,17)],[(0,6,15),(6,2,12),(8,8,15)],[(0,4,15),(4,4,14),(8,8,10)],[(0,16,11)]]
    def run(o,g,oct=0,every=1):
        for b in range(16):
            c=ch(b); seq=[c[0],c[1],c[2],c[1],c[0]+12,c[2],c[1],c[2]]
            for q in range(0,16,every): spicc(b,q,seq[(q//every)%8]+oct,g*(1.25 if q%4==0 else .85),o)
    if want('calm'):
        s=Song(); o=buf(); run(o,.3,0,2)
        for b in range(16): s.padc(b,1,ch(b),1000,.14); s.BN.append((b,0,14,ROOT[b],280,.7))
        for i in range(0,16,2):
            for q,l,p in HOPE[i][:2]: s.cleann(i,q,l*2,p,.4,.2)
        s.ex=dict(str=wet(o,hall,.4)); done('calm',s,dict(str=-23,pad=-22,bass=-24,clean=-22),-18)
    if want('fight'):
        s=Song(); o=buf(); run(o,.3)
        for b in range(16):
            s.padc(b,1,ch(b),1700,.12)
            for q in range(0,16,2): s.BN.append((b,q,1.7,ROOT[b],1000,1.))
        s.ex=dict(str=wet(o,hall,.25)); drums(16,[BRK[1],BRK[0]]); crashes((0,8),.32); done('fight',s,dict(drum=-15.6,cym=-27,bass=-19,pad=-27,str=-21),-13.4)
    if want('heavy'):
        s=Song(); o=buf(); run(o,.3,12)
        for b in range(16): s.riff(b,riffC(ROOT[b]))
        s.ex=dict(str=wet(o,hall,.25)); drums(16,[PUNK,BRK[1]],hat=2); crashes((0,4,8,12)); done('heavy',s,dict(drum=-15.6,cym=-26,gtr=-16.8,bass=-20.2,str=-22.5),-11.9)
    if want('boss'):
        s=Song(); o=buf()
        for b in range(16):
            for q in (0,4,8,12): s.brassn(b,q,2,[7,8][(q//4)%2],.3)              # an alarm
            strs(b,0,16,ch(b)[2]+12,.3,4600,.06,11,o); s.brassn(b,0,15,ROOT[b]-12,.32)
            if b%2==0:
                for q in (0,3,6): add(drum,TK[q//3],at(b,q),.6)
        s.ex=dict(str=wet(o,hall,.4)); done('boss',s,dict(brass=-20,str=-22,drum=-25),-18)
    if want('last'):
        s=Song(); o=buf(); run(o,.3,12)
        for b in range(16):
            s.riff(b,gallop(ROOT[b])); s.padc(b,1,ch(b),3600,.13)
            for q,l,p in HOPE[b]: s.leadn(b,q,l,p,.28); strs(b,q,l,p,.4,4200,.05,0,o); s.brassn(b,q,l,p-12,.18)
        s.ex=dict(str=wet(o,hall,.3)); drums(16,[DBL,BRK[1],DBL,BRK[2]],hat=2); crashes(range(0,16,4)); done('last',s,dict(drum=-15.6,cym=-26,gtr=-17.1,bass=-20.4,pad=-27,lead=-20.5,str=-21.5,brass=-24),-11.7)

def call():
    ROOT=[0,-4,3,-2,0,-4,5,7]; ch=lambda b: TR[ROOT[b%8]]
    def sig(o,g,dense=1):                                             # his beacon: three short, and then it waits
        for b in range(0,16,1 if dense>1 else 2):
            for q in (0,2,4): beep(b,q,g,o)
            if dense>1 and b%2: beep(b,10,g*.7,o,19); beep(b,12,g*.7,o,18)
    if want('calm'):
        s=Song(); o=buf(); sig(o,.4)
        for b in range(0,16,2): s.padc(b,2,TR[ROOT[(b//2)%8]],560,.16); s.BN.append((b,0,28,ROOT[(b//2)%8],230,.7))
        for i in range(4):                                            # Badger's half, slow, and it does not finish
            for q,l,p in ANS[i][: (3 if i<3 else 1)]: w=(i*16+q)*2+128; s.cleann(w//16,w%16,l*2,p-12,.45,.35)
        s.ex=dict(sig=wet(delay(o,6,.55,.6),hall,.8)); done('calm',s,dict(pad=-21,bass=-25,clean=-20,sig=-28),-19)
    if want('fight'):
        s=Song(); o=buf(); sig(o,.4,2)
        for b in range(16):
            r=ROOT[b%8]; s.padc(b,1,ch(b),1000,.12)
            for q,l in ((0,6),(6,2),(8,4),(12,2),(14,2)): s.BN.append((b,q,l,r+(7 if q==14 else 0),900,1.))
            for q in range(0,16,2): s.cleann(b,q,2,ch(b)[(0,2,1,2)[(q//2)%4]],.2,.4*(-1)**(q//2))
        s.ex=dict(sig=wet(delay(o,6,.5,.5),hall,.6)); drums(16,[HALF,("X.X...X.....X...X..X..X...X.X...","........X...o...........X..o.oo.")],sg=1.05); crashes((0,8),.32); done('fight',s,dict(drum=-15.6,cym=-27,bass=-19,pad=-27,clean=-22,sig=-28),-13.6)
    if want('heavy'):
        s=Song(); 
        for b in range(16):
            r=ROOT[b%8]; s.riff(b,[(0,6,r,False),(6,2,r,False),(8,5,r,False),(13,1,r,True),(14,2,r+(1 if r==7 else 2 if r in(0,5,-2) else 0),False)]); s.padc(b,1,ch(b),2000,.12)
        for b0 in (4,12):
            for i,bar in enumerate(ANS):
                for q,l,p in bar: s.leadn(b0+i,q,l,p,.24,None,2600)
        s.lead=(s.lead+np.roll(s.lead,int(.011*SR),0)*.6).astype(np.float32); drums(16,[HALF],hat=2,sg=1.1); crashes((0,4,8,12)); done('heavy',s,dict(drum=-15.4,cym=-26,gtr=-16.4,bass=-20,pad=-27,lead=-22),-11.9)
    if want('boss'):
        s=Song(); o=buf(); sig(o,.4,2)
        for b in range(16):
            for p in ch(b): add(s.vox,choir(p,BAR+.2,930+b*3+p,.9),at(b),.12)
            s.brassn(b,0,15,ROOT[b%8]-12,.35)
        s.ex=dict(sig=wet(o,hall,.7)); done('boss',s,dict(vox=-20,brass=-22,sig=-25),-18)
    if want('last'):
        s=Song()
        for b in range(16):
            r=ROOT[b%8]; s.riff(b,riffC(r)); s.padc(b,1,ch(b),3400,.13)
            for q in range(16): s.arpn(b,q,ch(b)[[0,2,1,2][q%4]]+(12 if q%8>3 else 0),.12,4600)
        for b0 in (0,8):
            for i,bar in enumerate(MEL):
                if i<4: continue
                for q,l,p in bar: s.leadn(b0+i,q,l,p,.28); s.brassn(b0+i,q,l,p-12,.22)
            for q in range(0,16,8): strs(b0,q,8,12,.0,3000,.1,0,s.lead)
        drums(16,[BRK[1],DBL,BRK[2],DBL],hat=2); crashes(range(0,16,4)); done('last',s,dict(drum=-15.6,cym=-26,gtr=-17,bass=-20.4,pad=-26.5,arp=-30,lead=-21,brass=-22),-11.8)

def dark():
    if want('calm'):
        s=Song(); o=buf()
        for b in range(0,16,2): heart(b,0,.8); heart(b,16,.7)
        for b in range(0,16,4):
            s.padc(b,4,[(0,1,7),(0,6,7),(-1,0,6),(0,1,6)][b//4],330,.18); s.BN.append((b,0,60,[0,0,-1,0][b//4],170,.8)); add(o,np.stack([whisper(3*BAR,40+b),whisper(3*BAR,41+b)],1).astype(np.float32),at(b,8),.3)
        for i,b in enumerate((3,9,14)): add(s.bells,bell([12,6,13][i],3.4),at(b),.16,.5*(-1)**i)
        s.ex=dict(wh=wet(o,hall,1.),low=loopwind(9,45,160,2,1)); done('calm',s,dict(drum=-24,pad=-23,bass=-22,wh=-33,bells=-29,low=-25),-19.5)
    if want('fight'):
        s=Song()
        for b in range(16):
            for q,k in ((0,2),(3,0),(6,1),(8,2),(11,0),(13,1),(14,0)) if b%2==0 else ((0,2),(3,0),(6,1),(8,0),(9,1),(10,0),(12,2),(14,1),(15,1)): add(drum,TK[k],at(b,q),.85,(-.45,.45,0)[k]); 
            kicks.append(at(b)); kicks.append(at(b,8)); s.BN.append((b,0,7,[0,0,1,0][b%4],420,1.)); s.BN.append((b,8,7,[0,0,1,-1][b%4],420,.9))
            for q in range(0,16,2): add(cym,HH[q//2%6],at(b,q),.2 if q%4 else .1,.6*(-1)**(q//2))
        for b in range(0,16,4): s.padc(b,4,[(0,1,7),(0,6,7),(-1,0,6),(0,1,6)][b//4],700,.14); machine(b+3,[(8,.5)],.3)
        done('fight',s,dict(drum=-15,cym=-31,bass=-18.6,pad=-25,mach=-27),-13.8)
    if want('heavy'):
        s=Song()
        for b in range(0,16,2): s.riff(b,[(0,7,0,False),(8,3,1,False),(12,4,0,False),(16,7,-2 if b%4==0 else 6,False),(24,2,0,True),(26,2,0,True),(28,4,1,False)])
        for b in range(16):
            for q,k in ((3,0),(6,1),(11,0),(14,1)): add(drum,TK[k],at(b,q),.6,(-.45,.45)[k])
        drums(16,[HALF],hat=2,sg=1.15,kg=1.1); crashes((0,4,8,12)); done('heavy',s,dict(drum=-15.2,cym=-26,gtr=-16,bass=-19.2),-11.9)
    if want('boss'):
        s=Song(); o=buf()
        for i,b in enumerate((0,4,8,12)):                              # it breathes in, and it calls
            n=int(3.2*BAR*SR); t=np.arange(n)/SR; f=hz(-12)*(1+.5*np.sin(np.pi*np.clip(t/(2.2*BAR),0,1))**2*[1,.8,1.2,.6][i]); w=sum(2*((np.cumsum(f*d)/SR+z)%1)-1 for d,z in((1,0),(1.007,.3),(.5,.6),(1.498,.8))); e=np.minimum(1,t/.5)*np.minimum(1,(n/SR-t)/.8); add(o,np.tanh(peak(bp(w,60,1500),420,8,1)*.7)*e,at(b),.5)
            for p in (MOT[i]-12,MOT[i]): add(s.vox,choir(p,4*BAR,960+i*7+p,.7),at(b),.2)
        s.ex=dict(call=wet(np.asarray(o,np.float32),hall,.8)); done('boss',s,dict(call=-18.5,vox=-21.5),-18)
    if want('last'):
        s=Song()
        for b in range(0,16,2): s.riff(b,riffA() if b%8!=6 else riffH())
        for b in range(16):
            for q in (0,3,6,8,11,14): add(drum,TK[(q//3)%3],at(b,q),.5)
        for i in range(5):
            l=3 if i<4 else 4
            for p in (MOT[i]-12,MOT[i],MOT[i]+12): add(s.vox,choir(p,l*BAR+.2,980+i*5+p,.9),at(3*i),.25)
            s.leadn(3*i,0,l*16-4,MOT[i]+12,.22)
        drums(16,[HALF,BRK[2]],hat=2,sg=1.1); crashes(range(0,16,4)); done('last',s,dict(drum=-15,cym=-26,gtr=-16.4,bass=-19.8,vox=-23,lead=-24),-11.7)

def venge():
    ROOT=CLIFT; ch=lambda b: TR[ROOT[b%8]]
    def both(s,b0,g1,g2,l1=True):                                      # he asks and Badger answers in the same bar: they were always one tune
        for i in range(8):
            for q,l,p in MEL[i]: s.leadn(b0+i,q,l,p,g1)
            for q,l,p in MEL[(i+4)%8]:
                k=p-12 if ch(i)[0]<3 else p-12; s.brassn(b0+i,q,l,min((x for x in range(k-3,k+4) if x%12 in [c%12 for c in ch(i)] or x==k),key=lambda x:abs(x-k)+(0 if x%12 in [c%12 for c in ch(i)] else 1.5)),g2)
    if want('calm'):
        s=Song()
        for b in range(16):
            s.padc(b,1,ch(b),1300,.14); s.BN.append((b,0,14,ROOT[b%8],340,.7))
            for q,l,p in MEL[b%8]: s.cleann(b,q,l,p,.5,-.4)
            for q,l,p in (MEL[(b+4)%8] if b>7 else []): s.cleann(b,q,l,p-12,.36,.45)
            for q in (0,8): add(drum,K,at(b,q),.4)
        done('calm',s,dict(clean=-18,pad=-23,bass=-24,drum=-28),-17.5)
    if want('fight'):
        s=Song()
        for b in range(16):
            r=ROOT[b%8]; s.padc(b,1,ch(b),1900,.12)
            for q in range(0,16,2): s.BN.append((b,q,1.6,r+(12 if q in(6,14) else 0),1200,1.))
        arps(s,ch,.14,3400); drums(16,[PUNK,BRK[1]]); crashes((0,8)); done('fight',s,dict(drum=-15.4,cym=-27,bass=-18.8,pad=-27,arp=-27),-13.2)
    if want('heavy'):
        s=Song()
        for b in range(16): s.riff(b,gallop(ROOT[b%8]) if b%2 else riffC(ROOT[b%8])); s.padc(b,1,ch(b),3000,.12)
        drums(16,[PUNK,DBL],hat=2); crashes((0,4,8,12)); done('heavy',s,dict(drum=-15.5,cym=-25.8,gtr=-16.4,bass=-20.2,pad=-27),-11.7)
    if want('boss'):
        s=Song()
        for b in range(16):
            for p in ch(b)[:2]: add(s.vox,choir(p,BAR+.15,990+b*3+p,1.),at(b),.14)
            for q,k in ((0,2),(6,0),(8,1),(12,0),(14,1)): add(drum,TK[k],at(b,q),.7)
            for q,l,p in MEL[(b+4)%8]: s.brassn(b,q,l,p-12,.36)
        done('boss',s,dict(vox=-21,drum=-22,brass=-19.5),-17.8)
    if want('last'):
        s=Song(); both(s,0,.29,.32); both(s,8,.31,.34)
        for b in range(16): s.riff(b,riffC(ROOT[b%8]) if b%4!=3 else gallop(ROOT[b%8])); s.padc(b,1,ch(b),4200,.13)
        for i,bar in enumerate(MEL):
            for q,l,p in bar: s.leadn(8+i,q,l,third(p,i==7),.17)
        arps(s,ch,.12,5200); drums(16,[DBL,PUNK,DBL,BRK[2]],hat=2); crashes(range(0,16,4)); done('last',s,dict(drum=-15.5,cym=-25.8,gtr=-17,bass=-20.4,pad=-27,arp=-31,lead=-19,brass=-19.8),-11.5)

def road():
    ROOT=[0,0,1,0,0,-2,1,0]; ch=lambda b: {0:(0,4,7),1:(1,5,8),-2:(-2,1,5)}[ROOT[b%8]]      # D with an F sharp and an E flat: a hot road
    TUNE=[[(0,4,7),(4,2,8),(6,2,7),(8,4,5),(12,4,4)],[(0,6,5),(6,2,4),(8,8,1)],[(0,4,1),(4,4,4),(8,4,5),(12,4,8)],[(0,12,7),(12,4,8)],[(0,4,10),(4,2,8),(6,2,7),(8,8,8)],[(0,4,7),(4,2,5),(6,2,4),(8,8,5)],[(0,4,4),(4,4,1),(8,4,5),(12,4,4)],[(0,12,0),(12,4,4)]]
    def walk(b,g=1.):
        for q,k in ((0,2),(6,0),(8,2),(10,1),(14,0)): add(drum,TK[k],at(b,q),.8*g,(-.4,.4,0)[k])
        kicks.append(at(b)); kicks.append(at(b,8))
        for q in range(0,16,2): add(cym,HH[q//2%6],at(b,q),.26 if q%4==2 else .14,.35)
    chain=lambda b,g: machine(b,[(4,2.2),(5,2.4),(12,2.2),(13,2.5)],g)
    if want('calm'):
        s=Song()
        for b in range(16): walk(b,.6); chain(b,.16)
        for b in range(0,16,2): s.padc(b,2,(0,7,12),600,.15); s.BN.append((b,0,30,0,240,.8))
        for i in range(8):
            for q,l,p in TUNE[i]: s.cleann(8+i,q,l,p,.45,-.15); s.cleann(8+i,q,l,p-12,.2,.2)
        done('calm',s,dict(drum=-24,cym=-33,mach=-32,pad=-23,bass=-23,clean=-20),-18.5)
    if want('fight'):
        s=Song()
        for b in range(16):
            r=ROOT[b%8]; walk(b); chain(b,.2)
            for q,l in ((0,2),(2,1),(3,1),(4,2),(6,2),(8,2),(10,1),(11,1),(12,2),(14,2)): s.BN.append((b,q,l*.9,r+(4 if q==6 and r==0 else 1 if q==14 and r==0 else 0),950,1.))
            for q in (0,3,6,10,12): s.arpn(b,q,ch(b)[(q//3)%3]+12,.15,2100)
        drums(16,[BRK[0]],kg=.7,sg=.8,hat=0); crashes((0,8),.3); done('fight',s,dict(drum=-15.2,cym=-28.5,bass=-18.6,mach=-29,arp=-28),-13.5)
    gl=lambda r:[(0,2,r,False),(2,1,r,True),(3,1,r,True),(4,2,r+(4 if r==0 else 0),False),(6,1,r,True),(7,1,r,True),(8,2,r+(5 if r==0 else 0),False),(10,1,r,True),(11,1,r,True),(12,2,r+(4 if r==0 else 0),False),(14,2,r+(1 if r==0 else 0),False)]
    if want('heavy'):
        s=Song()
        for b in range(16): s.riff(b,gl(ROOT[b%8])); chain(b,.2); [add(drum,TK[k],at(b,q),.55) for q,k in ((6,0),(10,1),(14,0))]
        drums(16,[BRK[1],BRK[0]],hat=2); crashes((0,4,8,12)); done('heavy',s,dict(drum=-15.3,cym=-26,mach=-28,gtr=-16.4,bass=-19.8),-11.8)
    if want('boss'):
        s=Song()
        for i in range(8):
            for q,l,p in TUNE[i]: s.brassn(2*i+q//8,(q%8)*2,l*2,p-12,.4)
        for b in range(16):
            for q in (0,8): add(drum,TK[2],at(b,q),.8)
            add(s.vox,choir(0,BAR+.1,1010+b,.7),at(b),.12); add(s.vox,choir(-12,BAR+.1,1040+b,.7),at(b),.12)
        done('boss',s,dict(brass=-19,drum=-23,vox=-24),-17.8)
    if want('last'):
        s=Song()
        for b in range(16): s.riff(b,[(q,1,ROOT[b%8]+(1 if q in(6,14) else 4 if q in(8,9) and ROOT[b%8]==0 else 0),q%4!=0) for q in range(16)]); chain(b,.2); s.padc(b,1,ch(b),3000,.12)
        for b0 in (0,8):
            for i,bar in enumerate(TUNE):
                for q,l,p in bar: s.leadn(b0+i,q,l,p+12,.28); s.brassn(b0+i,q,l,p,.24)
        drums(16,[DBL,BRK[2]],hat=2); crashes(range(0,16,4)); done('last',s,dict(drum=-15.4,cym=-26,mach=-29,gtr=-16.9,bass=-20.2,pad=-28,lead=-20.5,brass=-21.5),-11.7)

def fleet():
    ROOT=[0,-4,3,-2,5,-4,3,7]; ch=lambda b: TR[ROOT[b%8]]
    ANTH=[[(0,6,0),(6,2,2),(8,8,3)],[(0,6,3),(6,2,5),(8,8,3)],[(0,6,7),(6,2,5),(8,8,3)],[(0,8,2),(8,8,-2)],[(0,6,5),(6,2,7),(8,8,8)],[(0,6,8),(6,2,7),(8,8,3)],[(0,6,7),(6,2,8),(8,8,10)],[(0,8,11),(8,8,7)]]
    def war(b,g=1.):
        for q,k in ((0,2),(3,0),(4,1),(8,2),(10,0),(11,0),(12,1),(14,0)): add(drum,TK[k],at(b,q),.85*g,(-.45,.45,0)[k])
        kicks.append(at(b)); kicks.append(at(b,8))
    def anth(s,o,b0,g,oct=0,st=.35):
        for i,bar in enumerate(ANTH):
            for q,l,p in bar: s.brassn(b0+i,q,l,p+oct,g); s.brassn(b0+i,q,l,third(p,i==7)+oct,g*.6); strs(b0+i,q,l,p+12+oct,st,4200,.06,0,o)
    if want('calm'):
        s=Song(); o=buf()
        for b in range(16):
            for p in ch(b): strs(b,0,16,p,.3,1600,.4,0,o)
            s.BN.append((b,0,14,ROOT[b%8],260,.7)); 
            for q in (0,3,4): add(drum,GH[q%4],at(b,8+q),.35); 
        for i in range(8):
            for q,l,p in ANTH[i][:1]: s.brassn(8+i,q,l+6,p-12,.18)
        s.ex=dict(str=wet(o,hall,.5)); done('calm',s,dict(str=-20,bass=-24,drum=-30,brass=-26),-18)
    if want('fight'):
        s=Song(); o=buf()
        for b in range(16):
            r=ROOT[b%8]; war(b); 
            for q in range(16): spicc(b,q,ch(b)[(0,0,1,0,2,0,1,0)[q%8]]+(12 if q%8==4 else 0),.32*(1.3 if q%4==0 else .8),o,3000)
            for q in (0,4,6,8,12,14): s.BN.append((b,q,2,r,800,1.))
        s.ex=dict(str=wet(o,hall,.25)); crashes((0,8)); drums(16,[BRK[0]],kg=.6,sg=.8,hat=1); done('fight',s,dict(drum=-15,cym=-28,bass=-19.4,str=-19.5),-13.3)
    if want('heavy'):
        s=Song(); o=buf()
        for b in range(16): s.riff(b,riffC(ROOT[b%8])); war(b,.7); [spicc(b,q,ch(b)[(0,2,1,2)[q%4]]+12,.3,o,4200) for q in range(16)]
        s.ex=dict(str=wet(o,hall,.25)); drums(16,[BRK[1],DBL],hat=2); crashes((0,4,8,12)); done('heavy',s,dict(drum=-15.2,cym=-26,gtr=-16.6,bass=-20.2,str=-22.5),-11.8)
    if want('boss'):
        s=Song(); o=buf(); anth(s,o,0,.34,-12,.0001); anth(s,o,8,.36,-12,.0001)
        for b in range(16): [add(s.vox,choir(p,BAR+.15,1060+b*3+p,1.),at(b),.12) for p in ch(b)]
        done('boss',s,dict(brass=-19,vox=-22),-17.6)
    if want('last'):
        s=Song(); o=buf(); anth(s,o,0,.30,0,.4)
        for i,bar in enumerate(MEL):                                   # and then Galiant is in front
            for q,l,p in bar: s.leadn(8+i,q,l,p,.28)
        RR=ROOT[:8]+CLIFT
        for b in range(16): s.riff(b,riffC(RR[b])); s.padc(b,1,TR[RR[b]],3600,.13); war(b,.6); [add(s.vox,choir(p,BAR+.1,1100+b*3+p,.9),at(b),.1) for p in TR[RR[b]][:2]]
        s.ex=dict(str=wet(o,hall,.3)); drums(16,[DBL,BRK[1],DBL,BRK[2]],hat=2); crashes(range(0,16,4)); done('last',s,dict(drum=-15.2,cym=-26,gtr=-17,bass=-20.4,pad=-27,brass=-20,str=-22,lead=-20.5,vox=-26),-11.6)

def throat():
    PRG=[(0,3,7),(0,3,6),(-1,2,6),(-4,0,3),(1,5,8),(0,3,7),(-2,1,5),(-1,2,7)]; ROOT=[0,0,-1,-4,1,0,-2,-1]; ch=lambda b: PRG[b%8]; ACC=(0,3,6,8,11,14)
    if want('calm'):
        s=Song(); o=buf()
        for b in range(0,16,2): organ(b,0,31,[p for p in PRG[(b//2)%8]],.4,o,.35); organ(b,0,31,[ROOT[(b//2)%8]-12],.4,o,.2); heart(b,0,.6); heart(b,16,.5)
        s.ex=dict(org=wet(o,hall,.9),low=loopwind(4,60,220,3,1)); done('calm',s,dict(org=-20,drum=-25,low=-27),-18.5)
    if want('fight'):
        s=Song(); o=buf()
        for b in range(16):
            for q in ACC: organ(b,q,1.6,ch(b),.4,o,.8,True)
            for q in ACC: s.BN.append((b,q,2,ROOT[b%8],800,1.))
        s.ex=dict(org=wet(o,hall,.5)); drums(16,[("X..X..X.X..X..X.X..X..X.X..X..XX","....X.......X.o.....X.......X..o")]); crashes((0,8)); done('fight',s,dict(drum=-15.4,cym=-27,bass=-19.4,org=-20),-13.4)
    if want('heavy'):
        s=Song(); o=buf()
        for b in range(16):
            r=ROOT[b%8]; s.riff(b,[(0,3,r,False),(3,3,r,False),(6,2,r,False),(8,1,r,True),(9,1,r,True),(10,1,r,True),(11,3,r,False),(14,2,r+(1 if b%4!=3 else 3),False)]); organ(b,0,15,ch(b),.4,o,1.)
        s.ex=dict(org=wet(o,hall,.5)); drums(16,[BRK[1],("X..X..X.X.XX..X.X..X..X.X.XXX.XX","....X..o....X..o....X..o....X.XX")],hat=2); crashes((0,4,8,12)); done('heavy',s,dict(drum=-15.4,cym=-26,gtr=-16.6,bass=-20,org=-20.5),-11.8)
    if want('boss'):
        s=Song(); o=buf()
        for b in range(16):
            c=ch(b); run=[c[0]+12,c[1]+12,c[2]+12,c[1]+12,c[0]+24,c[2]+12,c[1]+12,c[2]+12]
            for q in range(16): organ(b,q,.9,[run[q%8]],.35,o,1.2,True)
            for p in c: add(s.vox,choir(p,BAR+.15,1200+b*3+p,1.),at(b),.12)
        s.ex=dict(org=wet(o,hall,.6)); done('boss',s,dict(org=-20,vox=-21),-17.8)
    if want('last'):
        s=Song(); o=buf()
        for b in range(16):
            r=ROOT[b%8]; s.riff(b,gallop(r)); c=ch(b); organ(b,0,8,[c[0],c[1],c[2],c[0]+12],.4,o,1.1); organ(b,8,7,[c[0],c[2],c[1]+12],.4,o,1.1); s.leadn(b,0,8,c[2]+12,.24); s.leadn(b,8,8,[c[1]+12,c[0]+12,c[2]+12,c[0]+13][b%4],.24)
        arps(s,ch,.12,5200); s.ex=dict(org=wet(o,hall,.5)); drums(16,[DBL,BRK[2],DBL,BRK[1]],hat=2); crashes(range(0,16,4)); done('last',s,dict(drum=-15.4,cym=-26,gtr=-16.9,bass=-20.2,org=-19.5,lead=-22,arp=-31),-11.6)

def film():
    if want('brief'):                                                  # orders: a pulse, a clock, and a chord that does not say what it thinks
        s=Song(); o=buf(); CB_=[(0,3,7),(0,3,8),(-2,3,7),(-4,0,7)]
        for b in range(0,16,2):
            for p in CB_[(b//2)%4]: strs(b,0,32,p-12,.3,900,.8,0,o)
            strs(b,0,32,CB_[(b//2)%4][1],.18,1400,1.2,0,o)
        for b in range(16):
            for q in range(0,16,4): s.BN.append((b,q,1.4,[0,0,-2,-4][(b//2)%4],260,.6 if q%8 else .9))
            if b%2: add(cym,HH[1],at(b,8),.25,.4); add(cym,HH[2],at(b,12),.16,-.4)
        for b,p in ((3,7),(7,8),(11,7),(15,3)): add(s.bells,bell(p),at(b,8),.14,.3)
        s.ex=dict(str=wet(o,hall,.6)); done('brief',s,dict(str=-20,bass=-22,cym=-36,bells=-30),-20)
    if want('grief'):                                                  # Badger's half of the tune at a third of its speed. The other string only holds one note
        s=Song(); o=buf()
        for i in range(4):
            for q,l,p in ANS[i]: w=(i*16+q)*3; s.cleann(w//16,w%16,l*3,p-12,.5,.25)
        for b in range(0,16,3): r=[-4,0,-2,3,-4,0][b//3]; [strs(b,0,min(48,(16-b)*16),p,.22,1000,1.4,0,o) for p in TR[r]]; s.BN.append((b,0,44 if b<15 else 14,r,200,.6))
        s.cleann(13,0,20,0,.3,-.4); s.ex=dict(str=wet(o,hall,.7)); done('grief',s,dict(clean=-18,str=-22,bass=-26),-19.5)

# ── ACT 3 ── the Eldritch play guitar ──
ACC=(0,3,6,8,11,14); g5=lambda i:MOT[i%5]+12*(i//5)
def axe(o,b,q,l,p,g,frm=None,bend=.10,pan=0.,trem=False,cut=4700):    # one string through a very loud amp. frm: slides there from another note. trem: picked as fast as a hand can
    n=int((l*S16+.05)*SR); t=np.arange(n)/SR; p0=p-1 if frm is None else frm; tau=.022 if frm is None else bend; pch=p+(p0-p)*np.exp(-t/tau)+np.minimum(1,np.maximum(0,t-.16)*5)*.42*np.sin(2*np.pi*6.1*t)
    f=hz(pch,293.66); ph=np.cumsum(f)/SR; w=(2*(ph%1)-1)*.7+np.sign(np.sin(2*np.pi*ph)+.25)*.35+.25*np.sin(4*np.pi*ph); w=w*(.55+.45*np.exp(-t*4))+bp(np.random.default_rng(int(b*16+q)+int(p)+100).standard_normal(n),1500,6000)*np.exp(-t*70)*.8
    if trem: w=w*(.35+.65*np.abs(np.sin(np.pi*t/S16))**.6)
    w=np.tanh(np.tanh(w*5.5)*1.6+.08); w=peak(peak(peak(bp(w,240,cut),900,4,.8),2300,3,1.),3900,-4,2.); w*=np.minimum(1,t/.003)*np.minimum(1,np.maximum(0,n/SR-t)/.03); a=(pan+1)*np.pi/4; add(o,np.stack([w*np.cos(a),w*np.sin(a)],1)*1.2,at(b,q),g)
def twin(o,b,q,l,p,h,g,**k): axe(o,b,q,l,p,g,pan=-.45,**k); axe(o,b,q,l,h,g*.85,pan=.45,**k)
def squeal(o,b,q,l,p,g,dive=0):                                      # a thumb on the string: it screams. dive: and then the bar goes down
    n=int((l*S16+.05)*SR); t=np.arange(n)/SR; T=l*S16; u=t/T; pch=p+24+.75*np.sin(2*np.pi*7.4*t)*np.minimum(1,t*9)-dive*np.clip((u-.25)/.75,0,1)**1.7; ph=2*np.pi*np.cumsum(hz(pch,293.66))/SR; w=np.sin(ph)+.6*np.sin(2*ph)+.35*np.sin(3*ph)+.12*np.sin(.5*ph); w=np.tanh(w*2.2); w=bp(w,350,7800)*np.minimum(1,t/.004)*np.minimum(1,np.maximum(0,n/SR-t)/.05)*(.6+.4*np.exp(-t*3)); add(o,np.stack([w,np.roll(w,300)],1),at(b,q),g)
def shriek(o,b,q,l,p0,p1,g,wide=20,late=.38):                         # high strings bowing too hard, from one note into the next (the Ascendant's voice, borrowed)
    n=int((l*S16+.12)*SR); t=np.arange(n)/SR; T=l*S16; r=np.random.default_rng(int(b*16+q)*7+int(p0)+100); u=np.clip((t/T-late)/(.86-late),0,1); u=u*u*(3-2*u); x=np.zeros((n,2))
    for i in range(12):
        pch=p0+(p1-p0)*u+.22*np.sin(2*np.pi*(6.3+r.uniform(-.6,.6))*t+r.random()*6)*np.minimum(1,t*4)+r.uniform(-wide,wide)/100+(12 if i%4==3 else 0)+(1 if i==6 else 0); w=2*((np.cumsum(hz(pch,587.33))/SR+r.random())%1)-1; a=(r.uniform(-.95,.95)+1)*np.pi/4; x+=np.stack([w*np.cos(a),w*np.sin(a)],1)*(.55 if i%4==3 else 1)
    x=np.tanh((x/3.5+bp(r.standard_normal((n,2)),2500,8000)*.1)*1.5); x=peak(bp(x,520,8000),2900,5,1.1); add(o,x*(np.minimum(1,t/.03)*(.45+.55*np.minimum(1,t/T)**1.4)*np.minimum(1,np.maximum(0,n/SR-t)/.1))[:,None],at(b,q),g)
_h={}
def hah(o,b,q,ps,g,l=1.7,v='A',M=5):                                 # a crowd that hits the note and lets go
    for j,p in enumerate(ps):
        for m in range(M):
            k=(p,m,l,v)
            if k not in _h: n=int(l*S16*SR); t=np.arange(n)/SR; z=np.random.default_rng(m*31+p+99); _h[k]=voice(np.full(n,p+z.uniform(-.16,.16))-2.2*np.exp(-t*38),((0,v),(1,v)),m*17+p+200,.16,.85)*np.minimum(1,t/.008)*np.exp(-t*3)*np.minimum(1,(n/SR-t)/.05)
            add(o,_h[k],at(b,q)+int(abs(R.normal(0,.009))*SR),g*(1 if j<2 else .7),(m/(M-1)-.5)*1.7)
def crowd(o,b,l,ps,g,v0='O',v1='A'):                                 # and a crowd that holds it. l in bars
    for j,p in enumerate(ps):
        for m in range(4):
            n=int((l*BAR+.2)*SR); t=np.arange(n)/SR; z=np.random.default_rng(m*7+p+int(b)+200); x=voice(p+z.uniform(-.13,.13)+.16*np.sin(2*np.pi*z.uniform(4.6,5.8)*t+z.random()*6)*np.minimum(1,t),((0,v0),(.6,v1),(1,v1)),m*13+p+int(b*3)+400,.07,.95); add(o,x*np.minimum(1,t/.2)*np.minimum(1,(n/SR-t)/.25),at(b),g*(1 if j<2 else .75),(m/3-.5)*1.8)
def solo(o,b,q,l,p0,p1,g,seed=1,vow=((0,'u'),(.3,'o'),(1,'a')),pan=0):  # one singer, from one note into the next
    n=int((l*S16+.14)*SR); t=np.arange(n)/SR; T=l*S16; u=np.clip((t/T-.34)/.42,0,1); u=u*u*(3-2*u); x=voice(p0+(p1-p0)*u-1.3*np.exp(-t*15)+np.minimum(1,np.maximum(0,t-.22)*2.6)*.42*np.sin(2*np.pi*5.5*t+seed),vow,seed+int(b*16+q),.06); add(o,x*np.minimum(1,t/.07)*(.6+.4*np.sin(np.pi*np.minimum(1,t/T))**.8)*np.minimum(1,np.maximum(0,n/SR-t)/.14),at(b,q),g,pan)
def growl(o,b,q,l,p,g):                                              # something with a very big chest
    n=int((l*S16+.1)*SR); t=np.arange(n)/SR; T=l*S16; r=np.random.default_rng(int(b*16+q)); rough=1+.7*np.interp(t,np.arange(0,T+.2,.011),r.uniform(-1,1,len(np.arange(0,T+.2,.011)))); x=voice(np.full(n,p-24.)-3*np.clip(t/T-.5,0,1)+.3*np.sin(2*np.pi*31*t),((0,'o'),(.35,'A'),(1,'O')),int(b*7+q),.5,.55)*rough; x=np.tanh(x*3); x=bp(x,90,4200)*np.minimum(1,t/.03)*np.minimum(1,np.maximum(0,n/SR-t)/.12); add(o,x,at(b,q),g)
CH_=lambda q,p=0:(q,1,p,True)
BLAST=("X.X.X.X.X.X.X.X.X.X.X.X.X.X.X.X.",".X.X.X.X.X.X.X.X.X.X.X.X.X.X.X.X"); GRV=("XX.X..XX.X..X.X.XX.X..XX.X.XX.XX","........X.......o.......X...o..o"); STOMP=("X..X..X...X..X..X..X..X...X.XXXX","....X.......X.......X.......X..X")
def drops(o,n,seed,g):                                               # rain on a roof
    r=np.random.default_rng(seed); E=int(BARS_*BAR*SR)
    for _ in range(n): t=t_(.05); f=r.uniform(1400,5200); add(o,fade(np.sin(2*np.pi*f*t*(1+t*3))*np.exp(-t*r.uniform(60,160)),.0005,.01),int(r.random()*(E-4000)),g*r.uniform(.2,1),r.uniform(-.95,.95))

def rain():
    ROOT=[0,0,1,0,0,0,3,1]; A1=[CH_(0),CH_(1),(3,2,6,False),CH_(6),CH_(7),(9,2,1,False),CH_(12),CH_(13),(14,2,3,False)]; A2=[CH_(0),CH_(1),(3,2,6,False),CH_(6),CH_(7),(9,3,7,False),(12,2,6,False),(14,2,1,False)]
    L1=[(0,3,-5,False),CH_(4,-5),CH_(5,-5),(7,2,1,False),CH_(10,-5),CH_(11,-5),(12,4,0,False)]; L2=[(0,3,-5,False),CH_(4,-5),CH_(5,-5),(7,2,1,False),(10,3,-4,False),(13,3,-6,False)]
    if want('calm'):
        s=Song(); o=buf(); w=loopwind(3,1800,9000,2,.8); drops(o,900,5,.5); v=buf(); PT=(0,6,7,12,6,1,7,3)
        for b in range(16):
            for q in range(0,16,2): s.cleann(b,q,3,PT[(q//2+b*3)%8]-12+(1 if b%8 in(6,7) else 0),.32 if q%8 else .5,.4 if q%4 else -.4)
        for i,b in enumerate((0,3,6,9,12)): add(s.vox,choir(MOT[i]-12,2.8*BAR,820+i,.6),at(b),.13); s.BN.append((b,0,40,[-12,-12,-11,-12,-9][i],200,.8))
        solo(v,2,8,24,7,6,.4,3); solo(v,10,8,24,3,1,.4,5); heart(4,0,.5); heart(12,0,.5)
        s.ex=dict(rain=w,drop=wet(o,hall,.25),solo=wet(v,hall,1.2)); done('calm',s,dict(clean=-20,rain=-30,drop=-38,vox=-24,bass=-25,solo=-28,drum=-32),-18.8)
    if want('fight'):
        s=Song(); sq=buf()
        for b in range(16): s.riff(b,A2 if b%4==3 else A1)
        for b in (3,11): squeal(sq,b,12,5,7,.3,14)
        for i,b in enumerate((1,5,9,13)): add(s.bells,bell(MOT[i]),at(b),.2,.3)
        s.ex=dict(sq=wet(sq,hall,.4)); drums(16,[GRV,BRK[0],GRV,HALF]); crashes((0,8)); done('fight',s,dict(drum=-15.4,cym=-27,gtr=-18.2,bass=-19.4,sq=-29,bells=-30),-13.2)
    if want('heavy'):
        s=Song(); sq=buf(); gr=buf()
        for b in range(16): s.riff(b,[L1,L2,L1,[(0,2,1,False),(2,2,0,False),(4,2,-4,False),CH_(6,-5),CH_(7,-5),CH_(8,-5),CH_(9,-5),(10,6,-5,False)]][b%4])
        for b in (3,7,11,15): squeal(sq,b,8,8,[7,6,7,12][b//4],.32,[0,20,0,26][b//4]); growl(gr,b,0,7,-2,.5)
        for b in range(0,16,4): machine(b,[(0,.5)],.4)
        s.ex=dict(sq=wet(sq,hall,.35),gr=wet(gr,rm,.5)); drums(16,[HALF,STOMP,HALF,DBL],kg=1.1,sg=1.15,hat=2); crashes((0,4,8,12),.42); done('heavy',s,dict(drum=-15.2,cym=-25.5,gtr=-16,bass=-19.6,sq=-26,gr=-25,mach=-26),-11.8)
    if want('boss'):                                                   # there is a choir in that ship
        s=Song(); v=buf(); c=buf()
        for i,b in enumerate((0,3,6,9,12)):
            l=3 if i<4 else 4; crowd(c,b,l,(MOT[i]-12,MOT[i]-6,MOT[i]),.3); solo(v,b,8,l*16-14,MOT[i]+12,g5((i+1)%5)+12 if i<4 else 7,.5,i+3,pan=.3*(-1)**i)
        for b in range(16): [hah(c,b,q,(-24,-12),.35) for q in ((0,6,11) if b%4!=3 else (0,3,6,8,11,14))]
        s.ex=dict(cho=wet(c,hall,.9),solo=wet(v,hall,1.)); done('boss',s,dict(cho=-19.5,solo=-23),-17.6)
    if want('last'):
        s=Song(); ld=buf(); sq=buf(); c=buf()
        for b in range(16): s.riff(b,gallop(ROOT[b%8]) if b%8<6 else [(0,2,3,False),(2,2,1,False),(4,2,0,False),CH_(6),CH_(7),(8,4,-4,False),(12,4,-5,False)])
        for i in range(8):
            b=i*2; p=[0,7,6,1,3,7,6,12][i]; twin(ld,b,0,14,p,p+(3 if i%2 else 6),.3,trem=True); twin(ld,b,14,2,p+1,p+4,.3); twin(ld,b+1,0,12,p,p+3,.3,trem=True); twin(ld,b+1,12,4,p-2,p+1,.3)
        for b in (7,15): squeal(sq,b,8,8,12,.3,24)
        for i in range(4): crowd(c,i*4,4,([0,1,0,3][i]-12,[0,1,0,3][i]-5),.2)
        s.ex=dict(axe=wet(delay(ld,3,.35,.25),hall,.25),sq=wet(sq,hall,.4),cho=wet(c,hall,.6)); drums(16,[DBL,DBL,BRK[1],BLAST],hat=2); crashes(range(0,16,2),.36); done('last',s,dict(drum=-15.2,cym=-25.5,gtr=-16.8,bass=-20,axe=-20.5,sq=-28,cho=-25),-11.6)

def both():
    H1=gallop; E1=[(0,2,0,False),CH_(2),CH_(3),(4,2,6,False),CH_(7),CH_(8),(10,2,1,False),CH_(13),(14,2,7,False)]; E2=[(0,2,0,False),CH_(2),CH_(3),(4,2,6,False),CH_(7),(8,3,3,False),(11,3,1,False),(14,2,-1,False)]
    if want('calm'):
        s=Song()
        for b in range(0,16,4): s.padc(b,2,[(0,3,7),(-4,0,3),(0,3,6),(1,5,8)][b//4],700,.15); s.BN.append((b,0,30,[0,-4,0,1][b//4],230,.8))
        for b in range(16):
            if b%4<2: machine(b,[(0,.7),(6,1.5),(8,.84),(14,1.68)],.28); add(drum,TK[2],at(b,0),.5)
            else: s.cleann(b,0,8,MOT[b%5]-12,.4,-.3); s.cleann(b,8,8,MOT[(b+1)%5]-12,.35,.3)
        for i,b in enumerate((2,6,10,14)): add(s.vox,choir(MOT[i]-12,2*BAR,820+i,.6),at(b),.14); add(s.bells,bell(MOT[i]),at(b),.2,.3)
        done('calm',s,dict(pad=-22,mach=-26,clean=-22,vox=-24,bells=-28,bass=-25,drum=-26),-18.8)
    if want('fight'):
        s=Song(); sq=buf()
        for b in range(16):
            if b%4<2:
                r=[0,0,-4,-2][b//4]; machine(b,[(0,.7),(4,1.2),(8,.7),(12,1.2),(14,1.68)],.34)
                for q in range(0,16,2): s.BN.append((b,q,1.6,r+(12 if q%8==6 else 0),1200,1.))
                for q in range(16): c=TR[r]; s.arpn(b,q,c[[0,1,2,1][q%4]]+(12 if q%8>3 else 0),.13,2400)
            else: s.riff(b,E2 if b%4==3 else E1)
        for b in (3,7,11,15): squeal(sq,b,12,4,[6,7,3,12][b//4],.28,[0,12,0,20][b//4])
        s.ex=dict(sq=wet(sq,hall,.4)); drums(16,[FLOOR,GRV]); crashes((0,2,4,6,8,10,12,14),.3); done('fight',s,dict(drum=-15.4,cym=-27.5,gtr=-18.4,bass=-19.2,mach=-24,arp=-28,sq=-28),-13.2)
    if want('heavy'):
        s=Song(); sq=buf(); gr=buf(); c=buf()
        for b in range(16):
            r=[0,-4,-2,1][b//4]
            if b%4<2: s.riff(b,H1(r)); machine(b,[(0,.5),(4,1.2),(12,1.2)],.4); s.brassn(b,0 if b%2 else 0,14,r-12+(7 if b%2 else 0),.34)
            else: s.riff(b,[(q,l,p-5 if mu else p,mu) for q,l,p,mu in (E2 if b%4==3 else E1)]); [hah(c,b,q,(-24,-12),.4) for q in (0,4,10)]
        for b in (3,7,11,15): squeal(sq,b,11,5,[7,6,7,12][b//4],.3,[0,18,0,26][b//4]); growl(gr,b-1,8,8,-3,.5)
        s.ex=dict(sq=wet(sq,hall,.35),gr=wet(gr,rm,.5),cho=wet(c,hall,.5)); drums(16,[DBL,STOMP],hat=2); crashes(range(0,16,2),.36); done('heavy',s,dict(drum=-15.2,cym=-25.8,gtr=-16.2,bass=-20,mach=-24,brass=-24,sq=-27,gr=-26,cho=-26),-11.8)
    if want('boss'):                                                   # a whole carrier, and then it is not on their side anymore
        s=Song(); c=buf(); k=buf()
        for i in range(4):
            r=[0,1,0,3][i]; b=i*4; s.brassn(b,0,24,r-12,.45); s.brassn(b+2,0,24,r-12+[7,6,8,6][i],.45); crowd(c,b+2,2,(r-12,r-6,r),.3)
        for i,b in enumerate((0,4,8,12)): shriek(k,b,0,34,MOT[i],MOT[i+1],.3); shriek(k,b+2,8,22,MOT[i+1],MOT[(i+2)%5],.3)
        for b in range(16): [add(drum,TM[(q//3)%3],at(b,q),.6) for q in ACC]
        s.ex=dict(cho=wet(c,hall,.8),str=wet(k,hall,.6)); done('boss',s,dict(brass=-20,cho=-21,str=-25,drum=-24),-17.8)
    if want('last'):
        s=Song(); ld=buf(); c=buf(); sq=buf(); RT=[0,0,-4,-4,-2,-2,1,1]
        for b in range(16):
            r=RT[b%8]; s.riff(b,H1(r) if b%2==0 else riffC(r)); machine(b,[(0,.5),(6,1.5),(11,1.19)],.4); s.padc(b,1,TR[r],3000,.12)
        for h in (0,8):
            for i,(q0,l,p) in enumerate(((0,12,0),(12,4,3),(16,12,7),(28,4,6),(32,12,8),(44,4,7),(48,16,3),(64,12,10),(76,4,8),(80,8,7),(88,8,5),(96,14,8),(110,2,7),(112,8,5),(120,8,1))): x=h*16+q0; twin(ld,x//16,x%16,l,p+(12 if h else 0),third(p,False)+(12 if h else 0),.28,frm=p-2 if i%3==0 else None)
        for i in range(8): crowd(c,i*2,2,(RT[i]-12,RT[i]-5),.2)
        squeal(sq,7,8,8,12,.28,22); squeal(sq,15,8,8,12,.3,30)
        s.ex=dict(axe=wet(delay(ld,3,.35,.25),hall,.25),cho=wet(c,hall,.6),sq=wet(sq,hall,.4)); drums(16,[DBL,BRK[1],DBL,BLAST],hat=2); crashes(range(0,16,2),.36); done('last',s,dict(drum=-15.2,cym=-25.8,gtr=-16.8,bass=-20.2,mach=-26,pad=-28,axe=-20,cho=-25,sq=-28),-11.6)

def dawn():
    RT=[0,0,-4,-4,3,3,-2,-2]; NC=[(0,3,7),(0,3,8),(-4,0,3),(-4,0,5),(3,7,10),(3,7,12),(-2,2,5),(-2,1,5)]
    PICK=lambda r:[(q,1,r,False) for q in range(0,16)]
    def runs(o,b,c,g): [spicc(b,q,c[[0,1,2,1,0,2,1,2][q%8]]+(12 if q%8>3 else 0),g if q%4==0 else g*.6,o) for q in range(16)]
    if want('calm'):
        s=Song(); o=buf()
        for i in range(8):
            for p in NC[i]: strs(i*2,0,32,p,.3,900+i*260,.8,0,o)
            s.BN.append((i*2,0,30,RT[i],260,.8))
        for b in range(16):
            for q in range(0,16,4): add(cym,HH[q//4%6],at(b,q),.2,.3)
            if b%2: s.cleann(b,0,8,NC[b//2][2]-12,.3,.3)
            heart(b,0,.3) if b>=8 else None
        for i,b in enumerate((0,4,8,12)): add(s.bells,bell(MOT[i]+12),at(b,8),.16,.3)
        s.ex=dict(str=wet(o,hall,.7)); done('calm',s,dict(str=-19,bass=-23,cym=-36,clean=-26,bells=-30,drum=-28),-18.6)
    if want('fight'):
        s=Song(); o=buf(); sq=buf()
        for b in range(16):
            r=RT[b%8]; runs(o,b,NC[b%8],.4); s.riff(b,[(0,2,r,False),CH_(2,r),CH_(3,r),CH_(4,r),(6,2,r,False),CH_(8,r),CH_(9,r),(10,2,r+(1 if b%4==3 else 0),False),CH_(12,r),CH_(13,r),(14,2,r+(3 if b%4==3 else 0),False)])
        squeal(sq,7,12,4,7,.25,12); squeal(sq,15,12,4,12,.25,20)
        s.ex=dict(str=wet(o,hall,.4),sq=wet(sq,hall,.4)); drums(16,[PUNK,BRK[1],PUNK,BRK[2]]); crashes((0,8)); done('fight',s,dict(drum=-15.4,cym=-27,gtr=-18.6,bass=-19.6,str=-22,sq=-30),-13.2)
    if want('heavy'):
        s=Song(); o=buf(); k=buf()
        for b in range(16): r=RT[b%8]; s.riff(b,PICK(r) if b%4<2 else gallop(r)); runs(o,b,NC[b%8],.4)
        for i in range(4):
            for q,l,p in ((0,12,[0,3,7,5][i]),(12,4,[3,5,8,7][i]),(16,16,[7,8,10,2][i])): b=i*4+q//16; s.brassn(b,q%16,l,p-12,.36); axe(k,b,q%16,l,p,.26,pan=.2); 
            for q,l,p in ((0,8,[8,7,12,5][i]),(8,8,[7,3,10,8][i]),(16,16,[6,1,7,7][i])): b=i*4+2+q//16; s.brassn(b,q%16,l,p-12,.36); axe(k,b,q%16,l,p,.26,pan=-.2)
        s.ex=dict(str=wet(o,hall,.4),axe=wet(delay(k,3,.35,.25),hall,.3)); drums(16,[BLAST,DBL,BLAST,DBL],hat=2); crashes(range(0,16,2),.34); done('heavy',s,dict(drum=-15.4,cym=-26,gtr=-16.8,bass=-20.2,str=-25,brass=-22.5,axe=-22.5),-11.8)
    if want('boss'):                                                   # the ground stands up
        s=Song(); c=buf(); gr=buf(); sq=buf()
        for b in range(16):
            [add(drum,TM[2-(q//3)%3],at(b,q),.7) for q in (ACC if b%2 else (0,3,6,10,12))]; [hah(c,b,q,(-24,-12,-5),.4) for q in ((0,6) if b%4!=3 else (0,3,6,8,11,14))]
        for i in range(4): growl(gr,i*4,0,14,-1,.6); growl(gr,i*4+2,8,8,-4,.6); s.brassn(i*4,0,30,[0,1,0,-1][i]-12,.4); crowd(c,i*4+2,2,(MOT[i]-12,MOT[i]-6),.3); squeal(sq,i*4+3,6,10,[7,6,8,12][i],.25,[6,12,6,28][i])
        s.ex=dict(cho=wet(c,hall,.6),gr=wet(gr,rm,.6),sq=wet(sq,hall,.5)); done('boss',s,dict(drum=-22,cho=-20,gr=-22,brass=-22,sq=-28),-17.6)
    if want('last'):                                                   # do not look behind you
        s=Song(); o=buf(); ld=buf(); c=buf()
        for b in range(16): r=CLIFT[b%8]; s.riff(b,PICK(r) if b%2 else riffC(r)); runs(o,b,TR[r],.4); s.padc(b,1,TR[r],3800,.12); crowd(c,b,1,(r-12,TR[r][1]-12,TR[r][2]-12),.16)
        for i,bar in enumerate(MEL):
            for q,l,p in bar: twin(ld,8+i,q,l,p,third(p,i==7),.28); axe(ld,i,q,l,p-12,.26,pan=.1)
        s.ex=dict(str=wet(o,hall,.4),axe=wet(delay(ld,3,.35,.25),hall,.3),cho=wet(c,hall,.6)); drums(16,[DBL,BLAST,DBL,DBL],hat=2); crashes(range(0,16,2),.36); done('last',s,dict(drum=-15.2,cym=-25.8,gtr=-17,bass=-20.4,pad=-28,str=-25,axe=-19.6,cho=-25),-11.6)

def sun():
    # the riff: five notes that were bells for two acts, on 3+3+2+3+3+2, with everything between them filled in
    def main(b,k=0,tail=0): 
        N_=[0,7,6,1,3,0] if tail==0 else [0,7,6,1,3,8] if tail==1 else [12,8,7,6,3,1]; L=[(q,1 if j in(2,5) else 2,n+k,False) for j,(q,n) in enumerate(zip(ACC,N_))]; L+=[CH_(q,k) for q in (2,5,7,10,13,15)]; return sorted(L)
    LOW=[(0,2,-5,False),CH_(3,-5),CH_(4,-5),(6,2,-4,False),CH_(9,-5),CH_(10,-5),(12,2,1,False),(14,2,0,False)]; END=[(0,2,8,False),(2,2,7,False),(4,2,6,False),(6,2,3,False),(8,2,1,False),(10,2,0,False),(12,4,-5,False)]
    KEYS_=[0,0,0,0,3,3,1,1]; B16=lambda r:[(q,1,r,False) for q in range(16)]
    if want('calm'):                                                   # a star, humming. Listen to what it hums
        s=Song(); k=buf(); v=buf(); w=loopwind(11,50,260,2,1)
        for i,b in enumerate((0,3,6,9,12)): add(s.vox,choir(MOT[i]-12,3.1*BAR,820+i,.5),at(b),.14); add(s.bells,bell(MOT[i]),at(b),.24,.3*(-1)**i); add(s.bells,bell(MOT[i]+12),at(b,3),.1,-.3*(-1)**i); solo(v,b,4,34,MOT[i]-12,MOT[(i+1)%5]-12,.4,i+2,((0,'u'),(1,'u')))
        for b in range(0,16,2): heart(b,0,.6); s.BN.append((b,0,28,[0,0,1,0,0,0,3,1][b//2],180,.8))
        shriek(k,6,0,64,12,13,.2,34,.1); shriek(k,12,0,60,18,19,.2,34,.1)
        s.ex=dict(low=w,str=wet(k,hall,.9),solo=wet(v,hall,1.2)); done('calm',s,dict(vox=-21,bells=-24,low=-25,drum=-24,bass=-23,str=-33,solo=-25),-18.4)
    if want('fight'):                                                  # it looked at you. Run
        s=Song(); k=buf(); sq=buf()
        for b in range(16): r=[0,0,1,1,0,0,3,1][b%8]; s.riff(b,B16(r) if b%4!=3 else [(0,3,r,False),(3,3,r+1,False),(6,2,r,False),(8,2,r+6,False),(10,2,r+3,False),(12,2,r+1,False),(14,2,r,False)])
        for i in range(4): shriek(k,i*4,0,40,MOT[i],MOT[i+1],.3); shriek(k,i*4+2,8,22,MOT[i+1]+12,MOT[i]+12,.24)
        for b in (3,7,11,15): squeal(sq,b,10,6,[6,7,8,12][b//4],.28,[8,14,8,28][b//4])
        s.ex=dict(str=wet(k,hall,.5),sq=wet(sq,hall,.4)); drums(16,[BLAST,PUNK,BLAST,DBL],hat=2); crashes(range(0,16,2),.32); done('fight',s,dict(drum=-15.2,cym=-26,gtr=-17.4,bass=-20,str=-24,sq=-28),-12.6)
    if want('heavy'):
        s=Song(); sq=buf(); gr=buf(); c=buf()
        for b in range(16):
            k=KEYS_[b%8]; s.riff(b,LOW if b%8==3 else END if b%8==7 else main(b,k,1 if b%4==1 else 0)); [hah(c,b,q,(k-24,k-12),.42) for q in ((0,8) if b%4!=3 else ACC)]
        for b in (3,7,11,15): squeal(sq,b,[8,11,8,11][b//4],[8,5,8,5][b//4],[7,12,8,12][b//4],.3,[0,16,10,30][b//4]); growl(gr,b,0,8,0,.6)
        s.ex=dict(sq=wet(sq,hall,.35),gr=wet(gr,rm,.5),cho=wet(c,hall,.5)); drums(16,[DBL,DBL,DBL,BLAST],kg=1.1,sg=1.12,hat=2); crashes(range(0,16,2),.38); done('heavy',s,dict(drum=-15,cym=-25.5,gtr=-15.9,bass=-19.8,sq=-26,gr=-24.5,cho=-23.5),-11.5)
    if want('boss'):                                                   # goes on top: somebody lost his mind on a guitar
        s=Song(); o=buf(); c=buf(); PD=[0,1,4,5,7,8,10]; pd=lambda i: PD[i%7]+12*(i//7)
        def sweep(b,r,ns,g=.26): 
            for i,p in enumerate(ns): axe(o,b,i*16/len(ns),16/len(ns),r+p,g,pan=.25*np.sin(i))
        UP=[0,3,7,12,15,19,24,19,15,12,7,3]; DM=[0,3,6,9,12,15,18,21,24,21,18,15]
        for h in (0,8):
            axe(o,h,0,10,12,.32,frm=10,bend=.18); axe(o,h,10,2,13,.3); axe(o,h,12,4,15,.3); axe(o,h+1,0,12,19,.34,frm=17,bend=.22); axe(o,h+1,12,4,18,.3)
            for i in range(16): axe(o,h+2,i,1,pd(14-i if i<8 else i-1),.26); axe(o,h+3,i,1,pd([0,2,1,3,2,4,3,5,4,6,5,7,6,8,7,9][i]+4),.26)
            sweep(h+4,3,UP if not h else UP+UP); sweep(h+5,3,[x+0 for x in UP[::-1]]); sweep(h+6,1,DM if not h else DM+DM[::-1])
            if h==0: axe(o,h+7,0,8,20,.34,frm=13,bend=.3); axe(o,h+7,8,8,19,.34)
            else: squeal(o,15,0,16,12,.32,36)
        for i in range(8): k=KEYS_[i%8]; crowd(c,i*2,2,(k-12,k-6 if i%2 else k-5,k),.2)
        s.ex=dict(axe=wet(delay(o,3,.32,.22),hall,.22),cho=wet(c,hall,.7)); done("boss",s,dict(axe=-18.2,cho=-20.5),-16.2)
    if want('last'):                                                   # it threw a planet. He has a tune for that
        s=Song(); ld=buf(); c=buf(); sq=buf()
        for b in range(16): r=CLIFT[b%8]; s.riff(b,riffC(r) if b%4!=3 else gallop(r)); s.padc(b,1,TR[r],4200,.13); crowd(c,b,1,(r-12,TR[r][1]-12,TR[r][2]-12,TR[r][1]),.18)
        for h in (0,8):
            for i,bar in enumerate(MEL):
                for q,l,p in bar: twin(ld,h+i,q,l,p+(12 if h else 0),third(p,i==7)+(12 if h else 0),.3); s.brassn(h+i,q,l,p-12,.3)
        for b in range(8,16):
            for q in range(16): c_=TR[CLIFT[b%8]]; s.arpn(b,q,c_[[0,2,1,2][q%4]]+(12 if q%8>3 else 0),.12,5600)
        s.ex=dict(axe=wet(delay(ld,3,.35,.25),hall,.28),cho=wet(c,hall,.7)); drums(16,[DBL,DBL,BLAST,DBL],kg=1.05,sg=1.1,hat=2); crashes(range(0,16,1),.3); done('last',s,dict(drum=-15,cym=-25,gtr=-16.8,bass=-20.2,pad=-27,axe=-18.6,brass=-21,cho=-22.5,arp=-30),-11.4)
    if want('escape'):                                                 # the ship is coming apart behind him, and he hears both tunes at once
        s=Song(); ld=buf(); c=buf(); k=buf(); al=buf()
        for b in range(16):
            r=CLIFT[b%8]; s.riff(b,gallop(r) if b%8<6 else B16(r)); s.padc(b,1,TR[r],3400,.12); [beep(b,q,.3,al,24+(0 if q%8 else 1),.1) for q in (0,2,8,10)]; machine(b,[(0,.5),(8,.7)],.34)
        for i,bar in enumerate(ANS):
            for h in (0,8):
                for q,l,p in bar: axe(ld,h+i,q,l,p,.3,pan=.4); 
        for i,bar in enumerate(Q):
            for h in (4,12):
                for q,l,p in bar: twin(ld,h+i,q,l,p+12,third(p,False)+12,.28)
        for i in range(4): shriek(k,i*4,0,60,MOT[i],MOT[i+1]+(12 if i==3 else 0),.24); [hah(c,i*4+x,q,(CLIFT[(i*4+x)%8]-24,CLIFT[(i*4+x)%8]-12),.4) for x in range(4) for q in (0,6,11)]
        s.riser(12,16,.3)
        s.ex=dict(axe=wet(delay(ld,3,.35,.25),hall,.28),cho=wet(c,hall,.5),str=wet(k,hall,.5),al=wet(al,rm,.3)); drums(16,[DBL,BRK[1],DBL,DBL],kg=1.1,hat=2); crashes(range(0,16,2),.36); done('escape',s,dict(drum=-15,cym=-25.8,gtr=-16.8,bass=-20.2,pad=-28,axe=-19,cho=-25,str=-27,al=-34,mach=-26,fx=-31),-13.4)
dict(tide=tide,reef=reef,sky=sky,hall=hall_,lantern=lantern,call=call,dark=dark,venge=venge,road=road,fleet=fleet,throat=throat,rain=rain,both=both,dawn=dawn,sun=sun,film=film)[which]()
